# Proposal: 003-phase1-completion

## Why

Before advancing to Phase 2 (Core Git Operations), Phase 1 (Walking Skeleton) needs 100% alignment with every canonical OpenSpec requirement, complete TDD coverage across all core use cases, the Electron composition root, and all UI panels, plus formal project documentation, progress tracking, and OpenSpec archiving.

## What Changes

- **Branches & Demo Filtering**: Add dedicated `HEAD` entry at the top of `BranchesPane` and replace heuristic Demo branch filtering with true parent-pointer ancestor traversal (`collectReachableHashes`).
- **Git Log & Details**: Display full commit SHA + ref badges in `CommitDetailsPane`, sticky column headers (`Commit`, `Author`, `Date`, `Hash`), and `ArrowUp` / `ArrowDown` keyboard navigation in `GitLogView`.
- **Commit & Changelists**: Add custom changelist deletion (`changelist:delete` IPC, `ManageChangelistUseCase.deleteChangelist`, UI trash button) and per-changelist group check/uncheck toggles in `CommitPanel`.
- **TDD Coverage**: Add unit/integration tests for `GetCommitLogUseCase`, `GetFileDiffUseCase`, `ManageChangelistUseCase`, `createAppContainer`, `BranchesPane`, `ShelfPanel`, and `CommandPalette`.
- **Documentation & OpenSpec Archive**: Author `docs/ARCHITECTURE.md`, `docs/PROGRESS.md`, `CHANGELOG.md`, enhance `scripts/validate-openspec.mjs` to validate archived changes, and archive all 3 Phase 1 OpenSpec changes (`001`, `002`, `003`).

## Rollback Plan

Revert the Phase 1 completion commit on `main`. All changes preserve existing IPC contracts and workspace JSON compatibility.
