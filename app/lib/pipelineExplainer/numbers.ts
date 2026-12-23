/**
 * The pipeline numbers the "How it works" page states or uses in its figures (design D6). They are literal values so
 * the page can ship them to the browser without importing server modules; `numbers.test.ts` fails when any of them
 * stops matching the pipeline's configured defaults, the hybrid search migration or the embedding configuration.
 */
export const EXPLAINER_NUMBERS = {
  /** Vector and keyword candidates per side (`JD_FIT_SEARCH_DEPTH`). */
  searchDepth: 30,
  /** Reciprocal rank fusion constant in `1 / (k + rank)` (hybrid search migration). */
  rrfK: 60,
  /** Fused hits kept per requirement (`JD_FIT_MATCHES_PER_REQUIREMENT`). */
  hitsPerRequirement: 30,
  /** Best-ranked experiences kept per requirement (`JD_FIT_EXPERIENCES_PER_REQUIREMENT`). */
  experiencesPerRequirement: 3,
  /** Requirements judged per classification request (`JD_FIT_REQUIREMENTS_PER_BATCH`). */
  requirementsPerBatch: 10,
  /** Batches judged at the same time (`JD_FIT_BATCH_CONCURRENCY`). */
  batchConcurrency: 3,
  /** Requirements searched at the same time (`JD_FIT_RETRIEVAL_CONCURRENCY`). */
  retrievalConcurrency: 4,
  /** Requirements the investigator re-examines per report (`JD_FIT_MAX_INVESTIGATIONS`). */
  maxInvestigations: 8,
  /** Model turns per investigation (`JD_FIT_INVESTIGATION_TURNS`). */
  investigationTurns: 6,
  /** Character budget of each batch's evidence context (`JD_FIT_CONTEXT_CHARACTERS`). */
  contextCharacters: 48_000,
  /** Most requirements one job description may have (`JD_FIT_MAX_REQUIREMENTS`). */
  maxRequirements: 40,
  /** Key terms kept per requirement. */
  maxKeyTerms: 5,
  /** Parent size cap in UTF-16 units (`EXPERIENCE_PARENT_MAX_UTF16_UNITS`). */
  parentMaxCharacters: 12_000,
  /** Child split target in UTF-16 units (`EXPERIENCE_CHILD_TARGET_UTF16_UNITS`). */
  childTargetCharacters: 1_200,
  /** Child hard maximum in UTF-16 units (`EXPERIENCE_CHILD_MAX_UTF16_UNITS`). */
  childMaxCharacters: 1_600,
  /** Embedding dimensions (`EMBEDDING_DIMENSIONS`). */
  embeddingDimensions: 1536,
  /** Task type used to embed indexed passages. */
  documentTaskType: "RETRIEVAL_DOCUMENT",
  /** Task type used to embed retrieval queries. */
  queryTaskType: "RETRIEVAL_QUERY",
} as const;

export type ExplainerNumbers = typeof EXPLAINER_NUMBERS;

/** Thousands separators for prose, such as "48,000". */
export function formatNumber(value: number) {
  return value.toLocaleString("en-US");
}
