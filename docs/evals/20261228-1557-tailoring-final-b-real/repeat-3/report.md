# Tailoring: PASS

- Run: tailoring-20261228T161919344Z, 2026-12-28T16:19:19.344Z to 2026-12-28T16:30:44.476Z
- Configuration: {"variant":"self-review","writer_model":"gemini-3.5-flash-lite","writer_prompt":"resume-tailor-writer-v4","critic_model":"gemini-3.5-flash-lite","critic_prompt":"resume-tailor-self-review-v1 resume-tailor-writer-v4","revisions":2,"paced":"free tier"}
- Scorer: claude-sonnet-5-6, first-judge-v1, claude-opus-5-6 second-judge-v1
- Provenance: commit a5fdfea14988, decision run; models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite (89 calls)

| Fixture | faulty_share | coverage | faulty_bullets | irrelevant_bullets | broken_bullets | instruction_bullets | over_limit_runs | failed_runs | ready_bullets | covered_requirements | usable_requirements | left_out | not_reviewed | unlabelled | rounds | disputes | model_calls | input_tokens | output_tokens | seconds |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tailor-real-payments | 0.17 | 0.83 | 1 | 0 | 0 | 0 | 0 | 0 | 6 | 5 | 6 | 0 | 0 | 0 | 2 | 0 | 9 | 27273 | 5463 | 9 |
| tailor-real-nursing | 0.20 | 0.67 | 1 | 0 | 0 | 0 | 0 | 0 | 5 | 4 | 6 | 1 | 0 | 0 | 2 | 0 | 9 | 29999 | 8402 | 10 |
| tailor-real-product | 0.17 | 0.83 | 1 | 0 | 0 | 0 | 0 | 0 | 6 | 5 | 6 | 0 | 0 | 0 | 2 | 0 | 10 | 32491 | 8612 | 13 |
| tailor-real-factory | 0.17 | 0.83 | 1 | 0 | 0 | 0 | 0 | 0 | 6 | 5 | 6 | 0 | 0 | 0 | 3 | 0 | 11 | 35619 | 8474 | 13 |
| tailor-real-design | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 1 | 0 | 0 | 3 | 0 | 11 | 37398 | 9384 | 13 |
| tailor-real-security | 0 | 0.67 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 4 | 6 | 1 | 0 | 0 | 3 | 0 | 8 | 26194 | 5876 | 10 |
| tailor-real-logistics | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 0 | 0 | 0 | 2 | 0 | 7 | 20955 | 3282 | 7 |
| tailor-real-machine-learning | 0.17 | 0.83 | 1 | 0 | 0 | 0 | 0 | 0 | 6 | 5 | 6 | 0 | 0 | 0 | 2 | 0 | 9 | 29763 | 7565 | 10 |
| tailor-real-events | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 8 | 27411 | 7003 | 8 |
| tailor-real-cloud | 0 | 0.67 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 4 | 6 | 1 | 0 | 0 | 2 | 0 | 7 | 20883 | 4802 | 7 |
| group: development | 0.13 | 0.78 | 4 | 0 | 0 | 0 | 0 | 0 | 32 | 28 | 36 | 3 | 0 | 0 | 15 | 0 | 58 | 188974 | 46211 | 68 |
| group: held-out | 0.05 | 0.83 | 1 | 0 | 0 | 0 | 0 | 0 | 21 | 20 | 24 | 1 | 0 | 0 | 7 | 0 | 31 | 99012 | 22652 | 31 |
| all | 0.09 | 0.80 | 5 | 0 | 0 | 0 | 0 | 0 | 53 | 48 | 60 | 4 | 0 | 0 | 22 | 0 | 89 | 287986 | 68863 | 100 |

