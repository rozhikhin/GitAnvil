# Delta Specification: Git Log & DAG Graph

## ADDED Requirements

### Requirement: Commit-Level Branch Actions

The Git Log and Commit Details UI SHALL expose actions on the selected commit to checkout that commit (detached `HEAD`), create a new branch starting at that commit, or cherry-pick that commit onto the active branch, as well as branch and abort commands in the Command Palette.

#### Scenario: Cherry-pick and create branch from selected commit

- **GIVEN** a commit is selected in `GitLogView` and displayed in `CommitDetailsPane`
- **WHEN** the user triggers `New Branch` or `Cherry-Pick` for that commit
- **THEN** the corresponding branch operation executes using that commit's hash and updates the DAG and workspace snapshot
