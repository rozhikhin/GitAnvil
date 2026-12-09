# Delta Spec: Diff Viewer

## ADDED Requirements

### Requirement: View-Isolated Diff State & Hunk Index Reset

The application SHALL maintain isolated diff states for `Git Log`, `Commit`, and `Shelf`, and `DiffViewer` SHALL reset its active hunk index to `0` whenever the inspected file changes while preserving long lines via horizontal scrolling.

#### Scenario: Switching from a multi-hunk file to another file

- **GIVEN** `DiffViewer` is viewing hunk `4/4` of file A
- **WHEN** the user selects file B with 2 hunks
- **THEN** `DiffViewer` resets its hunk indicator to `1/2` and enables `Next hunk`
