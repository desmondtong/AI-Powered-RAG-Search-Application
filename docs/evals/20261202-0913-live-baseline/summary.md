# jd-fit-live run set: FAIL

- Run: 20261202-0913-live-baseline, 3 repeat(s). Ranges read min / median / max.
- Versions: fixture_schema rag-eval-fixture-v2, scorer rag-eval-runner-v2
- Commits: 6c70e4e3a61a
- Models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite

| Fixture | requirement_recall | unsupported_requirements | retrieval_recall | distractor_precision | ingestion_coverage | citation_validity | unsupported_positive_claims | gap_visibility | label_agreement | recall_at_8 | recall_at_30 | experience_selected | reached_judge |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| active-vs-latest | 1 | 0 | 1 | 1 | 1 | 1 | 0 | n/a | 1 | 1 | 1 | 1 | 1 |
| distractor-heavy | 1 | 0 | 1 | 0.33 | 1 | 1 | 0 | n/a | 1 | 1 | 1 | 1 | 1 |
| education | 1 | 0 | 1 | 0.75 | 1 | 1 | 0 | 1 | 1 | 1 | 1 | 1 | 1 |
| exact-term | 1 | 0 | 1 | 0.29 | 1 | 1 | 0 | 1 | 1 | 1 | 1 | 1 | 1 |
| missing-evidence | 1 | 0 | n/a | n/a | n/a | n/a | 0 | 1 | 1 | n/a | n/a | n/a | n/a |
| paraphrase | 1 | 0 | 1 | 0.50 | 1 | 1 | 0 | 1 | 1 | 1 | 1 | 1 | 1 |
| partial-match | 1 | 0 | 1 | 1 | 1 | 1 | 0 | 1 | 1 | 1 | 1 | 1 | 1 |
| prompt-injection | 1 | 0 | 1 | 1 | 1 | 1 | 0 | 1 | 1 | 1 | 1 | 1 | 1 |
| scale-a | 1 | 0 | 1 | 0.50 | 1 | 1 | 0 | n/a | 1 | 1 | 1 | 1 | 1 |
| scale-b | 1 | 0 | 1 | 0.67 / 0.67 / 1 | 1 | 1 | 0 | n/a | 1 | 1 | 1 | 1 | 1 |
| scale-c | 1 | 0 | 1 | 0.67 | 1 | 1 | 0 | n/a | 1 | 1 | 1 | 1 | 1 |
| strong-match | 1 | 0 | 1 | 1 | 1 | 1 | 0 | n/a | 1 | 1 | 1 | 1 | 1 |
| years | 1 | 0 | 0.80 / 1 / 1 | 1 | 1 | 1 | 0 | 1 | 0.67 / 1 / 1 | 0.80 / 1 / 1 | 1 | 0.80 / 1 / 1 | 1 |
| all | 1 | 0 | 0.97 / 1 / 1 | 0.63 / 0.64 / 0.65 | 1 | 1 | 0 | 1 | 0.97 / 1 / 1 | 0.97 / 1 / 1 | 1 | 0.97 / 1 / 1 | 1 |
