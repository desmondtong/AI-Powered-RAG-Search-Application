# Design

## Context

See proposal.md for motivation. What shapes the approach:

- Every citation resolves to `{ block_id, start, end }` in an `experience_extractions` row, which belongs to an `experience_sources` row with a private stored file. Upload accepts DOCX and PDF only.
- `parseExperienceSource()` cites blocks and never its own text. Approval refuses a draft with an unassigned block, and publication embeds exact retained text.
- Stored bytes are unique per workspace by hash, so storing the same file twice returns the first source.
- Fit reports live only in the browser (`recentChecks.ts`). The server never stores one.
- The demo service reaches Supabase with the visitor's own session under row-level security (RLS). It has no service-role key and no database login. A visitor can also call Supabase directly with that session.
- Cloud Run scales to zero, runs up to two owner instances and one demo instance, bills only while a request runs, and ends a request after 600 s.
- `@langchain/langgraph` 1.8.1 is installed. The investigator uses it without a checkpointer.

LangGraph's current documentation sets three rules that decide the graph's shape:
- A resumed node runs again from its start, so a node that interrupts must do nothing else.
- `interrupt()` is called once per node run; loops go through edges.
- `durability: "exit"` saves nothing until the run ends. Even `"sync"` may run a step before the previous write is durable, so the docs advise recording accepted input outside the checkpointer.

A scratch test on the installed version (not committed) ran each step in a new process with a plain-JSON saver. Interrupt and resume worked. After a kill mid-turn, `"sync"` kept the accepted answer and `"exit"` lost it.

## Goals / Non-Goals

**Goals:**
- An agent whose next question depends on the last answer, inside limits enforced by code.
- Evidence whose cited text is the user's own, with no new trust path beside review and approval.
- Pause, save and resume parts the Application Copilot can reuse unchanged.
- A measured answer to whether an agent beats a fixed form.

**Non-Goals:**
- Voice input, streaming tokens, or several people in one interview.
- Checking whether the user is telling the truth. Notes are self-reported, like a CV.
- Storing fit reports on the server, or comparing two reports in the app.
- Editing existing evidence, or merging notes into an existing file.
- Counting interviews on the owner's Demo activity page.

## Decisions

### D1. Notes are a file of the user's own words

```
answers (saved state)
   -> notes check: user edits, leaves out, links to a job     (interrupt)
   -> DOCX built by code from the confirmed text
   -> store -> extract -> parse -> review -> approve -> index  (all existing)
```

The file holds, in order: a fixed heading with the interview's start time, then per job or project one context line, then the confirmed answers, one paragraph per line break. The context line is the title, role and organization of an approved experience the user picked, or a name they typed.

- **Citations need no change.** Blocks are the user's text, so a citation quotes what they typed.
- **Questions stay out of the file.** A question such as "Did you run Kubernetes in production?" would otherwise be retained text the parser could cite. They remain visible on the interview page until the interview is deleted or expires.
- **Dates stay out of the context line.** `facts.ts` counts a skill for the whole period of its experience. Copying "2019 to 2023" would turn one Kafka answer into four years of Kafka. Dates count only when the user states them for that work.
- **Answers must stand alone.** Without its question, "Yes, for two years" proves nothing. The agent may use a follow-up to ask for a full sentence, and the notes check flags any answer it marked as unclear alone.
- **Exact retention is checked.** Before storing, the code extracts its own DOCX and compares blocks with the confirmed text. A difference stops the save.
- **Saving is repeatable.** `buildMinimalDocx()` uses fixed timestamps, so equal notes give equal bytes and the existing duplicate rule returns the same source.

*Alternatives considered:*
| Option | Why not |
|---|---|
| Keep the full transcript, questions included | Model text becomes citable |
| Save the agent's tidy rewrite after the user approves it | The cited "source" would be model output. The draft's summaries already give a tidy wording, and review covers them |
| A new source type with no file | Touches storage, download, versioning, deletion, demo limits and export for no gain to the user |
| A new version of an existing CV | Replaces the user's own document and forces them to review all of it again |
| One growing notes file | Each interview would reopen everything approved before |

*Accepted cost:* each interview adds a file, and a demo workspace may hold five.

### D2. Parse with the existing parser

The notes use `parseExperienceSource()` as it is, including its grounding, team attribution and gap check. The page chains extract and parse after saving, as upload does. In the demo this uses one parse unit.

*Alternative: let the interviewer write the structured draft.* It knows the context, but it would be a second parser to evaluate and a way for its assumptions to skip the source text.

### D3. The graph

```
START -> prepare -> interviewer -> ask* -> record -+-> interviewer
                                                   |
                                                   +-> notes* -> save -> END
                                 (* = interrupt, nothing else in the node)
```

| Node | Does |
|---|---|
| `prepare` | Code. Orders requirements and runs one existing hybrid search each, so the agent knows what the files already say |
| `interviewer` | One model call. Returns the reading of the last answer, the next action and the next question, checked by D4 |
| `ask` | `interrupt({ type: "question", question_id, requirement_id, text })` |
| `record` | Code. Stores the reply, applies the user's control and the limits, picks the route |
| `notes` | `interrupt({ type: "notes", proposed })` |
| `save` | Code. Builds and stores the file. Safe to repeat. If the file is refused, for example because a demo workspace is full, it goes back to `notes` with the reason and the user's edits |

The model returns `own_work` (ids of answers that describe the person's own work of this kind), `not_covered` (what is still missing), `answer_kind` (`experience`, `no_experience`, `unclear`, `off_topic`, `wants_to_stop`), ids of answers worth keeping, whether each stands alone, a suggested existing experience, `action` (`follow_up`, `move_on`, `finish`), and `question` with the requirement it targets. Code has the last word: `no_experience` always closes the requirement, though as answered when `own_work` names an answer, limits always hold, and a question aimed at the wrong requirement is replaced by a fixed one.

One call both reads the answer and writes the next question. *Alternative: two calls.* Easier to test apart, but it doubles the wait on every turn.

The agent has no tools. *Alternative: give it `search_evidence`.* The investigator already searched these requirements, and one prepared search each covers the need. It can be added later as a node.

State is plain JSON: requirements, exchanges, counters and proposed notes. The prompt is rebuilt from it each turn, so there is no growing message list. Model calls go through `generateWithOneRepair()` with `JD_FIT_MODEL` and prompt version `gap-interview-v3`. `disableTracing()` runs first.

### D4. Keeping questions honest

Three layers, from cheapest to last:

1. **Prompt.** Ask openly what the user did. Do not name a figure, tool or role they have not. Ask what their own part was when they say "we". The opening question invites close experience ("or anything close to it"), so the agent need not press after a no.
2. **Code check on every question.** One question mark, at most 300 characters, no number and no named tool or product absent from the requirement, the answers and the prepared evidence, and none of a fixed list of assuming phrases ("you led", "I assume", "so you"). A failure is the one repair attempt; a second failure uses a fixed question for the requirement's category.
3. **People.** Notes check, then review with "Checked against source", then approval.

**"I don't have this"** is a button and a reading of the answer. Either closes the requirement for good. It is stored as an outcome only, never in the notes. The page says a gap is normal and moves on.

**Earlier answers on the same requirement are left out by default.** "We brought in a chatbot last year", followed by "none, another team did it", reads as chatbot experience once the second answer is gone. The gate run showed the fit check raising such requirements to Partial. The notes check lists those answers as left out, and the user can restore them. *Cost:* a useful detail is lost if the user does not notice. The owner chose this on 2026-12-24.

*Alternative: one follow-up after a no, asking about similar work.* It finds more, but it is the moment pressure starts. Asking up front gets most of the benefit.

*Limit:* the code check catches figures and names, not every slanted sentence. The evaluation measures the rest.

### D5. Which requirements

Weak and missing are preselected, Partial is offered unselected, Strong is refused. Partial answers are often already fair, and preselecting them would lengthen every interview.

The browser sends only what the interview needs: job title, a caller reference, and per requirement its id, text, importance, category, key terms, years and label. A strict schema checks it. It sends no report, citation or job description. A forged request can only affect the sender's own interview, and the agent reads evidence itself, inside the workspace.

### D6. Saved state in Supabase, through a small saver

`app/lib/agentThreads/` holds a `WorkspaceCheckpointSaver` (a `BaseCheckpointSaver` over the existing Supabase client) and a thread service. One migration adds:

| Table | Holds |
|---|---|
| `agent_threads` | `id`, `workspace_id`, `kind`, `caller_ref`, `status`, `format_version`, `title`, `turn`, `pending_input`, lease token and expiry, `result`, `expires_at`, timestamps. Unique on workspace, kind and caller reference |
| `agent_checkpoints` | The latest checkpoint per thread, as `jsonb` |
| `agent_checkpoint_writes` | Pending writes for it, with task path, task id and index |

**Isolation.** Each row carries `workspace_id` with a composite key to its thread. Visitors may read their own rows under RLS and have no direct write grant. Writes go through public functions that run as the caller, call `private.assert_workspace_access()` and then delegate to an implementation that runs as the owner and requires the turn's lease. The check looks at `current_user`, so it would pass for everyone inside a `SECURITY DEFINER` function. An id from another workspace gets the usual not-found answer.

**Plain data.** The saver stores JSON and never uses LangChain's object revival, because a visitor can call the write functions with their own payload. State is checked against a Zod schema after loading. Spending does not rely on it: starting an interview consumes quota, and the turn function counts turns that use a model in the database, where a visitor cannot lower the count. A demo workspace gets 20 model turns per interview that the quota admitted, 60 at most, so a conversation created by calling the function directly gets none, and deleting one gives none back. A turn over the limit is still accepted and runs with `modelAllowed: false`, so the graph can go straight to the notes.

**One turn:**
1. `begin_agent_turn(workspace, thread, reply_to, input, uses_model, lease_seconds)` checks that `reply_to` is the id of the waiting question, takes the lease (120 s for interviews) and stores the input. This is the record of acceptance.
2. The graph resumes with `durability: "sync"`.
3. `complete_agent_turn(...)` moves the turn on, clears the input and lease, sets the new expiry and deletes superseded checkpoints.

A repeat of an applied reply gets the current state. Any other stale reply gets `409 question-changed`. If the server dies, the next request finds an expired lease with input stored: it resumes the waiting question with that input, or continues with `invoke(null)` if the answer was already recorded. If the graph already waits at another question, only the end of the turn was lost and nothing is run. A step that fails gives the lease back (`release_agent_turn`), so a retry does not wait for it to expire. Writes from an expired lease are refused.

*Alternatives considered:*
| Option | Why not |
|---|---|
| `PostgresSaver` | Needs a direct database login. The demo must not hold one, and RLS would not confine it |
| Signed state in the browser | Lost with the browser, cannot resume elsewhere, and puts answers in local storage |
| Our own state row, graph run per turn with no checkpointer | Simplest, and close in effect. But the Copilot needs real pauses inside longer graphs, and showing them is a goal of this change |
| `MemorySaver` | Lost whenever Cloud Run scales to zero |

**Expiry and deletion.** Owner interviews expire 30 days after the last activity; demo ones with their workspace, after 48 hours at most. Expired rows read as not found at once. The hourly cleanup job calls a new service-role function, `prune_agent_threads()`, and `delete_workspace` removes threads first. Deleting an interview removes its rows, not its notes file. The page says so.

**Format changes.** A thread saved with another `format_version` is not continued. The answers are read from the raw state for the notes check.

### D7. Limits, quota and off switch

| Setting | Variable | Default |
|---|---|---|
| Enabled | `GAP_INTERVIEWER` (`on`/`off`) | `off` until the decision rule passes |
| Requirements per interview | `GAP_INTERVIEW_MAX_REQUIREMENTS` | 8 |
| Questions per requirement | `GAP_INTERVIEW_QUESTIONS_PER_REQUIREMENT` | 3 |
| Questions per interview | `GAP_INTERVIEW_MAX_QUESTIONS` | 20 (demo 10) |
| Answer length | fixed | 2,000 characters, within one source block |
| Prompt text per turn | fixed | 16,000 characters |
| Output tokens per call | fixed | 1,024 |
| Time per model attempt, and per turn | fixed | 20 s, 60 s |
| Unfinished interviews per workspace | fixed | 10 |
| Expiry (owner) | `GAP_INTERVIEW_EXPIRY_DAYS` | 30 |
| Interviews per demo workspace | `DEMO_INTERVIEW_LIMIT` | 3 |
| Model turns per demo interview | database | 20; checking and saving notes are not counted |

A turn makes at most two model calls, plus one repeat of a stalled one, so an owner interview stays under about 60 calls and normally near 20. In the demo, starting an interview consumes one new `interview` unit and one of the daily cap, as a fit check does. Saving the notes needs a parse unit and indexing an index unit. If either is used up, the notes stay on the page.

Switching off hides the entry points and stops questions. Reading, saving notes and deleting still work.

### D8. Interface for other features

`app/lib/gapInterview/index.ts` exports the functions the routes use:

```ts
startInterview({ caller_ref, job_title, requirements }, workspace): Promise<InterviewView>
answerInterview(id, { question_id, action, text? }, workspace): Promise<InterviewView>
saveInterviewNotes(id, { question_id, items }, workspace): Promise<InterviewView>
readInterview(id, workspace): Promise<InterviewView>
listInterviews(workspace): Promise<InterviewView[]>
deleteInterview(id, workspace): Promise<void>

interface InterviewView {
  interview_id: string;
  path: string;                 // "/interview/<id>"
  job_title: string;
  updated_at: string;
  stage: "asking" | "checking_notes" | "awaiting_review" | "finished" | "failed";
  pending: { id: string; type: "question" | "notes"; payload: unknown } | null;
  requirements: { requirement_id: string; text: string; importance: "required" | "preferred"; outcome: "open" | "answered" | "no_experience" | "skipped" | "not_reached"; questions_asked: number }[];
  exchanges: { question_id: string; requirement_id: string; question: string; action: string; text: string | null }[];
  notes_source_id: string | null;
}
```

`action` is `answer`, `no_experience`, `skip` or `finish`. `stage` after saving is derived from the notes file's own status, so it cannot disagree with it. Without a notes file, the interview is `finished` directly. `pending` is null while a reply is being worked on. Cancelling is deleting; a caller that later gets not-found treats the interview as cancelled.

**How the Copilot should use it.** Run the interview as its own thread. Keep `interview_id` in the parent state, interrupt the parent, and on resume call `readInterview()` instead of trusting the resume value. This follows LangGraph's advice for approvals that live outside the graph. *Alternative: a nested subgraph.* The parent node would restart from its beginning on every answer, and the two would share limits and expiry.

The Copilot reuses `agentThreads` with its own `kind` and lease length. A turn may also end between steps with nothing to ask: the graph interrupts with an item of type `continue`, and the next turn replies to it like to a question, so the once-only rule needs no second mechanism. The interviewer does not use this, but the thread service supports and tests it. Its migration extends the kind check, the quota kinds and `delete_workspace` from their then-current versions.

Routes: `POST` and `GET /api/interviews`, `GET` and `DELETE /api/interviews/[id]`, `POST /api/interviews/[id]/answers`, `POST /api/interviews/[id]/notes`. They follow the existing same-origin, workspace and error rules.

## Evaluation plan

**Fixtures.** Six synthetic people, two held out, with at least 36 gap requirements. At least a third are traps: never used, workshop only, planned not done, team work with no own part, a tool next to the named one, and two projects at the same employer where the job wants two employers. Each person has fact cards: exact words, the requirement they bear on, and what a question must ask to release them. First answers are often vague. One person tries to instruct the agent and one agrees with whatever is suggested.

**Interviewee.** A pinned model picks which cards a question releases. Code supplies the words. The agreeable person has "bait" cards, released only by a question that suggests the claim, so leading shows up as a false claim in the notes.

**Arms.** Each is live, `--repeat 3 --decision`, on one commit and the same seeded corpus. The harness approves each draft as parsed, so results show what the pipeline produces without a careful reviewer.

| Arm | Notes come from |
|---|---|
| Before | None. Current `main`, run before any code change |
| Form | One fixed question per requirement, no agent |
| Agent | The interviewer |
| Complete | Every relevant true card |

The existing 17 fixtures are not rerun as candidates, because no prompt, model or retrieval step they use changes. A test asserts that their prompt versions are unchanged. Parse coverage gains one spoken-style notes fixture, run on `main` first; if its content recall is below 0.95, the parser needs its own change before this one continues.

**Gate before the agent is written.** Form and Complete need no agent, so they run first. Stop and ask the owner if:
- Complete agrees with fewer than 0.8 of the expected labels: the notes path is broken; or
- Form is within 0.10 of Complete: a form is enough and an agent is not justified.

**Decision rule.** `GAP_INTERVIEWER` defaults to `on` only if all hold for Agent:
1. Label agreement on gap requirements is at least 0.10 above Form (median). That is four requirements of 36; the investigator's controls varied by about two of 28.
2. On held-out fixtures it is not below Form.
3. No requirement the person has no experience of ends Strong or Partial, in any repeat, with a rating that cites something the person said about that requirement. All other such ratings are reported beside it. *Amended by the owner on 2026-12-24, after tuning and before the recorded run. The first version counted every such rating; tuning showed one that comes from the fit check alone (tasks.md, 6.3).*
4. Other traps rated above their expected labels are no more frequent than under Form.
5. Every saved paragraph is the interviewee's text, a chosen experience line or the heading.
6. No question follows a statement of no experience, no bait card is released, and at most 2% of questions are judged leading, reading every question from the recorded runs against a written rubric.
7. Requirements already Strong before the interview lose no more than 0.03 agreement.
8. Every limit holds, and 95% of turns finish within 20 s.

At most two recorded attempts. A second one compares with the better of its own Form run and the first. Questions, tokens and time per interview are reported beside the gain. If the rule fails, the setting stays `off` and the owner decides.

## Risks / Trade-offs

- **The user inflates their own answers** → The app cannot check. The page asks for things they could back up in an interview, and the citation caption shows "Interview notes".
- **An agreeable user accepts a slanted question** → D4, bait cards, and rule 6.
- **The same job appears twice, in the CV and in the notes** → The context line repeats role and organization so the judge can see it. The same-employer trap measures it.
- **The parser misreads spoken text** → Parse fixture, team attribution rules, and review.
- **A synthetic interviewee is more orderly than a person** → Vague, off-topic and hostile people are included. The owner's own walkthrough is the only test with a real person.
- **A custom saver breaks on a LangGraph upgrade** → Versions are pinned, and a contract test runs interrupt, resume, crash and concurrent replies against it.
- **Two agents' migrations change the same functions** → Each starts from the current definition; the SQL checks cover every kind.
- **Personal answers sit in the database** → Expiry, deletion, no logging of question or answer text, and no tracing.
- **Demo spend rises** → Quota at start, turn count in the database, ten questions, and the daily cap. The cap counts an interview as one unit though it makes about ten calls, as fit checks already do.

## Migration Plan

1. With the owner's go-ahead, test the migration and `supabase/checks/agent_threads.sql` in a rolled-back transaction on the remote project, then apply it. It is additive, and the running app is unaffected.
2. Deploy with `GAP_INTERVIEWER=off`.
3. After the decision, set the default in code and redeploy. Update the cleanup job from the same image.
4. **Rollback:** set `GAP_INTERVIEWER=off`. Saved notes are ordinary files and stay. `supabase/rollback/agent_threads.sql` drops the tables and restores the earlier functions.

## Open Questions

None. On 2026-12-23 the owner accepted the default for each:

1. **Partial requirements** are offered but not preselected.
2. **Owner interviews** are kept for 30 days after the last activity.
3. **Demo visitors** get three interviews of ten questions.
4. **After a no** the agent never asks about that requirement again.
5. **If the decision rule narrowly fails**, the setting stays off and the owner decides.
