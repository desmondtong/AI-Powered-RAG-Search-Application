# jd-fit-workspace-ui Specification

## Purpose

Defines how JD Fit Check presents the experience pipeline and JD-fit evaluation in the browser, so that a user always knows which stage each file is in, what to do next, and where every claim in a fit report comes from. It covers presentation only; ingestion and evaluation behavior are owned by `structured-project-ingestion` and `jd-fit-evaluation`.

## Requirements

### Requirement: Product identity
The application SHALL present itself as "JD Fit Check" in the top-bar wordmark and the document title metadata. It SHALL NOT show the scaffold title "Create Next App" or the legacy heading "RAG Search".

#### Scenario: Any page is opened
- **WHEN** the user opens any page of the application
- **THEN** the browser tab title contains "JD Fit Check" and the top bar shows the "JD Fit Check" wordmark

### Requirement: Top-bar navigation
The top bar SHALL offer exactly four destinations, in order: "Fit Check" (`/`), "Experience" (`/experience`), "How it works" (`/how-it-works`) and "Help" (`/help`). It SHALL mark the current one. It SHALL show a status pill with the number of experience files that currently have an active indexed revision, worded without restating that indexed files are searchable. The account menu SHALL sit after the pill at the right end.

#### Scenario: Some files are indexed
- **WHEN** two experience sources have an active indexed revision
- **THEN** the status pill reads "2 files indexed"

#### Scenario: Nothing is indexed
- **WHEN** no experience source has an active indexed revision
- **THEN** the status pill reads "No files indexed"

#### Scenario: The count cannot be loaded
- **WHEN** the source list request fails
- **THEN** the status pill is omitted or neutral, the rest of the page still works, and no error is presented as a zero count

#### Scenario: A file page is open
- **WHEN** the user is on `/experience/[id]`
- **THEN** the "Experience" destination is marked current

#### Scenario: How it works is open
- **WHEN** the user is on `/how-it-works`
- **THEN** the "How it works" destination is marked current

#### Scenario: Help is open
- **WHEN** the user is on `/help`
- **THEN** the "Help" destination is marked current

#### Scenario: Settings is open
- **WHEN** the user is on `/settings`
- **THEN** no destination is marked current

### Requirement: Experience routes and redirects
Experience pages SHALL live at `/experience` (list) and `/experience/[id]` (file page). The legacy paths `/documents` and `/experiences/[id]` SHALL permanently redirect to their new equivalents. API paths SHALL NOT change.

#### Scenario: Legacy list URL is opened
- **WHEN** the user opens `/documents`
- **THEN** the browser is permanently redirected to `/experience`

#### Scenario: Legacy file URL is opened
- **WHEN** the user opens `/experiences/abc`
- **THEN** the browser is permanently redirected to `/experience/abc`

#### Scenario: API is called after the rename
- **WHEN** any page reads or mutates experience data
- **THEN** it uses the unchanged `/api/experiences` routes

### Requirement: Six-stage pipeline presentation
Every experience file SHALL be presented on a six-stage stepper (Upload, Extract, Parse, Review, Approve, Index) derived only from the source and revision state returned by the API, with one plain-language stage label and, when the state has a next step or one fact worth stating, one helper sentence. The helper SHALL NOT explain how the pipeline works or repeat the label. Raw status strings and revision UUIDs SHALL NOT be the primary presentation.

#### Scenario: Draft awaiting review
- **WHEN** a source's status is `draft`
- **THEN** Upload, Extract and Parse show as done, Review shows as current, and the label describes the draft as ready for review

#### Scenario: Work is in progress
- **WHEN** a source's status is `extracting` or `parsing` and its file page is open
- **THEN** the corresponding stage shows as in progress and the helper says the user can leave the page

#### Scenario: Indexing is running or was interrupted
- **WHEN** a source's status is `indexing`
- **THEN** the Index stage shows as in progress, and the helper says to keep the page open while this page is indexing, or to continue indexing when no sequence is running

#### Scenario: A stage failed
- **WHEN** a source's status is `failed` with a failure stage
- **THEN** the failed stage is marked failed, later stages show as not started, and the helper explains the failure in plain language using the failure message the API returned

#### Scenario: Indexed with a newer draft in review
- **WHEN** a source has an active indexed revision and a newer draft
- **THEN** the stepper shows Review as current for the new draft and the helper states that the indexed version stays searchable until the new one is approved and indexed

#### Scenario: Indexed file
- **WHEN** a source's status is `indexed`
- **THEN** the label names the searchable version once, the file page helper states the experience and evidence counts and the indexed time once, the list row has no helper, and no text on the row or page repeats the version number or explains what indexing is

#### Scenario: Revisions are referred to
- **WHEN** the UI needs to distinguish revisions, such as the searchable, latest approved and draft revisions
- **THEN** it names approved revisions as "version N" using the API's approved version numbers, names an open draft as "Draft for version N+1" where N is the latest approved number (or "Draft for version 1" when none exists), and never shows a revision UUID

### Requirement: One primary action per stage
Each file row and file-page header SHALL show at most one primary action, chosen from the source's API-provided `next_action`, `actions` and failure `recoverable_action`. States with nothing for the user to do (indexed, extracting, parsing and unavailable) SHALL show none. All other available actions SHALL be placed in an overflow menu. The UI SHALL NOT offer an action the API does not allow.

#### Scenario: Draft is ready
- **WHEN** a source is in `draft`
- **THEN** the primary action opens or continues review and re-parsing is offered only in the overflow menu

#### Scenario: Approved revision awaits indexing
- **WHEN** a source is `approved`
- **THEN** the primary action is "Index now"

#### Scenario: Extraction failed
- **WHEN** the failure's recoverable action is to retry extraction
- **THEN** the primary action is "Retry extract" and "Upload a different file" is offered alongside it

#### Scenario: Indexed file
- **WHEN** a source is `indexed` with no open draft
- **THEN** no primary action is shown; the file page offers "Edit · starts draft for version N+1" as a secondary button and the overflow menu, and nothing on the row or page links to Fit Check

#### Scenario: Work is running
- **WHEN** a source is `extracting` or `parsing`
- **THEN** no primary action is shown

#### Scenario: Secondary actions are needed
- **WHEN** the user opens the overflow menu
- **THEN** it lists only actions that apply to the current state, such as downloading the original, inspecting the accepted JSON, re-parsing into a new draft, editing from the approved revision, or deleting

### Requirement: Inline experience upload
The Experience page SHALL accept DOCX and PDF files through an inline drop zone with a browse control. It SHALL NOT use a modal that closes on its own. A successful upload SHALL open the new file's page; a failed upload SHALL show the API's error in place and keep the user's context.

#### Scenario: Upload succeeds
- **WHEN** the user drops or selects a supported file and the upload returns a source
- **THEN** the application navigates to that source's file page, where processing begins

#### Scenario: Byte-identical file is uploaded again
- **WHEN** the upload resolves to an existing source
- **THEN** the application navigates to the existing source's file page and shows its current state rather than restarting it

#### Scenario: Upload is rejected
- **WHEN** the upload returns an error such as an unsupported format or exceeding the size limit
- **THEN** the drop zone shows that error message and remains available for another attempt

#### Scenario: File exceeds the upload limit before sending
- **WHEN** the user drops or selects a file larger than the server's upload limit
- **THEN** the drop zone shows a message naming the limit and asking for a smaller or split document, sends no upload request, and remains available for another attempt

### Requirement: Client-chained extract and parse
Immediately after a successful upload, the file page SHALL request extraction and, only if extraction succeeds, request parsing, using the existing separate API calls. Each stage SHALL report its own progress and failure. Revisiting a file left in `uploaded` SHALL offer an explicit "Start processing" action, and a file left in `extracted` an explicit "Continue processing" action, rather than starting work automatically.

#### Scenario: Both stages succeed
- **WHEN** a file has just been uploaded and extraction and parsing both succeed
- **THEN** the page shows extraction then parsing in progress, then the parsed state with "Start review" as the primary action

#### Scenario: Extraction fails
- **WHEN** extraction fails
- **THEN** parsing is not requested, the Extract stage is marked failed with the API's message, and "Retry extract" is offered

#### Scenario: Parsing fails
- **WHEN** extraction succeeds and parsing fails
- **THEN** the Extract stage shows done, the Parse stage is marked failed with the API's message, and a parse retry is offered

#### Scenario: User returns to an unfinished file
- **WHEN** the user opens a file whose status is `uploaded` and no chain is running in this page
- **THEN** the page shows "Start processing" and sends no request until the user clicks it

#### Scenario: User returns to a partly processed file
- **WHEN** the user opens a file whose status is `extracted` and no chain is running in this page
- **THEN** the page shows "Continue processing" and sends no request until the user clicks it

#### Scenario: Another execution holds the stage
- **WHEN** a stage request is rejected because another execution owns it
- **THEN** the page reports that work is already running, refreshes the state, and does not resend the request automatically

### Requirement: Live stage refresh
While a source is in `extracting`, `parsing` or `indexing` and this page is not itself waiting on that request, the file page and list SHALL periodically re-read source state until it settles, and SHALL stop polling when the page is hidden or the state is terminal.

#### Scenario: Work started elsewhere finishes
- **WHEN** the user opens a file page while the source is `parsing` and the parse completes
- **THEN** the page updates to the parsed state without a manual reload

#### Scenario: State settles
- **WHEN** the source reaches a status other than `extracting`, `parsing` or `indexing`
- **THEN** periodic re-reading stops

### Requirement: Document-first review layout
In the Review stage, the file page SHALL show the retained source blocks as the main pane, in order, each labelled by its position (b1, b2, …), with text used by any evidence item highlighted and blocks used by nothing tinted as unassigned. The structured experiences SHALL appear in a side rail beside the document. The same layout SHALL be used, read-only, for the approved revision shown on approved and indexed file pages.

#### Scenario: Draft is reviewed
- **WHEN** the user opens a draft for review
- **THEN** every retained block appears with its position label, evidence-referenced character ranges are highlighted, and unreferenced blocks carry an "unassigned" marker

#### Scenario: Block carries a disposition
- **WHEN** a draft block has a `structural` or `excluded` disposition and no evidence references it
- **THEN** the block is shown muted and labelled "structural" or "excluded" instead of carrying the "unassigned" marker

#### Scenario: Evidence source is followed
- **WHEN** the user activates an evidence item's "Source" link in the rail
- **THEN** the document pane scrolls to and emphasises that item's referenced span

#### Scenario: Narrow viewport
- **WHEN** the viewport is too narrow for side-by-side panes
- **THEN** the document pane is shown first and the experience rail follows it, with no horizontal page scroll

#### Scenario: Approved revision is shown
- **WHEN** the user opens an approved or indexed file page
- **THEN** the document pane and experience rail show the latest approved revision in read-only mode, as described in "Read-only approved content view"

### Requirement: Highlight-to-attach source spans
Users SHALL attach source spans by selecting text inside one source block and choosing a target evidence item in a popover. The resulting span SHALL be `{block_id, start, end}` with offsets into that block's retained text. The UI SHALL NOT offer manual block-ID or offset entry. The popover SHALL stay fully inside the viewport, and the selection hint shown above the document SHALL be dismissible.

#### Scenario: Text within a block is selected
- **WHEN** the user selects a sentence inside block b6 and chooses "Add span" for an evidence item
- **THEN** that item gains a span whose `block_id` is b6's ID and whose `start` and `end` reproduce exactly the selected characters of b6's retained text

#### Scenario: Selection crosses blocks
- **WHEN** the selection starts in one block and ends in another
- **THEN** no span is offered and the popover tells the user to select text within one block, adding further spans one block at a time

#### Scenario: Selection is outside the source text
- **WHEN** the selection covers only labels, pills or rail content
- **THEN** no popover appears

#### Scenario: Popover is dismissed
- **WHEN** the user cancels the popover, presses Escape or clicks outside it
- **THEN** the draft is unchanged and focus returns to the document

#### Scenario: Selection is near a viewport edge
- **WHEN** the selected text sits near the bottom or right edge of the viewport
- **THEN** the popover is placed on the side of the selection where it fits, without being clipped

#### Scenario: Span is removed
- **WHEN** the user removes a span from an evidence item
- **THEN** only that span is removed and the highlight updates

#### Scenario: Selection hint is dismissed
- **WHEN** the selection hint above the document is shown and the user activates its dismiss control
- **THEN** the hint disappears, nothing in the draft changes, and the hint returns only when a later action raises it again

### Requirement: Rail-based draft corrections
The experience rail SHALL let users edit the supported structured fields (title, organization, role, period, technologies, evidence summary, kind, attribution and activity status), remove evidence items, and save the draft. Each editable field SHALL show a visible edit affordance without hover or focus. Saving SHALL use the existing draft version check and show the server's field errors next to the affected items.

#### Scenario: Attribution is corrected
- **WHEN** the user changes an evidence item's attribution from individual to team and saves
- **THEN** the draft is saved through the existing draft endpoint with the expected draft version and the rail reflects the saved state

#### Scenario: Evidence item has no span
- **WHEN** an evidence item has no source span
- **THEN** the rail marks it as needing attention with "Select from source" and "Remove" actions

#### Scenario: Save is rejected
- **WHEN** the draft save returns field errors
- **THEN** each error is shown on the matching experience or evidence item and nothing is reported as saved

#### Scenario: Unsaved changes exist
- **WHEN** the draft has local edits that are not saved
- **THEN** the page header says there are unsaved changes, the approve control saves them before approving, and leaving the page is guarded as described in "Leave guard for unsaved edits"

#### Scenario: Editable field at rest
- **WHEN** the rail shows an editable text field and the pointer is not over it and it does not have focus
- **THEN** the field shows an edit marker that distinguishes it from read-only text

#### Scenario: Skills are edited
- **WHEN** the user removes a skill term from an evidence item's editable skills list and saves
- **THEN** the saved item no longer lists that term and the rail reflects the saved state

#### Scenario: Newer kinds and type are offered
- **WHEN** the user opens an evidence item's kind choice, or the rail shows an experience of type `education`
- **THEN** the kind choice includes goal, scope and reflection, and the experience is labelled as education

### Requirement: Merged approval gate
The file page SHALL present one "Before you can approve" checklist that combines the existing review acknowledgements, unassigned blocks, evidence items without a source span, the no-usable-evidence condition, and validation errors from the last save or approval attempt. Approve SHALL stay disabled, labelled "Approve · N items left", until the checklist is clear.

#### Scenario: Items remain
- **WHEN** one acknowledgement is unchecked and two evidence items lack a span
- **THEN** the gate shows those three items as open, links each to the place it can be fixed, and the button reads "Approve · 3 items left"

#### Scenario: Unassigned blocks remain
- **WHEN** two blocks are unassigned
- **THEN** the gate lists one open item per unassigned block, each linking to that block in the document pane, with no checkbox that dismisses them all at once

#### Scenario: Gate is clear
- **WHEN** all acknowledgements are checked, no block is unassigned, every evidence item has a span, the draft has no unsaved edits and there are no validation errors
- **THEN** the button reads "Approve" and, when clicked, sends the existing approval request with the current revision and draft version

#### Scenario: Gate is clear with unsaved edits
- **WHEN** the checklist is clear and the draft has unsaved edits
- **THEN** the button reads "Save & approve" and, when clicked, saves the draft through the existing draft endpoint and, only if the save succeeds, sends the approval request with the draft version the save returned

#### Scenario: Save fails during save and approve
- **WHEN** the save step of "Save & approve" returns field errors or a stale draft version
- **THEN** no approval request is sent and the errors appear in the gate

#### Scenario: Approval fails after a successful save
- **WHEN** the save succeeds but the approval request is rejected
- **THEN** the draft remains saved, the page shows it as saved, and the approval errors appear in the gate

#### Scenario: Server rejects approval
- **WHEN** the approval request returns validation errors or a stale draft version
- **THEN** the errors appear in the gate, the draft is not shown as approved, and stale-version errors prompt the user to reload the current draft

#### Scenario: Approval succeeds
- **WHEN** approval succeeds
- **THEN** the page shows the approved state with "Index now" as the primary action and does not start indexing

### Requirement: Explicit indexing sequence
Indexing SHALL start only from an explicit user click. One click SHALL index every batch: the page repeats the existing index request for the same revision, with no fixed step limit, until it reports `indexed`, a failure, a conflict, or no progress, while showing chunk counts. A page opened in `indexing` without an active sequence SHALL offer "Continue indexing" and send nothing until clicked.

#### Scenario: Indexing completes
- **WHEN** the user clicks "Index now" once and successive index responses report remaining chunks, then `indexed`
- **THEN** the page sends each follow-up request without further clicks, shows chunk progress, and finally shows the indexed state with no primary action, while the outcome notice carries the link to Fit Check

#### Scenario: Indexing stops making progress
- **WHEN** two consecutive index responses report the same number of remaining chunks
- **THEN** the sequence stops and the page offers "Continue indexing"

#### Scenario: User leaves during indexing
- **WHEN** the user navigates away while a sequence is running
- **THEN** no further index requests are sent after the one in flight, and returning to the page offers "Continue indexing"

#### Scenario: Approval just succeeded
- **WHEN** a revision becomes approved
- **THEN** no index request is sent until the user clicks "Index now"

#### Scenario: Indexing was interrupted
- **WHEN** the user opens a file whose status is `indexing` and this page has no sequence running
- **THEN** the page offers "Continue indexing" and sends no index request until it is clicked

### Requirement: Outdated indexing conflict presentation
When an index request returns HTTP 409 for an outdated candidate, the page SHALL stop the sequence, refresh state, explain that a newer approved version exists, and show which revision is searchable now, which is latest approved and which was not indexed. It SHALL wait for an explicit index or review choice and never resend automatically.

#### Scenario: Newer approval wins
- **WHEN** an index request returns 409 `index-candidate-stale`
- **THEN** no further index request is sent, state is refreshed, the searchable, latest approved and not-indexed revisions are shown by version number, and the user is offered "Index version N" for the latest approved revision or "Look at version N first"

#### Scenario: Refresh fails after a conflict
- **WHEN** the refresh after a 409 fails
- **THEN** the page reports the refresh failure, keeps indexing stopped, and offers only a manual refresh until it succeeds

#### Scenario: Conflict is not about staleness
- **WHEN** an index request returns 409 for another reason, such as another execution owning the lease
- **THEN** the page shows that reason rather than the newer-version explanation

### Requirement: Editing an indexed or approved file
For a source with an approved or indexed revision and no open draft, the UI SHALL offer an edit action that creates a new draft from the latest approved revision through the existing endpoint, and SHALL state that the current searchable version is unaffected until the new draft is approved and indexed.

#### Scenario: User edits an indexed file
- **WHEN** the user chooses "Edit" on an indexed file
- **THEN** a new draft is created from the approved revision, the page enters Review for that draft, and the searchable revision is described as unchanged

### Requirement: In-page destructive confirmation
Deleting a source and retrying a pending cleanup SHALL use the existing delete endpoint and SHALL ask for confirmation inside the page, never through a native browser dialog. The confirmation SHALL say that the file stops being searchable immediately.

#### Scenario: User deletes a file
- **WHEN** the user chooses "Delete" and confirms in the page
- **THEN** the delete request is sent, and the file leaves the list or shows "cleanup pending" with a retry if storage cleanup did not finish

#### Scenario: User cancels deletion
- **WHEN** the user dismisses the confirmation
- **THEN** no request is sent

### Requirement: Fit Check input and empty state
The Fit Check page SHALL show a short heading, a job-description input and an "Evaluate fit" button that submits only the JD text, with no introductory paragraph. The indexed-file count SHALL appear once, in the top bar. When the source list shows no indexed file, it SHALL disable evaluation and show an empty state whose primary action is "Upload experience file".

#### Scenario: No file is indexed
- **WHEN** the source list loads and no source has an active indexed revision
- **THEN** the JD input and "Evaluate fit" are disabled, and the empty state explains the six stages and links to the Experience upload

#### Scenario: Files are indexed
- **WHEN** the source list loads with indexed files
- **THEN** the page shows the heading, the input and the character count with the keyboard shortcut, and the indexed count is not repeated below the input

#### Scenario: Index count is unavailable
- **WHEN** the source list cannot be loaded
- **THEN** evaluation stays enabled and the existing no-evidence report handles the case where nothing is indexed

#### Scenario: User evaluates a JD
- **WHEN** the user clicks "Evaluate fit" or presses Cmd/Ctrl+Enter with non-empty text
- **THEN** exactly one JD-fit request is sent with a body containing only the JD text

#### Scenario: User only types
- **WHEN** the user types or edits the JD without submitting
- **THEN** no JD-fit request is sent

### Requirement: Fit report presentation
A successful report SHALL show four pressable count tiles (Strong, Partial, Weak, Missing), requirement cards grouped in that order showing fit label, importance, requirement text, rationale and citations, a gaps note in the Weak and Missing views, and collapsed diagnostics. While a report is loading the page SHALL show a report skeleton. Fit SHALL be shown only as categorical labels, with no numeric score or percentage.

#### Scenario: Report is shown
- **WHEN** a report with strong, partial, weak and missing assessments is returned
- **THEN** the tiles show each count, cards appear under their fit group, and every positive or partial card shows its quoted citations captioned "file name · experience title · evidence kinds" from the citation's fields

#### Scenario: Citation has no experience title
- **WHEN** a citation's `experience_title` is null
- **THEN** the caption uses "General experience" for general experience or omits the title segment for a project, and omits the kinds segment when `evidence_kinds` is empty

#### Scenario: Claim was downgraded
- **WHEN** an assessment is marked as downgraded
- **THEN** its card notes that a claim without valid evidence was removed

#### Scenario: Gaps exist
- **WHEN** the report lists gaps and the Weak or Missing filter is active
- **THEN** a one-line note explains that a gap means the indexed files do not say it, and the gap requirements are not listed a second time below the cards

#### Scenario: Report is loading
- **WHEN** the JD-fit request is in flight
- **THEN** the page shows tile and card placeholders in the report's layout and the Evaluate control is busy

#### Scenario: Evaluation fails
- **WHEN** the JD-fit request returns an error
- **THEN** the page shows the error message and offers "Try again" only when the error is retryable

#### Scenario: No approved evidence
- **WHEN** the report status is `no_evidence`
- **THEN** the page shows "No approved evidence available" with a link to the Experience page

### Requirement: Open citation in source
Each citation SHALL offer "Open in source", which opens the cited source's file page and highlights the cited span when the shown extraction contains that block and the offsets reproduce the quoted text. Otherwise it SHALL show the quote and say that the span belongs to a version whose text is not displayed.

#### Scenario: Span resolves
- **WHEN** the user opens a citation whose block and offsets match the displayed source text
- **THEN** the file page scrolls to that block and highlights exactly the cited characters

#### Scenario: Span does not resolve
- **WHEN** the cited block is absent or its text at the cited offsets differs from the quote
- **THEN** the file page shows the citation quote with a notice instead of highlighting unrelated text

### Requirement: Porcelain and Cobalt visual system
All screens SHALL use the Porcelain & Cobalt tokens, with Nunito Sans headings and Source Sans 3 body text, in both light and dark themes. The theme SHALL follow the appearance setting: the light or dark token set when "Light" or "Dark" is chosen, and the operating-system colour preference on "Auto", the default. Each semantic colour SHALL keep a single meaning across screens.

#### Scenario: Dark preference
- **WHEN** the appearance is "Auto" and the operating system prefers a dark colour scheme
- **THEN** every screen renders with the dark token set, keeping text, highlights, fit labels and disabled states legible

#### Scenario: Dark chosen on a light system
- **WHEN** the appearance is "Dark" and the operating system prefers a light colour scheme
- **THEN** every screen renders with the dark token set, including form controls and scrollbars

#### Scenario: Light chosen on a dark system
- **WHEN** the appearance is "Light" and the operating system prefers a dark colour scheme
- **THEN** every screen renders with the light token set, including form controls and scrollbars

#### Scenario: Semantic colours are applied
- **WHEN** a screen shows actions, sourced evidence, unassigned text, items needing attention, completed stages and destructive or failed states
- **THEN** they use cobalt, cobalt wash, sand, amber, green and red respectively, and red is not used for anything else

### Requirement: Accessible workspace interactions
Stage changes, gate counts, report results, transient outcome notices and report filter changes SHALL be announced to assistive technology through polite live regions, with each outcome announced once. Busy controls SHALL expose `aria-busy`. Overflow menus, the account menu, the span popover, the approval gate, the report filter tiles and notice actions SHALL be operable by keyboard, and text selected with the keyboard SHALL be attachable the same way as a pointer selection.

#### Scenario: Keyboard span attachment
- **WHEN** a keyboard user selects text within a block and opens the attach control
- **THEN** focus moves into the popover, the target can be chosen and "Add span" activated by keyboard, and focus returns to the document afterwards

#### Scenario: Stage changes
- **WHEN** a stage finishes or fails while the user is on the file page
- **THEN** the new stage label is announced through a polite live region

#### Scenario: Outcome notice appears
- **WHEN** a transient notice is shown
- **THEN** its text is announced once, its action is reachable by keyboard, and Escape dismisses it

#### Scenario: Report filter changes
- **WHEN** the user presses a count tile
- **THEN** the number and fit of the shown requirements is announced

#### Scenario: Keyboard account menu
- **WHEN** a keyboard user focuses the avatar and presses Enter, Space or ArrowDown
- **THEN** the menu opens with focus on its first item, the arrow keys move between items, Enter activates "Settings", and Escape closes the menu and returns focus to the avatar

### Requirement: Single-source stage explanation
The explanation of how the six stages work SHALL appear in exactly two places: the Experience section of the Help page and the Fit Check empty state. The Experience page SHALL NOT contain the explanation. It SHALL instead offer one short "How it works" link to the Help page's Experience section. Stage labels, helper sentences, list rows, the drop zone and page subtitles SHALL NOT restate how the pipeline works.

#### Scenario: Experience page with files
- **WHEN** the user opens `/experience` and at least one file exists
- **THEN** no stage explanation appears on the page, a "How it works" link points to `/help#experience`, and no row, subtitle or drop-zone text explains the stages

#### Scenario: Explanation is wanted
- **WHEN** the user activates the "How it works" link on the Experience page
- **THEN** the Help page opens at its Experience section, which lists the six stages with one sentence each

#### Scenario: Fit Check with nothing indexed
- **WHEN** the Fit Check empty state is shown
- **THEN** it explains the six stages, and this is the only explanatory text on that page

### Requirement: No explanatory sentences on rows
List rows SHALL NOT carry sentences that explain the product or restate the row's label. A row's helper SHALL be omitted unless the file needs the user, in which case it states the next step, or the one fact the user needs, in one sentence. File-specific facts such as dates SHALL be carried on the meta line.

#### Scenario: Several indexed files
- **WHEN** the list shows more than one indexed file
- **THEN** each row shows its stage label and a meta line with its own type, size and indexed date, and no helper sentence

#### Scenario: A file needs action
- **WHEN** a row is in a state with a next step, such as a draft awaiting review
- **THEN** its helper states that next step in one sentence

#### Scenario: Work is running
- **WHEN** a row's file is extracting or parsing
- **THEN** the row shows its stage label and no helper sentence

### Requirement: Transient outcome notices
Outcomes of user actions that need no decision SHALL be reported through a transient notice: one at a time, in a fixed position that does not cover the review rail, dismissed on its own after about five seconds, dismissible earlier, and able to carry one action. Errors and anything requiring a choice SHALL NOT be reported this way and SHALL stay in place.

#### Scenario: Draft is saved
- **WHEN** a draft save succeeds
- **THEN** a notice reads that the draft was saved, in addition to the header's saved state

#### Scenario: Approval succeeds
- **WHEN** approval succeeds
- **THEN** a notice names the approved version number

#### Scenario: Indexing completes
- **WHEN** the index sequence reports `indexed`
- **THEN** a notice says the file is searchable and offers a link to Fit Check

#### Scenario: File is deleted
- **WHEN** a delete succeeds and the user is returned to the list
- **THEN** a notice on the list names the deleted file, with no undo

#### Scenario: Background stage change
- **WHEN** periodic re-reading finds that a file moved from `parsing` to `draft` or from `indexing` to `indexed`
- **THEN** a notice names the file and its new state, with a link to open it, once per transition

#### Scenario: A request fails
- **WHEN** any request returns an error
- **THEN** the error is shown in place as before and no transient notice is used for it

#### Scenario: Notices queue
- **WHEN** a second outcome occurs while a notice is visible
- **THEN** the earlier notice is replaced or the later one waits; two are never shown at once

### Requirement: Pending state on controls
A control whose request is in flight SHALL show a busy indicator, keep its own colour, refuse further activation and expose `aria-busy`. Busy SHALL be visually distinct from a disabled control and from the approval gate's locked state.

#### Scenario: Short action is running
- **WHEN** the user activates Save draft, Approve, Edit, Delete, Browse files or Add span
- **THEN** that control shows a spinner in place of its leading icon until the request settles

#### Scenario: Long action is running
- **WHEN** the index sequence or an evaluation is running
- **THEN** its control shows the spinner and the page also shows the existing progress bar or a report skeleton

#### Scenario: Gate is locked
- **WHEN** the approval checklist still has open items
- **THEN** the approve control keeps the disabled style and lock icon and does not look busy

### Requirement: Undo for local draft removals
Removing an evidence item or a source span in the review rail SHALL be undoable from the outcome notice until that notice dismisses. Undo SHALL restore the item or span at its original position and mark the draft as having unsaved changes. No request SHALL be sent by the removal or the undo.

#### Scenario: Evidence item is removed and restored
- **WHEN** the user removes an evidence item and chooses Undo before the notice dismisses
- **THEN** the item reappears in its previous position with its spans, and the header shows unsaved changes

#### Scenario: Undo after a save
- **WHEN** the user removes a span, saves the draft, and chooses Undo while the notice is still visible
- **THEN** the span is restored locally and the draft shows unsaved changes again

#### Scenario: Notice expires
- **WHEN** the notice dismisses without Undo
- **THEN** the removal stands and no further undo is offered for it

#### Scenario: Draft revision changes
- **WHEN** a different draft revision is loaded while an undo is pending
- **THEN** that undo is discarded

### Requirement: Fit report filtering
The four count tiles SHALL be pressable filters. Pressing a tile SHALL show only that group's requirement cards; pressing it again SHALL show all groups. In the unfiltered view each group heading SHALL stay visible under the top bar while its group scrolls. Filter changes SHALL be announced.

#### Scenario: Weak is selected
- **WHEN** the user presses the Weak tile
- **THEN** only Weak cards are shown, the tile is marked pressed, and the live region reads how many Weak requirements are shown

#### Scenario: Filter is cleared
- **WHEN** the user presses the pressed tile again
- **THEN** all groups are shown in Strong, Partial, Weak, Missing order

#### Scenario: Empty group is pressed
- **WHEN** the user presses a tile whose count is zero
- **THEN** the view says there are no requirements with that fit and offers to show all

#### Scenario: Keyboard use
- **WHEN** a keyboard user focuses the tiles
- **THEN** arrow keys move between tiles and Space or Enter toggles the focused one

### Requirement: Quiet list rows
A list row SHALL show a primary button only when the file is waiting on the user: not yet processed or partly processed, a draft awaiting or in review, an approved revision awaiting indexing, interrupted indexing, a failure with a retry, or a pending cleanup. Every row SHALL open its file page when activated anywhere outside its buttons and overflow menu.

#### Scenario: Indexed row
- **WHEN** the list shows an indexed file with no open draft
- **THEN** the row shows its name, stepper, label, meta line and overflow menu, and no button

#### Scenario: Running row
- **WHEN** the list shows a file that is extracting or parsing
- **THEN** the row shows no button

#### Scenario: Row needs the user
- **WHEN** the list shows a draft awaiting review
- **THEN** the row shows one primary button that opens the file page

#### Scenario: Row is activated
- **WHEN** the user clicks a row's label, meta line or empty space
- **THEN** the file page opens, and the row exposes a single link named after the file to assistive technology

#### Scenario: Row controls are used
- **WHEN** the user activates a row's primary button or overflow menu
- **THEN** only that control acts and the row link is not followed

### Requirement: Read-only approved content view
On an approved or indexed file page with no open draft, the page SHALL load the latest approved revision through the existing revision export endpoint and show its source blocks and experiences in the review layout with every editing control absent. "Inspect accepted JSON" SHALL stay in the overflow menu as the raw view.

#### Scenario: Indexed page is opened
- **WHEN** the user opens an indexed file page
- **THEN** the page shows the approved revision's source blocks with evidence highlights and its experiences in the rail, with field values as plain text and kind, attribution and activity status as static labels

#### Scenario: No editing controls
- **WHEN** the read-only view is shown
- **THEN** there are no inline editors, selects, remove controls, span remove or add controls, "Select from source" actions, attach control, selection popover, approval gate or save button, and no request other than the export read is sent

#### Scenario: Source link in read-only mode
- **WHEN** the user activates "Source: bN" on an evidence item in the read-only rail
- **THEN** the document pane scrolls to and emphasises that span

#### Scenario: Export cannot be loaded
- **WHEN** the export request fails
- **THEN** the page shows the error in place of the view with a retry, and the header, Edit and overflow menu keep working

#### Scenario: Citation is opened on an indexed page
- **WHEN** the user follows "Open in source" from a Fit Check citation to an indexed file page
- **THEN** the cited span is resolved against the blocks shown in the read-only view and highlighted there, or the different-version notice is shown when it does not resolve

#### Scenario: Edit is chosen
- **WHEN** the user chooses "Edit · starts draft for version N+1" from the read-only view
- **THEN** the page creates the draft as before and switches to the editable review workspace for it

### Requirement: Leave guard for unsaved edits
While the review workspace has unsaved draft edits, the page SHALL guard every way of leaving it. Browser-level exits SHALL use the browser's own leave prompt. In-app links and notice links SHALL instead show an in-page confirmation offering "Save and leave", "Leave without saving" and "Stay". No guard SHALL apply when there are no unsaved edits.

#### Scenario: Tab is closed or reloaded
- **WHEN** the draft has unsaved edits and the user closes the tab, reloads or enters a new URL
- **THEN** the browser shows its own leave prompt

#### Scenario: In-app link is activated
- **WHEN** the draft has unsaved edits and the user activates the top-bar destinations, the wordmark, the account menu's "Settings" item, the breadcrumb or a notice's link action
- **THEN** navigation does not happen, the in-page confirmation appears with focus on "Stay", and no request is sent

#### Scenario: User stays
- **WHEN** the user chooses "Stay" or presses Escape in the confirmation
- **THEN** the confirmation closes, the edits remain and the user stays on the page

#### Scenario: User leaves without saving
- **WHEN** the user chooses "Leave without saving"
- **THEN** the application navigates to the chosen destination and no save request is sent

#### Scenario: User saves and leaves
- **WHEN** the user chooses "Save and leave"
- **THEN** the draft is saved through the existing draft endpoint and, only if the save succeeds, the application navigates to the chosen destination

#### Scenario: Save fails while leaving
- **WHEN** the save step of "Save and leave" returns field errors or a stale draft version
- **THEN** the user stays on the page, the confirmation closes and the errors appear as for any other save

#### Scenario: Browser back button
- **WHEN** the draft has unsaved edits and the user presses the browser back button on a browser where the page can intercept it
- **THEN** the same in-page confirmation appears and the user stays on the page until they choose to leave

#### Scenario: Field is still being edited
- **WHEN** the user has typed into an inline field without committing it and then activates an in-app link
- **THEN** the typed value is committed first and the guard treats the draft as having unsaved edits

#### Scenario: No unsaved edits
- **WHEN** the draft has no unsaved edits, or the page shows no draft
- **THEN** links navigate immediately and the browser shows no leave prompt

### Requirement: Account menu
The top bar SHALL end with a round avatar button for the signed-in account. When a signed-in Google identity is available, the avatar SHALL show the account email's first letter or digit, uppercased, and its menu SHALL show the full email followed by a "Settings" item. Without an identity, as when running locally, the avatar SHALL be neutral and the menu SHALL offer only "Settings". The menu SHALL offer no sign-out.

#### Scenario: Signed in through IAP
- **WHEN** the hosted application is opened by `desmond@example.com`
- **THEN** the avatar shows "D", its accessible name includes the email, and opening it shows `desmond@example.com` and a "Settings" item

#### Scenario: No identity available
- **WHEN** the application runs without an IAP identity
- **THEN** the avatar shows a neutral person icon, its accessible name is "Account", and the menu shows only "Settings"

#### Scenario: Settings is chosen
- **WHEN** the user chooses "Settings" in the menu
- **THEN** the application navigates to `/settings` and the menu closes

#### Scenario: No sign-out
- **WHEN** the user opens the account menu
- **THEN** no item signs the user out or links to a Google sign-out

#### Scenario: Identity is shown, never trusted
- **WHEN** the forwarded identity is present or absent
- **THEN** no page content, API response or permission differs other than the avatar and the menu's email line

### Requirement: Top bar at phone width
At widths below 640 px the top bar SHALL fit the wordmark mark, all four destinations, the status pill and the avatar on one row without horizontal scrolling at 375 px. To fit:
- the pill SHALL shrink to its status dot and the number, keeping the full wording for assistive technology;
- the "How it works" destination SHALL show a compact visible form, keeping "How it works" as its accessible name.

#### Scenario: Phone width with files indexed
- **WHEN** the top bar is shown at 375 px with three files indexed
- **THEN** Fit Check, Experience, the compact "How it works" destination, Help, a pill reading "3" with its dot, and the avatar are all visible on one row
- **AND** the page has no horizontal scroll
- **AND** the pill's accessible text is "3 files indexed" and the compact destination's accessible name is "How it works"

#### Scenario: Wide screen
- **WHEN** the top bar is shown at 640 px or wider
- **THEN** the product name, the pill's full wording and the full "How it works" label are visible

### Requirement: Resolve blocks from the document pane
Each unassigned, structural or excluded block in a draft SHALL offer, without hover or focus, an "Add to …" action and, where it applies, an "Exclude" or "Undo exclusion" action. "Add to …" SHALL let the user choose the experience, kind, attribution and activity status before creating the evidence item. Every resolution SHALL be a local draft edit that is saved with the draft.

#### Scenario: Block is added to an experience
- **WHEN** the user chooses "Add to …" on unassigned block b25, picks an experience, kind `contribution` and attribution `team`, and confirms
- **THEN** a new evidence item spanning all of b25 appears in that experience in the rail, b25 is highlighted as referenced, the gate loses that block's item, and the page shows unsaved changes

#### Scenario: Block is excluded
- **WHEN** the user chooses "Exclude" on unassigned block b34
- **THEN** b34 is shown muted and labelled "excluded", the gate loses that block's item, and the page shows unsaved changes

#### Scenario: Structural block is reconsidered
- **WHEN** the user chooses "Add to …" on a block the parser marked structural
- **THEN** the structural disposition is removed and the block becomes a new evidence item as described above

#### Scenario: Resolution is dismissed
- **WHEN** the user cancels the "Add to …" chooser, presses Escape or clicks outside it
- **THEN** the draft is unchanged and focus returns to the block's action
