import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildCoverageReport, resolveQuoteReferencesTolerantly } from "./contracts";
import { buildExperienceExtractionSnapshot } from "./extractionSnapshot";
import {
  EXPERIENCE_STRUCTURED_PROMPT_VERSION,
  EXPERIENCE_STRUCTURED_RESPONSE_SCHEMA,
  EXPERIENCE_STRUCTURED_SCHEMA_VERSION,
  STRUCTURED_EXTRACTION_EXAMPLE,
  buildStructuredExperienceDraftWithWarnings,
  buildStructuredExperiencePrompt,
  generateValidatedStructuredExperienceDraft,
  groundSkillTerms,
  parseThinkingSetting,
  structuredModelVersionLabel,
  type StructuredGenerationModelClient,
} from "./structuredGeneration";
import { buildExperienceDraftJson } from "./draftPersistence";
import { EVIDENCE_KINDS, EXPERIENCE_TYPES } from "./valueLists";

const BLOCKS = [
  "Parcel Routing Service",
  "Organization: Example Freight",
  "Goal: Cut late deliveries by planning routes every night.",
  "Contribution: Built the route planner in Python and OR-Tools.",
  "Reflection: Learned to plan for missing address data.",
];

function snapshot() {
  return buildExperienceExtractionSnapshot({
    sourceId: "source-v3",
    extractionSnapshotId: "snapshot-v3",
    originalFileName: "v3.docx",
    originalFileType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    byteSha256: "byte-hash",
    segments: [{ text: BLOCKS.join("\n\n") }],
  });
}

function proposal(overrides: { skills?: string[]; dispositions?: unknown[] } = {}) {
  const ids = snapshot().blocks.map((block) => block.block_id);
  return {
    schema_version: EXPERIENCE_STRUCTURED_SCHEMA_VERSION,
    experiences: [
      {
        type: "project",
        title: { value: "Parcel Routing Service", source_refs: [{ block_id: ids[0] }] },
        organization: { value: "Example Freight", source_refs: [{ block_id: ids[1], quote: "Example Freight" }] },
        role: { value: null, source_refs: [] },
        period: { start: { value: null, source_refs: [] }, end: { value: null, source_refs: [] }, precision: "unknown" },
        technologies: { value: [], source_refs: [] },
        context_refs: [],
        evidence_items: [
          { kind: "goal", summary: "Cut late deliveries.", source_refs: [{ block_id: ids[2] }], skills: [], attribution: "unspecified", activity_status: "unspecified" },
          {
            kind: "contribution",
            summary: "Built the route planner.",
            source_refs: [{ block_id: ids[3] }],
            skills: overrides.skills ?? ["Python", "OR-Tools"],
            attribution: "individual",
            activity_status: "completed",
          },
        ],
      },
    ],
    block_dispositions: overrides.dispositions ?? [],
    warnings: [],
  };
}

function everyProperty(schema: unknown, path = "$", visit: (path: string, node: Record<string, unknown>) => void) {
  if (!schema || typeof schema !== "object") return;
  const node = schema as Record<string, unknown>;
  const properties = node.properties as Record<string, unknown> | undefined;
  for (const [name, child] of Object.entries(properties ?? {})) {
    visit(`${path}.${name}`, child as Record<string, unknown>);
    everyProperty(child, `${path}.${name}`, visit);
  }
  if (node.items) everyProperty(node.items, `${path}[]`, visit);
}

describe("structured extraction prompt and schema v3", () => {
  it("is versioned v5 and states the coverage, disposition, kind, type, grouping and skills rules", () => {
    assert.equal(EXPERIENCE_STRUCTURED_PROMPT_VERSION, "experience-structured-extraction-v5");
    const prompt = buildStructuredExperiencePrompt({ sourceId: "s", extractionSnapshotId: "x", sourceBlocks: [{ block_id: "b1", text: "Hello" }] });
    for (const rule of [
      /Account for every block/,
      /Cite a block with \{ block_id \} to use all of it/,
      /structural is for titles, section headings, labels/,
      /Never exclude a sentence about what was done/,
      /education is a degree, course or other formal education/,
      /states its own organization or period is its own experience/,
      /context_refs: passages that explain the setting/,
      /summary or profile paragraph .* is content: cite it in context_refs .* Never mark it structural or excluded/,
      /appear more than once in the block, quote a longer phrase that appears only once/,
      /character for character, without dropping or rewording any words/,
      /goal: what the work set out to achieve/,
      /scope: what the system or work covered/,
      /reflection: what the author learned/,
      /skills: short skill, tool or technique terms copied word for word/,
      /do not merge separate bullets/,
    ]) {
      assert.match(prompt, rule);
    }
    assert.match(prompt, new RegExp(`Set schema_version to "${EXPERIENCE_STRUCTURED_SCHEMA_VERSION}"`));
  });

  it("describes every response property, offers the new values, and makes the quote optional", () => {
    const missing: string[] = [];
    everyProperty(EXPERIENCE_STRUCTURED_RESPONSE_SCHEMA, "$", (path, node) => {
      if (typeof node.description !== "string" || node.description.length === 0) missing.push(path);
    });
    assert.deepEqual(missing, []);
    const experience = EXPERIENCE_STRUCTURED_RESPONSE_SCHEMA.properties.experiences.items;
    assert.deepEqual([...experience.properties.type.enum], [...EXPERIENCE_TYPES]);
    assert.deepEqual([...experience.properties.evidence_items.items.properties.kind.enum], [...EVIDENCE_KINDS]);
    assert.ok((experience.properties.evidence_items.items.required as readonly string[]).includes("skills"));
    const quoteRef = experience.properties.context_refs.items;
    assert.deepEqual([...quoteRef.required], ["block_id"]);
    assert.ok((EXPERIENCE_STRUCTURED_RESPONSE_SCHEMA.required as readonly string[]).includes("block_dispositions"));
  });

  it("uses a synthetic worked example that shows a goal, a contribution with skills and a reflection", () => {
    const example = JSON.parse(STRUCTURED_EXTRACTION_EXAMPLE);
    const kinds = example.response.experiences[0].evidence_items.map((item: { kind: string }) => item.kind);
    assert.deepEqual(kinds, ["goal", "contribution", "reflection"]);
    assert.match(STRUCTURED_EXTRACTION_EXAMPLE, /Example Couriers/);
    for (const word of ["ByteDance", "aPaaS", "payroll"]) assert.ok(!STRUCTURED_EXTRACTION_EXAMPLE.includes(word), word);
  });
});

describe("grounded skill terms", () => {
  it("keeps terms found in the evidence, ignoring case and whitespace, and drops the rest with a count", () => {
    assert.deepEqual(groundSkillTerms(["python", "OR-Tools", "Kubernetes"], "Built the route planner in Python and OR-Tools."), {
      kept: ["python", "OR-Tools"],
      removed: 1,
    });
    assert.deepEqual(groundSkillTerms(["route  planner"], "Built the route\nplanner."), { kept: ["route planner"], removed: 0 });
  });

  it("deduplicates case-insensitively, keeps the first spelling, and enforces the caps", () => {
    assert.deepEqual(groundSkillTerms(["Python", "PYTHON", "python"], "Python"), { kept: ["Python"], removed: 0 });
    const text = Array.from({ length: 14 }, (_, index) => `tool${index}`).join(" ");
    const many = groundSkillTerms(Array.from({ length: 14 }, (_, index) => `tool${index}`), text);
    assert.equal(many.kept.length, 12);
    assert.equal(many.removed, 2);
    const long = "x".repeat(61);
    assert.deepEqual(groundSkillTerms([long], long), { kept: [], removed: 1 });
  });

  it("removes ungrounded terms from a draft and reports them as a warning instead of failing", () => {
    const built = buildStructuredExperienceDraftWithWarnings({ snapshot: snapshot(), proposal: proposal({ skills: ["Python", "Kubernetes"] }), revisionId: "r1" });
    assert.deepEqual(built.draft.experiences[0].evidence_items[1].skills, ["Python"]);
    assert.equal(built.skillsRemoved, 1);
    assert.deepEqual(built.warnings, ["Removed 1 skill term not found in their evidence."]);
    assert.equal(built.draft.schema_version, "2");
  });
});

describe("proposal block dispositions", () => {
  const ids = snapshot().blocks.map((block) => block.block_id);

  it("maps an excluded disposition so the block is no longer unassigned", () => {
    const built = buildStructuredExperienceDraftWithWarnings({
      snapshot: snapshot(),
      proposal: proposal({ dispositions: [{ block_id: ids[4], disposition: "excluded", reason: "test" }] }),
      revisionId: "r1",
    });
    assert.deepEqual(built.draft.block_dispositions, [{ block_id: ids[4], disposition: "excluded", reason: "test" }]);
    const coverage = buildCoverageReport(snapshot(), built.draft);
    assert.deepEqual(coverage.unreferencedBlocks, []);
    assert.deepEqual(coverage.excludedBlocks, [ids[4]]);
  });

  it("drops a disposition on a cited block with a warning", () => {
    const built = buildStructuredExperienceDraftWithWarnings({
      snapshot: snapshot(),
      proposal: proposal({ dispositions: [{ block_id: ids[0], disposition: "structural", reason: "title" }] }),
      revisionId: "r1",
    });
    assert.deepEqual(built.draft.block_dispositions, []);
    assert.equal(built.dispositionsDropped, 1);
    assert.match(built.warnings.join(" "), /Ignored 1 block disposition/);
  });

  it("rejects a disposition that names an unknown block", () => {
    assert.throws(
      () => buildStructuredExperienceDraftWithWarnings({ snapshot: snapshot(), proposal: proposal({ dispositions: [{ block_id: "block-9999", disposition: "structural" }] }), revisionId: "r1" }),
      /unknown source block: block-9999/,
    );
  });

  it("cites whole blocks when the model omits the quote", () => {
    const built = buildStructuredExperienceDraftWithWarnings({ snapshot: snapshot(), proposal: proposal(), revisionId: "r1" });
    const titleRef = built.draft.experiences[0].title.source_refs[0];
    assert.deepEqual(titleRef, { block_id: ids[0], start: 0, end: BLOCKS[0].length });
  });
});


type Request = { model: string; contents: string; config: Record<string, unknown> };

function scriptedClient(responses: unknown[]) {
  const requests: Request[] = [];
  const client: StructuredGenerationModelClient = {
    models: {
      generateContent: async (request) => {
        requests.push(request);
        const next = responses[Math.min(requests.length - 1, responses.length - 1)];
        return { text: typeof next === "string" ? next : JSON.stringify(next), candidates: [{ finishReason: "STOP" }] };
      },
    },
  };
  return { client, requests };
}

describe("bounded gap check", () => {
  const ids = snapshot().blocks.map((block) => block.block_id);
  const base = { snapshot: snapshot(), revisionId: "r-gap", model: "test-model", thinking: null, now: () => 0 };

  it("is not called when the switch is off", async () => {
    const { client, requests } = scriptedClient([proposal()]);
    const result = await generateValidatedStructuredExperienceDraft({ ...base, gapCheck: false }, client);
    assert.equal(requests.length, 1);
    assert.equal(result.gapCheck, null);
  });

  it("is not called when the first proposal accounts for every block", async () => {
    const { client, requests } = scriptedClient([proposal({ dispositions: [{ block_id: ids[4], disposition: "excluded", reason: "x" }] })]);
    const result = await generateValidatedStructuredExperienceDraft({ ...base, gapCheck: true }, client);
    assert.equal(requests.length, 1);
    assert.equal(result.gapCheck, null);
  });

  it("merges valid additions into an existing experience and records a completed checkpoint", async () => {
    const gap = {
      additions: [
        { experience_index: 0, block_id: ids[4], kind: "reflection", summary: "Learned to plan for missing data.", skills: ["address data"], attribution: "individual", activity_status: "unspecified" },
        { experience_index: 7, block_id: ids[4], kind: "outcome", summary: "Bad index.", skills: [], attribution: "team", activity_status: "completed" },
      ],
      block_dispositions: [],
    };
    const { client, requests } = scriptedClient([proposal(), gap]);
    const result = await generateValidatedStructuredExperienceDraft({ ...base, gapCheck: true }, client);
    assert.equal(requests.length, 2);
    assert.match(requests[1].contents, /BEGIN_GAP_CHECK_PAYLOAD_JSON/);
    assert.deepEqual(result.gapCheck, { status: "completed", attempted: 1, resolved: 1, reason: null });
    const items = result.draft.experiences[0].evidence_items;
    assert.equal(items.at(-1)?.kind, "reflection");
    assert.deepEqual(items.at(-1)?.skills, ["address data"]);
    assert.ok(items.every((item) => item.logical_id), "new items get logical ids");
    assert.deepEqual(buildCoverageReport(snapshot(), result.draft).unreferencedBlocks, []);
    assert.match(result.warnings.join(" "), /skipped 1 invalid suggestion/);

    const draftJson = buildExperienceDraftJson({
      sourceId: "source-v3",
      executionToken: "t",
      snapshot: snapshot(),
      draft: result.draft,
      generation: result.generation,
      repairAttempted: result.repairAttempted,
      gapCheck: result.gapCheck,
      parseWarnings: result.warnings,
    });
    const checkpoint = draftJson.parsing_checkpoints.find((entry) => entry.stage === "gap-check");
    assert.deepEqual(checkpoint, { stage: "gap-check", status: "completed", detail: { attempted: 1, resolved: 1, reason: null } });
    assert.deepEqual(draftJson.parsing_warnings, result.warnings);
  });

  it("discards an invalid response, keeps the first proposal and records a failed checkpoint", async () => {
    const { client } = scriptedClient([proposal(), "{ not json"]);
    const result = await generateValidatedStructuredExperienceDraft({ ...base, gapCheck: true }, client);
    assert.equal(result.gapCheck?.status, "failed");
    assert.equal(result.gapCheck?.resolved, 0);
    assert.deepEqual(buildCoverageReport(snapshot(), result.draft).unreferencedBlocks, [ids[4]]);
  });

  it("is skipped when less than 15 seconds of the parse deadline remain", async () => {
    const { client, requests } = scriptedClient([proposal()]);
    const result = await generateValidatedStructuredExperienceDraft({ ...base, gapCheck: true, timeoutMs: 10_000 }, client);
    assert.equal(requests.length, 1);
    assert.equal(result.gapCheck?.status, "skipped");
  });
});

describe("parse model thinking setting", () => {
  it("reads a token budget or a thinking level, and nothing else", () => {
    assert.deepEqual(parseThinkingSetting("1024"), { label: "budget-1024", config: { thinkingBudget: 1024 } });
    assert.deepEqual(parseThinkingSetting(" LOW "), { label: "level-low", config: { thinkingLevel: "low" } });
    assert.equal(parseThinkingSetting(undefined), null);
    assert.equal(parseThinkingSetting("lots"), null);
  });

  it("sends thinking configuration only when set, and records it in the model version", async () => {
    const plain = scriptedClient([proposal()]);
    const withoutThinking = await generateValidatedStructuredExperienceDraft({ snapshot: snapshot(), revisionId: "r", model: "m", thinking: null, gapCheck: false }, plain.client);
    assert.equal("thinkingConfig" in plain.requests[0].config, false);
    assert.equal(withoutThinking.draft.revision.model_version, "m");

    const thinking = parseThinkingSetting("2048");
    const scripted = scriptedClient([proposal()]);
    const withThinking = await generateValidatedStructuredExperienceDraft({ snapshot: snapshot(), revisionId: "r", model: "m", thinking, gapCheck: false }, scripted.client);
    assert.deepEqual(scripted.requests[0].config.thinkingConfig, { thinkingBudget: 2048 });
    assert.equal(withThinking.draft.revision.model_version, structuredModelVersionLabel("m", thinking));
    assert.equal(withThinking.draft.revision.model_version, "m+thinking-budget-2048");
    assert.equal(withThinking.generation.provenance.thinking, "budget-2048");
  });
});


describe("tolerant quote resolution (design D15)", () => {
  function blockSnapshot(text: string) {
    return buildExperienceExtractionSnapshot({
      sourceId: "source-q",
      extractionSnapshotId: "snapshot-q",
      originalFileName: "q.docx",
      originalFileType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      byteSha256: "byte-hash",
      segments: [{ text }],
    });
  }
  const TEXT = "Lumen Freight Dispatch Platform. Role: Backend Engineer at Lumen Freight, from 2022 \u2013 2024. \u201cZero\u00a0downtime\u201d   releases.";

  it("matches exactly, takes the first of several occurrences, folds quotes, dashes and spaces, and falls back to the whole block", () => {
    const snapshot = blockSnapshot(TEXT);
    const id = snapshot.blocks[0].block_id;
    const resolved = resolveQuoteReferencesTolerantly(snapshot, [
      { block_id: id, quote: "Backend Engineer" },
      { block_id: id, quote: "Lumen Freight" },
      { block_id: id, quote: "2022 - 2024" },
      { block_id: id, quote: '"Zero downtime" releases' },
      { block_id: id, quote: "Lumen Freight (synthetic project). Role" },
      { block_id: id },
    ]);
    assert.deepEqual(resolved.map((entry) => entry.resolution), ["exact", "first-of-several", "normalized", "normalized", "whole-block-fallback", "whole-block"]);
    assert.deepEqual(resolved[1].span, { block_id: id, start: 0, end: "Lumen Freight".length });
    assert.equal(resolved[1].occurrences, 2);
    const text = snapshot.blocks[0].text;
    assert.equal(text.slice(resolved[2].span.start, resolved[2].span.end), "2022 \u2013 2024");
    assert.equal(text.slice(resolved[3].span.start, resolved[3].span.end), "\u201cZero\u00a0downtime\u201d   releases");
    assert.deepEqual(resolved[4].span, { block_id: id, start: 0, end: text.length });
  });

  it("still rejects another source and unknown blocks, naming the field in the draft builder", () => {
    const snapshot = blockSnapshot(TEXT);
    assert.throws(() => resolveQuoteReferencesTolerantly(snapshot, [{ block_id: "block-9999", quote: "x" }]), /Unknown source block: block-9999/);
    assert.throws(() => resolveQuoteReferencesTolerantly(snapshot, [{ source_id: "other", block_id: snapshot.blocks[0].block_id }]), /different source/);
  });

  it("turns the strong-match failure into a valid draft with warnings naming the fields", () => {
    const snapshot = blockSnapshot(TEXT);
    const id = snapshot.blocks[0].block_id;
    const built = buildStructuredExperienceDraftWithWarnings({
      snapshot,
      revisionId: "r-q",
      proposal: {
        schema_version: EXPERIENCE_STRUCTURED_SCHEMA_VERSION,
        experiences: [
          {
            type: "project",
            title: { value: "Lumen Freight Dispatch Platform", source_refs: [{ block_id: id, quote: "Lumen Freight Dispatch Platform" }] },
            organization: { value: "Lumen Freight", source_refs: [{ block_id: id, quote: "Lumen Freight" }] },
            role: { value: null, source_refs: [] },
            period: { start: { value: null, source_refs: [] }, end: { value: null, source_refs: [] }, precision: "unknown" },
            technologies: { value: [], source_refs: [] },
            context_refs: [{ block_id: id, quote: "Lumen Freight (synthetic project). Role" }],
            evidence_items: [{ kind: "contribution", summary: "Shipped releases.", source_refs: [{ block_id: id }], skills: [], attribution: "individual", activity_status: "completed" }],
          },
        ],
        block_dispositions: [],
      },
    });
    assert.equal(built.draft.experiences[0].organization.source_refs[0].start, 0);
    assert.match(built.warnings.join(" "), /first occurrence was cited: experiences\[0\]\.organization\.source_refs/);
    assert.match(built.warnings.join(" "), /whole block was cited instead: experiences\[0\]\.context_refs/);
  });

  it("names the field of an unknown block so the repair call can fix it", () => {
    const snapshot = blockSnapshot(TEXT);
    assert.throws(
      () =>
        buildStructuredExperienceDraftWithWarnings({
          snapshot,
          revisionId: "r-q",
          proposal: {
            schema_version: EXPERIENCE_STRUCTURED_SCHEMA_VERSION,
            experiences: [
              {
                type: "project",
                title: { value: "X", source_refs: [{ block_id: "block-0042" }] },
                organization: { value: null, source_refs: [] },
                role: { value: null, source_refs: [] },
                period: { start: { value: null, source_refs: [] }, end: { value: null, source_refs: [] }, precision: "unknown" },
                technologies: { value: [], source_refs: [] },
                context_refs: [],
                evidence_items: [],
              },
            ],
            block_dispositions: [],
          },
        }),
      /experiences\[0\]\.title\.source_refs: Unknown source block: block-0042\. Use a block_id from the source payload\./,
    );
  });
});
