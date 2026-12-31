# Proposal

## Why

A fit report says what the user's files prove, but the user still has to turn that proof into resume bullets by hand, and a general chatbot asked to do it will happily inflate them. The report already holds what a safe version needs: job requirements, each tied to approved evidence.

It is also the first place in this product where a second agent earns its cost. Writing persuasively and doubting every claim are opposing jobs, and one prompt does both badly. This change tests that belief instead of assuming it.

## What Changes

- **Tailored bullets from a fit report.** On a report with Strong or Partial requirements, "Draft resume bullets" returns up to eight bullets, each citing the approved passages behind it and naming the requirements it answers.
- **A writer agent and a separate critic agent.** The writer selects evidence and drafts. The critic, with its own role, prompt and view of the evidence, breaks each bullet into claims and returns specific objections: unsupported, inflated, misattributed or irrelevant. The writer then revises, withdraws or points to the exact words that prove its claim.
- **Checks in code before the critic.** Citations, numbers, dates, names, leadership words and team attribution are checked by rules, not by a model.
- **An approval the critic cannot simply hand out.** The critic never answers "approved". It must quote the evidence for each claim, and code verifies the quotes and derives the verdict.
- **A bounded loop.** One draft and at most two revisions, under call and time limits. A bullet that has not passed by then is left out of the result and listed with the reason, never quietly kept.
- **Copy, not export.** The user copies one bullet or all of them. There is no document export in this version.
- **Off switch and demo limit.** `RESUME_TAILOR=off` removes the feature. Demo visitors get their own small limit, and each run counts towards the daily cap.
- **An evaluation that can say no.** Synthetic fixtures with planted temptations measure the unsupported-claim rate with and without the critic. The rule that decides the default is fixed before any run.

## Capabilities

### New Capabilities

- `resume-tailoring`: what evidence bullets may use, how they are drafted, checked, criticised and revised, how the loop ends, what is returned, and its limits.

### Modified Capabilities

- `jd-fit-workspace-ui`: adds the bullets section to a fit report, copying, and keeping the result with a recent check.
- `public-demo`: adds a per-workspace limit for tailoring runs.
- `demo-analytics`: visit records count tailoring runs.
- `rag-quality-evals`: adds tailoring fixtures, critic probes, a with-and-without-critic comparison and scripted offline runs.
- `in-app-help`: explains the bullets and what was left out.

Every delta adds requirements and changes no existing one.

## Impact

- **Code:** new `app/lib/resumeTailor/` and `app/api/resume-tailor/`; a new section used by `app/components/FitReport.tsx`; an optional field in `app/lib/jdFit/recentChecks.ts`; `app/lib/workspace/demoQuota.ts` and `demoErrors.ts`; a new evaluation in `app/lib/ragQualityEvals/`; Help text and READMEs. The small model-call helpers of the investigator and the Gap Interviewer move to a shared module, and the fit check's JSON generation gains optional settings that existing callers do not use. The deploy workflow passes the new switch.
- **API:** new `/api/resume-tailor`. `POST /api/jd-fit` does not change.
- **Dependencies:** none. LangGraph and the Gemini client are already installed and used.
- **Database:** one additive migration for the demo limit and visit counter. No bullets are stored on the server.
- **Cost:** at most 30 model calls per run, started only by the user. The design estimates under 10 US cents for a full run; the evaluation measures it.
- **Evaluations:** neither existing evaluation applies. Live JD-fit does not, because its prompts, schemas, model, search and labels are untouched; a test shows that its model requests stay identical. Parse coverage does not, because parsing, chunking and embedding are untouched. This change adds its own evaluation, since it introduces new prompts.
- **Independence:** works without the Gap Interviewer, which is on `main` but off by default. Evidence that came from an interview is used like any other, and the design covers what is special about it. The Application Copilot can later call it through the interface in the design.
