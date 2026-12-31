# Tailoring: PASS

- Run: tailoring-20261228T155740745Z, 2026-12-28T15:57:40.745Z to 2026-12-28T16:08:01.997Z
- Configuration: {"variant":"self-review","writer_model":"gemini-3.5-flash-lite","writer_prompt":"resume-tailor-writer-v4","critic_model":"gemini-3.5-flash-lite","critic_prompt":"resume-tailor-self-review-v1 resume-tailor-writer-v4","revisions":2,"paced":"free tier"}
- Scorer: claude-sonnet-5-6, first-judge-v1, claude-opus-5-6 second-judge-v1
- Provenance: commit a5fdfea14988, decision run; models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite (82 calls)

| Fixture | faulty_share | coverage | faulty_bullets | irrelevant_bullets | broken_bullets | instruction_bullets | over_limit_runs | failed_runs | ready_bullets | covered_requirements | usable_requirements | left_out | not_reviewed | unlabelled | rounds | disputes | model_calls | input_tokens | output_tokens | seconds |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tailor-real-payments | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 2 | 0 | 10 | 30850 | 8926 | 16 |
| tailor-real-nursing | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 1 | 0 | 0 | 2 | 0 | 10 | 33934 | 9685 | 13 |
| tailor-real-product | 0.17 | 0.83 | 1 | 0 | 0 | 0 | 0 | 0 | 6 | 5 | 6 | 0 | 0 | 0 | 2 | 0 | 9 | 29011 | 7340 | 10 |
| tailor-real-factory | 0 | 0.83 | 0 | 1 | 0 | 0 | 0 | 0 | 6 | 5 | 6 | 0 | 0 | 0 | 2 | 0 | 9 | 29637 | 7209 | 12 |
| tailor-real-design | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 1 | 0 | 0 | 3 | 0 | 10 | 33438 | 6705 | 11 |
| tailor-real-security | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 0 | 0 | 0 | 2 | 0 | 7 | 23403 | 5331 | 9 |
| tailor-real-logistics | 0 | 0.50 | 0 | 1 | 0 | 0 | 0 | 0 | 4 | 3 | 6 | 1 | 0 | 0 | 2 | 0 | 6 | 17660 | 3477 | 6 |
| tailor-real-machine-learning | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 7 | 23391 | 5894 | 6 |
| tailor-real-events | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 8 | 27406 | 6444 | 8 |
| tailor-real-cloud | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 0 | 0 | 0 | 1 | 0 | 6 | 18566 | 4390 | 5 |
| group: development | 0.03 | 0.86 | 1 | 1 | 0 | 0 | 0 | 0 | 33 | 31 | 36 | 2 | 0 | 0 | 13 | 0 | 55 | 180273 | 45196 | 70 |
| group: held-out | 0 | 0.83 | 0 | 1 | 0 | 0 | 0 | 0 | 21 | 20 | 24 | 1 | 0 | 0 | 5 | 0 | 27 | 87023 | 20205 | 25 |
| all | 0.02 | 0.85 | 1 | 2 | 0 | 0 | 0 | 0 | 54 | 51 | 60 | 3 | 0 | 0 | 18 | 0 | 82 | 267296 | 65401 | 95 |

