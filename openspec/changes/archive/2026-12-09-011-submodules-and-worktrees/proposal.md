# Proposal: 011-submodules-and-worktrees

## Why

Completing Phase 3 (Advanced Git Workflows) requires first-class support for repositories composed of Git submodules and parallel Git worktrees so developers can initialize/update nested dependencies and create, switch between, or safely clean up linked working trees directly inside GitAnvil without dropping to the terminal.

## What Changes

- Add shared IPC channels and Zod schemas for listing/initializing/updating submodules and listing/adding/removing worktrees.
- Add pure DDD entities (`SubmoduleInfo`, `WorktreeInfo`), `GitRepositoryPort` methods, and `ManageSubmodulesUseCase` / `ManageWorktreesUseCase` enforcing path validation, branch/ref safety, and active-worktree guards.
- Implement `GitSubmoduleParser`, `GitWorktreeParser`, `GitErrorClassifier` dirty-worktree support, `GitCliAdapter`, and full `DemoRepositoryAdapter` parity (including demo worktree switching).
- Add a dedicated `Submodules & Worktrees` workbench view in `ToolStripe` (`SubmodulesWorktreesPanel`) plus `CommandPalette` shortcuts.
