# ADR-005: Workbench UI Design System

## Status

Accepted (2026-12-09)

## Context

Developers using desktop Git tooling rely on compact information density, clear status colors, distinct tool window rails, working-tree Changelists, and side-by-side diffs.

## Decision

Define a token-based design system in `src/renderer/styles/tokens.css` with a **Dark** default theme (`#1E1F22` canvas, `#2B2D30` surface, `#393B40` borders, `#3574F0` accent, and semantic green/blue/red diff colors) plus a **Light** theme toggle.

## Consequences

- Cohesive, high-density desktop layout with Top Toolbar, Left Tool Stripe, Split Panes, and Status Bar.
- Instant Dark/Light theme switching persisted via `WorkspaceStorePort`.
