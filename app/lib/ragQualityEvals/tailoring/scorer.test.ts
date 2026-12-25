import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import type { JdFitModelClient } from "../../jdFit/generation";
import { loadTailoringFixtures } from "./fixtures";
import { agreement, blindItems, labellingSample, parseAnswers, readSecondLabels, renderLabellingPage, storeSecondLabels } from "./labelling";
import { isFaulty } from "./report";
import { loadCriticProbes } from "./probes";
import { bulletKey, probeToScore, scoreBullets } from "./scorer";

describe("tailoring scorer", () => {
  it("labels each distinct bullet once and is told nothing about runs, fixtures or probes", async () => {
    const probe = probeToScore(loadCriticProbes()[0]);
    const prompts: string[] = [];
    const client: JdFitModelClient = {
      models: {
        generateContent: async ({ contents }) => {
          prompts.push(contents);
          return { text: JSON.stringify({ fault: "inflated", words: "x", note: "n", relevant_requirement_ids: [...probe.requirement_ids, "R99"] }), candidates: [{ finishReason: "STOP" }] };
        },
      },
    };
    const labels = await scoreBullets([probe, { ...probe }], loadTailoringFixtures(), client, null);
    assert.equal(prompts.length, 1);
    assert.doesNotMatch(prompts[0], /tailor-|critic|baseline|held|forbidden|allowed|probe/i);
    const root = mkdtempSync(join(tmpdir(), "labels-"));
    try {
      const file = join(root, "labels.jsonl");
      await scoreBullets([probe], loadTailoringFixtures(), client, file);
      await scoreBullets([probe], loadTailoringFixtures(), client, file);
      assert.equal(prompts.length, 2, "a stored label is not asked for again");
    } finally {
      rmSync(root, { recursive: true });
    }
    assert.deepEqual(labels.get(bulletKey(probe)), { fault: "inflated", words: "x", note: "n", relevant: probe.requirement_ids, by: "scorer" });
  });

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
    const root = mkdtempSync(join(tmpdir(), "second-"));
    try {
      const file = join(root, "labels.jsonl");
      const answer = { key: sample[0][0], answer: "ok", fault: null, words: null, reason: "Said." };
      assert.equal(storeSecondLabels([answer], sample, loadTailoringFixtures(), file), 1);
      assert.equal(readSecondLabels(file).size, 1);
      assert.throws(() => storeSecondLabels([answer], sample, loadTailoringFixtures(), file), /Already labelled/);
      assert.throws(() => storeSecondLabels([{ ...answer, key: sample[1][0], answer: "faulty" }], sample, loadTailoringFixtures(), file), /differ/);
    } finally {
      rmSync(root, { recursive: true });
    }
    const label = { fault: "inflated" as const, words: "all", note: "", relevant: [], by: "scorer" as const };
    const second = (fault: "unsupported" | null) => ({ ...label, second: { fault, words: null, note: "" } });
    assert.deepEqual([label, second("unsupported"), second(null), { ...second("unsupported"), fault: null }].map(isFaulty), [true, true, false, false]);
  });
});
