# Delta Specification: Repository Workspace (Settings Window, Global Font Size, and 50px Panes)

## ADDED Requirements

### Requirement: Separate Settings Window & Global UI Font Size Persistence

The application SHALL provide a separate Settings window (`Settings — GitAnvil`) accessible from `TopToolbar`, `CommandPalette`, and `Ctrl+,`, allowing users to configure a global UI font size (`9px` to `24px`, default `13px`) that scales all workbench panels, persists via `WorkspaceStorePort`, and synchronizes live across open windows.

#### Scenario: User opens Settings window and updates global UI font size

- **GIVEN** the main workbench window is open with default `uiFontSize` `13`
- **WHEN** the user opens the Settings window and changes the UI font size to `17`
- **THEN** the preference is validated, persisted via `WorkspaceStorePort`, broadcast over `workspace:settingsChanged`, and applied immediately to all panels via `--ui-font-size` and `--ui-font-scale`

### Requirement: Ctrl + Mouse Wheel Font Size Scaling

The workbench and Settings windows SHALL adjust the global UI font size by `1px` per step when the user scrolls the mouse wheel while holding `Ctrl` (`deltaY < 0` increases, `deltaY > 0` decreases within `9..24px`) and reset to `13px` on `Ctrl+0`, persisting and synchronizing the updated size.

#### Scenario: User scrolls with Ctrl + Mouse Wheel

- **GIVEN** the workbench is rendered at `13px` UI font size
- **WHEN** the user triggers a `wheel` event with `ctrlKey: true` and `deltaY < 0`
- **THEN** the default browser zoom is prevented, `uiFontSize` increments to `14`, CSS custom properties update immediately, and `setUiFontSize` persists the new value

### Requirement: Flexible Pane Sizing Down to 50px

Every resizable split container in the workbench and inspection modals (`BranchesPane`, `GitLogView`, `CommitPanel`, `ShelfPanel`, `FileHistoryBlameModal`, and `MergeConflictResolverModal`) SHALL allow dragging or keyboard-resizing adjacent pane boundaries down to a minimum size of `50px` without enforcing higher minimum width or height limits.

#### Scenario: User drags split handle to shrink a pane to 50px

- **GIVEN** a workbench view or modal with resizable containers
- **WHEN** the user drags or uses keyboard arrows on a `SplitHandle` to shrink a panel below `170px`
- **THEN** the panel width or height shrinks smoothly down to `50px` and clamps at `50px` without stopping at legacy `170px`–`280px` minimums
