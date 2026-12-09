# Delta Specification: Commit & Changelists

## ADDED Requirements

### Requirement: Shelve Checked Files & Partial Staging Feedback

`CommitPanel` SHALL allow shelving checked working-tree files into a Shelf / Stash entry and SHALL indicate files that contain staged changes with a `Staged` badge.

#### Scenario: Shelve checked files from CommitPanel

- **GIVEN** one or more working-tree files are checked in `CommitPanel`
- **WHEN** the user triggers `Shelve Checked`
- **THEN** the checked files are shelved via `createShelf` and the changelist working tree refreshes cleanly
