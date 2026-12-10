# Design

## Context

See proposal.md, "Why".

- **Parent plan:** `buildExperienceParentPlan` loops over every experience and collects ranges from `context_refs` and from each evidence item's `source_refs`. Any experience with a context reference therefore gets a parent, even when it has no evidence.
- **Child plan:** `buildExperienceChildPlan` makes children only from evidence items.
- **Publish:** `publish_experience_revision` counts parents as `count(DISTINCT logical_parent_id)` over the staged children. A parent with no children never reaches staging. The plan says 8 parents, staging holds 7, and the publish raises an exception.
- **Retries:** indexing freezes a fresh plan from the approved revision on every attempt. Staging rows are keyed by revision and chunk key. `prepareExperienceEmbeddingBatch` throws when a retained row for a planned chunk has a different plan hash or configuration, and `stage_experience_embeddings` raises "configuration conflicts with retained checkpoints" for any retained row of another plan. So once the planner changes, a revision with leftover staging from a failed attempt can never index. Found during the walkthrough: retrying 07-profile.docx v2 failed this way.
- **Approval:** only rejects a draft with no evidence at all. One experience with no evidence passes.
- **Facts:** Fit Check's computed facts (education, years) read active approved content, not parents. An experience with no evidence still counts there.
- **Review UI:** there are two ways to add a passage. The span popover (`SpanPopover`) adds the selection to an existing evidence item. "Add to …" (`BlockAssignPopover`) appears only on unassigned or excluded paragraphs and can create a new item in any experience. A paragraph that is an experience's context reference is assigned, so neither path can give that experience its first item.

## Goals / Non-Goals

**Goals:**
- A revision with an evidence-less experience indexes successfully.
- A reviewer can add the first evidence item to any experience from a text selection.
- Plans for revisions where every experience has evidence stay byte-identical.

**Non-Goals:**
- Blocking approval of evidence-less experiences. Those experiences are legitimate facts, such as an education entry stated in one line.
- Changing the publish SQL.
- Changing "Add to …" or the passage picker.
- The progress text "24 of 25 passages ready" next to the failure. The publish checks the child count before the parent count, so all 25 children were staged. Polishing that text is separate work.

## Decisions

### D1: Skip evidence-less experiences in the parent plan

`buildExperienceParentPlan` skips an experience whose `evidence_items` is empty: it collects no ranges and pushes no parent. This keeps "every planned parent has at least one child" true, which the publish count relies on.

`freezeApprovedExperienceIndexPlan` also asserts that every planned parent is referenced by at least one child. If some other route ever produces a childless parent, the freeze then fails up front with a clear message, rather than after embedding, inside the publish step.

The guard against an empty plan (`parents.length === 0`) stays. Approval already requires at least one evidence item in the revision, so a plan always has a parent.

Alternatives considered:
- *Count parents from the plan in the SQL instead of from children.* This needs a migration and a parent payload with no children, which search can never return. Rejected.
- *Require evidence per experience at approval.* This forces the reviewer to invent evidence for a one-line education fact and leaves today's approved revision still unindexable. Rejected.

### D2a: Discard stale staged embeddings under the lease

Staging is scratch space: nothing searches it, and publication reads only rows that match the frozen plan.

- **Database:** a new migration `CREATE OR REPLACE`s `stage_experience_embeddings` with the same signature, grants and lease and candidate checks. The one change: instead of raising when retained rows of the revision differ in plan hash, chunking version, embedding model or approved content hash, it deletes those rows, then inserts the batch. This runs after the source and revision row locks and the execution-token check, so only the lease holder can discard, and a concurrent attempt cannot interleave.
- **App:** `prepareExperienceEmbeddingBatch` no longer throws on an incompatible retained row. It treats it as not prepared, so the chunk is re-embedded and the first staging call replaces the stale set.

Alternatives considered:
- *A separate cleanup RPC called before preparation.* This is one more lease-checked function and round trip, for the same effect. Rejected.
- *A one-off delete of today's 50 rows.* This leaves the trap for the next planner change. Rejected.

The cost is that a revision with stale rows re-embeds every chunk, about 25 calls for 07-profile.docx. Rows from a superseded revision (07-profile v1) are untouched; they're cleared by the existing lifecycle when that revision is replaced or the source is deleted, and nothing reads them.

### D2: Keep the planning versions

`EXPERIENCE_PARENT_PLANNING_VERSION` and `chunkingVersion()` stay as they are. Bumping them would change `chunking_version` for every source and mark the whole index stale, which would mean re-embedding all files for no change in output. The only plans that change are ones that could never be published. A unit test pins that plans for all-evidence revisions are unchanged (same parents, same plan hash).

### D3: New-item targets in the span popover

`SpanPopover` gets a second group under the existing evidence-item radios: "New evidence item in" followed by one radio per experience, labelled with `experienceLabel` and the type, as in "Add to …". When a new-item radio is checked, a kind `<select>` appears, defaulting to "Contribution" and using the existing `EVIDENCE_KINDS` and `evidenceKindLabel`. Attribution and activity status are not asked for. They start as `unspecified` and can be edited in the rail, which keeps the popover small. The confirm button keeps its current label, "Add passage".

The popover's `onAdd` takes a union target. It is either an existing item `{experienceIndex, evidenceIndex}` or a new item `{experienceIndex, newItem: {kind}}`.

When the popover opens with no existing items in the draft, the first new-item target is pre-checked: the preferred experience if there is one, otherwise the first.

### D4: One item builder shared with "Add to …"

A new pure helper, `addEvidenceFromSpan(draft, block, span, assignment)`, sits in `blockResolution.ts` next to `addEvidenceFromBlock`.

- It builds the item the same way, with one difference: the summary comes from the selected text, not the whole block. The id comes from `uniqueEvidenceId`, and the summary is trimmed with the same 240-character cap.
- It does not touch `block_dispositions`. A selected span can only come from a rendered block, and a disposed block stays disposed unless the span covers it whole, which is "Add to …"'s job.
- `addEvidenceFromBlock` becomes a thin call into the shared builder with a whole-block span, so both paths stay identical.

The workspace editor gains `addEvidenceFromSpan`. `FilePageClient.addSpan` branches on the target: an existing item goes through `addEvidenceSpan` as today, and a new item goes through `addEvidenceFromSpan`. Afterwards it emphasises span 0 of the new item.

## Risks / Trade-offs

- [An evidence-less experience is invisible to search] → This is intended: it has nothing to cite. Facts still read it, and the rail still shows "0 evidence", which invites the reviewer to add some with D3.
- [A longer popover on drafts with many experiences] → The new-item group sits inside the existing `max-h` scroll area, after the item radios, so the common case of adding to an existing item is unchanged.
- [A span-based summary may be short] → The summary is editable in the rail, as for "Add to …".

## Migration Plan

The staging-function migration is applied to the remote project (the only database) before the app change deploys. The new function body accepts everything the old one did, so the currently deployed app keeps working against it. There is no data migration. After deploy, the reviewer presses "Index now" on 07-profile.docx. The approved revision indexes with 7 parents, and no re-approval is needed. Rollback is a code revert. Revisions indexed with the fix keep valid parents under the same planning version.

## Evaluation plan

This change touches chunking (parent planning), so the evaluation rule applies.

- **Baseline:** current main. **Candidate:** this branch.
- **Decisive measure:** whether the frozen index plan is equal for every eval-corpus document and every currently indexed source.
- **Decision rule:** if every plan with no evidence-less experience is identical (same `plan_hash`), retrieval and JD-fit output cannot differ, so no `--repeat 3` live or parse-coverage runs are made, and the change records that.
- **Why that is enough:**
  - Parse coverage measures parsing, which this change does not touch.
  - Live JD-fit reads only published parents and children. For any revision that could publish before, those are byte-identical, which the plan-equality test proves.
  - The only new searchable content is revisions that were stuck before, and they add the same kind of evidence-backed parents.
- **If any eval-corpus plan differs:** run the baseline and candidate per the project rule before merging.
