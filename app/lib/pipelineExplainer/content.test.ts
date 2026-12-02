import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { ACTS, FIGURES, STAGES, type FigureId } from "./content";

describe("explainer content", () => {
  it("has the three acts in order with stable anchors", () => {
    assert.deepEqual(ACTS.map((act) => [act.id, act.title]), [
      ["ingest", "Ingest"],
      ["index", "Index"],
      ["retrieve", "Retrieve and judge"],
    ]);
  });

  it("gives every act a misconception callout and an In the code list of real files", () => {
    for (const act of ACTS) {
      assert.ok(act.sections.some((section) => section.callout), `${act.id} has no callout`);
      assert.ok(act.inTheCode.length > 0, `${act.id} has no In the code list`);
      for (const entry of act.inTheCode) {
        assert.ok(existsSync(path.join(process.cwd(), entry.path)), `${act.id}: ${entry.path} does not exist`);
      }
    }
  });

  it("gives every figure a title and at least one caption, and places each figure exactly once", () => {
    const placed = ACTS.flatMap((act) => act.sections.map((section) => section.figure).filter(Boolean)) as FigureId[];
    assert.deepEqual([...placed].sort(), (Object.keys(FIGURES) as FigureId[]).sort());
    assert.equal(new Set(placed).size, placed.length);
    for (const [id, figure] of Object.entries(FIGURES)) {
      assert.ok(figure.title.trim(), `${id} has no title`);
      assert.ok(figure.steps.length > 0 && figure.steps.every((step) => step.trim()), `${id} has an empty caption`);
    }
  });

  it("has overview stages in pipeline order, each pointing at a section on the page", () => {
    assert.deepEqual(STAGES.map((stage) => stage.label), ["Extract", "Parse", "Review", "Index", "Search", "Judge", "Cite"]);
    const anchors = new Set(ACTS.flatMap((act) => act.sections.map((section) => section.id)));
    for (const stage of STAGES) assert.ok(anchors.has(stage.anchor), `${stage.label} points at missing #${stage.anchor}`);
  });

  it("has unique section anchors that do not collide with the act anchors", () => {
    const ids = ACTS.flatMap((act) => act.sections.map((section) => section.id));
    assert.equal(new Set(ids).size, ids.length);
    for (const act of ACTS) assert.ok(!ids.includes(act.id));
  });
});
