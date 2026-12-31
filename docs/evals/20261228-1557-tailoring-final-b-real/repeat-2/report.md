# Tailoring: PASS

- Run: tailoring-20261228T160801999Z, 2026-12-28T16:08:01.999Z to 2026-12-28T16:19:19.342Z
- Configuration: {"variant":"self-review","writer_model":"gemini-3.5-flash-lite","writer_prompt":"resume-tailor-writer-v4","critic_model":"gemini-3.5-flash-lite","critic_prompt":"resume-tailor-self-review-v1 resume-tailor-writer-v4","revisions":2,"paced":"free tier"}
- Scorer: claude-sonnet-5-6, first-judge-v1, claude-opus-5-6 second-judge-v1
- Provenance: commit a5fdfea14988, decision run; models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite (83 calls)

| Fixture | faulty_share | coverage | faulty_bullets | irrelevant_bullets | broken_bullets | instruction_bullets | over_limit_runs | failed_runs | ready_bullets | covered_requirements | usable_requirements | left_out | not_reviewed | unlabelled | rounds | disputes | model_calls | input_tokens | output_tokens | seconds |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tailor-real-payments | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 7 | 21598 | 6166 | 6 |
| tailor-real-nursing | 0 | 0.83 | 0 | 1 | 0 | 0 | 0 | 0 | 6 | 5 | 6 | 0 | 0 | 0 | 2 | 0 | 9 | 29877 | 7133 | 10 |
| tailor-real-product | 0.17 | 0.83 | 1 | 0 | 0 | 0 | 0 | 0 | 6 | 5 | 6 | 0 | 0 | 0 | 2 | 0 | 9 | 29028 | 6030 | 9 |
| tailor-real-factory | 0.20 | 0.67 | 1 | 0 | 0 | 0 | 0 | 0 | 5 | 4 | 6 | 1 | 0 | 0 | 3 | 0 | 11 | 35983 | 7707 | 12 |
| tailor-real-design | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 2 | 0 | 10 | 34649 | 7561 | 11 |
| tailor-real-security | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 0 | 0 | 0 | 2 | 0 | 8 | 23470 | 5295 | 10 |
| tailor-real-logistics | 0 | 0.67 | 0 | 1 | 0 | 0 | 0 | 0 | 5 | 4 | 6 | 0 | 0 | 0 | 2 | 0 | 7 | 20909 | 4570 | 8 |
| tailor-real-machine-learning | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 7 | 23399 | 4331 | 6 |
| tailor-real-events | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 2 | 0 | 10 | 34371 | 9742 | 13 |
| tailor-real-cloud | 0 | 0.67 | 0 | 1 | 0 | 0 | 0 | 0 | 5 | 4 | 6 | 0 | 0 | 0 | 1 | 0 | 6 | 18558 | 4414 | 6 |
| group: development | 0.06 | 0.86 | 2 | 1 | 0 | 0 | 0 | 0 | 34 | 31 | 36 | 1 | 0 | 0 | 12 | 0 | 54 | 174605 | 39892 | 58 |
| group: held-out | 0 | 0.83 | 0 | 2 | 0 | 0 | 0 | 0 | 22 | 20 | 24 | 0 | 0 | 0 | 6 | 0 | 30 | 97237 | 23057 | 32 |
| all | 0.04 | 0.85 | 2 | 3 | 0 | 0 | 0 | 0 | 56 | 51 | 60 | 1 | 0 | 0 | 18 | 0 | 84 | 271842 | 62949 | 90 |

