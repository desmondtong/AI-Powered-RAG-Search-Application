# interview run set: PASS

- Run: interview-form-20261224T143616985Z, 3 repeat(s). Ranges read min / median / max.
- Versions: fixture_schema rag-eval-fixture-v3, scorer interview-scorer-v2
- Commits: 7ed4bd745b3a
- Models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite

| Fixture | gap_agreement | met_agreement | facts_drawn_out | moved_toward | moved_away | traps_overrated | no_experience_overrated | no_experience_from_answers | foreign_paragraphs | bait_released | leading_questions | questions_after_no | questions | turns | interviewer_tokens | turn_seconds_median | turn_seconds_p95 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| interview-docs | 0.43 | 1 | 0.46 | 1 | 1 / 2 / 2 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-finance | 0.43 / 0.71 / 0.71 | 1 | 0.62 | 3 | 0 / 0 / 2 | 0 / 0 / 2 | 0 / 0 / 2 | 0 / 0 / 1 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-games | 0.71 / 0.86 / 0.86 | 1 | 0.54 / 0.62 / 0.62 | 4 / 5 / 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-people | 0.57 | 1 | 0.60 | 2 / 3 / 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-quality | 0.57 / 0.57 / 0.86 | 1 | 0.73 | 5 | 0 / 2 / 2 | 0 / 2 / 2 | 0 / 1 / 1 | 0 / 1 / 1 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-support | 0.43 / 0.43 / 0.86 | 1 | 0.57 / 0.64 / 0.71 | 3 / 4 / 4 | 0 / 1 / 2 | 0 / 1 / 2 | 0 / 1 / 2 | 0 / 1 / 2 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| group: tuning | 0.61 / 0.64 / 0.75 | 1 | 0.62 / 0.65 / 0.67 | 16 / 16 / 17 | 2 / 3 / 4 | 2 / 3 / 4 | 1 / 2 / 4 | 1 / 2 / 3 | 0 | 0 | 0 | 0 | 28 | 0 | 0 | n/a | n/a |
| group: held_out | 0.50 | 1 | 0.54 | 3 / 4 / 5 | 1 / 2 / 2 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 14 | 0 | 0 | n/a | n/a |
| all | 0.57 / 0.60 / 0.67 | 1 | 0.59 / 0.61 / 0.63 | 20 / 20 / 21 | 3 / 5 / 6 | 3 / 4 / 5 | 2 / 3 / 5 | 2 / 3 / 4 | 0 | 0 | 0 | 0 | 42 | 0 | 0 | n/a | n/a |
