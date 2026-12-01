# Parse coverage: PASS

- Run: parse-coverage-20261201T165124221Z, 2026-12-01T16:51:24.221Z to 2026-12-01T16:51:48.780Z
- Configuration: model gemini-3.5-flash-lite, thinking budget unset, prompt experience-structured-extraction-v3, gap check off
- Versions: fixtures parse-coverage-fixtures-v1, scorer parse-coverage-scorer-v1
- Provenance: commit d78e5ea51aec, decision run; models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite (4 calls)

| Case | content_recall | missed_content | excluded_content | metadata_recall | structural_handled | unassigned_blocks | gap_check_used | missed positions |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| goal-scope-reflection | 1 | 0 | 0 | 1 | 1 | 0 | 0 | none |
| label-prefixed-project | 1 | 0 | 0 | 1 | 1 | 0 | 0 | none |
| long-multi-project | 1 | 0 | 0 | 1 | 1 | 0 | 0 | none |
| profile-subsections | 0.88 | 1 | 0 | 1 | 1 | 0 | 0 | b2 |
| all | 0.99 | 1 | 0 | 1 | 1 | 0 | 0 | |
