# Parse coverage: PASS

- Run: parse-coverage-20261201T151458141Z, 2026-12-01T15:14:58.141Z to 2026-12-01T15:15:38.969Z
- Configuration: model gemini-3.5-flash-lite, thinking budget unset, prompt experience-structured-extraction-v2, gap check unset
- Versions: fixtures parse-coverage-fixtures-v1, scorer parse-coverage-scorer-v1
- Provenance: commit 9aebac7804ea, decision run; models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite (4 calls)

| Case | content_recall | missed_content | excluded_content | metadata_recall | structural_handled | unassigned_blocks | gap_check_used | missed positions |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| goal-scope-reflection | 1 | 0 | 0 | 1 | 1 | 0 | 0 | none |
| label-prefixed-project | 0.90 | 1 | 0 | 1 | 1 | 1 | 0 | b15 |
| long-multi-project | 0.92 | 5 | 0 | 1 | 1 | 5 | 0 | b17, b28, b44, b55, b73 |
| profile-subsections | 0.88 | 1 | 0 | 1 | 1 | 3 | 0 | b2 |
| all | 0.92 | 7 | 0 | 1 | 1 | 9 | 0 | |
