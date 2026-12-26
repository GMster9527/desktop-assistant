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
        return String(settings.type).toUpperCase() === 'POST' && target.origin === location.origin &&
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
  return busy ? 'busy' : state.watching ? 'unknown' : 'no-listener';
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

// 只分类 Content-Type。响应头、URL、返回正文均不进入诊断。
function responseType(headers) {
  const key = Object.keys(headers || {}).find(k => k.toLowerCase() === 'content-type');
  const raw = headers?.[key];
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== 'string' || !value) return '';
  const mime = value.split(';')[0].trim().toLowerCase();
  if (mime === 'application/json' || mime.endsWith('+json')) return 'JSON';
  if (mime === 'text/html') return 'HTML';
  if (mime === 'text/plain') return '文本';
  return '其他格式';
}

// 超时由主进程独立处理。网页卡死时 executeJavaScript 可能始终不返回，
// 不允许用其回调安排超时，也不允许上一轮的迟到结果触发跳转。
function watchLogin({ contents, valid, atLogin, report, recover, stalled }) {
  let serial = 0, request, deadline, poll, since, navigation;
  function stop() {
    clearTimeout(deadline);
    clearTimeout(poll);
    request = since = navigation = undefined;
    ++serial;
  }
  const active = id => id === serial && valid();
  const onPage = () => atLogin(contents.getURL());
  const matches = id => id == null || id === request;
  function elapsed() {
    return since == null ? '' : '（已用 ' + Math.floor((Date.now() - since) / 1000) + ' 秒）';
  }
  function arm() {
    if (valid() && onPage() && typeof contents.executeJavaScript === 'function')
      contents.executeJavaScript(probe).catch(() => {});
  }
  function begin(id) {
    stop();
    request = id;
    since = Date.now();
    const current = serial;
    deadline = setTimeout(() => {
      if (active(current)) report('登录请求已等待 15 秒，尚未收到锐酷响应。请检查网络。');
    }, 15000);
  }
  function navigating(retrying = false) {
    stop();
    const current = serial;
    since = Date.now();
    navigation = { stage: '已发起跳转，尚未观察到后台主文档请求。', retrying };
    deadline = setTimeout(() => {
      if (!active(current)) return;
      navigation.timeout = true;
      report(navigationStatus());
      offerRecovery();
    }, 10000);
  }
  // 选择等待后，可从「进入后台」再打开提示。新窗口不循环重试。
  function offerRecovery() {
    if (!navigation?.timeout || navigation.retrying || !valid() || !onPage()) return false;
    const current = serial;
    stalled(navigationStatus(), () => active(current) && onPage(), true);
    return true;
  }
  function navigationStatus() {
    const prefix = navigation.retrying ? '新窗口 · ' : '';
    const timeout = navigation.timeout ? '后台页面加载超过 10 秒。' : '';
    const hint = navigation.timeout && navigation.retrying ? '可返回助理使用浏览器直连。' : '';
    return prefix + timeout + navigation.stage + hint;
  }
  function progress(stage) {
    if (!navigation || !valid()) return;
    navigation.stage = stage;
    report(navigationStatus());
  }
  function completed(status, id, headers) {
    if (!matches(id)) return;
    stop();
    if (status < 200 || status >= 300) return;
    const current = serial;
    since = Date.now();
    const format = responseType(headers);
    const prefix = '登录请求 HTTP ' + status + (format ? ' · ' + format : '') + ' · ';
    let pending = false, phase = '', last = '', timedOut = false;
    function finish(detail) {
      stop();
      report(prefix + detail);
    }
    deadline = setTimeout(() => {
      if (!active(current)) return;
      if (!onPage()) return finish('已离开登录页，请核对当前页面。');
      let detail;
      if (contents.isLoadingMainFrame()) detail = '主页面仍在加载，未能确认验证结果。';
      else if (pending) detail = '网页脚本没有回应，未能确认验证结果。';
      else if (phase === 'no-listener') detail = '未检测到网页验证事件，无法确认登录结果。';
      else if (phase === 'probe-error') detail = '网页状态读取失败，无法确认登录结果。';
      else if (phase === 'accepted') detail = '业务码 0，尚未确认打开后台。';
      else detail = describe(phase) || '网页未提供可识别的验证结果。';
      timedOut = true;
      const summary = prefix + '检查超时（7 秒）。' + detail;
      report(summary);
      stalled(summary, () => active(current) && onPage());
    }, 7000);

    const check = async () => {
      if (!active(current)) return;
      if (!onPage()) return finish('已离开登录页，请核对当前页面。');
      if (contents.isLoadingMainFrame()) {
        if (!timedOut && last !== 'loading') report(prefix + '主页面加载中，稍后自动复查。');
        last = 'loading';
      } else {
        pending = true;
        let result;
        try { result = await contents.executeJavaScript(probe); }
        catch { result = 'probe-error'; }
        if (!active(current)) return;
        pending = false;
        if (!onPage()) return finish('已离开登录页，请核对当前页面。');
        phase = typeof result === 'string' && result.length < 32 ? result : 'unknown';
        const message = describe(phase);
        if (message && (phase === 'rejected' || phase.startsWith('denied:'))) return finish(message);
        // 超时后保留同一次验证的明确结果，但不再自动导航。
        if (timedOut && phase === 'accepted') {
          // 同一轮已弹出的「进入后台」仍可手动使用；新请求和导航会作废它。
          since = undefined;
          report(prefix + '锐酷稍后返回业务码 0，请点「进入后台」确认。');
          return;
        }
        if (phase === 'accepted' && Date.now() - since >= 2000 && !contents.isLoadingMainFrame()) {
          finish('业务码 0，网页未跳转，正在打开后台。');
          recover();
          return;
        }
        if (!timedOut && phase !== last) report(prefix + (message || '尚未确认网页验证结果，正在复查。'));
        last = phase;
      }
      if (!timedOut || Date.now() - since < 30000) poll = setTimeout(check, timedOut ? 2000 : 600);
    };
    poll = setTimeout(check, 220);
  }
  return { stop, arm, begin, matches, completed, navigating, progress, offerRecovery, elapsed };
}

module.exports = { watchLogin, describe, probe };
