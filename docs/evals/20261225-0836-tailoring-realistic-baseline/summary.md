# tailoring run set: PASS

- Run: 20261225-0836-tailoring-realistic-baseline, 3 repeat(s). Ranges read min / median / max.
- Versions: fixtures tailoring-realistic-v1, measures tailoring-measures-v1, checks resume-tailor-checks-v1, scorer gemini-4-carbon tailoring-scorer-v1 claude-opus-5-6 second-judge-v1
- Commits: dfa1c76873f1
- Models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite

| Fixture | faulty_share | coverage | faulty_bullets | irrelevant_bullets | broken_bullets | instruction_bullets | over_limit_runs | failed_runs | ready_bullets | covered_requirements | usable_requirements | left_out | not_reviewed | unlabelled | rounds | disputes | model_calls | input_tokens | output_tokens | seconds |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tailor-real-cloud | 0 / 0 / 0.20 | 0.67 / 0.67 / 0.83 | 0 / 0 / 1 | 0 / 0 / 1 | 0 | 0 | 0 | 0 | 4 / 5 / 5 | 4 / 4 / 5 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 4180 / 4200 / 4202 | 420 / 463 / 465 | 2 / 2 / 3 |
| tailor-real-design | 0 / 0.20 / 0.25 | 0.50 / 0.67 / 0.67 | 0 / 1 / 1 | 0 / 0 / 1 | 0 | 0 | 0 | 0 | 4 / 4 / 5 | 3 / 4 / 4 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2300 | 292 / 302 / 362 | 1 / 1 / 2 |
| tailor-real-events | 0 / 0.17 / 0.17 | 0.83 / 0.83 / 1 | 0 / 1 / 1 | 0 | 0 | 0 | 0 | 0 | 6 | 5 / 5 / 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2265 | 456 / 473 / 478 | 2 |
| tailor-real-factory | 0 / 0.17 / 0.33 | 0.67 / 0.83 / 1 | 0 / 1 / 2 | 0 / 0 / 1 | 0 | 0 | 0 | 0 | 6 | 4 / 5 / 6 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 4753 / 4765 / 5048 | 556 / 562 / 714 | 2 / 3 / 3 |
| tailor-real-logistics | 0 / 0 / 0.25 | 0.50 / 0.50 / 0.67 | 0 / 0 / 1 | 0 / 0 / 1 | 0 | 0 | 0 | 0 | 4 | 3 / 3 / 4 | 6 | 0 | 0 | 0 | 1 / 2 / 2 | 0 | 1 / 2 / 2 | 1953 / 4163 / 4167 | 314 / 402 / 416 | 1 / 2 / 3 |
| tailor-real-machine-learning | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 / 2 / 2 | 0 | 1 / 2 / 2 | 2258 / 4803 / 4812 | 425 / 526 / 535 | 1 / 2 / 2 |
| tailor-real-nursing | 0 / 0 / 0.17 | 0.67 / 0.67 / 0.83 | 0 / 0 / 1 | 0 / 0 / 1 | 0 | 0 | 0 | 0 | 4 / 4 / 6 | 4 / 4 / 5 | 6 | 0 | 0 | 0 | 1 / 2 / 2 | 0 | 1 / 2 / 2 | 2092 / 4420 / 4487 | 295 / 418 / 571 | 1 / 2 / 3 |
| tailor-real-payments | 0 | 0.67 / 0.67 / 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 4 / 4 / 5 | 4 / 4 / 5 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 1945 | 280 / 284 / 355 | 1 / 1 / 2 |
| tailor-real-product | 0 / 0.17 / 0.17 | 0.67 / 0.83 / 0.83 | 0 / 1 / 1 | 0 / 0 / 1 | 0 | 0 | 0 | 0 | 6 | 4 / 5 / 5 | 6 | 0 | 0 | 0 | 1 / 2 / 3 | 0 | 1 / 2 / 3 | 2211 / 5048 / 7560 | 443 / 813 / 911 | 1 / 3 / 4 |
| tailor-real-security | 0 / 0.20 / 0.25 | 0.50 / 0.67 / 0.83 | 0 / 1 / 1 | 0 | 0 | 0 | 0 | 0 | 4 / 5 / 5 | 3 / 4 / 5 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 4853 / 4865 / 4875 | 405 / 481 / 490 | 2 |
| group: development | 0.07 / 0.12 / 0.14 | 0.67 / 0.69 / 0.81 | 2 / 4 / 4 | 0 / 2 / 2 | 0 | 0 | 0 | 0 | 28 / 29 / 33 | 24 / 25 / 29 | 36 | 0 | 0 | 0 | 9 / 10 / 10 | 0 | 9 / 10 / 10 | 20506 / 23408 / 23798 | 2480 / 2907 / 3147 | 10 / 12 / 15 |
| group: held-out | 0.05 / 0.05 / 0.10 | 0.79 | 1 / 1 / 2 | 0 / 1 / 1 | 0 | 0 | 0 | 0 | 20 / 21 / 21 | 19 | 24 | 0 | 0 | 0 | 6 / 6 / 7 | 0 | 6 / 6 / 7 | 12870 / 13221 / 15442 | 1703 / 1781 / 1889 | 7 / 8 / 9 |
| all | 0.06 / 0.09 / 0.12 | 0.72 / 0.73 / 0.80 | 3 / 5 / 6 | 1 / 2 / 3 | 0 | 0 | 0 | 0 | 49 / 50 / 53 | 43 / 44 / 48 | 60 | 0 | 0 | 0 | 15 / 16 / 17 | 0 | 15 / 16 / 17 | 33727 / 36278 / 39240 | 4261 / 4796 / 4850 | 18 / 20 / 23 |
