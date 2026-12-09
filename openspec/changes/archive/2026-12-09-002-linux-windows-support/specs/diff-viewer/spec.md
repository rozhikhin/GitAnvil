# Delta Spec: Diff Viewer

## ADDED Requirements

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
