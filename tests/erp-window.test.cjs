'use strict';

// Node 使用模拟窗口，Electron 使用隔离分区中的静态网页。两种模式均不访问真实 ERP。
const { EventEmitter } = require('node:events');
const assert = require('node:assert/strict');
const { setTimeout: pause } = require('node:timers/promises');
const { registerERP } = require('../erp-window');

function harness(BrowserWindow, session, shell, register = registerERP, dialog) {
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
  const bridge = register({
    BrowserWindow, ipcMain, session, shell, dialog,
    Menu: process.versions.electron ? null : { buildFromTemplate: items => items }, showPanel() {},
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

  // 用内存中的虚构配置单独加载模块，不在应用目录创建或覆盖入口文件。
  function configured(json) {
    const fs = require('node:fs'), path = require('node:path');
    const filename = require.resolve('../erp-window');
    const root = path.dirname(filename);
    const local = require('node:module').createRequire(filename);
    const load = require('node:vm').compileFunction(fs.readFileSync(filename,'utf8'),
      ['module', 'require', '__dirname'], { filename });
    const fakeFS = { ...fs, readFileSync(file, ...args) {
      return file === path.join(root, 'erp-entry.json') ? json : fs.readFileSync(file, ...args);
    }};
    const mod = {};
    load(mod, name => name === 'node:fs' ? fakeFS : local(name), root);
    return mod.exports;
  }

  function simulated(load, shell, register, dialog) {
    let win, partition, nextID = 0;
    class Window extends EventEmitter {
      constructor(opts) {
        super();
        win = this;
        this.opts = opts;
        this.webContents = Object.assign(new EventEmitter(), {
          id: ++nextID,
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
      setMenu(menu) { this.menu = menu; }
      isDestroyed() { return this.closed; }
      isMinimized() { return false; }
      isVisible() { return !!this.shown; }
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
            onResponseStarted: (_,fn) => { current.response = fn; },
            onCompleted: (_,fn) => { current.complete = fn; },
            onErrorOccurred: (_,fn) => { current.error = fn; }
          }
        });
        return partition;
      }
    }, shell, register, dialog);
    return { ...h, get window() { return win; }, get session() { return partition; } };
  }

  test('可选入口只接受同源单段路径，拒绝后台、跨域、查询参数与格式错误的配置', () => {
    const origin = 'https://shopifymgr.doub8.com';
    for (const path of ['/login', '/Ab_1', '/example-123', '/' + 'a'.repeat(40)]) {
      assert.equal(configured(JSON.stringify({path})).loginURL, origin + path);
    }
    for (const path of [null, 5, ['/DEMO'], '/index', '/INDEX', '/abc', '/' + 'a'.repeat(41),
      '//example.org', 'https://example.org/entry', '/demo/', '/dept/path', '/demo?x=1',
      '/demo#hash', '/demo%2Fpath', '/demo"', '/demo\n']) {
      assert.equal(configured(JSON.stringify({path})).loginURL, origin + '/login');
    }
    assert.equal(configured('{').loginURL, origin + '/login');
  });

  test('公司入口与 /login 互跳、提交、重新登录及后台返回时状态正确', async t => {
    const origin = 'https://shopifymgr.doub8.com';
    const entry = origin + '/EXAMPLE', standard = origin + '/login', home = origin + '/index';
    const custom = configured('{"path":"/EXAMPLE"}');
    let external, guide;
    const h = simulated(undefined, {
      openExternal: async url => { external = url; },
      openPath: async file => { guide = require('node:fs').readFileSync(file, 'utf8'); return ''; }
    }, custom.registerERP);
    t.after(h.bridge.dispose);
    assert.deepEqual(await h.open(), {ok:true});
    const w = h.window;
    assert.equal(w.url, entry);
    assert.equal(h.bridge.diagnostic(), '登录页已打开');
    w.menu.find(item => item.label === '在浏览器登录').click();
    assert.equal(external, entry);
    h.cmd({kind:'browser-guide'});
    assert.ok(guide.includes(`href="${entry}"`) && !guide.includes(`href="${standard}"`));
    assert.ok(guide.includes(`href="${home}"`));
    assert.ok(!decodeURIComponent(guide.match(/href="javascript:([^"]+)"/)[1]).includes('/EXAMPLE'));
    for (const [url, post] of [[standard + '/?next=test', entry], [entry + '/#test', standard]]) {
      h.session.complete({url:post, method:'POST', statusCode:401, resourceType:'xhr'});
      assert.deepEqual(h.events.shift(), {kind:'login-status', status:401});
      w.webContents.emit('did-start-navigation', {}, url, false, true);
      w.url = url;
      w.webContents.emit('did-navigate', {}, url, 200);
      assert.deepEqual(h.events.shift(), {kind:'page', state:'login'});
      h.cmd({kind:'read', status:'全部', id:1});
      assert.match(h.events.shift().message, /请登录/);
      assert.equal(w.calls.length, 0);
    }
    h.cmd({kind:'home'});
    assert.equal(w.url, home);
    w.webContents.emit('did-navigate', {}, home, 200);
    w.webContents.emit('did-navigate', {}, entry, 200);
    assert.deepEqual(h.events, [{kind:'page', state:'site'}, {kind:'expired', reason:'redirect'}]);
    assert.ok(!h.bridge.diagnostic().includes('EXAMPLE'));
    await h.open(undefined, true);
    assert.ok(w.closed);
    assert.equal(h.window.url, entry);
  });

  test('书签和同源任务子框架在非标准入口遇到可见密码框即停止，不读取输入内容', async () => {
    const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
    const script = name => '(' + fs.readFileSync(path.join(__dirname, '../renderer', name), 'utf8') + ')';
    const location = { origin:'https://shopifymgr.doub8.com', pathname:'/EXAMPLE' };
    const getComputedStyle = () => ({ visibility:'visible', opacity:'1' });
    const visible = { isConnected:true, getClientRects:()=>[{}], closest:()=>null };
    const input = { ...visible, get value() { assert.fail('不应读取输入内容'); } };
    const window = { getComputedStyle };
    window.top = window;
    const login = input.ownerDocument = {
      body:{}, defaultView:window, location,
      querySelectorAll: selector => selector === 'input[type=password]' ? [input] : []
    };
    const alerts = [];
    const bookmark = vm.runInNewContext(script('erp-export.js'),
      { window, document:login, location, getComputedStyle, alert:msg => alerts.push(msg) });
    bookmark(() => assert.fail('不应开始读取'));
    assert.match(alerts[0], /请重新登录/);
    const frame = { ...visible, contentDocument:login };
    const document = frame.ownerDocument = {
      defaultView:window, location:{ ...location, pathname:'/index' },
      querySelectorAll: selector => selector === 'iframe' ? [frame] : []
    };
    const collect = vm.runInNewContext(script('erp-reader.js'), { document, location:document.location });
    await assert.rejects(collect('全部'), /请重新登录/);
  });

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

  test('登录窗口可打开诊断，旧请求、旧计时器和网页错误信息不能改变新诊断', async t => {
    const h = simulated();
    t.after(h.bridge.dispose);
    await h.open();
    const w = h.window;
    assert.ok(w.menu.find(item=>item.label==='登录诊断'));
    w.webContents.executeJavaScript = async () => 'accepted';
    const post={url:w.url,method:'POST',resourceType:'xhr'};
    const start = id=>h.session.filter({...post,id},res=>assert.equal(res.cancel,false));
    start(1);
    h.session.complete({...post,id:1,statusCode:200});
    start(2);
    h.session.complete({...post,id:1,statusCode:403});
    assert.match(h.bridge.diagnostic(),/等待锐酷响应/);
    h.session.complete({...post,id:2,statusCode:401});
    await pause(350);
    assert.match(h.bridge.diagnostic(),/HTTP 401/);
    assert.equal(w.url,post.url);
    w.webContents.emit('did-fail-load',{},-101,'unknown secret','https://shopifymgr.doub8.com/index?t=private',true);
    assert.match(h.bridge.diagnostic(),/跳转失败.*ERP_LOAD/);
    assert.doesNotMatch(h.bridge.diagnostic(),/private|secret/);
  });

  test('HTTP 200 后独立计时，加载与未响应有区分。只更新同一轮迟到的结果', async t => {
    async function attempt(execute, loading = false) {
      const h = simulated();
      t.after(h.bridge.dispose);
      await h.open();
      const wc = h.window.webContents;
      wc.isLoadingMainFrame = () => loading;
      wc.executeJavaScript = execute;
      const post = {id:10, url:h.window.url, method:'POST', resourceType:'xhr'};
      h.session.filter(post, res => assert.equal(res.cancel,false));
      h.session.complete({...post,statusCode:200,responseHeaders:{
        'Content-Type':['application/json; charset=private'], 'Other':['private']
      }});
      return {h,wc,post};
    }
    let release, stale;
    const busy = await attempt(() => new Promise(resolve => { release=resolve; }));
    const retry = await attempt(() => new Promise(resolve => { stale=resolve; }));
    const loading = await attempt(async ()=>'denied:503', true);
    const recovered = await attempt(async ()=>'denied:501', true);
    const nav = await attempt(async ()=>'unknown');
    nav.wc.emit('did-start-navigation',{},'https://shopifymgr.doub8.com/index',false,true);
    await pause(420);
    recovered.wc.isLoadingMainFrame=()=>false;
    await pause(6800);
    assert.match(busy.h.bridge.diagnostic(),/HTTP 200.*JSON.*检查超时.*脚本没有回应/);
    assert.match(loading.h.bridge.diagnostic(),/主页面仍在加载/);
    assert.match(recovered.h.bridge.diagnostic(),/业务码 501/);
    assert.equal(busy.h.events.filter(e=>e.message?.includes('检查超时')).length,1);
    assert.doesNotMatch(JSON.stringify(busy.h.events),/private/);
    assert.ok(retry.h.window.menu.some(item=>item.label==='进入后台'));
    const next={...retry.post,id:11};
    retry.h.session.filter(next,()=>{});
    retry.h.session.complete({...next,statusCode:403});
    release('denied:502');
    stale('accepted');
    await pause(100);
    assert.match(busy.h.bridge.diagnostic(),/业务码 502/);
    assert.match(retry.h.bridge.diagnostic(),/HTTP 403/);
    assert.equal(retry.h.window.url,retry.post.url);
    await pause(2900);
    assert.match(nav.h.bridge.diagnostic(),/后台页面加载超过 10 秒/);
    nav.wc.emit('did-navigate',{},nav.post.url,200);
    assert.match(nav.h.bridge.diagnostic(),/后台跳转回登录页/);
    nav.h.cmd({kind:'stop'});
    assert.match(nav.h.bridge.diagnostic(),/窗口已关闭/);
  });

  test('后台主文档超时仅由用户选择换窗，拒绝过期提示和旧页面事件', async t => {
    const home = 'https://shopifymgr.doub8.com/index', login = 'https://shopifymgr.doub8.com/login';
    async function stalled() {
      let answer;
      const prompts = [];
      const h = simulated(undefined, undefined, undefined, {
        showMessageBox: (_parent, options) => {
          prompts.push(options);
          return new Promise(resolve => { answer = response => resolve({response}); });
        }
      });
      t.after(h.bridge.dispose);
      await h.open();
      const old = h.window, partition = h.session, wc = old.webContents;
      const request = {id:8, url:home+'?private', method:'GET', resourceType:'mainFrame', webContentsId:wc.id};
      wc.emit('did-start-navigation',{},request.url,false,true);
      partition.filter(request, r => assert.equal(r.cancel,false));
      partition.response({...request,id:9,statusCode:502});
      assert.match(h.bridge.diagnostic(),/主文档已请求.*等待服务器响应/);
      partition.response({...request,statusCode:200});
      assert.match(h.bridge.diagnostic(),/主文档已收到 HTTP 200/);
      return {h, old, partition, wc, prompts, choose:id=>answer(id)};
    }
    const [wait, done, closed, retry, back] = await Promise.all(Array.from({length:5},stalled));
    await pause(10200);
    for(const item of [wait, done, closed, retry, back]) {
      assert.equal(item.prompts.length,1);
      assert.deepEqual(item.prompts[0].buttons,['继续等待','新窗口打开后台','返回助理']);
      assert.equal(item.prompts[0].defaultId,0);
      assert.doesNotMatch(item.prompts[0].detail,/private/);
    }
    wait.choose(0);
    done.wc.emit('did-navigate',{},home,200);
    done.choose(1);
    closed.h.cmd({kind:'stop'});
    closed.choose(1);
    back.choose(2);
    retry.choose(1);
    await pause(20);
    for(const item of [wait, done, closed, back]) assert.equal(item.old,item.h.window);
    assert.equal(back.h.events.at(-1).kind,'back');
    wait.old.menu.find(item=>item.label==='进入后台').click();
    wait.h.cmd({kind:'home'});
    assert.equal(wait.prompts.length,2);
    wait.partition.filter({id:11, url:login, method:'POST', resourceType:'xhr'},()=>{});
    wait.choose(1);
    await pause(5);
    assert.equal(wait.old,wait.h.window);
    const {h,old,partition,wc} = retry;
    const next=h.window;
    assert.ok(old.closed && partition.disconnected && !partition.cleared);
    assert.equal(h.session,partition);
    assert.equal(next.opts.webPreferences.session,partition);
    assert.ok(next.opts.webPreferences.sandbox && next.opts.webPreferences.contextIsolation);
    assert.equal(next.url,home);
    next.webContents.emit('did-start-navigation',{},home,false,true);
    partition.filter({webContentsId:next.webContents.id,resourceType:'mainFrame',method:'GET',url:login,id:10},()=>{});
    assert.match(h.bridge.diagnostic(),/重定向到登录页/);
    next.url=login;
    next.webContents.emit('did-navigate',{},login,200);
    assert.match(h.bridge.diagnostic(),/后台跳转回登录页/);
    wc.emit('did-navigate',{},home,401);
    partition.complete({webContentsId:wc.id,url:login,method:'POST',statusCode:403});
    assert.deepEqual(h.events.at(-1),{kind:'page',state:'login'});
    assert.ok(!h.events.some(e=>e.kind==='bye'));
    h.cmd({kind:'stop'});
    assert.ok(partition.cleared);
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
    // 初次加载的临时监听器已经解除。只保留供后续页面重新注册诊断的监听器。
    assert.deepEqual(w.webContents.listeners('dom-ready').map(fn=>fn.name), ['arm']);
    await h.open();
    assert.deepEqual(w.webContents.listeners('dom-ready').map(fn=>fn.name), ['arm']);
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
