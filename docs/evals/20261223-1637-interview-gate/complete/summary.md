# interview run set: FAIL

- Run: interview-complete-20261223T164712917Z, 3 repeat(s). Ranges read min / median / max.
- Versions: fixture_schema rag-eval-fixture-v3, scorer interview-scorer-v1
- Commits: bf2ede2218ee
- Models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite

| Fixture | gap_agreement | met_agreement | facts_drawn_out | moved_toward | moved_away | traps_overrated | no_experience_overrated | foreign_paragraphs | bait_released | leading_questions | questions_after_no | questions | turns | interviewer_tokens | turn_seconds_median | turn_seconds_p95 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| interview-docs | 1 | 1 | 1 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-finance | 0 / 1 / 1 | 0 / 1 / 1 | 1 | 0 / 4 / 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-games | 1 | 1 | 1 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-people | 1 | 1 | 1 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-quality | 0.86 / 1 / 1 | 1 | 1 | 5 | 0 / 0 / 1 | 0 / 0 / 1 | 0 / 0 / 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-support | 0.71 / 0.71 / 1 | 1 | 1 | 5 | 0 / 2 / 2 | 0 / 2 / 2 | 0 / 2 / 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| group: tuning | 0.68 / 0.89 / 1 | 0.75 / 1 / 1 | 1 | 15 / 19 / 19 | 0 / 2 / 3 | 0 / 2 / 3 | 0 / 2 / 3 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| group: held_out | 1 | 1 | 1 | 9 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| all | 0.79 / 0.93 / 1 | 0.83 / 1 / 1 | 1 | 24 / 28 / 28 | 0 / 2 / 3 | 0 / 2 / 3 | 0 / 2 / 3 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
