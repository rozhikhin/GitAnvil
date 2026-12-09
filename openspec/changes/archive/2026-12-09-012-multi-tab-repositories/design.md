# Design: 012-multi-tab-repositories

## Architecture & Decisions

- **Pure Domain Tab Lifecycle (`WorkspaceTabManager`)**:
  - Canonical tab identity uses `RepoPath.create(raw)` so trailing slashes across POSIX (`/repo/`), Windows (`C:\Repo\`), UNC (`\\server\share\`), and `demo://` URIs never spawn duplicate tabs.
  - Closing an inactive tab keeps the active repository unchanged; closing the active tab activates the adjacent tab; closing the last local tab falls back to `demo://gitanvil`; the sole remaining `demo://gitanvil` tab stays open so the workbench is never empty.
- **Lazy Startup Restoration & Persistent Migration**:
  - `JsonWorkspaceStore.loadState()` migrates legacy `workspace.json` files lacking `openTabs` by synthesizing an entry from `activeRepoPath` and `recentRepositories`, and serializes writes through an internal promise queue.
  - `createAppContainer.getInitialState()` validates persisted tab paths in parallel via `isValidRepository`, prunes missing directories, loads a full `WorkspaceSnapshot` only for `activeRepoPath`, and lazy-loads inactive tabs on first switch.
- **Race-Safe Per-Tab Zustand Store (`TabSessionState`)**:
  - Each open repository maintains isolated `activeTool`, `showBranchesPane`, `commitFilter`, `selectedCommitHash`, `commitDetails`, `logDiff*`, `commitDiff*`, `shelfDiff*`, `submodules`, `worktrees`, and `remoteProgress`, while top-level store properties project the active tab for backward-compatible UI bindings.
  - Async actions capture `targetRepoPath` before `await`, guard stale responses with per-`(repoPath, channel)` monotonic sequence numbers, and patch `tabSessions[targetRepoPath]` without leaking into a newly selected tab.
- **Workbench Tab Bar & Shortcuts**:
  - `RepoTabBar` renders compact horizontally scrollable tabs with Demo/local icons, branch badges, change indicators, close buttons, middle-click close, and a `+` quick-open menu (`Open Local Folder...`, `Open Demo Workspace`, non-open recent repositories).
  - Global `e.code` shortcuts handle `Ctrl+Tab`, `Ctrl+Shift+Tab`, `Ctrl+1..9`, and `Ctrl+W`, alongside `CommandPalette` tab commands and keyed panel remounting (`key={snapshot.repository.path}`) to keep local draft/debounce state isolated per tab.
