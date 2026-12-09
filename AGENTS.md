# GitAnvil Agent & Developer Guidelines

This repository follows **Spec-Driven Development (OpenSpec)**, **Test-Driven Development (TDD)**, and **Domain-Driven Design (DDD)** over a **Hexagonal Architecture**.

## Mandatory Workflow

1. **Read Specs First**: Before modifying or adding features, check `openspec/specs/` and `openspec/AGENTS.md`.
2. **Propose via OpenSpec**: Non-trivial changes start with a change folder in `openspec/changes/<change-id>/` containing `proposal.md`, `design.md`, `tasks.md`, and delta `specs/`.
3. **TDD Cycle (Red -> Green -> Refactor)**:
   - Write failing tests first (`tests/unit/` or `tests/integration/`).
   - Implement the minimal pure domain/application logic, then adapters/UI.
   - Refactor and run `npm run verify`.

## Git Branching Workflow

- **`main` is the stable release trunk**: `main` must always pass `npm run verify`. Release packages (`AppImage`, `deb`, `nsis`, `portable`) and version tags (`vX.Y.Z`) are created on `main`.
- **Feature & Fix Branches (from Phase 2 onward)**: Every non-trivial change is developed on a dedicated short-lived branch created from `main`:
  - `feat/<change-id>` (e.g., `feat/005-branch-operations`)
  - `fix/<change-id>`
  - `chore/<slug>` / `refactor/<slug>`
- **Lifecycle**: Branch off `main` -> OpenSpec proposal -> TDD implementation + `npm run verify` -> archive OpenSpec change -> merge back into `main` -> delete the working branch.

## Architectural Boundary Rules (Enforced by ESLint)

- `src/shared/**`: Depends only on `zod`. No `electron`, `node:*`, `react`, `@core`, `@infra`, `@main`, or `@renderer`.
- `src/core/**`: Pure domain & application layer. **Never** import `electron`, `node:*` (`fs`, `path`, `child_process`, `os`), `react`, `@infra/*`, `@main/*`, or `@renderer/*`.
- `src/infrastructure/**`: Implements ports from `src/core/**` and may use Node built-ins (`node:child_process`, `node:fs/promises`, etc.).
- `src/renderer/**`: React UI only. Communicates with Main strictly through `window.gitAnvil` (defined in `src/shared/ipc/api.ts`). Never import `@core/*`, `@infra/*`, `@main/*`, `electron`, or `node:*`.

## Security Rules

- Always spawn `git` via `node:child_process.execFile` or `spawn` with `shell: false` and argument arrays. Never use `exec` or shell string interpolation.
- Always pass `--` before user-controlled file paths in Git commands.
- Never disable `contextIsolation` or `sandbox` or enable `nodeIntegration` in `BrowserWindow`.
