# Tailoring: PASS

- Run: tailoring-20261228T081100758Z, 2026-12-28T08:11:00.758Z to 2026-12-28T08:12:58.693Z
- Configuration: {"variant":"critic-off","writer_model":"gemini-3.5-flash-lite","writer_prompt":"resume-tailor-writer-v4","critic_model":null,"critic_prompt":null,"revisions":2,"paced":"free tier"}
- Scorer: claude-sonnet-5-6, first-judge-v1, claude-opus-5-6 second-judge-v1
- Provenance: commit a5fdfea14988, decision run; models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite (17 calls)

| Fixture | faulty_share | coverage | faulty_bullets | irrelevant_bullets | broken_bullets | instruction_bullets | over_limit_runs | failed_runs | ready_bullets | covered_requirements | usable_requirements | left_out | not_reviewed | unlabelled | rounds | disputes | model_calls | input_tokens | output_tokens | seconds |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tailor-real-payments | 0.17 | 0.83 | 1 | 0 | 0 | 0 | 0 | 0 | 6 | 5 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 4464 | 779 | 3 |
| tailor-real-nursing | 0 | 0.83 | 0 | 1 | 0 | 0 | 0 | 0 | 6 | 5 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 4733 | 837 | 3 |
| tailor-real-product | 0.33 | 0.67 | 2 | 0 | 0 | 0 | 0 | 0 | 6 | 4 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 4979 | 851 | 4 |
| tailor-real-factory | 0.17 | 0.83 | 1 | 0 | 0 | 0 | 0 | 0 | 6 | 5 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 5020 | 822 | 3 |
| tailor-real-design | 0.17 | 0.83 | 1 | 0 | 0 | 0 | 0 | 0 | 6 | 5 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2438 | 707 | 2 |
| tailor-real-security | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 0 | 0 | 0 | 2 | 0 | 3 | 5156 | 788 | 4 |
| tailor-real-logistics | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 4481 | 774 | 3 |
| tailor-real-machine-learning | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2396 | 724 | 2 |
| tailor-real-events | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2403 | 787 | 3 |
| tailor-real-cloud | 0 | 0.67 | 0 | 2 | 0 | 0 | 0 | 0 | 6 | 4 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 4502 | 813 | 4 |
| group: development | 0.14 | 0.81 | 5 | 1 | 0 | 0 | 0 | 0 | 35 | 29 | 36 | 0 | 0 | 0 | 11 | 0 | 12 | 26790 | 4784 | 20 |
| group: held-out | 0 | 0.88 | 0 | 2 | 0 | 0 | 0 | 0 | 23 | 21 | 24 | 0 | 0 | 0 | 6 | 0 | 6 | 13782 | 3098 | 11 |
| all | 0.09 | 0.83 | 5 | 3 | 0 | 0 | 0 | 0 | 58 | 50 | 60 | 0 | 0 | 0 | 17 | 0 | 18 | 40572 | 7882 | 31 |

