# Design: 004-gui-hardening

## Key Decisions

1. **DAG Slot Fidelity**: `DagLayoutService` emits `hasIncomingEdge`, `passThroughLanes: GraphLaneSlot[]`, and `convergedFromSlots: GraphLaneSlot[]` computed from the active lanes BEFORE updating the row's outgoing edges, eliminating all phantom upper lines and vertical gaps.
2. **State Isolation & Race Guards**: `useWorkspaceStore` tracks independent diff slices per tool window (`logDiff`, `commitDiff`, `shelfDiff`) and increments per-channel request sequence counters before IPC calls so stale responses are ignored.
3. **Virtualization + jsdom Compatibility**: `GitLogView` uses `@tanstack/react-virtual` (`useVirtualizer` with `initialRect: { width: 800, height: 600 }`) so both Electron Chromium and Vitest jsdom render rows deterministically.
4. **Real Amend & Shelf Diffs**: `CommitRequestSchema` and `CreateCommitUseCase` permit empty `paths` when `amend === true`; `GitCliAdapter` and `DemoRepositoryAdapter` support both message-only amend and stash/shelf diff inspection (`stashRef`).
5. **Layout-Independent Shortcuts**: Global hotkeys match `KeyboardEvent.code` (`KeyK`, `Digit9`, `Digit0`) so shortcuts work identically across English, Russian, and other keyboard layouts.
