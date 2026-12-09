# Tasks: 013-high-scale-commit-log

- [x] 1. Author OpenSpec delta specification for `git-log-graph` and validate with `npm run openspec:validate`.
- [x] 2. Extend shared IPC schemas, channels, `GitAnvilApi`, preload, and `gitAnvilClient` with schema tests.
- [x] 3. Optimize `DagLayoutService` (O(1) lane lookup + `computePage` cursor) and extend `GetCommitLogUseCase` / `GetWorkspaceSnapshotUseCase` with 100k+ commit & pagination unit tests.
- [x] 4. Implement `skip`/`limit` pagination in `GitCliAdapter`, `DemoRepositoryAdapter`, `createAppContainer`, and IPC handlers with unit + real Git integration tests.
- [x] 5. Implement `loadMoreCommits` with race guards in `useWorkspaceStore`, memoize `CommitGraphSvg`, add infinite scroll + fallback controls in `GitLogView`, and add React UI tests.
- [x] 6. Run `npm run format:check && npm run verify`, promote/archive OpenSpec change, update docs, and merge `feat/013-high-scale-commit-log` into `main`.
