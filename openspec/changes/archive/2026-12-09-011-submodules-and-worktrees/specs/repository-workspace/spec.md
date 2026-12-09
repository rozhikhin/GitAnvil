# Specification Delta: Repository Workspace

## ADDED Requirements

### Requirement: Linked Worktree & Submodule Workspace Switching

The repository workspace SHALL validate and open both linked Git worktrees (including demo worktree targets such as `demo://gitanvil-wt-release`) and initialized local Git submodules via `openRepository`, updating the active branch, repository name, and snapshot state.

#### Scenario: Quick-switch to a linked worktree in Demo or local Git

- **GIVEN** a repository with multiple worktrees
- **WHEN** `openRepository` is invoked with a linked worktree path
- **THEN** the workbench loads the target worktree's branch and workspace snapshot as the active repository
