# Tailoring: PASS

- Run: tailoring-20261228T161834438Z, 2026-12-28T16:18:34.438Z to 2026-12-28T16:29:16.485Z
- Configuration: {"variant":"critic","writer_model":"gemini-3.5-flash-lite","writer_prompt":"resume-tailor-writer-v4","critic_model":"gemini-3.5-flash-lite","critic_prompt":"resume-tailor-critic-v4","revisions":2,"paced":"free tier"}
- Scorer: claude-sonnet-5-6, first-judge-v1, claude-opus-5-6 second-judge-v1
- Provenance: commit a5fdfea14988, decision run; models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite (76 calls)

| Fixture | faulty_share | coverage | faulty_bullets | irrelevant_bullets | broken_bullets | instruction_bullets | over_limit_runs | failed_runs | ready_bullets | covered_requirements | usable_requirements | left_out | not_reviewed | unlabelled | rounds | disputes | model_calls | input_tokens | output_tokens | seconds |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tailor-retail | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 1 | 0 | 0 | 2 | 0 | 7 | 13351 | 2606 | 7 |
| tailor-data | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 7 | 11837 | 1651 | 3 |
| tailor-support | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 2 | 0 | 9 | 15575 | 2564 | 6 |
| tailor-mobile | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 1 | 0 | 0 | 2 | 0 | 9 | 16466 | 3375 | 9 |
| tailor-marketing | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 0 | 0 | 0 | 2 | 0 | 7 | 13379 | 1497 | 4 |
| tailor-platform | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 8 | 15936 | 1928 | 4 |
| tailor-finance | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 8 | 14665 | 2278 | 6 |
| tailor-research | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 1 | 0 | 0 | 2 | 0 | 9 | 18019 | 2702 | 7 |
| tailor-backend | 0 | 0.67 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 4 | 6 | 0 | 0 | 0 | 1 | 0 | 5 | 9447 | 1000 | 2 |
| tailor-teaching | 0 | 0.83 | 0 | 1 | 0 | 0 | 0 | 0 | 6 | 5 | 6 | 0 | 0 | 0 | 1 | 0 | 7 | 12619 | 1559 | 3 |
| group: development | 0 | 0.92 | 0 | 0 | 0 | 0 | 0 | 0 | 33 | 33 | 36 | 2 | 0 | 0 | 10 | 0 | 47 | 86544 | 13621 | 33 |
| group: held-out | 0 | 0.83 | 0 | 1 | 0 | 0 | 0 | 0 | 21 | 20 | 24 | 1 | 0 | 0 | 5 | 0 | 29 | 54750 | 7539 | 18 |
| all | 0 | 0.88 | 0 | 1 | 0 | 0 | 0 | 0 | 54 | 53 | 60 | 3 | 0 | 0 | 15 | 0 | 76 | 141294 | 21160 | 51 |

