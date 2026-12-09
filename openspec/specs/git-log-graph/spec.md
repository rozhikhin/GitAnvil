# Specification: Git Log & DAG Graph

## Requirements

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

### Requirement: Commit Details Inspection

Selecting a commit in the Git Log table SHALL display its full hash, author, timestamp, full commit message, ref badges, and list of modified files (each exposing `History` and `Annotate` actions), and the commit table SHALL support column headers and `ArrowUp`/`ArrowDown` keyboard navigation.

#### Scenario: User selects and navigates commits

- **GIVEN** the Git Log table displays commits with `Commit`, `Author`, `Date`, and `Hash` column headers
- **WHEN** the user selects a commit row or presses `ArrowDown`/`ArrowUp`
- **THEN** the Commit Details pane displays the full SHA hash, ref badges, metadata, and file list with `History` and `Blame` triggers for the newly selected commit

### Requirement: Commit-Level Branch Actions

The Git Log and Commit Details UI SHALL expose actions on the selected commit to checkout that commit (detached `HEAD`), create a new branch starting at that commit, or cherry-pick that commit onto the active branch, as well as branch and abort commands in the Command Palette.

#### Scenario: Cherry-pick and create branch from selected commit

- **GIVEN** a commit is selected in `GitLogView` and displayed in `CommitDetailsPane`
- **WHEN** the user triggers `New Branch` or `Cherry-Pick` for that commit
- **THEN** the corresponding branch operation executes using that commit's hash and updates the DAG and workspace snapshot
