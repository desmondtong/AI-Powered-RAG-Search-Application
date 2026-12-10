## MODIFIED Requirements

### Requirement: How it works page
The application SHALL provide a page at `/how-it-works` with the heading "How it works" and a one-sentence introduction, reached from the Help page rather than from a top-bar destination. The browser tab title SHALL contain "How it works" and "JD Fit Check". The page SHALL use the shared page frame, so its heading starts at the same horizontal position as the other pages' headings. The page SHALL be organised as three acts, in this order, each with a heading and a stable anchor:
- "Ingest" (`#ingest`)
- "Index" (`#index`)
- "Retrieve and judge" (`#retrieve`)

#### Scenario: Page is opened
- **WHEN** the user activates the "How the matching works" link on the Help page
- **THEN** `/how-it-works` opens with the heading "How it works", and the three acts appear in order

#### Scenario: An act is linked directly
- **WHEN** the user opens `/how-it-works#retrieve`
- **THEN** the page scrolls to the "Retrieve and judge" act, and its heading is visible below the sticky top bar

#### Scenario: Heading lines up with other pages
- **WHEN** the user moves between Help and `/how-it-works` at 1440 px
- **THEN** both page headings start at the same horizontal position
