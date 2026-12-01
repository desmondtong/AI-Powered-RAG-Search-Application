## MODIFIED Requirements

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

## ADDED Requirements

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
