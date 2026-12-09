# Proposal: 005-branch-operations

## Why

Phase 1 delivered read-only branch inspection, commit history visualization, changelist management, and commit creation. To move into Phase 2 (Core Git Operations), GitAnvil needs full local branch and commit integration workflows: switching branches or commits, creating and safely deleting branches, merging, rebasing, cherry-picking, and safely aborting in-progress operations with clear domain error reporting.

## What Changes

- **Shared Error Codes & IPC Contracts**: Add `DIRTY_WORKING_TREE` and `BRANCH_NOT_MERGED` error codes, `ActiveGitOperation` (`merge` | `rebase` | `cherry-pick`) on `RepositoryInfo`, and Zod-validated IPC contracts for `checkout`, `createBranch`, `deleteBranch`, `mergeBranch`, `rebaseBranch`, `cherryPickCommit`, and `abortOperation`.
- **Pure DDD Core (`branches` & `repository`)**: Strengthen `BranchRef` ref validation (trailing dot, control characters, leading hyphen guard), extend `GitRepositoryPort`, and add `CheckoutUseCase`, `CreateBranchUseCase`, `DeleteBranchUseCase`, and `IntegrateBranchUseCase`.
- **Infrastructure Adapters**: Add `GitErrorClassifier` and combine `stderr`/`stdout` in `GitCliRunner` so conflict and dirty working tree outputs are accurately mapped; implement all 7 operations + `activeOperation` detection in `GitCliAdapter` (via `execFile`, `shell: false`, Linux/Windows safe) and `DemoRepositoryAdapter`.
- **Workbench UI**: Add accessible `BranchDialog` (Create Branch & Delete/Force-Delete confirmation), branch context/action menus in `BranchesPane`, commit actions in `CommitDetailsPane` & `GitLogView`, Git branch commands in `CommandPalette`, and an in-progress operation banner with `Abort` in `App`.

## Rollback Plan

Revert the `005-branch-operations` merge commit on `main`.
