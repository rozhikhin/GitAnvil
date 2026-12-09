# Design: 011-submodules-and-worktrees

## Architecture & Safety

- **Pure Core Validation**: `ManageSubmodulesUseCase` validates relative submodule paths (rejecting empty strings, null bytes, leading `-`, `..` traversal, and absolute POSIX/Windows paths). `ManageWorktreesUseCase` validates target worktree paths (`RepoPath.create` + rejecting leading `-`), branch names via `BranchName.create`, rejects `detach` + `newBranch` together, and blocks removing the currently active worktree.
- **Native Git CLI & Cross-Platform Parsing**:
  - Submodules combine `git submodule status` (leading status char `' ' | '-' | '+' | 'U'`, 40-char SHA, path, optional `(describe)`) with best-effort `.gitmodules` inspection (`git config --file .gitmodules --get-regexp ^submodule\.`) to enrich configured URLs and declared paths.
  - Worktrees parse `git worktree list --porcelain` stanzas (`worktree`, `HEAD`, `branch`, `bare`, `detached`, `locked`, `prunable`), marking the primary entry `isMain: true` and computing `isCurrent` against normalized `rev-parse --show-toplevel` (case-insensitive on Windows).
  - Dirty worktree removal errors (`contains modified or untracked files`) classify into `DIRTY_WORKING_TREE` so the UI offers explicit `--force` escalation.
- **Demo Workspace Parity**: `DemoRepositoryAdapter` seeds two submodules (`libs/design-tokens` clean, `libs/git-fixtures` uninitialized) and two worktrees (`demo://gitanvil` main and `demo://gitanvil-wt-release` linked), supporting `isValidRepository` / `getRepositoryInfo` across demo worktrees so switching updates the workbench cleanly.
