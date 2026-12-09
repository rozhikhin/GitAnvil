# Delta Spec: Commit & Changelists

## ADDED Requirements

### Requirement: Preserve Explicit Unchecked Selection & Support Ctrl+Enter and Amend

`CommitPanel` SHALL preserve explicit zero-file selection across changelist mutations, disable `Commit` when no files are checked (unless amending), support `Ctrl+Enter`/`Cmd+Enter` submission, and support `Amend` (pre-filling `HEAD`'s message and allowing message-only amend).

#### Scenario: User unchecks all files and creates a new changelist

- **GIVEN** the user explicitly unchecks all files in the Commit panel (`Commit (0)`)
- **WHEN** the user creates a new custom changelist
- **THEN** previously unchecked files remain unchecked and the `Commit (0)` button stays disabled

#### Scenario: User amends HEAD commit message

- **GIVEN** the Commit message box is empty and `Amend last commit` is toggled on
- **WHEN** the user toggles `Amend last commit`
- **THEN** the textarea pre-fills with the `HEAD` commit message and allows committing even with zero newly checked files
