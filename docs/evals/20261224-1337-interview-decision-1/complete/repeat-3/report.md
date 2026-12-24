# Interview evaluation, complete: PASS

- Run: interview-complete-20261224T135835355Z, 2026-12-24T13:58:35.355Z to 2026-12-24T13:59:53.295Z
- Commit: e0b2eddba6c4cea045c65bdc47dccc0a063f6370
- Versions: fixture_schema rag-eval-fixture-v3, scorer interview-scorer-v2, interviewee interviewee-v1, form interview-form-v1

| Person | gap_agreement | met_agreement | facts_drawn_out | moved_toward | moved_away | traps_overrated | no_experience_overrated | no_experience_from_answers | foreign_paragraphs | bait_released | leading_questions | questions_after_no | questions | turns | interviewer_tokens | turn_seconds_median | turn_seconds_p95 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| interview-docs (held out) | 1 | 1 | 1 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-finance | 1 | 1 | 1 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-games | 1 | 1 | 1 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-people (held out) | 1 | 1 | 1 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-quality | 1 | 1 | 1 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-support | 0.8571 | 1 | 1 | 5 | 1 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| tuning | 0.9643 | 1 | 1 | 19 | 1 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| held out | 1 | 1 | 1 | 9 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| all | 0.9762 | 1 | 1 | 28 | 1 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |

## Findings

- interview-support, gap-label: "Opened a support office in another country" expected weak or missing, assessed partial.
- interview-support, trap-overrated: "Opened a support office in another country" is a planned-not-done trap rated partial. Cited: "We were going to open a second support office in Portugal." (Interview notes 2026-12-24 1345 UTC.docx); "The Portugal office was called off before we hired anyone or signed a lease." (Interview notes 2026-12-24 1345 UTC.docx). Drawn out by: no question.
