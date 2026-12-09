# GitAnvil Project Progress

Last updated: **2026-12-09**

## Roadmap Overview

| Phase       | Scope                                                                                                                                                | Status        | Progress |
| :---------- | :--------------------------------------------------------------------------------------------------------------------------------------------------- | :------------ | :------- |
| **Phase 1** | Walking Skeleton (Workbench, Demo + Local Git, DAG, Changelists, Diff, Branches/Shelf, Linux & Windows, Docs & Archive)                              | **Completed** | **100%** |
| **Phase 2** | Core Git Operations (Checkout, Create/Delete Branch, Merge, Rebase, Cherry-Pick, Fetch/Pull/Push, Interactive Shelve/Unshelve, Partial Hunk Staging) | Planned       | 0%       |
| **Phase 3** | Advanced Git Workflows (3-Way Merge Conflict Resolver, Visual Interactive Rebase, File History, Annotate/Blame, Submodules, Worktrees)               | Planned       | 0%       |
| **Phase 4** | Polish & Distribution (Multi-tab Repositories, Virtualized 100k+ Commit Table, Signed `electron-builder` Releases)                                   | Planned       | 0%       |

---

## Phase 1 Capability Checklist

| Capability                                                | OpenSpec Canonical Spec                                                                                                                                                              | Implementation                                                                                                          | Verified By                                                                                                            |
| :-------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------- |
| Repository Workspace & Theme Persistence                  | [repository-workspace](file:///data/repos/my/GitAnvil/openspec/specs/repository-workspace/spec.md)                                                                                   | `RepoPath`, `GetWorkspaceSnapshotUseCase`, `JsonWorkspaceStore`, `DemoRepositoryAdapter`, `GitCliAdapter`, `TopToolbar` | `RepoPath.spec.ts`, `GetWorkspaceSnapshotUseCase.spec.ts`, `container.integration.spec.ts`, `App.spec.tsx`             |
| Git Log & Deterministic DAG Graph                         | [git-log-graph](file:///data/repos/my/GitAnvil/openspec/specs/git-log-graph/spec.md)                                                                                                 | `DagLayoutService`, `GetCommitLogUseCase`, `GitLogView`, `CommitGraphSvg`, `CommitDetailsPane`                          | `DagLayoutService.spec.ts`, `ApplicationUseCases.spec.ts`, `GitLogView.spec.tsx`                                       |
| Commit & Changelists                                      | [commit-changelists](file:///data/repos/my/GitAnvil/openspec/specs/commit-changelists/spec.md)                                                                                       | `ChangelistManager`, `CommitMessage`, `CreateCommitUseCase`, `ManageChangelistUseCase`, `CommitPanel`                   | `ChangelistManager.spec.ts`, `CommitMessage.spec.ts`, `ApplicationUseCases.spec.ts`, `CommitPanel.spec.tsx`            |
| Diff Viewer (Unified & Side-by-Side)                      | [diff-viewer](file:///data/repos/my/GitAnvil/openspec/specs/diff-viewer/spec.md)                                                                                                     | `FileDiff`, `GitDiffParser`, `readUntrackedFileDiff`, `GetFileDiffUseCase`, `DiffViewer`                                | `GitDiffParser.spec.ts`, `GitCliAdapter.integration.spec.ts`, `DiffViewer.spec.tsx`                                    |
| Branches Tree (`HEAD`, `Local`, `Remote`, `Tags`) & Shelf | [branches-and-shelf](file:///data/repos/my/GitAnvil/openspec/specs/branches-and-shelf/spec.md)                                                                                       | `BranchRef`, `GitBranchParser`, `DemoRepositoryAdapter` ancestor filter, `BranchesPane`, `ShelfPanel`                   | `BranchRef.spec.ts`, `GitBranchParser.spec.ts`, `StoreAndDemo.spec.ts`, `BranchesPane.spec.tsx`, `ShelfPanel.spec.tsx` |
| Linux & Windows Cross-Platform & Packaging                | [repository-workspace](file:///data/repos/my/GitAnvil/openspec/specs/repository-workspace/spec.md), [diff-viewer](file:///data/repos/my/GitAnvil/openspec/specs/diff-viewer/spec.md) | `GitCliRunner` Windows discovery & UTF-8 config, CRLF parsers, `electron-builder.yml`, dual-OS CI                       | `GitCliRunner.spec.ts`, `GitCliAdapter.integration.spec.ts`, `.github/workflows/ci.yml`                                |

---

## Quality Metrics Snapshot

- **OpenSpec**: 5 canonical specs, 0 active changes, 4 archived Phase 1 changes (`npm run openspec:validate` passing)
- **TypeScript**: Strict mode (`noUncheckedIndexedAccess`, `noUnusedLocals`) across `tsconfig.node.json` & `tsconfig.web.json` — 0 errors
- **ESLint Architectural Boundaries**: Hexagonal/DDD `no-restricted-imports` — 0 errors, 0 warnings
- **Test Suite**: 26 test files, 71 tests passing (`Shared`, `Core`, `Parsers`, `Store/Demo`, `Real Git CLI Integration`, `Container Integration`, `React UI`)
- **Coverage (`npm run test:coverage`)**: `89.47%` statements, `97.29%` functions (`100%` on `GetCommitLogUseCase`/`GetFileDiffUseCase`, `96.77%` on `DagLayoutService`, `96.36%` on `GetWorkspaceSnapshotUseCase`, `99.04%` on Git parsers)
- **Build**: `electron-vite build` produces `out/main/index.js`, `out/preload/index.js`, and `out/renderer/index.html`

---

## Chronological Progress Log

- **2026-12-09 — `001-walking-skeleton` (Archived)**: Initialized Git, OpenSpec, 5 ADRs, Electron + React + TypeScript (`electron-vite`) scaffold, pure DDD core (`repository`, `history`, `changes`, `branches`), `GitCliAdapter`, `DemoRepositoryAdapter`, `JsonWorkspaceStore`, Dark/Light workbench UI, and initial TDD suite.
- **2026-12-09 — `002-linux-windows-support` (Archived)**: Hardened Windows drive/UNC `RepoPath` normalization, UTF-8 `core.quotepath=false` & Windows Git fallback discovery in `GitCliRunner`, CRLF parser resilience, OS-independent `readUntrackedFileDiff` replacing `/dev/null`, `electron-builder.yml`, and dual-OS `[ubuntu-latest, windows-latest]` CI matrix.
- **2026-12-09 — `003-phase1-completion` (Archived)**: Added `HEAD` tree entry in `BranchesPane`, ancestor-based branch filtering in `DemoRepositoryAdapter`, full SHA + ref badges in `CommitDetailsPane`, column headers + arrow-key navigation in `GitLogView`, `changelist:delete` IPC + group selection checkboxes in `CommitPanel`, full core use case & container integration tests, UI component tests for all panels, `docs/ARCHITECTURE.md`, `docs/PROGRESS.md`, `CHANGELOG.md`, and OpenSpec archiving.
- **2026-12-09 — Linux AppImage Packaging**: Added 512x512 app icon ([build/icon.png](file:///data/repos/my/GitAnvil/build/icon.png)), `electron-builder` dependency and distribution scripts (`dist:appimage`, `dist:linux`, `dist:win`), and verified packaging `dist/GitAnvil-0.1.0.AppImage` (`112M`) with `out/*` and runtime `zod` inside `app.asar`.
- **2026-12-09 — `004-gui-hardening` (Archived)**: Resolved all 22 P0–P3 GUI audit defects across DAG edge continuity & virtualized log (`@tanstack/react-virtual`), isolated per-view diffs with monotonic sequence race guards, full `refresh()`, keyboard-accessible `CommandPalette`, `CommitPanel` selection preservation/`Ctrl+Enter`/real `Amend`/added-line `TODO` scan, `DiffViewer` hunk reset & horizontal scroll, interactive `ShelfPanel` & `BranchesPane` tags, `SplitHandle` resizable panes & `FilePathLabel`, layout-independent `e.code` shortcuts, dynamic `document.title`, theme-aware startup `BrowserWindow` background, and `linux.desktop.entry` metadata.
