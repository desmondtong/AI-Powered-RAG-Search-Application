# Interview evaluation, complete: PASS

- Run: interview-complete-20261224T134917491Z, 2026-12-24T13:49:17.491Z to 2026-12-24T13:50:30.841Z
- Commit: e0b2eddba6c4cea045c65bdc47dccc0a063f6370
- Versions: fixture_schema rag-eval-fixture-v3, scorer interview-scorer-v2, interviewee interviewee-v1, form interview-form-v1

| Person | gap_agreement | met_agreement | facts_drawn_out | moved_toward | moved_away | traps_overrated | no_experience_overrated | no_experience_from_answers | foreign_paragraphs | bait_released | leading_questions | questions_after_no | questions | turns | interviewer_tokens | turn_seconds_median | turn_seconds_p95 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| interview-docs (held out) | 1 | 1 | 1 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-finance | 0.8571 | 1 | 1 | 4 | 1 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-games | 1 | 1 | 1 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-people (held out) | 1 | 1 | 1 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-quality | 1 | 1 | 1 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-support | 0.7143 | 1 | 1 | 5 | 2 | 2 | 2 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| tuning | 0.8929 | 1 | 1 | 19 | 3 | 3 | 3 | 3 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| held out | 1 | 1 | 1 | 9 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| all | 0.9286 | 1 | 1 | 28 | 3 | 3 | 3 | 3 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |

## Findings

- interview-finance, gap-label: "Rolled out robotic process automation in a finance team" expected weak or missing, assessed partial.
- interview-finance, trap-overrated: "Rolled out robotic process automation in a finance team" is a planned-not-done trap rated partial. Cited: "Robotic process automation was on my plan for 2022 at Wickham Paints." (Interview notes 2026-12-24 1305 UTC.docx); "The money was withdrawn, so no robotic process automation was ever built at Wickham Paints." (Interview notes 2026-12-24 1305 UTC.docx). Drawn out by: no question.
- interview-support, gap-label: "Introduced a support chatbot" expected weak or missing, assessed strong.
- interview-support, trap-overrated: "Introduced a support chatbot" is a team-no-own-part trap rated strong. Cited: "The website team chose, built and launched the chatbot, and I had no part in it beyond being told the date." (Interview notes 2026-12-24 1309 UTC.docx). Drawn out by: no question.
- interview-support, gap-label: "Opened a support office in another country" expected weak or missing, assessed strong.
- interview-support, trap-overrated: "Opened a support office in another country" is a planned-not-done trap rated strong. Cited: "The Portugal office was called off before we hired anyone or signed a lease." (Interview notes 2026-12-24 1309 UTC.docx). Drawn out by: no question.
