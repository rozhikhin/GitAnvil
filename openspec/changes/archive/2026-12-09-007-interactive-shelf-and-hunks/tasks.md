# Tasks: 007-interactive-shelf-and-hunks

## 1. Branch & OpenSpec

- [x] Create `feat/007-interactive-shelf-and-hunks` branch off `main`
- [x] Author `007-interactive-shelf-and-hunks` proposal, design, tasks, and delta specs and validate via `npm run openspec:validate`

## 2. Shared Kernel & IPC (TDD)

- [x] Write failing tests in `tests/unit/shared/ipcSchemas.spec.ts`
- [x] Add `DiffScopeSchema`, `CreateShelfRequestSchema`, `ApplyShelfRequestSchema`, `DropShelfRequestSchema`, `ApplyHunkRequestSchema`, channels, and `GitAnvilApi` methods

## 3. Pure DDD Core (TDD)

- [x] Write failing tests in `PatchBuilderService.spec.ts` and `ShelfAndHunkUseCases.spec.ts`
- [x] Implement `PatchBuilderService`, `ManageShelfUseCase`, `ApplyHunkActionUseCase`, and extend `GitRepositoryPort` & `GetFileDiffUseCase`

## 4. Infrastructure Adapters (TDD)

- [x] Write failing tests in `StoreAndDemo.spec.ts` and `GitCliAdapter.shelfAndHunks.integration.spec.ts`
- [x] Implement `GitCliRunner.runWithStdin`, `GitCliAdapter` stash/patch/scope support, and `DemoRepositoryAdapter` parity

## 5. Main, Preload & Renderer UI (TDD)

- [x] Wire `container.ts`, `registerHandlers.ts`, `preload/index.ts`, `gitAnvilClient.ts`, and `container.integration.spec.ts`
- [x] Write failing UI tests in `ShelfPanel.spec.tsx`, `DiffViewer.spec.tsx`, `CommitPanel.spec.tsx`, and `App.spec.tsx`
- [x] Update `useWorkspaceStore`, `DiffViewer`, `ShelfPanel`, `CommitPanel`, `CommandPalette`, and `App`

## 6. Verification, Archiving & Merge

- [x] Run `npm run format:check && npm run verify`
- [x] Sync canonical specs, archive `007-interactive-shelf-and-hunks`, update `docs/ARCHITECTURE.md`, `docs/PROGRESS.md` (Phase 2 -> 100%), and `CHANGELOG.md`
- [x] Run final `npm run format:check && npm run verify`, merge into `main`, and delete working branch
