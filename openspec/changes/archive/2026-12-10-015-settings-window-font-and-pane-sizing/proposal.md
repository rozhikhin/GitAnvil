# Proposal: Separate Settings Window, Global UI Font Size (Ctrl+Wheel), and 50px Minimum Pane Sizing

## Problem Statement

1. **No dedicated Settings window**: Theme is toggled directly from the toolbar, and users have no dedicated settings window for configuring workbench-wide preferences such as UI font size across all panels.
2. **No font size adjustment or Ctrl+Wheel zoom**: The workbench uses a fixed `13px` root font size alongside fixed pixel utilities (`text-[11px]`, `text-[10px]`, `text-[9px]`), and does not support zooming text size via `Ctrl + Mouse Wheel`.
3. **Restrictive minimum pane sizes**: Resizable split panes currently clamp minimum widths to `170px`–`280px` (`BranchesPane`, `GitLogView`, `CommitPanel`, `ShelfPanel`), `FileHistoryBlameModal` has a fixed `w-96` revisions sidebar, and `MergeConflictResolverModal` uses a rigid `grid-cols-3` layout without draggable split handles, preventing users from shrinking containers down to `50px`.

## Proposed Solution

1. **Separate Settings Window**: Add a singleton sandboxed secondary `BrowserWindow` (`Settings — GitAnvil`) opened from `TopToolbar`, `CommandPalette`, and `Ctrl+,`, containing global UI font size controls (`9px`–`24px`, slider, numeric input, `-`/`+` step buttons, `Reset (13px)`, and live preview) with persistence in `JsonWorkspaceStore` and real-time `workspace:settingsChanged` IPC synchronization across windows.
2. **Global UI Font Scaling & Ctrl+Wheel**: Scale both root `rem`-based Tailwind classes (`--ui-font-size`) and pixel-based utility classes (`--ui-font-scale`), adjust `GitLogView` virtualized row height dynamically, and support `Ctrl + Mouse Wheel` (plus `Ctrl+0`, `Ctrl+=`, `Ctrl+-`) across both the main workbench and settings windows while disabling Chromium native page zoom (`setVisualZoomLevelLimits(1, 1)`).
3. **50px Minimum Pane Sizing**: Introduce a shared `paneSizing` helper with `MIN_PANE_SIZE_PX = 50`, update all existing `SplitHandle` resize bounds (`App`, `GitLogView`, `CommitPanel`, `ShelfPanel`), add a `SplitHandle` to `FileHistoryBlameModal`, and convert `MergeConflictResolverModal` to 3 resizable columns with `SplitHandle`s so every container boundary can be dragged down to `50px`.
