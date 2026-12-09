# Tasks: 012-multi-tab-repositories

- [x] 1. Author OpenSpec delta specifications and validate with `npm run openspec:validate`.
- [x] 2. Add shared IPC schemas, channels, `GitAnvilApi` methods, preload bridge, and `gitAnvilClient` methods with schema tests.
- [x] 3. Implement `WorkspaceTabRecord`, `WorkspaceTabManager`, `ManageWorkspaceTabsUseCase`, and `WorkspaceStorePort.saveTabs` with unit tests.
- [x] 4. Update `JsonWorkspaceStore` (persistence, legacy migration, write serialization) and `DemoRepositoryAdapter` (worktree HEAD branch parity) with tests.
- [x] 5. Wire `ManageWorkspaceTabsUseCase` into `createAppContainer` and `registerIpcHandlers` with integration tests.
- [x] 6. Refactor `useWorkspaceStore` with per-tab `TabSessionState` isolation and race protection.
- [x] 7. Implement `RepoTabBar`, `App.tsx` shortcuts & keyed views, `CommandPalette` tab actions, and React UI + race-safety tests.
- [x] 8. Run `npm run format:check && npm run verify`, promote/archive OpenSpec change, update docs, and merge `feat/012-multi-tab-repositories` into `main`.
