import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  NEW_EXPERIENCE,
  RESCUED_SUMMARY_MAX,
  addEvidenceFromBlock,
  addEvidenceFromSpan,
  blockDispositions,
  excludeBlocks,
  removeExperienceAt,
  restoreExclusion,
  setBlockDisposition,
  setExperienceTypeAt,
  suggestedExperienceIndex,
} from "./blockResolution";
import { unassignedBlocks } from "./gate";
import { cloneRevision, type CanonicalRevision, type ExperienceEntry, type SourceBlock } from "./types";

const BLOCKS: SourceBlock[] = [
  { block_id: "b-title", order: 0, text: "Atlas" },
  { block_id: "b-claim", order: 1, text: "Built the Atlas ingestion pipeline." },
  { block_id: "b-missed", order: 2, text: "Mentored two engineers on the team." },
  { block_id: "b-other", order: 3, text: "Beacon" },
  { block_id: "b-tail", order: 4, text: "Wrote the Beacon runbook." },
];

function experience(logicalId: string, titleBlock: string, claimBlock: string): ExperienceEntry {
  const sbs = (value: string | null = null) => ({ value, source_refs: [] as Array<{ block_id: string; start: number; end: number }> });
  return {
    logical_id: logicalId,
    type: "project",
    title: { value: logicalId, source_refs: [{ block_id: titleBlock, start: 0, end: 5 }] },
    organization: sbs(),
    role: sbs(),
    period: { start: sbs(), end: sbs(), precision: "unknown" },
    technologies: { value: [], source_refs: [] },
    context_refs: [],
    evidence_items: [
      {
        logical_id: `${logicalId}_review_0001`,
        kind: "contribution",
        summary: "Existing item",
        source_refs: [{ block_id: claimBlock, start: 0, end: 5 }],
        attribution: "individual",
        activity_status: "completed",
      },
    ],
  };
}

function draft(): CanonicalRevision {
  return {
    schema_version: "2",
    source: { source_id: "s", original_file_name: "f.docx", original_file_type: "docx", byte_sha256: "h" },
    extraction: { extraction_snapshot_id: "x", text_sha256: "t", parser_version: "p", normalization_version: "n" },
    revision: { revision_id: "r", status: "draft", draft_version: 1, approved_content_hash: null, model_version: null, prompt_version: null },
    experiences: [experience("atlas", "b-title", "b-claim"), experience("beacon", "b-other", "b-tail")],
    block_dispositions: [{ block_id: "b-missed", disposition: "structural", reason: "model" }],
    review_acknowledgements: { warnings: false, unassigned_blocks: false },
  };
}

describe("rescuing blocks in review", () => {
  it("adds a whole-block evidence item with the chosen values, a unique logical id and no disposition left", () => {
    const next = cloneRevision(draft());
    const block = BLOCKS[2];
    const index = addEvidenceFromBlock(next, block, { experienceIndex: 0, kind: "contribution", attribution: "team", activity_status: "completed" });
    assert.equal(index, 1);
    const item = next.experiences[0].evidence_items[1];
    assert.deepEqual(item.source_refs, [{ block_id: "b-missed", start: 0, end: block.text.length }]);
    assert.equal(item.kind, "contribution");
    assert.equal(item.attribution, "team");
    assert.equal(item.summary, block.text);
    assert.deepEqual(item.skills, []);
    assert.equal(item.logical_id, "atlas_review_0002", "skips the id already taken");
    assert.equal(blockDispositions(next).has("b-missed"), false);
    assert.deepEqual(unassignedBlocks(next, BLOCKS), []);
  });

  it("truncates a long block into the summary and refuses an unknown experience", () => {
    const next = cloneRevision(draft());
    const long = { block_id: "b-long", order: 9, text: "word ".repeat(100) };
    addEvidenceFromBlock(next, long, { experienceIndex: 1, kind: "outcome", attribution: "unspecified", activity_status: "unspecified" });
    const summary = next.experiences[1].evidence_items.at(-1)!.summary;
    assert.equal(summary.length, RESCUED_SUMMARY_MAX);
    assert.ok(summary.endsWith("…"));
    assert.equal(addEvidenceFromBlock(next, BLOCKS[2], { experienceIndex: 5, kind: "outcome", attribution: "team", activity_status: "completed" }), null);
  });

  it("starts an evidence item from a selection in an experience without evidence", () => {
    const next = cloneRevision(draft());
    next.experiences[1].evidence_items = [];
    const block = BLOCKS[4];
    const span = { block_id: "b-tail", start: 10, end: 16 };
    const index = addEvidenceFromSpan(next, block, span, { experienceIndex: 1, kind: "outcome", attribution: "unspecified", activity_status: "unspecified" });
    assert.equal(index, 0);
    const item = next.experiences[1].evidence_items[0];
    assert.deepEqual(item.source_refs, [span]);
    assert.equal(item.summary, "Beacon");
    assert.equal(item.kind, "outcome");
    assert.equal(item.attribution, "unspecified");
    assert.equal(item.activity_status, "unspecified");
    assert.deepEqual(item.skills, []);
    assert.equal(item.logical_id, "beacon_review_0001");
  });

  it("leaves dispositions alone and refuses a bad selection or experience", () => {
    const next = cloneRevision(draft());
    const before = structuredClone(next.block_dispositions);
    const assignment = { experienceIndex: 0, kind: "contribution", attribution: "team", activity_status: "completed" } as const;
    assert.equal(addEvidenceFromSpan(next, BLOCKS[2], { block_id: "b-missed", start: 0, end: 8 }, assignment), 1);
    assert.deepEqual(next.block_dispositions, before, "a partial selection does not resolve the block");
    assert.equal(next.experiences[0].evidence_items[1].logical_id, "atlas_review_0002", "skips the id already taken");
    assert.equal(addEvidenceFromSpan(next, BLOCKS[2], { block_id: "b-tail", start: 0, end: 4 }, assignment), null, "span from another block");
    assert.equal(addEvidenceFromSpan(next, BLOCKS[2], { block_id: "b-missed", start: 3, end: 3 }, assignment), null, "empty span");
    assert.equal(addEvidenceFromSpan(next, BLOCKS[2], { block_id: "b-missed", start: 0, end: 999 }, assignment), null, "past the block");
    assert.equal(addEvidenceFromSpan(next, BLOCKS[2], { block_id: "b-missed", start: 0, end: 8 }, { ...assignment, experienceIndex: 7 }), null);
    assert.equal(addEvidenceFromSpan(next, BLOCKS[2], { block_id: "b-missed", start: 0, end: 8 }, { ...assignment, experienceIndex: NEW_EXPERIENCE }), null);
  });

  it("excludes a block and undoes the exclusion back to unassigned", () => {
    const next = cloneRevision(draft());
    setBlockDisposition(next, "b-missed", null);
    assert.deepEqual(unassignedBlocks(next, BLOCKS), ["b-missed"]);
    setBlockDisposition(next, "b-missed", "excluded");
    assert.equal(blockDispositions(next).get("b-missed"), "excluded");
    assert.deepEqual(unassignedBlocks(next, BLOCKS), []);
    setBlockDisposition(next, "b-missed", null);
    assert.deepEqual(unassignedBlocks(next, BLOCKS), ["b-missed"]);
  });

  it("excludes six unassigned paragraphs at once and undo restores exactly those six", () => {
    const many: SourceBlock[] = [...BLOCKS, ...[0, 1, 2, 3, 4, 5].map((n) => ({ block_id: `b-extra-${n}`, order: 10 + n, text: `Extra ${n}.` }))];
    const next = cloneRevision(draft());
    const unassigned = unassignedBlocks(next, many);
    assert.equal(unassigned.length, 6);
    const before = structuredClone(next.block_dispositions);
    const exclusion = excludeBlocks(next, unassigned);
    assert.deepEqual(exclusion.blockIds, unassigned);
    assert.deepEqual(exclusion.previous, []);
    assert.deepEqual(unassignedBlocks(next, many), []);
    assert.ok(unassigned.every((id) => blockDispositions(next).get(id) === "excluded"));
    assert.equal(blockDispositions(next).get("b-missed"), "structural", "other dispositions are untouched");
    restoreExclusion(next, exclusion);
    assert.deepEqual(unassignedBlocks(next, many), unassigned);
    assert.deepEqual(next.block_dispositions, before);
  });

  it("restores a block's earlier disposition when a batch exclusion that included it is undone", () => {
    const next = cloneRevision(draft());
    const exclusion = excludeBlocks(next, ["b-missed", "b-missed"]);
    assert.deepEqual(exclusion.blockIds, ["b-missed"]);
    assert.equal(blockDispositions(next).get("b-missed"), "excluded");
    restoreExclusion(next, exclusion);
    assert.equal(blockDispositions(next).get("b-missed"), "structural");
  });

  it("works on a version 1 draft that has no dispositions at all", () => {
    const v1: CanonicalRevision = { ...cloneRevision(draft()), schema_version: "1", block_dispositions: undefined };
    setBlockDisposition(v1, "b-missed", "excluded");
    assert.deepEqual((v1.block_dispositions ?? []).map((entry) => entry.block_id), ["b-missed"]);
  });

  it("suggests the experience of the nearest earlier cited block", () => {
    assert.equal(suggestedExperienceIndex(draft(), BLOCKS, "b-missed"), 0);
    assert.equal(suggestedExperienceIndex(draft(), BLOCKS, "b-tail"), 1);
  });
  it("starts a new experience from a block, with a unique id and the chosen type", () => {
    const next = cloneRevision(draft());
    const before = next.experiences.length;
    const index = addEvidenceFromBlock(next, BLOCKS[2], {
      experienceIndex: NEW_EXPERIENCE,
      newExperienceType: "education",
      kind: "contribution",
      attribution: "team",
      activity_status: "completed",
    });
    assert.equal(index, 0, "the new item is the first of the new experience");
    assert.equal(next.experiences.length, before + 1);
    const added = next.experiences.at(-1)!;
    assert.equal(added.type, "education");
    assert.equal(added.logical_id, "review_experience_0001");
    assert.deepEqual(added.evidence_items[0].source_refs, [{ block_id: "b-missed", start: 0, end: BLOCKS[2].text.length }]);
    assert.ok(!unassignedBlocks(next, BLOCKS).includes("b-missed"));
  });

  it("removing an experience re-flags blocks only it cited, and putting it back restores them", () => {
    const next = cloneRevision(draft());
    const removed = removeExperienceAt(next, 1);
    assert.ok(removed);
    assert.ok(unassignedBlocks(next, BLOCKS).includes("b-other"));
    next.experiences.splice(1, 0, removed!);
    assert.ok(!unassignedBlocks(next, BLOCKS).includes("b-other"));
    assert.equal(removeExperienceAt(next, 9), null);
  });

  it("changes only an experience's type", () => {
    const next = cloneRevision(draft());
    const title = next.experiences[0].title.value;
    setExperienceTypeAt(next, 0, "general-experience");
    assert.equal(next.experiences[0].type, "general-experience");
    assert.equal(next.experiences[0].title.value, title);
  });
});
