# Delta Spec: Commit & Changelists

## ADDED Requirements

### Requirement: Changelists Management

The system SHALL organize uncommitted working tree changes into named Changelists, always guaranteeing the existence of `Default Changelist` (`id: "default"`).

#### Scenario: Create custom changelist and move file

- **GIVEN** an active workspace containing `Default Changelist` with at least one file
- **WHEN** the user creates a new changelist named `Refactor DAG` and moves a file into it
- **THEN** the file appears exclusively in `Refactor DAG` and disappears from `Default Changelist`
