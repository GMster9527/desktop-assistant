// 主进程：悬浮球 + 玻璃面板 + 系统托盘（后台运行）+ 快捷菜单 + 开机自启
const { app, BrowserWindow, ipcMain, clipboard, shell, screen, Menu, Tray, nativeImage, globalShortcut } = require('electron');
const path = require('path');

let mainWindow = null;
let tray = null;
let mode = 'ball';        // 'ball' 悬浮球 | 'panel' 面板
let ballPos = null;       // 球当前位置 [x, y]（64x64 窗口左上角）
let dragOffset = null;
let dragTimer = null;
let quitting = false;
let openAtLogin = false;

const BALL = 64;
const PANEL = { w: 760, h: 800 };
const MENU = { w: 140, itemH: 46, items: 5, gap: 6, pad: 12 };
const MENU_H = MENU.pad * 2 + MENU.items * MENU.itemH + (MENU.items - 1) * MENU.gap;
const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
const iconPath = (name) => path.join(__dirname, 'assets', name);

// —— 单实例 ——
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => showPanel());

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
      icon: iconPath('icon-256.png'),
      webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
        contextIsolation: true,
        nodeIntegration: false
      }
    });

    mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
    const x = wa.x + wa.width - BALL - 24;
    const y = wa.y + wa.height - BALL - 44;
    mainWindow.setPosition(x, y);
    ballPos = [x, y];

    // 点 X / Alt+F4 不退出，隐藏到托盘后台运行
    mainWindow.on('close', (e) => {
      if (!quitting) {
        e.preventDefault();
        mainWindow.hide();
      }
    });
    mainWindow.on('closed', () => { mainWindow = null; });
  }

  function setMode(next) {
    if (!mainWindow) return mode;
    const wa = screen.getPrimaryDisplay().workArea;

    if (next === 'panel') {
      const w = Math.min(PANEL.w, wa.width - 24);
      const h = Math.min(PANEL.h, wa.height - 24);
      const cx = (ballPos ? ballPos[0] : mainWindow.getPosition()[0]) + BALL / 2;
      const cy = (ballPos ? ballPos[1] : mainWindow.getPosition()[1]) + BALL / 2;
      let x = Math.round(cx - w / 2);
      let y = Math.round(cy - h / 2);
      x = clamp(x, wa.x + 8, wa.x + wa.width - w - 8);
      y = clamp(y, wa.y + 8, wa.y + wa.height - h - 8);
      mainWindow.setBounds({ x, y, width: w, height: h });
      mainWindow.setAlwaysOnTop(false);
      mainWindow.setSkipTaskbar(false);
      mode = 'panel';
    } else {
      const pos = ballPos || mainWindow.getPosition();
      mainWindow.setBounds({ x: pos[0], y: pos[1], width: BALL, height: BALL });
      mainWindow.setAlwaysOnTop(true);
      mainWindow.setSkipTaskbar(true);
      mode = 'ball';
    }
    return mode;
  }

  function showPanel() {
    if (!mainWindow) return;
    setMode('panel');
    mainWindow.show();
    mainWindow.webContents.send('mode-changed', 'panel');
  }

  function hideToTray() {
    if (mainWindow) mainWindow.hide();
  }

  function togglePanel() {
    if (!mainWindow) return;
    if (mainWindow.isVisible() && mode === 'panel') {
      setMode('ball');
      mainWindow.webContents.send('mode-changed', 'ball');
    } else {
      showPanel();
    }
  }

  function buildContextMenu() {
    return Menu.buildFromTemplate([
      { label: '展开面板', click: () => showPanel() },
      { label: '隐藏到托盘', click: () => hideToTray() },
      { type: 'separator' },
      { label: '开机自启', type: 'checkbox', checked: openAtLogin, click: (item) => {
        openAtLogin = item.checked;
        app.setLoginItemSettings({ openAtLogin: item.checked });
      } },
      { type: 'separator' },
      { label: '退出', click: () => { quitting = true; app.quit(); } }
    ]);
  }

  function createTray() {
    const img = nativeImage.createFromPath(iconPath('tray.png')).resize({ width: 16, height: 16 });
    tray = new Tray(img);
    tray.setToolTip('桌面私人助理');
    tray.on('click', () => showPanel());
    tray.on('right-click', () => tray.popUpContextMenu(buildContextMenu()));
  }

  // —— 剪贴板 / 打开网址 / 窗口控制 ——
  ipcMain.handle('copy-text', (e, text) => { clipboard.writeText(String(text ?? '')); return true; });

  ipcMain.handle('open-url', async (e, url) => {
    if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
      await shell.openExternal(url);
      return true;
    }
    return false;
  });

  ipcMain.handle('window-minimize', () => { mainWindow?.minimize(); });
  ipcMain.handle('window-hide', () => { hideToTray(); });
  ipcMain.handle('window-close', () => { quitting = true; app.quit(); });
  ipcMain.handle('window-show-panel', () => { showPanel(); return 'panel'; });

  ipcMain.handle('window-toggle-ontop', () => {
    if (!mainWindow) return false;
    const next = !mainWindow.isAlwaysOnTop();
    mainWindow.setAlwaysOnTop(next);
    return next;
  });

  ipcMain.handle('window-toggle-mode', () => {
    return setMode(mode === 'ball' ? 'panel' : 'ball');
  });

  // —— 悬浮球拖动（主进程跟随鼠标，含贴边吸附） ——
  ipcMain.handle('ball-begin-drag', () => {
    if (!mainWindow || mode !== 'ball') return;
    const p = mainWindow.getPosition();
    const c = screen.getCursorScreenPoint();
    dragOffset = { x: c.x - p[0], y: c.y - p[1] };
    clearInterval(dragTimer);
    dragTimer = setInterval(() => {
      if (!mainWindow) return clearInterval(dragTimer);
      const cur = screen.getCursorScreenPoint();
      const nx = cur.x - dragOffset.x, ny = cur.y - dragOffset.y;
      mainWindow.setPosition(nx, ny);
      ballPos = [nx, ny];
    }, 16);
  });

  ipcMain.on('ball-end-drag', () => {
    clearInterval(dragTimer);
    dragTimer = null;
    dragOffset = null;
    if (!mainWindow) return;
    const wa = screen.getPrimaryDisplay().workArea;
    const snap = 10;
    let x = ballPos[0], y = ballPos[1];
    if (Math.abs(x - wa.x) < snap) x = wa.x;
    else if (Math.abs((x + BALL) - (wa.x + wa.width)) < snap) x = wa.x + wa.width - BALL;
    if (Math.abs(y - wa.y) < snap) y = wa.y;
    else if (Math.abs((y + BALL) - (wa.y + wa.height)) < snap) y = wa.y + wa.height - BALL;
    ballPos = [x, y];
    mainWindow.setPosition(x, y);
  });

  ipcMain.handle('ball-get-pos', () => ballPos || (mainWindow ? mainWindow.getPosition() : null));

  ipcMain.on('ball-set-pos', (e, x, y) => {
    if (!mainWindow || mode !== 'ball') return;
    const wa = screen.getPrimaryDisplay().workArea;
    ballPos = [
      clamp(Number(x) || 0, wa.x, wa.x + wa.width - BALL),
      clamp(Number(y) || 0, wa.y, wa.y + wa.height - BALL)
    ];
    mainWindow.setPosition(ballPos[0], ballPos[1]);
  });

  // —— 悬浮球 hover 快捷菜单 ——
  ipcMain.handle('ball-menu-open', () => {
    if (!mainWindow || mode !== 'ball') return null;
    const wa = screen.getPrimaryDisplay().workArea;
    const bp = ballPos || mainWindow.getPosition();
    const w = MENU.w, h = MENU_H + BALL;
    const direction = (bp[1] - wa.y) >= h ? 'up' : 'down';
    let x = Math.round(bp[0] + BALL / 2 - w / 2);
    x = clamp(x, wa.x + 4, wa.x + wa.width - w - 4);
    let y = direction === 'up' ? bp[1] + BALL - h : bp[1];
    y = clamp(y, wa.y + 4, wa.y + wa.height - h - 4);
    mainWindow.setBounds({ x, y, width: w, height: h });
    return direction;
  });

  ipcMain.handle('ball-menu-close', () => {
    if (!mainWindow || mode !== 'ball') return;
    const pos = ballPos || mainWindow.getPosition();
    mainWindow.setBounds({ x: pos[0], y: pos[1], width: BALL, height: BALL });
  });

  // —— 悬浮球右键菜单 ——
  ipcMain.on('ball-context-menu', () => {
    if (!mainWindow) return;
    buildContextMenu().popup({ window: mainWindow });
  });

  app.whenReady().then(() => {
    openAtLogin = app.getLoginItemSettings().openAtLogin;
    createWindow();
    createTray();
    globalShortcut.register('CommandOrControl+Alt+A', () => togglePanel());

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('will-quit', () => globalShortcut.unregisterAll());

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
