# Spec Delta

## ADDED Requirements

### Requirement: Copilot quota
The demo service SHALL limit supervisor choices per demo workspace and count each toward the global daily cap, before its model call. Fit checks, interviews and bullet writing inside a run SHALL use their own quotas. A refusal SHALL keep the run's finished results.

#### Scenario: Fit check inside a run
- **WHEN** a visitor's run checks the fit twice
- **THEN** two fit checks are counted against the visitor's fit-check quota

#### Scenario: Quota runs out during a run
- **WHEN** the visitor's fit-check quota is used up before the second check
- **THEN** no model is called for it, and the run says which limit was reached and lets the visitor finish with the results so far

#### Scenario: Visitor alters their own run record
- **WHEN** a visitor changes the counters in their own run directly in the database
- **THEN** the demo quotas still refuse model calls beyond their limits
