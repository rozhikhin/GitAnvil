# ADR-001: Electron + Vite (`electron-vite`) + React + TypeScript Stack

## Status

Accepted (2026-12-09)

## Context

GitAnvil is a cross-platform desktop Git client designed around a high-density IDE-style Git workbench. We need fast local filesystem and `git` CLI access, native OS dialogs, responsive rendering for large commit graphs and diffs, and a modern React + TypeScript developer experience.

## Decision

Use **Electron** bundled via **`electron-vite`** with **React 19**, **TypeScript (strict)**, **Tailwind CSS**, **Zustand**, and **`@tanstack/react-virtual`**, managed with **`npm`**.

## Alternatives Considered

- **Electron Forge (Vite template)**: Official all-in-one toolchain, but adds extra plugin abstraction over Vite and heavier maker scaffolding at early stages.
- **Tauri**: Smaller binary size, but moves core application logic into Rust instead of unified TypeScript across domain, adapters, and UI.

## Consequences

- Fast HMR in Renderer and fast rebuilds for Main/Preload via a single `electron.vite.config.ts`.
- Unified TypeScript language across `shared`, `core`, `infrastructure`, `main`, `preload`, and `renderer`.
- Packaging targets **Linux** (`AppImage`, `deb`) and **Windows** (`nsis`, `portable`) via `electron-builder.yml` and dual-OS CI verification.
