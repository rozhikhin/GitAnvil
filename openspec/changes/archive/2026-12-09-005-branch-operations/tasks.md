# Tasks: 005-branch-operations

## 1. Branch & OpenSpec

- [x] Create `feat/005-branch-operations` branch off `main`
- [x] Author `005-branch-operations` proposal, design, tasks, and delta specs and validate via `npm run openspec:validate`

## 2. Shared Kernel & IPC (TDD)

- [x] Write failing schema tests in `tests/unit/shared/ipcSchemas.spec.ts`
- [x] Add `DIRTY_WORKING_TREE`, `BRANCH_NOT_MERGED`, `ActiveGitOperation`, new channels, Zod schemas, and `GitAnvilApi` methods

## 3. Pure DDD Core (TDD)

- [x] Write failing unit tests in `BranchRef.spec.ts` and `BranchOperationsUseCases.spec.ts`
- [x] Strengthen `BranchRef`, extend `RepositoryInfo` and `GitRepositoryPort`, and implement `CheckoutUseCase`, `CreateBranchUseCase`, `DeleteBranchUseCase`, and `IntegrateBranchUseCase`

## 4. Infrastructure Adapters (TDD)

- [x] Write failing unit tests in `GitErrorClassifier.spec.ts`, `StoreAndDemo.spec.ts`, and real Git integration tests in `GitCliAdapter.branchOps.integration.spec.ts`
- [x] Update `GitCliRunner`, implement `GitErrorClassifier`, `GitCliAdapter` branch operations + `activeOperation`, and `DemoRepositoryAdapter` parity

## 5. Main, Preload & Renderer UI (TDD)

- [x] Wire `container.ts`, `registerHandlers.ts`, `preload/index.ts`, `gitAnvilClient.ts`, and `container.integration.spec.ts`
- [x] Write failing UI/store tests in `BranchesPane.spec.tsx`, `GitLogView.spec.tsx`, `CommandPalette.spec.tsx`, and `App.spec.tsx`
- [x] Update `useWorkspaceStore`, add `BranchDialog`, update `BranchesPane`, `CommitDetailsPane`, `GitLogView`, `CommandPalette`, and `App`

## 6. Verification, Archiving & Merge

- [x] Run `npm run format:check && npm run verify`
- [x] Update canonical specs, archive `005-branch-operations`, update `docs/ARCHITECTURE.md`, `docs/PROGRESS.md`, and `CHANGELOG.md`
- [x] Run final `npm run format:check && npm run verify`, merge `feat/005-branch-operations` into `main`, and delete working branch
