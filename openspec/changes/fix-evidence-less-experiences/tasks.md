# Tasks

## 1. Setup and evaluation baseline

- [x] 1.1 Cut branch `fix-evidence-less-experiences` from main.
- [x] 1.2 Before any code change, record the frozen `plan_hash` and parent/child counts on main for every eval-corpus fixture revision and every currently indexed source. Indexed sources come from approved revisions in the remote project and are read-only, with results kept private and uncommitted. Store the synthetic results under `docs/evals/`.

## 2. Index planning (D1, D2)

- [x] 2.1 In `buildExperienceParentPlan`, skip experiences with no evidence items. Keep the planning version constants unchanged.
- [x] 2.2 In `freezeApprovedExperienceIndexPlan`, assert that every planned parent is referenced by at least one child, with a clear error message.
- [x] 2.3 Unit tests:
  - An evidence-less experience with context references gets no parent, and the freeze succeeds with the expected parent count.
  - The plan for a revision where every experience has evidence is identical to the previous output, with the same `plan_hash`.
  - The new assertion rejects a parent that has no child.
- [x] 2.4 Re-run the 1.2 capture on the branch and compare plans. If every plan without an evidence-less experience matches, record the "no eval runs needed" decision in `app/lib/experience/README.md` and add a row to `docs/evals/README.md`. If any plan differs, run baseline and candidate with `--repeat 3 --decision`, compare them with `eval:compare`, and record the outcome before continuing.

## 2b. Stale staged embeddings (D2a)

- [x] 2b.1 Add a migration that replaces `stage_experience_embeddings`, deleting the revision's staging rows from another plan or configuration instead of raising. Keep the signature, grants, and lease and candidate checks.
- [x] 2b.2 In `prepareExperienceEmbeddingBatch`, treat incompatible retained rows as unprepared instead of throwing. Unit test: stale rows are re-embedded and compatible rows are reused.
- [x] 2b.3 With the user's confirmation of the remote target, apply the migration to remote project `lwljmmfcvmbnrfstltzj`, record it in migration history, and list it in the experience README's migration order.

## 3. Span popover new-item targets (D3, D4)

- [x] 3.1 In `blockResolution.ts`, add `addEvidenceFromSpan` built on a shared item builder, and route `addEvidenceFromBlock` through the same builder. Add unit tests:
  - The span-only summary.
  - Unique ids.
  - `block_dispositions` is left untouched.
  - A missing experience returns null.
- [x] 3.2 Expose `addEvidenceFromSpan` on the workspace editor, including undo and dirty-state behaviour that matches the other adds.
- [x] 3.3 `SpanPopover`:
  - Add a "New evidence item in" group with one radio per experience, plus a kind select that appears only while a new-item target is checked.
  - Use a union `onAdd` target.
  - Pre-check a new-item target when the draft has no evidence items.
  - Add the copy to `workspace/copy.ts`.
- [x] 3.4 `FilePageClient.addSpan`: branch on the target type and emphasise the new item's first span.
- [x] 3.5 Update in-app help (`workspace/help.ts`) so selecting text can start a new evidence item, and update any copy tests.

## 4. Verification

- [x] 4.1 `npm run test:experience`, `npm run test:jd-fit`, lint, typecheck and `npm run build` all pass.
- [x] 4.2 Extend `npm run test:browser` with the popover scenarios: start a new item in an evidence-less experience; the kind select shows only for new-item targets. Make the suite pass.
- [x] 4.3 Browser walkthrough on the local dev server (`jd-fit-dev`):
  - Create a draft from 07-profile.docx.
  - Select the Bachelor's sentence in paragraph 57 and start an Outcome item in the Bachelor's experience.
  - Save, approve and index, and confirm indexing completes.
  - Record the command, URL, steps, result and screenshots in `app/lib/experience/README.md` under "Acceptance Evidence".
- [x] 4.4 Confirm the currently approved 07-profile.docx revision, with no evidence on the Bachelor's experience, now indexes with 7 parents. Do this through the walkthrough or an equivalent local index call.

## Workflow follow-up

- Archive the change and sync specs as the last commit on the branch, then open the pull request. Rebase-merge once CI is green, and delete the branch.
- After deploy, press "Index now" on 07-profile.docx in production if 4.4 did not already index it against the shared remote project.
