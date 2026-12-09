# Design: 006-remote-sync

## Key Decisions

1. **Streaming Progress Without Polling**: `GitCliRunner.runWithProgress` uses `node:child_process.spawn` (`shell: false`, `windowsHide: true`, `GIT_TERMINAL_PROMPT=0`, `GIT_EDITOR=true`, `LC_ALL=C`) and streams `stderr` lines to `parseGitProgressLine`, forwarding structured `RemoteProgressEvent` messages over `webContents.send` to the renderer.
2. **Typed Remote Error Classification**: `GitErrorClassifier` maps deterministic `LC_ALL=C` Git outputs to `AUTH_ERROR` (HTTP 401/403, publickey denied, credential prompt failure), `NON_FAST_FORWARD` (rejected push, fetch first, non-ff pull), or `REMOTE_NOT_CONFIGURED` (missing upstream or remote).
3. **Guaranteed Progress Completion**: Both `GitCliAdapter` and `DemoRepositoryAdapter` emit a final `{ finished: true }` progress event inside a `finally` block so the UI progress indicator never remains stuck on error or cancellation.
4. **Safe Force Push & Non-Interactive Pull**: Force push uses `--force-with-lease` rather than blind `--force`; merge pulls pass `--no-edit` to avoid interactive editor hangs.
