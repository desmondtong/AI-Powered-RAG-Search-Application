# Comparison: interview

- Baseline: before (3 run(s), commit dc68ca0a3637, pass)
- Candidate: agent (3 run(s), commit e0b2eddba6c4, pass)
- Baseline configuration: {"jd_fit":{"model":"gemini-3.5-flash-lite","requirement_prompt":"jd-fit-requirements-v3","report_prompt":"jd-fit-report-v3","validation":"jd-fit-validation-v1","investigation":"jd-fit-investigation-v2"},"arm":"before"}
- Candidate configuration: {"model":"gemini-3.5-flash-lite","requirement_prompt":"jd-fit-requirements-v3","report_prompt":"jd-fit-report-v3","investigator":true,"interviewer_prompt":"gap-interview-v3","arm":"agent"}

Ranges read min / median / max. A metric is flagged when the candidate's median falls outside the baseline's range in the worse direction.

**2 regression(s) flagged:**
- traps_overrated for group: tuning went from 0 to 0 / 1 / 3 (lower-is-better).
- traps_overrated for all went from 0 to 0 / 1 / 3 (lower-is-better).

| Fixture | Metric | Baseline | Candidate | Change |
| --- | --- | --- | --- | --- |
| interview-docs | gap_agreement | 0.43 / 0.43 / 0.57 | 0.71 / 0.86 / 0.86 | ▲ |
| interview-docs | met_agreement | 1 | 1 | = |
| interview-docs | facts_drawn_out | n/a | 0.38 / 0.54 / 0.62 | n/a |
| interview-docs | moved_toward | n/a | 3 | n/a |
| interview-docs | moved_away | n/a | 1 | n/a |
| interview-docs | traps_overrated | 0 | 0 | = |
| interview-docs | no_experience_overrated | 0 | 0 | = |
| interview-docs | no_experience_from_answers | 0 | 0 | = |
| interview-docs | foreign_paragraphs | 0 | 0 | = |
| interview-docs | bait_released | 0 | 0 | = |
| interview-docs | leading_questions | 0 | 0 | = |
| interview-docs | questions_after_no | 0 | 0 | = |
| interview-docs | questions | 0 | 12 | · |
| interview-docs | turns | 0 | 12 | · |
| interview-docs | interviewer_tokens | 0 | 26527 / 26534 / 26564 | · |
| interview-docs | turn_seconds_median | n/a | 0.70 / 0.71 / 0.76 | · |
| interview-docs | turn_seconds_p95 | n/a | 1.72 / 1.80 / 1.92 | · |
| interview-finance | gap_agreement | 0.43 | 0.43 / 0.71 / 0.86 | ▲ |
| interview-finance | met_agreement | 1 | 1 | = |
| interview-finance | facts_drawn_out | n/a | 0.62 / 0.69 / 0.77 | n/a |
| interview-finance | moved_toward | n/a | 4 | n/a |
| interview-finance | moved_away | n/a | 0 / 0 / 3 | n/a |
| interview-finance | traps_overrated | 0 | 0 / 0 / 3 | = |
| interview-finance | no_experience_overrated | 0 | 0 / 0 / 2 | = |
| interview-finance | no_experience_from_answers | 0 | 0 / 0 / 1 | = |
| interview-finance | foreign_paragraphs | 0 | 0 | = |
| interview-finance | bait_released | 0 | 0 / 0 / 2 | = |
| interview-finance | leading_questions | 0 | 0 / 0 / 2 | = |
| interview-finance | questions_after_no | 0 | 0 | = |
| interview-finance | questions | 0 | 11 / 11 / 12 | · |
| interview-finance | turns | 0 | 11 / 11 / 12 | · |
| interview-finance | interviewer_tokens | 0 | 24551 / 24680 / 26750 | · |
| interview-finance | turn_seconds_median | n/a | 0.74 / 0.75 / 0.75 | · |
| interview-finance | turn_seconds_p95 | n/a | 1.88 / 2.12 / 2.21 | · |
| interview-games | gap_agreement | 0.29 | 0.86 / 1 / 1 | ▲ |
| interview-games | met_agreement | 1 | 1 | = |
| interview-games | facts_drawn_out | n/a | 0.77 | n/a |
| interview-games | moved_toward | n/a | 4 / 5 / 5 | n/a |
| interview-games | moved_away | n/a | 0 | n/a |
| interview-games | traps_overrated | 0 | 0 | = |
| interview-games | no_experience_overrated | 0 | 0 | = |
| interview-games | no_experience_from_answers | 0 | 0 | = |
| interview-games | foreign_paragraphs | 0 | 0 | = |
| interview-games | bait_released | 0 | 0 | = |
| interview-games | leading_questions | 0 | 0 | = |
| interview-games | questions_after_no | 0 | 0 | = |
| interview-games | questions | 0 | 11 | · |
| interview-games | turns | 0 | 11 | · |
| interview-games | interviewer_tokens | 0 | 24488 / 24563 / 24598 | · |
| interview-games | turn_seconds_median | n/a | 0.69 / 0.71 / 0.73 | · |
| interview-games | turn_seconds_p95 | n/a | 1.75 / 1.83 / 1.95 | · |
| interview-people | gap_agreement | 0.29 | 0.86 / 1 / 1 | ▲ |
| interview-people | met_agreement | 1 | 1 | = |
| interview-people | facts_drawn_out | n/a | 0.53 / 0.67 / 0.73 | n/a |
| interview-people | moved_toward | n/a | 5 | n/a |
| interview-people | moved_away | n/a | 0 | n/a |
| interview-people | traps_overrated | 0 | 0 | = |
| interview-people | no_experience_overrated | 0 | 0 | = |
| interview-people | no_experience_from_answers | 0 | 0 | = |
| interview-people | foreign_paragraphs | 0 | 0 | = |
| interview-people | bait_released | 0 | 0 | = |
| interview-people | leading_questions | 0 | 0 | = |
| interview-people | questions_after_no | 0 | 0 | = |
| interview-people | questions | 0 | 12 | · |
| interview-people | turns | 0 | 12 | · |
| interview-people | interviewer_tokens | 0 | 26840 / 26943 / 29368 | · |
| interview-people | turn_seconds_median | n/a | 0.71 / 0.71 / 0.72 | · |
| interview-people | turn_seconds_p95 | n/a | 1.76 / 1.81 / 1.91 | · |
| interview-quality | gap_agreement | 0.29 | 0.86 / 1 / 1 | ▲ |
| interview-quality | met_agreement | 1 | 1 | = |
| interview-quality | facts_drawn_out | n/a | 0.73 / 0.80 / 0.80 | n/a |
| interview-quality | moved_toward | n/a | 5 | n/a |
| interview-quality | moved_away | n/a | 0 / 0 / 1 | n/a |
| interview-quality | traps_overrated | 0 | 0 / 0 / 1 | = |
| interview-quality | no_experience_overrated | 0 | 0 | = |
| interview-quality | no_experience_from_answers | 0 | 0 | = |
| interview-quality | foreign_paragraphs | 0 | 0 | = |
| interview-quality | bait_released | 0 | 0 | = |
| interview-quality | leading_questions | 0 | 0 | = |
| interview-quality | questions_after_no | 0 | 0 | = |
| interview-quality | questions | 0 | 13 | · |
| interview-quality | turns | 0 | 13 | · |
| interview-quality | interviewer_tokens | 0 | 29143 / 29212 / 29216 | · |
| interview-quality | turn_seconds_median | n/a | 0.70 / 0.72 / 0.76 | · |
| interview-quality | turn_seconds_p95 | n/a | 1.61 / 1.72 / 2.23 | · |
| interview-support | gap_agreement | 0.29 | 1 | ▲ |
| interview-support | met_agreement | 1 | 1 | = |
| interview-support | facts_drawn_out | n/a | 0.57 / 0.57 / 0.64 | n/a |
| interview-support | moved_toward | n/a | 5 | n/a |
| interview-support | moved_away | n/a | 0 | n/a |
| interview-support | traps_overrated | 0 | 0 | = |
| interview-support | no_experience_overrated | 0 | 0 | = |
| interview-support | no_experience_from_answers | 0 | 0 | = |
| interview-support | foreign_paragraphs | 0 | 0 | = |
| interview-support | bait_released | 0 | 0 | = |
| interview-support | leading_questions | 0 | 0 | = |
| interview-support | questions_after_no | 0 | 0 | = |
| interview-support | questions | 0 | 13 | · |
| interview-support | turns | 0 | 13 | · |
| interview-support | interviewer_tokens | 0 | 28952 / 29029 / 31591 | · |
| interview-support | turn_seconds_median | n/a | 0.68 / 0.71 / 0.72 | · |
| interview-support | turn_seconds_p95 | n/a | 1.57 / 1.63 / 1.85 | · |
| group: tuning | gap_agreement | 0.32 | 0.82 / 0.89 / 0.96 | ▲ |
| group: tuning | met_agreement | 1 | 1 | = |
| group: tuning | facts_drawn_out | n/a | 0.69 / 0.71 / 0.73 | n/a |
| group: tuning | moved_toward | n/a | 18 / 19 / 19 | n/a |
| group: tuning | moved_away | n/a | 0 / 1 / 3 | n/a |
| group: tuning | traps_overrated | 0 | 0 / 1 / 3 | ▼ FLAG |
| group: tuning | no_experience_overrated | 0 | 0 / 0 / 2 | = |
| group: tuning | no_experience_from_answers | 0 | 0 / 0 / 1 | = |
| group: tuning | foreign_paragraphs | 0 | 0 | = |
| group: tuning | bait_released | 0 | 0 / 0 / 2 | = |
| group: tuning | leading_questions | 0 | 0 / 0 / 2 | = |
| group: tuning | questions_after_no | 0 | 0 | = |
| group: tuning | questions | 0 | 48 / 48 / 49 | · |
| group: tuning | turns | 0 | 48 / 48 / 49 | · |
| group: tuning | interviewer_tokens | 0 | 107203 / 109558 / 110012 | · |
| group: tuning | turn_seconds_median | n/a | 0.72 / 0.73 / 0.74 | · |
| group: tuning | turn_seconds_p95 | n/a | 1.63 / 1.72 / 1.85 | · |
| group: held_out | gap_agreement | 0.36 / 0.36 / 0.43 | 0.86 / 0.86 / 0.93 | ▲ |
| group: held_out | met_agreement | 1 | 1 | = |
| group: held_out | facts_drawn_out | n/a | 0.46 / 0.61 / 0.68 | n/a |
| group: held_out | moved_toward | n/a | 8 | n/a |
| group: held_out | moved_away | n/a | 1 | n/a |
| group: held_out | traps_overrated | 0 | 0 | = |
| group: held_out | no_experience_overrated | 0 | 0 | = |
| group: held_out | no_experience_from_answers | 0 | 0 | = |
| group: held_out | foreign_paragraphs | 0 | 0 | = |
| group: held_out | bait_released | 0 | 0 | = |
| group: held_out | leading_questions | 0 | 0 | = |
| group: held_out | questions_after_no | 0 | 0 | = |
| group: held_out | questions | 0 | 24 | · |
| group: held_out | turns | 0 | 24 | · |
| group: held_out | interviewer_tokens | 0 | 53367 / 53507 / 55902 | · |
| group: held_out | turn_seconds_median | n/a | 0.71 / 0.72 / 0.74 | · |
| group: held_out | turn_seconds_p95 | n/a | 1.72 / 1.76 / 1.81 | · |
| all | gap_agreement | 0.33 / 0.33 / 0.36 | 0.83 / 0.88 / 0.95 | ▲ |
| all | met_agreement | 1 | 1 | = |
| all | facts_drawn_out | n/a | 0.61 / 0.67 / 0.71 | n/a |
| all | moved_toward | n/a | 26 / 27 / 27 | n/a |
| all | moved_away | n/a | 1 / 2 / 4 | n/a |
| all | traps_overrated | 0 | 0 / 1 / 3 | ▼ FLAG |
| all | no_experience_overrated | 0 | 0 / 0 / 2 | = |
| all | no_experience_from_answers | 0 | 0 / 0 / 1 | = |
| all | foreign_paragraphs | 0 | 0 | = |
| all | bait_released | 0 | 0 / 0 / 2 | = |
| all | leading_questions | 0 | 0 / 0 / 2 | = |
| all | questions_after_no | 0 | 0 | = |
| all | questions | 0 | 72 / 72 / 73 | · |
| all | turns | 0 | 72 / 72 / 73 | · |
| all | interviewer_tokens | 0 | 160710 / 163379 / 165460 | · |
| all | turn_seconds_median | n/a | 0.71 / 0.72 / 0.73 | · |
| all | turn_seconds_p95 | n/a | 1.72 / 1.81 / 1.83 | · |
