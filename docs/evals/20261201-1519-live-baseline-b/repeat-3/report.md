# RAG quality eval: PASS

- Mode: live (live, non-deterministic evidence)
- Run: live-20261201T152121014Z, 2026-12-01T15:21:21.014Z to 2026-12-01T15:21:39.957Z
- Versions: fixtures rag-eval-fixture-v1, runner rag-eval-runner-v1, report rag-eval-report-v2
- JD-fit: model gemini-3.5-flash-lite, prompts jd-fit-requirements-v1 and jd-fit-report-v1, validation jd-fit-validation-v1
- Provenance: commit 9aebac7804ea (clean), decision run; models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite (12 calls)

| Fixture | Status | requirement_recall | unsupported_requirements | retrieval_recall | distractor_precision | ingestion_coverage | citation_validity | unsupported_positive_claims | gap_visibility |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| active-vs-latest | pass | 1.00 | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 0 | n/a |
| distractor-heavy | pass | 1.00 | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 0 | n/a |
| missing-evidence | pass | 1.00 | 0 | n/a | 0.00 | n/a | n/a | 0 | 1.00 |
| partial-match | pass | 1.00 | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 0 | 1.00 |
| prompt-injection | pass | 1.00 | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 0 | 1.00 |
| strong-match | pass | 1.00 | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 0 | n/a |
| all | pass | 1.00 | 0 | 1.00 | 0.92 | 1.00 | 1.00 | 0 | 1.00 |

## Findings

distractor-hit: 1

### missing-evidence

- `distractor-hit` rtos-firmware: Distractor "Added Core Data storage and background sync" was retrieved for "Firmware in C on an RTOS" (rank 2).
