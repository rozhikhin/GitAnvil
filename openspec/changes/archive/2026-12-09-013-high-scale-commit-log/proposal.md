# Proposal: 013-high-scale-commit-log

## Why

Repositories with 100,000+ commits cannot load their entire history or re-layout the entire DAG in a single synchronous IPC request without causing high memory spikes, IPC payload bloat, or UI freezes. Incremental pagination (`skip`/`limit` + `hasMore`), O(1) indexed DAG layout with cursor continuation, and virtualized infinite scroll keep Git Log snappy at massive scale while preserving exact lane and edge continuity across page boundaries.

## What Changes

- Add shared IPC channel `git:getCommitLogPage`, `DagLayoutCursorSchema`, `GetCommitLogPageRequestSchema`, `CommitLogPageResultSchema`, `skip` / raised `limit` (`5000`) on `CommitFilterSchema`, and optional pagination fields (`hasMoreCommits`, `nextCommitSkip`, `dagCursor`) on `WorkspaceSnapshotSchema`.
- Optimize `DagLayoutService` with indexed lane maps (`expectedHashToLanes`), pre-allocated row output, O(1) `maxLanes` tracking, and cursor-based `computePage` so chunked incremental layout matches single-shot `compute` across 100,000+ commits.
- Extend `CommitFilter` (`skip`), `GetCommitLogUseCase` (`executePage` with `limit + 1` probing), and `GetWorkspaceSnapshotUseCase` (initial page metadata).
- Implement `skip` + 32 MB buffer handling in `GitCliAdapter`, `skip`/`limit` slicing in `DemoRepositoryAdapter`, and `getCommitLogPage` in `createAppContainer` and IPC handlers.
- Add per-tab pagination state (`hasMoreCommits`, `nextCommitSkip`, `dagCursor`, `loadingMoreCommits`), `loadMoreCommits` with race guards, memoized `CommitGraphSvg`, and virtualized near-bottom auto-loading + fallback button in `GitLogView`.
