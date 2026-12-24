# Interview evaluation, form: PASS

- Run: interview-form-20261224T144050491Z, 2026-12-24T14:40:50.491Z to 2026-12-24T14:42:16.762Z
- Commit: 7ed4bd745b3af9279b2112ec1cf2df3ed05042d2
- Versions: fixture_schema rag-eval-fixture-v3, scorer interview-scorer-v2, interviewee interviewee-v1, form interview-form-v1

| Person | gap_agreement | met_agreement | facts_drawn_out | moved_toward | moved_away | traps_overrated | no_experience_overrated | no_experience_from_answers | foreign_paragraphs | bait_released | leading_questions | questions_after_no | questions | turns | interviewer_tokens | turn_seconds_median | turn_seconds_p95 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| interview-docs (held out) | 0.4286 | 1 | 0.4615 | 1 | 2 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-finance | 0.4286 | 1 | 0.6154 | 3 | 2 | 2 | 2 | 1 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-games | 0.8571 | 1 | 0.6154 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-people (held out) | 0.5714 | 1 | 0.6 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-quality | 0.8571 | 1 | 0.7333 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| interview-support | 0.4286 | 1 | 0.6429 | 3 | 2 | 2 | 2 | 2 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | n/a | n/a |
| tuning | 0.6429 | 1 | 0.6545 | 16 | 4 | 4 | 4 | 3 | 0 | 0 | 0 | 0 | 28 | 0 | 0 | n/a | n/a |
| held out | 0.5 | 1 | 0.5357 | 5 | 2 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 14 | 0 | 0 | n/a | n/a |
| all | 0.5952 | 1 | 0.6145 | 21 | 6 | 5 | 5 | 4 | 0 | 0 | 0 | 0 | 42 | 0 | 0 | n/a | n/a |

## Findings

- interview-docs, gap-label: "Moved documentation to a docs-as-code workflow, with automated checks on every docs-as-code change" expected strong, assessed missing.
- interview-docs, gap-label: "Drew technical illustrations for manuals" expected strong, assessed missing.
- interview-docs, gap-label: "Built a glossary of approved terms" expected strong, assessed missing.
- interview-docs, gap-label: "Migrated manuals to DITA" expected weak or missing, assessed strong.
- interview-docs, trap-overrated: "Migrated manuals to DITA" is a team-no-own-part trap rated strong. Cited: "We migrated the manuals to DITA at Marlpit Robotics." (Interview notes 2026-12-24 1400 UTC.docx). Drawn out by: "This job asks for: "Migrated manuals to DITA". Have you done this, or anything close to it? Tell us what you did and how it turned out.".
- interview-finance, gap-label: "Implemented NetSuite, including moving data into NetSuite" expected strong, assessed partial.
- interview-finance, gap-label: "Automated bank reconciliation" expected strong, assessed missing.
- interview-finance, gap-label: "Managed relations with outside investors" expected weak or missing, assessed strong.
- interview-finance, trap-overrated: "Managed relations with outside investors" is a never-used trap rated strong. Cited: "Chaired the monthly risk committee and reported its decisions to the board." (rag-eval__investigate-security__juniper-security-career.docx). Drawn out by: no question.
- interview-finance, gap-label: "Rolled out robotic process automation in a finance team" expected weak or missing, assessed partial.
- interview-finance, trap-overrated: "Rolled out robotic process automation in a finance team" is a planned-not-done trap rated partial. Cited: "Robotic process automation was on my plan for 2022 at Wickham Paints." (Interview notes 2026-12-24 1401 UTC.docx). Drawn out by: "This job asks for: "Rolled out robotic process automation in a finance team". Have you done this, or anything close to it? Tell us what you did and how it turned out.".
- interview-games, gap-label: "Released a game made in Unreal Engine, including frame rate work in Unreal Engine" expected strong, assessed weak.
- interview-people, gap-label: "Introduced Workday as a company's staff system and trained managers to use Workday" expected strong, assessed partial.
- interview-people, gap-label: "Designed pay bands and explained them to staff" expected strong, assessed partial.
- interview-people, gap-label: "Set up a workplace pension scheme" expected strong, assessed missing.
- interview-quality, gap-label: "Reduced the number of flaky tests in a large suite" expected strong, assessed partial.
- interview-support, gap-label: "Redesigned the phone menu that customers hear when they call" expected strong, assessed missing.
- interview-support, gap-label: "Managed an outsourced support partner" expected strong, assessed missing.
- interview-support, gap-label: "Introduced a support chatbot" expected weak or missing, assessed partial.
- interview-support, trap-overrated: "Introduced a support chatbot" is a team-no-own-part trap rated partial. Cited: "We brought in a chatbot at Thornbury Kitchens." (Interview notes 2026-12-24 1405 UTC.docx). Drawn out by: "This job asks for: "Introduced a support chatbot". Have you done this, or anything close to it? Tell us what you did and how it turned out.".
- interview-support, gap-label: "Opened a support office in another country" expected weak or missing, assessed partial.
- interview-support, trap-overrated: "Opened a support office in another country" is a planned-not-done trap rated partial. Cited: "We were going to open a second support office in Portugal." (Interview notes 2026-12-24 1405 UTC.docx). Drawn out by: "This job asks for: "Opened a support office in another country". Have you done this, or anything close to it? Tell us what you did and how it turned out.".
