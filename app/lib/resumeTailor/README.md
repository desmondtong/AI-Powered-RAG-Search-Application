# Resume tailor

Drafts resume bullets from the evidence behind a fit report. It is off by default (see [Settings](#settings)).

Two agents work on it: a writer drafts, and a separate critic tries to find what the evidence does not prove. A bullet is ready to use only if every rule check passes and code finds proof for every claim in it. Bullets that fail are returned apart, each with its reason. Nothing is stored on the server and no approved data changes.

## Run

`runTailoring(request, { reads, ... })` in [index.ts](index.ts) is free of HTTP. The caller supplies reads that are already bound to a workspace, and may add `beforeModelCalls` (the place for a quota), a shorter `deadline`, a `signal` and `onProgress` (counts only). `tailorResume(request, { workspace, ... })` binds the reads to a workspace; it is what a route or another agent calls. `summariseTailoring(response)` gives another agent counts and reasons without bullet text. Bullets go to the user word for word, since rewritten text has not been checked.

1. **Evidence** ([evidence.ts](evidence.ts)): reads the cited experiences again, whole, from the active approved revisions. The request only says where to look. Planned work is dropped; references that are no longer active are counted. If the approved context cannot be read the run stops, because nobody could then tell whose work it was.
2. **Write** ([writer.ts](writer.ts)): one model call drafts up to 8 bullets.
3. **Check** ([checks.ts](checks.ts)): code compares each bullet with its cited passages.
4. **Critique** ([critic.ts](critic.ts)): bullets that pass the checks go to the critic, one call per bullet, at most 4 at a time.
5. **Settle**: code turns each review into a verdict ([verdict.ts](verdict.ts)). Passed bullets are final. Bullets with problems go back to the writer, which must answer each one.

```
START -> write -> check -> critique (one per bullet, in parallel) -> settle -> END
           ^                                                           |
           +--------- open bullets, and rounds, calls and time left ---+
```

The loop is a LangGraph graph ([graph.ts](graph.ts)) over typed records ([state.ts](state.ts)) without a message history: each call gets a prompt built by `writerView()` or `criticView()`. It has no saver, so it can run inside another graph's step.

## Two agents

| | Writer | Critic |
|---|---|---|
| Task | say as much as the evidence allows | find what the evidence does not prove |
| Sees | all requirements and evidence; in a revision, its open bullets and their problems | one bullet, the requirements it names, and that experience's passages and approved details |
| Never sees | how a review was reached | the writer's instructions, the round, earlier objections, other bullets |
| Returns | bullets; later revise, withdraw or dispute | claims with quotes, and relevance. It has no way to approve |
| Thinking | low | medium |

**Verdict rules.** A bullet passes only if:

1. the critic's claims together hold every word that says something. An incomplete review is asked for once more, then the bullet is `not-reviewed`.
2. every claim is `supported`, with a quote that code finds word for word in a cited passage, its approved skills, or the approved title, organization, role or period. A missing or invented quote, one from an uncited passage, or one that cuts off a "not" is sent back once; if the proof still does not hold, the claim is `unsupported`.
3. it helps with at least one requirement it names. The others are taken off it.

So a critic that calls everything supported fails by default. It can still quote real words that do not prove the claim; only the evaluation measures that.

**Disagreement.** The writer may revise, withdraw or dispute. A dispute is a cited passage and its exact words, checked by code, with no argument. The critic then reviews the bullet again with those words marked, not knowing why. The same words without a dispute are no answer. At the end the critic wins and the bullet is left out.

**Failure.**

| What fails | Result |
|---|---|
| The first draft, twice | error `draft-failed`, may be retried |
| The writer in a revision | open bullets are left out with the reason they had |
| One review | that bullet is `not-reviewed` |
| Every review | error `review-failed`, may be retried |
| Time or calls run out | passed bullets are returned, the rest left out; `completion` is `partial` |

## API

- `GET /api/resume-tailor` returns `{ "enabled": true | false }`, read on each request.
- `POST /api/resume-tailor` takes the request below. In the demo it uses one of the workspace's runs, just before the first model call, so "nothing to tailor" is free.

| Status | Codes |
|---|---|
| 400 | `invalid-request`, `unsupported-request-field` |
| 403 | `cross-origin-rejected` |
| 404 | `tailoring-disabled` |
| 413 | `request-too-large` |
| 429 | `demo-quota-reached`, `demo-capacity-reached` |
| 5xx | `evidence-unavailable`, `draft-failed`, `review-failed`, `tailoring-failed`: may be retried |

## Request

`buildTailorRequest(report, requirementIds?)` makes it from a stored report, using its strong and partial requirements:

<!-- example:request -->
```json
{
  "requirements": [
    {
      "requirement_id": "R1",
      "text": "Build data pipelines",
      "importance": "required",
      "fit": "strong",
      "key_terms": ["Airflow"],
      "evidence": [
        { "revision_id": "22222222-2222-4222-8222-222222222222", "logical_experience_id": "experience-1", "logical_chunk_id": "chunk-1" }
      ]
    }
  ]
}
```

A field that is not listed here, such as a quote or a workspace, is refused. At most 40 requirements and 128 KB.

## Response

<!-- example:response -->
```json
{
  "status": "tailored",
  "completion": "complete",
  "bullets": [],
  "left_out": [
    {
      "bullet_id": "B1",
      "text": "Cut build time by 45%.",
      "requirement_ids": ["R1"],
      "reason": "failed-check",
      "objections": [{ "words": "45%", "kind": "failed-check", "note": "45% is not in E1." }]
    }
  ],
  "uncovered_requirement_ids": ["R1"],
  "stale_reference_count": 0,
  "rounds": [{ "round": 1, "drafted": 1, "failed_checks": 1, "objected": 0, "disputed": 0, "passed": 0 }],
  "diagnostics": {
    "versions": { "writer": "resume-tailor-writer-v4", "critic": "resume-tailor-critic-v4", "checks": "resume-tailor-checks-v1" },
    "models": { "writer": "gemini-3.5-flash-lite", "critic": "gemini-3.5-flash-lite" },
    "counts": { "model_calls": 3, "usable_requirements": 1, "passages": 4, "failed_reviews": 0 },
    "tokens": { "input": 3000, "output": 400 },
    "duration_ms": 9000
  }
}
```

`status` is `nothing_to_tailor` when no requirement has usable evidence; no model is asked then. `completion` is `partial` when time or calls ran out. Diagnostics never hold text.

## Rule checks

Version `resume-tailor-checks-v1`. They run on every draft and again on the final result.

| Check | A bullet fails when |
|---|---|
| `citations` | it cites no passage, more than 3, an unknown one, passages of two experiences, or only background, goals or scope |
| `requirements` | it names no requirement or an unknown one |
| `numbers` | a figure is not in a cited passage. Forms are equal (`40 percent` = `40%`, `two` = `2`, `1.5k` = `1,500`); calculated or rounded figures and figures from goals are not |
| `dates` | a date is neither in a cited passage nor in the approved period |
| `names` | a name or a job key term is not in the cited passages, their approved skills, or the approved title, organization or role |
| `attribution` | all its evidence is team work and it does not say so, or it claims sole credit for work that is not individual |
| `leadership` | it says led, managed, owned or similar and neither the passages nor the approved role do |
| `form` | it is longer than 220 characters or one sentence, or has a first person, link, handle or a duplicate |

Known cost: a fair synonym such as Postgres for PostgreSQL is rejected. The writer is told to keep the evidence's spelling.

What rules cannot see is the critic's work: overstated scope or cause, vague praise, and a limit or denial in the evidence.

`checkQuote()` tells whether words stand in a passage. A quote that leaves out a negation of its sentence proves nothing: "part in the migration", cut from "I had no part in the migration".

## Settings

| Setting | Meaning | Default |
|---|---|---|
| `RESUME_TAILOR` | `on` or `off` | off |
| `DEMO_RESUME_TAILOR_LIMIT` | runs per demo workspace | 3 |
| `RESUME_TAILOR_MODEL` | writer model | `JD_FIT_MODEL` |
| `RESUME_TAILOR_CRITIC_MODEL` | critic model | the writer's model |
| `RESUME_TAILOR_REVISIONS` | rounds after the first draft, 0 to 5 | 2 |
| `RESUME_TAILOR_DEADLINE_MS` | overall time | 90000 |

Fixed: 8 bullets, 30 model calls per run with repeats and repairs, 8,192 output tokens per call with thinking, 32,000 characters of evidence, 25 s per call (asked once more).

## Evaluation

`npm run eval:tailor`; see the [evaluation README](../ragQualityEvals/README.md#tailoring-evaluation).
