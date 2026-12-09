# Proposal: 008-merge-conflict-resolver

## Why

Phase 3 (Advanced Git Workflows) begins with resolving merge, rebase, and cherry-pick conflicts directly inside GitAnvil without dropping down to a terminal. Users need a clear 3-way conflict resolver (`Yours / Result / Theirs` plus Base stage `:1:`) with block-level actions, manual result editing, binary and modify/delete handling, and seamless `Continue` / `Abort` flows.

## What Changes

- **Shared IPC Contracts**: Add `git:conflict:getDetails`, `git:conflict:resolve`, and `git:continueOperation` channels and Zod schemas (`ConflictFileDetailsSchema`, `ConflictSegmentSchema`, `ResolveConflictRequestSchema`, `ContinueOperationRequestSchema`).
- **Pure DDD Core (`changes` & `branches`)**: Add `ConflictFile` domain types, `ConflictParserService` (2-way & `diff3` marker parsing, EOL detection/restoration, block synthesis, unresolved marker guard), `GetConflictDetailsUseCase`, `ResolveConflictUseCase`, and `IntegrateBranchUseCase.continueOperation`.
- **Infrastructure Adapters**: Add `GitCliRunner.runBuffer` for safe NUL-byte binary stage inspection and implement `:1:`/`:2:`/`:3:` stage reading, conflict resolution (`git add`/`git rm`/`git checkout --ours|--theirs`), and `--continue` across `GitCliAdapter` and `DemoRepositoryAdapter`.
- **Workbench UI**: Add `MergeConflictResolverModal` (`Yours / Result / Theirs`, optional `Base`, block actions, manual editor, binary/delete modes) and integrate `Resolve Conflicts`, `Resolve...`, and `Continue` actions across `App`, `CommitPanel`, and `CommandPalette`.

## Rollback Plan

Revert the `008-merge-conflict-resolver` merge commit on `main`.
