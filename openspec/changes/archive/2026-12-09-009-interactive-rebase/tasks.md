# Tasks: 009-interactive-rebase

- [x] Create `feat/009-interactive-rebase` branch and OpenSpec proposal/design/specs
- [x] Add shared IPC channels, Zod schemas, and `GitAnvilApi` methods + schema unit tests
- [x] Write failing unit tests for `InteractiveRebaseService`, `InteractiveRebaseUseCase`, and `IntegrateBranchUseCase.skipOperation`
- [x] Implement pure domain entities, `InteractiveRebaseService`, `GitRepositoryPort` extensions, and use cases
- [x] Implement `GitCliRunner` env overrides, `GitCliAdapter`, `DemoRepositoryAdapter`, container wiring, and IPC handlers
- [x] Add real Git CLI integration tests (`reword` with shell metacharacters, reorder, `squash` + `fixup` + `drop`, `edit` + `continue`, conflict + `skip`, `--root`) and demo/container tests
- [x] Implement Zustand store interactive rebase state, `InteractiveRebaseModal`, and UI integration (`App`, `GitLogView`, `CommitDetailsPane`, `BranchesPane`, `CommandPalette`) + UI tests
- [x] Run `npm run format:check && npm run verify`, archive OpenSpec change, update docs, and merge into `main`
