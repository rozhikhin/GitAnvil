# Specification Delta: Branches & Shelf

## MODIFIED Requirements

### Requirement: Merge, Rebase, Cherry-Pick & Abort

The system SHALL support merging a branch into `HEAD`, rebasing `HEAD` onto a target branch, cherry-picking a commit onto `HEAD`, reporting conflicts via `CONFLICT_ERROR` and `RepositoryInfo.activeOperation`, continuing an in-progress `merge`, `rebase`, or `cherry-pick` once conflicts are resolved, skipping a paused commit during `rebase` or `cherry-pick`, and aborting an in-progress `merge`, `rebase`, or `cherry-pick`, surfacing `Resolve Conflicts`, `Continue`, `Skip`, and `Abort` controls in the workbench UI and `CommandPalette`.

#### Scenario: Conflict or edit pause continued, skipped, or aborted

- **GIVEN** a repository with an in-progress `rebase` or `cherry-pick`
- **WHEN** the user resolves conflicts and runs `continueOperation`, runs `skipOperation`, or runs `abortOperation`
- **THEN** the operation advances, skips the current commit, or restores the pre-operation state cleanly
