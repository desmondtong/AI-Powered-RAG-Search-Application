# Tasks

## 1. Branch and test project

- [x] 1.1 Create branch `improve-experience-extraction-and-review` from `main`, then run `git branch --show-current` and confirm the output
- [x] 1.2 Live evaluations use the single existing Supabase project, which the user decided on 2026-12-01 (design Risks). Before each live session:
  - check no other `rag-eval__` sources are active
  - keep `RAG_EVAL_ALLOW_RESET` unset
  - tear down with `rag-eval:corpus teardown` (never `reset`) when done

  Verify: a read-only query after teardown shows no active `rag-eval__` sources, and the user's real sources are unchanged in count and status

## 2. Evaluation harness and baseline

- [x] 2.1 Add provenance (commit hash, dirty flag, configured and provider-reported model per call) to every report, and refuse aliased models in `--decision` runs (design D14). Verify:
  - `report.test.ts` asserts the fields
  - a guard test asserts a `-latest` model is refused in decision mode and only warned otherwise
- [x] 2.2 Write each run to `<root>/<run-id>/` with `report.json`, `report.md` and `raw/` (design D14). Verify: a test asserts the layout and that a run can be re-scored from `raw/` without model calls
- [x] 2.3 Add a repeat count to live runs, with per-metric min, median and max. Verify: a `metrics.test.ts` case over three scripted results asserts the aggregates
- [x] 2.4 Add synthetic parse-coverage fixtures and the scorer, including drafts without dispositions (design D9). Verify: deterministic scorer tests pass in `npm run test:rag-eval`, and fixture text is synthetic
- [x] 2.5 Add the live `eval:parse-coverage` command, with `--private <dir>` writing only under `.rag-eval/private/` (design D9, D14). Verify:
  - a read-only spy test shows no Supabase or Storage calls
  - a test asserts private summaries contain no block text
- [x] 2.6 Add `eval:compare <baseline> <candidate>` with regression flags and a not-comparable refusal (design D13). Verify: tests cover an improvement with a flagged regression and mismatched fixture versions
- [x] 2.7 Document modes, run directories, decision runs, the private mode and comparison in `app/lib/ragQualityEvals/README.md`. Verify `readme.test.ts` passes
- [x] 2.8 Record baseline B on this commit, with the pipeline still unchanged:
  1. Run the parse coverage eval and the live JD-fit eval in `--decision` mode with 3 repeats, using pinned models.
  2. Copy both runs to `docs/evals/`.
  3. Optionally run a private parse coverage over the user's files.

  Verify: both run directories are committed, and the reports show the commit hash and pinned models

## 3. Shared contracts

- [x] 3.1 In `app/lib/experience/contracts.ts`:
  - export the type, kind, attribution and status tuples
  - add `goal`, `scope`, `reflection` and `education`
  - add `EvidenceItem.skills` (default `[]`)
  - add `block_dispositions` and bump the schema to `"2"`
  - accept `"1"` on read with an in-memory upgrade (design D1)

  Verify: new `contracts.test.ts` cases for v1 upgrade, v2 round trip, disposition on a referenced block, and unknown disposition block ID pass in `npm run test:experience`
- [x] 3.2 Update `resolveQuoteReferences` so a reference without a quote resolves to the whole block (design D4). Verify: `contracts.test.ts` cases for a missing quote, a present unique quote and a repeated quote pass
- [x] 3.3 Update `buildCoverageReport` to report `structuralBlocks` and `excludedBlocks`, with `unreferencedBlocks` excluding disposed blocks (design D3). Verify: coverage tests pass
- [x] 3.4 Make `app/lib/experience/workspace/types.ts` and `app/lib/jdFit/contracts.ts` import the shared tuples instead of copying them (design D2). Verify:
  - a new contract test asserts the JD-fit label schema accepts every ingestion type and kind
  - `npm run test:experience` and `npm run test:jd-fit` pass
- [x] 3.5 Update `app/lib/experience/README.md` (Schema, Source Spans, Evidence Values) for v2. Verify `planningDocs.test.ts` and `workflowDocs.test.ts` still pass

## 4. Parse prompt, skills and gap check

- [x] 4.1 Rewrite the prompt and response schema as `experience-structured-extraction-v3` (design D4). Verify: updated `structuredGeneration.test.ts` asserts:
  - the new rules
  - `description` on every property
  - an optional `quote`
  - the new enums
  - the worked example is synthetic
- [x] 4.2 Implement grounded skills filtering (design D5). Verify: tests cover a kept term, a dropped term with its warning, case and whitespace folding, deduplication and the length caps
- [x] 4.3 Map proposal `block_dispositions` into the canonical draft and validate them against the snapshot. Verify: tests cover an unknown block, a disposition on a referenced block, and a valid structural disposition
- [x] 4.4 Implement the bounded gap-check call, its checkpoint and the `EXPERIENCE_STRUCTURED_GAP_CHECK` switch (design D6, D13). Verify: tests with a scripted client cover:
  - the switch off
  - no call when nothing is unassigned
  - a successful merge
  - an invalid response discarded with a failed checkpoint
  - a skip when less than 15 seconds remain
- [x] 4.5 Add `EXPERIENCE_STRUCTURED_THINKING_BUDGET` and record the model and budget in checkpoints and `model_version` (design D7). Verify: a test asserts the thinking config is sent only when set, and the experience README table lists both new variables

## 5. Draft save and approval rules

- [x] 5.1 Persist v2 drafts with the new coverage fields in `draftPersistence.ts`. Verify: `draftPersistence.test.ts` asserts `structuralBlocks`, `excludedBlocks` and the gap-check checkpoint are stored
- [x] 5.2 In `apiService.ts`, drop the unassigned acknowledgement check on save and replace it on approval with per-block `unassigned-block` field errors (design D8). Verify: `draftSave.test.ts`, `approval.test.ts` and `apiEndpoints.test.ts` cover:
  - saving with unassigned blocks
  - approval rejected and naming each unassigned block
  - approval of a v1 draft ignoring its old acknowledgement
- [x] 5.3 Update corpus seeding to exclude remaining unassigned blocks instead of acknowledging them (design D12). Verify `corpus/commands.test.ts` passes
- [x] 5.4 Update the API contract docs and examples that mention `unassigned_blocks`. Verify `apiContractDocs.test.ts` passes

## 6. Index headers

- [x] 6.1 Add organization, period and skills headers, skip disposed blocks, and bump `EXPERIENCE_EMBEDDING_CONTEXT_VERSION` and `EXPERIENCE_CHILD_PLANNING_VERSION` (design D11). Verify: `embeddingPreparation.test.ts`, `childPlanning.test.ts` and `indexPlanning.test.ts` assert:
  - the new headers in `embedding_text`
  - an unchanged `child_text`
  - no child from a disposed block

## 7. Fit Check context

- [x] 7.1 Extend the citation label index with organization, period label, attribution and activity status (design D10). Verify: `report.test.ts` or `retrieval.test.ts` cases cover the `education` and `reflection` labels and the failed-lookup null context
- [x] 7.2 Send the per-passage context in `buildReportPrompt` behind `JD_FIT_PASSAGE_CONTEXT`, and bump the prompt to `jd-fit-report-v2` with the team, planned and goal rules (design D10, D13). Verify:
  - `report.test.ts` asserts the payload with the switch on and off, and the rules
  - `endToEnd.test.ts` passes with an unchanged citation shape
- [x] 7.3 Update the jd-fit `README.md` (Pipeline, Citation Semantics, Configured Limits). Verify `docs.test.ts` passes

## 8. Comparison runs and decision

- [x] 8.1 Run the parse coverage eval in `--decision` mode for C1, C2 and C3 (design D13), and compare each with B using `eval:compare`. Verify: the run and comparison directories are committed under `docs/evals/`
- [x] 8.2 Choose the parse configuration P against the pass criteria, then run the live JD-fit eval for P and P+J with 3 repeats each and compare with B. Verify: comparisons are committed, and every flagged regression is explained or fixed
- [x] 8.3 Write the decision record in `app/lib/experience/README.md`:
  - the comparison table
  - the chosen model pinned to an exact version
  - thinking budget and gap-check defaults
  - the judge-context outcome

  Then set those defaults in code and remove the `JD_FIT_PASSAGE_CONTEXT` switch if context is kept. Verify:
  - the README table matches the committed runs
  - the defaults in `structuredGeneration.ts` and `jdFit/config.ts` match the record

## 9. Review UI

- [x] 9.1 Add `addEvidenceFromBlock` and `setBlockDisposition` to `useDraftEditor` (design D8). Verify with workspace unit tests for:
  - the item shape
  - logical ID uniqueness
  - disposition removal on add
  - unsaved-change tracking
- [x] 9.2 In `DocumentPane`, show muted "structural" and "excluded" labels and inline "Add to …", "Exclude" and "Undo exclusion" actions, with an "Add to …" chooser (experience, kind, attribution, status) that follows the `SpanPopover` placement and dismissal rules. Verify: `npm run test:browser` covers rescue, exclude, undo and dismissal
- [x] 9.3 In `gate.ts`, `ApprovalGate.tsx` and `copy.ts`, replace the unassigned acknowledgement with one open item per unassigned block, each linking to its block, and retire `copy.ts:194`. Verify: gate unit tests and `npm run test:browser` show "Approve · N items left" falling as blocks are resolved
- [x] 9.4 In `ExperienceRail`, add the new kinds, an editable skills list and the education type label. Verify: `npm run test:browser` covers editing skills and choosing `reflection`

## 10. Integration and walkthrough

- [x] 10.1 Run `npm run lint`, `npx tsc --noEmit`, `npm run test:experience`, `npm run test:jd-fit`, `npm run test:rag-eval`, `npm run build` and `npm run test:browser`. Verify all pass
- [x] 10.2 Do a browser walkthrough on a synthetic upload with `npm run dev`:
  1. Upload, extract and parse.
  2. Check the structural blocks are muted.
  3. Rescue one block and exclude one.
  4. Approve and index.
  5. Run Fit Check and confirm the captions show the new kinds or type.

  Verify by recording the dev command, URL, steps, results and screenshots in the implementation summary
- [x] 10.3 Re-parse the `01` and `07` drafts and compare unassigned counts with the 2026-12-01 baseline (01: 12, 07: 10). Verify: the counts are recorded in the implementation summary, without copying document text

## Apply notes (2026-12-01)

- **10.1:** `npm run lint`, `npx tsc --noEmit`, experience (318), JD-fit (89) and rag-eval (114) tests, `npm run build` and `npm run test:browser` (28 scenarios across `retryConflicts`, `shell` and the new `review` script) pass. In the cloud container the browser scripts were run with `PLAYWRIGHT_MODULE_PATH` pointing at the preinstalled Playwright, because the project pins a different version; CI is unaffected.
- **10.2 browser walkthrough:** `next dev -p 3100` on the owner's Mac with the real APIs, URL `http://localhost:3100`, driven by Playwright (Chromium). Steps:
  1. Uploaded a synthetic DOCX (8 paragraphs); extract and parse ran in the browser.
  2. Review opened with the contact line already `excluded` and the gate ready.
  3. "Undo exclusion" made it unassigned and the gate showed one item; "Exclude" restored it.
  4. Removing the reflection item made its block unassigned. "Add to …" opened the chooser with the nearest experience suggested; Escape closed it and returned focus to "Add to … b7".
  5. Adding it back as `reflection` / `individual` cleared the gate ("Save & approve"). Edited skills on one item. Save & approve, then Index now, both succeeded.
  6. Fit Check on a two-requirement JD returned strong (contribution) and partial (reflection), with captions naming the kind.
  7. Deleted the synthetic file through the overflow menu.

  No page errors. Screenshots `01`–`10` are in the git-ignored `.rag-eval/walkthrough/` on the Mac. Afterwards Supabase held only the owner's 7 real drafts.
- **10.3 re-parse** with the chosen defaults (`gemini-3.5-flash-lite`, prompt v5, schema 2, gap check on), no repair, counts only:

| File | Unassigned before → after | Cited blocks | Coverage | Experiences | Evidence |
| --- | --- | --- | --- | --- | --- |
| 01 | 12 → 0 | 52 of 53 | 0.70 → 0.99 | 2 projects | 20 → 32 (goal 2, reflection 2) |
| 07 | 10 → 0 | 56 of 57 | 0.97 → 0.98 | 5 → 8 (5 general, 3 education) | 29 → 25 |

  The one structural block in each file is block 1, the document title.

## Workflow follow-up

- Delete `docs/handoff/experience-parsing-quality.md` (on branch `claude/eager-newton-vr7z4k`) once this change is merged, as the handoff requests.
- Archive the change as the last commit on the branch, then open the PR and rebase-merge once CI is green.
