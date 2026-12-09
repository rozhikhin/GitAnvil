# Delta Specification: Diff Viewer

## ADDED Requirements

### Requirement: Hunk & Line-Level Partial Staging, Unstaging & Reverting

`PatchBuilderService` SHALL synthesize valid unified patches for individual hunks or selected changed lines, and `DiffViewer` SHALL support switching between `Unstaged` and `Staged` scopes and triggering hunk or line-level `stage`, `unstage`, and `revert` actions.

#### Scenario: Stage and revert selected lines within a hunk

- **GIVEN** a modified file containing multiple additions or deletions in a single hunk under `Unstaged` scope
- **WHEN** the user selects specific changed lines and triggers `Stage Selected` or `Revert Selected`
- **THEN** only the selected lines are staged into the Git index or reverted in the working tree while unselected changes remain intact
