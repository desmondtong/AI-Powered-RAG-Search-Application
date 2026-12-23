# Proposal

## Why

A fit report marks a requirement Weak or "Not in your files yet" when the files do not say it, which is not the same as the user not having done it. Today the only way forward is to rewrite a document and upload it. A short interview can draw out what the files left out, in the user's own words, and turn it into reviewed evidence.

The Evidence Investigator can only find evidence that already exists. This change adds the first agent that works with a person: it pauses for answers, survives a reload or a server restart, and can be resumed days later.

## What Changes

- **Interview from a report.** The user picks Weak and missing requirements (Partial is offered, not preselected) and starts an interview.
- **One question at a time.** After each answer the agent decides to follow up, move on or stop. The user can answer, say "I don't have this", skip, or finish at any point.
- **No leading or inflating.** Questions may not suggest facts the user has not given. "I don't have this" closes the requirement and is never pressed.
- **Notes in the user's words.** The user checks, edits or removes their answers, then saves them as an "Interview notes" file. The agent's questions and wording are never part of it.
- **Existing review path.** The notes go through the same extract, parse, review, approve and index steps as an upload. Citations point at the user's exact words.
- **Saved conversations.** Interviews are stored per workspace, resume after a reload or restart, expire, and can be deleted.
- **Limits.** Caps on requirements, questions, answer length, tokens and time; a demo quota; and an off switch. The interviewer is on by default only if the evaluation decision rule passes.
- **Evaluation.** Scripted synthetic interviewees, compared with a fixed question form that uses no agent.

## Capabilities

### New Capabilities

- `gap-interview`: how an interview starts, what the agent may ask, how answers become notes, its limits, and the result other features can read.
- `agent-conversation-state`: saved conversations for agents that pause for a person: resuming, duplicate and concurrent answers, isolation, expiry and deletion. The Application Copilot is meant to reuse it.

### Modified Capabilities

- `structured-project-ingestion`: interview notes become a second way to create a source, beside upload.
- `jd-fit-workspace-ui`: starting an interview from a report, the interview page, the notes check, and finding an unfinished interview.
- `workspace-isolation`: saved conversations belong to one workspace like every other record.
- `public-demo`: interviews get a workspace quota.
- `production-hosting`: the hourly cleanup also removes expired conversations.
- `in-app-help`: a section on interviews.
- `rag-quality-evals`: interview fixtures, synthetic interviewees, interview measures, and the one evaluation command allowed to write to its own evaluation workspace.

## Impact

- **Code:** new `app/lib/agentThreads/` and `app/lib/gapInterview/`, new routes under `app/api/interviews/`, a new page `/interview/[id]`, `FitReport.tsx`, `JdFitPanel.tsx`, `app/lib/workspace/demoQuota.ts`, the minimal DOCX writer (moved out of the evaluation folder), `scripts/demo-cleanup.mjs`, Help text and `app/lib/ragQualityEvals/`.
- **API:** six new operations under `/api/interviews`. Existing routes and responses do not change.
- **Database:** one additive migration on the only Supabase project: three tables, their functions and policies, and new versions of `consume_demo_quota` and `delete_workspace`. It needs the owner's go-ahead before it is applied.
- **Dependencies:** none new. LangGraph is already installed.
- **Privacy:** interview answers are stored in the app's database and sent to the model provider already in use. They go to no other service.
- **Evaluations:** live JD-fit applies, because the benefit is measured as ratings before and after an interview. Parse coverage applies in one respect: spoken-style notes are a new kind of input, so a notes fixture is added. Requirement, report, investigation and parsing prompts are unchanged, so existing results stay valid.
