# Changelog

All notable changes to **GitAnvil** are documented in this file following [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Conventional Commits](https://www.conventionalcommits.org/).

## [Unreleased]

### Added (`015-settings-window-font-and-pane-sizing`)

- **Separate Settings Window & Persistent Global UI Font Size**: Added a singleton sandboxed `Settings — GitAnvil` secondary `BrowserWindow` (`?window=settings`, opened via `TopToolbar`, `CommandPalette`, or `Ctrl+,`) with `Appearance` / `Font Size (All Panels)` controls (`9px`–`24px`, slider, numeric input, `-`/`+` buttons, `Reset (13px)`, and live preview), `UiFontSizeSchema` / `WorkspaceSettingsSchema` IPC contracts (`workspace:getSettings`, `workspace:setUiFontSize`, `workspace:openSettingsWindow`, `workspace:settingsChanged`), and `JsonWorkspaceStore.setUiFontSize` persistence with live cross-window sync.
- **Ctrl + Mouse Wheel Font Scaling Across All Panels**: Added CSS custom property scaling (`--ui-font-size` and `--ui-font-scale` including scaled `.text-[11px]`, `.text-[10px]`, `.text-[9px]` utilities and dynamic `GitLogView` virtual row heights), `useFontZoomShortcuts` (`Ctrl + Mouse Wheel`, `Ctrl+=`, `Ctrl+-`, `Ctrl+0`), and `setVisualZoomLevelLimits(1, 1)` so text zooming scales every panel cleanly without distorting Electron window zoom.
- **Flexible `50px` Minimum Pane Sizing**: Added shared `paneSizing.ts` (`MIN_PANE_SIZE_PX = 50`) and relaxed all `SplitHandle` bounds across `BranchesPane`, `GitLogView` (horizontal and vertical splits), `CommitPanel`, `ShelfPanel`, `FileHistoryBlameModal` (new vertical `SplitHandle`), and `MergeConflictResolverModal` (converted to 3 resizable columns with `SplitHandle`s) so every container boundary can shrink down to `50px`.

## [0.4.0] - 2026-12-09 — Phase 4 (Polish & Distribution)

### Added (`014-signed-releases-and-polish`)

- **Warning-Free Cross-Platform Packaging (`electron-builder.yml` & `package.json`)**: Bumped version to `0.4.0`, configured `"desktopName": "gitanvil.desktop"` and `linux.syncDesktopName: true` (eliminating Linux desktop-entry warnings), set collision-free artifact names for Linux (`AppImage`, `deb`) and Windows (`nsis`, `portable`), and added SHA-256 + RFC 3161 `win.signtoolOptions`.
- **Deterministic Checksums & Tag Release Pipeline**: Added [scripts/generate-checksums.mjs](file:///data/repos/my/GitAnvil/scripts/generate-checksums.mjs) (`npm run dist:checksums`) generating sorted `SHA256SUMS` manifests for release installers while excluding `.blockmap` and unpacked directories, [.github/workflows/release.yml](file:///data/repos/my/GitAnvil/.github/workflows/release.yml) for `v*` tag releases with dual-OS verification, env-driven `WIN_CSC_LINK` / `WIN_CSC_KEY_PASSWORD` and optional `GPG_PRIVATE_KEY` signing, and [docs/RELEASE.md](file:///data/repos/my/GitAnvil/docs/RELEASE.md).

### Added (`013-high-scale-commit-log`)

- **High-Scale Incremental DAG Layout (`100,000+` Commits)**: Optimized `DagLayoutService` with O(1) indexed `expectedHashToLanes` lookups, pre-allocated row output, and cursor-based `computePage` producing identical lane/edge assignments across page boundaries and verified on synthetic 100,000-commit branched DAGs.
- **Paginated Commit Log Contracts & Adapters**: Added `git:getCommitLogPage` IPC channel, `DagLayoutCursorSchema` / `GetCommitLogPageRequestSchema` / `CommitLogPageResultSchema`, `CommitFilter.skip` (raising `limit` max to `5000`), `GetCommitLogUseCase.executePage` (`limit + 1` probing), `GetWorkspaceSnapshotUseCase` pagination metadata, `--skip` + 32 MB `maxBufferBytes` in `GitCliAdapter`, and `skip`/`limit` slicing in `DemoRepositoryAdapter`.
- **Virtualized Infinite Scroll & Race Protection**: Added per-tab `hasMoreCommits`, `nextCommitSkip`, `dagCursor`, `loadingMoreCommits`, and `loadMoreCommits` with filter/snapshot sequence race guards in `useWorkspaceStore`, wrapped `CommitGraphSvg` in `React.memo`, and added near-bottom auto-loading plus a `Load more commits` fallback footer in `GitLogView`.

### Added (`012-multi-tab-repositories`)

- **Shared IPC & Pure DDD Core**: Added `workspace:activateTab` and `workspace:closeTab` IPC channels, `WorkspaceTabSchema` / `ActivateTabRequestSchema` / `CloseTabRequestSchema` / `TabMutationResultSchema` Zod contracts, `WorkspaceTabRecord`, `WorkspaceTabManager` (canonical `RepoPath` deduplication across Linux/Windows/UNC/Demo, adjacent/Demo-fallback closing, keyboard navigation helpers), `WorkspaceStorePort.saveTabs`, and `ManageWorkspaceTabsUseCase`.
- **Persistence, Startup Pruning & Demo Parity**: Extended `JsonWorkspaceStore` with `openTabs` persistence, backward-compatible migration for legacy `workspace.json`, and serialized writes; added startup validation/pruning of deleted local repository directories and lazy inactive-tab loading in `createAppContainer`; updated `DemoRepositoryAdapter.getBranches` to mark distinct `HEAD` branches for simultaneous Demo and Demo worktree tabs.
- **Workbench Multi-Tab UI & Race-Safe Store**: Refactored `useWorkspaceStore` to maintain isolated per-tab `TabSessionState` with per-`(repoPath, channel)` monotonic sequence guards and `remoteProgress` routing; added `RepoTabBar` (tab icons, branch badges, change/operation dots, close buttons, middle-click close, `+` quick-open menu), `CommandPalette` tab commands, keyed view isolation, and `Ctrl+Tab` / `Ctrl+Shift+Tab` / `Ctrl+1..9` / `Ctrl+W` shortcuts.

## [0.3.0] - 2026-12-09 — Phase 3 (Advanced Git Workflows)

### Added (`011-submodules-and-worktrees`)

- **Git Submodules**: Added `SubmoduleInfo`, `ManageSubmodulesUseCase`, `GitSubmoduleParser`, and `git:submodules:list` / `git:submodules:init` / `git:submodules:update` IPC contracts executing `git submodule status` enriched from `.gitmodules`, `init`, and `update [--init] [--recursive]` with relative path-containment validation.
- **Git Worktrees & Quick Switch**: Added `WorktreeInfo`, `ManageWorktreesUseCase`, `GitWorktreeParser`, `DIRTY_WORKING_TREE` classification on dirty worktree removal, and `git:worktrees:list` / `git:worktrees:add` / `git:worktrees:remove` IPC contracts supporting existing/new `-b`/detached worktrees across Linux & Windows paths, active-worktree removal guards, and instant switching.
- **Workbench Panel & Demo Parity**: Added `SubmodulesWorktreesPanel` reachable from `ToolStripe` and `CommandPalette` (with `Init All`, `Update (--init --recursive)`, per-item `Init`/`Update`/`Open`, `Switch`, `Remove`, dirty `--force` escalation, and `+ Add Worktree`), plus full stateful Demo workspace parity.

### Added (`010-file-history-and-blame`)

- **File History with Rename Tracking**: Added `GetFileHistoryUseCase`, `GitFileHistoryParser`, and `git:getFileHistory` IPC contract executing `git log --follow --name-status -- <path>` with bounded limits (`1..500`), path-containment enforcement, and `pathAtCommit` / `previousPath` tracking across renames for accurate historical diffs.
- **Annotate / Git Blame**: Added `GetFileBlameUseCase`, `GitBlameParser`, and `git:getFileBlame` IPC contract executing `git blame --porcelain [<commitHash>] -- <path>`, caching repeated commit metadata per SHA and identifying uncommitted (`0{40}`) lines.
- **File History & Annotate UI & Demo Parity**: Implemented `DemoRepositoryAdapter` support for file history and blame, added `FileHistoryBlameModal` (`File History` tab with revision list, integrated `DiffViewer`, and per-revision `Blame`; `Annotate (Blame)` tab with grouped commit gutter, line numbers, and click-to-jump into `GitLogView`), and exposed triggers in `DiffViewer`, `CommitDetailsPane`, `CommitPanel`, and `CommandPalette`.

### Added (`009-interactive-rebase`)

- **Shared IPC & Pure DDD Core**: Added `git:skipOperation`, `git:rebase:getPlan`, and `git:rebase:executeInteractive` channels and Zod schemas, `InteractiveRebaseService` (plan validation, newline-safe todo serialization, ordered `GIT_EDITOR` message queue), `InteractiveRebaseUseCase`, and `IntegrateBranchUseCase.skipOperation`.
- **Git CLI & Demo**: Extended `GitCliRunner` with scoped `env` overrides, implemented safe file-backed `GIT_SEQUENCE_EDITOR`/`GIT_EDITOR` helper scripts (`ELECTRON_RUN_AS_NODE=1`, zero user-input shell interpolation) and `--skip` across `GitCliAdapter` and `DemoRepositoryAdapter`.
- **Workbench UI**: Added `InteractiveRebaseModal` (Move Up/Down reordering, `pick`/`reword`/`edit`/`squash`/`fixup`/`drop`, inline message editor, live validation) plus triggers in `GitLogView`, `CommitDetailsPane`, `BranchesPane`, `CommandPalette`, and `Skip` action in `App`'s operation banner.

### Added (`008-merge-conflict-resolver`)

- **Shared IPC & Pure DDD Core**: Added `git:conflict:getDetails`, `git:conflict:resolve`, and `git:continueOperation` IPC contracts and Zod schemas, `ConflictParserService` (2-way & `diff3` marker parsing, CRLF/LF preservation, block synthesis, unresolved marker guard), `GetConflictDetailsUseCase`, `ResolveConflictUseCase`, and `IntegrateBranchUseCase.continueOperation`.
- **Git CLI & Demo**: Added `GitCliRunner.runBuffer` for safe NUL-byte binary stage inspection (`:1:`/`:2:`/`:3:`), `getConflictDetails`, `resolveConflict` (`content` with EOL preservation + `git add`, `ours`/`theirs`, `delete` via `git rm -f`), and `continueOperation` (`merge`/`rebase`/`cherry-pick`) across `GitCliAdapter` and `DemoRepositoryAdapter`.
- **Workbench UI**: Added `MergeConflictResolverModal` (`Yours / Result / Theirs`, collapsible `:1:` Base, block-level `Accept Yours` / `Accept Theirs` / `Accept Both`, bulk `Accept All`, manual result editor, and `binary` / `modify/delete` modes) plus `Resolve Conflicts`, `Resolve...`, and `Continue` controls in `App`, `CommitPanel`, and `CommandPalette`.

## [0.2.0] - 2026-12-09 — Phase 2 (Core Git Operations)

### Added (`007-interactive-shelf-and-hunks`)

- **Shared IPC & Core**: Added `DiffScopeSchema` (`head` | `unstaged` | `staged`), `shelf:create`/`shelf:apply`/`shelf:drop` and `diff:applyHunk` IPC contracts, `PatchBuilderService` (whole-hunk & line-level forward/reverse unified patch synthesis), `ManageShelfUseCase`, and `ApplyHunkActionUseCase`.
- **Git CLI & Demo**: Added `GitCliRunner.runWithStdin` (`spawn`, `shell: false`) for temp-file-free `git apply --recount`, scoped diffs, and stash push/apply/pop/drop in `GitCliAdapter` and `DemoRepositoryAdapter`.
- **Workbench UI**: Added `+ Shelve`, `Apply`, `Pop`, and `Drop` controls in `ShelfPanel`; `Unstaged`/`Staged` scope toggle, hunk action buttons, and line-level selection checkboxes in `DiffViewer`; and `Shelve Checked` + `Staged` badges in `CommitPanel`.

### Added (`006-remote-sync`)

- **Shared Kernel & Streaming IPC**: Added `AUTH_ERROR`, `NON_FAST_FORWARD`, and `REMOTE_NOT_CONFIGURED` domain error codes, `remotes` on `RepositoryInfo`, streaming progress events (`git:remoteProgress`), and Zod-validated `git:fetch`, `git:pull`, and `git:push` IPC endpoints.
- **Core, Git CLI & Demo**: Added `RemoteSyncUseCase`, `GitCliRunner.runWithProgress` (`spawn`, `shell: false`), `GitProgressParser`, remote error classification in `GitErrorClassifier`, and full `fetch`/`pull`/`push` parity in `GitCliAdapter` and `DemoRepositoryAdapter`.
- **Workbench UI**: Added `Fetch`, `Pull`, and `Push` buttons with ahead/behind badges in `TopToolbar`, live progress display in `StatusBar`, remote sync actions in `CommandPalette`, and `NON_FAST_FORWARD` / `AUTH_ERROR` recovery actions in `App`.

### Added (`005-branch-operations`)

- **Shared Kernel & IPC**: Added `DIRTY_WORKING_TREE` and `BRANCH_NOT_MERGED` domain error codes, `ActiveGitOperation` (`merge` | `rebase` | `cherry-pick`) status on `RepositoryInfo`, and Zod-validated IPC channels (`git:checkout`, `git:branch:create`, `git:branch:delete`, `git:merge`, `git:rebase`, `git:cherryPick`, `git:abortOperation`).
- **Pure DDD Core (`branches`)**: Hardened `BranchRef` validation (leading `-`, trailing `.`, ASCII control characters), extended `GitRepositoryPort`, and implemented `CheckoutUseCase`, `CreateBranchUseCase`, `DeleteBranchUseCase`, and `IntegrateBranchUseCase`.
- **Git CLI & Demo Adapters**: Added `GitErrorClassifier`, combined `stderr` + `stdout` diagnostics and `GIT_EDITOR=true` in `GitCliRunner`, cross-platform `activeOperation` detection (`git rev-parse --git-path`), and full support for checkout, create/delete branch, merge, rebase, cherry-pick, and abort in both `GitCliAdapter` and `DemoRepositoryAdapter`.
- **Workbench UI**: Added `CreateBranchDialog` & `DeleteBranchDialog` (with inline `-D` force-delete prompt on `BRANCH_NOT_MERGED`), branch action menus in `BranchesPane`, commit actions in `CommitDetailsPane` & `GitLogView` context menus, Git commands in `CommandPalette`, and an in-progress operation banner with `Abort` in `App`.

## [0.1.0] - 2026-12-09 — Phase 1 (Walking Skeleton)

### Fixed (GUI Hardening — `004-gui-hardening`)

- **DAG Graph & Git Log**: Fixed vertical lane pass-through continuity (`passThroughLanes`), merge-lane color preservation (`convergedFromSlots`), phantom upper lines on tip commits (`hasIncomingEdge: false`), multi-step `ArrowUp`/`ArrowDown` DOM focus tracking, virtualized table rendering via `@tanstack/react-virtual`, and debounced (`180ms`) commit search/author inputs.
- **State Isolation & Race Safety**: Split `useWorkspaceStore` into isolated per-view diff states (`logDiff` unified, `commitDiff` side-by-side, `shelfDiff` unified), added monotonic sequence guards against stale IPC responses, made `refresh()` reload commit details and open diffs, and wired clickable `Tags` via `jumpToCommit()`.
- **Commit Panel & Diff Viewer**: Preserved empty user file selection across workspace refreshes (`knownPathsRef`), added `Ctrl+Enter` commit submission, real `Amend` message pre-fill + message-only amend (`paths: []`), real added-line `TODO`/`FIXME` scan (removing the no-op fake lint toggle), `autoFocus`/`Escape` on `+ New Changelist`, hunk index clamping/reset on file change, disabled hunk navigation bounds, and horizontal scrolling (`whitespace-pre`) without mid-token wrapping.
- **Workbench, Accessibility & Packaging**: Added keyboard navigation (`ArrowUp`/`ArrowDown`/`Enter`) + focus trap + focus restoration in `CommandPalette`, layout-independent `e.code` shortcuts (`Ctrl+K` / Russian `Ctrl+л`, `Alt+9`, `Alt+0`), draggable `SplitHandle` pane dividers, `FilePathLabel` basename-first rendering, interactive `ShelfPanel` diff preview (`stashRef`), `TopToolbar` overflow protection at `1024px`, dynamic `document.title`, theme-aware startup `BrowserWindow` `backgroundColor`, WAI-ARIA states + `:focus-visible` styling, copy-timer cleanup in `CommitDetailsPane`, and `linux.desktop.entry` metadata in `electron-builder.yml`.

### Added

- **Project & Engineering Foundation**:
  - Spec-Driven Development setup under `openspec/` with 5 canonical specs, RFC 2119 + `GIVEN / WHEN / THEN` validation (`scripts/validate-openspec.mjs`), and archived Phase 1 changes (`001`, `002`, `003`).
  - Five Architecture Decision Records (`docs/adr/ADR-001`..`ADR-005`), [docs/ARCHITECTURE.md](file:///data/repos/my/GitAnvil/docs/ARCHITECTURE.md), and [docs/PROGRESS.md](file:///data/repos/my/GitAnvil/docs/PROGRESS.md).
  - Strict TypeScript, ESLint Hexagonal/DDD architectural boundary rules (`eslint.config.mjs`), Prettier, Vitest + React Testing Library, and dual-OS GitHub Actions CI (`ubuntu-latest`, `windows-latest`).
- **Pure DDD Core (`src/core/`) & Shared IPC (`src/shared/`)**:
  - Bounded Contexts `repository`, `history`, `changes`, and `branches`.
  - Deterministic multi-lane `DagLayoutService`, `ChangelistManager` aggregate (create, move, set active, delete), `CommitMessage`, `BranchRef`, `CommitHash`, `RepoPath` (POSIX, Windows drive roots, UNC shares).
  - Typed `Result<T, E>` kernel and Zod-validated IPC schemas.
- **Infrastructure & Electron Shell (`src/infrastructure/`, `src/main/`, `src/preload/`)**:
  - Safe `GitCliRunner` (`execFile`, `shell: false`, `core.quotepath=false`, Windows Git discovery fallback) and `GitCliAdapter` (with OS-independent `readUntrackedFileDiff`).
  - Pre-seeded interactive `DemoRepositoryAdapter` with true parent-pointer branch filtering and in-memory committing.
  - Persistent `JsonWorkspaceStore` and sandboxed `BrowserWindow` (`contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`) with `electron-builder.yml` for Linux (`AppImage`, `deb`) and Windows (`nsis`, `portable`).
- **Workbench UI (`src/renderer/`)**:
  - Dark & Light themes, `TopToolbar`, `ToolStripe`, `StatusBar`, `CommandPalette` (`Ctrl+K`).
  - `BranchesPane` (`HEAD`, `Local`, `Remote`, `Tags`), `GitLogView` (column headers, keyboard navigation, SVG DAG, filters, `CommitDetailsPane`), `CommitPanel` (Changelists with group toggles & deletion, `Amend`, `72`-char subject counter), `DiffViewer` (`Side-by-Side` & `Unified`), and `ShelfPanel`.
