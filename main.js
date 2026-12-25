// 主进程：悬浮球 + 面板 + 系统托盘（后台运行）+ 快捷菜单 + 开机自启
const { app, BrowserWindow, ipcMain, clipboard, shell, screen, Menu, Tray, nativeImage, globalShortcut, safeStorage, session, dialog } = require('electron');
const { createUninstall } = require('./uninstall');
const path = require('path');
const { registerERP } = require('./erp-window');
const { pathToFileURL } = require('node:url');
const { createBaiduTranslator } = require('./baidu');
const { createBaiduSettings } = require('./baidu-settings');

let mainWindow = null;
let tray = null;
let mode = 'ball';        // 'ball' 悬浮球 | 'panel' 面板
let ballPos = null;       // 64 × 64 悬浮球左上角的屏幕坐标
let ballLayout = null;    // 透明画布内的球位置，与收起或展开状态无关
let hiddenToTray = false;
let dragOffset = null;
let dragTimer = null;
let quitting = false;
let openAtLogin = false;

const BALL = 64;
const PANEL = { w: 1166, h: 802 }; // 1152 × 788，外侧留 7px 透明边缘
const MENU_SIZE = 368;
const canShape = process.platform === 'win32' || process.platform === 'linux';
const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
const iconPath = (name) => path.join(__dirname, 'assets', name);

// 全部按 Electron 的屏幕坐标计算，副屏可以在主屏的左侧或上方。
function ballWorkArea([x, y]) {
  return screen.getDisplayNearestPoint({ x: x + BALL / 2, y: y + BALL / 2 }).workArea;
}

function fitBall(pos, snap = 0, wa = ballWorkArea(pos)) {
  function fit(value, start, size) {
    const end = start + Math.max(0, size - BALL);
    if (value - start < snap) return start;
    if (end - value < snap) return end;
    return value;
  }
  return [fit(pos[0], wa.x, wa.width), fit(pos[1], wa.y, wa.height)];
}

// —— 单实例 ——
const uninstall = createUninstall({app, dialog, parent: () => mainWindow});
const uninstallOnly = uninstall.enabled && process.argv.includes('--uninstall');
if (!app.requestSingleInstanceLock({ uninstall: uninstallOnly })) {
  app.quit();
} else if (uninstallOnly) {
  app.whenReady().then(async () => {
    if (!await uninstall.request()) app.quit();
  });
} else {
  app.on('second-instance', (_event, argv, _cwd, data) => {
    if (uninstall.enabled && (data?.uninstall === true || argv.includes('--uninstall'))) {
      uninstall.request();
    } else showPanel();
  });

  // 只允许本机应用的主页面发起请求。配置只向渲染层返回状态，密钥不能回读。
  const translator = createBaiduTranslator();
  let preferences, activeTranslation;

  function fromAssistant(event) {
    return !!mainWindow && !mainWindow.isDestroyed() &&
      event.sender === mainWindow.webContents && event.senderFrame === event.sender.mainFrame &&
      event.senderFrame.url === pathToFileURL(path.join(__dirname, 'renderer', 'index.html')).href;
  }

  function stopTranslation(id) {
    if (activeTranslation && (id === undefined || activeTranslation.id === id)) {
      activeTranslation.controller.abort();
      activeTranslation = null;
    }
  }

  ipcMain.handle('baidu-status', event => {
    if (!fromAssistant(event)) return { configured: false };
    return preferences.status();
  });

  for (const action of ['save', 'clear']) {
    ipcMain.handle('baidu-' + action, (event, config) => {
      if (!fromAssistant(event)) return { error: '请从应用内设置百度翻译' };
      stopTranslation();
      try {
        return preferences[action](config);
      } catch (error) {
        return { error: error.message };
      }
    });
  }

  ipcMain.on('baidu-cancel', (event, id) => {
    if (fromAssistant(event) && Number.isSafeInteger(id)) stopTranslation(id);
  });

  ipcMain.handle('baidu-translate', async (event, request) => {
    if (!fromAssistant(event) || mode !== 'panel' || !mainWindow.isVisible()) return { cancelled: true };
    const { id, text, from, to } = request || {};
    if (!Number.isSafeInteger(id)) return { error: '请求无效' };
    stopTranslation();
    const account = preferences.credentials();
    if (!account) return { error: '请先配置百度翻译' };
    const controller = new AbortController();
    activeTranslation = { id, controller };
    try {
      const result = await translator.translate({ text, from, to, ...account, signal: controller.signal });
      return controller.signal.aborted ? { cancelled: true } : { text: result };
    } catch (error) {
      if (controller.signal.aborted || error.name === 'AbortError') return { cancelled: true };
      return { error: error.message };
    } finally {
      if (activeTranslation?.controller === controller) activeTranslation = null;
    }
  });


  let erp;
  function createWindow() {
    const wa = screen.getPrimaryDisplay().workArea;
    ballPos = fitBall([wa.x + wa.width - BALL - 24, wa.y + wa.height - BALL - 44]);
    mode = 'ball';
    hiddenToTray = false;
    mainWindow = new BrowserWindow({
      ...ballBounds(),
      show: false,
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
        nodeIntegration: false,
        sandbox: true
      }
    });

    // 恢复已保存的位置，首帧绘制好后再显示，避免在屏幕中心闪一下。
    clipBall();
    mainWindow.once('ready-to-show', () => {
      if (mainWindow && !hiddenToTray && !mainWindow.isVisible()) mainWindow.show();
    });
    mainWindow.webContents.on('did-finish-load', () => {
      if (mode === 'panel') mainWindow.webContents.send('mode-changed', mode);
      else sendAnchor();
    });
    mainWindow.webContents.on('will-navigate', event => event.preventDefault());
    mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    mainWindow.webContents.on('render-process-gone', () => stopTranslation());
    mainWindow.on('hide', () => stopTranslation());
    mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

    // 面板 X 由渲染层收起成球。Alt+F4 等原生关闭请求隐藏到托盘。
    mainWindow.on('close', (e) => {
      if (!quitting) {
        e.preventDefault();
        hideToTray();
      }
    });
    mainWindow.on('closed', () => { mainWindow = null; stopDrag(); });
  }

  // Windows 反复缩放透明原生窗口时会先显示旧帧。悬停前后使用同一个
  // 画布，只切换可交互区域。收起时外围透明区域的点击交给下层窗口。
  function ballBounds(expanded = false) {
    const wa = ballWorkArea(ballPos);
    const [bx, by] = ballPos;
    const size = canShape || expanded ? Math.min(MENU_SIZE, wa.width, wa.height) : BALL;
    const inset = Math.round((size - BALL) / 2);
    const x = clamp(bx - inset, wa.x, wa.x + wa.width - size);
    const y = clamp(by - inset, wa.y, wa.y + wa.height - size);
    ballLayout = { left: bx - x, top: by - y, size };
    return { x, y, width: size, height: size };
  }

  function clipBall() {
    if (canShape) mainWindow.setShape([{ x: ballLayout.left, y: ballLayout.top, width: BALL, height: BALL }]);
  }

  function sendAnchor() {
    mainWindow.webContents.send('ball-menu-layout', { ...ballLayout, collapsed: true });
  }

  // 透明窗口改变形状时可能丢失 mouseleave。只在菜单展开或收起后
  // 鼠标仍停在球上时采样，发给渲染层的坐标限定在当前画布内。
  let cursorTimer, waitForLeave = false;
  function stopCursorWatch() {
    clearInterval(cursorTimer);
    waitForLeave = false;
  }

  function overBall({ x, y }) {
    return Math.hypot(x - ballPos[0] - BALL / 2, y - ballPos[1] - BALL / 2) <= BALL / 2 + 1;
  }

  function watchCursor(blockHover = false) {
    stopCursorWatch();
    waitForLeave = blockHover;
    cursorTimer = setInterval(() => {
      if (!mainWindow?.isVisible() || mode !== 'ball' || dragOffset) return stopCursorWatch();
      const cursor = screen.getCursorScreenPoint();
      if (waitForLeave) {
        if (!overBall(cursor)) stopCursorWatch();
        return;
      }
      const x = cursor.x - ballPos[0] + ballLayout.left;
      const y = cursor.y - ballPos[1] + ballLayout.top;
      const inside = x >= 0 && y >= 0 && x < ballLayout.size && y < ballLayout.size;
      mainWindow.webContents.send('ball-menu-cursor', inside ? { x, y } : null);
    }, 55);
  }

  function restoreBall() {
    stopCursorWatch();
    ballPos = fitBall(ballPos);
    mainWindow.setBounds(ballBounds());
    clipBall();
    sendAnchor();
  }

  function placePanel(wa, cx, cy) {
    const width = Math.min(PANEL.w, wa.width - 24);
    const height = Math.min(PANEL.h, wa.height - 24);
    const x = clamp(Math.round(cx - width / 2), wa.x + 8, wa.x + wa.width - width - 8);
    const y = clamp(Math.round(cy - height / 2), wa.y + 8, wa.y + wa.height - height - 8);
    mainWindow.setBounds({ x, y, width, height });
  }

  // 拔掉显示器、调整分辨率或任务栏时，保留手动置顶状态和可见面板的位置。
  function fitToDisplays() {
    if (!mainWindow) return;
    stopDrag();
    if (mode === 'ball') {
      restoreBall();
      mainWindow.webContents.send('mode-changed', 'ball');
    } else {
      ballPos = fitBall(ballPos);
      const b = mainWindow.getBounds();
      placePanel(screen.getDisplayMatching(b).workArea, b.x + b.width / 2, b.y + b.height / 2);
    }
  }

  function setMode(next) {
    if (!mainWindow) return mode;
    stopDrag();

    if (next === 'panel') {
      stopCursorWatch();
      const wa = ballWorkArea(ballPos);
      placePanel(wa, wa.x + wa.width / 2, wa.y + wa.height / 2);
      if (canShape) mainWindow.setShape([]);
      mainWindow.setAlwaysOnTop(false);
      mainWindow.setSkipTaskbar(false);
      mode = 'panel';
    } else {
      stopTranslation();
      restoreBall();
      mainWindow.setAlwaysOnTop(true);
      mainWindow.setSkipTaskbar(true);
      mode = 'ball';
      // 面板缩回时，窗口移到静止的鼠标下也会触发一次 mouseenter。
      if (overBall(screen.getCursorScreenPoint())) watchCursor(true);
    }
    return mode;
  }

  function showPanel() {
    if (!mainWindow) return;
    hiddenToTray = false;
    if (mode === 'panel' && mainWindow.isVisible()) {
      mainWindow.show();
      return;
    }
    setMode('panel');
    mainWindow.show();
    mainWindow.webContents.send('mode-changed', 'panel');
  }

  function hideToTray() {
    hiddenToTray = true;
    stopCursorWatch();
    stopDrag();
    mainWindow?.hide();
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
      { label: '退出', click: () => { quitting = true; app.quit(); } },
      ...(uninstall.enabled ? [
        { type: 'separator' },
        { label: '卸载黑洞助理…', click: () => uninstall.request() }
      ] : [])
    ]);
  }

  function createTray() {
    const img = nativeImage.createFromPath(iconPath('tray.png')).resize({ width: 16, height: 16 });
    tray = new Tray(img);
    tray.setToolTip('黑洞助理');
    tray.on('click', () => showPanel());
    tray.on('right-click', () => tray.popUpContextMenu(buildContextMenu()));
  }

  // —— 剪贴板 / 打开网址 / 窗口控制 ——
  ipcMain.handle('copy-text', (e, text) => { if (!fromAssistant(e)) return false; clipboard.writeText(String(text ?? '')); return true; });

  ipcMain.handle('open-url', async (e, url) => {
    if (fromAssistant(e) && typeof url === 'string' && /^https?:\/\//i.test(url)) {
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
    if (mode === 'ball') return true;
    const next = !mainWindow.isAlwaysOnTop();
    mainWindow.setAlwaysOnTop(next);
    return next;
  });

  ipcMain.handle('window-toggle-mode', () => {
    return setMode(mode === 'ball' ? 'panel' : 'ball');
  });

  // —— 悬浮球拖动（主进程跟随鼠标，含贴边吸附） ——
  function dragPosition(cur = screen.getCursorScreenPoint()) {
    return [cur.x - dragOffset.x, cur.y - dragOffset.y];
  }

  function stopDrag() {
    if (dragTimer === null) return;
    clearInterval(dragTimer);
    dragTimer = null;
    if (mainWindow) {
      // 跨屏拖动按松开鼠标的显示器吸附，即使球心仍在另一侧。
      const cursor = screen.getCursorScreenPoint();
      ballPos = fitBall(dragPosition(cursor), 10, screen.getDisplayNearestPoint(cursor).workArea);
      restoreBall();
    }
    dragOffset = null;
  }

  ipcMain.handle('ball-begin-drag', (e, left, top) => {
    if (!mainWindow?.isVisible() || mode !== 'ball' || dragOffset) return;
    stopCursorWatch();
    // 展开菜单只移动图标，球心仍是 ballPos，不能改用扩展窗口中心。
    if (canShape) clipBall();
    else restoreBall();
    const c = screen.getCursorScreenPoint();
    // 展开时按钮放大 4%，边缘按下位置可能比 64px 基准多出约 1px。
    dragOffset = [left, top].every(v => Number.isFinite(v) && v >= -2 && v <= BALL + 2)
      ? { x: Math.round(left), y: Math.round(top) }
      : { x: c.x - ballPos[0], y: c.y - ballPos[1] };
    dragTimer = setInterval(() => {
      ballPos = dragPosition();
      mainWindow.setPosition(ballPos[0] - ballLayout.left, ballPos[1] - ballLayout.top);
    }, 16);
  });

  ipcMain.on('ball-end-drag', stopDrag);

  ipcMain.handle('ball-get-pos', () => ballPos || (mainWindow ? mainWindow.getPosition() : null));

  ipcMain.on('ball-set-pos', (e, x, y) => {
    if (!mainWindow || mode !== 'ball' || dragOffset) return;
    if (![x, y].every(v => Number.isFinite(v) && Math.abs(v) < 2 ** 30)) return;
    ballPos = [Math.round(x), Math.round(y)];
    restoreBall();
  });

  // —— 环形菜单：保持窗口和球心不动，仅让快捷图标从球心展开 ——
  ipcMain.handle('ball-menu-open', (event, hover) => {
    if (!mainWindow?.isVisible() || mode !== 'ball' || dragOffset) return null;
    if (hover && (waitForLeave || !overBall(screen.getCursorScreenPoint()))) return null;
    if (!canShape) mainWindow.setBounds(ballBounds(true));
    if (ballLayout.size < 170) return null;
    if (canShape) mainWindow.setShape([]);
    watchCursor();
    return ballLayout;
  });

  ipcMain.handle('ball-menu-close', () => {
    if (!mainWindow || mode !== 'ball' || dragOffset) return;
    stopCursorWatch();
    if (canShape) clipBall();
    else restoreBall();
  });

  // —— 悬浮球右键菜单 ——
  ipcMain.on('ball-context-menu', () => {
    if (!mainWindow) return;
    buildContextMenu().popup({ window: mainWindow });
  });

  app.whenReady().then(() => {
    erp = registerERP({ BrowserWindow, ipcMain, session, shell, fromAssistant, getMainWindow: () => mainWindow });
    preferences = createBaiduSettings({ safeStorage, directory: app.getPath('userData') });
    openAtLogin = app.getLoginItemSettings().openAtLogin;
    createWindow();
    createTray();
    screen.on('display-added', fitToDisplays);
    screen.on('display-removed', fitToDisplays);
    screen.on('display-metrics-changed', fitToDisplays);
    globalShortcut.register('CommandOrControl+Alt+A', () => togglePanel());

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('before-quit', () => { quitting = true; erp?.dispose(); });
  app.on('will-quit', () => { stopTranslation(); globalShortcut.unregisterAll(); });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
