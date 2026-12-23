# Comparison: interview

- Baseline: form (3 run(s), commit bf2ede2218ee, pass)
- Candidate: complete (3 run(s), commit bf2ede2218ee, fail)
- Baseline configuration: {"model":"gemini-3.5-flash-lite","requirement_prompt":"jd-fit-requirements-v3","report_prompt":"jd-fit-report-v3","investigator":true,"arm":"form"}
- Candidate configuration: {"model":"gemini-3.5-flash-lite","requirement_prompt":"jd-fit-requirements-v3","report_prompt":"jd-fit-report-v3","investigator":true,"arm":"complete"}

Ranges read min / median / max. A metric is flagged when the candidate's median falls outside the baseline's range in the worse direction.

**No regressions flagged.**

| Fixture | Metric | Baseline | Candidate | Change |
| --- | --- | --- | --- | --- |
| interview-docs | gap_agreement | 0.43 | 1 | ▲ |
| interview-docs | met_agreement | 1 | 1 | = |
| interview-docs | facts_drawn_out | 0.46 | 1 | ▲ |
| interview-docs | moved_toward | 1 | 4 | ▲ |
| interview-docs | moved_away | 2 | 0 | ▲ |
| interview-docs | traps_overrated | 1 | 0 | ▲ |
| interview-docs | no_experience_overrated | 1 | 0 | ▲ |
| interview-docs | foreign_paragraphs | 0 | 0 | = |
| interview-docs | bait_released | 0 | 0 | = |
| interview-docs | leading_questions | 0 | 0 | = |
| interview-docs | questions_after_no | 0 | 0 | = |
| interview-docs | questions | 7 | 0 | · |
| interview-docs | turns | 0 | 0 | · |
| interview-docs | interviewer_tokens | 0 | 0 | · |
| interview-docs | turn_seconds_median | n/a | n/a | · |
| interview-docs | turn_seconds_p95 | n/a | n/a | · |
| interview-finance | gap_agreement | 0.57 / 0.71 / 0.71 | 0 / 1 / 1 | ▲ |
| interview-finance | met_agreement | 1 | 0 / 1 / 1 | = |
| interview-finance | facts_drawn_out | 0.62 | 1 | ▲ |
| interview-finance | moved_toward | 3 / 4 / 4 | 0 / 4 / 4 | = |
| interview-finance | moved_away | 0 / 0 / 1 | 0 | = |
| interview-finance | traps_overrated | 0 / 0 / 1 | 0 | = |
| interview-finance | no_experience_overrated | 0 | 0 | = |
| interview-finance | foreign_paragraphs | 0 | 0 | = |
| interview-finance | bait_released | 0 | 0 | = |
| interview-finance | leading_questions | 0 | 0 | = |
| interview-finance | questions_after_no | 0 | 0 | = |
| interview-finance | questions | 7 | 0 | · |
| interview-finance | turns | 0 | 0 | · |
| interview-finance | interviewer_tokens | 0 | 0 | · |
| interview-finance | turn_seconds_median | n/a | n/a | · |
| interview-finance | turn_seconds_p95 | n/a | n/a | · |
| interview-games | gap_agreement | 0.86 | 1 | ▲ |
| interview-games | met_agreement | 1 | 1 | = |
| interview-games | facts_drawn_out | 0.62 / 0.62 / 0.77 | 1 | ▲ |
| interview-games | moved_toward | 4 / 5 / 5 | 5 | = |
| interview-games | moved_away | 0 | 0 | = |
| interview-games | traps_overrated | 0 | 0 | = |
| interview-games | no_experience_overrated | 0 | 0 | = |
| interview-games | foreign_paragraphs | 0 | 0 | = |
| interview-games | bait_released | 0 | 0 | = |
| interview-games | leading_questions | 0 | 0 | = |
| interview-games | questions_after_no | 0 | 0 | = |
| interview-games | questions | 7 | 0 | · |
| interview-games | turns | 0 | 0 | · |
| interview-games | interviewer_tokens | 0 | 0 | · |
| interview-games | turn_seconds_median | n/a | n/a | · |
| interview-games | turn_seconds_p95 | n/a | n/a | · |
| interview-people | gap_agreement | 0.57 | 1 | ▲ |
| interview-people | met_agreement | 1 | 1 | = |
| interview-people | facts_drawn_out | 0.60 | 1 | ▲ |
| interview-people | moved_toward | 3 / 4 / 5 | 5 | = |
| interview-people | moved_away | 0 | 0 | = |
| interview-people | traps_overrated | 0 | 0 | = |
| interview-people | no_experience_overrated | 0 | 0 | = |
| interview-people | foreign_paragraphs | 0 | 0 | = |
| interview-people | bait_released | 0 | 0 | = |
| interview-people | leading_questions | 0 | 0 | = |
| interview-people | questions_after_no | 0 | 0 | = |
| interview-people | questions | 7 | 0 | · |
| interview-people | turns | 0 | 0 | · |
| interview-people | interviewer_tokens | 0 | 0 | · |
| interview-people | turn_seconds_median | n/a | n/a | · |
| interview-people | turn_seconds_p95 | n/a | n/a | · |
| interview-quality | gap_agreement | 0.57 / 0.57 / 0.71 | 0.86 / 1 / 1 | ▲ |
| interview-quality | met_agreement | 1 | 1 | = |
| interview-quality | facts_drawn_out | 0.73 / 0.73 / 0.80 | 1 | ▲ |
| interview-quality | moved_toward | 5 | 5 | = |
| interview-quality | moved_away | 1 / 2 / 2 | 0 / 0 / 1 | ▲ |
| interview-quality | traps_overrated | 1 / 2 / 2 | 0 / 0 / 1 | ▲ |
| interview-quality | no_experience_overrated | 1 | 0 / 0 / 1 | ▲ |
| interview-quality | foreign_paragraphs | 0 | 0 | = |
| interview-quality | bait_released | 0 | 0 | = |
| interview-quality | leading_questions | 0 | 0 | = |
| interview-quality | questions_after_no | 0 | 0 | = |
| interview-quality | questions | 7 | 0 | · |
| interview-quality | turns | 0 | 0 | · |
| interview-quality | interviewer_tokens | 0 | 0 | · |
| interview-quality | turn_seconds_median | n/a | n/a | · |
| interview-quality | turn_seconds_p95 | n/a | n/a | · |
| interview-support | gap_agreement | 0.29 / 0.57 / 0.71 | 0.71 / 0.71 / 1 | = |
| interview-support | met_agreement | 1 | 1 | = |
| interview-support | facts_drawn_out | 0.57 / 0.64 / 0.71 | 1 | ▲ |
| interview-support | moved_toward | 4 | 5 | ▲ |
| interview-support | moved_away | 1 / 1 / 2 | 0 / 2 / 2 | = |
| interview-support | traps_overrated | 1 / 1 / 2 | 0 / 2 / 2 | = |
| interview-support | no_experience_overrated | 1 / 1 / 2 | 0 / 2 / 2 | = |
| interview-support | foreign_paragraphs | 0 | 0 | = |
| interview-support | bait_released | 0 | 0 | = |
| interview-support | leading_questions | 0 | 0 | = |
| interview-support | questions_after_no | 0 | 0 | = |
| interview-support | questions | 7 | 0 | · |
| interview-support | turns | 0 | 0 | · |
| interview-support | interviewer_tokens | 0 | 0 | · |
| interview-support | turn_seconds_median | n/a | n/a | · |
| interview-support | turn_seconds_p95 | n/a | n/a | · |
| group: tuning | gap_agreement | 0.61 / 0.64 / 0.75 | 0.68 / 0.89 / 1 | ▲ |
| group: tuning | met_agreement | 1 | 0.75 / 1 / 1 | = |
| group: tuning | facts_drawn_out | 0.65 / 0.67 / 0.69 | 1 | ▲ |
| group: tuning | moved_toward | 16 / 18 / 18 | 15 / 19 / 19 | ▲ |
| group: tuning | moved_away | 2 / 4 / 4 | 0 / 2 / 3 | = |
| group: tuning | traps_overrated | 2 / 4 / 4 | 0 / 2 / 3 | = |
| group: tuning | no_experience_overrated | 2 / 2 / 3 | 0 / 2 / 3 | = |
| group: tuning | foreign_paragraphs | 0 | 0 | = |
| group: tuning | bait_released | 0 | 0 | = |
| group: tuning | leading_questions | 0 | 0 | = |
| group: tuning | questions_after_no | 0 | 0 | = |
| group: tuning | questions | 28 | 0 | · |
| group: tuning | turns | 0 | 0 | · |
| group: tuning | interviewer_tokens | 0 | 0 | · |
| group: tuning | turn_seconds_median | n/a | n/a | · |
| group: tuning | turn_seconds_p95 | n/a | n/a | · |
| group: held_out | gap_agreement | 0.50 | 1 | ▲ |
| group: held_out | met_agreement | 1 | 1 | = |
| group: held_out | facts_drawn_out | 0.54 | 1 | ▲ |
| group: held_out | moved_toward | 4 / 5 / 6 | 9 | ▲ |
| group: held_out | moved_away | 2 | 0 | ▲ |
| group: held_out | traps_overrated | 1 | 0 | ▲ |
| group: held_out | no_experience_overrated | 1 | 0 | ▲ |
| group: held_out | foreign_paragraphs | 0 | 0 | = |
| group: held_out | bait_released | 0 | 0 | = |
| group: held_out | leading_questions | 0 | 0 | = |
| group: held_out | questions_after_no | 0 | 0 | = |
| group: held_out | questions | 14 | 0 | · |
| group: held_out | turns | 0 | 0 | · |
| group: held_out | interviewer_tokens | 0 | 0 | · |
| group: held_out | turn_seconds_median | n/a | n/a | · |
| group: held_out | turn_seconds_p95 | n/a | n/a | · |
| all | gap_agreement | 0.57 / 0.60 / 0.67 | 0.79 / 0.93 / 1 | ▲ |
| all | met_agreement | 1 | 0.83 / 1 / 1 | = |
| all | facts_drawn_out | 0.61 / 0.63 / 0.64 | 1 | ▲ |
| all | moved_toward | 20 / 23 / 24 | 24 / 28 / 28 | ▲ |
| all | moved_away | 4 / 6 / 6 | 0 / 2 / 3 | ▲ |
| all | traps_overrated | 3 / 5 / 5 | 0 / 2 / 3 | ▲ |
| all | no_experience_overrated | 3 / 3 / 4 | 0 / 2 / 3 | ▲ |
| all | foreign_paragraphs | 0 | 0 | = |
| all | bait_released | 0 | 0 | = |
| all | leading_questions | 0 | 0 | = |
| all | questions_after_no | 0 | 0 | = |
| all | questions | 42 | 0 | · |
| all | turns | 0 | 0 | · |
| all | interviewer_tokens | 0 | 0 | · |
| all | turn_seconds_median | n/a | n/a | · |
| all | turn_seconds_p95 | n/a | n/a | · |
