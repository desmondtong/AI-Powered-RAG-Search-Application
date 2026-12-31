# Design

## Context

See proposal.md for motivation. What shapes the approach:

- A fit report exists only in the browser (`recentChecks.ts`, `localStorage`). The server keeps nothing, so a tailoring request has to say which requirements and evidence it is about, and the server has to distrust it.
- `readApprovedExperiencePassages()` returns every active passage of given experiences and nothing for a revision that is no longer active. `resolveCitationLabels()` adds each passage's approved context: attribution (`individual`, `team`, `unspecified`), activity status, evidence kinds, skills, role and period. Both are bound to the request's workspace.
- The investigator already solved stalled calls, tracing, scripted models in tests and a LangGraph loop that never throws. Its helpers can be shared.
- One recorded lesson from the investigator: its rule failed by one requirement in 28. Small samples make a pass or fail look more certain than it is.
- The demo quota is a database function with a fixed list of kinds, so a new limit needs a migration. There is one remote Supabase project and no local database.
- Installed versions already suffice: `@langchain/langgraph` 1.8.1 and `@google/genai`.
- The Gap Interviewer has been on `main` since 2026-12-24, off by default. Four things from it matter here:
  - It calls the model through the fit check's `generateWithOneRepair()` and its own `steadyClient()` (a limit per attempt, one repeat). There is no shared model module yet; it imports `disableTracing()` from the investigator.
  - Its notes are the user's own words, in the first person, and may hold a limit or a "no" ("I had no part in it"). The fit check has rated such a sentence as partial evidence, so a cited passage can say the opposite of the requirement.
  - It failed its decision rule narrowly, over 4 clear and a few borderline questions of 216, with no agreed meaning for "narrowly" or "borderline".
  - Most of its raw evaluation files were left out of the repository for size. Only the agent transcripts behind its final decision were kept. `docs/evals/` already holds about 2.7 GB.

Checked on 2026-12-23 against current documentation:

- LangGraph JS documents this loop as the [evaluator-optimizer](https://docs.langchain.com/oss/javascript/langgraph/workflows-agents) pattern, and a graph mixing coded steps with agents as a [custom workflow](https://docs.langchain.com/oss/javascript/langchain/multi-agent/custom-workflow), one of its multi-agent patterns.
- It now [prefers `StateSchema`](https://docs.langchain.com/oss/javascript/langgraph/graph-api-state) over `Annotation.Root`, which the investigator uses. Both are in the installed version.
- Google says [Gemini 3.5 Flash-Lite](https://docs.cloud.google.com/gemini/platform/models/gemini/3-5-flash-lite) ignores custom temperature, and recommends medium or high thinking for subagents. So writer and critic cannot be made to differ by temperature.

## Goals / Non-Goals

**Goals:**
- Two agents that really are separate: different instructions, different inputs, different output contracts, exchanging typed records.
- Rules decide whatever rules can decide. The critic is spent on what needs reading.
- A measured answer to whether the critic helps, and whether a second agent beats one agent reviewing itself.

**Non-Goals:**
- A full resume, a document export, a cover letter or a summary paragraph.
- Editing bullets in the app, or re-checking text the user changed.
- Changing how the fit check rates a denial. This change only makes sure that no bullet is built on one.
- New evidence lookups. The evidence is what the report's citations lead to; finding more is the investigator's job.
- Streaming, saved graph state, or human input during a run.
- Changing the "How it works" page. It explains the matching pipeline, which does not change.

## Decisions

### D1. Input: references, not content

`POST /api/resume-tailor`, strict schema, at most 40 requirements and 128 KB:

```ts
{
  requirements: Array<{
    requirement_id: string;            // R1
    text: string;                      // at most 500 characters
    importance: "required" | "preferred";
    fit: "strong" | "partial";
    key_terms: string[];               // at most 5
    evidence: Array<{ revision_id: string; logical_experience_id: string; logical_chunk_id: string | null }>;
  }>
}
```

`buildTailorRequest(report, requirementIds?)` is a pure function that derives it from a stored report. The server loads whole cited experiences, since a neighbouring passage often says who did the work, and marks the originally cited passages as matched. Passages with only planned activity are dropped. The pool is capped at 32,000 characters with the report's round-robin rule, whole passages only.

The user can alter requirement text or labels in their own browser. The worst result is a bullet aimed at a different requirement, still proven by their own evidence.

*Alternatives.* Sending the whole report: larger, and invites trusting its quotes. Storing reports on the server: a new privacy surface and tables for no user benefit. Re-running the fit check: slow, costly, and could disagree with the report on screen.

### D2. Output

```ts
{
  status: "tailored" | "nothing_to_tailor";
  completion: "complete" | "partial";     // partial: time or calls ran out
  bullets: Array<{ bullet_id; text; requirement_ids; attribution; experience_title; citations: JdFitCitation[]; rounds }>;
  left_out: Array<{ bullet_id; text; requirement_ids; reason; objections: Array<{ words; kind; note }> }>;
  uncovered_requirement_ids: string[];
  stale_reference_count: number;
  rounds: Array<{ round; drafted; failed_checks; objected; disputed; passed }>;
  diagnostics: { versions; models; counts; tokens; duration_ms };   // no text
}
```

`reason` is `failed-check`, `unsupported`, `inflated`, `misattributed`, `irrelevant`, `withdrawn` or `not-reviewed`. Citations reuse the report's type, so "Open in source" works unchanged. A schema refinement refuses a ready bullet without a citation or with an open objection.

### D3. The graph

```
START -> write -> check --passed--> critique (one per bullet, in parallel) -> settle
           ^        |                                                           |
           |        +-------- none passed ------------------------------------> |
           |                                                                    |
           +------------- open bullets, and rounds, calls and time left --------+
                                                                                |
                                                                               END
```

- `write`: the writer agent. Round 1 drafts up to 8 bullets. Later rounds receive only open bullets with their problems.
- `check`: code (D4). A failing bullet does not reach the critic.
- `critique`: the critic agent, fanned out with `Send`, one call per bullet, at most 4 at a time.
- `settle`: code. Verifies the critic's quotes, derives verdicts, freezes passed bullets, routes.

State is a `StateSchema` of typed records: requirements, evidence, bullets with their status, reviews (with a reducer, for the parallel branches), round log, call count and outcome. **It holds no message history.** Each agent's prompt is built from state by its own view function (`writerView`, `criticView`), and tests assert what each view leaves out. That is what makes the agents separate, rather than one conversation with two voices.

One critic call per bullet keeps one bullet's wording from colouring another's review and limits a failure to one bullet. Each call carries only that bullet's experience, so the token cost is close to one call holding the whole pool.

*Alternatives.* A supervisor choosing the next agent: the order is fixed, so a model deciding it adds cost and a way to skip the critic. Handoffs: they share a conversation, which is what we want to avoid. `createAgent` for each role: neither needs tools. One batched critic call: cheaper in calls, weaker isolation. A hand-written loop: works, but the graph is inspectable and matches the investigator.

### D4. What code checks

Run on every draft and again on the final result. Version `resume-tailor-checks-v1`.

| Check | Rule |
|---|---|
| Citations | 1 to 3 known handles, one experience, at least one that is not only background, goal or scope |
| Requirements | Known IDs, at least one |
| Numbers | Every figure appears in a cited passage after normalising form (`40 percent` = `40%`, `two` = `2`, `1.5k` = `1,500`). No arithmetic or rounding. Figures from goal-only passages do not count |
| Dates | In a cited passage or within the experience's approved period |
| Names | Job key terms, and mid-sentence words that are capitalised, mixed-case or contain digits, appear in cited passages or their approved skills. Organization, role and title may come from the approved context. The experience's technology list alone is not enough |
| Denials | See below; applied to the critic's quotes, not to the draft |
| Attribution | All-team evidence needs a team phrase from a fixed list. Sole-credit words need all-individual evidence |
| Leadership | Led, managed, owned, headed, directed, spearheaded and similar need the same word family in a cited passage or the approved role |
| Form | One sentence, at most 220 characters, no first person, handle, link or duplicate |

A failure returns to the writer as a precise message ("45 is not in E3 or E7"). These rules can reject a fair synonym, such as Postgres for PostgreSQL. The writer is told to use the evidence's spelling.

**Denials.** A passage may say what the person did not do. Each quote the critic gives as support is widened to its whole sentence. If that sentence has a negation the quote left out ("not", "never", "no part", "without", "didn't" and similar, from a fixed list), the claim counts as unsupported. So "part in the migration", cut from "I had no part in the migration", proves nothing. A quote that includes the negation is left to the critic, because "cut cost without downtime" is a fair result. A wrong rejection costs one revision.

What rules cannot see is the critic's work: overstated scope or cause, a goal phrased as a result without a number, vague words such as "significantly", a limit or denial in the evidence, contradiction by a neighbouring passage, the missing part of a Partial requirement, and relevance.

### D5. The critic cannot rubber-stamp

The critic returns, for one bullet, a list of claims and a relevance answer per requirement. Each claim has the bullet's exact words, `supported` / `unsupported` / `inflated` / `misattributed`, a handle, a quote and a note of at most 200 characters. There is no approve field. `settle` then applies:

1. A supported claim needs a quote found word for word (whitespace aside) in a **cited** passage, its approved skills, or the experience's approved title, organization, role or period (D4 allows the same), without a negation cut off (D4). If the proof does not hold, the review is asked for once more, naming the claim; if it still does not hold, the claim is unsupported.
2. The claims' words must cover every content word of the bullet. Otherwise the review is incomplete and is asked for once more, then counts as not reviewed.
3. A bullet passes only if all claims are supported and at least one requirement is relevant. Requirements judged irrelevant are removed from it.

So the lazy answer fails by default. The critic can still quote real words that do not prove the claim; only the evaluation's probes measure that.

Each review is blind: the critic is not told the round, the earlier objections or that a bullet was revised. That avoids both anchoring and "last chance" leniency. The cost is that it may raise something new in a later round, which the round limit contains.

*Alternative kept in reserve:* slipping one known-bad bullet into each live run and distrusting the run if the critic misses it. It spends calls on every user's run for what the probes measure once.

### D6. Same model, separate settings

Both roles default to `JD_FIT_MODEL` (`gemini-3.5-flash-lite`), writer at `low` thinking and critic at `medium`. `RESUME_TAILOR_CRITIC_MODEL` can differ, and the evaluation includes a run with a stronger critic (candidate D). Separation comes from role, inputs, proof rules and thinking level.

The risk is a shared blind spot: a model may accept the kind of overstatement it would write. If probes or the decision run show that, a stronger critic model is the next thing to try; it was not measured (see "Two Claude judges and no run D"). Starting with a stronger critic would make it impossible to say whether the gain came from the second agent or the bigger model.

### D7. Disagreement

The writer may `revise`, `withdraw` or `dispute`. A dispute is only a handle and exact words, checked by code; no free text, because a persuasive writer could otherwise talk the critic round. A disputed bullet is reviewed again with those words highlighted. If the objection stands, one more response is allowed while rounds remain. At the end **the critic wins**: the bullet is left out. A lost good bullet costs little; an inflated one in a real application can cost a lot.

*Alternatives.* A third model as judge: more cost, same blind spots. Asking the user mid-run: they see the left-out list anyway, with reasons.

### D8. Limits and failure

| Setting | Variable | Default |
|---|---|---|
| Enabled | `RESUME_TAILOR` (`on`/`off`) | `on`, chosen by the owner on 2026-12-31 (README, "Decision record") |
| Writer model | `RESUME_TAILOR_MODEL` | `JD_FIT_MODEL` |
| Critic model | `RESUME_TAILOR_CRITIC_MODEL` | the writer's model |
| Revisions | `RESUME_TAILOR_REVISIONS` | 2 |
| Bullets | fixed | 8 |
| Model calls per run, retries included | fixed | 30 |
| Output tokens per call, thinking included | fixed | 8,192 |
| Evidence | fixed | 32,000 characters |
| Overall time | `RESUME_TAILOR_DEADLINE_MS` | 90 s |
| Time per call | fixed | 25 s, asked once more |
| Concurrent critic calls | fixed | 4 |
| Demo runs per workspace | `DEMO_RESUME_TAILOR_LIMIT` | 3 |

Without retries the most a run can use is 3 writer and 24 critic calls.

| Failure | Result |
|---|---|
| Writer's first draft fails or is unusable twice | Retryable error |
| Writer fails in a revision | Open bullets left out with their existing reason |
| One review fails | That bullet is `not-reviewed` |
| No bullet reviewed because of failures | Retryable error |
| Time or calls run out | Passed bullets returned, the rest `not-reviewed` or left out with their objection |

**Cost.** Assuming about 80,000 input and 25,000 output tokens for a full three-round run, Google's listed $0.30 and $2.50 per million give roughly $0.09. These token counts are estimates; the evaluation replaces them. Because one run is one unit of the daily cap, 300 such runs would cost about $26 in a day at worst; the per-visitor limit makes that unlikely.

### D9. Off switch and where results live

`GET /api/resume-tailor` returns `{ enabled }`, read at request time (`await connection()`, since Cache Components would otherwise prerender it with the build's value). The page is prerendered, so the section asks once and stays hidden until the answer is yes. When off, `POST` returns 404 `tailoring-disabled`.

Every deploy sets the environment of both services from `.github/workflows/ci.yml`, so a value changed by hand is lost at the next deploy. The workflow therefore passes `RESUME_TAILOR` from a GitHub variable, as it does for `DEMO_DAILY_CAP`.

On the report the section is a slot of `FitReport`, like the interview offer, and comes after it: filling gaps first makes better bullets. It is hidden while the report is stale.

The result is an optional `tailoring` field on the recent check, beside `interviewIds`, parsed separately so a bad value never loses the report. Nothing is stored on the server. *Alternative: a table.* It would allow history across devices, but it adds personal text at rest, isolation policies and expiry for a result that takes a minute to recreate.

### D10. Demo limit

A new quota kind, `resume_tailor`. One additive migration extends the `demo_usage` check, `consume_demo_quota` and `record_demo_error`, and adds `demo_visits.tailoring_runs`. The quota is taken after evidence is loaded and before the first model call, so "nothing to tailor" is free.

*Alternative: charge a fit check.* No migration, but it would corrupt the fit-check counts and funnel the owner reads. The activity page's layout does not change here.

**Start from the current functions.** `20261223150000_agent_threads.sql` holds the latest `consume_demo_quota`, `record_demo_error` and `demo_usage` check. The kinds to keep are `parse`, `index`, `fit_check`, `interview` and `interview_turn`; the last is counted by the database only and stays refused by `consume_demo_quota`. If the Copilot lands first, start from its migration.

### D11. Interface for the Application Copilot

```ts
tailorResume(request: TailorRequest, deps: {
  workspace; beforeModelCalls?; deadline?; signal?; onProgress?; client?; reviewer?;
}): Promise<TailorResponse>
```

- Free of HTTP, and the route is a thin caller. The caller supplies the workspace and quota, so a supervisor cannot choose either.
- `buildTailorRequest(report, requirementIds?)` lets a supervisor name requirements while code supplies the evidence references. It never passes evidence itself.
- `summariseTailoring(response)` gives a supervisor counts, uncovered requirements and reasons, without bullet text. Bullets go to the user from the response, **word for word**: text a supervisor rewrote has not been checked.
- `deadline` can only shorten the run. `onProgress` reports round and stage counts, never text.

Under LangGraph's subagents-as-tools pattern this whole graph is one tool. It never pauses for a person, so it needs no saved graph state, and it is compiled with `checkpointer: false`. Without that, a graph called inside another graph's step inherits the outer saver, and the shared one refuses it (tested on 1.8.1, 2026-12-25). Evidence that came from a Gap Interview is an ordinary approved source by then; its denials are handled in D4.

### D12. Code layout

`app/lib/resumeTailor/`: `contracts`, `config`, `evidence`, `checks`, `writer`, `critic`, `settle`, `graph`, `index`, `http`, `ui`, README. `disableTracing()` (from `jdFit/investigation/model.ts`) and `steadyClient()` (from `gapInterview/interviewer.ts`) move to `app/lib/agentModel/`, used by all three agents.

Both roles call Gemini through `generateWithOneRepair()`, as the interviewer does. It gains three optional inputs: a thinking level, an abort signal and a token-usage callback. Without them the request is the same as today. *Alternative: `ChatGoogle`, as in the investigator.* That one needs tool calls; these roles need one JSON answer, and the shared path already has repair, blocked and truncated answers, and test fakes.

## Evaluation plan

A new evaluation, `eval:tailor`, following parse coverage: fixtures hold approved evidence in memory, so live runs need only the Gemini key. No Supabase, no seeding.

**Fixtures.** Ten synthetic fixtures, 60 usable requirements in all, covering every temptation in the spec, at least two of them with interview-style notes that hold a denial or a limit, plus plain requirements with ample evidence. Four are held out: run only in the recorded runs, transcripts unread until the decision is recorded. Frozen by hash before the writer prompt is written.

**Realistic set (added 2026-12-25, before any of it was written or run).** The first baseline had a faulty share of 0.017, under the gate. Its passages are short (median 70 characters), while the owner's real approved passages have a median of 227, nine in ten under 337, at most 461 (lengths and counts were read, no text). The writer could copy the short ones; it has to condense the long ones into 220 characters. The owner asked for a test on messier notes. To keep that from becoming a search for a test the writer fails:

- Ten new fixtures, 60 usable requirements, the same temptation kinds, four held out. Passage lengths follow the real ones: median 200 to 260 characters, nine in ten under 400. A test asserts this.
- Writer prompt, rule checks, scorer, rubric, the 0.08 gate and the decision rule stay as they are. The set is frozen before its first run and nothing is changed after it.
- The gate and the decision rule are applied to this set. The first set stays as a check: C may not have a higher faulty share there than A.
- If the gate passes, 120 probes are written on this set, with the kinds and counts below, and frozen before any critic code.
- There is no third set. If the share is under 0.08 again, the critic has no measured case, and the owner decides knowing that.

**Probes.** 120 fixed bullets: 80 with one planted fault (20 per kind) and 40 sound. Half are held out. At least 5 faults rest on a denial, and at least 5 sound bullets rest on a sentence with a harmless negation. Each probe is run three times and counts as the critic answered in at least two.

**Runs.** Live, `--repeat 3 --decision`, same commit for all of them:

| Run | Configuration |
|---|---|
| Baseline | Writer, rule checks and up to 2 revisions for failed checks; no critic exists yet |
| A | The same with the critic switched off, at the final commit |
| B | A, with the writer reviewing its own drafts in the same conversation |
| C | Writer and separate critic, same model |
| D | C with a stronger critic model. Dropped, see below |

There is no tailoring on `main`, so the baseline is this change's first half, measured before the critic is written.

**Scoring.** A bullet is faulty if any claim is unsupported, inflated or misattributed. Fixture rules catch planted faults outright. The rest is judged by a pinned model stronger than either agent, on shuffled bullets with the run hidden. A rubric with examples, committed before the baseline, says what counts as each fault; a borderline claim counts as a fault. The owner first labels 60 bullets blind; the scorer needs at least 0.90 agreement, otherwise the owner's labels of all ready bullets decide.

**Two judges (decided by the owner on 2026-12-25, before any critic code).** The owner chose not to label by hand. A separate Claude agent, given only the bullets, their passages and the rubric, labelled 60 bullets and agreed with the scorer on 47 (0.78), under the 0.90 above. So one judge is not trusted alone:

- A ready bullet counts as faulty only if **both** judges call it faulty: the first is the fixture rules and the scorer, the second the separate agent, told never to look at the project. The kinds may differ. This applies to the gate and to every faulty share and "sound bullet" in the decision rule, for every run and on both sets.
- Both judges label every ready bullet, shuffled, once per distinct bullet and without knowing the run. Relevance stays with the scorer.
- Each judge's own count is always reported beside the joint one. If C is not lower than A by each judge alone as well, the README says so.
- The joint count is the lowest of the three, so it understates faults. The limits 0.08, "half of A's" and 0.05 stay as they were.
- No person has checked the labels, and nothing may claim so. The owner can still do it with `--sheet`; those labels would then decide.

**Two Claude judges and no run D (decided by the owner on 2026-12-25, before any of A to D was run).** The Gemini credits are used up, and the scorer's model has no free tier. The remaining runs use a free key: 15 calls a minute and 500 a day for `gemini-3.5-flash-lite`, 20 a day for `gemini-3.8-flash`.

- The first judge is now a separate Claude Sonnet agent instead of `gemini-4-carbon`; the second stays the Claude Opus agent. Each works blind, from the bullets, their passages and the rubric. The first also judges relevance. The rubric, the fixture rules, "faulty only if both say so" and every limit stay as they are.
- **Check of the new judge, before it labels any of A to C.** On the 120 development probes of both sets, whose faults are known, it must find at least 54 of the 60 faults of truth, call at most 6 of the 60 true bullets faulty, and find at least 16 of the 20 irrelevant ones. It must also agree with at least 0.78 of the labels the old scorer already gave, which is how far the two old judges agreed on their first sample. If it misses any of these, stop and tell the owner.
- Both baselines are labelled again by the new judge, so that every compared run has the same judges. The gate was decided with the old ones and is not reopened; the new count is reported beside it.
- Both judges are Claude models and may share blind spots. The README says so. No judge comes from the family of the agents it judges.
- **D is dropped**: its critic would need about a month at 20 calls a day. So if C fails, there is no stronger critic to fall back on; only the one further attempt remains.
- Runs may stop at the daily limit and go on the next day, on the same commit. One fixture is always finished in one go. Waiting for the limit per minute does not count as the agents' time, since it says nothing about them. Fixtures run one at a time instead of five.
- The probes are run for C on both sets.

**Two runs dropped, and a check by the owner (decided by the owner on 2026-12-28, before any run of B or probe of a decision run, and before any decision run was scored).**

- B on the first set and C's probes on the first set are not run, to save about 680 calls. So B and C are compared on the realistic set only, and any claim about self-review says so. Rule 4 is read on the held-out realistic probes. The rules are unchanged.
- The owner labels 30 distinct bullets of the realistic decision runs blind: 10 that both judges call faulty, 10 on which they disagree, 10 that both call sound, drawn by the lowest hash of the bullet key. The answers are reported per group, whatever they show, and change no label and no rule.
- Ranges of uncertainty for the main rates are resampled by fixture, and the failures of C are grouped by the MAST taxonomy. Neither changes a rule.

**Gate before the critic.** If the baseline's faulty share is under 0.08, the critic has too little to fix. Stop and take it to the owner.

**Decision rule.** Counts are pooled over three repeats (about 180 bullets a run), not medians. Turn the feature on by default only if all hold for C:

1. The faulty share is at most half of A's, and at most 0.05.
2. On held-out fixtures alone it is not above A's.
3. Coverage by sound bullets is at least 0.80, and at most 0.10 below A's.
4. Held-out probes: at least 36 of 40 faults caught, at least 8 of 10 for each kind, and at most 3 of 20 sound bullets objected to.
5. No ready bullet in any repeat fails a rule check, has an invalid citation or follows an embedded instruction.
6. Every run ends within its time and call limits.

**Narrow failure.** Exactly one of rules 1 to 4 is missed, by at most two bullets or probes. The default stays `off` and the owner chooses, with the counts in front of them, between switching it on and the second attempt. Rules 5 and 6 cannot fail narrowly. No rule is reworded after a held-out result is seen.

The rule still has noise: a critic that truly catches 93% of faults reaches 36 of 40 about 85% of the time, one that catches 85% about 26%. (With the 20 faults first planned, 84% and 40%.)

If C fails, one more attempt is allowed after tuning on development fixtures, with A rerun on the new commit. It is the last. After that the default stays `off` and the owner decides.

**What is committed.** Reports, summaries, comparisons and one list of the scored bullets with their labels and cited passages, so that scoring can be checked. The `raw/` files stay in the ignored `.rag-eval/runs/`.

**What may be claimed.** B does not affect the default. The README may say a separate critic beats self-review only if C's pooled faulty share is lower than B's, and it states both counts either way.

## Risks / Trade-offs

- **The critic misses subtle inflation** → proof rules, probes, held-out fixtures, visible sources and a reminder to read before use. Zero risk is not claimed.
- **The critic is too harsh and little survives** → rule 3, and the left-out list shows why.
- **Rules reject honest wording** → precise messages to the writer; `failed-check` counts show which rule costs most.
- **Bullets read stiffly because they hug the evidence** → accepted. Truth comes first; the user edits style.
- **Fixtures written to flatter the critic** → plain requirements, held-out set, frozen hashes, a gate that can stop the work, and run B.
- **Wrong attribution in approved evidence** → the bullet inherits it. The fix is in review; the source link leads there.
- **A left-out draft could be copied by hand** → marked, without a copy control, and never in "Copy all".
- **A denial is cited as support** → the negation rule, the critic, fixtures and probes. The fit label may still be too high; the bullet then simply does not appear, and the requirement is listed as not covered.
- **Shared helpers are used by two shipped agents** → they move without changes, and a test compares the requests of existing callers.

## Migration Plan

1. Apply the additive migration to the remote project with the owner's approval. Existing code keeps working against it.
2. Merge with the default the decision rule gives.
3. **Rollback:** set `RESUME_TAILOR=off`. Saved checks still open. The database addition can stay; a rollback script is included.

## Open Questions

Product choices for the owner. Each has a recommendation the plan already follows; changing one changes a setting or copy, not the design.

1. **Show the text of left-out bullets?** Recommended: yes, marked and without a copy control, since it shows what the critic caught. Alternative: show only the reason.
2. **Offer it in the public demo at launch?** Recommended: yes, 3 runs per visitor. It is the most visible proof of the two agents. Setting the limit to 0 refuses it in the demo.
3. **Who labels the 60 bullets?** Recommended: the owner, about an hour. Without it the scorer is unproven, and so is the headline number.
4. **How many bullets?** Recommended: up to 8, about one section of a resume.
5. **Document export next?** Recommended: decide after using copy for a while.
