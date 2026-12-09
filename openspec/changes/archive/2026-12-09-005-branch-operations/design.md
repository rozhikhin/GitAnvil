# Design: 005-branch-operations

## Key Decisions

1. **Typed Domain Errors for Git Conditions**: Rather than exposing raw CLI strings, `GitErrorClassifier` maps deterministic `LC_ALL=C` Git outputs (`stdout` + `stderr`) to `DIRTY_WORKING_TREE`, `CONFLICT_ERROR` (with extracted conflicted file paths in `details`), `BRANCH_NOT_MERGED`, or `GIT_COMMAND_ERROR`.
2. **Combined `stderr` + `stdout` in `GitCliRunner`**: `git merge` and `git cherry-pick` emit `CONFLICT (...)` diagnostics to `stdout`. Combining non-empty `stderr` and `stdout` in `GitCliRunner.mapExecError` preserves conflict details across Linux and Windows.
3. **Cross-Platform Active Operation Detection**: `GitCliAdapter.getRepositoryInfo` runs `git rev-parse --git-path MERGE_HEAD --git-path rebase-merge --git-path rebase-apply --git-path CHERRY_PICK_HEAD` and resolves each path relative to `repoPath`, cleanly supporting standard repos, worktrees, and Windows paths.
4. **Non-Interactive Git Execution**: `GitCliRunner` sets `GIT_EDITOR: 'true'` alongside `GIT_TERMINAL_PROMPT: '0'` and `LC_ALL: 'C'`, and `GitCliAdapter` passes `--no-edit` to `git merge` so automated or GUI-triggered merges never hang waiting for a terminal editor.
5. **Remote Tracking Checkout**: When checking out a remote branch (e.g. `origin/feature/x`), `GitCliAdapter` checks if the local counterpart already exists; if so, it checks out the existing local branch, otherwise it runs `git checkout --track <remoteBranch>`.
6. **Consistent UI & Store Semantics**: Single-clicking a branch in `BranchesPane` continues to filter the Git Log; branch actions live in a dedicated action button / context menu (`⋯` and right-click), `CreateBranchDialog`, `DeleteBranchDialog` (with inline `-D` escalation on `BRANCH_NOT_MERGED`), `CommitDetailsPane`, `CommandPalette`, and an active-operation banner in `App`.
