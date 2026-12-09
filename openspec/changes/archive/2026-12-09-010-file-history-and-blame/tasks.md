# Tasks: 010-file-history-and-blame

- [x] Create `feat/010-file-history-and-blame` branch and OpenSpec proposal/design/specs
- [x] Add shared IPC channels, Zod schemas, and `GitAnvilApi` methods + schema unit tests
- [x] Write failing unit tests for `GetFileHistoryUseCase` and `GetFileBlameUseCase`
- [x] Implement pure domain entities, `GitRepositoryPort` extensions, and use cases
- [x] Implement `GitFileHistoryParser`, `GitBlameParser`, `GitCliAdapter`, `DemoRepositoryAdapter`, container wiring, and IPC handlers
- [x] Add parser unit tests, real Git CLI integration tests (including `git mv` rename history and `--porcelain` blame with dirty lines), and demo/container tests
- [x] Implement Zustand store inspector state, `FileHistoryBlameModal`, and UI entry points (`DiffViewer`, `CommitDetailsPane`, `CommitPanel`, `CommandPalette`, `App`) + UI tests
- [x] Run `npm run format:check && npm run verify`, archive OpenSpec change, update docs, and merge into `main`
