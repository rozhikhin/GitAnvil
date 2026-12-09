# Proposal: 009-interactive-rebase

## Why

Following the 3-Way Merge Conflict Resolver (`008`), users need a visual Interactive Rebase editor directly inside GitAnvil so they can clean up commit history (`pick`, `reword`, `edit`, `squash`, `fixup`, `drop`), reorder commits, and handle `Continue`, `Skip`, and `Abort` pauses safely across Linux and Windows without invoking a terminal editor or exposing shell injection vectors.

## What Changes

- **Shared IPC Contracts**: Add `git:skipOperation`, `git:rebase:getPlan`, and `git:rebase:executeInteractive` channels and Zod schemas (`RebaseActionSchema`, `InteractiveRebasePlanSchema`, `ExecuteInteractiveRebaseRequestSchema`, `SkipOperationRequestSchema`).
- **Pure DDD Core (`branches`)**: Add `InteractiveRebase` domain entities, `InteractiveRebaseService` (plan validation, newline-safe todo serialization, ordered message queue construction), `InteractiveRebaseUseCase`, and `IntegrateBranchUseCase.skipOperation`.
- **Infrastructure Adapters**: Extend `GitCliRunner` with per-invocation `env` overrides, implement safe file-backed `GIT_SEQUENCE_EDITOR` / `GIT_EDITOR` (`ELECTRON_RUN_AS_NODE=1` + temp files, zero user-input shell interpolation) and `--skip` across `GitCliAdapter` and `DemoRepositoryAdapter`.
- **Workbench UI**: Add `InteractiveRebaseModal` (reordering, action selector, inline `reword`/`squash` message editor, live validation) and integrate `Interactive Rebase...` and `Skip` controls into `App`, `GitLogView`, `CommitDetailsPane`, `BranchesPane`, and `CommandPalette`.

## Rollback Plan

Revert the `009-interactive-rebase` merge commit on `main`.
