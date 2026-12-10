# Tasks: 015-settings-window-font-and-pane-sizing

- [x] Create OpenSpec proposal, design, tasks, and delta spec (`npm run openspec:validate`)
- [x] Write failing unit, integration, and UI tests (Red phase)
- [x] Implement shared IPC schemas, channels, API, and `WorkspaceStorePort`
- [x] Implement `JsonWorkspaceStore`, `AppContainer`, IPC handlers, preload bridge, and singleton Settings `BrowserWindow`
- [x] Implement CSS font scaling, `useFontZoomShortcuts` (`Ctrl + wheel` / `Ctrl+0/+/-`), `SettingsWindowApp`, and toolbar/palette triggers
- [x] Implement `paneSizing` (`50px` minimum) across `App`, `BranchesPane`, `GitLogView`, `CommitPanel`, `ShelfPanel`, `FileHistoryBlameModal`, and `MergeConflictResolverModal`
- [x] Run `npm run verify` and confirm all checks pass
- [x] Merge delta spec into canonical spec, archive OpenSpec change, update project documentation (`ARCHITECTURE.md`, `ADR-005`, `PROGRESS.md`, `CHANGELOG.md`, `README.md`), merge into `main`, and verify on `main`
