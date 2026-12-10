# Tasks

F-numbers refer to findings in `.impeccable/critique/2026-12-10T08-09-06Z__app.md` (F1, F31 and F32 were fixed in `de8f3fa`). Before any UI edit, run `impeccable context` and read Impeccable's `reference/craft-floor.md`. Flows that write data or call the paid model are verified only with mocked APIs (`app/lib/experience/*.browser.mjs`); never press Evaluate fit on the live server.

## 1. Branch

- [x] 1.1 Work on branch `address-workspace-critique-round3` cut from main at `9eabead`, and commit this change's planning artifacts. Verify `openspec validate address-workspace-critique-round3 --strict` passes and `git status` shows only `.claude/launch.json` and the handoff doc untracked.

## 2. P2: desktop review without nested scrolls (F2, F3)

- [x] 2.1 Group the gate in `gate.ts`: one `unassigned-blocks` item with a target per block and `count = N`, and one grouped field-error item when two or more non-stale errors exist (D1). Verify with `gate.test.ts` cases for 0, 1 and 4 unassigned blocks and for grouped errors, with `remaining` unchanged.
- [x] 2.2 Render the grouped rows in `ApprovalGate.tsx` ("N paragraphs not used yet" with wrapping paragraph links), remove the list's inner scroll, and remove the gate's own Approve button. Verify in `review.browser.mjs` that the gate has no element with its own vertical scroll and that every paragraph link is present.
- [x] 2.3 Drop the fixed-height sticky right column in `FilePageClient.tsx` (gate first, rail below, both in page flow) and add Approve to the compact header at `lg` and up, sharing `gate.button` and `requestApprove`; Approve with unchecked experiences scrolls the gate's confirm into view. Verify in `review.browser.mjs` at 1440 × 900: the rail has no own scroll, Approve stays visible after scrolling to the last card, its label tracks "N items left", and there is one primary control on the page.

## 3. P2: leave guard, phone review and read-only view (F4, F11, F12)

- [x] 3.1 Add the `save-first` order to `ConfirmInline` and use it for the leave guard: "Save and leave" primary first, "Leave without saving" as red ghost text, "Stay" last with focus (D3). Verify in `review.browser.mjs` the button order, styles and that focus is on Stay.
- [x] 3.2 Below `lg`, show "Experiences" (first) and "Document" tabs on the read-only approved view; citations select Document (D2). Verify at 390 px in `review.browser.mjs` (mocked export) that experiences are visible without scrolling past the document, and that "Open in source" lands on the Document tab.
- [x] 3.3 Add inline "Show source" / "Hide source" on evidence items in the editable Experiences tab below `lg`, rendering the cited block with the span highlighted (D2). Verify at 390 px that the tab does not change and the highlighted text equals the span.

## 4. P2: Fit Check honesty and safety (F6, F7, F8, F27)

- [x] 4.1 Add the search scope helper to `app/lib/jdFit/ui.ts` and the line under the JD box ("Searches N indexed files · M not indexed yet", link to Experience, omitted on load error) (D4). Verify with `ui.test.ts` cases and that the jd-fit isolation test still passes.
- [x] 4.2 Add the 150-character soft minimum with the caution note, "Evaluate anyway" and "Keep editing", for the button and Cmd/Ctrl+Enter (D4). Verify with a `ui.test.ts` threshold case and `fitCheck.browser.mjs` steps: "Engineer" sends no request, Evaluate anyway sends exactly one, typing past 150 closes the note.
- [x] 4.3 Move the no-evidence note under the report heading and tie it to the heading's description; announce it (F8). Verify in `fitCheck.browser.mjs` with a mocked `no_evidence` report that the note follows the heading and the heading's `aria-describedby` names it.
- [x] 4.4 Add "How Fit Check works" beside the Fit Check heading, linking to `/help#fit-check` (F27). Verify in `shell.browser.mjs`.

## 5. P2: fit tones and the settings switch (F9, F10)

- [x] 5.1 Add neutral Weak tokens and a dashed "Not in your files yet" outline, and record measured ratios in `globals.css` (D5). Verify by recording each light and dark ratio (3:1 edges, 4.5:1 text) and that no fit class uses `evidence-wash`.
- [x] 5.2 Mark a pressed fit filter with a check icon and a cobalt border on the card ground (D5). Verify in `fitCheck.browser.mjs` that the pressed segment shows the check and `aria-pressed="true"`.
- [x] 5.3 Raise the switch off state: `ink-muted` track border and `ink-secondary` thumb (F10). Verify by recording the off-state ratios in both themes (≥ 3:1) beside the component.

## 6. P3: navigation and help (F5, F16, F24, F25, F34)

- [x] 6.1 Reduce the top bar to Fit Check · Experience · Help, mark Help current on `/how-it-works`, and show "N indexed" on the phone pill (D6). Verify in `shell.browser.mjs` at 375 px: three text destinations, pill "3 indexed", no horizontal scroll, and Help current on `/how-it-works`.
- [x] 6.2 Rename the Experience page link to "How review works" (F5). Verify with `copy.test.ts` that no two links share a label and in `shell.browser.mjs`.
- [x] 6.3 Move `/how-it-works` into `PageShell` and the shared column (F24). Verify at 1440 that its heading starts at the same x as Help's, and that `npm run test:pipeline-explainer` passes.
- [x] 6.4 Add the "How the matching works" Help section linking to the explainer, update the Fit Check and review Help sections for the new controls, and add `max-w-prose` to Help paragraphs, steps and definitions (F25, F34). Verify with `help.test.ts` (sections, order, link) and a 1440 measure check of under about 75 characters per line.

## 7. P3: fit report wording and layout (F13, F14, F15, F22, F23, F30, F33)

- [x] 7.1 Replace `text-title-md` with `text-title-sm` (F13). Verify `grep -rn "title-md" app` finds nothing.
- [x] 7.2 Show importance as "Must-have" / "Nice-to-have" in pills, bar rows, verdict, gaps and Copy summary (F14). Verify with `ui.test.ts` ("Fully covers 2 and partly covers 1 of 4 must-haves.") and that no UI string contains "required requirements".
- [x] 7.3 Sentence-case group headings (F15). Verify in `fitCheck.browser.mjs` that the computed `text-transform` is `none`.
- [x] 7.4 Show the Gaps section only when gaps exceed half of the requirements; otherwise the advice note once after the groups; hold the note to `max-w-prose` (F22, F33). Verify with a `ui.test.ts` rule case and two `fitCheck.browser.mjs` reports (few gaps, most gaps).
- [x] 7.5 Align Copy summary to the text edge on phones and hide Print below `sm` (F23). Verify at 390 px in `fitCheck.browser.mjs`.
- [x] 7.6 Map error codes to causes and add "Your job description is still here." (D5 table, F30). Verify with `ui.test.ts` per code and one `fitCheck.browser.mjs` mocked `deadline-exceeded` error.

## 8. P3: list, rail and document pane (F17–F21, F26, F28, F29, F35)

- [x] 8.1 Change the "Needs you" helper to "Each file is waiting on you." and move "Index all N approved" to the group heading row as a secondary button (F17, F18). Verify with `listGroups.test.ts` and `shell.browser.mjs` that no card holds the button alone.
- [x] 8.2 Pin the row overflow button top-right below `md` (F19). Verify at 390 px that no row has a line holding only that button.
- [x] 8.3 Replace "+ passage" and "Choose passage" (and the attention box's pair) with one "Add passage" menu offering "Select in document" and "Choose from list" (F20). Verify in `review.browser.mjs` that a sentence is still attached by keyboard through the menu and focus returns to Add passage.
- [x] 8.4 Replace "Mark checked" with a "Checked against source" checkbox (F21). Verify in `review.browser.mjs` that ticking two cards shows "2 of 8 checked" and sends no request.
- [x] 8.5 Rename the edit action to "Edit as new version" (F26). Verify with `copy.test.ts` and the browser suites' updated selectors.
- [x] 8.6 Add `excludeBlocks` with undo data and "Exclude all remaining (N)" in the document pane header (F29). Verify with `blockResolution.test.ts` (exclude six, undo restores exactly six) and a `review.browser.mjs` step that sees the gate's unassigned line disappear and return on Undo.
- [x] 8.7 Add the sand edge on unassigned blocks and the stronger dark sand wash (F28), and the bordered disabled primary (F35). Verify by recording measured ratios in `globals.css` and a dark-mode screenshot of unassigned next to "Heading or layout".

## 9. Verification and close

- [x] 9.1 Run `npx tsc --noEmit -p tsconfig.json`, `npm run lint`, `npm run test:experience`, `npm run test:jd-fit`, `npm run test:pipeline-explainer` and `npm run test:browser`; all pass.
- [x] 9.2 Browser walkthrough on `next dev -p 3010` (launch config `jd-fit-dev`), read-only on real data and mocked for writes: list, file review, read-only file, Fit Check report, Help, How it works, Settings, at 1440 and 390, light and dark. Record steps, results and screenshots.
- [x] 9.3 Refresh README screenshots with `npm run capture:screenshots`.
- [x] 9.4 Run `/impeccable critique app`, save it with `critique-storage write app …`, and confirm the score is above 30/40 with every F2–F30 and F33–F35 marked fixed or explained in "Since Last Run". Result: 30/40 (2026-12-10T15-47-16Z), every earlier finding fixed or kept by decision; not above 30, so the follow-up in section 10 was added.

## 10. Re-critique follow-up (F1–F4 of the 2026-12-10T15-47-16Z run)

The first re-critique scored 30/40 with 39 new findings and every earlier one fixed. By decision, this change also fixes the P1 and the first three P2 before shipping; the rest go to a later change, and four findings that reopen this round's decisions (stale-report dimming, the switch's off thumb, the "Needs you" helper, the "How review works" target) stay as decided.

- [x] 10.1 Name each evidence highlight by its own text and describe it with the evidence summary, from outside `[data-block-text]` so selection offsets are unchanged (re-critique F1). Verify in `review.browser.mjs` that the highlight's accessible name is the source text and its description is the summary.
- [x] 10.2 In the read-only approved view, show cited text plain with a dotted underline, with the full highlight only for the emphasised span or a citation (re-critique F2). Verify in `review.browser.mjs` (mocked export).
- [x] 10.3 Give the gate one headline per state ("N left", "Nothing blocks approval · N experiences not checked yet", "Ready to approve · every experience checked"), a visible bar track, and the pill and tally only while blocked (re-critique F3). Verify with a `gate.test.ts` case and `review.browser.mjs`.
- [x] 10.4 Ignore Cmd/Ctrl+Enter while "Approve without checking?" is open (re-critique F4). Verify in `review.browser.mjs` that a second press sends no approval and the confirmation stays.
- [x] 10.5 Re-run 9.1, then the critique, and confirm the score is above 30/40. Result: 30/40 again (2026-12-10T16-09-20Z): no P1, the two regressions it found (bar track, underline contrast) fixed after the run; the target was not met. Shipped by decision; the remaining P2/P3 findings go to a later change.

## Workflow follow-up

- Archive the change (sync specs) as the last commit on the branch, open the PR, rebase-merge after the checks, browser and image CI jobs are green (pass the full commit id to `--match-head-commit`), then delete the branch locally and on origin.
- Delete `docs/handoff-critique-p2-p3.md` once the change is proposed; it is not committed.
