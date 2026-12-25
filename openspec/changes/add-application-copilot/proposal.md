# Proposal

## Why

Fit Check, the Gap Interviewer and the Resume Tailor each do one job, and the user has to know which to use next, when to check again and when to stop. The Application Copilot takes a pasted job description through those steps, asks the user only where their judgment is needed, and skips steps that are not worth their time.

It is built last. The Gap Interviewer is on `main` but off by default, because it narrowly missed its decision rule. The Resume Tailor is still a proposal. Without a working interviewer the Copilot's agent has little left to decide, so the plan is to build it after the Resume Tailor, with interviews switched on at least for the owner.

## What Changes

- **Copilot run.** From Fit Check the user can start a run. It checks the fit, may offer an interview about gaps, checks again once new evidence is searchable, has the Resume Tailor write bullets, and ends with a summary.
- **Supervisor agent.** After each result, an agent picks the next step from those the code allows: interview about chosen gaps, write bullets, or recommend stopping. Everything with one right answer stays plain code.
- **User decisions.** The run waits for the user before an interview and before stopping early. Evidence is approved only by the user, in the existing review. The Copilot has no way to approve it.
- **Resumable runs.** Progress is saved after every step. The user can reload, close the tab or come back days later and continue.
- **Activity trail.** The run page shows each step, decision and answer, without model reasoning or quoted evidence.
- **Limits and controls.** Steps, time and tokens are capped per run; the demo has its own quota. A run can be cancelled or deleted, a failed step keeps earlier results, and settings turn off the Copilot or only its agent.
- **Same requirements on a re-check.** A repeated fit check judges the requirements already extracted, so before and after can be compared.
- **Route evaluation.** Scenarios with expected routes compare the agent with a fixed sequence and with simple rules. The agent is used by default only if it passes a decision rule fixed in advance.

## Capabilities

### New Capabilities

- `application-copilot`: what a run does, what the supervisor may decide, where the user decides, how runs are saved, limited, cancelled and summarized.

### Modified Capabilities

- `jd-fit-evaluation`: a job description can be evaluated again with its already extracted requirements.
- `jd-fit-workspace-ui`: starting a run from Fit Check, the run page, and returning to unfinished runs.
- `public-demo`: a quota for Copilot decisions.
- `rag-quality-evals`: route scenarios, wrong-route measures and baselines.
- `in-app-help`: a Help section on the Copilot.

## Impact

- **Code:** new `app/lib/copilot/`, `app/api/copilot/`, `app/copilot/[id]/`; small changes to `app/lib/jdFit/evaluate.ts`, `JdFitPanel.tsx`, `FitReport.tsx`, Help, the quota module and `app/lib/ragQualityEvals/`; one compile option in `app/lib/jdFit/investigation/graph.ts`; the lease token passed to graphs in `app/lib/agentThreads/`.
- **Database:** one migration with workspace-scoped tables for runs, results and events, their functions, a new conversation kind and a new demo quota kind. Saved graph state reuses the shared conversation storage in `app/lib/agentThreads/`.
- **API:** new `/api/copilot/runs` routes. `POST /api/jd-fit` does not change.
- **Hosting:** no new service, queue or always-on instance. New settings in the deploy workflow, including the existing `GAP_INTERVIEWER`, which it does not pass today.
- **Dependencies:** none new expected; LangGraph is already installed.
- **Privacy:** job descriptions and fit reports of Copilot runs are stored in the application's database. Today they stay in the browser.
- **Evaluations:** the new prompt is measured by the new route evaluation. Parse coverage does not apply, because ingestion is untouched. Live JD-fit does not apply, because no JD-fit prompt, model, setting or response schema changes; a test shows that a re-check sends the judge the same request format. If implementation does change one of those, live JD-fit applies.
