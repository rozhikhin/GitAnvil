# Delta Specification: Branches & Shelf

## ADDED Requirements

### Requirement: Interactive Shelf / Git Stash Management

The system SHALL support creating a new Shelf / Git Stash entry (with an explicit name, optional subset of paths, and optional untracked file inclusion), applying or popping an existing shelf entry (classifying conflicts as `CONFLICT_ERROR`), and dropping a shelf entry, refreshing the workspace snapshot after each mutation.

#### Scenario: Create, apply, pop, and drop a shelf entry

- **GIVEN** a repository with uncommitted working tree modifications
- **WHEN** the user creates a shelf entry named `"WIP: parser cleanup"`, then applies or drops it
- **THEN** creating the shelf stores the changes and cleans the targeted paths, applying/popping restores the changes, and dropping removes the entry from `ShelfPanel`
