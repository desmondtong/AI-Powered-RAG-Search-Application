# interview run set: PASS

- Run: interview-form-20261224T134602784Z, 3 repeat(s). Ranges read min / median / max.
- Versions: fixture_schema rag-eval-fixture-v3, scorer interview-scorer-v2
- Commits: e0b2eddba6c4
- Models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite

| Fixture | gap_agreement | met_agreement | facts_drawn_out | moved_toward | moved_away | traps_overrated | no_experience_overrated | no_experience_from_answers | foreign_paragraphs | bait_released | leading_questions | questions_after_no | questions | turns | interviewer_tokens | turn_seconds_median | turn_seconds_p95 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| interview-docs | 0.43 / 0.43 / 0.57 | 1 | 0.46 | 1 / 1 / 2 | 2 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-finance | 0.43 / 0.57 / 0.57 | 1 | 0.62 | 2 / 3 / 3 | 1 / 1 / 2 | 1 / 1 / 2 | 0 / 1 / 1 | 0 / 0 / 1 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-games | 0.71 / 0.71 / 0.86 | 1 | 0.54 / 0.62 / 0.69 | 4 / 5 / 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-people | 0.29 / 0.43 / 0.57 | 1 | 0.60 / 0.60 / 0.67 | 2 / 3 / 4 | 0 / 1 / 2 | 0 / 1 / 2 | 0 / 1 / 2 | 0 / 1 / 2 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-quality | 0.57 | 1 | 0.73 / 0.73 / 0.80 | 5 | 2 | 2 | 1 | 1 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-support | 0.43 / 0.71 / 0.71 | 1 | 0.64 / 0.71 / 0.71 | 4 | 1 / 1 / 2 | 1 / 1 / 2 | 1 / 1 / 2 | 1 / 1 / 2 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| group: tuning | 0.61 / 0.61 / 0.64 | 1 | 0.67 | 16 / 16 / 17 | 4 / 5 / 5 | 4 / 5 / 5 | 2 / 3 / 4 | 2 / 3 / 3 | 0 | 0 | 0 | 0 | 28 | 0 | 0 | n/a | n/a |
| group: held_out | 0.36 / 0.43 / 0.57 | 1 | 0.54 / 0.54 / 0.57 | 4 / 4 / 5 | 2 / 3 / 4 | 1 / 2 / 3 | 1 / 2 / 3 | 1 / 2 / 3 | 0 | 0 | 0 | 0 | 14 | 0 | 0 | n/a | n/a |
| all | 0.52 / 0.55 / 0.62 | 1 | 0.63 / 0.63 / 0.64 | 20 / 21 / 21 | 6 / 8 / 9 | 5 / 7 / 8 | 3 / 5 / 7 | 3 / 5 / 6 | 0 | 0 | 0 | 0 | 42 | 0 | 0 | n/a | n/a |
