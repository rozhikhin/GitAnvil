# Delta Spec: Git Log & DAG Graph

## ADDED Requirements

### Requirement: Deterministic Multi-Lane DAG Layout

The domain `DagLayoutService` SHALL compute a deterministic lane index, color index, and parent-child edge list (`straight`, `branch-out`, `merge-in`) for a topologically ordered list of commits.

#### Scenario: Linear and branched commit history

- **GIVEN** a commit history containing a mainline branch, a forked feature branch, and a 2-parent merge commit
- **WHEN** `DagLayoutService.compute(commits)` executes
- **THEN** every commit is assigned a valid non-negative `lane` and `colorIndex`, and merge commits emit edges to all present parent commits without colliding active lanes
