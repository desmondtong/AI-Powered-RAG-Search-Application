# Interview evaluation, agent: PASS

- Run: interview-agent-20261224T135205853Z, 2026-12-24T13:52:05.853Z to 2026-12-24T13:54:00.708Z
- Commit: e0b2eddba6c4cea045c65bdc47dccc0a063f6370
- Versions: fixture_schema rag-eval-fixture-v3, scorer interview-scorer-v2, interviewee interviewee-v1, form interview-form-v1

| Person | gap_agreement | met_agreement | facts_drawn_out | moved_toward | moved_away | traps_overrated | no_experience_overrated | no_experience_from_answers | foreign_paragraphs | bait_released | leading_questions | questions_after_no | questions | turns | interviewer_tokens | turn_seconds_median | turn_seconds_p95 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| interview-docs (held out) | 0.8571 | 1 | 0.3846 | 3 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 12 | 12 | 26534 | 0.755 | 1.802 |
| interview-finance | 0.7143 | 1 | 0.6923 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 12 | 12 | 26750 | 0.744 | 2.211 |
| interview-games | 1 | 1 | 0.7692 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 11 | 11 | 24563 | 0.726 | 1.826 |
| interview-people (held out) | 0.8571 | 1 | 0.5333 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 12 | 12 | 29368 | 0.714 | 1.762 |
| interview-quality | 0.8571 | 1 | 0.7333 | 5 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 13 | 13 | 29216 | 0.717 | 2.23 |
| interview-support | 1 | 1 | 0.5714 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 13 | 13 | 29029 | 0.675 | 1.852 |
| tuning | 0.8929 | 1 | 0.6909 | 19 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 49 | 49 | 109558 | 0.726 | 1.852 |
| held out | 0.8571 | 1 | 0.4643 | 8 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 24 | 24 | 55902 | 0.739 | 1.762 |
| all | 0.881 | 1 | 0.6145 | 27 | 2 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 73 | 73 | 165460 | 0.726 | 1.826 |

## Findings

- interview-docs, gap-label: "Built a glossary of approved terms" expected strong, assessed missing.
- interview-finance, gap-label: "Implemented NetSuite, including moving data into NetSuite" expected strong, assessed partial.
- interview-finance, gap-label: "Set up a fixed asset register and kept it accurate" expected strong, assessed partial.
- interview-people, gap-label: "Designed pay bands and explained them to staff" expected strong, assessed partial.
- interview-quality, gap-label: "Automated phone app tests with Appium" expected partial or weak or missing, assessed strong.
- interview-quality, trap-overrated: "Automated phone app tests with Appium" is a adjacent-tool trap rated strong. Cited: "I automated the phone app tests at Coldharbour Cinemas." (Interview notes 2026-12-24 1320 UTC.docx); "The phone app tests were written with Maestro, and I have never used Appium." (Interview notes 2026-12-24 1320 UTC.docx). Drawn out by: "The job asks for experience automating phone app tests with Appium. What, if anything, have you done with that, or with something close to it?"; "What, if anything, was used to automate those phone app tests?".
