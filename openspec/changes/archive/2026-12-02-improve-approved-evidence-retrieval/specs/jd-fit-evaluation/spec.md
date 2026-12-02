## ADDED Requirements

### Requirement: Typed requirement extraction
Each extracted requirement SHALL carry a category (technical skill, responsibility, years of experience, education, or soft skill) and up to five key terms naming exact tools, platforms, methods or credentials stated in the JD. A years-of-experience requirement SHALL also carry the term the years are counted for and the stated minimum. Key terms and years SHALL come only from the JD text.

#### Scenario: Tool requirement is extracted
- **WHEN** the JD asks for "experience orchestrating pipelines with Apache Airflow and dbt"
- **THEN** the requirement is categorized as a technical skill with key terms including "Apache Airflow" and "dbt"

#### Scenario: Years requirement is extracted
- **WHEN** the JD asks for "5+ years of Python"
- **THEN** the requirement is categorized as years of experience with term "Python" and minimum 5

#### Scenario: Requirement names no exact term
- **WHEN** the JD asks for "strong stakeholder communication"
- **THEN** the requirement has no key terms and no years, and evaluation proceeds normally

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
Successful reports SHALL include non-sensitive diagnostics for the retrieval version, facts version, batch count, experiences selected, whole and partial experiences, passages expanded, stale experiences and context characters per batch, with no passage or JD text.

#### Scenario: Report is returned
- **WHEN** JD-fit evaluation succeeds
- **THEN** diagnostics include those counts and versions and contain no passage or JD text

## MODIFIED Requirements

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
