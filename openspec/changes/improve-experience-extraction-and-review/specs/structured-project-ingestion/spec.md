## MODIFIED Requirements

### Requirement: Source-grounded structured experience
The system SHALL organize experience into a versioned structured representation of projects or general responsibilities, factual fields, and focused evidence items. Populated factual fields and evidence SHALL reference retained source passages; missing facts SHALL remain null or empty.

#### Scenario: Two projects appear in one file
- **WHEN** the file describes two distinguishable projects
- **THEN** the draft represents them separately and links their fields and evidence to their respective source passages

#### Scenario: Experience has no named project
- **WHEN** the source describes role responsibilities without a named project
- **THEN** the draft represents general experience without inventing a project name

#### Scenario: Source contains qualified outcomes
- **WHEN** a source describes a team result, a planned activity, or a qualified metric
- **THEN** the structured representation preserves that attribution, completion status, and qualification rather than promoting it to an individual completed accomplishment

#### Scenario: Source states goals, scope or reflections
- **WHEN** a passage states a project goal, describes the scope of a system, or reflects on what the author learned
- **THEN** the draft represents it as an evidence item of kind `goal`, `scope` or `reflection` respectively, linked to its source passage

#### Scenario: Source describes education
- **WHEN** the source describes a degree, course or other formal education
- **THEN** the draft represents it as an experience of type `education` rather than `project`

#### Scenario: Sub-sections carry their own organization or period
- **WHEN** a section of the source contains sub-sections that each state their own organization or period
- **THEN** the draft represents each such sub-section as a separate experience whose organization and period fields reference that sub-section's own lines

### Requirement: Source-derived parent and child construction
The system SHALL derive parent context and child citation text from the approved revision's source references. It SHALL preserve focused child spans separately from contextual embedding input and retain lineage through source, revision, experience, evidence, and chunk identifiers.

#### Scenario: Context is added for retrieval
- **WHEN** an approved contribution is indexed with supported project or role headers
- **THEN** the headers appear in embedding input while the child's citation text remains an exact retained source span

#### Scenario: Evidence crosses several source spans
- **WHEN** an evidence item references noncontiguous passages
- **THEN** the system produces separately traceable child spans rather than presenting stitched text as one continuous quotation

#### Scenario: Parent context exceeds its limit
- **WHEN** an experience contains more source context than the configured parent limit
- **THEN** the system partitions it at source boundaries into project-section parents without mixing different experiences or silently losing indexed evidence

#### Scenario: Organization, period and skills are known
- **WHEN** an approved evidence item belongs to an experience with an organization and period and the item lists skills
- **THEN** its embedding input headers include the organization, the period label and the skills, while the child's citation text is unchanged

#### Scenario: Block is structural or excluded
- **WHEN** an approved revision gives a block a `structural` or `excluded` disposition
- **THEN** no child chunk is created from that block

## ADDED Requirements

### Requirement: Every source block is accounted for
Every retained source block SHALL be either referenced by a field, a context reference or an evidence item, or carry a block disposition of `structural` (titles, headings, labels and repeated metadata lines) or `excluded` (content deliberately left out of evidence), with a short reason. A block with neither SHALL be reported as unassigned.

#### Scenario: Heading block is parsed
- **WHEN** the parser encounters a document title or section heading that no evidence quotes
- **THEN** the draft records a `structural` disposition for that block and the block is not reported as unassigned

#### Scenario: Content block is neither cited nor disposed
- **WHEN** a draft leaves a content block without any reference or disposition
- **THEN** the coverage report lists that block as unassigned

#### Scenario: Disposition targets a referenced block
- **WHEN** a draft both references a block and gives it a disposition
- **THEN** validation rejects the draft with a field error naming that block

### Requirement: Bounded coverage gap check
After a valid first proposal, the system SHALL make at most one additional model call over the content blocks that remain unassigned, asking for each to be added to an existing experience as evidence or given a disposition. The call SHALL share the parse deadline and be recorded as its own parsing checkpoint; its failure SHALL NOT invalidate the first proposal.

#### Scenario: Unassigned content remains after the first proposal
- **WHEN** the first valid proposal leaves two content blocks unassigned
- **THEN** the system runs one gap-check call over those blocks, merges its valid additions into the draft, and records a gap-check checkpoint with the number of blocks resolved

#### Scenario: Gap check fails or times out
- **WHEN** the gap-check call returns an invalid response or the parse deadline is reached
- **THEN** the draft is persisted from the first proposal alone, the checkpoint records the failure, and the remaining blocks stay unassigned

#### Scenario: Nothing is unassigned
- **WHEN** the first valid proposal accounts for every block
- **THEN** no gap-check call is made

### Requirement: Whole-block source references
A proposed source reference SHALL name a retained block and MAY omit its quote; a reference without a quote SHALL resolve to the whole block's retained text. A reference with a quote SHALL resolve, in code, to exact retained text of the named block, as defined in "Tolerant quote resolution".

#### Scenario: Reference omits the quote
- **WHEN** the parser cites block b7 without a quote
- **THEN** the resolved span covers b7 from offset 0 to the end of its retained text

#### Scenario: Reference quotes part of a block
- **WHEN** the parser cites block b7 with a quote that occurs exactly once in b7
- **THEN** the resolved span covers exactly that quote

### Requirement: Tolerant quote resolution
When a quoted reference does not match its block exactly once, the system SHALL still resolve it to exact retained text of that block instead of rejecting the draft: the first occurrence of a repeated quote; otherwise the text matched after folding quote marks, dashes and whitespace; otherwise the whole block. Each such resolution SHALL add a parsing warning naming the field. References to another source, snapshot or unknown block SHALL still fail validation.

#### Scenario: Quote appears twice in its block
- **WHEN** the parser cites the organization "Lumen Freight" in a block that contains "Lumen Freight" twice
- **THEN** the span covers the first occurrence and a parsing warning names the organization field

#### Scenario: Quote differs only in typography
- **WHEN** a quote uses straight quotes, a hyphen or single spaces where the block has curly quotes, an en dash or several spaces
- **THEN** the span covers the block's original characters that match

#### Scenario: Quote is not in its block
- **WHEN** a quote drops or rewords words so that it does not occur in the named block
- **THEN** the reference cites the whole block and a parsing warning names the field

#### Scenario: Reference names an unknown block
- **WHEN** a reference names a block that is not in the extraction snapshot
- **THEN** the draft fails validation with an error that names the field path

### Requirement: Specific repair feedback
When a proposal fails validation, the single repair request SHALL name each failing field path with its error and state how to fix references: use block identifiers from the source payload, copy quotes character for character or omit them.

#### Scenario: Repair after an invalid reference
- **WHEN** a proposal's title cites a reference that belongs to another source
- **THEN** the repair request contains the field path of the title reference, its error, and the instructions for fixing references

### Requirement: Grounded skill terms
Each evidence item SHALL carry a `skills` list of short skill, tool or technique terms. Every term SHALL occur in the item's referenced source text, ignoring case and whitespace differences; a proposed term that does not occur SHALL be dropped and counted in a parsing warning rather than invalidating the draft.

#### Scenario: Skill term appears in the evidence
- **WHEN** an evidence item citing a passage that mentions "React and TypeScript" proposes the skills `React` and `TypeScript`
- **THEN** both terms are kept on the item

#### Scenario: Skill term is not in the evidence
- **WHEN** a proposed skill term does not occur in the item's referenced text
- **THEN** the term is removed, the item is kept, and the draft's warnings report how many terms were removed

### Requirement: Per-block review dispositions
During review, the user SHALL be able to turn any unassigned or disposed block into a new evidence item spanning the whole block in a chosen experience, with chosen kind, attribution and activity status, or mark it `excluded`. Approval SHALL be blocked while any block is unassigned.

#### Scenario: Missed paragraph is rescued
- **WHEN** the user adds unassigned block b25 to an experience as a `contribution` with attribution `team` and saves the draft
- **THEN** the draft gains an evidence item whose source reference spans all of b25 with those values, and b25 is no longer unassigned

#### Scenario: Block is excluded
- **WHEN** the user marks unassigned block b34 as excluded and saves the draft
- **THEN** b34 carries an `excluded` disposition, is not indexed, and no longer blocks approval

#### Scenario: Unassigned block remains at approval
- **WHEN** approval is requested while any block is unassigned
- **THEN** approval is rejected with a field error that names each unassigned block

#### Scenario: Draft from an earlier schema version is reviewed
- **WHEN** a draft created before block dispositions existed is opened, saved or approved
- **THEN** its earlier unassigned-block acknowledgement is ignored and every block without a reference must be rescued or excluded before approval
