# Spec Delta

## ADDED Requirements

### Requirement: Copilot route scenarios
The system SHALL provide versioned synthetic scenarios, each with fit reports, scripted user answers and helper results, and one or more accepted routes. A route SHALL include which requirements must and must not be offered for interview. Some scenarios SHALL be held out from tuning.

#### Scenario: Scenario is malformed
- **WHEN** a scenario has no accepted route or names an unknown requirement
- **THEN** the evaluation fails before any model call

### Requirement: Route evaluation
The evaluation SHALL run each scenario through the real run logic with scripted helpers and in-memory storage, and report the share of wrong routes, split into needless interviews, missed interviews, wrong gaps, wrong stops and missed stops. It SHALL support repeats, saved runs and comparison like other evaluations.

#### Scenario: Agent stops too early
- **WHEN** a scenario accepts only routes that reach bullets and the supervisor recommends stopping
- **THEN** the route is counted as wrong, as a wrong stop

#### Scenario: Supervisor fell back to the rule
- **WHEN** a step in an agent run was chosen by the fallback rule
- **THEN** the report counts the fallback and names the scenario

#### Scenario: Offline run
- **WHEN** the route evaluation runs with a scripted supervisor
- **THEN** it needs no network, keys or database, and gives identical results for identical inputs

### Requirement: Route baselines
The same scenarios SHALL be runnable with a fixed sequence, which offers an interview for any gap and always writes bullets, and with the fallback rule, so that the supervisor's results can be compared with both.

#### Scenario: Comparison
- **WHEN** the three configurations have run on the same scenario version
- **THEN** the comparison shows wrong routes, model calls and tokens for each, side by side
