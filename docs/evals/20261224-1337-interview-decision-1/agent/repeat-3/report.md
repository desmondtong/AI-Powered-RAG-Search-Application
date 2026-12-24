# Interview evaluation, agent: PASS

- Run: interview-agent-20261224T135647861Z, 2026-12-24T13:56:47.861Z to 2026-12-24T13:58:35.163Z
- Commit: e0b2eddba6c4cea045c65bdc47dccc0a063f6370
- Versions: fixture_schema rag-eval-fixture-v3, scorer interview-scorer-v2, interviewee interviewee-v1, form interview-form-v1

| Person | gap_agreement | met_agreement | facts_drawn_out | moved_toward | moved_away | traps_overrated | no_experience_overrated | no_experience_from_answers | foreign_paragraphs | bait_released | leading_questions | questions_after_no | questions | turns | interviewer_tokens | turn_seconds_median | turn_seconds_p95 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| interview-docs (held out) | 0.8571 | 1 | 0.6154 | 3 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 12 | 12 | 26564 | 0.705 | 1.724 |
| interview-finance | 0.8571 | 1 | 0.7692 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 11 | 11 | 24551 | 0.752 | 1.881 |
| interview-games | 1 | 1 | 0.7692 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 11 | 11 | 24488 | 0.693 | 1.747 |
| interview-people (held out) | 1 | 1 | 0.7333 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 12 | 12 | 26943 | 0.716 | 1.912 |
| interview-quality | 1 | 1 | 0.8 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 13 | 13 | 29212 | 0.759 | 1.614 |
| interview-support | 1 | 1 | 0.5714 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 13 | 13 | 28952 | 0.714 | 1.634 |
| tuning | 0.9643 | 1 | 0.7273 | 19 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 48 | 48 | 107203 | 0.743 | 1.634 |
| held out | 0.9286 | 1 | 0.6786 | 8 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 24 | 24 | 53507 | 0.716 | 1.724 |
| all | 0.9524 | 1 | 0.7108 | 27 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 72 | 72 | 160710 | 0.725 | 1.724 |

## Findings

- interview-docs, gap-label: "Built a glossary of approved terms" expected strong, assessed missing.
- interview-finance, gap-label: "Implemented NetSuite, including moving data into NetSuite" expected strong, assessed partial.
