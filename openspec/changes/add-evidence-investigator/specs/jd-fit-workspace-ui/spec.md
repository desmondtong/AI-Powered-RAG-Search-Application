# Spec Delta

## ADDED Requirements

### Requirement: Investigation trail on a requirement card
A requirement card whose investigation completed SHALL offer a collapsed "Double-checked" disclosure listing, in plain language and in order, what was looked up and how much was found. When the label changed, it SHALL state the first and final labels. It SHALL be operable by keyboard and SHALL NOT use fit or warning colours.

#### Scenario: Label changed
- **WHEN** a requirement first rated Partial is rated Strong after investigation and the user opens "Double-checked"
- **THEN** the lookups are listed in order and the text says the rating changed from Partial to Strong

#### Scenario: Label confirmed
- **WHEN** an investigation completes with the same label
- **THEN** the disclosure lists the lookups and says the rating was confirmed

#### Scenario: Requirement was not investigated
- **WHEN** a requirement was not selected, or its investigation did not complete
- **THEN** its card shows no "Double-checked" disclosure and no error

#### Scenario: Report on a phone
- **WHEN** the disclosure is opened at 390 px with a long search query
- **THEN** the text wraps inside the card and the page does not scroll horizontally

### Requirement: Older recent checks stay readable
Recent checks saved before investigations existed SHALL still open with their original content and SHALL show no investigation disclosure.

#### Scenario: Earlier check is opened
- **WHEN** the user opens a recent check that was stored without investigation data
- **THEN** its job description and report are shown as before, and no JD-fit request is sent
