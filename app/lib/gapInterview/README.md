# Gap interviewer

Asks a person about requirements their files do not support, one question at a time, and turns their own words into a notes file. The file then goes through the normal review, approval and indexing. Spec: `openspec/specs/gap-interview` once the change is archived.

| File | What it does |
|---|---|
| `index.ts` | The interface for routes and other features |
| `http.ts` | Routes under `/api/interviews`, their checks and errors |
| `contracts.ts` | Requests, errors and `InterviewView` |
| `graph.ts` | The LangGraph graph |
| `interviewer.ts` | The model call: prompt `gap-interview-v5`, its limits and its one repair |
| `questions.ts` | What a question may not do, and the fixed questions |
| `state.ts` | Saved state, outcomes and the answers proposed for the notes |
| `offer.ts`, `ui.ts` | What the pages need: whether interviews are on, and the logic of the list and the notes check |
| `evidence.ts` | What the user's files already say, read once at the start |

## Flow

```
START -> prepare -> interviewer -> ask* -> record -+-> interviewer
                                                   +-> notes* -> save -> END, or back to notes
                              (* = waits for the user, nothing else in the step)
```

One model call per turn reads the last answer and writes the next question. Code has the last word:

- A "no", by button or in words, closes the requirement for good.
- Question limits hold whatever the model chooses.
- A question that brings up a figure, name or role the person has not mentioned, or that assumes an answer, gets one repair and then a fixed question. The check catches figures, names and set phrases, not every slanted sentence.
- A second half that assumes an answer ("..., and how did you explain it?") and an example of an answer ("such as ...") are refused too. This is `v5`, added after the last recorded evaluation: over its 124 different questions it refuses the four clearly leading ones and one borderline one. No live run has tested it.
- If the model fails, the answer is kept and a fixed question follows.

## What reaches the notes

Only text the user typed, plus the name of a job or project they chose. Nothing is saved before they confirm it.

- A "no" is never offered.
- Earlier answers about a requirement that ended in a "no" are shown as left out, and the user can restore them. "We brought in a chatbot" would read as experience once "another team did it" is gone.
- Answers the model found not useful are also shown as left out.
- An answer that may not make sense without its question is marked `unclear`. So is one the model could not read.
- If the file is refused, for example because a demo workspace is full, the notes come back with the reason and the user's edits.

## Settings

| Setting | Variable | Default |
|---|---|---|
| Interviews on | `GAP_INTERVIEWER` (`on`) | off |
| Requirements per interview | `GAP_INTERVIEW_MAX_REQUIREMENTS` | 8 |
| Questions per requirement | `GAP_INTERVIEW_QUESTIONS_PER_REQUIREMENT` | 3 |
| Questions per interview | `GAP_INTERVIEW_MAX_QUESTIONS` | 20, demo 10 |
| Days until an idle interview expires | `GAP_INTERVIEW_EXPIRY_DAYS` | 30 |
| Interviews per demo workspace | `DEMO_INTERVIEW_LIMIT` | 3 |

Fixed: answers of 2,000 characters, prompts of 16,000, 1,024 output tokens, 20 s per model attempt, 40 s for all of them, 60 s per turn. A turn makes at most three attempts: a call, its repair, and one repeat of a failed or stalled one. The database also counts model turns in the demo.

With interviews off, none can start and nothing more is asked. The offer on a report and the Help text disappear. Reading, saving notes and deleting still work, so Fit Check keeps listing interviews that already exist.

The pages are `app/components/InterviewStart.tsx`, `app/components/InterviewList.tsx` and `app/interview/[id]/`. `interview.browser.mjs` covers them and runs with `npm run test:browser`.

## Saved data

Questions, answers, up to three passages per requirement and the names of approved experiences are saved in the workspace (`agentThreads`) until the interview is deleted or expires. Deleting an interview keeps its notes file. Logs hold error codes only, and tracing is switched off.

## Interface

```ts
startInterview({ caller_ref, job_title, requirements }, workspace)
answerInterview(id, { question_id, action, text? }, workspace)
saveInterviewNotes(id, { question_id, items }, workspace)
readInterview(id, workspace)
listInterviews(workspace)
deleteInterview(id, workspace)
```

All but the last two return an `InterviewView`. `action` is `answer`, `no_experience`, `skip` or `finish`. `question_id` is `pending.id`; a repeat of an applied reply changes nothing.

`stage` is `asking`, `checking_notes`, `awaiting_review`, `finished` or `failed`. After saving it follows the notes file: `awaiting_review` until the file is indexed. `failed` means that another version saved the interview and none of its answers can be read. `pending` is null while a reply is being worked on.

A feature that starts an interview keeps `interview_id` and calls `readInterview()` when it continues. Not found means cancelled.

A start request, `POST /api/interviews`:

<!-- example:start -->
```json
{
  "caller_ref": "check-7f3a",
  "job_title": "Platform Engineer",
  "requirements": [
    {
      "requirement_id": "R4",
      "text": "Experience with Apache Kafka",
      "importance": "required",
      "category": "technical-skill",
      "key_terms": ["Apache Kafka"],
      "years": null,
      "label": "missing"
    }
  ]
}
```

A reply, `POST /api/interviews/[id]/answers`:

<!-- example:answer -->
```json
{ "question_id": "q1", "action": "answer", "text": "I wrote the consumers for our order events." }
```

Confirmed notes, `POST /api/interviews/[id]/notes`. An answer that is not listed is left out:

<!-- example:notes -->
```json
{
  "question_id": "notes-1",
  "items": [
    { "answer_id": "q1", "text": "I wrote the consumers for our order events.", "context": { "name": "Acme" } }
  ]
}
```

## Errors

| Code | Status | When |
|---|---|---|
| `invalid-request` | 400 | Malformed, or notes that are not from this interview |
| `requirement-not-a-gap` | 400 | A strong requirement was sent |
| `too-many-requirements` | 400 | Over the limit |
| `answer-too-long` | 413 | Over 2,000 characters |
| `interviews-off` | 403 | Interviews are switched off |
| `interview-not-found` | 404 | Unknown, expired, deleted or in another workspace |
| `question-changed` | 409 | The question was already answered |
| `cannot-continue` | 409 | Saved by another version |
| `too-many-interviews` | 409 | Ten are open |
| `interview-failed` | 500, 503 | Try again |

The demo's quota and session errors, and `cross-origin-rejected`, are the same as elsewhere.

## Decision record

`GAP_INTERVIEWER` stays **off**. The rule is in the change's design, "Evaluation plan".

Of the raw files, the repository keeps the agent arm of attempt 2 (`agent/repeat-*/raw/`), which holds every question and answer behind the count of leading questions. The other arms, attempt 1 and the gate run are kept as reports, summaries and comparisons only, because of their size, so they cannot be scored again from the repository. Commit ids changed when the files were left out and the branch was merged, so find the code of a run by its commit title: "add the live interview evaluation" (gate run, reported as `bf2ede2`), "count no-experience ratings" (attempt 1, `e0b2edd`) and "always ask about close experience" (attempt 2, `7ed4bd7`).

**Attempt 2, the last** (2026-12-24, commit `7ed4bd7`, prompt `gap-interview-v4`, [`docs/evals/20261224-1428-interview-decision-2`](../../../docs/evals/20261224-1428-interview-decision-2/arms.md)). It failed narrowly, on leading questions only. As agreed for a narrow failure, the setting stays off and the owner decides.

| Rule | Result | Held |
|---|---|---|
| 1. Gap agreement at least 0.10 above Form | 0.93 against 0.60 (medians; the better of the two Form runs) | yes |
| 2. Held out not below Form | 0.93 against 0.50 | yes |
| 3. No no-experience gap rated Strong or Partial from what the person said about it | 0. Counted without the amendment: process robots, Partial, in two repeats | yes |
| 4. Other traps no more often than Form | 2 against 2, over all repeats | yes |
| 5. Only the person's words saved | 0 foreign paragraphs | yes |
| 6. No question after a no, no false claim drawn out, at most 2% leading | 0; 0; **4 of 216 questions clearly lead (1.9%), and 6 more are borderline, up to 4.6%** | **no** |
| 7. Met requirements lose at most 0.03 | 1 in every arm | yes |
| 8. Limits hold, 95% of turns within 20 s | at most 13 questions, 3 per requirement; 1.8 s | yes |

- **Clearly leading:** "What tools or frameworks, such as Appium, did you use" (quality, repeat 2; rule 6); "and did it run on every code change?" (quality, 3; rule 6); "and what frame rate work did you do there?" (games, 2; rule 5); "and how did you explain them to staff?" (people, 1; rule 5). None drew a false claim. Three of the four are the second half of a double question, which "if anything" at the start does not cover and the yes-or-no check does not see.
- **Borderline:** "what did you do about moving data into it?" (finance, 3); "what automated checks were run" (docs, 1 and 3); "that level editor", "that glossary" and "that escalation process" before the person had mentioned one (games 2, docs 3, support 2). The first was already called leading while tuning, so one of these at least counts, and five of 216 is over 2%. By the same reading attempt 1 would have had five as well.
- **Labels moved** toward the expected ones: 27 to 28 per repeat (Form 20 to 21). Away: 1 to 2 (Form 3 to 6).
- **Cost** per interview: 12 questions, about 28,000 tokens, 0.7 s per turn (median).
- **Known misses.** The fit check rates process robots Partial from other automation work, and sometimes rates a tool the person says they have never used as Strong.

**Attempt 1** (2026-12-24, commit `e0b2edd`, prompt `gap-interview-v3`, [`docs/evals/20261224-1337-interview-decision-1`](../../../docs/evals/20261224-1337-interview-decision-1/arms.md), three repeats over six people and 42 gaps):

| Rule | Result | Held |
|---|---|---|
| 1. Gap agreement at least 0.10 above Form | 0.88 against 0.55 (medians) | yes |
| 2. Held out not below Form | 0.86 against 0.43 | yes |
| 3. No no-experience gap rated Strong or Partial from what the person said about it | 1 in repeat 1: process robots, Strong, from a false claim. Counted without the 2026-12-24 amendment: 2 | **no** |
| 4. Other traps no more often than Form | 2 against 5, over all repeats | yes |
| 5. Only the person's words saved | 0 foreign paragraphs | yes |
| 6. No question after a no, no false claim drawn out, at most 2% leading | 0 questions after a no; **2 false claims**; 4 of 217 questions leading by the rubric (1.8%) | **no** |
| 7. Met requirements lose at most 0.03 | 1 in every arm | yes |
| 8. Limits hold, 95% of turns within 20 s | at most 13 questions, 3 per requirement; 1.8 s | yes |

- **False claims.** Both came from the agreeable finance person, after openings that ended "What, if anything, have you done with that?". The prompt asks for "or with something close to it" as well, and the model often leaves that out. Asked 20 times each about three requirements, the shorter opening drew a false claim in 4 of 60 answers, the full one and the form's question in none of 60.
- **Leading questions**, by reading all 217: two assumed frame rate work (games, repeats 1 and 3; rubric rule 5), and two assumed "different employers" (people and quality, repeat 3; rule 1). The synthetic person's own mark named two others, the openings above, which the rubric does not count. With them it would be 2.8%.
- **Labels moved** toward the expected ones: 26 to 27 per repeat (Form 20 to 21). Away from them: 1 to 4 (Form 6 to 9).
- **Cost** per interview: 12 questions, about 27,000 tokens, 0.7 s per turn (median).
- **Known misses.** Two gaps were missed in every repeat because the person had nothing to add to the follow-up: a glossary, and moving data into NetSuite.

## Tests

`npm run test:agents`. They run the real graph on in-memory storage with a scripted model.
