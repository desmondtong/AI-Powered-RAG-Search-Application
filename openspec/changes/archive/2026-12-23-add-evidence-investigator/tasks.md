# Tasks

> Order matters: fixtures and the baseline come before any agent code, and task 2.4 is a stop point. Live runs call Gemini and seed the remote Supabase project's `eval` workspace, so confirm with the owner before the first one.

## 1. Branch

- [x] 1.1 Create branch `add-evidence-investigator` from `main`. Verify: `git branch --show-current` prints it

## 2. Fixtures, measures and baseline (design: Evaluation plan)

- [x] 2.1 Extend the fixture schema with the condition kinds (same-work, count, most-recent), a control and trap marker, and a held-out marker; bump its version. Update the harness README. Verify: `fixtureSchema.test.ts` covers valid and malformed markers and `readme.test.ts` passes
- [x] 2.2 Write at least four investigation fixtures (24 or more requirements, a third or more traps, two fixtures held out). Verify: `fixtures.test.ts` checks the counts, kinds and markers, and `npm run eval:rag` passes
- [x] 2.3 Report label agreement per fixture group, and model calls, tokens and duration per report, in reports and `eval:compare`. Verify: `metrics.test.ts` and `compare.test.ts` cover a gain in one group with a regression in another
- [x] 2.4 Seed the corpus, then run `eval:rag:live -- --repeat 3 --decision` normally and with `--ceiling`; copy both runs to `docs/evals/` with README rows. **Stop and report to the owner if median label agreement on the investigation fixtures is above 0.85.** Verify: both run directories exist, the rows name the commit, and the gate result is written in Notes below
- [x] 2.5 Freeze the fixtures: record their content hashes in Notes. Verify: the hashes match at task 6.3

## 3. Dependencies and model check (D4, D8)

- [x] 3.1 Add `@langchain/langgraph`, `@langchain/core` and `@langchain/google` at exact versions. With a throwaway script outside the repo, check `ChatGoogle` with `gemini-3.5-flash-lite`: a multi-turn tool call, forced tool choice, abort, reported model version and token usage. Verify: results are in Notes; if any fails, switch to the D4 fallback before section 5
- [x] 3.2 Check the packages in the production image. CI builds the image, starts it and calls `/api/jd-fit` with an empty job description: the route loads LangGraph and LangChain before it can answer 400. Verify: the step passes against a local production server, and in CI on the PR

## 4. Candidate L: linked conditions (D2)

- [x] 4.1 Requirement prompt `jd-fit-requirements-v3` with `linked_conditions`, defaulting to false when a stored report lacks it. Update the JD-fit README contract. Verify: `requirements.test.ts` covers linked, count, most-recent and plain-list requirements; `recentChecks.test.ts` opens a report stored without the field; `docs.test.ts` passes
- [x] 4.2 Run L like the baseline, compare with `eval:compare`, copy to `docs/evals/` with a README row. Verify: the comparison is recorded, and any regression on existing fixtures is fixed before continuing

## 5. Investigator (D1, D3, D5 to D8)

- [x] 5.1 Settings, `investigations` and the diagnostics group in `config.ts` and `contracts.ts`, with defaults for stored reports, and the README settings table. Verify: `contracts.test.ts` covers old and new reports and rejects passage text in the trail
- [x] 5.2 Selection: doubtful and linked rules, required first, cap and skipped count. Verify: tests cover every scenario under "Doubtful requirements are investigated" and "Investigation order and cap"
- [x] 5.3 The four read-only tools over the injected workspace reads, with strict arguments, shown-label checks, result caps and errors returned as results. Verify: tool tests cover a supplied workspace id, an unseen label, truncation and a failed read; `readOnly.test.ts` covers the module
- [x] 5.4 The graph and prompt `jd-fit-investigation-v1`: agent, tools and validate nodes, last-turn submit, rejection limit and trail. Verify: scripted-model tests cover a dependent second lookup, early stop, an unseen citation, exhausted rejections, exhausted turns, a reply without a tool call and an injected instruction
- [x] 5.5 Wire it into `evaluateJobDescription()`: concurrency, time limits, abort, merge, shared handles, citation labels, gaps recomputed. Verify: `endToEnd.test.ts` covers raised, lowered and confirmed labels, one provider failure among three, too little time left, a no-evidence report, and `off` making no investigator call
- [x] 5.6 Build the model client with tracing off. Verify: a test sets the LangSmith variables and observes no request to it
- [x] 5.7 Document the investigation step, tools, limits and trail in the JD-fit README. Verify: `docs.test.ts` passes

## 6. Evaluate the investigator

- [x] 6.1 Offline scripted investigations, the investigation measures, and saved histories in run directories. Verify: `runner.test.ts` shows two identical offline runs, and `metrics.test.ts` covers changes toward and away from the expected label
- [x] 6.2 Tune the prompt and limits on the development fixtures only, without running the held-out ones. Verify: each kept change is listed in Notes with its reason
- [x] 6.3 Run candidate I like the baseline over all fixtures, compare with the baseline and L, copy to `docs/evals/` with a README row. Verify: the comparisons are recorded and the fixture hashes match 2.5
- [x] 6.4 Apply the decision rule and set the `JD_FIT_INVESTIGATOR` default. Add a decision record to the JD-fit README: each rule's result, labels raised and lowered, cost and duration, ceiling reading, and known misses. **If the rule fails, default to `off` and ask the owner before section 7.** Verify: the record cites the run directories and `docs.test.ts` passes
- [x] 6.6 Second and last attempt (owner approved): fix the faults the first run showed, then run L2 and I2 on one commit and apply the rule against the baseline, L and L2. Verify: both runs, comparisons and the decision record are committed
- [x] 6.5 Tear down the seeded corpus. Verify: the teardown command reports every manifest source deleted

## 7. Report and explanation (D9)

- [x] 7.1 "Double-checked" disclosure on requirement cards. Verify: `ui.test.ts` covers changed, confirmed, failed and not investigated; `npm run test:browser` covers opening it by keyboard and wrapping at 390 px
- [x] 7.2 Explain investigation in the "Retrieve and judge" act and the Fit Check Help section, with limits taken from the configured defaults; skip the page text if the default is `off`. Verify: `numbers.test.ts`, `content.test.ts` and `help.test.ts` pass
- [x] 7.3 Update the root README: pipeline description, highlights, tech stack and roadmap, claiming only what the decision record shows. Verify: every number matches the record

## 8. Integration

- [x] 8.1 Run `npm run lint`, `npx tsc --noEmit`, `npm run test:jd-fit`, `npm run test:experience`, `npm run test:rag-eval`, `npm run eval:rag`, `npm run test:browser` and `npm run build`. Verify: all pass
- [x] 8.2 Browser walkthrough (done on the production build of 8.3 instead of `npm run dev`): a JD that raises one label and lowers or confirms another, the trail opened, "Open in source" on a citation the agent found, a reload from Recent, and dark mode. Verify: command, URL, steps, observed result and screenshots are in Notes
- [x] 8.3 Check one fit check against the production build (`next build`, standalone server) in demo mode. Verify: every citation is from the visitor's workspace, one unit of quota is used, and the duration is in Notes

## Workflow follow-up

- Archive the change as the last commit on the branch, then open the PR.

## Notes

### 2.4 first live runs, 2026-12-22 (provisional, fixture faults found)

- Commit `0a21afd` (clean), `gemini-3.5-flash-lite`, 17 fixtures, 3 repeats. Kept in `.rag-eval/runs/20261222-1347-live-investigator-baseline` and `20261222-1353-live-investigator-ceiling`; not copied to `docs/evals/`.
- Label agreement on investigation fixtures, baseline: 0.71 / 0.75 / 0.64, median 0.71 (held out 0.79 / 0.71 / 0.57). Ceiling: 0.61 in every repeat. Under the gate of 0.85 as recorded.
- Fault 1: the four `most-recent` traps accept only partial or weak, but `missing` is a correct reading when the latest role lacks the skill. Accepting it for those four gives a baseline of 0.82 / 0.86 / 0.71, median 0.82, and a ceiling median of 0.64.
- Fault 2: new passages overlap existing fixtures. "Spain and Portugal with local plant lists" is real localization evidence, so `paraphrase` reports an unsupported claim in every repeat; the sync protocol passage competes with `education`'s offline app evidence.
- Correction after seeing those results, approved by the owner, held-out fixtures included: the four `most-recent` traps also accept `missing`; `countries-two-companies` became `affiliates-two-companies`; the `sync-protocol` control became `plug-in-system`. Nothing else changed.

### 2.4 baseline of record, 2026-12-22

- Commit `6faaf8e` (clean), corpus reseeded. `docs/evals/20261222-1424-live-investigator-baseline-2` and `20261222-1431-live-investigator-ceiling-2`.
- **Gate passed:** median label agreement on investigation fixtures 0.714 (0.714 / 0.75 / 0.714), under 0.85. Held out 0.786, existing 1. Unsupported claims 0 in every repeat.
- Ceiling reading: 0.536 on investigation fixtures with everything in view, so the judge fails even with the evidence; reached-judge is already 1.
- Bar for turning the investigator on (rule 1): at least 0.864 on investigation fixtures, and 0.15 above L.

### 2.5 frozen fixtures

First 16 hex digits of SHA-256. Ground truth covers the whole fixture except its offline script, which task 6.1 extends.

  - `investigate-data`: corpus `5d8325671cc10931`, ground truth `db69799b09fe9f8d`
  - `investigate-platform`: corpus `b95a136c1fc39133`, ground truth `e26f9df324a3ac04`
  - `investigate-product`: corpus `9f5374a45e857d0c`, ground truth `80f791d6890a49d1`
  - `investigate-security`: corpus `313400cc84118a46`, ground truth `856b76d2a23f5318`

### 3.1 packages and model check, 2026-12-22

- `@langchain/langgraph` 1.8.1, `@langchain/core` 1.5.6, `@langchain/google` 0.2.22. `npm audit` reports the same 10 advisories with and without them.
- `ChatGoogle` with `gemini-3.5-flash-lite`: a three-step dependent tool chain, `tool_choice` `any` and a named tool, abort after 150 ms, model version (`response_metadata.model`) and token usage (`usage_metadata`) all work. No fallback needed.

### 3.2 checked in CI

- Docker is not installed on this machine, so CI builds the image. The new CI request was run against the local standalone server with CI's dummy keys: 400 `jd-required`, as expected. It also passed inside the image in CI on PR 26.

### 4.2 candidate L, 2026-12-22

- Commit `c5bbd4c` (clean). `docs/evals/20261222-1439-live-investigator-candidate-l`, comparison `live-investigator-baseline-vs-l`.
- Label agreement medians: investigation 0.786 (0.714 / 0.821 / 0.786), held out 0.786, existing 0.971. `linked_conditions` is right on all 28 investigation requirements in every repeat, and true on 4 requirements of the existing fixtures across 3 repeats.
- One flag: `partial-match` 1 to 0.67, Airflow read as `missing` instead of `weak`. Not caused by L: the flag is not sent to the judge, and repeat 2 of both runs gave the judge the same passages from the same ranking. Ten more runs with the investigator off gave weak 6, partial 1, missing 3, so the label varies by itself. Nothing to fix in L.
- L's median also sets the bar for rule 1: the investigator needs 0.936 (0.786 + 0.15).

### 6.2 tuning

Development and existing fixtures only; the held-out ones were not run.

- As first written, the prompt scored 13/14 or 14/14 on each repeat of the two development fixtures. No change was made for them.
- One change kept: "missing means nothing you were shown touches the requirement... only evaluating a named tool is weak". Reason: on `partial-match` the agent moved a correct `weak` to `missing`. Before, wrong in 2 of 2 repeats; after, 1 of 4.
- Known miss left alone: "Writing model cards" is sometimes `partial`, because ingestion marked that passage as team work and team-only work cannot be `strong`.
- Limits unchanged from D7.

### 6.3 and 6.4 candidate I, 2026-12-23

- Valid run: `docs/evals/20261223-0319-live-investigator-candidate-i-2` at `e060647` (clean). The first attempt was invalid because the machine slept; the repeat used the same commit.
- Fixtures: ground truth identical to the baseline's run for all 17. Only the offline script of `investigate-platform` changed, as 2.5 allows. Seeded exports differ from the baseline's only in `exported_at`.
- Rule 1 fails: 0.929 against L's 0.786 is +0.143, and 0.15 is needed. Rules 2 to 5 hold. The default stays `off`; numbers and known problems are in the JD-fit README.
- Section 7 and teardown (6.5) wait for the owner's decision. The corpus is kept because another run would need it.
- Fixed after the run: an investigation that hit its deadline could leave its hung model request running, because cleanup cancelled the abort timer first. It now always aborts. This happens after the outcome is settled, so it cannot change a label and the run stands.

### 6.6 second attempt, 2026-12-23

Fixes, found in transcripts of the development and existing fixtures only. Histories of the held-out fixtures were not opened; their labels were seen in the first run's findings.

- A model call without a reply in 20 s is aborted and asked once more.
- A submission rejected on the last turn can still be corrected.
- First pass: `years` is dropped when the requirement does not mention years. "Three different industries" had been read as three years of industries, which made a correct `strong` impossible. This is why L runs again as L2.
- `missing` that names evidence is answered with what the labels mean, not with "must not cite evidence", which made the agent drop the citation and keep `missing`.
- Prompt v2: conditions met only by different work are partial, not missing; evaluating a tool that was then not used is weak.

Checks before freezing: Airflow right in 8 of 8 repeats (3 of 6 before the last two fixes), `investigate-platform` 7/7 in 4 of 4 repeats, `investigate-data` 6/7 in three and 5/7 in one. Left alone: "Writing model cards" (team work), and one "Bayesian modelling" miss where the agent did not take Comfrey Stores for a supermarket.

Result: L2 `docs/evals/20261223-0540-live-investigator-control-l2`, I2 `docs/evals/20261223-0546-live-investigator-final-i2`, both at `2551908` (clean), ground truth identical to the baseline's. I2 scores 0.929 on the investigation fixtures: +0.214 over the baseline and L2, +0.143 over L. Rule 1 fails against L; rules 2 to 5 hold. The default stays `off`. Section 7 waits for the owner, as 6.4 says.

### 7 owner decision, 2026-12-23

The owner turned the investigator on by default although rule 1 failed. Recorded in the JD-fit README and in design.md.

### 8.1 checks, 2026-12-23

lint, tsc, `test:jd-fit` (192), `test:experience` (494), `test:rag-eval` (138), `test:pipeline-explainer` (63), `eval:rag`, `test:browser` (which runs the build) and `openspec validate --strict` pass.

### 8.2 and 8.3 walkthrough, 2026-12-23

Standalone production server (`.next/standalone/server.js`) with `PUBLIC_DEMO=true` at `http://localhost:3012`, against the fictional sample profile and two synthetic job descriptions. Screenshots were viewed in the session and not committed.

- First check, 11.0 s: 7 requirements, 6 investigated, 13 turns, all accepted. "Used GraphQL in your most recent role" went from Strong to Partial, correctly; the other five were confirmed.
- Second check: 4 investigated, 9 turns, all accepted. "Improved both build speed and accessibility at one employer" went from Partial to Strong, correctly.
- Quota: `private.demo_usage` showed one `fit_check` after the first check. The demo workspace holds one file, and every citation is from it.
- Double-checked opened by keyboard; "Open in source" and "Back to report" worked; the first report reopened from Recent with its trails; dark mode at 390 px had no sideways scroll; no console errors.
- Wrong and left alone: "Improved API latency and mentored engineers at the same employer" and "Led an infrastructure migration and mentored engineers in the same role" stayed Partial, although one role shows both. The first pass was wrong and the agent confirmed it.

### 6.5 teardown, 2026-12-23

With the owner's approval, `npm run rag-eval:corpus -- teardown` reported all 17 manifest sources deleted and removed the `eval` workspace and the manifest. The owner's, template and demo workspaces were not touched. Another live run needs a new `seed`.
