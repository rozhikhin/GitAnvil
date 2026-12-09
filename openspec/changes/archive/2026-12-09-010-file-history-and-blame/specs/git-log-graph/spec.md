# Specification Delta: Git Log & DAG Graph

## MODIFIED Requirements

### Requirement: Commit Details Inspection

Selecting a commit in the Git Log table SHALL display its full hash, author, timestamp, full commit message, ref badges, and list of modified files (each exposing `History` and `Annotate` actions), and the commit table SHALL support column headers and `ArrowUp`/`ArrowDown` keyboard navigation.

#### Scenario: User selects and navigates commits

- **GIVEN** the Git Log table displays commits with `Commit`, `Author`, `Date`, and `Hash` column headers
- **WHEN** the user selects a commit row or presses `ArrowDown`/`ArrowUp`
- **THEN** the Commit Details pane displays the full SHA hash, ref badges, metadata, and file list with `History` and `Blame` triggers for the newly selected commit
