# Spec Delta

## ADDED Requirements

### Requirement: Help explains resume bullets
While tailoring ships enabled, the Fit Check section SHALL explain how to draft bullets from a report, that each comes only from approved files and links to its source, what "Left out" means, how to copy, that bullets stay in this browser, and that the user should read them before use.

#### Scenario: Reader opens the Fit Check section
- **WHEN** the user reads the Fit Check section while tailoring ships enabled
- **THEN** it covers drafting, sources, "Left out", copying and where bullets are kept

#### Scenario: Tailoring ships disabled
- **WHEN** the shipped default leaves tailoring off
- **THEN** Help does not describe it
