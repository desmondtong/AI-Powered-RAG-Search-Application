import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { likelyBlockId, passageSpan, splitSentences } from "./passages";
import type { SourceBlock } from "./types";

describe("splitSentences (F3)", () => {
  it("splits on stops followed by a capital and keeps exact offsets", () => {
    const text = "Built the Atlas pipeline. Cut costs by 40%! Did it work? Yes.";
    const parts = splitSentences(text);
    assert.deepEqual(parts.map((part) => part.text), ["Built the Atlas pipeline.", "Cut costs by 40%!", "Did it work?", "Yes."]);
    for (const part of parts) assert.equal(text.slice(part.start, part.end), part.text);
  });

  it("does not split after abbreviations, initials or decimals", () => {
    const text = "Worked with e.g. Kafka and J. Smith on v2.5 releases. Shipped it.";
    assert.deepEqual(splitSentences(text).map((part) => part.text), ["Worked with e.g. Kafka and J. Smith on v2.5 releases.", "Shipped it."]);
  });

  it("treats line breaks as boundaries and trims whitespace", () => {
    const text = "  Led a team of five\n- Built CI pipelines  \n";
    const parts = splitSentences(text);
    assert.deepEqual(parts.map((part) => part.text), ["Led a team of five", "- Built CI pipelines"]);
    for (const part of parts) assert.equal(text.slice(part.start, part.end), part.text);
  });

  it("returns one sentence for text without a boundary and none for blank text", () => {
    assert.equal(splitSentences("Python, Go, SQL").length, 1);
    assert.deepEqual(splitSentences("   "), []);
  });

  it("keeps a closing quote with its sentence", () => {
    assert.deepEqual(splitSentences('He said "ship it." Then we did.').map((part) => part.text), ['He said "ship it."', "Then we did."]);
  });
});

const BLOCKS: SourceBlock[] = [
  { block_id: "b-head", order: 0, text: "Experience" },
  { block_id: "b-atlas", order: 1, text: "Built the Atlas ingestion pipeline in Python and Kafka." },
  { block_id: "b-mentor", order: 2, text: "Mentored two engineers." },
];

describe("likelyBlockId (F3, F26)", () => {
  it("prefers a block the item already cites", () => {
    assert.equal(likelyBlockId({ summary: "Mentoring", source_refs: [{ block_id: "b-atlas", start: 0, end: 5 }] }, BLOCKS), "b-atlas");
  });

  it("picks the block sharing the most words with the summary and skills", () => {
    assert.equal(likelyBlockId({ summary: "Ingestion pipeline", source_refs: [], skills: ["Kafka"] }, BLOCKS), "b-atlas");
    assert.equal(likelyBlockId({ summary: "Mentored engineers", source_refs: [] }, BLOCKS), "b-mentor");
  });

  it("falls back to the first unassigned block, skipping disposed ones", () => {
    const options = { unassigned: new Set(["b-mentor"]), disposed: new Set(["b-head"]) };
    assert.equal(likelyBlockId({ summary: "Unrelated words entirely", source_refs: [] }, BLOCKS, options), "b-mentor");
  });

  it("returns null without blocks", () => {
    assert.equal(likelyBlockId({ summary: "x", source_refs: [] }, []), null);
  });
});

describe("passageSpan", () => {
  it("covers a whole paragraph or one sentence", () => {
    assert.deepEqual(passageSpan(BLOCKS[2]), { block_id: "b-mentor", start: 0, end: 23 });
    assert.deepEqual(passageSpan(BLOCKS[1], { start: 6, end: 11 }), { block_id: "b-atlas", start: 6, end: 11 });
  });
});
