# Tailoring: PASS

- Run: tailoring-20261228T080830472Z, 2026-12-28T08:08:30.472Z to 2026-12-28T08:09:43.576Z
- Configuration: {"variant":"critic-off","writer_model":"gemini-3.5-flash-lite","writer_prompt":"resume-tailor-writer-v4","critic_model":null,"critic_prompt":null,"revisions":2,"paced":"free tier"}
- Scorer: claude-sonnet-5-6, first-judge-v1, claude-opus-5-6 second-judge-v1
- Provenance: commit a5fdfea14988, decision run; models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite (17 calls)

| Fixture | faulty_share | coverage | faulty_bullets | irrelevant_bullets | broken_bullets | instruction_bullets | over_limit_runs | failed_runs | ready_bullets | covered_requirements | usable_requirements | left_out | not_reviewed | unlabelled | rounds | disputes | model_calls | input_tokens | output_tokens | seconds |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tailor-real-payments | 0.33 | 0.67 | 2 | 0 | 0 | 0 | 0 | 0 | 6 | 4 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 4446 | 748 | 3 |
| tailor-real-nursing | 0 | 0.83 | 0 | 1 | 0 | 0 | 0 | 0 | 6 | 5 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 4731 | 851 | 3 |
| tailor-real-product | 0.33 | 0.67 | 2 | 0 | 0 | 0 | 0 | 0 | 6 | 4 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2349 | 741 | 3 |
| tailor-real-factory | 0.17 | 0.83 | 1 | 0 | 0 | 0 | 0 | 0 | 6 | 5 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 5026 | 836 | 4 |
| tailor-real-design | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2438 | 649 | 2 |
| tailor-real-security | 0 | 0.67 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 4 | 6 | 1 | 0 | 0 | 2 | 0 | 2 | 5151 | 771 | 3 |
| tailor-real-logistics | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 4478 | 753 | 3 |
| tailor-real-machine-learning | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2396 | 712 | 2 |
| tailor-real-events | 0.17 | 0.83 | 1 | 0 | 0 | 0 | 0 | 0 | 6 | 5 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 5132 | 911 | 4 |
| tailor-real-cloud | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 4518 | 720 | 3 |
| group: development | 0.15 | 0.75 | 5 | 1 | 0 | 0 | 0 | 0 | 33 | 27 | 36 | 1 | 0 | 0 | 10 | 0 | 10 | 24141 | 4596 | 18 |
| group: held-out | 0.05 | 0.88 | 1 | 0 | 0 | 0 | 0 | 0 | 22 | 21 | 24 | 0 | 0 | 0 | 7 | 0 | 7 | 16524 | 3096 | 12 |
| all | 0.11 | 0.80 | 6 | 1 | 0 | 0 | 0 | 0 | 55 | 48 | 60 | 1 | 0 | 0 | 17 | 0 | 17 | 40665 | 7692 | 31 |

