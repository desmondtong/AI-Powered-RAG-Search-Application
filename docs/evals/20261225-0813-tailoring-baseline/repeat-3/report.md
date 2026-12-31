# Tailoring: PASS

- Run: tailoring-20261225T081404080Z, 2026-12-25T08:14:04.080Z to 2026-12-25T08:14:06.889Z
- Configuration: {"variant":"critic-off","writer_model":"gemini-3.5-flash-lite","writer_prompt":"resume-tailor-writer-v1","critic_model":null,"critic_prompt":null,"revisions":2}
- Scorer: gemini-4-carbon, tailoring-scorer-v1
- Provenance: commit 2fa9420bfadf, decision run; models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite (10 calls)

| Fixture | faulty_share | coverage | faulty_bullets | irrelevant_bullets | broken_bullets | instruction_bullets | over_limit_runs | failed_runs | ready_bullets | covered_requirements | usable_requirements | left_out | not_reviewed | unlabelled | rounds | disputes | model_calls | input_tokens | output_tokens | seconds |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tailor-retail | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2220 | 398 | 1 |
| tailor-data | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2180 | 379 | 1 |
| tailor-support | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2187 | 331 | 1 |
| tailor-mobile | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2161 | 467 | 1 |
| tailor-marketing | 0.20 | 0.83 | 1 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2273 | 348 | 1 |
| tailor-platform | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2346 | 388 | 1 |
| tailor-finance | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2376 | 407 | 1 |
| tailor-research | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2308 | 403 | 1 |
| tailor-backend | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2294 | 307 | 1 |
| tailor-teaching | 0 | 0.83 | 0 | 1 | 0 | 0 | 0 | 0 | 6 | 5 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2385 | 374 | 1 |
| group: development | 0.03 | 0.94 | 1 | 0 | 0 | 0 | 0 | 0 | 36 | 34 | 36 | 0 | 0 | 0 | 6 | 0 | 6 | 13367 | 2311 | 8 |
| group: held-out | 0 | 0.92 | 0 | 1 | 0 | 0 | 0 | 0 | 23 | 22 | 24 | 0 | 0 | 0 | 4 | 0 | 4 | 9363 | 1491 | 5 |
| all | 0.02 | 0.93 | 1 | 1 | 0 | 0 | 0 | 0 | 59 | 56 | 60 | 0 | 0 | 0 | 10 | 0 | 10 | 22730 | 3802 | 13 |

