type Env = Record<string, string | undefined>;

function readPositiveInt(env: Env, name: string, fallback: number) {
  const value = Number(env[name]);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

export const GAP_INTERVIEW_PROMPT_VERSION = "gap-interview-v4";
/** Raise it when a saved interview can no longer be continued by the graph. */
export const GAP_INTERVIEW_FORMAT_VERSION = 1;

/** One answer fits in one source block. */
export const GAP_INTERVIEW_MAX_ANSWER_CHARACTERS = 2_000;
export const GAP_INTERVIEW_MAX_QUESTION_CHARACTERS = 300;
/** Instructions and data of one model call together. */
export const GAP_INTERVIEW_PROMPT_CHARACTERS = 16_000;
export const GAP_INTERVIEW_MAX_OUTPUT_TOKENS = 1_024;
/** One model attempt, all attempts of a turn, and the whole turn. What remains is for reading the user's files. */
export const GAP_INTERVIEW_CALL_MS = 20_000;
export const GAP_INTERVIEW_MODEL_MS = 40_000;
export const GAP_INTERVIEW_SEARCH_MS = 12_000;
export const GAP_INTERVIEW_TURN_MS = 60_000;
export const GAP_INTERVIEW_LEASE_SECONDS = 120;
/** Passages kept per requirement, so that the agent knows what the files already say. */
export const GAP_INTERVIEW_PASSAGES = 3;
export const GAP_INTERVIEW_PASSAGE_CHARACTERS = 400;

export interface GapInterviewLimits {
  requirements: number;
  questionsPerRequirement: number;
  questions: number;
}

/** Limits come from here on every turn, never from the saved state, which a demo visitor can change. */
export function gapInterviewLimits(demo: boolean, env: Env = process.env): GapInterviewLimits {
  return {
    requirements: readPositiveInt(env, "GAP_INTERVIEW_MAX_REQUIREMENTS", 8),
    questionsPerRequirement: readPositiveInt(env, "GAP_INTERVIEW_QUESTIONS_PER_REQUIREMENT", 3),
    questions: readPositiveInt(env, "GAP_INTERVIEW_MAX_QUESTIONS", demo ? 10 : 20),
  };
}

export function gapInterviewTtlSeconds(env: Env = process.env) {
  return readPositiveInt(env, "GAP_INTERVIEW_EXPIRY_DAYS", 30) * 24 * 60 * 60;
}

/** Off unless `GAP_INTERVIEWER=on`, until the evaluation's decision rule passes. */
export function gapInterviewsEnabled(env: Env = process.env) {
  return (env.GAP_INTERVIEWER ?? "").trim().toLowerCase() === "on";
}
