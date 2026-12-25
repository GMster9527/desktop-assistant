// 用户只需要输入。每次修改立即作废上一份结果，输入法确认后才开始计时。
(() => {
  'use strict';
  const page = $('#view-translate'), panel = $('#panel');
  const input = $('#source-text'), output = $('#target-text'), state = $('#translate-state');
  const online = $('#translate-online'), settings = $('#baidu-settings');
  const cancel = $('#cancel-text'), copy = $('#copy-text'), download = $('#model-download');
  const auto = $('#auto-language'), notice = $('#translate-notice');
  const desktop = typeof bridge.getBaiduStatus === 'function';
  const language = { en:'英语', zh:'简体中文' };
  const delay = 400;
  let account = { configured:false }, ready = !desktop;
  let source = 'zh', target = 'en', manual = false, composing = false;
  let version = 0, timer = null, active = null, sample = 0;
  let pendingKey = '', resultKey = '', resume = false;
  const visible = () => !panel.hidden && !page.hidden && !document.hidden;
  const textKey = () => JSON.stringify([online.checked, source, target, input.value]);

  function note(message, kind = 'idle') {
    state.textContent = message;
    state.parentElement.dataset.state = kind;
    state.classList.toggle('error', kind === 'error');
    cancel.hidden = kind !== 'busy';
    output.setAttribute('aria-busy', String(kind === 'busy'));
  }

  function syncMode() {
    online.disabled = !ready || !desktop;
    settings.disabled = !ready;
    notice.textContent = !desktop
      ? '网页预览使用本地翻译。百度联网翻译请在桌面版中配置。'
      : online.checked
      ? '已启用百度翻译。停笔后原文会自动发送至百度，请勿输入敏感信息。'
      : account.configured ? '本地模式下原文不会上传。打开百度实时翻译即可联网。'
      : '本地模式下原文不会上传。在「百度设置」中填入 APP ID 和密钥即可启用联网翻译。';
  }

  function updateLabels() {
    if (!manual && input.value.trim()) {
      source = /\p{Script=Han}/u.test(input.value) ? 'zh' : 'en';
      target = source === 'zh' ? 'en' : 'zh';
    }
    $('#source-name').textContent = language[source];
    $('#target-name').textContent = language[target];
    $('#characters').textContent = input.value.length + ' / 1000';
    copy.disabled = !output.value;
    auto.hidden = !manual;
  }

  function invalidate() {
    version++;
    clearTimeout(timer);
    timer = null;
    pendingKey = '';
    resume = false;
    if (active) {
      active.controller.abort();
      if (active.remote) bridge.cancelBaidu(active.id);
      active = null;
    }
    download.hidden = true;
  }

  function clearResult() {
    output.value = '';
    resultKey = '';
    copy.disabled = true;
  }

  async function execute(id, key, allowDownload = false) {
    if (id !== version || !visible() || composing || key !== textKey()) return;
    timer = null;
    const text = input.value, from = source, to = target;
    const remote = online.checked;
    const controller = new AbortController();
    active = { id, remote, controller };
    const current = () => id === version && key === textKey() && visible() && !composing;
    try {
      let result;
      if (remote) {
        note('百度翻译中…', 'busy');
        const reply = await bridge.translateBaidu({ id, text, from, to });
        if (!current()) return;
        if (reply.cancelled) { note('已取消翻译'); return; }
        if (reply.error) { note(reply.error, 'error'); return; }
        result = reply.text;
      } else {
        result = window.phraseLookup(text, from, to);
        if (!result) {
          if (!allowDownload) {
            const status = await window.lingo.availability(from, to);
            if (!current()) return;
            if (status === 'unavailable') {
              note(desktop ? '本地短语库未收录，可启用百度实时翻译。' : '本机暂不支持该句，可试用例句或使用桌面版百度翻译。');
              return;
            }
            if (status === 'downloadable') {
              download.hidden = false;
              note('本机需要先下载对应的语言包。');
              return;
            }
          }
          note('本地翻译中…', 'busy');
          result = await window.lingo.local(text, from, to, {
            signal: controller.signal,
            progress: p => { if (current()) note('正在准备语言包 ' + Math.round(p * 100) + '%', 'busy'); }
          });
        }
      }
      if (!current()) return;
      if (typeof result !== 'string' || !result.trim()) { note('没有取得译文，请稍后重试', 'error'); return; }
      output.value = result;
      output.scrollTop = 0;
      resultKey = key;
      copy.disabled = false;
      note(remote ? '百度翻译 · 已更新' : '本地翻译 · 已更新', 'ready');
    } catch (error) {
      if (current()) note(remote ? '无法取得百度译文，请检查网络和百度设置' : error.message, 'error');
    } finally {
      if (active?.id === id) {
        active = null;
        pendingKey = '';
      }
    }
  }

  function schedule({ immediate = false, allowDownload = false } = {}) {
    updateLabels();
    const key = textKey();
    if (composing) {
      invalidate();
      clearResult();
      note('正在输入…');
      return;
    }
    if (key === resultKey || key === pendingKey) return;
    invalidate();
    clearResult();
    if (!input.value.trim()) {
      note(online.checked ? '百度翻译已就绪' : '本地自动翻译');
      return;
    }
    if (!ready || !visible()) { resume = true; return; }
    const id = version;
    pendingKey = key;
    if (immediate) return execute(id, key, allowDownload);
    note('等待输入完成…', 'busy');
    timer = setTimeout(() => execute(id, key), delay);
  }

  function setOnline(enabled) {
    online.checked = !!enabled && account.configured;
    // 会话密钥不能改变下次启动时另一份百度配置的联网选择。
    if (account.persistent || !online.checked) writeData('translate.online', online.checked);
    syncMode();
    invalidate();
    clearResult();
    schedule();
  }

  function openSettings() {
    if (!desktop) {
      openModal('百度实时翻译', '<p class="hint">网页预览只使用本地翻译。请在桌面版打开「中英翻译 → 百度设置」，配置百度通用文本翻译服务。这里无需输入密钥。</p>', null);
      return;
    }
    const storage = account.warning || '密钥由系统加密保存在本机，不随数据备份导出。';
    openModal('百度实时翻译', `
      <p class="hint">使用百度翻译开放平台的「通用文本翻译」。保存后，当前和后续输入的原文将在停笔后自动发送给百度，可能消耗翻译额度。</p>
      <div class="account-help">
        <button type="button" id="baidu-access">开通通用文本翻译 ${icon('open')}</button>
        <button type="button" id="baidu-console">查看 APP ID 和密钥 ${icon('open')}</button>
      </div>
      <label class="field">APP ID
        <input id="baidu-appid" required inputmode="numeric" maxlength="64" autocomplete="off" spellcheck="false" placeholder="请输入数字 APP ID" value="${esc(account.appid)}">
      </label>
      <label class="field">密钥
        <input id="baidu-secret" ${account.configured ? '' : 'required'} type="password" maxlength="256" placeholder="${account.configured ? '已配置，仅更换时需重新输入' : '请输入通用文本翻译密钥'}" autocomplete="new-password" spellcheck="false">
      </label>
      <p class="hint">${esc(storage)}</p>
      ${account.configured || (account.canPersist && account.warning) ? '<div class="account-help"><button type="button" id="forget-baidu">清除本机配置</button></div>' : ''}
      <p id="baidu-error" role="alert"></p>`, () => save(false), '保存并启用');
    const error = $('#baidu-error'), submit = modal.querySelector('[type=submit]');
    const secret = $('#baidu-secret'), appid = $('#baidu-appid'), remove = $('#forget-baidu');
    $('#baidu-access').onclick = () => bridge.openUrl('https://fanyi-api.baidu.com/access/0');
    $('#baidu-console').onclick = () => bridge.openUrl('https://fanyi-api.baidu.com/manage/developer');
    if (remove) remove.onclick = () => {
      if (remove.dataset.confirm) { save(true); return; }
      remove.dataset.confirm = '1';
      remove.textContent = '再次点击确认清除';
    };
    async function save(clear) {
      if (submit.disabled || !submit.isConnected) return;
      if (!clear && account.configured && !secret.value) {
        if (appid.value.trim() !== account.appid) {
          error.textContent = '更换 APP ID 时需要输入对应密钥。';
          return;
        }
        closeModal();
        setOnline(true);
        return;
      }
      submit.disabled = true;
      if (remove) remove.disabled = true;
      error.textContent = '';
      try {
        const result = clear ? await bridge.clearBaiduSettings()
          : await bridge.saveBaiduSettings({ appid:appid.value.trim(), secret:secret.value.trim() });
        if (result.error) { error.textContent = result.error; return; }
        account = result;
        secret.value = '';
        if (submit.isConnected) closeModal();
        setOnline(!clear);
        toast(clear ? '已清除百度设置' : account.persistent ? '已启用百度实时翻译' : '已启用百度翻译，密钥仅本次有效');
      } catch {
        error.textContent = '设置未保存，请重新打开面板再试。';
      } finally {
        submit.disabled = false;
        if (remove) remove.disabled = false;
      }
    }
  }

  settings.onclick = openSettings;
  online.onchange = () => {
    if (online.checked && !account.configured) {
      online.checked = false;
      openSettings();
      return;
    }
    setOnline(online.checked);
  };
  input.addEventListener('compositionstart', () => { composing = true; schedule(); });
  input.addEventListener('compositionend', () => { composing = false; schedule(); });
  input.oninput = event => {
    if (event.isComposing) composing = true;
    if (!input.value && !composing) manual = false;
    schedule();
  };
  $('#clear-text').onclick = () => {
    input.value = '';
    manual = composing = false;
    schedule();
    input.focus();
  };
  $('#try-text').onclick = () => {
    input.value = ['请确认样品颜色。','Have a nice day!','请确认交货日期。','Hello, world!'][sample++ % 4];
    manual = composing = false;
    schedule({ immediate:true });
  };
  $('#swap-lang').onclick = () => {
    if (output.value.length > 1000) { toast('译文超过 1000 字，无法直接交换'); return; }
    if (output.value) input.value = output.value;
    [source,target] = [target,source];
    manual = true;
    schedule();
    input.focus();
  };
  auto.onclick = () => { manual = false; schedule(); input.focus(); };
  download.onclick = () => schedule({ immediate:true, allowDownload:true });
  cancel.onclick = () => { invalidate(); note('已取消，继续输入可自动翻译'); };
  copy.onclick = async () => {
    if (!output.value) return;
    if (await bridge.copyText(output.value)) toast('已复制译文');
    else { output.focus(); output.select(); toast('请按 Ctrl+C 复制所选译文'); }
  };

  function visibility() {
    if (!visible()) {
      if (pendingKey) { invalidate(); resume = true; note('已暂停'); }
    } else if (resume && ready) schedule();
  }
  const observer = new MutationObserver(visibility);
  for (const element of [page, panel]) observer.observe(element, { attributes:true, attributeFilter:['hidden'] });
  document.addEventListener('visibilitychange', visibility);
  syncMode();
  schedule();
  if (desktop) {
    bridge.getBaiduStatus().then(status => {
      account = status;
      online.checked = status.configured && status.persistent && readData('translate.online');
    }).catch(() => { toast('无法读取百度翻译设置'); }).finally(() => {
      ready = true;
      syncMode();
      schedule();
    });
  }
})();
