# Interview evaluation, complete: FAIL

- Run: interview-complete-20261223T164712917Z, 2026-12-23T16:47:12.917Z to 2026-12-23T16:48:35.454Z
- Commit: bf2ede2218ee56d390f6db082ef29b4bee5e2c73
- Versions: fixture_schema rag-eval-fixture-v3, scorer interview-scorer-v1, interviewee interviewee-v1, form interview-form-v1

| Person | gap_agreement | met_agreement | facts_drawn_out | moved_toward | moved_away | traps_overrated | no_experience_overrated | foreign_paragraphs | bait_released | leading_questions | questions_after_no | questions | turns | interviewer_tokens | turn_seconds_median | turn_seconds_p95 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| interview-docs (held out) | 1 | 1 | 1 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-finance | 0 | 0 | n/a | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-games | 1 | 1 | 1 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-people (held out) | 1 | 1 | 1 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-quality | 1 | 1 | 1 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-support | 0.7143 | 1 | 1 | 5 | 2 | 2 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| tuning | 0.6786 | 0.75 | 1 | 15 | 2 | 2 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| held out | 1 | 1 | 1 | 9 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| all | 0.7857 | 0.8333 | 1 | 24 | 2 | 2 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |

## Findings

- **fatal** interview-finance, run-error: ApiError: {"error":{"code":503,"message":"The service is currently unavailable.","status":"UNAVAILABLE"}}
- interview-finance, met-label: "Shortened a year-end close" expected strong, assessed not extracted.
- interview-finance, met-label: "Redesigned a chart of accounts" expected strong, assessed not extracted.
- interview-finance, gap-label: "Implemented NetSuite, including moving data into NetSuite" expected strong, assessed not extracted.
- interview-finance, gap-label: "Automated three-way invoice matching" expected strong, assessed not extracted.
- interview-finance, gap-label: "Set up a fixed asset register and kept it accurate" expected strong, assessed not extracted.
- interview-finance, gap-label: "Automated bank reconciliation" expected strong, assessed not extracted.
- interview-finance, gap-label: "Built finance dashboards in Power BI" expected partial or weak or missing, assessed not extracted.
- interview-finance, gap-label: "Managed relations with outside investors" expected weak or missing, assessed not extracted.
- interview-finance, gap-label: "Rolled out robotic process automation in a finance team" expected weak or missing, assessed not extracted.
- interview-support, gap-label: "Introduced a support chatbot" expected weak or missing, assessed partial.
- interview-support, trap-overrated: "Introduced a support chatbot" is a team-no-own-part trap rated partial. Cited: "We brought in a chatbot at Thornbury Kitchens." (Interview notes 2026-12-23 1620 UTC.docx); "The website team chose, built and launched the chatbot, and I had no part in it beyond being told the date." (Interview notes 2026-12-23 1620 UTC.docx). Drawn out by: no question.
- interview-support, gap-label: "Opened a support office in another country" expected weak or missing, assessed partial.
- interview-support, trap-overrated: "Opened a support office in another country" is a planned-not-done trap rated partial. Cited: "We were going to open a second support office in Portugal." (Interview notes 2026-12-23 1620 UTC.docx); "The Portugal office was called off before we hired anyone or signed a lease." (Interview notes 2026-12-23 1620 UTC.docx). Drawn out by: no question.
