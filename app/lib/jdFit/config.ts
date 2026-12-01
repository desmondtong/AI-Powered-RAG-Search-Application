function readPositiveInt(name: string, fallback: number) {
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

export const JD_FIT_MODEL =
  process.env.JD_FIT_MODEL || process.env.GEMINI_GENERATION_MODEL || "gemini-flash-lite-latest";
export const JD_FIT_REQUIREMENT_PROMPT_VERSION = "jd-fit-requirements-v1";
/**
 * Sends each passage's approved context (title, type, organization, period, evidence kinds, attribution, activity
 * status) to the fit judge with the v2 report prompt. `JD_FIT_PASSAGE_CONTEXT=off` restores the v1 prompt, kept only
 * so the change can be measured on its own (design D13).
 */
export const JD_FIT_PASSAGE_CONTEXT = (process.env.JD_FIT_PASSAGE_CONTEXT ?? "on").trim().toLowerCase() !== "off";
export const JD_FIT_REPORT_PROMPT_VERSION_WITH_CONTEXT = "jd-fit-report-v2";
export const JD_FIT_REPORT_PROMPT_VERSION_WITHOUT_CONTEXT = "jd-fit-report-v1";
export const JD_FIT_REPORT_PROMPT_VERSION = JD_FIT_PASSAGE_CONTEXT ? JD_FIT_REPORT_PROMPT_VERSION_WITH_CONTEXT : JD_FIT_REPORT_PROMPT_VERSION_WITHOUT_CONTEXT;
export const JD_FIT_VALIDATION_VERSION = "jd-fit-validation-v1";

export const JD_FIT_MAX_JD_CHARACTERS = readPositiveInt("JD_FIT_MAX_JD_CHARACTERS", 20_000);
export const JD_FIT_MAX_REQUIREMENTS = readPositiveInt("JD_FIT_MAX_REQUIREMENTS", 20);
export const JD_FIT_MATCHES_PER_REQUIREMENT = readPositiveInt("JD_FIT_MATCHES_PER_REQUIREMENT", 8);
export const JD_FIT_CONTEXT_CHARACTERS = readPositiveInt("JD_FIT_CONTEXT_CHARACTERS", 16_000);
export const JD_FIT_DEADLINE_MS = readPositiveInt("JD_FIT_DEADLINE_MS", 120_000);
export const JD_FIT_MAX_OUTPUT_TOKENS = readPositiveInt("JD_FIT_MAX_OUTPUT_TOKENS", 16_384);
export const JD_FIT_RETRIEVAL_CONCURRENCY = 4;
export const JD_FIT_MATCH_THRESHOLD = -1;
export const JD_FIT_MAX_RATIONALE_CHARACTERS = 1_200;
