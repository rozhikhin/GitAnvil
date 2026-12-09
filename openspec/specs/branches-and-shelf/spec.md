# Specification: Branches & Shelf

## Requirements

### Requirement: Categorized Branches & Tags Tree

The Branches pane SHALL display a dedicated `HEAD` entry, `Local` branches, `Remote` branches, and `Tags` in a searchable tree with ahead/behind indicators, and selecting a branch SHALL filter the commit log to its true ancestor history.

#### Scenario: Filter branches and inspect HEAD in tree

- **GIVEN** a repository with an active `HEAD`, local branches, remote tracking branches, and tags
- **WHEN** the user views the Branches pane or filters by branch name
- **THEN** `HEAD` appears at the top of the tree and clicking any branch filters the Git Log to commits reachable from that branch's tip

### Requirement: Shelf / Stash Inspection

The Shelf tool window SHALL list shelved or stashed change sets with timestamp, branch context, and file preview list.

#### Scenario: Inspect a shelved change set

- **GIVEN** a repository containing at least one Shelf or Git Stash entry
- **WHEN** the user opens the Shelf panel and selects an entry
- **THEN** the panel displays the shelved files and their change statuses

### Requirement: Interactive Tag Navigation & Shelf Diff Preview

Clicking a tag in `BranchesPane` SHALL navigate to and select the tagged commit in `Git Log`, and clicking a file in `ShelfPanel` SHALL display its diff in an integrated `DiffViewer`.

#### Scenario: Inspecting a shelved file diff

- **GIVEN** `ShelfPanel` lists a shelf or stash entry with modified files
- **WHEN** the user clicks a file inside the selected shelf entry
- **THEN** the integrated `DiffViewer` loads and displays that shelved file's diff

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

The system SHALL support merging a branch into `HEAD`, rebasing `HEAD` onto a target branch, cherry-picking a commit onto `HEAD`, reporting conflicts via `CONFLICT_ERROR` and `RepositoryInfo.activeOperation`, continuing an in-progress `merge`, `rebase`, or `cherry-pick` once conflicts are resolved, and aborting an in-progress `merge`, `rebase`, or `cherry-pick`, surfacing `Resolve Conflicts`, `Continue`, and `Abort` controls in the workbench UI and `CommandPalette`.

#### Scenario: Merge conflict resolved and continued or aborted

- **GIVEN** two branches with conflicting edits to the same file
- **WHEN** the user merges the source branch into `HEAD`
- **THEN** the system returns `CONFLICT_ERROR` with `RepositoryInfo.activeOperation` set to `"merge"`, and the user can either resolve all conflicts and execute `continueOperation("merge")` or execute `abortOperation("merge")` to restore the pre-merge state with `activeOperation: null`

### Requirement: Fetch, Pull & Push Operations

The system SHALL support fetching remote refs (with optional `--prune`), pulling remote updates using `merge`, `rebase`, or `ff-only` strategies, and pushing local commits (with optional upstream tracking `-u` and `--force-with-lease`), refreshing branch ahead/behind counts and the commit graph upon completion.

#### Scenario: Push rejected as non-fast-forward then resolved

- **GIVEN** a local branch whose remote tracking branch has diverged with newer commits (`behind > 0`)
- **WHEN** the user executes `push` without `forceWithLease`
- **THEN** the system returns a typed `NON_FAST_FORWARD` `Result` error, and succeeds once the user either pulls remote changes or explicitly retries with `forceWithLease: true`

### Requirement: Remote Sync Progress & Typed Diagnostics

The system SHALL stream remote operation progress events (`operation`, `phase`, `percent`, `finished`) during `fetch`, `pull`, and `push`, and SHALL classify authentication failures as `AUTH_ERROR` and missing remotes or upstreams as `REMOTE_NOT_CONFIGURED`.

#### Scenario: Missing remote configuration rejected cleanly

- **GIVEN** a repository with no configured Git remotes
- **WHEN** the user triggers `fetch`, `pull`, or `push`
- **THEN** the system returns `REMOTE_NOT_CONFIGURED` without hanging for interactive credentials

### Requirement: Interactive Shelf / Git Stash Management

The system SHALL support creating a new Shelf / Git Stash entry (with an explicit name, optional subset of paths, and optional untracked file inclusion), applying or popping an existing shelf entry (classifying conflicts as `CONFLICT_ERROR`), and dropping a shelf entry, refreshing the workspace snapshot after each mutation.

#### Scenario: Create, apply, pop, and drop a shelf entry

- **GIVEN** a repository with uncommitted working tree modifications
- **WHEN** the user creates a shelf entry named `"WIP: parser cleanup"`, then applies or drops it
- **THEN** creating the shelf stores the changes and cleans the targeted paths, applying/popping restores the changes, and dropping removes the entry from `ShelfPanel`
