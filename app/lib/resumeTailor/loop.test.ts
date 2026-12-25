import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { END, MemorySaver, START, StateGraph, StateSchema } from "@langchain/langgraph";
import { z } from "zod";
import { JdFitDeadline } from "../jdFit/generation";
import { RESUME_TAILOR_CRITIC_PROMPT_VERSION, resumeTailorSettings } from "./config";
import { ResumeTailorError } from "./contracts";
import type { CriticView } from "./critic";
import type { TailorEvent } from "./graph";
import { runTailoring, summariseTailoring, type TailorOptions } from "./index";
import { approval, bullet, objection, scriptedAgents, testReads, testRequest } from "./testing";

const TEXTS = ["Built the search page for the shop.", "Wrote the import job for suppliers.", "Piloted the app in one store.", "Fixed the login form.", "Drew the floor plan.", "Moved the archive to disk."];
const reads = () => testReads([{ id: "job", passages: TEXTS.map((text) => ({ text })) }]);
const request = testRequest([{ text: "Build web apps", cites: TEXTS.map((_, index) => `job-${index + 1}`) }, { text: "Run pilots", cites: ["job-3"] }]);
const good = (index: number, requirements = ["R1"]) => bullet(TEXTS[index - 1], [`E${index}`], requirements);
const wide = bullet("Piloted the app in stores.", ["E3"], ["R2"]);
const respond = (...responses: Array<Record<string, unknown>>) => ({ responses });
const revise = (id: string, draft: ReturnType<typeof bullet>) => ({ bullet_id: id, action: "revise", ...draft });
const dispute = (words: string, handle = "E3") => ({ bullet_id: "B1", action: "dispute", dispute_handle: handle, dispute_words: words });
const strict = (view: CriticView) => (view.bullet.includes("in stores") ? objection(view, "in stores", "inflated") : approval(view));

function run(writer: Parameters<typeof scriptedAgents>[0], critic: Parameters<typeof scriptedAgents>[1], options: Partial<TailorOptions> = {}) {
  const agents = scriptedAgents(writer, critic);
  const events: TailorEvent[] = [];
  return { ...agents, events, result: runTailoring(request, { reads: reads(), client: agents.client, settings: resumeTailorSettings({}), onEvent: (event) => events.push(event), ...options }) };
}
const failure = (code: string) => (error: unknown) => error instanceof ResumeTailorError && error.code === code && error.retryable;

describe("review loop", () => {
  it("reviews each bullet alone, at most four at a time, and passes what is proven", async () => {
    const { seen, result } = run([{ bullets: [1, 2, 3, 4, 5, 6].map((index) => good(index)) }], approval);
    const response = await result;
    assert.equal(response.bullets.length, 6);
    assert.equal(seen.critic.length, 6);
    assert.equal(seen.most, 4);
    for (const view of seen.critic) assert.equal(TEXTS.filter((text) => view.bullet === text).length, 1);
    assert.deepEqual([response.diagnostics.versions.critic, response.diagnostics.models.critic, response.diagnostics.counts.model_calls], [RESUME_TAILOR_CRITIC_PROMPT_VERSION, response.diagnostics.models.writer, 7]);
  });

  it("sends an objection back, reviews the new wording, and never changes a passed bullet", async () => {
    const { seen, result } = run(
      [{ bullets: [wide, good(1)] }, respond(revise("B1", good(3, ["R2"])), revise("B2", bullet("Changed.", ["E1"])), revise("B9", good(4)))],
      strict,
    );
    const response = await result;
    assert.deepEqual(response.bullets.map((item) => [item.bullet_id, item.text, item.rounds]), [["B1", TEXTS[2], 2], ["B2", TEXTS[0], 1]]);
    assert.deepEqual(response.rounds, [{ round: 1, drafted: 2, failed_checks: 0, objected: 1, disputed: 0, passed: 1 }, { round: 2, drafted: 1, failed_checks: 0, objected: 0, disputed: 0, passed: 1 }]);
    assert.deepEqual((seen.writer[1].open_bullets as Array<{ problems: unknown }>)[0].problems, [{ words: "in stores", kind: "inflated", note: "Not in stores." }]);
    assert.equal(seen.critic.length, 3);
  });

  it("lets the writer withdraw, and takes the same words without a dispute as giving up", async () => {
    const reason = async (answer: Record<string, unknown>) => (await run([{ bullets: [wide] }, respond(answer)], strict).result).left_out.map((item) => item.reason);
    assert.deepEqual(await reason({ bullet_id: "B1", action: "withdraw" }), ["withdrawn"]);
    assert.deepEqual(await reason(revise("B1", wide)), ["inflated"]);
  });

  it("shows disputed words to the critic without the objection, which may then pass the bullet", async () => {
    const { seen, result } = run([{ bullets: [good(3, ["R2"])] }, respond(dispute("in one store"))], (view, attempt) => (attempt === 1 ? objection(view, "one store", "unsupported") : approval(view)));
    const response = await result;
    assert.deepEqual([response.bullets.length, response.rounds[1].disputed], [1, 1]);
    assert.equal(seen.critic[0].read_again, undefined);
    assert.deepEqual(seen.critic[1].read_again, { handle: "E3", words: "in one store" });
    assert.doesNotMatch(JSON.stringify(seen.critic[1]), /unsupported|Not one store/);
  });

  it("ignores a dispute with invented words, and gives the critic the last word at the limit", async () => {
    const void_ = run([{ bullets: [wide] }, respond(dispute("in many stores")), respond(dispute("in one shop"))], strict);
    assert.deepEqual((await void_.result).left_out.map((item) => item.reason), ["inflated"]);
    assert.equal(void_.seen.critic.length, 1);
    const stubborn = run([{ bullets: [wide] }, respond(dispute("in one store")), respond(dispute("in one store")), respond(dispute("in one store"))], strict);
    const response = await stubborn.result;
    assert.deepEqual([stubborn.seen.writer.length, stubborn.seen.critic.length, response.bullets.length], [3, 3, 0]);
    assert.deepEqual(response.left_out[0].objections, [{ words: "in stores", kind: "inflated", note: "Not in stores." }]);
  });

  it("takes off a requirement the bullet does not help with", async () => {
    const { result } = run([{ bullets: [good(1, ["R1", "R2"])] }], (view) => ({ ...approval(view), relevance: view.requirements.map(({ id }) => ({ requirement_id: id, relevant: id === "R1", note: "" })) }));
    const response = await result;
    assert.deepEqual([response.bullets[0].requirement_ids, response.uncovered_requirement_ids], [["R1"], ["R2"]]);
  });

  it("keeps every claim, quote, objection and dispute in the events", async () => {
    const { events, result } = run([{ bullets: [wide] }, respond(dispute("in one store")), respond(revise("B1", good(3, ["R2"])))], strict);
    await result;
    assert.deepEqual(events.map((event) => event.type), ["draft", "check", "review", "response", "check", "review", "response", "check", "review"]);
    const [first, second] = events.filter((event) => event.type === "review");
    assert.deepEqual([first.claims.length, first.claims[0].quote, first.objections[0].words, second.dispute], [2, TEXTS[2], "in stores", { handle: "E3", words: "in one store" }]);
  });
});

describe("review failures and limits", () => {
  const skips = (view: CriticView) => ({ ...approval(view), claims: approval(view).claims.map((claim) => ({ ...claim, words: view.bullet.split(" ")[0] })) });

  it("asks once more for an incomplete review, then leaves that bullet out as not reviewed", async () => {
    const repaired = run([{ bullets: [good(1)] }], (view, attempt) => (attempt === 1 ? skips(view) : approval(view)));
    assert.equal((await repaired.result).bullets.length, 1);
    const { seen, result } = run([{ bullets: [good(1), good(2)] }], (view) => (view.bullet === TEXTS[0] ? skips(view) : approval(view)));
    const response = await result;
    assert.equal(seen.critic.length, 3);
    assert.deepEqual([response.bullets.length, response.left_out[0].reason, response.diagnostics.counts.failed_reviews, response.completion], [1, "not-reviewed", 1, "complete"]);
  });

  it("sends proof that cannot be found back once, then counts the claim as unsupported", async () => {
    const invented = (view: CriticView) => ({ ...approval(view), claims: approval(view).claims.map((claim) => ({ ...claim, quote: "Built everything" })) });
    assert.equal((await run([{ bullets: [good(1)] }], (view, attempt) => (attempt === 1 ? invented(view) : approval(view))).result).bullets.length, 1);
    const { seen, result } = run([{ bullets: [good(1)] }, respond({ bullet_id: "B1", action: "withdraw" })], invented);
    assert.equal((await result).bullets.length, 0);
    assert.equal(seen.critic.length, 2);
    assert.equal((seen.writer[1].open_bullets as Array<{ problems: Array<{ kind: string }> }>)[0].problems[0].kind, "unsupported");
  });

  it("fails with a retryable error when nothing could be reviewed", async () => {
    await assert.rejects(run([{ bullets: [good(1), good(2)] }], () => new Error("503")).result, failure("review-failed"));
  });

  it("returns what passed when calls run out, and nothing unreviewed as ready", async () => {
    const { result } = run([{ bullets: [good(1), good(2), good(3)] }], approval, { maxCalls: 2 });
    const response = await result;
    assert.deepEqual([response.completion, response.bullets.length, response.left_out.map((item) => item.reason)], ["partial", 1, ["not-reviewed", "not-reviewed"]]);
  });

  it("returns what passed when time runs out during a revision", async () => {
    let now = 0;
    const { result } = run([{ bullets: [wide, good(1)] }, () => ((now = 2_000), new Error("late"))], strict, { clock: () => now, deadline: new JdFitDeadline(1_000, () => now) });
    const response = await result;
    assert.deepEqual([response.completion, response.bullets.length, response.left_out[0].reason], ["partial", 1, "not-reviewed"]);
  });

  it("stops on an abort during a review", async () => {
    const abort = new AbortController();
    const { result } = run([{ bullets: [good(1)] }], () => (abort.abort(), new Error("aborted")), { signal: abort.signal });
    await assert.rejects(result, (error: unknown) => error instanceof ResumeTailorError && error.code === "tailoring-cancelled");
  });
});

describe("use by another agent", () => {
  it("reports progress as counts and summarises without text", async () => {
    const progress: unknown[] = [];
    const response = await run([{ bullets: [wide, good(1)] }, respond({ bullet_id: "B1", action: "withdraw" })], strict, { onProgress: (item) => progress.push(item) }).result;
    assert.deepEqual(progress.slice(0, 4), [
      { stage: "writing", round: 1, bullets: 0, passed: 0 },
      { stage: "checking", round: 1, bullets: 2, passed: 0 },
      { stage: "reviewing", round: 1, bullets: 2, passed: 0 },
      { stage: "settled", round: 1, bullets: 2, passed: 1 },
    ]);
    const summary = summariseTailoring(response);
    assert.deepEqual([summary.ready, summary.left_out, summary.uncovered_requirement_ids], [1, { withdrawn: 1 }, ["R2"]]);
    for (const text of [JSON.stringify(progress), JSON.stringify(summary), JSON.stringify(response.diagnostics)]) assert.doesNotMatch(text, /store|search/i);
  });

  it("runs inside a step of a graph that has a saver, and saves nothing there", async () => {
    const saver = new MemorySaver();
    const outer = new StateGraph(new StateSchema({ ready: z.number().default(0) }))
      .addNode("tailor", async () => ({ ready: (await run([{ bullets: [good(1), good(2)] }], approval).result).bullets.length }))
      .addEdge(START, "tailor")
      .addEdge("tailor", END)
      .compile({ checkpointer: saver });
    const state = await outer.invoke({}, { configurable: { thread_id: "outer" } });
    assert.equal(state.ready, 2);
    for await (const item of saver.list({ configurable: { thread_id: "outer" } })) assert.doesNotMatch(JSON.stringify(item), /search page/);
  });
});
