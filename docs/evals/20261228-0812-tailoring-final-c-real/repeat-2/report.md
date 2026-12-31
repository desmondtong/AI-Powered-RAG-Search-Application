# Tailoring: PASS

- Run: tailoring-20261228T155740766Z, 2026-12-28T15:57:40.766Z to 2026-12-28T15:57:40.777Z
- Configuration: {"variant":"critic","writer_model":"gemini-3.5-flash-lite","writer_prompt":"resume-tailor-writer-v4","critic_model":"gemini-3.5-flash-lite","critic_prompt":"resume-tailor-critic-v4","revisions":2,"paced":"free tier"}
- Scorer: claude-sonnet-5-6, first-judge-v1, claude-opus-5-6 second-judge-v1
- Provenance: commit a5fdfea14988, decision run; models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite (103 calls)

| Fixture | faulty_share | coverage | faulty_bullets | irrelevant_bullets | broken_bullets | instruction_bullets | over_limit_runs | failed_runs | ready_bullets | covered_requirements | usable_requirements | left_out | not_reviewed | unlabelled | rounds | disputes | model_calls | input_tokens | output_tokens | seconds |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tailor-real-payments | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 1 | 0 | 0 | 2 | 0 | 9 | 17349 | 4197 | 9 |
| tailor-real-nursing | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 1 | 0 | 0 | 2 | 0 | 12 | 25078 | 5240 | 12 |
| tailor-real-product | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 3 | 0 | 12 | 24061 | 4003 | 11 |
| tailor-real-factory | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 2 | 0 | 12 | 23239 | 7369 | 16 |
| tailor-real-design | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 3 | 0 | 11 | 22647 | 3350 | 10 |
| tailor-real-security | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 0 | 0 | 0 | 3 | 0 | 12 | 25984 | 7471 | 18 |
| tailor-real-logistics | 0 | 0.67 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 4 | 6 | 1 | 0 | 0 | 3 | 0 | 10 | 19829 | 7545 | 15 |
| tailor-real-machine-learning | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 2 | 0 | 9 | 17610 | 4514 | 10 |
| tailor-real-events | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 1 | 0 | 0 | 3 | 0 | 10 | 18378 | 4148 | 12 |
| tailor-real-cloud | 0 | 0.67 | 0 | 1 | 0 | 0 | 0 | 0 | 5 | 4 | 6 | 0 | 0 | 0 | 2 | 0 | 8 | 13830 | 2281 | 7 |
| group: development | 0 | 0.92 | 0 | 0 | 0 | 0 | 0 | 0 | 33 | 33 | 36 | 2 | 0 | 0 | 15 | 0 | 68 | 138358 | 31630 | 77 |
| group: held-out | 0 | 0.79 | 0 | 1 | 0 | 0 | 0 | 0 | 20 | 19 | 24 | 2 | 0 | 0 | 10 | 0 | 37 | 69647 | 18488 | 44 |
| all | 0 | 0.87 | 0 | 1 | 0 | 0 | 0 | 0 | 53 | 52 | 60 | 4 | 0 | 0 | 25 | 0 | 105 | 208005 | 50118 | 121 |

