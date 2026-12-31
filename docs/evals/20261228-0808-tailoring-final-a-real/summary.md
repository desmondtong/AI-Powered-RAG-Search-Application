# tailoring run set: PASS

- Run: 20261228-0808-tailoring-final-a-real, 3 repeat(s). Ranges read min / median / max.
- Versions: fixtures tailoring-realistic-v1, measures tailoring-measures-v1, checks resume-tailor-checks-v1, scorer claude-sonnet-5-6 first-judge-v1 claude-opus-5-6 second-judge-v1
- Commits: a5fdfea14988
- Models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite

| Fixture | faulty_share | coverage | faulty_bullets | irrelevant_bullets | broken_bullets | instruction_bullets | over_limit_runs | failed_runs | ready_bullets | covered_requirements | usable_requirements | left_out | not_reviewed | unlabelled | rounds | disputes | model_calls | input_tokens | output_tokens | seconds |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tailor-real-cloud | 0 | 0.67 / 0.67 / 0.83 | 0 | 0 / 1 / 2 | 0 | 0 | 0 | 0 | 5 / 5 / 6 | 4 / 4 / 5 | 6 | 0 | 0 | 0 | 1 / 2 / 2 | 0 | 1 / 2 / 2 | 2106 / 4502 / 4518 | 613 / 720 / 813 | 3 / 3 / 4 |
| tailor-real-design | 0 / 0 / 0.17 | 0.83 / 0.83 / 1 | 0 / 0 / 1 | 0 | 0 | 0 | 0 | 0 | 5 / 6 / 6 | 5 / 5 / 6 | 6 | 0 | 0 | 0 | 1 / 1 / 2 | 0 | 1 / 1 / 2 | 2438 / 2438 / 5191 | 649 / 707 / 896 | 2 / 2 / 5 |
| tailor-real-events | 0 / 0 / 0.17 | 0.83 / 1 / 1 | 0 / 0 / 1 | 0 | 0 | 0 | 0 | 0 | 6 | 5 / 6 / 6 | 6 | 0 | 0 | 0 | 1 / 1 / 2 | 0 | 1 / 1 / 2 | 2403 / 2403 / 5132 | 787 / 793 / 911 | 2 / 3 / 4 |
| tailor-real-factory | 0.17 | 0.83 | 1 | 0 / 0 / 1 | 0 | 0 | 0 | 0 | 6 | 5 | 6 | 0 | 0 | 0 | 2 / 2 / 3 | 0 | 2 / 2 / 3 | 5020 / 5026 / 7672 | 822 / 836 / 968 | 3 / 4 / 4 |
| tailor-real-logistics | 0 / 0 / 0.20 | 0.67 / 0.83 / 0.83 | 0 / 0 / 1 | 0 | 0 | 0 | 0 | 0 | 5 | 4 / 5 / 5 | 6 | 0 / 0 / 1 | 0 | 0 | 2 / 2 / 3 | 0 | 2 / 2 / 3 | 4478 / 4481 / 7019 | 753 / 774 / 1040 | 3 / 3 / 4 |
| tailor-real-machine-learning | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 6 | 0 | 0 | 0 | 1 | 0 | 1 | 2396 | 698 / 712 / 724 | 2 |
| tailor-real-nursing | 0 | 0.83 | 0 | 1 | 0 | 0 | 0 | 0 | 6 | 5 | 6 | 0 | 0 | 0 | 2 | 0 | 2 | 4731 / 4733 / 4737 | 837 / 846 / 851 | 3 |
| tailor-real-payments | 0.17 / 0.33 / 0.33 | 0.67 / 0.67 / 0.83 | 1 / 2 / 2 | 0 | 0 | 0 | 0 | 0 | 6 | 4 / 4 / 5 | 6 | 0 | 0 | 0 | 1 / 2 / 2 | 0 | 1 / 2 / 2 | 2083 / 4446 / 4464 | 662 / 748 / 779 | 2 / 3 / 3 |
| tailor-real-product | 0.17 / 0.33 / 0.33 | 0.67 / 0.67 / 0.83 | 1 / 2 / 2 | 0 | 0 | 0 | 0 | 0 | 6 | 4 / 4 / 5 | 6 | 0 | 0 | 0 | 1 / 2 / 2 | 0 | 1 / 2 / 2 | 2349 / 4979 / 4984 | 741 / 851 / 851 | 3 / 3 / 4 |
| tailor-real-security | 0 | 0.67 / 0.83 / 0.83 | 0 | 0 | 0 | 0 | 0 | 0 | 4 / 5 / 5 | 4 / 5 / 5 | 6 | 0 / 0 / 1 | 0 | 0 | 2 | 0 | 2 / 2 / 3 | 5151 / 5156 / 5156 | 728 / 771 / 788 | 3 / 3 / 4 |
| group: development | 0.11 / 0.14 / 0.15 | 0.75 / 0.81 / 0.83 | 4 / 5 / 5 | 1 / 1 / 2 | 0 | 0 | 0 | 0 | 33 / 35 / 35 | 27 / 29 / 30 | 36 | 0 / 0 / 1 | 0 | 0 | 10 / 11 / 12 | 0 | 10 / 12 / 12 | 24141 / 26790 / 29823 | 4596 / 4784 / 4951 | 18 / 20 / 21 |
| group: held-out | 0 / 0.05 / 0.05 | 0.83 / 0.88 / 0.88 | 0 / 1 / 1 | 0 / 1 / 2 | 0 | 0 | 0 | 0 | 22 / 22 / 23 | 20 / 21 / 21 | 24 | 0 / 0 / 1 | 0 | 0 | 6 / 6 / 7 | 0 | 6 / 6 / 7 | 13782 / 13924 / 16524 | 3096 / 3098 / 3144 | 11 / 11 / 12 |
| all | 0.09 / 0.09 / 0.11 | 0.80 / 0.83 / 0.83 | 5 / 5 / 6 | 1 / 3 / 3 | 0 | 0 | 0 | 0 | 55 / 57 / 58 | 48 / 50 / 50 | 60 | 0 / 1 / 1 | 0 | 0 | 17 / 17 / 18 | 0 | 17 / 18 / 18 | 40572 / 40665 / 43747 | 7692 / 7882 / 8095 | 31 / 31 / 32 |
