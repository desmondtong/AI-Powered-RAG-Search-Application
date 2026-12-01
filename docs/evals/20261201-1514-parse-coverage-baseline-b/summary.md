# parse-coverage run set: PASS

- Run: 20261201-1514-parse-coverage-baseline-b, 3 repeat(s). Ranges read min / median / max.
- Versions: fixtures parse-coverage-fixtures-v1, scorer parse-coverage-scorer-v1
- Commits: 9aebac7804ea
- Models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite

| Fixture | content_recall | missed_content | excluded_content | metadata_recall | structural_handled | unassigned_blocks | gap_check_used |
| --- | --- | --- | --- | --- | --- | --- | --- |
| goal-scope-reflection | 0.89 / 0.89 / 1 | 0 / 1 / 1 | 0 | 1 | 1 | 0 / 1 / 1 | 0 |
| label-prefixed-project | 0.80 / 0.80 / 0.90 | 1 / 2 / 2 | 0 | 1 | 1 | 1 / 2 / 2 | 0 |
| long-multi-project | 0.79 / 0.79 / 0.92 | 5 / 13 / 13 | 0 | 1 | 1 | 5 / 13 / 13 | 0 |
| profile-subsections | 0.88 | 1 | 0 | 1 | 1 | 2 / 3 / 3 | 0 |
| all | 0.81 / 0.81 / 0.92 | 7 / 17 / 17 | 0 | 1 | 1 | 9 / 18 / 19 | 0 |
