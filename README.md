# GitAnvil

A cross-platform desktop Git workbench with a compact IDE-grade interface, built with **Electron + React + TypeScript**.

GitAnvil is engineered from day one using **Spec-Driven Development (OpenSpec)**, **Domain-Driven Design (DDD)**, **Hexagonal Architecture (Ports & Adapters)**, and **Test-Driven Development (TDD)**.

## Key Features (Walking Skeleton)

- **Workbench UI**: Dark & Light themes, dedicated Settings window (`Ctrl+,`) with persistent global UI font size (`9px`–`24px`, `Ctrl + Mouse Wheel` zoom across all panels), top toolbar with repository switcher and branch widget, left tool window stripe (`Commit`, `Git Log`, `Shelf`, `Branches`, `Submodules & Worktrees`), flexible split panes resizable down to `50px`, status bar, and `Ctrl+K` Command Palette.
- **Git Log & Interactive DAG**: Deterministic multi-lane SVG commit graph, branch/tag pills, commit filters (search, branch, author), and commit details panel.
- **Commit & Changelists**: Working-tree Changelists (`Default Changelist` + custom changelists), file selection checkboxes, move-to-changelist, commit message subject length indicator (72-char guideline), `Amend`, and pre-commit `TODO`/`FIXME` checks.
- **Diff Viewer**: Instant toggle between **Unified** and **Side-by-Side** layouts, line numbers, semantic diff colors, and hunk navigation.
- **Branches & Shelf**: Searchable tree (`HEAD`, `Local`, `Remote`, `Tags` with ahead/behind indicators) and Shelf / Stash preview tab.
- **Dual Mode**: Launches with an interactive, pre-populated **Demo Workspace** (`demo://gitanvil`) and supports opening any real local Git repository via **Git CLI Adapter**.

## Architecture

```text
src/
├── shared/          # Shared Kernel (Result<T, E>, AppError) & Zod-validated IPC contracts
├── core/            # Pure DDD Domain + Application Use Cases (zero Electron/Node/React deps)
│   ├── repository/  # RepositoryInfo, RepoPath, Ports, GetWorkspaceSnapshotUseCase
│   ├── history/     # Commit, CommitHash, DagLayoutService, GetCommitLogUseCase
│   ├── changes/     # FileChange, FileDiff, ChangelistManager, CommitMessage, CreateCommitUseCase
│   └── branches/    # Branch, BranchRef, Tag, ShelfEntry
├── infrastructure/  # Adapters: GitCliAdapter, JsonWorkspaceStore, DemoRepositoryAdapter
├── main/            # Electron Main process, Composition Root, Zod-validated IPC handlers
├── preload/         # Sandboxed contextBridge exposing typed window.gitAnvil
└── renderer/        # React 19 + Tailwind + Zustand UI (Workbench design system)
```

Architectural boundaries are enforced automatically by ESLint (`eslint.config.mjs`).

## Project Documentation & Progress

- [Architecture Guide](docs/ARCHITECTURE.md)
- [Project Progress & Roadmap Status](docs/PROGRESS.md)
- [Changelog](CHANGELOG.md)
- [OpenSpec Project & Canonical Specs](openspec/project.md)
- [Architecture Decision Records](docs/adr/)

## Supported Platforms & Prerequisites

GitAnvil is designed and tested for **Linux** (`AppImage`, `deb`) and **Windows** (`nsis`, `portable`), verified continuously via dual-OS CI (`ubuntu-latest` and `windows-latest`).

- **Node.js**: 24+ (see `.nvmrc`)
- **Git**: System `git` on Linux, or [Git for Windows](https://gitforwindows.org/) (auto-discovered from standard install directories if not on GUI `PATH`)

## Getting Started

```bash
# Install dependencies
npm install

# Start Electron app in dev mode with HMR
npm run dev

# Run full quality gate (typecheck, lint, OpenSpec validation, tests, build)
npm run verify
```

## Scripts

| Command                     | Description                                                                |
| :-------------------------- | :------------------------------------------------------------------------- |
| `npm run dev`               | Start Electron + Vite dev server                                           |
| `npm run build`             | Build production bundles (`out/main`, `out/preload`, `out/renderer`)       |
| `npm run dist:appimage`     | Build and package Linux `.AppImage` into `dist/`                           |
| `npm run dist:linux`        | Build and package Linux `.AppImage` and `.deb` into `dist/`                |
| `npm run dist:win`          | Build and package Windows NSIS installer and portable `.exe` into `dist/`  |
| `npm run typecheck`         | Type-check Node/Main and Web/Renderer TypeScript projects                  |
| `npm run lint`              | Run ESLint including DDD/Hexagonal boundary checks                         |
| `npm run test`              | Run all unit, integration, and UI tests                                    |
| `npm run test:coverage`     | Run tests with V8 coverage report                                          |
| `npm run openspec:validate` | Validate OpenSpec specs and active change workspaces                       |
| `npm run verify`            | Run all checks (`typecheck`, `lint`, `openspec:validate`, `test`, `build`) |
