import { app, BrowserWindow, shell } from 'electron';
import { join } from 'node:path';
import type { WorkspaceTheme } from '@core/repository/domain/ports/WorkspaceStorePort';
import { JsonWorkspaceStore } from '@infra/persistence/JsonWorkspaceStore';
import { IPC_CHANNELS } from '@shared/ipc/channels';
import type { WorkspaceSettingsDto } from '@shared/ipc/schemas';
import { createAppContainer } from './container';
import { registerIpcHandlers } from './ipc/registerHandlers';

let mainWindow: BrowserWindow | null = null;
let settingsWindow: BrowserWindow | null = null;
let currentTheme: WorkspaceTheme = 'dark';

function themeBackgroundColor(theme: WorkspaceTheme): string {
  return theme === 'light' ? '#F7F8FA' : '#1E1F22';
}

function applyWindowSecurityAndLoad(win: BrowserWindow, query?: Record<string, string>): void {
  win.once('ready-to-show', () => {
    win.show();
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  win.webContents.on('will-navigate', (event, targetUrl) => {
    const devUrl = process.env['ELECTRON_RENDERER_URL'];
    if (devUrl && targetUrl.startsWith(devUrl)) {
      return;
    }
    if (targetUrl.startsWith('file://')) {
      return;
    }
    event.preventDefault();
  });

  // Disable Chromium native page zoom so Ctrl+Wheel drives our global UI font size cleanly
  void win.webContents.setVisualZoomLevelLimits(1, 1).catch(() => {});

  const devUrl = process.env['ELECTRON_RENDERER_URL'];
  if (devUrl) {
    const url = new URL(devUrl);
    if (query) {
      for (const [k, v] of Object.entries(query)) {
        url.searchParams.set(k, v);
      }
    }
    void win.loadURL(url.toString());
  } else {
    void win.loadFile(
      join(__dirname, '../renderer/index.html'),
      query ? { query } : undefined,
    );
  }
}

function createMainWindow(theme: WorkspaceTheme): BrowserWindow {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    title: 'GitAnvil',
    backgroundColor: themeBackgroundColor(theme),
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  applyWindowSecurityAndLoad(win);

  win.on('closed', () => {
    if (mainWindow === win) {
      mainWindow = null;
    }
    if (settingsWindow && !settingsWindow.isDestroyed()) {
      settingsWindow.close();
    }
  });

  return win;
}

function openSettingsWindow(): void {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    if (settingsWindow.isMinimized()) {
      settingsWindow.restore();
    }
    settingsWindow.focus();
    return;
  }

  const win = new BrowserWindow({
    width: 560,
    height: 420,
    minWidth: 420,
    minHeight: 320,
    title: 'Settings — GitAnvil',
    backgroundColor: themeBackgroundColor(currentTheme),
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  applyWindowSecurityAndLoad(win, { window: 'settings' });

  win.on('closed', () => {
    if (settingsWindow === win) {
      settingsWindow = null;
    }
  });

  settingsWindow = win;
}

function broadcastSettingsChanged(
  settings: WorkspaceSettingsDto,
  excludeSenderId?: number,
): void {
  currentTheme = settings.theme;
  const bg = themeBackgroundColor(settings.theme);

  for (const win of BrowserWindow.getAllWindows()) {
    if (win.isDestroyed()) continue;
    win.setBackgroundColor(bg);
    if (excludeSenderId === undefined || win.webContents.id !== excludeSenderId) {
      win.webContents.send(IPC_CHANNELS.WORKSPACE_SETTINGS_CHANGED, settings);
    }
  }
}

app.whenReady().then(async () => {
  if (process.platform === 'win32') {
    app.setAppUserModelId('com.gitanvil.app');
  }
  const workspaceFile = join(app.getPath('userData'), 'gitanvil-workspace.json');
  const persisted = await new JsonWorkspaceStore(workspaceFile).loadState();
  currentTheme = persisted.theme;

  const container = createAppContainer(workspaceFile, app.getVersion());
  registerIpcHandlers(container, () => mainWindow, {
    openSettingsWindow,
    broadcastSettingsChanged,
  });

  mainWindow = createMainWindow(currentTheme);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createMainWindow(currentTheme);
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
