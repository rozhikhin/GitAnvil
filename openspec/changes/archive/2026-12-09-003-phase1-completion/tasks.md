# Tasks: 003-phase1-completion

## 1. OpenSpec & Delta Specs

- [x] Author `003-phase1-completion` proposal, design, tasks, and delta specs
- [x] Update canonical specs (`commit-changelists`, `git-log-graph`, `branches-and-shelf`)

## 2. Shared, Core & Infrastructure (TDD)

- [x] Add `DeleteChangelistRequestSchema` test & implementation (`channels`, `schemas`, `api`, `ManageChangelistUseCase`, `container`, `registerHandlers`, `preload`, `client`, `store`)
- [x] Write `ApplicationUseCases.spec.ts` (`GetCommitLogUseCase`, `GetFileDiffUseCase`, `ManageChangelistUseCase`)
- [x] Update `DemoRepositoryAdapter` ancestor traversal for branch filtering + tests in `StoreAndDemo.spec.ts`
- [x] Write `tests/integration/main/container.integration.spec.ts`

## 3. Workbench UI Parity & Component Tests (TDD)

- [x] Write `BranchesPane.spec.tsx`, `ShelfPanel.spec.tsx`, `CommandPalette.spec.tsx` and expand `GitLogView.spec.tsx` & `CommitPanel.spec.tsx`
- [x] Update `BranchesPane`, `CommitDetailsPane`, `GitLogView`, `CommitPanel`, and `App`

## 4. Project Documentation, Progress & Archiving

- [x] Enhance `scripts/validate-openspec.mjs` for archived changes
- [x] Author `docs/ARCHITECTURE.md`, `docs/PROGRESS.md`, `CHANGELOG.md`; update `openspec/project.md` and `README.md`
- [x] Archive Phase 1 changes (`001`, `002`, `003`) to `openspec/changes/archive/`
- [x] Run `npm run format:check`, `npm run verify`, and `npm run test:coverage`
