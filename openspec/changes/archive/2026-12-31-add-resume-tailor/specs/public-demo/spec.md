# Spec Delta

## ADDED Requirements

### Requirement: Resume tailoring limit in the demo
The demo service SHALL limit each demo workspace's number of tailoring runs, separately from fit checks. Each run SHALL also count once towards the global daily cap. A run over either limit SHALL be refused before any model call, saying which limit was reached. The owner service SHALL NOT be limited.

#### Scenario: Tailoring limit reached
- **WHEN** a visitor who has used all tailoring runs asks for bullets
- **THEN** the request is refused naming that limit, no model is called, and fit checks still work

#### Scenario: Nothing to tailor
- **WHEN** a visitor's request has no usable evidence
- **THEN** no run is used

#### Scenario: Daily cap reached
- **WHEN** the global daily cap has been reached and a visitor asks for bullets
- **THEN** the request is refused with the message that the demo is at capacity for today
