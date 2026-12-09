# Proposal: 006-remote-sync

## Why

After completing local branch operations (`005-branch-operations`), Phase 2 requires remote synchronization workflows so users can fetch, pull, and push commits with live progress feedback, accurate ahead/behind counts, and clear typed diagnostics for authentication or non-fast-forward rejections.

## What Changes

- **Shared Kernel & IPC**: Add `AUTH_ERROR`, `NON_FAST_FORWARD`, and `REMOTE_NOT_CONFIGURED` error codes, `remotes` on `RepositoryInfo`, `RemoteProgressEvent` streaming channel (`git:remoteProgress`), and Zod-validated `git:fetch`, `git:pull`, and `git:push` IPC contracts.
- **Pure DDD Core**: Add `RemoteSyncUseCase` validating remotes, branch refs, and detached `HEAD` guards, forwarding progress callbacks, and refreshing the workspace snapshot.
- **Infrastructure Adapters**: Add streaming `GitCliRunner.runWithProgress` (via `spawn`, `shell: false`), `GitProgressParser`, extended `GitErrorClassifier`, and `fetch` / `pull` / `push` implementations in both `GitCliAdapter` and `DemoRepositoryAdapter`.
- **Workbench UI**: Add `Fetch`, `Pull` (with `behind` badge), and `Push` (with `ahead` badge) controls in `TopToolbar`, live progress indicator in `StatusBar`, remote sync actions in `CommandPalette`, and `NON_FAST_FORWARD` / `AUTH_ERROR` recovery actions in `App`.

## Rollback Plan

Revert the `006-remote-sync` merge commit on `main`.
