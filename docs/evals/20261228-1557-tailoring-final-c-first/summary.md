# tailoring run set: PASS

- Run: 20261228-1557-tailoring-final-c-first, 3 repeat(s). Ranges read min / median / max.
- Versions: fixtures tailoring-fixture-v1, measures tailoring-measures-v1, checks resume-tailor-checks-v1, scorer claude-sonnet-5-6 first-judge-v1 claude-opus-5-6 second-judge-v1
- Commits: a5fdfea14988
- Models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite

| Fixture | faulty_share | coverage | faulty_bullets | irrelevant_bullets | broken_bullets | instruction_bullets | over_limit_runs | failed_runs | ready_bullets | covered_requirements | usable_requirements | left_out | not_reviewed | unlabelled | rounds | disputes | model_calls | input_tokens | output_tokens | seconds |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tailor-backend | 0 | 0.67 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 4 | 6 | 0 | 0 | 0 | 1 | 0 | 5 | 9447 | 1000 / 1004 / 1008 | 2 / 2 / 3 |
| tailor-data | 0 | 0.83 / 1 / 1 | 0 | 0 | 0 | 0 | 0 | 0 | 5 / 6 / 6 | 5 / 6 / 6 | 6 | 0 / 0 / 1 | 0 | 0 | 1 / 1 / 2 | 0 | 7 / 7 / 10 | 11837 / 11851 / 18490 | 1651 / 3001 / 5181 | 3 / 5 / 11 |
| tailor-finance | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 / 6 / 7 | 6 | 6 | 0 | 0 | 0 | 1 / 1 / 2 | 0 | 8 / 8 / 9 | 14665 / 15438 / 16137 | 2278 / 2393 / 2654 | 6 |
| tailor-marketing | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 4 / 5 / 5 | 5 | 6 | 0 / 0 / 1 | 0 | 0 | 2 / 3 / 3 | 0 | 7 / 10 / 12 | 13379 / 18750 / 22655 | 1497 / 2565 / 3526 | 4 / 8 / 8 |
| tailor-mobile | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 1 | 0 | 0 | 2 / 2 / 3 | 0 | 9 / 9 / 10 | 16466 / 16703 / 18583 | 3375 / 3466 / 4651 | 6 / 8 / 9 |
| tailor-platform | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 7 / 8 / 8 | 13542 / 15921 / 15936 | 1587 / 1928 / 3354 | 3 / 4 / 6 |
| tailor-research | 0 | 0.83 / 1 / 1 | 0 | 0 | 0 | 0 | 0 | 0 | 5 / 6 / 6 | 5 / 6 / 6 | 6 | 0 / 0 / 1 | 0 | 0 | 1 / 1 / 2 | 0 | 7 / 7 / 9 | 13092 / 13092 / 18019 | 1700 / 1843 / 2702 | 3 / 3 / 7 |
| tailor-retail | 0 | 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 6 | 1 | 0 | 0 | 2 | 0 | 7 / 7 / 8 | 13351 / 13383 / 15498 | 1562 / 2285 / 2606 | 5 / 6 / 7 |
| tailor-support | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 2 | 0 | 9 | 15563 / 15575 / 15844 | 2564 / 2576 / 2838 | 5 / 6 / 7 |
| tailor-teaching | 0 / 0 / 0.17 | 0.67 / 0.83 / 0.83 | 0 / 0 / 1 | 1 | 0 | 0 | 0 | 0 | 6 | 4 / 5 / 5 | 6 | 0 | 0 | 0 | 1 | 0 | 7 | 12612 / 12613 / 12619 | 1558 / 1559 / 1570 | 3 / 3 / 4 |
| group: development | 0 | 0.89 / 0.92 / 0.92 | 0 | 0 | 0 | 0 | 0 | 0 | 32 / 32 / 33 | 32 / 33 / 33 | 36 | 2 / 3 / 3 | 0 | 0 | 10 / 12 / 12 | 0 | 47 / 50 / 56 | 86544 / 91953 / 104830 | 13621 / 15019 / 21573 | 33 / 36 / 42 |
| group: held-out | 0 / 0 / 0.04 | 0.83 / 0.83 / 0.88 | 0 / 0 / 1 | 1 | 0 | 0 | 0 | 0 | 21 / 22 / 23 | 20 / 20 / 21 | 24 | 0 / 0 / 1 | 0 | 0 | 4 / 5 / 5 | 0 | 27 / 28 / 29 | 50589 / 51289 / 54750 | 6814 / 6916 / 7539 | 14 / 15 / 18 |
| all | 0 / 0 / 0.02 | 0.88 | 0 / 0 / 1 | 1 | 0 | 0 | 0 | 0 | 54 / 54 / 55 | 53 | 60 | 3 | 0 | 0 | 15 / 16 / 17 | 0 | 76 / 78 / 83 | 141294 / 143242 / 155419 | 21160 / 21833 / 28489 | 51 / 51 / 58 |
