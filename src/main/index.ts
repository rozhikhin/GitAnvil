import { app, BrowserWindow, shell } from 'electron';
import { join } from 'node:path';
import { JsonWorkspaceStore } from '@infra/persistence/JsonWorkspaceStore';
import { createAppContainer } from './container';
import { registerIpcHandlers } from './ipc/registerHandlers';

let mainWindow: BrowserWindow | null = null;

function createMainWindow(backgroundColor: string): BrowserWindow {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    title: 'GitAnvil',
    backgroundColor,
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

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

  const devUrl = process.env['ELECTRON_RENDERER_URL'];
  if (devUrl) {
    void win.loadURL(devUrl);
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'));
  }

  return win;
}

app.whenReady().then(async () => {
  if (process.platform === 'win32') {
    app.setAppUserModelId('com.gitanvil.app');
  }
  const workspaceFile = join(app.getPath('userData'), 'gitanvil-workspace.json');
  const persisted = await new JsonWorkspaceStore(workspaceFile).loadState();
  const backgroundColor = persisted.theme === 'light' ? '#F7F8FA' : '#1E1F22';

  const container = createAppContainer(workspaceFile, app.getVersion());
  registerIpcHandlers(container, () => mainWindow);

  mainWindow = createMainWindow(backgroundColor);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createMainWindow(backgroundColor);
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
