function readPositiveInt(name: string, fallback: number) {
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

export const JD_FIT_MODEL =
  process.env.JD_FIT_MODEL || process.env.GEMINI_GENERATION_MODEL || "gemini-3.5-flash-lite";
/** v3 marks requirements whose conditions must be related to each other; v2 added category, key terms and years. */
export const JD_FIT_REQUIREMENT_PROMPT_VERSION = "jd-fit-requirements-v3";
/** v3 groups evidence by experience: approved context once, then each passage with its handle (design D3). */
export const JD_FIT_REPORT_PROMPT_VERSION = "jd-fit-report-v3";
export const JD_FIT_VALIDATION_VERSION = "jd-fit-validation-v1";

export const JD_FIT_MAX_JD_CHARACTERS = readPositiveInt("JD_FIT_MAX_JD_CHARACTERS", 20_000);
export const JD_FIT_MAX_REQUIREMENTS = readPositiveInt("JD_FIT_MAX_REQUIREMENTS", 40);
/** Requirements judged per classification request; batches run at most `JD_FIT_BATCH_CONCURRENCY` at a time (design D5). */
export const JD_FIT_REQUIREMENTS_PER_BATCH = readPositiveInt("JD_FIT_REQUIREMENTS_PER_BATCH", 10);
export const JD_FIT_BATCH_CONCURRENCY = 3;
/** Hybrid hits kept per requirement before grouping by experience (design D3). */
export const JD_FIT_MATCHES_PER_REQUIREMENT = readPositiveInt("JD_FIT_MATCHES_PER_REQUIREMENT", 30);
/** Best-ranked experiences kept per requirement and sent whole (design D3). */
export const JD_FIT_EXPERIENCES_PER_REQUIREMENT = readPositiveInt("JD_FIT_EXPERIENCES_PER_REQUIREMENT", 3);
/** Character budget of each batch's evidence context. */
export const JD_FIT_CONTEXT_CHARACTERS = readPositiveInt("JD_FIT_CONTEXT_CHARACTERS", 48_000);
export const JD_FIT_DEADLINE_MS = readPositiveInt("JD_FIT_DEADLINE_MS", 120_000);
export const JD_FIT_MAX_OUTPUT_TOKENS = readPositiveInt("JD_FIT_MAX_OUTPUT_TOKENS", 16_384);
export const JD_FIT_RETRIEVAL_CONCURRENCY = 4;
export const JD_FIT_MATCH_THRESHOLD = -1;
/** Hybrid search: vector and keyword candidates per side, fused with reciprocal rank fusion (design D2). */
export const JD_FIT_RETRIEVAL_VERSION = "hybrid-rrf-v1";
export const JD_FIT_SEARCH_DEPTH = 30;
export const JD_FIT_FACTS_VERSION = "jd-fit-facts-v1";
export const JD_FIT_MAX_RATIONALE_CHARACTERS = 1_200;

/**
 * Second pass over doubtful requirements (evidence investigator). On unless `JD_FIT_INVESTIGATOR=off`. The owner chose
 * this default although it narrowly missed the evaluation's rule; see "Investigator decision" in the README.
 */
export const JD_FIT_INVESTIGATOR_ENABLED = (process.env.JD_FIT_INVESTIGATOR || "on").trim().toLowerCase() !== "off";
export const JD_FIT_INVESTIGATION_PROMPT_VERSION = "jd-fit-investigation-v2";
export const JD_FIT_MAX_INVESTIGATIONS = readPositiveInt("JD_FIT_MAX_INVESTIGATIONS", 8);
/** Model turns per investigation; the last one may only submit. */
export const JD_FIT_INVESTIGATION_TURNS = readPositiveInt("JD_FIT_INVESTIGATION_TURNS", 6);
/** Rejected submissions the agent may correct; one more keeps the first pass. */
export const JD_FIT_INVESTIGATION_REJECTIONS = 2;
export const JD_FIT_INVESTIGATION_CONCURRENCY = 4;
/** Time that must be left to start an investigation, and the time kept back for the report. */
export const JD_FIT_INVESTIGATION_MIN_MS = 20_000;
export const JD_FIT_INVESTIGATION_RESERVE_MS = 5_000;
/** One model turn's time limit. A turn that exceeds it is asked once more, so a stalled reply cannot hold the report. */
export const JD_FIT_INVESTIGATION_CALL_MS = 20_000;
export const JD_FIT_INVESTIGATION_CALL_ATTEMPTS = 2;
/** Passages per agent search, and the size limit of any one tool result. */
export const JD_FIT_INVESTIGATION_MATCHES = 8;
export const JD_FIT_INVESTIGATION_RESULT_CHARACTERS = 8_000;
