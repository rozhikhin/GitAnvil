# ADR-002: Domain-Driven Design and Hexagonal Architecture

## Status

Accepted (2026-12-09)

## Context

Desktop Git clients often fail to scale cleanly because `child_process` calls, Electron IPC, and React UI state become tightly coupled. This makes unit testing slow, domain rules implicit, and swapping Git backends difficult.

## Decision

Organize GitAnvil into a **Hexagonal Architecture (Ports & Adapters)** with **Domain-Driven Design (DDD)** Bounded Contexts:

- `src/shared/`: Shared Kernel (`Result<T, E>`, `AppError`) and Zod IPC contracts.
- `src/core/`: Pure domain entities, value objects, aggregates, domain services, ports, and application use cases. Zero dependencies on Electron, Node.js, or React.
- `src/infrastructure/`: Adapters implementing `core` ports (`GitCliAdapter`, `JsonWorkspaceStore`, `DemoRepositoryAdapter`).
- `src/main/`: Composition Root and Electron IPC handlers.
- `src/renderer/`: React UI communicating strictly via `window.gitAnvil`.

Boundary rules are enforced automatically via ESLint `no-restricted-imports`.

## Consequences

- Core business logic (DAG lane layout, Changelists invariants, CommitMessage validation) runs in milliseconds in pure unit tests without Electron or Git binaries.
- Infrastructure adapters can be swapped (e.g., Demo mode vs. Real Git CLI vs. future `dugite`) without touching `core` or `renderer`.
