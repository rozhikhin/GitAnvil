# Specification: Multi-Tab Repositories

## ADDED Requirements

### Requirement: Open, Deduplicate, and Activate Repository Tabs

The system SHALL allow opening multiple local Git repositories, linked worktrees, submodules, and the Demo Workspace simultaneously as repository tabs, deduplicating canonical paths normalized via `RepoPath` across Linux, Windows, UNC, and `demo://` formats, and activating an existing tab in place without creating duplicates.

#### Scenario: Opening multiple repositories and deduplicating canonical paths

- **GIVEN** a repository tab for `/repos/alpha` is already open alongside `demo://gitanvil`
- **WHEN** the user opens `/repos/beta` and then opens `/repos/alpha/` with a trailing separator
- **THEN** `openTabs` contains three distinct tabs (`demo://gitanvil`, `/repos/alpha`, `/repos/beta`) and activating `/repos/alpha/` selects the existing `/repos/alpha` tab without duplication

### Requirement: Isolated Per-Tab Workbench State & Async Race Protection

Each open repository tab SHALL maintain isolated workbench state (`activeTool`, `showBranchesPane`, `commitFilter`, `selectedCommitHash`, `commitDetails`, `logDiff*`, `commitDiff*`, `shelfDiff*`, `submodules`, `worktrees`, and `remoteProgress`), and out-of-order async IPC responses from a previously active tab SHALL update only that source tab's session without overwriting the currently active tab.

#### Scenario: Switching tabs isolates state and blocks stale async response races

- **GIVEN** Tab A and Tab B are open with distinct active tool views, commit filters, and selected commits, and Tab A has an in-flight `getCommitDetails` or `getFileDiff` request
- **WHEN** the user switches to Tab B before Tab A's request resolves, and Tab A's request later completes
- **THEN** Tab B retains its own displayed commit details and diff preview, and switching back to Tab A restores Tab A's isolated state including the resolved result

### Requirement: Tab Closing, Demo Fallback, and Keyboard Navigation

`WorkspaceTabManager` and the workbench `RepoTabBar` SHALL support closing inactive tabs without changing the active tab, closing the active tab by activating an adjacent tab, falling back to `demo://gitanvil` when the last local repository tab is closed, keeping the sole remaining `demo://gitanvil` tab open, and navigating tabs via mouse clicks, `+` quick-open menu, `CommandPalette`, `Ctrl+Tab`, `Ctrl+Shift+Tab`, `Ctrl+1..9`, and `Ctrl+W`.

#### Scenario: Closing the last local repository tab falls back to Demo Workspace

- **GIVEN** only a single local repository tab `/repos/alpha` is open
- **WHEN** the user closes `/repos/alpha`
- **THEN** the system removes `/repos/alpha`, opens and activates `demo://gitanvil`, and loads the Demo Workspace snapshot

### Requirement: Persistent Open Tabs & Startup Pruning

`JsonWorkspaceStore` SHALL persist `openTabs` and `activeRepoPath` across restarts, migrate legacy `workspace.json` files lacking `openTabs`, serialize concurrent writes safely, and prune missing or invalid local repository directories during `getInitialState()` without loading full snapshots for inactive tabs until activated.

#### Scenario: Restart restores valid tabs and prunes removed repository folders

- **GIVEN** two local repositories and Demo were persisted in `openTabs` and one local repository directory was deleted on disk before startup
- **WHEN** `createAppContainer.getInitialState()` executes
- **THEN** the deleted directory is pruned from `openTabs`, valid tabs remain listed, and inactive tabs load their snapshots lazily upon activation
