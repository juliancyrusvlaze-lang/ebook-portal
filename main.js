const { app, BrowserWindow } = require('electron');
const path = require('path');

function createWindow() {
  const win = new BrowserWindow({
    width: 1240,
    height: 820,
    minWidth: 360,
    minHeight: 600,
    fullscreen: true,
    resizable: true,
    show: false,
    title: "SintAklat-sanayan",
    icon: path.join(__dirname, 'desktop', 'app.ico'),
    autoHideMenuBar: true,
    backgroundColor: '#fffbf2',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  win.setMenuBarVisibility(false);
  win.once('ready-to-show', () => {
    win.setFullScreen(true);
    win.show();
  });
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') {
      win.setFullScreen(!win.isFullScreen());
      event.preventDefault();
    } else if (input.key === 'Escape' && win.isFullScreen()) {
      win.setFullScreen(false);
      event.preventDefault();
    }
  });
  win.loadFile(path.join(__dirname, 'index.html'));
}

app.setAppUserModelId('com.modyul.filipino');
app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
