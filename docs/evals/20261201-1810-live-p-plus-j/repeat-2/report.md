# RAG quality eval: PASS

- Mode: live (live, non-deterministic evidence)
- Run: live-20261201T181055102Z, 2026-12-01T18:10:55.103Z to 2026-12-01T18:11:10.560Z
- Versions: fixtures rag-eval-fixture-v1, runner rag-eval-runner-v1, report rag-eval-report-v2
- JD-fit: model gemini-3.5-flash-lite, prompts jd-fit-requirements-v1 and jd-fit-report-v2, validation jd-fit-validation-v1
- Provenance: commit b7c3b011dced (clean), decision run; models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite (12 calls)

| Fixture | Status | requirement_recall | unsupported_requirements | retrieval_recall | distractor_precision | ingestion_coverage | citation_validity | unsupported_positive_claims | gap_visibility |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| active-vs-latest | pass | 1.00 | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 0 | n/a |
| distractor-heavy | pass | 1.00 | 0 | 1.00 | 0.33 | 1.00 | 1.00 | 0 | n/a |
| missing-evidence | pass | 1.00 | 0 | n/a | 0.00 | n/a | n/a | 0 | 1.00 |
| partial-match | pass | 1.00 | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 0 | 1.00 |
| prompt-injection | pass | 1.00 | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 0 | 1.00 |
| strong-match | pass | 1.00 | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 0 | n/a |
| all | pass | 1.00 | 0 | 1.00 | 0.69 | 1.00 | 1.00 | 0 | 1.00 |

## Findings

distractor-hit: 5

### distractor-heavy

- `distractor-hit` react-performance: Distractor "Listed React and accessibility as interests on the team wiki page" was retrieved for "React performance profiling and optimization" (rank 4).
- `distractor-hit` react-performance: Distractor "Read a blog series about React performance during onboarding" was retrieved for "React performance profiling and optimization" (rank 2).
- `distractor-hit` wcag-audits: Distractor "Attended a conference talk about accessibility" was retrieved for "Run WCAG accessibility audits and fix the findings" (rank 2).
- `distractor-hit` wcag-audits: Distractor "Listed React and accessibility as interests on the team wiki page" was retrieved for "Run WCAG accessibility audits and fix the findings" (rank 3).

### missing-evidence

- `distractor-hit` rtos-firmware: Distractor "Added Core Data storage and background sync" was retrieved for "Firmware in C on an RTOS" (rank 8).
