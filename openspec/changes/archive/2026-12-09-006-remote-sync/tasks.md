# Tasks: 006-remote-sync

## 1. Branch & OpenSpec

- [x] Create `feat/006-remote-sync` branch off `main`
- [x] Author `006-remote-sync` proposal, design, tasks, and delta specs and validate via `npm run openspec:validate`

## 2. Shared Kernel & IPC (TDD)

- [x] Write failing schema/error tests in `tests/unit/shared/ipcSchemas.spec.ts`
- [x] Add `AUTH_ERROR`, `NON_FAST_FORWARD`, `REMOTE_NOT_CONFIGURED`, `remotes`, progress channel/schema, and `fetch`/`pull`/`push`/`onRemoteProgress` on `GitAnvilApi`

## 3. Pure DDD Core (TDD)

- [x] Write failing tests in `tests/unit/core/RemoteSyncUseCase.spec.ts`
- [x] Extend `RepositoryInfo` and `GitRepositoryPort` and implement `RemoteSyncUseCase`

## 4. Infrastructure Adapters (TDD)

- [x] Write failing tests in `GitProgressParser.spec.ts`, `GitErrorClassifier.spec.ts`, `StoreAndDemo.spec.ts`, and `GitCliAdapter.remoteSync.integration.spec.ts`
- [x] Implement `GitCliRunner.runWithProgress`, `GitProgressParser`, extended `GitErrorClassifier`, `GitCliAdapter` remote sync, and `DemoRepositoryAdapter` remote sync

## 5. Main, Preload & Renderer UI (TDD)

- [x] Wire `container.ts`, `registerHandlers.ts`, `preload/index.ts`, `gitAnvilClient.ts`, and `container.integration.spec.ts`
- [x] Write failing UI tests in `CommandPalette.spec.tsx` and `App.spec.tsx`
- [x] Update `useWorkspaceStore`, `TopToolbar`, `StatusBar`, `CommandPalette`, and `App`

## 6. Verification, Archiving & Merge

- [x] Run `npm run format:check && npm run verify`
- [x] Sync canonical specs, archive `006-remote-sync`, update `docs/ARCHITECTURE.md`, `docs/PROGRESS.md`, and `CHANGELOG.md`
- [x] Run final `npm run format:check && npm run verify`, merge into `main`, and delete working branch
