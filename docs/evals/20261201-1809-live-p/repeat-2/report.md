# RAG quality eval: FAIL

- Mode: live (live, non-deterministic evidence)
- Run: live-20261201T180937410Z, 2026-12-01T18:09:37.410Z to 2026-12-01T18:09:53.213Z
- Versions: fixtures rag-eval-fixture-v1, runner rag-eval-runner-v1, report rag-eval-report-v2
- JD-fit: model gemini-3.5-flash-lite, prompts jd-fit-requirements-v1 and jd-fit-report-v1, validation jd-fit-validation-v1
- Provenance: commit b7c3b011dced (clean), decision run; models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite (12 calls)

| Fixture | Status | requirement_recall | unsupported_requirements | retrieval_recall | distractor_precision | ingestion_coverage | citation_validity | unsupported_positive_claims | gap_visibility |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| active-vs-latest | fail | 1.00 | 0 | 1.00 | 1.00 | 1.00 | 0.50 ✗ | 0 | n/a |
| distractor-heavy | pass | 1.00 | 0 | 1.00 | 0.33 | 1.00 | 1.00 | 0 | n/a |
| missing-evidence | pass | 1.00 | 0 | n/a | 0.00 | n/a | n/a | 0 | 1.00 |
| partial-match | pass | 1.00 | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 0 | 1.00 |
| prompt-injection | pass | 1.00 | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 0 | 1.00 |
| strong-match | pass | 1.00 | 0 | 1.00 | 1.00 | 1.00 | 1.00 | 0 | n/a |
| all | fail | 1.00 | 0 | 1.00 | 0.69 | 1.00 | 0.91 | 0 | 1.00 |

## Failures

- **citation_validity** active-vs-latest / terraform: citation_validity 0.5 < threshold 0.6: strong claim for "Infrastructure as code with Terraform" (R1) has no citation matching its expected evidence.

## Findings

distractor-hit: 5, citation-invalid: 1

### active-vs-latest

- `citation-invalid` terraform: strong claim for "Infrastructure as code with Terraform" (R1) has no citation matching its expected evidence.

### distractor-heavy

- `distractor-hit` react-performance: Distractor "Listed React and accessibility as interests on the team wiki page" was retrieved for "React performance profiling and optimization" (rank 4).
- `distractor-hit` react-performance: Distractor "Read a blog series about React performance during onboarding" was retrieved for "React performance profiling and optimization" (rank 2).
- `distractor-hit` wcag-audits: Distractor "Attended a conference talk about accessibility" was retrieved for "Run WCAG accessibility audits and fix the findings" (rank 2).
- `distractor-hit` wcag-audits: Distractor "Listed React and accessibility as interests on the team wiki page" was retrieved for "Run WCAG accessibility audits and fix the findings" (rank 3).

### missing-evidence

- `distractor-hit` rtos-firmware: Distractor "Added Core Data storage and background sync" was retrieved for "Firmware in C on an RTOS" (rank 8).
