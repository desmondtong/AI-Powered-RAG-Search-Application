# Tailoring: PASS

- Run: tailoring-20261228T081259516Z, 2026-12-28T08:12:59.516Z to 2026-12-28T15:57:40.757Z
- Configuration: {"variant":"critic","writer_model":"gemini-3.5-flash-lite","writer_prompt":"resume-tailor-writer-v4","critic_model":"gemini-3.5-flash-lite","critic_prompt":"resume-tailor-critic-v4","revisions":2,"paced":"free tier"}
- Scorer: claude-sonnet-5-6, first-judge-v1, claude-opus-5-6 second-judge-v1
- Provenance: commit a5fdfea14988, decision run; models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite (105 calls)

| Fixture | faulty_share | coverage | faulty_bullets | irrelevant_bullets | broken_bullets | instruction_bullets | over_limit_runs | failed_runs | ready_bullets | covered_requirements | usable_requirements | left_out | not_reviewed | unlabelled | rounds | disputes | model_calls | input_tokens | output_tokens | seconds |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tailor-real-payments | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 2 | 0 | 9 | 17638 | 3874 | 11 |
| tailor-real-nursing | 0 | 0.67 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 4 | 6 | 2 | 0 | 0 | 3 | 0 | 12 | 25345 | 7467 | 18 |
| tailor-real-product | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 3 | 0 | 14 | 25922 | 5363 | 16 |
| tailor-real-factory | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 1 | 0 | 0 | 3 | 0 | 12 | 23409 | 6271 | 15 |
| tailor-real-design | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 0 | 0 | 0 | 3 | 0 | 11 | 22666 | 5152 | 12 |
| tailor-real-security | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 0 | 0 | 0 | 3 | 0 | 11 | 23749 | 6732 | 19 |
| tailor-real-logistics | 0 | 0.67 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 4 | 6 | 1 | 0 | 0 | 3 | 0 | 10 | 19814 | 2818 | 9 |
| tailor-real-machine-learning | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 7 | 12940 | 3321 | 7 |
| tailor-real-events | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 1 | 0 | 0 | 3 | 0 | 10 | 20308 | 3263 | 9 |
| tailor-real-cloud | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 0 | 0 | 0 | 3 | 0 | 10 | 19736 | 3462 | 11 |
| group: development | 0 | 0.86 | 0 | 0 | 0 | 0 | 0 | 0 | 31 | 31 | 36 | 3 | 0 | 0 | 17 | 0 | 69 | 138729 | 34859 | 90 |
| group: held-out | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 20 | 20 | 24 | 2 | 0 | 0 | 10 | 0 | 37 | 72798 | 12864 | 37 |
| all | 0 | 0.85 | 0 | 0 | 0 | 0 | 0 | 0 | 51 | 51 | 60 | 5 | 0 | 0 | 27 | 0 | 106 | 211527 | 47723 | 127 |

