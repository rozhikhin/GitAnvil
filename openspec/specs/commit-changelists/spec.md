# Specification: Commit & Changelists

## Requirements

### Requirement: Changelists Management

The system SHALL organize uncommitted working tree changes into named Changelists, always guaranteeing the existence of `Default Changelist` (`id: "default"`).

#### Scenario: Reconcile working tree into Default Changelist

- **GIVEN** a repository with modified, added, or untracked files not yet assigned to a custom changelist
- **WHEN** the workspace snapshot is computed
- **THEN** unassigned files are placed into `Default Changelist` and stale paths no longer in the working tree are pruned

#### Scenario: Create custom changelist and move file

- **GIVEN** an active workspace containing `Default Changelist` with at least one file
- **WHEN** the user creates a new changelist named `Refactor DAG` and moves a file into it
- **THEN** the file appears exclusively in `Refactor DAG` and disappears from `Default Changelist`

### Requirement: Commit Creation & Validation

The system SHALL validate that at least one file is selected and the commit message subject is non-empty before creating a commit.

#### Scenario: Attempt commit with empty message

- **GIVEN** one or more files are checked in the Commit panel
- **WHEN** the user submits a commit with a blank message
- **THEN** the domain rejects the request with `VALIDATION_ERROR` and preserves the working tree state

#### Scenario: Valid commit creation

- **GIVEN** at least one checked file and a non-empty commit message
- **WHEN** the user clicks Commit
- **THEN** the changes are committed (in the real Git repository or Demo state) and the workspace snapshot refreshes to show the new commit on `HEAD`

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

### Requirement: Shelve Checked Files & Partial Staging Feedback

`CommitPanel` SHALL allow shelving checked working-tree files into a Shelf / Stash entry and SHALL indicate files that contain staged changes with a `Staged` badge.

#### Scenario: Shelve checked files from CommitPanel

- **GIVEN** one or more working-tree files are checked in `CommitPanel`
- **WHEN** the user triggers `Shelve Checked`
- **THEN** the checked files are shelved via `createShelf` and the changelist working tree refreshes cleanly
