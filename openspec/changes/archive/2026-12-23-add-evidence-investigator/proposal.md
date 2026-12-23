# Proposal

## Why

Fit Check searches once per requirement and judges what that search returned. It cannot follow up: a requirement whose conditions must hold for the same piece of work, or across several jobs, may need a second lookup that depends on what the first one found. An agent that chooses its own lookups can do that, and is the first step from a fixed pipeline to the agentic product on the README roadmap.

The current evaluation fixtures cannot show whether this helps: median label agreement is already 1. So the change starts with harder fixtures and a baseline, before any agent code.

## What Changes

- **Investigation fixtures.** New synthetic fixtures whose requirements need linked, counted or most-recent evidence, including traps where the conditions are met only by different pieces of work. The current pipeline is baselined on them first.
- **Linked-condition flag.** Requirement extraction marks requirements whose conditions must be checked together.
- **Evidence investigator.** After the existing first pass, a tool-calling agent re-examines each doubtful requirement: every one not rated Strong, plus Strong ones with linked conditions. It chooses its own searches, opens experiences, and submits a label with citations. It can raise, confirm or lower the first-pass label.
- **Hard limits.** Investigations per report, model turns per investigation and time are capped. An investigation that fails or runs out keeps the first-pass result, so it never fails a report.
- **Same trust rules.** Tools are read-only and confined to the requester's workspace, and the existing citation validation decides whether a submission is accepted.
- **Visible trail.** An investigated requirement's card can show what the agent checked and whether the label changed.
- **Off switch.** A setting turns the investigator off. It was to be on by default only if the evaluation decision rule passed. The rule failed by one requirement, and the owner turned it on anyway (see design, Evaluation plan).

## Capabilities

### New Capabilities

- `evidence-investigation`: which requirements are investigated, what the agent may do, its limits, how its results are accepted, and the trail it reports.

### Modified Capabilities

- `jd-fit-evaluation`: typed requirement extraction gains the linked-condition flag; report diagnostics gain investigation counts.
- `jd-fit-workspace-ui`: requirement cards show the investigation trail; checks saved before this change still open.
- `rag-quality-evals`: adds investigation fixtures, investigation measures and scripted offline investigations.
- `pipeline-explainer`: the "Retrieve and judge" act explains the investigation step.

## Impact

- **Code:** `app/lib/jdFit/` (new `investigation/` module; `requirements.ts`, `contracts.ts`, `config.ts`, `evaluate.ts`), `app/components/FitReport.tsx`, `app/lib/ragQualityEvals/`, `app/lib/pipelineExplainer/`, `/how-it-works`, and the Help text.
- **API:** `POST /api/jd-fit` keeps its request. The response gains an `investigations` list, a flag per requirement and a diagnostics group. All have defaults, so stored reports still parse.
- **Dependencies:** `@langchain/langgraph`, `@langchain/core` and `@langchain/google`, pinned to exact versions.
- **Database:** no migration. Existing read functions are reused.
- **Cost and latency:** more model calls per fit check, bounded by the limits. A demo fit check still uses one unit of quota, so the demo's daily cap allows more model calls than before.
- **Evaluations:** live JD-fit applies, because the requirement prompt, the response schema and the final labels change. Parse coverage does not apply: experience parsing, chunking and embedding are untouched.
