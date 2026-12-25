/** State of one run (design D3): typed records only. There is no message history; each agent's prompt is built from this by its own view. */
import { ReducedValue, StateSchema } from "@langchain/langgraph";
import { z } from "zod";
import type { Objection, LeftOutReason, TailorRound } from "./contracts";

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
  end: record<RunEnd | null>().default(null),
});
export type State = typeof TailorState.State;
export type Update = typeof TailorState.Update;
