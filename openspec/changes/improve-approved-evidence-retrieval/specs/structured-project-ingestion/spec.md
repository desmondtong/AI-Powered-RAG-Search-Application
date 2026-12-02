## MODIFIED Requirements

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
