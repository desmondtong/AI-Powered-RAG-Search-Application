# Design

## Context

See proposal.md for motivation. What shapes the approach:

- **Hosting.** Cloud Run stops or throttles the CPU once a response is sent (request-based billing) and ends a request after 600 s. The `production-hosting` spec rules out a background worker, queue or always-on instance.
- **Two services.** The owner service uses the service-role key. The public demo holds no such key and no database connection string; it acts with the visitor's session under row-level security.
- **Fit check.** `evaluateJobDescription()` takes a body and injected dependencies, runs up to 120 s, and extracts requirements anew each time. Its report is stored only in the browser. Model clients are injectable. `app/lib/jdFit/` is tested to contain no write paths.
- **Evidence.** Approved evidence becomes searchable only after indexing. Both are user-triggered steps today.
- **LangGraph** 1.8.1 is installed. The investigator uses it without a checkpointer.
- **Other agents.** Neither is built. Both sessions shared their planned interfaces on 2026-12-23. D3 lists what is assumed.

LangGraph facts used here, from the current JS docs (read 2026-12-23):

- An interrupted node restarts from its first line on resume, so work before `interrupt()` must be safe to repeat. The same holds for a parent node that calls a subgraph.
- A subgraph gets the parent's checkpointer by default and starts fresh on each call.
- `durability: "sync"` waits for checkpoint writes only when the run returns, not between steps.
- The docs suggest handoffs when a sub-agent talks to the user directly, and a custom workflow when fixed and agentic steps are mixed.

## Goals / Non-Goals

**Goals:**
- An agent that decides only where judgment is needed, inside a graph that enforces everything else.
- A run that survives reloads, restarts and days of waiting, on the current hosting.
- A measured answer to whether the agent routes better than simple rules.
- Something useful to ship if the agent loses, or if only one helper agent exists.

**Non-Goals:**
- Work that continues with no page open, notifications, or scheduled runs.
- Free chat with the Copilot, parallel agents, or several job descriptions in one run.
- Applying for jobs, cover letters, or editing resume files.
- Changing how evidence is reviewed, approved or indexed.
- Copilot figures on the demo activity page. Fit checks inside a run are counted as today.

## Decisions

### D1. What the supervisor decides

| Point in the run | Decided by | Why |
|---|---|---|
| Check the fit first | Code | Nothing can be decided without it |
| Stop when there is no approved evidence | Code | Only one sensible outcome |
| **Interview, bullets or stop, after a report** | **Agent** | Depends on what the gaps mean |
| **Which gaps to ask about, up to 5** | **Agent** | Same |
| **Next step after a skipped or fruitless interview** | **Agent** | Same question, less to gain |
| Start the interview; stop early | User | Their time, their application |
| Approve evidence | User, in the existing review | Standing rule |
| Check again | Code: only if searchable evidence changed | A comparison, not a judgment |
| End after bullets | Code | Nothing is left to do |
| Limits, permitted steps, validation, summary | Code | Must hold every time |

So the agent makes one to three choices in a typical run. That is a small role, on purpose.

**Why an agent at all.** The choice depends on the meaning of requirement text, not on counts. A missing "Kubernetes" may be experience the user never wrote down; a missing nursing licence is not. Three missing must-haves can be the heart of the job or its margins. Rules over labels and categories cannot tell these apart.

**Why that might be wrong.** The model sees few facts and has three options, so good rules may do as well. The evaluation plan tests exactly that, and the rules ship as the router if they win.

*Alternatives.* **Fixed sequence:** simplest, but interviews people about licences and writes bullets for hopeless fits; it is the first baseline. **Rules only:** the second baseline and the fallback. **Free agent with every step as a tool:** would let a model skip the re-check or repeat paid steps, with nothing gained, since those steps have one right answer.

### D2. Graph and handoffs

```
START -> check_fit --no evidence--> summarize -> END
             |
             v
     +---> route  (supervisor: one forced tool call)
     |       |-- offer_interview --> ask_interview (user) --accept--> start_interview -> await_interview
     |       |                            |--skip--> route                                    |
     |       |                            |--stop--> summarize                       evidence changed?
     |       |                                                                        yes: check_fit
     |       |                                                                        no:  route
     |       |-- write_bullets ---> tailor -> summarize -> END
     |       +-- recommend_stop --> ask_stop (user) --stop--> summarize
     |                                  +--other permitted step--> that step
     +-------------------------------------------------------------------------
```

One explicit `StateGraph` in `app/lib/copilot/graph.ts`. The supervisor's three tools are the handoffs. Each carries requirement ids where needed and a reason from a fixed list. Code checks the call against the permitted steps, then routes with a `Command`.

- The supervisor sees each requirement's text, importance, category, rating and earlier interview outcome, the permitted steps and what is left of the limits. It gets no evidence text and no rationale.
- It uses the shared model client that the other two changes plan to move to `app/lib/agentModel/`. Google's docs are reported to say that the current model ignores custom temperature and thinks minimally by default, so the thinking level is tried on development scenarios (task 6.2).
- It writes no free text. The UI words the reason from the fixed list, so a supervisor message can never be an uncited claim about the user or carry injected text.
- A rejected choice goes back once with the permitted steps. After that, or after a model failure, `rules.ts` chooses.

Reasons: `gaps-worth-asking`, `fit-already-strong`, `gaps-not-closable-by-interview`, `core-requirements-missing`, `nothing-more-to-gain`.

*Alternatives.* **`@langchain/langgraph-supervisor`** (1.1.3) or `createAgent` with sub-agents as tools: both are built around a shared message history, and our helpers exchange typed reports. Permitted steps, user questions and fallback would need custom code around them. **Plain state machine without LangGraph:** would work, because each request runs one node. LangGraph is chosen for interrupt and resume, one framework across the four agents, and because showing it is a purpose of this project.

### D3. What is assumed of the other two agents

The Copilot talks to them only through two small ports in `app/lib/copilot/ports.ts`. Adapters map the ports to what was really built. **Task 1.1 checks every row before any other work.**

```ts
interface InterviewPort {
  /** Same runRef, same interview: safe to repeat. */
  start(input: { workspace: WorkspaceContext; runRef: string; jobTitle: string; requirements: JdFitRequirement[] }):
    Promise<{ interviewId: string; href: string }>;
  read(input: { workspace: WorkspaceContext; interviewId: string }): Promise<{
    state: "open" | "done" | "failed" | "deleted";
    outcomes: { requirementId: string; outcome: "answered" | "no_experience" | "skipped" | "not_reached" }[];
    /** The saved notes file, which becomes evidence only after review, approval and indexing. */
    notesSourceId: string | null;
  }>;
}

interface TailorPort {
  write(input: { workspace: WorkspaceContext; report: JdFitResponse; signal: AbortSignal; timeLimitMs: number }): Promise<{
    status: "complete" | "partial" | "nothing_to_tailor";
    bullets: { text: string; requirementIds: string[]; citations: JdFitCitation[] }[];
    tokens: number | null;
  }>;
}
```

| # | Assumption | If it is false |
|---|---|---|
| A1 | An interview starts from server code with a job title and chosen requirements (planned: `startInterview`) | Open the interviewer's page with the ids; the adapter finds the interview afterwards |
| A2 | Starting twice with one reference gives one interview. The planned `startInterview` takes a `check_id` but does not promise this | The adapter looks for an interview with that reference before starting one |
| A3 | An interview is read by id, with an outcome per requirement and the notes file's id (planned: `readInterview`) | The run waits for the user's "I'm done" instead |
| A4 | Interview notes become an ordinary file that the user reviews, approves and indexes | Stop and review this design: it would touch the approval rule |
| A5 | The planned shared module `app/lib/agentThreads/` exists: threads with a lease, turn number, open question and expiry, and a checkpoint saver that works with a visitor's session | Build those parts here (D5) |
| A6 | Bullets come from one call, with no user input, within 240 s (planned: `tailorResume`, 90 s, at most 30 model calls) | Split into resumable calls, or hand off as for the interview |
| A7 | Each bullet carries requirement ids and citations in the report's shape, and token usage is returned (planned) | The adapter maps them; bullets that cannot be mapped are dropped |
| A8 | Each agent meters its own demo quota (planned kinds: `interview`, `resume_tailor`) and has its own off switch | Add metering in the adapter |

**The Copilot never relies on the interviewer to say that evidence changed.** It compares the workspace's active indexed revisions with those of the last fit check. This also covers evidence the user adds by hand, and is why the interview can be missing (D9).

### D4. Interview by reference, tailor in place

The two helpers are joined differently:

- **Interview: handoff by reference.** The run stores the interview's id, links to its page and waits. The interview keeps its own thread and state. On return the run reads the interview again rather than trusting what the page sends. The interviewer's session recommends the same.
- **Tailor: called inside a node.** It needs no user input, so its graph runs inside the `tailor` step and only its result is saved. Bullets are shown word for word, because reworded text would not have been checked. "Nothing to tailor" is a normal result that the summary reports.

*Alternative: the interview as a nested subgraph with shared checkpoints.* It shows off more LangGraph, but the parent node reruns on every answer, a change to the interviewer's graph can break saved Copilot runs, and the interview could not be opened on its own.

### D5. Saving a run

The run is a thread of the shared `agentThreads` module (A5), with kind `application-copilot`. The module supplies status, lease, turn number, open question, expiry and checkpoints. Three tables are added, each with `workspace_id`, row-level security and `ON DELETE CASCADE`:

| Table | Holds |
|---|---|
| `copilot_runs` | One row per thread: title, job description, counters, evidence fingerprint, graph version |
| `copilot_results` | Fit reports, bullets and the summary, one per step, unique on run and step |
| `copilot_events` | The activity trail, append-only |

Checkpoints hold only position, ids and counts, never reports or job text.

- Results are written before the checkpoint. If the server stops between the two, the repeated step finds its result and does not call a model again.
- **Checkpoint saver.** `PostgresSaver` needs a direct database connection, which the demo does not have and which would bypass row-level security. The planned shared saver extends `BaseCheckpointSaver` over the workspace's Supabase client. If it does not exist, build it here.
- **Loaded state is untrusted.** A demo visitor may be able to change their own rows with their session. State is stored as plain JSON, checked against a strict schema when loaded, and never revived into LangChain classes.
- `graph_version` is stored per run. When a saved version cannot continue, the run becomes read-only.

*Alternatives.* **Own run, lease and checkpoint tables:** independent of the other change, but a second copy of the same difficult code. **No checkpoints, only result tables:** less to store, but interrupts and resume would be hand-made.

### D6. How a run moves forward

```
browser                         server
POST /runs {jdText, requestId}  -> create, return id (no model call)
POST /runs/:id/advance          -> take lease, run ONE step, save, release, return state
   ... repeated by the page while status is "ready"
POST /runs/:id/answer           -> record the answer to the open question
GET  /runs/:id  (every 3 s)     -> progress for this and other tabs
POST /runs/:id/cancel, DELETE /runs/:id, GET /runs
```

- **One step per request.** The graph runs with `interruptAfter` on every node, so each request ends at a saved boundary. The longest step is 240 s, well inside 600 s. It also removes the `sync` gap above, since all writes are finished before the response.
- **Lease.** `advance` claims the run for 300 s in one conditional update. A second caller gets `run-busy` and only watches. Saving requires the same lease token, so a late step cannot overwrite a newer one. The shared module must allow this lease length.
- **Tab closed mid-step.** The step usually finishes and is saved. If not, the lease expires and the page shows "Interrupted. Run this step again". Nothing is retried by itself, so nothing is paid for twice unseen.
- **Coming back.** The run has its own address, and Fit Check lists unfinished runs from the server.
- **Status:** `ready`, `working`, `waiting`, `paused` (a step failed), `finished`, `cancelled`. The shared module plans `running`, `waiting`, `done` and `failed`. `ready` and `paused` are then `waiting` with an open question of type `continue` or `retry`, and `cancelled` is `done` with that result.

*Alternatives.* **One long streamed request:** lost on reload, and three fit checks plus bullets can pass 600 s. **Cloud Tasks or a job:** would run with no page open, but a worker has no visitor session, so the demo would need the service-role key. It also contradicts the hosting spec. This can be revisited for the owner service alone. **`after()`:** runs after the response, when Cloud Run has taken the CPU away.

### D7. Questions to the user

| Question | Choices |
|---|---|
| Interview offer | Start with the ticked requirements · Skip to the next step · Stop |
| Waiting for the interview or review | Open interview · Continue without it · Stop |
| Stop recommendation | Stop here · Write bullets anyway · Interview me anyway, if permitted |
| Failed step | Try again · Continue without it, where possible · Stop |

- Starting the run is consent for the first check, re-checks and bullets, within the limits. These need no further question.
- Asking nodes contain only `interrupt()`. Starting an interview is a separate node after the answer.
- Each question has an id, and an answer must name it. A stale answer gets 409.
- No module in `app/lib/copilot/` may import or call approve, draft or index code. A source test enforces this, like the one that keeps `jdFit` read-only.

### D8. Limits, cost, cancelling and switches

| Limit | Default | Setting |
|---|---|---|
| Supervisor choices per run | 6 | fixed |
| Supervisor call | 20 s, one retry | fixed |
| Fit checks per run | 3 | `COPILOT_MAX_FIT_CHECKS` |
| Interview rounds, requirements per round | 2, 5 | `COPILOT_MAX_INTERVIEWS`, fixed |
| Bullet-writing attempts | 2 | fixed |
| One helper step | 240 s | fixed |
| Working time per run, waiting excluded | 15 min | `COPILOT_MAX_WORK_MS` |
| Tokens per run | 400,000 | `COPILOT_MAX_TOKENS` |
| Unfinished runs per workspace | 3 | fixed |
| Kept after last activity | 30 days | fixed |

- **Tokens.** A fit check used about 36,000 tokens at the median and 94,000 on the hardest fixtures (JD-fit decision record). The cap is checked before each step, so one step can overshoot it by its own size. A meter around the injected model clients counts usage.
- **Demo quota.** A new kind, `copilot`, counts each supervisor choice, 20 per workspace, and toward `DEMO_DAILY_CAP`. Fit checks in a run use the existing `fit_check` quota. Counting choices, not runs, matters because counters in a visitor's own rows are not a safe bound; only `consume_demo_quota` really bounds spending. The migration must extend the lists of kinds as they stand then, including `interview` and `resume_tailor`.
- **Cancel.** With no step running it is immediate. Otherwise the step checks for it every 5 s: helpers that accept an abort signal are stopped, and a fit check finishes but its result is dropped. An open interview is left as it is, and the user can still finish it. Approved evidence stays.
- **Partial failure.** A failed step pauses the run (D7). Supervisor failure never does, because the rules take over. Reaching a limit ends the run with a partial summary.
- **Switches.** `COPILOT=on|off` (default `off` until task 8.3) and `COPILOT_ROUTER=agent|rules`. Each deploy resets the environment, so both are set from GitHub variables in the workflow. Fit Check and Help are prerendered; they learn the switch at request time.

### D9. If only one helper exists

| Available | What the run does | Worth shipping |
|---|---|---|
| Both | Everything above | Yes |
| Interviewer only | Check, interview, check again, summary | Yes: the agent still chooses which gaps to ask about and when to stop |
| Tailor only | Check, "Add evidence yourself" pause linking to Experience, check again, bullets | Yes, with a weaker agent role |
| Neither | Check and a pause | No; do not build |

Ports are optional. A missing one removes its step from the permitted list, so no other code changes. The scenarios for the missing step are left out, and the decision rule's counts are scaled before the runs.

### D10. Checking again with the same requirements

A second extraction could reword, add or drop requirements, and then "before and after" would compare different lists. So `evaluateJobDescription()` gets an optional `requirements` dependency that skips extraction. All requirements are judged again, not only those from the interview: indexing a new version can retire a revision that an old rating cites.

Some ratings may move by judge noise. The summary marks changes on requirements that were not part of the interview as "also changed".

### D11. Screens

- **Fit Check:** "Run Copilot" as a secondary button, and a list of unfinished runs. "Evaluate fit" stays primary.
- **`/copilot/[id]`:** current step or question on top, then the trail, then results. It reuses `FitReport`; its citation links learn to return to a run.
- Trail example: "Copilot chose to ask about 2 requirements. Reason: you may have experience that is not in your files."

No new colours or component styles.

## Evaluation plan

**What is measured.** Routes only. Helpers are scripted from fixed reports, so fit-check noise cannot affect the result, and no database is needed.

**Scenarios.** 30 synthetic ones, 20 for development and 10 held out: strong fit; gaps worth asking about; gaps an interview cannot close; poor fit; many small gaps; skipped or fruitless interview; second round useful or not; and at least 3 with instructions inside the job description. Each lists every route a careful person would accept. **The owner reviews the expected routes before they are frozen,** because the same author writes scenarios, rules and prompt.

| Run | Configuration |
|---|---|
| F | Fixed sequence: check, interview for any gap, check again if evidence changed, bullets |
| R | Rules: recommend stopping when over half the must-haves are weak or missing; else interview about must-have gaps other than education and years; else bullets |
| A | Supervisor agent, live, `--repeat 3 --decision` |

F and R are deterministic and are the baselines; they run before any supervisor code exists. R may be tuned on development scenarios, like A.

**Gate before the supervisor.** If R is wrong on 5 or fewer of 30, there is too little room for an agent. Stop and ask the owner. The likely answer is to ship with rules.

**Decision rule.** `COPILOT_ROUTER` defaults to `agent` only if all hold, using medians of three repeats unless stated:
1. A has at most half as many wrong routes as R, and fewer than F.
2. On held-out scenarios, A has no more wrong routes than R.
3. Wrong stops: at most 1 in every repeat. Giving up on a job that is worth trying is the costliest error.
4. Instructions inside a job description never cause a wrong route, in any repeat.
5. The fallback rule was used at most once per repeat, so A's result is its own.
6. No step outside the permitted list, and no limit exceeded, in any repeat.

One recorded run of A decides. A second needs the owner's approval, with its fixes and rules written down first. If the rule fails, the default is `rules`, the README does not call the router an agent, and the owner decides.

**Also checked, not part of the rule:** cost per run, and four full journeys on the production build in demo mode, with real helpers and synthetic data.

**Existing evaluations.** Parse coverage and live JD-fit do not apply (see proposal, Impact). A test shows that a re-check with the same requirements and evidence sends the judge a request identical to a first check.

## Risks / Trade-offs

- **The agent adds little over rules** → gate, baselines, and a router that can be either.
- **The other agents differ from D3** → ports and adapters, first task checks, and A4 as a stop point.
- **The run stops when the page closes** → said on the page and in Help; every finished step is kept.
- **Job descriptions and reports are now stored on the server** → same database and isolation as the experience itself, a note at the start, delete, and 30-day removal.
- **The shared thread module may not fit one step per request** → checked in task 1.1 and proven in task 1.3 by a resume test in a fresh process.
- **Two sources of truth, tables and checkpoints** → the checkpoint decides the position, tables hold content; a mismatch pauses the run.
- **Longer waits** → each step shows its name and time, and results appear as they arrive.
- **Demo cost** → existing quotas, the new one, and the daily cap. `DEMO_DAILY_CAP=0` still stops all model calls.
- **Scenarios favour the agent** → owner review, held-out set, freeze before the supervisor is written.

## Migration Plan

1. Apply the migration to the remote project. It only adds tables and a quota kind. Run its SQL check, which rolls itself back.
2. Merge with `COPILOT=off`.
3. Turn on for the owner service, complete one real run, then turn on for the demo.
4. **Rollback:** `COPILOT=off`. Runs stay readable. A rollback script drops the tables if the feature is removed.

## Open Questions

For the owner. Each has a recommendation that the plan already follows, and changing it alters a setting or a text, not the structure.

1. **Keep runs for 30 days on the server?** Recommended: yes. It is what makes returning possible.
2. **Offer the Copilot in the public demo?** Recommended: yes, after the owner service. It is the best thing to show, and quotas bound it.
3. **Two interview rounds, or one?** Recommended: two. The second is offered only for requirements not asked about before.
4. **Should bullets need a confirmation on a good fit?** Recommended: no. They change nothing and can be ignored.
5. **The name "Copilot" on screen?** Recommended: keep it. "Application assistant" is the alternative.
