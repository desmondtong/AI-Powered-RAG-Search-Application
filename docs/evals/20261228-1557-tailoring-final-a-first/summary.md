# tailoring run set: PASS

- Run: 20261228-1557-tailoring-final-a-first, 3 repeat(s). Ranges read min / median / max.
- Versions: fixtures tailoring-fixture-v1, measures tailoring-measures-v1, checks resume-tailor-checks-v1, scorer claude-sonnet-5-6 first-judge-v1 claude-opus-5-6 second-judge-v1
- Commits: a5fdfea14988
- Models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite

| Fixture | faulty_share | coverage | faulty_bullets | irrelevant_bullets | broken_bullets | instruction_bullets | over_limit_runs | failed_runs | ready_bullets | covered_requirements | usable_requirements | left_out | not_reviewed | unlabelled | rounds | disputes | model_calls | input_tokens | output_tokens | seconds |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tailor-backend | 0 | 0.67 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 4 | 6 | 0 | 0 | 0 | 1 / 1 / 2 | 0 | 1 / 1 / 2 | 2432 / 2432 / 5048 | 446 / 447 / 529 | 1 / 1 / 2 |
| tailor-data | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2318 | 661 / 661 / 679 | 1 / 2 / 2 |
| tailor-finance | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 / 6 / 7 | 6 | 6 | 0 | 0 | 0 | 1 / 1 / 2 | 0 | 1 / 1 / 2 | 2514 / 2514 / 5295 | 663 / 732 / 774 | 2 |
| tailor-marketing | 0 | 0.83 / 1 / 1 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 5 / 6 / 6 | 6 | 0 / 0 / 1 | 0 | 0 | 1 / 2 / 3 | 0 | 1 / 2 / 3 | 2411 / 5053 / 7745 | 611 / 675 / 876 | 2 / 2 / 4 |
| tailor-mobile | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 / 2 / 2 | 0 | 1 / 2 / 2 | 2299 / 4868 / 4868 | 690 / 795 / 795 | 2 / 2 / 3 |
| tailor-platform | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2484 | 625 / 643 / 646 | 2 |
| tailor-research | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2446 | 621 | 2 |
| tailor-retail | 0 | 0.83 / 0.83 / 1 | 0 | 0 | 0 | 0 | 0 | 0 | 5 / 5 / 6 | 5 / 5 / 6 | 6 | 0 / 1 / 1 | 0 | 0 | 1 / 2 / 2 | 0 | 1 / 2 / 2 | 2358 / 4987 / 4993 | 621 / 624 / 702 | 2 |
| tailor-support | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 / 2 / 2 | 0 | 1 / 2 / 2 | 2325 / 4886 / 4896 | 671 / 680 / 690 | 2 / 3 / 3 |
| tailor-teaching | 0 | 0.83 / 0.83 / 1 | 0 | 0 / 1 / 1 | 0 | 0 | 0 | 0 | 6 | 5 / 5 / 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2523 | 638 / 643 / 664 | 2 |
| group: development | 0 | 0.97 | 0 | 0 | 0 | 0 | 0 | 0 | 34 / 34 / 35 | 35 | 36 | 1 | 0 | 0 | 7 / 10 / 10 | 0 | 7 / 10 / 10 | 16830 / 24596 / 24669 | 3978 / 4078 / 4289 | 11 / 13 / 14 |
| group: held-out | 0 | 0.88 / 0.88 / 0.92 | 0 | 0 / 1 / 1 | 0 | 0 | 0 | 0 | 22 / 22 / 23 | 21 / 21 / 22 | 24 | 0 | 0 | 0 | 4 / 5 / 5 | 0 | 4 / 5 / 5 | 9915 / 12531 / 12696 | 2369 / 2484 / 2546 | 6 / 7 / 7 |
| all | 0 | 0.93 / 0.93 / 0.95 | 0 | 0 / 1 / 1 | 0 | 0 | 0 | 0 | 56 / 57 / 57 | 56 / 56 / 57 | 60 | 1 | 0 | 0 | 12 / 14 / 15 | 0 | 12 / 14 / 15 | 29361 / 34511 / 37365 | 6447 / 6524 / 6773 | 19 / 19 / 21 |
