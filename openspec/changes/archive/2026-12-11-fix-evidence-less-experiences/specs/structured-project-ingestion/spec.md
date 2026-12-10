# Spec Delta

## MODIFIED Requirements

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
