# ADR-004: Typed IPC Boundary with Sandbox Isolation and Zod Validation

## Status

Accepted (2026-12-09)

## Context

Electron applications that expose Node primitives or unvalidated IPC payloads to the Renderer risk Remote Code Execution (RCE) and brittle runtime type mismatches.

## Decision

1. Enforce `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true` on `BrowserWindow`.
2. Keep `src/preload/index.ts` minimal, exposing only a typed `window.gitAnvil` surface via `contextBridge.exposeInMainWorld`.
3. Validate every IPC request in `src/main/ipc/registerHandlers.ts` with **Zod** schemas defined in `src/shared/ipc/schemas.ts`.
4. Return explicit `Result<T, AppError>` objects instead of throwing raw exceptions across IPC.

## Consequences

- Strong compile-time and runtime safety across process boundaries.
- Renderer components can be tested cleanly by mocking `window.gitAnvil`.
