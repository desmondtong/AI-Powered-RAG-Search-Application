# structured-project-ingestion Specification

## Purpose

Turns personal experience files into source-linked structured revisions that a user reviews before publication into the project evidence index. Preserves reliable citations and revision identity for downstream JD-fit retrieval and quality evaluations.

## Requirements

### Requirement: Separate experience upload workflow
The system SHALL accept DOCX and selectable-text PDF experience files through the experience upload workflow, which is the application's only intake for the user's own documents. Interview notes are the only other way a source is created. It SHALL NOT require user-authored JSON, perform OCR, or convert legacy binary DOC files in v1.

#### Scenario: Experience file is uploaded
- **WHEN** the user uploads a supported experience file
- **THEN** the system creates or resolves a source identity and begins an experience ingestion workflow

#### Scenario: Legacy DOC is uploaded
- **WHEN** the user uploads a legacy binary DOC file
- **THEN** the system reports the unsupported format without extracting, parsing, or publishing evidence

#### Scenario: Unsupported or unreadable file
- **WHEN** the file is unsupported, encrypted without usable text, image-only, empty, or still unusably garbled after available extraction attempts
- **THEN** the system reports that text extraction cannot proceed and does not invoke structured parsing or publish evidence

### Requirement: Bounded ingestion
The system SHALL enforce documented upload, extraction, structured-output, and execution limits. It SHALL report limit violations or truncated extraction/output explicitly rather than silently indexing incomplete experience.

#### Scenario: Source exceeds a supported limit
- **WHEN** an experience file or its extracted text exceeds a configured limit
- **THEN** the system explains the violated limit and requests a smaller or split document without publishing partial evidence

#### Scenario: Structured generation is truncated
- **WHEN** generation ends because of an output limit or produces an incomplete response
- **THEN** the system records a parsing failure and does not treat the partial response as a valid draft

### Requirement: Private source retention
The system SHALL retain the original experience file privately and expose it only to requests acting in the workspace that owns it: through the trusted personal-tool access boundary for the owner workspace, or through the visitor's own verified session for a demo workspace. It SHALL NOT publish permanent public file URLs or expose service-role credentials to the browser.

#### Scenario: Original file is opened
- **WHEN** the user opens or downloads an experience source through the personal tool
- **THEN** the server authorizes the request at the private deployment boundary and returns the requested source without making its storage object public

#### Scenario: Demo visitor opens their own file
- **WHEN** a demo visitor downloads a source they uploaded in their workspace
- **THEN** the server returns it through the visitor's session without making its storage object public

#### Scenario: Demo visitor requests another workspace's file
- **WHEN** a demo visitor requests the file of a source in any other workspace
- **THEN** the server answers as if the source does not exist and returns no file

### Requirement: Immutable source provenance
The system SHALL retain ordered normalized source blocks with stable identifiers, source/extraction hashes, parser versions, and available location information. Citation references SHALL identify valid spans within that retained text, not generated replacement text.

#### Scenario: Extracted text becomes citation source
- **WHEN** extraction succeeds
- **THEN** the system freezes the normalized block text and retains enough information to reconstruct referenced passages exactly

#### Scenario: Exact file location is unavailable
- **WHEN** the extractor cannot reliably recover PDF page or Word paragraph coordinates
- **THEN** the system retains block order and exact normalized-text spans without fabricating file coordinates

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

### Requirement: Structured-output validation
The system SHALL validate structure, required fields, allowed values, reference ownership and span bounds before offering a draft for approval. Structural validity SHALL NOT be presented as proof of semantic accuracy.

#### Scenario: Invalid structured response
- **WHEN** the parser returns malformed JSON, unsupported fields or values, invalid references, or references to another source
- **THEN** the system rejects the response with a recoverable parsing error and does not publish it

#### Scenario: Valid but ambiguous interpretation
- **WHEN** a valid response contains an interpretation that requires user confirmation
- **THEN** the review view shows the proposed interpretation beside its source passages before approval

### Requirement: Human review before approval
The system SHALL let the user inspect source-linked experience, correct structured fields, adjust evidence references, remove incorrect items, and save a draft before explicit approval. V1 corrections SHALL remain grounded in the uploaded source; unsupported new claims SHALL require a revised source upload.

#### Scenario: User corrects a misattributed achievement
- **WHEN** the user changes an individual contribution interpretation to a team contribution and saves the draft
- **THEN** the system persists and revalidates the correction without indexing the draft

#### Scenario: User adds an unsupported claim
- **WHEN** a correction supplies a factual claim without supporting source references
- **THEN** approval is blocked with field-level guidance to select supporting text, remove the claim, or upload a revised source

#### Scenario: Draft contains no usable experience evidence
- **WHEN** every experience or evidence item is removed or no nonempty source-grounded evidence remains
- **THEN** the system blocks approval and explains that there is nothing to index

### Requirement: Approval freezes an exact revision
The system SHALL bind approval to the validated draft version and a canonical content hash. Approved JSON SHALL be immutable; later edits SHALL create a new draft requiring approval.

#### Scenario: Draft changed after review
- **WHEN** approval is requested with a draft version that no longer matches the stored draft
- **THEN** the system rejects the stale request and asks the user to review the current version

#### Scenario: Approved revision is edited
- **WHEN** the user edits previously approved experience
- **THEN** the system creates a separate draft and keeps the approved revision unchanged

### Requirement: Observable resumable lifecycle
The system SHALL distinguish uploaded, extracting, parsing, draft, approved, indexing, indexed, and failed work, with failure stage and recoverable next action. Interrupted work SHALL be resumable without relying on an untracked process after a request ends.

#### Scenario: Review is reopened
- **WHEN** the user reloads the page or returns later
- **THEN** the system restores the persisted draft or revision status and available actions

#### Scenario: Execution is interrupted
- **WHEN** parsing or embedding preparation is interrupted or times out
- **THEN** the system retains completed checkpoints, exposes retry after expired execution ownership is recovered, and does not falsely report successful indexing

#### Scenario: Retained checkpoints belong to an older plan
- **WHEN** indexing is retried for an approved revision whose staged embeddings were prepared under a different index plan or preparation configuration, for example after parent planning changed
- **THEN** the system discards that revision's stale staged embeddings while holding its indexing lease, prepares embeddings for the current plan, and publishes, instead of failing the retry; checkpoints that match the current plan are still reused

### Requirement: Source-derived parent and child construction
The system SHALL derive parent context and child citation text from the approved revision's source references. It SHALL preserve focused child spans separately from contextual embedding input and retain lineage through source, revision, experience, evidence, and chunk identifiers. Only an experience with at least one approved evidence item SHALL produce parent context; an experience without evidence stays in the approved content but contributes nothing to the index.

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

#### Scenario: Experience has no evidence
- **WHEN** an approved revision has eight experiences and one of them, an education entry with a title and a context paragraph, has no evidence items
- **THEN** the index plan has parent context only for the seven experiences with evidence, indexing completes with the parent count it planned, and the eighth experience remains in the approved content where computed facts read it

#### Scenario: Every experience has evidence
- **WHEN** every experience in an approved revision has at least one evidence item
- **THEN** its parent and child plan is identical to the plan produced before this rule, so revisions already indexed are not reported stale

### Requirement: Atomic document revision publication
The system SHALL publish all parents and children of an approved document revision together only after required embeddings and validation succeed. Failed preparation or publication SHALL leave the previous active revision intact and SHALL NOT expose a partially published replacement.

#### Scenario: Embedding preparation fails midway
- **WHEN** one embedding fails after other embeddings were prepared
- **THEN** prepared work remains retryable but no portion of the replacement becomes eligible for ingestion-owned evidence search

#### Scenario: Multi-project publication fails
- **WHEN** publication encounters an invalid child while storing a multi-project revision
- **THEN** all new parents and children roll back and the previously active revision remains unchanged

#### Scenario: Replacement succeeds
- **WHEN** a complete approved replacement is published successfully
- **THEN** it becomes the source's sole active indexed revision and prior live parents and children are removed in the same database transaction, while prior approved JSON, source snapshots, and logical citation history remain retained until source deletion

#### Scenario: Older indexing work finishes after a newer approval
- **WHEN** a never-published older revision attempts publication after a newer candidate is approved or published for the same source, even with a valid indexing lease and complete staging
- **THEN** the system refuses the stale publication without changing the active revision, the newer approved candidate, or evidence

### Requirement: Idempotent upload and indexing retries
The system SHALL resolve byte-identical repeated uploads within the same workspace to the existing source in that workspace. Publication retry success SHALL require the requested revision to remain both current active and latest approved, with a valid indexing lease and matching publication parameters and live evidence. Outdated indexing requests SHALL be rejected even if previously published. Explicit reparsing SHALL create a new reviewable revision rather than overwrite approval.

#### Scenario: Upload is retried after response loss
- **WHEN** the same file bytes are uploaded again in the same workspace
- **THEN** the system returns the existing source and its recoverable workflow state rather than creating duplicate sources or evidence

#### Scenario: Same bytes uploaded in another workspace
- **WHEN** file bytes already uploaded in one workspace are uploaded in a different workspace
- **THEN** the system creates a new source in the uploading workspace and does not return or reveal the other workspace's source

#### Scenario: Publication response is lost
- **WHEN** a revision's publication committed but its response was lost, and a retry obtains a new valid indexing lease while that revision remains current active and latest approved with matching publication parameters and live evidence
- **THEN** the system returns `status: indexed` and `already_published: true` without regenerating embeddings, requiring cleared staging, or duplicating or recreating parents or children

#### Scenario: Previously published revision is retried after a newer approval
- **WHEN** R1 published successfully and remains active, R2 is now the latest approved candidate, and an R1 indexing request is retried with an otherwise valid lease and matching parameters
- **THEN** the system rejects R1 as outdated without a publication-success response, leaves R1 active and searchable, and preserves R2's candidate identity and prepared work

#### Scenario: Previously published revision is retried after replacement
- **WHEN** R2 has successfully replaced R1 and an R1 indexing request is retried with an otherwise valid lease
- **THEN** the system rejects R1 as outdated, keeps R2 active, and does not recreate R1's removed live mappings, parents, or children or return historical-success acknowledgement

### Requirement: Validated publication retry responses
The system SHALL validate source ownership, approved and plan hashes, expected counts, chunking and embedding configuration, and live evidence before current-version retry success. Successful retries SHALL report validated current publication state, not inferred historical success. The system SHALL NOT add historical publication receipts.

#### Scenario: Current-version retry returns verified publication state
- **WHEN** a permitted current-active and latest-approved retry passes all publication validation
- **THEN** `revision_id` and `active_revision_id` identify that revision at success, `parent_count`, `child_count`, and `plan_hash` describe its validated live publication, progress shows zero remaining or newly prepared chunks, and `next_action` is null

#### Scenario: Publication parameters or source ownership do not match
- **WHEN** a current-version retry supplies another source's revision or mismatches the approved hash, plan hash, either expected count, chunking version, embedding model, task type, or dimensions, including missing or invalid required values
- **THEN** the system rejects the retry without changing publication evidence or pointers and does not silently substitute values to return success

#### Scenario: Current-version live evidence is incomplete
- **WHEN** a current-active and latest-approved retry has a valid indexing lease but live publication membership, configuration, or counts are missing or inconsistent
- **THEN** the system fails validation rather than trusting an indexed label, returning success, or recreating evidence through the retry

### Requirement: Fenced publication execution
The system SHALL require current, unexpired, source-owned indexing execution authority for publication and retry success. Successful publication SHALL atomically consume its matching lease. Rejected publication SHALL leave pre-call state unchanged; separate failure cleanup SHALL remain token-fenced and SHALL NOT clear another execution's lease or overwrite newer lifecycle state.

#### Scenario: Invalid execution authority is supplied
- **WHEN** publication or a current-version retry supplies a missing, expired, replaced, or wrong-stage execution token
- **THEN** the system rejects the request without publication success, evidence changes, or consumption of another execution's lease

#### Scenario: Successful publication consumes its lease
- **WHEN** first publication or a permitted current-version retry succeeds
- **THEN** its matching token, stage, expiry, and start fields are cleared atomically, no second completion write is issued, and another response-loss retry requires new valid execution authority

#### Scenario: Candidate changes during an indexing request
- **WHEN** a request passed an earlier latest-candidate check but a newer approval wins before publication
- **THEN** the system rejects the outdated request at publication rather than relying on the earlier snapshot, leaves pre-publication state unchanged, and any separate cleanup preserves newer execution ownership and lifecycle state

### Requirement: Actionable outdated indexing conflicts
The system SHALL return HTTP 409 with a stable stale-candidate classification and clear guidance for outdated indexing requests. The application SHALL stop that request sequence, refresh source, latest-approved, and active state, and require an explicit action against the refreshed candidate. It SHALL NOT automatically resubmit an outdated request or silently retarget it.

#### Scenario: Outdated request is rejected before preparation
- **WHEN** the requested revision is already outdated when indexing begins
- **THEN** the application explains that a newer approved revision must be reviewed before another indexing action, refreshes source detail, and sends no automatic retry for the outdated revision

#### Scenario: Publication detects a late candidate conflict
- **WHEN** a newer approval makes an in-flight indexing request outdated at publication
- **THEN** the application handles the conflict with the same clear message and state refresh, preserves the displayed distinction between active search evidence and candidate work, and waits for an explicit indexing action

#### Scenario: Refresh after a conflict fails
- **WHEN** the application cannot refresh source state after an outdated-request conflict
- **THEN** it reports the refresh failure, keeps indexing stopped, and does not use stale detail or a retry action to automatically resend or retarget the request

#### Scenario: Conflict is not caused by an outdated candidate
- **WHEN** execution ownership or another publication condition causes a conflict without a newer approved candidate
- **THEN** the system reports the relevant conflict rather than treating every SQLSTATE `40001` as candidate staleness or blindly retrying the request

### Requirement: Approved active evidence search boundary
The system SHALL expose an ingestion-owned retrieval contract that searches only active approved indexed revisions. An explicitly supplied source selection SHALL constrain candidates before top-K retrieval; unknown or ineligible selected sources SHALL NOT widen the search. The contract SHALL also offer reads of every active passage of selected experiences and of the approved content of every active indexed source, under the same eligibility rules.

#### Scenario: Unapproved or standalone evidence exists
- **WHEN** retrieval is invoked through the ingestion-owned contract
- **THEN** draft, failed, inactive, deleted, and standalone evidence without an approved publication relationship is excluded

#### Scenario: A replacement is approved but not successfully published
- **WHEN** R1 remains the active indexed revision while R2 is approved, preparing, or has failed publication
- **THEN** retrieval continues to use R1 until atomic replacement succeeds, even though R1 is no longer the latest approved candidate, and rejecting an R1 indexing retry does not hide or delete its active evidence

#### Scenario: Source selection is supplied
- **WHEN** the caller selects a subset of indexed experience sources
- **THEN** similarity ranking and top-K selection operate only within that subset and results retain parent context and citation lineage

#### Scenario: Selection is explicitly empty or stale
- **WHEN** the caller supplies an empty selection or selects sources that are no longer eligible
- **THEN** the system returns no matches or an explicit eligibility error rather than searching all sources

#### Scenario: Hybrid search is invoked
- **WHEN** retrieval fuses keyword and vector rankings
- **THEN** both rankings consider only the same eligible passages, and results carry the same lineage as vector search

#### Scenario: Passages of an experience are read
- **WHEN** the caller requests the passages of an experience whose revision is active
- **THEN** every active passage of that experience is returned in parent and chunk order with full lineage, and an experience whose revision is not active returns nothing

#### Scenario: Active approved content is read
- **WHEN** the caller requests approved content for all active indexed sources
- **THEN** only active indexed approved revisions of nondeleted sources are returned

### Requirement: Reproducible revision export
The system SHALL expose the retained structured revision, source-reference resolution, canonical hash, and parser/model/prompt/schema/chunking/embedding configuration versions for trusted downstream consumers. Logical IDs SHALL survive permitted retries and retained exports of the same frozen revision; retained history SHALL NOT authorize publication of an outdated revision.

#### Scenario: Accepted revision is reused for evaluation
- **WHEN** a downstream evaluation requests a retained approved revision
- **THEN** it receives the same accepted JSON, source passages, and logical identifiers even if physical vector rows were replaced

#### Scenario: LLM reparses the original source
- **WHEN** a new parse generates different experience boundaries
- **THEN** it receives a distinct revision identity and does not claim unchanged logical IDs across independent parses

### Requirement: Experience deletion consistency
The system SHALL immediately make a deleted experience source ineligible for retrieval and remove its parents, children, revisions, and staging work through a coordinated lifecycle. Storage cleanup failures SHALL be visible and retryable without restoring search eligibility.

#### Scenario: Source is deleted during indexing
- **WHEN** deletion wins the source lifecycle lock while an indexing request is running
- **THEN** publication is refused, its evidence is removed or remains unpublished, and retry cannot resurrect the deleted source

#### Scenario: Previously published revision is retried after deletion
- **WHEN** a publication retry targets a previously published revision of a tombstoned, cleanup-pending, or removed source
- **THEN** the system rejects the request regardless of prior success or an old token, returns no cached publication success, and does not recreate evidence or restore source eligibility

#### Scenario: Storage cleanup fails
- **WHEN** database evidence removal succeeds but original-file deletion fails
- **THEN** the system reports cleanup pending, retains only the information needed to retry cleanup, and returns no evidence for the source

### Requirement: Approved version numbers
The system SHALL give each approved revision a per-source version number in approval order, starting at 1 and never reassigned. Drafts and revisions that were never approved SHALL have no number. Source summaries and source detail SHALL expose these numbers read-only. Revision identity for every action SHALL remain the revision ID.

#### Scenario: First approval
- **WHEN** a source's first draft is approved
- **THEN** that revision is version 1, and the source summary reports `latest_approved_version_number: 1` and, once it is indexed, `active_version_number: 1`

#### Scenario: Edited and approved again
- **WHEN** the user creates a draft from version 1, edits it, and approves it while version 1 is still the active indexed revision
- **THEN** the new revision is version 2, `latest_approved_version_number` is 2, and `active_version_number` stays 1 until version 2 is published

#### Scenario: Abandoned or failed drafts
- **WHEN** a draft is replaced by a re-parse or never approved
- **THEN** it has no version number and the next approved revision still receives the next number after the highest existing one

#### Scenario: Older approvals are beyond the recent revision list
- **WHEN** the source has more revisions than the detail response's recent revision list holds
- **THEN** the detail response still lists every approved revision with its `revision_id`, `version_number`, and `approved_at`

#### Scenario: Numbers are stable across reads
- **WHEN** the same source is read again later
- **THEN** each approved revision reports the same version number as before

#### Scenario: Number is supplied as an action input
- **WHEN** a client attempts to approve or index by version number instead of revision ID
- **THEN** the existing endpoints continue to require the revision ID and the version number is not accepted as an identifier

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

### Requirement: New version of a source file
The API SHALL accept a new file for an existing source at `POST /api/experiences/[id]/version`, with the same validation and limits as upload. The source SHALL keep its ID and its latest approved and active revisions, take the new file, and return to `uploaded`, so its indexed version stays searchable until a revision from the new file is published. The swap SHALL be atomic and SHALL NOT run during an execution lease.

#### Scenario: Indexed source takes a new version
- **WHEN** a new, different file is posted for an indexed source
- **THEN** the response returns the same source ID with status `uploaded` and the new file's name, type, size and hash, the source's active revision is unchanged and still returned by approved search, and no second source exists for the new file

#### Scenario: New version is published
- **WHEN** a revision parsed from the new file is approved and indexed
- **THEN** the publication replaces the source's active revision through the existing fenced publication, and search returns only the new revision's evidence for that source

#### Scenario: Same bytes
- **WHEN** the posted file's bytes equal the source's current file
- **THEN** the request is rejected with `409 same-file` and nothing changes

#### Scenario: Bytes belong to another source
- **WHEN** the posted file's bytes equal another live source's file
- **THEN** the request is rejected with `409 duplicate-source` naming that source, and nothing changes

#### Scenario: Work is running
- **WHEN** the source holds a live execution lease or is `indexing`, `deleted` or `cleanup-pending`
- **THEN** the request is rejected with `409 source-busy` and nothing changes

#### Scenario: Source changed during the request
- **WHEN** the source's file or lease changes between the read and the swap
- **THEN** the request is rejected with `409 source-changed`, the newly stored object is removed, and the source is unchanged

#### Scenario: Old file is removed
- **WHEN** the swap succeeds
- **THEN** the previous file's storage object is removed, and a failure to remove it does not fail the request

### Requirement: Interview notes source
The system SHALL accept notes the user confirmed in an interview as a source file of a supported type, created on the server. It SHALL have the same source identity, private retention, limits, duplicate handling and lifecycle as an uploaded file, and SHALL count towards the same workspace limits. Its name SHALL identify it as interview notes with the date and time of the interview.

#### Scenario: Notes are saved
- **WHEN** the user saves interview notes
- **THEN** a source named as interview notes exists in their workspace in the uploaded state, and can be downloaded, processed, reviewed and deleted like any other

#### Scenario: Same notes are saved again
- **WHEN** the same notes from the same interview are saved twice
- **THEN** the existing source is returned and no second one is created

#### Scenario: Source limit reached
- **WHEN** a demo workspace at its live-source limit saves notes
- **THEN** the save is refused naming the limit, no file is stored, and the notes can be saved after a file is deleted

### Requirement: Notes text is retained exactly
The text retained from interview notes SHALL equal the text the user confirmed, paragraph by paragraph. When it does not, the save SHALL fail without creating a source.

#### Scenario: Special characters
- **WHEN** a confirmed answer contains accented letters, quotation marks, angle brackets, an ampersand and a line break
- **THEN** the retained source blocks contain the same characters, with the line break separating two blocks

#### Scenario: Text cannot be retained
- **WHEN** extracting the prepared notes gives different text from what the user confirmed
- **THEN** no source is created and the user is told the notes could not be saved
