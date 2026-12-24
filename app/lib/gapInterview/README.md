# Gap interviewer

Asks a person about requirements their files do not support, one question at a time, and turns their own words into a notes file. The file then goes through the normal review, approval and indexing. Spec: `openspec/specs/gap-interview` once the change is archived.

| File | What it does |
|---|---|
| `index.ts` | The interface for routes and other features |
| `http.ts` | Routes under `/api/interviews`, their checks and errors |
| `contracts.ts` | Requests, errors and `InterviewView` |
| `graph.ts` | The LangGraph graph |
| `interviewer.ts` | The model call: prompt `gap-interview-v1`, its limits and its one repair |
| `questions.ts` | What a question may not do, and the fixed questions |
| `state.ts` | Saved state, outcomes and the answers proposed for the notes |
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

With interviews off, none can start and nothing more is asked. Reading, saving notes and deleting still work.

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

## Tests

`npm run test:agents`. They run the real graph on in-memory storage with a scripted model.
