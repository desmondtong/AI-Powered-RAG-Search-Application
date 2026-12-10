# Design

## Context

- **Why this change:** see proposal.md.
- **Source of the findings:** the 2026-12-09 Impeccable critique snapshot `.impeccable/critique/2026-12-09T15-26-37Z__app.md`. Its F-numbers are used below.
- **Where the visual system lives:** the Porcelain & Cobalt token table and copy deck from `openspec/changes/archive/2026-11-15-redesign-jd-fit-workspace/design.md`, as implemented in `app/globals.css` and `app/lib/experience/workspace/copy.ts`. The project has no `PRODUCT.md` or `DESIGN.md`.
- **What the client already has:**
  - The full canonical draft. Removing or retyping experiences is therefore a local edit, sent through the existing `PUT /api/experiences/[id]/draft` and checked by the existing validation.
  - Extraction warnings, from `latest_extraction.warnings` or `draft_json.source_warnings`.
  - Each approved version's `approved_at`.
  - Each report assessment's `importance` (`required`/`preferred`) and the report's `gaps[]`.
- **What the API does not return:** an "indexing completed" timestamp.

## Goals / Non-Goals

**Goals:**
- Resolve all 42 findings within the existing API surface.
- Keep every new piece of state on the client: recent checks, checked marks, collapse state and stale detection.
- Leave the repo with a re-runnable critique, so a second `/impeccable critique` can measure the result.

**Non-Goals:**
- No API, database, prompt, model or response-schema change, and therefore no evaluation runs.
- No new design system and no change to the token palette's identity. Only contrast-driven adjustments and one neutral "not in your files" token are added.
- No server-side history of fit checks.

## Decisions

### D1. OpenSpec and Impeccable each own one layer

- **OpenSpec owns what and why:** this change's specs, decisions and tasks, and the archive trail.
- **Impeccable is a tool that works inside tasks:** it does critique, craft-floor checks, the detector and the polish pass. It does not keep a second source of truth.
  - We do not create `PRODUCT.md` or `DESIGN.md` in this change. If they are created later with `/impeccable init`/`document`, they must be generated from the archived design.md and `globals.css`, and they must point back to them.
- **The critique snapshot stays local and uncommitted.** Impeccable writes `.impeccable/critique/.gitignore` (`*`) itself, so its snapshots are machine-local by design. The final re-critique and "Since Last Run" comparison therefore run on this machine. This change's proposal and tasks carry every F-number, so nothing in the plan depends on the snapshot being in the repo.
- **Alternative considered:** writing DESIGN.md now. We rejected it, because it would duplicate the token table and risk the two drifting apart mid-change.

### D2. The fit report leads with proof (F9–F12)

- **Verdict sentence.** It is computed in `app/lib/jdFit/ui.ts` from the assessments:
  - "Covers {r_ok} of {r_total} required and {p_ok} of {p_total} preferred requirements."
  - It is followed by " Biggest gap: {first required weak/missing requirement}." when such a gap exists.
  - "Covered" means strong or partial.
  - It is pure, unit-tested and needs no LLM.
- **Requirement bar.**
  - It is two thin stacked rows, Required and Preferred. Each row is segmented by fit in Strong, Partial, Weak, Not-in-files order. Segment widths are proportional, with a minimum width so a count of 1 stays visible.
  - The legend under the bar doubles as the filter buttons: one per fit, with count and `aria-pressed`. Pressing one filters both rows' cards.
  - This replaces the KPI tiles and removes the `border-t-4` accent-stripe pattern the detector flagged (`FitReport.tsx:112,190`).
- **Card order and page order.**
  - Each card shows requirement text, importance pill, quote(s), then rationale. There is no fit badge inside a grouped or filtered view.
  - The page ends with the gaps section, then "Report details", a `<details>` holding today's diagnostics content.
- **Colour for "Not in your files yet".**
  - It uses a new neutral token pair (`--fit-none-*`), drawn as an outlined badge on the ground colour.
  - Sand is rejected, because sand already means "unassigned" in review.
  - Red is rejected, because red is reserved for destructive and failed states.

### D3. Recent checks and "Back to report" (F14, F15, F13)

- **Storage.**
  - `localStorage` key `jdfit.recentChecks.v1` holds `[{id, createdAt, title, jdText, report}]`, newest first, capped at 10.
  - Writes are wrapped in try/catch. On a quota error the oldest entries are dropped and the write is retried once; if it still fails, the store is skipped silently.
  - The module lives in `app/lib/jdFit/recentChecks.ts` and has unit tests.
- **Open in source.** The citation link carries `?cite=…&check=<id>&req=<requirement_id>`. The file page reads the requirement text from the stored check and shows the cited-for bar.
  - No JD or requirement text goes into the URL.
  - If the check is missing, for example because storage is off, the bar shows "Back to Fit Check" without the requirement name.
- **Back to report.** It navigates to `/?check=<id>`. JdFitPanel restores that check, and with no `check` param it restores the newest.
  - `router.back()` was rejected: it fails when the page was opened in a new tab.
- **Stale detection (F13).** It compares `jdText.trim()` with the stored check's `jdText.trim()`.

### D4. Review workspace structure (F2–F5, F24, F25)

- **Opening review directly (F3).**
  - The row's primary action for a draft links to `/experience/<id>?review=1`. The file page opens the workspace when the param is present and the status is `draft`.
  - The client-chained "parsed → Start review" scenario stays as specified.
  - Opening review by default for every draft was rejected, because it would contradict that scenario.
- **Rail layout (F4).** The rail becomes a flex column: a scrollable card list on top and the gate pinned underneath it. Card collapse state is per page view.
- **Initial expansion.** The first card containing an open gate target is expanded, or the first card when none has one. A gate link expands its target card before scrolling.
- **Checked marks (F2).**
  - Stored in `localStorage` under `review.checked.<revisionId>`, as a set of logical experience ids, and pruned when the revision changes.
  - They never touch `buildApprovalGate`'s blocking logic. They only feed the "N of M checked" tally.
- **Phone layout (F5).** Below `lg`, the page shows a tablist (Document / Experiences / Checklist) and a sticky bottom bar holding the gate summary and approve control. Gate and rail links set the active tab before scrolling.
- **Two-way linking (F24).** Highlights become `<mark tabIndex=0 role="button">` with an accessible name of "Evidence: {summary}". Click or Enter dispatches the same reveal used by gate links.
- **One primary control (F25).** "Save draft" uses the secondary button style. Approve is the only primary control.

### D5. Draft edits that reshape experiences (F7)

- **New editor functions.** `useDraftEditor` gains `removeExperience(index)` (undoable through the existing notice-undo path), `setExperienceType(index, type)` and `addExperienceFromBlock(...)`, used by the "New experience…" choice in "Add to …".
- **Validation and coverage.** All three only mutate the canonical draft. Validation is unchanged, so incompatible fields surface as field errors on save.
- **Unassigned blocks after a removal.** The existing `unassignedBlocks` recomputation already re-flags blocks that only the removed experience referenced.

### D6. Plain-language display layer (F6, F19, F35, F36)

- **Label module.** A single module, `app/lib/experience/workspace/labels.ts`, maps `EVIDENCE_KINDS`, `ATTRIBUTIONS`, `ACTIVITY_STATUSES` and `EXPERIENCE_TYPES` to labels and one-line hints. Selects show labels and keep the API values as option values.
- **Copy changes.**
  - Copy edits go in `copy.ts`, with existing copy tests updated.
  - "Draft for version 1" becomes "Ready for review" when no approval exists.
  - "Edit · starts draft…" becomes "Edit", with the version note moved into its description.
  - "embeddings/chunks" becomes "passages".

### D7. The indexed date uses the approval date (F37)

- **Choice.** The API has no indexing-completed timestamp, so the indexed meta line uses the searchable version's `approved_at` ("Version 2 · approved 3 Dec").
- **Why.** This is stable and true.
- **Alternative rejected.** Adding the timestamp to the API, because it is out of scope.

### D8. The leave guard covers a running index (F39)

- **Second reason.** `LeaveGuardProvider` gains a second guard reason, `indexing`.
- **Choices.** The confirmation for that reason offers "Stay" and "Leave", with no save. `beforeunload` is registered while either reason is active.
- **Precedence.** Unsaved edits take precedence, because their dialog already includes leaving.

### D9. "Searchable now" panel (F40)

- **Where its state lives.** It is held only in the file page's memory. It is set when this page's sequence observes `indexed` and cleared on dismiss.
- **Why no storage.** Reloading naturally removes it, so it needs no storage.
- **Spec reversal.** This reverses the earlier "nothing links to Fit Check" rule on purpose (spec delta, One primary action per stage).

### D10. Shell, accessibility and tokens (F20–F22, F29–F31, F41, F42)

- **Page shell.**
  - `PageShell` uses the top bar's 1536 px container for every page, so each heading starts on the wordmark's left edge. Headings and single-column content are held to a 1040 px column.
  - The file page's review and approved workspaces use the full container below the header.
- **Tokens.**
  - Light `--ink-muted` is darkened until it reaches 4.5:1 on both ground and card. The starting point is `#5f6e83`, measured before committing.
  - The stepper's upcoming dot becomes a 1.5 px ring in a token that reaches at least 3:1 in both themes.
- **Touch targets.** A `.hit-44` utility under `@media (pointer: coarse)` expands hit areas with a centred `::after`, which keeps the visual size.
- **Top-bar pill.** It renders a fixed-width skeleton until the count arrives. At phone width it shows a file icon plus the number.
- **Smaller fixes.**
  - Help copy and headings get `text-wrap: pretty`.
  - The upload icon becomes inline at phone width.

### D11. Multi-file upload (F33)

- **Mechanism.** `DropZone` accepts `multiple`. Files upload sequentially, reusing the existing single-file request and limits, with a per-file status list.
- **Navigation.** A single file keeps today's navigate-on-success. With two or more files the user stays on the list.
- **No auto-processing.** Uploaded files are not processed automatically. Each row then shows "Start processing", which keeps the explicit-start rule for files not uploaded on their own page.

## Risks / Trade-offs

- [The report payload in `localStorage` can be large] → cap at 10 entries, catch quota errors and drop the oldest, and keep the store optional.
- [Checked marks could be read as required] → copy says "optional" in the tally's tooltip, and the gate never counts them as items.
- [Breadth: 42 findings in one change touch most UI files] → tasks are ordered by surface with tests per group. `npm run test:browser` runs after each group, and one Impeccable re-critique runs at the end.
- [Removing an experience can create many unassigned blocks at once] → the gate already lists them one by one, and undo restores everything.
- [Spec reversal for the indexed-page link (F40)] → the change is called out as **BREAKING (spec)** in the proposal, and the delta makes the reversal explicit.
- [README screenshots go stale] → refreshing them via `npm run capture:screenshots` is a task.

## Migration Plan

- **Deploy:** no data migration. The change ships through the normal PR → main → Cloud Run auto-deploy.
- **Rollback:** revert the merge commit. Leftover `localStorage` keys (`jdfit.recentChecks.v1`, `review.checked.*`) are harmless and ignored.
