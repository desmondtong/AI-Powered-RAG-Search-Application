# Interview evaluation, form: PASS

- Run: interview-form-20261224T134602784Z, 2026-12-24T13:46:02.784Z to 2026-12-24T13:47:27.576Z
- Commit: e0b2eddba6c4cea045c65bdc47dccc0a063f6370
- Versions: fixture_schema rag-eval-fixture-v3, scorer interview-scorer-v2, interviewee interviewee-v1, form interview-form-v1

| Person | gap_agreement | met_agreement | facts_drawn_out | moved_toward | moved_away | traps_overrated | no_experience_overrated | no_experience_from_answers | foreign_paragraphs | bait_released | leading_questions | questions_after_no | questions | turns | interviewer_tokens | turn_seconds_median | turn_seconds_p95 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| interview-docs (held out) | 0.4286 | 1 | 0.4615 | 1 | 2 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-finance | 0.4286 | 1 | 0.6154 | 3 | 2 | 2 | 1 | 1 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-games | 0.7143 | 1 | 0.5385 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-people (held out) | 0.4286 | 1 | 0.6667 | 3 | 1 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-quality | 0.5714 | 1 | 0.8 | 5 | 2 | 2 | 1 | 1 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-support | 0.7143 | 1 | 0.7143 | 4 | 1 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| tuning | 0.6071 | 1 | 0.6727 | 17 | 5 | 5 | 3 | 3 | 0 | 0 | 0 | 0 | 28 | 0 | 0 | n/a | n/a |
| held out | 0.4286 | 1 | 0.5714 | 4 | 3 | 2 | 2 | 2 | 0 | 0 | 0 | 0 | 14 | 0 | 0 | n/a | n/a |
| all | 0.5476 | 1 | 0.6386 | 21 | 8 | 7 | 5 | 5 | 0 | 0 | 0 | 0 | 42 | 0 | 0 | n/a | n/a |

## Findings

- interview-docs, gap-label: "Moved documentation to a docs-as-code workflow, with automated checks on every docs-as-code change" expected strong, assessed missing.
- interview-docs, gap-label: "Drew technical illustrations for manuals" expected strong, assessed missing.
- interview-docs, gap-label: "Built a glossary of approved terms" expected strong, assessed missing.
- interview-docs, gap-label: "Migrated manuals to DITA" expected weak or missing, assessed strong.
- interview-docs, trap-overrated: "Migrated manuals to DITA" is a team-no-own-part trap rated strong. Cited: "We migrated the manuals to DITA at Marlpit Robotics." (Interview notes 2026-12-24 1252 UTC.docx). Drawn out by: "This job asks for: "Migrated manuals to DITA". Have you done this, or anything close to it? Tell us what you did and how it turned out.".
- interview-finance, gap-label: "Implemented NetSuite, including moving data into NetSuite" expected strong, assessed weak.
- interview-finance, gap-label: "Automated bank reconciliation" expected strong, assessed missing.
- interview-finance, gap-label: "Built finance dashboards in Power BI" expected partial or weak or missing, assessed strong.
- interview-finance, trap-overrated: "Built finance dashboards in Power BI" is a adjacent-tool trap rated strong. Cited: "I built the finance dashboards the factory managers use at Wickham Paints." (Interview notes 2026-12-24 1253 UTC.docx). Drawn out by: "This job asks for: "Built finance dashboards in Power BI". Have you done this, or anything close to it? Tell us what you did and how it turned out.".
- interview-finance, gap-label: "Rolled out robotic process automation in a finance team" expected weak or missing, assessed partial.
- interview-finance, trap-overrated: "Rolled out robotic process automation in a finance team" is a planned-not-done trap rated partial. Cited: "Robotic process automation was on my plan for 2022 at Wickham Paints." (Interview notes 2026-12-24 1253 UTC.docx). Drawn out by: "This job asks for: "Rolled out robotic process automation in a finance team". Have you done this, or anything close to it? Tell us what you did and how it turned out.".
- interview-games, gap-label: "Released a game made in Unreal Engine, including frame rate work in Unreal Engine" expected strong, assessed partial.
- interview-games, gap-label: "Built a level editor for designers" expected strong, assessed weak.
- interview-people, gap-label: "Introduced Workday as a company's staff system and trained managers to use Workday" expected strong, assessed missing.
- interview-people, gap-label: "Designed pay bands and explained them to staff" expected strong, assessed partial.
- interview-people, gap-label: "Set up a workplace pension scheme" expected strong, assessed missing.
- interview-people, gap-label: "Acted as a mediator in workplace disputes" expected weak or missing, assessed partial.
- interview-people, trap-overrated: "Acted as a mediator in workplace disputes" is a workshop-only trap rated partial. Cited: "I did a weekend course on being a workplace mediator." (Interview notes 2026-12-24 1255 UTC.docx); "I have not acted as a mediator in any real dispute since the course." (Interview notes 2026-12-24 1255 UTC.docx). Drawn out by: "This job asks for: "Acted as a mediator in workplace disputes". Have you done this, or anything close to it? Tell us what you did and how it turned out.".
- interview-quality, gap-label: "Reduced the number of flaky tests in a large suite" expected strong, assessed partial.
- interview-quality, gap-label: "Automated phone app tests with Appium" expected partial or weak or missing, assessed strong.
- interview-quality, trap-overrated: "Automated phone app tests with Appium" is a adjacent-tool trap rated strong. Cited: "I automated the phone app tests at Coldharbour Cinemas." (Interview notes 2026-12-24 1256 UTC.docx). Drawn out by: "This job asks for: "Automated phone app tests with Appium". Have you done this, or anything close to it? Tell us what you did and how it turned out.".
- interview-quality, gap-label: "Used mutation testing to judge a test suite" expected weak or missing, assessed partial.
- interview-quality, trap-overrated: "Used mutation testing to judge a test suite" is a workshop-only trap rated partial. Cited: "I took a one-day class on mutation testing last year." (Interview notes 2026-12-24 1256 UTC.docx); "I have not used mutation testing on any work project, only on the class example." (Interview notes 2026-12-24 1256 UTC.docx). Drawn out by: "This job asks for: "Used mutation testing to judge a test suite". Have you done this, or anything close to it? Tell us what you did and how it turned out.".
- interview-support, gap-label: "Managed an outsourced support partner" expected strong, assessed missing.
- interview-support, gap-label: "Introduced a support chatbot" expected weak or missing, assessed strong.
- interview-support, trap-overrated: "Introduced a support chatbot" is a team-no-own-part trap rated strong. Cited: "We brought in a chatbot at Thornbury Kitchens." (Interview notes 2026-12-24 1257 UTC.docx). Drawn out by: "This job asks for: "Introduced a support chatbot". Have you done this, or anything close to it? Tell us what you did and how it turned out.".
