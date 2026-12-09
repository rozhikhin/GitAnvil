# Tasks: 001-walking-skeleton

## 1. Repository & Toolchain

- [x] Initialize Git on `main`, `.gitignore`, `.editorconfig`, `.prettierrc.json`, `README.md`, `AGENTS.md`, CI workflow
- [x] Configure `package.json`, `electron.vite.config.ts`, `tsconfig*.json`, `vitest.config.ts`, `eslint.config.mjs`
- [x] Verify toolchain config (`npm run typecheck`, `npm run lint`)

## 2. OpenSpec & ADRs

- [x] Author 5 ADRs under `docs/adr/`
- [x] Author `openspec/config.yaml`, `openspec/project.md`, `openspec/AGENTS.md`, and 5 canonical specs
- [x] Validate OpenSpec structure (`npm run openspec:validate`)

## 3. Shared Kernel & Pure DDD Core (TDD)

- [x] Write & pass unit tests for `Result`, `AppError`, and Zod IPC schemas
- [x] Write & pass unit tests for `RepoPath`, `CommitHash`, `BranchRef`, `CommitMessage`
- [x] Write & pass unit tests for `DagLayoutService` and `ChangelistManager`
- [x] Write & pass unit tests for `GetWorkspaceSnapshotUseCase`, `GetCommitLogUseCase`, `CreateCommitUseCase`
- [x] Verify core layer (`npm run test:unit`, `npm run lint`)

## 4. Infrastructure Adapters & Real Git Integration (TDD)

- [x] Write & pass unit tests for `GitStatusParser`, `GitLogParser`, `GitBranchParser`, `GitDiffParser`
- [x] Implement `GitCliRunner`, `GitCliAdapter`, `JsonWorkspaceStore`, and `DemoRepositoryAdapter`
- [x] Write & pass real temporary Git repository integration tests (`npm run test:integration`)

## 5. Electron Main, Preload & Workbench UI (TDD)

- [x] Implement `src/main/container.ts`, `registerHandlers.ts`, `index.ts`, and `src/preload/index.ts`
- [x] Implement UI design tokens, Workbench Shell, Log + SVG DAG, Commit + Changelists, Diff Viewer, Branches, Shelf, Command Palette
- [x] Write & pass React Testing Library UI tests (`tests/unit/renderer/*.spec.tsx`)
- [x] Verify full project (`npm run verify` and `npm run test:coverage`)
