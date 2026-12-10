# Proposal

## Why

The 2026-12-10 Impeccable re-critique of JD Fit Check scored the app 26/40 ("Acceptable"), up from 23/40, and recorded 35 new findings (4 P1, 18 P2, 13 P3; snapshot `.impeccable/critique/2026-12-10T02-51-05Z__app.md`). The proof loop now leads, but the trust valley moved rather than vanished:

- **Approval does not mean reviewed.** The gate turns green "Ready" with a full bar and an enabled Approve while none of the experiences has been checked.
- **An updated CV has no home.** Gap advice says "upload it again", which creates a second indexed source with mostly the same content.
- **Review is still pointer-first and heavy.** Source spans can only be attached by selecting text with a pointer, removal is one click with a 5-second toast as the only undo, and about 90 tab stops stand between the document and Approve.
- **Fit Check loses the user between checks.** The report lands below the fold, there is no "New check", Clear all destroys paid reports without asking, and the gaps section repeats the cards.

The user chose to address every finding, ordered P1 → P2 → P3, with no single leading area.

## What Changes

**P1: trust and safety (F1–F4)**
- The approval gate stays neutral until experiences are checked. Its pill, bar and wording count checked experiences as well as blockers, and it turns green only when there are no blockers and every experience is checked. Approve stays enabled once blockers are clear, but approving with unchecked experiences first asks inline: "Approve without checking N experiences?" (F1)
- An indexed or failed file gets **Upload new version**. The new file replaces the source's file under the same source; the current searchable version stays searchable until the new version is approved and indexed, so search never holds two copies. Gap advice points at "Upload new version" instead of "upload it again". (F2)
  - New route `POST /api/experiences/[id]/version`. No database migration: the swap is a guarded row update, the same pattern indexing completion already uses.
- A keyboard source picker attaches spans: from an evidence item that needs a source, "Choose passage" opens a listbox of paragraphs, each expandable into sentences. Arrow keys move, Enter attaches. It opens on the most likely paragraph. (F3, F26)
- Removing an experience leaves an inline "Removed · Undo" placeholder in the rail until the draft is saved. Removing one that has evidence asks first. Notices sit above the phone Approve bar instead of covering it. (F4)

**P2: Fit Check (F5–F11, F21, F28, F32–F34)**
- When a report arrives, the page scrolls to it and focuses its heading, and the JD card collapses to a one-line summary with Edit. (F5)
- "New check" clears the box and the shown report. An empty box is never stale. In the stale state there is one primary, "Evaluate again"; the report shows a banner and a desaturated bar instead of dimmed text. (F7, F21, F28)
- Recent checks move into a compact "Recent" menu beside New check. Clear all asks inline; removing one check offers Undo. (F6, F8)
- Gaps get one home: the gaps section lists required and preferred gaps as links to their cards, with the generic advice said once. (F9)
- Fit colours become a monotonic ramp: Strong, Partial, Weak and Not in your files yet each read lighter than the one before; amber is no longer shared with review warnings. (F10)
- The wait shows staged status, a visible skeleton and Cancel. (F11)
- The verdict separates full from partial coverage: "Fully covers 2 and partly covers 1 of 4 required requirements." (F32)
- The selected recent check's timestamp and the dark-theme "Open in source" link reach 4.5:1. (F33, F34)

**P2: review workspace (F12–F16, F31)**
- Review copy drops pipeline jargon: "source passage" for span, "Paragraph 10" for b10, "Heading or layout" for structural, "Whose work" for attribution. The accepted JSON leaves the overflow menu for a quiet disclosure. (F12)
- Kind, Whose work and Status pills carry visible micro-labels. (F13)
- Evidence items are read-only by default with one Edit control each. (F14)
- Document highlights become one tab stop with arrow-key movement (roving tabindex). Skip links jump to Experiences and to the checklist. Cmd/Ctrl+S saves the draft and Cmd/Ctrl+Enter approves. (F15)
- On phones the review header collapses to a compact sticky bar. (F16)
- On touch, selecting text shows a floating attach bar next to the selection. (F31)

**P2: experience list and pipeline (F17, F18)**
- After a batch upload, "Process all" runs extract and parse for each new file in turn; the list offers "Index all approved". (F17)
- The list has one primary action per group; the other rows' actions are secondary. The summary line that repeated the group headings goes, and each indexed row shows its content counts. (F18)

**P3: consistency, help and polish (F19, F20, F22–F27, F29, F30, F35)**
- "Add to …" is hidden on structural blocks, matching Help. (F19)
- Each stepper step keeps one label ("Index"), whatever its state. (F20)
- "Report details" moves behind a Settings switch, "Show technical report details", off by default. (F22)
- Report captions drop evidence kinds, and "Adjusted" becomes a plain sentence. (F23)
- The fit legend defines Strong, Partial, Weak and Not in your files yet. (F24)
- The account menu carries the Appearance choice directly; Settings stays for the full list. (F25)
- The page column is centred at wide widths instead of leaving a 376 px empty gutter. (F27)
- Help gains "When something goes wrong", which also explains scanned PDFs. (F29)
- The report gets "Copy summary" and a print stylesheet. (F30)
- `text-pretty` is applied app-wide to body copy, fixing the detector's stragglers. (F35)

Unchanged:
- the database schema, the status machine and validation
- the fit-evaluation pipeline, prompts and models
- existing API request and response bodies (one route is added)

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `jd-fit-workspace-ui`: approval gate states and confirm, keyboard source picker, removal placeholders, review header, roving highlights and shortcuts, Fit Check scroll/focus, New check, recent-check menu and confirmations, gaps, ramp, staged wait, verdict, legend, copy and print, list primaries, batch processing, stepper labels, page centring.
- `structured-project-ingestion`: a source can take a new version of its file while its current version stays searchable.
- `in-app-help`: troubleshooting section; Review section follows the new review vocabulary and keyboard picker.
- `user-preferences`: Appearance in the account menu; the technical report details switch.

## Impact

- **Code:** `app/experience/[id]/**`, `app/experience/_components/**`, `app/components/{FitReport,JdFitPanel,NoticeProvider,AccountMenu,PageShell}.tsx`, `app/lib/jdFit/ui.ts`, `app/lib/experience/workspace/{copy,gate,help,labels}.ts`, `app/lib/experience/apiService.ts`, a new `app/api/experiences/[id]/version/route.ts`, `app/globals.css`, `app/settings/**`.
- **Tests:** unit tests in `app/lib/experience/**` and `app/lib/jdFit/**`; browser suites `review.browser.mjs`, `fitCheck.browser.mjs`, `shell.browser.mjs` with mocked APIs.
- **Data:** no migration. New versions are written to the same private bucket at their content-addressed path; the replaced file is removed after the swap.
