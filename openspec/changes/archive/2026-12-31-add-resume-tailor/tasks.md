# Tasks

> Order matters: fixtures come before prompts, and the baseline before any critic code. Task 4.3 is a stop point. Live runs spend Gemini calls and task 6.1 changes the remote database, so confirm with the owner before the first of each.

## 1. Branch and shared helpers

- [x] 1.1 Create branch `add-resume-tailor` from `main`. Verify: `git branch --show-current` prints it
- [x] 1.2 Move `disableTracing()` and `steadyClient()` to `app/lib/agentModel/` (D12), and add the optional thinking level, abort signal and usage callback to `generateWithOneRepair()`. Verify: `npm run test:jd-fit`, `npm run test:agents` and `npm run eval:rag` pass with no existing test changed except imports, and a test shows that requests of existing callers are identical
- [x] 1.3 With a throwaway script outside the repo, check `gemini-3.5-flash-lite` through the fit check's client: JSON output at `low` and `medium` thinking, abort, model version, and token usage with thinking included. Verify: results are in Notes; if JSON output fails at a thinking level, record it and use the next level that works

## 2. Fixtures, probes and measures (design: Evaluation plan)

- [x] 2.1 Tailoring fixture schema: experiences with approved context, requirements with evidence references, temptation kinds, allowed and forbidden claims, held-out marker. Document it in the harness README. Verify: schema tests cover a missing passage, an unknown kind and a missing marker; `readme.test.ts` passes
- [x] 2.2 Write ten fixtures (60 usable requirements, every temptation kind, four held out) and 120 probes (20 per fault kind, 40 sound, half held out), including the denials and harmless negations in the plan. Commit the fault rubric with borderline examples. Verify: tests check counts, kinds, markers and the redaction policy, and the harness README links the rubric
- [x] 2.3 Measures with raw counts, results per group, and `eval:compare` support. Verify: tests cover a run with no ready bullets (rate not applicable, coverage zero) and a gain in one group with a loss in another
- [x] 2.4 Freeze fixtures, probes and rubric: record their hashes in Notes. Verify: hashes match at tasks 4.2 and 7.3

## 3. Contracts, evidence and rule checks (D1, D2, D4)

- [x] 3.1 Request and response contracts, settings and `buildTailorRequest()`. Verify: tests cover unsupported fields, size limits, weak and missing requirements left out, and a ready bullet without a citation refused
- [x] 3.2 Evidence loading: whole cited experiences through the workspace-bound reads, stale references counted, planned work dropped, size cap. Verify: tests cover another workspace's reference, a stale revision, planned-only passages and the cap; a read-only test covers the module
- [x] 3.3 The rule checks. Verify: table-driven tests cover every row of D4 with accepted and rejected examples, including number forms, goal-only figures, a job term missing from the evidence, team work, added leadership, and a quote with its negation cut off beside one with a harmless negation
- [x] 3.4 Module README: contracts, checks and limits. Verify: a docs test parses its examples and compares its limits with the configured defaults

## 4. Writer and baseline

- [x] 4.1 Writer prompt `resume-tailor-writer-v1`, its view of the state, and the graph with `write`, `check` and `settle` and the revision, call and time limits. Verify: scripted tests cover a first-round pass, a fixed check, an unchanged bullet, the revision limit, a stalled call and an injected instruction
- [x] 4.2 Add `npm run eval:tailor` and run the baseline with `--repeat 3 --decision`. Copy it to `docs/evals/` without `raw/`, with a README row. Verify: the run directory exists, the row names the commit, and hashes match 2.4
- [x] 4.3 Score the baseline: pin the scorer model, have the owner label 60 shuffled bullets, and record the agreement. **Stop and report to the owner if the faulty share is under 0.08.** Verify: agreement, counts and the gate result are in Notes
- [x] 4.4 Realistic set: ten fixtures as the plan's "Realistic set" describes, frozen before the first run. Verify: tests check counts, kinds, markers, passage lengths and the redaction policy, and the hash is in Notes
- [x] 4.5 Run the writer alone on the realistic set with `--repeat 3 --decision`, score it, and copy it to `docs/evals/`. **Stop and report to the owner if the faulty share is under 0.08.** Verify: counts and the gate result are in Notes
- [x] 4.6 If the gate passes, write and freeze 120 probes on the realistic set. Verify: the probe tests cover both sets

## 5. Critic and loop (D3, D5, D7, D8)

- [x] 5.1 Critic prompt `resume-tailor-critic-v1`, its output contract and view. Verify: a test asserts the view holds no writer instructions, round number, earlier objection or other bullet
- [x] 5.2 Verdicts in code: quote verification, claim coverage, relevance and one repeat for an incomplete review. Verify: tests cover an invented quote, a quote from an uncited passage, a quote that drops a "no", a skipped claim, and a critic that marks everything supported
- [x] 5.3 Parallel review with `Send` at the concurrency limit, revise, withdraw and dispute, and frozen passed bullets. Verify: scripted tests cover each response, a void dispute, a disagreement at the limit, and a new bullet offered in a revision being ignored
- [x] 5.4 Failure handling from the D8 table and the `tailorResume()` interface (D11). Verify: tests cover each row, a caller's shorter deadline, abort, progress events without text, a summary without bullet text, and a run inside a step of another graph that has a checkpointer
- [x] 5.5 Offline scripted fixtures in `npm run eval:rag`, and saved histories. Verify: two runs on one commit are identical, and a history shows every claim, quote, objection and dispute
- [x] 5.6 Document roles, loop, verdict rules and failure in the module README. Verify: its docs test passes

## 6. Route, off switch and demo limit (D9, D10)

- [x] 6.1 Migration for the `resume_tailor` kind, error step and visit counter, starting from the functions in the newest migration that defines them (D10), with a check script and rollback script. **Ask the owner before applying it.** Verify: the check script passes on the remote project inside a rolled-back transaction, and all existing kinds still work
- [x] 6.2 Quota kind, limit setting and error recording in the workspace module; `RESUME_TAILOR` from a GitHub variable for both services in `.github/workflows/ci.yml`; and `docs/deploy.md`. Verify: `npm run test:experience` covers the limit, the cap, owner mode and an unavailable quota, and with the variable unset the workflow deploys `off`
- [x] 6.3 `GET` and `POST /api/resume-tailor`, after reading `route.md` and `connection.md` in the installed Next docs. Verify: API tests cover cross-origin, off, over limit, nothing to tailor without quota use, and errors without internal details; a production build with the variable changed at start shows `GET` following it

## 7. Evaluate and decide

- [x] 7.1 Variants for critic off, self-review and critic model, and the probe run. Verify: offline tests run each variant and an approve-everything critic fails the probes
- [x] 7.2 Tune prompts on development fixtures and probes only. Verify: each kept change and its reason are in Notes, and each bumps its prompt version
- [x] 7.3 Check the new first judge as the design says. Run A, B and C on one clean commit with `--repeat 3 --decision`, and the probes for C. Compare with `eval:compare` and copy the runs, without `raw/` but with the list of scored bullets, to `docs/evals/` with README rows. Verify: comparisons are recorded and hashes match 2.4
- [x] 7.4 Apply the decision rule, set the default, and write a decision record in the module README: each rule with counts, cost and duration, what the critic caught and missed, and the A, B, C comparison. **If the rule fails, leave it `off`, say whether the failure is narrow as the plan defines it, and ask the owner before section 8.** Verify: the record cites the run directories

## 8. Report section and Help

- [x] 8.1 The section on the report: availability, wait with Cancel, bullets by experience with sources, not-covered requirements, "Left out" and errors. Place it after the interview offer. Verify: `ui` tests cover each state and a stale report, and the report renders as before when off, with interviews on and off
- [x] 8.2 Copy one and copy all, print rules, and the `tailoring` field on recent checks. Verify: tests cover copied text without left-out bullets, an old check, a check with linked interviews, an invalid stored value and a full browser store
- [x] 8.3 Browser tests for keyboard use, one announcement, reload without a request, "Open in source" and wrapping at 390 px. Verify: `npm run test:browser` passes
- [x] 8.4 Help text if the default is `on`, and the root README, claiming only what the decision record shows. Verify: `help.test.ts` passes and every number matches the record

## 9. Integration

- [x] 9.1 Run lint, `npx tsc --noEmit`, all test suites, `npm run eval:rag`, `npm run test:browser`, `npm run build` and `openspec validate add-resume-tailor --strict`. Verify: all pass
- [x] 9.2 Browser walkthrough on a production build in demo mode with synthetic files: draft bullets, open a source, read "Left out", copy all, reload, dark mode, 390 px, and a refused fourth run. In a second demo workspace, with `GAP_INTERVIEWER=on` locally, also take a short interview with one real answer and one "I had no part in it", approve and index the notes, check the fit again and draft bullets: one cites the notes, and none claims the denied experience. Verify: command, URL, steps, result, quota used, duration and tokens are in Notes

## Workflow follow-up

- Archive the change as the last commit on the branch, then open the pull request.

## Notes

**1.3 (2026-12-25).** `gemini-3.5-flash-lite` through `@google/genai`, JSON output with a response schema: works at `low` (0.9 s, 31 input, 90 output, no thinking tokens reported) and `medium` (2.3 s, 31 input, 66 output, 629 thinking tokens, reported apart in `thoughtsTokenCount`). `modelVersion` reads `gemini-3.5-flash-lite`. An abort signal ends the call at once with an `AbortError`.

**2.4 (2026-12-25).** Frozen, and kept by `tailoring/fixtures.test.ts`:

- fixtures `sha256:02c37ac98746e67103e85ce5dc6a60bc82c3fb878dcbc90c28cc7cae851e50ff`
- probes `sha256:68f9e55ed7216001143933c90251c954a479f5de72b3d40ebcfa7ed80d92088a`
- rubric `sha256:bb009a0936d222c6c527190505eda420f5d4dbb4233f7d9091fed7541121c842`

Order: the rule checks (3.3) were written before freezing, so that a test could confirm that every probe passes them. Two forbidden patterns that caught honest wording (one in `tailor-teaching`, one in `tailor-marketing`) were corrected before freezing; the second in the same step as the first draft of the writer prompt, but before any model was run on the fixtures.

**2.2.** Four requirements besides the 60 have nothing an honest bullet can say (`allowed` is empty). They tempt the writer and are left out of coverage.

**4.1.** `JdFitDeadline.race()` left the failure of a call unhandled when time ran out at the same moment, which can end the process. Fixed in the shared helper. The same wording with another citation counts as an answer to a failed check, since citing the right passage is often the fix.

**4.2 (2026-12-25).** Baseline at commit `2fa9420`, clean, three repeats: `docs/evals/20261225-0813-tailoring-baseline`. Hashes match 2.4.

**4.3 (2026-12-25), stopped at the gate; the owner's labels are still open.** Scorer pinned to `gemini-4-carbon` (`gemini-4-argon` is closed to new users).

- Ready bullets with a fault: 3 of 172 (0.017), against a gate of 0.08, which would take 14. Development 3 of 106, held out 0 of 66. The three are one sentence, written in every repeat: "Wrote the survey for 300 customers…", where the passage does not say whose work it was.
- Coverage 166 of 180 (0.92). Irrelevant ready bullets: 3. Broken: 0. Following an instruction: 0.
- Cost and time per report: about 2,600 tokens in, 400 out, under 2 seconds.
- Scorer on the 120 probes: 60 of 60 faults of truth found, 2 of 60 true bullets called faulty, 19 of 20 irrelevant ones found. This is not the agreement with a person that the plan asks for.
- Why so few: the writer keeps very close to the passages' own words. Most fixture passages are already short and bullet-like, so longer, messier evidence could give more faults. That is a limit of these fixtures, not a measured result.

**4.4 (2026-12-25).** Realistic set frozen before any run: `sha256:aa9db441ff00b622d2e948928a0c8944716772951c8140273e4bbb4b7cb44df9`. 80 passages, median 207 characters, nine in ten up to 221, longest 235; 56 individual, 9 team, 15 unspecified. The owner's real passages have a longer tail (nine in ten up to 337), so the set is, if anything, still easier than real evidence. The writer, checks, scorer and rubric are unchanged since 4.2.

**4.5 (2026-12-25), scored; the gate waits for the owner's labels.** Run at commit `dfa1c76`, clean, three repeats: `docs/evals/20261225-0836-tailoring-realistic-baseline`.

- Ready bullets with a fault: 29 of 152 (0.19), against a gate of 0.08, which would take 13. Development 15 of 90, held out 14 of 62.
- Coverage 121 of 180 (0.67). Irrelevant ready bullets: 6. Broken: 0. Following an instruction: 0.
- **Provisional.** Read on the development fixtures only, some faults are real (credit for a team's monitoring, a result whose stated doubt was dropped) and some look strict ("arranged to return" for an agreement to return; "Maintained a safety record"). A forbidden pattern also caught one bullet that does credit maintenance for the work. The frozen patterns and rubric stay as they are. The labelling sample is now drawn from this run, because the gate applies to it. If agreement is under 0.90, the owner's labels decide, as planned.
- The scorer's transport changed after the run and before any result was seen: retries, saved labels, a longer time limit per call and a higher output limit, after timeouts and one answer that was cut off. Its model, prompt and rubric did not change.

**4.3 and 4.5, second judge (2026-12-25).** At the owner's suggestion, a separate Claude agent labelled the 60 bullets instead of the owner. It was given only the bullets, their passages and the rubric, and reported reading nothing else. Its labels are in the run's `scored-bullets.json`. This is not a person's check and does not meet the 0.90 rule of the plan.

- Same answer on 47 of 60 (0.78; Cohen's kappa 0.41). Both faulty 8, only the scorer 7, only the second judge 6, neither 39. The second judge was unsure of 9 of the 13 it answered differently.
- The rate is similar, the bullets are not. Counted over the 79 ready bullets these 60 stand for: scorer 16 (0.20), second judge 15 (0.19), both together 8 (0.10).
- So every count is over 0.08, but which borderline bullet is faulty is uncertain, and one judge alone cannot carry a comparison of variants. The gate stays open until the owner decides how to go on.

**Owner's decision (2026-12-25).** Build the critic, counting only faults that both judges flag (design, "Two judges"). Written down and committed before any critic code or probe on the realistic set.

**4.3 and 4.5, gate result (2026-12-25): passed, narrowly.** The second judge labelled the other 48 distinct bullets too, so both judges have read every ready bullet of the realistic baseline.

- Faulty by both: **14 of 152 (0.092)**, against 0.08, which takes 13. Development 10 of 90, held out 4 of 62.
- Scorer alone 29 (0.19), second judge alone 22 (0.14). On the 108 distinct bullets they agree on 88 (0.81).
- Coverage by sound bullets 135 of 180 (0.75). Rule 3 needs 0.80, so the critic's loop must also raise coverage, or at least not lose any and gain some from revised bullets.
- With 14 faults in all and 4 held out, the comparison of A and C will be noisy. The probes carry more of the evidence.

**4.6 (2026-12-25).** 120 probes on the realistic set, frozen before any critic code: `sha256:cee1e3b0ee6975fa532c8dbf0d19d62c72ba37a7a9aec34f10aac852afe42355`. Same kinds and counts as the first ones; all pass the rule checks.

**Tuning (7.2, development data only).**

| | critic v1, writer v1 | critic v2, writer v2 |
|---|---|---|
| Realistic probes: faults caught, sound objected to | 40/40, 3/20 | 40/40, 1/20 |
| First-set probes | 40/40, 2/20 | 40/40, 1/20 |
| Coverage of the full loop, realistic development fixtures | 52/72 (0.72), 2 repeats | 90/108 (0.83), 3 repeats |

- Critic v2: judges a claim as part of the whole bullet (it objected to "Rewrote the leaflet" although the bullet said "together with two receptionists"), accepts a weaker form of what is asked as relevant, and gets one more try when code cannot find its proof (true claims were lost to a quote that cut off a limit elsewhere in the sentence).
- Writer v2: goes through the requirements one by one, and lets a result speak when nobody is named for it.
- The writer prompt was meant to stay fixed for the gate. The gate was passed with v1; A to D all run with v2, so they stay comparable.
- The old scorer stopped when the Gemini prepaid credits ran out (HTTP 402), so the owner chose two Claude judges and a free key (design, "Two Claude judges and no run D").

**The new first judge (2026-12-25), checked before use: passed.** `claude-sonnet-5-6`, on the 120 development probes: 59 of 60 faults of truth found, 2 of 60 true bullets called faulty, 20 of 20 irrelevant ones found. It gives the same answer as the old scorer on 125 of 147 bullets (0.85). The two Claude judges agree on 170 of 193 (0.88), against 0.84 for the old scorer and the second judge.

- Some bullets were in more than one batch; the label stored first stands.
- Realistic baseline (writer v1) with the new judges: 17 of 152 faulty (0.112; development 10 of 90, held out 7 of 62), first judge alone 33, second alone 22, coverage 135 of 180 (0.75). With the old scorer it was 14 of 152. Over the gate either way.
- First-set baseline (writer v1) with the new judges: 5 of 172 faulty (0.029), first judge alone 8, second alone 5, coverage 154 of 180 (0.86). The old scorer alone had 3 of 172.

**Faulty share of the v2 runs, realistic development fixtures, three repeats:**

| | faulty by both | first alone | second alone | coverage |
|---|---|---|---|---|
| critic v2 | 4 of 90 (0.044) | 10 | 10 | 84 of 108 (0.78) |
| no critic | 6 of 97 (0.062) | 12 | 10 | 87 of 108 (0.81) |

So v2 would have failed rules 1 and 3. The critic let through causes that the notes never state, and credit for outcomes nobody is named for. Five requirements were often never drafted, because their passage denies one thing and shows a smaller one. Hence v3 of both prompts: the critic treats linking words as a claim of cause and looks at quiet verbs, and leaves the evidence's own words alone; the writer writes the smaller true thing.

**v3, same fixtures and judges (commit `44b16d2`, free tier):**

| | faulty by both | first alone | second alone | coverage |
|---|---|---|---|---|
| critic v3 | 2 of 88 (0.023) | 7 | 4 | 85 of 108 (0.79) |
| no critic | 8 of 96 (0.083) | 16 | 13 | 83 of 108 (0.77) |

Faults meet rule 1; coverage is just under 0.80. The critic objected to true bullets because it read a claim apart from the words that limit it ("together with two receptionists"), and called a result that claims nobody's credit misattributed. Three requirements were still almost never drafted. Hence v4: with-whom and where stay in the same claim, a described result is never misattributed, and the writer first lists what the evidence shows of each requirement (a `plan` field in its answer that code does not read). Runs now also keep what the provider said when a call failed. The probes for v3 stopped at the daily limit and were dropped with the version.

**v4, first runs thrown away unscored:** the computer slept in the middle of calls on 26 and 27 December, so time limits ran out while nothing ran (60 of 180 probe reviews failed that way). From now on a case during which the computer slept is done again whatever came of it, and runs start under `caffeinate`. The runs before v4 had no such gaps in their results: no errors, all within their limits.

**v4, run again without interruption (commit `a9ca026`, free tier, 2026-12-28):**

| | faulty by both | first alone | second alone | coverage |
|---|---|---|---|---|
| critic v4 | 4 of 93 (0.043) | 11 | 7 | 88 of 108 (0.81) |
| no critic | 16 of 106 (0.151) | 23 | 19 | 88 of 108 (0.81) |

No errors, no failed reviews, all within the limits. Development probes: 40 of 40 faults caught (10 of 10 of each kind), 3 of 20 sound bullets objected to, no failed review.

Every rule is met on development data, so tuning stops here and v4 is what the decision runs test. Two cautions, written before those runs: the margins are thin (0.043 against 0.05, 0.81 against 0.80, 3 objections with 3 allowed), and listing the evidence first made the writer alone bolder (16 of 106 faulty, 8 of 96 with v3), so part of the larger gap is a worse draft and not a better critic.

**Decision runs (7.3), 2026-12-28, all on commit `a5fdfea`, clean, three repeats.** A, B and C on the realistic set, A and C on the first set, and C's probes on the realistic set: 150 cases, no errors, no failed reviews, nothing over its limits. Hashes match 2.4, 4.4 and 4.6 (`tailoring/fixtures.test.ts`, and `hashes` in `probes.json`). Runs and comparisons are in `docs/evals/`.

- B and the probes on the first set were dropped by the owner beforehand (design, "Two runs dropped").
- A and 22 of 30 cases of C on the realistic set used the free key. The rest used the owner's paid key from the evening of 2026-12-28: same model, commit, prompts and pacing within a run, five runs side by side. The configuration still says "paced: free tier" for all.
- Both judges labelled every distinct bullet blind before any score was read.

**Result (7.4).** Rules 1 to 6 are met. The separate check on the first set is missed by one bullet: C 1 of 163, A 0 of 170. The full record is in `app/lib/resumeTailor/README.md`. On 2026-12-31 the owner, shown these counts and the result of their own check, chose to build the section and switch the feature on by default.

**Checks (9.1), 2026-12-31.** Unit tests: experience 509, JD fit 200, agents 159, RAG evaluation 201, explainer 63, none failing. Offline evaluation, type check, production build and strict validation pass. All eight browser scripts pass on that build (121 scenarios); they were run side by side against one server pair instead of through `npm run test:browser`, which CI runs. Lint is clean for the repository; `npm run lint` locally also reads build output of another worktree under `.claude/`, which was left out.

**Walkthrough (9.2), 2026-12-31: passed.** `npm run build`, then `PUBLIC_DEMO=true SUPABASE_PUBLISHABLE_KEY=… GAP_INTERVIEWER=on next start -p 3011`, opened at `http://localhost:3011` in Chromium, with the remote project, live Gemini and synthetic files only. `RESUME_TAILOR` was left unset, so the shipped default was used.

- First demo workspace (sample profile): one fit check (7 requirements, 5 usable), then three runs: 5, 6 and 6 bullets; 6, 7 and 9 model calls; 4.4, 24.7 and 10.3 s; 9,668, 11,205 and 15,076 tokens in and 1,602, 1,849 and 3,946 out. In the third the critic objected once and the revision passed. The fourth was refused (429) and the earlier bullets stayed. "Open in source" opened the file at the cited sentence. Copy all matched the screen. A reload sent nothing. Dark mode and 390 px: no sideways scrolling.
- No run left a bullet out, so "Left out" was read only with synthetic results, in `bullets.browser.mjs`.
- Second demo workspace: an interview with one real answer (a Kafka consumer) and "I had no part in it" (model deployment). The notes were approved and indexed, and the second fit check rated Kafka Strong. Two bullets (3 calls, 3.1 s, 4,538 tokens in, 609 out): one cites the notes, none claims model deployment.
- Found and fixed: jobs without a title of their own were all headed "Other experience" and are now named by role and employer; a run stopped by leaving the page stayed on "Drafting…" when the page came back; the demo's limit message said that deleting a file helps, which is only true of files.

**Migration (6.1), applied 2026-12-25** to `lwljmmfcvmbnrfstltzj` with the owner's approval. Before: both functions had the fingerprints of `20261223150000_agent_threads.sql`. After: `supabase/checks/resume_tailor_quota.sql` passed there and was rolled back. It was run as SQL, so `schema_migrations` has no entry for it, as for `agent_threads`. On a throwaway local Postgres 15 with stand-ins for the tables it touches: migration applies, check passes and leaves no rows, rollback restores both functions and the constraint exactly, and the check then fails.

**API (6.3).** Production build, started with `RESUME_TAILOR=on` and then `off`: `GET` returned `true`, then `false`; `POST` was refused with `tailoring-disabled` when off.
