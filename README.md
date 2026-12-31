# JD Fit Check

*Source-cited RAG for job-fit analysis. Every claim in the report quotes an exact, human-approved sentence from the candidate's own documents.*

[![CI](https://github.com/desmondtong/AI-Powered-RAG-Search-Application/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/desmondtong/AI-Powered-RAG-Search-Application/actions/workflows/ci.yml)

You upload your own experience files (DOCX or selectable-text PDF), review the source-grounded draft the app extracts from each one, and approve and index it as evidence. You then paste a job description, and the app rates each requirement Strong, Partial, Weak or Not in your files yet against that approved evidence, citing the exact source sentence behind every claim.

<!-- DEMO VIDEO: Desmond will drag the MP4 in here via the GitHub web editor, or replace with a YouTube thumbnail link. Until then, the two GIFs below stand in for it. -->

**Uploading experience:** upload → extract and parse → review source-backed fields → approve → index.

![Uploading an experience file and taking it through extract, parse, review, approve and index](docs/images/demo-upload-experience.gif)

**Running a JD Fit Check:** paste a job description → cited report → a claim downgraded for lacking valid evidence → "Open in source".

![Pasting a job description, reading the cited fit report and opening a citation in its source file](docs/images/demo-fit-check.gif)

![Fit report: a computed verdict, a Required/Preferred bar whose legend filters the cards, and requirements grouped Strong, Partial, Weak and Not in your files yet, each quoting its source sentence](docs/images/fit-report.png)

> **Try the demo:** [jd-fit-check-demo-229321594006.australia-southeast1.run.app](https://jd-fit-check-demo-229321594006.australia-southeast1.run.app/?ref=gh). No sign-in: each visitor gets a private workspace with a fictional sample profile, deleted after 48 hours. Every row carries a workspace id, and row-level security confines a visitor's session to their own workspace, so visitors never see each other's files or the owner's. The owner's app runs as a separate service behind Google Identity-Aware Proxy.

## Highlights

- **Grounded extraction.** Gemini must cite the source for every field and evidence item, and must account for every block in the file. Citations are resolved in code to exact retained text, never to the model's wording, and inexact matches are flagged for review.
- **Human approval gate.** Only reviewed, approved content is indexed, so nothing unreviewed is ever retrievable.
- **Hybrid, experience-level retrieval.** Keyword search on exact tool names is fused with vector search (Reciprocal Rank Fusion). The judge then reads the best-matching experiences whole, with computed years-of-experience and education facts.
- **Parent/child chunking with separate embedding and citation text.** Small spans are matched with contextual headers, while citations quote the untouched source text.
- **Deterministic citation validation.** Strong and Partial ratings without a valid citation are downgraded to Missing after one repair attempt, and the report says so.
- **An agent double-checks doubtful ratings.** A LangGraph agent re-examines requirements not rated Strong, and Strong ones with linked conditions. It chooses its own lookups (search again, list experiences, read one whole, compute years), can lower a rating as well as raise it, and passes the same citation checks. On 28 test requirements, most of them linking several conditions, label agreement rose from 0.71 to 0.93 (medians of 3 live runs, same code with the agent off and on). It missed the 0.15 gain I had set over every earlier run by one requirement, and I turned it on anyway; the [decision record](app/lib/jdFit/README.md#investigator-decision-add-evidence-investigator-2026-12-23) has both.
- **An interviewer that writes down what your files leave out (off by default).** A second LangGraph agent asks about the gaps in a report, one question at a time, and saves only the user's own words as a notes file, which then goes through the same review and approval. In a recorded evaluation with six simulated people, 42 gap requirements matched the expected rating 0.93 of the time after the interview, against 0.60 after a plain form and 0.33 before (medians of 3 live runs), with no false claim saved. It narrowly missed one of its rules, because 2% to 5% of its questions hinted at an answer, so it stays off until I switch it on; the [decision record](app/lib/gapInterview/README.md) has the details.
- **Resume bullets from two agents, a writer and a critic.** One agent drafts bullets from the evidence a report approved. A separate one splits each bullet into claims and must quote the proof for each; code checks the quotes and decides the verdict. Rejected bullets go back to the writer, up to twice, or are left out with the reason. I tested it against single-agent versions with pass rules set in advance, on ten realistic invented cases, three runs each: two AI judges found 4 of 155 bullets faulty with the critic, 8 of 163 when the writer reviewed itself, and 16 of 170 with no critic. It met all six rules but missed a side check on an easier set by one bullet, and when I labelled 30 bullets myself I agreed with only 3 of the 10 that both judges called faulty. I turned it on knowing both; the [decision record](app/lib/resumeTailor/README.md#decision-record-2026-12-31) has the details.
- **The job description is data, not instructions.** Prompt injection inside a JD ("rate this candidate 100%") has no effect.
- **Isolated workspaces for a public demo.** Every row carries a workspace id that every function checks, and row-level security confines each anonymous visitor's session to their own workspace, so the demo shares a database with the owner's data without exposing it.
- **Atomic, resumable re-indexing.** Embeddings are checkpointed, and one transaction swaps the new version in; the previous version stays searchable until then.
- **Offline RAG-quality eval with 8 metrics gating CI**, plus opt-in live, parse-coverage and whole-library "ceiling" evals. Every pipeline change is measured against a baseline before it ships.

**Tech stack:** Next.js 16 · React 19 · TypeScript · Supabase (Postgres + pgvector HNSW + full-text search, Storage, RLS, anonymous Auth) · Gemini (`gemini-embedding-001` at 1536 dimensions, `gemini-3.5-flash-lite` for generation) · LangGraph + LangChain (evidence investigator, gap interviewer, resume writer and critic) · Playwright · GitHub Actions · Docker · Cloud Run · IAP

## How it was built

The project is spec-driven with [OpenSpec](https://github.com/Fission-AI/OpenSpec): every feature started as a proposal, a design and a task list, and all of them are in [`openspec/`](openspec/), with completed changes under [`openspec/changes/archive/`](openspec/changes/archive/) and the resulting specs under [`openspec/specs/`](openspec/specs/). I wrote the proposals and designs and reviewed the generated plans and the critical code; an AI coding agent wrote the implementation.

## Roadmap

I built this to learn RAG in depth. The evidence investigator is its first agentic step, the gap interviewer, built but off by default, is the second, and the resume writer and critic are the first multi-agent workflow. Next, I plan an assistant that uses all of them for one job application, keeping the rule that every claim cites approved evidence.

## Pages

The top bar has three destinations (Fit Check, Experience and Help), a pill counting the indexed files, and an account avatar whose menu sets the appearance and opens Settings.

- **Fit Check** (`/`). Paste a job description and choose "Evaluate fit". The report opens with a computed verdict and a Required/Preferred bar whose legend filters the cards, groups requirements as Strong, Partial, Weak or Not in your files yet, and cites the exact sentence in your file for every claim. "Open in source" opens that sentence on the file's page, and "Back to report" returns to it. "New check" clears the page for another job description, the "Recent (N)" menu reopens the last few checks kept in your browser, and a report can be copied as a plain-text summary or printed. "Draft resume bullets" writes bullets from the Strong and Partial requirements, grouped by experience, each with its sources and a copy button. Drafts that failed the check are listed under "Left out" with the reason.
- **Interview** (`/interview/[id]`, only while `GAP_INTERVIEWER=on`). Started from a report by choosing its partial, weak or missing requirements. Each question can be answered, closed with "I don't have this" or skipped, and the interview can be finished at any time and resumed later from Fit Check. "Check your notes" then lets you edit or leave out each answer before "Save notes" creates the notes file and opens it for review.
- **Experience** (`/experience`). Upload a DOCX or selectable-text PDF in the "Upload experience file" drop zone. Each file then has its own page, `/experience/[id]`, that walks it through six stages: Upload, Extract, Parse, Review, Approve and Index. Indexing starts only when you choose "Index now". After uploading several files at once, "Process all" extracts and parses them in turn, and "Index all approved" indexes every approved file. To update a file you already indexed, such as a newer CV, choose "Upload new version": the file keeps its place, and the indexed version stays searchable until the new one is indexed. The list's "How it works" link opens the stage explanation on the Help page.
- **How it works** (`/how-it-works`, from Help's "How the matching works" section). An interactive explainer of the whole RAG pipeline. It follows one synthetic sentence from upload to a cited claim across three acts (Ingest, Index, Retrieve and judge), with step-through figures for extraction, quote resolution, chunking, embedding, hybrid search with Reciprocal Rank Fusion, context packing, computed facts and validation. It reads no user data, and a test keeps its numbers equal to the pipeline's configuration.
- **Help** (`/help`). How to use each feature: Fit Check, the six Experience stages, reviewing a draft (including keyboard shortcuts), Settings and how the matching works, plus a "When something goes wrong" troubleshooting section, with an "On this page" list. New features add their how-to here.
- **Settings** (`/settings`, from the account menu). Appearance: Auto (follows your device, the default), Light or Dark, also available straight from the account menu. "Show technical report details" (off by default) adds the model, prompt versions and retrieval counts under each Fit Check report. Both are saved in the browser.

On the public demo, a banner says the workspace is private and when it will be deleted, and the account menu shows "Demo visitor". The Experience drop zone adds "Use a sample file", caps uploads at 2 MB, and warns against uploading confidential documents, because files are processed by Gemini.

![Experience list: two indexed files, each with its six-stage progress dots](docs/images/experience-list.png)

![How it works: the hybrid search figure, where keyword search lifts the exact-term passage into the top results](docs/images/how-it-works.png)

## How the evidence index works

JD Fit Check is a retrieval-augmented pipeline with one unusual rule: the model never gets to invent evidence. Every passage it can cite is an exact, human-approved excerpt of a file you uploaded, and every citation points back to the character offsets that excerpt came from.

The pipeline has two halves. Indexing turns an uploaded file into searchable chunks. Evaluation turns a job description into a cited report. The tables involved fall into two groups: a **registry** that tracks each file through its stages, and the **evidence index** that search reads. One mapping table links them.

### Indexing: from file to vectors

```mermaid
flowchart LR
    A[DOCX / PDF] -->|Extract| B[Source blocks<br/>retained verbatim]
    B -->|Parse with Gemini| C[Draft experiences<br/>+ evidence items]
    C -->|Review & Approve| D[Approved revision<br/>content hash frozen]
    D -->|Index| E[Parents + children]
    E -->|Embed children| F[(document_chunks<br/>1536-d vectors)]
```

1. **Upload.** The file goes into the private `experience-sources` storage bucket, and a row in `experience_sources` records its name, type, byte hash and storage path. This row is the file's identity for the rest of its life, and "Upload new version" swaps in a new file under the same row rather than creating another; its `status` column moves through the stages below, and its pointer columns (`latest_extraction_id`, `latest_draft_revision_id`, `latest_approved_revision_id`, `active_revision_id`) always say which version is which.

2. **Extract.** The file's text is split into ordered source blocks and saved as one `experience_extractions` row, with a text hash and parser version. These blocks are never modified; everything downstream refers to them by `{ block_id, start, end }`.

3. **Parse.** Gemini reads the blocks and proposes a structured draft: one or more *experiences* (a `project`, `general-experience` or `education` entry), each with source-backed fields (title, organization, role, period, technologies) and *evidence items* of kind `background`, `goal`, `scope`, `responsibility`, `contribution`, `challenge`, `decision`, `outcome` or `reflection`. Each evidence item also lists the skills its text names. The model must account for every block, either by citing it or by marking it `structural` (a title or heading) or `excluded`. It cites by quoting the source or by referencing a whole block. The app resolves every reference to exact retained text and offsets. Quotes that don't match exactly are resolved to the original text or to the whole block and flagged for review. The model's text is never substituted. If any blocks are still unaccounted for, one bounded **gap check** call tries to place them. The result is saved as a `draft` row in `experience_revisions` (schema version 2), with the model and prompt version that produced it.

4. **Review.** Your edits update the same revision row's `draft_json`, bumping `draft_version` so two stale tabs can't overwrite each other. Every block that is unassigned, structural or excluded can be rescued with "Add to …" (a new evidence item spanning the block) or excluded on purpose. Any selected passage can also be attached to an existing evidence item or start a new one in any experience. Approval requires every block to be cited or to carry a disposition, so nothing is dropped silently.

   ![Review stage: the source document on the left with every evidence span underlined, the approval checklist and source-backed fields on the right](docs/images/experience-review.png)

5. **Approve.** The revision row gets its `approved_json`, a content hash and `approved_at`, and its status becomes `approved`. From here it is frozen: a later edit creates a *new* draft revision copied from this one, rather than changing it.

6. **Index.** The approved revision is planned into *parents* and *children*:
   - A **parent** is the full context of one experience: its referenced source spans, joined in document order and capped at 12,000 characters. Different experiences never share a parent. Only experiences with at least one evidence item get a parent; one without evidence (an education entry with only a context paragraph, say) stays in the approved content for computed facts but adds nothing to search.
   - A **child** is one evidence item's exact span, kept whole up to 1,600 characters; a longer span is cut near 1,200 characters at the latest natural break before that point (usually a space, so a cut can fall mid-sentence). Its `child_text` is byte-for-byte the source text; this is what a citation will quote.
   - Each child also gets an `embedding_text`: short headers from source-backed fields (type and title, organization, role, period, technologies, evidence kinds and skills), then the child text. Only the embedding text is vectorised, so retrieval benefits from context the raw quote lacks, while the quote itself stays pristine.

   ```
   embedding_text                              child_text (what gets cited)
   ──────────────────────────────────────      ──────────────────────────────────
   Project: Atlas                              Built TypeScript REST APIs for
   Organization: Northwind                     billing, cutting p95 latency 40%.
   Role: Backend engineer
   Period: 2022 – 2024
   Technologies mentioned: TypeScript, Postgres
   Evidence kind: contribution
   Skills: REST APIs, latency optimisation

   Built TypeScript REST APIs for
   billing, cutting p95 latency 40%.
   ```

   Each `embedding_text` is embedded with `gemini-embedding-001` (task type `RETRIEVAL_DOCUMENT`, 1536 dimensions). Embeddings are prepared three at a time and checkpointed in `experience_index_staging`, so an interrupted index resumes rather than restarts. Checkpoints left under an older plan are discarded and re-embedded rather than reused. When every chunk is staged, one transaction publishes the result: it inserts the `parent_documents` and `document_chunks` rows, records which parents belong to this revision in `experience_revision_parents`, deletes the previous version's parents (their chunks cascade), points `experience_sources.active_revision_id` at the new revision, and clears the staging rows. If anything fails, the previous version stays live and searchable.

### What search can see

Search never looks at the registry's drafts or history. It follows one chain of pointers from each live file to its chunks, and only chunks reachable this way can be retrieved:

```mermaid
flowchart LR
    S["experience_sources<br/>deleted_at IS NULL"] -->|active_revision_id| R["experience_revisions<br/>status = indexed"]
    R -->|experience_revision_parents| P[parent_documents]
    P -->|parent_id| C["document_chunks<br/>embedding ⟷ query"]
```

A draft, a superseded version, or a deleted file is simply not on the chain, so nothing from it can be cited. Every search also names a workspace, and the chain starts only from that workspace's files (see [Workspaces](#workspaces)).

### Evaluation: from job description to cited report

```mermaid
flowchart TD
    JD[Job description] -->|Gemini| R[Typed requirements<br/>category, key terms, retrieval query]
    R -->|embed query + key terms| H[Hybrid search<br/>vector ⊕ keyword, fused with RRF]
    H -->|group hits by experience| X[Best 3 experiences per requirement<br/>read whole]
    R -->|years / education| F[Computed facts<br/>from approved periods and degrees]
    X --> C["Context per batch: experiences X1, X2, …<br/>passages E1, E2, …"]
    F --> C
    C -->|Gemini, batches of 10| L[Fit label per requirement<br/>citing passage handles]
    L -->|deterministic validation| D{Doubtful?}
    D -->|no| REP[Report: Strong / Partial / Weak / Missing]
    D -->|yes, up to 8| I[Investigator agent<br/>LangGraph loop over read-only tools]
    I -->|same validation| REP
```

1. **Requirements.** A Gemini call extracts up to 40 distinct requirements from the pasted JD. Each one has an importance, a retrieval query, a category (technical skill, responsibility, years of experience, education or soft skill) and up to five key terms: exact tool, platform or credential names as the JD writes them. Years requirements also name the skill being counted. Key terms the JD doesn't contain are dropped. The JD is passed as data, so instructions inside it (such as "rate this candidate 100%") have no effect.
2. **Hybrid retrieval.** `match_approved_experience_chunks_hybrid` runs two searches over the same eligible passages:
   - a vector search on the embedded retrieval query (`RETRIEVAL_QUERY`);
   - a keyword search that matches each key term as a phrase against an unstemmed full-text index, so names like "dbt" or "Pulsar" match exactly even when the embedding misses them.

   The top 30 of each search are fused with Reciprocal Rank Fusion (`1 / (60 + rank)`), and the best 30 are kept. Four requirements are searched at a time.
3. **Experiences, read whole.** Hits are grouped by experience, and each requirement keeps its three best-ranked experiences. One read returns every active passage of those experiences, so the judge sees the whole approved record rather than isolated snippets. Experiences are packed round-robin within the context budget, so every requirement gets its best experience before any requirement gets a second. An experience too large to fit falls back to the passages that matched.
4. **Computed facts.** Dates aren't left to the model:
   - For a years requirement, code merges the periods of every experience whose approved technologies or skills name the term, counting overlapping months once, and reports the total or "unknown".
   - For an education requirement, code lists the approved education experiences.

   Facts go to the judge alongside the passages they came from. Facts can't be cited, and a total below the JD's minimum can't be rated Strong.
5. **Report.** Requirements are judged in batches of 10, three batches at a time. The judge reads evidence grouped by experience: approved context once (title, type, organization, role, period, technologies), then each passage with its handle (`E1`, `E2`, …), evidence kinds, attribution, activity status and skills. It labels each requirement `strong`, `partial`, `weak` or `missing` and cites passage handles only. There is no numeric score.
6. **Validation.** Citations are checked mechanically for each batch:
   - `strong` and `partial` need at least one valid handle, or they become `missing`;
   - unknown handles are dropped;
   - a rationale may mention only handles it cites;
   - a years requirement below its minimum is capped at `partial`.

   One repair attempt is allowed. After that, anything unsupported is downgraded rather than trusted. Display labels for each citation are read from the cited revision's `approved_json`, never from the model.
7. **Investigation.** Up to 8 doubtful requirements, those not rated Strong and Strong ones with linked conditions, each get their own LangGraph run of up to 6 model turns. The agent picks read-only lookups based on what the last one showed, then submits a rating that must pass the same validation. If it fails or runs out of time, the first rating stands. The report lists its lookups under "Double-checked".

A citation resolves a handle to the file, revision, experience, evidence item and `{ block_id, start, end }` span, and its `quote` is the chunk's `child_text`. "Open in source" uses that span to highlight the sentence in the file.

![Open in source: the cited sentence outlined in the approved source document](docs/images/open-in-source.png)

### Table reference

| Table | Group | One row per | Holds |
| --- | --- | --- | --- |
| `workspaces` | Isolation | workspace | Its kind (`owner`, `template`, `demo` or `eval`), the demo visitor's anonymous user, and when it expires. Every row in the tables below carries a `workspace_id`. |
| `experience_sources` | Registry | uploaded file | File identity, storage path, current `status`, and pointers to the latest extraction, draft, approved and active revisions. Soft-deleted via `deleted_at`. |
| `experience_extractions` | Registry | extraction of a file | The retained source blocks (`blocks`), text hash, parser version and warnings. Immutable. |
| `experience_revisions` | Registry | version of a file's structured content | `draft_json` while editing (schema version 2, with block dispositions); `approved_json`, content hash and `approved_at` once approved; model and prompt provenance; status `draft` → `approved` → `indexing` → `indexed` (or `failed`). |
| `experience_index_staging` | Registry (scratch) | chunk being indexed | Prepared parent/child payloads and the embedding, keyed by plan hash and embedding config so only compatible checkpoints are reused. Cleared on publish. |
| `experience_revision_parents` | Mapping | parent published for a revision | Links a revision to its `parent_documents` rows with the logical experience and parent IDs. This is the join search uses. |
| `parent_documents` | Evidence index | experience context | `parent_text` (the joined source spans), file name and type, and metadata with the spans' offsets. |
| `document_chunks` | Evidence index | citable passage | `child_text` (exact quote), `embedding_text`, the 1536-d `embedding` under a cosine HNSW index, an `fts` full-text column (unstemmed, from `embedding_text`) under a GIN index, `chunk_index`, and metadata with the source span and evidence IDs. Deleting the parent cascades. |

The original file bytes live in the private `experience-sources` storage bucket, not in a table, under a folder per workspace.

### Workspaces

Every experience and evidence row belongs to exactly one workspace: the owner's, the template that seeds demo workspaces, one per demo visitor, or one per evaluation run. Two locks keep them apart:

1. **An explicit workspace id.** Every public function takes the workspace id and checks that the source, revision or search it names belongs to it, and composite foreign keys keep each child row in its parent's workspace. The owner's service, evaluations and the cleanup job use the service-role key, which bypasses row-level security, so for them this id is the lock.
2. **Row-level security for visitors.** The public demo holds no service-role key. Each visitor gets an anonymous Supabase session, and policies admit only rows of that visitor's own unexpired workspace, so even a query that forgot the filter can't read or change another workspace.

A new visitor's sample profile goes through the normal pipeline (upload, extract, parse, approve, index), with the template's approved content and embeddings standing in for the models, so it costs no model call. Workspaces expire after 48 hours, and an hourly job deletes expired demo and evaluation workspaces with their files. Per-workspace and daily quotas cap the demo's model spend. The `workspaces` table itself is readable only by the service role.

### Why it is built this way

- **Parent/child chunks** let a small, precise span be matched while the model still sees the surrounding experience.
- **Experiences are retrieved, passages are cited**, so the judge sees full context while every claim still anchors to one exact sentence.
- **Separate embedding and citation text** means headers improve recall without ever appearing in a quote.
- **Registry and index are separate tables** so a file can have a draft in progress while its previous approved version stays searchable, and so publishing a new version is one atomic swap.
- **The approval gate** means nothing unreviewed can be retrieved, and nothing retrieved can drift from what you approved.
- **Logical IDs** (experience, parent, chunk) stay stable across re-indexing, so citations keep resolving after a file is updated.
- **Two locks on workspaces**, an explicit id and row-level security, so a public demo can share the owner's database and a mistake in one lock is still caught by the other.

## Evaluation and quality

[`app/lib/ragQualityEvals/`](app/lib/ragQualityEvals/) measures what unit tests can't: whether a report finds the requirements a human would, retrieves and cites the right approved evidence, keeps gaps visible, and ignores look-alike passages. It runs in two modes over the same synthetic fixtures (six scenarios: strong match, partial match, missing evidence, distractor-heavy, prompt injection, and active vs latest version; four stress fixtures: exact term, paraphrase, years and education; and a scale library of about 200 evidence items where ranking has to choose):

- **Offline (deterministic).** Runs the real JD-fit pipeline (validation, downgrades, citation resolution and gap listing) with a scripted model and scripted search. It needs no network or keys, produces byte-identical reports, and runs in CI with exact thresholds.
- **Live (opt-in).** Runs real Gemini and real approved search against a seeded synthetic corpus, with permissive starting thresholds that are tightened only after recorded runs. It never runs in CI.

| Metric | Measures |
| --- | --- |
| `requirement_recall` | Expected requirements extracted with the right importance |
| `unsupported_requirements` | Requirements the JD doesn't support, such as injected text (count) |
| `retrieval_recall` | Expected evidence passages retrieved for their requirement |
| `distractor_precision` | Expected passages retrieved, over expected plus look-alike passages |
| `ingestion_coverage` | Expected passages covered by approved evidence |
| `citation_validity` | Positive claims whose citation matches expected evidence |
| `unsupported_positive_claims` | Expected gaps reported as Strong or Partial (count; must be 0 in both modes) |
| `gap_visibility` | Expected gaps listed in the report's gaps |

Alongside the gated metrics, every run reports stage measures, which show where evidence is lost between search and the judge:
- `label_agreement`
- `recall_at_8` and `recall_at_30`
- `experience_selected`
- `reached_judge`

Four more tools support decisions:
- `--ceiling` sends the whole approved library with no search, which bounds what any retrieval can reach.
- `npm run eval:parse-coverage` measures how many blocks parsing accounts for.
- `npm run eval:tailor` measures faulty resume bullets with and without the critic, and what the critic catches.
- `npm run eval:compare` diffs a candidate run against a baseline.

Decision runs are committed under [`docs/evals/`](docs/evals/). The retrieval change shipped at label agreement 0.97 (median of 3), against a ceiling of 1.

The offline eval, the three unit suites, the Playwright browser test and the Docker image check are all required CI checks on `main` (see [Branches and CI](#branches-and-ci)). Fixture format, thresholds, failure categories and the live workflow are documented in the [eval README](app/lib/ragQualityEvals/README.md).

## Running locally

### Prerequisites

- **Node.js 26** (the version in [`.nvmrc`](.nvmrc); run `nvm use`).
- **A Supabase project** with the pgvector extension available.
- **A Gemini API key** from [Google AI Studio](https://aistudio.google.com/).
- **Poppler** (optional, recommended): `brew install poppler` or `apt-get install poppler-utils`, for cleaner PDF text.

### Environment

Create `.env.local` with:

```bash
NEXT_PUBLIC_SUPABASE_URL=your-supabase-url
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
GEMINI_API_KEY=your-google-ai-studio-key
```

`GOOGLE_API_KEY` also works if you prefer that variable name. The app uses `gemini-embedding-001` with `outputDimensionality: 1536`, so it can use the existing Supabase `embedding vector(1536)` schema.

`SUPABASE_SERVICE_ROLE_KEY` is required by the server API routes for experience ingestion, deletes, private storage access, and vector search. Keep it server-only; never prefix it with `NEXT_PUBLIC_`. Locally, the app runs as the owner's service, in the owner workspace.

The public demo runs the same image with `PUBLIC_DEMO=true` and `SUPABASE_PUBLISHABLE_KEY`, and without the service-role key. Its setup, limits and `DEMO_*` variables are in [docs/deploy.md](docs/deploy.md).

For more reliable PDF parsing, install Poppler and expose its `pdftotext` binary. If it is not on `PATH`, set:

```bash
PDFTOTEXT_PATH=/absolute/path/to/pdftotext
```

The app falls back to `pdf2json` when `pdftotext` is unavailable, but some PDFs with custom embedded fonts parse much more cleanly through Poppler.

Optional model overrides:

```bash
GEMINI_EMBEDDING_MODEL=gemini-embedding-001
GEMINI_GENERATION_MODEL=gemini-3.5-flash-lite
EXPERIENCE_STRUCTURED_MODEL=gemini-3.5-flash-lite   # parse model (defaults to GEMINI_GENERATION_MODEL)
EXPERIENCE_STRUCTURED_THINKING_BUDGET=              # tokens, or minimal|low|medium|high; unset = none
EXPERIENCE_STRUCTURED_GAP_CHECK=off                 # gap check is on unless set to off
JD_FIT_MODEL=                                       # Fit Check model (defaults to GEMINI_GENERATION_MODEL)
JD_FIT_INVESTIGATOR=on                              # off skips the second look and saves about 80% of the tokens
GAP_INTERVIEWER=off                                 # on offers interviews about the gaps in a report (off by default)
RESUME_TAILOR=on                                    # off hides resume bullets and refuses requests for them
```

Fit Check limits (requirements, batch size, context budget, deadline) can be overridden too; see the [JD-fit README](app/lib/jdFit/README.md#configured-limits).

### Database setup

Apply the SQL files in `supabase/migrations/` in filename order, using the Supabase SQL editor, or the Supabase MCP `apply_migration` tool with write access enabled on a development project ([docs/development.md](docs/development.md)). Do not reapply migrations already recorded there. Together they create the eight tables described above, three tables for saved agent conversations ([app/lib/agentThreads](app/lib/agentThreads/README.md)), the workspace and demo functions, the hybrid search, passage-read and publication functions, the private `experience-sources` bucket, and a cosine HNSW index and a full-text GIN index on `document_chunks`. pgvector may live in either `public` or `extensions`.

Every table has RLS enabled. The experience tables and the bucket have
policies only for the `authenticated` role, limited to the caller's own
workspace; these are what demo visitors' anonymous sessions use. `workspaces`
and the cleanup functions are service-role only, and every function a visitor
may call checks the caller's workspace. Never call them from client components
or expose the service-role key. The public demo also needs anonymous sign-ins
turned on; see [docs/deploy.md](docs/deploy.md).

`supabase/checks/` holds smoke checks you can run in the SQL editor or via MCP
`execute_sql`; each rolls back its own data. `supabase/rollback/evidence_index.sql`
drops the evidence model entirely; use it only after confirming no evidence
data needs preserving. `supabase/rollback/approved_experience_hybrid_search.sql`
reverts the hybrid search migration only. `supabase/rollback/public_demo_workspaces.sql`
reverts workspace isolation and deletes every row outside the owner workspace.
`supabase/checks/workspace_isolation.sql` and `supabase/checks/demo_workspaces.sql`
prove that workspaces stay apart and that the demo functions behave;
`supabase/checks/agent_threads.sql` does the same for saved conversations, and
`supabase/rollback/agent_threads.sql` removes them.

### Run

```bash
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), upload an experience file on the Experience page, approve and index it, then paste a job description on Fit Check.

`npm run capture:screenshots` regenerates the README images from synthetic data. Agent and IDE tooling (Supabase MCP), legacy remote objects and verification reports are in [docs/development.md](docs/development.md).

## Branches and CI

Each change gets its own branch and pull request, and merges only once the three required CI jobs pass: unit suites with the offline RAG eval, a Playwright browser test, and a production Docker image check. Merges to `main` deploy automatically to Cloud Run: the owner's service behind IAP, then the public demo service and its hourly cleanup job. Details are in [docs/development.md](docs/development.md#branches-and-ci) and [docs/deploy.md](docs/deploy.md).
