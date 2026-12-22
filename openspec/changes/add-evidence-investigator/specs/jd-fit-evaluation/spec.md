# Spec Delta

## MODIFIED Requirements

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

### Requirement: Retrieval and batch diagnostics
Successful reports SHALL include non-sensitive diagnostics for the retrieval version, facts version, batch count, experiences selected, whole and partial experiences, passages expanded, stale experiences and context characters per batch, with no passage or JD text. They SHALL also include whether investigation was enabled, its prompt version, and counts of requirements investigated, skipped by the cap, kept at first pass, raised and lowered, and of investigation model calls, tool calls and rejected submissions.

#### Scenario: Report is returned
- **WHEN** JD-fit evaluation succeeds
- **THEN** diagnostics include those counts and versions and contain no passage or JD text

#### Scenario: Investigation was disabled
- **WHEN** a report is produced with investigation disabled
- **THEN** diagnostics state that it was disabled and every investigation count is zero
