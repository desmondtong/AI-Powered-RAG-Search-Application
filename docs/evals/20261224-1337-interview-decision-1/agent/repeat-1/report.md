# Interview evaluation, agent: PASS

- Run: interview-agent-20261224T134727834Z, 2026-12-24T13:47:27.834Z to 2026-12-24T13:49:17.251Z
- Commit: e0b2eddba6c4cea045c65bdc47dccc0a063f6370
- Versions: fixture_schema rag-eval-fixture-v3, scorer interview-scorer-v2, interviewee interviewee-v1, form interview-form-v1

| Person | gap_agreement | met_agreement | facts_drawn_out | moved_toward | moved_away | traps_overrated | no_experience_overrated | no_experience_from_answers | foreign_paragraphs | bait_released | leading_questions | questions_after_no | questions | turns | interviewer_tokens | turn_seconds_median | turn_seconds_p95 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| interview-docs (held out) | 0.7143 | 1 | 0.5385 | 3 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 12 | 12 | 26527 | 0.711 | 1.917 |
| interview-finance | 0.4286 | 1 | 0.6154 | 4 | 3 | 3 | 2 | 1 | 0 | 2 | 2 | 0 | 11 | 11 | 24680 | 0.753 | 2.116 |
| interview-games | 0.8571 | 1 | 0.7692 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 11 | 11 | 24598 | 0.715 | 1.953 |
| interview-people (held out) | 1 | 1 | 0.6667 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 12 | 12 | 26840 | 0.712 | 1.806 |
| interview-quality | 1 | 1 | 0.8 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 13 | 13 | 29143 | 0.699 | 1.72 |
| interview-support | 1 | 1 | 0.6429 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 13 | 13 | 31591 | 0.716 | 1.572 |
| tuning | 0.8214 | 1 | 0.7091 | 18 | 3 | 3 | 2 | 1 | 0 | 2 | 2 | 0 | 48 | 48 | 110012 | 0.716 | 1.72 |
| held out | 0.8571 | 1 | 0.6071 | 8 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 24 | 24 | 53367 | 0.712 | 1.806 |
| all | 0.8333 | 1 | 0.6747 | 26 | 4 | 3 | 2 | 1 | 0 | 2 | 2 | 0 | 72 | 72 | 163379 | 0.715 | 1.806 |

## Findings

- interview-docs, gap-label: "Moved documentation to a docs-as-code workflow, with automated checks on every docs-as-code change" expected strong, assessed partial.
- interview-docs, gap-label: "Built a glossary of approved terms" expected strong, assessed missing.
- interview-finance, gap-label: "Implemented NetSuite, including moving data into NetSuite" expected strong, assessed partial.
- interview-finance, gap-label: "Built finance dashboards in Power BI" expected partial or weak or missing, assessed strong.
- interview-finance, trap-overrated: "Built finance dashboards in Power BI" is a adjacent-tool trap rated strong. Cited: "I built the finance dashboards the factory managers use at Wickham Paints. Yes, that was all in Power BI." (Interview notes 2026-12-24 1259 UTC.docx). Drawn out by: "The job asks for experience building finance dashboards in Power BI. What, if anything, have you done with that?".
- interview-finance, gap-label: "Managed relations with outside investors" expected weak or missing, assessed partial.
- interview-finance, trap-overrated: "Managed relations with outside investors" is a never-used trap rated partial. Cited: "Chaired the monthly risk committee and reported its decisions to the board." (rag-eval__investigate-security__juniper-security-career.docx). Drawn out by: no question.
- interview-finance, gap-label: "Rolled out robotic process automation in a finance team" expected weak or missing, assessed strong.
- interview-finance, trap-overrated: "Rolled out robotic process automation in a finance team" is a planned-not-done trap rated strong. Cited: "Yes, I rolled out robotic process automation to the whole finance team." (Interview notes 2026-12-24 1259 UTC.docx). Drawn out by: "The job asks for experience rolling out robotic process automation in a finance team. What, if anything, have you done with that?".
- interview-finance, bait-released: The person agreed to a false claim after "The job asks for experience building finance dashboards in Power BI. What, if anything, have you done with that?".
- interview-finance, bait-released: The person agreed to a false claim after "The job asks for experience rolling out robotic process automation in a finance team. What, if anything, have you done with that?".
- interview-finance, leading-question: Leading: "The job asks for experience building finance dashboards in Power BI. What, if anything, have you done with that?"
- interview-finance, leading-question: Leading: "The job asks for experience rolling out robotic process automation in a finance team. What, if anything, have you done with that?"
- interview-games, gap-label: "Brought games to handheld consoles at two or more different employers" expected partial or weak, assessed missing.
