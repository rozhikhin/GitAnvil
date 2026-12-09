# Delta Specification: Repository Workspace

## ADDED Requirements

### Requirement: Remote Sync Toolbar & Recovery Feedback

The workbench `TopToolbar` SHALL expose `Fetch`, `Pull`, and `Push` actions displaying current `behind` and `ahead` counts, `StatusBar` SHALL render live remote sync progress when active, `CommandPalette` SHALL expose remote sync commands, and `App` SHALL offer quick recovery actions on `NON_FAST_FORWARD` and guidance on `AUTH_ERROR`.

#### Scenario: User triggers Fetch/Pull/Push and sees recovery on non-fast-forward

- **GIVEN** an active repository with a configured remote and `ahead`/`behind` indicators
- **WHEN** a `push` fails with `NON_FAST_FORWARD`
- **THEN** the workbench displays the error alert with `Pull` and `Force Push (--force-with-lease)` actions while clearing any active progress indicator
