# Delta Spec: Diff Viewer

## ADDED Requirements

### Requirement: Side-by-Side and Unified Toggle

The Diff Viewer SHALL allow the user to toggle seamlessly between `side-by-side` and `unified` views while preserving the currently inspected file.

#### Scenario: Toggle from Unified to Side-by-Side

- **GIVEN** the Diff Viewer is displaying a file diff in `unified` mode
- **WHEN** the user clicks the `Side-by-Side` toggle button
- **THEN** the viewer re-renders aligned before/after columns with synchronized hunk stats
