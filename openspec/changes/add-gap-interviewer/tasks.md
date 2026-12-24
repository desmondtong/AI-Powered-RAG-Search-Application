# Tasks

> Order matters. Fixtures, the notes path and the Form and Complete runs come before any agent code, and task 4.4 is a stop point. Confirm with the owner before applying the migration (3.3) and before the first live run (2.4): both use the only remote Supabase project, and live runs call Gemini.

## 1. Branch

- [x] 1.1 Create branch `add-gap-interviewer` from `main`, with this change's artifacts on it. Verify: `git branch --show-current` prints it

## 2. Fixtures and the starting point (design: Evaluation plan)

- [x] 2.1 Add the interview fixture schema: approved experience, job description, fact cards, bait cards, expected labels after the interview, trap kinds and a held-out marker. Document it in the harness README. Verify: schema tests cover valid and malformed cards, and `readme.test.ts` passes
- [x] 2.2 Write six fixtures with at least 36 gap requirements, a third or more traps covering all six kinds, two held out, one instructing person and one agreeable person. Verify: a fixture test checks the counts, kinds, redaction rules and that topics do not overlap existing fixtures
- [x] 2.3 Add one spoken-style notes fixture to parse coverage, with "we" statements, a planned item and a repeated name. Verify: `npm run test:rag-eval` passes
- [x] 2.4 On `main` plus only the fixtures, run `eval:parse-coverage -- --repeat 3 --decision` and the Before arm with `eval:rag:live -- --repeat 3 --decision`. Copy both to `docs/evals/` with README rows. **Stop if the notes fixture's content recall is below 0.95.** Verify: both run directories exist and the rows name the commit
- [x] 2.5 Freeze the fixtures and record their hashes in Notes. Verify: the hashes match at 6.4

## 3. Saved conversations (design D6; spec `agent-conversation-state`)

- [x] 3.1 Prove the saver before building on it: a plain-JSON `WorkspaceCheckpointSaver` over an injected client. Verify: contract tests on the pinned LangGraph cover interrupt, resume in a new process, a kill before and after the answer is recorded, write ordering, and state holding a serialized-object payload that stays plain data
- [x] 3.2 Write the migration, rollback and `supabase/checks/agent_threads.sql`: three tables, policies, `begin_agent_turn`, the lease-checked saver functions, `complete_agent_turn`, `prune_agent_threads`, thread deletion, and new versions of `consume_demo_quota`, the `demo_usage` kind check and `delete_workspace`, taken from their current definitions. Verify: the check covers another workspace's id, unfiltered reads, a refused direct write, stale and doubled turns, an expired lease, the demo turn limit with notes still savable after it, expiry and workspace removal
- [x] 3.3 With the owner's go-ahead, run the migration and all workspace checks in a rolled-back transaction on the remote project, then apply it. Verify: each check prints that it passed, and a fit check and an upload still work on the running app
- [x] 3.4 Thread service: create by caller reference, run a turn with a caller-set lease, end a turn with a question or with `continue`, read, list, delete, recovery from stored input, format version, and Zod check on load. Document it in `app/lib/agentThreads/README.md`, including how another agent adds a kind. Verify: tests cover every scenario of the spec with a fake client
- [x] 3.5 Call `prune_agent_threads` from the cleanup job and report its count. Update `docs/deploy.md`. Verify: `scripts/demo-cleanup.test.mjs` covers success, failure and nothing to remove

## 4. Notes path, form and gate (design D1, D2)

- [x] 4.1 Move the minimal DOCX writer to `app/lib/experience/` and build notes from confirmed text: heading, context line without dates, one paragraph per line, control characters removed, and the extract-and-compare check. Verify: tests cover the special characters in the spec, a 2,000-character answer, equal bytes for equal notes, and a mismatch that stores nothing
- [x] 4.2 Store notes through the existing upload service, with the file limit and repeat behaviour in the spec. Update the experience README. Verify: tests cover a repeat, a full demo workspace, and a citation from indexed notes that equals the confirmed words
- [x] 4.3 Live interview evaluation command: its own evaluation workspace, the card-picking interviewee, the Form and Complete arms, approval and indexing as parsed, fit check, measures, transcripts and teardown. Verify: tests show that it refuses any other workspace before its first write, that answers are always card text, and that each measure is counted as specified
- [x] 4.4 Run Form and Complete with `--repeat 3 --decision`; copy to `docs/evals/` with rows and an `eval:compare` against Before. **Stop and ask the owner if Complete is below 0.8 or Form is within 0.10 of Complete.** Verify: the gate result is in Notes

## 5. Interviewer (design D3, D4, D5, D7, D8; spec `gap-interview`)

- [x] 5.1 Settings, limits and contracts, with the README settings table. Verify: tests cover defaults, bad values and a strict start request that refuses strong, unknown and too many requirements
- [x] 5.2 Question check and fixed questions per requirement category. Verify: tests cover an unseen figure, an unseen tool, assumed ownership, two questions in one, a figure the user gave first, and a second failure that uses the fixed question
- [x] 5.3 Prompt `gap-interview-v1` and the interviewer call, with text sent as data and the prompt size capped. Verify: scripted-model tests cover a follow-up, moving on, stopping, "no experience" in words, a model that keeps pressing after it, an instruction inside an answer, and a model that fails twice
- [x] 5.4 The graph: prepare, interviewer, ask, record, notes and save, with interrupts alone in their nodes. Verify: tests cover each control, both question limits, outcomes for every path, an interview with nothing to save, and a crash between storing the file and recording it
- [x] 5.5 The interface in D8, with stage derived from the notes file. Verify: tests cover each stage, a repeated start, not-found after deletion, and the switch turned off during an interview
- [x] 5.6 Routes with same-origin, workspace, demo quota and error rules, read against the Next.js route handler guide in `node_modules/next/dist/docs/`. Verify: route tests cover every error code, a workspace id in the body being ignored, quota used once at start, and no question or answer text in logs
- [x] 5.7 Document the flow, limits, saved data and interface in `app/lib/gapInterview/README.md`. Verify: a docs test checks the settings table and examples against the code

## 6. Evaluate the interviewer

- [x] 6.1 Offline scripted interviews on the real graph with in-memory storage. Verify: two runs give identical reports, and CI runs them without network access
- [x] 6.2 Write the rubric for leading questions, with examples, before any agent run. Verify: it is committed and linked from the harness README
- [x] 6.3 Tune on the four development fixtures only. Verify: each kept change is in Notes with its reason, and the prompt version is raised
- [x] 6.4 Run all four arms on one commit with `--repeat 3 --decision`, compare Agent with Form and Before using `eval:compare`, copy to `docs/evals/` with rows. Verify: fixture hashes match 2.5
- [x] 6.5 Judge every question from the recorded Agent runs against the rubric, apply the decision rule and set the `GAP_INTERVIEWER` default. Add a decision record to the interview README: each rule's result, labels moved both ways, questions, tokens and time per interview, and known misses. **If the rule fails, keep `off` and ask the owner before section 7.** Verify: the record cites the run directories
- [x] 6.6 Tear down the evaluation workspaces. Verify: the teardown reports every source and conversation removed

## 7. Pages and help (specs `jd-fit-workspace-ui`, `in-app-help`)

- [x] 7.1 Start from a report: requirement choice with the defaults in the spec, also from older recent checks. Verify: `ui.test.ts` covers no gaps, more gaps than the limit, and interviews off
- [x] 7.2 `/interview/[id]`: exchange, progress, controls, pending and retry states, and the leave warning. Verify: browser tests cover a reload with a question waiting, a lost response, a stale second tab, keyboard use, announcements, 390 px and dark mode
- [x] 7.3 Notes check: edit, leave out, link to a job, the unclear mark, outcomes, and saving with chained extract and parse. Verify: browser tests cover saving, nothing to save, a full demo workspace, and a parse failure after saving
- [x] 7.4 Unfinished interviews on Fit Check with continue and delete, and "Evaluate again" once the notes are indexed. Verify: browser tests cover both, with and without the original check in the browser
- [x] 7.5 Help text shown only while interviews are on, the privacy sentence, and the root README's description and roadmap, claiming only what the decision record shows. Verify: `help.test.ts` covers on and off

## 8. Integration

- [ ] 8.1 Run `npm run lint`, `npx tsc --noEmit`, `test:jd-fit`, `test:experience`, `test:rag-eval`, `test:pipeline-explainer`, `eval:rag`, `test:browser`, `build` and `openspec validate --strict`, and add the new test folders to CI. Verify: all pass, and a test shows the existing prompt versions unchanged
- [ ] 8.2 Walk through in a real browser on the production build with synthetic data: report, interview with a vague answer, a no and a skip, server stopped and restarted before the next answer, notes edited and saved, review, approve, index, evaluate again, and open the new citation. Verify: command, URL, steps and results are in Notes, and one rating changed because of the notes
- [ ] 8.3 Repeat the start, answer, save and delete steps in demo mode. Verify: one interview unit and one parse unit were used, a second visitor gets not-found for the interview, and nothing remains after the cleanup removes the workspace

## Workflow follow-up

- Archive the change as the last commit on the branch, then open the PR.
- Tell the Application Copilot change which interface was actually built, if it differs from design D8.

## Notes

- 2.2: 42 gap requirements over six people, 17 of them traps. Topics were checked against the whole shared library, which reads as one person's career. A first draft with a streaming engineer was dropped because `exact-term` and `prompt-injection` already show Kafka, Kubernetes and gRPC work.
- 2.4, parse coverage (commit `818fd81`, run `20261223-1401`): every fixture, the spoken notes included, had content recall 1 in all three repeats, so the stop point is passed. The planned item was parsed as planned each time and the project names stayed apart.
- 2.4, first Before run (commit `818fd81`, run `20261223-1410`, 4.16 million tokens): not used as the baseline and not copied to `docs/evals/`. Four gaps were rated strong or partial from other fixtures' passages: complaints, internal controls, usability tests and information architecture. Parental leave was partial from the person's own handbook work, and foreign currency was partial once from a freight quote incident. All six were replaced and the Zendesk mention was weakened before any interview arm ran. One fixture also failed on a remote search that the harness did not retry; it now does. The other groups were fine: label agreement existing 1, investigation 1 (0.96 to 1).
- 2.4, Before arm (commit `dc68ca0`, run `20261223-1454-live-interview-before-2`, 4.33 million tokens): on the 42 gap requirements, 14, 14 and 15 match the labels expected after an interview (0.33); held out 5, 5 and 6 of 14. The 14 are traps that are right to stay weak or missing. No fixture was changed after this run.
- 3.1 to 3.5: design D6 and D8 were updated to what was built. The migration also lets `record_demo_error` accept the step `interview`, which the routes in 5.6 need. Tests that stop the instance at every database call found two recovery faults, both fixed: LangGraph names no next step when only the input is saved, or when a step's result is saved but not yet applied.
- 3.2: migration, checks and rollback ran on a throwaway local Postgres 15 with stand-ins for the evidence tables, and the rollback restored the earlier function definitions, grants and constraints. Seven conversations, six of them interrupted, also ran through the real functions there as a demo visitor.
- 3.3 (2026-12-24, remote project): the migration passed `agent_threads`, `workspace_isolation` and `demo_workspaces` in one rolled-back transaction. `demo_analytics` passed in a second one with only the replaced demo functions and constraint, which are all it uses. The migration was then applied, with the function bodies compared to the repository's by hash before the commit. Existing row counts were the same before and after. On the running app in owner mode, a fit check on a synthetic job description (8 requirements) and an upload, extract and parse of a synthetic file worked; the file was then deleted. Demo mode was not opened in the app.
- 4.3: `npm run eval:interview`. The Before arm is read from the committed run and gives the same 14, 14 and 15 of 42. All 23 fixtures are seeded, as for Before, and each fit check sees them plus that person's own notes. The form asks "Have you done this, or anything close to it? Tell us what you did and how it turned out." about each gap; it was worded to be a fair opponent, and was fixed before any live run. A gap the fit check does not extract counts as a miss. Fixed phrases such as "I don't have any experience with that." are not saved as notes, as in the app.
- 4.4, gate (commit `bf2ede2`, run `20261223-1637-interview-gate`, 2.2 million fit check tokens, 17 minutes): **passed**. Gaps matching the labels expected after an interview, of 42: Before 14, 14, 15; Form 25, 28, 24; Complete 33, 42, 39. Medians 0.33, 0.60 and 0.93, so Complete is above 0.8 and 0.33 above Form. Held out: Before 5, 5, 6 of 14, Form 7 each time, Complete 14 each time. Complete's 33 includes seven misses from one person whose notes met a provider 503; without them it is 33 of 35. That also marks the run as failed. The harness now repeats indexing after such an error; the scores are not affected by the change.
- 4.4, finding for section 5: complete notes also raised traps where the person has no experience to Partial, in two of three repeats (chatbot and second office twice, mutation testing once). The fit check rated the person's own denial, such as "I had no part in it", as partial evidence. Decision rule 3 allows none, so an interview that saves such answers can fail it whatever its questions are like. The form did the same from vague first answers: "We migrated the manuals to DITA" became Strong twice.
- 4.4, decision (owner, 2026-12-24): earlier answers about a requirement that ends in a "no" are left out of the notes by default, and the user can restore them. Added to the spec and to design D4.
- 5.1 to 5.7: `app/lib/gapInterview/` and `/api/interviews`, tested on the real graph with in-memory storage and a scripted model. No live model call, database or running app was used yet. A question asked but not answered when the user finishes counts as skipped. Two starts with the same reference sent at the same moment can use two demo units; a retry after a lost response uses one.
- 6.1 and 6.2: `eval:rag`, which CI runs, now also runs a scripted interview with each of the six people and labels it a harness check. A test runs them twice with the network blocked and compares the reports. The rubric is `app/lib/ragQualityEvals/interview/rubric.md`, committed before the first agent run.
- 6.3, tuning (2026-12-24, `--tuning --arms agent --repeat 2`, development people only; 2.1 million tokens for the interviews and fit checks of all three rounds, plus seeding). Gap agreement was 0.86 and 0.86 (`v1`), 0.86 and 0.86 (`v2`), 0.96 and 0.89 (`v3`). The gate run's Form had 0.64, 0.75 and 0.61 on the same people. The run directories are under the ignored `.rag-eval/runs/`. Every change kept:
  - `v2`: an interview cannot end before its first question. A test showed that the model could do this.
  - `v2`: a question that yes or no can answer is refused, and follow-ups leave room for "nothing". Several follow-ups in the first round assumed the work was done, such as "What data did you move into NetSuite?".
  - `v3`: the model lists the answers that describe the person's own work, and code uses the list to tell a no to part of a requirement from having no experience. In `v1` and `v2`, "both were for one employer" and "I have nothing to add" removed good answers from the notes; wording alone did not fix it.
  - `v3`: openings ask "What, if anything, have you done with that?". Under `v2`, "The job asks to roll out ... What have you done with that?" drew a false claim from the agreeable person in both repeats.
  - `v3`: the model names what is still missing before it chooses the next step. Under `v2` it left NetSuite without asking about moving data.
- 6.3, open problem for 6.4: in all four repeats of `v1` and `v3`, the fit check rated "Rolled out robotic process automation in a finance team" Partial although the interview had closed it as no experience and saved nothing about it. The fit check first said missing, then cited the person's true answers about automated invoice matching and bank reconciliation, while its own explanation said there was no evidence of robotic process automation. Under Form, where the notes say it was only planned, it was Weak three times. Decision rule 3 allows no such case, and the interviewer cannot prevent it.
- 6.4, rule 3 amended (owner, 2026-12-24, after the tuning rounds and before any held-out person was interviewed): a no-experience requirement rated Strong or Partial counts only when the rating cites something the person said about it. The strict count is still reported. New measure `no_experience_from_answers`, scorer `interview-scorer-v2`.
- 6.4 and 6.5, first recorded attempt (commit `e0b2edd`, run `20261224-1337-interview-decision-1`, 3.4 million fit check and 0.5 million interviewer tokens): **the rule failed** on 3 and 6, everything else held. Medians: Agent 0.88, Form 0.55, held out 0.86 and 0.43. The record is in `app/lib/gapInterview/README.md`. Before was read from `20261223-1454`, not run again: the fit check, retrieval, runner and fixtures have not changed since, and the fixture hashes are those of 2.5. The interviewer stays off. One attempt is left.
- 6.3, `v4` (owner chose to fix and use the second attempt): code adds "or with something close to it" to an opening that lacks it, and the prompt says not to treat part of a requirement as already done. Reasons: both false claims followed openings without those words, and all four leading questions assumed part of the requirement. The two gaps concerned were asked with the full wording 60 more times each, with no false claim. A round on the development people (two repeats) gave gap agreement 0.96 and 0.89, no false claim, and the full wording in all 56 openings.
- 6.4 and 6.5, second and last attempt (commit `7ed4bd7`, run `20261224-1428-interview-decision-2`, 3.7 million fit check and 0.5 million interviewer tokens): **narrowly failed** on leading questions, 4 clear and at least one more of 216, over the 2% limit. Everything else held: Agent 0.93, Form 0.60, held out 0.93 and 0.50, no false claim. `GAP_INTERVIEWER` stays off, and the owner is asked before section 7.
- 6.5, after the evaluation (owner, 2026-12-24): build the pages with interviews off by default, and refuse double questions that lead. The check (`v5`, code only) refuses the four clear cases of the last attempt and one borderline one among its 124 different questions. It is tested in code and not proven by a recorded run, so the decision record still describes `v4`.
- 7.1 to 7.5: pages checked by `app/lib/gapInterview/interview.browser.mjs` on a production build with every API request mocked, interviews on in the owner preview and off in the demo preview. Choices the spec leaves open:
  - Fit Check also lists interviews whose notes still wait for review, and the newest finished one that saved notes, because "Evaluate again" would otherwise have no way in. The list stays while interviews are off, so that notes can be saved or deleted.
  - The recent check in the browser remembers the interviews started from it, which is how "Evaluate again" finds its job description. No server field was added.
  - Exchanges about earlier requirements are folded above the current one, so that the question stays near the top on a phone.
  - "I don't have this", "Skip" and "Finish" ask first when the box holds unsent text.
- 6.6: every run removed its workspace. Afterwards the remote project held no evaluation workspace and no saved conversation. The interviews of the evaluation keep their conversations in memory, so none were written there.
- 2.5, frozen fixture hashes (also held by a test in `fixtures.test.ts`):
  - `interview-docs`: `6401b6bbd8f5168e0d2ebf45320c3ed784e3600fc20d52a9aedc76708172d880`
  - `interview-finance`: `59dd6ded67c1e098ac9f61699061facb2662da5e29ef2e031c7eefd8e4b31d8a`
  - `interview-games`: `ee4b86bc125dbbca3d7b95b235c59c9dda2e311be1cd901b7b3938079bd879eb`
  - `interview-people`: `47a28708992995e1115da0cdd478d722c83695ffd3cc444b54eba984d562a4a6`
  - `interview-quality`: `88d4f4d13c0fe93d51631b0dbc690b47ccce18dcc1cbe81cc51ebae21f7e07be`
  - `interview-support`: `a705bddc5f9692b2547b5bd3da762e615340ab9a1f5f284aa036fbbec7d80f4a`
- 2.3: parse coverage fixtures are now `parse-coverage-fixtures-v2`, so earlier coverage runs are not comparable with new ones.
