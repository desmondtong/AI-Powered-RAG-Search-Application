# Design

## Context

- **Why this change:** see proposal.md.
- **Source of the findings:** the 2026-12-10 Impeccable critique snapshot `.impeccable/critique/2026-12-10T02-51-05Z__app.md` (26/40). Its F-numbers are used below. The snapshot is machine-local (Impeccable ignores its own folder), so proposal.md and tasks.md carry every F-number.
- **Previous change:** `address-workspace-design-critique` (archived 2026-12-10) built the gate tally, checked marks, rail collapse, recent checks, the verdict and "Open in source" → "Back to report". This change refines those pieces rather than replacing them.
- **What the data model already allows:**
  - Search reads `experience_sources.active_revision_id` and requires that revision's own status to be `indexed`. It never reads the source's status. A source can therefore restart its pipeline while its active revision keeps answering searches.
  - Extraction downloads `storage_path` at run time and stores an immutable snapshot, so older revisions never need the old file.
  - `create_experience_draft_from_approved` already proves that approve and publish accept a source that has an active revision.
  - Service-role guarded updates on `experience_sources` are an existing pattern (`completeIndexingExecution`).
- **Constraint:** development and verification hit the remote Supabase project with real data. Flows that write or call the paid model are verified with the mocked browser suites only.

## Goals / Non-Goals

**Goals:**
- Resolve all 35 findings, P1 first.
- Make approval mean reviewed without making it impossible to approve quickly.
- Give an updated CV one home under its existing source.

**Non-Goals:**
- No database migration, no change to the status machine, prompts, models or report schema.
- No server-side history of fit checks, and no export format beyond copy-to-clipboard and print.
- No new design system. Only contrast-driven token adjustments and a recoloured fit ramp.

## Decisions

### D1. Approval gate states (F1)

- **Three visual states, computed in `gate.ts`** as `gate.review`:
  - `blocked`: blockers remain. Amber pill "N left", Approve locked (unchanged).
  - `unchecked`: no blockers, some experiences unchecked. Neutral pill "N to check", the bar in neutral ink.
  - `ready`: no blockers and every experience checked. Green pill "Ready", green bar.
- **The bar** measures review progress: `(resolved blockers + checked experiences) / (blockers + experiences)`. It is full only in `ready`.
- **Approve stays enabled in `unchecked`.** Pressing it opens an inline confirm (the existing `ConfirmInline`): "Approve without checking N experiences?" with "Approve anyway" and "Keep reviewing". "Keep reviewing" expands and scrolls to the first unchecked card. The phone `ApproveBar` uses the same confirm.
- **Rejected:** locking Approve until all are checked. It would turn the checked marks into busywork for a one-experience file and contradicts their non-blocking role in the existing spec.

### D2. Upload new version under the same source (F2)

- **Route:** `POST /api/experiences/[id]/version`, multipart with one `file`, same validation and size limits as upload. Implemented as `uploadExperienceSourceVersion` in `apiService.ts`.
- **Steps:**
  1. Read the source. Reject `409 source-busy` while an execution lease is live or the status is `indexing`, `deleted` or `cleanup-pending`.
  2. Hash the bytes. The same bytes as the current file → `409 same-file`. Bytes that match another live source → `409 duplicate-source` with that source's id.
  3. Upload to the content-addressed path the upload flow already uses.
  4. One guarded update on `experience_sources`, matching `id`, the old `original_byte_sha256`, `execution_token IS NULL` and `deleted_at IS NULL`. It sets the new file fields, `status = 'uploaded'`, `failure = null`, `latest_extraction_id = null` and `latest_draft_revision_id = null`. It keeps `latest_approved_revision_id` and `active_revision_id`.
  5. If the update matched no row, remove the uploaded object and return `409 source-changed`. A unique-index violation maps to `409 duplicate-source`.
  6. Best-effort removal of the old object; a failure is logged, not surfaced.
- **What the user sees:** the file page restarts the client-chained extract and parse, and a quiet line says "Version N stays searchable until this version is indexed." Publishing the new revision replaces the active revision through the existing fenced publish, so search never holds both.
- **Entry points:** "Upload new version" in the indexed file page's header menu and in the indexed and failed rows' overflow menu. The gap advice becomes: "If it's in a newer CV, open that file and choose Upload new version. If it's a different document, upload it."
- **Rejected:**
  - A migration with a `replace_experience_source_file` RPC. Cleaner, but schema changes on the shared remote database need separate authorisation, and the guarded update gives the same atomicity for one row.
  - Uploading a new source and deleting the old one after indexing. The link would live only in the browser, and both copies would be searchable for a while.

### D3. Keyboard source picker (F3, F26)

- **Trigger:** every evidence item, title and summary field that offers "Select from source" also offers "Choose passage". It is a button, so it is reachable by keyboard and works on touch.
- **The picker** is a dialog with a listbox of the retained blocks, labelled "Paragraph N" with the first line of text. Arrow keys move, Home/End jump, typing filters. Right arrow (or the disclosure button) expands a block into its sentences; Enter attaches the focused block or sentence. Escape closes and returns focus to the trigger.
- **Sentences** come from a pure splitter in `app/lib/experience/workspace/sentences.ts` (split on `. ! ?` followed by space and a capital or digit; never inside known abbreviations). A sentence attaches as a quoted span inside its block, which the server already resolves (whole-block references and tolerant quote resolution).
- **Likely block (F26):** the picker opens on the block the item already cites; otherwise the block with the highest token overlap with the item's text; otherwise the first unassigned block. "Select from source" scrolls the document to the same block instead of the top.

### D4. Removing an experience (F4)

- **Inline placeholder:** a removed experience is replaced in the rail by a one-line card "Removed «title» · Undo". Placeholders persist until the draft is saved, approved or the page is left. Several can coexist; each restores at its original index.
- **Confirm first** when the experience has at least one evidence item: the remove button turns into `ConfirmInline` "Remove «title» and its N evidence items?".
- **Notices** sit above the phone Approve bar (`bottom` offset from a CSS variable the bar sets), so they never cover it. The 5-second removal toast is dropped in favour of the placeholder.

### D5. Fit Check flow (F5–F8, F21, F28)

- **After a report arrives:** scroll the report heading into view (`behavior: "auto"` under reduced motion) and focus it (`tabIndex=-1`). The JD card collapses to one line, the JD's first line plus "Edit", which re-expands it.
- **New check:** a secondary button in the JD card header. It clears the text and the shown report, keeps recent checks, and focuses the textarea.
- **Stale rule:** stale only when the trimmed box is non-empty and differs from the shown check's JD. In the stale state the JD card's button is the only primary ("Evaluate again"); the report shows a banner "This report is for the previous job description" and its requirement bar is desaturated. Text is no longer dimmed.
- **Recent:** a "Recent (N)" menu button beside New check replaces the list above the report. Each entry shows title and relative time; the menu ends with "Clear all", which asks inline. Removing one entry shows an Undo notice.

### D6. Fit report content (F9–F11, F23, F24, F30, F32)

- **Verdict:** "Fully covers {strong} and partly covers {partial} of {total} required requirements", the same for preferred, then "Biggest gap: …". Zero terms are dropped ("Fully covers 3 of 3 required requirements.").
- **Gaps:** one section after the groups, listing each weak or missing requirement as a link to its card, required first, followed by the advice once. The per-gap boilerplate goes.
- **Ramp:** Strong `green` solid, Partial `green` at reduced strength, Weak `cobalt-wash` outline, Not in your files yet the existing neutral outline. Amber returns to meaning "review needs you". Segments sit on the ground with a 2 px gap, and each has a 3:1 edge (fill or border) against it; 3:1 between neighbours is not reachable on a monotonic four-step ramp between solid green and the ground, so the gap and edges separate them. Measured ratios are recorded in `globals.css`.
- **Legend:** each filter button gets a one-line definition underneath (visible on wide screens, in a "What these mean" disclosure on phones).
- **Captions:** evidence kinds leave the captions; "Adjusted" becomes "We raised this from Weak because your files show …" using the existing adjustment reason.
- **Wait (F11):** the evaluating card shows three staged lines (Reading the job description → Searching your files → Comparing requirements) advanced on elapsed time with "Usually 20–40 seconds", a skeleton at the card token's contrast, and Cancel (AbortController). Stages are labelled as typical, not as server progress.
- **Copy and print (F30):** "Copy summary" puts the verdict, each requirement with fit and one quote, and the gaps on the clipboard as plain text. A print stylesheet hides the top bar, JD card and controls.

### D7. Review workspace weight (F12–F16, F19, F31)

- **Vocabulary (F12):** labels change in `copy.ts` and `labels.ts`: "source passage", "Paragraph N", "Heading or layout", "Whose work". The accepted JSON moves from the overflow menu to a "Technical details" disclosure at the end of the rail.
- **Micro-labels (F13):** `Type`, `Whose work`, `Status` in `text-label-sm text-ink-muted` before each pill.
- **Read-only items (F14):** an evidence item shows its summary, source quote and labelled pills; "Edit" switches that one item into the current inline editors, "Done" returns. Items with errors open in edit mode.
- **Keyboard (F15):** document highlights use roving tabindex (one tab stop; arrows move between highlights). Skip links "Skip to experiences" and "Skip to checklist" sit first in the workspace. `Cmd/Ctrl+S` saves the draft, `Cmd/Ctrl+Enter` presses Approve (and its confirm), both shown in the buttons' `aria-keyshortcuts` and tooltips on fine pointers.
- **Review header (F16):** the review header becomes a sticky bar (48 px on phones, 56 px from `lg`): file name, stage, save state, Save draft and the overflow menu. The stepper and description move into a disclosure. The re-critique found that a desktop-only full header let Save draft and "Unsaved changes" scroll away, so the bar applies at every width.
- **Structural blocks (F19):** "Add to …" is hidden on structural blocks; they keep "Exclude".
- **Touch attach (F31):** on coarse pointers a selection inside the document shows a floating bar anchored under it with "Attach to …" and "Cancel".

### D8. List and pipeline (F17, F18, F20)

- **Process all:** after a batch upload, the drop zone's status list offers "Process all", which runs extract then parse for each uploaded file in sequence through the existing routes, with per-file progress and Stop. The list header offers "Index all approved" when two or more files are approved, running the existing index sequence per file. Both reuse the leave guard.
- **Primaries:** only the first row of "Needs you" carries a primary button; other rows use secondary. The summary line above the groups goes. Indexed rows show "N experiences · M evidence" from the list payload when present, else nothing.
- **Stepper:** every step keeps its noun label ("Upload, Extract, Parse, Review, Approve, Index"); state is shown by the dot and an `aria-current`/visually hidden "done" suffix.

### D9. Shell, settings and help (F22, F25, F27, F29, F33–F35)

- **Report details (F22):** a "Show technical report details" switch on Settings (`localStorage` `jdfit.reportDetails.v1`, default off). The report renders the disclosure only when it is on.
- **Appearance in the account menu (F25):** a three-option radio group in the menu, the same control as Settings.
- **Centring (F27):** `PageShell` centres its 1040 px column at wide widths.
- **Troubleshooting (F29):** Help adds "When something goes wrong": scanned PDFs need selectable text, extract or parse failures and retry, an empty report, and indexing that stopped.
- **Contrast (F33, F34):** the selected recent-check timestamp uses `ink-secondary`; dark `--cobalt` on `evidence-wash` is lifted to at least 4.5:1, measured and recorded in a CSS comment.
- **Stragglers (F35):** `text-pretty` on `body` in `globals.css`, with headings keeping `text-balance`.

## Risks / Trade-offs

- **Orphaned rows after a new version.** A draft or approved-but-unindexed revision that a new version replaces stays in the table unreferenced. It is harmless to search (not active) and is removed with the source on delete (cascade).
- **Time-based wait stages** could disagree with the server. They are labelled as typical, and the final state comes only from the response.
- **Roving tabindex** changes muscle memory for screen-reader users who tab through highlights; the rail and skip links stay in normal tab order, and the help section documents arrow keys.
- **Batch processing** calls the paid model once per file, as today; it adds no calls the user would not have made one file at a time, and Stop ends the queue after the current file.

## Migration Plan

None. The new route is additive; reverting the change removes it without data effects.

## Open Questions

None.
