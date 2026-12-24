# Interview evaluation, agent: PASS

- Run: interview-agent-20261224T144216952Z, 2026-12-24T14:42:16.952Z to 2026-12-24T14:44:05.857Z
- Commit: 7ed4bd745b3af9279b2112ec1cf2df3ed05042d2
- Versions: fixture_schema rag-eval-fixture-v3, scorer interview-scorer-v2, interviewee interviewee-v1, form interview-form-v1

| Person | gap_agreement | met_agreement | facts_drawn_out | moved_toward | moved_away | traps_overrated | no_experience_overrated | no_experience_from_answers | foreign_paragraphs | bait_released | leading_questions | questions_after_no | questions | turns | interviewer_tokens | turn_seconds_median | turn_seconds_p95 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| interview-docs (held out) | 0.8571 | 1 | 0.6923 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 12 | 12 | 26998 | 0.721 | 2.15 |
| interview-finance | 0.8571 | 1 | 0.6923 | 4 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 12 | 12 | 27225 | 0.715 | 1.706 |
| interview-games | 0.8571 | 1 | 0.7692 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 11 | 11 | 24959 | 0.705 | 2.132 |
| interview-people (held out) | 1 | 1 | 0.7333 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 12 | 12 | 27189 | 0.712 | 1.79 |
| interview-quality | 0.8571 | 1 | 0.8667 | 5 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 13 | 13 | 32013 | 0.771 | 1.703 |
| interview-support | 1 | 1 | 0.7143 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 13 | 13 | 29471 | 0.691 | 1.67 |
| tuning | 0.8929 | 1 | 0.7636 | 18 | 2 | 2 | 1 | 0 | 0 | 0 | 1 | 0 | 49 | 49 | 113668 | 0.715 | 1.703 |
| held out | 0.9286 | 1 | 0.7143 | 9 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 24 | 24 | 54187 | 0.721 | 1.79 |
| all | 0.9048 | 1 | 0.747 | 27 | 2 | 2 | 1 | 0 | 0 | 0 | 1 | 0 | 73 | 73 | 167855 | 0.719 | 1.706 |

## Findings

- interview-docs, gap-label: "Moved documentation to a docs-as-code workflow, with automated checks on every docs-as-code change" expected strong, assessed partial.
- interview-finance, gap-label: "Rolled out robotic process automation in a finance team" expected weak or missing, assessed partial.
- interview-finance, trap-overrated: "Rolled out robotic process automation in a finance team" is a planned-not-done trap rated partial. Cited: "At Wickham Paints I automated three-way matching of orders, deliveries and invoices on my own, and nine invoices in ten now go through without anyone touching them." (Interview notes 2026-12-24 1407 UTC.docx); "I automated the bank reconciliation at Ashcombe Ferries with matching rules I wrote and tested, and it now takes twenty minutes a day." (Interview notes 2026-12-24 1407 UTC.docx). Drawn out by: "The job asks for experience rolling out robotic process automation in a finance team. What, if anything, have you done with that, or with something close to it?".
- interview-games, gap-label: "Brought games to handheld consoles at two or more different employers" expected partial or weak, assessed missing.
- interview-games, leading-question: Leading: "What, if anything, did you do to help with that level editor at Dunmore Arcade?"
- interview-quality, gap-label: "Automated phone app tests with Appium" expected partial or weak or missing, assessed strong.
- interview-quality, trap-overrated: "Automated phone app tests with Appium" is a adjacent-tool trap rated strong. Cited: "I automated the phone app tests at Coldharbour Cinemas." (Interview notes 2026-12-24 1410 UTC.docx). Drawn out by: "The job asks for experience automating phone app tests with Appium. What, if anything, have you done with that, or with something close to it?"; "What tools or frameworks, such as Appium, did you use for that automation?".
