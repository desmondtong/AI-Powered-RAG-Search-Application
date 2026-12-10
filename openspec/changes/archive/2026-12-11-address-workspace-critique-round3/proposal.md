# Proposal

## Why

The 2026-12-10 Impeccable re-critique of JD Fit Check scored the app 30/40 ("Good"), up from 26/40, with no open P1 (snapshot `.impeccable/critique/2026-12-10T08-09-06Z__app.md`; F1, F31 and F32 were already fixed in `de8f3fa`). What remains is weight and honesty:

- **Review is still dense and nested.** On desktop the rail scrolls inside a ~470 px slot beside the gate, and the gate's blocker list is a third scroll area.
- **Fit Check does not say what it searches.** Drafts are never searched, yet nothing says so, and any text, even "Engineer", starts a paid 20–40 s run.
- **Small inconsistencies add up:** two "How it works" links to different places, Weak styled like a pressed filter, "required requirements", an "Edit" that starts a new version, an engineering explainer as a top-level nav item.

The user chose to address all 32 open P2 and P3 findings (F2–F30, F33–F35) in one change, with four decisions made up front (see What Changes).

## What Changes

**P2: review workspace (F2–F4, F11, F12)**
- On wide screens the rail scrolls with the page instead of inside its own box. The compact sticky review header carries Approve beside Save draft, so the approval state stays in view; the gate sits in the page flow at the top of the rail column. (F2)
- The gate groups its blockers by kind ("4 paragraphs not used yet" with a link per paragraph, "3 evidence items need a source passage", …) and has no inner scroll. (F3)
- The leave guard leads with "Save and leave" as the primary button; "Leave without saving" becomes quieter destructive text. (F4)
- On phones, a read-only (approved or indexed) file page uses "Experiences" and "Document" tabs with Experiences first, instead of stacking the whole document above the experiences. (F11)
- On phones, each evidence item in the Experiences tab offers "Show source", which expands the cited paragraph inline with the passage highlighted, without switching tabs. (F12)

**P2: Fit Check (F6–F10)**
- Under the job description box: "Searches 2 indexed files · 5 not indexed yet", linking to Experience. (F6)
- **Decision:** a soft minimum of 150 characters. A shorter job description does not start a run on Evaluate; an inline note says it looks like a title rather than a full description and offers "Evaluate anyway" and "Keep editing". (F7)
- The no-evidence note moves under the report heading and is part of what is announced when focus lands on the heading. (F8)
- Weak gets its own neutral tone, separate from the cobalt evidence wash; a pressed fit filter is marked with a check and a cobalt border instead of the wash. (F9)
- The settings switch's off state reaches 3:1 in both themes. (F10)

**P3: navigation and help (F5, F16, F24, F25, F27, F34)**
- **Decision:** the RAG explainer leaves the top bar. The bar becomes Fit Check · Experience · Help. Help links to the explainer ("How the matching works"); Help is marked current on `/how-it-works`. (F25)
- The Experience page's link becomes "How review works", so no two links share the "How it works" label. (F5)
- On phones the pill reads "N indexed" in text; no icon-only destination remains. (F16)
- The explainer page uses the shared page frame and column. (F24)
- Fit Check gets "How Fit Check works" beside its heading, linking to Help. (F27)
- Help paragraphs and definitions are held to a readable measure. (F34)

**P3: Fit report (F13–F15, F22, F23, F30, F33)**
- Undefined `text-title-md` is replaced by a defined token. (F13)
- Importance reads "Must-have" / "Nice-to-have" everywhere in the UI, and the verdict says "of 4 must-haves". API values are unchanged. (F14)
- Group headings are sentence case. (F15)
- **Decision:** the Gaps section appears only when more than half of the requirements are gaps; otherwise each gap appears once in its group and the next-step advice is said once after the groups. (F22)
- On phones, Copy summary aligns with the heading's text edge and Print is hidden. (F23)
- Failures name their cause by error code ("The job description is too long…", "The model took too long…") and add "Your job description is still here." (F30)
- The gaps note is held to a readable measure. (F33)

**P3: lists, rail and review details (F17–F21, F26, F28, F29, F35)**
- "Needs you" helper: "Each file is waiting on you." (F17)
- "Index all N approved" becomes a secondary button beside the group heading, not a lone card. (F18)
- On phones a row's overflow button is pinned top-right. (F19)
- One "Add passage" control opens two choices: "Select in document" and "Choose from list". (F20)
- "Mark checked" becomes a checkbox labelled "Checked against source". (F21)
- "Edit" on an indexed or approved file becomes "Edit as new version". (F26)
- Unassigned paragraphs carry a sand edge, so in dark mode they differ from "Heading or layout" rows by shape as well as tint. (F28)
- **Decision:** "Exclude all remaining (N)" in the document pane excludes every unassigned paragraph at once, with Undo. No multi-select. (F29)
- The disabled primary action gets a clearer disabled look. (F35)

Unchanged:
- the database schema, API routes and request and response bodies
- the fit-evaluation pipeline, prompts, models and report schema
- the status machine and validation

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `jd-fit-workspace-ui`: top-bar destinations and phone fit; Fit Check input (search scope line, soft minimum, help link); report presentation (no-evidence placement, importance vocabulary, Gaps rule, phone actions, failure causes); filter pressed state; leave guard order; approval gate grouping and placement; review layout on wide screens and phones; read-only view on phones; rail controls (Add passage, Checked against source); document pane batch exclude; list grouping and Index all placement; Edit as new version; fit and sand colours.
- `in-app-help`: Help links to the pipeline explainer; Help reading measure; review section follows the new controls.
- `pipeline-explainer`: the page is reached from Help rather than a top-bar destination and uses the shared page frame.
- `user-preferences`: the technical report details switch meets non-text contrast in its off state.

## Impact

- **Code:** `app/components/{TopBar,JdFitPanel,FitReport,PageShell,icons}.tsx`, `app/page.tsx`, `app/experience/page.tsx`, `app/experience/_components/{ExperienceRow,ConfirmInline,ui}.tsx`, `app/experience/[id]/FilePageClient.tsx`, `app/experience/[id]/_components/{ApprovalGate,DocumentPane,EvidenceCard,ExperienceRail,StageHeader}.tsx`, `app/lib/jdFit/ui.ts`, `app/lib/experience/workspace/{copy,gate,help,listGroups,blockResolution}.ts`, `app/help/page.tsx`, `app/how-it-works/page.tsx`, `app/settings/ReportDetailsSetting.tsx`, `app/globals.css`.
- **Tests:** unit tests beside the changed `app/lib` modules; browser suites `shell`, `fitCheck`, `review` and the list suite in `app/lib/experience/*.browser.mjs` with mocked APIs; README screenshots refreshed.
- **Evaluations:** none apply. No prompt, model, model setting, response schema, retrieval or chunking changes; the soft minimum only decides whether the client sends a request, and the error mapping reads existing codes.
- **Data:** none. No migration, no new route.
