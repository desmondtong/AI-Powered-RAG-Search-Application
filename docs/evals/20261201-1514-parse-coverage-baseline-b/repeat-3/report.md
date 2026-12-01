# Parse coverage: PASS

- Run: parse-coverage-20261201T151538969Z, 2026-12-01T15:15:38.969Z to 2026-12-01T15:16:06.858Z
- Configuration: model gemini-3.5-flash-lite, thinking budget unset, prompt experience-structured-extraction-v2, gap check unset
- Versions: fixtures parse-coverage-fixtures-v1, scorer parse-coverage-scorer-v1
- Provenance: commit 9aebac7804ea, decision run; models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite (4 calls)

| Case | content_recall | missed_content | excluded_content | metadata_recall | structural_handled | unassigned_blocks | gap_check_used | missed positions |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| goal-scope-reflection | 0.89 | 1 | 0 | 1 | 1 | 1 | 0 | b13 |
| label-prefixed-project | 0.80 | 2 | 0 | 1 | 1 | 2 | 0 | b7, b15 |
| long-multi-project | 0.79 | 13 | 0 | 1 | 1 | 13 | 0 | b6, b16, b17, b27, b28, b34, b43, b44, b54, b55, b61, b72, b73 |
| profile-subsections | 0.88 | 1 | 0 | 1 | 1 | 2 | 0 | b2 |
| all | 0.81 | 17 | 0 | 1 | 1 | 18 | 0 | |
