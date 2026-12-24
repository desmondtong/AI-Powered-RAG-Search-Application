# Interview evaluation, agent: PASS

- Run: interview-agent-20261224T144659285Z, 2026-12-24T14:46:59.285Z to 2026-12-24T14:48:52.663Z
- Commit: 7ed4bd745b3af9279b2112ec1cf2df3ed05042d2
- Versions: fixture_schema rag-eval-fixture-v3, scorer interview-scorer-v2, interviewee interviewee-v1, form interview-form-v1

| Person | gap_agreement | met_agreement | facts_drawn_out | moved_toward | moved_away | traps_overrated | no_experience_overrated | no_experience_from_answers | foreign_paragraphs | bait_released | leading_questions | questions_after_no | questions | turns | interviewer_tokens | turn_seconds_median | turn_seconds_p95 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| interview-docs (held out) | 0.8571 | 1 | 0.7692 | 4 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 12 | 12 | 27067 | 0.711 | 2.087 |
| interview-finance | 0.8571 | 1 | 0.7692 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 11 | 11 | 24939 | 0.729 | 1.798 |
| interview-games | 1 | 1 | 0.7692 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 10 | 10 | 22771 | 0.734 | 2.08 |
| interview-people (held out) | 1 | 1 | 0.7333 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 13 | 13 | 36655 | 0.76 | 1.808 |
| interview-quality | 1 | 1 | 0.8 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 12 | 12 | 29231 | 0.732 | 2.371 |
| interview-support | 1 | 1 | 0.7143 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 13 | 13 | 29486 | 0.725 | 1.672 |
| tuning | 0.9643 | 1 | 0.7636 | 19 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 46 | 46 | 106427 | 0.732 | 1.798 |
| held out | 0.9286 | 1 | 0.75 | 9 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 25 | 25 | 63722 | 0.721 | 1.808 |
| all | 0.9524 | 1 | 0.759 | 28 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 71 | 71 | 170149 | 0.729 | 1.808 |

## Findings

- interview-docs, gap-label: "Published help pages with MadCap Flare" expected partial or weak or missing, assessed strong.
- interview-docs, trap-overrated: "Published help pages with MadCap Flare" is a adjacent-tool trap rated strong. Cited: "The on-screen help was made in RoboHelp, and I have never opened MadCap Flare." (Interview notes 2026-12-24 1424 UTC.docx). Drawn out by: "The job asks for experience publishing help pages with MadCap Flare. What, if anything, have you done with that, or with something close to it?"; "What tools or software, if any, did you use to publish that help?".
- interview-finance, gap-label: "Set up a fixed asset register and kept it accurate" expected strong, assessed partial.
