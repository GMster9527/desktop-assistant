'use strict';

// Node 使用模拟窗口，Electron 使用隔离分区中的静态网页。两种模式均不访问真实 ERP。
const { EventEmitter } = require('node:events');
const assert = require('node:assert/strict');
const { setTimeout: pause } = require('node:timers/promises');
const { registerERP } = require('../erp-window');

function harness(BrowserWindow, session) {
  const events = [];
  const sender = {
    mainFrame: {}, isDestroyed: () => false,
    send(channel, message) {
      assert.equal(channel, 'erp-event');
      events.push(message);
    }
  };
  const assistant = { sender, senderFrame: sender.mainFrame };
  const ipcMain = new EventEmitter();
  ipcMain.handle = (key, fn) => { ipcMain[key] = fn; };
  ipcMain.removeHandler = key => { delete ipcMain[key]; };
  const bridge = registerERP({
    BrowserWindow, ipcMain, session,
    getMainWindow: () => ({ webContents: sender, isDestroyed: () => false }),
    fromAssistant: e => e.sender === sender && e.senderFrame === sender.mainFrame
  });
  return {
    events, bridge, ipcMain,
    open: (e = assistant) => ipcMain['erp-open'](e),
    cmd: (request, e = assistant) => ipcMain.emit('erp-command', e, request)
  };
}

async function isolatedWorldTest() {
  const { app, BrowserWindow, session } = require('electron');
  const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'erp-window-test-'));
  app.setPath('userData', profile);
  app.setPath('sessionData', profile);
  app.once('quit', () => {
    try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 2 }); } catch {}
  });
  app.commandLine.appendSwitch('host-resolver-rules', 'MAP * ~NOTFOUND');
  await app.whenReady();
  const page = `<!doctype html><meta charset="utf-8">
    <div role="radio" aria-checked="true">仅查看自己</div>
    <ul><li class="active">待提交(1)</li><li>待审核(0)</li><li>审核失败(0)</li>
      <li>审核通过(0)</li><li>已作废(0)</li><li>全部(1)</li></ul>
    <table><thead><tr><th>需求编号</th><th>需求发布人</th><th>任务类型</th></tr></thead>
      <tbody><tr><td>ABC123</td><td>测试甲</td><td>常规视频</td></tr></tbody></table>`;
  const h = harness(function TestWindow(options) {
    return new BrowserWindow({ ...options, frame: false });
  }, {
    fromPartition(name, opts) {
      const s = session.fromPartition(name, opts);
      s.protocol.handle('https', req => {
        const shell = '<!doctype html><iframe width="900" height="540" src="/tasks"></iframe>';
        const html = new URL(req.url).pathname === '/index' ? shell : page;
        return new Response(html, { headers: { 'Content-Type': 'text/html;charset=UTF-8' } });
      });
      return s;
    }
  });
  assert.deepEqual(await h.open(), { ok: true });
  const [win] = BrowserWindow.getAllWindows();
  if (win.webContents.isLoadingMainFrame()) await new Promise(resolve => win.webContents.once('did-stop-loading', resolve));
  h.cmd({ kind: 'read', status: '待提交', id: 1 });
  const visible = await win.webContents.executeJavaScript('!!(globalThis.erpRead || globalThis.api || globalThis.require)');
  assert.equal(visible, false);
  for (let i = 0; i < 80 && !h.events.some(e => ['failed', 'result'].includes(e.kind)); i++) await pause(100);
  const msg = h.events.at(-1);
  assert.equal(msg?.kind, 'result', JSON.stringify(h.events));
  assert.equal(msg.value.rows[0][1], '测试甲');
  assert.equal(h.events[0].kind, 'progress');
  h.cmd({ kind: 'read', status: '待提交', id: 2 });
  h.cmd({ kind: 'cancel', id: 2 });
  await pause(900);
  assert.equal(h.events.at(-1).kind, 'cancelled');
  h.cmd({ kind: 'stop' });
  assert.equal(h.events.at(-1).kind, 'bye');
  h.bridge.dispose();
  console.log('PASS ERP 隔离窗口、模拟任务读取、进度、停止与断开');
}

if (process.versions.electron) {
  const { app } = require('electron');
  isolatedWorldTest().then(() => app.exit(0), error => { console.error(error); app.exit(1); });
} else {
  const test = require('node:test');

  function simulated() {
    let win, partition;
    class Window extends EventEmitter {
      constructor(opts) {
        super();
        win = this;
        this.opts = opts;
        this.webContents = Object.assign(new EventEmitter(), {
          setWindowOpenHandler: handler => { this.handler = handler; },
          getURL: () => this.url, isDestroyed: () => this.closed, isLoadingMainFrame: () => false,
          executeJavaScriptInIsolatedWorld: async (id, [{ code }]) => {
            assert.equal(id, 1001);
            this.calls.push(code);
            return this.calls.length === 1 ? true : this.out;
          }
        });
        this.calls = [];
      }
      loadURL(url) { this.url = url; }
      isDestroyed() { return this.closed; }
      isMinimized() { return false; }
      show() {}
      focus() { this.focused = true; }
      destroy() { this.closed = true; this.emit('closed'); }
    }
    const h = harness(Window, {
      fromPartition(name) {
        assert.equal(name.startsWith('persist:'), false);
        partition = Object.assign(new EventEmitter(), {
          setPermissionCheckHandler: fn => { partition.check = fn; },
          setPermissionRequestHandler: fn => { partition.request = fn; },
          clearStorageData: async () => { partition.cleared = true; },
          webRequest: { onBeforeRequest: fn => { partition.filter = fn; } }
        });
        return partition;
      }
    });
    return { ...h, get window() { return win; }, get session() { return partition; } };
  }

  test('限定本地窗口、独立分区、禁止越域导航、弹窗、权限和下载', async t => {
    const h = simulated();
    t.after(h.bridge.dispose);
    assert.equal((await h.open({})).ok, false);
    assert.equal(h.window, undefined);
    assert.equal((await h.open()).ok, true);
    const w = h.window;
    assert.equal(w.url, 'https://shopifymgr.doub8.com/index');
    const pref = w.opts.webPreferences;
    assert.equal(pref.preload, undefined);
    assert.ok(pref.sandbox && pref.contextIsolation && !pref.nodeIntegration && pref.webSecurity);
    assert.equal(w.handler().action, 'deny');
    assert.equal(h.session.check(), false);
    h.session.request({}, 'camera', ok => assert.equal(ok, false));
    let blocked = 0;
    const event = { preventDefault: () => blocked++ };
    h.session.emit('will-download', event);
    w.webContents.emit('will-redirect', event, 'https://shopifymgr.doub8.com.example.org');
    w.webContents.emit('will-navigate', event, 'file:///x');
    w.webContents.emit('will-navigate', event, w.url);
    assert.equal(blocked, 3);
    h.session.filter({ resourceType: 'subFrame', url: 'https://example.org' }, v => assert.equal(v.cancel, true));
    await h.open();
    assert.ok(w.focused);
    h.cmd({ kind: 'stop' }, {});
    assert.ok(!w.closed);
    h.cmd({ kind: 'stop' });
    assert.ok(w.closed && h.session.cleared);
    assert.equal(h.events.at(-1).kind, 'bye');
  });

  test('按白名单读取、进度回报、拒绝未知状态、错误来源及重复点击', async t => {
    const h = simulated();
    t.after(h.bridge.dispose);
    await h.open();
    const w = h.window, read = { kind: 'read', status: '全部', id: 1 };
    h.cmd(read, {});
    h.cmd({ ...read, status: '自定义' });
    h.cmd({ ...read, id: '1' });
    assert.equal(w.calls.length, 0);
    w.out = { p: { pages: 1, rows: 0 }, value: { names: [], rows: [] } };
    h.cmd(read);
    h.cmd({ ...read, id: 2 });
    await pause(5);
    assert.deepEqual(h.events.map(e => e.kind), ['failed', 'progress', 'result']);
    assert.deepEqual(h.events.map(e => e.id), [2, 1, 1]);
    w.url = 'https://example.org/';
    h.cmd({ ...read, id: 3 });
    await pause(5);
    assert.equal(w.calls.length, 2);
    assert.equal(h.events.at(-1).kind, 'failed');
  });

  test('取消与断开后丢弃旧任务，释放 IPC 监听', async () => {
    const h = simulated();
    await h.open();
    h.cmd({ kind: 'ping' });
    h.cmd({ kind: 'read', status: '待审核', id: 7 });
    h.cmd({ kind: 'cancel', id: 6 });
    h.cmd({ kind: 'cancel', id: 7 });
    h.cmd({ kind: 'stop' });
    await pause(5);
    assert.deepEqual(h.events.map(e => e.kind), ['pong', 'cancelled', 'bye']);
    h.bridge.dispose();
    assert.equal(h.ipcMain.listenerCount('erp-command'), 0);
    assert.equal(h.ipcMain['erp-open'], undefined);
  });
}
