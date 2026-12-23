import { createHash } from "node:crypto";
import { canonicalStringify } from "../experience/contracts";
import { JdFitError } from "../jdFit/contracts";
import { evaluateJobDescription, type JdFitPipelineObservation } from "../jdFit/evaluate";
import type { JdFitModelClient } from "../jdFit/generation";
import type { InvestigationHistory } from "../jdFit/investigation";
import type { InvestigatorModel } from "../jdFit/investigation/model";
import type { JdFitActiveContentRead, JdFitLabelLookup, JdFitPassageRead, JdFitSearch } from "../jdFit/retrieval";
import { OFFLINE_CLOCK_MS, RagEvalConfigurationError, countingModelClient, createOfflineDependencies, recordingSearch } from "./adapters";
import { identityKey } from "./anchors";
import { corpusInputsFromIndex, transcribingModelClient, type RawFixtureRecord, type RawModelCall, type RawRun } from "./artifacts";
import { CEILING_CONTEXT_CHARACTERS, CEILING_EXPERIENCES_PER_REQUIREMENT, ceilingSearch, offlineLibraryLister } from "./ceiling";
import { buildOfflineCorpusIndex } from "./corpusIndex";
import type { RagEvalFixture } from "./fixtureSchema";
import { scoreFixture } from "./metrics";
import { ModelCallRecorder, readGitProvenance, recordingInvestigator, recordingModelClient, type GitProvenance } from "./provenance";
import { buildRagEvalReport, type FixtureRunResult, type RagEvalReport } from "./report";
import type { CorpusIndex, FixtureCorpus, FixtureObservation, RagEvalMode, RecordedSearchCall, ReportUsage, SourceSelectionProbe } from "./types";
import { DEFAULT_RETRY_POLICY, observedFailureMessage, withTransientRetry, type RetryPolicy } from "./transient";
import { RAG_EVAL_RUNNER_VERSION } from "./versions";

export interface FixtureRunDependencies {
  client: JdFitModelClient;
  search: JdFitSearch;
  /** Citation label lookup. Offline runs must inject one; live runs default to the read-only Supabase lookup. */
  labelLookup?: JdFitLabelLookup;
  now?: () => number;
  model?: string;
  /** JD-fit context budget override; the ceiling run lifts it so nothing is trimmed. */
  contextCharacters?: number;
  /** Experience passage read. Offline runs must inject one; live runs default to the read-only Supabase read. */
  readPassages?: JdFitPassageRead;
  /** Experiences kept per requirement; the ceiling run lifts it so every experience reaches the judge. */
  experiencesPerRequirement?: number;
  /** Approved records for computed facts. Offline runs must inject one; live runs scope it to the seeded sources. */
  readActiveContent?: JdFitActiveContentRead;
  /** The investigator's model; without one the run has investigation off. */
  investigatorModel?: InvestigatorModel | null;
}

/** Depth at which each production search is repeated to rank expected anchors (design D7). */
export const RAG_EVAL_DEEP_SEARCH_DEPTH = 30;

export interface RunRagEvalInput {
  mode: RagEvalMode;
  index: CorpusIndex;
  /** Supplies JD-fit dependencies per fixture. Offline runs must inject both a client and a search. */
  dependenciesFor: (corpus: FixtureCorpus) => FixtureRunDependencies;
  /** Clock for report timestamps. */
  clock: () => number;
  runId: string;
  /** Defaults to the current checkout. Tests inject a fixed value. */
  git?: GitProvenance;
  decisionRun?: boolean;
  /** Receives the raw outputs (corpus, observations, model answers) once the run finishes. */
  onRaw?: (raw: RawRun) => void;
  /** Live runs retry a fixture after a transient provider error (503, 429) or a failed search; offline runs never retry. */
  retry?: RetryPolicy;
  /** Marks a whole-library ceiling run in the report. The caller supplies the ceiling search and budget. */
  ceiling?: boolean;
}

function errorSummary(error: unknown) {
  if (error instanceof JdFitError) return { code: error.code, message: error.message };
  if (error instanceof Error) return { code: error.name || "Error", message: error.message };
  return { code: "unknown-error", message: String(error) };
}

async function probeSourceSelection(corpus: FixtureCorpus, dependencies: FixtureRunDependencies): Promise<SourceSelectionProbe> {
  const recorder = recordingSearch(dependencies.search);
  const counter = countingModelClient(dependencies.client);
  try {
    await evaluateJobDescription(
      { jdText: corpus.fixture.jd_text, sourceIds: [corpus.source_id] },
      {
        client: counter.client,
        search: recorder.search,
        readPassages: dependencies.readPassages,
        readActiveContent: dependencies.readActiveContent,
        labelLookup: dependencies.labelLookup,
        now: dependencies.now,
        model: dependencies.model,
        investigate: false,
      },
    );
    return { rejected: false, error_code: null, search_calls: recorder.calls.length, model_calls: counter.count };
  } catch (error) {
    return {
      rejected: true,
      error_code: error instanceof JdFitError ? error.code : errorSummary(error).code,
      search_calls: recorder.calls.length,
      model_calls: counter.count,
    };
  }
}

/** Repeats each recorded search at the evaluation depth. A failed repeat is recorded with no hits. */
async function deepSearches(search: JdFitSearch, calls: RecordedSearchCall[]): Promise<RecordedSearchCall[]> {
  const deep: RecordedSearchCall[] = [];
  for (const call of calls) {
    const options = { ...call.options, matchCount: Math.max(RAG_EVAL_DEEP_SEARCH_DEPTH, Number(call.options.matchCount) || 0) };
    try {
      deep.push({ query: call.query, options, hits: await search(call.query, options as Parameters<JdFitSearch>[1]) });
    } catch {
      deep.push({ query: call.query, options, hits: [] });
    }
  }
  return deep;
}

/** Counts the calls and tokens behind one report, the investigator's included, and times it. */
function usageMeter(client: JdFitModelClient, investigator: InvestigatorModel | null, now: () => number) {
  const startedAt = now();
  const tokens: Array<number | null> = [];
  const metered: JdFitModelClient = {
    ...client,
    models: {
      ...client.models,
      generateContent: async (request) => {
        const index = tokens.push(null) - 1;
        const response = await client.models.generateContent(request);
        const total = (response as { usageMetadata?: { totalTokenCount?: unknown } }).usageMetadata?.totalTokenCount;
        if (typeof total === "number") tokens[index] = total;
        return response;
      },
    },
  };
  const meteredInvestigator: InvestigatorModel | null = investigator && {
    invoke: async (request) => {
      const index = tokens.push(null) - 1;
      const reply = await investigator.invoke(request);
      if (typeof reply.usage_metadata?.total_tokens === "number") tokens[index] = reply.usage_metadata.total_tokens;
      return reply;
    },
  };
  const usage = (): ReportUsage => ({
    model_calls: tokens.length,
    tokens: tokens.length > 0 && tokens.every((value) => value !== null) ? tokens.reduce<number>((sum, value) => sum + value!, 0) : null,
    duration_ms: Math.round(now() - startedAt),
  });
  return { client: metered, investigator: meteredInvestigator, usage };
}

/** Runs one fixture through `evaluateJobDescription` with injected, recorded dependencies. Never writes anything. */
export async function observeFixture(corpus: FixtureCorpus, dependencies: FixtureRunDependencies): Promise<FixtureObservation> {
  const probe = await probeSourceSelection(corpus, dependencies);
  const recorder = recordingSearch(dependencies.search);
  const observed: { pipeline: JdFitPipelineObservation | null } = { pipeline: null };
  const meter = usageMeter(dependencies.client, dependencies.investigatorModel ?? null, dependencies.now ?? Date.now);
  const histories: InvestigationHistory[] = [];
  try {
    const response = await evaluateJobDescription(
      { jdText: corpus.fixture.jd_text },
      {
        client: meter.client,
        search: recorder.search,
        readPassages: dependencies.readPassages,
        readActiveContent: dependencies.readActiveContent,
        labelLookup: dependencies.labelLookup,
        now: dependencies.now,
        model: dependencies.model,
        contextCharacters: dependencies.contextCharacters,
        experiencesPerRequirement: dependencies.experiencesPerRequirement,
        investigate: Boolean(meter.investigator),
        investigatorModel: meter.investigator ?? undefined,
        observeInvestigation: (history) => histories.push(history),
        observe: (observation) => {
          observed.pipeline = observation;
        },
      },
    );
    const usage = meter.usage();
    return {
      fixture_id: corpus.fixture.fixture_id,
      probe,
      response,
      raw_response: JSON.parse(JSON.stringify(response)),
      error: null,
      search_calls: recorder.calls,
      deep_search_calls: await deepSearches(dependencies.search, recorder.calls),
      pipeline: observed.pipeline,
      usage,
      investigation_histories: histories.sort((left, right) => left.requirement_id.localeCompare(right.requirement_id, "en", { numeric: true })),
    };
  } catch (error) {
    return {
      fixture_id: corpus.fixture.fixture_id,
      probe,
      response: null,
      raw_response: null,
      error: errorSummary(error),
      search_calls: recorder.calls,
      deep_search_calls: [],
      pipeline: observed.pipeline,
      usage: meter.usage(),
    };
  }
}

/** Runs every fixture in stable (fixture ID) order and returns the report object. */
export async function runRagEval(input: RunRagEvalInput): Promise<RagEvalReport> {
  const startedAt = input.clock();
  const corpora = [...input.index.fixtures].sort((left, right) => left.fixture.fixture_id.localeCompare(right.fixture.fixture_id));
  const results: FixtureRunResult[] = [];
  const recorder = new ModelCallRecorder();
  const rawFixtures: RawFixtureRecord[] = [];
  for (const corpus of corpora) {
    const supplied = input.dependenciesFor(corpus);
    const modelCalls: RawModelCall[] = [];
    const dependencies = supplied.client
      ? {
          ...supplied,
          client: transcribingModelClient(recordingModelClient(supplied.client, recorder), modelCalls),
          investigatorModel: supplied.investigatorModel && recordingInvestigator(supplied.investigatorModel, supplied.model ?? "unknown", recorder),
        }
      : supplied;
    if (input.mode === "offline" && (!dependencies.client || !dependencies.search || !dependencies.labelLookup || !dependencies.readPassages || !dependencies.readActiveContent)) {
      throw new RagEvalConfigurationError(
        `${corpus.fixture.fixture_id}: deterministic evaluation requires an injected model client, search, passage read, approved-record read and label lookup; it never falls back to live services.`,
      );
    }
    const observation =
      input.mode === "live"
        ? (await withTransientRetry(() => observeFixture(corpus, dependencies), input.retry ?? DEFAULT_RETRY_POLICY, (value) => observedFailureMessage(value.error))).value
        : await observeFixture(corpus, dependencies);
    rawFixtures.push({ fixture_id: corpus.fixture.fixture_id, observation: JSON.parse(JSON.stringify(observation)), model_calls: modelCalls });
    results.push({ corpus, observation, score: scoreFixture(corpus, input.index, observation, input.mode) });
  }
  input.onRaw?.({ mode: input.mode, corpus: corpusInputsFromIndex(input.index), fixtures: rawFixtures });
  return buildRagEvalReport({
    mode: input.mode,
    runId: input.runId,
    startedAt,
    finishedAt: input.clock(),
    index: input.index,
    results,
    provenance: { git: input.git ?? readGitProvenance(), decision_run: input.decisionRun ?? false, models: recorder.snapshot() },
    ceiling: input.ceiling ?? false,
  });
}

/** Deterministic run over synthesized exports with scripted model and search. No network, keys, Supabase, or Storage. */
export async function runOfflineRagEval(
  fixtures: RagEvalFixture[],
  options: { runId?: string; git?: GitProvenance; onRaw?: (raw: RawRun) => void; ceiling?: boolean } = {},
) {
  const index = buildOfflineCorpusIndex(fixtures);
  return runRagEval({
    mode: "offline",
    index,
    git: options.git,
    onRaw: options.onRaw,
    clock: () => OFFLINE_CLOCK_MS,
    runId: options.runId ?? `${options.ceiling ? "ceiling-" : ""}${offlineRunId(index)}`,
    ceiling: options.ceiling,
    dependenciesFor: (corpus) => {
      const activeExport = index.revisions.get(identityKey(corpus.active))!.export;
      const dependencies = createOfflineDependencies(corpus, activeExport, retainedExports(index));
      if (!options.ceiling) return dependencies;
      return {
        ...dependencies,
        search: ceilingSearch(offlineLibraryLister([{ corpus, activeExport }])),
        contextCharacters: CEILING_CONTEXT_CHARACTERS,
        experiencesPerRequirement: CEILING_EXPERIENCES_PER_REQUIREMENT,
      };
    },
  });
}

/** Every retained revision export in the index, for the offline citation label lookup. */
export function retainedExports(index: CorpusIndex) {
  return [...index.revisions.values()].map((revision) => revision.export);
}

/** Offline run ID derives from the runner version and full fixture content, so identical inputs give identical IDs. */
function offlineRunId(index: CorpusIndex) {
  const seed = canonicalStringify({ runner: RAG_EVAL_RUNNER_VERSION, fixtures: [...index.fixtures].sort((left, right) => left.fixture.fixture_id.localeCompare(right.fixture.fixture_id)).map((corpus) => corpus.fixture) });
  return `offline-${createHash("sha256").update(seed).digest("hex").slice(0, 16)}`;
}
