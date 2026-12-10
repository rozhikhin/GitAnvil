# GitAnvil Architecture Guide

This document describes the architecture, Bounded Contexts, dependency rules, IPC security boundary, and cross-platform design of **GitAnvil**.

## 1. Hexagonal + DDD + Electron Multi-Process Architecture

```mermaid
flowchart TB
    subgraph Renderer["Renderer Process (React 19 + Zustand + Workbench UI)"]
        UI["Feature Views: Log, Commit, Branches, Diff, Shelf, Command Palette"]
        Store["Workspace Store (Zustand)"]
        UI --> Store
    end

    subgraph Preload["Sandboxed Preload Bridge (contextBridge)"]
        API["Typed window.gitAnvil API"]
    end

    subgraph Main["Electron Main Process (Composition Root)"]
        IPC["Zod-Validated IPC Handlers"]
        DI["Composition Root (createAppContainer)"]
        IPC --> DI
    end

    subgraph Core["Pure DDD Core (Zero Electron / Node / React deps)"]
        App["Application Layer (Use Cases)"]
        Dom["Domain Layer (Aggregates, Value Objects, DagLayoutService, Ports)"]
        App --> Dom
    end

    subgraph Infra["Infrastructure Adapters"]
        Git["GitCliAdapter (execFile + Parsers)"]
        Persist["JsonWorkspaceStore"]
        Demo["DemoRepositoryAdapter (Seed Data)"]
    end

    Store --> API
    API <--> IPC
    DI --> App
    DI --> Git
    DI --> Persist
    DI --> Demo
    Git -. implements .-> Dom
    Persist -. implements .-> Dom
    Demo -. implements .-> Dom
```

## 2. Architectural Boundary Rules (ESLint Enforced)

Dependency direction is strictly enforced via `no-restricted-imports` in [eslint.config.mjs](file:///data/repos/my/GitAnvil/eslint.config.mjs):

| Layer                   | Allowed Dependencies                                                   | Forbidden Dependencies                                                         |
| :---------------------- | :--------------------------------------------------------------------- | :----------------------------------------------------------------------------- |
| `src/shared/**`         | `zod`                                                                  | `electron`, `node:*`, `react`, `@core/*`, `@infra/*`, `@main/*`, `@renderer/*` |
| `src/core/**`           | `@shared/*`                                                            | `electron`, `node:*`, `react`, `@infra/*`, `@main/*`, `@renderer/*`            |
| `src/infrastructure/**` | `@shared/*`, `@core/*`, `node:*`                                       | `electron`, `react`, `@main/*`, `@renderer/*`                                  |
| `src/main/**`           | `@shared/*`, `@core/*`, `@infra/*`, `electron`, `node:*`               | `@renderer/*`                                                                  |
| `src/preload/**`        | `electron`, `@shared/ipc/*` (runtime channels + type-only schemas/api) | `node:*`, `@core/*`, `@infra/*`, `@main/*`, `@renderer/*`                      |
| `src/renderer/**`       | `react`, `zustand`, `lucide-react`, `@shared/*`                        | `electron`, `node:*`, `@core/*`, `@infra/*`, `@main/*`                         |

## 3. DDD Bounded Contexts

1. **`repository`** (`src/core/repository/`):
   - Value Objects: `RepoPath` (normalizes POSIX, Windows drive roots `C:\`/`C:/`, UNC shares `\\server\share`, and `demo://gitanvil`).
   - Entities & Ports: `RepositoryInfo` (including `activeOperation`: `'merge' | 'rebase' | 'cherry-pick' | null` and `remotes`), `SubmoduleInfo` (`SubmoduleState`), `WorktreeInfo`, `WorkspaceTabRecord`, `GitRepositoryPort`, `WorkspaceStorePort` (`openTabs` + `saveTabs`).
   - Domain Services & Use Cases: `WorkspaceTabManager` (canonical `RepoPath` tab deduplication, adjacent/Demo-fallback closing, keyboard tab indexing), `GetWorkspaceSnapshotUseCase`, `ManageWorkspaceTabsUseCase`, `ManageSubmodulesUseCase`, `ManageWorktreesUseCase`.
2. **`history`** (`src/core/history/`):
   - Value Objects & Entities: `CommitHash`, `Commit`, `CommitDetails`, `CommitFilter` (`skip`/`limit`), `FileHistoryEntry`, `FileHistoryResult`, `BlameLine`, `FileBlameResult`.
   - Domain Service: `DagLayoutService` (O(1) indexed lane allocation via `expectedHashToLanes`, deterministic vertical mainline `lane 0`, `hasIncomingEdge`, `passThroughLanes`, `convergedFromSlots`, `edgesToParents`, and cursor-based incremental `computePage` scaling to 100,000+ commits).
   - Use Cases: `GetCommitLogUseCase` (`execute` + paginated `executePage` with `limit + 1` probing), `GetFileHistoryUseCase`, `GetFileBlameUseCase`.
3. **`changes`** (`src/core/changes/`):
   - Value Objects & Entities: `CommitMessage` (72-char subject guideline), `FileChange`, `FileDiff`, `DiffHunk`, `buildSideBySideRows`, and `ConflictFileDetails` (`ConflictKind`, `ConflictSegment`, `ConflictResolutionMode`).
   - Aggregate & Domain Services: `ChangelistManager` (enforces `Default Changelist` invariant, unique file membership, active changelist targeting, safe deletion with file reassignment), `PatchBuilderService` (`buildHunkPatch` for deterministic hunk/line-level forward and reverse unified patches), and `ConflictParserService` (2-way & `diff3` conflict marker parsing, EOL detection/restoration, block synthesis, and unresolved marker detection).
   - Use Cases: `CreateCommitUseCase` (supports normal commits, `amend` with file changes, and message-only `amend` without resetting staged paths), `GetFileDiffUseCase` (supports `'head'` / `'unstaged'` / `'staged'` scopes, commit-parent, and `stashRef` diff inspection), `ManageChangelistUseCase`, `ApplyHunkActionUseCase` (hunk/line-level `stage`, `unstage`, `revert`), `GetConflictDetailsUseCase`, and `ResolveConflictUseCase` (guards against leftover conflict markers before staging resolved files).
4. **`branches`** (`src/core/branches/`):
   - Value Objects & Entities: `BranchRef` (strict ref validation including leading `-` / trailing `.` / control-char guards), `Branch`, `Tag`, `ShelfEntry`, and `InteractiveRebasePlan` (`RebaseAction`, `InteractiveRebaseEntry`).
   - Domain Service: `InteractiveRebaseService` (plan validation against leading `squash`/`fixup` or blank `reword` messages, newline-safe todo serialization, ordered `GIT_EDITOR` message queue construction).
   - Use Cases: `CheckoutUseCase` (local branch, remote tracking branch, detached commit), `CreateBranchUseCase` (optional `startPoint` and `checkout` flag), `DeleteBranchUseCase` (active `HEAD` protection, safe `-d` vs force `-D`), `IntegrateBranchUseCase` (`merge`, `rebase`, `cherryPick`, `continueOperation`, `skipOperation`, `abortOperation`), `InteractiveRebaseUseCase` (`getPlan`, `execute`), `RemoteSyncUseCase` (`fetch`, `pull`, `push` with streaming progress callbacks), and `ManageShelfUseCase` (create, apply/pop, drop Shelf / Git Stash entries).

## 4. Renderer Workbench & Security / Cross-Platform Guarantees (Linux & Windows)

- **Multi-Tab Workspaces, Isolated Tool Diff State & Race Protection (`src/renderer/state/useWorkspaceStore.ts`, `RepoTabBar.tsx`)**: Each open repository tab maintains an isolated `TabSessionState` (`activeTool`, `showBranchesPane`, `commitFilter`, `selectedCommitHash`, `commitDetails`, `logDiff*`, `commitDiff*`, `shelfDiff*`, `submodules`, `worktrees`, and `remoteProgress`) while top-level store fields project the active tab. Async actions capture `targetRepoPath` before `await`, guard against stale responses via per-`(repoPath, channel)` monotonic sequence counters (`tabSeqs`) and `tabActivationSeq`, and route `git:remoteProgress` strictly by `event.repoPath`. `RepoTabBar` provides tab switching, closing (with middle-click and Demo fallback), `+` quick-open menu, keyed view isolation (`key={snapshot.repository.path}`), and `Ctrl+Tab` / `Ctrl+Shift+Tab` / `Ctrl+1..9` / `Ctrl+W` shortcuts, backed by serialized `JsonWorkspaceStore` `openTabs` persistence and startup directory pruning in `createAppContainer`.
- **Branch, Integration, Conflict Resolution, Interactive Rebase, File History/Blame, Submodules/Worktrees, Remote Sync & Shelf/Hunk Workflows (`src/renderer/`)**: `TopToolbar` provides `Fetch`, `Pull`, and `Push` actions with ahead/behind badges while `StatusBar` displays streaming `RemoteProgressEvent` updates (`git:remoteProgress`); `BranchesPane` provides branch action menus (`Checkout`, `New Branch from...`, `Merge`, `Rebase`, `Interactive Rebase onto...`, `Delete`), `CreateBranchDialog` / `DeleteBranchDialog` handle branch creation and `-D` escalation on `BRANCH_NOT_MERGED`, `CommitDetailsPane` & `GitLogView` context menus expose commit-level `Checkout`, `New Branch`, `Cherry-Pick`, and `Interactive Rebase...` plus per-file `History` and `Annotate` (`Blame`) actions, `InteractiveRebaseModal` provides visual commit reordering, action selectors (`pick`, `reword`, `edit`, `squash`, `fixup`, `drop`), and inline message editing, `FileHistoryBlameModal` provides tabbed `File History` (`git log --follow --name-status` revisions with integrated `DiffViewer` and per-revision `Blame`) and `Annotate (Blame)` (`git blame --porcelain` grouped commit gutter with line numbers and click-to-jump into `GitLogView`), `SubmodulesWorktreesPanel` (opened from `ToolStripe`) manages Git submodules (`Init All`, `Update (--init --recursive)`, per-item `Init`/`Update`/`Open`) and Git worktrees (`Switch`, `Remove`, `DIRTY_WORKING_TREE` -> `Force Remove (--force)` escalation, inline `+ Add Worktree` with directory browser and `-b`/`--detach` modes), `DiffViewer` supports `Unstaged`/`Staged` scope toggles, `History`/`Annotate` header actions, plus hunk & line-level `Stage`/`Unstage`/`Revert`, `ShelfPanel` supports creating/applying/popping/dropping stashes, `CommitPanel` adds `Shelve Checked`, `Staged` badges, per-file `History`/`Annotate` triggers, and `Resolve...` conflict triggers, `MergeConflictResolverModal` provides a 3-way `Yours / Result / Theirs` + optional `Base` editor with block-level actions, manual editing, and `binary` / `modify/delete` modes, `CommandPalette` surfaces Git branch/remote/rebase/conflict/history/blame/submodule/worktree/continue/skip/abort actions, and `App` renders an in-progress operation banner with `Resolve Conflicts`, `Continue`, `Skip`, and `Abort` plus quick `Pull`/`--force-with-lease` recovery on `NON_FAST_FORWARD`.
- **Workbench UX (`src/renderer/`)**: Virtualized Git Log table via `@tanstack/react-virtual` (`GitLogView`) with automatic near-bottom incremental page loading (`git:getCommitLogPage` + `Load more commits` fallback + `React.memo`-wrapped `CommitGraphSvg`), interactive `SplitHandle` resizable panes with a shared `50px` minimum bound (`paneSizing.ts` across `BranchesPane`, `GitLogView` details/diff splits, `CommitPanel`, `ShelfPanel`, `FileHistoryBlameModal`, and 3-column `MergeConflictResolverModal`), global UI font scaling (`9px`–`24px`, `--ui-font-size` / `--ui-font-scale`, scaled virtualized commit rows, `Ctrl + Mouse Wheel` and `Ctrl+0/+/-` via `useFontZoomShortcuts`), filename-first `FilePathLabel`, layout-independent `e.code` shortcuts (`KeyK`, `Digit9`, `Digit0`, `Comma`), dynamic `document.title` (`<Repo> [<Branch>] — GitAnvil`), and WAI-ARIA roles + `:focus-visible` outlines.
- **Process Isolation, Secondary Settings Window & Startup**: `BrowserWindow` reads the persisted theme and `uiFontSize` from `JsonWorkspaceStore` before creation to match initial `backgroundColor` (`#F7F8FA` light vs `#1E1F22` dark), and runs with `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, navigation blocking, `setVisualZoomLevelLimits(1, 1)`, and Zod validation on every IPC payload (`src/main/ipc/registerHandlers.ts`). A singleton sandboxed secondary Settings window (`Settings — GitAnvil`, loaded via `?window=settings` into `SettingsWindowApp`) is opened from `TopToolbar`, `CommandPalette`, or `Ctrl+,`, synchronizes live with the main window over `workspace:settingsChanged`, and closes automatically with the main window.
- **Git Execution Safety & Error Classification**: `GitCliRunner` executes `git` via `node:child_process.execFile` (`run` / `runBuffer`) and streaming `spawn` (`runWithProgress` / `runWithStdin`, `shell: false`), sets `GIT_TERMINAL_PROMPT=0`, `GIT_EDITOR=true`, `LC_ALL=C` (with scoped `env` overrides for non-interactive `GIT_SEQUENCE_EDITOR` / `GIT_EDITOR` Node helper scripts running under `ELECTRON_RUN_AS_NODE=1` and temp files without user-string shell interpolation), prepends `-c core.quotepath=false -c i18n.logOutputEncoding=UTF-8`, uses `--` before user-controlled file paths, streams `git apply` patches over stdin without temp files, inspects unmerged `:1:`/`:2:`/`:3:` stages and NUL-byte binary blobs safely, writes resolved conflict files with preserved EOL before `git add`/`git rm`, combines `stderr` + `stdout` on failure, and falls back to standard Git for Windows installation paths on `ENOENT`. `GitProgressParser` extracts transport progress phases/percentages, `GitErrorClassifier` maps deterministic Git output into typed `DIRTY_WORKING_TREE`, `BRANCH_NOT_MERGED`, `CONFLICT_ERROR`, `AUTH_ERROR`, `NON_FAST_FORWARD`, `REMOTE_NOT_CONFIGURED`, and `GIT_COMMAND_ERROR` codes, and `GitCliAdapter` detects `activeOperation` cross-platform via `git rev-parse --git-path`.
- **OS-Independent Untracked Diffs & Packaging**: `GitCliAdapter` avoids POSIX `/dev/null` by reading untracked files via `node:fs/promises` with repository path-containment checks, CRLF normalization, and NUL-byte binary detection. `package.json` (`desktopName: "gitanvil.desktop"`) and `electron-builder.yml` (`linux.syncDesktopName: true`, `linux.desktop.entry` with `StartupWMClass: gitanvil`, collision-free Linux `AppImage`/`deb` and Windows `nsis`/`portable` targets, SHA-256 `win.signtoolOptions`) pair with [scripts/generate-checksums.mjs](file:///data/repos/my/GitAnvil/scripts/generate-checksums.mjs), [.github/workflows/release.yml](file:///data/repos/my/GitAnvil/.github/workflows/release.yml), and [docs/RELEASE.md](file:///data/repos/my/GitAnvil/docs/RELEASE.md) for environment-driven signed tag releases and `SHA256SUMS` verification.

## 5. Architecture Decision Records

- [ADR-001: Electron + Vite + React + TypeScript Stack](file:///data/repos/my/GitAnvil/docs/adr/ADR-001-electron-vite-react-stack.md)
- [ADR-002: DDD & Hexagonal Architecture](file:///data/repos/my/GitAnvil/docs/adr/ADR-002-ddd-hexagonal-architecture.md)
- [ADR-003: Native Git CLI Adapter Behind `GitRepositoryPort`](file:///data/repos/my/GitAnvil/docs/adr/ADR-003-native-git-cli-adapter.md)
- [ADR-004: Typed IPC Boundary with Sandbox Isolation & Zod](file:///data/repos/my/GitAnvil/docs/adr/ADR-004-typed-ipc-and-security-boundary.md)
- [ADR-005: Workbench UI Design System](file:///data/repos/my/GitAnvil/docs/adr/ADR-005-workbench-ui-design-system.md)
