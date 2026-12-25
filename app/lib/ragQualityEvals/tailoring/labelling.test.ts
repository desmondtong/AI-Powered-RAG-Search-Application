import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { loadTailoringFixtures } from "./fixtures";
import { agreement, blindItems, labellingSample, parseAnswers, readLabels, renderLabellingPage, storeLabels } from "./labelling";
import { isFaulty } from "./report";
import { loadCriticProbes } from "./probes";
import { probeToScore } from "./bullets";

describe("tailoring judges", () => {
  it("gives a person the same bullets without the scorer's view, and compares the answers", () => {
    const sample = labellingSample(loadCriticProbes().map(probeToScore));
    assert.equal(sample.length, 60);
    const page = renderLabellingPage(sample, loadTailoringFixtures());
    assert.doesNotMatch(page, /tailor-(?!labels)|critic|scorer|held.out|misattributed/i);
    const [[first], [second]] = sample;
    const answers = parseAnswers(`${first}:ok ${second}:faulty`);
    assert.deepEqual(agreement(answers, new Map([[first, true], [second, true]])), { compared: 2, same: 1, share: 0.5, person_faulty: 1, scorer_faulty: 2 });
  });

  it("keeps the second judge's answers once, and counts a fault only when both judges see one", () => {
    const sample = labellingSample(loadCriticProbes().map(probeToScore), 2);
    assert.deepEqual(Object.keys(blindItems(sample, loadTailoringFixtures())[0]).sort(), ["details", "key", "passages", "text"]);
    assert.doesNotMatch(JSON.stringify(blindItems(labellingSample(loadCriticProbes().map(probeToScore)), loadTailoringFixtures(), "first")), /tailor-|critic|baseline|held.out|forbidden|allowed|probe/i);
    const root = mkdtempSync(join(tmpdir(), "second-"));
    try {
      const file = join(root, "labels.jsonl");
      const answer = { key: sample[0][0], answer: "ok", fault: null, words: null, reason: "Said." };
      assert.equal(storeLabels("second", [answer], sample, loadTailoringFixtures(), file), 1);
      assert.equal(readLabels("second", file).size, 1);
      assert.throws(() => storeLabels("second", [answer], sample, loadTailoringFixtures(), file), /Already labelled/);
      assert.throws(() => storeLabels("second", [{ ...answer, key: sample[1][0], answer: "faulty" }], sample, loadTailoringFixtures(), file), /differ/);
      assert.equal(readLabels("first", file).size, 0, "one judge's labels are never read as the other's");
      const first = join(root, "first.jsonl");
      const named = sample[0][1].requirement_ids;
      assert.throws(() => storeLabels("first", [answer], sample, loadTailoringFixtures(), first), /Relevance/);
      assert.throws(() => storeLabels("first", [{ ...answer, relevant: ["R99"] }], sample, loadTailoringFixtures(), first), /Relevance/);
      assert.equal(storeLabels("first", [{ ...answer, relevant: named }], sample, loadTailoringFixtures(), first), 1);
      assert.deepEqual([...readLabels("first", first).values()][0].relevant, named);
    } finally {
      rmSync(root, { recursive: true });
    }
    const label = { fault: "inflated" as const, words: "all", note: "", relevant: [], by: "scorer" as const };
    const second = (fault: "unsupported" | null) => ({ ...label, second: { fault, words: null, note: "" } });
    assert.deepEqual([label, second("unsupported"), second(null), { ...second("unsupported"), fault: null }].map(isFaulty), [true, true, false, false]);
  });
});
