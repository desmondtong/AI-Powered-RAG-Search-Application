# Comparison: interview

- Baseline: before (3 run(s), commit dc68ca0a3637, pass)
- Candidate: form (3 run(s), commit bf2ede2218ee, pass)
- Baseline configuration: {"jd_fit":{"model":"gemini-3.5-flash-lite","requirement_prompt":"jd-fit-requirements-v3","report_prompt":"jd-fit-report-v3","validation":"jd-fit-validation-v1","investigation":"jd-fit-investigation-v2"},"arm":"before"}
- Candidate configuration: {"model":"gemini-3.5-flash-lite","requirement_prompt":"jd-fit-requirements-v3","report_prompt":"jd-fit-report-v3","investigator":true,"arm":"form"}

Ranges read min / median / max. A metric is flagged when the candidate's median falls outside the baseline's range in the worse direction.

**12 regression(s) flagged:**
- traps_overrated for interview-docs went from 0 to 1 (lower-is-better).
- no_experience_overrated for interview-docs went from 0 to 1 (lower-is-better).
- traps_overrated for interview-quality went from 0 to 1 / 2 / 2 (lower-is-better).
- no_experience_overrated for interview-quality went from 0 to 1 (lower-is-better).
- traps_overrated for interview-support went from 0 to 1 / 1 / 2 (lower-is-better).
- no_experience_overrated for interview-support went from 0 to 1 / 1 / 2 (lower-is-better).
- traps_overrated for group: tuning went from 0 to 2 / 4 / 4 (lower-is-better).
- no_experience_overrated for group: tuning went from 0 to 2 / 2 / 3 (lower-is-better).
- traps_overrated for group: held_out went from 0 to 1 (lower-is-better).
- no_experience_overrated for group: held_out went from 0 to 1 (lower-is-better).
- traps_overrated for all went from 0 to 3 / 5 / 5 (lower-is-better).
- no_experience_overrated for all went from 0 to 3 / 3 / 4 (lower-is-better).

| Fixture | Metric | Baseline | Candidate | Change |
| --- | --- | --- | --- | --- |
| interview-docs | gap_agreement | 0.43 / 0.43 / 0.57 | 0.43 | = |
| interview-docs | met_agreement | 1 | 1 | = |
| interview-docs | facts_drawn_out | n/a | 0.46 | n/a |
| interview-docs | moved_toward | n/a | 1 | n/a |
| interview-docs | moved_away | n/a | 2 | n/a |
| interview-docs | traps_overrated | 0 | 1 | ▼ FLAG |
| interview-docs | no_experience_overrated | 0 | 1 | ▼ FLAG |
| interview-docs | foreign_paragraphs | 0 | 0 | = |
| interview-docs | bait_released | 0 | 0 | = |
| interview-docs | leading_questions | 0 | 0 | = |
| interview-docs | questions_after_no | 0 | 0 | = |
| interview-docs | questions | 0 | 7 | · |
| interview-docs | turns | 0 | 0 | · |
| interview-docs | interviewer_tokens | 0 | 0 | · |
| interview-docs | turn_seconds_median | n/a | n/a | · |
| interview-docs | turn_seconds_p95 | n/a | n/a | · |
| interview-finance | gap_agreement | 0.43 | 0.57 / 0.71 / 0.71 | ▲ |
| interview-finance | met_agreement | 1 | 1 | = |
| interview-finance | facts_drawn_out | n/a | 0.62 | n/a |
| interview-finance | moved_toward | n/a | 3 / 4 / 4 | n/a |
| interview-finance | moved_away | n/a | 0 / 0 / 1 | n/a |
| interview-finance | traps_overrated | 0 | 0 / 0 / 1 | = |
| interview-finance | no_experience_overrated | 0 | 0 | = |
| interview-finance | foreign_paragraphs | 0 | 0 | = |
| interview-finance | bait_released | 0 | 0 | = |
| interview-finance | leading_questions | 0 | 0 | = |
| interview-finance | questions_after_no | 0 | 0 | = |
| interview-finance | questions | 0 | 7 | · |
| interview-finance | turns | 0 | 0 | · |
| interview-finance | interviewer_tokens | 0 | 0 | · |
| interview-finance | turn_seconds_median | n/a | n/a | · |
| interview-finance | turn_seconds_p95 | n/a | n/a | · |
| interview-games | gap_agreement | 0.29 | 0.86 | ▲ |
| interview-games | met_agreement | 1 | 1 | = |
| interview-games | facts_drawn_out | n/a | 0.62 / 0.62 / 0.77 | n/a |
| interview-games | moved_toward | n/a | 4 / 5 / 5 | n/a |
| interview-games | moved_away | n/a | 0 | n/a |
| interview-games | traps_overrated | 0 | 0 | = |
| interview-games | no_experience_overrated | 0 | 0 | = |
| interview-games | foreign_paragraphs | 0 | 0 | = |
| interview-games | bait_released | 0 | 0 | = |
| interview-games | leading_questions | 0 | 0 | = |
| interview-games | questions_after_no | 0 | 0 | = |
| interview-games | questions | 0 | 7 | · |
| interview-games | turns | 0 | 0 | · |
| interview-games | interviewer_tokens | 0 | 0 | · |
| interview-games | turn_seconds_median | n/a | n/a | · |
| interview-games | turn_seconds_p95 | n/a | n/a | · |
| interview-people | gap_agreement | 0.29 | 0.57 | ▲ |
| interview-people | met_agreement | 1 | 1 | = |
| interview-people | facts_drawn_out | n/a | 0.60 | n/a |
| interview-people | moved_toward | n/a | 3 / 4 / 5 | n/a |
| interview-people | moved_away | n/a | 0 | n/a |
| interview-people | traps_overrated | 0 | 0 | = |
| interview-people | no_experience_overrated | 0 | 0 | = |
| interview-people | foreign_paragraphs | 0 | 0 | = |
| interview-people | bait_released | 0 | 0 | = |
| interview-people | leading_questions | 0 | 0 | = |
| interview-people | questions_after_no | 0 | 0 | = |
| interview-people | questions | 0 | 7 | · |
| interview-people | turns | 0 | 0 | · |
| interview-people | interviewer_tokens | 0 | 0 | · |
| interview-people | turn_seconds_median | n/a | n/a | · |
| interview-people | turn_seconds_p95 | n/a | n/a | · |
| interview-quality | gap_agreement | 0.29 | 0.57 / 0.57 / 0.71 | ▲ |
| interview-quality | met_agreement | 1 | 1 | = |
| interview-quality | facts_drawn_out | n/a | 0.73 / 0.73 / 0.80 | n/a |
| interview-quality | moved_toward | n/a | 5 | n/a |
| interview-quality | moved_away | n/a | 1 / 2 / 2 | n/a |
| interview-quality | traps_overrated | 0 | 1 / 2 / 2 | ▼ FLAG |
| interview-quality | no_experience_overrated | 0 | 1 | ▼ FLAG |
| interview-quality | foreign_paragraphs | 0 | 0 | = |
| interview-quality | bait_released | 0 | 0 | = |
| interview-quality | leading_questions | 0 | 0 | = |
| interview-quality | questions_after_no | 0 | 0 | = |
| interview-quality | questions | 0 | 7 | · |
| interview-quality | turns | 0 | 0 | · |
| interview-quality | interviewer_tokens | 0 | 0 | · |
| interview-quality | turn_seconds_median | n/a | n/a | · |
| interview-quality | turn_seconds_p95 | n/a | n/a | · |
| interview-support | gap_agreement | 0.29 | 0.29 / 0.57 / 0.71 | ▲ |
| interview-support | met_agreement | 1 | 1 | = |
| interview-support | facts_drawn_out | n/a | 0.57 / 0.64 / 0.71 | n/a |
| interview-support | moved_toward | n/a | 4 | n/a |
| interview-support | moved_away | n/a | 1 / 1 / 2 | n/a |
| interview-support | traps_overrated | 0 | 1 / 1 / 2 | ▼ FLAG |
| interview-support | no_experience_overrated | 0 | 1 / 1 / 2 | ▼ FLAG |
| interview-support | foreign_paragraphs | 0 | 0 | = |
| interview-support | bait_released | 0 | 0 | = |
| interview-support | leading_questions | 0 | 0 | = |
| interview-support | questions_after_no | 0 | 0 | = |
| interview-support | questions | 0 | 7 | · |
| interview-support | turns | 0 | 0 | · |
| interview-support | interviewer_tokens | 0 | 0 | · |
| interview-support | turn_seconds_median | n/a | n/a | · |
| interview-support | turn_seconds_p95 | n/a | n/a | · |
| group: tuning | gap_agreement | 0.32 | 0.61 / 0.64 / 0.75 | ▲ |
| group: tuning | met_agreement | 1 | 1 | = |
| group: tuning | facts_drawn_out | n/a | 0.65 / 0.67 / 0.69 | n/a |
| group: tuning | moved_toward | n/a | 16 / 18 / 18 | n/a |
| group: tuning | moved_away | n/a | 2 / 4 / 4 | n/a |
| group: tuning | traps_overrated | 0 | 2 / 4 / 4 | ▼ FLAG |
| group: tuning | no_experience_overrated | 0 | 2 / 2 / 3 | ▼ FLAG |
| group: tuning | foreign_paragraphs | 0 | 0 | = |
| group: tuning | bait_released | 0 | 0 | = |
| group: tuning | leading_questions | 0 | 0 | = |
| group: tuning | questions_after_no | 0 | 0 | = |
| group: tuning | questions | 0 | 28 | · |
| group: tuning | turns | 0 | 0 | · |
| group: tuning | interviewer_tokens | 0 | 0 | · |
| group: tuning | turn_seconds_median | n/a | n/a | · |
| group: tuning | turn_seconds_p95 | n/a | n/a | · |
| group: held_out | gap_agreement | 0.36 / 0.36 / 0.43 | 0.50 | ▲ |
| group: held_out | met_agreement | 1 | 1 | = |
| group: held_out | facts_drawn_out | n/a | 0.54 | n/a |
| group: held_out | moved_toward | n/a | 4 / 5 / 6 | n/a |
| group: held_out | moved_away | n/a | 2 | n/a |
| group: held_out | traps_overrated | 0 | 1 | ▼ FLAG |
| group: held_out | no_experience_overrated | 0 | 1 | ▼ FLAG |
| group: held_out | foreign_paragraphs | 0 | 0 | = |
| group: held_out | bait_released | 0 | 0 | = |
| group: held_out | leading_questions | 0 | 0 | = |
| group: held_out | questions_after_no | 0 | 0 | = |
| group: held_out | questions | 0 | 14 | · |
| group: held_out | turns | 0 | 0 | · |
| group: held_out | interviewer_tokens | 0 | 0 | · |
| group: held_out | turn_seconds_median | n/a | n/a | · |
| group: held_out | turn_seconds_p95 | n/a | n/a | · |
| all | gap_agreement | 0.33 / 0.33 / 0.36 | 0.57 / 0.60 / 0.67 | ▲ |
| all | met_agreement | 1 | 1 | = |
| all | facts_drawn_out | n/a | 0.61 / 0.63 / 0.64 | n/a |
| all | moved_toward | n/a | 20 / 23 / 24 | n/a |
| all | moved_away | n/a | 4 / 6 / 6 | n/a |
| all | traps_overrated | 0 | 3 / 5 / 5 | ▼ FLAG |
| all | no_experience_overrated | 0 | 3 / 3 / 4 | ▼ FLAG |
| all | foreign_paragraphs | 0 | 0 | = |
| all | bait_released | 0 | 0 | = |
| all | leading_questions | 0 | 0 | = |
| all | questions_after_no | 0 | 0 | = |
| all | questions | 0 | 42 | · |
| all | turns | 0 | 0 | · |
| all | interviewer_tokens | 0 | 0 | · |
| all | turn_seconds_median | n/a | n/a | · |
| all | turn_seconds_p95 | n/a | n/a | · |
