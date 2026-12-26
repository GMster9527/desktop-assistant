// 在项目根目录运行 npm exec electron ./tests/smoke.cjs。
// 使用临时数据目录。模拟托盘单击和快捷键触发，不注册系统级快捷键。
const { app, Tray, globalShortcut } = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { setTimeout: pause } = require('node:timers/promises');

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'assistant-test-'));
app.setPath('userData', profile);
app.setPath('sessionData', profile);
app.once('quit', () => {
  try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3 }); }
  catch { console.warn('临时测试目录正在使用，可在退出后删除', profile); }
});

const fixed = process.platform === 'win32' || process.platform === 'linux';
let tray, shortcut, centerShortcut, shape;
const setTip = Tray.prototype.setToolTip;
Tray.prototype.setToolTip = function (...args) {
  tray = this;
  return setTip.apply(this, args);
};
globalShortcut.register = (accelerator, callback) => {
  if (accelerator === 'CommandOrControl+Alt+A') shortcut = callback;
  else if (accelerator === 'CommandOrControl+Alt+C') centerShortcut = callback;
  else assert.fail('未知快捷键 ' + accelerator);
  return true;
};

async function check(win) {
  const wc = win.webContents;
  const read = expression => wc.executeJavaScript(expression, true);
  const query = selector => 'document.querySelector(' + JSON.stringify(selector) + ')';
  const click = selector => read(query(selector) + '.click()');
  const fill = (selector, value) => read(`(() => {
    const input = ${query(selector)};
    input.value = ${JSON.stringify(value)};
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  const until = async (test, action) => {
    const stop = Date.now() + 4000;
    while (Date.now() < stop) {
      if (await test()) return;
      await pause(40);
    }
    throw new Error('等待超时 ' + action);
  };
  const visible = selector => read('!!' + query(selector) + '?.getClientRects().length');
  const ball = () => win.isVisible() && read('document.querySelector("#ball-button").checkVisibility({checkVisibilityCSS:true})');
  const panel = () => win.isVisible() && read('document.querySelector("#panel").checkVisibility({checkVisibilityCSS:true})');
  const submit = () => click('#modal button[type=submit]');
  const score = () => read('document.querySelector("#total-score").textContent');
  const rows = () => read('JSON.parse(localStorage.getItem("stats.rows") || "[]")');
  const scene = () => read('document.querySelector(".climb").dataset.scene');

  await until(ball, '启动悬浮球');
  assert.equal(await read('typeof require'), 'undefined');
  assert.equal(await read('typeof window.api.showPanel'), 'function');
  assert.equal(await read('!!document.querySelector("#ball-button .vortex")'), true);
  const origin = await read('window.api.getBallPos()');
  assert.ok(win.isAlwaysOnTop(), '悬浮球应置顶');
  // 真实鼠标事件经过预加载桥，触发主进程展开窗口。
  const anchor = () => read(`(() => {
    const rect = document.querySelector('#ball-button').getBoundingClientRect();
    return [rect.x + rect.width / 2, rect.y + rect.height / 2].map(Math.round);
  })()`);
  const center = await anchor();
  // sendInputEvent 不移动系统指针。分开驱动两者，可复现原生窗口漏发鼠标离开事件。
  const { screen } = require('electron');
  let cursor = { x: origin[0] + 32, y: origin[1] + 32 };
  screen.getCursorScreenPoint = () => ({ ...cursor });
  const move = (x, y) => {
    const [left, top] = win.getPosition();
    cursor = { x: left + x, y: top + y };
    wc.sendInputEvent({ type: 'mouseMove', x, y });
  };
  const ballDisplay = () => screen.getDisplayNearestPoint({ x: origin[0] + 32, y: origin[1] + 32 });
  const centered = (wa = ballDisplay().workArea) => {
    const b = win.getBounds();
    assert.ok(Math.abs(b.x + b.width / 2 - wa.x - wa.width / 2) < 2, '面板在当前工作区水平居中');
    assert.ok(Math.abs(b.y + b.height / 2 - wa.y - wa.height / 2) < 2, '面板在当前工作区垂直居中');
  };
  // 跨 DIP 与物理像素时，系统可能对窗口位置进行 1 像素的取整。
  const pos = win.getPosition();
  assert.ok(origin.every((v, i) => Math.abs(v + 32 - (pos[i] + center[i])) < 2));
  const clipped = [{ x: center[0] - 32, y: center[1] - 32, width: 64, height: 64 }];
  if (fixed) assert.deepEqual(shape, clipped, '只接收悬浮球区域的点击');
  for (const type of ['mouseMove', 'mouseDown', 'mouseUp']) {
    wc.sendInputEvent({ type, x: center[0], y: center[1], button: 'left', clickCount: 1 });
  }
  await until(panel, '点击悬浮球');
  centered();
  if (fixed) assert.deepEqual(shape, [], '面板应完整显示');
  assert.equal(win.isAlwaysOnTop(), false);
  await click('#btn-pin');
  await until(() => win.isAlwaysOnTop(), '面板置顶');
  const offset = () => win.setPosition(win.getBounds().x + 6, win.getBounds().y + 6);
  win.emit('will-move');
  offset();
  const adjusted = win.getBounds();
  await pause(260);
  assert.deepEqual(win.getBounds(), adjusted, '面板手动拖动后停止延迟校正');

  let menu;
  tray.popUpContextMenu = value => { menu = value; };
  tray.emit('right-click');
  assert.equal(menu.items[0].label, '黑洞助理 ' + require('../package.json').version);
  assert.equal(menu.items[0].enabled, false);
  const { BrowserWindow, clipboard } = require('electron');
  const write = clipboard.writeText;
  let diagnostic, copied;
  try {
    clipboard.writeText = text => { copied=text; };
    const open = () => menu.items.find(item => item.label === '查看诊断信息…').click();
    const windows = () => BrowserWindow.getAllWindows().filter(w=>
      w.webContents.getURL().endsWith('/renderer/diagnostics.html'));
    open();
    await until(() => windows().length === 1 && windows()[0].isVisible(), '打开实时诊断');
    diagnostic = windows()[0];
    open();
    assert.equal(windows().length,1);
    const view = js => diagnostic.webContents.executeJavaScript(js);
    await until(()=>view('document.getElementById("status").textContent.includes("未连接")'),'实时诊断初始状态');
    const before = await view('document.getElementById("details").textContent');
    offset();
    await until(async()=>before !== await view('document.getElementById("details").textContent'), '实时刷新坐标');
    const latest = await view('document.getElementById("details").textContent');
    assert.match(latest, /中心偏移 X .*? \/ Y .*? DIP/);
    await view('document.getElementById("copy").click()');
    await until(()=>!!copied, '复制最新信息');
    assert.equal(copied, latest+'\nERP 最近状态　未连接');
    await view('setTimeout(()=>document.getElementById("close").click(),10);true');
    await until(()=>diagnostic.isDestroyed(), '关闭诊断');
  } finally {
    if (diagnostic && !diagnostic.isDestroyed()) diagnostic.destroy();
    clipboard.writeText=write;
  }
  menu.items.find(item => item.label === '主面板居中').click();
  centered();
  offset();
  tray.emit('click');
  centered();
  offset();
  centerShortcut();
  centered();
  offset();
  app.emit('second-instance', {}, [], '', {});
  centered();
  offset();
  screen.emit('display-metrics-changed', {}, screen.getPrimaryDisplay(), ['scaleFactor']);
  centered();
  assert.ok(win.isAlwaysOnTop());
  assert.equal(await read('document.querySelector("#btn-pin").getAttribute("aria-pressed")'), 'true');
  await click('#btn-pin');
  await until(() => !win.isAlwaysOnTop(), '取消置顶');
  console.log('✓ 悬浮球启动、预加载桥、展开面板和置顶切换');

  assert.ok(await visible('#tasks'));
  assert.equal(await read('document.querySelectorAll("[data-rk-status]").length'), 6);
  assert.equal(await read('document.querySelector(".rk-status strong").textContent'), '—');
  await click('[data-tab=stats]');
  if (await visible('#clear-sample')) { await click('#clear-sample'); await submit(); }
  assert.equal((await rows()).length, 0, '需要使用独立测试数据');
  await click('#add-row');
  await fill('[data-f=quantity]', '10');
  assert.equal(await score(), '6.5');
  await fill('[data-f=type]', '宠物视频');
  assert.equal(await score(), '20');
  await click('#goal-action');
  await fill('#goal', '40');
  await submit();
  assert.equal(await read('document.querySelector("#completion").textContent'), '50%');

  await click('#style-trigger');
  const themes = await read('Array.from(document.querySelectorAll("#modal [data-art]"), el => el.dataset.art)');
  assert.equal(new Set(themes).size, 7);
  for (const id of themes) {
    if (!(await visible('#modal'))) await click('#style-trigger');
    await click('[data-art="' + id + '"]');
    assert.equal(await scene(), id);
    assert.equal(await score(), '20');
    assert.ok(await read('document.querySelector("#hike #route").getTotalLength() > 0'));
    assert.ok(await read('document.querySelector("#climber").children.length > 0'));
  }
  await click('#btn-theme');
  assert.equal(await read('document.documentElement.dataset.theme'), 'light');
  await click('#btn-theme');
  assert.equal(await read('document.documentElement.dataset.theme'), 'dark');
  console.log('✓ 计分、目标、明暗模式与七种进度样式', themes.join(', '));

  await click('#operator-settings');
  await fill('#op-rows input', '测试甲');
  await submit();
  await fill('[data-f=operator]', '测试甲');
  await click('#operator-settings');
  await fill('#op-rows input', '测试乙');
  await submit();
  assert.equal((await rows())[0].operator, '测试甲');
  assert.equal(await read(query('[data-f=operator]') + '.value'), '测试甲');
  await fill('[data-f=operator]', '测试乙');
  assert.equal((await rows())[0].operator, '测试乙');

  const originalDate = (await rows())[0].startDate;
  await click('[data-datefield=doneDate]');
  await click('[data-date="' + originalDate.slice(0,7) + '-28"]');
  assert.equal((await rows())[0].doneDate, originalDate.slice(0,7) + '-28');
  await click('[data-datefield=doneDate]');
  await click('[data-clear]');
  assert.equal((await rows())[0].doneDate, '');
  await click('[data-datefield=startDate]');
  await click('.date-popover [data-step="1"]');
  await click('.date-popover [data-date$="-01"]:not(.cal-other)');
  const shifted = (await rows())[0];
  assert.notEqual(shifted.startDate.slice(0,7), originalDate.slice(0,7));
  assert.equal(shifted.month, shifted.startDate.slice(0,7));
  assert.equal(await score(), '20');
  await click('#prev-month');
  assert.equal(await score(), '0');
  await click('#next-month');
  assert.equal(await score(), '20');
  console.log('✓ 运营改名与历史保留、日历选取和清除、跨月统计');

  await click('#btn-close');
  await until(ball, 'X 收起面板');
  assert.deepEqual(await read('window.api.getBallPos()'), origin);
  assert.ok(win.isAlwaysOnTop());
  await click('#ball-button');
  await until(panel, '重新展开');
  assert.equal(await score(), '20');
  assert.equal(await scene(), themes.at(-1));
  await click('#btn-collapse');
  await until(ball, '减号收起面板');
  move(...center);
  await pause(360);
  const hasMenu = () => visible('[data-quick=tasks]');
  assert.equal(await hasMenu(), false, '收起后鼠标停留在球上不应立刻展开');
  if (fixed) {
    const hover = async () => {
      move(3, 3);
      await pause(110);
      move(...center);
      await until(hasMenu, '重新移入悬浮球');
    };
    await hover();
    const button = await read(`(() => {
      const b = document.querySelector('[data-quick=tasks]').getBoundingClientRect();
      return [b.x + b.width/2,b.y + b.height/2].map(Math.round);
    })()`);
    move(...button);
    await pause(380);
    assert.ok(await hasMenu(), '鼠标移到功能键时菜单保留');
    if (!await read('matchMedia("(prefers-reduced-motion: reduce)").matches')) {
      move(3, 3);
      await until(() => read('document.querySelector("#ball").classList.contains("closing")'), '透明空白处开始收起');
      move(...center);
      await pause(370);
      assert.ok(await hasMenu(), '收起动画期间移回球心可继续使用');
    }
    move(3, 3);
    await until(async () => !await hasMenu(), '在透明画布内移开也应收起');
    await hover();
    cursor = { x: pos[0] - 70, y: pos[1] - 70 };
    await until(async () => !await hasMenu(), '漏发 mouseleave 时自动收起');
    await until(() => shape?.length === 1, '恢复点击穿透');
    assert.deepEqual(shape, clipped);
    await hover();
    console.log('✓ 减号收起、防误弹、悬停按钮、透明区域移出与漏发事件');
  }
  for (const clickCount of [1, 2]) {
    for (const type of ['mouseDown', 'mouseUp']) {
      wc.sendInputEvent({ type, x: center[0], y: center[1], button: 'left', clickCount });
    }
    if (clickCount === 1) {
      await pause(100);
      assert.ok(await ball(), '快速双击的第二击仍应落在悬浮球');
    }
  }
  await until(panel, '双击悬浮球');
  centered();
  // 模拟首轮校正结束后才发生的 Windows 位移。检查原生边界与实际可见内容。
  await pause(340);
  const initial = win.getBounds();
  win.setPosition(initial.x - 5, initial.y - 48);
  await pause(180);
  centered();
  const fraction = await read(`(() => {
    const r = document.querySelector('#panel').getBoundingClientRect();
    return [(r.left + r.width / 2) / innerWidth, (r.top + r.height / 2) / innerHeight];
  })()`);
  const content = win.getContentBounds();
  const display = ballDisplay(), wa = display.workArea;
  const dx = content.x + content.width * fraction[0] - wa.x - wa.width / 2;
  const dy = content.y + content.height * fraction[1] - wa.y - wa.height / 2;
  assert.ok(Math.abs(dx) < 2 && Math.abs(dy) < 2, '可见面板与工作区同心');
  // 打开后缩放变化，系统仍报告旧屏边界。必须按悬浮球所在屏的新工作区复查。
  const { getDisplayMatching, getAllDisplays } = screen;
  try {
    const old = { ...display, id: display.id + 1, scaleFactor: 1.5, workArea: { ...wa, x: wa.x - wa.width } };
    const changed = { ...display, workArea: { ...wa, y: wa.y + 32, height: wa.height - 32 } };
    screen.getAllDisplays = () => [old, changed];
    screen.getDisplayMatching = () => old;
    screen.emit('display-metrics-changed', {}, changed, ['workArea', 'scaleFactor']);
    centered(changed.workArea);
  } finally {
    screen.getDisplayMatching = getDisplayMatching;
    screen.getAllDisplays = getAllDisplays;
  }
  cursor = { x: pos[0] + 3, y: pos[1] + 3 };
  shortcut();
  await until(ball, '快捷键收起');
  const canvas = win.getBounds();
  if (fixed) {
    assert.deepEqual(shape, clipped);
    assert.deepEqual(await anchor(), center);
  }
  move(3, 3);
  await pause(110);
  move(...center);
  await until(() => visible('[data-quick=tasks]'), '悬停展开快捷菜单');
  if (fixed) {
    assert.deepEqual(shape, []);
    for (let i = 0; i < 12; i++) {
      assert.deepEqual(win.getBounds(), canvas, '悬停期间原生窗口不缩放或移动');
      assert.deepEqual(await anchor(), center, '菜单动画中球心保持固定');
      await pause(22);
    }
    await read("document.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape'}))");
    await until(async () => !await visible('[data-quick=tasks]'), 'Esc 收起');
    await until(() => shape?.length === 1, '恢复悬浮球交互区域');
    assert.deepEqual(shape, clipped);
    assert.deepEqual(win.getBounds(), canvas);
    assert.deepEqual(await anchor(), center);
    await read("document.querySelector('#ball-button').dispatchEvent(new KeyboardEvent('keydown', {key:'ArrowRight',bubbles:true}))");
    await until(() => visible('[data-quick=tasks]'), '方向键重新展开快捷菜单');
  }
  await pause(650);
  const rect = await read('document.querySelector("#ball-button").getBoundingClientRect().toJSON()');
  const [x,y] = win.getPosition();
  assert.ok(Math.abs(x + rect.x + rect.width/2 - origin[0] - 32) < 2, '悬浮球横向锚点');
  assert.ok(Math.abs(y + rect.y + rect.height/2 - origin[1] - 32) < 2, '悬浮球纵向锚点');
  await click('[data-quick=tasks]');
  await until(() => visible('#tasks'), '通过菜单进入需求任务');
  centered();
  await read('window.api.hide()');
  await until(() => !win.isVisible(), '隐藏到托盘');
  assert.equal(win.isDestroyed(), false);
  tray.emit('click');
  await until(panel, '托盘单击恢复');
  centered();
  assert.equal(win.isAlwaysOnTop(), false);
  assert.equal(await score(), '20');
  shortcut();
  await until(ball, '快捷键收起');
  await pause(260);
  assert.deepEqual(win.getBounds(), canvas, '收起后延迟校正不能移动悬浮球');
  shortcut();
  await until(panel, '快捷键恢复');
  centered();
  console.log('✓ 双击居中与显示后复查、X 收起、重开、快捷键、悬停锚点、托盘隐藏与恢复');
}

const fail = error => { console.error(error); app.exit(1); };
process.on('uncaughtException', fail);
process.on('unhandledRejection', fail);
setTimeout(() => fail(new Error('冒烟测试运行超时')), 30000);
app.once('browser-window-created', (_, win) => {
  if (fixed) {
    const setShape = win.setShape.bind(win);
    win.setShape = rects => {
      setShape(rects);
      shape = rects;
    };
  }
  const wc = win.webContents;
  wc.on('console-message', (_, level, message) => {
    if (level >= 3) fail(new Error(message));
  });
  wc.once('did-finish-load', () => check(win).then(() => app.exit(0), fail));
});
require('../main.js');
