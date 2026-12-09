# Delta Spec: Commit & Changelists

## ADDED Requirements

### Requirement: Delete Custom Changelist

The system SHALL allow deleting any non-default custom changelist, automatically reassigning its files back into `Default Changelist` (`id: "default"`), while preventing deletion of `Default Changelist`.

#### Scenario: Delete custom changelist via IPC and UI

- **GIVEN** an active repository containing `Default Changelist` and a custom changelist `Refactor DAG` holding one file
- **WHEN** the user clicks the delete button for `Refactor DAG`
- **THEN** `Refactor DAG` is removed, its file moves back to `Default Changelist`, and the updated state persists

### Requirement: Changelist Group Selection

The Commit panel SHALL provide a group checkbox on each changelist header to check or uncheck all files belonging to that changelist in a single action.

#### Scenario: Toggle all files in a changelist

- **GIVEN** a changelist containing multiple uncommitted files
- **WHEN** the user toggles the changelist header checkbox
- **THEN** all files in that changelist are simultaneously checked or unchecked for commit
