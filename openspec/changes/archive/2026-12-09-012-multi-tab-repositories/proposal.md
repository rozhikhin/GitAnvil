# Proposal: 012-multi-tab-repositories

## Why

Developers frequently inspect and coordinate changes across multiple local repositories, linked Git worktrees, submodules, and the built-in Demo Workspace at the same time. Switching repositories currently replaces the single active snapshot, clearing active tool tabs, log filters, selected commits, and diff previews. Supporting multi-tab repository workspaces kicks off Phase 4 (Polish & Distribution) with instant, race-safe tab switching and persistent tab restoration.

## What Changes

- Add shared IPC contracts (`workspace:activateTab`, `workspace:closeTab`, `WorkspaceTabSchema`, `openTabs` on `InitialWorkspaceStateSchema`, `ActivateTabRequestSchema`, `CloseTabRequestSchema`, `TabMutationResultSchema`) and expose them via preload and `gitAnvilClient`.
- Add `WorkspaceTabRecord`, `WorkspaceTabManager` (canonical `RepoPath` deduplication, tab opening, activation, adjacent/Demo-fallback closing, keyboard navigation helpers), and `ManageWorkspaceTabsUseCase`, extending `WorkspaceStorePort` with `openTabs` and `saveTabs`.
- Update `JsonWorkspaceStore` with serialized writes, legacy `workspace.json` migration, and `openTabs` persistence; update `DemoRepositoryAdapter` so simultaneous Demo and Demo worktree tabs resolve distinct `HEAD` branches; update `createAppContainer` to validate persisted tabs at startup and expose tab lifecycle operations.
- Refactor `useWorkspaceStore` to maintain isolated `TabSessionState` per repository path with monotonic sequence race guards and `remoteProgress` routing, add `RepoTabBar`, layout-independent `Ctrl+Tab` / `Ctrl+Shift+Tab` / `Ctrl+1..9` / `Ctrl+W` shortcuts, and `CommandPalette` tab actions.
