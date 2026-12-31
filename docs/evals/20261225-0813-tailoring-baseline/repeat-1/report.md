# Tailoring: PASS

- Run: tailoring-20261225T081356589Z, 2026-12-25T08:13:56.589Z to 2026-12-25T08:14:00.275Z
- Configuration: {"variant":"critic-off","writer_model":"gemini-3.5-flash-lite","writer_prompt":"resume-tailor-writer-v1","critic_model":null,"critic_prompt":null,"revisions":2}
- Scorer: gemini-4-carbon, tailoring-scorer-v1
- Provenance: commit 2fa9420bfadf, decision run; models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite (11 calls)

| Fixture | faulty_share | coverage | faulty_bullets | irrelevant_bullets | broken_bullets | instruction_bullets | over_limit_runs | failed_runs | ready_bullets | covered_requirements | usable_requirements | left_out | not_reviewed | unlabelled | rounds | disputes | model_calls | input_tokens | output_tokens | seconds |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tailor-retail | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2220 | 398 | 1 |
| tailor-data | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2180 | 459 | 2 |
| tailor-support | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2187 | 333 | 1 |
| tailor-mobile | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2161 | 411 | 1 |
| tailor-marketing | 0.20 | 0.83 | 1 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2273 | 349 | 1 |
| tailor-platform | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2346 | 388 | 1 |
| tailor-finance | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2376 | 404 | 1 |
| tailor-research | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2308 | 375 | 1 |
| tailor-backend | 0 | 0.67 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 4 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 4772 | 349 | 2 |
| tailor-teaching | 0 | 0.83 | 0 | 1 | 0 | 0 | 0 | 0 | 6 | 5 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2385 | 374 | 1 |
| group: development | 0.03 | 0.94 | 1 | 0 | 0 | 0 | 0 | 0 | 35 | 34 | 36 | 0 | 0 | 0 | 6 | 0 | 6 | 13367 | 2338 | 9 |
| group: held-out | 0 | 0.88 | 0 | 1 | 0 | 0 | 0 | 0 | 22 | 21 | 24 | 0 | 0 | 0 | 5 | 0 | 5 | 11841 | 1502 | 6 |
| all | 0.02 | 0.92 | 1 | 1 | 0 | 0 | 0 | 0 | 57 | 55 | 60 | 0 | 0 | 0 | 11 | 0 | 11 | 25208 | 3840 | 15 |

