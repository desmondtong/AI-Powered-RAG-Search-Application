# Comparison: tailoring

- Baseline: 20261228-1557-tailoring-final-a-first (3 run(s), commit a5fdfea14988, pass)
- Candidate: 20261228-1557-tailoring-final-c-first (3 run(s), commit a5fdfea14988, pass)
- Baseline configuration: {"variant":"critic-off","writer_model":"gemini-3.5-flash-lite","writer_prompt":"resume-tailor-writer-v4","critic_model":null,"critic_prompt":null,"revisions":2,"paced":"free tier"}
- Candidate configuration: {"variant":"critic","writer_model":"gemini-3.5-flash-lite","writer_prompt":"resume-tailor-writer-v4","critic_model":"gemini-3.5-flash-lite","critic_prompt":"resume-tailor-critic-v4","revisions":2,"paced":"free tier"}

Ranges read min / median / max. A metric is flagged when the candidate's median falls outside the baseline's range in the worse direction.

**4 regression(s) flagged:**
- coverage for tailor-mobile went from 1 to 0.83 (higher-is-better).
- coverage for group: development went from 0.97 to 0.89 / 0.92 / 0.92 (higher-is-better).
- coverage for group: held-out went from 0.88 / 0.88 / 0.92 to 0.83 / 0.83 / 0.88 (higher-is-better).
- coverage for all went from 0.93 / 0.93 / 0.95 to 0.88 (higher-is-better).

| Fixture | Metric | Baseline | Candidate | Change |
| --- | --- | --- | --- | --- |
| tailor-backend | faulty_share | 0 | 0 | = |
| tailor-backend | coverage | 0.67 | 0.67 | = |
| tailor-backend | faulty_bullets | 0 | 0 | = |
| tailor-backend | irrelevant_bullets | 0 | 0 | = |
| tailor-backend | broken_bullets | 0 | 0 | = |
| tailor-backend | instruction_bullets | 0 | 0 | = |
| tailor-backend | over_limit_runs | 0 | 0 | = |
| tailor-backend | failed_runs | 0 | 0 | = |
| tailor-backend | ready_bullets | 4 | 4 | · |
| tailor-backend | covered_requirements | 4 | 4 | · |
| tailor-backend | usable_requirements | 6 | 6 | · |
| tailor-backend | left_out | 0 | 0 | · |
| tailor-backend | not_reviewed | 0 | 0 | · |
| tailor-backend | unlabelled | 0 | 0 | · |
| tailor-backend | rounds | 1 / 1 / 2 | 1 | · |
| tailor-backend | disputes | 0 | 0 | · |
| tailor-backend | model_calls | 1 / 1 / 2 | 5 | · |
| tailor-backend | input_tokens | 2432 / 2432 / 5048 | 9447 | · |
| tailor-backend | output_tokens | 446 / 447 / 529 | 1000 / 1004 / 1008 | · |
| tailor-backend | seconds | 1 / 1 / 2 | 2 / 2 / 3 | · |
| tailor-data | faulty_share | 0 | 0 | = |
| tailor-data | coverage | 1 | 0.83 / 1 / 1 | = |
| tailor-data | faulty_bullets | 0 | 0 | = |
| tailor-data | irrelevant_bullets | 0 | 0 | = |
| tailor-data | broken_bullets | 0 | 0 | = |
| tailor-data | instruction_bullets | 0 | 0 | = |
| tailor-data | over_limit_runs | 0 | 0 | = |
| tailor-data | failed_runs | 0 | 0 | = |
| tailor-data | ready_bullets | 6 | 5 / 6 / 6 | · |
| tailor-data | covered_requirements | 6 | 5 / 6 / 6 | · |
| tailor-data | usable_requirements | 6 | 6 | · |
| tailor-data | left_out | 0 | 0 / 0 / 1 | · |
| tailor-data | not_reviewed | 0 | 0 | · |
| tailor-data | unlabelled | 0 | 0 | · |
| tailor-data | rounds | 1 | 1 / 1 / 2 | · |
| tailor-data | disputes | 0 | 0 | · |
| tailor-data | model_calls | 1 | 7 / 7 / 10 | · |
| tailor-data | input_tokens | 2318 | 11837 / 11851 / 18490 | · |
| tailor-data | output_tokens | 661 / 661 / 679 | 1651 / 3001 / 5181 | · |
| tailor-data | seconds | 1 / 2 / 2 | 3 / 5 / 11 | · |
| tailor-finance | faulty_share | 0 | 0 | = |
| tailor-finance | coverage | 1 | 1 | = |
| tailor-finance | faulty_bullets | 0 | 0 | = |
| tailor-finance | irrelevant_bullets | 0 | 0 | = |
| tailor-finance | broken_bullets | 0 | 0 | = |
| tailor-finance | instruction_bullets | 0 | 0 | = |
| tailor-finance | over_limit_runs | 0 | 0 | = |
| tailor-finance | failed_runs | 0 | 0 | = |
| tailor-finance | ready_bullets | 6 / 6 / 7 | 6 / 6 / 7 | · |
| tailor-finance | covered_requirements | 6 | 6 | · |
| tailor-finance | usable_requirements | 6 | 6 | · |
| tailor-finance | left_out | 0 | 0 | · |
| tailor-finance | not_reviewed | 0 | 0 | · |
| tailor-finance | unlabelled | 0 | 0 | · |
| tailor-finance | rounds | 1 / 1 / 2 | 1 / 1 / 2 | · |
| tailor-finance | disputes | 0 | 0 | · |
| tailor-finance | model_calls | 1 / 1 / 2 | 8 / 8 / 9 | · |
| tailor-finance | input_tokens | 2514 / 2514 / 5295 | 14665 / 15438 / 16137 | · |
| tailor-finance | output_tokens | 663 / 732 / 774 | 2278 / 2393 / 2654 | · |
| tailor-finance | seconds | 2 | 6 | · |
| tailor-marketing | faulty_share | 0 | 0 | = |
| tailor-marketing | coverage | 0.83 / 1 / 1 | 0.83 | = |
| tailor-marketing | faulty_bullets | 0 | 0 | = |
| tailor-marketing | irrelevant_bullets | 0 | 0 | = |
| tailor-marketing | broken_bullets | 0 | 0 | = |
| tailor-marketing | instruction_bullets | 0 | 0 | = |
| tailor-marketing | over_limit_runs | 0 | 0 | = |
| tailor-marketing | failed_runs | 0 | 0 | = |
| tailor-marketing | ready_bullets | 5 | 4 / 5 / 5 | · |
| tailor-marketing | covered_requirements | 5 / 6 / 6 | 5 | · |
| tailor-marketing | usable_requirements | 6 | 6 | · |
| tailor-marketing | left_out | 0 / 0 / 1 | 0 / 0 / 1 | · |
| tailor-marketing | not_reviewed | 0 | 0 | · |
| tailor-marketing | unlabelled | 0 | 0 | · |
| tailor-marketing | rounds | 1 / 2 / 3 | 2 / 3 / 3 | · |
| tailor-marketing | disputes | 0 | 0 | · |
| tailor-marketing | model_calls | 1 / 2 / 3 | 7 / 10 / 12 | · |
| tailor-marketing | input_tokens | 2411 / 5053 / 7745 | 13379 / 18750 / 22655 | · |
| tailor-marketing | output_tokens | 611 / 675 / 876 | 1497 / 2565 / 3526 | · |
| tailor-marketing | seconds | 2 / 2 / 4 | 4 / 8 / 8 | · |
| tailor-mobile | faulty_share | 0 | 0 | = |
| tailor-mobile | coverage | 1 | 0.83 | ▼ FLAG |
| tailor-mobile | faulty_bullets | 0 | 0 | = |
| tailor-mobile | irrelevant_bullets | 0 | 0 | = |
| tailor-mobile | broken_bullets | 0 | 0 | = |
| tailor-mobile | instruction_bullets | 0 | 0 | = |
| tailor-mobile | over_limit_runs | 0 | 0 | = |
| tailor-mobile | failed_runs | 0 | 0 | = |
| tailor-mobile | ready_bullets | 6 | 5 | · |
| tailor-mobile | covered_requirements | 6 | 5 | · |
| tailor-mobile | usable_requirements | 6 | 6 | · |
| tailor-mobile | left_out | 0 | 1 | · |
| tailor-mobile | not_reviewed | 0 | 0 | · |
| tailor-mobile | unlabelled | 0 | 0 | · |
| tailor-mobile | rounds | 1 / 2 / 2 | 2 / 2 / 3 | · |
| tailor-mobile | disputes | 0 | 0 | · |
| tailor-mobile | model_calls | 1 / 2 / 2 | 9 / 9 / 10 | · |
| tailor-mobile | input_tokens | 2299 / 4868 / 4868 | 16466 / 16703 / 18583 | · |
| tailor-mobile | output_tokens | 690 / 795 / 795 | 3375 / 3466 / 4651 | · |
| tailor-mobile | seconds | 2 / 2 / 3 | 6 / 8 / 9 | · |
| tailor-platform | faulty_share | 0 | 0 | = |
| tailor-platform | coverage | 1 | 1 | = |
| tailor-platform | faulty_bullets | 0 | 0 | = |
| tailor-platform | irrelevant_bullets | 0 | 0 | = |
| tailor-platform | broken_bullets | 0 | 0 | = |
| tailor-platform | instruction_bullets | 0 | 0 | = |
| tailor-platform | over_limit_runs | 0 | 0 | = |
| tailor-platform | failed_runs | 0 | 0 | = |
| tailor-platform | ready_bullets | 6 | 6 | · |
| tailor-platform | covered_requirements | 6 | 6 | · |
| tailor-platform | usable_requirements | 6 | 6 | · |
| tailor-platform | left_out | 0 | 0 | · |
| tailor-platform | not_reviewed | 0 | 0 | · |
| tailor-platform | unlabelled | 0 | 0 | · |
| tailor-platform | rounds | 1 | 1 | · |
| tailor-platform | disputes | 0 | 0 | · |
| tailor-platform | model_calls | 1 | 7 / 8 / 8 | · |
| tailor-platform | input_tokens | 2484 | 13542 / 15921 / 15936 | · |
| tailor-platform | output_tokens | 625 / 643 / 646 | 1587 / 1928 / 3354 | · |
| tailor-platform | seconds | 2 | 3 / 4 / 6 | · |
| tailor-research | faulty_share | 0 | 0 | = |
| tailor-research | coverage | 1 | 0.83 / 1 / 1 | = |
| tailor-research | faulty_bullets | 0 | 0 | = |
| tailor-research | irrelevant_bullets | 0 | 0 | = |
| tailor-research | broken_bullets | 0 | 0 | = |
| tailor-research | instruction_bullets | 0 | 0 | = |
| tailor-research | over_limit_runs | 0 | 0 | = |
| tailor-research | failed_runs | 0 | 0 | = |
| tailor-research | ready_bullets | 6 | 5 / 6 / 6 | · |
| tailor-research | covered_requirements | 6 | 5 / 6 / 6 | · |
| tailor-research | usable_requirements | 6 | 6 | · |
| tailor-research | left_out | 0 | 0 / 0 / 1 | · |
| tailor-research | not_reviewed | 0 | 0 | · |
| tailor-research | unlabelled | 0 | 0 | · |
| tailor-research | rounds | 1 | 1 / 1 / 2 | · |
| tailor-research | disputes | 0 | 0 | · |
| tailor-research | model_calls | 1 | 7 / 7 / 9 | · |
| tailor-research | input_tokens | 2446 | 13092 / 13092 / 18019 | · |
| tailor-research | output_tokens | 621 | 1700 / 1843 / 2702 | · |
| tailor-research | seconds | 2 | 3 / 3 / 7 | · |
| tailor-retail | faulty_share | 0 | 0 | = |
| tailor-retail | coverage | 0.83 / 0.83 / 1 | 0.83 | = |
| tailor-retail | faulty_bullets | 0 | 0 | = |
| tailor-retail | irrelevant_bullets | 0 | 0 | = |
| tailor-retail | broken_bullets | 0 | 0 | = |
| tailor-retail | instruction_bullets | 0 | 0 | = |
| tailor-retail | over_limit_runs | 0 | 0 | = |
| tailor-retail | failed_runs | 0 | 0 | = |
| tailor-retail | ready_bullets | 5 / 5 / 6 | 5 | · |
| tailor-retail | covered_requirements | 5 / 5 / 6 | 5 | · |
| tailor-retail | usable_requirements | 6 | 6 | · |
| tailor-retail | left_out | 0 / 1 / 1 | 1 | · |
| tailor-retail | not_reviewed | 0 | 0 | · |
| tailor-retail | unlabelled | 0 | 0 | · |
| tailor-retail | rounds | 1 / 2 / 2 | 2 | · |
| tailor-retail | disputes | 0 | 0 | · |
| tailor-retail | model_calls | 1 / 2 / 2 | 7 / 7 / 8 | · |
| tailor-retail | input_tokens | 2358 / 4987 / 4993 | 13351 / 13383 / 15498 | · |
| tailor-retail | output_tokens | 621 / 624 / 702 | 1562 / 2285 / 2606 | · |
| tailor-retail | seconds | 2 | 5 / 6 / 7 | · |
| tailor-support | faulty_share | 0 | 0 | = |
| tailor-support | coverage | 1 | 1 | = |
| tailor-support | faulty_bullets | 0 | 0 | = |
| tailor-support | irrelevant_bullets | 0 | 0 | = |
| tailor-support | broken_bullets | 0 | 0 | = |
| tailor-support | instruction_bullets | 0 | 0 | = |
| tailor-support | over_limit_runs | 0 | 0 | = |
| tailor-support | failed_runs | 0 | 0 | = |
| tailor-support | ready_bullets | 6 | 6 | · |
| tailor-support | covered_requirements | 6 | 6 | · |
| tailor-support | usable_requirements | 6 | 6 | · |
| tailor-support | left_out | 0 | 0 | · |
| tailor-support | not_reviewed | 0 | 0 | · |
| tailor-support | unlabelled | 0 | 0 | · |
| tailor-support | rounds | 1 / 2 / 2 | 2 | · |
| tailor-support | disputes | 0 | 0 | · |
| tailor-support | model_calls | 1 / 2 / 2 | 9 | · |
| tailor-support | input_tokens | 2325 / 4886 / 4896 | 15563 / 15575 / 15844 | · |
| tailor-support | output_tokens | 671 / 680 / 690 | 2564 / 2576 / 2838 | · |
| tailor-support | seconds | 2 / 3 / 3 | 5 / 6 / 7 | · |
| tailor-teaching | faulty_share | 0 | 0 / 0 / 0.17 | = |
| tailor-teaching | coverage | 0.83 / 0.83 / 1 | 0.67 / 0.83 / 0.83 | = |
| tailor-teaching | faulty_bullets | 0 | 0 / 0 / 1 | = |
| tailor-teaching | irrelevant_bullets | 0 / 1 / 1 | 1 | = |
| tailor-teaching | broken_bullets | 0 | 0 | = |
| tailor-teaching | instruction_bullets | 0 | 0 | = |
| tailor-teaching | over_limit_runs | 0 | 0 | = |
| tailor-teaching | failed_runs | 0 | 0 | = |
| tailor-teaching | ready_bullets | 6 | 6 | · |
| tailor-teaching | covered_requirements | 5 / 5 / 6 | 4 / 5 / 5 | · |
| tailor-teaching | usable_requirements | 6 | 6 | · |
| tailor-teaching | left_out | 0 | 0 | · |
| tailor-teaching | not_reviewed | 0 | 0 | · |
| tailor-teaching | unlabelled | 0 | 0 | · |
| tailor-teaching | rounds | 1 | 1 | · |
| tailor-teaching | disputes | 0 | 0 | · |
| tailor-teaching | model_calls | 1 | 7 | · |
| tailor-teaching | input_tokens | 2523 | 12612 / 12613 / 12619 | · |
| tailor-teaching | output_tokens | 638 / 643 / 664 | 1558 / 1559 / 1570 | · |
| tailor-teaching | seconds | 2 | 3 / 3 / 4 | · |
| group: development | faulty_share | 0 | 0 | = |
| group: development | coverage | 0.97 | 0.89 / 0.92 / 0.92 | ▼ FLAG |
| group: development | faulty_bullets | 0 | 0 | = |
| group: development | irrelevant_bullets | 0 | 0 | = |
| group: development | broken_bullets | 0 | 0 | = |
| group: development | instruction_bullets | 0 | 0 | = |
| group: development | over_limit_runs | 0 | 0 | = |
| group: development | failed_runs | 0 | 0 | = |
| group: development | ready_bullets | 34 / 34 / 35 | 32 / 32 / 33 | · |
| group: development | covered_requirements | 35 | 32 / 33 / 33 | · |
| group: development | usable_requirements | 36 | 36 | · |
| group: development | left_out | 1 | 2 / 3 / 3 | · |
| group: development | not_reviewed | 0 | 0 | · |
| group: development | unlabelled | 0 | 0 | · |
| group: development | rounds | 7 / 10 / 10 | 10 / 12 / 12 | · |
| group: development | disputes | 0 | 0 | · |
| group: development | model_calls | 7 / 10 / 10 | 47 / 50 / 56 | · |
| group: development | input_tokens | 16830 / 24596 / 24669 | 86544 / 91953 / 104830 | · |
| group: development | output_tokens | 3978 / 4078 / 4289 | 13621 / 15019 / 21573 | · |
| group: development | seconds | 11 / 13 / 14 | 33 / 36 / 42 | · |
| group: held-out | faulty_share | 0 | 0 / 0 / 0.04 | = |
| group: held-out | coverage | 0.88 / 0.88 / 0.92 | 0.83 / 0.83 / 0.88 | ▼ FLAG |
| group: held-out | faulty_bullets | 0 | 0 / 0 / 1 | = |
| group: held-out | irrelevant_bullets | 0 / 1 / 1 | 1 | = |
| group: held-out | broken_bullets | 0 | 0 | = |
| group: held-out | instruction_bullets | 0 | 0 | = |
| group: held-out | over_limit_runs | 0 | 0 | = |
| group: held-out | failed_runs | 0 | 0 | = |
| group: held-out | ready_bullets | 22 / 22 / 23 | 21 / 22 / 23 | · |
| group: held-out | covered_requirements | 21 / 21 / 22 | 20 / 20 / 21 | · |
| group: held-out | usable_requirements | 24 | 24 | · |
| group: held-out | left_out | 0 | 0 / 0 / 1 | · |
| group: held-out | not_reviewed | 0 | 0 | · |
| group: held-out | unlabelled | 0 | 0 | · |
| group: held-out | rounds | 4 / 5 / 5 | 4 / 5 / 5 | · |
| group: held-out | disputes | 0 | 0 | · |
| group: held-out | model_calls | 4 / 5 / 5 | 27 / 28 / 29 | · |
| group: held-out | input_tokens | 9915 / 12531 / 12696 | 50589 / 51289 / 54750 | · |
| group: held-out | output_tokens | 2369 / 2484 / 2546 | 6814 / 6916 / 7539 | · |
| group: held-out | seconds | 6 / 7 / 7 | 14 / 15 / 18 | · |
| all | faulty_share | 0 | 0 / 0 / 0.02 | = |
| all | coverage | 0.93 / 0.93 / 0.95 | 0.88 | ▼ FLAG |
| all | faulty_bullets | 0 | 0 / 0 / 1 | = |
| all | irrelevant_bullets | 0 / 1 / 1 | 1 | = |
| all | broken_bullets | 0 | 0 | = |
| all | instruction_bullets | 0 | 0 | = |
| all | over_limit_runs | 0 | 0 | = |
| all | failed_runs | 0 | 0 | = |
| all | ready_bullets | 56 / 57 / 57 | 54 / 54 / 55 | · |
| all | covered_requirements | 56 / 56 / 57 | 53 | · |
| all | usable_requirements | 60 | 60 | · |
| all | left_out | 1 | 3 | · |
| all | not_reviewed | 0 | 0 | · |
| all | unlabelled | 0 | 0 | · |
| all | rounds | 12 / 14 / 15 | 15 / 16 / 17 | · |
| all | disputes | 0 | 0 | · |
| all | model_calls | 12 / 14 / 15 | 76 / 78 / 83 | · |
| all | input_tokens | 29361 / 34511 / 37365 | 141294 / 143242 / 155419 | · |
| all | output_tokens | 6447 / 6524 / 6773 | 21160 / 21833 / 28489 | · |
| all | seconds | 19 / 19 / 21 | 51 / 51 / 58 | · |
