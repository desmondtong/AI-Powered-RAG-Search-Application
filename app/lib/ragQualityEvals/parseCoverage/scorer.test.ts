import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildExperienceExtractionSnapshot } from "../../experience/extractionSnapshot";
import { loadParseCoverageFixtures, type ParseCoverageFixture } from "./fixtures";
import { aggregateParseCoverage, alignBlocks, scoreParseCoverage, type ParsedDraftCoverage } from "./scorer";

function snapshotOf(fixture: ParseCoverageFixture) {
  return buildExperienceExtractionSnapshot({
    sourceId: `fixture-${fixture.fixture_id}`,
    extractionSnapshotId: `snapshot-${fixture.fixture_id}`,
    originalFileName: `${fixture.fixture_id}.docx`,
    originalFileType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    byteSha256: "sha256:test",
    segments: [{ text: fixture.blocks.map((block) => block.text).join("\n\n") }],
  });
}

function fixture(id: string) {
  return loadParseCoverageFixtures().find((entry) => entry.fixture_id === id)!;
}

describe("parse coverage fixtures", () => {
  it("cover the observed document patterns with every paragraph labelled", () => {
    const fixtures = loadParseCoverageFixtures();
    assert.deepEqual(fixtures.map((entry) => entry.fixture_id).sort(), ["goal-scope-reflection", "label-prefixed-project", "long-multi-project", "profile-subsections", "spoken-interview-notes"]);
    const all = fixtures.flatMap((entry) => entry.blocks.map((block) => block.text)).join("\n");
    for (const label of ["Goal:", "Scope:", "Reflection:", "Organization:", "Period:", "Bachelor of"]) assert.ok(all.includes(label), label);
    const longText = fixture("long-multi-project").blocks.map((block) => block.text).join("\n\n");
    assert.ok(longText.length > 9_500, `long fixture is ${longText.length} characters`);
    const profile = fixture("profile-subsections");
    assert.ok(profile.blocks.filter((block) => block.text.startsWith("Organization:")).length >= 3, "three sub-sections each state an organization");
  });

  it("extract to exactly one retained block per paragraph", () => {
    for (const entry of loadParseCoverageFixtures()) {
      const snapshot = snapshotOf(entry);
      assert.equal(alignBlocks(entry, snapshot).length, entry.blocks.length, entry.fixture_id);
    }
  });

  it("are synthetic", () => {
    const all = loadParseCoverageFixtures().flatMap((entry) => entry.blocks.map((block) => block.text)).join("\n").toLowerCase();
    for (const word of ["bytedance", "apaas", "payroll", "hrop"]) assert.ok(!all.includes(word), word);
  });
});

describe("parse coverage scorer (harness check over scripted drafts)", () => {
  const entry = fixture("label-prefixed-project");
  const snapshot = snapshotOf(entry);
  const aligned = alignBlocks(entry, snapshot);
  const id = (position: number) => snapshot.blocks[position - 1].block_id;

  it("scores a draft from before dispositions: unassigned headings count as structural, unassigned content as missed", () => {
    const draft: ParsedDraftCoverage = {
      blocks: snapshot.blocks,
      unreferencedBlocks: [id(1), id(7), id(15)],
      checkpoints: [{ stage: "structured-generation", status: "completed" }],
    };
    const score = scoreParseCoverage(aligned, draft);
    assert.equal(score.predates_dispositions, true);
    assert.deepEqual(score.missed_positions, [7, 15]);
    assert.equal(score.metrics.missed_content, 2);
    assert.equal(score.metrics.content_recall, 0.8);
    assert.equal(score.metrics.structural_handled, 1);
    assert.equal(score.metrics.unassigned_blocks, 3);
    assert.equal(score.metrics.gap_check_used, 0);
  });

  it("scores a draft with dispositions: excluded content is missed, a disposed heading is handled, gap check is reported", () => {
    const draft: ParsedDraftCoverage = {
      blocks: snapshot.blocks,
      unreferencedBlocks: [id(3)],
      structuralBlocks: [id(1)],
      excludedBlocks: [id(15)],
      checkpoints: [
        { stage: "structured-generation", status: "completed" },
        { stage: "gap-check", status: "completed", detail: { attempted: 2, resolved: 1 } },
      ],
    };
    const score = scoreParseCoverage(aligned, draft);
    assert.equal(score.predates_dispositions, false);
    assert.deepEqual(score.missed_positions, [3, 15]);
    assert.equal(score.metrics.excluded_content, 1);
    assert.equal(score.metrics.metadata_recall, 0.75);
    assert.equal(score.metrics.structural_handled, 1);
    assert.equal(score.metrics.unassigned_blocks, 1);
    assert.deepEqual(score.gap_check, { attempted: true, status: "completed", resolved: 1 });
  });

  it("pools counts across fixtures", () => {
    const perfect = scoreParseCoverage(aligned, { blocks: snapshot.blocks, unreferencedBlocks: [], structuralBlocks: [], excludedBlocks: [], checkpoints: [] });
    const lossy = scoreParseCoverage(aligned, { blocks: snapshot.blocks, unreferencedBlocks: [id(7)], checkpoints: [] });
    const aggregate = aggregateParseCoverage([perfect, lossy]);
    assert.equal(aggregate.missed_content, 1);
    assert.equal(aggregate.content_recall, 0.95);
  });

  it("refuses a draft whose blocks do not line up with the fixture paragraphs", () => {
    assert.throws(() => alignBlocks(entry, { blocks: snapshot.blocks.slice(1) }), /expected 15 blocks/);
  });
});
