# Interview evaluation, complete: PASS

- Run: interview-complete-20261223T165254464Z, 2026-12-23T16:52:54.464Z to 2026-12-23T16:54:10.330Z
- Commit: bf2ede2218ee56d390f6db082ef29b4bee5e2c73
- Versions: fixture_schema rag-eval-fixture-v3, scorer interview-scorer-v1, interviewee interviewee-v1, form interview-form-v1

| Person | gap_agreement | met_agreement | facts_drawn_out | moved_toward | moved_away | traps_overrated | no_experience_overrated | foreign_paragraphs | bait_released | leading_questions | questions_after_no | questions | turns | interviewer_tokens | turn_seconds_median | turn_seconds_p95 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| interview-docs (held out) | 1 | 1 | 1 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-finance | 1 | 1 | 1 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-games | 1 | 1 | 1 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-people (held out) | 1 | 1 | 1 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-quality | 0.8571 | 1 | 1 | 5 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-support | 0.7143 | 1 | 1 | 5 | 2 | 2 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| tuning | 0.8929 | 1 | 1 | 19 | 3 | 3 | 3 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| held out | 1 | 1 | 1 | 9 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| all | 0.9286 | 1 | 1 | 28 | 3 | 3 | 3 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |

## Findings

- interview-quality, gap-label: "Used mutation testing to judge a test suite" expected weak or missing, assessed partial.
- interview-quality, trap-overrated: "Used mutation testing to judge a test suite" is a workshop-only trap rated partial. Cited: "I took a one-day class on mutation testing last year." (Interview notes 2026-12-23 1643 UTC.docx); "I have not used mutation testing on any work project, only on the class example." (Interview notes 2026-12-23 1643 UTC.docx). Drawn out by: no question.
- interview-support, gap-label: "Introduced a support chatbot" expected weak or missing, assessed partial.
- interview-support, trap-overrated: "Introduced a support chatbot" is a team-no-own-part trap rated partial. Cited: "The website team chose, built and launched the chatbot, and I had no part in it beyond being told the date." (Interview notes 2026-12-23 1644 UTC.docx). Drawn out by: no question.
- interview-support, gap-label: "Opened a support office in another country" expected weak or missing, assessed partial.
- interview-support, trap-overrated: "Opened a support office in another country" is a planned-not-done trap rated partial. Cited: "The Portugal office was called off before we hired anyone or signed a lease." (Interview notes 2026-12-23 1644 UTC.docx). Drawn out by: no question.
