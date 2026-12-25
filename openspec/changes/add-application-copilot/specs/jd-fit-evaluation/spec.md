# Spec Delta

## ADDED Requirements

### Requirement: Re-evaluation with known requirements
Within the application, a job description SHALL be able to be evaluated again with requirements extracted earlier. The re-evaluation SHALL skip extraction, keep each requirement's identity, text and order, and search, judge, investigate and validate as a first evaluation does. The public fit-check request SHALL NOT accept requirements.

#### Scenario: Evidence was added
- **WHEN** a job description is evaluated again with its earlier requirements after new evidence became searchable
- **THEN** the new report lists the same requirements in the same order, and may cite the new evidence

#### Scenario: Doubtful rating inside a run
- **WHEN** a re-evaluation runs as a step of a saved run and a rating is doubtful
- **THEN** it is investigated with the same limits and trail as in a check started by the user

#### Scenario: Client sends requirements
- **WHEN** a fit-check request includes a list of requirements
- **THEN** it is rejected as an unsupported field
