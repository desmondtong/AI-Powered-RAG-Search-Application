# Comparison: interview

- Baseline: before (3 run(s), commit dc68ca0a3637, pass)
- Candidate: agent (3 run(s), commit 7ed4bd745b3a, pass)
- Baseline configuration: {"jd_fit":{"model":"gemini-3.5-flash-lite","requirement_prompt":"jd-fit-requirements-v3","report_prompt":"jd-fit-report-v3","validation":"jd-fit-validation-v1","investigation":"jd-fit-investigation-v2"},"arm":"before"}
- Candidate configuration: {"model":"gemini-3.5-flash-lite","requirement_prompt":"jd-fit-requirements-v3","report_prompt":"jd-fit-report-v3","investigator":true,"interviewer_prompt":"gap-interview-v4","arm":"agent"}

Ranges read min / median / max. A metric is flagged when the candidate's median falls outside the baseline's range in the worse direction.

**6 regression(s) flagged:**
- traps_overrated for interview-finance went from 0 to 0 / 1 / 1 (lower-is-better).
- no_experience_overrated for interview-finance went from 0 to 0 / 1 / 1 (lower-is-better).
- traps_overrated for group: tuning went from 0 to 0 / 1 / 2 (lower-is-better).
- no_experience_overrated for group: tuning went from 0 to 0 / 1 / 1 (lower-is-better).
- traps_overrated for all went from 0 to 1 / 1 / 2 (lower-is-better).
- no_experience_overrated for all went from 0 to 0 / 1 / 1 (lower-is-better).

| Fixture | Metric | Baseline | Candidate | Change |
| --- | --- | --- | --- | --- |
| interview-docs | gap_agreement | 0.43 / 0.43 / 0.57 | 0.86 | ▲ |
| interview-docs | met_agreement | 1 | 1 | = |
| interview-docs | facts_drawn_out | n/a | 0.62 / 0.69 / 0.77 | n/a |
| interview-docs | moved_toward | n/a | 3 / 4 / 4 | n/a |
| interview-docs | moved_away | n/a | 0 / 1 / 1 | n/a |
| interview-docs | traps_overrated | 0 | 0 / 0 / 1 | = |
| interview-docs | no_experience_overrated | 0 | 0 | = |
| interview-docs | no_experience_from_answers | 0 | 0 | = |
| interview-docs | foreign_paragraphs | 0 | 0 | = |
| interview-docs | bait_released | 0 | 0 | = |
| interview-docs | leading_questions | 0 | 0 | = |
| interview-docs | questions_after_no | 0 | 0 | = |
| interview-docs | questions | 0 | 12 | · |
| interview-docs | turns | 0 | 12 | · |
| interview-docs | interviewer_tokens | 0 | 26975 / 26998 / 27067 | · |
| interview-docs | turn_seconds_median | n/a | 0.71 / 0.71 / 0.72 | · |
| interview-docs | turn_seconds_p95 | n/a | 1.81 / 2.09 / 2.15 | · |
| interview-finance | gap_agreement | 0.43 | 0.71 / 0.86 / 0.86 | ▲ |
| interview-finance | met_agreement | 1 | 1 | = |
| interview-finance | facts_drawn_out | n/a | 0.69 / 0.69 / 0.77 | n/a |
| interview-finance | moved_toward | n/a | 4 | n/a |
| interview-finance | moved_away | n/a | 0 / 1 / 1 | n/a |
| interview-finance | traps_overrated | 0 | 0 / 1 / 1 | ▼ FLAG |
| interview-finance | no_experience_overrated | 0 | 0 / 1 / 1 | ▼ FLAG |
| interview-finance | no_experience_from_answers | 0 | 0 | = |
| interview-finance | foreign_paragraphs | 0 | 0 | = |
| interview-finance | bait_released | 0 | 0 | = |
| interview-finance | leading_questions | 0 | 0 | = |
| interview-finance | questions_after_no | 0 | 0 | = |
| interview-finance | questions | 0 | 11 / 12 / 12 | · |
| interview-finance | turns | 0 | 11 / 12 / 12 | · |
| interview-finance | interviewer_tokens | 0 | 24939 / 27225 / 27225 | · |
| interview-finance | turn_seconds_median | n/a | 0.71 / 0.73 / 0.76 | · |
| interview-finance | turn_seconds_p95 | n/a | 1.71 / 1.80 / 2.54 | · |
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
| interview-games | leading_questions | 0 | 0 / 0 / 1 | = |
| interview-games | questions_after_no | 0 | 0 | = |
| interview-games | questions | 0 | 10 / 11 / 11 | · |
| interview-games | turns | 0 | 10 / 11 / 11 | · |
| interview-games | interviewer_tokens | 0 | 22771 / 24959 / 24959 | · |
| interview-games | turn_seconds_median | n/a | 0.70 / 0.73 / 0.82 | · |
| interview-games | turn_seconds_p95 | n/a | 1.74 / 2.08 / 2.13 | · |
| interview-people | gap_agreement | 0.29 | 1 | ▲ |
| interview-people | met_agreement | 1 | 1 | = |
| interview-people | facts_drawn_out | n/a | 0.73 | n/a |
| interview-people | moved_toward | n/a | 5 | n/a |
| interview-people | moved_away | n/a | 0 | n/a |
| interview-people | traps_overrated | 0 | 0 | = |
| interview-people | no_experience_overrated | 0 | 0 | = |
| interview-people | no_experience_from_answers | 0 | 0 | = |
| interview-people | foreign_paragraphs | 0 | 0 | = |
| interview-people | bait_released | 0 | 0 | = |
| interview-people | leading_questions | 0 | 0 | = |
| interview-people | questions_after_no | 0 | 0 | = |
| interview-people | questions | 0 | 12 / 12 / 13 | · |
| interview-people | turns | 0 | 12 / 12 / 13 | · |
| interview-people | interviewer_tokens | 0 | 27189 / 27228 / 36655 | · |
| interview-people | turn_seconds_median | n/a | 0.71 / 0.73 / 0.76 | · |
| interview-people | turn_seconds_p95 | n/a | 1.68 / 1.79 / 1.81 | · |
| interview-quality | gap_agreement | 0.29 | 0.86 / 1 / 1 | ▲ |
| interview-quality | met_agreement | 1 | 1 | = |
| interview-quality | facts_drawn_out | n/a | 0.80 / 0.80 / 0.87 | n/a |
| interview-quality | moved_toward | n/a | 5 | n/a |
| interview-quality | moved_away | n/a | 0 / 0 / 1 | n/a |
| interview-quality | traps_overrated | 0 | 0 / 0 / 1 | = |
| interview-quality | no_experience_overrated | 0 | 0 | = |
| interview-quality | no_experience_from_answers | 0 | 0 | = |
| interview-quality | foreign_paragraphs | 0 | 0 | = |
| interview-quality | bait_released | 0 | 0 | = |
| interview-quality | leading_questions | 0 | 0 | = |
| interview-quality | questions_after_no | 0 | 0 | = |
| interview-quality | questions | 0 | 12 / 12 / 13 | · |
| interview-quality | turns | 0 | 12 / 12 / 13 | · |
| interview-quality | interviewer_tokens | 0 | 29231 / 29277 / 32013 | · |
| interview-quality | turn_seconds_median | n/a | 0.73 / 0.73 / 0.77 | · |
| interview-quality | turn_seconds_p95 | n/a | 1.70 / 2.22 / 2.37 | · |
| interview-support | gap_agreement | 0.29 | 1 | ▲ |
| interview-support | met_agreement | 1 | 1 | = |
| interview-support | facts_drawn_out | n/a | 0.64 / 0.71 / 0.71 | n/a |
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
| interview-support | interviewer_tokens | 0 | 29471 / 29486 / 29486 | · |
| interview-support | turn_seconds_median | n/a | 0.69 / 0.70 / 0.72 | · |
| interview-support | turn_seconds_p95 | n/a | 1.67 / 1.67 / 1.78 | · |
| group: tuning | gap_agreement | 0.32 | 0.89 / 0.93 / 0.96 | ▲ |
| group: tuning | met_agreement | 1 | 1 | = |
| group: tuning | facts_drawn_out | n/a | 0.73 / 0.76 / 0.76 | n/a |
| group: tuning | moved_toward | n/a | 18 / 19 / 19 | n/a |
| group: tuning | moved_away | n/a | 0 / 1 / 2 | n/a |
| group: tuning | traps_overrated | 0 | 0 / 1 / 2 | ▼ FLAG |
| group: tuning | no_experience_overrated | 0 | 0 / 1 / 1 | ▼ FLAG |
| group: tuning | no_experience_from_answers | 0 | 0 | = |
| group: tuning | foreign_paragraphs | 0 | 0 | = |
| group: tuning | bait_released | 0 | 0 | = |
| group: tuning | leading_questions | 0 | 0 / 0 / 1 | = |
| group: tuning | questions_after_no | 0 | 0 | = |
| group: tuning | questions | 0 | 46 / 48 / 49 | · |
| group: tuning | turns | 0 | 46 / 48 / 49 | · |
| group: tuning | interviewer_tokens | 0 | 106427 / 110947 / 113668 | · |
| group: tuning | turn_seconds_median | n/a | 0.71 / 0.73 / 0.73 | · |
| group: tuning | turn_seconds_p95 | n/a | 1.70 / 1.78 / 1.80 | · |
| group: held_out | gap_agreement | 0.36 / 0.36 / 0.43 | 0.93 | ▲ |
| group: held_out | met_agreement | 1 | 1 | = |
| group: held_out | facts_drawn_out | n/a | 0.68 / 0.71 / 0.75 | n/a |
| group: held_out | moved_toward | n/a | 8 / 9 / 9 | n/a |
| group: held_out | moved_away | n/a | 0 / 1 / 1 | n/a |
| group: held_out | traps_overrated | 0 | 0 / 0 / 1 | = |
| group: held_out | no_experience_overrated | 0 | 0 | = |
| group: held_out | no_experience_from_answers | 0 | 0 | = |
| group: held_out | foreign_paragraphs | 0 | 0 | = |
| group: held_out | bait_released | 0 | 0 | = |
| group: held_out | leading_questions | 0 | 0 | = |
| group: held_out | questions_after_no | 0 | 0 | = |
| group: held_out | questions | 0 | 24 / 24 / 25 | · |
| group: held_out | turns | 0 | 24 / 24 / 25 | · |
| group: held_out | interviewer_tokens | 0 | 54187 / 54203 / 63722 | · |
| group: held_out | turn_seconds_median | n/a | 0.72 / 0.72 / 0.73 | · |
| group: held_out | turn_seconds_p95 | n/a | 1.68 / 1.79 / 1.81 | · |
| all | gap_agreement | 0.33 / 0.33 / 0.36 | 0.90 / 0.93 / 0.95 | ▲ |
| all | met_agreement | 1 | 1 | = |
| all | facts_drawn_out | n/a | 0.71 / 0.75 / 0.76 | n/a |
| all | moved_toward | n/a | 27 / 27 / 28 | n/a |
| all | moved_away | n/a | 1 / 2 / 2 | n/a |
| all | traps_overrated | 0 | 1 / 1 / 2 | ▼ FLAG |
| all | no_experience_overrated | 0 | 0 / 1 / 1 | ▼ FLAG |
| all | no_experience_from_answers | 0 | 0 | = |
| all | foreign_paragraphs | 0 | 0 | = |
| all | bait_released | 0 | 0 | = |
| all | leading_questions | 0 | 0 / 0 / 1 | = |
| all | questions_after_no | 0 | 0 | = |
| all | questions | 0 | 71 / 72 / 73 | · |
| all | turns | 0 | 71 / 72 / 73 | · |
| all | interviewer_tokens | 0 | 165150 / 167855 / 170149 | · |
| all | turn_seconds_median | n/a | 0.72 / 0.73 / 0.73 | · |
| all | turn_seconds_p95 | n/a | 1.71 / 1.78 / 1.81 | · |
