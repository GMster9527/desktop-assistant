'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const ORIGIN = 'https://shopifymgr.doub8.com';
const STATUSES = ['待提交', '待审核', '审核失败', '审核通过', '已作废', '全部'];
const WORLD = 1001; // 不使用网页主世界或 Electron 的 preload 世界
const reader = fs.readFileSync(path.join(__dirname, 'renderer', 'erp-reader.js'), 'utf8');

function allowed(raw) {
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' && url.origin === ORIGIN && !url.username && !url.password;
  } catch { return false; }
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

function registerERP({ BrowserWindow, ipcMain, session, fromAssistant, getMainWindow }) {
  let win, active, disposed = false;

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

  async function collect(job) {
    try {
      if (!await run(job, startScript(job.id, job.status))) throw Error();
      async function poll() {
        if (active !== job) return;
        try {
          const result = await run(job, pollScript(job.id));
          if (active !== job) return;
          if (!result) throw Error();
          const { p, value, message } = result;
          if (p) send('progress', { id: job.id, status: job.status, p });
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

  async function open(event) {
    if (disposed || !fromAssistant(event)) return { ok: false, message: '请从黑洞助理打开 ERP。' };
    if (win && !win.isDestroyed()) {
      if (win.isMinimized()) win.restore();
      win.show();
      win.focus();
      return { ok: true };
    }
    let current;
    try {
      // 非 persist 分区，每次连接独立，断开后不复用之前的登录状态。
      const isolated = session.fromPartition('ruiku-' + randomUUID(), { cache: false });
      isolated.setPermissionRequestHandler((_c, _p, callback) => callback(false));
      isolated.setPermissionCheckHandler(() => false);
      isolated.on('will-download', e => e.preventDefault());
      isolated.webRequest.onBeforeRequest(({ resourceType, url }, done) => {
        const navigation = resourceType === 'mainFrame' || resourceType === 'subFrame';
        done({ cancel: navigation && !allowed(url) });
      });
      current = win = new BrowserWindow({
        title: '锐酷 ERP · 黑洞助理', width: 1320, height: 860, autoHideMenuBar: true,
        icon: path.join(__dirname, 'assets', 'icon-256.png'),
        webPreferences: {
          session: isolated, sandbox: true, contextIsolation: true, nodeIntegration: false,
          webSecurity: true, webviewTag: false, backgroundThrottling: false
        }
      });
      const contents = current.webContents;
      current.once('closed', () => {
        isolated.clearStorageData().catch(() => {});
        if (win !== current) return;
        win = null;
        if (active) {
          clearTimeout(active.timer);
          active = null;
        }
        send('bye');
      });
      contents.setWindowOpenHandler(() => ({ action: 'deny' }));
      const restrict = (e, url) => {
        if (!allowed(e.url || url)) e.preventDefault();
      };
      contents.on('will-navigate', restrict);
      contents.on('will-redirect', restrict);
      contents.on('will-attach-webview', e => e.preventDefault());
      contents.on('will-prevent-unload', e => e.preventDefault());
      contents.on('did-start-navigation', (_e, _url, inPlace, mainFrame) => {
        if (mainFrame && !inPlace && active?.contents === contents) {
          finish(active, 'failed', { message: 'ERP 已刷新，请打开「所有任务」后重新拉取。' });
        }
      });
      contents.once('render-process-gone', () => { if (current === win) close(); });
      try {
        await current.loadURL(ORIGIN + '/index');
      } catch (error) {
        // 同站登录页用脚本跳转时，Chromium 可能中断尚未完成的 /index 导航。
        if (error.code !== 'ERR_ABORTED' || current !== win || !allowed(contents.getURL())) throw error;
      }
      if (current !== win || !allowed(contents.getURL())) throw Error();
      return { ok: true };
    } catch {
      if (current && current === win) close();
      return { ok: false, message: '锐酷 ERP 窗口已关闭或连接失败，请检查网络后重新打开。' };
    }
  }

  function command(event, request) {
    if (disposed || !fromAssistant(event) || !request) return;
    const { kind, id, status } = request;
    if (kind === 'stop') return close();
    if (!win || win.isDestroyed()) return send('bye');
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
    dispose() {
      disposed = true;
      ipcMain.removeHandler('erp-open');
      ipcMain.removeListener('erp-command', command);
      close();
    }
  };
}

module.exports = { registerERP };
