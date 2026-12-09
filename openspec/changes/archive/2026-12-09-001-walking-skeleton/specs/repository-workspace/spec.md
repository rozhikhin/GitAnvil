# Delta Spec: Repository Workspace

## ADDED Requirements

### Requirement: Demo Workspace Startup

The application SHALL provide a built-in interactive Demo Workspace (`demo://gitanvil`) on initial startup when no prior local repository is active, so users can immediately inspect and exercise all workbench panels.

#### Scenario: Application starts with Demo Workspace

- **GIVEN** a fresh application installation with no active local repository
- **WHEN** the renderer requests the initial workspace state via IPC
- **THEN** the system returns `demo://gitanvil` as the active repository with pre-populated commits, branches, tags, changelists, diffs, and shelf entries
