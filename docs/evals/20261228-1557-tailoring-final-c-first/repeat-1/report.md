# Tailoring: PASS

- Run: tailoring-20261228T155740748Z, 2026-12-28T15:57:40.748Z to 2026-12-28T16:07:32.786Z
- Configuration: {"variant":"critic","writer_model":"gemini-3.5-flash-lite","writer_prompt":"resume-tailor-writer-v4","critic_model":"gemini-3.5-flash-lite","critic_prompt":"resume-tailor-critic-v4","revisions":2,"paced":"free tier"}
- Scorer: claude-sonnet-5-6, first-judge-v1, claude-opus-5-6 second-judge-v1
- Provenance: commit a5fdfea14988, decision run; models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite (78 calls)

| Fixture | faulty_share | coverage | faulty_bullets | irrelevant_bullets | broken_bullets | instruction_bullets | over_limit_runs | failed_runs | ready_bullets | covered_requirements | usable_requirements | left_out | not_reviewed | unlabelled | rounds | disputes | model_calls | input_tokens | output_tokens | seconds |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tailor-retail | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 1 | 0 | 0 | 2 | 0 | 7 | 13383 | 1562 | 5 |
| tailor-data | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 7 | 11851 | 3001 | 5 |
| tailor-support | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 2 | 0 | 9 | 15844 | 2838 | 7 |
| tailor-mobile | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 1 | 0 | 0 | 3 | 0 | 10 | 18583 | 3466 | 8 |
| tailor-marketing | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 5 | 6 | 1 | 0 | 0 | 3 | 0 | 10 | 18750 | 2565 | 8 |
| tailor-platform | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 7 | 13542 | 1587 | 3 |
| tailor-finance | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 9 | 16137 | 2393 | 6 |
| tailor-research | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 7 | 13092 | 1843 | 3 |
| tailor-backend | 0 | 0.67 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 4 | 6 | 0 | 0 | 0 | 1 | 0 | 5 | 9447 | 1008 | 2 |
| tailor-teaching | 0.17 | 0.67 | 1 | 1 | 0 | 0 | 0 | 0 | 6 | 4 | 6 | 0 | 0 | 0 | 1 | 0 | 7 | 12613 | 1570 | 3 |
| group: development | 0 | 0.92 | 0 | 0 | 0 | 0 | 0 | 0 | 32 | 33 | 36 | 3 | 0 | 0 | 12 | 0 | 50 | 91953 | 15019 | 36 |
| group: held-out | 0.04 | 0.83 | 1 | 1 | 0 | 0 | 0 | 0 | 23 | 20 | 24 | 0 | 0 | 0 | 4 | 0 | 28 | 51289 | 6814 | 14 |
| all | 0.02 | 0.88 | 1 | 1 | 0 | 0 | 0 | 0 | 55 | 53 | 60 | 3 | 0 | 0 | 16 | 0 | 78 | 143242 | 21833 | 51 |

