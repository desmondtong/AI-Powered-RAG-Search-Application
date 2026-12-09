# Proposal

## Why

The 2026-12-09 Impeccable design critique of JD Fit Check scored the workspace 23/40 ("Acceptable") and recorded 42 findings (5 P1, 19 P2, 18 P3; snapshot `.impeccable/critique/2026-12-09T15-26-37Z__app.md`). The pipeline is honest and the evidence model is strong, but three areas hurt it:

- **Review:** the review stage is overloaded and gives false reassurance. It says "Everything is checked." before the user has read anything, asks the user to confirm warnings it never shows, and renders 286 controls at once.
- **Fit report:** the report reads like a generic KPI dashboard, opens with no verdict, and ends on diagnostics.
- **Phone and accessibility:** on a phone, Approve sits about nine screens down, and several targets miss contrast and touch-size minimums.

The user chose to address every finding. The fit report direction is "lead with proof".

## What Changes

**Review stage (F1–F7, F16, F19, F22–F25, F36, F38)**
- The approval gate stops claiming the review is done. A clear gate reads "No blockers". Each experience card gets a non-blocking "Checked" mark, and a "N of M checked" tally sits beside Approve.
- The extraction-warnings acknowledgement shows the warning text and can be ticked only once the list has been opened.
- Rail cards start collapsed, except the first one that needs attention. Each collapsed card shows a one-line summary. The rail gets "Collapse all"/"Expand all", and the gate is pinned outside the rail's scroll area.
- A draft's row action opens the review workspace directly, so there is no second "Start review" press.
- Below the side-by-side breakpoint, review uses Document / Experiences / Checklist tabs and a sticky bottom bar that carries the Approve state.
- Experiences can be removed (undoable) and have their type changed from the rail. "Add to …" can create a new experience. All of these are local draft edits.
- Schema values are shown through a display map instead of raw enum strings.
- "Save draft" becomes a secondary button, so Approve is the only primary control.
- Document highlights are focusable and reveal their evidence card. Cited passages get their own style.
- Evidence summaries that repeat their span are shown once.
- Before any approval exists, the draft is labelled "Ready for review" instead of "Draft for version 1".
- The indexed page's button reads "Edit".

**Fit report: lead with proof (F8–F15, F27, F28)**
- The report opens with a computed verdict sentence and one segmented requirement bar, split into Required and Preferred. The bar's segments are the filters and replace the four count tiles.
- Cards show the quoted passage before the rationale. The fit label is not repeated on cards inside a grouped or filtered view.
- "Missing" is reframed as "Not in your files yet", in a neutral style. Red stays reserved for destructive and failed states, as the visual-system requirement already demands.
- The report ends with the gaps, required ones first, each with a next step. Diagnostics move after the gaps as a quiet "Report details" disclosure.
- Editing the JD after evaluation marks the report stale.
- The last few reports are kept in this browser as "Recent checks", and the newest is restored on return.
- "Open in source" carries the requirement it was cited for and offers "Back to report".
- Gap advice gives honest re-upload steps, and the fallback error drops the HTTP code.

**Experience list, pipeline and shell (F17, F18, F20, F21, F26, F29–F35, F37, F39–F42)**
- List rows are grouped into "Needs you" and "Indexed", with a summary line and one helper per group. "How it works" moves beside the heading.
- Upload accepts several files and queues them. Touch devices get compact upload copy and no keyboard-shortcut hint.
- Leaving during a running index sequence asks first.
- After a sequence this page ran finishes, the indexed page shows a dismissible "Searchable now · Try a job description" panel. **BREAKING (spec):** this reverses "nothing on the row or page links to Fit Check".
- Failures are stated once, with error codes behind a details disclosure.
- Internal terms ("embeddings", "chunks") leave user copy.
- The indexed meta line uses the approval date instead of `source.updated_at`.
- Shared shell fixes:
  - one page-header width
  - a reserved width for the top-bar pill, plus a file icon at phone width
  - upcoming stepper dots at 3:1 or better
  - muted text on ground at 4.5:1 or better
  - 44 px touch targets on coarse pointers
  - an inline upload icon at phone width
  - Help copy wrapped without orphaned words
- Help gains a "Reviewing a draft" section, linked from the gate as "How to review".

Unchanged:
- API routes and request bodies
- the status machine
- validation
- explicit indexing
- 409 handling
- the JD-fit pipeline

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `jd-fit-workspace-ui`:
  - **Modified requirements:**
    - six-stage presentation (draft naming, indexed meta)
    - one primary action per stage (Edit label, indexed success panel)
    - inline upload (multiple files)
    - document-first layout (phone tabs, two-way highlight linking, citation style)
    - rail corrections (collapse, experience removal and type, display labels)
    - merged approval gate (honest clear state, warnings shown, checked tally, pinned gate)
    - explicit indexing (leave guard)
    - Fit Check input (touch hint, stale report)
    - fit report presentation and filtering (verdict, segmented bar, proof-first cards, neutral "Not in your files yet", gaps ending, report details)
    - open in source (cited-for bar, back to report)
    - single-source explanation ("How it works" placement)
    - no explanatory sentences on rows (grouped helpers)
    - read-only view (unsearchable blocks)
    - top bar at phone width
    - accessible interactions (contrast, touch size)
  - **Added requirements:**
    - recent checks
    - rail card collapse
    - grouped experience list
    - consistent page shell
- `in-app-help`: Help section content gains a "Reviewing a draft" section.

## Impact

- **Code:** `app/page.tsx`, `app/components/{JdFitPanel,FitReport,TopBar}.tsx`, `app/experience/**`, `app/help/page.tsx`, `app/settings/page.tsx`, `app/globals.css`, and `app/lib/experience/workspace/{copy,gate,stage,help,review}.ts`. Also `app/lib/jdFit/ui.ts`, plus a new client-only module for recent checks.
- **APIs and data:** no API, schema, prompt or database change.
  - Experience removal and type change are edits to the canonical draft, sent through the existing draft endpoint and checked by the existing validation.
  - Recent checks live only in this browser's `localStorage`.
- **Evaluations:** none apply. Nothing in the RAG pipeline, prompts, models or response schemas changes. The verdict sentence is computed in the browser from fields the report already returns.
- **Tests:**
  - the workspace unit tests (`copy`, `gate`, `stage`, `help`, `review`)
  - the jdFit `ui` tests
  - the browser suites `review.browser.mjs`, `shell.browser.mjs` and `retryConflicts.browser.mjs`, run through `npm run test:browser`
  - `scripts/capture-screenshots.mjs` mocks and the README screenshots, which need refreshing
- **Tooling:** Impeccable's critique snapshots in `.impeccable/` are git-ignored by the tool itself and stay local (design D1).
