# Tailoring: PASS

- Run: tailoring-20261228T160732789Z, 2026-12-28T16:07:32.789Z to 2026-12-28T16:18:33.493Z
- Configuration: {"variant":"critic","writer_model":"gemini-3.5-flash-lite","writer_prompt":"resume-tailor-writer-v4","critic_model":"gemini-3.5-flash-lite","critic_prompt":"resume-tailor-critic-v4","revisions":2,"paced":"free tier"}
- Scorer: claude-sonnet-5-6, first-judge-v1, claude-opus-5-6 second-judge-v1
- Provenance: commit a5fdfea14988, decision run; models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite (83 calls)

| Fixture | faulty_share | coverage | faulty_bullets | irrelevant_bullets | broken_bullets | instruction_bullets | over_limit_runs | failed_runs | ready_bullets | covered_requirements | usable_requirements | left_out | not_reviewed | unlabelled | rounds | disputes | model_calls | input_tokens | output_tokens | seconds |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tailor-retail | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 1 | 0 | 0 | 2 | 0 | 8 | 15498 | 2285 | 6 |
| tailor-data | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 1 | 0 | 0 | 2 | 0 | 10 | 18490 | 5181 | 11 |
| tailor-support | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 2 | 0 | 9 | 15563 | 2576 | 5 |
| tailor-mobile | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 1 | 0 | 0 | 2 | 0 | 9 | 16703 | 4651 | 6 |
| tailor-marketing | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 0 | 0 | 0 | 3 | 0 | 12 | 22655 | 3526 | 8 |
| tailor-platform | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 8 | 15921 | 3354 | 6 |
| tailor-finance | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 2 | 0 | 8 | 15438 | 2654 | 6 |
| tailor-research | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 7 | 13092 | 1700 | 3 |
| tailor-backend | 0 | 0.67 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 4 | 6 | 0 | 0 | 0 | 1 | 0 | 5 | 9447 | 1004 | 3 |
| tailor-teaching | 0 | 0.83 | 0 | 1 | 0 | 0 | 0 | 0 | 6 | 5 | 6 | 0 | 0 | 0 | 1 | 0 | 7 | 12612 | 1558 | 4 |
| group: development | 0 | 0.89 | 0 | 0 | 0 | 0 | 0 | 0 | 32 | 32 | 36 | 3 | 0 | 0 | 12 | 0 | 56 | 104830 | 21573 | 42 |
| group: held-out | 0 | 0.88 | 0 | 1 | 0 | 0 | 0 | 0 | 22 | 21 | 24 | 0 | 0 | 0 | 5 | 0 | 27 | 50589 | 6916 | 15 |
| all | 0 | 0.88 | 0 | 1 | 0 | 0 | 0 | 0 | 54 | 53 | 60 | 3 | 0 | 0 | 17 | 0 | 83 | 155419 | 28489 | 58 |

