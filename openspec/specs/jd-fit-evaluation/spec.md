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
The system SHALL evaluate every JD against all eligible active indexed experience sources in the requester's workspace, and no others. The JD-fit request MUST NOT accept a source selection or a workspace selection in this version.

#### Scenario: Evaluation searches all eligible sources
- **WHEN** a user submits a JD for evaluation
- **THEN** retrieval searches all eligible active indexed experience sources in the requester's workspace without a source filter

#### Scenario: Other workspaces are not searched
- **WHEN** a demo visitor submits a JD while other workspaces hold matching indexed evidence
- **THEN** the report cites only passages from the visitor's own workspace

#### Scenario: Request includes a source selection
- **WHEN** a JD-fit request includes a source selection, a workspace id or another unsupported field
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
For every evidence passage it sends to the fit-classification model, the system SHALL also send that passage's approved context: experience title, type, organization, role, period label and technologies once per experience, and evidence kinds, attribution, activity status and skills per passage, read from the cited revision's approved content. Missing values SHALL be sent as null. Classification SHALL treat team-attributed or planned evidence as weaker than individual completed evidence.

#### Scenario: Team evidence is offered for a requirement
- **WHEN** the only passage retrieved for a requirement is approved with attribution `team`
- **THEN** the classification request carries `attribution: "team"` for that passage, and the requirement is not labelled strong solely on that passage

#### Scenario: Approved context cannot be read
- **WHEN** the approved content lookup fails
- **THEN** passages are still sent with every context value null, and the report is still produced

#### Scenario: Context does not become a citation
- **WHEN** the model's rationale relies on a passage's organization or period
- **THEN** the citation still resolves only to the retrieved source span and quote

#### Scenario: Several passages share an experience
- **WHEN** three passages of one experience are sent
- **THEN** the experience's context appears once and each passage carries its own kinds, attribution, activity status and skills

### Requirement: Typed requirement extraction
Each extracted requirement SHALL carry a category (technical skill, responsibility, years of experience, education, or soft skill) and up to five key terms naming exact tools, platforms, methods or credentials stated in the JD. A years-of-experience requirement SHALL also carry the term the years are counted for and the stated minimum. Key terms and years SHALL come only from the JD text. Each requirement SHALL also state whether it has linked conditions.

#### Scenario: Tool requirement is extracted
- **WHEN** the JD asks for "experience orchestrating pipelines with Apache Airflow and dbt"
- **THEN** the requirement is categorized as a technical skill with key terms including "Apache Airflow" and "dbt"

#### Scenario: Years requirement is extracted
- **WHEN** the JD asks for "5+ years of Python"
- **THEN** the requirement is categorized as years of experience with term "Python" and minimum 5

#### Scenario: Requirement names no exact term
- **WHEN** the JD asks for "strong stakeholder communication"
- **THEN** the requirement has no key terms and no years, and evaluation proceeds normally

#### Scenario: Conditions must hold together
- **WHEN** the JD asks for someone who "led a migration and ran on-call for the same system", "shipped payments at three or more companies", or "used Kafka in your most recent role"
- **THEN** the requirement is marked as having linked conditions

#### Scenario: Plain list of skills
- **WHEN** the JD asks for "Python and SQL"
- **THEN** the requirement is not marked as having linked conditions

### Requirement: Hybrid requirement search
Retrieval for each requirement SHALL combine keyword matching on the requirement's key terms with semantic search on its retrieval query over the same eligible approved passages, and rank passages by fusing the two rankings.

#### Scenario: Exact tool name is missed by semantic search
- **WHEN** a passage names "Terraform" verbatim but ranks low semantically for a requirement with key term "Terraform"
- **THEN** the passage is ranked by the fused ranking and can be selected for the requirement

#### Scenario: Requirement has no key terms
- **WHEN** a requirement has no key terms
- **THEN** retrieval uses semantic ranking only

### Requirement: Experience-level evidence context
Retrieval SHALL group each requirement's ranked passages by experience, select a configured number of the best-ranked experiences, and send each selected experience whole: its approved context once and every active passage as a citable handle. Context SHALL be packed deterministically so each requirement keeps its best experience before any requirement keeps more.

#### Scenario: One passage of an experience matches
- **WHEN** only one passage of an approved project ranks for a requirement
- **THEN** the classification request includes every active passage of that project, each with its own handle

#### Scenario: Experience does not fit the remaining budget
- **WHEN** a selected experience is larger than the remaining context budget
- **THEN** only its ranked passages are sent, the experience is marked partial, and diagnostics count it

#### Scenario: Selected experience is no longer active
- **WHEN** a selected experience's revision is replaced before its passages are read
- **THEN** no passages of the replaced revision are sent, and diagnostics count the stale experience

### Requirement: Matched passages listed per requirement
The classification request SHALL list, for each requirement, only the handles of its facts' backing passages and of the passages search matched to it. Passages added by expansion SHALL be citable by any requirement in the batch but not listed as matched.

#### Scenario: Expanded passages are not listed as matched
- **WHEN** one passage of a selected experience matches a requirement and the experience is expanded to five passages
- **THEN** the requirement lists only the matched passage's handle, and the other four are sent as citable evidence without being listed for it

### Requirement: Computed facts for years and education requirements
For years-of-experience requirements the system SHALL compute, from active approved records, the merged duration of experiences whose technologies or evidence skills include the term, and for education requirements it SHALL list approved education experiences. Facts SHALL be sent with the handles of the passages they derive from and SHALL NOT be citable themselves.

#### Scenario: Overlapping periods are merged
- **WHEN** two experiences using "Python" span Jan 2019 to Dec 2021 and Jun 2021 to Dec 2023
- **THEN** the fact reports 5.0 years, not 5.6, and lists the passages that name Python

#### Scenario: A period is imprecise
- **WHEN** a matching experience's period has precision label or unknown, or cannot be parsed
- **THEN** that experience is excluded from the total and counted as unknown in the fact

#### Scenario: Ongoing experience
- **WHEN** a matching experience ends "Present"
- **THEN** its period counts up to the evaluation date

#### Scenario: Total is below the stated minimum
- **WHEN** the computed total is below the requirement's minimum
- **THEN** the requirement is not labelled strong

#### Scenario: Degree is required
- **WHEN** a requirement is categorized as education and an approved education experience exists
- **THEN** the classification request carries that experience's passages and an education fact listing their handles

### Requirement: Batched fit classification
Requirements SHALL be classified in batches of a configured size, run concurrently within the overall deadline. A passage SHALL keep one handle across all batches of a report. If any batch fails, the evaluation SHALL fail with that batch's error and return no partial report.

#### Scenario: JD with 25 requirements
- **WHEN** a JD yields 25 requirements and the batch size is 10
- **THEN** three batches are classified and the report contains all 25 assessments in JD order

#### Scenario: Same passage serves two batches
- **WHEN** one passage is selected for requirements in two batches
- **THEN** both batches cite it with the same handle and the report lists it once

#### Scenario: One batch fails validation after repair
- **WHEN** one batch's output is still invalid after its repair attempt
- **THEN** the evaluation returns that batch's error and no report

### Requirement: Retrieval and batch diagnostics
Successful reports SHALL include non-sensitive diagnostics for the retrieval version, facts version, batch count, experiences selected, whole and partial experiences, passages expanded, stale experiences and context characters per batch, with no passage or JD text. They SHALL also include whether investigation was enabled, its prompt version, and counts of requirements investigated, skipped by the cap, kept at first pass, raised and lowered, and of investigation model calls, tool calls and rejected submissions.

#### Scenario: Report is returned
- **WHEN** JD-fit evaluation succeeds
- **THEN** diagnostics include those counts and versions and contain no passage or JD text

#### Scenario: Investigation was disabled
- **WHEN** a report is produced with investigation disabled
- **THEN** diagnostics state that it was disabled and every investigation count is zero
