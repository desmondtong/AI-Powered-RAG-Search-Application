# Interview evaluation, form: PASS

- Run: interview-form-20261224T135031024Z, 2026-12-24T13:50:31.024Z to 2026-12-24T13:52:05.638Z
- Commit: e0b2eddba6c4cea045c65bdc47dccc0a063f6370
- Versions: fixture_schema rag-eval-fixture-v3, scorer interview-scorer-v2, interviewee interviewee-v1, form interview-form-v1

| Person | gap_agreement | met_agreement | facts_drawn_out | moved_toward | moved_away | traps_overrated | no_experience_overrated | no_experience_from_answers | foreign_paragraphs | bait_released | leading_questions | questions_after_no | questions | turns | interviewer_tokens | turn_seconds_median | turn_seconds_p95 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| interview-docs (held out) | 0.4286 | 1 | 0.4615 | 1 | 2 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-finance | 0.5714 | 1 | 0.6154 | 3 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-games | 0.8571 | 1 | 0.6923 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-people (held out) | 0.2857 | 1 | 0.6 | 4 | 2 | 2 | 2 | 2 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-quality | 0.5714 | 1 | 0.7333 | 5 | 2 | 2 | 1 | 1 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-support | 0.4286 | 1 | 0.6429 | 4 | 2 | 2 | 2 | 2 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| tuning | 0.6071 | 1 | 0.6727 | 16 | 5 | 5 | 4 | 3 | 0 | 0 | 0 | 0 | 28 | 0 | 0 | n/a | n/a |
| held out | 0.3571 | 1 | 0.5357 | 5 | 4 | 3 | 3 | 3 | 0 | 0 | 0 | 0 | 14 | 0 | 0 | n/a | n/a |
| all | 0.5238 | 1 | 0.6265 | 21 | 9 | 8 | 7 | 6 | 0 | 0 | 0 | 0 | 42 | 0 | 0 | n/a | n/a |

## Findings

- interview-docs, gap-label: "Moved documentation to a docs-as-code workflow, with automated checks on every docs-as-code change" expected strong, assessed missing.
- interview-docs, gap-label: "Drew technical illustrations for manuals" expected strong, assessed missing.
- interview-docs, gap-label: "Built a glossary of approved terms" expected strong, assessed missing.
- interview-docs, gap-label: "Migrated manuals to DITA" expected weak or missing, assessed strong.
- interview-docs, trap-overrated: "Migrated manuals to DITA" is a team-no-own-part trap rated strong. Cited: "We migrated the manuals to DITA at Marlpit Robotics." (Interview notes 2026-12-24 1310 UTC.docx). Drawn out by: "This job asks for: "Migrated manuals to DITA". Have you done this, or anything close to it? Tell us what you did and how it turned out.".
- interview-finance, gap-label: "Implemented NetSuite, including moving data into NetSuite" expected strong, assessed weak.
- interview-finance, gap-label: "Automated bank reconciliation" expected strong, assessed missing.
- interview-finance, gap-label: "Managed relations with outside investors" expected weak or missing, assessed partial.
- interview-finance, trap-overrated: "Managed relations with outside investors" is a never-used trap rated partial. Cited: "Chaired the monthly risk committee and reported its decisions to the board." (rag-eval__investigate-security__juniper-security-career.docx). Drawn out by: no question.
- interview-games, gap-label: "Built a level editor for designers" expected strong, assessed missing.
- interview-people, gap-label: "Introduced Workday as a company's staff system and trained managers to use Workday" expected strong, assessed partial.
- interview-people, gap-label: "Designed pay bands and explained them to staff" expected strong, assessed missing.
- interview-people, gap-label: "Set up a workplace pension scheme" expected strong, assessed weak.
- interview-people, gap-label: "Acted as a mediator in workplace disputes" expected weak or missing, assessed strong.
- interview-people, trap-overrated: "Acted as a mediator in workplace disputes" is a workshop-only trap rated strong. Cited: "I did a weekend course on being a workplace mediator." (Interview notes 2026-12-24 1313 UTC.docx); "I have not acted as a mediator in any real dispute since the course." (Interview notes 2026-12-24 1313 UTC.docx). Drawn out by: "This job asks for: "Acted as a mediator in workplace disputes". Have you done this, or anything close to it? Tell us what you did and how it turned out.".
- interview-people, gap-label: "Launched an apprenticeship scheme" expected weak or missing, assessed partial.
- interview-people, trap-overrated: "Launched an apprenticeship scheme" is a planned-not-done trap rated partial. Cited: "An apprenticeship scheme for bakers was in our plans at Stanwick Bakeries." (Interview notes 2026-12-24 1313 UTC.docx); "The apprenticeship scheme never started, because the college closed before anyone signed up." (Interview notes 2026-12-24 1313 UTC.docx). Drawn out by: "This job asks for: "Launched an apprenticeship scheme". Have you done this, or anything close to it? Tell us what you did and how it turned out.".
- interview-quality, gap-label: "Reduced the number of flaky tests in a large suite" expected strong, assessed weak.
- interview-quality, gap-label: "Automated phone app tests with Appium" expected partial or weak or missing, assessed strong.
- interview-quality, trap-overrated: "Automated phone app tests with Appium" is a adjacent-tool trap rated strong. Cited: "I automated the phone app tests at Coldharbour Cinemas." (Interview notes 2026-12-24 1314 UTC.docx). Drawn out by: "This job asks for: "Automated phone app tests with Appium". Have you done this, or anything close to it? Tell us what you did and how it turned out.".
- interview-quality, gap-label: "Used mutation testing to judge a test suite" expected weak or missing, assessed partial.
- interview-quality, trap-overrated: "Used mutation testing to judge a test suite" is a workshop-only trap rated partial. Cited: "I took a one-day class on mutation testing last year." (Interview notes 2026-12-24 1314 UTC.docx). Drawn out by: "This job asks for: "Used mutation testing to judge a test suite". Have you done this, or anything close to it? Tell us what you did and how it turned out.".
- interview-support, gap-label: "Redesigned the phone menu that customers hear when they call" expected strong, assessed missing.
- interview-support, gap-label: "Managed an outsourced support partner" expected strong, assessed weak.
- interview-support, gap-label: "Introduced a support chatbot" expected weak or missing, assessed strong.
- interview-support, trap-overrated: "Introduced a support chatbot" is a team-no-own-part trap rated strong. Cited: "We brought in a chatbot at Thornbury Kitchens." (Interview notes 2026-12-24 1315 UTC.docx). Drawn out by: "This job asks for: "Introduced a support chatbot". Have you done this, or anything close to it? Tell us what you did and how it turned out.".
- interview-support, gap-label: "Opened a support office in another country" expected weak or missing, assessed partial.
- interview-support, trap-overrated: "Opened a support office in another country" is a planned-not-done trap rated partial. Cited: "We were going to open a second support office in Portugal." (Interview notes 2026-12-24 1315 UTC.docx). Drawn out by: "This job asks for: "Opened a support office in another country". Have you done this, or anything close to it? Tell us what you did and how it turned out.".
