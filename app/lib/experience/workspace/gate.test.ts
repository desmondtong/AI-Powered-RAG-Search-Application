import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { blockLabels, buildApprovalGate, reviewHeadline, reviewProgress, targetForPath, unassignedBlocks } from "./gate";
import type { CanonicalRevision, EvidenceItem, ExperienceEntry, SourceBlock, SourceDetail, SourceSpan } from "./types";

const BLOCKS: SourceBlock[] = [
  { block_id: "blk-c", order: 2, text: "Gamma block." },
  { block_id: "blk-a", order: 0, text: "Alpha block." },
  { block_id: "blk-b", order: 1, text: "Beta block." },
];

function sbs(value: string | null = null, refs: SourceSpan[] = []) {
  return { value, source_refs: refs };
}

function evidence(refs: SourceSpan[]): EvidenceItem {
  return { kind: "contribution", summary: "Did a thing", source_refs: refs, attribution: "individual", activity_status: "completed" };
}

function experience(items: EvidenceItem[], titleRefs: SourceSpan[] = []): ExperienceEntry {
  return {
    type: "project",
    title: sbs("Atlas", titleRefs),
    organization: sbs(),
    role: sbs(),
    period: { start: sbs(), end: sbs(), precision: "unknown" },
    technologies: { value: [], source_refs: [] },
    context_refs: [],
    evidence_items: items,
  };
}

function draft(experiences: ExperienceEntry[], acks = { warnings: false, unassigned_blocks: false }): CanonicalRevision {
  return {
    schema_version: "1",
    source: { source_id: "s", original_file_name: "f.docx", original_file_type: "docx", byte_sha256: "h" },
    extraction: { extraction_snapshot_id: "x", text_sha256: "t", parser_version: "p", normalization_version: "n" },
    revision: { revision_id: "r", status: "draft", draft_version: 1, approved_content_hash: null, model_version: null, prompt_version: null },
    experiences,
    review_acknowledgements: acks,
  };
}

function detail(warnings: string[] = []): Pick<SourceDetail, "latest_extraction" | "latest_revision" | "source"> {
  return {
    source: { id: "s", file_name: "f.docx", status: "draft", latest_approved_version_number: 2 },
    latest_extraction: { id: "x", blocks: BLOCKS, warnings },
    latest_revision: null,
  };
}

const ALL_BLOCKS: SourceSpan[] = [
  { block_id: "blk-a", start: 0, end: 5 },
  { block_id: "blk-b", start: 0, end: 4 },
  { block_id: "blk-c", start: 0, end: 5 },
];

describe("approval gate", () => {
  it("labels blocks by document order and computes unassigned blocks from every field", () => {
    assert.deepEqual([...blockLabels(BLOCKS)], [["blk-a", "Paragraph 1"], ["blk-b", "Paragraph 2"], ["blk-c", "Paragraph 3"]]);
    const d = draft([experience([evidence([ALL_BLOCKS[0]])], [ALL_BLOCKS[2]])]);
    assert.deepEqual(unassignedBlocks(d, BLOCKS), ["blk-b"]);
  });

  it("is clear and offers Approve when nothing needs attention and nothing is dirty", () => {
    const gate = buildApprovalGate(draft([experience([evidence(ALL_BLOCKS)])]), detail(), [], false);
    assert.deepEqual(gate.items, []);
    assert.equal(gate.remaining, 0);
    assert.deepEqual(gate.button, { state: "approve", label: "Approve" });
    assert.equal(gate.footer, "Approving freezes version 3. Indexing is a separate step you start yourself.");
  });

  it("offers Save & approve when clear but dirty", () => {
    const gate = buildApprovalGate(draft([experience([evidence(ALL_BLOCKS)])]), detail(), [], true);
    assert.deepEqual(gate.button, { state: "save-and-approve", label: "Save & approve" });
  });

  it("shows the warnings acknowledgement only when there are warnings", () => {
    const clean = buildApprovalGate(draft([experience([evidence(ALL_BLOCKS)])]), detail(), [], false);
    assert.ok(!clean.items.some((item) => item.kind === "ack-warnings"));
    const warned = buildApprovalGate(draft([experience([evidence(ALL_BLOCKS)])]), detail(["w1", "w2"]), [], false);
    const item = warned.items.find((entry) => entry.kind === "ack-warnings");
    assert.equal(item?.label, "I've read the 2 extraction warnings");
    assert.equal(item?.checkbox, true);
    assert.equal(warned.button.label, "Approve · 1 item left");
    const acked = buildApprovalGate(draft([experience([evidence(ALL_BLOCKS)])], { warnings: true, unassigned_blocks: false }), detail(["w1", "w2"]), [], false);
    assert.equal(acked.remaining, 0);
  });

  it("carries each warning's text and links the blocks it names", () => {
    const gate = buildApprovalGate(draft([experience([evidence(ALL_BLOCKS)])]), detail(["Table in blk-b was flattened.", "Low contrast scan."]), [], false);
    assert.deepEqual(gate.warnings, [
      { text: "Table in blk-b was flattened.", blockIds: ["blk-b"] },
      { text: "Low contrast scan.", blockIds: [] },
    ]);
  });

  it("groups unassigned blocks into one line with a link per paragraph and no checkbox to dismiss them", () => {
    const gate = buildApprovalGate(draft([experience([evidence([ALL_BLOCKS[1]])])], { warnings: false, unassigned_blocks: true }), detail(), [], false);
    const items = gate.items.filter((entry) => entry.kind === "unassigned-blocks");
    assert.equal(items.length, 1);
    assert.equal(items[0].label, "2 paragraphs not used yet");
    assert.deepEqual(items[0].links, [
      { label: "Paragraph 1", target: { kind: "block", blockId: "blk-a" } },
      { label: "Paragraph 3", target: { kind: "block", blockId: "blk-c" } },
    ]);
    assert.equal(items[0].count, 2);
    assert.ok(!items[0].checkbox && !items[0].done, "the version 1 acknowledgement no longer dismisses them");
    assert.equal(gate.button.label, "Approve · 2 items left");
  });

  it("emits no unassigned line for 0 blocks, a singular line for 1, and one line counting 4 for 4", () => {
    const none = buildApprovalGate(draft([experience([evidence(ALL_BLOCKS)])]), detail(), [], false);
    assert.equal(none.items.filter((item) => item.kind === "unassigned-blocks").length, 0);

    const one = buildApprovalGate(draft([experience([evidence([ALL_BLOCKS[0], ALL_BLOCKS[1]])])]), detail(), [], false);
    assert.equal(one.items.find((item) => item.kind === "unassigned-blocks")?.label, "1 paragraph not used yet");
    assert.equal(one.remaining, 1);

    const four: SourceBlock[] = [0, 1, 2, 3].map((order) => ({ block_id: `blk-${order}`, order, text: `Block ${order}.` }));
    const fourDetail = { ...detail(), latest_extraction: { id: "x", blocks: four, warnings: [] } };
    const gate = buildApprovalGate(draft([experience([evidence([ALL_BLOCKS[0]])])]), fourDetail, [], false);
    const lines = gate.items.filter((item) => item.kind === "unassigned-blocks");
    assert.equal(lines.length, 1);
    assert.equal(lines[0].label, "4 paragraphs not used yet");
    assert.deepEqual(lines[0].links?.map((link) => link.label), ["Paragraph 1", "Paragraph 2", "Paragraph 3", "Paragraph 4"]);
    assert.equal(gate.remaining, 4, "a grouped line still counts each paragraph");
    assert.equal(gate.button.label, "Approve · 4 items left");
  });

  it("counts a block with a structural or excluded disposition as resolved, and Approve unlocks when the last one is", () => {
    const base = draft([experience([evidence([ALL_BLOCKS[1]])])]);
    const one = { ...base, block_dispositions: [{ block_id: "blk-a", disposition: "structural" as const }] };
    assert.deepEqual(unassignedBlocks(one, BLOCKS), ["blk-c"]);
    assert.equal(buildApprovalGate(one, detail(), [], false).button.label, "Approve · 1 item left");
    const both = { ...one, block_dispositions: [...one.block_dispositions, { block_id: "blk-c", disposition: "excluded" as const }] };
    const gate = buildApprovalGate(both, detail(), [], true);
    assert.equal(gate.remaining, 0);
    assert.equal(gate.button.label, "Save & approve");
  });

  it("maps per-block server errors to their block and does not duplicate unassigned-block errors", () => {
    assert.deepEqual(targetForPath("blocks.blk-a"), { kind: "block", blockId: "blk-a" });
    const gate = buildApprovalGate(draft([experience([evidence([ALL_BLOCKS[1]])])]), detail(), [
      { path: "blocks.blk-a", code: "unassigned-block", message: "Block blk-a is unassigned." },
      { path: "blocks.blk-b", code: "disposition-on-referenced-block", message: "Block blk-b is referenced and cannot also be excluded." },
    ], false);
    const errors = gate.items.filter((item) => item.kind === "field-error");
    assert.deepEqual(errors.map((item) => item.target), [{ kind: "block", blockId: "blk-b" }]);
  });

  it("counts evidence items that still need a span and links to each", () => {
    const gate = buildApprovalGate(
      draft([experience([evidence(ALL_BLOCKS), evidence([])]), experience([evidence([])])], { warnings: true, unassigned_blocks: true }),
      detail(["w"]),
      [],
      true,
    );
    const item = gate.items.find((entry) => entry.kind === "missing-spans");
    assert.equal(item?.label, "2 evidence items need a source passage");
    assert.deepEqual(item?.targets, [
      { kind: "evidence", experienceIndex: 0, evidenceIndex: 1 },
      { kind: "evidence", experienceIndex: 1, evidenceIndex: 0 },
    ]);
    assert.equal(gate.button.state, "locked");
    assert.equal(gate.button.label, "Approve · 2 items left");
  });

  it("matches the spec example: one unchecked acknowledgement and two missing spans read three items", () => {
    const gate = buildApprovalGate(draft([experience([evidence(ALL_BLOCKS), evidence([]), evidence([])])]), detail(["w"]), [], false);
    assert.equal(gate.remaining, 3);
    assert.equal(gate.button.label, "Approve · 3 items left");
    assert.equal(gate.items.find((item) => item.kind === "missing-spans")?.label, "2 evidence items need a source passage");
  });

  it("flags zero evidence as nothing to index", () => {
    const gate = buildApprovalGate(draft([experience([], ALL_BLOCKS)]), detail(), [], false);
    assert.ok(gate.items.some((item) => item.kind === "no-evidence"));
    assert.equal(gate.button.state, "locked");
  });

  it("adds one item per server field error, skipping ones the gate already covers", () => {
    const gate = buildApprovalGate(draft([experience([evidence(ALL_BLOCKS)])]), detail(), [
      { path: "experiences.0.evidence_items.0.summary", code: "unsupported-claim", message: "Summary is not supported by its span." },
      { path: "review_acknowledgements.warnings", code: "warnings-unacknowledged", message: "Ack warnings." },
      { path: "experiences", code: "no-usable-evidence", message: "No evidence." },
    ], false);
    const errors = gate.items.filter((item) => item.kind === "field-error");
    assert.equal(errors.length, 1);
    assert.equal(errors[0].label, "Summary is not supported by its span.");
    assert.deepEqual(errors[0].target, { kind: "evidence", experienceIndex: 0, evidenceIndex: 0 });
    assert.equal(gate.button.label, "Approve · 1 item left");
  });

  it("groups two or more fixable field errors into one line with a link per error, keeping remaining", () => {
    const gate = buildApprovalGate(draft([experience([evidence(ALL_BLOCKS)])]), detail(), [
      { path: "experiences.0.evidence_items.0.summary", code: "unsupported-claim", message: "Summary is not supported by its span." },
      { path: "experiences.0.title", code: "empty-title", message: "Title is empty." },
    ], false);
    const grouped = gate.items.filter((item) => item.kind === "field-errors");
    assert.equal(grouped.length, 1);
    assert.equal(grouped[0].label, "2 fields need fixing");
    assert.deepEqual(grouped[0].links, [
      { label: "Summary is not supported by its span.", target: { kind: "evidence", experienceIndex: 0, evidenceIndex: 0 } },
      { label: "Title is empty.", target: { kind: "experience", experienceIndex: 0 } },
    ]);
    assert.equal(gate.items.filter((item) => item.kind === "field-error").length, 0);
    assert.equal(gate.remaining, 2);
    assert.equal(gate.button.label, "Approve · 2 items left");
  });

  it("turns stale-version errors into a reload prompt", () => {
    const gate = buildApprovalGate(draft([experience([evidence(ALL_BLOCKS)])]), detail(), [
      { path: "revision", code: "approval-version-conflict", message: "Version changed." },
    ], false);
    assert.equal(gate.items[0].stale, true);
    assert.deepEqual(gate.items[0].target, { kind: "reload" });
    assert.match(gate.items[0].label, /Reload the current draft/);
  });

  it("maps server paths to cards", () => {
    assert.deepEqual(targetForPath("experiences.2.title.value"), { kind: "experience", experienceIndex: 2 });
    assert.deepEqual(targetForPath("other"), { kind: "none" });
  });
});

describe("reviewHeadline (round-3 re-critique F3)", () => {
  it("gives one status line per state", () => {
    assert.deepEqual(reviewHeadline({ state: "blocked", unchecked: 8 }, 3), { tone: "amber", text: "3 left" });
    assert.deepEqual(reviewHeadline({ state: "unchecked", unchecked: 8 }, 0), { tone: "neutral", text: "Nothing blocks approval · 8 experiences not checked yet" });
    assert.deepEqual(reviewHeadline({ state: "unchecked", unchecked: 1 }, 0), { tone: "neutral", text: "Nothing blocks approval · 1 experience not checked yet" });
    assert.deepEqual(reviewHeadline({ state: "ready", unchecked: 0 }, 0), { tone: "green", text: "Ready to approve · every experience checked" });
  });
});

describe("reviewProgress (F1)", () => {
  const clear = { items: [], remaining: 0 };
  const blocked = { items: [{ count: 2 }, { count: 1 }] as never, remaining: 2 };

  it("stays neutral and asks before approving when nothing is checked", () => {
    const progress = reviewProgress(clear, { checked: 0, total: 8 });
    assert.equal(progress.state, "unchecked");
    assert.equal(progress.unchecked, 8);
    assert.equal(progress.percent, 0);
    assert.equal(progress.confirmBeforeApprove, true);
  });

  it("advances the bar as experiences are checked", () => {
    const progress = reviewProgress(clear, { checked: 2, total: 8 });
    assert.equal(progress.state, "unchecked");
    assert.equal(progress.percent, 25);
  });

  it("is ready only with no blockers and every experience checked", () => {
    const progress = reviewProgress(clear, { checked: 8, total: 8 });
    assert.equal(progress.state, "ready");
    assert.equal(progress.percent, 100);
    assert.equal(progress.confirmBeforeApprove, false);
  });

  it("is blocked while blockers remain, even with everything checked", () => {
    const progress = reviewProgress(blocked, { checked: 4, total: 4 });
    assert.equal(progress.state, "blocked");
    assert.equal(progress.done, 1 + 4);
    assert.equal(progress.total, 3 + 4);
    assert.equal(progress.confirmBeforeApprove, false);
  });
});
