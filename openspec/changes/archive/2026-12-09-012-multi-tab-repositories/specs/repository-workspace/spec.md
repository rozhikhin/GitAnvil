# Specification Delta: Repository Workspace

## MODIFIED Requirements

### Requirement: Open Local Git Repository

The system SHALL validate any user-selected directory path and open it as an active repository tab only if it is a valid Git repository, preserving existing open tabs and persisting both `openTabs` and recent repositories.

#### Scenario: User opens a valid local repository into a tab

- **GIVEN** a local directory containing a valid `.git` repository while another repository tab is already open
- **WHEN** the user requests to open that repository path
- **THEN** the system loads a `WorkspaceSnapshot`, adds or activates the repository tab in `openTabs`, updates the active repository, and records the repository in persistent recent history

#### Scenario: User attempts to open a non-Git directory

- **GIVEN** an existing directory that is not initialized as a Git repository
- **WHEN** the user requests to open that directory
- **THEN** the system returns a typed `NOT_A_GIT_REPOSITORY` `Result` error without crashing or corrupting the active tab or `openTabs`

### Requirement: Linked Worktree & Submodule Workspace Switching

The repository workspace SHALL validate and open both linked Git worktrees (including demo worktree targets such as `demo://gitanvil-wt-release`) and initialized local Git submodules as repository tabs via `openRepository`, preserving previously open tabs while updating the active branch, repository name, and snapshot state.

#### Scenario: Quick-switch to a linked worktree opens or activates its tab

- **GIVEN** a repository with multiple worktrees open in a tab
- **WHEN** `openRepository` is invoked with a linked worktree path
- **THEN** the workbench opens or activates the target worktree's tab with its branch and workspace snapshot while keeping the original repository tab open
