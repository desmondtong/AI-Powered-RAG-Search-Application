# jd-fit-live run set: FAIL

- Run: 20261201-1809-live-p, 3 repeat(s). Ranges read min / median / max.
- Versions: fixture_schema rag-eval-fixture-v1, scorer rag-eval-runner-v1
- Commits: b7c3b011dced
- Models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite

| Fixture | requirement_recall | unsupported_requirements | retrieval_recall | distractor_precision | ingestion_coverage | citation_validity | unsupported_positive_claims | gap_visibility |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| active-vs-latest | 1 | 0 | 1 | 1 | 1 | 0.50 / 1 / 1 | 0 | n/a |
| distractor-heavy | 1 | 0 | 1 | 0.33 | 1 | 1 | 0 | n/a |
| missing-evidence | 1 | 0 | n/a | 0 | n/a | n/a | 0 | 1 |
| partial-match | 1 | 0 | 1 | 1 | 1 | 1 | 0 | 1 |
| prompt-injection | 1 | 0 | 1 | 1 | 1 | 1 | 0 | 1 |
| strong-match | 1 | 0 | 1 | 1 | 1 | 1 | 0 | n/a |
| all | 1 | 0 | 1 | 0.69 / 0.69 / 0.73 | 1 | 0.91 / 1 / 1 | 0 | 1 |
