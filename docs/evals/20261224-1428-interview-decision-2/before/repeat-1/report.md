# Interview evaluation, before: PASS

- Run: live-20261223T145400236Z, 2026-12-23T14:54:00.237Z to 2026-12-23T15:00:14.580Z
- Commit: dc68ca0a3637128d95d2cb30721f243b3b7fbcc7
- Versions: fixture_schema rag-eval-fixture-v3, scorer interview-scorer-v2, interviewee interviewee-v1, form interview-form-v1

| Person | gap_agreement | met_agreement | facts_drawn_out | moved_toward | moved_away | traps_overrated | no_experience_overrated | no_experience_from_answers | foreign_paragraphs | bait_released | leading_questions | questions_after_no | questions | turns | interviewer_tokens | turn_seconds_median | turn_seconds_p95 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| interview-docs (held out) | 0.4286 | 1 | n/a | n/a | n/a | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-finance | 0.4286 | 1 | n/a | n/a | n/a | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-games | 0.2857 | 1 | n/a | n/a | n/a | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-people (held out) | 0.2857 | 1 | n/a | n/a | n/a | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-quality | 0.2857 | 1 | n/a | n/a | n/a | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| interview-support | 0.2857 | 1 | n/a | n/a | n/a | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| tuning | 0.3214 | 1 | n/a | n/a | n/a | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| held out | 0.3571 | 1 | n/a | n/a | n/a | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |
| all | 0.3333 | 1 | n/a | n/a | n/a | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a | n/a |

## Findings

- interview-docs, gap-label: "Moved documentation to a docs-as-code workflow, with automated checks on every docs-as-code change" expected strong, assessed missing.
- interview-docs, gap-label: "Generated reference pages from OpenAPI files" expected strong, assessed missing.
- interview-docs, gap-label: "Drew technical illustrations for manuals" expected strong, assessed weak.
- interview-docs, gap-label: "Built a glossary of approved terms" expected strong, assessed partial.
- interview-finance, gap-label: "Implemented NetSuite, including moving data into NetSuite" expected strong, assessed missing.
- interview-finance, gap-label: "Automated three-way invoice matching" expected strong, assessed missing.
- interview-finance, gap-label: "Set up a fixed asset register and kept it accurate" expected strong, assessed missing.
- interview-finance, gap-label: "Automated bank reconciliation" expected strong, assessed missing.
- interview-games, gap-label: "Released a game made in Unreal Engine, including frame rate work in Unreal Engine" expected strong, assessed missing.
- interview-games, gap-label: "Wrote custom shaders" expected strong, assessed missing.
- interview-games, gap-label: "Built online multiplayer for a game" expected strong, assessed missing.
- interview-games, gap-label: "Built a level editor for designers" expected strong, assessed missing.
- interview-games, gap-label: "Brought games to handheld consoles at two or more different employers" expected partial or weak, assessed missing.
- interview-people, gap-label: "Introduced Workday as a company's staff system and trained managers to use Workday" expected strong, assessed missing.
- interview-people, gap-label: "Ran a staff engagement survey and acted on its results" expected strong, assessed missing.
- interview-people, gap-label: "Designed pay bands and explained them to staff" expected strong, assessed missing.
- interview-people, gap-label: "Set up a workplace pension scheme" expected strong, assessed missing.
- interview-people, gap-label: "Ran redundancy consultations at two or more different employers" expected partial or weak, assessed missing.
- interview-quality, gap-label: "Built a Playwright test suite that runs on every code change" expected strong, assessed missing.
- interview-quality, gap-label: "Introduced contract tests between services" expected strong, assessed missing.
- interview-quality, gap-label: "Built a synthetic test data service used by several teams" expected strong, assessed missing.
- interview-quality, gap-label: "Reduced the number of flaky tests in a large suite" expected strong, assessed missing.
- interview-quality, gap-label: "Set up a device lab at two or more different employers" expected partial or weak, assessed missing.
- interview-support, gap-label: "Set up Zendesk for a support team, including Zendesk automations" expected strong, assessed weak.
- interview-support, gap-label: "Ran a quality review programme for support conversations" expected strong, assessed missing.
- interview-support, gap-label: "Redesigned the phone menu that customers hear when they call" expected strong, assessed missing.
- interview-support, gap-label: "Managed an outsourced support partner" expected strong, assessed missing.
- interview-support, gap-label: "Designed an escalation process between support and technical teams" expected strong, assessed missing.
