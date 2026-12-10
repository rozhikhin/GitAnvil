# Design: Separate Settings Window, Global UI Font Size (Ctrl+Wheel), and 50px Minimum Pane Sizing

## Shared Contracts (`src/shared/ipc/`)

- `schemas.ts`:
  - Export `MIN_UI_FONT_SIZE = 9`, `MAX_UI_FONT_SIZE = 24`, `DEFAULT_UI_FONT_SIZE = 13`.
  - Export `UiFontSizeSchema`, `clampUiFontSize(value)`, `WorkspaceSettingsSchema` (`{ theme, uiFontSize }`), and `SetUiFontSizeRequestSchema` (`{ uiFontSize }`).
  - Include `uiFontSize: UiFontSizeSchema` in `InitialWorkspaceStateSchema`.
- `channels.ts` & `api.ts`:
  - Add `workspace:getSettings`, `workspace:setUiFontSize`, `workspace:openSettingsWindow`, and `workspace:settingsChanged`.

## Core Port, Persistence & Main Process

- `WorkspaceStorePort`: Add `uiFontSize: number` to `PersistedWorkspaceState` and `setUiFontSize(fontSize: number): Promise<number>`.
- `JsonWorkspaceStore`: Default `uiFontSize` to `13`, sanitize on `loadState()` via `clampUiFontSize`, and persist via serialized `enqueueWrite`.
- `AppContainer`: Expose `getSettings()` and `setUiFontSize(fontSize)`, and return `uiFontSize` from `getInitialState()`.
- `src/main/index.ts` & `registerHandlers.ts`:
  - Create a singleton sandboxed `BrowserWindow` (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, navigation blocking, `setVisualZoomLevelLimits(1, 1)`) loading `?window=settings`.
  - Broadcast `workspace:settingsChanged` to all other open windows (`win.webContents.id !== senderId`) whenever theme or font size changes, and update `BrowserWindow` `backgroundColor` on theme updates.
  - Automatically close the Settings window when the main window closes.

## Renderer Font Scaling, Shortcuts & 50px Pane Sizing

- `src/renderer/styles/index.css`:
  - Set `--ui-font-size: 13px` and `--ui-font-scale: 1` on `:root`; set `font-size: var(--ui-font-size, 13px)` on `html, body, #root`.
  - Add unlayered `.text-\[11px\]`, `.text-\[10px\]`, `.text-\[9px\]` rules multiplying base pixel sizes by `var(--ui-font-scale, 1)` so all panels scale uniformly.
- `src/renderer/utils/fontSize.ts` & `src/renderer/hooks/useFontZoomShortcuts.ts`:
  - Apply `--ui-font-size`, `--ui-font-scale`, and `data-font-size` to `document.documentElement`.
  - Listen for `wheel` (`{ passive: false }`) when `ctrlKey` is pressed and `keydown` for `Ctrl+0`, `Ctrl+=`/`+`, `Ctrl+-`.
- `src/renderer/features/settings/SettingsWindowApp.tsx` & `src/renderer/main.tsx`:
  - Route `?window=settings` to `<SettingsWindowApp />`, syncing live via `getSettings()` and `onSettingsChanged()`.
- `src/renderer/components/paneSizing.ts`:
  - Centralize `MIN_PANE_SIZE_PX = 50`, `SPLIT_HANDLE_SIZE_PX = 4`, `clampPaneSize`, and `clampPanePercent`, and apply across `App.tsx`, `BranchesPane.tsx`, `GitLogView.tsx`, `CommitPanel.tsx`, `ShelfPanel.tsx`, `FileHistoryBlameModal.tsx`, and `MergeConflictResolverModal.tsx`.
