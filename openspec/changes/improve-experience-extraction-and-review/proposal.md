# Proposal

## Why

Every Project Experience file in Review comes back with source blocks marked "unassigned", and today only cited evidence is indexed. Anything the parser skips is therefore invisible to Fit Check unless the user notices and fixes it by hand. A diagnosis of the 7 uploaded files (2026-12-01) found 30 unassigned blocks:

| Cause | Blocks | Share |
|---|---|---|
| Goal, Scope and Reflection sections, which have no evidence kind | 13 | 43% |
| Titles and section headings | 7 | 23% |
| Organization and Period lines orphaned when sub-sections were merged | 6 | 20% |
| Real content the model missed, all in the longest file | 4 | 13% |

The quote-matching repair path never ran, so the losses come from the schema, the prompt and the review flow, not from text extraction. The review gate makes it worse. Its only option is a checkbox saying unassigned blocks "don't belong in any experience", so a missed paragraph is discarded rather than recovered. Downstream, the Fit Check judge receives only raw passage text, so reviewed labels such as team or individual attribution never inform its fit decisions.

## What Changes

- **Extraction schema v2**
  - Evidence kinds gain `goal`, `scope` and `reflection`.
  - Experience types gain `education`.
  - Evidence items gain a `skills` list of grounded skill terms.
  - Revisions gain `block_dispositions` for blocks deliberately left out of evidence (`structural` or `excluded`).
  - **BREAKING** for any reader that hard-codes the current kind and type lists.
- **Account for every block.** The parser must account for every retained block, either through an evidence or field reference or through a disposition. The prompt defines each kind, `context_refs` and sub-section grouping, and its version is bumped. Block references may omit the quote to cite a whole block.
- **Gap check.** One bounded follow-up model call runs over content blocks that are still unaccounted for, within the existing parse deadline, and is recorded as its own checkpoint.
- **Measured model choice.** The parse model and its thinking budget become explicit configuration. The default is chosen from a parse-coverage evaluation, not by assumption.
- **Review rescue.** The single "unassigned blocks" acknowledgement is replaced by a per-block decision: "Add to …" (a new evidence item spanning the block, with kind and attribution) or "Exclude". Structural blocks are shown as structural and can be changed. Approval requires every block to be cited or to carry a disposition.
- **Fit Check alignment.**
  - The JD-fit contracts accept the new kinds and type from one shared definition, so labels are not silently dropped.
  - The fit judge receives each passage's approved labels: experience title, type, organization, period, evidence kinds, attribution and activity status.
  - The report prompt version is bumped.
- **Index context.** Embedding headers add organization, period and skills. The chunking and embedding-context versions are bumped.
- **Evaluation first.** The harness gains the following before any pipeline change, so that before/after is measured rather than assumed:
  - a synthetic parse-coverage evaluation reproducing the observed document patterns
  - run provenance: commit hash and the exact model versions used
  - repeated live runs
  - retained run directories with raw outputs
  - a baseline-against-candidate comparison report
  - pinned models for decision runs

  The current pipeline is recorded as a baseline first. Each change (prompt and schema, gap check, model, judge context) is then compared against it, with pass criteria fixed in advance.

Out of scope:
- Hybrid search and reranking (change `improve-approved-evidence-retrieval`).
- Tolerant or fuzzy quote matching.
- A structure-aware DOCX or PDF parser.
- Indexing unreviewed blocks.
- A `metrics` field.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `structured-project-ingestion`: new kinds, type and skills; whole-block references; every block accounted for; gap check; per-block review dispositions; richer embedding headers.
- `jd-fit-workspace-ui`: review layout distinguishes structural, excluded and unassigned blocks; per-block rescue replaces the unassigned acknowledgement in the approval gate; the rail edits skills and offers the new kinds.
- `jd-fit-evaluation`: citation labels cover the new type and kinds; the fit judge receives approved context labels for each passage.
- `rag-quality-evals`: adds a parse-coverage evaluation over synthetic experience documents.

## Impact

- **Ingestion code:**
  - `app/lib/experience/contracts.ts`: schemas, the coverage report and quote resolution.
  - `structuredGeneration.ts`: prompt, response schema, gap check and model configuration.
  - `draftPersistence.ts`, and the draft save and approval checks in `apiService.ts`.
  - `parentPlanning.ts`: headers and versions.
  - `app/lib/experience/README.md`.
- **Review UI:**
  - `app/lib/experience/workspace/` (`types.ts`, `gate.ts`, `review.ts`, `copy.ts`).
  - `app/experience/[id]/_components/` (`DocumentPane`, `ExperienceRail`, `ApprovalGate`, `SpanPopover`).
  - `_hooks/useDraftEditor.ts`.
- **Fit Check:**
  - `app/lib/jdFit/contracts.ts` and `context.ts`, for the label enums.
  - `report.ts`, for the judge payload and prompt version.
  - The `README.md` for the jd-fit module.
- **Evaluations:** `app/lib/ragQualityEvals/` (versions and report provenance, run directories, repeats, fixtures, a new parse-coverage runner, a compare command, corpus seeding). Decision runs are committed under `docs/evals/`.
- **Data:**
  - No migration.
  - Canonical revisions move to `schema_version "2"`. Readers keep accepting `"1"`, because approved JSON is immutable.
  - The 7 existing drafts must be re-parsed to benefit. They contain no approved or indexed revisions.
- **Configuration:**
  - new optional `EXPERIENCE_STRUCTURED_THINKING_BUDGET`, `EXPERIENCE_STRUCTURED_GAP_CHECK` and `JD_FIT_PASSAGE_CONTEXT` (the last is temporary)
  - `EXPERIENCE_STRUCTURED_MODEL` defaults to an exact model version chosen by the comparison
  - live evaluations run against the existing Supabase project, with teardown after each session and `reset` never used
- **Tests:** `npm run test:browser` must pass, and a real browser walkthrough is required (changes touch `app/experience` and `app/lib/experience/workspace`).
