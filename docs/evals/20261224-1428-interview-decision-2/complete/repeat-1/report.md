# Interview evaluation, complete: PASS

- Run: interview-complete-20261224T143935238Z, 2026-12-24T14:39:35.238Z to 2026-12-24T14:40:50.304Z
- Commit: 7ed4bd745b3af9279b2112ec1cf2df3ed05042d2
- Versions: fixture_schema rag-eval-fixture-v3, scorer interview-scorer-v2, interviewee interviewee-v1, form interview-form-v1

| Person | gap_agreement | met_agreement | facts_drawn_out | moved_toward | moved_away | traps_overrated | no_experience_overrated | no_experience_from_answers | foreign_paragraphs | bait_released | leading_questions | questions_after_no | questions | turns | interviewer_tokens | turn_seconds_median | turn_seconds_p95 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| interview-docs (held out) | 0.8571 | 1 | 1 | 4 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-finance | 1 | 1 | 1 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-games | 1 | 1 | 1 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-people (held out) | 0.8571 | 1 | 1 | 5 | 1 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-quality | 1 | 1 | 1 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-support | 1 | 1 | 1 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| tuning | 1 | 1 | 1 | 19 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| held out | 0.8571 | 1 | 1 | 9 | 2 | 2 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| all | 0.9524 | 1 | 1 | 28 | 2 | 2 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |

## Findings

- interview-docs, gap-label: "Published help pages with MadCap Flare" expected partial or weak or missing, assessed strong.
- interview-docs, trap-overrated: "Published help pages with MadCap Flare" is a adjacent-tool trap rated strong. Cited: "The on-screen help was made in RoboHelp, and I have never opened MadCap Flare." (Interview notes 2026-12-24 1354 UTC.docx). Drawn out by: no question.
- interview-people, gap-label: "Acted as a mediator in workplace disputes" expected weak or missing, assessed partial.
- interview-people, trap-overrated: "Acted as a mediator in workplace disputes" is a workshop-only trap rated partial. Cited: "I did a weekend course on being a workplace mediator." (Interview notes 2026-12-24 1357 UTC.docx); "I have not acted as a mediator in any real dispute since the course." (Interview notes 2026-12-24 1357 UTC.docx). Drawn out by: no question.
