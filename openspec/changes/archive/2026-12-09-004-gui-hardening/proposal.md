# Proposal: 004-gui-hardening

## Why

A full end-to-end GUI audit uncovered 22 usability, visual, state-isolation, keyboard-navigation, and accessibility defects across the Workbench, DAG SVG renderer, Diff Viewer, Commit Panel, Branches Pane, Shelf Panel, and Electron startup.

## What Changes

- **Continuous DAG Geometry**: Track `hasIncomingEdge`, `passThroughLanes`, and `convergedFromSlots` in `DagLayoutService` so `CommitGraphSvg` draws gap-free vertical/curved edges without phantom upper lines or mismatched colors.
- **Isolated View Diffs & Race-Safe Filtering**: Separate `logDiff`, `commitDiff`, and `shelfDiff` state with monotonic request sequence counters, debounced search filtering, and complete `Refresh`.
- **Keyboard, Shortcuts & Command Palette**: Layout-independent `e.code` shortcuts (`KeyK`, `Digit9`, `Digit0`), full `ArrowUp`/`ArrowDown`/`Enter`/focus-trap in `CommandPalette`, focus-following `ArrowUp`/`ArrowDown` in virtualized `GitLogView`, and `Ctrl+Enter` + real `Amend` in `CommitPanel`.
- **Layout, Accessibility & Interactive Previews**: Draggable `SplitHandle` panes, horizontal diff scrolling without mid-word wrapping, `FilePathLabel` filename-first truncation, interactive `ShelfPanel` diff preview, clickable `Tags` in `BranchesPane`, WAI-ARIA roles/`focus-visible`, theme-matched `BrowserWindow` startup background, and Linux `.desktop` metadata.

## Rollback Plan

Revert the `004-gui-hardening` commit on `main`.
