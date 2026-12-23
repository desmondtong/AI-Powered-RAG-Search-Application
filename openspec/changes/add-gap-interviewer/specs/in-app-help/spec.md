# Spec Delta

## ADDED Requirements

### Requirement: Interview help
While interviews are available, the Fit Check section of Help SHALL explain how to start an interview from a report, the choices at each question, that only the user's own words are saved, that the notes must be reviewed, approved and indexed before a fit check uses them, and how to resume or delete an interview.

#### Scenario: Interviews are available
- **WHEN** the user reads the Fit Check section while interviews are on
- **THEN** it covers starting, "I don't have this", skipping, finishing, checking the notes, the review that follows, resuming and deleting

#### Scenario: Interviews are off
- **WHEN** interviews are off
- **THEN** Help does not mention them
