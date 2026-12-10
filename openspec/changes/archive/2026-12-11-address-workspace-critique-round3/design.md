# Design

## Context

- **Why:** see proposal.md. Findings use the F-numbers of `.impeccable/critique/2026-12-10T08-09-06Z__app.md` (30/40). That snapshot is machine-local, so proposal.md and tasks.md carry every F-number.
- **Previous changes:** `address-workspace-design-critique` (23 → 26) and `address-workspace-recritique` (26 → 30) built the gate tally, checked marks, compact sticky review header (extended to desktop in `de8f3fa`), the passage picker, the fit ramp and the Recent menu. This change refines those pieces.
- **Current review layout (wide screens):** the right column is `lg:sticky lg:top-32 lg:h-[calc(100vh-9rem)]`, a flex column in which the rail is `flex-1 overflow-auto` and the gate `shrink-0` below it. The gate's list is `max-h-48 overflow-auto`. That is the ~470 px rail slot (F2) and the third scroll area (F3).
- **Gate model:** `buildApprovalGate` in `gate.ts` emits one item per unassigned block and already groups evidence items without a span into one item with `targets`. Field errors are one item each.
- **Search scope:** `WorkspaceSummaryProvider` already holds the full source list for the pill, so the Fit Check scope line needs no new request.
- **Constraint:** development and verification hit the remote Supabase project with real data. Flows that write or call the paid model are verified with the mocked browser suites only; Evaluate fit is never pressed on the live server.

## Goals / Non-Goals

**Goals:**
- Resolve F2–F30 and F33–F35 so a re-critique scores above 30/40.
- Remove every nested scroll area from the desktop review.

**Non-Goals:**
- No API, schema, prompt, model or report-schema change; no migration.
- No multi-select of paragraphs (decided: batch exclude only).
- No server-side enforcement of the 150-character minimum; the API's own `jd-required` rule is unchanged.

## Decisions

### D1. Desktop review: page scroll, Approve in the sticky header (F2, F3)

- The right column loses its fixed height and its own scroll. Order in the column: gate first (in page flow), then the rail. The whole page scrolls.
- The compact sticky header (already sticky at every width) gains the Approve control at `lg` and up, rendered from the same `gate.button` state and `requestApprove` handler. The gate no longer renders its own Approve button at any width: phones already use the bottom `ApproveBar`, and wide screens now use the header, so there is still exactly one primary control in review. The gate keeps the checked tally and hosts the unchecked confirmation on wide screens.
- Pressing Approve in the header when experiences are unchecked scrolls the gate's inline confirm into view and focuses it (the existing `ConfirmInline` takes focus on mount).
- **Gate grouping (F3):** `buildApprovalGate` emits one `unassigned-blocks` item with `targets` for every unassigned block and `count = N` (so `remaining` is unchanged). The row renders "N paragraphs not used yet" and the paragraph links as wrapping chips. Field errors that are not stale collapse into one "N fields need fixing" item with a link per error when there are two or more. The list's `max-h`/`overflow-auto` go.
- **Rejected:** keeping the rail sticky with a collapsible gate summary. A sticky panel that expands either covers the rail or needs an inner scroll again.
- **Rejected:** a sticky-bottom gate. With four groups and errors it can be ~400 px tall and would cover half the viewport.

### D2. Phones: read-only tabs and inline source (F11, F12)

- The read-only view reuses the review tab pattern below `lg` with two tabs, "Experiences" (selected first) and "Document". A citation arrival ("Open in source") selects Document. "Source: bN" in the read-only rail switches to Document, as in review.
- In the editable Experiences tab below `lg`, each evidence item with a span shows "Show source" instead of switching tabs. It expands the cited block's text under the item, with the span marked using the existing highlight segmentation (`segmentBlock`). Wide screens keep "Source: bN" scrolling the document pane.

### D3. Leave guard order (F4)

- `ConfirmInline` gets an `order` option: `"save-first"` renders the secondary action as the primary button first, then the confirm as a destructive ghost (red text, no fill), then cancel. Focus still lands on "Stay". Other confirmations are unchanged.

### D4. Fit Check scope, soft minimum and help (F6, F7, F27)

- **Scope line:** from the summary's sources, `indexed` = sources with an active indexed revision (the existing `countIndexed`), `waiting` = live sources without one. "Searches {indexed} indexed files · {waiting} not indexed yet", the second part a link to `/experience`, omitted when zero; the line is omitted when the list failed to load. A pure helper in `app/lib/jdFit/ui.ts` takes the two numbers so the isolation test still holds (the panel passes counts in; `jdFit` imports nothing from the workspace).
- **Wording:** "not indexed yet" rather than the critique's "waiting for review", because uploaded, parsing and approved files are also not searched and are not waiting for review.
- **Soft minimum:** `SHORT_JD_CHARACTERS = 150`, measured on the text with whitespace runs collapsed and trimmed. `evaluate()` checks it first; when short and not confirmed, it sets `shortNote` instead of fetching. The note is a caution `ConfirmInline` ("This looks like a title, not a full job description" / "A full description gives a more useful report.") with "Evaluate anyway" (primary) and "Keep editing". Typing past the threshold clears the note.
- **Help link:** Fit Check passes `aside` to `PageShell`: "How Fit Check works" → `/help#fit-check`, styled like the Experience page's link.

### D5. Fit report (F8, F9, F13–F15, F22, F23, F30, F33)

- **No evidence (F8):** the note moves inside the report section, after the heading, and gets an id that the heading references with `aria-describedby`, so focusing the heading reads it. The panel's announcement becomes "No approved evidence available." for that status.
- **Weak tone (F9):** new neutral fit tokens. Weak becomes a slate wash with a slate border and slate text; "Not in your files yet" keeps the card ground but its outline becomes dashed, so the ramp stays monotonic (solid green → green wash → slate wash → dashed outline) without the cobalt evidence wash. Ratios are measured and recorded in the `globals.css` comment, as for the existing ramp (3:1 edges, 4.5:1 text).
- **Pressed filter (F9):** pressed = card ground, 2 px cobalt border and a check icon; unpressed keeps the hairline border. `aria-pressed` is unchanged.
- **Tokens (F13):** both `text-title-md` uses become `text-title-sm` (gaps heading and loading heading); no new token.
- **Vocabulary (F14):** display-only maps in `ui.ts`: importance `required` → "Must-have", `preferred` → "Nice-to-have"; verdict plural "must-haves" / "nice-to-haves"; bar row labels follow. Copy summary uses the same words. API values stay `required`/`preferred`.
- **Group headings (F15):** drop `uppercase`/`label-caps`; the heading is the fit badge plus the count in sentence case.
- **Gaps rule (F22):** `showGapsSection(report) = gaps.length > requirements.length / 2`. When false and gaps exist, the advice note renders once after the groups. Filtered views never show either.
- **Phone actions (F23):** the header row stacks under the heading on phones with Copy summary flush to the text edge (ghost button with negative inline margin equal to its padding); Print is `hidden sm:inline-flex`.
- **Failure causes (F30):** `failureMessage(code, fallback)` in `ui.ts`:

  | Code | Shown cause |
  |---|---|
  | `jd-too-long` | The server's message (it carries the length and limit), then "Shorten it and try again." |
  | `too-many-requirements` | The server's message. |
  | `no-requirements` | "No job requirements were found in this text. Paste the full job description, including its requirements." |
  | `deadline-exceeded` | "The check took longer than its time limit. Try again; a shorter job description finishes faster." |
  | `model-*` | "The model's answer could not be used this time. Try again." |
  | `retrieval-failed` | "Your indexed files could not be searched just now. Try again in a moment." |
  | `network-error` | "Could not reach the server. Check your connection and try again." |
  | anything else | The existing message. |

  Every error view adds "Your job description is still here." `retryable` still comes from the response.
- **Measure (F33):** the gaps note gets `max-w-prose`.

### D6. Navigation and help (F5, F16, F24, F25, F34)

- `DESTINATIONS` drops `/how-it-works`; Help's `matches` covers `/help` and `/how-it-works`. The `compact` icon branch and `PipelineIcon` import go.
- The phone pill renders `indexedShort(count)` ("3 indexed", "None indexed") instead of the file icon and number; the wide pill is unchanged; the reserved width is checked at 375 px in the shell browser suite.
- Help gains a last section, "How the matching works" (`#matching`): one paragraph and a link to `/how-it-works`.
- The Experience page link label becomes "How review works" (target unchanged: `/help#experience`).
- `/how-it-works` renders inside `PageShell` with its header in `PAGE_COLUMN` and its body in the same column, replacing its own `max-w-[1180px]` main.
- Help paragraphs, step text and `dd` get `max-w-prose`.

### D7. Lists and rows (F17–F19)

- `GROUP_COPY["needs-you"].helper` = "Each file is waiting on you."
- The Index all control moves into the "Needs you" heading row (secondary button); the running `BatchStatus` renders under that heading. The standalone card goes. If no "Needs you" group exists while approved files exist (not reachable: approved files have a primary), nothing is shown.
- `ExperienceRow` below `md`: the li is `relative`; the overflow menu is absolutely positioned top-right, and the file-name line reserves its width with right padding. The primary button stays under the text.

### D8. Rail controls (F20, F21, F26)

- **Add passage (F20):** one "Add passage" pill per item opens a small menu (the existing `OverflowMenu` pattern: button + `role="menu"`, arrow keys, Escape) with "Select in document" (existing `onSelectFromSource`) and "Choose from list" (existing `onChoosePassage`, anchored to the Add passage button so focus returns there). The needs-attention box of an item without a span uses the same control plus Remove. `PICKER.open` and `REVIEW.addPassageShort`/`select` copy are replaced.
- **Checked against source (F21):** the pill toggle becomes a native checkbox with a visible label, same `checks.toggle` handler and position on the card header; the label shortens to "Checked" below `sm` only if it does not fit, keeping the full accessible name.
- **As built:** the checkbox sits on its own row under the card header (the header row has no room for a visible label beside the title and count at 390 px), with a 44 px hit area. On phones each item also gets "Show source" (D2) beside Add passage.
- **Edit as new version (F26):** `ACTION_LABELS["edit-approved"]` = "Edit as new version", which feeds the header button, overflow and list.

### D9. Batch exclude (F29)

- A pure `excludeBlocks(draft, blockIds)` in `blockResolution.ts` sets `excluded` dispositions for the given unassigned blocks and returns the previous dispositions, so undo restores exactly those entries. It reuses the single-block exclude logic.
- The document pane header shows "Exclude all remaining (N)" (secondary, small) when `gate.unassignedBlockIds.length >= 2`. It runs through the editor as one local edit and calls the existing `offerUndo` with "Excluded N paragraphs." and Undo.
- **As built:** the button is a ghost button, not secondary, so it does not compete with Attach selection beside it; excluding is undoable, and the gate already lists the paragraphs it acts on.

### D10. Colour and disabled state (F10, F28, F35)

- **Switch (F10):** off track border `ink-muted`, off thumb `ink-secondary`; on unchanged. Ratios recorded beside the component.
- **Unassigned edge (F28):** unassigned blocks get a 3 px left edge in a new `--sand-edge` token (light `#c8a76a`-range, dark a solid sand that reaches 3:1 on the card), and the dark sand wash rises from 0.12 to 0.18 alpha. Layout rows keep no edge. Values are measured and recorded in `globals.css`.
- **As built (F28):** a bar down one side of a rounded row is on Impeccable's craft-floor list of patterns to avoid, so the sand edge is drawn as a ring around the paragraph number instead (`border-sand-edge`, number in `font-semibold text-sand-label`). It marks unassigned rows at a glance in both themes without a side stripe; the token and the dark wash change are as above.
- **Disabled primary (F35):** the primary variant's disabled state adds a `border-step-upcoming` border (as built; `hairline-strong` measured 1.54:1 on the dark card, too faint) and keeps `disabled-text`; locked Approve already shows a lock icon, and disabled "Evaluate fit" keeps its icon. WCAG exempts disabled controls, so the aim is to read as unavailable and differ from secondary (secondary disabled has no strong border).

### D11. Re-critique follow-up (F1–F4)

The first re-critique of this change (30/40, 39 new findings) found that highlights were named by their model summary, hiding the source text from screen readers, that the approved document was almost all highlight, that the gate showed four status signals at once, and that a repeated Cmd/Ctrl+Enter skipped the unchecked-approval confirmation. Fixes:

- **Highlights:** `aria-describedby` on each `mark` instead of `aria-label`. The description spans sit in a `hidden` sibling after `[data-block-text]`, because `Range.toString()` would count hidden text inside it and shift selection offsets.
- **Approved view:** a `quiet` DocumentPane prop draws cited text with a 2 px dotted cobalt underline on the plain ground (cobalt clears 3:1 for a control in both themes; the paler evidence border measured about 2.4:1), with the evidence wash on hover; the emphasised span (from a source link or card) and Fit Check citations keep their full treatment.
- **Gate:** `reviewHeadline(progress, remaining)` returns one line per state; the pill and "N of M checked" appear only while blocked. The bar keeps a pale `hairline` track with a cobalt fill while unchecked, so an empty bar reads as empty (a `hairline-strong` track read as a full grey bar in the second re-critique).
- **Shortcut:** while the confirmation is open the shortcut does nothing; only "Approve anyway" confirms.

## Evaluation plan

Not applicable: no change touches the RAG pipeline, a prompt, model, model setting or response schema. The soft minimum only gates whether the client sends a request, and the error mapping reads existing codes.

## Risks / Trade-offs

- [The rail now scrolls with the page, so the gate scrolls out of view on long drafts] → Approve and its label move into the sticky header; the gate is one Tab or skip link away ("Skip to checklist").
- [Approve leaves the checklist's own footer, so the list no longer ends in its action] → The sticky header (wide) and bottom bar (phones) that hold Approve are always in view, and the gate's "N items left" count matches their label.
- [The 150-character threshold may nag a user who pastes a terse but real JD] → One extra click, "Evaluate anyway"; the threshold lives in one constant.
- [Renaming importance labels breaks many test assertions] → Display maps only; tests updated in the same task as the rename.
- [The phone pill text may not fit at 375 px] → The removed icon destination frees about 34 px against about 23 px more pill width; the shell suite measures no horizontal scroll at 375 px.
- [New fit and sand colours could miss contrast in one theme] → Every new value has its measured ratio recorded and the dark detector scan is rerun in the re-critique.

## Migration Plan

No data migration. Ships through the normal PR and Cloud Run deploy; rollback is a revert of the merge.
