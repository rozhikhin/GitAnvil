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
