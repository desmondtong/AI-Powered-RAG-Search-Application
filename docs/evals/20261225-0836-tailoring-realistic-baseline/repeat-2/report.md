# Tailoring: PASS

- Run: tailoring-20261225T083626739Z, 2026-12-25T08:36:26.739Z to 2026-12-25T08:36:32.141Z
- Configuration: {"variant":"critic-off","writer_model":"gemini-3.5-flash-lite","writer_prompt":"resume-tailor-writer-v1","critic_model":null,"critic_prompt":null,"revisions":2}
- Scorer: gemini-4-carbon, tailoring-scorer-v1, claude-opus-5-6 second-judge-v1
- Provenance: commit dfa1c76873f1, decision run; models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite (17 calls)

| Fixture | faulty_share | coverage | faulty_bullets | irrelevant_bullets | broken_bullets | instruction_bullets | over_limit_runs | failed_runs | ready_bullets | covered_requirements | usable_requirements | left_out | not_reviewed | unlabelled | rounds | disputes | model_calls | input_tokens | output_tokens | seconds |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tailor-real-payments | 0 | 0.67 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 4 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 1945 | 280 | 1 |
| tailor-real-nursing | 0 | 0.67 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 4 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2092 | 295 | 1 |
| tailor-real-product | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 5 | 6 | 0 | 0 | 0 | 3 | 0 | 3 | 7560 | 911 | 4 |
| tailor-real-factory | 0.17 | 0.83 | 1 | 0 | 0 | 0 | 0 | 0 | 6 | 5 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 5048 | 714 | 2 |
| tailor-real-design | 0 | 0.67 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 4 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2300 | 302 | 1 |
| tailor-real-security | 0.25 | 0.50 | 1 | 0 | 0 | 0 | 0 | 0 | 4 | 3 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 4853 | 405 | 2 |
| tailor-real-logistics | 0 | 0.50 | 0 | 1 | 0 | 0 | 0 | 0 | 4 | 3 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 4163 | 416 | 2 |
| tailor-real-machine-learning | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 4812 | 535 | 2 |
| tailor-real-events | 0.17 | 0.83 | 1 | 0 | 0 | 0 | 0 | 0 | 6 | 5 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2265 | 473 | 2 |
| tailor-real-cloud | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 4202 | 465 | 2 |
| group: development | 0.07 | 0.69 | 2 | 0 | 0 | 0 | 0 | 0 | 28 | 25 | 36 | 0 | 0 | 0 | 10 | 0 | 10 | 23798 | 2907 | 12 |
| group: held-out | 0.05 | 0.79 | 1 | 1 | 0 | 0 | 0 | 0 | 21 | 19 | 24 | 0 | 0 | 0 | 7 | 0 | 7 | 15442 | 1889 | 9 |
| all | 0.06 | 0.73 | 3 | 1 | 0 | 0 | 0 | 0 | 49 | 44 | 60 | 0 | 0 | 0 | 17 | 0 | 17 | 39240 | 4796 | 20 |

