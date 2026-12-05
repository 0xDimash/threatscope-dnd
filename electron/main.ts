import { app, BrowserWindow } from 'electron';
import path from 'node:path';

// Keep a strong reference: a BrowserWindow held only in a local can be GC'd,
// which closes the native window and quits the app a few seconds after launch.
let mainWindow: BrowserWindow | null = null;

function createWindow(): void {
  if (mainWindow) {
    mainWindow.focus();
    return;
  }

  const win = new BrowserWindow({
    width: 1280,
    height: 720,
    backgroundColor: '#070b16',
    title: 'ThreatScope DnD',
    icon: path.join(__dirname, '..', 'dist-web', 'logo', 'icon.png'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  mainWindow = win;
  win.on('closed', () => {
    if (mainWindow === win) mainWindow = null;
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
  createWindow();
});
app.on('window-all-closed', () => app.quit());
