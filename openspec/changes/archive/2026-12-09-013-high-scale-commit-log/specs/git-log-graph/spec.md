# Specification Delta: Git Log & DAG Graph

## ADDED Requirements

### Requirement: Paginated & Incremental Commit Log Retrieval

`GitRepositoryPort`, `GitCliAdapter`, `DemoRepositoryAdapter`, `GetCommitLogUseCase.executePage`, and `GetWorkspaceSnapshotUseCase` SHALL support cursor-ready commit log pagination via `CommitFilter.skip` and `CommitFilter.limit`, probing `limit + 1` commits to report `hasMore`, `nextSkip`, and `cursor` without scanning the full repository history upfront.

#### Scenario: Fetching consecutive pages from a multi-commit repository

- **GIVEN** a repository with 15 commits and a page limit of 6
- **WHEN** `GetCommitLogUseCase.executePage` is called sequentially starting at `skip: 0`, then `skip: 6`, then `skip: 12`
- **THEN** the first two pages return 6 commits each with `hasMore: true` and a non-null `cursor`, and the final page returns 3 commits with `hasMore: false` and `cursor: null` without duplicate or missing commits

### Requirement: High-Scale & Incremental DAG Layout (100,000+ Commits)

`DagLayoutService` SHALL maintain O(1) indexed lane lookups and support incremental cursor continuation (`computePage`) producing identical lane assignments, `hasIncomingEdge`, `passThroughLanes`, `convergedFromSlots`, `edgesToParents`, and `maxLanes` across page boundaries as single-shot `compute`, scaling cleanly to 100,000+ commits.

#### Scenario: Incremental chunked layout matches single-shot layout and handles 100,000+ commits

- **GIVEN** a branched and merged commit history including a 100,000-commit synthetic DAG
- **WHEN** `DagLayoutService` lays out the history both in a single `compute` pass and incrementally in pages via `computePage`
- **THEN** chunked `computePage` produces identical row layouts across page boundaries and completes 100,000+ commits within the performance budget without stack overflow

### Requirement: Virtualized Infinite Scroll & Race-Safe Page Appending

`GitLogView` SHALL automatically request the next page via `@tanstack/react-virtual` when scrolling near the end of loaded rows (and provide a `Load more commits` fallback), while `useWorkspaceStore` SHALL track pagination per tab and discard stale `getCommitLogPage` responses whenever filters, snapshots, or active tabs change.

#### Scenario: Scrolling or clicking Load more appends commits and cancels on filter change

- **GIVEN** `GitLogView` displays an initial commit page with `hasMore: true`
- **WHEN** the user triggers `Load more commits` or scrolls near the bottom of the virtualized list
- **THEN** the next page appends seamlessly while preserving the active selection, whereas changing a commit filter discards any older in-flight page response
