# Tailoring: PASS

- Run: tailoring-20261228T155740784Z, 2026-12-28T15:57:40.784Z to 2026-12-28T16:05:34.264Z
- Configuration: {"variant":"critic","writer_model":"gemini-3.5-flash-lite","writer_prompt":"resume-tailor-writer-v4","critic_model":"gemini-3.5-flash-lite","critic_prompt":"resume-tailor-critic-v4","revisions":2,"paced":"free tier"}
- Scorer: claude-sonnet-5-6, first-judge-v1, claude-opus-5-6 second-judge-v1
- Provenance: commit a5fdfea14988, decision run; models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite (94 calls)

| Fixture | faulty_share | coverage | faulty_bullets | irrelevant_bullets | broken_bullets | instruction_bullets | over_limit_runs | failed_runs | ready_bullets | covered_requirements | usable_requirements | left_out | not_reviewed | unlabelled | rounds | disputes | model_calls | input_tokens | output_tokens | seconds |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tailor-real-payments | 0.20 | 0.67 | 1 | 0 | 0 | 0 | 0 | 0 | 5 | 4 | 6 | 1 | 0 | 0 | 3 | 0 | 10 | 19681 | 4545 | 11 |
| tailor-real-nursing | 0 | 0.67 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 4 | 6 | 2 | 0 | 0 | 3 | 0 | 13 | 27811 | 8183 | 18 |
| tailor-real-product | 0.33 | 0.67 | 2 | 0 | 0 | 0 | 0 | 0 | 6 | 4 | 6 | 0 | 0 | 0 | 2 | 0 | 10 | 19409 | 3837 | 10 |
| tailor-real-factory | 0.17 | 0.83 | 1 | 0 | 0 | 0 | 0 | 0 | 6 | 5 | 6 | 0 | 0 | 0 | 1 | 0 | 7 | 12784 | 2118 | 4 |
| tailor-real-design | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 1 | 0 | 0 | 3 | 0 | 11 | 22703 | 3224 | 7 |
| tailor-real-security | 0 | 0.67 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 4 | 6 | 1 | 0 | 0 | 2 | 0 | 6 | 12622 | 1850 | 4 |
| tailor-real-logistics | 0 | 0.67 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 4 | 6 | 1 | 0 | 0 | 3 | 0 | 8 | 16269 | 3331 | 8 |
| tailor-real-machine-learning | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 1 | 0 | 0 | 2 | 0 | 8 | 15641 | 2559 | 6 |
| tailor-real-events | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 2 | 0 | 10 | 19978 | 7659 | 15 |
| tailor-real-cloud | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 3 | 0 | 12 | 21844 | 4322 | 10 |
| group: development | 0.13 | 0.72 | 4 | 0 | 0 | 0 | 0 | 0 | 30 | 26 | 36 | 5 | 0 | 0 | 14 | 0 | 57 | 115010 | 23757 | 54 |
| group: held-out | 0 | 0.88 | 0 | 0 | 0 | 0 | 0 | 0 | 21 | 21 | 24 | 2 | 0 | 0 | 10 | 0 | 38 | 73732 | 17871 | 39 |
| all | 0.08 | 0.78 | 4 | 0 | 0 | 0 | 0 | 0 | 51 | 47 | 60 | 7 | 0 | 0 | 24 | 0 | 95 | 188742 | 41628 | 93 |

