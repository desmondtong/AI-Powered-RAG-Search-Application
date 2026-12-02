# Spec Delta

## MODIFIED Requirements

### Requirement: Top-bar navigation
The top bar SHALL offer exactly four destinations, in order: "Fit Check" (`/`), "Experience" (`/experience`), "How it works" (`/how-it-works`) and "Help" (`/help`). It SHALL mark the current one. It SHALL show a status pill with the number of experience files that currently have an active indexed revision, worded without restating that indexed files are searchable. The account menu SHALL sit after the pill at the right end.

#### Scenario: Some files are indexed
- **WHEN** two experience sources have an active indexed revision
- **THEN** the status pill reads "2 files indexed"

#### Scenario: Nothing is indexed
- **WHEN** no experience source has an active indexed revision
- **THEN** the status pill reads "No files indexed"

#### Scenario: The count cannot be loaded
- **WHEN** the source list request fails
- **THEN** the status pill is omitted or neutral, the rest of the page still works, and no error is presented as a zero count

#### Scenario: A file page is open
- **WHEN** the user is on `/experience/[id]`
- **THEN** the "Experience" destination is marked current

#### Scenario: How it works is open
- **WHEN** the user is on `/how-it-works`
- **THEN** the "How it works" destination is marked current

#### Scenario: Help is open
- **WHEN** the user is on `/help`
- **THEN** the "Help" destination is marked current

#### Scenario: Settings is open
- **WHEN** the user is on `/settings`
- **THEN** no destination is marked current

### Requirement: Top bar at phone width
At widths below 640 px the top bar SHALL fit the wordmark mark, all four destinations, the status pill and the avatar on one row without horizontal scrolling at 375 px. To fit:
- the pill SHALL shrink to its status dot and the number, keeping the full wording for assistive technology;
- the "How it works" destination SHALL show a compact visible form, keeping "How it works" as its accessible name.

#### Scenario: Phone width with files indexed
- **WHEN** the top bar is shown at 375 px with three files indexed
- **THEN** Fit Check, Experience, the compact "How it works" destination, Help, a pill reading "3" with its dot, and the avatar are all visible on one row
- **AND** the page has no horizontal scroll
- **AND** the pill's accessible text is "3 files indexed" and the compact destination's accessible name is "How it works"

#### Scenario: Wide screen
- **WHEN** the top bar is shown at 640 px or wider
- **THEN** the product name, the pill's full wording and the full "How it works" label are visible
