// 主进程：悬浮球 + 面板 + 系统托盘（后台运行）+ 快捷菜单 + 开机自启
const { app, BrowserWindow, ipcMain, clipboard, shell, screen, Menu, Tray, nativeImage, globalShortcut, safeStorage, session, dialog } = require('electron');
const { createUninstall } = require('./uninstall');
const path = require('path');
const { registerERP, loginURL } = require('./erp-window');
const { registerDirect } = require('./erp-direct');
const { centeredBounds, centerWindow, cancelCentering, centeringDisplayId } = require('./window-placement');
const { version } = require('./package.json');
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
function ballDisplay([x, y]) {
  return screen.getDisplayNearestPoint({ x: x + BALL / 2, y: y + BALL / 2 });
}

function ballWorkArea(pos) {
  return ballDisplay(pos).workArea;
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


  let erp, direct;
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
    mainWindow.webContents.on('render-process-gone', () => { stopTranslation(); direct?.reset(); });
    mainWindow.webContents.on('did-start-navigation', (_e, _url, inplace, main) => {
      if (main && !inplace) direct?.reset();
    });
    mainWindow.on('hide', () => stopTranslation());
    mainWindow.on('restore', () => {
      if (mode === 'panel' && !hiddenToTray) centerPanel();
    });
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

  function panelDisplay() {
    // 刚展开时旧窗口的边界可能还在另一块屏。刷新工作区时按原显示器 ID 找回，
    // 拔屏、手动拖动或复查结束后才按面板的实际位置选屏。
    const id = centeringDisplayId(mainWindow);
    const display = id == null ? null : screen.getAllDisplays().find(item => item.id === id);
    return display || screen.getDisplayMatching(mainWindow.getBounds());
  }

  function centerPanel(display = panelDisplay()) {
    centerWindow(mainWindow, display.workArea, PANEL.w, PANEL.h, display.id);
  }

  // 缩放、任务栏和显示器变化后重新读取工作区，不沿用旧分辨率下的中心。
  function fitToDisplays() {
    if (!mainWindow) return;
    stopDrag();
    if (mode === 'ball') {
      restoreBall();
      mainWindow.webContents.send('mode-changed', 'ball');
    } else {
      ballPos = fitBall(ballPos);
      centerPanel();
    }
  }

  function collapsePanel() {
    cancelCentering(mainWindow);
    stopTranslation();
    restoreBall();
    mainWindow.setAlwaysOnTop(true);
    mainWindow.setSkipTaskbar(true);
    mode = 'ball';
    // 面板缩回时，窗口移到静止的鼠标下也会触发一次 mouseenter。
    if (overBall(screen.getCursorScreenPoint())) watchCursor(true);
    return mode;
  }

  function showPanel() {
    if (!mainWindow) return;
    stopDrag();
    stopCursorWatch();
    const opening = mode === 'ball' || hiddenToTray;
    // 在 restore/show 可能改变原生窗口的位置之前，按悬浮球中心选定目标屏。
    const display = opening ? ballDisplay(ballPos) : panelDisplay();
    hiddenToTray = false;
    if (mainWindow.isMinimized()) mainWindow.restore();
    if (opening) {
      mode = 'panel';
      if (canShape) mainWindow.setShape([]);
      mainWindow.setAlwaysOnTop(false);
      mainWindow.setSkipTaskbar(false);
      mainWindow.setBounds(centeredBounds(display.workArea, PANEL.w, PANEL.h));
    }
    mainWindow.show();
    centerPanel(display);
    // 已展开时只调整原生窗口，不重置置顶按钮和编辑状态。
    if (opening) mainWindow.webContents.send('mode-changed', 'panel');
    return mode;
  }

  function hideToTray() {
    hiddenToTray = true;
    cancelCentering(mainWindow);
    stopCursorWatch();
    stopDrag();
    mainWindow?.hide();
  }

  function togglePanel() {
    if (!mainWindow) return;
    if (mainWindow.isVisible() && !mainWindow.isMinimized() && mode === 'panel') {
      collapsePanel();
      mainWindow.webContents.send('mode-changed', 'ball');
    } else {
      showPanel();
    }
  }

  // 诊断只显示尺寸、相对偏移和连接状态，不收集桌面内容或 ERP 表单。
  let diagnosticsWindow;
  const diagnosticsFile = path.join(__dirname, 'renderer', 'diagnostics.html');
  function diagnosticsSnapshot() {
    const b = mainWindow.getBounds();
    const display = mode === 'panel' ? screen.getDisplayMatching(b) :
      screen.getDisplayNearestPoint({ x: ballPos[0] + BALL / 2, y: ballPos[1] + BALL / 2 });
    const wa = display.workArea;
    const dx = b.x - wa.x + (b.width - wa.width) / 2;
    const dy = b.y - wa.y + (b.height - wa.height) / 2;
    const details = [
      '黑洞助理 ' + version,
      '工作区 ' + wa.width + ' × ' + wa.height + ' DIP，缩放 ' + Math.round(display.scaleFactor * 100) + '%',
      mode === 'panel' ? '主面板 ' + b.width + ' × ' + b.height + ' DIP，中心偏移 X ' + dx + ' / Y ' + dy + ' DIP' : '当前为悬浮球模式'
    ].join('\n');
    return { details, status: erp.diagnostic() };
  }

  // 只接收诊断页主框架的两种操作。复制内容由主进程当场生成。
  ipcMain.handle('diagnostics', (event, action) => {
    if (!diagnosticsWindow || diagnosticsWindow.isDestroyed() ||
        event.sender !== diagnosticsWindow.webContents || event.senderFrame !== event.sender.mainFrame ||
        event.senderFrame?.url !== pathToFileURL(diagnosticsFile).href ||
        !mainWindow || mainWindow.isDestroyed() || !['read', 'copy'].includes(action)) return null;
    const snapshot = diagnosticsSnapshot();
    if (action === 'copy') clipboard.writeText(snapshot.details + '\nERP 最近状态　' + snapshot.status);
    return snapshot;
  });

  function showDiagnostics(parent) {
    if (!mainWindow || mainWindow.isDestroyed() || quitting) return;
    const fromERP = parent instanceof BrowserWindow && !parent.isDestroyed();
    function present(win) {
      if (win.isDestroyed()) return;
      if (win.isMinimized()) win.restore();
      if (fromERP) win.showInactive();
      else win.show();
    }
    if (diagnosticsWindow && !diagnosticsWindow.isDestroyed()) {
      present(diagnosticsWindow);
      return;
    }
    // 独立非模态窗口，靠屏幕边缘打开，登录页可以继续输入。
    const area = screen.getDisplayMatching((fromERP ? parent : mainWindow).getBounds()).workArea;
    const { width, height } = centeredBounds(area, 404, 350);
    const win = diagnosticsWindow = new BrowserWindow({
      x: area.x + area.width - width - 12, y: area.y + 12, width, height,
      show: false, autoHideMenuBar: true, icon: iconPath('icon-256.png'),
      title: '黑洞助理 · 窗口和登录诊断',
      webPreferences: {
        preload: path.join(__dirname, 'diagnostics-preload.js'),
        sandbox: true, contextIsolation: true, nodeIntegration: false,
        webSecurity: true, backgroundThrottling: false
      }
    });
    win.setMenu(null);
    const contents = win.webContents;
    contents.setWindowOpenHandler(() => ({ action: 'deny' }));
    contents.on('will-navigate', event => event.preventDefault());
    contents.on('will-redirect', event => event.preventDefault());
    const destroy = () => { if (!win.isDestroyed()) win.destroy(); };
    contents.once('render-process-gone', destroy);
    win.once('closed', () => { if (diagnosticsWindow === win) diagnosticsWindow = null; });
    win.once('ready-to-show', () => present(win));
    win.loadFile(diagnosticsFile).catch(destroy);
  }

  function buildContextMenu() {
    return Menu.buildFromTemplate([
      { label: '黑洞助理 ' + version, enabled: false },
      { label: mode === 'panel' && !hiddenToTray ? '主面板居中' : '展开面板', click: () => showPanel() },
      { label: '查看诊断信息…', click: showDiagnostics },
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

  ipcMain.on('show-diagnostics', e => { if (fromAssistant(e)) showDiagnostics(); });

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
    return mode === 'ball' ? showPanel() : collapsePanel();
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
    erp = registerERP({ BrowserWindow, ipcMain, session, shell, screen, Menu, dialog, showDiagnostics, showPanel, fromAssistant, getMainWindow: () => mainWindow });
    direct = registerDirect({ipcMain, shell, getMainWindow:()=>mainWindow, fromAssistant, loginURL});
    preferences = createBaiduSettings({ safeStorage, directory: app.getPath('userData') });
    openAtLogin = app.getLoginItemSettings().openAtLogin;
    createWindow();
    createTray();
    screen.on('display-added', fitToDisplays);
    screen.on('display-removed', fitToDisplays);
    screen.on('display-metrics-changed', fitToDisplays);
    globalShortcut.register('CommandOrControl+Alt+A', () => togglePanel());
    globalShortcut.register('CommandOrControl+Alt+C', () => showPanel());

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('before-quit', () => { quitting = true; direct?.dispose(); erp?.dispose(); });
  app.on('will-quit', () => { stopTranslation(); globalShortcut.unregisterAll(); });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
