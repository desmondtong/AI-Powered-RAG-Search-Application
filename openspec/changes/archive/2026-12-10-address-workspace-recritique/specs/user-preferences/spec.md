## ADDED Requirements

### Requirement: Technical report details setting
The Settings page SHALL offer a "Show technical report details" switch, off by default, saved in this browser. When it is on, Fit Check reports SHALL end with the "Report details" disclosure; when it is off they SHALL NOT show it.

#### Scenario: Default
- **WHEN** a browser that has never changed the setting opens a report
- **THEN** the switch reads off and the report shows no "Report details"

#### Scenario: Switch is turned on
- **WHEN** the user turns the switch on and opens Fit Check
- **THEN** reports end with a collapsed "Report details" disclosure, and the choice survives a reload

#### Scenario: Storage is unavailable
- **WHEN** browser storage cannot be read or written
- **THEN** the switch works for the current page view and reports follow it, with no error shown
