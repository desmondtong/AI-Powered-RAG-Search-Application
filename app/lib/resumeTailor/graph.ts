/**
 * The loop (design D3):
 *
 *   START -> write -> check -> critique (one per bullet, in parallel) -> settle -> END, or back to write while bullets are open
 *
 * Nodes never throw: every way of ending sets `end`, and what already passed is kept.
 */
import { END, START, Send, StateGraph } from "@langchain/langgraph";
import type { RunBudget } from "./budget";
import { checkBullet, checkQuote, type DraftBullet, type FailedCheck } from "./checks";
import type { LeftOutReason, Objection } from "./contracts";
import { criticView, type Reviewer } from "./critic";
import type { TailorEvidence } from "./evidence";
import { TailorState, type BulletRecord, type State, type Update } from "./state";
import { flawsIn, verdictOf, type Review, type Verdict } from "./verdict";
import { draftBullets, reviseBullets, writerView, type WriterResponse } from "./writer";

/** What happened, in order, with texts: for evaluation runs and tests only, never for logs or responses. */
export type TailorEvent =
  | { type: "draft"; round: number; bullets: Array<DraftBullet & { bullet_id: string }> }
  | { type: "response"; round: number; responses: WriterResponse[] }
  | { type: "check"; round: number; bullet_id: string; failed: FailedCheck[] }
  | ({ type: "review"; round: number; bullet_id: string; text: string; dispute: BulletRecord["dispute"]; claims: Review["claims"]; relevance: Review["relevance"] } & Verdict)
  | { type: "review-failed"; round: number; bullet_id: string; message: string }
  | { type: "writer-failed"; round: number; message: string };

export interface TailorProgress {
  stage: "writing" | "checking" | "reviewing" | "settled";
  round: number;
  bullets: number;
  passed: number;
}

export interface TailorGraphInput {
  evidence: TailorEvidence;
  budget: RunBudget;
  writerModel: string;
  /** Null switches the review off: bullets then pass on the rule checks alone. For evaluation only. */
  reviewer: Reviewer | null;
  revisions: number;
  now?: Date;
  onProgress?: (progress: TailorProgress) => void;
  onEvent?: (event: TailorEvent) => void;
}

const same = (left: string[], right: string[]) => left.length === right.length && [...left].sort().join() === [...right].sort().join();
const plainText = (text: string) => text.toLowerCase().replace(/\s+/g, " ").trim();

/** The kind a left-out bullet is filed under: a failed check first, then the gravest objection. */
export function reasonFor(objections: Objection[]): LeftOutReason {
  const kinds = ["failed-check", "unsupported", "misattributed", "inflated", "irrelevant"] as const;
  return kinds.find((kind) => objections.some((objection) => objection.kind === kind)) ?? "not-reviewed";
}

const leaveOut = (bullet: BulletRecord, reason: LeftOutReason): BulletRecord => ({ ...bullet, status: "left-out", reason });

/** What the writer's answer makes of an open bullet. */
export function applyResponse(bullet: BulletRecord, response: WriterResponse | undefined, evidence: TailorEvidence): BulletRecord {
  const standing = () => leaveOut(bullet, reasonFor(bullet.objections));
  if (!response) return standing();
  if (response.action === "withdraw") return leaveOut(bullet, "withdrawn");
  if (response.action === "dispute") {
    const passage = bullet.handles.includes(response.handle) ? evidence.passages.find((item) => item.handle === response.handle) : undefined;
    const valid = passage && checkQuote(response.words, passage.text) === "ok" && !bullet.objections.some((objection) => objection.kind === "failed-check");
    // A void dispute answers nothing, so the bullet stays open for the next round.
    return valid ? { ...bullet, status: "drafted", rounds: bullet.rounds + 1, dispute: { handle: response.handle, words: response.words } } : { ...bullet, rounds: bullet.rounds + 1 };
  }
  const { draft } = response;
  const moved = !same(draft.handles, bullet.handles) || !same(draft.requirement_ids, bullet.requirement_ids);
  const onlyChecks = bullet.objections.every((objection) => objection.kind === "failed-check");
  // The same words again are no answer, except where citing another passage is the fix a check asked for.
  if (plainText(draft.text) === plainText(bullet.text) && !(moved && onlyChecks)) return standing();
  return { ...bullet, ...draft, status: "drafted", rounds: bullet.rounds + 1, objections: [], dispute: null };
}

export function buildTailorGraph(input: TailorGraphInput) {
  const { evidence, budget, onEvent } = input;
  const writer = { budget, model: input.writerModel };
  const progress = (stage: TailorProgress["stage"], state: Pick<State, "bullets" | "round">) =>
    input.onProgress?.({ stage, round: state.round, bullets: state.bullets.length, passed: state.bullets.filter((bullet) => bullet.status === "passed").length });

  const write = async (state: State): Promise<Update> => {
    const round = state.round + 1;
    progress("writing", { ...state, round });
    try {
      if (state.round === 0) {
        const drafts = await draftBullets(writerView(state, evidence), writer);
        const bullets = drafts.map((draft, index): BulletRecord => ({ ...draft, bullet_id: `B${index + 1}`, status: "drafted", rounds: 1, objections: [], reason: null }));
        onEvent?.({ type: "draft", round, bullets: bullets.map(({ bullet_id, text, requirement_ids, handles }) => ({ bullet_id, text, requirement_ids, handles })) });
        return { round, bullets };
      }
      const responses = await reviseBullets(writerView(state, evidence), writer);
      onEvent?.({ type: "response", round, responses });
      const answers = new Map(responses.map((response) => [response.bullet_id, response]));
      return { round, bullets: state.bullets.map((bullet) => (bullet.status === "open" ? applyResponse(bullet, answers.get(bullet.bullet_id), evidence) : bullet)) };
    } catch (error) {
      onEvent?.({ type: "writer-failed", round, message: error instanceof Error ? error.message : String(error) });
      if (state.round === 0) return { round, end: "draft-failed" };
      const spent = budget.spent();
      return {
        round,
        bullets: state.bullets.map((bullet) => (bullet.status === "open" ? leaveOut(bullet, spent ? "not-reviewed" : reasonFor(bullet.objections)) : bullet)),
        end: spent ? "out-of-budget" : "done",
      };
    }
  };

  const check = (state: State): Update => {
    progress("checking", state);
    const kept: string[] = state.bullets.filter((bullet) => bullet.status === "passed").map((bullet) => bullet.text);
    const bullets = state.bullets.map((bullet): BulletRecord => {
      if (bullet.status !== "drafted") return bullet;
      const failed = checkBullet(bullet, evidence, { others: kept, now: input.now });
      onEvent?.({ type: "check", round: state.round, bullet_id: bullet.bullet_id, failed });
      if (failed.length === 0) {
        kept.push(bullet.text);
        return { ...bullet, status: "checked" };
      }
      return { ...bullet, status: "open", objections: failed.map(({ words, message }) => ({ words, kind: "failed-check", note: message })), dispute: null };
    });
    return { bullets };
  };

  /** One branch per bullet. It is given that bullet alone, so another one cannot colour its review. */
  const toReview = (state: State) => {
    const checked = input.reviewer ? state.bullets.filter((bullet) => bullet.status === "checked") : [];
    if (checked.length === 0) return "settle";
    progress("reviewing", state);
    return checked.map((bullet) => new Send("critique", { bullets: [bullet], round: state.round }));
  };

  const critique = async ({ bullets: [bullet], round }: Pick<State, "bullets" | "round">): Promise<Update> => {
    const { bullet_id } = bullet;
    try {
      const review = await input.reviewer!.review({ view: criticView(bullet, evidence), writer: () => writerView({ bullets: [], round: 0 }, evidence), budget, flaws: (given) => flawsIn(given, bullet.handles, evidence) });
      const verdict = verdictOf(review, bullet, evidence);
      onEvent?.({ type: "review", round, bullet_id, text: bullet.text, dispute: bullet.dispute, ...review, ...verdict });
      return { reviews: [{ bullet_id, round, verdict }] };
    } catch (error) {
      onEvent?.({ type: "review-failed", round, bullet_id, message: error instanceof Error ? error.message : String(error) });
      return { reviews: [{ bullet_id, round, verdict: null }] };
    }
  };

  const settle = (state: State): Update => {
    const reviews = new Map(state.reviews.filter((review) => review.round === state.round).map((review) => [review.bullet_id, review]));
    const count = (status: BulletRecord["status"], from = state.bullets) => from.filter((bullet) => bullet.status === status).length;
    let bullets = state.bullets.map((bullet): BulletRecord => {
      if (bullet.status !== "checked") return bullet;
      const passed = { ...bullet, status: "passed" as const, objections: [], dispute: null };
      if (!input.reviewer) return passed;
      const verdict = reviews.get(bullet.bullet_id)?.verdict;
      if (!verdict) return leaveOut({ ...bullet, dispute: null }, "not-reviewed");
      if (verdict.objections.length > 0) return { ...bullet, status: "open", objections: verdict.objections, dispute: null };
      // A requirement the bullet does not help with is taken off it.
      return { ...passed, requirement_ids: bullet.requirement_ids.filter((id) => verdict.relevant.includes(id)) };
    });
    const round = {
      round: state.round,
      drafted: state.bullets.filter((bullet) => bullet.rounds === state.round).length,
      failed_checks: count("open"),
      objected: count("open", bullets) - count("open"),
      disputed: state.bullets.filter((bullet) => bullet.status === "checked" && bullet.dispute).length,
      passed: count("passed", bullets) - count("passed"),
    };
    const again = count("open", bullets) > 0 && state.round <= input.revisions;
    const failed = [...reviews.values()].some((review) => !review.verdict);
    const cut = budget.spent() && (again || failed);
    const end = cut ? "out-of-budget" : again ? null : "done";
    if (end) bullets = bullets.map((bullet) => (bullet.status === "open" ? leaveOut(bullet, reasonFor(bullet.objections)) : bullet));
    progress("settled", { round: state.round, bullets });
    const nothingReviewed = state.reviews.length > 0 && state.reviews.every((review) => !review.verdict);
    return { bullets, end: end === "done" && nothingReviewed ? "review-failed" : end, log: [round] };
  };

  return (
    new StateGraph(TailorState)
      .addNode("write", write)
      .addNode("check", check)
      .addNode("critique", critique)
      .addNode("settle", settle)
      .addEdge(START, "write")
      .addConditionalEdges("write", (state) => (state.end ? END : "check"), ["check", END])
      .addConditionalEdges("check", toReview, ["critique", "settle"])
      .addEdge("critique", "settle")
      .addConditionalEdges("settle", (state) => (state.end ? END : "write"), ["write", END])
      // Without this, a run inside another graph's step would use that graph's saver.
      .compile({ checkpointer: false })
  );
}
