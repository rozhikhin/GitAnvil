# Specification: File History & Annotate (Git Blame)

## ADDED Requirements

### Requirement: File History with Rename Tracking

The system SHALL retrieve per-file commit history via `git log --follow --name-status -- <path>`, recording `pathAtCommit` and `previousPath` across renames so diffs for pre-rename revisions can be loaded accurately while enforcing repository path containment and bounded `limit` parameters (`1..500`).

#### Scenario: Track file history across a rename

- **GIVEN** a tracked file `old.ts` that was modified, renamed to `renamed.ts`, and modified again
- **WHEN** `getFileHistory` is invoked for `renamed.ts`
- **THEN** the returned entries include both post-rename and pre-rename commits, with `status: "renamed"`, `previousPath: "old.ts"`, and `pathAtCommit: "old.ts"` on the earlier commit

### Requirement: Annotate / Git Blame Gutter

The system SHALL execute `git blame --porcelain [<commitHash>] -- <path>`, caching repeated commit metadata per SHA and identifying uncommitted lines (`0{40}`) as `isUncommitted: true`, while enforcing repository path containment.

#### Scenario: Annotate committed and uncommitted lines in porcelain blame

- **GIVEN** a tracked file modified across two commits plus an uncommitted line in the working tree
- **WHEN** `getFileBlame` is invoked for that file
- **THEN** committed lines carry full cached author, timestamp, summary, and SHA metadata, and the uncommitted line has `isUncommitted: true`

### Requirement: File History & Annotate UI with Git Log Navigation

`FileHistoryBlameModal` SHALL provide a `File History` tab (revision list with integrated `DiffViewer` and per-revision `Blame`) and an `Annotate (Blame)` tab (grouped commit gutter with line numbers and click-to-jump into `GitLogView`), launched from `DiffViewer`, `CommitDetailsPane`, `CommitPanel`, and `CommandPalette`.

#### Scenario: Jump from Annotate gutter to commit in Git Log

- **GIVEN** `FileHistoryBlameModal` is open on the `Annotate (Blame)` tab showing committed lines
- **WHEN** the user clicks a committed line's gutter badge
- **THEN** the modal closes and `GitLogView` selects and displays that commit
