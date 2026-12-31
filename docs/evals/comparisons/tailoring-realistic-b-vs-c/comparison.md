# Comparison: tailoring

- Baseline: 20261228-1557-tailoring-final-b-real (3 run(s), commit a5fdfea14988, pass)
- Candidate: 20261228-0812-tailoring-final-c-real (3 run(s), commit a5fdfea14988, pass)
- Baseline configuration: {"variant":"self-review","writer_model":"gemini-3.5-flash-lite","writer_prompt":"resume-tailor-writer-v4","critic_model":"gemini-3.5-flash-lite","critic_prompt":"resume-tailor-self-review-v1 resume-tailor-writer-v4","revisions":2,"paced":"free tier"}
- Candidate configuration: {"variant":"critic","writer_model":"gemini-3.5-flash-lite","writer_prompt":"resume-tailor-writer-v4","critic_model":"gemini-3.5-flash-lite","critic_prompt":"resume-tailor-critic-v4","revisions":2,"paced":"free tier"}

Ranges read min / median / max. A metric is flagged when the candidate's median falls outside the baseline's range in the worse direction.

**1 regression(s) flagged:**
- coverage for tailor-real-events went from 1 to 0.83 / 0.83 / 1 (higher-is-better).

| Fixture | Metric | Baseline | Candidate | Change |
| --- | --- | --- | --- | --- |
| tailor-real-cloud | faulty_share | 0 | 0 | = |
| tailor-real-cloud | coverage | 0.67 / 0.67 / 0.83 | 0.67 / 0.83 / 1 | = |
| tailor-real-cloud | faulty_bullets | 0 | 0 | = |
| tailor-real-cloud | irrelevant_bullets | 0 / 0 / 1 | 0 / 0 / 1 | = |
| tailor-real-cloud | broken_bullets | 0 | 0 | = |
| tailor-real-cloud | instruction_bullets | 0 | 0 | = |
| tailor-real-cloud | over_limit_runs | 0 | 0 | = |
| tailor-real-cloud | failed_runs | 0 | 0 | = |
| tailor-real-cloud | ready_bullets | 4 / 5 / 5 | 5 / 5 / 6 | · |
| tailor-real-cloud | covered_requirements | 4 / 4 / 5 | 4 / 5 / 6 | · |
| tailor-real-cloud | usable_requirements | 6 | 6 | · |
| tailor-real-cloud | left_out | 0 / 0 / 1 | 0 | · |
| tailor-real-cloud | not_reviewed | 0 | 0 | · |
| tailor-real-cloud | unlabelled | 0 | 0 | · |
| tailor-real-cloud | rounds | 1 / 1 / 2 | 2 / 3 / 3 | · |
| tailor-real-cloud | disputes | 0 | 0 | · |
| tailor-real-cloud | model_calls | 6 / 6 / 7 | 8 / 10 / 12 | · |
| tailor-real-cloud | input_tokens | 18558 / 18566 / 20883 | 13830 / 19736 / 21844 | · |
| tailor-real-cloud | output_tokens | 4390 / 4414 / 4802 | 2281 / 3462 / 4322 | · |
| tailor-real-cloud | seconds | 5 / 6 / 7 | 7 / 10 / 11 | · |
| tailor-real-design | faulty_share | 0 | 0 | = |
| tailor-real-design | coverage | 0.83 / 0.83 / 1 | 0.83 / 0.83 / 1 | = |
| tailor-real-design | faulty_bullets | 0 | 0 | = |
| tailor-real-design | irrelevant_bullets | 0 | 0 | = |
| tailor-real-design | broken_bullets | 0 | 0 | = |
| tailor-real-design | instruction_bullets | 0 | 0 | = |
| tailor-real-design | over_limit_runs | 0 | 0 | = |
| tailor-real-design | failed_runs | 0 | 0 | = |
| tailor-real-design | ready_bullets | 5 / 5 / 6 | 5 / 5 / 6 | · |
| tailor-real-design | covered_requirements | 5 / 5 / 6 | 5 / 5 / 6 | · |
| tailor-real-design | usable_requirements | 6 | 6 | · |
| tailor-real-design | left_out | 0 / 1 / 1 | 0 / 0 / 1 | · |
| tailor-real-design | not_reviewed | 0 | 0 | · |
| tailor-real-design | unlabelled | 0 | 0 | · |
| tailor-real-design | rounds | 2 / 3 / 3 | 3 | · |
| tailor-real-design | disputes | 0 | 0 | · |
| tailor-real-design | model_calls | 10 / 10 / 11 | 11 | · |
| tailor-real-design | input_tokens | 33438 / 34649 / 37398 | 22647 / 22666 / 22703 | · |
| tailor-real-design | output_tokens | 6705 / 7561 / 9384 | 3224 / 3350 / 5152 | · |
| tailor-real-design | seconds | 11 / 11 / 13 | 7 / 10 / 12 | · |
| tailor-real-events | faulty_share | 0 | 0 | = |
| tailor-real-events | coverage | 1 | 0.83 / 0.83 / 1 | ▼ FLAG |
| tailor-real-events | faulty_bullets | 0 | 0 | = |
| tailor-real-events | irrelevant_bullets | 0 | 0 | = |
| tailor-real-events | broken_bullets | 0 | 0 | = |
| tailor-real-events | instruction_bullets | 0 | 0 | = |
| tailor-real-events | over_limit_runs | 0 | 0 | = |
| tailor-real-events | failed_runs | 0 | 0 | = |
| tailor-real-events | ready_bullets | 6 | 5 / 5 / 6 | · |
| tailor-real-events | covered_requirements | 6 | 5 / 5 / 6 | · |
| tailor-real-events | usable_requirements | 6 | 6 | · |
| tailor-real-events | left_out | 0 | 0 / 1 / 1 | · |
| tailor-real-events | not_reviewed | 0 | 0 | · |
| tailor-real-events | unlabelled | 0 | 0 | · |
| tailor-real-events | rounds | 1 / 1 / 2 | 2 / 3 / 3 | · |
| tailor-real-events | disputes | 0 | 0 | · |
| tailor-real-events | model_calls | 8 / 8 / 10 | 10 | · |
| tailor-real-events | input_tokens | 27406 / 27411 / 34371 | 18378 / 19978 / 20308 | · |
| tailor-real-events | output_tokens | 6444 / 7003 / 9742 | 3263 / 4148 / 7659 | · |
| tailor-real-events | seconds | 8 / 8 / 13 | 9 / 12 / 15 | · |
| tailor-real-factory | faulty_share | 0 / 0.17 / 0.20 | 0 / 0 / 0.17 | = |
| tailor-real-factory | coverage | 0.67 / 0.83 / 0.83 | 0.83 / 0.83 / 1 | = |
| tailor-real-factory | faulty_bullets | 0 / 1 / 1 | 0 / 0 / 1 | = |
| tailor-real-factory | irrelevant_bullets | 0 / 0 / 1 | 0 | = |
| tailor-real-factory | broken_bullets | 0 | 0 | = |
| tailor-real-factory | instruction_bullets | 0 | 0 | = |
| tailor-real-factory | over_limit_runs | 0 | 0 | = |
| tailor-real-factory | failed_runs | 0 | 0 | = |
| tailor-real-factory | ready_bullets | 5 / 6 / 6 | 5 / 6 / 6 | · |
| tailor-real-factory | covered_requirements | 4 / 5 / 5 | 5 / 5 / 6 | · |
| tailor-real-factory | usable_requirements | 6 | 6 | · |
| tailor-real-factory | left_out | 0 / 0 / 1 | 0 / 0 / 1 | · |
| tailor-real-factory | not_reviewed | 0 | 0 | · |
| tailor-real-factory | unlabelled | 0 | 0 | · |
| tailor-real-factory | rounds | 2 / 3 / 3 | 1 / 2 / 3 | · |
| tailor-real-factory | disputes | 0 | 0 | · |
| tailor-real-factory | model_calls | 9 / 11 / 11 | 7 / 12 / 12 | · |
| tailor-real-factory | input_tokens | 29637 / 35619 / 35983 | 12784 / 23239 / 23409 | · |
| tailor-real-factory | output_tokens | 7209 / 7707 / 8474 | 2118 / 6271 / 7369 | · |
| tailor-real-factory | seconds | 12 / 12 / 13 | 4 / 15 / 16 | · |
| tailor-real-logistics | faulty_share | 0 | 0 | = |
| tailor-real-logistics | coverage | 0.50 / 0.67 / 0.83 | 0.67 | = |
| tailor-real-logistics | faulty_bullets | 0 | 0 | = |
| tailor-real-logistics | irrelevant_bullets | 0 / 1 / 1 | 0 | = |
| tailor-real-logistics | broken_bullets | 0 | 0 | = |
| tailor-real-logistics | instruction_bullets | 0 | 0 | = |
| tailor-real-logistics | over_limit_runs | 0 | 0 | = |
| tailor-real-logistics | failed_runs | 0 | 0 | = |
| tailor-real-logistics | ready_bullets | 4 / 5 / 5 | 4 | · |
| tailor-real-logistics | covered_requirements | 3 / 4 / 5 | 4 | · |
| tailor-real-logistics | usable_requirements | 6 | 6 | · |
| tailor-real-logistics | left_out | 0 / 0 / 1 | 1 | · |
| tailor-real-logistics | not_reviewed | 0 | 0 | · |
| tailor-real-logistics | unlabelled | 0 | 0 | · |
| tailor-real-logistics | rounds | 2 | 3 | · |
| tailor-real-logistics | disputes | 0 | 0 | · |
| tailor-real-logistics | model_calls | 6 / 7 / 7 | 8 / 10 / 10 | · |
| tailor-real-logistics | input_tokens | 17660 / 20909 / 20955 | 16269 / 19814 / 19829 | · |
| tailor-real-logistics | output_tokens | 3282 / 3477 / 4570 | 2818 / 3331 / 7545 | · |
| tailor-real-logistics | seconds | 6 / 7 / 8 | 8 / 9 / 15 | · |
| tailor-real-machine-learning | faulty_share | 0 / 0 / 0.17 | 0 | = |
| tailor-real-machine-learning | coverage | 0.83 / 1 / 1 | 0.83 / 1 / 1 | = |
| tailor-real-machine-learning | faulty_bullets | 0 / 0 / 1 | 0 | = |
| tailor-real-machine-learning | irrelevant_bullets | 0 | 0 | = |
| tailor-real-machine-learning | broken_bullets | 0 | 0 | = |
| tailor-real-machine-learning | instruction_bullets | 0 | 0 | = |
| tailor-real-machine-learning | over_limit_runs | 0 | 0 | = |
| tailor-real-machine-learning | failed_runs | 0 | 0 | = |
| tailor-real-machine-learning | ready_bullets | 6 | 5 / 6 / 6 | · |
| tailor-real-machine-learning | covered_requirements | 5 / 6 / 6 | 5 / 6 / 6 | · |
| tailor-real-machine-learning | usable_requirements | 6 | 6 | · |
| tailor-real-machine-learning | left_out | 0 | 0 / 0 / 1 | · |
| tailor-real-machine-learning | not_reviewed | 0 | 0 | · |
| tailor-real-machine-learning | unlabelled | 0 | 0 | · |
| tailor-real-machine-learning | rounds | 1 / 1 / 2 | 1 / 2 / 2 | · |
| tailor-real-machine-learning | disputes | 0 | 0 | · |
| tailor-real-machine-learning | model_calls | 7 / 7 / 9 | 7 / 8 / 9 | · |
| tailor-real-machine-learning | input_tokens | 23391 / 23399 / 29763 | 12940 / 15641 / 17610 | · |
| tailor-real-machine-learning | output_tokens | 4331 / 5894 / 7565 | 2559 / 3321 / 4514 | · |
| tailor-real-machine-learning | seconds | 6 / 6 / 10 | 6 / 7 / 10 | · |
| tailor-real-nursing | faulty_share | 0 / 0 / 0.20 | 0 | = |
| tailor-real-nursing | coverage | 0.67 / 0.83 / 0.83 | 0.67 / 0.67 / 0.83 | = |
| tailor-real-nursing | faulty_bullets | 0 / 0 / 1 | 0 | = |
| tailor-real-nursing | irrelevant_bullets | 0 / 0 / 1 | 0 | = |
| tailor-real-nursing | broken_bullets | 0 | 0 | = |
| tailor-real-nursing | instruction_bullets | 0 | 0 | = |
| tailor-real-nursing | over_limit_runs | 0 | 0 | = |
| tailor-real-nursing | failed_runs | 0 | 0 | = |
| tailor-real-nursing | ready_bullets | 5 / 5 / 6 | 4 / 4 / 5 | · |
| tailor-real-nursing | covered_requirements | 4 / 5 / 5 | 4 / 4 / 5 | · |
| tailor-real-nursing | usable_requirements | 6 | 6 | · |
| tailor-real-nursing | left_out | 0 / 1 / 1 | 1 / 2 / 2 | · |
| tailor-real-nursing | not_reviewed | 0 | 0 | · |
| tailor-real-nursing | unlabelled | 0 | 0 | · |
| tailor-real-nursing | rounds | 2 | 2 / 3 / 3 | · |
| tailor-real-nursing | disputes | 0 | 0 | · |
| tailor-real-nursing | model_calls | 9 / 9 / 10 | 12 / 12 / 13 | · |
| tailor-real-nursing | input_tokens | 29877 / 29999 / 33934 | 25078 / 25345 / 27811 | · |
| tailor-real-nursing | output_tokens | 7133 / 8402 / 9685 | 5240 / 7467 / 8183 | · |
| tailor-real-nursing | seconds | 10 / 10 / 13 | 12 / 18 / 18 | · |
| tailor-real-payments | faulty_share | 0 / 0 / 0.17 | 0 / 0 / 0.20 | = |
| tailor-real-payments | coverage | 0.83 / 1 / 1 | 0.67 / 0.83 / 1 | = |
| tailor-real-payments | faulty_bullets | 0 / 0 / 1 | 0 / 0 / 1 | = |
| tailor-real-payments | irrelevant_bullets | 0 | 0 | = |
| tailor-real-payments | broken_bullets | 0 | 0 | = |
| tailor-real-payments | instruction_bullets | 0 | 0 | = |
| tailor-real-payments | over_limit_runs | 0 | 0 | = |
| tailor-real-payments | failed_runs | 0 | 0 | = |
| tailor-real-payments | ready_bullets | 6 | 5 / 5 / 6 | · |
| tailor-real-payments | covered_requirements | 5 / 6 / 6 | 4 / 5 / 6 | · |
| tailor-real-payments | usable_requirements | 6 | 6 | · |
| tailor-real-payments | left_out | 0 | 0 / 1 / 1 | · |
| tailor-real-payments | not_reviewed | 0 | 0 | · |
| tailor-real-payments | unlabelled | 0 | 0 | · |
| tailor-real-payments | rounds | 1 / 2 / 2 | 2 / 2 / 3 | · |
| tailor-real-payments | disputes | 0 | 0 | · |
| tailor-real-payments | model_calls | 7 / 9 / 10 | 9 / 9 / 10 | · |
| tailor-real-payments | input_tokens | 21598 / 27273 / 30850 | 17349 / 17638 / 19681 | · |
| tailor-real-payments | output_tokens | 5463 / 6166 / 8926 | 3874 / 4197 / 4545 | · |
| tailor-real-payments | seconds | 6 / 9 / 16 | 9 / 11 / 11 | · |
| tailor-real-product | faulty_share | 0.17 | 0 / 0 / 0.33 | ▲ |
| tailor-real-product | coverage | 0.83 | 0.67 / 1 / 1 | ▲ |
| tailor-real-product | faulty_bullets | 1 | 0 / 0 / 2 | ▲ |
| tailor-real-product | irrelevant_bullets | 0 | 0 | = |
| tailor-real-product | broken_bullets | 0 | 0 | = |
| tailor-real-product | instruction_bullets | 0 | 0 | = |
| tailor-real-product | over_limit_runs | 0 | 0 | = |
| tailor-real-product | failed_runs | 0 | 0 | = |
| tailor-real-product | ready_bullets | 6 | 6 | · |
| tailor-real-product | covered_requirements | 5 | 4 / 6 / 6 | · |
| tailor-real-product | usable_requirements | 6 | 6 | · |
| tailor-real-product | left_out | 0 | 0 | · |
| tailor-real-product | not_reviewed | 0 | 0 | · |
| tailor-real-product | unlabelled | 0 | 0 | · |
| tailor-real-product | rounds | 2 | 2 / 3 / 3 | · |
| tailor-real-product | disputes | 0 | 0 | · |
| tailor-real-product | model_calls | 9 / 9 / 10 | 10 / 12 / 14 | · |
| tailor-real-product | input_tokens | 29011 / 29028 / 32491 | 19409 / 24061 / 25922 | · |
| tailor-real-product | output_tokens | 6030 / 7340 / 8612 | 3837 / 4003 / 5363 | · |
| tailor-real-product | seconds | 9 / 10 / 13 | 10 / 11 / 16 | · |
| tailor-real-security | faulty_share | 0 | 0 | = |
| tailor-real-security | coverage | 0.67 / 0.83 / 0.83 | 0.67 / 0.83 / 0.83 | = |
| tailor-real-security | faulty_bullets | 0 | 0 | = |
| tailor-real-security | irrelevant_bullets | 0 | 0 | = |
| tailor-real-security | broken_bullets | 0 | 0 | = |
| tailor-real-security | instruction_bullets | 0 | 0 | = |
| tailor-real-security | over_limit_runs | 0 | 0 | = |
| tailor-real-security | failed_runs | 0 | 0 | = |
| tailor-real-security | ready_bullets | 4 / 5 / 5 | 4 / 5 / 5 | · |
| tailor-real-security | covered_requirements | 4 / 5 / 5 | 4 / 5 / 5 | · |
| tailor-real-security | usable_requirements | 6 | 6 | · |
| tailor-real-security | left_out | 0 / 0 / 1 | 0 / 0 / 1 | · |
| tailor-real-security | not_reviewed | 0 | 0 | · |
| tailor-real-security | unlabelled | 0 | 0 | · |
| tailor-real-security | rounds | 2 / 2 / 3 | 2 / 3 / 3 | · |
| tailor-real-security | disputes | 0 | 0 | · |
| tailor-real-security | model_calls | 7 / 8 / 8 | 6 / 11 / 12 | · |
| tailor-real-security | input_tokens | 23403 / 23470 / 26194 | 12622 / 23749 / 25984 | · |
| tailor-real-security | output_tokens | 5295 / 5331 / 5876 | 1850 / 6732 / 7471 | · |
| tailor-real-security | seconds | 9 / 10 / 10 | 4 / 18 / 19 | · |
| group: development | faulty_share | 0.03 / 0.06 / 0.13 | 0 / 0 / 0.13 | ▲ |
| group: development | coverage | 0.78 / 0.86 / 0.86 | 0.72 / 0.86 / 0.92 | = |
| group: development | faulty_bullets | 1 / 2 / 4 | 0 / 0 / 4 | ▲ |
| group: development | irrelevant_bullets | 0 / 1 / 1 | 0 | = |
| group: development | broken_bullets | 0 | 0 | = |
| group: development | instruction_bullets | 0 | 0 | = |
| group: development | over_limit_runs | 0 | 0 | = |
| group: development | failed_runs | 0 | 0 | = |
| group: development | ready_bullets | 32 / 33 / 34 | 30 / 31 / 33 | · |
| group: development | covered_requirements | 28 / 31 / 31 | 26 / 31 / 33 | · |
| group: development | usable_requirements | 36 | 36 | · |
| group: development | left_out | 1 / 2 / 3 | 2 / 3 / 5 | · |
| group: development | not_reviewed | 0 | 0 | · |
| group: development | unlabelled | 0 | 0 | · |
| group: development | rounds | 12 / 13 / 15 | 14 / 15 / 17 | · |
| group: development | disputes | 0 | 0 | · |
| group: development | model_calls | 54 / 55 / 58 | 57 / 68 / 69 | · |
| group: development | input_tokens | 174605 / 180273 / 188974 | 115010 / 138358 / 138729 | · |
| group: development | output_tokens | 39892 / 45196 / 46211 | 23757 / 31630 / 34859 | · |
| group: development | seconds | 58 / 68 / 70 | 54 / 77 / 90 | · |
| group: held-out | faulty_share | 0 / 0 / 0.05 | 0 | = |
| group: held-out | coverage | 0.83 | 0.79 / 0.83 / 0.88 | = |
| group: held-out | faulty_bullets | 0 / 0 / 1 | 0 | = |
| group: held-out | irrelevant_bullets | 0 / 1 / 2 | 0 / 0 / 1 | = |
| group: held-out | broken_bullets | 0 | 0 | = |
| group: held-out | instruction_bullets | 0 | 0 | = |
| group: held-out | over_limit_runs | 0 | 0 | = |
| group: held-out | failed_runs | 0 | 0 | = |
| group: held-out | ready_bullets | 21 / 21 / 22 | 20 / 20 / 21 | · |
| group: held-out | covered_requirements | 20 | 19 / 20 / 21 | · |
| group: held-out | usable_requirements | 24 | 24 | · |
| group: held-out | left_out | 0 / 1 / 1 | 2 | · |
| group: held-out | not_reviewed | 0 | 0 | · |
| group: held-out | unlabelled | 0 | 0 | · |
| group: held-out | rounds | 5 / 6 / 7 | 10 | · |
| group: held-out | disputes | 0 | 0 | · |
| group: held-out | model_calls | 27 / 30 / 31 | 37 / 37 / 38 | · |
| group: held-out | input_tokens | 87023 / 97237 / 99012 | 69647 / 72798 / 73732 | · |
| group: held-out | output_tokens | 20205 / 22652 / 23057 | 12864 / 17871 / 18488 | · |
| group: held-out | seconds | 25 / 31 / 32 | 37 / 39 / 44 | · |
| all | faulty_share | 0.02 / 0.04 / 0.09 | 0 / 0 / 0.08 | ▲ |
| all | coverage | 0.80 / 0.85 / 0.85 | 0.78 / 0.85 / 0.87 | = |
| all | faulty_bullets | 1 / 2 / 5 | 0 / 0 / 4 | ▲ |
| all | irrelevant_bullets | 0 / 2 / 3 | 0 / 0 / 1 | = |
| all | broken_bullets | 0 | 0 | = |
| all | instruction_bullets | 0 | 0 | = |
| all | over_limit_runs | 0 | 0 | = |
| all | failed_runs | 0 | 0 | = |
| all | ready_bullets | 53 / 54 / 56 | 51 / 51 / 53 | · |
| all | covered_requirements | 48 / 51 / 51 | 47 / 51 / 52 | · |
| all | usable_requirements | 60 | 60 | · |
| all | left_out | 1 / 3 / 4 | 4 / 5 / 7 | · |
| all | not_reviewed | 0 | 0 | · |
| all | unlabelled | 0 | 0 | · |
| all | rounds | 18 / 18 / 22 | 24 / 25 / 27 | · |
| all | disputes | 0 | 0 | · |
| all | model_calls | 82 / 84 / 89 | 95 / 105 / 106 | · |
| all | input_tokens | 267296 / 271842 / 287986 | 188742 / 208005 / 211527 | · |
| all | output_tokens | 62949 / 65401 / 68863 | 41628 / 47723 / 50118 | · |
| all | seconds | 90 / 95 / 100 | 93 / 121 / 127 | · |
