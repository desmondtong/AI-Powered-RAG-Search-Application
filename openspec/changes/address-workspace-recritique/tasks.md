# Tasks

F-numbers refer to findings in `.impeccable/critique/2026-12-10T02-51-05Z__app.md`. Before any UI edit, read Impeccable's `reference/craft-floor.md`. After each group, run the Impeccable detector on the touched files and fix any real finding. Flows that write data or call the paid model are verified only with mocked APIs (`app/lib/experience/*.browser.mjs`).

## 1. Branch

- [x] 1.1 Cut branch `address-workspace-recritique` from main after PR #15 merged, and commit this change's planning artifacts. Verify `openspec validate address-workspace-recritique --strict` passes and `git status` is clean.

## 2. P1: approval means reviewed (F1)

- [x] 2.1 Add `gate.review` (`blocked` / `unchecked` / `ready`) and a combined progress value to `gate.ts` (D1). Verify with `gate.test.ts` cases for 0 of N, some, and all checked, with and without blockers.
- [x] 2.2 Update `ApprovalGate.tsx` and `ApproveBar`: neutral pill "N to check", neutral bar, green only in `ready`, and the inline "Approve without checking N experiences?" confirm with "Keep reviewing" opening the first unchecked card. Verify with a `review.browser.mjs` step: with nothing checked the pill is not green and Approve asks first; with all checked it approves directly.

## 3. P1: upload new version (F2)

- [x] 3.1 Add `uploadExperienceSourceVersion` to `apiService.ts` and `POST /api/experiences/[id]/version` (D2): busy, same-file, duplicate-source and source-changed conflicts, guarded update keeping the active revision, old object removal. Register the route in `apiRoutes.ts` and its contract docs. Verify with new `sourceVersion.test.ts` cases against a fake client, plus the existing route and contract doc tests.
- [x] 3.2 Add "Upload new version" to the indexed, approved, draft and failed file page and the row overflow menu, restart the client chain on success, show "Version N stays searchable until this version is indexed", and handle the three conflicts in place. Verify with a mocked `review.browser.mjs` (or `shell.browser.mjs`) step that uploads a new version and sees no new list row.
- [x] 3.3 Rewrite `gapNextStep` and `FIT_CHECK.gapsNote` to point at "Upload new version". Verify with `ui.test.ts` and `copy.test.ts` asserting no "upload it again".

## 4. P1: keyboard source picker (F3, F26)

- [x] 4.1 Add `sentences.ts` (sentence splitter with offsets) and `likelyBlock` (cited block, else best token overlap, else first unassigned). Verify with unit tests, including abbreviations and offsets that reproduce the text exactly.
- [x] 4.2 Build the "Choose passage" picker dialog (listbox of paragraphs, expandable sentences, arrows, Home/End, type-to-filter, Enter attaches, Escape returns focus) and wire it beside "Select from source"; make "Select from source" scroll to the likely block. Verify with a `review.browser.mjs` step that attaches a sentence by keyboard only and checks the span offsets in the saved draft body.

## 5. P1: safe experience removal (F4)

- [x] 5.1 Replace the removal toast with inline "Removed «title» · Undo" placeholders (several at once, cleared on save, approve or reload) and an in-place confirm when the experience has evidence. Verify with `review.browser.mjs`: remove two experiences, undo the first, confirm prompt for one with evidence.
- [x] 5.2 Lift notices above the phone approve bar via a CSS variable the bar sets. Verify at 390 × 844 that a notice and the Approve button do not overlap.

## 6. P2: Fit Check flow (F5–F8, F21, F28, F33)

- [x] 6.1 Scroll and focus the report heading on arrival and collapse the JD card to one line with Edit (F5). Verify in `fitCheck.browser.mjs` that `document.activeElement` is the report heading and the heading is in the viewport.
- [x] 6.2 Add "New check"; stale only for a non-empty differing box; one primary in the stale state; banner and desaturated bar instead of dimming (F7, F21, F28). Verify with `fitCheck.browser.mjs` steps and a contrast check of stale text.
- [x] 6.3 Move recent checks into a "Recent (N)" menu beside New check, with Clear all confirm and per-item Undo, and `ink-secondary` timestamps on the selected entry (F6, F8, F33). Verify with `recentChecks.test.ts` for restore-at-index and `fitCheck.browser.mjs` for the confirm and undo.

## 7. P2: fit report (F9–F11, F32, F34)

- [x] 7.1 Verdict with full and partial counts (F32). Verify with `ui.test.ts`.
- [x] 7.2 One gaps section linking to cards, advice said once (F9). Verify with `fitCheck.browser.mjs` that no requirement text appears twice in the gaps section and cards.
- [x] 7.3 Monotonic fit ramp tokens, amber no longer used by fit, and the dark `Open in source` link at 4.5:1 on `evidence-wash` (F10, F34). Verify by recording measured ratios in `globals.css` comments.
- [x] 7.4 Staged wait with visible skeleton and Cancel (F11). Verify with a delayed mock in `fitCheck.browser.mjs`: stages advance, Cancel aborts and restores the previous report.

## 8. P2: review workspace (F12–F16, F31)

- [x] 8.1 Plain vocabulary in `copy.ts`, `labels.ts`, gate and document pane ("source passage", "Paragraph N", "Heading or layout", "Whose work"); move accepted JSON to a "Technical details" disclosure (F12). Verify with `copy.test.ts`/`review.test.ts` and a browser assertion that no `b\d+` label or "span" text is visible.
- [x] 8.2 Visible micro-labels on kind, attribution and status pills (F13), and read-only evidence items with per-item Edit/Done (F14). Verify with a `review.browser.mjs` control count on an expanded card.
- [x] 8.3 Roving tabindex on highlights, skip links, Cmd/Ctrl+S and Cmd/Ctrl+Enter (F15). Verify with `review.browser.mjs`: tab stops from page start to Approve fall well below 90; shortcuts send the expected requests.
- [x] 8.4 Compact sticky review header at every width (F16; the re-critique's desktop save-state finding). Verify at 390 × 844 that the header is at most 64 px, and at 1440 that "Unsaved changes" stays visible after scrolling.
- [x] 8.5 Floating attach bar for touch selections (F31). Verify with an emulated touch selection in `review.browser.mjs`.

## 9. P2: list and pipeline (F17, F18)

- [x] 9.1 "Process all" after a batch upload and "Index all approved" on the list, both sequential with progress and Stop, using the leave guard (F17). Verify with `uploadUi.test.ts` queue logic and a mocked `shell.browser.mjs` step.
- [x] 9.2 One primary per group, drop the summary line, content counts on indexed rows when available (F18). Verify with `listGroups.test.ts` and `shell.browser.mjs`.

## 10. P3: consistency, help and polish

- [x] 10.1 Hide "Add to …" on structural blocks (F19) and keep one label per stepper step (F20). Verify with `review.test.ts` and `stage.test.ts`.
- [x] 10.2 "Show technical report details" switch on Settings gating "Report details" (F22); captions without kinds and a plain adjusted sentence (F23); legend definitions (F24). Verify with unit tests and `fitCheck.browser.mjs`.
- [x] 10.3 Appearance radio group in the account menu (F25). Verify in the browser that choosing Dark in the menu updates Settings.
- [x] 10.4 Centre the `PageShell` column (F27). Verify at 1440 that left and right margins match on all pages.
- [x] 10.5 Help: "When something goes wrong" and updated Fit Check, Experience, Review and Settings sections (F29). Verify with `help.test.ts`.
- [x] 10.6 "Copy summary" and a print stylesheet (F30). Verify with a `fitCheck.browser.mjs` clipboard check and print emulation screenshot.
- [x] 10.7 `text-pretty` app-wide (F35). Verify the detector no longer reports stragglers at 390 on the file and Fit Check pages.

## 11. Verification and close

- [x] 11.1 `npm run lint`, `npm run build`, `npm run test:experience`, `npm run test:jd-fit` and `npm run test:browser` all pass.
- [x] 11.2 Browser walkthrough on `next dev`, read-only on real data and mocked for writes: list, file review, Fit Check report, Help, Settings, at 1440 and 390, light and dark.
- [ ] 11.3 Re-run `/impeccable critique` and confirm a score above 26/40 with no open P1.
- [ ] 11.4 Archive the change (sync specs) as the last commit, open the PR, rebase-merge after green CI, and delete the branch.
