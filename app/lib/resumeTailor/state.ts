/** State of one run (design D3): typed records only. There is no message history; each agent's prompt is built from this by its own view. */
import { ReducedValue, StateSchema } from "@langchain/langgraph";
import { z } from "zod";
import type { Objection, LeftOutReason, TailorRound } from "./contracts";
import type { Verdict } from "./verdict";

export type BulletStatus =
  /** Written or revised, not yet checked. */
  | "drafted"
  /** Passed the rule checks. */
  | "checked"
  /** Has problems the writer may still answer. */
  | "open"
  | "passed"
  | "left-out";

export interface BulletRecord {
  bullet_id: string;
  text: string;
  requirement_ids: string[];
  handles: string[];
  status: BulletStatus;
  /** Rounds this bullet went through. */
  rounds: number;
  objections: Objection[];
  reason: LeftOutReason | null;
  /** Checked words of a cited passage that the writer answered an objection with, for the next review. */
  dispute?: { handle: string; words: string } | null;
}

/** One review of one bullet; `verdict` is null when it failed. */
export interface ReviewRecord {
  bullet_id: string;
  round: number;
  verdict: Verdict | null;
}

/** Why the run stopped before every bullet was settled, or before it had any. */
export type RunEnd = "done" | "out-of-budget" | "draft-failed" | "review-failed";

const record = <T>() => z.custom<T>((value) => value !== undefined);

export const TailorState = new StateSchema({
  bullets: z.array(record<BulletRecord>()).default(() => []),
  round: z.number().int().default(0),
  log: new ReducedValue(z.array(record<TailorRound>()).default(() => []), {
    inputSchema: z.array(record<TailorRound>()),
    reducer: (current: TailorRound[], next: TailorRound[]) => [...current, ...next],
  }),
  /** Written by parallel branches, one per bullet. */
  reviews: new ReducedValue(z.array(record<ReviewRecord>()).default(() => []), {
    inputSchema: z.array(record<ReviewRecord>()),
    reducer: (current: ReviewRecord[], next: ReviewRecord[]) => [...current, ...next],
  }),
  end: record<RunEnd | null>().default(null),
});
export type State = typeof TailorState.State;
export type Update = typeof TailorState.Update;
