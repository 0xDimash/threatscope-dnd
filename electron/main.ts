import { app, BrowserWindow, ipcMain } from 'electron';
import path from 'node:path';
import { callModel } from './ai';
import { clearKey, getKey, setKey } from './settings';

function registerBridge(): void {
  ipcMain.handle('bridge:ai', (_event, role: string, payload: unknown) =>
    callModel(role, payload, getKey()),
  );
  ipcMain.handle('bridge:hasKey', () => getKey() !== null);
  ipcMain.handle('bridge:setKey', (_event, key: unknown) => {
    if (typeof key === 'string') setKey(key);
  });
  ipcMain.handle('bridge:clearKey', () => {
    clearKey();
  });
}

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1280,
    height: 720,
    backgroundColor: '#070b16',
    title: 'ThreatScope DnD',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.removeMenu();

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    void win.loadURL(devUrl);
  } else {
    void win.loadFile(path.join(__dirname, '..', 'dist-web', 'index.html'));
  }
}

app.whenReady().then(() => {
  registerBridge();
  createWindow();
});
app.on('window-all-closed', () => app.quit());
