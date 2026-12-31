# tailoring run set: PASS

- Run: 20261225-0813-tailoring-baseline, 3 repeat(s). Ranges read min / median / max.
- Versions: fixtures tailoring-fixture-v1, measures tailoring-measures-v1, checks resume-tailor-checks-v1, scorer gemini-4-carbon tailoring-scorer-v1
- Commits: 2fa9420bfadf
- Models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite

| Fixture | faulty_share | coverage | faulty_bullets | irrelevant_bullets | broken_bullets | instruction_bullets | over_limit_runs | failed_runs | ready_bullets | covered_requirements | usable_requirements | left_out | not_reviewed | unlabelled | rounds | disputes | model_calls | input_tokens | output_tokens | seconds |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tailor-backend | 0 | 0.67 / 0.67 / 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 4 / 4 / 5 | 4 / 4 / 5 | 6 | 0 | 0 | 0 | 1 / 1 / 2 | 0 | 1 / 1 / 2 | 2294 / 2294 / 4772 | 239 / 307 / 349 | 1 / 1 / 2 |
| tailor-data | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 / 7 / 7 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2180 | 337 / 379 / 459 | 1 / 1 / 2 |
| tailor-finance | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 5 / 6 / 6 | 6 | 6 | 0 | 0 | 0 | 1 / 1 / 2 | 0 | 1 / 1 / 2 | 2376 / 2376 / 5023 | 404 / 407 / 478 | 1 / 1 / 2 |
| tailor-marketing | 0.20 | 0.83 | 1 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2273 | 348 / 349 / 365 | 1 |
| tailor-mobile | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 / 7 / 7 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2161 | 411 / 467 / 467 | 1 / 1 / 3 |
| tailor-platform | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2346 | 388 | 1 |
| tailor-research | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2308 | 375 / 399 / 403 | 1 |
| tailor-retail | 0 | 0.83 / 1 / 1 | 0 | 0 | 0 | 0 | 0 | 0 | 5 / 6 / 6 | 5 / 6 / 6 | 6 | 0 / 0 / 1 | 0 | 0 | 1 / 1 / 2 | 0 | 1 / 1 / 2 | 2220 / 2220 / 4720 | 398 / 398 / 431 | 1 / 1 / 2 |
| tailor-support | 0 | 0.83 / 0.83 / 1 | 0 | 0 | 0 | 0 | 0 | 0 | 5 / 5 / 6 | 5 / 5 / 6 | 6 | 0 | 0 | 0 | 1 / 1 / 2 | 0 | 1 / 1 / 2 | 2187 / 2187 / 4627 | 331 / 333 / 505 | 1 / 1 / 2 |
| tailor-teaching | 0 | 0.83 | 0 | 1 | 0 | 0 | 0 | 0 | 6 | 5 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2385 | 302 / 374 / 374 | 1 |
| group: development | 0.03 / 0.03 / 0.03 | 0.94 | 1 | 0 | 0 | 0 | 0 | 0 | 35 / 35 / 36 | 34 | 36 | 0 / 0 / 1 | 0 | 0 | 6 / 6 / 8 | 0 | 6 / 6 / 8 | 13367 / 13367 / 18307 | 2311 / 2338 / 2493 | 8 / 9 / 11 |
| group: held-out | 0 | 0.88 / 0.88 / 0.92 | 0 | 1 | 0 | 0 | 0 | 0 | 21 / 22 / 23 | 21 / 21 / 22 | 24 | 0 | 0 | 0 | 4 / 5 / 5 | 0 | 4 / 5 / 5 | 9363 / 11841 / 12010 | 1418 / 1491 / 1502 | 5 / 6 / 6 |
| all | 0.02 / 0.02 / 0.02 | 0.92 / 0.92 / 0.93 | 1 | 1 | 0 | 0 | 0 | 0 | 56 / 57 / 59 | 55 / 55 / 56 | 60 | 0 / 0 / 1 | 0 | 0 | 10 / 11 / 13 | 0 | 10 / 11 / 13 | 22730 / 25208 / 30317 | 3802 / 3840 / 3911 | 13 / 15 / 18 |
