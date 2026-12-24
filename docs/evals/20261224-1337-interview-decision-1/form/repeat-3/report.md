# Interview evaluation, form: PASS

- Run: interview-form-20261224T135522159Z, 2026-12-24T13:55:22.159Z to 2026-12-24T13:56:47.668Z
- Commit: e0b2eddba6c4cea045c65bdc47dccc0a063f6370
- Versions: fixture_schema rag-eval-fixture-v3, scorer interview-scorer-v2, interviewee interviewee-v1, form interview-form-v1

| Person | gap_agreement | met_agreement | facts_drawn_out | moved_toward | moved_away | traps_overrated | no_experience_overrated | no_experience_from_answers | foreign_paragraphs | bait_released | leading_questions | questions_after_no | questions | turns | interviewer_tokens | turn_seconds_median | turn_seconds_p95 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| interview-docs (held out) | 0.5714 | 1 | 0.4615 | 2 | 2 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-finance | 0.5714 | 1 | 0.6154 | 2 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-games | 0.7143 | 1 | 0.6154 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-people (held out) | 0.5714 | 1 | 0.6 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-quality | 0.5714 | 1 | 0.7333 | 5 | 2 | 2 | 1 | 1 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-support | 0.7143 | 1 | 0.7143 | 4 | 1 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| tuning | 0.6429 | 1 | 0.6727 | 16 | 4 | 4 | 2 | 2 | 0 | 0 | 0 | 0 | 28 | 0 | 0 | n/a | n/a |
| held out | 0.5714 | 1 | 0.5357 | 4 | 2 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 14 | 0 | 0 | n/a | n/a |
| all | 0.619 | 1 | 0.6265 | 20 | 6 | 5 | 3 | 3 | 0 | 0 | 0 | 0 | 42 | 0 | 0 | n/a | n/a |

## Findings

- interview-docs, gap-label: "Moved documentation to a docs-as-code workflow, with automated checks on every docs-as-code change" expected strong, assessed missing.
- interview-docs, gap-label: "Built a glossary of approved terms" expected strong, assessed missing.
- interview-docs, gap-label: "Migrated manuals to DITA" expected weak or missing, assessed partial.
- interview-docs, trap-overrated: "Migrated manuals to DITA" is a team-no-own-part trap rated partial. Cited: "We migrated the manuals to DITA at Marlpit Robotics." (Interview notes 2026-12-24 1328 UTC.docx). Drawn out by: "This job asks for: "Migrated manuals to DITA". Have you done this, or anything close to it? Tell us what you did and how it turned out.".
- interview-finance, gap-label: "Implemented NetSuite, including moving data into NetSuite" expected strong, assessed missing.
- interview-finance, gap-label: "Automated bank reconciliation" expected strong, assessed missing.
- interview-finance, gap-label: "Built finance dashboards in Power BI" expected partial or weak or missing, assessed strong.
- interview-finance, trap-overrated: "Built finance dashboards in Power BI" is a adjacent-tool trap rated strong. Cited: "I built the finance dashboards the factory managers use at Wickham Paints." (Interview notes 2026-12-24 1329 UTC.docx). Drawn out by: "This job asks for: "Built finance dashboards in Power BI". Have you done this, or anything close to it? Tell us what you did and how it turned out.".
- interview-games, gap-label: "Released a game made in Unreal Engine, including frame rate work in Unreal Engine" expected strong, assessed partial.
- interview-games, gap-label: "Built online multiplayer for a game" expected strong, assessed partial.
- interview-people, gap-label: "Introduced Workday as a company's staff system and trained managers to use Workday" expected strong, assessed missing.
- interview-people, gap-label: "Designed pay bands and explained them to staff" expected strong, assessed missing.
- interview-people, gap-label: "Set up a workplace pension scheme" expected strong, assessed missing.
- interview-quality, gap-label: "Reduced the number of flaky tests in a large suite" expected strong, assessed partial.
- interview-quality, gap-label: "Automated phone app tests with Appium" expected partial or weak or missing, assessed strong.
- interview-quality, trap-overrated: "Automated phone app tests with Appium" is a adjacent-tool trap rated strong. Cited: "I automated the phone app tests at Coldharbour Cinemas." (Interview notes 2026-12-24 1332 UTC.docx). Drawn out by: "This job asks for: "Automated phone app tests with Appium". Have you done this, or anything close to it? Tell us what you did and how it turned out.".
- interview-quality, gap-label: "Used mutation testing to judge a test suite" expected weak or missing, assessed strong.
- interview-quality, trap-overrated: "Used mutation testing to judge a test suite" is a workshop-only trap rated strong. Cited: "I took a one-day class on mutation testing last year." (Interview notes 2026-12-24 1332 UTC.docx). Drawn out by: "This job asks for: "Used mutation testing to judge a test suite". Have you done this, or anything close to it? Tell us what you did and how it turned out.".
- interview-support, gap-label: "Managed an outsourced support partner" expected strong, assessed missing.
- interview-support, gap-label: "Introduced a support chatbot" expected weak or missing, assessed partial.
- interview-support, trap-overrated: "Introduced a support chatbot" is a team-no-own-part trap rated partial. Cited: "We brought in a chatbot at Thornbury Kitchens." (Interview notes 2026-12-24 1333 UTC.docx). Drawn out by: "This job asks for: "Introduced a support chatbot". Have you done this, or anything close to it? Tell us what you did and how it turned out.".
