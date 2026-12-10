# Specification: Repository Workspace

## Requirements

### Requirement: Demo Workspace Startup

The application SHALL provide a built-in interactive Demo Workspace (`demo://gitanvil`) on initial startup when no prior local repository is active, so users can immediately inspect and exercise all workbench panels.

#### Scenario: Application starts with Demo Workspace

- **GIVEN** a fresh application installation with no active local repository
- **WHEN** the renderer requests the initial workspace state via IPC
- **THEN** the system returns `demo://gitanvil` as the active repository with pre-populated commits, branches, tags, changelists, diffs, and shelf entries

### Requirement: Open Local Git Repository

The system SHALL validate any user-selected directory path and open it as an active repository tab only if it is a valid Git repository, preserving existing open tabs and persisting both `openTabs` and recent repositories.

#### Scenario: User opens a valid local repository into a tab

- **GIVEN** a local directory containing a valid `.git` repository while another repository tab is already open
- **WHEN** the user requests to open that repository path
- **THEN** the system loads a `WorkspaceSnapshot`, adds or activates the repository tab in `openTabs`, updates the active repository, and records the repository in persistent recent history

#### Scenario: User attempts to open a non-Git directory

- **GIVEN** an existing directory that is not initialized as a Git repository
- **WHEN** the user requests to open that directory
- **THEN** the system returns a typed `NOT_A_GIT_REPOSITORY` `Result` error without crashing or corrupting the active tab or `openTabs`

### Requirement: Workspace Theme Persistence

The application SHALL support workbench `dark` and `light` themes and persist the user's selection across restarts.

#### Scenario: User toggles theme

- **GIVEN** the workspace is currently using the `dark` theme
- **WHEN** the user switches the theme to `light`
- **THEN** the UI updates immediately via CSS design tokens and persists `light` via `WorkspaceStorePort`

### Requirement: Cross-Platform Repository Path Normalization (Linux & Windows)

`RepoPath` SHALL normalize local paths across Linux and Windows without stripping POSIX `/` or Windows drive roots (`C:\`, `C:/`), and SHALL extract the repository basename for Windows drive paths and UNC shares.

#### Scenario: Normalize Windows drive and UNC paths

- **GIVEN** a Windows path `C:\Users\Alex\Repos\GitAnvil\` or UNC path `\\fileserver\repos\GitAnvil\`
- **WHEN** `RepoPath.create` validates and normalizes the input
- **THEN** trailing separators are trimmed while preserving drive root `C:\` and basename resolves to `GitAnvil`

### Requirement: Cross-Platform Git Executable Discovery & UTF-8 Output

`GitCliRunner` SHALL configure Git for unescaped UTF-8 paths (`core.quotepath=false`, `i18n.logOutputEncoding=UTF-8`) and, on Windows, SHALL fall back to standard Git for Windows installation paths if `git` is absent from `PATH`.

#### Scenario: Windows fallback when git is not on PATH

- **GIVEN** GitAnvil runs on Windows and spawning `git` from `PATH` fails with `ENOENT`
- **WHEN** `GitCliRunner` probes standard Git for Windows candidate paths (`ProgramFiles`, `ProgramFiles(x86)`, `LocalAppData`)
- **THEN** it executes the discovered `git.exe` or returns a clear `GIT_COMMAND_ERROR` instructing the user to install Git

### Requirement: Remote Sync Toolbar & Recovery Feedback

The workbench `TopToolbar` SHALL expose `Fetch`, `Pull`, and `Push` actions displaying current `behind` and `ahead` counts, `StatusBar` SHALL render live remote sync progress when active, `CommandPalette` SHALL expose remote sync commands, and `App` SHALL offer quick recovery actions on `NON_FAST_FORWARD` and guidance on `AUTH_ERROR`.

#### Scenario: User triggers Fetch/Pull/Push and sees recovery on non-fast-forward

- **GIVEN** an active repository with a configured remote and `ahead`/`behind` indicators
- **WHEN** a `push` fails with `NON_FAST_FORWARD`
- **THEN** the workbench displays the error alert with `Pull` and `Force Push (--force-with-lease)` actions while clearing any active progress indicator

### Requirement: Linked Worktree & Submodule Workspace Switching

The repository workspace SHALL validate and open both linked Git worktrees (including demo worktree targets such as `demo://gitanvil-wt-release`) and initialized local Git submodules as repository tabs via `openRepository`, preserving previously open tabs while updating the active branch, repository name, and snapshot state.

#### Scenario: Quick-switch to a linked worktree opens or activates its tab

- **GIVEN** a repository with multiple worktrees open in a tab
- **WHEN** `openRepository` is invoked with a linked worktree path
- **THEN** the workbench opens or activates the target worktree's tab with its branch and workspace snapshot while keeping the original repository tab open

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
