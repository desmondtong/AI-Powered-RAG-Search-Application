import type { ApprovedExperienceSearchResult } from "../experience/approvedSearch";
import type { StructuredExperienceExport } from "../experience/contracts";
import type { JdFitModelClient, JdFitModelResponse } from "../jdFit/generation";
import type { JdFitActiveContentRead, JdFitLabelLookup, JdFitPassageRead, JdFitSearch } from "../jdFit/retrieval";
import { AIMessage } from "@langchain/core/messages";
import type { InvestigatorModel } from "../jdFit/investigation/model";
import { SeenMessages } from "../jdFit/investigation/testFixtures";
import { jsonResponse, makeHit, passageReadFrom, scriptedSearch } from "../jdFit/testFixtures";
import { resolvePassageAnchor } from "./anchors";
import type { FixtureCorpus, RecordedSearchCall } from "./types";

/** A run would need something the selected mode does not allow, such as a live client in deterministic mode. */
export class RagEvalConfigurationError extends Error {
  readonly code = "rag-eval-configuration";

  constructor(message: string) {
    super(message);
    this.name = "RagEvalConfigurationError";
  }
}

/** Fixed clock for deterministic runs: JD-fit's deadline never moves and report timestamps never change. */
export const OFFLINE_CLOCK_MS = Date.UTC(2026, 0, 1);
export const OFFLINE_MODEL = "offline-scripted-model";

/**
 * Factories the deterministic mode hands out instead of real clients. Asking for any of them is a configuration
 * error, so a deterministic run can never fall through to Gemini, Supabase, or Storage.
 */
export const deterministicEnvironment = {
  modelClient(): never {
    throw new RagEvalConfigurationError("Deterministic evaluation cannot construct a live model client; inject a scripted client.");
  },
  supabaseClient(): never {
    throw new RagEvalConfigurationError("Deterministic evaluation cannot construct a Supabase client.");
  },
  storageClient(): never {
    throw new RagEvalConfigurationError("Deterministic evaluation cannot construct a Storage client.");
  },
};

/** Wraps any JD-fit search and records every call with a copy of its options and the hits it returned. */
export function recordingSearch(inner: JdFitSearch) {
  const calls: RecordedSearchCall[] = [];
  const search: JdFitSearch = async (query, options) => {
    const call: RecordedSearchCall = { query, options: { ...(options as unknown as Record<string, unknown>) }, hits: [] };
    calls.push(call);
    call.hits = await inner(query, options);
    return call.hits;
  };
  return { search, calls };
}

/** Wraps a model client and counts generate calls, so the runner can prove a rejected request made none. */
export function countingModelClient(inner: JdFitModelClient) {
  let count = 0;
  const client: JdFitModelClient = {
    models: {
      generateContent: (request) => {
        count += 1;
        return inner.models.generateContent(request);
      },
    },
  };
  return {
    client,
    get count() {
      return count;
    },
  };
}

function evidenceHandlesByText(prompt: string) {
  const start = prompt.indexOf("BEGIN_EVIDENCE_JSON\n");
  const end = prompt.indexOf("\nEND_EVIDENCE_JSON");
  if (start < 0 || end < 0) return new Map<string, string>();
  // Report v3 groups passages under their experience: [{ experience, passages: [{ handle, text }] }].
  const experiences = JSON.parse(prompt.slice(start + "BEGIN_EVIDENCE_JSON\n".length, end)) as Array<{ passages: Array<{ handle: string; text: string }> }>;
  return new Map(experiences.flatMap((experience) => experience.passages).map((item) => [item.text, item.handle]));
}

/**
 * Scripted model for one fixture. Requirement extraction returns the fixture's scripted requirements; the report
 * phase maps each scripted cited passage to the handle JD-fit assigned it in the prompt, so scripts never hard-code
 * handles. Every call is recorded. A repair request gets the same scripted answer.
 */
export class FixtureScriptedModelClient implements JdFitModelClient {
  readonly calls: Array<{ phase: "requirements" | "report"; model: string }> = [];

  constructor(private readonly script: FixtureCorpus["fixture"]["offline"]) {}

  models = {
    generateContent: async (request: { model: string; contents: string; config: Record<string, unknown> }): Promise<JdFitModelResponse> => {
      const phase = request.contents.includes("TASK_VERSION: jd-fit-report") ? "report" : "requirements";
      this.calls.push({ phase, model: request.model });
      if (phase === "requirements") {
        // Fixture scripts predate typed requirements; untyped entries extract as technical skills with no key terms.
        return jsonResponse({
          requirements: this.script.requirements.map((requirement, index) => ({
            category: "technical-skill",
            key_terms: [],
            years: null,
            // A requirement with a scripted investigation is marked linked, so it is selected even when first labelled strong.
            linked_conditions: (this.script.investigations ?? []).some((entry) => entry.requirement === index + 1),
            ...requirement,
          })),
        });
      }
      const handles = evidenceHandlesByText(request.contents);
      return jsonResponse({
        assessments: this.script.report.map((entry) => ({
          requirement_id: `R${entry.requirement}`,
          fit: entry.fit,
          rationale: entry.rationale,
          evidence_handles: entry.cite.map((passage) => handles.get(passage)).filter((handle): handle is string => Boolean(handle)),
        })),
      });
    },
  };
}

/**
 * Scripted investigator for one fixture, or null when the fixture scripts none. A scripted requirement plays its turns
 * against the real graph and tools; any other doubtful requirement resubmits its first-pass label and passages.
 */
export function fixtureScriptedInvestigator(script: FixtureCorpus["fixture"]["offline"]): InvestigatorModel | null {
  if (!script.investigations) return null;
  const played = new Map<string, number>();
  return {
    invoke: async ({ messages }) => {
      const opening = String(messages[1].content);
      const { requirement } = JSON.parse(opening.split("BEGIN_INVESTIGATION_JSON\n")[1].split("\nEND_INVESTIGATION_JSON")[0]) as { requirement: { text: string } };
      const position = script.requirements.findIndex((entry) => entry.text === requirement.text) + 1;
      const turnIndex = played.get(requirement.text) ?? 0;
      played.set(requirement.text, turnIndex + 1);
      const first = script.report.find((entry) => entry.requirement === position)!;
      const turn = script.investigations!.find((entry) => entry.requirement === position)?.turns[turnIndex] ?? { submit: first };
      const seen = new SeenMessages(messages);
      const calls =
        "submit" in turn
          ? [
              {
                name: "submit_assessment",
                args: {
                  fit: turn.submit.fit,
                  rationale: turn.submit.rationale,
                  evidence_handles: turn.submit.cite.map((passage) => seen.handleOf(passage)).filter((handle): handle is string => Boolean(handle)),
                },
              },
            ]
          : turn.lookups.map(({ tool, args }) => ({ name: tool, args }));
      return new AIMessage({ content: "", tool_calls: calls.map((entry, index) => ({ ...entry, type: "tool_call" as const, id: `r${position}-${turnIndex}-${index}` })) });
    },
  };
}

/** Builds an approved-search hit for a fixture passage, anchored to the fixture's active revision export. */
export function offlineHitForPassage(corpus: FixtureCorpus, activeExport: StructuredExperienceExport, passage: string): ApprovedExperienceSearchResult {
  const anchor = resolvePassageAnchor(activeExport, { passage }, corpus.active);
  const experience =
    activeExport.revision.experiences.find((candidate) =>
      candidate.evidence_items.some((item) => item.logical_id && anchor.evidence_logical_ids.includes(item.logical_id)),
    ) ?? activeExport.revision.experiences[0];
  return makeHit({
    chunkRowId: `offline-row-${corpus.fixture.fixture_id}-${anchor.block_id}-${anchor.start}`,
    text: passage,
    sourceId: anchor.source_id,
    revisionId: anchor.revision_id,
    approvedContentHash: anchor.approved_content_hash,
    logicalExperienceId: experience.logical_id ?? "experience",
    evidenceLogicalIds: anchor.evidence_logical_ids,
    blockId: anchor.block_id,
    start: anchor.start,
    fileName: corpus.file_name,
  });
}

/** Every passage a fixture names (scripted search results, expected evidence and distractors), once each. */
export function offlineFixtureLibrary(corpus: FixtureCorpus, activeExport: StructuredExperienceExport): ApprovedExperienceSearchResult[] {
  const fixture = corpus.fixture;
  const named = new Set([
    ...Object.values(fixture.offline.search).flat(),
    ...Object.values(fixture.expected_evidence).flat(),
    ...Object.values(fixture.distractors).flat(),
  ]);
  return [...named].map((passage) => offlineHitForPassage(corpus, activeExport, passage));
}

export interface OfflineFixtureDependencies {
  /** Null keeps the investigator off, whatever the environment says. */
  investigatorModel: InvestigatorModel | null;
  client: FixtureScriptedModelClient;
  search: JdFitSearch;
  /** Experience passage read over the fixture's named passages, so expansion never reaches Supabase. */
  readPassages: JdFitPassageRead;
  /** Approved records for computed facts: the fixture's active revision only. */
  readActiveContent: JdFitActiveContentRead;
  labelLookup: JdFitLabelLookup;
  now: () => number;
  model: string;
}

/**
 * Deterministic dependencies for one fixture: scripted model, scripted search keyed by retrieval query (built on
 * the JD-fit test helpers), a fixed clock, and a fixed model label.
 */
/**
 * Citation label lookup served from synthesized exports, so offline runs never reach Supabase. Like the live lookup,
 * it returns only the requested revisions, scoped to the requested sources.
 */
export function offlineLabelLookup(exports: readonly StructuredExperienceExport[]): JdFitLabelLookup {
  return async (revisionIds, sourceIds) =>
    exports
      .filter((exportDoc) => revisionIds.includes(exportDoc.revision.revision.revision_id) && sourceIds.includes(exportDoc.revision.source.source_id))
      .map((exportDoc) => ({
        id: exportDoc.revision.revision.revision_id,
        source_id: exportDoc.revision.source.source_id,
        approved_json: structuredClone(exportDoc.revision),
      }));
}

export function createOfflineDependencies(
  corpus: FixtureCorpus,
  activeExport: StructuredExperienceExport,
  retainedExports: readonly StructuredExperienceExport[] = [activeExport],
): OfflineFixtureDependencies {
  const resultsByQuery = Object.fromEntries(
    Object.entries(corpus.fixture.offline.search).map(([query, passages]) => [
      query,
      passages.map((passage) => offlineHitForPassage(corpus, activeExport, passage)),
    ]),
  );
  return {
    client: new FixtureScriptedModelClient(corpus.fixture.offline),
    investigatorModel: fixtureScriptedInvestigator(corpus.fixture.offline),
    search: scriptedSearch(resultsByQuery).search,
    readPassages: passageReadFrom(offlineFixtureLibrary(corpus, activeExport)),
    readActiveContent: async () => [
      {
        source_id: corpus.active.source_id,
        revision_id: corpus.active.revision_id,
        approved_content_hash: corpus.active.approved_content_hash,
        approved_json: structuredClone(activeExport.revision),
      },
    ],
    labelLookup: offlineLabelLookup(retainedExports),
    now: () => OFFLINE_CLOCK_MS,
    model: OFFLINE_MODEL,
  };
}
