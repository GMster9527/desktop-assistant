'use strict';

// 在登录页主世界被动监听站点已经处理的 AJAX 结果。只返回固定分类和短数字状态码，
// 不改写站点函数，不读表单、请求体、响应正文、Cookie、消息原文或异常内容。
function loginPhase() {
  const key = Symbol.for('blackhole.login.phase');
  if (!window[key]) {
    const state = window[key] = { result: '', watching: false };
    window.addEventListener('error', () => { if (state.pending) state.script = true; });
    window.addEventListener('unhandledrejection', () => { if (state.pending) state.script = true; });
  }
  const state = window[key];
  if (!state.watching && typeof window.jQuery === 'function') {
    const onLogin = settings => {
      try {
        const target = new URL(settings.url, location.href);
        const path = target.pathname.replace(/\/$/,'');
        return settings.type === 'POST' && target.origin === location.origin &&
          (path === '/login' || path === location.pathname.replace(/\/$/,''));
      } catch { return false; }
    };
    const doc = window.jQuery(document);
    doc.on('ajaxSend.blackhole', (_e, xhr, settings) => {
      if (!onLogin(settings)) return;
      state.pending = true;
      state.result = '';
      state.script = false;
      // 只保留轻量引用，防止上一次请求的延迟回调覆盖本次结果。
      state.request = new WeakRef(xhr);
    });
    doc.on('ajaxSuccess.blackhole ajaxError.blackhole', (event, xhr, settings, value) => {
      if (state.request?.deref() !== xhr || !onLogin(settings)) return;
      state.pending = false;
      state.request = null;
      if (event.type === 'ajaxError') { state.result = 'ajax-error'; return; }
      const code = value?.code;
      if ((typeof code === 'number' || typeof code === 'string') && /^-?\d{1,4}$/.test(code))
        state.result = Number(code) === 0 ? 'accepted' : 'denied:' + code;
      else state.result = 'unexpected';
    });
    state.watching = true;
  }
  if (state.result) return state.result;
  if (state.script) return 'script-error';
  const elements = document.querySelectorAll('.layui-layer-content,.layui-layer-loading,[role="alert"],.toast');
  let busy = false;
  for (const node of elements) {
    if (!node.getClientRects().length) continue;
    if (/登录失败|密码错误|密码不正确|验证码错误|账号已锁定/.test(node.textContent)) return 'rejected';
    if (/正在验证登录|正在登录/.test(node.textContent)) busy = true;
  }
  return busy ? 'busy' : 'unknown';
}

const probe = '(' + loginPhase.toString() + ')()';
function describe(phase) {
  if (typeof phase !== 'string') return '';
  if (/^denied:-?\d{1,4}$/.test(phase)) return '锐酷未通过验证（业务码 ' + phase.slice(7) + '），请查看网页提示。';
  switch (phase) {
    case 'accepted': return '锐酷返回成功（业务码 0），等待跳转到后台。';
    case 'rejected': return '锐酷网页提示验证失败，请查看站内提示。';
    case 'script-error': return '验证期间网页脚本出错，登录结果未确认。';
    case 'ajax-error': return '网页未能处理登录响应，登录结果未确认。';
    case 'unexpected': return '响应中未识别到登录状态码，登录结果未确认。';
    case 'busy': return '页面仍显示正在验证登录，尚未跳转。';
    default: return '';
  }
}

// 每个临时窗口单独计时。切换页面、断开和重新提交时作废之前的检查。
function watchLogin({ contents, valid, report, recover, stalled }) {
  let serial = 0, request, timer, last = '';
  function stop() {
    clearTimeout(timer);
    request = undefined;
    ++serial;
  }
  function active(id) {
    return id === serial && valid();
  }
  function arm() {
    if (valid(true) && typeof contents.executeJavaScript === 'function')
      contents.executeJavaScript(probe).catch(() => {});
  }
  function begin(id) {
    stop();
    request = id;
    const current = serial;
    last = '';
    timer = setTimeout(() => {
      if (active(current)) report('登录请求已等待 15 秒，锐酷尚未返回结果。');
    },15000);
  }
  const matches = id => request == null || id === request;
  function completed(status, id) {
    clearTimeout(timer);
    request = id;
    const current = ++serial;
    const prefix = '登录请求 HTTP ' + status + ' · ';
    if (status < 200 || status >= 300 || typeof contents.executeJavaScript !== 'function') return;
    const check = async attempt => {
      if (!active(current)) return;
      let phase;
      try { phase = await contents.executeJavaScript(probe); } catch { /* 页面可能正在跳转 */ }
      if (!active(current)) return;
      const message = describe(phase);
      if (message && message !== last) report(prefix + message);
      last = message;
      if (message && (phase === 'rejected' || phase.startsWith('denied:'))) return;
      if (phase === 'accepted' && attempt >= 1) {
        // 只在站点明确返回成功且网页迟迟未跳转时打开同一会话的固定首页一次。
        stop();
        report(prefix + '业务码 0，页面未跳转，正在打开后台。');
        recover();
        return;
      }
      if (attempt < 2) {
        timer = setTimeout(() => check(attempt + 1), attempt === 0 ? 1800 : 5000);
        return;
      }
      const detail = prefix + (message || '未能确认登录结果，仍停在登录页。');
      report(detail);
      stalled(detail, () => active(current));
    };
    timer = setTimeout(() => check(0), 220);
  }
  return { stop, arm, begin, matches, completed };
}

module.exports = { watchLogin, describe, probe };
