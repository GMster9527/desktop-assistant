// 主进程：负责创建窗口、剪贴板、打开网页、窗口控制
const { app, BrowserWindow, ipcMain, clipboard, shell } = require('electron');
const path = require('path');

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 760,
    height: 820,
    minWidth: 640,
    minHeight: 620,
    frame: false,           // 无边框（自绘标题栏）
    resizable: true,
    alwaysOnTop: false,     // 默认不置顶；可点右上角图钉手动置顶
    backgroundColor: '#f4f5f7',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// —— 渲染进程通过 window.api 调用的能力 ——
ipcMain.handle('copy-text', (e, text) => {
  clipboard.writeText(String(text ?? ''));
  return true;
});

ipcMain.handle('open-url', async (e, url) => {
  if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
    await shell.openExternal(url);
    return true;
  }
  return false;
});

ipcMain.handle('window-minimize', () => {
  mainWindow?.minimize();
});

ipcMain.handle('window-close', () => {
  app.quit();
});

ipcMain.handle('window-toggle-ontop', () => {
  if (!mainWindow) return false;
  const next = !mainWindow.isAlwaysOnTop();
  mainWindow.setAlwaysOnTop(next);
  return next;
});

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
