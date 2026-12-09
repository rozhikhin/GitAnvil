# Design: 001-walking-skeleton

## Architecture

- **Hexagonal Core (`src/core/`)**: Pure TypeScript modules defining entities, value objects, domain services, ports (`GitRepositoryPort`, `WorkspaceStorePort`), and application use cases. Zero dependencies on `electron`, `node:*`, or `react`.
- **Shared Kernel & IPC (`src/shared/`)**: `Result<T, E>`, `AppError`, `IPC_CHANNELS`, and Zod schemas shared by Main and Renderer.
- **Infrastructure (`src/infrastructure/`)**:
  - `GitCliAdapter` wrapping `node:child_process.execFile('git', args, { shell: false })` with machine-readable parsers.
  - `DemoRepositoryAdapter` providing an interactive in-memory repository (`demo://gitanvil`).
  - `JsonWorkspaceStore` persisting recent repos, theme, and Changelist assignments.
- **Electron Shell (`src/main/`, `src/preload/`)**: Sandboxed `BrowserWindow`, Zod-validated IPC handlers, typed `window.gitAnvil` bridge.
- **Workbench UI (`src/renderer/`)**: Tokenized CSS design system (`tokens.css`) + Zustand store + modular feature components.
