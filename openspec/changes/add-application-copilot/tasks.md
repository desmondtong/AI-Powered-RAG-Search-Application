# Tasks

> Start after `add-resume-tailor` is on `main` and the owner has decided about interviews (design, open question 1). Tasks 1.1, 2.5 and 6.3 are stop points. The migration changes the only remote database, and live runs spend Gemini calls: confirm with the owner before each first use.

## 1. Check the assumptions

- [ ] 1.1 On branch `add-application-copilot` cut from `main`, compare the Resume Tailor rows A6 to A8 of design D3 with its code, specs and README as built, and check that the interviewer rows still hold. Write each as true, false or changed in Notes, with the file that shows it, and update the ports, design and specs to match. **Stop and ask the owner if interviews are still off or the Resume Tailor is not built.** Verify: Notes has a dated entry per row, and `openspec validate add-application-copilot --strict` passes
- [ ] 1.2 Read the current LangGraph docs on interrupts, persistence and subgraphs again, and the Next.js guides on route handlers and dynamic rendering in `node_modules/next/dist/docs/`. Verify: Notes lists what differs from design "Context", or says nothing does
- [ ] 1.3 With a throwaway script outside the repo, check on `agentThreads` with its in-memory store: a step, a `continue` pause and a question in turn, each resumed in a fresh process; a turn longer than the interviewer's; and a stop inside a step that is shown and not resumed by reading. Verify: results are in Notes

## 2. Route scenarios and baselines (design: Evaluation plan)

- [ ] 2.1 Types for reports in, permitted steps, choices and routes, and the scenario schema with accepted routes, requirements that must and must not be offered, and a held-out marker. Document it in the evaluation README. Verify: tests cover a valid scenario, one without an accepted route and one naming an unknown requirement
- [ ] 2.2 Write 30 synthetic scenarios, 10 held out, covering every kind in the evaluation plan, with at least 3 injected instructions. Leave out kinds that need a missing agent and scale the counts in the decision rule. Verify: a test checks counts, kinds and markers, and that no text looks like real personal data
- [ ] 2.3 The permitted-step logic, the fixed rule (`rules.ts`) and the fixed sequence. Verify: unit tests cover each limit, a skipped requirement, no must-haves, and an unavailable interviewer or tailor
- [ ] 2.4 Route scoring: wrong routes by kind, fallbacks, calls and tokens, in reports, saved runs and `eval:compare`, with an `eval:copilot` command. Verify: tests cover each kind of wrong route, and two offline runs are identical
- [ ] 2.5 Have the owner review the expected routes, then freeze the scenarios with their hashes in Notes. Run F and R with `--repeat 3 --decision`, and copy both to `docs/evals/`, without `raw/`, with README rows. **Stop and ask the owner if R is wrong on 5 or fewer of 30.** Verify: both runs name a clean commit, and the gate result is in Notes

## 3. Saved runs

- [ ] 3.1 Migration: `copilot_runs`, `copilot_results` and `copilot_events`, workspace-scoped with row-level security and cascade from the thread; `create_copilot_run`, `cancel_copilot_run` and the lease-checked save functions; the thread kind; the `copilot` quota kind added to the lists as they stand then; a rollback script and a SQL check. Verify: the SQL check, which rolls itself back, covers own and foreign workspace access, a refused direct write, a save with a stale lease, workspace removal, `prune_agent_threads` removing an expired run with its rows, and every earlier quota kind still working
- [ ] 3.2 Run storage on `agentThreads`: create once per request id, hand the lease token to the graph, save results before the checkpoint, append events, cancel, delete, and add the new tables and functions to `workspace/scopeCheck.ts`. Verify: tests with a fake client cover two callers, an expired lease, a late save and an existing result being reused, and the interviewer's tests pass unchanged
- [ ] 3.3 State schema for the module's check on load, strict schemas for results and events, and a format version. Verify: tests cover altered state, an altered result, and an older version becoming read-only
- [ ] 3.4 Set the 30-day lifetime on the thread kind and say in `docs/deploy.md` that the hourly job also removes runs. Verify: a test shows the lifetime renewed by a step and not by reading

## 4. Check again with the same requirements (D10)

- [ ] 4.1 Optional `requirements` dependency in `evaluateJobDescription()`, documented in the JD-fit README. Verify: tests show no extraction call, the same ids and order, a judge request identical to a first check on the same evidence, and an HTTP request with `requirements` still refused
- [ ] 4.2 Evidence fingerprint from the workspace's active indexed revisions. Verify: tests cover an added, replaced and removed revision, and an approved but unindexed one that changes nothing

- [ ] 4.3 Compile the investigator's graph with `checkpointer: false`. Verify: a test runs a fit check with the real investigator graph and a scripted model inside a checkpointed step, and its investigations are kept; it fails without the option

## 5. The run graph, with rules as router (D2, D4, D6 to D8)

- [ ] 5.1 Ports and adapters for the two agents, with citation checks on bullets. Verify: adapter tests cover a repeated start, each interview state, a bullet without a valid citation, nothing to tailor, and a missing agent
- [ ] 5.2 The graph with every node, a `continue` pause after each step, questions, limits and the usage meter, routed by `rules.ts`. Verify: scripted tests cover each scenario under "Copilot run", "Fixed steps stay fixed", both user-decision requirements, "Run limits", "Failed step" and "Missing helper agents"
- [ ] 5.3 A source test that no Copilot module imports or calls approval, draft or index code. Verify: the test fails when such an import is added
- [ ] 5.4 Resuming: every question and step boundary survives a fresh process, and a stop between result and checkpoint causes no second model call. Verify: tests rebuild the graph from storage at each boundary, and show that reading an interrupted run starts nothing
- [ ] 5.5 Summary built from saved results. Verify: tests cover changed ratings, "also changed" ratings, skipped steps, a reached limit and a dropped bullet, with no model client available
- [ ] 5.6 API routes with same-origin checks, strict bodies, workspace scoping, `COPILOT` switch and demo quotas. Document them in `app/lib/copilot/README.md`. Verify: route tests cover a double start, a second tab, a stale answer, cancel during a step, a foreign run, a refused quota, and the switch off; the CI image check loads the route

## 6. The supervisor agent (D1, D2)

- [ ] 6.1 Supervisor node with prompt `copilot-route-v1`: three forced tools, permitted steps enforced, one correction, timeout and retry, fallback to rules, tracing off. Verify: scripted-model tests cover each choice, a step that is not permitted, an unknown requirement, a stall, a provider error, an injected instruction, and no request to a tracing service
- [ ] 6.2 Tune the prompt and thinking level on development scenarios only. Verify: each kept change and its reason is in Notes, and no held-out scenario was run
- [ ] 6.3 Run A once with `--repeat 3 --decision` on all scenarios, compare with F and R, and copy it to `docs/evals/`, without `raw/`, with a README row. Apply the decision rule, set the `COPILOT_ROUTER` default, and add a decision record to the Copilot README with each rule's result, costs and known misses. **If the rule fails, default to `rules`, say whether the failure is narrow as the plan defines it, and ask the owner before going on.** Verify: scenario hashes match 2.5, and the record cites the run directories

## 7. Screens (D11)

- [ ] 7.1 Run page: current step or question, trail, results, cancel, delete, polling, and advancing while open. Verify: view tests cover every status, and browser tests cover a question by keyboard, a reload while waiting, two tabs, an interrupted step and 390 px
- [ ] 7.2 Fit Check: "Run Copilot", the list of runs, and no trace of either when the switch is off; "Fit Check" marked current on run pages. Verify: browser tests cover the empty state, a short text, returning to a waiting run, and the switch off
- [ ] 7.3 Citation links that return to a run. Verify: `ui.test.ts` covers links from a run and from a recent check, and a browser test follows one and comes back
- [ ] 7.4 Copilot section in Help. Verify: `help.test.ts` covers the switch on and off, and that limits come from the settings
- [ ] 7.5 Root README: what the Copilot does, a diagram, and the evaluation result. Verify: every number matches the decision record, and the router is called an agent only if it is the default

## 8. Integration and release

- [ ] 8.1 Run lint, `npx tsc --noEmit`, all unit suites, `npm run eval:rag`, the offline route evaluation, `npm run test:browser`, `npm run build` and strict validation. Verify: all pass, with results in Notes
- [ ] 8.2 On the production build in demo mode, with synthetic data, walk through four journeys: strong fit; a gap filled by an interview, approval and re-check; a poor fit that the user overrides; and closing the tab mid-step, restarting the server and continuing. Verify: Notes has the command, URL, steps, results, quota counts, tokens, time per step and screenshots, and every citation is from the visitor's workspace
- [ ] 8.3 Add `COPILOT`, `COPILOT_ROUTER`, `DEMO_COPILOT_LIMIT` and, if still missing, `GAP_INTERVIEWER` to `.github/workflows/ci.yml` from GitHub variables, and document them with the rollback in `docs/deploy.md`. With the owner's approval, choose the `COPILOT` default. Verify: with `COPILOT=off` the production build offers no Copilot and refuses to start or advance a run

## Workflow follow-up

- Archive the change as the last commit on the branch, then open the PR.
- After the merge, turn the Copilot on for the owner service first, then for the demo.

## Notes
