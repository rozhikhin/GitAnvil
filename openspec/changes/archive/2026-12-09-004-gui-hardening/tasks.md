# Tasks: 004-gui-hardening

## 1. OpenSpec & Canonical Specs

- [x] Author `004-gui-hardening` proposal, design, tasks, and delta specs
- [x] Update canonical specs (`git-log-graph`, `commit-changelists`, `diff-viewer`, `branches-and-shelf`)

## 2. Core, Shared IPC & Infrastructure (TDD)

- [x] Extend `DagLayoutService` and `CommitGraphRowSchema` with `hasIncomingEdge`, `passThroughLanes`, `convergedFromSlots` + unit tests
- [x] Support message-only `amend` and `stashRef` diff preview across `shared`, `core`, `GitCliAdapter`, and `DemoRepositoryAdapter` + unit tests

## 3. Renderer State, Components, Main & Regression Tests (TDD)

- [x] Add `SplitHandle` and `FilePathLabel`, `:focus-visible`, dark/light `<select>` styles
- [x] Split `useWorkspaceStore` diff states with sequence race guards, full `refresh()`, `openShelfFileDiff()`, `jumpToCommit()`
- [x] Fix `CommitGraphSvg`, `CommitDetailsPane`, `GitLogView` (virtualized + ARIA + focus-tracking), `DiffViewer` (hunk reset + horizontal scroll), `CommitPanel` (selection preservation, `Ctrl+Enter`, real `Amend`, real `TODO` scan), `CommandPalette` (keyboard + focus trap), `BranchesPane` (clickable tags + `aria-expanded`), `ShelfPanel` (interactive diff preview), `TopToolbar`, `ToolStripe`, `App` (`e.code` shortcuts + `document.title` + splitters)
- [x] Update `src/main/index.ts` (theme-aware `backgroundColor`) and `electron-builder.yml` (`linux.desktop`)
- [x] Write & pass all regression tests in `tests/unit/renderer/*.spec.tsx`

## 4. Documentation, Verification & AppImage Rebuild

- [x] Archive `004-gui-hardening`, update `docs/ARCHITECTURE.md`, `docs/PROGRESS.md`, `CHANGELOG.md`
- [x] Run `npm run format:check`, `npm run verify`, `npm run test:coverage`
- [x] Rebuild and verify `dist/GitAnvil-0.1.0.AppImage`
