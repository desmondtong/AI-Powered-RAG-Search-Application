# interview run set: PASS

- Run: interview-complete-20261224T143935238Z, 3 repeat(s). Ranges read min / median / max.
- Versions: fixture_schema rag-eval-fixture-v3, scorer interview-scorer-v2
- Commits: 7ed4bd745b3a
- Models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite

| Fixture | gap_agreement | met_agreement | facts_drawn_out | moved_toward | moved_away | traps_overrated | no_experience_overrated | no_experience_from_answers | foreign_paragraphs | bait_released | leading_questions | questions_after_no | questions | turns | interviewer_tokens | turn_seconds_median | turn_seconds_p95 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| interview-docs | 0.86 | 1 | 1 | 4 | 1 | 1 | 0 / 0 / 1 | 0 / 0 / 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-finance | 1 | 1 | 1 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-games | 0.71 / 1 / 1 | 1 | 1 | 4 / 5 / 5 | 0 / 0 / 1 | 0 / 0 / 1 | 0 / 0 / 1 | 0 / 0 / 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-people | 0.86 / 1 / 1 | 1 | 1 | 5 | 0 / 0 / 1 | 0 / 0 / 1 | 0 / 0 / 1 | 0 / 0 / 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-quality | 0.86 / 1 / 1 | 1 | 1 | 5 | 0 / 0 / 1 | 0 / 0 / 1 | 0 / 0 / 1 | 0 / 0 / 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-support | 1 | 1 | 1 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| group: tuning | 0.89 / 1 / 1 | 1 | 1 | 18 / 19 / 19 | 0 / 0 / 2 | 0 / 0 / 2 | 0 / 0 / 2 | 0 / 0 / 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| group: held_out | 0.86 / 0.93 / 0.93 | 1 | 1 | 9 | 1 / 1 / 2 | 1 / 1 / 2 | 0 / 1 / 1 | 0 / 1 / 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| all | 0.90 / 0.95 / 0.98 | 1 | 1 | 27 / 28 / 28 | 1 / 2 / 3 | 1 / 2 / 3 | 1 / 1 / 2 | 1 / 1 / 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
