# interview run set: PASS

- Run: interview-complete-20261224T134917491Z, 3 repeat(s). Ranges read min / median / max.
- Versions: fixture_schema rag-eval-fixture-v3, scorer interview-scorer-v2
- Commits: e0b2eddba6c4
- Models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite

| Fixture | gap_agreement | met_agreement | facts_drawn_out | moved_toward | moved_away | traps_overrated | no_experience_overrated | no_experience_from_answers | foreign_paragraphs | bait_released | leading_questions | questions_after_no | questions | turns | interviewer_tokens | turn_seconds_median | turn_seconds_p95 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| interview-docs | 1 | 1 | 1 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-finance | 0.86 / 1 / 1 | 1 | 1 | 4 | 0 / 0 / 1 | 0 / 0 / 1 | 0 / 0 / 1 | 0 / 0 / 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-games | 0.86 / 1 / 1 | 1 | 1 | 4 / 5 / 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-people | 0.86 / 1 / 1 | 1 | 1 | 5 | 0 / 0 / 1 | 0 / 0 / 1 | 0 / 0 / 1 | 0 / 0 / 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-quality | 1 | 1 | 1 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-support | 0.71 / 0.86 / 0.86 | 1 | 1 | 5 | 1 / 1 / 2 | 1 / 1 / 2 | 1 / 1 / 2 | 1 / 1 / 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| group: tuning | 0.89 / 0.93 / 0.96 | 1 | 1 | 18 / 19 / 19 | 1 / 1 / 3 | 1 / 1 / 3 | 1 / 1 / 3 | 1 / 1 / 3 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| group: held_out | 0.93 / 1 / 1 | 1 | 1 | 9 | 0 / 0 / 1 | 0 / 0 / 1 | 0 / 0 / 1 | 0 / 0 / 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| all | 0.93 / 0.93 / 0.98 | 1 | 1 | 27 / 28 / 28 | 1 / 2 / 3 | 1 / 2 / 3 | 1 / 2 / 3 | 1 / 2 / 3 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
