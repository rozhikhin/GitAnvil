# Delta Specification: Branches & Shelf

## ADDED Requirements

### Requirement: Checkout Branch & Detached Commit

The system SHALL allow checking out an existing local branch, a remote tracking branch (reusing or creating a local tracking branch), or a specific commit in detached `HEAD` mode, and SHALL reject checkout with `DIRTY_WORKING_TREE` when uncommitted local changes would be overwritten.

#### Scenario: Checkout local branch cleanly

- **GIVEN** a repository on `main` with a clean working tree and another local branch `feature/alpha`
- **WHEN** the user executes `checkout` targeting `feature/alpha`
- **THEN** `HEAD` moves to `feature/alpha`, `isDetachedHead` is `false`, and the refreshed workspace snapshot reflects `feature/alpha` as active

#### Scenario: Checkout fails due to dirty working tree

- **GIVEN** a repository with uncommitted modifications in a file that differs on the target branch
- **WHEN** the user executes `checkout` targeting that branch
- **THEN** the system returns a typed `DIRTY_WORKING_TREE` `Result` error and leaves `HEAD` unchanged

### Requirement: Create Branch

The system SHALL validate new branch names using `BranchRef`, reject duplicate local branch names, and create a branch from `HEAD` or an explicit `startPoint` either with immediate checkout or without switching `HEAD`.

#### Scenario: Create branch without switching HEAD

- **GIVEN** a repository currently checked out on `main`
- **WHEN** the user creates branch `feature/draft` with `checkout: false`
- **THEN** `feature/draft` appears in local branches while `HEAD` remains on `main`

#### Scenario: Reject invalid branch name

- **GIVEN** an active repository
- **WHEN** the user attempts to create a branch named `-bad` or `feat..broken`
- **THEN** `BranchRef` rejects the input with `VALIDATION_ERROR` without invoking Git

### Requirement: Delete Branch

The system SHALL prevent deleting the currently checked-out `HEAD` branch, perform safe merged-only deletion (`-d`) by default returning `BRANCH_NOT_MERGED` when unmerged, and allow explicit force deletion (`-D`).

#### Scenario: Safe delete blocked on unmerged branch then forced

- **GIVEN** a local branch `feature/unmerged` containing commits not reachable from `HEAD`
- **WHEN** the user attempts safe deletion (`force: false`)
- **THEN** the system returns `BRANCH_NOT_MERGED` and preserves `feature/unmerged`, whereas retrying with `force: true` deletes the branch

### Requirement: Merge, Rebase, Cherry-Pick & Abort

The system SHALL support merging a branch into `HEAD`, rebasing `HEAD` onto a target branch, cherry-picking a commit onto `HEAD`, reporting conflicts via `CONFLICT_ERROR` and `RepositoryInfo.activeOperation`, and aborting an in-progress `merge`, `rebase`, or `cherry-pick`.

#### Scenario: Merge conflict detected and aborted

- **GIVEN** two branches with conflicting edits to the same file
- **WHEN** the user merges the source branch into `HEAD`
- **THEN** the system returns `CONFLICT_ERROR`, `RepositoryInfo.activeOperation` reports `"merge"`, and executing `abortOperation("merge")` restores the pre-merge state with `activeOperation: null`
