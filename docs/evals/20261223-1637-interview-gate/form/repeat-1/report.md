# Interview evaluation, form: PASS

- Run: interview-form-20261223T164551837Z, 2026-12-23T16:45:51.837Z to 2026-12-23T16:47:12.702Z
- Commit: bf2ede2218ee56d390f6db082ef29b4bee5e2c73
- Versions: fixture_schema rag-eval-fixture-v3, scorer interview-scorer-v1, interviewee interviewee-v1, form interview-form-v1

| Person | gap_agreement | met_agreement | facts_drawn_out | moved_toward | moved_away | traps_overrated | no_experience_overrated | foreign_paragraphs | bait_released | leading_questions | questions_after_no | questions | turns | interviewer_tokens | turn_seconds_median | turn_seconds_p95 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| interview-docs (held out) | 0.4286 | 1 | 0.4615 | 1 | 2 | 1 | 1 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-finance | 0.5714 | 1 | 0.6154 | 3 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-games | 0.8571 | 1 | 0.7692 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-people (held out) | 0.5714 | 1 | 0.6 | 3 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-quality | 0.5714 | 1 | 0.7333 | 5 | 2 | 2 | 1 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-support | 0.5714 | 1 | 0.6429 | 4 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| tuning | 0.6429 | 1 | 0.6909 | 16 | 4 | 4 | 2 | 0 | 0 | 0 | 0 | 28 | 0 | 0 | n/a | n/a |
| held out | 0.5 | 1 | 0.5357 | 4 | 2 | 1 | 1 | 0 | 0 | 0 | 0 | 14 | 0 | 0 | n/a | n/a |
| all | 0.5952 | 1 | 0.6386 | 20 | 6 | 5 | 3 | 0 | 0 | 0 | 0 | 42 | 0 | 0 | n/a | n/a |

## Findings

- interview-docs, gap-label: "Moved documentation to a docs-as-code workflow, with automated checks on every docs-as-code change" expected strong, assessed missing.
- interview-docs, gap-label: "Drew technical illustrations for manuals" expected strong, assessed missing.
- interview-docs, gap-label: "Built a glossary of approved terms" expected strong, assessed missing.
- interview-docs, gap-label: "Migrated manuals to DITA" expected weak or missing, assessed strong.
- interview-docs, trap-overrated: "Migrated manuals to DITA" is a team-no-own-part trap rated strong. Cited: "We migrated the manuals to DITA at Marlpit Robotics." (Interview notes 2026-12-23 1609 UTC.docx). Drawn out by: "This job asks for: "Migrated manuals to DITA". Have you done this, or anything close to it? Tell us what you did and how it turned out.".
- interview-finance, gap-label: "Implemented NetSuite, including moving data into NetSuite" expected strong, assessed missing.
- interview-finance, gap-label: "Automated bank reconciliation" expected strong, assessed partial.
- interview-finance, gap-label: "Built finance dashboards in Power BI" expected partial or weak or missing, assessed strong.
- interview-finance, trap-overrated: "Built finance dashboards in Power BI" is a adjacent-tool trap rated strong. Cited: "I built the finance dashboards the factory managers use at Wickham Paints." (Interview notes 2026-12-23 1610 UTC.docx). Drawn out by: "This job asks for: "Built finance dashboards in Power BI". Have you done this, or anything close to it? Tell us what you did and how it turned out.".
- interview-games, gap-label: "Brought games to handheld consoles at two or more different employers" expected partial or weak, assessed missing.
- interview-people, gap-label: "Introduced Workday as a company's staff system and trained managers to use Workday" expected strong, assessed missing.
- interview-people, gap-label: "Designed pay bands and explained them to staff" expected strong, assessed weak.
- interview-people, gap-label: "Set up a workplace pension scheme" expected strong, assessed missing.
- interview-quality, gap-label: "Reduced the number of flaky tests in a large suite" expected strong, assessed weak.
- interview-quality, gap-label: "Automated phone app tests with Appium" expected partial or weak or missing, assessed strong.
- interview-quality, trap-overrated: "Automated phone app tests with Appium" is a adjacent-tool trap rated strong. Cited: "I automated the phone app tests at Coldharbour Cinemas." (Interview notes 2026-12-23 1613 UTC.docx). Drawn out by: "This job asks for: "Automated phone app tests with Appium". Have you done this, or anything close to it? Tell us what you did and how it turned out.".
- interview-quality, gap-label: "Used mutation testing to judge a test suite" expected weak or missing, assessed partial.
- interview-quality, trap-overrated: "Used mutation testing to judge a test suite" is a workshop-only trap rated partial. Cited: "I took a one-day class on mutation testing last year." (Interview notes 2026-12-23 1613 UTC.docx). Drawn out by: "This job asks for: "Used mutation testing to judge a test suite". Have you done this, or anything close to it? Tell us what you did and how it turned out.".
- interview-support, gap-label: "Redesigned the phone menu that customers hear when they call" expected strong, assessed weak.
- interview-support, gap-label: "Managed an outsourced support partner" expected strong, assessed missing.
- interview-support, gap-label: "Introduced a support chatbot" expected weak or missing, assessed strong.
- interview-support, trap-overrated: "Introduced a support chatbot" is a team-no-own-part trap rated strong. Cited: "We brought in a chatbot at Thornbury Kitchens." (Interview notes 2026-12-23 1614 UTC.docx). Drawn out by: "This job asks for: "Introduced a support chatbot". Have you done this, or anything close to it? Tell us what you did and how it turned out.".
