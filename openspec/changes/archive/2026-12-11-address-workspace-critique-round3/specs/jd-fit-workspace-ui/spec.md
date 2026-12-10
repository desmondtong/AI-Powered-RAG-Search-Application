## MODIFIED Requirements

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

### Requirement: Highlight-to-attach source spans
Users SHALL attach source passages through one "Add passage" control per evidence item that offers two choices: "Select in document", which selects text inside one source block and chooses a target evidence item in a popover, and "Choose from list", a keyboard-operable passage picker. The resulting span SHALL be `{block_id, start, end}` with offsets into that block's retained text. The UI SHALL NOT offer manual block-ID or offset entry. The popover SHALL stay fully inside the viewport, and the selection hint shown above the document SHALL be dismissible.

#### Scenario: Add passage is opened
- **WHEN** the user activates "Add passage" on an evidence item
- **THEN** a small menu offers "Select in document" and "Choose from list", operable by keyboard and touch, and no other passage control is shown on that item

#### Scenario: Text within a block is selected
- **WHEN** the user chooses "Select in document", selects a sentence inside paragraph 6 and confirms it for an evidence item
- **THEN** that item gains a span whose `block_id` is that block's ID and whose `start` and `end` reproduce exactly the selected characters of its retained text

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

### Requirement: Editing an indexed or approved file
For a source with an approved or indexed revision and no open draft, the UI SHALL offer "Edit as new version", which creates a new draft from the latest approved revision through the existing endpoint, and SHALL state that the current searchable version is unaffected until the new draft is approved and indexed.

#### Scenario: User edits an indexed file
- **WHEN** the user chooses "Edit as new version" on an indexed file
- **THEN** a new draft is created from the approved revision, the page enters Review for that draft, and the searchable revision is described as unchanged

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

### Requirement: Compact review header
At every width the review stage SHALL use a compact sticky header showing the file name, the stage label, the save state, Save draft and the overflow menu, with the stepper and helper behind a disclosure, so the save state stays in view while the review scrolls. At 1024 px and wider the header SHALL also carry the Approve control.

#### Scenario: Review on a phone
- **WHEN** a draft is open in review at 390 × 844
- **THEN** the header takes at most 64 px, holds no Approve control, and the document shows more than three blocks above the approve bar

#### Scenario: Review on a wide screen
- **WHEN** the user edits a draft at 1440 × 900 and scrolls to the end of the document
- **THEN** the header with "Unsaved changes", Save draft and Approve is still visible at the top, and Approve is the only primary control in it

### Requirement: Consistent page shell
Every top-level page (Fit Check, Experience, a file page, Settings, Help and the How it works explainer) SHALL align its page heading to the same content column width and left edge, so the heading does not move sideways between destinations. Wider content areas MAY extend beyond that column below the heading.

#### Scenario: Switching destinations
- **WHEN** the user moves between Fit Check, Experience, Settings, Help and How it works at 1440 px
- **THEN** each page's heading starts at the same horizontal position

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

## ADDED Requirements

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
