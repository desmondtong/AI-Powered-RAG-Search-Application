# Structured Experience Contracts

This module defines the runtime contract for source-grounded experience ingestion. Experience upload is the application's only document intake.

## Schema

Canonical revisions are written with `schema_version: "2"`. Readers also accept `"1"`: approved JSON is immutable, so version 1 revisions are never rewritten, are read with empty skills and no block dispositions, and keep their content hash. Writers (a new parse or a saved draft) always produce version 2. A revision contains:

- `source`: durable source identity, original file metadata, and byte hash.
- `extraction`: immutable extraction snapshot identity, text hash, parser version, and normalization version.
- `revision`: revision identity, status, draft version, approved content hash, and model/prompt provenance.
- `experiences`: project, general-experience or education entries with source-backed fields and evidence.
- `block_dispositions` (version 2): blocks deliberately left out of evidence, each `{ block_id, disposition, reason }` with `disposition` either `structural` (a title, heading or repeated label) or `excluded` (content left out on purpose). A disposition must name a retained block that nothing references.
- `review_acknowledgements`: explicit reviewer acknowledgement for warnings. Its `unassigned_blocks` flag belongs to version 1 and is ignored from version 2, where each unassigned block is rescued or excluded instead.

The documented canonical fixture lives in [fixtures.ts](./fixtures.ts) as `documentedCanonicalProjectFixture`. The scoped contract tests parse it through `CanonicalExperienceRevisionSchema` and validate its spans against `documentedExtractionSnapshotFixture`.

## Source Spans

Source spans are `{ block_id, start, end }` references into the retained normalized source block text. Offsets are zero-based UTF-16 code units, and `end` is exclusive. A span is valid only when the block belongs to the same extraction snapshot, the bounds are nonempty, and the referenced text can be reconstructed exactly from the retained block.

LLM proposals cite `{ block_id, quote? }` and are resolved in code, never by the model. A reference without a quote resolves to the whole block, from offset 0 to the end of its retained text. A reference with a quote is matched within its block in this order: exactly; when the exact text occurs more than once, its first occurrence; after folding typographic quotes, dashes, non-breaking spaces and runs of whitespace, the original text that matches; otherwise the whole block. The last three outcomes add a parsing warning naming the field, so a reviewer can narrow the span. References to another source, another extraction snapshot or an unknown block fail validation, and the error names the field path so the single repair call can fix it. Every resolved span is exact retained text; the resolver never substitutes model text or invents file coordinates. `resolveQuoteReferences` keeps the strict exact-and-unique behaviour for callers that need it.

The coverage report counts a block as referenced when any field, context reference or evidence item cites it. `unreferencedBlocks` lists the blocks with neither a reference nor a disposition (the ones shown as unassigned), and `structuralBlocks` and `excludedBlocks` list the disposed ones. `coverageRatio` stays the share of retained characters that referenced spans cover.

## Source-Backed Fields

Factual fields use `{ value, source_refs }`. Populated scalar values and nonempty collections require at least one source reference. Unknown scalar facts are represented as `null`; unknown collections are empty arrays. Unsupported user-added claims remain invalid until they point to retained source spans or come from a revised source upload.

## Evidence Values

Experiences are typed as `project`, `general-experience` or `education`. Evidence item kinds are `background`, `goal`, `scope`, `responsibility`, `contribution`, `challenge`, `decision`, `outcome` and `reflection`. Each evidence item also carries `skills`: up to 12 short skill, tool or technique terms that occur in its referenced text.

These value lists live in [valueLists.ts](./valueLists.ts), a module with no imports. The ingestion contracts, the review workspace and JD-fit all import it, so a new kind or type reaches every consumer at once.

Attribution is `individual`, `team`, or `unspecified`. Activity status is `completed`, `ongoing`, `planned`, or `unspecified`. These values must be supported by the item's source references; validation enforces structure and span ownership, while human review remains responsible for semantic accuracy.

## Structured Generation

Structured parsing uses [structuredGeneration.ts](./structuredGeneration.ts), a dedicated helper rather than the shared embedding module. It uses `@google/genai` with JSON response MIME, the structured response schema, low temperature, disabled automatic continuation, and separate provenance/configuration defaults:

| Setting | Default |
| --- | --- |
| Model | `EXPERIENCE_STRUCTURED_MODEL`, else `GEMINI_GENERATION_MODEL`, else `gemini-3.5-flash-lite` (an exact version, chosen in the decision record below) |
| Prompt version | `experience-structured-extraction-v5` (gap check: `experience-gap-check-v1`) |
| Thinking | `EXPERIENCE_STRUCTURED_THINKING_BUDGET`: a whole number sends `thinkingBudget` (tokens); `minimal`, `low`, `medium` or `high` sends `thinkingLevel`. Unset sends no thinking configuration. Recorded in `model_version` as `<model>+thinking-<label>` |
| Gap check | `EXPERIENCE_STRUCTURED_GAP_CHECK`, on unless set to `off` |
| Request timeout | `EXPERIENCE_STRUCTURED_TIMEOUT_MS`, default 120 seconds |
| Max output tokens | `EXPERIENCE_STRUCTURED_MAX_OUTPUT_TOKENS`, default 16,384 |
| Response MIME | `application/json` |

The v5 prompt asks the model to account for every block: each block is cited by a field, a context reference or an evidence item, or listed in `block_dispositions` as `structural` or `excluded`. It defines every evidence kind, `context_refs`, the three experience types, and the rule that a sub-section stating its own organization or period is its own experience. v4 adds that a summary or profile paragraph describing the author's overall experience is content, cited as context or general-experience background, never structural or excluded (the parse-coverage comparison of 2026-12-01 showed every model marking such a paragraph structural under v3). v5 asks for quotes copied character for character and, when a phrase repeats in a block, a longer phrase that appears once. Skill terms are kept only when they occur in the item's cited text; others are removed with a parsing warning. A disposition on a block that is also cited is dropped with a warning; one naming an unknown block invalidates the proposal.

After a valid first proposal, one **gap check** call is made over the blocks still unassigned, when at least 15 seconds of the parse deadline remain. It may add evidence items to existing experiences or give those blocks a disposition; each suggestion is validated on its own and invalid ones are skipped. A failed or invalid gap check leaves the first proposal unchanged. Its outcome (`completed`, `failed` or `skipped`, with blocks attempted and resolved) is stored as a `gap-check` parsing checkpoint, and parsing warnings are stored as `parsing_warnings` on the draft JSON.

Source blocks are passed to the model as JSON-delimited data. Source text can contain markdown, XML-looking tags, JSON, or prompt-like instructions; the prompt treats `source_blocks[].text` as inert data and asks for exact quotes copied from retained blocks. Named projects should become separate `project` experiences; role responsibilities without a named project should become `general-experience`. Unknown scalar facts stay `null`, unknown collections stay empty arrays, team outcomes remain team-attributed, planned work remains planned, and qualified metrics such as "about 30%" remain qualified.

The prompt requests at most 16 experiences and 80 evidence items in total, and the local proposal validator enforces both limits before building a draft. The provider response schema intentionally omits the nested `maxItems` constraints: live verification on 2026-11-11 reproduced HTTP 400 `INVALID_ARGUMENT` with those constraints and succeeded after removing only those two fields. JSON structure, required fields, enums, and source-quote requirements remain enforced; oversized output is rejected, never silently truncated.

The compatibility fix was verified with five new schema/boundary cases (128 tests passing overall), lint, TypeScript, and a live synthetic two-project parse using `gemini-flash-lite-latest`. The live parse completed with `STOP`, produced separate Atlas and Beacon projects, and passed local source-quote validation without repair. No user document was read or submitted by that check, and no database or Storage records were changed. This is provider integration evidence, not full browser-to-database workflow acceptance; the earlier retry-policy report remains unchanged.

The model proposes `{ block_id, quote }` references. Application validation resolves those quotes into canonical `{ block_id, start, end }` spans only when the quote is an exact unique occurrence in the declared retained block. It rejects cross-source references, cross-snapshot references, unknown blocks, repeated quotes, nonmatching quotes, unsupported enum values, malformed JSON, blocked responses, truncated output, empty output, and exhausted repair. Validation proves only structure, ownership, span bounds, and allowed values; it does not prove semantic truth. Human review must still compare the draft against source passages before approval.

Repair is bounded to one attempt and shares the overall parsing deadline. A completed malformed/invalid response can be repaired once with the previous response and validation error supplied as diagnostic data. Blocked, safety-stopped, token-limited, incomplete, or deadline-expired responses are not silently retried into a draft. A failed parse records a parsing failure and must not alter the prior active indexed revision.

Draft persistence stores:

- the canonical draft revision,
- structured-generation and validation checkpoints,
- model and prompt versions,
- extraction warnings,
- omitted-block coverage from retained source spans.

Explicit reparse creates a new draft revision identity. Approval and indexing are separate later actions; parsing alone must not prepare embeddings, publish parent/child evidence, or claim indexed success.

## Parse Model Decision Record (2026-12-01)

The defaults above were chosen by comparing configurations on the parse-coverage evaluation (synthetic fixtures, 3 repeats each, decision mode with pinned models) against baseline B, today's pipeline before this change. Runs and comparisons are committed under [`docs/evals/`](../../../docs/evals/). Values are medians over the 4 fixtures, with the range where it varied.

| Run | Prompt | Model | Thinking | Gap check | Content recall | Content blocks missed | Unassigned blocks |
| --- | --- | --- | --- | --- | --- | --- | --- |
| B | v2, schema 1 | `gemini-3.5-flash-lite` | none | n/a | 0.81 | 17 (7–17) | 18 (9–19) |
| C1 | v3 | `gemini-3.5-flash-lite` | none | off | 0.99 | 1 | 0 |
| C2 | v3 | `gemini-3.5-flash-lite` | none | on | 0.99 | 1 | 0 |
| C3a | v3 | `gemini-3.5-flash-lite` | low | on | 0.99 | 1 | 0 |
| C3b | v3 | `gemini-3.8-flash` | low | on | 0.99 | 1 | 0 |
| P | v4 | `gemini-3.5-flash-lite` | none | on | 1 | 0 | 0 |
| P | v5 | `gemini-3.5-flash-lite` | none | on | 1 | 0 | 0 |

- **The prompt and schema did the work.** Thinking and the larger Flash model added nothing on these fixtures, so the default is the cheapest and fastest configuration: `gemini-3.5-flash-lite`, pinned to an exact version, no thinking configuration, gap check on. The gap check never ran in these runs because the first pass left nothing unassigned; it stays on as a no-cost safety net for real documents.
- **v4** fixed the one block every v3 configuration missed: a profile's opening summary paragraph, marked `structural` by every model.
- **v5** and tolerant quote resolution fixed a parse that failed outright on the live corpus (a repeated company name and a paraphrased quote); see design D15 in the change.
- **Live Fit Check** (`docs/evals/*-live-p`, `*-live-p-plus-j`, 3 repeats each, JD-fit on `gemini-3.5-flash-lite`): requirement recall, retrieval recall, ingestion coverage and gap visibility 1, unsupported positive claims 0, both without and with judge passage context. With context, citation validity was 1 in every repeat (0.91–1 without). The judge context is kept and its switch removed.
- **Flagged regression, explained.** Distractor precision on `distractor-heavy` fell from 1 to 0.33 (aggregate 0.92 to 0.69). Under baseline B the four look-alike passages were never indexed, because the old parse left them unassigned; under P they are, so search can now return them. The judge did not cite them as support (unsupported positive claims 0). Ranking look-alikes below real evidence is the subject of `improve-approved-evidence-retrieval`.
- At decision time no user source was indexed, so every live run searched the synthetic corpus only.

## Revision And Export Contracts

Revision statuses are `draft`, `approved`, `indexing`, `indexed`, and `failed`; source workflow statuses also include upload, extraction, parsing, deletion, and cleanup states. Approval freezes the canonical revision content hash. Later edits create a new draft instead of mutating an approved revision.

`StructuredExperienceExportSchema` bundles the canonical revision, retained source blocks, content hash, export timestamp, and parser/model/prompt/chunking/embedding configuration versions. Downstream JD-fit and evaluation consumers should resolve citations through logical IDs and retained source spans, not through physical vector row IDs.

## Approved Search, Export, And Deletion Contracts

Downstream JD-fit and evaluation code must use the ingestion-owned approved-search helper/RPC, not unfiltered evidence helpers. Approved search admits only nondeleted sources whose `active_revision_id` points to an indexed revision with frozen approved JSON and publication mappings. Optional source selection is applied before ranking; an omitted selection searches all eligible experience sources, an explicit empty selection returns no matches, and unknown, deleted, draft-only, failed, or superseded selections return an eligibility error instead of widening the search.

Search results carry parent expansion plus source, revision, logical experience, logical evidence, logical chunk, and retained source-span lineage. JD-fit can use that lineage to cite retrieved evidence, but it must not treat generated summaries, parent headers, or physical vector UUIDs as citation anchors.

Retained revision export is the stable contract for JD-fit fixtures and later quality evaluations. `GET /api/experiences/[id]/revisions/[revisionId]/export` is available only for retained approved, indexing, or indexed revisions on nondeleted sources. It returns accepted JSON, retained source blocks, canonical content hash, resolved source passages, and configuration versions. Superseded accepted revisions remain exportable before source deletion, so evaluation fixtures can keep logical IDs and exact source passages even after live vector rows are replaced.

Coordinated deletion is intentionally terminal for normal APIs. `DELETE /api/experiences/[id]` tombstones the source, removes mapped parents and cascading children, deletes retained revisions, extractions, and staging rows, then removes the private storage object. If storage cleanup fails, the source remains `cleanup-pending`; approved search, detail, file serving, retained export, parsing, approval, and indexing still treat it as ineligible, and only DELETE retry should use the retained cleanup path.

## Interview Notes

[`interviewNotes.ts`](interviewNotes.ts) saves what a user confirmed in an interview as an ordinary DOCX source, the only source not created by an upload. `saveInterviewNotesSource()` builds the file, checks it and stores it through the upload service, so notes have the same limits, duplicate rule, download, review and deletion as any other file.

- **Contents:** the heading `Interview notes, <date and time> UTC`, then per job or project one context line and the user's answers, one paragraph per line. Questions and other model text are left out because every paragraph can be cited.
- **Context line:** the title, role and organization of a chosen experience, or a name the user typed. Its dates are left out, since the fit check would count them for every skill in the answer.
- **Exact text:** before storing, the file goes through normal extraction and each block must equal its paragraph. Only control characters, unpaired surrogates, blank lines and spaces around a line are removed; a tab becomes a space. A mismatch gives `notes-not-retained` and stores nothing. A line over 2,000 characters fails this way, because extraction would split it.
- **Repeats:** equal notes from the same interview give equal bytes, so a repeated save returns the first source.

## Parent And Child Planning

Approved indexing plans are built by [parentPlanning.ts](./parentPlanning.ts) from the retained extraction snapshot and approved canonical revision. Parent text, child citation text, and source-span metadata all come from retained normalized source blocks. The planner must not use generated summaries as quotation text.

Planning defaults are intentionally bounded:

| Bound | Default | Version / env |
| --- | --- | --- |
| Parent context | 12,000 UTF-16 code units | `EXPERIENCE_PARENT_MAX_UTF16_UNITS`, `experience-parent-planning-v1` |
| Child split target | 1,200 UTF-16 code units | `EXPERIENCE_CHILD_TARGET_UTF16_UNITS`, `experience-child-planning-v2` |
| Child hard maximum | 1,600 UTF-16 code units | `EXPERIENCE_CHILD_MAX_UTF16_UNITS`, `experience-child-planning-v2` |
| Children per revision | 300 chunks | `EXPERIENCE_MAX_CHILD_CHUNKS_PER_REVISION`, `experience-index-plan-v1` |
| Embedding context | Source-backed headers (type and title, organization, role, period, technologies, evidence kinds, skills) plus exact child text | `experience-embedding-context-v2` |

Parent contexts are assembled from ordered retained source spans referenced by experience context and evidence items. Overlapping ranges within the same source block are deduplicated, each planned parent keeps `source_spans[]` with source offsets and parent-text offsets, and different logical experiences never share a parent. If a parent would exceed its bound, partitioning occurs at source-range boundaries; evidence coverage is validated after partitioning.

Children are built from exact evidence `source_refs`. Noncontiguous references produce separate child chunks. Long retained spans split at paragraph, sentence, punctuation, or whitespace boundaries when possible, with exact adjusted `{ block_id, start, end }` offsets for every part. Repeated evidence pointing to the same parent/block/start/end range is deduplicated into one child whose `evidence_logical_ids[]` lists every supporting evidence item.

`child_text` and `metadata.source_span.text` are citation text only. They must equal `snapshot.blocks[n].text.slice(start, end)`. `embedding_text` is separate: it may prepend supported contextual headers derived from source-backed title, role, technologies, and evidence kind, followed by the exact child text. Generated summaries, unsupported fields, organization, period labels, and other non-header attributes stay out of `embedding_text`. Embeddings use `RETRIEVAL_DOCUMENT`, `GEMINI_EMBEDDING_MODEL`, and 1536 dimensions.

Before embedding preparation, `freezeApprovedExperienceIndexPlan()` validates the approved content hash, parent/child ownership, source-faithful citation text, child count limit, and complete evidence coverage. It returns `expected_parent_count`, `expected_child_count`, `expected_evidence_count`, `preparation_config`, and a deterministic `plan_hash`. The `chunking_version` is `experience-parent-planning-v1+experience-child-planning-v2+experience-embedding-context-v2`; changing any planning or embedding configuration creates a different preparation boundary and must not reuse incompatible staging rows.

## Database And Storage Setup

The original deployment order is listed below for traceability. These migrations already exist on remote project `<project-ref>`; do not replay them. The retry-policy follow-up leaves the local database untouched and does not authorize `supabase db push`, schema deployment, or migration-history repair. Any future database work requires separate authorization and explicit remote-target confirmation.

1. `20261028000100_evidence_tables.sql`
2. `20261028000200_evidence_search.sql`
3. `20261028000300_evidence_insert.sql`
4. `20261028000400_experience_registry.sql`
5. `20261029034026_experience_invariants.sql`
6. `20261029034319_experience_source_storage.sql`
7. `20261029035315_experience_execution_locks.sql`
8. `20261029063939_approve_experience_revision.sql`
9. `20261029064416_create_draft_from_approved.sql`
10. `20261029070512_publish_experience_revision.sql`
11. `20261029071906_approved_experience_search.sql`
12. `20261029082531_delete_experience_source.sql`
13. `20261029100522_experience_index_execution_fencing.sql`
14. `20261211090000_discard_stale_embedding_staging.sql` (change `fix-evidence-less-experiences`; applied 2026-12-11)

The experience migrations add registry, snapshot, revision, publication-mapping, staging, private storage, and execution-lease state. They do not change the existing foundation RPC signatures. Pre-existing objects outside these migrations are listed in the root README's note on orphaned objects.

The private original-file bucket is `experience-sources` with `public = false`. Server helpers reserve sources by original byte SHA-256, upload with `upsert: false`, then reconcile `storage_uploaded_at` only after storage confirms the object was written or already exists. The helper returns the private bucket/path and never returns a permanent public URL.

All new registry tables have RLS enabled and no browser-role grants. The storage and execution RPCs revoke `PUBLIC`, `anon`, and `authenticated`, and grant only `service_role`. API routes that call them must run inside the trusted private/personal-tool boundary and must not expose service-role credentials to the browser.

## Execution Leases

Long-running stages acquire a source execution token with `acquire_experience_source_execution(source_id, stage, lease_seconds)`. Supported stages are `extracting`, `parsing`, and `indexing`; leases are finite and currently bounded to 1-3600 seconds. A competing request conflicts while an unexpired token exists. A later request can acquire a new token only after expiry.

Extraction/parsing completion uses `complete_experience_source_execution(...)` and succeeds only when the supplied token, stage, and unexpired lease still match the source row. Indexing checkpoint/failure completion additionally compares candidate, active, and draft pointers, indexing status, expiry, and the nondeleted state in one conditional update. Its `gt.now` timestamp filter uses PostgreSQL transaction time, not the application clock. If approval, deletion, or another execution changes these values, cleanup leaves the newer state untouched and the original failure remains visible. Publication consumes its lease inside its own RPC and needs no later completion write. Draft edits use `update_experience_revision_draft(revision_id, expected_draft_version, draft_json)`, which increments `draft_version` and rejects stale saves.

## Indexing Checkpoints And Publication

Indexing is restartable but publication is all-or-nothing. Each eligible `POST /api/experiences/[id]/index` call freezes the approved parent/child plan and acquires an `indexing` execution lease. New publication prepares at most three embeddings within a default 75-second preparation deadline and writes compatible rows through `stage_experience_embeddings(source_id, revision_id, execution_token, rows)`. Configure these bounds with `EXPERIENCE_EMBEDDING_PREPARATION_BATCH_SIZE` (capped at three) and `EXPERIENCE_EMBEDDING_PREPARATION_TIMEOUT_MS`. This RPC locks the source and revision and rejects expired/replaced tokens, deleted sources, stale candidates, and incompatible configurations before writing. Staging rows are reusable only when the revision ID, plan hash, approved content hash, chunking version, embedding model, task type, and 1536-dimensional embedding configuration all match the frozen plan. Rows of the revision that do not match (left by an attempt under an older plan, for example after parent planning changed) are not reused: their chunks are embedded again, and the first staging call deletes the revision's stale rows under the lease instead of failing the retry (`20261211090000_discard_stale_embedding_staging.sql`).

When staging is incomplete, the endpoint completes the lease with source status `indexing` and returns progress plus `next_action: "index"`; it does not update `active_revision_id` or remove prior live parents. A retry after interruption recomputes the frozen plan, restores compatible checkpoints, and prepares only missing chunks. Failed preparation records a recoverable `indexing` failure and leaves prior active evidence unchanged.

When all expected staging rows are prepared, `publish_experience_revision(...)` locks the source first and then the target revision. The RPC rejects deleted sources, stale approved candidates, altered approved content hashes, mismatched staging counts/configuration, missing/invalid child payloads, and attempts by older approved revisions to replace a newer candidate. It calls the existing `insert_project_evidence` RPC once per prepared parent inside the same transaction, writes `experience_revision_parents`, verifies the expected parent/child counts, deletes the previous active revision's mapped parents and cascading children, updates `active_revision_id`, and clears staging. Any raised error rolls back new parents, children, mappings, source updates, and staging cleanup, so the previous active revision remains visible.

Publication retries are idempotent only for the current latest-approved active revision and only when the stored mappings still match the requested plan, hash, configuration, and expected counts. The API acquires a fresh lease and calls the publication RPC even for this retry; it skips embedding preparation and does not require cleared staging. A valid retry returns `already_published: true` without inserting duplicate parents or reactivating superseded revisions. The validated `publication` response includes `status`, `already_published`, `revision_id`, `active_revision_id`, `parent_count`, `child_count`, and `plan_hash`; completed progress has zero remaining/new chunks and `next_action: null`. Missing or invalid RPC data is never fabricated into success.

An older revision is rejected after either newer approval or newer publication, even if it previously published. Retained approval history remains exportable but does not authorize republication. No historical publication receipts are introduced. The previous active index remains searchable until atomic replacement succeeds.

Only experiences with at least one approved evidence item plan a parent. Publication counts parents through their staged children, and children come only from evidence, so a parent built from an experience's context references alone could never be published (this stopped `07-profile.docx`, whose education entry has a context paragraph and no evidence, with "Prepared parent count mismatch: expected 8, found 7"). Such an experience stays in the approved content, where JD-fit's computed facts read it, and contributes nothing to search. The plan freeze also rejects any parent no child references, so the mismatch can no longer surface after embedding.

### Evidence-less Experience Decision Record (2026-12-11)

Change `fix-evidence-less-experiences` changed parent planning without bumping `experience-parent-planning-v1`, because the output is unchanged for every revision that could publish before. Evidence: the frozen plan of every approved revision in the remote project, captured on main and on the branch (results private, not committed). The six indexed files (01 to 06) froze to identical plan hashes and counts; only the two `07-profile.docx` revisions changed, from 8 planned parents to 7, matching the 7 parents their children reference. `indexPlanning.test.ts` pins the plan hash of an all-evidence fixture to main's value. No `rag-eval__` corpus was seeded at decision time, and a seeded fixture with an evidence-less experience would have failed seeding at indexing, so every past corpus run used plans this change leaves alone. Parsing is untouched. By the design's decision rule, no parse-coverage or live JD-fit runs were needed.

### Workspace Isolation Decision Record (2026-12-19)

Change `add-public-demo-workspaces` added a `workspace_id` to every experience row and made every search take a workspace. The live evaluation was run before (`docs/evals/20261219-0658-live-live-workspace-baseline`, main at `1998fe4`) and after (`docs/evals/20261219-1426-live-live-workspace-candidate`, corpus in its own `eval` workspace), three repeats each; comparison in `docs/evals/comparisons/live-workspace-baseline-vs-candidate`. Label agreement (1), citation validity (1), unsupported claims (0), retrieval recall, recall at 8 and 30, and experience selection (0.97) are identical in every repeat.

One rule in the design was not met: every anchor reaching the judge. In `years`, the passage "Leads the Kotlin Multiplatform module…" ranks 4 for the Kotlin requirement in both runs, but neither run ever selects its experience for that requirement (experience selection 0.80 in both). In the baseline it reached the judge only because the Flutter requirement selected the same experience, and the fixture's requirements share one context. In the candidate, the Flutter requirement chose Flutter experiences from other fixtures' files instead. The baseline had already done this in two of its three repeats, keeping the Kotlin experience third. The corpus is re-parsed on every seed, and the candidate's search no longer ranks the owner's files with the fixtures, so the order among near-equal Flutter experiences moved. It is not a workspace-filter bug: every cited and judged passage came from the `eval` workspace, the isolation checks pass (`supabase/checks/workspace_isolation.sql`, including a mutation run that fails when a search ignores its workspace), and the Kotlin requirement was still judged with its expected label in every repeat. The owner accepted the change with this miss recorded on 2026-12-19.

Publication requires `p_execution_token` as its final RPC argument. Missing, expired, or replaced tokens are rejected under the source-then-revision lock before publication. A successful publication or direct idempotent RPC retry consumes the lease atomically; the application must not issue a separate completion write afterward. The old tokenless publication overload was removed by the already-deployed fencing migration.

## Experience API Contract

`POST`, `PATCH`, and other mutation routes reject cross-origin browser requests before service-role work. The `Origin` header is compared with the public origin the browser used (`app/lib/publicOrigin.ts`, shared with the JD-fit route): the scheme from `X-Forwarded-Proto` and the host from `X-Forwarded-Host` or `Host`, falling back to the request URL. Behind Cloud Run, TLS ends at the front end and the server sees its own listen address, so the request URL alone would reject every hosted request. Private source-file reads also enforce the trusted read boundary and return `Cache-Control: private, no-store`; they do not create permanent public storage URLs.

| Route | Payload | Success | Notes |
| --- | --- | --- | --- |
| `POST /api/experiences` | `multipart/form-data` with `file` | `201`, `{ source, upload_state, next_action }` | Creates or reconciles a private source. Does not create evidence chunks until indexing. |
| `GET /api/experiences` | none | `{ sources }` | Lists durable workflow state, available actions and approved version numbers. |
| `GET /api/experiences/[id]` | none | `{ source, latest_extraction, latest_revision, revisions, approved_versions }` | Returns retained status for review/resume. `revisions` holds the five most recent rows; `approved_versions` lists every approved revision. |
| `POST /api/experiences/[id]/extract` | none | `{ status: "extracted", extraction, next_action: "parse" }` | Requires an execution lease and retained private source. |
| `POST /api/experiences/[id]/parse` | none | `{ status: "draft", revision_id, draft_version, omitted_block_coverage, next_action: "review" }` | Creates a distinct draft revision; does not approve or index. |
| `PATCH /api/experiences/[id]/draft` | `{ "revision_id": "...", "expected_draft_version": 1, "draft": { ...canonicalRevision } }` | `{ revision_id, draft_version, omitted_block_coverage, next_action: "review" }` | Validates source-backed fields and increments the persisted draft version. |
| `POST /api/experiences/[id]/approve` | `{ "revision_id": "...", "expected_draft_version": 2 }` | `{ status: "approved", approved_content_hash, next_action: "index" }` | Freezes approved JSON/hash. Approval alone does not publish evidence. |
| `POST /api/experiences/[id]/index` | `{ "revision_id": "..." }` | `{ status, progress, publication, next_action }` | Targets latest approval only; verified current-active retry also requires a fresh lease. |
| `POST /api/experiences/[id]/version` | `multipart/form-data` with `file` | `{ source, next_action: "extract" }` | "Upload new version": swaps the source's file in one guarded row update, keeps its ID, latest approved and active revisions, and returns it to `uploaded`, so the indexed version stays searchable until a revision from the new file is published. `409 same-file`, `duplicate-source` (details name the other source), `source-busy` while work runs, `source-changed` if the row moved; the replaced storage object is then removed. |
| `POST /api/experiences/[id]/draft-from-approved` | `{ "approved_revision_id": "..." }` or `{}` | `{ revision_id, cloned_from_revision_id, next_action: "review" }` | Creates a separate draft; accepted/indexed revisions remain unchanged. |
| `GET /api/experiences/[id]/revisions/[revisionId]/export` | none | `StructuredExperienceExportSchema` | Trusted export of approved/indexing/indexed retained JSON, source blocks, content hash, and resolved source refs. |
| `GET /api/experiences/[id]/file` | none | original bytes with MIME and `Content-Disposition` | Serves the private original through the server boundary only. |
| `DELETE /api/experiences/[id]` | none | `{ status: "deleted" }` or `{ status: "cleanup-pending", next_action: "retry-delete" }` | Tombstones the source, removes mapped database evidence/history transactionally, then removes the private storage object; storage cleanup failures remain retryable. |

### Approved Version Numbers

Every approved revision of a source has a display-only version number. Approved revisions are those with a non-null `approved_at`. They are ordered by `approved_at`, then `id`, and numbered from 1 (`numberApprovedVersions()` in `versionNumbers.ts`). Approval timestamps are immutable, so a revision keeps its number across reads. Drafts, re-parsed drafts and revisions that were never approved have no number, and they leave no gap in the numbering. Numbers are computed on each read; there is no column or migration.

- Each source summary, in both the list and detail, has `active_version_number` and `latest_approved_version_number`. Each is the number of `active_revision_id` or `latest_approved_revision_id`, or `null` when there is no such revision. The list fills them with one revision read across all listed sources.
- The detail has `approved_versions: [{ revision_id, version_number, approved_at }]`, which covers every approved revision even when it is older than the five rows in `revisions`.
- Mutation responses do not include these fields; re-read the detail after a mutation.
- Every action still takes revision IDs. A version number is never accepted as an identifier.

State transitions are explicit:

```text
uploaded --extract--> extracted --parse--> draft --approve--> approved
approved --draft-from-approved--> draft
approved/indexing/indexed --export/file--> unchanged
```

Later indexing tasks extend `approved -> indexing -> indexed`; approval must not report indexed success. Draft save keeps the source reviewable and does not mutate active indexed evidence. Creating a draft from an approved or indexed revision updates only the latest draft pointer and source review state; it keeps `latest_approved_revision_id` and `active_revision_id` intact. Deletion moves the source to `deleted` or `cleanup-pending`; both states are ineligible for approved search and normal detail/file APIs.

Recoverable API errors use stable codes. Validation failures use `draft-validation-failed` with `details.field_errors`. Block-level errors use the path `blocks.<block_id>`: approval reports `unassigned-block` once for each block that has neither a reference nor a disposition (saving accepts unassigned blocks so review can be saved part way), and both save and approval report `disposition-on-referenced-block` or `disposition-unknown-block` for an invalid disposition. Saving or approving a version 1 draft writes it as version 2; its old `unassigned_blocks` acknowledgement no longer dismisses unassigned blocks. Version or stale-candidate conflicts use HTTP `409` codes such as `draft-version-conflict`, `approval-version-conflict`, `approval-candidate-stale`, or `draft-create-conflict`. Missing retained resources use `source-not-found`, `revision-not-found`, `revision-export-unavailable`, or `source-file-unavailable`. Storage cleanup retry state uses `cleanup-pending` plus `source-storage-delete-failed`. Browser trust-boundary failures use `cross-origin-rejected`.

Both early and publication-time outdated indexing requests return HTTP `409`, `index-candidate-stale`, and `details.recoverable_action: "refresh-source"`. Other execution/publication conflicts keep their own classification; SQLSTATE `40001` alone does not mean the candidate is stale. An unconfirmed publication response returns `index-publication-response-invalid` rather than claiming success.

Experience upload, review, approval, retained export, and file serving must call only `/api/experiences...` routes.

## Browser Workflow And Correction Policy

Use a small synthetic two-project file for browser workflow checks, for example one DOCX/PDF source with paragraphs for `Project Atlas` and `Project Beacon`, plus one unassigned note such as contact details. The expected browser path is:

1. Open `/experience` and use the inline "Upload experience file" drop zone (or its browse button). It uploads through `POST /api/experiences`. A new upload opens `/experience/[id]` and runs Extract then Parse once, using `POST /api/experiences/[id]/extract` and, only after the refreshed state is `extracted`, `POST /api/experiences/[id]/parse`. A byte-identical re-upload opens the existing file as it is. Reopening a file left in `uploaded` shows "Start processing", and one left in `extracted` "Continue processing"; neither sends anything until it is clicked. A successful upload raises the notice "Uploaded <file>."; a file that finishes processing or indexing while the list or its page is polling raises "<file> is ready for review." or "<file> is searchable." once.
2. The file page reads `GET /api/experiences/[id]` and shows one six-stage header (Upload, Extract, Parse, Review, Approve, Index) with a single primary action. Every other action sits in the "···" overflow menu: "Download original" (`GET /api/experiences/[id]/file`), "Inspect accepted JSON" (the retained export route), "Re-parse into a new draft", "Edit · starts draft for version N+1" and "Delete". Approved revisions are named "Version N" from `approved_versions`; revision IDs are never shown.
3. Choose "Start review". Review each project in the side rail beside the source document. Edit only supported fields, evidence kind, attribution and activity status. Attach a source span by selecting text inside one block of the document and choosing "Add span" for an evidence item (or "Attach selection" from the keyboard). There is no manual block-ID or offset entry. Remove incorrect evidence rather than saving unsupported claims. Removing an evidence item or a span raises a notice with "Undo", which restores it in place and marks the draft unsaved; no request is sent either way. Each editable field shows a pencil at rest. While the draft has unsaved edits, closing or reloading the tab shows the browser's leave prompt, and the top bar (including the account menu's "Settings"), breadcrumb and notice links show an in-page "Leave without saving?" confirmation with "Save and leave", "Leave without saving" and "Stay".
4. In the document, blocks the draft marks `structural` or `excluded` are muted and labelled, and unassigned blocks are tinted. Each of these offers "Add to …" (choose the experience, kind, attribution and activity status; a new evidence item spans the whole block and any disposition is removed) and, where it applies, "Exclude" or "Undo exclusion". These are local edits saved with the draft. The "Before you can approve" checklist combines the extraction-warning acknowledgement, one item per unassigned block (there is no checkbox that dismisses them), evidence items without a span, the no-evidence condition and validation errors. In the rail, evidence kinds include goal, scope and reflection, each item has an editable skills list, and education experiences are labelled as such. "Save draft" uses `PATCH /api/experiences/[id]/draft` with the current draft version and, on success, raises "Draft saved."; validation errors stay visible in the gate and do not approve or index the draft.
5. "Save & approve" (or "Approve" when nothing is unsaved) saves first, stops on any save error, then approves with the draft version the save returned through `POST /api/experiences/[id]/approve`. The page shows "Version N approved · not indexed", raises "Version N approved." and sends no index request.
6. "Index now" is the only way to start indexing. One click repeats `POST /api/experiences/[id]/index` for the same revision while the response asks for another batch, showing "Indexing · P of T chunks prepared" with the button busy, and stops on `indexed` (raising "Version N is searchable in Fit Check." with a "Try a job description" action), an error, a 409 or two responses with no progress. Leaving the page stops further requests; returning offers "Continue indexing". On HTTP 409 the sequence stops and the page refreshes state once without resending or retargeting. For an outdated candidate it shows "Searchable now", "Latest approved" and "Not indexed" by version number and offers "Index version N" or "Look at version N first". If the refresh fails, index actions stay disabled until "Refresh state" succeeds.
7. An approved or indexed file page shows the latest approved revision read-only: its source blocks with evidence highlights and the experience rail with every field as text, "Source: bN" chips that only scroll the document, and no editing control, loaded once through the revision export route. "Inspect accepted JSON" in the overflow stays the raw view. The page has no primary action: "Edit · starts draft for version N+1" (which calls `POST /api/experiences/[id]/draft-from-approved`; the searchable version is unchanged until the new draft is approved and indexed) and the "···" menu are its only actions, and the searchable notice's "Try a job description" is the one shortcut to Fit Check. List rows show a button only while the file is waiting on the user, and the whole row opens the file page. Deleting asks for confirmation inside the page and uses `DELETE /api/experiences/[id]`; the list then shows "Deleted <file>." with no undo, because deletion is immediate.

The application shell around these pages:

- **Top bar.** Three destinations, "Fit Check" (`/`), "Experience" (`/experience`) and "Help" (`/help`), then the indexed-file pill and the account avatar. Below 640 px the pill shows only its dot and number, with the full wording kept for screen readers.
- **Account menu.** The avatar shows the first letter of the email that Identity-Aware Proxy forwards in `x-goog-authenticated-user-email`, and its menu shows that email and "Settings". The header is read for display only, inside one Suspense boundary in the root layout, and nothing else depends on it. Without the header (local runs) the avatar is a neutral icon. There is deliberately no sign-out: clearing IAP's cookie would sign the user straight back in through their Google session.
- **Appearance.** `/settings` offers Auto, Light and Dark. Light and Dark are stored in `localStorage` under `jdfit:appearance` and applied as `data-theme` on `<html>` by an inline head script before first paint. Auto removes both, and `color-scheme: light dark` lets the operating system decide. Each colour token in `app/globals.css` is defined once with `light-dark()`.
- **Help.** `/help` is the only place that explains how features work, apart from the Fit Check empty state, which still lists the six stages. Its content is typed data in `app/lib/experience/workspace/help.ts`, one section per feature, and the Experience list links to `/help#experience`.

Corrections in v1 are source-grounded only. A field or evidence summary may be edited when its retained source spans still support the claim. To add a fact that is absent from the uploaded source, upload a revised source file and parse a new draft. Do not use review edits, acknowledgements, or approval to turn unsupported notes into accepted evidence.

## Preflight Checks

Before enabling the experience UI or API routes against a development target, run:

```bash
npm run test:experience
npx tsc --noEmit
```

The scoped test suite includes synthetic DOCX extraction, selectable-PDF extraction, validation failures for unsupported or unusable inputs, and snapshot round-trip checks. `runExperienceExtractionPreflight()` in [extractionPreflight.ts](./extractionPreflight.ts) performs a runtime check for:

- Poppler `pdftotext`, preferred for selectable PDFs when installed.
- `pdf2json`, retained as the selectable-PDF fallback when Poppler is absent.
- Mammoth, required for DOCX text extraction.

Supported experience source formats are DOCX and selectable-text PDF. Legacy binary DOC, TXT, OCR, scanned-only PDFs, encrypted documents, user-authored JSON, and HTML rendering of converted documents are out of scope. Users who need legacy DOC ingestion should convert the file to DOCX before upload.

Runtime defaults are intentionally bounded:

| Limit | Default |
| --- | --- |
| Uploaded source file | 10 MiB |
| DOCX expanded ZIP content | 50 MiB |
| Retained normalized extracted text | 60,000 UTF-16 code units |
| Retained source block | 2,000 UTF-16 code units |
Set `PDFTOTEXT_PATH` when Poppler is installed outside the default lookup path. A missing Poppler binary is not fatal because selectable PDFs can use the `pdf2json` fallback.

The existing database smoke assets are listed below; these are SQL files, not shell commands. Any future execution requires separate authorization, confirmation of remote project `<project-ref>` through Supabase MCP, and rollback-only synthetic fixtures. Do not run them against the local database.

```bash
supabase/checks/experience_registry.sql
supabase/checks/evidence_index.sql
supabase/checks/experience_index_fencing.sql
```

`experience_registry.sql` rolls back all seeded data and verifies registry tables, RLS/grants, private bucket configuration, source reservation/retry behavior, execution-token conflicts, stale-token rejection, optimistic draft saves, pointer invariants, immutable frozen content, multi-parent publication, active replacement, idempotent retries, stale publication rejection, approved-search lineage, and forced rollback of invalid publication payloads. `evidence_index.sql` verifies the evidence-index foundation remains searchable/deletable and server-only. Run Supabase advisors after schema changes; existing foundation warnings should be reviewed separately from experience-ingestion warnings.

The current `@supabase/supabase-js` version expects Node 22+ for native WebSocket support in direct Node scripts. Use the project runtime's supported Node version, or provide the documented Supabase realtime transport option before running live storage smoke scripts under older Node.

`experience_index_fencing.sql` runs as `service_role` and rolls back its synthetic rows. It verifies rejection of expired/replaced tokens, current-token staging and publication, tokenless-publication rejection, and atomic lease consumption on publication/retry. Remote deployment and verification on 2026-10-29 are recorded in [supabase-remote-alignment.md](../../../docs/verification/supabase-remote-alignment.md), including the pre-existing migration-history mismatch that must be reconciled before CLI push/pull.

## Acceptance Evidence

Original verification for `add-structured-project-ingestion` was recorded on 2026-10-29 against this workspace. The following checks passed:

```bash
npm run test:experience
npx tsc --noEmit
npm run lint
npm run build
openspec validate add-structured-project-ingestion --type change --strict --json
```

`npm run test:experience` passes without LibreOffice because legacy DOC conversion is out of scope for v1. Poppler `pdftotext` is optional; selectable PDFs use the `pdf2json` fallback when Poppler is unavailable.

The scoped suite includes `crossWorkflowAcceptance.test.ts`, which runs a synthetic DOCX and selectable-PDF source through upload, private source retention, extraction, deterministic model-style parsing via `generateValidatedStructuredExperienceDraft()`, review save, approval, repeated indexing until publication, retained export, private original download, and approved-search retrieval. The DOCX fixture verifies two separate project parents, persisted logical experience/evidence/chunk IDs, exact child source spans, and selected-source approved search returning the expected retained child and parent lineage. The PDF fixture verifies the same upload-to-approved-index lifecycle for selectable PDF text.

Synthetic database rows and private storage objects in this acceptance run are in-memory test artifacts and are discarded when the test process exits; no remote Supabase project or local persistent database is mutated. No JD-fit generation or formal RAG quality evaluation is part of this change.

### Retry-policy follow-up (2026-11-11)

The [follow-up verification report](../../../docs/verification/supabase-retry-policy-verification-2026-11-11.md) records separately authorized API/UI fixes, 123 passing database-free tests, four passing browser conflict scenarios, lint/type/build results, and remote rollback assertions. The [original remote report](../../../docs/verification/supabase-remote-verification-2026-11-11.md) remains historical evidence: rejection of superseded retries is intentional under the revised policy, not a newly implemented database fix.

Repository SQL checks are `supabase/checks/experience_retry_policy.sql`, `experience_retry_guards.sql`, and `experience_retry_lifecycle.sql`. Their target-confirmed remote runs ended with `ROLLBACK`; all nine persistent database/Storage metadata fingerprints matched the baseline. No migrations or migration-history entries changed.

Browser regressions live in [retryConflicts.browser.mjs](./retryConflicts.browser.mjs). Run them with `npm run test:browser`, which builds the app, serves it on `http://127.0.0.1:3033` (override the port with `EXPERIENCE_PREVIEW_PORT`), runs the script and stops the server. Set `EXPERIENCE_PREVIEW_URL` to run the script alone against a preview that is already running. Playwright is a dev dependency; its Chromium is a one-time `npx playwright install chromium`. The same command runs in CI on every pull request. The script intercepts all APIs and blocks external requests; it verifies one outdated POST and one conflict refresh, explicit retargeting only after user action, and disabled indexing after refresh failure. These fixtures do not exercise the real server or database. Application cleanup is covered by in-memory lifecycle/expiry tests and an isolated PostgREST serialization check, not a new remote API execution.

### Generic search retirement browser walkthrough (2026-11-14)

Recorded for `retire-generic-rag-search` against the already-running `npm run dev` server at `http://localhost:3000`, which hot-reloaded the change, using Chrome browser automation. The experience list held six synthetic `rag-eval__*` sources from the seeded eval corpus.

- **Home page.** Opened `/`. The heading, the Search and Documents navigation, and the JD-fit job description input rendered directly, with no "Search documents" / "JD fit" mode switch.
- **Documents page.** Opened `/documents`. Only the Experience section rendered, listing six sources, with its Upload Experience button. There is no Generic Documents section.
- **Upload modal.** Opened Upload Experience. It showed the experience variant: "Select an experience file (PDF or DOCX)", "Supported: PDF, DOCX", and the private source-grounded review note. Closed it without uploading.
- **Existing source.** Opened the indexed source `rag-eval__strong-match__lumen-freight-dispatch.docx`. Review acknowledgements, draft fields, and source blocks rendered. Inspect Accepted JSON showed the accepted revision and resolved source references. The Download Original link points to `/api/experiences/[id]/file`, which returned 200 with the DOCX content type.
- **Network.** With request capture on, reloading `/` and `/documents` produced only `GET /api/experiences` (200, twice from the development-mode double effect). No request targeted a removed route, and the console showed no errors.
- **Removed routes.** `GET /api/documents` returned the Next.js 404 page in the browser. `POST /api/search`, `POST /api/upload`, and `DELETE /api/documents?id=x` each returned 404.
- **Limitations.** Download Original was verified by its link target and response status, not by saving the file. No upload, parse, approval, or indexing was performed, because those paths are unchanged and would write to the remote project.

### JD Fit Check redesign browser walkthrough (2026-11-15)

Recorded for `redesign-jd-fit-workspace` against the already-running `npm run dev` server at `http://localhost:3000`, which hot-reloaded the change, using Chrome browser automation against the remote project. The list started with the six seeded `rag-eval__*` sources; none of them was changed. Three throwaway DOCX files were generated with `buildMinimalDocx` and deleted afterwards.

- **Upload and auto-chain.** Uploading `walkthrough-throwaway.docx` from the `/experience` drop zone opened `/experience/[id]`, which sent `/extract`, then `/parse` after the refresh read `extracted`, and showed "Draft for version 1 · ready for review" with "Start review".
- **Review.** Each block's rendered `textContent` equalled `block.text`. Removing b3's span put the item into the "No source span" state. Selecting b3's sentence with the pointer opened the popover with that item first, and "Add span" stored `block-0003:0:97`, which reproduces the whole sentence. One attribution was changed from the keyboard.
- **Save & approve.** After the unassigned-blocks acknowledgement the gate read "Save & approve". One click sent `PATCH /draft` then `POST /approve` and no `/index`; the page showed "Approved version 1 · ready for indexing". The attribution edit persisted in the export.
- **Indexing.** One "Index now" click on a second file with two projects and eight evidence items sent three successive `/index` requests and ended at "Indexed · version 1" with "Try a job description". The top-bar pill went from 6 to 8 files.
- **Fit Check.** Two evaluations each sent exactly one `POST /api/jd-fit`. Captions read, for example, "walkthrough-throwaway.docx · Walkthrough Throwaway Project · contribution". "Open in source" landed on the highlighted b3 sentence. A hand-built link to a missing block showed the different-version notice instead.
- **Edit an indexed file.** "Edit · starts draft for version 2" opened Review for the new draft while the list row read "Indexed · draft for version 2 in review" and the source kept `active_version_number: 1`.
- **Reload, polling, delete, redirects.** An `uploaded` source reopened with "Continue processing" and only GET requests. A page opened during a server-side `parsing` run polled until the draft appeared, then stopped. In-page "Delete" removed a throwaway and returned to the list. `/documents` and `/experiences/abc` returned 308 to `/experience` and `/experience/abc`.
- **Narrow viewport.** In a 390 px frame, the document pane came first and the rail followed it, with `scrollWidth` equal to the viewport width.
- **Contrast.** Dark-theme screens were first checked by applying the dark `:root` tokens inline, then again with macOS Appearance set to Dark (`prefers-color-scheme: dark` matched, no inline overrides) on a production preview: the list, the review workspace with highlights, unassigned blocks, an amber missing-span card, the locked approve button and the red delete confirmation, and a Fit Check report with Strong, Partial and Missing labels, gaps and diagnostics were all legible. WCAG ratios were computed for every token pair. These values were raised in `globals.css`: dark `--ink-muted` `#657285` → `#7d8a9c` (3.57 → 4.97:1 on card), light `--sand-label` `#8d6b30` → `#86662d` (4.48 → 4.85:1), and light `--red` `#dc2626` → `#c81e1e` (red text on red wash 3.95 → 4.7:1). The JD placeholder now uses `ink-muted`.
- **Conflict scenarios.** `retryConflicts.browser.mjs` was updated for the read-only export route, the Base UI menu and the current "Version 2 approved · not indexed" label. Its four scenarios were first replayed in Chrome by stubbing `window.fetch` with the script's synthetic responses, then on 2026-11-17 the script itself ran green against `npm run build && npx next start -p 3033`: Playwright 1.58.1 was installed in a scratch folder outside the repository and passed through `PLAYWRIGHT_MODULE_PATH` to a one-line shim that launches the Mac's installed Google Chrome (`channel: "chrome"`), because the Chromium download stalled on this network. The real run caught what the replay could not: the exact-text wait for "Indexed · version 3" matched both the visible label and the screen-reader live region, so Playwright's strict mode threw; the wait now takes the visible one. After that fix all four scenarios reported PASS with one outdated POST each, one conflict refresh, retargeting only after "Index version 3", disabled indexing until "Refresh state" succeeds, no primary on the indexed page, the notice's "Try a job description" button, "This version has no experiences.", the overflow with "Inspect accepted JSON", and no external or unmocked request.
- **Limitations.** Two parses hit an upstream model 503 and succeeded on retry. Approving an unchanged second draft returned 500 ("duplicate key value violates unique constraint experience_revisions_approved_hash_key") from the untouched API; a real edit approved normally. Soft-navigating back to `/experience` showed the summary provider's last fetched list until something refreshed it; this predates the change.

### Copy and feedback browser walkthrough (2026-11-16)

Change `tighten-workspace-copy-and-feedback`, run with `npm run dev` at `http://localhost:3000` against the remote project, in Chrome through browser automation. Two throwaway DOCX files were uploaded and both were deleted at the end; the six `rag-eval__*` sources were not modified.

- **Baseline and suite.** Before: `test:experience` 209, `test:jd-fit` 80, `test:rag-eval` 85, all passing, with lint, typecheck and build green. After: 233, 83 and 85, all passing, with lint, typecheck and build green. No API route, Supabase file or `apiService.ts` changed.
- **Primitives.** On a temporary scratch page (deleted afterwards), busy buttons kept their colour with `aria-busy="true"`, while the locked approve button stayed grey with its lock. The disclosure toggled by mouse, Enter and Space. Only one notice showed when two were raised back to back. Notices auto-dismissed after five seconds, paused while hovered, closed on Escape after F6, and their action links navigated.
- **Experience list.** There is no subtitle or drop-zone hint. Indexed rows show the label and "Indexed <time>" on the meta line with no helper sentence. "How it works" is collapsed by default and opens to six one-sentence stages. Stepper dots show a tooltip such as "Upload: done". With the list loaded while a re-parse ran in another tab, polling raised "<file> is ready for review." with Open once. Deleting a failed throwaway from its row showed the busy confirm button, removed the row and raised "Deleted <file>.".
- **File page.** Upload raised "Uploaded <file>." and the page ran extract then parse, ending at "We found 1 experience and 3 evidence items.". Review guidance has no "Step 4 of 6" prefix. Removing a span and an evidence item each raised a notice with Undo. A real click on Undo restored the evidence item in its original position and the header showed "Unsaved changes". One save sent one `PATCH /draft` and raised one "Draft saved.". Approve showed a busy cobalt "Approving…", raised one "Version 1 approved." and sent no `/index`. "Index now" showed the busy button with "Keep this page open until it finishes." once, and raised one "Version 1 is searchable in Fit Check." with "Try a job description". The polling watcher raised no duplicate. The indexed header names the version once in its label, shows "Approved <time>" on the meta line and has one helper with counts and time. The Edit note is a tooltip and the button's `aria-describedby`. Deleting from the file page returned to the list with "Deleted <file>." still showing.
- **Fit Check.** The heading is "Fit Check" with no intro, and the footer reads "N characters · Cmd/Ctrl + Enter". Evaluating showed a busy "Evaluating…" and the report skeleton. The status line read "Evaluating fit." then "Fit report ready · 5 requirements.". Pressing Missing showed only Missing cards and the gaps note. Pressing the empty Weak tile showed "No requirements are Weak." with "Show all". Arrow keys moved between tiles and Space toggled them, with each change announced, for example "Showing 2 Partial requirements.". Clearing the filter announced "Showing all 5 requirements." and hid the gaps note. A group heading held at 56 px under the top bar while its section scrolled past.
- **Themes.** Every step above ran in the OS dark theme. The list with "How it works" open, an indexed file page and a filtered report were then checked in light by deleting the page's `prefers-color-scheme: dark` rule from the loaded stylesheet in that tab, because the OS setting was not changed.
- **Limitations.** The first evaluation and one parse failed on an upstream model 503 ("high demand") and succeeded on retry. A failed parse shows the model's raw JSON error as its helper, because the API passes that message through; changing it is out of scope here. In development the Next.js dev badge overlaps the notice's leading icon; it does not exist in production builds.

### Workspace structure browser walkthrough (2026-11-16)

Change `settle-workspace-structure`, run with `npm run dev` at `http://localhost:3000` against the remote project, in Chrome through browser automation. Three throwaway DOCX files (`walkthrough-harbor.docx`, `walkthrough-saffron.docx`, `walkthrough-thistle.docx`) were uploaded through `POST /api/experiences` and deleted at the end; the six `rag-eval__*` sources were not modified.

- **Suite.** Before: `test:experience` 233, `test:jd-fit` 83, with lint, typecheck and build green. After: 243 and 83, all passing, with lint, typecheck and `npm run build` green. `git diff --stat main -- app/api supabase app/lib/experience/apiService.ts app/lib/jdFit package.json` is empty.
- **Quiet rows (3.3).** Six indexed rows each rendered one link (the file name), the stepper, the label, the meta line and the "···" button, and no other button; a row that was parsing showed "Finding projects and evidence" with no button; an `uploaded` row showed one "Start processing" button, a draft row one "Start review" button. Clicking a row's meta line opened its file page. Dragging across the meta-line text left a non-collapsed selection and did not navigate (dragging on the file-name link itself starts Chrome's link drag, so the guard was exercised on the row's text). The overflow opened without navigating.
- **Overflow menu (4.1).** `button[aria-haspopup="menu"]`, `menu` and `menuitem` roles with the previous names; "Download original" is a real link with `download`. Enter, Space and ArrowDown opened the menu on the first enabled entry; ArrowDown, ArrowUp (wrapping), Home and End moved; Escape closed and returned focus to the trigger; Tab closed and moved focus on; the page scrolled with a menu open and the popup followed. While a save was in flight, "Re-parse into a new draft" and "Delete" were `aria-disabled`; Enter on the disabled "Delete" did nothing. Deviation from the task wording: Base UI 1.9.0 keeps disabled items focusable (`focusableWhenDisabled` is fixed in `useMenuItem`), so arrow keys land on a disabled entry and announce it instead of skipping it.
- **Span popover (4.4).** A pointer selection inside b2 opened the popover 8 px below the selection, left-aligned, with focus on the checked radio. Escape and a click outside each closed it with no unsaved change and focus on the document pane. A drag from b3 into b4 showed "Select text within one block…". A programmatic selection plus Enter on "Attach selection" opened it the same way. At 900×617 a selection on the bottom block placed the popover above it, fully inside the viewport; a selection ending at the right edge shifted it left. At 900×377 the popover was taller than the viewport and clipped, so `Popover.Popup` now caps its height to Base UI's `--available-height` and scrolls (max-height 302 px there, fully inside). "Add span" on a pointer selection of b1's sentence stored `block-0001:35:185`, which reproduces the selected characters exactly.
- **Read-only approved view (5.5).** The indexed `lumen-freight-dispatch` page loaded its export once (one `GET …/revisions/<id>/export` on a plain visit), showed "Loading the approved version…" meanwhile, then five blocks with four highlights and the rail with text values, static "contribution · unspecified · completed" pills, and only "Source: bN" buttons; `document.querySelectorAll("input, select, textarea").length` was 0 and no gate, save, attach, remove or add-span control existed. "Source: b3" scrolled the pane and outlined the b3 span. A hand-built citation link (`?cite=block-0003:0:40&rev=…`) highlighted the cited 40 characters in this view with "Cited passage highlighted below."; in development that visit fetched the export three times (one from the view, two from the existing citation-quote effect under strict mode). On the throwaway's approved page "Index now" stayed the primary above the same read-only view; after indexing, the page had no primary, "Edit · starts draft for version 2" plus the overflow with "Inspect accepted JSON", and the notice carried "Try a job description" as its only Fit Check shortcut. Edit sent one `POST /draft-from-approved` and switched to the editable workspace (7 form controls, gate, "Save draft").
- **Leave guard (6.5).** With an unsaved attribution change: a hard navigation was blocked by Chrome's own "Leave site?" prompt (the automation reported and cancelled it); a synthetic `beforeunload` was `defaultPrevented`. Clicking "Fit Check", the wordmark, the breadcrumb and the searchable notice's "Try a job description" each showed "Leave without saving?" with focus on "Stay" and no request. "Stay" and Escape kept the edits. "Leave without saving" navigated with no `PATCH`. "Save and leave" sent one `PATCH /draft` (200) and landed on Fit Check. A typed organization with no source reference made "Save and leave" return 422: the confirmation closed, the gate listed "populated source-backed fields require at least one source reference" with "Show where", and the field was outlined. Typing "Lead" into Role and then clicking "Fit Check" with the pointer committed the value and showed the confirmation (a synthetic `.click()` does not blur the field and is not a valid test). With no unsaved edits the links navigated immediately.
- **Back button.** Next 16.4.2 restored the page for the duplicate entry: pressing Back kept the page mounted (a window marker survived) and showed the confirmation. With in-app history (Fit Check → Experience → file page by clicks) "Leave without saving" landed on the list two entries back with no prompt. When the entry behind the page belonged to another document (the page was opened by a typed URL), "Leave without saving" did not leave in this session: `history.go(-2)` fired `beforeunload` but the traversal did not complete, even with the warning suppressed and with a real click, so the user stayed with the edits intact. The page now skips its `beforeunload` warning for 1.5 s after a chosen leave so the browser does not ask a second time; the cross-document Back case is recorded here as a gap.
- **Affordances and labels (7.2).** All 16 editable fields showed the pencil at rest. "Select from source" raised the hint, "Dismiss hint" cleared it with the gate and draft unchanged, and "Select from source" raised it again. A file reopened in `uploaded` showed "Start processing" and sent only reads until clicked, then `POST /extract`, a refresh and `POST /parse`; a file left in `extracted` showed "Continue processing". The `uploaded` helper now reads "Start processing to read the text."
- **Themes.** On 2026-11-17 every step above was run again with macOS Appearance set to Dark (`prefers-color-scheme: dark` matched in the page): quiet rows, the keyboard menu, the running row, "Start processing" and "Continue processing", the popover (placement, Escape, outside press, cross-block, keyboard), the hint, Add span (stored `block-0001:39:163`, exact), every leave-guard path including the typed-then-click case and the in-app Back button, disabled menu entries during a save, the approved read-only page with "Index now", indexing with the notice link intercepted on a dirty draft, the indexed read-only page (one export read, no form controls, "Source: b2" outline, citation highlight, "Inspect accepted JSON"), Edit into a version 2 draft, and deletion from the page and from a row. All screens were legible. The dark pass found that a new pointer selection made while a popover was open closed the popover without opening a new one, because the page ignored selections while one was open and Base UI dismisses the old popover after the release; the early return was removed, and a second selection now replaces the popover (a cross-block second selection shows the one-block message).
- **Limitations.** `retryConflicts.browser.mjs` was updated for the read-only export route and the Base UI menu but not run, because Playwright is not installed on this machine and installing it needs a browser download. Two parses hit an upstream model 503 and succeeded on retry. Approving an unchanged second draft returned 500 ("duplicate key value violates unique constraint experience_revisions_approved_hash_key") from the untouched API; a real edit approved normally. Soft-navigating back to `/experience` showed the summary provider's last fetched list until something refreshed it; this predates the change.

### Evidence-less experience walkthrough (2026-12-11)

Change `fix-evidence-less-experiences`, run against the user's own `next dev` at `http://localhost:3000` (serving this checkout) and the remote project, in the Claude desktop browser pane. No throwaway files; the real `07-profile.docx` source was used with the owner's go-ahead.

- **Suite.** `test:experience` 399, `test:jd-fit` 146, `test:pipeline-explainer` 60, all passing; lint, typecheck and `npm run test:browser` (86 scenarios, `next build` included) green.
- **Stale staging (2b, 4.4).** Before the migration, `POST /api/experiences/<id>/index` for approved version 2 (`e36b6c2b…`) returned 500 "Existing embedding checkpoint is incompatible with the frozen plan", because the failed 2026-12-10 attempt left 25 staged rows under the old 8-parent plan. After `20261211090000_discard_stale_embedding_staging.sql` was applied (function body checked: the raise is gone, the delete is present, grants are `postgres` and `service_role` only, migration history row recorded), nine index calls re-embedded all 25 chunks and published with **7 parents and 25 children**. The source is `indexed` with version 2 active, the lease is cleared and no staging rows remain for that revision. The superseded version 1 (`d635820a…`) still holds 25 unused staging rows; nothing reads them.
- **Popover (4.3).** In the version 3 draft, "Background: Bachelor's degree in Civil Engineering." (paragraph 57) was selected and "Attach selection" opened the popover. It listed the 25 existing evidence items, with the first checked and no Type select, then "Or start a new evidence item in" with all 8 experiences, including the Bachelor's experience (type Education). Choosing it showed Type (default Contribution); Outcome was chosen and "Add passage" closed the popover, underlined the sentence and marked the draft unsaved. "Save draft" moved the draft from version 1 to 2; the stored Bachelor's experience now has one item: kind `outcome`, summary "Bachelor's degree in Civil Engineering.", `source_refs` `block-0057:12:51`, attribution and activity status `unspecified`, `skills` empty.
- **Approve and index (4.3).** The owner checked all eight experiences, approved the version 3 draft and pressed "Index now". Version 3 (`74a8b956…`) is the active revision, `indexed`, with **8 parents and 26 children**; the Bachelor's parent (`…experience_0008…`) has its one child. The lease is cleared and no staging rows remain for it.
- **Limitations.** The popover's anchor is the selection's rectangle captured when it opens. Opening it from the "Attach selection" button after scrolling up from a selection far down the document places the popover at the selection's old position, off-screen; a pointer selection opens it in view. This predates the change.

## Synthetic Parsing Smoke

For a non-network verification, run:

```bash
npm run test:experience
npx tsc --noEmit
```

The structured-generation tests feed completed model-style JSON responses through `generateValidatedStructuredExperienceDraft()`, verify exact source-linked draft spans, verify one-attempt repair/error behavior, and verify draft persistence does not touch active indexed evidence.

For an opt-in live Gemini smoke, set `GEMINI_API_KEY` or `GOOGLE_API_KEY` and keep the source text tiny:

1. Build a synthetic extraction snapshot with `buildExperienceExtractionSnapshot()` containing one named project, one general responsibility, and one intentionally unassigned block.
2. Call `generateValidatedStructuredExperienceDraft()` with the snapshot, a fresh draft revision UUID, and a short timeout.
3. Confirm the returned revision has `status: "draft"`, populated fields/evidence have source spans, and `buildExperienceDraftJson()` includes warnings plus omitted-block coverage.
4. Stop there unless intentionally testing later tasks. Do not call embedding helpers, index endpoints, publication RPCs, or approval during this parsing smoke.

This smoke produces a reviewable source-linked draft only. It is not an approval, embedding preparation, publication, JD-fit evaluation, or formal retrieval-quality benchmark.

## Rollback Guidance

Rollback is non-destructive by default:

1. Disable experience UI/API entry points first.
2. Stop new extraction/parsing/indexing requests and allow active leases to expire.
3. Preserve `experience_sources`, retained source files, extraction snapshots, and approved revisions unless the user explicitly decides they are no longer needed.
4. Remove live indexed experience publications through the coordinated deletion lifecycle once that lifecycle exists; do not delete foundation evidence rows outside that lifecycle.
5. Drop experience-only functions, tables, or the private bucket only after confirming accepted revision history and source files are intentionally discarded.

The existing `supabase/rollback/evidence_index.sql` is destructive for foundation evidence and is not a routine rollback for this workflow.
