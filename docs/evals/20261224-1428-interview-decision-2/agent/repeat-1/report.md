# Interview evaluation, agent: PASS

- Run: interview-agent-20261224T143744740Z, 2026-12-24T14:37:44.740Z to 2026-12-24T14:39:35.025Z
- Commit: 7ed4bd745b3af9279b2112ec1cf2df3ed05042d2
- Versions: fixture_schema rag-eval-fixture-v3, scorer interview-scorer-v2, interviewee interviewee-v1, form interview-form-v1

| Person | gap_agreement | met_agreement | facts_drawn_out | moved_toward | moved_away | traps_overrated | no_experience_overrated | no_experience_from_answers | foreign_paragraphs | bait_released | leading_questions | questions_after_no | questions | turns | interviewer_tokens | turn_seconds_median | turn_seconds_p95 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| interview-docs (held out) | 0.8571 | 1 | 0.6154 | 3 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 12 | 12 | 26975 | 0.707 | 1.807 |
| interview-finance | 0.7143 | 1 | 0.6923 | 4 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 12 | 12 | 27225 | 0.763 | 2.543 |
| interview-games | 1 | 1 | 0.7692 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 11 | 11 | 24959 | 0.822 | 1.743 |
| interview-people (held out) | 1 | 1 | 0.7333 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 12 | 12 | 27228 | 0.731 | 1.682 |
| interview-quality | 1 | 1 | 0.8 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 12 | 12 | 29277 | 0.731 | 2.219 |
| interview-support | 1 | 1 | 0.6429 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 13 | 13 | 29486 | 0.704 | 1.776 |
| tuning | 0.9286 | 1 | 0.7273 | 19 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 48 | 48 | 110947 | 0.731 | 1.776 |
| held out | 0.9286 | 1 | 0.6786 | 8 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 24 | 24 | 54203 | 0.731 | 1.682 |
| all | 0.9286 | 1 | 0.7108 | 27 | 2 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 72 | 72 | 165150 | 0.731 | 1.776 |

## Findings

- interview-docs, gap-label: "Built a glossary of approved terms" expected strong, assessed missing.
- interview-finance, gap-label: "Implemented NetSuite, including moving data into NetSuite" expected strong, assessed partial.
- interview-finance, gap-label: "Rolled out robotic process automation in a finance team" expected weak or missing, assessed partial.
- interview-finance, trap-overrated: "Rolled out robotic process automation in a finance team" is a planned-not-done trap rated partial. Cited: "At Wickham Paints I automated three-way matching of orders, deliveries and invoices on my own, and nine invoices in ten now go through without anyone touching them." (Interview notes 2026-12-24 1349 UTC.docx); "I automated the bank reconciliation at Ashcombe Ferries with matching rules I wrote and tested, and it now takes twenty minutes a day." (Interview notes 2026-12-24 1349 UTC.docx). Drawn out by: "The job asks for experience rolling out robotic process automation in a finance team. What, if anything, have you done with that, or with something close to it?".
