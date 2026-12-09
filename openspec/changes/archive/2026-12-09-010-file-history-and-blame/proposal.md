# Proposal: 010-file-history-and-blame

## Why

As Step 3 of Phase 3 (Advanced Git Workflows), users need to inspect the complete commit history of any individual file (following renames via `git log --follow`), compare diffs across revisions, and annotate files line-by-line via Git Blame (`git blame --porcelain`) with instant jump-to-commit navigation back into `GitLogView`.

## What Changes

- **Shared IPC Contracts**: Add `git:getFileHistory` and `git:getFileBlame` channels and Zod schemas (`FileHistoryEntrySchema`, `FileHistoryResultSchema`, `BlameLineSchema`, `FileBlameResultSchema`).
- **Pure DDD Core (`history`)**: Add `FileHistory` and `FileBlame` domain entities, `GetFileHistoryUseCase`, and `GetFileBlameUseCase` with path/limit/hash validation.
- **Parsers & Infrastructure Adapters**: Add `GitFileHistoryParser` (`--follow --name-status` with rename `pathAtCommit`/`previousPath` tracking) and `GitBlameParser` (`--porcelain` cached SHA metadata and uncommitted zero-SHA lines) across `GitCliAdapter` and `DemoRepositoryAdapter`.
- **Workbench UI**: Add `FileHistoryBlameModal` (`File History` revision list + `DiffViewer`, and `Annotate (Blame)` grouped gutter with click-to-jump to `GitLogView`) plus triggers in `DiffViewer`, `CommitDetailsPane`, `CommitPanel`, and `CommandPalette`.

## Rollback Plan

Revert the `010-file-history-and-blame` merge commit on `main`.
