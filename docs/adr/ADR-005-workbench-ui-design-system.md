# ADR-005: Workbench UI Design System

## Status

Accepted (2026-12-09)

## Context

Developers using desktop Git tooling rely on compact information density, clear status colors, distinct tool window rails, working-tree Changelists, and side-by-side diffs.

## Decision

Define a token-based design system in `src/renderer/styles/tokens.css` with a **Dark** default theme (`#1E1F22` canvas, `#2B2D30` surface, `#393B40` borders, `#3574F0` accent, and semantic green/blue/red diff colors) plus a **Light** theme toggle. Expose a global UI font size (`9px`–`24px`, default `13px`) via CSS custom properties (`--ui-font-size`, `--ui-font-scale`) configurable from a dedicated Settings window (`?window=settings`) or via `Ctrl + Mouse Wheel` / `Ctrl+0/+/-`, and standardize all resizable `SplitHandle` containers on a `50px` minimum bound (`paneSizing.ts`).

## Consequences

- Cohesive, high-density desktop layout with Top Toolbar, Left Tool Stripe, Split Panes (resizable down to `50px`), and Status Bar.
- Instant Dark/Light theme and global UI font size switching persisted via `WorkspaceStorePort` and synchronized across windows via `workspace:settingsChanged`.
