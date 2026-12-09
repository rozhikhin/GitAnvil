# Tasks: 008-merge-conflict-resolver

- [x] Create `feat/008-merge-conflict-resolver` branch and OpenSpec proposal/design/specs
- [x] Add shared IPC channels, Zod schemas, and `GitAnvilApi` methods + schema unit tests
- [x] Write failing unit tests for `ConflictParserService`, `GetConflictDetailsUseCase`, `ResolveConflictUseCase`, and `IntegrateBranchUseCase.continueOperation`
- [x] Implement pure domain entities, `ConflictParserService`, `GitRepositoryPort` extensions, and use cases
- [x] Implement `GitCliRunner.runBuffer`, `GitCliAdapter`, `DemoRepositoryAdapter`, container wiring, and IPC handlers
- [x] Add real Git CLI integration tests (`merge`, `rebase`, `cherry-pick`, `modify/delete`, `binary`, CRLF, traversal) and container/demo tests
- [x] Implement Zustand store conflict state, `MergeConflictResolverModal`, and UI integration (`App`, `CommitPanel`, `CommandPalette`) + UI tests
- [x] Run `npm run format:check && npm run verify`, archive OpenSpec change, update docs, and merge into `main`
