import { JD_FIT_MODEL } from "../jdFit/config";

type Env = Record<string, string | undefined>;

function readPositiveInt(env: Env, name: string, fallback: number) {
  const value = Number(env[name]);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

/** Bump when the prompt or its response schema changes. */
export const RESUME_TAILOR_WRITER_PROMPT_VERSION = "resume-tailor-writer-v4";
export const RESUME_TAILOR_CRITIC_PROMPT_VERSION = "resume-tailor-critic-v4";
export const RESUME_TAILOR_CHECKS_VERSION = "resume-tailor-checks-v1";

/** Request limits. */
export const RESUME_TAILOR_MAX_REQUIREMENTS = 40;
export const RESUME_TAILOR_MAX_REQUEST_BYTES = 128 * 1024;
export const RESUME_TAILOR_MAX_REFERENCES = 60;

export const RESUME_TAILOR_MAX_BULLETS = 8;
export const RESUME_TAILOR_MAX_BULLET_CHARACTERS = 220;
export const RESUME_TAILOR_MAX_CITATIONS = 3;
export const RESUME_TAILOR_EVIDENCE_CHARACTERS = 32_000;
/** Model calls of one run, repeats and repairs included. */
export const RESUME_TAILOR_MAX_CALLS = 30;
/** Output of one call, thinking included. */
export const RESUME_TAILOR_MAX_OUTPUT_TOKENS = 8_192;
/** A call that takes longer is stopped and asked once more. */
export const RESUME_TAILOR_CALL_MS = 25_000;
export const RESUME_TAILOR_CONCURRENCY = 4;
export const RESUME_TAILOR_DEADLINE_MS = 90_000;
export const RESUME_TAILOR_REVISIONS = 2;

export interface ResumeTailorSettings {
  writerModel: string;
  criticModel: string;
  /** Rounds after the first draft. */
  revisions: number;
  deadlineMs: number;
}

export function resumeTailorSettings(env: Env = process.env): ResumeTailorSettings {
  const writerModel = env.RESUME_TAILOR_MODEL?.trim() || JD_FIT_MODEL;
  const revisions = Number(env.RESUME_TAILOR_REVISIONS?.trim() || NaN);
  return {
    writerModel,
    criticModel: env.RESUME_TAILOR_CRITIC_MODEL?.trim() || writerModel,
    revisions: Number.isInteger(revisions) && revisions >= 0 && revisions <= 5 ? revisions : RESUME_TAILOR_REVISIONS,
    deadlineMs: readPositiveInt(env, "RESUME_TAILOR_DEADLINE_MS", RESUME_TAILOR_DEADLINE_MS),
  };
}

/** On since the owner's decision of 2026-12-31 (README, "Decision record"). `RESUME_TAILOR=off` turns it off. */
export const RESUME_TAILOR_DEFAULT: "on" | "off" = "on";

export function resumeTailorEnabled(env: Env = process.env) {
  return (env.RESUME_TAILOR?.trim().toLowerCase() || RESUME_TAILOR_DEFAULT) === "on";
}
