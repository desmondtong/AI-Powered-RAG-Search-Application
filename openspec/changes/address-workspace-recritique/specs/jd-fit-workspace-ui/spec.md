## MODIFIED Requirements

### Requirement: Merged approval gate
The file page SHALL present one "Before you can approve" checklist that combines the existing review acknowledgements, unassigned blocks, evidence items without a source passage, the no-usable-evidence condition, and validation errors from the last save or approval attempt. Approve SHALL stay disabled, labelled "Approve · N items left", until the checklist is clear. The gate SHALL stay visible while the rail scrolls and SHALL NOT describe the review itself as done. The gate's pill, progress bar and wording SHALL count checked experiences as well as blockers, and SHALL use the success colour only when there are no blockers and every experience is checked. Approving while experiences are unchecked SHALL first ask for confirmation in place.

#### Scenario: Items remain
- **WHEN** one acknowledgement is unchecked and two evidence items lack a source passage
- **THEN** the gate shows those three items as open, links each to the place it can be fixed, and the button reads "Approve · 3 items left"

#### Scenario: Unassigned blocks remain
- **WHEN** two blocks are unassigned
- **THEN** the gate lists one open item per unassigned block, each linking to that block in the document pane, with no checkbox that dismisses them all at once

#### Scenario: Extraction warnings exist
- **WHEN** the extraction returned warnings
- **THEN** the acknowledgement item shows the warnings' text in an expandable list, each warning that names a block links to it, and its checkbox stays disabled until the list has been opened

#### Scenario: Gate is clear
- **WHEN** the checklist is clear and none of eight experiences is marked checked
- **THEN** the gate reads "No blockers" with a line asking the user to check each experience against its source, its pill reads "8 to check" in a neutral style, the progress bar is neither full nor green, and the button reads "Approve"

#### Scenario: Approve with unchecked experiences
- **WHEN** the checklist is clear, three of eight experiences are unchecked and the user presses Approve
- **THEN** the gate asks "Approve without checking 3 experiences?" in place with "Approve anyway" and "Keep reviewing", no request is sent until "Approve anyway" is chosen, and "Keep reviewing" opens and scrolls to the first unchecked experience

#### Scenario: Everything checked
- **WHEN** the checklist is clear and every experience is marked checked
- **THEN** the pill reads "Ready" in the success colour, the progress bar is full, and Approve sends the existing approval request with the current revision and draft version without a confirmation

#### Scenario: Experiences are marked checked
- **WHEN** the user marks two of eight experience cards as checked
- **THEN** the gate shows "2 of 8 checked" beside the approve control, the progress bar advances, and no request is sent for the marks

#### Scenario: Help for review
- **WHEN** the gate is shown
- **THEN** its heading offers a "How to review" link to the Help page's review section

#### Scenario: Rail is scrolled
- **WHEN** the user scrolls the experience rail on a wide screen
- **THEN** the gate and approve control remain visible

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

### Requirement: Highlight-to-attach source spans
Users SHALL attach source passages either by selecting text inside one source block and choosing a target evidence item in a popover, or with a keyboard-operable passage picker. The resulting span SHALL be `{block_id, start, end}` with offsets into that block's retained text. The UI SHALL NOT offer manual block-ID or offset entry. The popover SHALL stay fully inside the viewport, and the selection hint shown above the document SHALL be dismissible.

#### Scenario: Text within a block is selected
- **WHEN** the user selects a sentence inside paragraph 6 and chooses "Add passage" for an evidence item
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
- **WHEN** a keyboard user activates "Choose passage" on an evidence item, moves with the arrow keys to paragraph 6, expands it, moves to its second sentence and presses Enter
- **THEN** the item gains a span covering exactly that sentence of paragraph 6, the picker closes, and focus returns to "Choose passage"

#### Scenario: Whole paragraph is chosen
- **WHEN** the user presses Enter on a collapsed paragraph in the picker
- **THEN** the item gains a span covering that paragraph's whole retained text

#### Scenario: Picker opens on the likely paragraph
- **WHEN** the picker or "Select from source" opens for an item that already cites a paragraph, or whose text overlaps one paragraph most
- **THEN** that paragraph is focused in the picker, or scrolled into view in the document, rather than the first paragraph

#### Scenario: Selection on a touch screen
- **WHEN** a coarse-pointer user selects text inside one paragraph
- **THEN** a floating bar anchored to the selection offers "Attach to …" and "Cancel" without needing a button elsewhere on the page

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

### Requirement: Fit Check input and empty state
The Fit Check page SHALL show a short heading, a job-description input and an "Evaluate fit" button that submits only the JD text, with no introductory paragraph. The indexed-file count SHALL appear once, in the top bar. When the source list shows no indexed file, it SHALL disable evaluation and show an empty state whose primary action is "Upload experience file". A "New check" control SHALL clear the input and the shown report.

#### Scenario: No file is indexed
- **WHEN** the source list loads and no source has an active indexed revision
- **THEN** the JD input and "Evaluate fit" are disabled, and the empty state explains the six stages and links to the Experience upload

#### Scenario: Files are indexed
- **WHEN** the source list loads with indexed files
- **THEN** the page shows the heading, the input and the character count, with the keyboard shortcut only for fine pointers, and the indexed count is not repeated below the input

#### Scenario: Index count is unavailable
- **WHEN** the source list cannot be loaded
- **THEN** evaluation stays enabled and the existing no-evidence report handles the case where nothing is indexed

#### Scenario: User evaluates a JD
- **WHEN** the user clicks "Evaluate fit" or presses Cmd/Ctrl+Enter with non-empty text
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
A successful report SHALL lead with a verdict sentence and a segmented requirement bar, then requirement cards grouped Strong, Partial, Weak, "Not in your files yet", each showing importance, requirement text, quoted citations, then rationale. It SHALL end with the gaps and, when the technical details setting is on, a collapsed "Report details" disclosure. Fit SHALL be categorical only, with no score or percentage. Fit colours SHALL form a ramp whose strength decreases from Strong to "Not in your files yet", and SHALL NOT reuse the review warning colour. A loading report SHALL show staged progress and a skeleton, and SHALL be cancellable.

#### Scenario: Report is shown
- **WHEN** a report with strong, partial, weak and missing assessments is returned
- **THEN** the verdict sentence states separately how many required requirements are fully and partly covered, does the same for preferred, and names the first required gap; the bar shows one segment per fit group split into Required and Preferred; cards appear under their group; and every positive or partial card shows its quoted citations, captioned "file name · experience title" from the citation's fields, above its rationale

#### Scenario: Verdict counts
- **WHEN** a report has two strong, one partial and one weak required requirement and no preferred requirements
- **THEN** the verdict reads "Fully covers 2 and partly covers 1 of 4 required requirements." followed by the biggest gap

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
- **WHEN** the report lists gaps
- **THEN** the report ends with one gaps section listing each weak or missing requirement once, required first, as a link to its card, followed once by the next step of choosing "Upload new version" on the file that should contain it or uploading a different document

#### Scenario: Report details
- **WHEN** the technical details setting is on and the user opens "Report details" after the gaps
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
- **THEN** the page shows the error message in plain language without an HTTP status code, keeps the JD text, and offers "Try again" only when the error is retryable

#### Scenario: No approved evidence
- **WHEN** the report status is `no_evidence`
- **THEN** the page shows "No approved evidence available" with a link to the Experience page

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

### Requirement: Grouped experience list
The Experience page SHALL group files into "Needs you" (every file with a primary action), "In progress" (files whose work is running with nothing for the user to do) and "Indexed", in that order. An empty group SHALL be omitted. Only the first row of "Needs you" SHALL show its action as a primary button; the other rows SHALL show theirs as secondary buttons.

#### Scenario: Mixed list
- **WHEN** the list holds five drafts and two indexed files
- **THEN** the five drafts appear under "Needs you" and the two indexed files under "Indexed", no summary line repeats those counts, and only the first draft's button is primary

#### Scenario: Running and failed files
- **WHEN** one file is parsing and another failed with a retry
- **THEN** the failed file appears under "Needs you" and the parsing file under "In progress"

#### Scenario: Nothing indexed yet
- **WHEN** no file is indexed
- **THEN** the "Indexed" group is not shown

#### Scenario: Indexed row content
- **WHEN** the list shows an indexed file whose payload includes its experience and evidence counts
- **THEN** the row's meta line states those counts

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

## ADDED Requirements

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
At every width the review stage SHALL use a compact sticky header showing the file name, the stage label, the save state, Save draft and the overflow menu, with the stepper and helper behind a disclosure, so the save state stays in view while the review scrolls.

#### Scenario: Review on a phone
- **WHEN** a draft is open in review at 390 × 844
- **THEN** the header takes at most 64 px, and the document shows more than three blocks above the approve bar

#### Scenario: Review on a wide screen
- **WHEN** the user edits a draft at 1440 × 900 and scrolls to the end of the document
- **THEN** the header with "Unsaved changes" and Save draft is still visible at the top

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
A successful report SHALL offer "Copy summary", which puts the verdict, each requirement with its fit and one quote, and the gaps on the clipboard as plain text, and SHALL print without the top bar, JD input or controls.

#### Scenario: Summary is copied
- **WHEN** the user activates "Copy summary"
- **THEN** the clipboard holds the plain-text summary and a notice confirms the copy

#### Scenario: Report is printed
- **WHEN** the user prints the Fit Check page with a report shown
- **THEN** the printout contains the verdict, bar, cards and gaps and omits navigation, the input and buttons

### Requirement: Centred page column
At viewport widths wider than the page column, every page's column SHALL be centred rather than left-aligned with an empty gutter.

#### Scenario: Wide screen
- **WHEN** any page is shown at 1440 px wide
- **THEN** the left and right margins of the page column differ by no more than one pixel
