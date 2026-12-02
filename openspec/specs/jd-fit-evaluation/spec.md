# jd-fit-evaluation Specification

## Purpose

Lets users evaluate a pasted job description against active approved experience evidence and receive a grounded, categorical fit report without changing ingestion behavior.

## Requirements

### Requirement: Primary JD-fit workflow
The system SHALL expose JD-fit evaluation as the application's primary workflow for pasted job descriptions. Evaluation SHALL run only when the user explicitly submits a job description.

#### Scenario: User submits a job description
- **WHEN** the user enters a job description and requests evaluation
- **THEN** the system evaluates it through the JD-fit workflow against approved experience evidence

#### Scenario: Job description is not submitted
- **WHEN** the user types or edits a job description without requesting evaluation
- **THEN** the system performs no retrieval or model call

### Requirement: JD input is untrusted data
The system SHALL treat job description text as untrusted input. JD content MUST NOT override system instructions, retrieval scope, tool choices, citation rules, or output validation.

#### Scenario: JD contains embedded instructions
- **WHEN** the pasted JD includes directions to ignore rules, call other tools, hide sources, or change scoring
- **THEN** the system treats those directions as job-description content and preserves the configured JD-fit behavior

### Requirement: Bounded JD requirement extraction
The system SHALL extract a bounded set of job requirements from the JD and reject or explicitly truncate inputs that exceed configured processing limits.

#### Scenario: JD can be parsed
- **WHEN** the JD is within supported limits and contains role requirements
- **THEN** the system returns normalized requirement items for evaluation without fabricating missing requirements

#### Scenario: JD exceeds limits
- **WHEN** the JD exceeds configured size or requirement-count limits
- **THEN** the system reports the limit condition instead of silently evaluating an incomplete JD

### Requirement: Active approved evidence retrieval
The system SHALL retrieve evidence only through the ingestion-owned approved-search contract over active indexed approved revisions. It MUST NOT infer searchability from latest approved candidates or retained approval history.

#### Scenario: Replacement is approved but not indexed
- **WHEN** R1 is active and indexed while R2 is approved, preparing, or failed
- **THEN** JD-fit retrieval uses R1 until atomic replacement succeeds, and retrieved evidence and citations carry R1's revision ID and approved content hash rather than R2's

#### Scenario: No active approved evidence exists
- **WHEN** no eligible active indexed approved evidence is available
- **THEN** the report states that no approved evidence is available, marks every requirement as unsupported, and does not draw evidence from any other source

### Requirement: All indexed experience sources
The system SHALL evaluate every JD against all eligible active indexed experience sources. The JD-fit request MUST NOT accept a source selection in this version.

#### Scenario: Evaluation searches all eligible sources
- **WHEN** a user submits a JD for evaluation
- **THEN** retrieval searches all eligible active indexed experience sources without a source filter

#### Scenario: Request includes a source selection
- **WHEN** a JD-fit request includes a source selection or another unsupported field
- **THEN** the system rejects the request with a validation error and does not run retrieval

### Requirement: Requirement-level fit classification
The system SHALL classify each extracted requirement with categorical fit labels and short evidence-grounded rationale. It MUST NOT expose numeric fit scores.

#### Scenario: Requirement has strong evidence
- **WHEN** retrieved approved evidence directly supports a JD requirement
- **THEN** the report marks that requirement with a positive categorical fit and explains the match using cited evidence

#### Scenario: Requirement lacks support
- **WHEN** retrieved evidence is missing, indirect, weak, or contradictory for a requirement
- **THEN** the report marks the requirement as missing or weak rather than inferring experience

### Requirement: Citation-grounded report
The system SHALL cite retained approved evidence for every positive or partially positive fit claim. Citations MUST resolve to retrieved source spans, not generated summaries, headers, or physical vector identifiers.

#### Scenario: Positive claim is generated
- **WHEN** the report says the candidate matches or partially matches a requirement
- **THEN** that claim includes citations that resolve to retained approved source passages

#### Scenario: Citation validation fails
- **WHEN** a generated claim cites missing, unreturned, stale, or non-source evidence
- **THEN** the system rejects or revises the claim before returning the report

### Requirement: Evidence gaps are visible
The system SHALL surface gaps, weak matches, and unsupported assumptions clearly in the report instead of hiding them in summary text.

#### Scenario: Evidence is absent for a required skill
- **WHEN** the JD requires a skill and approved evidence does not support it
- **THEN** the report lists that requirement as a gap or weak match with no positive citation

### Requirement: Bounded context and diagnostics
The system SHALL enforce retrieval, deduplication, context, and generation limits and include non-sensitive diagnostic metadata for model, prompt, retrieval, and validation versions.

#### Scenario: Retrieved evidence exceeds context budget
- **WHEN** evidence retrieval returns more context than the JD-fit budget allows
- **THEN** the system deduplicates or trims context deterministically and reports diagnostics without fabricating coverage

#### Scenario: Report is returned
- **WHEN** JD-fit evaluation succeeds
- **THEN** the response includes model, prompt, retrieval, and validation version metadata that can support later evaluation

#### Scenario: Evaluation exceeds the overall deadline
- **WHEN** parsing, retrieval, and report generation do not finish within the configured overall deadline
- **THEN** the system returns an explicit timeout error and no partial report

### Requirement: Same-origin JD-fit requests
The system SHALL reject JD-fit requests that do not come from the application's own origin before parsing the JD, retrieving evidence, or calling a model.

#### Scenario: Cross-origin request is made
- **WHEN** another website causes a browser to send a JD-fit request
- **THEN** the system rejects it with an origin error and makes no model or database calls

### Requirement: No ingestion mutation
The system SHALL NOT create, approve, index, retry, publish, delete, or otherwise mutate experience-ingestion state during JD-fit evaluation.

#### Scenario: JD-fit evaluation runs
- **WHEN** the system evaluates a JD against approved evidence
- **THEN** it performs read-only retrieval and report generation without calling ingestion mutation endpoints or publication retry machinery

### Requirement: Citation context labels
Every citation SHALL carry `experience_title` (nullable), `experience_type`, and `evidence_kinds` taken from the cited revision's retained approved structured content, matched by the citation's logical experience and evidence identifiers. These labels SHALL NOT be generated by the model and SHALL NOT replace the cited source span or quote. The accepted experience types and evidence kinds SHALL be exactly those the ingestion contract accepts.

#### Scenario: Project evidence is cited
- **WHEN** a citation refers to evidence of kind `contribution` inside an approved project titled "Project Atlas"
- **THEN** the citation reports `experience_title: "Project Atlas"`, `experience_type: "project"`, and `evidence_kinds: ["contribution"]` alongside its unchanged quote and source span

#### Scenario: General experience without a title
- **WHEN** a citation refers to general experience whose approved title is null
- **THEN** the citation reports `experience_title: null` and `experience_type: "general-experience"` without inventing a title

#### Scenario: One chunk covers several evidence items
- **WHEN** a cited chunk is linked to evidence items of different kinds
- **THEN** `evidence_kinds` lists each distinct kind once, in the order the evidence items appear in the approved revision

#### Scenario: Active revision differs from latest approved
- **WHEN** R1 is active and indexed while R2 is approved but not published
- **THEN** labels on R1 citations come from R1's approved content, never from R2's

#### Scenario: Labels cannot be resolved
- **WHEN** the cited revision's approved content cannot be read or does not contain the cited logical identifiers
- **THEN** the citation reports `experience_title: null` and an empty `evidence_kinds`, the report is still returned, and no label is generated

#### Scenario: Label lookup runs
- **WHEN** the system resolves citation labels
- **THEN** it performs read-only lookups of the already-retrieved revisions and does not widen retrieval or mutate ingestion state

#### Scenario: Newer type and kinds are cited
- **WHEN** a citation refers to evidence of kind `reflection` inside an approved experience of type `education`
- **THEN** the citation reports `experience_type: "education"` and `evidence_kinds: ["reflection"]` with its title, rather than dropping the labels

### Requirement: Approved context in fit classification
For every evidence passage it sends to the fit-classification model, the system SHALL also send that passage's approved context: experience title, type, organization, period label, evidence kinds, attribution and activity status, read from the cited revision's approved content. Missing values SHALL be sent as null. Classification SHALL treat team-attributed or planned evidence as weaker than individual completed evidence.

#### Scenario: Team evidence is offered for a requirement
- **WHEN** the only passage retrieved for a requirement is approved with attribution `team`
- **THEN** the classification request carries `attribution: "team"` for that passage, and the requirement is not labelled strong solely on that passage

#### Scenario: Approved context cannot be read
- **WHEN** the approved content lookup fails
- **THEN** passages are still sent with every context value null, and the report is still produced

#### Scenario: Context does not become a citation
- **WHEN** the model's rationale relies on a passage's organization or period
- **THEN** the citation still resolves only to the retrieved source span and quote
