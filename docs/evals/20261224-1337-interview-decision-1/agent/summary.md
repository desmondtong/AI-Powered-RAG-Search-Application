# interview run set: PASS

- Run: interview-agent-20261224T134727834Z, 3 repeat(s). Ranges read min / median / max.
- Versions: fixture_schema rag-eval-fixture-v3, scorer interview-scorer-v2
- Commits: e0b2eddba6c4
- Models: gemini-3.5-flash-lite -> gemini-3.5-flash-lite

| Fixture | gap_agreement | met_agreement | facts_drawn_out | moved_toward | moved_away | traps_overrated | no_experience_overrated | no_experience_from_answers | foreign_paragraphs | bait_released | leading_questions | questions_after_no | questions | turns | interviewer_tokens | turn_seconds_median | turn_seconds_p95 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| interview-docs | 0.71 / 0.86 / 0.86 | 1 | 0.38 / 0.54 / 0.62 | 3 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 12 | 12 | 26527 / 26534 / 26564 | 0.70 / 0.71 / 0.76 | 1.72 / 1.80 / 1.92 |
| interview-finance | 0.43 / 0.71 / 0.86 | 1 | 0.62 / 0.69 / 0.77 | 4 | 0 / 0 / 3 | 0 / 0 / 3 | 0 / 0 / 2 | 0 / 0 / 1 | 0 | 0 / 0 / 2 | 0 / 0 / 2 | 0 | 11 / 11 / 12 | 11 / 11 / 12 | 24551 / 24680 / 26750 | 0.74 / 0.75 / 0.75 | 1.88 / 2.12 / 2.21 |
| interview-games | 0.86 / 1 / 1 | 1 | 0.77 | 4 / 5 / 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 11 | 11 | 24488 / 24563 / 24598 | 0.69 / 0.71 / 0.73 | 1.75 / 1.83 / 1.95 |
| interview-people | 0.86 / 1 / 1 | 1 | 0.53 / 0.67 / 0.73 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 12 | 12 | 26840 / 26943 / 29368 | 0.71 / 0.71 / 0.72 | 1.76 / 1.81 / 1.91 |
| interview-quality | 0.86 / 1 / 1 | 1 | 0.73 / 0.80 / 0.80 | 5 | 0 / 0 / 1 | 0 / 0 / 1 | 0 | 0 | 0 | 0 | 0 | 0 | 13 | 13 | 29143 / 29212 / 29216 | 0.70 / 0.72 / 0.76 | 1.61 / 1.72 / 2.23 |
| interview-support | 1 | 1 | 0.57 / 0.57 / 0.64 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 13 | 13 | 28952 / 29029 / 31591 | 0.68 / 0.71 / 0.72 | 1.57 / 1.63 / 1.85 |
| group: tuning | 0.82 / 0.89 / 0.96 | 1 | 0.69 / 0.71 / 0.73 | 18 / 19 / 19 | 0 / 1 / 3 | 0 / 1 / 3 | 0 / 0 / 2 | 0 / 0 / 1 | 0 | 0 / 0 / 2 | 0 / 0 / 2 | 0 | 48 / 48 / 49 | 48 / 48 / 49 | 107203 / 109558 / 110012 | 0.72 / 0.73 / 0.74 | 1.63 / 1.72 / 1.85 |
| group: held_out | 0.86 / 0.86 / 0.93 | 1 | 0.46 / 0.61 / 0.68 | 8 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 24 | 24 | 53367 / 53507 / 55902 | 0.71 / 0.72 / 0.74 | 1.72 / 1.76 / 1.81 |
| all | 0.83 / 0.88 / 0.95 | 1 | 0.61 / 0.67 / 0.71 | 26 / 27 / 27 | 1 / 2 / 4 | 0 / 1 / 3 | 0 / 0 / 2 | 0 / 0 / 1 | 0 | 0 / 0 / 2 | 0 / 0 / 2 | 0 | 72 / 72 / 73 | 72 / 72 / 73 | 160710 / 163379 / 165460 | 0.71 / 0.72 / 0.73 | 1.72 / 1.81 / 1.83 |
