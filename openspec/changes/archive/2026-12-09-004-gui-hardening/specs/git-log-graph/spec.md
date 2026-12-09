# Delta Spec: Git Log & DAG Graph

## MODIFIED Requirements

### Requirement: Deterministic Multi-Lane DAG Layout

The domain `DagLayoutService` SHALL compute a deterministic lane index, color index, `hasIncomingEdge` flag, `passThroughLanes` slots (with preserved branch color indices), `convergedFromSlots`, and parent-child edge list (`straight`, `branch-out`, `merge-in`) so the SVG graph renders continuously with zero gaps or phantom lines.

#### Scenario: Linear, branched, and root commit rendering

- **GIVEN** a commit history containing a tip merge commit, parallel branches, and a root commit
- **WHEN** `DagLayoutService.compute(commits)` computes rows for `CommitGraphSvg`
- **THEN** tip commits have `hasIncomingEdge: false` and no phantom upper lines, while all non-tip and root commits have `hasIncomingEdge: true` and continuous pass-through lane colors

### Requirement: Commit Filtering

The Git Log view SHALL debounce text/author filter inputs, guard against out-of-order async responses, and automatically select a visible commit or clear details when the filter changes.

#### Scenario: User filters commits with rapid typing

- **GIVEN** the user types a multi-character search query in Git Log
- **WHEN** the debounced filter executes
- **THEN** only the latest filter result updates the commit graph and Commit Details stays synchronized with the filtered list
