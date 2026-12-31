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
The top bar SHALL offer exactly three destinations, in order: "Fit Check" (`/`), "Experience" (`/experience`) and "Help" (`/help`). It SHALL mark the current one; "Help" SHALL also be marked current on the `/how-it-works` explainer, which Help links to. It SHALL show a status pill with the number of experience files that currently have an active indexed revision, worded without restating that indexed files are searchable. The account menu SHALL sit after the pill at the right end.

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
- **THEN** the "Help" destination is marked current and no "How it works" destination is shown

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
- **THEN** the failed stage is marked failed, later stages show as not started, the failure is stated once using the failure message the API returned, and any error code is available only behind a details disclosure that can copy it

#### Scenario: Indexed with a newer draft in review
- **WHEN** a source has an active indexed revision and a newer draft
- **THEN** the stepper shows Review as current for the new draft and the helper states that the indexed version stays searchable until the new one is approved and indexed

#### Scenario: Indexed file
- **WHEN** a source's status is `indexed`
- **THEN** the label names the searchable version once, the file page helper states the experience and evidence counts and the searchable version's approval date once, the list row has no helper, and no text on the row or page repeats the version number or explains what indexing is

#### Scenario: Indexed date does not drift
- **WHEN** an indexed source is updated later in a way that does not change its searchable revision
- **THEN** the date shown for the searchable version is unchanged

#### Scenario: Revisions are referred to
- **WHEN** the UI needs to distinguish revisions, such as the searchable, latest approved and draft revisions
- **THEN** it names approved revisions as "version N" using the API's approved version numbers, names an open draft as "Draft for version N+1" where N is the latest approved number, and never shows a revision UUID

#### Scenario: First draft of a file
- **WHEN** a source has an open draft and no approved revision
- **THEN** the draft is labelled "Ready for review" with no version number

#### Scenario: Upcoming stages are visible
- **WHEN** the stepper shows stages that have not started
- **THEN** each upcoming stage marker has at least 3:1 contrast against its background in both themes

### Requirement: One primary action per stage
Each file row and file-page header SHALL show at most one primary action, chosen from the source's API-provided `next_action`, `actions` and failure `recoverable_action`. States with nothing for the user to do (indexed, extracting, parsing and unavailable) SHALL show none. All other available actions SHALL be placed in an overflow menu. The UI SHALL NOT offer an action the API does not allow.

#### Scenario: Draft is ready
- **WHEN** a source is in `draft`
- **THEN** the primary action opens or continues review and re-parsing is offered only in the overflow menu

#### Scenario: Review is opened from the list
- **WHEN** the user activates a draft row's primary action
- **THEN** the file page opens with the review workspace already shown, with no second "Start review" step

#### Scenario: Approved revision awaits indexing
- **WHEN** a source is `approved`
- **THEN** the primary action is "Index now"

#### Scenario: Extraction failed
- **WHEN** the failure's recoverable action is to retry extraction
- **THEN** the primary action is "Retry extract" and "Upload a different file" is offered alongside it

#### Scenario: Indexed file
- **WHEN** a source is `indexed` with no open draft
- **THEN** no primary action is shown, the file page offers "Edit as new version" as a secondary button whose description says it starts a draft for version N+1, and the overflow menu, and the row links nowhere but its file page

#### Scenario: Indexing just finished on this page
- **WHEN** an index sequence started on this page reaches `indexed`
- **THEN** the file page shows a dismissible "Searchable now" panel offering "Try a job description", which opens Fit Check, and the panel does not return after it is dismissed or the page is reloaded

#### Scenario: Work is running
- **WHEN** a source is `extracting` or `parsing`
- **THEN** no primary action is shown

#### Scenario: Secondary actions are needed
- **WHEN** the user opens the overflow menu
- **THEN** it lists only actions that apply to the current state, such as downloading the original, inspecting the accepted JSON, re-parsing into a new draft, editing as a new version, or deleting

### Requirement: Inline experience upload
The Experience page SHALL accept DOCX and PDF files through an inline drop zone with a browse control, one or several at a time. It SHALL NOT use a modal that closes on its own. A successful single-file upload SHALL open the new file's page; a failed upload SHALL show the API's error in place and keep the user's context.

#### Scenario: Upload succeeds
- **WHEN** the user drops or selects one supported file and the upload returns a source
- **THEN** the application navigates to that source's file page, where processing begins

#### Scenario: Several files are uploaded
- **WHEN** the user drops or selects more than one supported file
- **THEN** the files are uploaded one after another with each file's progress and outcome shown in the drop zone, the user stays on the list, and each uploaded file appears as a row offering "Start processing"

#### Scenario: Byte-identical file is uploaded again
- **WHEN** the upload resolves to an existing source
- **THEN** the application navigates to the existing source's file page and shows its current state rather than restarting it, or, in a multi-file upload, marks that file as already uploaded

#### Scenario: Upload is rejected
- **WHEN** the upload returns an error such as an unsupported format or exceeding the size limit
- **THEN** the drop zone shows that error message for that file and remains available for another attempt

#### Scenario: File exceeds the upload limit before sending
- **WHEN** the user drops or selects a file larger than the server's upload limit
- **THEN** the drop zone shows a message naming the limit and asking for a smaller or split document, sends no upload request for that file, and remains available for another attempt

#### Scenario: Touch device
- **WHEN** the Experience page is used with a coarse pointer
- **THEN** the drop zone is a compact "Choose DOCX or PDF files" control without drag-and-drop wording, and its icon sits inline with its heading rather than stacked above it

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
In the Review stage, the file page SHALL show the retained source blocks as the main pane, in order, each labelled by its position (b1, b2, …), with text used by any evidence item highlighted and blocks used by nothing tinted as unassigned. The structured experiences SHALL appear in a side rail beside the document that scrolls with the page rather than inside its own box. The same layout SHALL be used, read-only, for the approved revision shown on approved and indexed file pages.

#### Scenario: Draft is reviewed
- **WHEN** the user opens a draft for review
- **THEN** every retained block appears with its position label, evidence-referenced character ranges are highlighted, and unreferenced blocks carry an "unassigned" marker

#### Scenario: Block carries a disposition
- **WHEN** a draft block has a `structural` or `excluded` disposition and no evidence references it
- **THEN** the block is shown muted and labelled "structural" or "excluded" instead of carrying the "unassigned" marker

#### Scenario: Evidence source is followed
- **WHEN** the user activates an evidence item's "Source" link in the rail
- **THEN** the document pane scrolls to and emphasises that item's referenced span

#### Scenario: Highlight is followed
- **WHEN** the user clicks a highlighted span in the document pane, or focuses it and presses Enter
- **THEN** the rail expands and scrolls to the evidence item that references it and emphasises that item

#### Scenario: Highlight is read by a screen reader
- **WHEN** a screen reader reaches a highlighted span in the document pane
- **THEN** it announces the span's own source text as the control's name and the evidence summary as its description, and selecting text in that block still maps to exact offsets

#### Scenario: Rail on a wide screen
- **WHEN** a draft with eight expanded experiences is reviewed at 1440 × 900
- **THEN** the rail has no scroll area of its own, scrolling the page reveals every card in full, and no card is cut off by a fixed-height box

#### Scenario: Narrow viewport
- **WHEN** the viewport is too narrow for side-by-side panes
- **THEN** the page shows "Document", "Experiences" and "Checklist" tabs with the document selected first, a sticky bottom bar shows the approval state and the approve control, activating a gate or rail link switches to the tab that holds its target, and nothing scrolls horizontally

#### Scenario: Source is shown inline on a phone
- **WHEN** the Experiences tab is shown below 1024 px and the user activates "Show source" on an evidence item
- **THEN** the cited paragraph expands under that item with the passage highlighted, the tab does not change, and activating "Hide source" collapses it

#### Scenario: Approved revision is shown
- **WHEN** the user opens an approved or indexed file page
- **THEN** the document pane and experience rail show the latest approved revision in read-only mode, as described in "Read-only approved content view"

### Requirement: Highlight-to-attach source spans
Users SHALL attach source passages through one "Add passage" control per evidence item that offers two choices: "Select in document", which selects text inside one source block and chooses a target evidence item in a popover, and "Choose from list", a keyboard-operable passage picker. The popover SHALL also offer to start a new evidence item in any experience from the selection, so an experience without evidence can receive its first passage. The resulting span SHALL be `{block_id, start, end}` with offsets into that block's retained text. The UI SHALL NOT offer manual block-ID or offset entry. The popover SHALL stay fully inside the viewport, and the selection hint shown above the document SHALL be dismissible.

#### Scenario: Add passage is opened
- **WHEN** the user activates "Add passage" on an evidence item
- **THEN** a small menu offers "Select in document" and "Choose from list", operable by keyboard and touch, and no other passage control is shown on that item

#### Scenario: Text within a block is selected
- **WHEN** the user chooses "Select in document", selects a sentence inside paragraph 6 and confirms it for an evidence item
- **THEN** that item gains a span whose `block_id` is that block's ID and whose `start` and `end` reproduce exactly the selected characters of its retained text

#### Scenario: Selection starts a new evidence item
- **WHEN** the user selects "Bachelor's degree in Civil Engineering." inside paragraph 57, chooses "New evidence item in" the Bachelor's Degree experience, which has no evidence items, picks the kind "Outcome" and confirms
- **THEN** that experience gains one evidence item of kind `outcome` whose only span reproduces exactly the selected characters, whose summary is the selected text, and whose attribution and activity status are unspecified, and the rail shows it as that experience's evidence

#### Scenario: Popover lists its targets
- **WHEN** the attach popover opens for a selection in a draft with three experiences, one of them without evidence
- **THEN** it lists the existing evidence items as before, followed by one "New evidence item in" choice for each of the three experiences, and shows the kind choice only while a new-item target is chosen

#### Scenario: Selection crosses blocks
- **WHEN** the selection starts in one block and ends in another
- **THEN** no span is offered and the popover tells the user to select text within one paragraph, adding further passages one paragraph at a time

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
- **WHEN** the user removes a passage from an evidence item
- **THEN** only that passage is removed and the highlight updates

#### Scenario: Selection hint is dismissed
- **WHEN** the selection hint above the document is shown and the user activates its dismiss control
- **THEN** the hint disappears, nothing in the draft changes, and the hint returns only when a later action raises it again

#### Scenario: Passage is chosen by keyboard
- **WHEN** a keyboard user activates "Add passage" then "Choose from list" on an evidence item, moves with the arrow keys to paragraph 6, expands it, moves to its second sentence and presses Enter
- **THEN** the item gains a span covering exactly that sentence of paragraph 6, the picker closes, and focus returns to that item's "Add passage"

#### Scenario: Whole paragraph is chosen
- **WHEN** the user presses Enter on a collapsed paragraph in the picker
- **THEN** the item gains a span covering that paragraph's whole retained text

#### Scenario: Picker opens on the likely paragraph
- **WHEN** the picker or "Select in document" opens for an item that already cites a paragraph, or whose text overlaps one paragraph most
- **THEN** that paragraph is focused in the picker, or scrolled into view in the document, rather than the first paragraph

#### Scenario: Selection on a touch screen
- **WHEN** a coarse-pointer user selects text inside one paragraph
- **THEN** a floating bar anchored to the selection offers "Attach to …" and "Cancel" without needing a button elsewhere on the page

### Requirement: Rail-based draft corrections
The experience rail SHALL let users edit the supported structured fields (title, organization, role, period, technologies, evidence summary, kind, attribution and activity status), change an experience's type, remove evidence items and experiences, and save the draft. Each editable field SHALL show a visible edit affordance without hover or focus. Choice values SHALL be shown as plain-language labels. Saving SHALL use the existing draft version check and show the server's field errors next to the affected items.

#### Scenario: Attribution is corrected
- **WHEN** the user changes an evidence item's attribution from "Solo" to "Team" and saves
- **THEN** the draft is saved through the existing draft endpoint with the expected draft version, carrying the API's `individual` and `team` values, and the rail reflects the saved state

#### Scenario: Choice values are shown
- **WHEN** the rail shows a kind, attribution or activity status
- **THEN** it shows a plain-language label such as "Contribution", "Solo", "Team", "Finished", "Ongoing" or "Not stated" rather than the API value, and each kind choice carries a one-line hint

#### Scenario: Evidence item has no span
- **WHEN** an evidence item has no source span
- **THEN** the rail marks it as needing attention with one "Add passage" control, offering "Select in document" and "Choose from list", and a "Remove" action

#### Scenario: Experience is removed
- **WHEN** the user chooses "Remove experience" from an experience card's menu
- **THEN** the experience and its evidence items leave the rail, the blocks only they referenced become unassigned, the draft shows unsaved changes, and the removal can be undone as described in "Undo for local draft removals"

#### Scenario: Experience type is changed
- **WHEN** the user chooses "Change type" on an experience and picks project, general experience or education
- **THEN** the experience carries the new type and label, the draft shows unsaved changes, and saving applies the existing validation for that type

#### Scenario: Save is rejected
- **WHEN** the draft save returns field errors
- **THEN** each error is shown on the matching experience or evidence item and nothing is reported as saved

#### Scenario: Unsaved changes exist
- **WHEN** the draft has local edits that are not saved
- **THEN** the page header says there are unsaved changes next to a secondary "Save draft" control, the approve control saves them before approving, and leaving the page is guarded as described in "Leave guard for unsaved edits"

#### Scenario: One primary control in review
- **WHEN** the review workspace is shown
- **THEN** the approve control is the only primary-styled control on the page

#### Scenario: Editable field at rest
- **WHEN** the rail shows an editable text field and the pointer is not over it and it does not have focus
- **THEN** the field shows an edit marker that distinguishes it from read-only text

#### Scenario: Summary repeats its source
- **WHEN** an evidence item's summary is the same text as its single span, ignoring case, whitespace and punctuation
- **THEN** the rail shows the span excerpt once with its "Source: bN" link and keeps the summary editable from the item's edit control

#### Scenario: Skills are edited
- **WHEN** the user removes a skill term from an evidence item's editable skills list and saves
- **THEN** the saved item no longer lists that term and the rail reflects the saved state

#### Scenario: Newer kinds and type are offered
- **WHEN** the user opens an evidence item's kind choice, or the rail shows an experience of type `education`
- **THEN** the kind choice includes goal, scope and reflection, and the experience is labelled as education

### Requirement: Merged approval gate
The file page SHALL present one "Before you can approve" checklist that combines the existing review acknowledgements, unassigned blocks, evidence items without a source passage, the no-usable-evidence condition, and validation errors from the last save or approval attempt. Blockers of one kind SHALL be grouped into one line, and the checklist SHALL never scroll inside its own box. Approve SHALL stay disabled, labelled "Approve · N items left", until the checklist is clear. Approve SHALL stay visible while the review scrolls, and the gate SHALL NOT describe the review itself as done. The gate's pill, progress bar and wording SHALL count checked experiences as well as blockers, and SHALL use the success colour only when there are no blockers and every experience is checked. Approving while experiences are unchecked SHALL first ask for confirmation in place.

#### Scenario: Items remain
- **WHEN** one acknowledgement is unchecked and two evidence items lack a source passage
- **THEN** the gate shows two lines, the acknowledgement and "2 evidence items need a source passage", each linking to the place it can be fixed, and the button reads "Approve · 3 items left"

#### Scenario: Unassigned blocks remain
- **WHEN** four blocks are unassigned
- **THEN** the gate shows one line, "4 paragraphs not used yet", with one link per paragraph that wraps onto further lines as needed, and no checkbox that dismisses them all at once

#### Scenario: Many blockers
- **WHEN** the gate holds twenty unassigned blocks, three evidence items without a passage and two field errors
- **THEN** every line and every paragraph link is visible without scrolling inside the gate, and the page itself scrolls to reach them

#### Scenario: Extraction warnings exist
- **WHEN** the extraction returned warnings
- **THEN** the acknowledgement item shows the warnings' text in an expandable list, each warning that names a block links to it, and its checkbox stays disabled until the list has been opened

#### Scenario: Gate is clear
- **WHEN** the checklist is clear and none of eight experiences is checked against its source
- **THEN** the gate's one headline reads "Nothing blocks approval · 8 experiences not checked yet" with a line asking the user to check each experience against its source, no pill or separate tally repeats it, the progress bar shows a visible empty track and is neither full nor green, and the button reads "Approve"

#### Scenario: Approve with unchecked experiences
- **WHEN** the checklist is clear, three of eight experiences are unchecked and the user presses Approve
- **THEN** the gate asks "Approve without checking 3 experiences?" in place, scrolled into view, with "Approve anyway" and "Keep reviewing", no request is sent until "Approve anyway" is chosen, and "Keep reviewing" opens and scrolls to the first unchecked experience

#### Scenario: Approve shortcut pressed twice
- **WHEN** the user presses Cmd/Ctrl+Enter with unchecked experiences and presses it again while "Approve without checking …?" is open
- **THEN** the second press does nothing, the confirmation stays open, and only "Approve anyway" sends the approval

#### Scenario: Everything checked
- **WHEN** the checklist is clear and every experience is checked against its source
- **THEN** the headline reads "Ready to approve · every experience checked" in the success colour, the progress bar is full, and Approve sends the existing approval request with the current revision and draft version without a confirmation

#### Scenario: Experiences are marked checked
- **WHEN** the user ticks "Checked against source" on two of eight experience cards
- **THEN** the progress bar advances, the headline reads "Nothing blocks approval · 6 experiences not checked yet" (or, while blockers remain, the gate shows "2 of 8 checked" under them), and no request is sent for the ticks

#### Scenario: Help for review
- **WHEN** the gate is shown
- **THEN** its heading offers a "How to review" link to the Help page's review section

#### Scenario: Rail is scrolled
- **WHEN** the user scrolls the review page at 1440 × 900 past the gate
- **THEN** the compact sticky header still shows the Approve control with its current label, and pressing it behaves exactly as the gate's own control

#### Scenario: Gate is clear with unsaved edits
- **WHEN** the checklist is clear and the draft has unsaved edits
- **THEN** the button reads "Save & approve" and, after any unchecked confirmation, saves the draft through the existing draft endpoint and, only if the save succeeds, sends the approval request with the draft version the save returned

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
Indexing SHALL start only from an explicit user click. One click SHALL index every batch: the page repeats the existing index request for the same revision, with no fixed step limit, until it reports `indexed`, a failure, a conflict, or no progress, while showing how many passages are ready. A page opened in `indexing` without an active sequence SHALL offer "Continue indexing" and send nothing until clicked.

#### Scenario: Indexing completes
- **WHEN** the user clicks "Index now" once and successive index responses report remaining chunks, then `indexed`
- **THEN** the page sends each follow-up request without further clicks, shows progress as "N of M passages ready", and finally shows the indexed state with no primary action and the "Searchable now" panel, while the outcome notice also carries the link to Fit Check

#### Scenario: Indexing stops making progress
- **WHEN** two consecutive index responses report the same number of remaining chunks
- **THEN** the sequence stops and the page offers "Continue indexing"

#### Scenario: User tries to leave during indexing
- **WHEN** a sequence is running and the user activates an in-app link or a notice link
- **THEN** an in-page confirmation says indexing will pause, offering "Stay" (focused) and "Leave", and browser-level exits use the browser's own leave prompt

#### Scenario: User leaves during indexing
- **WHEN** the user confirms leaving while a sequence is running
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
For a source with an approved or indexed revision and no open draft, the UI SHALL offer "Edit as new version", which creates a new draft from the latest approved revision through the existing endpoint, and SHALL state that the current searchable version is unaffected until the new draft is approved and indexed.

#### Scenario: User edits an indexed file
- **WHEN** the user chooses "Edit as new version" on an indexed file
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
The Fit Check page SHALL show a short heading with a "How Fit Check works" link to the Help page's Fit Check section, a job-description input and an "Evaluate fit" button that submits only the JD text, with no introductory paragraph. Under the input it SHALL state how many files are searched and how many are not indexed yet. When the source list shows no indexed file, it SHALL disable evaluation and show an empty state whose primary action is "Upload experience file". A "New check" control SHALL clear the input and the shown report.

#### Scenario: No file is indexed
- **WHEN** the source list loads and no source has an active indexed revision
- **THEN** the JD input and "Evaluate fit" are disabled, and the empty state explains the six stages and links to the Experience upload

#### Scenario: Files are indexed
- **WHEN** the source list loads with indexed files
- **THEN** the page shows the heading, the input and the character count, with the keyboard shortcut only for fine pointers

#### Scenario: Search scope is stated
- **WHEN** the source list holds two files with an active indexed revision and five without one
- **THEN** a line under the input reads "Searches 2 indexed files · 5 not indexed yet", and "5 not indexed yet" links to the Experience page

#### Scenario: Every file is indexed
- **WHEN** every listed file has an active indexed revision
- **THEN** the line reads "Searches 3 indexed files" with no not-indexed part

#### Scenario: Help is wanted
- **WHEN** the user activates "How Fit Check works" beside the heading
- **THEN** the Help page opens at its Fit Check section

#### Scenario: Index count is unavailable
- **WHEN** the source list cannot be loaded
- **THEN** evaluation stays enabled, no search scope line is shown, and the existing no-evidence report handles the case where nothing is indexed

#### Scenario: User evaluates a JD
- **WHEN** the user clicks "Evaluate fit" or presses Cmd/Ctrl+Enter with at least 150 characters of non-blank text
- **THEN** exactly one JD-fit request is sent with a body containing only the JD text

#### Scenario: User only types
- **WHEN** the user types or edits the JD without submitting
- **THEN** no JD-fit request is sent

#### Scenario: Report arrives
- **WHEN** a JD-fit request succeeds
- **THEN** the page scrolls the report heading into view without smooth scrolling under reduced motion, moves focus to it, and collapses the JD card to its first line with an "Edit" control that expands it again

#### Scenario: JD is edited after evaluation
- **WHEN** a report is shown and the non-empty input text no longer matches the text it was evaluated from
- **THEN** the report shows a banner that it is for the previous job description and a desaturated requirement bar, its text keeps full contrast, "Evaluate again" is the only primary control on the page, and the report returns to normal if the text is changed back

#### Scenario: Input is cleared
- **WHEN** a report is shown and the user empties the input
- **THEN** the report is not marked stale

#### Scenario: New check
- **WHEN** the user activates "New check"
- **THEN** the input and the shown report are cleared, recent checks are kept, no request is sent, and focus moves to the input

### Requirement: Fit report presentation
A successful report SHALL lead with a verdict sentence and a segmented requirement bar, then requirement cards grouped Strong, Partial, Weak, "Not in your files yet", each showing importance, requirement text, quoted citations, then rationale. Importance SHALL read "Must-have" or "Nice-to-have". It SHALL end with the gaps rule below and, when the technical details setting is on, a collapsed "Report details" disclosure. Fit SHALL be categorical only, with no score or percentage. Fit colours SHALL form a ramp whose strength decreases from Strong to "Not in your files yet", and SHALL NOT reuse the review warning colour or the evidence wash. A loading report SHALL show staged progress and a skeleton, and SHALL be cancellable.

#### Scenario: Report is shown
- **WHEN** a report with strong, partial, weak and missing assessments is returned
- **THEN** the verdict sentence states separately how many must-haves are fully and partly covered, does the same for nice-to-haves, and names the first must-have gap; the bar shows one segment per fit group split into Must-have and Nice-to-have rows; cards appear under sentence-case group headings; and every positive or partial card shows its quoted citations, captioned "file name · experience title" from the citation's fields, above its rationale

#### Scenario: Verdict counts
- **WHEN** a report has two strong, one partial and one weak must-have and no nice-to-haves
- **THEN** the verdict reads "Fully covers 2 and partly covers 1 of 4 must-haves." followed by the biggest gap

#### Scenario: Fit legend
- **WHEN** the requirement bar is shown
- **THEN** each fit filter carries a one-line definition of what that fit means, visible on wide screens and behind a "What these mean" disclosure on phones

#### Scenario: Missing is presented
- **WHEN** a requirement's fit is `missing`
- **THEN** it is labelled "Not in your files yet" in a neutral style, and red is not used for it

#### Scenario: Grouped or filtered view
- **WHEN** cards are shown under a group heading or filter
- **THEN** each card omits its own fit badge and keeps its importance label

#### Scenario: Citation has no experience title
- **WHEN** a citation's `experience_title` is null
- **THEN** the caption uses "General experience" for general experience or omits the title segment for a project

#### Scenario: Claim was downgraded
- **WHEN** an assessment is marked as downgraded
- **THEN** its card notes in a plain sentence that a claim without valid evidence was removed

#### Scenario: Gaps exist
- **WHEN** more than half of the report's requirements are weak or missing
- **THEN** the report ends with one gaps section listing each weak or missing requirement once, must-haves first, as a link to its card, followed once by the next step of choosing "Upload new version" on the file that should contain it or uploading a different document, with that note held to a readable measure

#### Scenario: Few requirements are gaps
- **WHEN** some but no more than half of the report's requirements are weak or missing
- **THEN** no gaps section is shown, each gap appears only once, in its group, and the next-step note appears once after the groups

#### Scenario: Report details
- **WHEN** the technical details setting is on and the user opens "Report details" at the end of the report
- **THEN** it shows evidence retrieved and used counts, and the model, prompt, retrieval and validation versions the response returned

#### Scenario: Report details are off
- **WHEN** the technical details setting is off, which is the default
- **THEN** no "Report details" disclosure is shown

#### Scenario: Report is loading
- **WHEN** the JD-fit request is in flight
- **THEN** the page shows a staged status that advances through reading the job description, searching your files and comparing requirements, labelled as the usual duration rather than live progress, verdict, bar and card placeholders at visible contrast, and a "Cancel" control

#### Scenario: Evaluation is cancelled
- **WHEN** the user activates "Cancel" while the request is in flight
- **THEN** the request is aborted, the JD text is kept, any previously shown report returns, and no error is shown

#### Scenario: Evaluation fails
- **WHEN** the JD-fit request returns an error
- **THEN** the page shows a cause chosen by the error code in plain language without an HTTP status code, followed by "Your job description is still here.", keeps the JD text, and offers "Try again" only when the error is retryable

#### Scenario: Error causes
- **WHEN** the error code is `jd-too-long`, `too-many-requirements`, `no-requirements`, `deadline-exceeded`, a `model-` code, `retrieval-failed` or `network-error`
- **THEN** the message names that cause (too long, too many requirements, no requirements found, took too long, the model's answer could not be used, your files could not be searched, no connection) and what to do next, and any other code falls back to a general message

#### Scenario: No approved evidence
- **WHEN** the report status is `no_evidence`
- **THEN** the "No approved evidence available" note appears directly under the report heading with a link to the Experience page, and it is announced when focus moves to the heading

### Requirement: Open citation in source
Each citation SHALL offer "Open in source", which opens the cited source's file page, highlights the cited span in a citation style distinct from ordinary evidence highlights when the shown extraction contains that block and the offsets reproduce the quoted text, and shows which requirement it was cited for with a way back to the report. Otherwise it SHALL show the quote and say that the span belongs to a version whose text is not displayed.

#### Scenario: Span resolves
- **WHEN** the user opens a citation whose block and offsets match the displayed source text
- **THEN** the file page scrolls to that block, highlights exactly the cited characters in the citation style, and dims other evidence highlights while the citation is shown

#### Scenario: Span does not resolve
- **WHEN** the cited block is absent or its text at the cited offsets differs from the quote
- **THEN** the file page shows the citation quote with a notice instead of highlighting unrelated text

#### Scenario: Cited-for bar
- **WHEN** the file page is opened from a citation
- **THEN** a bar stays visible naming the requirement the passage was cited for, with "Back to report"

#### Scenario: Back to report
- **WHEN** the user activates "Back to report"
- **THEN** Fit Check opens showing the report the citation came from, without sending a new JD-fit request

### Requirement: Porcelain and Cobalt visual system
All screens SHALL use the Porcelain & Cobalt tokens, with Nunito Sans headings and Source Sans 3 body text, in both light and dark themes. The theme SHALL follow the appearance setting: the light or dark token set when "Light" or "Dark" is chosen, and the operating-system colour preference on "Auto", the default. Each semantic colour SHALL keep a single meaning across screens. Every type style used SHALL be a defined token.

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
- **THEN** they use cobalt, cobalt wash, sand, amber, green and red respectively, red is not used for anything else, and the cobalt wash is not used for a fit level or a pressed control

#### Scenario: Unassigned and layout rows in dark mode
- **WHEN** the review document shows an unassigned paragraph next to a "Heading or layout" paragraph in the dark theme
- **THEN** the unassigned paragraph carries a sand edge that the layout paragraph does not, so the two differ by shape as well as tint

#### Scenario: Disabled main action
- **WHEN** a primary button is disabled, such as "Evaluate fit" with an empty box or a locked Approve
- **THEN** it shows a visible border and an icon or label that reads as unavailable, distinct from a secondary button, in both themes

### Requirement: Accessible workspace interactions
Stage changes, gate counts, report results, transient outcome notices and report filter changes SHALL be announced to assistive technology through polite live regions, with each outcome announced once. Busy controls SHALL expose `aria-busy`. Overflow menus, the account menu, the span popover, the approval gate, the report filter segments and notice actions SHALL be operable by keyboard, and text selected with the keyboard SHALL be attachable the same way as a pointer selection.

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
- **WHEN** the user presses a segment of the requirement bar
- **THEN** the number and fit of the shown requirements is announced

#### Scenario: Keyboard account menu
- **WHEN** a keyboard user focuses the avatar and presses Enter, Space or ArrowDown
- **THEN** the menu opens with focus on its first item, the arrow keys move between items, Enter activates "Settings", and Escape closes the menu and returns focus to the avatar

#### Scenario: Muted text contrast
- **WHEN** muted text is shown on the page ground or on a card in either theme
- **THEN** it has at least 4.5:1 contrast

#### Scenario: Touch targets
- **WHEN** the workspace is used with a coarse pointer
- **THEN** every interactive control, including span remove, hint dismiss, inline choices and "+ span", has a hit area of at least 44 by 44 px

### Requirement: Single-source stage explanation
The explanation of how the six stages work SHALL appear in exactly two places: the Experience section of the Help page and the Fit Check empty state. The Experience page SHALL NOT contain the explanation. It SHALL instead offer one short "How review works" link to the Help page's Experience section, placed beside the page heading. Stage labels, helper sentences, list rows, the drop zone and page subtitles SHALL NOT restate how the pipeline works.

#### Scenario: Experience page with files
- **WHEN** the user opens `/experience` and at least one file exists
- **THEN** no stage explanation appears on the page, a "How review works" link beside the heading points to `/help#experience`, and no row, subtitle or drop-zone text explains the stages

#### Scenario: Explanation is wanted
- **WHEN** the user activates the "How review works" link on the Experience page
- **THEN** the Help page opens at its Experience section, which lists the six stages with one sentence each

#### Scenario: Fit Check with nothing indexed
- **WHEN** the Fit Check empty state is shown
- **THEN** it explains the six stages, and this is the only explanatory text on that page

### Requirement: No explanatory sentences on rows
List rows SHALL NOT carry sentences that explain the product or restate the row's label. A next-step sentence shared by several rows SHALL be stated once for their group rather than on each row. A row's own helper SHALL be omitted unless the file needs a step or fact specific to it. File-specific facts such as dates SHALL be carried on the meta line.

#### Scenario: Several indexed files
- **WHEN** the list shows more than one indexed file
- **THEN** each row shows its stage label and a meta line with its own type, size and indexed date, and no helper sentence

#### Scenario: Several drafts need review
- **WHEN** the list shows more than one draft awaiting review
- **THEN** the "Needs you" group states the review next step once and the draft rows carry no helper sentence

#### Scenario: A file needs action
- **WHEN** a row is in a state whose next step differs from the rest of its group, such as a failure with a retry
- **THEN** its helper states that step in one sentence

#### Scenario: Work is running
- **WHEN** a row's file is extracting or parsing
- **THEN** the row shows its stage label and no helper sentence

### Requirement: Transient outcome notices
Outcomes of user actions that need no decision SHALL be reported through a transient notice: one at a time, in a fixed position that covers neither the review rail nor the phone approve bar, dismissed on its own after about five seconds, dismissible earlier, and able to carry one action. Errors and anything requiring a choice SHALL NOT be reported this way and SHALL stay in place.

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

#### Scenario: Phone approve bar is shown
- **WHEN** a notice appears while the fixed approve bar is visible below the side-by-side breakpoint
- **THEN** the notice sits above the bar and the approve control stays fully visible and operable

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
Removing an evidence item or a source passage in the review rail SHALL be undoable from the outcome notice until that notice dismisses. Removing an experience SHALL leave an inline "Removed «title» · Undo" placeholder in its place until the draft is saved, approved or reloaded; removing an experience that has evidence items SHALL ask for confirmation in place first. Undo SHALL restore what was removed at its original position and mark the draft as having unsaved changes. No request SHALL be sent by the removal or the undo.

#### Scenario: Evidence item is removed and restored
- **WHEN** the user removes an evidence item and chooses Undo before the notice dismisses
- **THEN** the item reappears in its previous position with its passages, and the header shows unsaved changes

#### Scenario: Experience with evidence is removed
- **WHEN** the user presses Remove on an experience that has four evidence items
- **THEN** the card asks "Remove «title» and its 4 evidence items?" in place, and nothing is removed until the user confirms

#### Scenario: Experience is removed and restored
- **WHEN** the user removes an experience and later chooses Undo on its placeholder
- **THEN** the experience reappears in its previous position with all its fields and evidence items, and the header shows unsaved changes

#### Scenario: Two experiences are removed
- **WHEN** the user removes two experiences one after the other
- **THEN** both placeholders stay in the rail, each with its own Undo

#### Scenario: Undo after a save
- **WHEN** the user removes a passage, saves the draft, and chooses Undo while the notice is still visible
- **THEN** the passage is restored locally and the draft shows unsaved changes again

#### Scenario: Notice expires
- **WHEN** an evidence-item or passage notice dismisses without Undo
- **THEN** the removal stands and no further undo is offered for it

#### Scenario: Draft revision changes
- **WHEN** a different draft revision is loaded, or the draft is saved, while an undo or placeholder is pending
- **THEN** that undo and placeholder are discarded

### Requirement: Fit report filtering
The segments of the requirement bar SHALL be pressable filters. Pressing a segment SHALL show only that group's requirement cards; pressing it again SHALL show all groups. A pressed filter SHALL be marked with a check and a border, not by a fill alone. In the unfiltered view each group heading SHALL stay visible under the top bar while its group scrolls. Filter changes SHALL be announced.

#### Scenario: Weak is selected
- **WHEN** the user presses the Weak segment
- **THEN** only Weak cards are shown, the segment shows a check and a cobalt border and is marked pressed, and the live region reads how many Weak requirements are shown

#### Scenario: Filter is cleared
- **WHEN** the user presses the pressed segment again
- **THEN** all groups are shown in Strong, Partial, Weak, "Not in your files yet" order

#### Scenario: Empty group is pressed
- **WHEN** a fit group has no requirements
- **THEN** its segment is shown as an empty labelled entry with a count of zero that, when pressed, says there are no requirements with that fit and offers to show all

#### Scenario: Keyboard use
- **WHEN** a keyboard user focuses the bar
- **THEN** arrow keys move between segments and Space or Enter toggles the focused one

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
On an approved or indexed file page with no open draft, the page SHALL load the latest approved revision through the existing revision export endpoint and show its source blocks and experiences in the review layout with every editing control absent. Below 1024 px it SHALL show "Experiences" and "Document" tabs with Experiences selected first. "Inspect accepted JSON" SHALL stay in the overflow menu as the raw view.

#### Scenario: Indexed page is opened
- **WHEN** the user opens an indexed file page
- **THEN** the page shows the approved revision's source blocks with cited text marked by a dotted cobalt underline (at least 3:1 against the page) on the plain ground, the full highlight only on the span a source link or citation points at, and its experiences in the rail, with field values as plain text and kind, attribution and activity status as static plain-language labels

#### Scenario: Indexed page on a phone
- **WHEN** the user opens an indexed file page at 390 px
- **THEN** "Experiences" and "Document" tabs are shown with Experiences selected, the experiences appear without scrolling past the document, and "Source: bN" switches to the Document tab and emphasises that span

#### Scenario: Unsearchable text is marked
- **WHEN** the read-only view shows blocks that no evidence item or field references
- **THEN** those blocks are muted and marked "not searchable", and the page header states how many there are

#### Scenario: No editing controls
- **WHEN** the read-only view is shown
- **THEN** there are no inline editors, selects, remove controls, span remove or add controls, "Select in document" actions, attach control, selection popover, approval gate or save button, and no request other than the export read is sent

#### Scenario: Source link in read-only mode
- **WHEN** the user activates "Source: bN" on an evidence item in the read-only rail
- **THEN** the document pane scrolls to and emphasises that span

#### Scenario: Export cannot be loaded
- **WHEN** the export request fails
- **THEN** the page shows the error in place of the view with a retry, and the header, "Edit as new version" and overflow menu keep working

#### Scenario: Citation is opened on an indexed page
- **WHEN** the user follows "Open in source" from a Fit Check citation to an indexed file page
- **THEN** the cited span is resolved against the blocks shown in the read-only view and highlighted there, with the Document tab selected on narrow screens, or the different-version notice is shown when it does not resolve

#### Scenario: Edit is chosen
- **WHEN** the user chooses "Edit as new version" from the read-only view
- **THEN** the page creates the draft as before and switches to the editable review workspace for it

### Requirement: Leave guard for unsaved edits
While the review workspace has unsaved draft edits, the page SHALL guard every way of leaving it. Browser-level exits SHALL use the browser's own leave prompt. In-app links and notice links SHALL instead show an in-page confirmation offering, in this order, "Save and leave" as the primary button, "Leave without saving" as a quieter destructive text button, and "Stay". No guard SHALL apply when there are no unsaved edits.

#### Scenario: Tab is closed or reloaded
- **WHEN** the draft has unsaved edits and the user closes the tab, reloads or enters a new URL
- **THEN** the browser shows its own leave prompt

#### Scenario: In-app link is activated
- **WHEN** the draft has unsaved edits and the user activates the top-bar destinations, the wordmark, the account menu's "Settings" item, the breadcrumb or a notice's link action
- **THEN** navigation does not happen, the in-page confirmation appears with focus on "Stay", and no request is sent

#### Scenario: Confirmation order
- **WHEN** the in-page confirmation is shown
- **THEN** "Save and leave" is the first button and the only filled one, "Leave without saving" follows as red text without a filled background, and "Stay" comes last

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
The top bar SHALL end with a round avatar button for the signed-in account. When a signed-in Google identity is available, the avatar SHALL show the account email's first letter or digit, uppercased, and its menu SHALL show the full email. The menu SHALL then offer the Appearance choice (Auto, Light, Dark) as a radio group that applies at once, followed by a "Settings" item. Without an identity, as when running locally, the avatar SHALL be neutral and the menu SHALL offer the Appearance choice and "Settings". The menu SHALL offer no sign-out.

#### Scenario: Signed in through IAP
- **WHEN** the hosted application is opened by `desmond@example.com`
- **THEN** the avatar shows "D", its accessible name includes the email, and opening it shows `desmond@example.com`, the Appearance choice and a "Settings" item

#### Scenario: No identity available
- **WHEN** the application runs without an IAP identity
- **THEN** the avatar shows a neutral person icon, its accessible name is "Account", and the menu shows the Appearance choice and "Settings"

#### Scenario: Appearance is chosen in the menu
- **WHEN** the user picks "Dark" in the account menu
- **THEN** the theme switches at once, the choice is saved exactly as on the Settings page, and the Settings page shows "Dark" selected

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
At widths below 640 px the top bar SHALL fit the wordmark mark, all three destinations as text, the status pill and the avatar on one row without horizontal scrolling at 375 px. The pill SHALL shorten to "N indexed" (or "None indexed"), keeping the full wording for assistive technology. No destination SHALL be shown as an icon alone.

The pill SHALL reserve its space before the count loads so the bar does not shift.

#### Scenario: Phone width with files indexed
- **WHEN** the top bar is shown at 375 px with three files indexed
- **THEN** Fit Check, Experience, Help, a pill reading "3 indexed", and the avatar are all visible on one row
- **AND** the page has no horizontal scroll
- **AND** the pill's accessible text is "3 files indexed"

#### Scenario: Wide screen
- **WHEN** the top bar is shown at 640 px or wider
- **THEN** the product name and the pill's full wording are visible

#### Scenario: Count is loading
- **WHEN** a page opens before the source list has loaded
- **THEN** a neutral placeholder holds the pill's space, and the destinations and avatar do not move when the count appears

### Requirement: Resolve blocks from the document pane
Each unassigned, structural or excluded block in a draft SHALL offer, without hover or focus, an "Add to …" action and, where it applies, an "Exclude" or "Undo exclusion" action. "Add to …" SHALL let the user choose the experience, kind, attribution and activity status before creating the evidence item. When two or more blocks are unassigned, the document pane SHALL also offer "Exclude all remaining (N)", undoable in one step. Every resolution SHALL be a local draft edit that is saved with the draft.

#### Scenario: Block is added to an experience
- **WHEN** the user chooses "Add to …" on unassigned block b25, picks an experience, kind `contribution` and attribution `team`, and confirms
- **THEN** a new evidence item spanning all of b25 appears in that experience in the rail, b25 is highlighted as referenced, the gate loses that block's item, and the page shows unsaved changes

#### Scenario: Block is excluded
- **WHEN** the user chooses "Exclude" on unassigned block b34
- **THEN** b34 is shown muted and labelled "excluded", the gate loses that block's item, and the page shows unsaved changes

#### Scenario: All remaining blocks are excluded
- **WHEN** six blocks are unassigned and the user chooses "Exclude all remaining (6)"
- **THEN** all six are shown muted and labelled "excluded", the gate loses its unassigned line, the page shows unsaved changes, a notice offers Undo, and no request is sent

#### Scenario: Batch exclusion is undone
- **WHEN** the user chooses Undo on that notice
- **THEN** exactly those six blocks return to unassigned, and blocks excluded or assigned before the batch are unchanged

#### Scenario: One block remains
- **WHEN** at most one block is unassigned
- **THEN** "Exclude all remaining" is not shown

#### Scenario: Structural block is reconsidered
- **WHEN** the user chooses "Add to …" on a block the parser marked structural
- **THEN** the structural disposition is removed and the block becomes a new evidence item as described above

#### Scenario: Resolution is dismissed
- **WHEN** the user cancels the "Add to …" chooser, presses Escape or clicks outside it
- **THEN** the draft is unchanged and focus returns to the block's action

### Requirement: Rail card collapse
In the editable review workspace, experience cards SHALL start collapsed except the first one with an open gate item, or the first card when none has one. A collapsed card SHALL show a one-line summary of its title, evidence count and open items. The rail SHALL offer "Collapse all" and "Expand all".

#### Scenario: Review opens
- **WHEN** the review workspace opens on a draft with eight experiences and the third has an evidence item without a span
- **THEN** only the third card is expanded and each other card shows a summary such as "Project · 4 evidence · 1 needs a span"

#### Scenario: Gate link targets a collapsed card
- **WHEN** the user activates a gate item whose target is inside a collapsed card
- **THEN** that card expands and the target is scrolled into view and focused

#### Scenario: Collapse all
- **WHEN** the user activates "Collapse all"
- **THEN** every card collapses to its summary line and the control changes to "Expand all"

### Requirement: Grouped experience list
The Experience page SHALL group files into "Needs you" (every file with a primary action), "In progress" (files whose work is running with nothing for the user to do) and "Indexed", in that order. An empty group SHALL be omitted. Only the first row of "Needs you" SHALL show its action as a primary button; the other rows SHALL show theirs as secondary buttons. "Index all N approved", when offered, SHALL be a secondary button beside the "Needs you" heading rather than a separate panel. On phones each row's overflow button SHALL sit at the row's top-right corner.

#### Scenario: Mixed list
- **WHEN** the list holds five drafts and two indexed files
- **THEN** the five drafts appear under "Needs you" with the helper "Each file is waiting on you." and the two indexed files under "Indexed", no summary line repeats those counts, and only the first draft's button is primary

#### Scenario: Running and failed files
- **WHEN** one file is parsing and another failed with a retry
- **THEN** the failed file appears under "Needs you" and the parsing file under "In progress"

#### Scenario: Nothing indexed yet
- **WHEN** no file is indexed
- **THEN** the "Indexed" group is not shown

#### Scenario: Indexed row content
- **WHEN** the list shows an indexed file whose payload includes its experience and evidence counts
- **THEN** the row's meta line states those counts

#### Scenario: Several approved files
- **WHEN** three files are approved and not indexed
- **THEN** "Index all 3 approved" appears as a secondary button on the "Needs you" heading row, no panel holds it alone, and while it runs its progress appears under that heading

#### Scenario: Row on a phone
- **WHEN** the list is shown at 390 px
- **THEN** each row's overflow button sits at its top-right corner on the file-name line, and no row has a line holding only that button

### Requirement: Recent checks
Fit Check SHALL keep the last ten successful reports in this browser only, each titled by its job description's first line and evaluation time, and SHALL list them in a "Recent" menu beside "New check". Opening one SHALL restore its JD text and report without a new request. Recent checks SHALL be removable one at a time, with an undo notice, or all at once after an in-place confirmation.

#### Scenario: Report is kept
- **WHEN** an evaluation succeeds
- **THEN** the report and its JD text are stored in this browser and appear first in the "Recent" menu

#### Scenario: Page is reloaded
- **WHEN** the user reloads Fit Check after a successful evaluation
- **THEN** the most recent check is shown with its JD text and report, and no JD-fit request is sent

#### Scenario: Older check is opened
- **WHEN** the user opens an older entry from the "Recent" menu
- **THEN** its JD text and report are shown and no JD-fit request is sent

#### Scenario: One check is removed
- **WHEN** the user removes one entry
- **THEN** it is removed from this browser and a notice offers Undo, which restores it in its place

#### Scenario: Checks are cleared
- **WHEN** the user chooses "Clear all"
- **THEN** the menu asks "Clear all N recent checks?" in place, and only after confirmation are all entries removed from this browser

#### Scenario: Selected entry is legible
- **WHEN** the shown check's entry is highlighted in the menu
- **THEN** its title and timestamp have at least 4.5:1 contrast in both themes

#### Scenario: Storage is unavailable
- **WHEN** browser storage cannot be read or written
- **THEN** evaluation works as before, the "Recent" menu is not shown, and no error is shown

### Requirement: Consistent page shell
Every top-level page (Fit Check, Experience, a file page, Settings, Help and the How it works explainer) SHALL align its page heading to the same content column width and left edge, so the heading does not move sideways between destinations. Wider content areas MAY extend beyond that column below the heading.

#### Scenario: Switching destinations
- **WHEN** the user moves between Fit Check, Experience, Settings, Help and How it works at 1440 px
- **THEN** each page's heading starts at the same horizontal position

### Requirement: Upload a new version of a file
An indexed, approved, draft or failed file SHALL offer "Upload new version" on its file page and in its list row's overflow menu. Choosing a file SHALL send it to the new-version endpoint for that source and, on success, open the file page and start the client-chained extract and parse. While the new version is in the pipeline, the file page SHALL state that the current searchable version stays searchable until the new one is indexed.

#### Scenario: New version is uploaded
- **WHEN** the user chooses "Upload new version" on an indexed file and picks a different file
- **THEN** exactly one new-version request is sent, the file page restarts at Extract, no new row appears in the list, and the page says version N stays searchable until this version is indexed

#### Scenario: Same file is chosen
- **WHEN** the endpoint answers that the bytes match the current file
- **THEN** the page says this is already the current file and nothing changes

#### Scenario: File belongs to another source
- **WHEN** the endpoint answers that the bytes match another file
- **THEN** the page names that file and links to it, and nothing changes

#### Scenario: Work is running
- **WHEN** the file is extracting, parsing or indexing
- **THEN** "Upload new version" is not offered

### Requirement: Review vocabulary and labels
Review surfaces SHALL use plain words instead of pipeline terms: "source passage" for span, "Paragraph N" for block labels, "Heading or layout" for structural blocks and "Whose work" for attribution. Kind, attribution and activity status pills SHALL carry a visible label. The accepted JSON SHALL be offered in a "Technical details" disclosure at the end of the rail, not in the overflow menu.

#### Scenario: Gate item names a block
- **WHEN** the gate lists an unassigned block
- **THEN** it names the block as "Paragraph N" and does not show "bN"

#### Scenario: Pills are labelled
- **WHEN** an evidence item shows its kind, attribution and status
- **THEN** each pill is preceded by a visible "Type", "Whose work" or "Status" label

#### Scenario: Structural block
- **WHEN** a block is classified structural
- **THEN** it is called "Heading or layout" and offers "Exclude" but not "Add to …"

### Requirement: Read-only evidence items
In the review rail, each evidence item SHALL show its summary, quoted source passages and labelled pills as text, with one "Edit" control that switches only that item into its editors and a "Done" control that returns it. An item with a field error SHALL open in edit mode.

#### Scenario: Card is opened
- **WHEN** an experience card with five evidence items is expanded
- **THEN** each item shows one "Edit" control and no inline editors

#### Scenario: Item is edited
- **WHEN** the user activates "Edit" on one item
- **THEN** only that item shows its editors, with focus on its first editor, until "Done" is activated

### Requirement: Keyboard review navigation
The review workspace SHALL be operable with few keystrokes. Document highlights SHALL form a single tab stop with arrow-key movement between highlights. Skip links SHALL lead to the experiences and to the checklist. Cmd/Ctrl+S SHALL save the draft and Cmd/Ctrl+Enter SHALL activate Approve, subject to the same gate and confirmation as the button.

#### Scenario: Tabbing past the document
- **WHEN** a keyboard user tabs from the first highlight
- **THEN** focus leaves the document pane on the next Tab instead of visiting every highlight

#### Scenario: Moving between highlights
- **WHEN** a highlight has focus and the user presses Down or Right
- **THEN** focus moves to the next highlight and its evidence card is revealed

#### Scenario: Save shortcut
- **WHEN** the draft has unsaved edits and the user presses Cmd/Ctrl+S
- **THEN** the draft is saved through the existing endpoint and the browser's save dialog does not open

#### Scenario: Approve shortcut
- **WHEN** the gate has no blockers and the user presses Cmd/Ctrl+Enter
- **THEN** Approve is activated, including the unchecked confirmation when it applies

### Requirement: Compact review header
At every width the review stage SHALL use a compact sticky header showing the file name, the stage label, the save state, Save draft and the overflow menu, with the stepper and helper behind a disclosure, so the save state stays in view while the review scrolls. At 1024 px and wider the header SHALL also carry the Approve control.

#### Scenario: Review on a phone
- **WHEN** a draft is open in review at 390 × 844
- **THEN** the header takes at most 64 px, holds no Approve control, and the document shows more than three blocks above the approve bar

#### Scenario: Review on a wide screen
- **WHEN** the user edits a draft at 1440 × 900 and scrolls to the end of the document
- **THEN** the header with "Unsaved changes", Save draft and Approve is still visible at the top, and Approve is the only primary control in it

### Requirement: Batch processing
After two or more files are uploaded together, the upload status list SHALL offer "Process all", which extracts and parses each new file in turn through the existing endpoints with per-file progress and a Stop control. When two or more files are approved and not indexed, the list SHALL offer "Index all approved", which runs the existing index sequence for each in turn.

#### Scenario: Three files are processed
- **WHEN** the user uploads three files and chooses "Process all"
- **THEN** each file is extracted and then parsed one after another, the list shows each file's progress, and leaving the page asks first

#### Scenario: Stop
- **WHEN** the user chooses Stop during "Process all"
- **THEN** the current file's step finishes, no later file starts, and the untouched files keep their primary action

### Requirement: Stable stepper labels
Each stepper stage SHALL keep one label in every state: Upload, Extract, Parse, Review, Approve and Index. State SHALL be conveyed by the marker and accessible text, not by changing the label.

#### Scenario: Indexed file
- **WHEN** a file is indexed
- **THEN** its last stage still reads "Index" and is marked done

### Requirement: Copy and print a fit report
A successful report SHALL offer "Copy summary", which puts the verdict, each requirement with its fit and one quote, and the gaps on the clipboard as plain text, and SHALL print without the top bar, JD input or controls. "Print" SHALL be offered only at 640 px and wider.

#### Scenario: Summary is copied
- **WHEN** the user activates "Copy summary"
- **THEN** the clipboard holds the plain-text summary and a notice confirms the copy

#### Scenario: Report is printed
- **WHEN** the user prints the Fit Check page with a report shown
- **THEN** the printout contains the verdict, bar, cards and gaps and omits navigation, the input and buttons

#### Scenario: Report on a phone
- **WHEN** a report is shown at 390 px
- **THEN** "Copy summary" starts at the same left edge as the report heading's text and no "Print" control is shown

### Requirement: Centred page column
At viewport widths wider than the page column, every page's column SHALL be centred rather than left-aligned with an empty gutter.

#### Scenario: Wide screen
- **WHEN** any page is shown at 1440 px wide
- **THEN** the left and right margins of the page column differ by no more than one pixel

### Requirement: Short job description check
Fit Check SHALL treat a job description with fewer than 150 non-blank characters as probably incomplete. Evaluating one SHALL NOT send a request at once; it SHALL show an inline note that the text looks like a title rather than a full description, with "Evaluate anyway" and "Keep editing".

#### Scenario: Title only
- **WHEN** the user types "Engineer" and activates "Evaluate fit" or presses Cmd/Ctrl+Enter
- **THEN** no request is sent, the note appears under the input with "Evaluate anyway" and "Keep editing", and it is announced

#### Scenario: Evaluate anyway
- **WHEN** the note is shown and the user activates "Evaluate anyway"
- **THEN** exactly one JD-fit request is sent with that text and the note closes

#### Scenario: Keep editing
- **WHEN** the note is shown and the user activates "Keep editing" or presses Escape
- **THEN** no request is sent, the note closes and focus returns to the input

#### Scenario: Text grows past the threshold
- **WHEN** the note is shown and the user keeps typing until the text has 150 or more non-blank characters
- **THEN** the note closes, and "Evaluate fit" sends a request at once

### Requirement: Checked against source control
In the editable review rail, each experience card SHALL offer a checkbox labelled "Checked against source" that records the user's own check of that experience. It SHALL read as a form control rather than a status label, and ticking it SHALL send no request.

#### Scenario: Experience is ticked
- **WHEN** the user ticks "Checked against source" on an experience card
- **THEN** the checkbox shows ticked, the gate's checked tally rises by one, and no request is sent

#### Scenario: Collapsed card
- **WHEN** an experience card is collapsed
- **THEN** its "Checked against source" checkbox stays visible and usable on the summary line

#### Scenario: Read-only view
- **WHEN** the approved revision is shown read-only
- **THEN** no "Checked against source" checkbox is shown

### Requirement: Investigation trail on a requirement card
A requirement card whose investigation completed SHALL offer a collapsed "Double-checked" disclosure listing, in plain language and in order, what was looked up and how much was found. When the label changed, it SHALL state the first and final labels. It SHALL be operable by keyboard and SHALL NOT use fit or warning colours.

#### Scenario: Label changed
- **WHEN** a requirement first rated Partial is rated Strong after investigation and the user opens "Double-checked"
- **THEN** the lookups are listed in order and the text says the rating changed from Partial to Strong

#### Scenario: Label confirmed
- **WHEN** an investigation completes with the same label
- **THEN** the disclosure lists the lookups and says the rating was confirmed

#### Scenario: Requirement was not investigated
- **WHEN** a requirement was not selected, or its investigation did not complete
- **THEN** its card shows no "Double-checked" disclosure and no error

#### Scenario: Report on a phone
- **WHEN** the disclosure is opened at 390 px with a long search query
- **THEN** the text wraps inside the card and the page does not scroll horizontally

### Requirement: Older recent checks stay readable
Recent checks saved before investigations existed SHALL still open with their original content and SHALL show no investigation disclosure.

#### Scenario: Earlier check is opened
- **WHEN** the user opens a recent check that was stored without investigation data
- **THEN** its job description and report are shown as before, and no JD-fit request is sent

### Requirement: Start an interview from a report
While interviews are available, a report with partial, weak or missing requirements SHALL offer an interview about them. The choice SHALL list those requirements with weak and missing ones selected, up to the limit and must-haves first, and partial ones unselected.

#### Scenario: Report has gaps
- **WHEN** a report has two missing, one weak and three partial requirements
- **THEN** the interview choice lists all six with the missing and weak ones selected, and says how many can be chosen

#### Scenario: Report has no gaps
- **WHEN** every requirement is strong
- **THEN** no interview is offered

#### Scenario: Older saved report
- **WHEN** the user opens a recent check stored before this change
- **THEN** an interview can be started from it

### Requirement: Interview page
An interview SHALL have its own address and show the requirement being asked about, progress through the selected requirements, the exchange so far, the current question, an answer field, and the controls "I don't have this", "Skip" and "Finish". It SHALL state that only the user's own words are saved.

#### Scenario: Question is shown
- **WHEN** an interview is waiting for an answer
- **THEN** the page shows the requirement, "Requirement 2 of 5", the question, the answer field and the three controls

#### Scenario: Waiting for the next question
- **WHEN** an answer has been sent
- **THEN** the answer appears in the exchange, the controls show a pending state, and the next question is announced once to assistive technology when it arrives

#### Scenario: Sending fails
- **WHEN** the connection drops while an answer is being sent
- **THEN** the typed text stays in the field with a retry, and retrying does not record it twice

#### Scenario: Unsent text
- **WHEN** the user leaves the page with text typed but not sent
- **THEN** the page warns before the text is lost

#### Scenario: Keyboard and phone
- **WHEN** the page is used by keyboard alone or at 390 px width
- **THEN** every control can be reached and used, and nothing scrolls sideways

### Requirement: Notes check page
After the last question the interview page SHALL show the proposed notes as editable text grouped by job or project, with a control to leave each one out, a list of requirements closed as no experience or skipped, and one primary action that saves the notes. Saving SHALL then start extraction and parsing as an upload does and lead to the review of the draft.

#### Scenario: Notes are saved
- **WHEN** the user saves the notes and both stages succeed
- **THEN** the page leads to the notes file with "Start review" as its primary action

#### Scenario: Job is not known
- **WHEN** an answer has not been linked to a job or project
- **THEN** the user can choose one of their approved experiences, type a name, or leave it unnamed

#### Scenario: Processing fails after saving
- **WHEN** the notes are saved and parsing fails
- **THEN** the notes file page shows the failure with its retry, and the notes are not lost

### Requirement: Find and remove interviews
Fit Check SHALL list the workspace's unfinished interviews with their job title, progress and last activity, each with a way to continue and to delete it after an in-place confirmation. A finished interview SHALL offer to evaluate the same job description again.

#### Scenario: Unfinished interview
- **WHEN** the user opens Fit Check with one unfinished interview
- **THEN** it is listed with "Continue", which opens it at the waiting question

#### Scenario: Interview is deleted
- **WHEN** the user confirms deleting an interview
- **THEN** it disappears from the list and its address reports that it was not found

#### Scenario: Evaluate again
- **WHEN** the notes are indexed and this browser still holds the original check
- **THEN** the user can open Fit Check with that job description filled in, and evaluation starts only when they ask for it

#### Scenario: Original check is gone
- **WHEN** this browser no longer holds the original check
- **THEN** the link opens Fit Check and says the job description must be pasted again

### Requirement: Resume bullets section on a report
While tailoring is available, a report with at least one Strong or Partial requirement SHALL offer "Draft resume bullets". Activating it SHALL send one request and show progress with Cancel. The report SHALL stay readable and unchanged throughout.

#### Scenario: Bullets are drafted
- **WHEN** the user activates "Draft resume bullets"
- **THEN** one request is sent, the wait is shown in the section, and the bullets replace it and are announced

#### Scenario: Cancelled
- **WHEN** the user activates Cancel during the wait
- **THEN** the request is aborted, the section returns to its previous state and no error is shown

#### Scenario: Request fails
- **WHEN** the request ends with a retryable error
- **THEN** the section shows the cause and "Try again", and the report is still shown

#### Scenario: No usable requirement
- **WHEN** a report has no Strong or Partial requirement
- **THEN** the section is not shown

#### Scenario: Report is out of date
- **WHEN** the report is shown as stale
- **THEN** bullets cannot be drafted from it until the job description is evaluated again

### Requirement: Bullets shown with their sources
Ready bullets SHALL be grouped by experience. Each SHALL show its text, the requirements it answers, and a disclosure with the quoted passages, each with "Open in source". The section SHALL ask the user to read the bullets before using them.

#### Scenario: Source is opened
- **WHEN** the user opens a bullet's sources and activates "Open in source"
- **THEN** the file page opens at the cited passage

#### Scenario: Requirements without a bullet
- **WHEN** a Strong requirement has no ready bullet
- **THEN** the section names it as not covered

### Requirement: Left-out bullets are marked and not copyable
Bullets that did not pass SHALL appear only in a collapsed "Left out" list, each with its draft text, the words objected to and the reason in plain language. They SHALL have no copy control and SHALL NOT be included when all bullets are copied or the report is printed.

#### Scenario: Left-out bullet is read
- **WHEN** the user opens "Left out"
- **THEN** each entry says why, such as "Your files say this was a pilot in one store"

#### Scenario: Nothing was left out
- **WHEN** every bullet passed
- **THEN** no "Left out" list is shown

### Requirement: Copy resume bullets
The section SHALL offer copying one bullet or all ready bullets as plain text, without citation handles or requirement names. Copying all SHALL group bullets under their experience title. A failure SHALL be shown beside the control.

#### Scenario: All are copied
- **WHEN** the user activates "Copy all"
- **THEN** the clipboard holds only the ready bullets, grouped by experience, and a notice confirms it

### Requirement: Bullets kept with the recent check
The latest result SHALL be kept with its report in this browser only, and SHALL be shown again when that check is opened, without a request. Drafting again SHALL replace it only after the new result arrives. Checks saved without bullets SHALL open as before.

#### Scenario: Page is reloaded
- **WHEN** the user reloads after drafting bullets
- **THEN** the report and its bullets are shown and no request is sent to evaluate or tailor

#### Scenario: Stored bullets cannot be read
- **WHEN** a stored check's bullets are invalid
- **THEN** the report still opens and the section offers to draft them

### Requirement: Accessible bullets section
The section SHALL be operable by keyboard, announce its result once, and wrap within a 390 px screen without sideways scrolling. It SHALL NOT use the fit colours for a bullet's status.

#### Scenario: Phone
- **WHEN** a result with long bullets and an open source is shown at 390 px
- **THEN** all text wraps inside the section and every control is reachable
