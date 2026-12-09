# Design: 008-merge-conflict-resolver

## Architecture & Bounded Contexts

- **`changes` Domain**:
  - `ConflictFile.ts` defines `ConflictKind` (`content`, `deleted-by-us`, `deleted-by-them`, `both-deleted`, `binary`), `ConflictResolutionMode` (`content`, `ours`, `theirs`, `delete`), `ConflictBlockChoice`, `ConflictSegment`, and `ConflictFileDetails`.
  - `ConflictParserService` stays 100% pure (zero Node/Electron/React dependencies) and parses 2-way (`<<<<<<<` / `=======` / `>>>>>>>`) and `diff3` (`|||||||`) conflict markers, detects `\r\n` vs `\n`, synthesizes resolved content, validates against remaining markers, and restores line endings.
  - `GetConflictDetailsUseCase` and `ResolveConflictUseCase` validate file paths and unresolved marker guards before delegating to `GitRepositoryPort` and refreshing `WorkspaceSnapshot`.
- **`branches` Application**:
  - `IntegrateBranchUseCase.continueOperation` verifies no `conflicted` files remain in `getWorkingTreeChanges` before calling `gitRepository.continueOperation` and refreshing `WorkspaceSnapshot`.
- **Infrastructure (`GitCliAdapter` & `DemoRepositoryAdapter`)**:
  - `GitCliAdapter` validates repository path containment via `resolveContainedFilePath`, inspects unmerged index stages via `git ls-files -u -z -- <filePath>`, reads `:1:`/`:2:`/`:3:` blobs via `GitCliRunner.runBuffer` using POSIX forward-slash paths, detects NUL-byte binary content, writes UTF-8 resolved content with preserved EOL, and stages (`git add -- <path>`) or deletes (`git rm -f -- <path>`) cleanly.
  - `DemoRepositoryAdapter` simulates a 2-file merge conflict when merging `fix/diff-unicode` into `feature/dag-renderer`, supporting the full inspect -> resolve -> continue/abort cycle in Demo mode.
- **Renderer UI**:
  - `MergeConflictResolverModal` provides a 3-column `Yours / Result / Theirs` view, collapsible `Base` view, block-level `Accept Yours` / `Accept Theirs` / `Accept Both`, bulk `Accept All`, synchronized manual editor, and dedicated modes for `binary` and `delete` conflicts.
