# Spec Delta

## MODIFIED Requirements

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
