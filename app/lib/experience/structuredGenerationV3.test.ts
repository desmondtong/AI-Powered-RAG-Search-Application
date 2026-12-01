import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildCoverageReport } from "./contracts";
import { buildExperienceExtractionSnapshot } from "./extractionSnapshot";
import {
  EXPERIENCE_STRUCTURED_PROMPT_VERSION,
  EXPERIENCE_STRUCTURED_RESPONSE_SCHEMA,
  EXPERIENCE_STRUCTURED_SCHEMA_VERSION,
  STRUCTURED_EXTRACTION_EXAMPLE,
  buildStructuredExperienceDraftWithWarnings,
  buildStructuredExperiencePrompt,
  groundSkillTerms,
} from "./structuredGeneration";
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
  it("is versioned v3 and states the coverage, disposition, kind, type, grouping and skills rules", () => {
    assert.equal(EXPERIENCE_STRUCTURED_PROMPT_VERSION, "experience-structured-extraction-v3");
    const prompt = buildStructuredExperiencePrompt({ sourceId: "s", extractionSnapshotId: "x", sourceBlocks: [{ block_id: "b1", text: "Hello" }] });
    for (const rule of [
      /Account for every block/,
      /Cite a block with \{ block_id \} to use all of it/,
      /structural is for titles, section headings, labels/,
      /Never exclude a sentence about what was done/,
      /education is a degree, course or other formal education/,
      /states its own organization or period is its own experience/,
      /context_refs: passages that explain the setting/,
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
