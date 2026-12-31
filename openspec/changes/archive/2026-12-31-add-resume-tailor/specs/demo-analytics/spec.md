# Spec Delta

## ADDED Requirements

### Requirement: Tailoring runs per visit
Each visit record SHALL count the tailoring runs started in its workspace, apart from fit checks. Refused runs SHALL count as quota or cap refusals and not as runs, and server errors in tailoring requests SHALL count as errors. Visits recorded before this count existed SHALL show zero.

#### Scenario: Visitor drafts bullets
- **WHEN** a visitor runs one fit check and then drafts bullets once
- **THEN** the visit shows 1 fit check and 1 tailoring run

#### Scenario: Run is refused
- **WHEN** a visitor's tailoring request is refused by the workspace limit
- **THEN** the quota refusal count increases and the tailoring count does not
