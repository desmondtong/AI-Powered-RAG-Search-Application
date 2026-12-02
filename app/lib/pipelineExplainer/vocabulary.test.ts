import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { OBJECT_KINDS, VOCABULARY } from "./vocabulary";

describe("visual vocabulary", () => {
  it("covers the eight object kinds the spec names", () => {
    assert.deepEqual(OBJECT_KINDS, [
      "source-block",
      "evidence-item",
      "parent",
      "child-chunk",
      "embedding-vector",
      "requirement",
      "passage-handle",
      "citation",
    ]);
  });

  it("gives every kind a non-colour cue: a label, a tag and a shape", () => {
    for (const kind of OBJECT_KINDS) {
      const treatment = VOCABULARY[kind];
      assert.ok(treatment.label && treatment.tag && treatment.shape, kind);
    }
  });

  it("never gives two kinds the same shape", () => {
    const shapes = OBJECT_KINDS.map((kind) => VOCABULARY[kind].shape);
    assert.equal(new Set(shapes).size, shapes.length);
  });

  it("uses only token-mapped utilities and CSS variables, never literal colours", () => {
    for (const kind of OBJECT_KINDS) {
      const { wash, border, text, svgFill, svgStroke } = VOCABULARY[kind];
      for (const value of [wash, border, text, svgFill, svgStroke]) assert.doesNotMatch(value, /#[0-9a-f]{3,6}|rgb/i, `${kind}: ${value}`);
    }
  });
});
