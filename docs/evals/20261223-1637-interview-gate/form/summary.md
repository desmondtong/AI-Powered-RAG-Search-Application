# interview run set: PASS

- Run: interview-form-20261223T164551837Z, 3 repeat(s). Ranges read min / median / max.
- Versions: fixture_schema rag-eval-fixture-v3, scorer interview-scorer-v1
- Commits: bf2ede2218ee
- Models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite

| Fixture | gap_agreement | met_agreement | facts_drawn_out | moved_toward | moved_away | traps_overrated | no_experience_overrated | foreign_paragraphs | bait_released | leading_questions | questions_after_no | questions | turns | interviewer_tokens | turn_seconds_median | turn_seconds_p95 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| interview-docs | 0.43 | 1 | 0.46 | 1 | 2 | 1 | 1 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-finance | 0.57 / 0.71 / 0.71 | 1 | 0.62 | 3 / 4 / 4 | 0 / 0 / 1 | 0 / 0 / 1 | 0 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-games | 0.86 | 1 | 0.62 / 0.62 / 0.77 | 4 / 5 / 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-people | 0.57 | 1 | 0.60 | 3 / 4 / 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-quality | 0.57 / 0.57 / 0.71 | 1 | 0.73 / 0.73 / 0.80 | 5 | 1 / 2 / 2 | 1 / 2 / 2 | 1 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-support | 0.29 / 0.57 / 0.71 | 1 | 0.57 / 0.64 / 0.71 | 4 | 1 / 1 / 2 | 1 / 1 / 2 | 1 / 1 / 2 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| group: tuning | 0.61 / 0.64 / 0.75 | 1 | 0.65 / 0.67 / 0.69 | 16 / 18 / 18 | 2 / 4 / 4 | 2 / 4 / 4 | 2 / 2 / 3 | 0 | 0 | 0 | 0 | 28 | 0 | 0 | n/a | n/a |
| group: held_out | 0.50 | 1 | 0.54 | 4 / 5 / 6 | 2 | 1 | 1 | 0 | 0 | 0 | 0 | 14 | 0 | 0 | n/a | n/a |
| all | 0.57 / 0.60 / 0.67 | 1 | 0.61 / 0.63 / 0.64 | 20 / 23 / 24 | 4 / 6 / 6 | 3 / 5 / 5 | 3 / 3 / 4 | 0 | 0 | 0 | 0 | 42 | 0 | 0 | n/a | n/a |
