'use strict';

// Node 使用模拟窗口，Electron 使用隔离分区中的静态网页。两种模式均不访问真实 ERP。
const { EventEmitter } = require('node:events');
const assert = require('node:assert/strict');
const { setTimeout: pause } = require('node:timers/promises');
const { registerERP } = require('../erp-window');

function harness(BrowserWindow, session, shell) {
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
    BrowserWindow, ipcMain, session, shell,
    getMainWindow: () => ({ webContents: sender, isDestroyed: () => false }),
    fromAssistant: e => e.sender === sender && e.senderFrame === sender.mainFrame
  });
  return {
    events, bridge, ipcMain,
    open: (e = assistant, fresh = false) => ipcMain['erp-open'](e, fresh),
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
        const pathname = new URL(req.url).pathname;
        const html = pathname === '/login' ? '<button onclick="window.open(\'/index\')">Continue</button>'
          : pathname === '/index' ? shell : page;
        return new Response(html, { headers: { 'Content-Type': 'text/html;charset=UTF-8' } });
      });
      return s;
    }
  });
  assert.deepEqual(await h.open(), { ok: true });
  const [win] = BrowserWindow.getAllWindows();
  assert.equal(win.webContents.getURL(), 'https://shopifymgr.doub8.com/login');
  h.cmd({ kind: 'read', status: '待提交', id: 4 });
  assert.match(h.events.pop().message, /请登录/);
  await win.webContents.executeJavaScript('document.querySelector("button").click()');
  // 登录页本身的首次 did-finish-load 可能先于新窗口请求到达。
  for (let i=0; i<100 && (!win.webContents.getURL().endsWith('/index') ||
      win.webContents.isLoadingMainFrame()); i++) await pause(40);
  assert.equal(BrowserWindow.getAllWindows().length, 1);
  assert.equal(win.webContents.getURL(), 'https://shopifymgr.doub8.com/index');
  assert.deepEqual(h.events.shift(), {kind:'page',state:'site'});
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

  function simulated(load, shell) {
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
      loadURL(url) { this.url = url; return load?.(this); }
      isDestroyed() { return this.closed; }
      isMinimized() { return false; }
      show() { this.shown = true; }
      focus() { this.focused = true; }
      destroy() { this.closed = true; this.emit('closed'); }
    }
    const h = harness(Window, {
      fromPartition(name) {
        assert.equal(name.startsWith('persist:'), false);
        const current = partition = Object.assign(new EventEmitter(), {
          name,
          setPermissionCheckHandler: fn => { current.check = fn; },
          setPermissionRequestHandler: fn => { current.request = fn; },
          clearStorageData: async () => { current.cleared = true; },
          closeAllConnections: async () => { current.disconnected = true; },
          webRequest: {
            onBeforeRequest: fn => { current.filter = fn; },
            onCompleted: (_,fn) => { current.complete = fn; },
            onErrorOccurred: (_,fn) => { current.error = fn; }
          }
        });
        return partition;
      }
    }, shell);
    return { ...h, get window() { return win; }, get session() { return partition; } };
  }

  test('限定本地窗口、独立分区、禁止越域导航、弹窗、权限和下载', async t => {
    const h = simulated();
    t.after(h.bridge.dispose);
    assert.equal((await h.open({})).ok, false);
    assert.equal(h.window, undefined);
    assert.equal((await h.open()).ok, true);
    const w = h.window;
    assert.equal(w.url, 'https://shopifymgr.doub8.com/login');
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

  test('主动重新登录关闭旧会话，拒绝外部请求和前一个窗口的迟到事件', async t => {
    const h = simulated();
    t.after(h.bridge.dispose);
    await h.open();
    const first = h.window, previous = h.session;
    const post = {url:first.url + '?x=private',method:'POST',statusCode:403};
    previous.complete(post);
    assert.deepEqual(h.events.pop(), {kind:'login-status',status:403});
    assert.match(h.bridge.diagnostic(),/HTTP 403/);
    previous.error({...post,error:'net::ERR_TIMED_OUT'});
    assert.deepEqual(h.events.pop(),{kind:'login-status',code:'ERR_TIMED_OUT'});
    assert.ok(!h.bridge.diagnostic().includes('private'));
    assert.equal((await h.open({},true)).ok,false);
    assert.equal(h.window,first);
    assert.equal((await h.open(undefined,true)).ok,true);
    assert.ok(first.closed && previous.disconnected && previous.cleared);
    assert.notEqual(previous.name,h.session.name);
    assert.equal(h.window.url,first.url);
    previous.complete(post);
    first.webContents.emit('did-navigate',{},first.url,401);
    assert.deepEqual(h.events,[]);
    assert.equal(h.bridge.diagnostic(),'登录页已打开');
  });

  test('读取中会话过期只通知一次，下次打开使用新分区，处理后台 302 返回登录页', async t => {
    const h = simulated();
    t.after(h.bridge.dispose);
    await h.open();
    const first=h.window, login=first.url, home='https://shopifymgr.doub8.com/index';
    first.url=home;
    first.out={value:{rows:[['late']]}};
    h.cmd({kind:'read',status:'待提交',id:1});
    const rejected={url:home,resourceType:'xhr',statusCode:401};
    h.session.complete({...rejected,resourceType:'image'});
    h.session.complete({...rejected,url:'https://example.org/'});
    assert.deepEqual(h.events,[]);
    h.session.complete(rejected);
    h.session.complete(rejected);
    await pause(5);
    assert.deepEqual(h.events,[{kind:'expired',reason:'http-401'}]);
    assert.equal((await h.open()).ok,true);
    assert.ok(first.closed && first !== h.window);
    h.window.webContents.emit('did-navigate',{},home,200);
    h.window.webContents.emit('did-navigate',{},login,200);
    assert.deepEqual(h.events.at(-1),{kind:'expired',reason:'redirect'});
  });

  test('按白名单读取、进度回报、拒绝未知状态、错误来源及重复点击', async t => {
    const h = simulated();
    t.after(h.bridge.dispose);
    await h.open();
    const w = h.window, read = { kind: 'read', status: '全部', id: 1 };
    w.url = 'https://shopifymgr.doub8.com/index';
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
    h.window.url = 'https://shopifymgr.doub8.com/index';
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

  test('直接打开登录入口，站内跳转未提交时不销毁窗口或提前开放读取', async t => {
    let times = 0;
    const h = simulated(w => {
      times++;
      assert.equal(w.url, 'https://shopifymgr.doub8.com/login');
      w.url = '';
      w.webContents.emit('did-fail-load', {}, -3, 'ERR_ABORTED', '', true);
      return Promise.reject({ code: 'ERR_ABORTED', errno: -3 });
    });
    t.after(h.bridge.dispose);
    const pending = h.open(), other = h.open();
    await pause(5);
    const w = h.window;
    assert.equal(times, 1);
    assert.ok(!w.closed && !w.shown);
    w.url = 'https://shopifymgr.doub8.com/index';
    w.webContents.emit('did-fail-load', {}, -105, 'ERR_NAME_NOT_RESOLVED', '', false);
    w.webContents.emit('dom-ready');
    assert.deepEqual(await Promise.all([pending, other]), [{ok:true}, {ok:true}]);
    assert.ok(w.shown);
    assert.equal(w.webContents.listenerCount('dom-ready'), 0);
  });

  test('登录失败区分域名、证书、拒绝访问和不安全跳转，重新打开能恢复', async t => {
    const cases = ['ERR_NAME_NOT_RESOLVED','ERR_CERT_DATE_INVALID','HTTP_403','ERP_ORIGIN','ERP_CLOSED'];
    let index = 0;
    const h = simulated(w => {
      const code = cases[index++];
      if (code === 'ERP_CLOSED') return w.destroy();
      if (code === 'ERP_ORIGIN') return w.webContents.emit('will-redirect',
        { preventDefault() {} }, 'http://shopifymgr.doub8.com/login');
      if (code === 'HTTP_403') return w.webContents.emit('did-navigate', {}, w.url, 403);
      if (code) throw Object.assign(new Error('private-url?login=user'), { code });
    });
    t.after(h.bridge.dispose);
    for (const expected of cases) {
      const result = await h.open();
      assert.equal(result.ok, false);
      assert.equal(result.code, expected);
      assert.ok(result.message.includes(expected) && !result.message.includes('private-url'));
      assert.ok(h.window.closed && h.session.cleared);
    }
    assert.equal((await h.open()).ok, true);
  });

  test('在原窗口访问固定后台，不重放表单，不跟随站外或不安全链接', async t => {
    const h = simulated();
    t.after(h.bridge.dispose);
    await h.open();
    const w=h.window, login=w.url;
    for (const url of ['http://shopifymgr.doub8.com/index','https://example.org/index','https://shopifymgr.doub8.com/change']) {
      assert.equal(w.handler({url}).action,'deny');
    }
    w.handler({url:'https://shopifymgr.doub8.com/index',postBody:{}});
    h.cmd({kind:'home'}, {});
    await pause(10);
    assert.equal(w.url,login);
    h.cmd({kind:'home',url:'https://example.org/'});
    assert.equal(w.url,'https://shopifymgr.doub8.com/index');
    assert.equal(h.window,w);
  });

  test('本机说明只含固定书签及使用步骤，助理退出后删除',async t=>{
    const fs=require('node:fs');
    let file;
    const h=simulated(undefined, {openPath:async p=>{file=p;return ''}});
    t.after(h.bridge.dispose);
    h.cmd({kind:'browser-guide'},{});
    assert.equal(file,undefined);
    h.cmd({kind:'browser-guide'});
    const html=fs.readFileSync(file,'utf8');
    assert.ok(!html.includes('%%ACTION%%'));
    const code=decodeURIComponent(html.match(/href="javascript:([^"]+)"/)[1]);
    assert.ok(code.includes('function exportRuiku(') && code.includes('function collectRuiku('));
    assert.doesNotThrow(()=>new Function(code));
    assert.equal(h.window,undefined);
    h.bridge.dispose();
    assert.equal(fs.existsSync(file),false);
  });
}
