# Specification Delta: Branches & Shelf

## MODIFIED Requirements

### Requirement: Merge, Rebase, Cherry-Pick & Abort

The system SHALL support merging a branch into `HEAD`, rebasing `HEAD` onto a target branch, cherry-picking a commit onto `HEAD`, reporting conflicts via `CONFLICT_ERROR` and `RepositoryInfo.activeOperation`, continuing an in-progress `merge`, `rebase`, or `cherry-pick` once conflicts are resolved, and aborting an in-progress `merge`, `rebase`, or `cherry-pick`, surfacing `Resolve Conflicts`, `Continue`, and `Abort` controls in the workbench UI and `CommandPalette`.

#### Scenario: Merge conflict resolved and continued or aborted

- **GIVEN** two branches with conflicting edits to the same file
- **WHEN** the user merges the source branch into `HEAD`
- **THEN** the system returns `CONFLICT_ERROR` with `RepositoryInfo.activeOperation` set to `"merge"`, and the user can either resolve all conflicts and execute `continueOperation("merge")` or execute `abortOperation("merge")` to restore the pre-merge state with `activeOperation: null`
