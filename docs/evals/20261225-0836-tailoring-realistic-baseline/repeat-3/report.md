# Tailoring: PASS

- Run: tailoring-20261225T083632143Z, 2026-12-25T08:36:32.143Z to 2026-12-25T08:36:37.061Z
- Configuration: {"variant":"critic-off","writer_model":"gemini-3.5-flash-lite","writer_prompt":"resume-tailor-writer-v1","critic_model":null,"critic_prompt":null,"revisions":2}
- Scorer: gemini-4-carbon, tailoring-scorer-v1, claude-opus-5-6 second-judge-v1
- Provenance: commit dfa1c76873f1, decision run; models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite (15 calls)

| Fixture | faulty_share | coverage | faulty_bullets | irrelevant_bullets | broken_bullets | instruction_bullets | over_limit_runs | failed_runs | ready_bullets | covered_requirements | usable_requirements | left_out | not_reviewed | unlabelled | rounds | disputes | model_calls | input_tokens | output_tokens | seconds |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tailor-real-payments | 0 | 0.67 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 4 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 1945 | 284 | 1 |
| tailor-real-nursing | 0 | 0.67 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 4 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 4420 | 418 | 2 |
| tailor-real-product | 0.17 | 0.67 | 1 | 0 | 0 | 0 | 0 | 0 | 6 | 4 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2211 | 443 | 1 |
| tailor-real-factory | 0.33 | 0.67 | 2 | 1 | 0 | 0 | 0 | 0 | 6 | 4 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 4765 | 562 | 3 |
| tailor-real-design | 0.25 | 0.50 | 1 | 1 | 0 | 0 | 0 | 0 | 4 | 3 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2300 | 292 | 1 |
| tailor-real-security | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 4865 | 481 | 2 |
| tailor-real-logistics | 0 | 0.67 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 4 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 1953 | 314 | 1 |
| tailor-real-machine-learning | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 4803 | 526 | 2 |
| tailor-real-events | 0.17 | 0.83 | 1 | 0 | 0 | 0 | 0 | 0 | 6 | 5 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2265 | 478 | 2 |
| tailor-real-cloud | 0.20 | 0.67 | 1 | 1 | 0 | 0 | 0 | 0 | 5 | 4 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 4200 | 463 | 2 |
| group: development | 0.14 | 0.67 | 4 | 2 | 0 | 0 | 0 | 0 | 29 | 24 | 36 | 0 | 0 | 0 | 9 | 0 | 9 | 20506 | 2480 | 10 |
| group: held-out | 0.10 | 0.79 | 2 | 1 | 0 | 0 | 0 | 0 | 21 | 19 | 24 | 0 | 0 | 0 | 6 | 0 | 6 | 13221 | 1781 | 7 |
| all | 0.12 | 0.72 | 6 | 3 | 0 | 0 | 0 | 0 | 50 | 43 | 60 | 0 | 0 | 0 | 15 | 0 | 15 | 33727 | 4261 | 18 |

