# Specification: Submodules & Worktrees

## ADDED Requirements

### Requirement: Submodule Status, Init, and Update

The system SHALL inspect repository submodules via `git submodule status` enriched with `.gitmodules` configuration, and execute `git submodule init [-- <path>]` and `git submodule update [--init] [--recursive] [-- <path>]` while enforcing relative repository path containment and zero shell interpolation.

#### Scenario: Initialize and update an uninitialized submodule

- **GIVEN** a superproject with an uninitialized submodule path
- **WHEN** `listSubmodules` is followed by `updateSubmodule` with `init: true`
- **THEN** the initial state is `"uninitialized"` and after update the submodule transitions to `"clean"` with its configured URL and commit SHA

### Requirement: Worktree List, Add, Remove, and Quick Switch

The system SHALL parse `git worktree list --porcelain` across Linux and Windows path formats (`isMain`, `isCurrent`, `isDetached`, `isBare`, `isLocked`, `isPrunable`), create linked worktrees via `git worktree add` (existing branch, new `-b` branch, or `--detach`), remove non-current linked worktrees via `git worktree remove [--force]` classifying dirty worktrees as `DIRTY_WORKING_TREE`, and switch the active workbench repository to any non-bare worktree.

#### Scenario: Add, switch to, and remove a linked worktree

- **GIVEN** an active Git repository with a main worktree
- **WHEN** a linked worktree is created on a new branch, switched to, dirtied, and removed
- **THEN** `isCurrent` reflects the active worktree, unforced removal of the dirty worktree returns `DIRTY_WORKING_TREE`, and forced removal succeeds cleanly

### Requirement: Submodules & Worktrees Workbench Panel

The workbench `ToolStripe` SHALL expose a `Submodules & Worktrees` tool view rendering `SubmodulesWorktreesPanel` with submodule actions (`Init All`, `Update (--init --recursive)`, per-item `Init`, `Update`, `Open`), worktree actions (`Switch`, `Remove`, dirty `Force Remove (--force)` escalation, inline `+ Add Worktree`), `CommandPalette` shortcuts, and full `DemoRepositoryAdapter` parity.

#### Scenario: User manages submodules and worktrees in the workbench UI

- **GIVEN** the user opens the `Submodules & Worktrees` tool window
- **WHEN** the user initializes a submodule or adds/switches/removes a worktree
- **THEN** the panel updates submodule states and worktree badges immediately and switches the active repository on `Switch` or `Open`
