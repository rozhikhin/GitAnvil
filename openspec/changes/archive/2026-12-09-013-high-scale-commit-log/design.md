# Design: 013-high-scale-commit-log

## Architecture & Decisions

- **Indexed O(1) & Cursor-Based DAG Layout (`DagLayoutService`)**:
  - Instead of repeated linear scans over active lanes (`lanes.findIndex(...)`), `DagLayoutService` maintains an index map `expectedHashToLanes: Map<string, number[]>` (sorted ascending) alongside `lanes: (ActiveLaneSlot | null)[]`.
  - `computePage(commits, { cursor, hasMore, restrictToKnownHashes })` hydrates active lane slots, `nextColor`, and `maxLanes` from `cursor` and returns a `DagLayoutCursor` whenever `hasMore` is `true` so subsequent pages continue seamlessly without re-computing earlier rows.
- **`limit + 1` Probing Without Full `rev-list --count`**:
  - `GetCommitLogUseCase.executePage` and `GetWorkspaceSnapshotUseCase` request `limit + 1` commits from `GitRepositoryPort`, slice to `limit`, and determine `hasMore = commits.length > limit` without running expensive full-history count commands.
  - `GitCliAdapter.getCommitLog` uses `--skip=<n>` and `--max-count=<limit+1>` with a 32 MB `maxBufferBytes` ceiling, and skips the hash-search fallback when `skip > 0`.
- **Race-Safe Infinite Scroll in `GitLogView` & `useWorkspaceStore`**:
  - Each tab session tracks `hasMoreCommits`, `nextCommitSkip`, `dagCursor`, and `loadingMoreCommits` independently.
  - `loadMoreCommits` checks both `(repoPath, 'logPage')` and `(repoPath, 'snapshot')` sequence numbers so filter changes, refreshes, or branch mutations discard stale page responses cleanly.
  - `GitLogView` triggers `onLoadMore` automatically when `@tanstack/react-virtual` renders within 40 rows of the loaded tail (guarded against duplicate calls for the same loaded row count) and exposes a manual `Load more commits` fallback button.
