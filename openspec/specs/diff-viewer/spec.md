# Specification: Diff Viewer

## Requirements

### Requirement: Structured Diff Parsing & Display

The system SHALL parse unified Git diffs into structured `FileDiff` objects containing hunks, old/new line numbers, line types (`context`, `add`, `delete`), and aligned `SideBySideRow` pairs.

#### Scenario: Render unified diff with line numbers

- **GIVEN** a modified file containing additions, deletions, and context lines
- **WHEN** the Diff Viewer opens the file in `unified` mode
- **THEN** each hunk renders with its header (`@@ ... @@`), old and new line numbers, and semantic color-coded markers

### Requirement: Side-by-Side and Unified Toggle

The Diff Viewer SHALL allow the user to toggle seamlessly between `side-by-side` and `unified` views while preserving the currently inspected file.

#### Scenario: Toggle from Unified to Side-by-Side

- **GIVEN** the Diff Viewer is displaying a file diff in `unified` mode
- **WHEN** the user clicks the `Side-by-Side` toggle button
- **THEN** the viewer re-renders aligned before/after columns with synchronized hunk stats

### Requirement: OS-Independent Untracked File Diffs

`GitCliAdapter` SHALL compute diffs for untracked working tree files without relying on POSIX `/dev/null`, enforcing repository path containment, CRLF normalization, and NUL-byte binary detection on both Linux and Windows.

#### Scenario: Untracked UTF-8 text file diff

- **GIVEN** an untracked UTF-8 text file inside the repository on Linux or Windows
- **WHEN** `getFileDiff` is called for that untracked file
- **THEN** the adapter returns a valid `FileDiff` with `status: "untracked"`, `isBinary: false`, normalized line numbers, and `SideBySideRow` pairs

#### Scenario: Untracked binary file diff

- **GIVEN** an untracked file containing NUL (`0x00`) bytes
- **WHEN** `getFileDiff` is called for that untracked file
- **THEN** the adapter returns `isBinary: true` and an empty `hunks` array without decoding binary bytes as diff lines

### Requirement: View-Isolated Diff State & Hunk Index Reset

The application SHALL maintain isolated diff states for `Git Log`, `Commit`, and `Shelf`, and `DiffViewer` SHALL reset its active hunk index to `0` whenever the inspected file changes while preserving long lines via horizontal scrolling.

#### Scenario: Switching from a multi-hunk file to another file

- **GIVEN** `DiffViewer` is viewing hunk `4/4` of file A
- **WHEN** the user selects file B with 2 hunks
- **THEN** `DiffViewer` resets its hunk indicator to `1/2` and enables `Next hunk`

### Requirement: Hunk & Line-Level Partial Staging, Unstaging & Reverting

`PatchBuilderService` SHALL synthesize valid unified patches for individual hunks or selected changed lines, and `DiffViewer` SHALL support switching between `Unstaged` and `Staged` scopes and triggering hunk or line-level `stage`, `unstage`, and `revert` actions.

#### Scenario: Stage and revert selected lines within a hunk

- **GIVEN** a modified file containing multiple additions or deletions in a single hunk under `Unstaged` scope
- **WHEN** the user selects specific changed lines and triggers `Stage Selected` or `Revert Selected`
- **THEN** only the selected lines are staged into the Git index or reverted in the working tree while unselected changes remain intact
