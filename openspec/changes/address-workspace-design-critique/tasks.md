# Tasks

F-numbers refer to findings in `.impeccable/critique/2026-12-09T15-26-37Z__app.md`. Before any UI edit, read Impeccable's `reference/craft-floor.md`. After each group, run the Impeccable detector on the touched files (`impeccable detect --json <files>`) and fix any real finding.

## 1. Branch and shared foundations

- [x] 1.1 Cut branch `address-workspace-design-critique` from main and commit this change's planning artifacts on it. Verify that `git status` is clean, and that `.impeccable/` stays untracked because it is ignored by its own `.gitignore` (D1).
- [x] 1.2 Add `app/lib/experience/workspace/labels.ts`, which maps evidence kinds, attributions, activity statuses and experience types to plain-language labels and one-line kind hints (D6, F6). Verify with a new `labels.test.ts` covering every value in `valueLists.ts` (`npm run test:experience`).
- [x] 1.3 Adjust tokens in `app/globals.css` (D10, F20, F21):
  - darken light `--ink-muted` to at least 4.5:1 on ground and card
  - add an upcoming-step ring token at 3:1 or better in both themes
  - add the neutral `--fit-none-*` pair
  Verify by recording each measured ratio in a CSS comment.
- [x] 1.4 Add the `.hit-44` coarse-pointer hit-area utility and a shared page-header container at 1040 px (D10, F22, F29). Then apply the container to `/`, `/experience`, `/experience/[id]`, `/settings` and `/help`. Verify in the browser at 1440 px that the H1 left edge is identical on all five pages.

## 2. Pipeline copy, stage model and errors

- [x] 2.1 Update `copy.ts` and `stage.ts`:
  - "Ready for review" for a first draft (F19)
  - "Edit" label, with the version note moved to its description (F36)
  - "N of M passages ready" instead of embeddings/chunks (F35)
  - the indexed meta date from the searchable version's `approved_at` (D7, F37)
  Verify with updated `copy.test.ts` and `stage.test.ts`.
- [x] 2.2 State failures once, with the API message, and move the error code behind a "Details" disclosure with a copy action (F26). Files: `FilePageClient.tsx`, `FailureInset.tsx`. Verify with a stage test plus the extract-failed state in `retryConflicts.browser.mjs`.
- [x] 2.3 Redraw upcoming `Stepper.tsx` dots as rings with the new token (F20). Verify by measuring contrast in the browser in both themes.

## 3. Experience list and upload

- [x] 3.1 Group list rows into "Needs you", "In progress" and "Indexed", with a summary line and one next-step helper per group. Drop the per-row draft helper (F17), and move "How it works" beside the H1 (F18). Verify with an `experienceListContracts.test.ts` update and `shell.browser.mjs`.
- [x] 3.2 Point the draft row's primary action to `/experience/<id>?review=1`, and make the file page open the workspace for that param (D4, F3). Verify with a `review.browser.mjs` step that goes from list to rail in one click.
- [x] 3.3 Multi-file upload in `DropZone.tsx` (D11, F33):
  - sequential uploads with a per-file status list
  - stay on the list when two or more files are added
  - a single file still navigates as before
  Verify with an `uploadUi.test.ts` update and a browser step that uses a mocked upload.
- [x] 3.4 On coarse pointers or at phone width, render the drop zone as a compact chooser with the icon inline beside the heading (F32, F41). Verify with an emulated phone screenshot and a rerun of `impeccable detect` at 390×844 on `/experience` that shows no `icon-tile-stack`.

## 4. Review workspace

- [x] 4.1 Use labels from 1.2 in `InlineField.tsx`, `EvidenceCard.tsx` and `BlockAssignPopover.tsx`, including the kind hints (F6). Verify with `review.test.ts` and `review.browser.mjs` assertions that no raw enum text is visible.
- [x] 4.2 Restructure `ExperienceRail.tsx` (D4, F4):
  - collapsible cards with summary lines
  - initial expansion of the first card with an open item
  - "Collapse all" and "Expand all"
  - gate links expand their target card
  - the gate pinned below the rail's scroll area
  Verify with a `review.browser.mjs` step that counts controls on open (well under 286 on the fixture), checks that Approve stays visible after scrolling the rail, and follows a gate link into a collapsed card.
- [x] 4.3 Rework the gate in `ApprovalGate.tsx` and `gate.ts` (F1, F2):
  - "No blockers" copy
  - an expandable warnings list that enables the acknowledgement only once opened, with warnings linked to their blocks
  - per-card "Checked" marks stored as described in D4
  - an "N of M checked" tally
  - a "How to review" link to `/help#review`
  Verify with `gate.test.ts` and a browser step showing the checkbox enabling only after the list opens.
- [x] 4.4 Make "Save draft" a secondary control beside the unsaved pill, so Approve is the only primary (F25). Verify in the browser that one primary is visible.
- [x] 4.5 Add `removeExperience` (undoable), `setExperienceType`, and "New experience…" under "Add to …" in `useDraftEditor` and the card menu (D5, F7). Verify with unit tests on draft mutation and undo, plus a browser step: remove, undo, save a type change against mocked validation errors.
- [x] 4.6 Make document highlights focusable buttons that reveal their evidence card (F24). Give cited spans their own style and dim other highlights while a citation shows (F16). Verify with keyboard Enter on a highlight in `review.browser.mjs`.
- [x] 4.7 Show a summary only once when it duplicates its span, after normalising case, whitespace and punctuation (F38). Verify with a unit test of the comparison.
- [x] 4.8 Below `lg`, add Document / Experiences / Checklist tabs and a sticky bottom approve bar, with gate and rail links switching tabs (D4, F5). Verify with a browser step at 375×812: Approve is visible without scrolling, and a gate link switches tab.
- [x] 4.9 Apply `.hit-44` to span remove, hint dismiss, pill selects and "+ span" (F22). Verify with an emulated coarse pointer by measuring the bounding hit areas.
- [x] 4.10 Mark "not searchable" blocks in the read-only approved view and add their count to the header fact (F23). Verify by opening an indexed fixture in the browser.

## 5. Indexing completion and leave guard

- [x] 5.1 Extend `LeaveGuardProvider` with an `indexing` reason: a Stay or Leave confirmation plus `beforeunload` (D8, F39). Verify with a browser step that clicks a top-bar link mid-sequence against a mocked slow index.
- [x] 5.2 After this page's sequence completes, show the dismissible "Searchable now · Try a job description" panel (D9, F40). Verify in the browser that it shows after completion, disappears on dismiss and is absent after reload.

## 6. Fit report: lead with proof

- [x] 6.1 Add pure helpers in `app/lib/jdFit/ui.ts` (D2, F10, F27):
  - the verdict sentence and required/preferred breakdown
  - "Not in your files yet" labelling
  - title-cased kinds
  - the plain-language fallback error without the HTTP code
  Verify with `ui.test.ts`.
- [x] 6.2 Rebuild the top of `FitReport.tsx` (D2, F9, F8):
  - verdict sentence
  - two-row segmented requirement bar with a legend that filters, using `aria-pressed`, arrow-key navigation and the live announcement
  - remove the KPI tiles
  Verify with the bar keyboard flow in the browser and a detector rerun that shows no `border-accent-on-rounded` in `FitReport.tsx`.
- [x] 6.3 Rework the cards and page ending (F11, F12, F28):
  - quotes before rationale
  - no fit badge inside groups
  - gaps section at the end, required first, with honest re-upload steps
  - diagnostics moved into a trailing "Report details" disclosure
  Verify with a fit-report screenshot from `capture-screenshots.mjs` mocks.
- [x] 6.4 Add `app/lib/jdFit/recentChecks.ts`, a capped and quota-safe `localStorage` store (D3, F14). Wire it into `JdFitPanel.tsx`:
  - a "Recent checks" list with remove and "Clear all"
  - restore the newest check on load, or the one in `?check=`
  Verify with unit tests, including quota failure, and a browser reload that sends no JD-fit request.
- [x] 6.5 Add stale-report detection and an "Evaluate again" banner (F13). Hide the shortcut hint on coarse pointers (F32). Verify with a browser step: edit the JD and see the report dim, revert it and see the report recover.
- [x] 6.6 Make "Open in source" carry `check` and `req`, show the cited-for bar on the file page, and add "Back to report" to `/?check=<id>` (D3, F15). Verify with a browser round trip from citation to source and back to the report, with no new request.

## 7. Shell, Help and copy polish

- [ ] 7.1 Top-bar pill: reserved-width skeleton while loading, and a file icon plus number at phone width (F30, F31). Verify that the bar does not shift on load, and check `shell.browser.mjs` at 375 px.
- [ ] 7.2 Add the "Reviewing a draft" Help section at `#review`, and update the Fit Check section for the verdict, bar, back-to-report and recent checks (in-app-help delta, F34). Verify with `help.test.ts` and by checking the TOC entry in the browser.
- [ ] 7.3 Apply `text-wrap: pretty` to Help copy and recheck the TOC title's contrast (F42, F21). Verify with `impeccable detect` on `/help` at 1440 px reporting no `straggler` or `low-contrast`.

## 8. Integration verification

- [ ] 8.1 Run `npm run lint`, `npm run build`, `npm run test:experience`, `npm run test:jd-fit` and `npm run test:browser`, and verify all pass.
- [ ] 8.2 Do a browser walkthrough on `next dev -p 3010` in light and dark, at 1440 px and 375 px:
  - upload, then review (with collapse, gate, warnings and phone tabs), then approve, then index (with the leave guard and the Searchable now panel)
  - Fit Check: verdict, bar filter, citation, back to report, reload restore
  Record the command, URL, steps, observations and screenshots in the implementation summary.
- [ ] 8.3 Refresh the README images with `npm run capture:screenshots`, after updating its mocks for the new report layout. Verify that `docs/images/*.png` show the new UI.
- [ ] 8.4 Re-run `/impeccable critique` on `app`. Verify that the trend line rises above 23/40, and that each original F1–F42 is marked fixed or explained in the snapshot's "Since Last Run" list.

## Workflow follow-up

- Make the archive commit the last commit on the branch, then open the PR, rebase-merge once both CI checks are green, and delete the branch locally and on origin.
