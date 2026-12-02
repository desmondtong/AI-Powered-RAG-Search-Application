# Design

## Context

See proposal.md, "Why", for the diagnosis. The current state that shapes the approach:

- **Extraction**
  - DOCX goes through `mammoth.extractRawText` and is split on blank lines into one block per paragraph (`extractionSnapshot.ts`).
  - The user's files are written as `Label: value` paragraphs, so each label stays with its value. Bare blocks are only titles and section headings.
- **Parse**
  - One Gemini call (`structuredGeneration.ts:668`), `gemini-flash-lite-latest`, temperature 0.1, no thinking configuration.
  - Prompt `experience-structured-extraction-v2`. The response schema has no property descriptions.
  - Repair ran in 0 of 7 drafts. All 282 references observed quote a whole block.
- **Contracts**
  - `contracts.ts` owns `STRUCTURED_EXPERIENCE_SCHEMA_VERSION = "1"` and the type and kind enums.
  - The enums are copied in `workspace/types.ts:6-11` and `jdFit/contracts.ts:80-84`.
  - `buildCitationLabelIndex` (`jdFit/context.ts:206-212`) silently skips values outside its copy.
- **Coverage and gate**
  - `buildCoverageReport` (`contracts.ts:412`) counts any block with a span as referenced.
  - Draft save and approval (`apiService.ts:751, 907`) require `review_acknowledgements.unassigned_blocks` when blocks are unreferenced.
  - The rail can add spans to existing evidence items only (`useDraftEditor.ts:137`, `SpanPopover`). It cannot create an evidence item.
- **Indexing**
  - Child chunks come only from evidence `source_refs`. `context_refs` feed parent text only (`parentPlanning.ts:413, 661`).
  - The headers are type and title, role, technologies and kinds (`parentPlanning.ts:526`).
- **Fit Check**
  - The judge payload is `{ handle, source_file_name, text }` (`report.ts:55-59`).
  - Citation labels are attached from approved JSON by `resolveCitationLabels` before the report call.
- **Data**
  - 7 drafts, all `schema_version "1"`. Nothing is approved or indexed (`document_chunks` has 0 rows).
- **Eval seeding**
  - Corpus seeding approves parsed drafts by setting the unassigned acknowledgement (`ragQualityEvals/corpus/commands.ts:152`).

## Goals / Non-Goals

**Goals:**
- Make "unassigned" mean "a content block nobody has decided about", and make deciding cheap.
- One source of truth for the schema's value lists, shared by ingestion, the review UI and Fit Check.
- Feed reviewed labels to the fit judge without changing what a citation is.
- Choose the parse model from measured coverage, not by assumption.

**Non-Goals:**
- Changing retrieval ranking, search or the context budget. That belongs to `improve-approved-evidence-retrieval`.
- Sending parent text to the judge.
- Fuzzy quote matching.
- A structure-aware parser.
- Indexing blocks without a reviewed evidence item.
- A migration of stored rows.

## Decisions

### D1. Canonical schema v2, readers accept v1 and v2
**Choice:** bump `STRUCTURED_EXPERIENCE_SCHEMA_VERSION` to `"2"`. v2 adds:
- the kinds `goal`, `scope` and `reflection`
- the type `education`
- `EvidenceItem.skills: string[]` (default `[]`)
- the revision field `block_dispositions: [{ block_id, disposition: "structural" | "excluded", reason }]`

Parsing accepts `"1"` and upgrades it in memory: empty skills, empty dispositions, and the old unassigned acknowledgement ignored. Writes always produce v2. Approved v1 JSON is never rewritten, because approval freezes content and its hash. The export schema and `hashCanonicalRevisionContent` accept both versions.

**Why not keep v1 and add optional fields?** New enum values would be invalid v1, and the version is the documented provenance signal used by evals and exports.

### D2. One shared value list
**Choice:** export the type, kind, attribution and status tuples from `app/lib/experience/contracts.ts`. `workspace/types.ts` and `jdFit/contracts.ts` import them instead of copying. A contract test asserts that the JD-fit label schema accepts every ingestion value.

**Alternative:** keep the copies and add a sync test. That was rejected because the copies are exactly how silent label loss would happen.

### D3. Dispositions instead of a block map
**Choice:** the model returns `block_dispositions` only for blocks it deliberately does not cite. Coverage is computed as "referenced, or disposed".
- In a saved or approved draft, a disposition on a referenced block is a validation error (`disposition-on-referenced-block`).
- In a model proposal, a disposition on a block that is also cited is dropped with a parsing warning, because it changes nothing the draft claims; implemented this way during apply.
- Unknown block IDs are a validation error in both.

**Why not a full per-block map:**
- Field and evidence references already say which blocks are used and by which experience. Repeating that for every block costs output tokens and creates two sources of truth.
- Grouping errors such as merged sub-sections are handled by prompt rules and the spec scenario, not by the map.

**Coverage report:** `buildCoverageReport` gains `structuralBlocks` and `excludedBlocks`. `unreferencedBlocks` keeps its name but excludes disposed blocks. `coverageRatio` stays character-based over referenced text.

### D4. Prompt and response schema v3
`EXPERIENCE_STRUCTURED_PROMPT_VERSION` becomes `experience-structured-extraction-v3`, with the following changes. During apply, the parse-coverage comparison (C1–C3b) showed every model marking a profile's opening summary paragraph `structural`, so `v4` adds one rule: a summary or profile paragraph is content, cited as context or general-experience background.

**Prompt rules:**
- Every block must be referenced or disposed. Name the dispositions and when to use each.
- Define every evidence kind in one line, including the three new ones.
- Define `context_refs` as background passages that support the experience without being evidence.
- Define project, general-experience and education.
- Sub-sections that state their own organization or period become separate experiences.
- `skills` must be terms copied from the item's cited text.

**Response schema:**
- Add a `description` on every property.
- Make `quote` optional in `sourceQuoteSchema`.

**Example:** one short synthetic worked example with a heading, a label line, a goal, a contribution and a reflection.

The model may now cite a whole block by ID alone. `resolveQuoteReferences` maps a missing quote to `[0, block.text.length)`, and exact unique matching is unchanged when a quote is present.

### D5. Skills are grounded by containment
**Choice:**
- After span resolution, keep a skill term only if its case-folded, whitespace-collapsed form occurs in the item's referenced text, normalised the same way.
- Drop the rest and add one warning, for example "Removed N skill terms not found in their evidence".
- Deduplicate case-insensitively, keeping the first spelling.
- Allow at most 12 terms per item, each up to 60 characters.

**Why:** this keeps the spec's "populated fields reference source" property without forcing a span per term. It is deterministic and cheap to test.

**Trade-off:** synonyms such as "monitoring" for "Runtime Detection" are lost. Keyword expansion beyond the source text belongs to retrieval (change 2).

### D6. Gap check
**When it runs:** after the first proposal passes validation, compute the coverage. If content blocks remain unassigned and at least 15 seconds of the parse deadline remain, make one call.

**What the call receives:**
- the experience list: logical IDs, titles and types
- the unassigned blocks, with their immediate neighbours as read-only context

**What it returns:** evidence items attached to existing experiences, plus dispositions for the unassigned blocks only.

**How the result is used:**
- The response is validated with the same rules, and only additions whose targets exist are merged.
- Invalid or late output is discarded, without repair.
- A checkpoint `{ stage: "gap-check", status, detail: { attempted, resolved } }` is appended to `parsing_checkpoints`.

**Why not repair or multi-pass:** the observed misses are few and confined to the longest file. One targeted call is cheap and bounded. Outline-then-extract is unjustified at these sizes (7k–12k characters).

### D7. Parse model is configuration, the default is chosen by evaluation
**Choice:**
- Add `EXPERIENCE_STRUCTURED_THINKING_BUDGET`. When unset, no thinking configuration is sent, as today.
- Record the model and budget in the generation checkpoint and in `model_version`.
- Choose the default through the D13 comparison: the configuration with the fewest missed content blocks and no flagged regression that stays within the deadline.
- Set that default to an exact model version, not a `-latest` alias (D14), and record the comparison in the README.

**Model IDs:** take current Gemini IDs from the provider documentation at implementation time, not from memory.

### D8. Review rescue
**Draft editor actions** (`useDraftEditor`):
- `addEvidenceFromBlock(blockId, { experienceIndex, kind, attribution, activity_status })` creates an item with:
  - `logical_id`: a new `ev-…` ID unique within the draft
  - `summary`: the block text truncated to the summary limit, editable
  - `source_refs`: one whole-block span
  - `skills: []`
  It also removes any disposition on that block.
- `setBlockDisposition(blockId, "excluded" | null)`.

**Document pane:** each non-referenced block shows a muted label and inline actions. "Add to …" opens a chooser built on the `SpanPopover` placement and dismissal behaviour, with experience, kind, attribution and status.

**Gate** (`gate.ts`):
- The `unassigned_blocks` acknowledgement item is removed.
- One open item is added per unassigned block, targeting `{ kind: "block", blockId }`.
- `copy.ts:194` is retired.

**Server** (`apiService.ts:751, 907`):
- Draft save drops the acknowledgement check and accepts unassigned blocks, so partial review can be saved.
- Approval replaces the acknowledgement check with one `unassigned-block` field error per block (`blocks.<block_id>`).
- `review_acknowledgements.unassigned_blocks` stays in the schema for v1 compatibility, is no longer required, and is ignored for v2.

**Why "Add to" creates a whole-block item:** whole-block evidence is what the model produces anyway. Users can narrow it later with the existing span tools.

### D9. Parse coverage evaluation
**Where it lives:** a new runner under `app/lib/ragQualityEvals/`, for example `cli/parseCoverage.ts` with an npm script `eval:parse-coverage`.

**What it does:**
- Builds synthetic DOCX files with the existing `corpus/docx.ts` writer, one paragraph per block.
- Runs the real extraction snapshot and structured generation in memory.
- Scores each run against per-block expected roles (`content` or `structural`).

**Requirements:**
- It needs `GEMINI_API_KEY`.
- It never touches Supabase or Storage.
- The scorer has deterministic unit tests over scripted proposals.

**Fixtures:** they mirror the observed patterns, with synthetic text only:
- label-prefixed paragraphs
- goal, scope and reflection sections
- a profile with three sub-sections, each with its own organization and period
- an education entry
- a long three-project file of about 10k characters

### D10. Fit Check gets approved context
**Label index:** extend `buildCitationLabelIndex` and `RevisionLabelIndex` to also capture:
- per experience: organization value and period label
- per evidence item: `attribution` and `activity_status`

**Judge payload:** `buildReportPrompt` sends `{ handle, source_file_name, text, context: { experience_title, experience_type, organization, period, evidence_kinds, attribution: [...distinct], activity_status: [...distinct] } }`.

**Report prompt version:** `jd-fit-report-v2`, which adds these rules:
- Context fields are labels about the passage, not evidence.
- Team-attributed, planned or ongoing passages cannot alone justify `strong`.
- Citations remain handles only.

**Public contract:** the response's citation shape does not change, apart from the wider enums. `validation.ts` is unchanged.

**Why not use the label lookup's failure path to skip context:** the spec requires a report even when labels fail. Null context keeps today's behaviour in that case.

### D11. Index header and versions
`buildContextualHeaders` adds these lines, each only when present:
- `Organization: …`
- `Period: …`
- `Skills: …` (union of the item skills, in order)

Bump the following:
- `EXPERIENCE_EMBEDDING_CONTEXT_VERSION` to `experience-embedding-context-v2`
- `EXPERIENCE_CHILD_PLANNING_VERSION`, because disposed blocks never become children

Existing indexed revisions keep their recorded versions. Nothing is indexed today.

### D12. Eval corpus seeding follows the new gate
`approveParsedDraft` (`corpus/commands.ts:133`) changes so that:
- it sets an `excluded` disposition for each remaining unassigned block, recorded in the log, instead of the acknowledgement
- fixtures that expect evidence from a block assert it was not excluded

### D13. Baseline first, then one switch at a time
**Order of work:** the harness improvements (D9, D14, the repeat count and the comparison command) land before any pipeline change. The baseline is recorded on that commit, where the pipeline is still today's: prompt v2, the current model, no gap check, the v1 schema. Pipeline changes then land behind switches:

| Switch | Setting | Removed after the decision? |
|---|---|---|
| Gap check | `EXPERIENCE_STRUCTURED_GAP_CHECK` (`on`/`off`) | No, kept as an operational kill switch |
| Parse model | `EXPERIENCE_STRUCTURED_MODEL` (existing) | No |
| Thinking | `EXPERIENCE_STRUCTURED_THINKING_BUDGET` (D7) | No |
| Judge passage context (D10) | `JD_FIT_PASSAGE_CONTEXT` (`on`/`off`) | Yes, once the decision is recorded |

**Configurations to compare.** Each is run against the same fixtures, with 3 repeats for live runs.

Parse coverage evaluation, which isolates the parse stage:

```
 B   baseline commit         prompt v2, schema v1, current model, no gap check
 C1  prompt v3 + schema v2   gap check off, same model as B
 C2  C1 + gap check
 C3  C2 + Flash with thinking (at least one budget)
```

Live JD-fit evaluation, covering the whole pipeline:

```
 B        baseline commit
 P        best parse configuration from C1-C3, judge passage context off
 P+J      P with judge passage context on
```

B against P shows what the parse changes did to retrieval and fit labels. P against P+J shows the effect of the judge context alone.

The v2 prompt is not kept in code after the change. B is compared across commits, which D14's commit hash makes traceable. Live JD-fit runs reseed the corpus for each configuration, because the parse output decides what is indexed.

**Pass criteria, fixed before any candidate run:**
- Parse coverage: missed content blocks go down, and no expected content block ends up `excluded`.
- Live JD-fit:
  - `retrieval_recall` does not drop
  - `ingestion_coverage` does not drop
  - fit-label accuracy does not drop
  - `unsupported_positive_claims` stays at 0
- "Does not drop" means the candidate's median is at least the baseline's minimum, for each fixture.
- Any regression the comparison report flags must be explained in the decision record or fixed.

**Comparison command:** `eval:compare <baseline-run> <candidate-run>` reads two retained runs (D14). It writes a Markdown and JSON diff per metric and fixture, with min, median and max per side, and flags regressions. It refuses runs with different fixture or scorer versions.

**Why not keep v2 and v3 prompts switchable:** the v3 prompt needs schema v2 enums. Keeping both doubles the code to maintain for a one-off measurement. The baseline commit already captures v2 exactly.

### D14. Provenance, retention and pinned models
**Provenance added to every report** (`versions.ts` and the report builders):
- `git rev-parse HEAD`
- a dirty-tree flag
- for each model call, the configured name and the provider-reported model version (Gemini responses carry a `modelVersion` field)

**Run directory:**
- Each run writes `<root>/<run-id>/`, where the run ID is `YYYYMMDD-HHMM-<type>-<label>`.
- It contains `report.json`, `report.md` and `raw/`, with one JSON per case holding the model responses, parsed draft, retrieved hits and JD-fit report.
- The default root is the git-ignored `.rag-eval/runs/`.
- Decision runs (B and C1–C3) are copied to `docs/evals/<run-id>/` and committed. All fixture text is synthetic. These runs are the history that later changes compare against.

**Private runs:**
- The parse coverage runner accepts `--private <dir>` to parse the user's own DOCX files.
- It writes only under `.rag-eval/private/` and reports counts and block positions, never text.
- The expected-role labels for private files also live there.
- These runs are never committed, which matches the fixture rule that real documents are never committed.

**Pinned models:**
- Runs flagged `--decision` refuse model names ending in `-latest` or other known aliases.
- That covers both the parse model and `JD_FIT_MODEL`, so recorded numbers stay reproducible.
- Ad hoc runs only warn.

**Older reports:** reports from before this change lack the commit and model provenance and used older fixtures. They are not comparable and are not imported. The baseline B replaces them.

### D15. Tolerant quote resolution, prompt v5 and specific repair feedback
Added during apply, after the live seed failed twice on the synthetic `strong-match` fixture. The model quoted "Lumen Freight" for the organization in a block that contains it twice (once in the project title), and paraphrased a context quote. Exact-and-unique matching rejected the whole draft, and the single repair repeated the mistakes.

**Choice:** three layers.
- **Code (`resolveQuoteReferencesTolerantly`).** Ownership stays strict (another source or snapshot, unknown block). Within the named block: exact match; for a repeated quote, its first occurrence; otherwise the original text that matches after folding typographic quotes, dashes, non-breaking spaces and whitespace runs; otherwise the whole block. Every span is exact retained text. Each non-exact outcome adds a parsing warning naming the field path, so the reviewer can narrow it. The strict `resolveQuoteReferences` stays for callers that need it.
- **Prompt v5.** Quotes are copied character for character; when a phrase repeats in a block, quote a longer unique phrase or omit the quote.
- **Repair feedback.** Reference errors carry their field path, and the repair request explains how to fix references.

**Why not leave matching strict and rely on the prompt:** the prompt already asked for unique quotes, and the model ignored it in both attempts. Only code can guarantee the parse does not fail on a near-miss. **Why not ask for occurrence numbers or offsets:** language models count characters unreliably.

**Trade-off:** a whole-block fallback can cite more text than the claim needs. It is still the author's own text, and the warning points the reviewer to it.

## Risks / Trade-offs

- **Live evaluation shares the Supabase project with the user's real files.** The user decided on 2026-12-01 to accept this for a personal project rather than add a branch or second project. The effects:
  - While seeded, synthetic sources appear in real Fit Check results.
  - Once the user's files are indexed, they act as extra distractors in live metrics.
  - `reset` would delete the real files.

  Mitigations:
  - Never run `reset`, and keep `RAG_EVAL_ALLOW_RESET` unset.
  - Tear down the seeded corpus after each live session; teardown deletes only manifest sources.
  - Record B, P and P+J before re-indexing the user's files, since today none are indexed, so all three see the same corpus.
  - Note in each decision record how many user sources were indexed at run time.
  - A separate project or a persistent branch can be adopted later without changing the harness: only `RAG_EVAL_ALLOWED_PROJECT_REF` and the env file change.
- **Repeated live runs and four configurations cost Gemini calls and time.** → Only decision runs repeat, and the parse coverage eval needs no seeding.

- **The stronger model or the gap check adds latency or cost.** → Both are measured by D9. The gap check is skipped when fewer than 15 seconds remain, and the default model is changed only with numbers recorded.
- **The model over-uses `excluded` to satisfy "account for every block".** → The prompt reserves `excluded` for boilerplate and contact details. D9 counts expected content blocks that end up excluded as misses. Review shows excluded blocks muted but visible, with "Add to …".
- **The new kinds dilute retrieval:** goal and scope text matches requirements as if it were achievement evidence. → The kinds are in the headers and, through D10, in the judge context, with a rule that goals and scope are weaker than outcomes. Change 2's evals measure distractor precision.
- **Grounded skills miss synonyms.** → Accepted for v1 (D5).
- **v1 drafts lose their acknowledgement and now block approval until resolved.** → Intended. The 7 drafts are re-parsed anyway, and the gate lists every block to resolve.
- **Three UI surfaces change:** the pane, the gate and the rail. → `npm run test:browser` plus a real browser walkthrough of the rescue, exclude, approve and index flows on a synthetic upload.
- **Readers outside the repo pin the old enums.** → None are known. The export carries `schema_version`, so consumers can branch.

## Migration Plan

1. Ship code with v1 and v2 readers. No database migration. The defaults are the configuration chosen by D13, pinned to exact model versions.
2. Re-parse the 7 drafts through the existing parse endpoint, which creates a new draft revision.
3. Review, rescue or exclude, approve, then index.

Rollback: revert the deploy. v2 drafts created in the meantime would not parse under v1 code, so re-parse them after the rollback. Approved v2 revisions would have to be re-created. Avoid approving until the release is confirmed.

## Open Questions

- Exact thinking budgets to try in D7 (for example 1024 and 4096). These are tuned during evaluation and don't change the approach.
- Whether the "Add to …" chooser pre-selects the experience of the nearest referenced neighbour block. This is a UX detail settled in the browser walkthrough.
