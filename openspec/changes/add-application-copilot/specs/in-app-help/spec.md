# Spec Delta

## ADDED Requirements

### Requirement: Copilot help
When the Copilot is on, Help SHALL explain in plain language what a run does, when it asks the user, that only the user approves evidence, that the page must stay open for steps to continue, what is saved and for how long, and how to cancel or delete a run.

#### Scenario: Copilot is on
- **WHEN** the user opens Help while the Copilot is on
- **THEN** a Copilot section appears in the page and its table of contents

#### Scenario: Copilot is off
- **WHEN** the user opens Help while the Copilot is off
- **THEN** no Copilot section is shown
