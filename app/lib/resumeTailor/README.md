# Resume tailor

Drafts resume bullets from the evidence behind a fit report. It is off by default (see [Settings](#settings)).

A bullet is ready to use only if every rule check passes. Bullets that fail are returned apart, each with its reason. Nothing is stored on the server and no approved data changes.

## Run

`runTailoring(request, { reads, ... })` in [index.ts](index.ts) is free of HTTP. The caller supplies reads that are already bound to a workspace, and may add `beforeModelCalls` (the place for a quota), a shorter `deadline`, a `signal` and `onProgress` (counts only).

1. **Evidence** ([evidence.ts](evidence.ts)): reads the cited experiences again, whole, from the active approved revisions. The request only says where to look. Planned work is dropped; references that are no longer active are counted. If the approved context cannot be read the run stops, because nobody could then tell whose work it was.
2. **Write** ([writer.ts](writer.ts)): one model call drafts up to 8 bullets.
3. **Check** ([checks.ts](checks.ts)): code compares each bullet with its cited passages.
4. **Settle**: bullets with problems go back to the writer, which may revise or withdraw them. The same words again are no answer, and the bullet is left out.

The loop is a LangGraph graph ([graph.ts](graph.ts)) over typed records ([state.ts](state.ts)) without a message history: each call gets a prompt built by `writerView()`. It has no saver, so it can run inside another graph's step.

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
    "versions": { "writer": "resume-tailor-writer-v1", "critic": null, "checks": "resume-tailor-checks-v1" },
    "models": { "writer": "gemini-3.5-flash-lite", "critic": null },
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

What rules cannot see: overstated scope or cause, vague praise, and a limit or denial in the evidence.

`checkQuote()` tells whether words stand in a passage. A quote that leaves out a negation of its sentence proves nothing: "part in the migration", cut from "I had no part in the migration".

## Settings

| Setting | Meaning | Default |
|---|---|---|
| `RESUME_TAILOR` | `on` or `off` | off |
| `RESUME_TAILOR_MODEL` | writer model | `JD_FIT_MODEL` |
| `RESUME_TAILOR_CRITIC_MODEL` | critic model | the writer's model |
| `RESUME_TAILOR_REVISIONS` | rounds after the first draft, 0 to 5 | 2 |
| `RESUME_TAILOR_DEADLINE_MS` | overall time | 90000 |

Fixed: 8 bullets, 30 model calls per run with repeats and repairs, 8,192 output tokens per call with thinking, 32,000 characters of evidence, 25 s per call (asked once more).

## Evaluation

`npm run eval:tailor`; see the [evaluation README](../ragQualityEvals/README.md#tailoring-evaluation).
