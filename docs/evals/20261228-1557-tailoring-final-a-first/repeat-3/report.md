# Tailoring: PASS

- Run: tailoring-20261228T155952891Z, 2026-12-28T15:59:52.891Z to 2026-12-28T16:01:00.065Z
- Configuration: {"variant":"critic-off","writer_model":"gemini-3.5-flash-lite","writer_prompt":"resume-tailor-writer-v4","critic_model":null,"critic_prompt":null,"revisions":2,"paced":"free tier"}
- Scorer: claude-sonnet-5-6, first-judge-v1, claude-opus-5-6 second-judge-v1
- Provenance: commit a5fdfea14988, decision run; models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite (14 calls)

| Fixture | faulty_share | coverage | faulty_bullets | irrelevant_bullets | broken_bullets | instruction_bullets | over_limit_runs | failed_runs | ready_bullets | covered_requirements | usable_requirements | left_out | not_reviewed | unlabelled | rounds | disputes | model_calls | input_tokens | output_tokens | seconds |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tailor-retail | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 1 | 0 | 0 | 2 | 0 | 2 | 4987 | 624 | 2 |
| tailor-data | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2318 | 679 | 2 |
| tailor-support | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 4886 | 680 | 3 |
| tailor-mobile | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 4868 | 795 | 2 |
| tailor-marketing | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 6 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 5053 | 675 | 2 |
| tailor-platform | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2484 | 625 | 2 |
| tailor-finance | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2514 | 663 | 2 |
| tailor-research | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2446 | 621 | 2 |
| tailor-backend | 0 | 0.67 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 4 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2432 | 447 | 1 |
| tailor-teaching | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2523 | 638 | 2 |
| group: development | 0 | 0.97 | 0 | 0 | 0 | 0 | 0 | 0 | 34 | 35 | 36 | 1 | 0 | 0 | 10 | 0 | 10 | 24596 | 4078 | 13 |
| group: held-out | 0 | 0.92 | 0 | 0 | 0 | 0 | 0 | 0 | 22 | 22 | 24 | 0 | 0 | 0 | 4 | 0 | 4 | 9915 | 2369 | 6 |
| all | 0 | 0.95 | 0 | 0 | 0 | 0 | 0 | 0 | 56 | 57 | 60 | 1 | 0 | 0 | 14 | 0 | 14 | 34511 | 6447 | 19 |

