'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { watchLogin } = require('./erp-login');
const { randomUUID } = require('node:crypto');
const { centeredBounds, centerWindow } = require('./window-placement');

const ORIGIN = 'https://shopifymgr.doub8.com';
const DEFAULT_ENTRY = '/login';
const ENTRY = readEntry();
const LOGIN = ORIGIN + ENTRY;
const HOME = ORIGIN + '/index';
const STATUSES = ['待提交', '待审核', '审核失败', '审核通过', '已作废', '全部'];
const WORLD = 1001; // 不使用网页主世界或 Electron 的 preload 世界
const reader = fs.readFileSync(path.join(__dirname, 'renderer', 'erp-reader.js'), 'utf8');

// 私有安装包可在应用根目录提供一个入口路径。配置不能指定域名、参数或后台页。
function readEntry() {
  try {
    const entry = JSON.parse(fs.readFileSync(path.join(__dirname, 'erp-entry.json'), 'utf8'))?.path;
    if (typeof entry === 'string' && /^\/[A-Za-z0-9_-]{4,40}$/.test(entry) &&
        entry.toLowerCase() !== '/index') return entry;
  } catch { /* 未配置或格式错误时使用通用登录页，不记录配置内容。 */ }
  return DEFAULT_ENTRY;
}

function allowed(raw) {
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' && url.origin === ORIGIN && !url.username && !url.password;
  } catch { return false; }
}

function atLogin(raw) {
  if (!allowed(raw)) return false;
  // 公司入口和通用登录页可能互相跳转，登录表单也可能仍提交到 /login。
  const pathname = new URL(raw).pathname.replace(/\/$/, '');
  return pathname === ENTRY || pathname === DEFAULT_ENTRY;
}

// 仅更新临时说明页的登录链接，书签代码不包含公司入口。
function makeGuide() {
  const asset = name => fs.readFileSync(path.join(__dirname, 'renderer', name), 'utf8');
  const bookmark = 'javascript:' + encodeURIComponent('(' + asset('erp-export.js') + ')(' + reader + ')');
  return asset('erp-help.html')
    .replace(`href="${ORIGIN}${DEFAULT_ENTRY}"`, `href="${LOGIN}"`)
    .replace('%%ACTION%%', () => bookmark);
}

// 只显示可核对的错误代码，不把网址参数、登录信息或异常堆栈传回面板。
function openFailure(err, stage) {
  const code = /^(?:ERR_[A-Z0-9_]{1,55}|HTTP_[45]\d\d|ERP_[A-Z_]+)$/.test(err?.code)
    ? err.code : 'ERP_' + stage;
  let hint = '无法打开锐酷 ERP，请重试。';
  if (code === 'ERP_CLOSED') hint = 'ERP 窗口已关闭，点击重试可重新打开。';
  else if (code === 'ERP_ORIGIN') hint = '已阻止离开锐酷 HTTPS 站点的跳转，请核对登录入口。';
  else if (/CERT|SSL|TLS/.test(code)) hint = '无法验证锐酷站点的安全连接，请检查系统时间和证书。';
  else if (/PROXY|TUNNEL/.test(code)) hint = '代理连接失败，请检查系统代理或公司网络。';
  else if (/NAME_NOT_RESOLVED|DNS/.test(code)) hint = '无法解析锐酷域名，请检查网络和 DNS。';
  else if (/TIMED_OUT|TIMEOUT/.test(code)) hint = '锐酷登录页加载超时，请检查网络后重试。';
  else if (/^HTTP_/.test(code)) hint = '锐酷服务器未能打开登录页，请核对访问权限或稍后重试。';
  else if (/^ERR_/.test(code)) hint = '锐酷登录页加载中断，请检查网络后重试。';
  else if (stage === 'SESSION') hint = '无法建立独立会话，请退出助理后重新启动。';
  else if (stage === 'WINDOW') hint = '无法创建登录窗口，请退出助理后重新启动。';
  return { ok: false, code, message: hint + '（' + code + '）' };
}

// 首次连接直接访问登录页。站内脚本可能在前一次 loadURL 完成之前发起
// 第二次导航，此时 ERR_ABORTED/-3 只代表上一跳被替换，不能据此销毁窗口。
function loadLogin(win) {
  const wc = win.webContents;
  return new Promise((resolve, reject) => {
    let done = false;
    const timer = setTimeout(() => finish('ERR_TIMED_OUT'), 30000);
    function finish(code) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      win.removeListener('closed', closed);
      wc.removeListener('did-navigate', navigated);
      wc.removeListener('did-fail-load', failed);
      wc.removeListener('dom-ready', ready);
      wc.removeListener('will-redirect', restricted);
      wc.removeListener('will-navigate', restricted);
      if (code) reject(Object.assign(new Error(code), { code }));
      else resolve();
    }
    function closed() { finish('ERP_CLOSED'); }
    function restricted(event, url) {
      if ((event.isMainFrame ?? true) && !allowed(event.url || url)) finish('ERP_ORIGIN');
    }
    function navigated(_event, url, status) {
      if (!allowed(url)) finish('ERP_ORIGIN');
      else if (status >= 400) finish('HTTP_' + status);
    }
    function ready() {
      if (!done && !wc.isDestroyed() && allowed(wc.getURL())) finish();
    }
    function failed(_event, errno, code, _url, main) {
      if (main && errno !== -3 && code !== 'ERR_ABORTED') finish(code || 'ERP_LOAD');
    }
    win.once('closed', closed);
    wc.on('did-navigate', navigated);
    wc.on('did-fail-load', failed);
    wc.on('dom-ready', ready);
    wc.on('will-redirect', restricted);
    wc.on('will-navigate', restricted);
    Promise.resolve().then(() => win.loadURL(LOGIN)).then(ready, err => {
      if (err?.code !== 'ERR_ABORTED' && err?.errno !== -3) finish(err?.code || 'ERP_LOAD');
    });
  });
}

// ERP 窗口不装 preload，不通 IPC。隔离世界只维护一次读取的结果和进度。
// 调用方只能选择白名单状态和正整数请求编号，不能提供 URL 或代码。
function startScript(id, status) {
  return `(() => {
    if (location.origin !== '${ORIGIN}') return false;
    const job = globalThis.erpRead = { id: ${id} };
    const cancelled = () => globalThis.erpRead !== job;
    (${reader})(${JSON.stringify(status)}, p => { job.p = p; }, cancelled)
      .then(value => {
        if (cancelled()) return;
        if (value.rows.length > 20000 || JSON.stringify(value).length > 6000000)
          throw Error('任务列表过大，请在 ERP 缩小时间范围。');
        job.value = value;
      })
      .catch(error => { job.message = String(error.message || '无法读取当前任务表。').slice(0, 160); });
    return true;
  })()`;
}

function pollScript(id) {
  return `(() => {
    const job = globalThis.erpRead;
    if (job?.id !== ${id}) return null;
    const state = { p: job.p, value: job.value, message: job.message };
    delete job.p;
    if (job.value || job.message) delete globalThis.erpRead;
    return state;
  })()`;
}

function registerERP({ BrowserWindow, ipcMain, session, shell, screen, Menu, dialog, showDiagnostics, showPanel, fromAssistant, getMainWindow }) {
  let win, active, opening, guideFile, manualHome, expired = false, disposed = false;
  let lastStatus = '未连接', verification = '', clock = () => '';

  function workArea() {
    const main = getMainWindow();
    return screen && main && !main.isDestroyed() ? screen.getDisplayMatching(main.getBounds()).workArea : null;
  }

  function present(current) {
    if (current.isMinimized()) current.restore();
    current.show();
    const area = workArea();
    if (area) centerWindow(current, area, 1320, 860);
    current.focus();
  }

  function send(kind, data = {}) {
    const main = getMainWindow();
    if (disposed || !main || main.isDestroyed()) return;
    const sender = main.webContents;
    if (sender.isDestroyed() || !fromAssistant({ sender, senderFrame: sender.mainFrame })) return;
    sender.send('erp-event', { kind, ...data });
  }

  function finish(job, kind, data) {
    if (active !== job) return;
    clearTimeout(job.timer);
    active = null;
    send(kind, { id: job.id, status: job.status, ...data });
  }

  function run(job, code) {
    const contents = job.contents;
    if (contents.isDestroyed() || !allowed(contents.getURL()) || contents.isLoadingMainFrame()) {
      throw Error('ERP 页面已切换');
    }
    return contents.executeJavaScriptInIsolatedWorld(WORLD, [{ code }]);
  }

  function cancelCurrent() {
    const job = active;
    if (!job) return;
    clearTimeout(job.timer);
    active = null;
    try {
      run(job, `if (globalThis.erpRead?.id === ${job.id}) delete globalThis.erpRead;`).catch(() => {});
    } catch { /* 主页面可能已经跳到登录页 */ }
  }

  function invalidate(current, reason) {
    if (!current || win !== current || disposed || expired) return;
    expired = true;
    lastStatus = '登录已失效（' + reason + '）';
    cancelCurrent();
    send('expired', { reason });
  }

  async function collect(job) {
    try {
      if (atLogin(job.contents.getURL())) {
        return finish(job, 'failed', { message: '请登录助理打开的锐酷窗口，再进入「设计 → 所有任务」并搜索。' });
      }
      if (!await run(job, startScript(job.id, job.status))) throw Error();
      async function poll() {
        if (active !== job) return;
        try {
          const result = await run(job, pollScript(job.id));
          if (active !== job) return;
          if (!result) throw Error();
          const { p, value, message } = result;
          if (p) send('progress', { id: job.id, status: job.status, p });
          if (message?.includes('请重新登录')) return invalidate(win, 'page');
          if (message) return finish(job, 'failed', { message });
          if (value) return finish(job, 'result', { value });
          job.timer = setTimeout(poll, 250);
        } catch {
          finish(job, 'failed', { message: 'ERP 页面已变化，请回到「所有任务」后重试。' });
        }
      }
      await poll();
    } catch {
      finish(job, 'failed', { message: '请在锐酷 ERP 登录并打开「设计 → 所有任务」，等列表加载后再拉取。' });
    }
  }

  function close() {
    if (win && !win.isDestroyed()) win.destroy();
  }

  async function showGuide() {
    try {
      if (!guideFile) {
        const html = makeGuide();
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'blackhole-reader-'));
        guideFile = path.join(dir, '黑洞助理-浏览器读取.html');
        fs.writeFileSync(guideFile, html, { flag: 'wx', mode: 0o600 });
      }
      if (await shell.openPath(guideFile)) throw Error();
    } catch {
      send('guide-error');
    }
  }

  async function open(event, fresh = false) {
    if (disposed || !fromAssistant(event)) return { ok: false, message: '请从黑洞助理打开 ERP。' };
    if (opening) return opening;
    if (fresh === true || expired) {
      // 先解绑旧窗口。它的 closed、网络回调或旧任务不能影响新窗口。
      const previous = win;
      win = null;
      cancelCurrent();
      if (previous && !previous.isDestroyed()) previous.destroy();
    } else if (win && !win.isDestroyed()) {
      present(win);
      return { ok: true };
    }
    expired = false;
    opening = connect().finally(() => { opening = null; });
    return opening;
  }

  async function connect(context = {}) {
    let current, login, stage = 'SESSION';
    const previous = context.owner;
    let retrying = !!previous, prompting = false, mainRequest;
    if (!previous) {
      verification = '';
      clock = () => '';
      lastStatus = '正在打开登录页';
    }
    try {
      // 非 persist 分区，每次连接独立，断开后不复用之前的登录状态。
      const isolated = context.session ??= session.fromPartition('ruiku-' + randomUUID(), { cache: false });
      if (!previous) {
        isolated.setPermissionRequestHandler((_c, _p, callback) => callback(false));
        isolated.setPermissionCheckHandler(() => false);
        isolated.on('will-download', e => e.preventDefault());
      }
      stage = 'WINDOW';
      const area = workArea();
      current = win = new BrowserWindow({
        show: false,
        title: '锐酷 ERP · 黑洞助理',
        ...(area ? centeredBounds(area,1320,860) : {width:1320,height:860}),
        autoHideMenuBar: false,
        icon: path.join(__dirname, 'assets', 'icon-256.png'),
        webPreferences: {
          session: isolated, sandbox: true, contextIsolation: true, nodeIntegration: false,
          webSecurity: true, webviewTag: false, backgroundThrottling: false
        }
      });
      const contents = current.webContents;
      context.owner = current;
      // 只在用户确认后交接临时分区。旧页面卡死也不用等它执行卸载脚本。
      if (previous) previous.destroy();
      const validWindow = () => current === win && !disposed && !expired && !contents.isDestroyed();
      const ours = id => validWindow() && (id == null || id === contents.id);
      let entering = false, leftLogin = false;
      // 登录页可能通过新标签打开后台。只访问固定首页，不转发表单或覆盖正在进行的站内导航。
      async function visitHome() {
        if (!validWindow() || active || opening || entering || !atLogin(contents.getURL())) return;
        try {
          await current.loadURL(HOME);
        } catch (error) {
          if (validWindow() && error.code !== 'ERR_ABORTED') send('page', {state:'failed'});
        }
      }
      function report(message) {
        if (win !== current || disposed || expired) return;
        if (message.startsWith('登录请求 HTTP ')) verification = message;
        lastStatus = message;
        send('login-phase', {message});
      }
      login = watchLogin({
        contents,
        valid: validWindow,
        atLogin,
        report,
        recover: visitHome,
        stalled: async (detail, valid, navigation = false) => {
          if (!dialog || prompting || !current.isVisible()) return;
          prompting = true;
          try {
            const { response } = await dialog.showMessageBox(current, {
              type:'info', title:'黑洞助理 · 登录诊断', message:'锐酷还没有打开后台',
              detail: detail + (navigation
                ? '\n选择「新窗口打开后台」将关闭当前窗口，未提交的输入会丢失。助理会沿用本次临时会话，重新连接并打开锐酷后台首页，不会重复提交登录表单。'
                : '\n可以在本次会话中打开后台检查，也可返回助理使用浏览器直连。不会重复提交登录表单。'),
              buttons:['继续等待',navigation ? '新窗口打开后台' : '进入后台','返回助理'], defaultId:0, cancelId:0
            });
            if (!valid()) return;
            if (response === 1 && !active && !opening) {
              if (navigation) await connect(context);
              else visitHome();
            }
            if (response === 2) { showPanel(); send('back'); }
          } catch { /* 父窗口已关闭 */ }
          finally { prompting = false; }
        }
      });
      clock = login.elapsed;
      manualHome = () => {
        if (!validWindow() || active || opening) return;
        present(current);
        if (!login.offerRecovery()) visitHome();
      };
      contents.on('dom-ready', login.arm);
      contents.on('did-finish-load', login.arm);
      if (Menu && showPanel) {
        const back = kind => {
          if (win !== current || disposed) return;
          showPanel();
          send(kind);
        };
        current.setMenu(Menu.buildFromTemplate([
          {label:'登录诊断', click:()=>showDiagnostics?.(current)},
          {label:'进入后台', click:manualHome},
          {label:'重新登录', click:()=>back('restart')},
          {label:'返回黑洞助理', click:()=>back('back')},
          {label:'在浏览器登录', click:()=>shell.openExternal(LOGIN).catch(()=>back('browser-error'))}
        ]));
      }
      current.once('closed', () => {
        login.stop();
        if (context.owner !== current) return;
        isolated.closeAllConnections?.().catch(() => {});
        isolated.clearStorageData().catch(() => {});
        if (win !== current) return;
        clock = () => '';
        manualHome = null;
        lastStatus = '内置 ERP 窗口已关闭';
        win = null;
        if (active) {
          clearTimeout(active.timer);
          active = null;
        }
        send('bye');
      });
      contents.setWindowOpenHandler(({url, postBody} = {}) => {
        if (!postBody && atLogin(contents.getURL()) && allowed(url) &&
            ['/index','/index/','/'].includes(new URL(url).pathname)) {
          setImmediate(visitHome);
        }
        return { action: 'deny' };
      });
      const restrict = (e, url) => {
        if (!allowed(e.url || url)) e.preventDefault();
      };
      contents.on('will-navigate', restrict);
      contents.on('will-redirect', restrict);
      contents.on('will-attach-webview', e => e.preventDefault());
      contents.on('will-prevent-unload', e => e.preventDefault());
      contents.on('did-redirect-navigation', (_event, url, inPlace, mainFrame) => {
        if (!mainFrame || inPlace || !entering || !allowed(url)) return;
        login.progress(atLogin(url) ? '后台已重定向到登录页，等待响应。' : '后台已重定向至站内页面，等待响应。');
      });
      contents.on('did-start-navigation', (_e, _url, inPlace, mainFrame) => {
        if (current !== win || inPlace) return;
        if (mainFrame) {
          login.stop();
          mainRequest = undefined;
          if (!opening && !expired && (retrying || atLogin(contents.getURL()))) {
            entering = !atLogin(_url) && allowed(_url);
            lastStatus = entering ? (retrying ? '新窗口正在重新打开后台' : '已发起后台跳转，正在加载页面') : '正在重新加载登录页';
            if (entering) login.navigating(retrying);
          }
        }
        if (mainFrame && !opening && !retrying && atLogin(_url) && !atLogin(contents.getURL())) {
          return invalidate(current, 'redirect');
        }
        if (mainFrame && !inPlace && active?.contents === contents) {
          finish(active, 'failed', { message: 'ERP 已刷新，请打开「所有任务」后重新拉取。' });
        }
      });
      contents.once('render-process-gone', () => { if (current === win) close(); });
      stage = 'LOAD';
      isolated.webRequest.onBeforeRequest(({ resourceType, url, id, method, webContentsId }, done) => {
        const navigation = resourceType === 'mainFrame' || resourceType === 'subFrame';
        const cancel = navigation && !allowed(url);
        done({ cancel });
        if (cancel || !ours(webContentsId)) return;
        if (method === 'POST' && atLogin(url) && atLogin(contents.getURL())) {
          login.begin(id);
          verification = '';
          lastStatus = '登录请求已发出，等待锐酷响应';
        } else if (entering && resourceType === 'mainFrame') {
          mainRequest = id;
          login.progress(atLogin(url) ? '后台已重定向到登录页，等待响应。' : '后台主文档已请求，等待服务器响应。');
        }
      });
      if (!previous) {
        await loadLogin(current);
        if (current !== win || current.isDestroyed()) return openFailure({ code: 'ERP_CLOSED' });
        leftLogin = !atLogin(contents.getURL());
        lastStatus = leftLogin ? '已离开登录页' : '登录页已打开';
        login.arm();
      }
      // 网络监听器只判断同站 HTTP 状态和页面跳转。
      // 不读取响应正文、请求体、表单、授权头或 Cookie。
      const filter={urls:[ORIGIN+'/*']};
      isolated.webRequest.onResponseStarted?.(filter, ({id, webContentsId, resourceType, statusCode, url}) => {
        if (!ours(webContentsId) || !entering || resourceType !== 'mainFrame' ||
            id !== mainRequest || !Number.isInteger(statusCode) || !allowed(url)) return;
        const page = atLogin(url) ? '重定向后的登录页' : '后台主文档';
        login.progress(page + '已收到 HTTP ' + statusCode + ' 响应，等待页面切换。');
      });
      isolated.webRequest.onCompleted?.(filter, ({ url, method, resourceType, statusCode, id, responseHeaders, webContentsId }) => {
        if (!ours(webContentsId) || !allowed(url)) return;
        if (atLogin(url) && method === 'POST') {
          if (login.matches(id) && atLogin(contents.getURL()) && !expired && Number.isInteger(statusCode)) {
            lastStatus = '登录请求 HTTP ' + statusCode + (statusCode === 200 ? ' · 等待网页验证结果' : ' · 请查看网页提示');
            verification = '登录请求 HTTP ' + statusCode;
            send('login-status', {status:statusCode});
            login.completed(statusCode, id, responseHeaders);
          }
          return;
        }
        if (!atLogin(contents.getURL()) && ['mainFrame','subFrame','xhr'].includes(resourceType) &&
            [401,419,440].includes(statusCode)) invalidate(current, 'http-' + statusCode);
      });
      isolated.webRequest.onErrorOccurred?.(filter, ({url,method,error,id,webContentsId}) => {
        if (!ours(webContentsId) || !atLogin(url) || method !== 'POST' || error==='net::ERR_ABORTED') return;
        if (!login.matches(id) || !atLogin(contents.getURL())) return;
        login.stop();
        const code = /^net::(ERR_[A-Z0-9_]{1,55})$/.exec(error)?.[1];
        lastStatus = '登录请求出错（' + (code || 'ERP_NETWORK') + '）';
        send('login-status',{code:code || 'ERP_NETWORK'});
      });
      contents.on('did-fail-load', (_event, errno, code, url, mainFrame) => {
        if (!mainFrame || errno === -3 || !allowed(url) || current !== win || expired) return;
        entering = retrying = false;
        login.stop();
        const error = /^ERR_[A-Z0-9_]{1,55}$/.test(code) ? code : 'ERP_LOAD';
        report((atLogin(url) ? '登录页加载失败（' : '后台跳转失败（') + error + '），请检查网络后重试。');
      });
      contents.on('did-frame-navigate', (_event,url,status,_statusText,mainFrame) => {
        if (current !== win || mainFrame || !active || !allowed(url)) return;
        if (atLogin(url)) invalidate(current, 'redirect');
        else if ([401,419,440].includes(status)) invalidate(current, 'http-' + status);
      });
      contents.on('did-navigate', (_event, url, status) => {
        if (current !== win || !allowed(url) || expired) return;
        // 服务器可能从后台经 302 回到登录页，起始导航地址仍是原页面。
        if (leftLogin && atLogin(url)) return invalidate(current, 'redirect');
        if (leftLogin && [401,419,440].includes(status)) return invalidate(current, 'http-' + status);
        login.stop();
        leftLogin = !atLogin(url);
        if (status >= 400) lastStatus = '页面 HTTP ' + status;
        else if (leftLogin) lastStatus = retrying ? '新窗口已打开站内页面，请确认后台任务表' : '已离开登录页，请确认后台任务表';
        else lastStatus = entering ? '后台跳转回登录页，未确认有效会话。请重新登录或使用浏览器直连。' : '仍在登录页';
        entering = retrying = false;
        send('page', {state: status >= 400 ? 'failed' : atLogin(url) ? 'login' : 'site'});
      });
      present(current);
      if (previous) {
        report('正在新窗口重新连接锐酷后台，未重复提交登录表单。');
        // 释放卡住的旧连接，保留临时会话。不复制网页地址、表单或凭据。
        await isolated.closeAllConnections?.().catch(() => {});
        if (validWindow()) {
          Promise.resolve(current.loadURL(HOME)).catch(error => {
            if (validWindow() && retrying && error?.code !== 'ERR_ABORTED')
              report('新窗口未能打开后台，请检查网络或使用浏览器直连。');
          });
        }
      }
      return { ok: true };
    } catch (error) {
      if (current && current === win) close();
      const failure = openFailure(error, stage);
      lastStatus = failure.code;
      return failure;
    }
  }

  function command(event, request) {
    if (disposed || !fromAssistant(event) || !request) return;
    const { kind, id, status } = request;
    if (kind === 'browser-guide') return void showGuide();
    if (kind === 'stop') return close();
    if (!win || win.isDestroyed()) return send('bye');
    if (expired) return send('expired', {reason:'page'});
    if (kind === 'home') return void manualHome?.();
    if (kind === 'ping') return send('pong');
    if (kind === 'cancel' && active && active.id === id) {
      const job = active;
      try {
        run(job, `if (globalThis.erpRead?.id === ${job.id}) delete globalThis.erpRead;`).catch(() => {});
      } catch { /* 已离开任务页 */ }
      return finish(job, 'cancelled');
    }
    if (kind !== 'read' || !Number.isSafeInteger(id) || id < 1 || !STATUSES.includes(status)) return;
    if (active) {
      if (active.id !== id) send('failed', { id, status, message: '正在读取另一项任务，请稍后重试。' });
      return;
    }
    active = { id, status, contents: win.webContents };
    collect(active);
  }

  ipcMain.handle('erp-open', open);
  ipcMain.on('erp-command', command);
  return {
    diagnostic: () => lastStatus + clock() + (verification && !lastStatus.startsWith(verification)
      ? '\n上次验证　' + verification : ''),
    dispose() {
      disposed = true;
      ipcMain.removeHandler('erp-open');
      ipcMain.removeListener('erp-command', command);
      close();
      if (guideFile) {
        try {
          fs.unlinkSync(guideFile);
          fs.rmdirSync(path.dirname(guideFile));
        } catch { /* 临时说明页已被移除或仍在使用 */ }
      }
    }
  };
}

module.exports = { registerERP, loginURL: LOGIN };
