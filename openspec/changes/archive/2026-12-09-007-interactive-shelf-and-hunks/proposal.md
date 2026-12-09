# Proposal: 007-interactive-shelf-and-hunks

## Why

To complete Phase 2 (Core Git Operations), GitAnvil needs interactive Shelf / Git Stash management (create, apply, pop, drop) and granular hunk/line-level partial staging, unstaging, and reverting directly inside the `DiffViewer` and `CommitPanel`.

## What Changes

- **Shared IPC Contracts**: Add `DiffScopeSchema` (`head` | `unstaged` | `staged`) on `GetFileDiffRequestSchema`, and Zod-validated `shelf:create`, `shelf:apply`, `shelf:drop`, and `diff:applyHunk` IPC contracts.
- **Pure DDD Core (`changes` & `branches`)**: Add `PatchBuilderService` for deterministic hunk and line-level unified patch synthesis, `ManageShelfUseCase`, and `ApplyHunkActionUseCase`.
- **Infrastructure Adapters**: Add `GitCliRunner.runWithStdin` (`spawn`, `shell: false`) and implement stash push/apply/pop/drop, scoped `getFileDiff`, and stdin `git apply` (`--cached`, `--reverse`, `--recount`) in `GitCliAdapter` and `DemoRepositoryAdapter`.
- **Workbench UI**: Add interactive `+ Shelve`, `Apply`, `Pop`, and `Drop` controls in `ShelfPanel`; `Unstaged`/`Staged` scope switching, hunk action buttons, and line-level selection in `DiffViewer`; and `Shelve Checked` + `Staged` badges in `CommitPanel`.

## Rollback Plan

Revert the `007-interactive-shelf-and-hunks` merge commit on `main`.
