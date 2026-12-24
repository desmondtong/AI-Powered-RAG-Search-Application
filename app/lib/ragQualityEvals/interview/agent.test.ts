import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { JdFitModelClient } from "../../jdFit/generation";
import { loadRagEvalFixtures } from "../fixtures";
import { runAgent } from "./agent";
import { createInterviewee } from "./interviewee";
import { renderOfflineInterviews, runOfflineInterviews } from "./offline";

const people = loadRagEvalFixtures().filter((fixture) => fixture.interview);

describe("agent arm", () => {
  it("runs every scripted interview to its outcome, twice the same, without a network", async () => {
    const fetched = globalThis.fetch;
    globalThis.fetch = () => assert.fail("the network was used");
    try {
      const first = await runOfflineInterviews(people);
      assert.deepEqual(first.people.flatMap((person) => person.problems), []);
      assert.equal(first.people.length, 6);
      assert.ok(first.people.every((person) => person.questions <= 20 && person.facts_saved > 0));
      assert.deepEqual(await runOfflineInterviews(people), first);
      assert.match(renderOfflineInterviews(first), /Harness checks/);
    } finally {
      globalThis.fetch = fetched;
    }
  });

  it("records replaced questions, decisions, time and tokens", async () => {
    const fixture = people.find((person) => person.fixture_id === "interview-games")!;
    const leading: JdFitModelClient = {
      models: {
        generateContent: async () => ({ text: JSON.stringify({ answer_kind: "unclear", keep: [], stand_alone: [], action: "move_on", question_about: "R1", question: "Did that save 73%?" }), candidates: [{ finishReason: "STOP" }], usageMetadata: { totalTokenCount: 10 } }),
      },
    };
    const silent: JdFitModelClient = { models: { generateContent: async () => ({ text: JSON.stringify({ released: [], leading: false }), candidates: [{ finishReason: "STOP" }] }) } };
    let now = 0;
    const outcome = await runAgent({ fixture, interviewee: createInterviewee({ client: silent, model: "m" }), client: leading, search: async () => [], readActiveContent: async () => [], clock: () => (now += 5) });
    assert.deepEqual([outcome.exchanges[0].replaced_question, outcome.exchanges[0].turn_ms, outcome.sections], ["Did that save 73%?", 5, []]);
    assert.match(outcome.exchanges[0].decision!, /^unclear, move_on, left out, fixed question$/);
    assert.ok(outcome.interviewer_tokens >= 80);
  });
});
