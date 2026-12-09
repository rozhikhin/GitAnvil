# Proposal: 001-walking-skeleton

## Why

GitAnvil needs a complete, verifiable architectural skeleton before adding advanced Git operations (interactive rebase, 3-way merge, blame). Without strict boundaries and a spec-driven baseline, Electron IPC, Git CLI parsing, and UI components quickly tangle.

## What Changes

- Establish Electron + React + TypeScript (`electron-vite`) project scaffolding with strict ESLint architectural boundaries.
- Implement DDD Bounded Contexts (`repository`, `history`, `changes`, `branches`) and pure `DagLayoutService` + `ChangelistManager`.
- Implement `GitCliAdapter` (safe `execFile` execution), `JsonWorkspaceStore`, and rich `DemoRepositoryAdapter` seed data.
- Build Workbench UI (Dark & Light themes, Log + DAG, Commit + Changelists, Diff Viewer, Branches, Shelf, Command Palette).

## Rollback Plan

This is the initial Walking Skeleton on `main`. Rollback is reverting the initial scaffold commit or switching to an empty branch.
