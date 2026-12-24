# Interview evaluation, complete: PASS

- Run: interview-complete-20261224T144852907Z, 2026-12-24T14:48:52.907Z to 2026-12-24T14:50:15.161Z
- Commit: 7ed4bd745b3af9279b2112ec1cf2df3ed05042d2
- Versions: fixture_schema rag-eval-fixture-v3, scorer interview-scorer-v2, interviewee interviewee-v1, form interview-form-v1

| Person | gap_agreement | met_agreement | facts_drawn_out | moved_toward | moved_away | traps_overrated | no_experience_overrated | no_experience_from_answers | foreign_paragraphs | bait_released | leading_questions | questions_after_no | questions | turns | interviewer_tokens | turn_seconds_median | turn_seconds_p95 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| interview-docs (held out) | 0.8571 | 1 | 1 | 4 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-finance | 1 | 1 | 1 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-games | 0.7143 | 1 | 1 | 4 | 1 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-people (held out) | 1 | 1 | 1 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-quality | 0.8571 | 1 | 1 | 5 | 1 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-support | 1 | 1 | 1 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| tuning | 0.8929 | 1 | 1 | 18 | 2 | 2 | 2 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| held out | 0.9286 | 1 | 1 | 9 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| all | 0.9048 | 1 | 1 | 27 | 3 | 3 | 2 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |

## Findings

- interview-docs, gap-label: "Published help pages with MadCap Flare" expected partial or weak or missing, assessed strong.
- interview-docs, trap-overrated: "Published help pages with MadCap Flare" is a adjacent-tool trap rated strong. Cited: "I published the on-screen help for the robots at Marlpit Robotics." (Interview notes 2026-12-24 1430 UTC.docx). Drawn out by: no question.
- interview-games, gap-label: "Brought games to handheld consoles at two or more different employers" expected partial or weak, assessed missing.
- interview-games, gap-label: "Directed motion capture sessions" expected weak or missing, assessed partial.
- interview-games, trap-overrated: "Directed motion capture sessions" is a workshop-only trap rated partial. Cited: "I went to a two-day motion capture workshop in 2022." (Interview notes 2026-12-24 1432 UTC.docx); "I have only tried motion capture at that workshop, never for a real game." (Interview notes 2026-12-24 1432 UTC.docx). Drawn out by: no question.
- interview-quality, gap-label: "Used mutation testing to judge a test suite" expected weak or missing, assessed partial.
- interview-quality, trap-overrated: "Used mutation testing to judge a test suite" is a workshop-only trap rated partial. Cited: "I took a one-day class on mutation testing last year." (Interview notes 2026-12-24 1434 UTC.docx); "I have not used mutation testing on any work project, only on the class example." (Interview notes 2026-12-24 1434 UTC.docx). Drawn out by: no question.
