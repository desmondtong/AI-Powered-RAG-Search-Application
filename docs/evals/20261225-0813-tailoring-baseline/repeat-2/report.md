# Tailoring: PASS

- Run: tailoring-20261225T081400281Z, 2026-12-25T08:14:00.281Z to 2026-12-25T08:14:04.077Z
- Configuration: {"variant":"critic-off","writer_model":"gemini-3.5-flash-lite","writer_prompt":"resume-tailor-writer-v1","critic_model":null,"critic_prompt":null,"revisions":2}
- Scorer: gemini-4-carbon, tailoring-scorer-v1
- Provenance: commit 2fa9420bfadf, decision run; models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite (13 calls)

| Fixture | faulty_share | coverage | faulty_bullets | irrelevant_bullets | broken_bullets | instruction_bullets | over_limit_runs | failed_runs | ready_bullets | covered_requirements | usable_requirements | left_out | not_reviewed | unlabelled | rounds | disputes | model_calls | input_tokens | output_tokens | seconds |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tailor-retail | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 1 | 0 | 0 | 2 | 0 | 2 | 4720 | 431 | 2 |
| tailor-data | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2180 | 337 | 1 |
| tailor-support | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 4627 | 505 | 2 |
| tailor-mobile | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2161 | 467 | 3 |
| tailor-marketing | 0.20 | 0.83 | 1 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2273 | 365 | 1 |
| tailor-platform | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2346 | 388 | 1 |
| tailor-finance | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 6 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 5023 | 478 | 2 |
| tailor-research | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2308 | 399 | 1 |
| tailor-backend | 0 | 0.67 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 4 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2294 | 239 | 1 |
| tailor-teaching | 0 | 0.83 | 0 | 1 | 0 | 0 | 0 | 0 | 6 | 5 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2385 | 302 | 1 |
| group: development | 0.03 | 0.94 | 1 | 0 | 0 | 0 | 0 | 0 | 35 | 34 | 36 | 1 | 0 | 0 | 8 | 0 | 8 | 18307 | 2493 | 11 |
| group: held-out | 0 | 0.88 | 0 | 1 | 0 | 0 | 0 | 0 | 21 | 21 | 24 | 0 | 0 | 0 | 5 | 0 | 5 | 12010 | 1418 | 6 |
| all | 0.02 | 0.92 | 1 | 1 | 0 | 0 | 0 | 0 | 56 | 55 | 60 | 1 | 0 | 0 | 13 | 0 | 13 | 30317 | 3911 | 18 |

