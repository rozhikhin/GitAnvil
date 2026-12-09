# Delta Spec: Branches & Shelf

## MODIFIED Requirements

### Requirement: Categorized Branches & Tags Tree

The Branches pane SHALL display a dedicated `HEAD` entry, `Local` branches, `Remote` branches, and `Tags` in a searchable tree with ahead/behind indicators, and selecting a branch SHALL filter the commit log to its true ancestor history.

#### Scenario: Filter branches and inspect HEAD in tree

- **GIVEN** a repository with an active `HEAD`, local branches, remote tracking branches, and tags
- **WHEN** the user views the Branches pane or filters by branch name
- **THEN** `HEAD` appears at the top of the tree and clicking any branch filters the Git Log to commits reachable from that branch's tip
