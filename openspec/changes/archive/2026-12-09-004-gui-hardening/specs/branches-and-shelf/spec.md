# Delta Spec: Branches & Shelf

## ADDED Requirements

### Requirement: Interactive Tag Navigation & Shelf Diff Preview

Clicking a tag in `BranchesPane` SHALL navigate to and select the tagged commit in `Git Log`, and clicking a file in `ShelfPanel` SHALL display its diff in an integrated `DiffViewer`.

#### Scenario: Inspecting a shelved file diff

- **GIVEN** `ShelfPanel` lists a shelf or stash entry with modified files
- **WHEN** the user clicks a file inside the selected shelf entry
- **THEN** the integrated `DiffViewer` loads and displays that shelved file's diff
