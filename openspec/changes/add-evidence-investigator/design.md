# Design

## Context

See proposal.md for motivation. What shapes the approach:

- `evaluateJobDescription()` runs extract → search → facts → pack → judge in batches → validate, under one 120 s `JdFitDeadline`. Every read is injected and already bound to the request's workspace (`workspaceReads`).
- `findReportIssues()` and `applySafeDowngrades()` are pure functions over an assessment and a list of `EvidenceRecord`s, so an agent's submission can go through them unchanged.
- Vector search always returns its nearest passages. "No hits" is not a signal; the agent has to judge relevance.
- The latest live run (`20261219-1426`) has label agreement 1 and retrieval recall 1. The misses recorded in the retrieval decision were judge-side.
- `JdFitResponseSchema` is strict and also parses reports stored in the browser (`recentChecks.ts`), so new response fields need defaults.
- The public demo holds no service-role key; row-level security confines each visitor.

## Goals / Non-Goals

**Goals:**
- A real tool-calling loop whose next step depends on the last result, inside limits enforced by code.
- No loss of quality on requirements the pipeline already handles.
- A measured answer to whether the agent helps, and where.

**Non-Goals:**
- Streaming live steps to the browser. The trail arrives with the report.
- Saved agent state, multi-turn chat or human input. One investigation lives inside one request, so no checkpointer is needed.
- Multiple cooperating agents or a supervisor.
- Any write, web access or tool outside approved evidence.
- Hosted tracing. See D8.

## Decisions

### D1. Investigate only doubtful requirements

```
extract -> search -> judge -> validate          (first pass, unchanged)
                                 |
                         select doubtful
                                 |
             +-------------------+------------------+
             | not selected                         | selected
             v                                      v
     keep first-pass label             investigation (one graph each)
             |                                      |
             +------------------> merge <-----------+
                                    |
                                 report
```

A requirement is selected when its validated first-pass label is not `strong`, or when it is `strong` and has `linked_conditions`. Required items come before preferred ones, then JD order, up to the cap. A `no_evidence` report is never investigated.

*Alternative: investigate everything.* Rejected: a 20-requirement JD would go from about 2 judge calls to at least 20, and requirements the pipeline gets right could regress. *Accepted limit:* a wrong `strong` on a simple requirement is not re-examined.

### D2. `linked_conditions` on each requirement

Requirement prompt v3 (`jd-fit-requirements-v3`) adds a boolean, true when the requirement can only be judged by relating pieces of work to each other:
- several conditions must hold for the **same** work;
- a **count** across jobs or projects is stated;
- the **most recent** or current role is named.

A plain list ("Python and SQL") is false. The model sets it; the flag only selects work for the investigator and never changes a label. The response schema defaults it to `false` for stored reports.

### D3. A small LangGraph state graph, not a prebuilt agent

```
START -> agent --tool calls--> tools --> agent
           |
           +--submit_assessment--> validate --accepted--> END
           |                          |
           |                          +--rejected: issues as tool result--> agent
           |
           +--budget spent--> END (first pass kept)
```

`investigation/graph.ts` builds one compiled `StateGraph`. State holds messages, passages shown, turns used, rejected submissions and the trail. On the last allowed turn only `submit_assessment` is offered. A turn with no tool call counts against the budget and is answered with a reminder to submit.

*Alternative: `createAgent` with middleware.* Rejected: validation, turn limits and first-pass fallback are the substance of this feature and are clearer as explicit nodes. *Alternative: a hand-written loop on `@google/genai`.* Workable, but the graph makes the control flow inspectable and is the base later workflows would extend.

Fan-out uses the existing `mapWithConcurrency`. LangGraph's `Send` adds nothing here, because investigations share no graph state.

### D4. Model access through `@langchain/google`

`ChatGoogle` with the key passed explicitly from `GEMINI_API_KEY`/`GOOGLE_API_KEY`, `JD_FIT_MODEL`, and temperature 0.1. The model is an injected dependency (`investigatorModel`), so tests and offline evaluation script it. The first pass keeps `@google/genai`.

The published package contains thought-signature, model-version and abort-signal handling, but none of it has been run against this model. Task 3.1 verifies it before the graph is built. If it fails, the `agent` node calls `@google/genai` function calling directly behind the same interface; the graph, tools and specs do not change.

### D5. Tools

| Tool | Arguments | Returns |
|---|---|---|
| `search_evidence` | `query`, `key_terms` (up to 5) | Top 8 passages: handle, text, experience label and approved context |
| `list_experiences` | none | Every active experience: label, title, type, organization, role, period, technologies |
| `read_experience` | `experience` label, such as `X3` | Every active passage of that experience, with handles |
| `compute_years` | `term` | Merged years, counted experiences and unknown periods, from `facts.ts` |
| `submit_assessment` | `fit`, `rationale`, `evidence_handles` | Accepted, or the validation issues |

- Tools close over the request's workspace-bound reads. No argument names a workspace, source or revision, and strict schemas reject extra fields.
- `read_experience` accepts only labels this investigation has been shown.
- Results of `list_experiences` and `compute_years` have no handles, so they cannot be cited.
- A result is capped at 8,000 characters, whole passages only, and says when it was cut.
- Bad arguments and failed reads come back as tool errors the agent can react to, never as exceptions that end the report.

The agent starts with the requirement, its first-pass label and rationale, the passages matched to it, and its facts. Requirement text, passages and tool results are sent as JSON data with the existing rule that embedded instructions are never followed.

### D6. Accepting a submission

The submission is checked by `findReportIssues()` against **only the passages this investigation has seen**, plus the below-minimum years cap. Issues go back to the agent as the tool result, at most twice; a third rejection keeps the first-pass result.

Accepted submissions pass through `applySafeDowngrades()` and `resolveCitationLabels()` like any other assessment, and replace the first-pass one whether higher, equal or lower. The prompt asks for the label the evidence supports, says lowering is as valid as raising, and requires linked conditions to be shown for the same work before `strong`.

Handles come from the report's shared registry, so one passage has one handle everywhere.

### D7. Limits and failure

| Setting | Variable | Default |
|---|---|---|
| Enabled | `JD_FIT_INVESTIGATOR` (`on`/`off`) | `on`, by the owner's choice (see Evaluation plan) |
| Investigations per report | `JD_FIT_MAX_INVESTIGATIONS` | 8 |
| Model turns per investigation | `JD_FIT_INVESTIGATION_TURNS` | 6 |
| Rejected submissions | fixed | 2 |
| Time per model call | fixed | 20 s, asked once more |
| Concurrent investigations | fixed | 4 |
| Minimum time left to start one | fixed | 20 s |
| Time reserved for the report | fixed | 5 s |

Investigations share the overall deadline and are aborted when only the reserve is left. A timeout, provider error, block or exhausted budget keeps the first-pass assessment and records the outcome. First-pass failures still fail the evaluation as today.

A submission rejected on the last turn may still be corrected, so the worst case is 64 extra model calls per report (8 × 8), plus one repeat of any call that stalls. The demo can set a lower cap through its own environment.

### D8. What is recorded

- **Response:** `investigations`, one entry per investigated requirement: trigger, first and final label, outcome, and steps (tool, query or term or experience title, result count). No model reasoning and no passage text. Queries can contain JD wording, so they live here and not in diagnostics.
- **Diagnostics:** an `investigation` group of versions and counts only.
- **Evaluation runs:** full message histories in the run directory's raw output, over synthetic fixtures only.

LangChain can send traces to LangSmith when its environment variables are set. Traces would contain the user's experience text, so no deployment sets them, and the client is built with tracing off regardless of the environment.

### D9. Trail on the card

A collapsed "Double-checked" disclosure on an investigated card lists the steps in plain language and, when the label changed, the first and final labels. Investigations that kept the first pass because of a failure show no disclosure. It reuses the report's existing disclosure styling and adds no colour.

## Evaluation plan

**Fixtures.** At least four investigation fixtures with 24 requirements in total, covering same-work, count and most-recent conditions, plus simple controls. At least a third are traps where the right answer is not Strong. They are seeded alongside the scale library, so distractors are real. Two fixtures are for development; two are **held out**: they run only in the four recorded runs below, never while the agent is being tuned. Fixtures are frozen before agent code starts.

**Runs.** Each is live, `--repeat 3 --decision`, over all fixtures with the same seeded corpus:

| Run | Configuration |
|---|---|
| Baseline | Current `main` pipeline plus only the new fixtures and measures |
| Ceiling | Baseline commit, whole library sent to the judge |
| L | Requirement prompt v3, investigator off |
| I | L with the investigator on |

**Gate before agent code.** If the baseline's median label agreement on the investigation fixtures is above 0.85, there is too little headroom to justify the agent. Stop and take the result to the owner.

**Reading the ceiling.** A high ceiling with a low baseline means evidence is not reaching the judge. A low ceiling means the judge fails even with everything in view. Either leaves room for the agent, but the record must say which.

**Decision rule.** Turn the investigator on by default only if all hold for I:
1. Label agreement on the investigation fixtures is at least 0.15 above both the baseline and L (median).
2. On the held-out fixtures alone it is not below the baseline.
3. On the existing 13 fixtures it is no more than 0.03 below the baseline (one requirement is within recorded judge noise).
4. Unsupported positive claims are 0 in every repeat, and citation validity is not below the baseline.
5. Every report finishes inside the deadline.

**Second attempt, 2026-12-23.** The first recorded run of I missed rule 1 by one requirement. The owner chose to fix and rerun once. One fix (years misread from a count of industries) is in the shared first pass, so L is run again on the same commit as L2. Fixed before either run: I2 must meet every rule against the baseline, L **and** L2, whichever is highest. This is the last attempt; no further tuning follows it.

**Outcome.** I2 missed rule 1 against L by one requirement (+0.143) and met the rest. The owner turned the investigator on anyway, on 2026-12-23; the JD-fit README records both the failed rule and the choice.

Model calls, tokens and duration per report are reported next to the gain. If the rule fails, the setting defaults to `off` and the owner decides whether to keep, change or drop the code.

## Risks / Trade-offs

- **The agent talks itself into a better label** → traps in the fixtures, zero tolerance for unsupported claims, and the existing validator. Validation proves a citation exists, not that it supports the claim; only the evaluation measures that.
- **It anchors on the first-pass label** → `changed` counts in both directions are reported, so a one-way agent is visible.
- **Fixtures written to flatter the agent** → simple controls, traps, held-out fixtures, and the freeze and gate before agent code.
- **Slower reports** → concurrency, the reserve and the caps. The loading screen's last stage simply lasts longer.
- **Higher demo spend** → capped per report, and a lower cap can be set for the demo.
- **Prompt injection through a JD or an uploaded file** → tools are read-only and workspace-bound, so the worst outcome is a wrong label, still subject to validation.
- **Three new dependencies in a small image** → pinned versions; the image build and a real request are checked before merge.

## Migration Plan

1. Merge with the investigator on, as the owner chose. No database change.
2. Watch the first owner and demo reports for duration and outcomes.
3. **Rollback:** set `JD_FIT_INVESTIGATOR=off` on the service. Reports already saved with a trail still open.
