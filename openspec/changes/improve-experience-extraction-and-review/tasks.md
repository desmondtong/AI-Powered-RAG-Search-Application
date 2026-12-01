# Tasks

## 1. Branch and shared contracts

- [ ] 1.1 Create branch `improve-experience-extraction-and-review` from `main`, then run `git branch --show-current` and confirm the output
- [ ] 1.2 In `app/lib/experience/contracts.ts`:
  - export the type, kind, attribution and status tuples
  - add `goal`, `scope`, `reflection` and `education`
  - add `EvidenceItem.skills` (default `[]`)
  - add `block_dispositions` and bump the schema to `"2"`
  - accept `"1"` on read with an in-memory upgrade (design D1)

  Verify: new `contracts.test.ts` cases for v1 upgrade, v2 round trip, disposition on a referenced block, and unknown disposition block ID pass in `npm run test:experience`
- [ ] 1.3 Update `resolveQuoteReferences` so a reference without a quote resolves to the whole block (design D4). Verify: `contracts.test.ts` cases for a missing quote, a present unique quote and a repeated quote pass
- [ ] 1.4 Update `buildCoverageReport` to report `structuralBlocks` and `excludedBlocks`, with `unreferencedBlocks` excluding disposed blocks (design D3). Verify: coverage tests pass
- [ ] 1.5 Make `app/lib/experience/workspace/types.ts` and `app/lib/jdFit/contracts.ts` import the shared tuples instead of copying them (design D2). Verify:
  - a new contract test asserts the JD-fit label schema accepts every ingestion type and kind
  - `npm run test:experience` and `npm run test:jd-fit` pass
- [ ] 1.6 Update `app/lib/experience/README.md` (Schema, Source Spans, Evidence Values) for v2. Verify `planningDocs.test.ts` and `workflowDocs.test.ts` still pass

## 2. Parse prompt, skills and gap check

- [ ] 2.1 Rewrite the prompt and response schema as `experience-structured-extraction-v3` (design D4). Verify: updated `structuredGeneration.test.ts` asserts:
  - the new rules
  - `description` on every property
  - an optional `quote`
  - the new enums
  - the worked example is synthetic
- [ ] 2.2 Implement grounded skills filtering (design D5). Verify: tests cover a kept term, a dropped term with its warning, case and whitespace folding, deduplication and the length caps
- [ ] 2.3 Map proposal `block_dispositions` into the canonical draft and validate them against the snapshot. Verify: tests cover an unknown block, a disposition on a referenced block, and a valid structural disposition
- [ ] 2.4 Implement the bounded gap-check call and its checkpoint (design D6). Verify: tests with a scripted client cover:
  - no call when nothing is unassigned
  - a successful merge
  - an invalid response discarded with a failed checkpoint
  - a skip when less than 15 seconds remain
- [ ] 2.5 Add `EXPERIENCE_STRUCTURED_THINKING_BUDGET` and record the model and budget in checkpoints and `model_version` (design D7). Verify: a test asserts the thinking config is sent only when set, and the experience README table lists the variable

## 3. Draft save and approval rules

- [ ] 3.1 Persist v2 drafts with the new coverage fields in `draftPersistence.ts`. Verify: `draftPersistence.test.ts` asserts `structuralBlocks`, `excludedBlocks` and the gap-check checkpoint are stored
- [ ] 3.2 In `apiService.ts`, drop the unassigned acknowledgement check on save and replace it on approval with per-block `unassigned-block` field errors (design D8). Verify: `draftSave.test.ts`, `approval.test.ts` and `apiEndpoints.test.ts` cover:
  - saving with unassigned blocks
  - approval rejected and naming each unassigned block
  - approval of a v1 draft ignoring its old acknowledgement
- [ ] 3.3 Update the API contract docs and examples that mention `unassigned_blocks`. Verify `apiContractDocs.test.ts` passes

## 4. Index headers

- [ ] 4.1 Add organization, period and skills headers, skip disposed blocks, and bump `EXPERIENCE_EMBEDDING_CONTEXT_VERSION` and `EXPERIENCE_CHILD_PLANNING_VERSION` (design D11). Verify: `embeddingPreparation.test.ts`, `childPlanning.test.ts` and `indexPlanning.test.ts` assert:
  - the new headers in `embedding_text`
  - an unchanged `child_text`
  - no child from a disposed block

## 5. Fit Check context

- [ ] 5.1 Extend the citation label index with organization, period label, attribution and activity status (design D10). Verify: `report.test.ts` or `retrieval.test.ts` cases cover the `education` and `reflection` labels and the failed-lookup null context
- [ ] 5.2 Send the per-passage context in `buildReportPrompt` and bump the prompt to `jd-fit-report-v2` with the team, planned and goal rules. Verify:
  - `report.test.ts` asserts the payload shape and the rules
  - `endToEnd.test.ts` passes with an unchanged citation shape
- [ ] 5.3 Update the jd-fit `README.md` (Pipeline, Citation Semantics, Configured Limits). Verify `docs.test.ts` passes

## 6. Review UI

- [ ] 6.1 Add `addEvidenceFromBlock` and `setBlockDisposition` to `useDraftEditor` (design D8). Verify with workspace unit tests for:
  - the item shape
  - logical ID uniqueness
  - disposition removal on add
  - unsaved-change tracking
- [ ] 6.2 In `DocumentPane`, show muted "structural" and "excluded" labels and inline "Add to …", "Exclude" and "Undo exclusion" actions, with an "Add to …" chooser (experience, kind, attribution, status) that follows the `SpanPopover` placement and dismissal rules. Verify: `npm run test:browser` covers rescue, exclude, undo and dismissal
- [ ] 6.3 In `gate.ts`, `ApprovalGate.tsx` and `copy.ts`, replace the unassigned acknowledgement with one open item per unassigned block, each linking to its block, and retire `copy.ts:194`. Verify: gate unit tests and `npm run test:browser` show "Approve · N items left" falling as blocks are resolved
- [ ] 6.4 In `ExperienceRail`, add the new kinds, an editable skills list and the education type label. Verify: `npm run test:browser` covers editing skills and choosing `reflection`

## 7. Evaluations and model choice

- [ ] 7.1 Add synthetic parse-coverage fixtures and the scorer under `app/lib/ragQualityEvals/` (design D9). Verify: deterministic scorer tests pass in `npm run test:rag-eval`, and fixture text is synthetic
- [ ] 7.2 Add the live `eval:parse-coverage` command, read-only apart from model calls. Verify:
  - a read-only spy test shows no Supabase or Storage calls
  - the `ragQualityEvals/README.md` section documents the command
- [ ] 7.3 Update corpus seeding to exclude remaining unassigned blocks instead of acknowledging them (design D12). Verify `corpus/commands.test.ts` passes
- [ ] 7.4 Run `eval:parse-coverage` for flash-lite (current) and at least one Flash configuration with thinking enabled. Use model IDs from current provider docs. Set the default from the results and record the comparison table in `app/lib/experience/README.md`. Verify: the README shows the numbers, and the default in `structuredGeneration.ts` matches

## 8. Integration and walkthrough

- [ ] 8.1 Run `npm run lint`, `npx tsc --noEmit`, `npm run test:experience`, `npm run test:jd-fit`, `npm run test:rag-eval`, `npm run build` and `npm run test:browser`. Verify all pass
- [ ] 8.2 Do a browser walkthrough on a synthetic upload with `npm run dev`:
  1. Upload, extract and parse.
  2. Check the structural blocks are muted.
  3. Rescue one block and exclude one.
  4. Approve and index.
  5. Run Fit Check and confirm the captions show the new kinds or type.

  Verify by recording the dev command, URL, steps, results and screenshots in the implementation summary
- [ ] 8.3 Re-parse the `01` and `07` drafts against the dev environment and compare unassigned counts with the 2026-12-01 baseline (01: 12, 07: 10). Verify: the counts are recorded in the implementation summary, without copying document text

## Workflow follow-up

- Delete `docs/handoff/experience-parsing-quality.md` (on branch `claude/eager-newton-vr7z4k`) once this change is merged, as the handoff requests.
- Archive the change as the last commit on the branch, then open the PR and rebase-merge once CI is green.
