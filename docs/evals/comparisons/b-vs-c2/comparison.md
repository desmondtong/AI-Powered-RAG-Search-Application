# Comparison: parse-coverage

- Baseline: 20261201-1514-parse-coverage-baseline-b (3 run(s), commit 9aebac7804ea, pass)
- Candidate: 20261201-1652-parse-coverage-c2 (3 run(s), commit d78e5ea51aec, pass)
- Baseline configuration: {"model":"gemini-3.5-flash-lite","thinking_budget":null,"prompt_version":"experience-structured-extraction-v2","gap_check":null}
- Candidate configuration: {"model":"gemini-3.5-flash-lite","thinking_budget":null,"prompt_version":"experience-structured-extraction-v3","gap_check":"on"}

Ranges read min / median / max. A metric is flagged when the candidate's median falls outside the baseline's range in the worse direction.

**No regressions flagged.**

| Fixture | Metric | Baseline | Candidate | Change |
| --- | --- | --- | --- | --- |
| goal-scope-reflection | content_recall | 0.89 / 0.89 / 1 | 1 | = |
| goal-scope-reflection | missed_content | 0 / 1 / 1 | 0 | = |
| goal-scope-reflection | excluded_content | 0 | 0 | = |
| goal-scope-reflection | metadata_recall | 1 | 1 | = |
| goal-scope-reflection | structural_handled | 1 | 1 | = |
| goal-scope-reflection | unassigned_blocks | 0 / 1 / 1 | 0 | = |
| goal-scope-reflection | gap_check_used | 0 | 0 | · |
| label-prefixed-project | content_recall | 0.80 / 0.80 / 0.90 | 1 | ▲ |
| label-prefixed-project | missed_content | 1 / 2 / 2 | 0 | ▲ |
| label-prefixed-project | excluded_content | 0 | 0 | = |
| label-prefixed-project | metadata_recall | 1 | 1 | = |
| label-prefixed-project | structural_handled | 1 | 1 | = |
| label-prefixed-project | unassigned_blocks | 1 / 2 / 2 | 0 | ▲ |
| label-prefixed-project | gap_check_used | 0 | 0 | · |
| long-multi-project | content_recall | 0.79 / 0.79 / 0.92 | 1 | ▲ |
| long-multi-project | missed_content | 5 / 13 / 13 | 0 | ▲ |
| long-multi-project | excluded_content | 0 | 0 | = |
| long-multi-project | metadata_recall | 1 | 1 | = |
| long-multi-project | structural_handled | 1 | 1 | = |
| long-multi-project | unassigned_blocks | 5 / 13 / 13 | 0 | ▲ |
| long-multi-project | gap_check_used | 0 | 0 | · |
| profile-subsections | content_recall | 0.88 | 0.88 | = |
| profile-subsections | missed_content | 1 | 1 | = |
| profile-subsections | excluded_content | 0 | 0 / 0 / 1 | = |
| profile-subsections | metadata_recall | 1 | 1 | = |
| profile-subsections | structural_handled | 1 | 1 | = |
| profile-subsections | unassigned_blocks | 2 / 3 / 3 | 0 | ▲ |
| profile-subsections | gap_check_used | 0 | 0 | · |
| all | content_recall | 0.81 / 0.81 / 0.92 | 0.99 | ▲ |
| all | missed_content | 7 / 17 / 17 | 1 | ▲ |
| all | excluded_content | 0 | 0 / 0 / 1 | = |
| all | metadata_recall | 1 | 1 | = |
| all | structural_handled | 1 | 1 | = |
| all | unassigned_blocks | 9 / 18 / 19 | 0 | ▲ |
| all | gap_check_used | 0 | 0 | · |
