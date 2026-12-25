// 主进程：悬浮球 + 玻璃面板窗口管理、剪贴板、打开网页、窗口控制
const { app, BrowserWindow, ipcMain, clipboard, shell, screen, Menu } = require('electron');
const path = require('path');

let mainWindow = null;
let mode = 'ball';        // 'ball' 悬浮球 | 'panel' 面板
let lastBallPos = null;   // 展开面板前球的位置
let dragOffset = null;    // 拖动时鼠标相对窗口左上角的偏移
let dragTimer = null;

const BALL = 64;
const PANEL = { w: 760, h: 800 };
const clamp = (v, min, max) => Math.min(Math.max(v, min), max);

function createWindow() {
  const wa = screen.getPrimaryDisplay().workArea;
  mainWindow = new BrowserWindow({
    width: BALL,
    height: BALL,
    transparent: true,
    frame: false,
    resizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    hasShadow: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  mainWindow.setPosition(wa.x + wa.width - BALL - 24, wa.y + wa.height - BALL - 44);

  mainWindow.on('closed', () => { mainWindow = null; });
}

function setMode(next) {
  if (!mainWindow) return mode;
  const wa = screen.getPrimaryDisplay().workArea;

  if (next === 'panel') {
    lastBallPos = mainWindow.getPosition();
    const w = Math.min(PANEL.w, wa.width - 24);
    const h = Math.min(PANEL.h, wa.height - 24);
    const cx = lastBallPos[0] + BALL / 2;
    const cy = lastBallPos[1] + BALL / 2;
    let x = Math.round(cx - w / 2);
    let y = Math.round(cy - h / 2);
    x = clamp(x, wa.x + 8, wa.x + wa.width - w - 8);
    y = clamp(y, wa.y + 8, wa.y + wa.height - h - 8);
    mainWindow.setBounds({ x, y, width: w, height: h });
    mainWindow.setAlwaysOnTop(false);
    mainWindow.setSkipTaskbar(false);
    mode = 'panel';
  } else {
    const pos = lastBallPos || mainWindow.getPosition();
    mainWindow.setBounds({ x: pos[0], y: pos[1], width: BALL, height: BALL });
    mainWindow.setAlwaysOnTop(true);
    mainWindow.setSkipTaskbar(true);
    mode = 'ball';
  }
  return mode;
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

ipcMain.handle('window-minimize', () => { mainWindow?.minimize(); });

ipcMain.handle('window-close', () => { app.quit(); });

ipcMain.handle('window-toggle-ontop', () => {
  if (!mainWindow) return false;
  const next = !mainWindow.isAlwaysOnTop();
  mainWindow.setAlwaysOnTop(next);
  return next;
});

ipcMain.handle('window-toggle-mode', () => {
  return setMode(mode === 'ball' ? 'panel' : 'ball');
});

// —— 悬浮球拖动：主进程跟随鼠标，保证鼠标拖出小窗口也能继续 ——
ipcMain.handle('ball-begin-drag', () => {
  if (!mainWindow || mode !== 'ball') return;
  const p = mainWindow.getPosition();
  const c = screen.getCursorScreenPoint();
  dragOffset = { x: c.x - p[0], y: c.y - p[1] };
  clearInterval(dragTimer);
  dragTimer = setInterval(() => {
    if (!mainWindow) return clearInterval(dragTimer);
    const cur = screen.getCursorScreenPoint();
    mainWindow.setPosition(cur.x - dragOffset.x, cur.y - dragOffset.y);
  }, 16);
});

ipcMain.on('ball-end-drag', () => {
  clearInterval(dragTimer);
  dragTimer = null;
  dragOffset = null;
});

ipcMain.handle('ball-get-pos', () => mainWindow ? mainWindow.getPosition() : null);

ipcMain.on('ball-set-pos', (e, x, y) => {
  if (!mainWindow || mode !== 'ball') return;
  const wa = screen.getPrimaryDisplay().workArea;
  mainWindow.setPosition(
    clamp(Number(x) || 0, wa.x, wa.x + wa.width - BALL),
    clamp(Number(y) || 0, wa.y, wa.y + wa.height - BALL)
  );
});

ipcMain.on('ball-context-menu', () => {
  if (!mainWindow) return;
  const menu = Menu.buildFromTemplate([
    { label: '展开面板', click: () => { setMode('panel'); mainWindow.webContents.send('mode-changed', 'panel'); } },
    { type: 'separator' },
    { label: '退出', click: () => app.quit() }
  ]);
  menu.popup({ window: mainWindow });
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
