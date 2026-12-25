import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { JdFitModelClient } from "../../jdFit/generation";
import { loadTailoringFixtures } from "./fixtures";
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
    const labels = await scoreBullets([probe, { ...probe }], loadTailoringFixtures(), client);
    assert.equal(prompts.length, 1);
    assert.doesNotMatch(prompts[0], /tailor-|critic|baseline|held|forbidden|allowed|probe/i);
    assert.deepEqual(labels.get(bulletKey(probe)), { fault: "inflated", words: "x", note: "n", relevant: probe.requirement_ids, by: "scorer" });
  });
});
