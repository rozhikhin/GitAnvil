# Specification: Merge Conflict Resolver

## ADDED Requirements

### Requirement: 3-Way Conflict Inspection

The system SHALL inspect unmerged index stages (`:1:` Base, `:2:` Ours, `:3:` Theirs) and working-tree conflict markers (`diff2` and `diff3`) for any conflicted file, classifying `content`, `deleted-by-us`, `deleted-by-them`, `both-deleted`, and `binary` conflicts while preserving line-ending metadata (`\n` vs `\r\n`) and enforcing repository path containment.

#### Scenario: Inspect 3-way text conflict with index stages and markers

- **GIVEN** a repository with an in-progress merge, rebase, or cherry-pick conflict in a UTF-8 text file
- **WHEN** `getConflictDetails` is invoked for that file
- **THEN** the system returns Base (`:1:`), Ours (`:2:`), Theirs (`:3:`), working-tree content, detected EOL, and parsed `common` and `conflict` segments

#### Scenario: Reject non-conflicted or escaping path

- **GIVEN** a file path that is not unmerged in the Git index or escapes the repository root
- **WHEN** `getConflictDetails` is invoked
- **THEN** the system returns a typed `VALIDATION_ERROR` without reading outside the repository

### Requirement: Block-Level & Manual Conflict Resolution

`ConflictParserService` and `MergeConflictResolverModal` SHALL support accepting individual conflict blocks (`ours`, `theirs`, `both-ours-first`, `both-theirs-first`), bulk-accepting all blocks (`Accept All Yours`, `Accept All Theirs`), inspecting `:1:` Base content, and manually editing the resolved output while rejecting saves that still contain unresolved conflict markers unless explicitly overridden.

#### Scenario: Resolve multi-block conflict and reject leftover markers

- **GIVEN** a conflicted text file containing two conflict blocks
- **WHEN** the user resolves block 1 with `ours` and block 2 with `theirs` without leaving `<<<<<<<`, `=======`, or `>>>>>>>` markers
- **THEN** `synthesizeResolvedContent` produces clean merged content, whereas attempting to save content containing unresolved markers fails with `VALIDATION_ERROR`

### Requirement: Mark Resolved, Binary & Delete Conflict Handling

The system SHALL write resolved text files with their original line endings and stage them with `git add -- <path>`, and SHALL support resolving `binary` and `modify/delete` conflicts via `ours`, `theirs`, or `delete` (`git rm -f -- <path>`) modes, refreshing the workspace snapshot afterwards.

#### Scenario: Resolve binary and modify/delete conflicts

- **GIVEN** a repository containing a NUL-byte binary conflict or a `deleted-by-them` conflict
- **WHEN** the user resolves the binary conflict using `theirs` or the delete conflict using `delete`
- **THEN** Git stages or removes the file accordingly and the refreshed snapshot clears its `conflicted` status

### Requirement: Continue In-Progress Merge, Rebase & Cherry-Pick

The system SHALL support continuing an in-progress `merge`, `rebase`, or `cherry-pick` once all conflicted files are resolved, rejecting continuation with `CONFLICT_ERROR` if any unmerged files remain and surfacing subsequent conflicts if the next replayed commit conflicts.

#### Scenario: Continue blocked until conflicts resolved, then succeeds

- **GIVEN** an in-progress `merge` or `rebase` with one remaining conflicted file
- **WHEN** `continueOperation` is called before resolving the file
- **THEN** the system returns `CONFLICT_ERROR`, and once the file is resolved via `resolveConflict`, calling `continueOperation` completes the operation with `activeOperation: null`
