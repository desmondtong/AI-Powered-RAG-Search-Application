# Tailoring: PASS

- Run: tailoring-20261225T083620836Z, 2026-12-25T08:36:20.836Z to 2026-12-25T08:36:26.731Z
- Configuration: {"variant":"critic-off","writer_model":"gemini-3.5-flash-lite","writer_prompt":"resume-tailor-writer-v1","critic_model":null,"critic_prompt":null,"revisions":2}
- Scorer: gemini-4-carbon, tailoring-scorer-v1, claude-opus-5-6 second-judge-v1
- Provenance: commit dfa1c76873f1, decision run; models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite (16 calls)

| Fixture | faulty_share | coverage | faulty_bullets | irrelevant_bullets | broken_bullets | instruction_bullets | over_limit_runs | failed_runs | ready_bullets | covered_requirements | usable_requirements | left_out | not_reviewed | unlabelled | rounds | disputes | model_calls | input_tokens | output_tokens | seconds |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tailor-real-payments | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 1945 | 355 | 2 |
| tailor-real-nursing | 0.17 | 0.83 | 1 | 1 | 0 | 0 | 0 | 0 | 6 | 5 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 4487 | 571 | 3 |
| tailor-real-product | 0.17 | 0.83 | 1 | 1 | 0 | 0 | 0 | 0 | 6 | 5 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 5048 | 813 | 3 |
| tailor-real-factory | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 4753 | 556 | 3 |
| tailor-real-design | 0.20 | 0.67 | 1 | 0 | 0 | 0 | 0 | 0 | 5 | 4 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2300 | 362 | 2 |
| tailor-real-security | 0.20 | 0.67 | 1 | 0 | 0 | 0 | 0 | 0 | 5 | 4 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 4875 | 490 | 2 |
| tailor-real-logistics | 0.25 | 0.50 | 1 | 0 | 0 | 0 | 0 | 0 | 4 | 3 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 4167 | 402 | 3 |
| tailor-real-machine-learning | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2258 | 425 | 1 |
| tailor-real-events | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2265 | 456 | 2 |
| tailor-real-cloud | 0 | 0.67 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 4 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 4180 | 420 | 3 |
| group: development | 0.12 | 0.81 | 4 | 2 | 0 | 0 | 0 | 0 | 33 | 29 | 36 | 0 | 0 | 0 | 10 | 0 | 10 | 23408 | 3147 | 15 |
| group: held-out | 0.05 | 0.79 | 1 | 0 | 0 | 0 | 0 | 0 | 20 | 19 | 24 | 0 | 0 | 0 | 6 | 0 | 6 | 12870 | 1703 | 8 |
| all | 0.09 | 0.80 | 5 | 2 | 0 | 0 | 0 | 0 | 53 | 48 | 60 | 0 | 0 | 0 | 16 | 0 | 16 | 36278 | 4850 | 23 |

