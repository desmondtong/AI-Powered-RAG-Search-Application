# in-app-help Specification

## Purpose
Defines the Help page as the single home for how-to content about JD Fit Check, organised by feature, so that instructions for current and future features live in one place instead of being scattered across working screens.

## Requirements

### Requirement: Help page
The application SHALL provide a Help page at `/help`, reachable from the "Help" top-bar destination. It SHALL have the heading "Help" and one section per user-facing feature, in this order: "Fit Check", "Experience" and "Settings". Each section SHALL have a heading and a stable anchor (`#fit-check`, `#experience`, `#settings`).

#### Scenario: Help is opened
- **WHEN** the user activates the "Help" top-bar destination
- **THEN** `/help` opens with the heading "Help", the browser tab title contains "Help" and "JD Fit Check", and the three sections appear in order

#### Scenario: A section is linked directly
- **WHEN** the user opens `/help#experience`
- **THEN** the page scrolls to the Experience section, and its heading is visible below the sticky top bar rather than hidden under it

### Requirement: Help table of contents
The Help page SHALL show an "On this page" list that links to every section in the page's order. On wide screens it SHALL stay visible while the sections scroll. On phone widths it SHALL appear once above the first section.

#### Scenario: Wide screen
- **WHEN** the Help page is viewed at 1024 px or wider and the user scrolls through the sections
- **THEN** the "On this page" list stays visible beside the content

#### Scenario: Phone width
- **WHEN** the Help page is viewed at 375 px
- **THEN** the "On this page" list appears above the first section, and nothing scrolls horizontally

#### Scenario: Jump to a section
- **WHEN** the user activates an entry in the "On this page" list
- **THEN** the page moves to that section and the URL hash changes to its anchor

### Requirement: Help section content
- **Fit Check section:** SHALL explain how to paste a job description, evaluate it, read the four fit groups and what each means, filter the report, open a citation in its source file, start a new check, reopen a recent check and copy or print a report.
- **Experience section:** SHALL list the six pipeline stages in order with one sentence each, and SHALL explain uploading a new version of a file.
- **Reviewing a draft section:** SHALL explain attaching a source passage by selecting text or with "Choose passage", what unassigned, "Heading or layout" and excluded blocks mean, the evidence types and "Whose work" values, marking experiences checked, the keyboard shortcuts, and what to do when the parse is wrong.
- **When something goes wrong section:** SHALL explain that PDFs need selectable text, what to do when extraction, parsing or indexing fails, what an empty or no-evidence report means, and how to bring an updated CV in without creating a duplicate.
- **Settings section:** SHALL explain the Auto, Light and Dark appearance options and where to find them, and the technical report details setting.

Help text SHALL describe only behaviour the application has.

#### Scenario: Experience section
- **WHEN** the user reads the Experience section
- **THEN** it lists Upload, Extract, Parse, Review, Approve and Index in that order with exactly one sentence each, then explains "Upload new version"

#### Scenario: Reviewing a draft section
- **WHEN** the user opens `/help#review`, directly or from the approval gate's "How to review" link
- **THEN** the section covers selecting text or using "Choose passage" to attach a source passage, resolving unassigned paragraphs with "Add to …" or "Exclude", what "Heading or layout" and excluded mean, the types and "Whose work" values by their on-screen labels, marking experiences checked and why the gate asks before approving unchecked ones, the arrow-key highlights and the Cmd/Ctrl+S and Cmd/Ctrl+Enter shortcuts, and removing an experience or re-parsing when the parse is wrong

#### Scenario: When something goes wrong section
- **WHEN** the user opens `/help#troubleshooting`
- **THEN** the section covers scanned PDFs without selectable text, retrying a failed stage, continuing interrupted indexing, an empty or no-evidence report, and using "Upload new version" for an updated CV

#### Scenario: Settings section
- **WHEN** the user reads the Settings section
- **THEN** it names the three appearance options, states that Auto follows the operating system and that the choice is saved in this browser, says the choice is in the account menu and on Settings, and explains the technical report details switch

#### Scenario: Fit Check section
- **WHEN** the user reads the Fit Check section
- **THEN** it covers entering a job description, the verdict and the four fit groups (Strong, Partial, Weak, Not in your files yet) with their meanings, filtering by the requirement bar, opening a citation and returning to the report, "New check", the "Recent" menu, and copying or printing a report

### Requirement: Help is a plain reading page
The Help page SHALL make no API request and SHALL render fully without experience data. It SHALL use the same Porcelain & Cobalt tokens and themes as every other screen.

#### Scenario: Help with the API unavailable
- **WHEN** the experience API is unreachable and the user opens `/help`
- **THEN** the full Help content renders, and only the top-bar pill reflects the unavailable count

#### Scenario: Help in either theme
- **WHEN** the Help page is viewed in the light and in the dark theme
- **THEN** headings, body text, links and the "On this page" list are legible in both
