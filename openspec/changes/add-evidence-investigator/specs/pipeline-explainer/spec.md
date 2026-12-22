# Spec Delta

## ADDED Requirements

### Requirement: Investigation explanation
While investigation is enabled by default, the "Retrieve and judge" act SHALL explain in prose which requirements are investigated, what the agent can look up, that it can lower as well as raise a label, and that the same citation validation applies. Limits it states SHALL equal the configured defaults, checked by a test.

#### Scenario: Reader reaches the judging section
- **WHEN** the reader finishes the validation figure
- **THEN** a section explains the investigation of doubtful requirements and its limits

#### Scenario: Limit changes
- **WHEN** a developer changes the default number of model turns without updating the page
- **THEN** the explainer test suite fails

#### Scenario: Investigation is off by default
- **WHEN** the shipped default leaves investigation disabled
- **THEN** the page does not describe investigation as part of the pipeline
