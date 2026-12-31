# Tailoring: PASS

- Run: tailoring-20261228T080943577Z, 2026-12-28T08:09:43.577Z to 2026-12-28T08:11:00.756Z
- Configuration: {"variant":"critic-off","writer_model":"gemini-3.5-flash-lite","writer_prompt":"resume-tailor-writer-v4","critic_model":null,"critic_prompt":null,"revisions":2,"paced":"free tier"}
- Scorer: claude-sonnet-5-6, first-judge-v1, claude-opus-5-6 second-judge-v1
- Provenance: commit a5fdfea14988, decision run; models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite (18 calls)

| Fixture | faulty_share | coverage | faulty_bullets | irrelevant_bullets | broken_bullets | instruction_bullets | over_limit_runs | failed_runs | ready_bullets | covered_requirements | usable_requirements | left_out | not_reviewed | unlabelled | rounds | disputes | model_calls | input_tokens | output_tokens | seconds |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tailor-real-payments | 0.33 | 0.67 | 2 | 0 | 0 | 0 | 0 | 0 | 6 | 4 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2083 | 662 | 2 |
| tailor-real-nursing | 0 | 0.83 | 0 | 1 | 0 | 0 | 0 | 0 | 6 | 5 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 4737 | 846 | 3 |
| tailor-real-product | 0.17 | 0.83 | 1 | 0 | 0 | 0 | 0 | 0 | 6 | 5 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 4984 | 851 | 3 |
| tailor-real-factory | 0.17 | 0.83 | 1 | 1 | 0 | 0 | 0 | 0 | 6 | 5 | 6 | 0 | 0 | 0 | 3 | 0 | 3 | 7672 | 968 | 4 |
| tailor-real-design | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 5191 | 896 | 5 |
| tailor-real-security | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 5156 | 728 | 3 |
| tailor-real-logistics | 0.20 | 0.67 | 1 | 0 | 0 | 0 | 0 | 0 | 5 | 4 | 6 | 1 | 0 | 0 | 3 | 0 | 3 | 7019 | 1040 | 4 |
| tailor-real-machine-learning | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2396 | 698 | 2 |
| tailor-real-events | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2403 | 793 | 2 |
| tailor-real-cloud | 0 | 0.67 | 0 | 1 | 0 | 0 | 0 | 0 | 5 | 4 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2106 | 613 | 3 |
| group: development | 0.11 | 0.83 | 4 | 2 | 0 | 0 | 0 | 0 | 35 | 30 | 36 | 0 | 0 | 0 | 12 | 0 | 12 | 29823 | 4951 | 21 |
| group: held-out | 0.05 | 0.83 | 1 | 1 | 0 | 0 | 0 | 0 | 22 | 20 | 24 | 1 | 0 | 0 | 6 | 0 | 6 | 13924 | 3144 | 11 |
| all | 0.09 | 0.83 | 5 | 3 | 0 | 0 | 0 | 0 | 57 | 50 | 60 | 1 | 0 | 0 | 18 | 0 | 18 | 43747 | 8095 | 32 |

