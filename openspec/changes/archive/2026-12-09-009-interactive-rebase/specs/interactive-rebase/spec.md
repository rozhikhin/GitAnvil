# Specification: Interactive Rebase

## ADDED Requirements

### Requirement: Interactive Rebase Plan Inspection & Domain Validation

The system SHALL load commits in `baseCommit..HEAD` (or root-to-`HEAD` when `baseCommit` is `null`) in oldest-first replay order with default `pick` actions, and SHALL validate rebase plans before execution by rejecting empty plans, leading `squash`/`fixup` entries before any kept commit, blank `reword` messages, and invalid commit hashes.

#### Scenario: Reject invalid rebase plan before invoking Git

- **GIVEN** an interactive rebase plan whose first non-`drop` entry uses `squash` or `fixup`, or whose `reword` entry has an empty message
- **WHEN** `InteractiveRebaseUseCase.execute` validates the plan
- **THEN** the system returns `VALIDATION_ERROR` without invoking Git

### Requirement: Safe Cross-Platform Interactive Rebase Execution

The system SHALL execute `pick`, `reword`, `edit`, `squash`, `fixup`, `drop`, and commit reordering across Linux and Windows using `execFile` (`shell: false`, `windowsHide: true`) and file-backed `GIT_SEQUENCE_EDITOR` / `GIT_EDITOR` helper scripts without interpolating user commit messages or subjects into shell commands.

#### Scenario: Reorder, reword with special characters, squash, fixup, and drop

- **GIVEN** a branch with multiple commits above a base commit
- **WHEN** the user reorders commits, sets a `reword` message containing quotes and `$(...)`, squashes one commit, fixups another, and drops a commit
- **THEN** Git completes the interactive rebase safely and preserves the exact `reword` message verbatim

### Requirement: Rebase Pause, Continue, Skip & Abort

The system SHALL surface `edit` pauses and rebase conflicts via `RepositoryInfo.activeOperation: "rebase"` and SHALL support continuing (`--continue`), skipping (`rebase --skip` / `cherry-pick --skip`), and aborting (`--abort`) the in-progress operation while refreshing the workspace snapshot.

#### Scenario: Skip conflicting commit during rebase

- **GIVEN** an interactive rebase paused on a conflicting commit
- **WHEN** the user executes `skipOperation("rebase")`
- **THEN** Git skips that commit, completes remaining steps or surfaces subsequent conflicts, and updates `WorkspaceSnapshot`

### Requirement: Visual Interactive Rebase Editor UI

`InteractiveRebaseModal` SHALL allow reordering commits (Move Up / Move Down), selecting actions (`pick`, `reword`, `edit`, `squash`, `fixup`, `drop`), editing `reword`/`squash` commit messages inline with live validation, and launching interactive rebase from `GitLogView`, `CommitDetailsPane`, `BranchesPane`, and `CommandPalette`.

#### Scenario: Edit rebase plan in InteractiveRebaseModal and submit

- **GIVEN** `InteractiveRebaseModal` is open with two commits
- **WHEN** the user reorders the commits, selects `reword`, enters a new message, and clicks `Start Interactive Rebase`
- **THEN** `executeInteractiveRebase` is invoked with the updated order, actions, and message
