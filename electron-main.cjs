const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');
const http = require('http');

let mainWindow = null;
let serverProcess = null;
const PORT = 3842;

async function startLocalServer() {
  try {
    process.env.NODE_ENV = 'production';
    process.env.PORT = String(PORT);
    const serverPath = path.resolve(__dirname, 'dist', 'server.js');
    const serverUrl = pathToFileURL(serverPath).href;
    const serverModule = await import(serverUrl);
    if (serverModule && typeof serverModule.default === 'function') {
      serverModule.default();
    }
  } catch (err) {
    console.error('[Electron] Failed to start embedded server:', err);
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 860,
    minWidth: 1024,
    minHeight: 700,
    title: 'Twinforge Arena',
    backgroundColor: '#101318',
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.cjs'),
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Load local server or static index.html
  mainWindow.loadURL(`http://127.0.0.1:${PORT}`).catch(() => {
    mainWindow.loadFile(path.join(__dirname, 'dist', 'index.html'));
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  await startLocalServer();
  // Wait briefly for server bind
  setTimeout(createWindow, 400);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

ipcMain.handle('app:get-version', () => {
  return app.getVersion();
});

ipcMain.handle('app:open-external', (_, url) => {
  return shell.openExternal(url);
});
