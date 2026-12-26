function exportRuiku(collect) {
  'use strict';
  const origin = 'https://shopifymgr.doub8.com';
  const id = 'blackhole-ruiku-export';
  if (window !== window.top || location.origin !== origin || !document.body) {
    alert('请在锐酷 ERP 的「设计 → 所有任务」页面使用此书签。');
    return;
  }
  // 书签不保存公司入口。遇到可见密码框就停止，不读取任何输入内容。
  const onLogin = () => /^\/login(?:\/|$)/i.test(location.pathname) ||
    Array.from(document.querySelectorAll?.('input[type=password]') || []).some(input => {
      if (!input.getClientRects().length || input.closest('[hidden],[aria-hidden="true"]')) return false;
      const style = getComputedStyle(input);
      return style.visibility === 'visible' && style.opacity !== '0';
    });
  const loginHint = '未导出。请重新登录锐酷 ERP，在「设计 → 所有任务」选择「仅查看自己」并搜索后重新导出。';
  if (onLogin()) {
    alert(loginHint);
    return;
  }
  if (document.getElementById(id)) {
    alert('页面上已有导出面板，请先完成或关闭本次导出。');
    return;
  }
  if (!confirm('请确认已选择「仅查看自己」并搜索。\n\n黑洞助理将切换六个状态、滚动和翻页，读取可见的个人任务和发布人。不会提交任务、读取密码或上传数据。全部读完后，可自行选择保存明文 JSON 文件。继续吗？')) return;

  const states = ['待提交','待审核','审核失败','审核通过','已作废','全部'];
  const blocks = [];
  const host = document.createElement('div');
  host.id = id;
  host.style.cssText = 'all:initial;position:fixed;right:16px;bottom:16px;z-index:2147483647;max-width:calc(100vw - 32px);pointer-events:none';
  // Keep controls out of the reader's tab, table and pager queries.
  const panel = document.createElement('div');
  panel.style.cssText = 'font:14px/1.6 system-ui,sans-serif;color:white;background:#172339;border-radius:12px;box-shadow:0 5px 28px #0004;padding:14px 18px;max-width:320px';
  host.attachShadow({mode:'closed'}).append(panel);
  document.body.append(host);
  const title = document.createElement('strong');
  title.textContent = '黑洞助理 · 个人任务';
  const notice = document.createElement('div');
  notice.setAttribute('role','status');
  panel.append(title,notice);
  function button(label, action) {
    const node = document.createElement('button');
    node.type = 'button';
    node.textContent = label;
    node.style.cssText = 'font:inherit;color:#102238;background:#e6f4ff;border:0;border-radius:6px;padding:4px 12px;margin:10px 10px 0 0;cursor:pointer;pointer-events:auto';
    node.onclick = e => { e.stopPropagation(); action(e); };
    panel.append(node);
    return node;
  }
  const aborted = () => !host.isConnected || location.origin !== origin;
  function close() {
    blocks.length = 0;
    window.removeEventListener('pagehide',close);
    host.remove();
  }
  window.addEventListener('pagehide',close);
  const cancel = button('取消读取',close);

  function save(event) {
    if (!event.isTrusted || aborted() || blocks.length !== states.length) return;
    if (onLogin()) {
      close();
      alert(loginHint);
      return;
    }
    let url;
    try {
      const file = new Blob([JSON.stringify({format:'blackhole-ruiku-v1',blocks})],{type:'application/json;charset=utf-8'});
      url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.download = '黑洞助理-个人任务.json';
      link.href = url;
      link.click();
      close();
    } catch {
      notice.textContent = '无法保存明文 JSON，请检查浏览器下载权限后重试。';
    } finally {
      if (url) setTimeout(() => URL.revokeObjectURL(url),30000);
    }
  }

  async function read() {
    let status;
    try {
      const totals = {};
      for (status of states) {
        if (aborted()) return;
        const label = (blocks.length+1) + '/6 · ' + status;
        notice.textContent = label + ' · 读取中，请勿切换任务页。';
        const result = await collect(status, p => {
          if (!aborted()) notice.textContent = label + (p.scroll ? ' · 滚动加载 ' + p.rows + ' / ' + p.total + ' 条' : ' · 第 ' + p.pages + ' 页 · 已读 ' + p.rows + ' 条');
        }, aborted);
        if (aborted()) return;
        if (onLogin()) throw Error(loginHint);
        const {names, rows, counts, complete, warning} = result;
        if (complete !== true || warning || !Array.isArray(names) || !names.includes('需求编号') ||
            !Array.isArray(rows) || rows.length !== counts[status] ||
            rows.some(row => !Array.isArray(row) || row.length !== names.length)) throw Error();
        const snapshot = {};
        for (const key of states) {
          if (counts[key] == null) continue;
          if (!Number.isSafeInteger(counts[key]) || counts[key] < 0 ||
              (totals[key] != null && totals[key] !== counts[key])) throw Error();
          totals[key] = snapshot[key] = counts[key];
        }
        blocks.push({status,value:{names,rows,counts:snapshot,complete,warning:''}});
      }
      notice.textContent = '六项已读完，共 ' + totals['全部'] + ' 条个人任务。JSON 含发布人等明文信息，请妥善保管，导入后可删除。';
      button('保存明文 JSON',save);
    } catch (err) {
      blocks.length = 0;
      if (aborted()) return;
      notice.textContent = '「' + status + '」' + (onLogin() || String(err?.message).includes('请重新登录')
        ? loginHint
        : '读取失败或不完整，未导出。请确认「仅查看自己」，重新搜索并等列表加载后重试。');
    }
    cancel.textContent = '关闭';
  }
  return read();
}
