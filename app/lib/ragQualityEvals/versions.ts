/** Version of the fixture file format. Bump when fixture fields change meaning. */
export const RAG_EVAL_FIXTURE_SCHEMA_VERSION = "rag-eval-fixture-v3";
/** Version of the runner, metrics, and finding rules. Bump when scoring changes. */
export const RAG_EVAL_RUNNER_VERSION = "rag-eval-runner-v2";
/** Version of the machine-readable report shape. */
export const RAG_EVAL_REPORT_SCHEMA_VERSION = "rag-eval-report-v5";
/** Version of the corpus manifest written by `seed`. */
export const RAG_EVAL_MANIFEST_VERSION = "rag-eval-manifest-v2";
/** Prefix on every seeded file name so corpus sources are recognizable in the project. */
export const RAG_EVAL_FILE_PREFIX = "rag-eval__";
/** Ignored local directory for the corpus manifest and report files. */
export const RAG_EVAL_OUTPUT_DIR = ".rag-eval";
/** Version of the interview measures and their counting rules. Bump when either changes. */
export const INTERVIEW_SCORER_VERSION = "interview-scorer-v2";
/** Version of the synthetic interviewee: its card-picking prompt and fixed phrases. */
export const INTERVIEWEE_VERSION = "interviewee-v1";
/** Version of the fixed form's one question. */
export const INTERVIEW_FORM_VERSION = "interview-form-v1";
