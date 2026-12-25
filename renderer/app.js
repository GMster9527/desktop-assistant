// ===== 工具函数 =====
const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// 最多保留 2 位小数并去掉多余的 0
function fmt(n) {
  const v = Number(n) || 0;
  return (Math.round(v * 100) / 100).toString();
}

// ===== 本地存储 =====
const store = {
  get(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v == null ? fallback : JSON.parse(v);
    } catch {
      return fallback;
    }
  },
  set(key, val) { localStorage.setItem(key, JSON.stringify(val)); }
};

// ===== 提示 =====
let toastTimer = null;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 1500);
}

// ===== 悬浮球 / 面板 模式切换 =====
function applyMode(m) {
  const isPanel = m === 'panel';
  $('#ball').style.display = isPanel ? 'none' : 'flex';
  $('#panel').hidden = !isPanel;
  if (isPanel) {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      $('#panel .panel-card').classList.add('in');
    }));
  } else {
    $('#panel .panel-card').classList.remove('in');
  }
}

function switchTab(name) {
  const tab = document.querySelector(`.ptab[data-tab="${name}"]`);
  if (tab) tab.click();
}

async function openPanel(tab) {
  if (menuOpen) { menuOpen = false; hideBallMenu(); }
  await window.api.showPanel();
  applyMode('panel');
  if (tab) switchTab(tab);
}

// ===== 悬浮球：hover 快捷菜单 =====
const ballEl = $('#ball');
const ballWrap = $('#ball');
let menuOpen = false, menuTimer = null, hoverBall = false;

function showBallMenu(dir) {
  $('#ball-menu').hidden = false;
  ballWrap.classList.remove('up', 'down');
  ballWrap.classList.add(dir === 'up' ? 'up' : 'down');
}
function hideBallMenu() {
  $('#ball-menu').hidden = true;
}

ballEl.addEventListener('mouseenter', () => {
  hoverBall = true;
  clearTimeout(menuTimer);
  menuTimer = setTimeout(async () => {
    const dir = await window.api.openBallMenu();
    if (dir && hoverBall) { menuOpen = true; showBallMenu(dir); }
  }, 260);
});

document.body.addEventListener('mouseleave', () => {
  hoverBall = false;
  clearTimeout(menuTimer);
  if (menuOpen) {
    menuOpen = false;
    window.api.closeBallMenu();
    hideBallMenu();
  }
});

// ===== 悬浮球：单击展开 / 按住拖动移动 =====
let dragging = false, moved = false, sx = 0, sy = 0;

ballEl.addEventListener('mousedown', (e) => {
  if (e.button !== 0) return;
  if (menuOpen) return; // 菜单弹出时点击交给 mouseup 展开
  dragging = true;
  moved = false;
  sx = e.screenX;
  sy = e.screenY;
});

window.addEventListener('mousemove', (e) => {
  if (!dragging || moved) return;
  if (Math.hypot(e.screenX - sx, e.screenY - sy) > 5) {
    moved = true;
    window.api.beginDrag();
  }
});

window.addEventListener('mouseup', async (e) => {
  if (menuOpen) {
    if (e.target === ballEl || ballEl.contains(e.target)) await openPanel();
    return;
  }
  if (!dragging) return;
  dragging = false;
  if (moved) {
    window.api.endDrag();
    const pos = await window.api.getBallPos();
    if (Array.isArray(pos)) localStorage.setItem('ball.pos', JSON.stringify(pos));
  } else {
    await openPanel();
  }
});

// 球上右键菜单（展开 / 隐藏 / 开机自启 / 退出）
ballEl.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  window.api.ballContextMenu();
});

// 菜单触发的模式变化（主进程托盘/快捷键）
window.api.onModeChanged((m) => applyMode(m));

// ===== hover 菜单按钮 =====
document.querySelectorAll('[data-quick]').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const q = btn.dataset.quick;
    if (q === 'hide') {
      menuOpen = false;
      hideBallMenu();
      await window.api.hide();
    } else {
      await openPanel(q);
    }
  });
});

// ===== 窗口按钮 =====
$('#btn-collapse').addEventListener('click', async () => {
  const mode = await window.api.toggleMode();
  applyMode(mode);
});
$('#btn-close').addEventListener('click', () => window.api.hide());
$('#btn-pin').addEventListener('click', async () => {
  const pinned = await window.api.toggleOnTop();
  $('#btn-pin').classList.toggle('pinned', !!pinned);
});

// ===== 标签页切换 =====
document.querySelectorAll('.ptab').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.ptab').forEach((t) => t.classList.toggle('active', t === tab));
    document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
    $('#view-' + tab.dataset.tab).classList.add('active');
  });
});

// ===== 通用弹窗 =====
function openModal(title, bodyHtml) {
  $('#modal').innerHTML = `<h3>${esc(title)}</h3>` + bodyHtml;
  $('#modal-mask').hidden = false;
}
function closeModal() { $('#modal-mask').hidden = true; $('#modal').innerHTML = ''; }
$('#modal-mask').addEventListener('click', (e) => { if (e.target.id === 'modal-mask') closeModal(); });

// ============================================================
// 统计需求计算
// 分数 = 项目类型分值 × 数量（未列出的类型按 0 计）
// ============================================================
const DEFAULT_SCORES = [
  { type: '常规视频', score: 0.65 },
  { type: '宠物视频', score: 2 },
  { type: '活动视频', score: 7.2 }
];

const getScoreConfig = () => store.get('stats.config', DEFAULT_SCORES);
const getRows = () => store.get('stats.rows', []);
const saveRows = (rows) => store.set('stats.rows', rows);
const saveConfig = (cfg) => store.set('stats.config', cfg);

function unitScore(type) {
  const c = getScoreConfig().find((t) => t.type === type);
  return c ? (Number(c.score) || 0) : 0;
}
function rowScore(row) {
  return unitScore(row.type) * (Number(row.quantity) || 0);
}

function renderStats() {
  const rows = getRows();
  const cfg = getScoreConfig();

  let html = `<table class="stats"><thead><tr>
      <th>开始日期</th><th>是否需要拍摄</th><th>完成日期</th><th>运营</th><th>项目类型</th><th>数量</th><th>分数</th><th></th>
    </tr></thead><tbody>`;

  rows.forEach((row) => {
    html += `<tr data-id="${row.id}">
      <td><input type="date" data-f="startDate" value="${esc(row.startDate || '')}"></td>
      <td><select data-f="needShoot">
        <option value="无需" ${row.needShoot === '无需' ? 'selected' : ''}>无需</option>
        <option value="需要" ${row.needShoot === '需要' ? 'selected' : ''}>需要</option>
      </select></td>
      <td><input type="date" data-f="doneDate" value="${esc(row.doneDate || '')}"></td>
      <td><input type="text" data-f="operator" value="${esc(row.operator || '')}" placeholder="运营"></td>
      <td><select data-f="type">
        <option value="">—</option>
        ${cfg.map((c) => `<option value="${esc(c.type)}" ${row.type === c.type ? 'selected' : ''}>${esc(c.type)}</option>`).join('')}
      </select></td>
      <td><input type="number" step="0.5" min="0" data-f="quantity" value="${esc(row.quantity ?? '')}" placeholder="0"></td>
      <td class="cell-score" data-score="${row.id}">${fmt(rowScore(row))}</td>
      <td><button class="row-del" data-del="${row.id}">×</button></td>
    </tr>`;
  });

  html += `<tr><td colspan="8"><button class="add-row" id="add-row">＋</button></td></tr>`;
  html += `</tbody></table>`;

  $('#stats-table-wrap').innerHTML = html;
  renderStatsFooter();

  $('#stats-table-wrap').querySelectorAll('tbody tr[data-id]').forEach((tr) => {
    tr.querySelectorAll('[data-f]').forEach((el) => {
      el.addEventListener('change', () => onCellChange(tr.dataset.id, el.dataset.f, el.value));
    });
    tr.querySelector('[data-del]').addEventListener('click', () => deleteRow(tr.dataset.id));
  });
  $('#add-row').addEventListener('click', addRow);
}

function onCellChange(id, field, value) {
  const rows = getRows();
  const row = rows.find((r) => r.id === id);
  if (!row) return;
  row[field] = field === 'quantity' ? (value === '' ? '' : Number(value)) : value;
  saveRows(rows);
  const scoreCell = document.querySelector(`[data-score="${id}"]`);
  if (scoreCell) scoreCell.textContent = fmt(rowScore(row));
  renderStatsFooter();
}

function addRow() {
  const rows = getRows();
  const cfg = getScoreConfig();
  rows.push({
    id: uid(),
    startDate: '',
    needShoot: '无需',
    doneDate: '',
    operator: '',
    type: cfg.length ? cfg[0].type : '',
    quantity: ''
  });
  saveRows(rows);
  renderStats();
}

function deleteRow(id) {
  saveRows(getRows().filter((r) => r.id !== id));
  renderStats();
}

function renderStatsFooter() {
  const rows = getRows();
  const sumQty = rows.reduce((s, r) => s + (Number(r.quantity) || 0), 0);
  const sumScore = rows.reduce((s, r) => s + rowScore(r), 0);
  $('#stats-footer').innerHTML =
    `<span class="sum-item">数量求和<b>${fmt(sumQty)}</b></span>` +
    `<span class="sum-item">分数求和<b>${fmt(sumScore)}</b></span>`;
}

// 计分设置弹窗
function openScoreSettings() {
  const cfg = getScoreConfig();
  const rowsHtml = cfg.map((c) => `
    <div class="score-row">
      <input type="text" class="s-type" value="${esc(c.type)}" placeholder="项目类型">
      <input type="number" step="0.01" min="0" class="s-score" value="${c.score}" placeholder="分值">
      <button class="icon-btn danger s-del" title="删除">×</button>
    </div>`).join('');

  openModal('计分设置', `
    <p style="color:#6b7280;font-size:12px;margin-bottom:12px;">分数 = 项目类型分值 × 数量；未列出的类型按 0 计算。</p>
    <div id="score-rows">${rowsHtml}</div>
    <button class="btn btn-ghost" id="s-add">＋ 添加类型</button>
    <div class="modal-actions" style="margin-top:16px;">
      <button class="btn-cancel" id="s-cancel">取消</button>
      <button class="btn btn-primary" id="s-save">保存</button>
    </div>`);

  $('#s-cancel').addEventListener('click', closeModal);
  $('#s-add').addEventListener('click', () => {
    const div = document.createElement('div');
    div.className = 'score-row';
    div.innerHTML = `<input type="text" class="s-type" placeholder="项目类型"><input type="number" step="0.01" min="0" class="s-score" placeholder="分值"><button class="icon-btn danger s-del" title="删除">×</button>`;
    $('#score-rows').appendChild(div);
  });
  $('#score-rows').addEventListener('click', (e) => {
    if (e.target.classList.contains('s-del')) e.target.closest('.score-row').remove();
  });
  $('#s-save').addEventListener('click', () => {
    const cfg = [];
    let ok = true;
    $('#score-rows').querySelectorAll('.score-row').forEach((r) => {
      const type = r.querySelector('.s-type').value.trim();
      const score = Number(r.querySelector('.s-score').value);
      if (!type || isNaN(score)) { ok = false; return; }
      cfg.push({ type, score });
    });
    if (!ok) { toast('请填完整类型和分值'); return; }
    saveConfig(cfg);
    closeModal();
    renderStats();
    toast('计分设置已保存');
  });
}
$('#stats-settings').addEventListener('click', openScoreSettings);

// ============================================================
// 常用文案（点卡片复制到剪贴板）
// ============================================================
const getSnippets = () => store.get('snippets', []);
const saveSnippets = (list) => store.set('snippets', list);

function renderSnippets() {
  const list = getSnippets();
  const box = $('#snippets-list');
  if (!list.length) { box.innerHTML = `<div class="empty">还没有文案，点右上角「＋ 添加」</div>`; return; }
  box.innerHTML = list.map((s) => `
    <div class="item" data-copy="${s.id}">
      <div class="item-title">
        <span>${esc(s.title || '未命名')}</span>
        <span class="item-actions">
          <button class="icon-btn" data-edit="${s.id}">✎</button>
          <button class="icon-btn danger" data-del="${s.id}">×</button>
        </span>
      </div>
      <div class="item-content">${esc(s.content)}</div>
    </div>`).join('');

  box.querySelectorAll('[data-copy]').forEach((item) => {
    item.addEventListener('click', async (e) => {
      if (e.target.closest('[data-edit]') || e.target.closest('[data-del]')) return;
      const s = getSnippets().find((x) => x.id === item.dataset.copy);
      await window.api.copyText(s.content);
      toast('已复制');
    });
  });
  box.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => openSnippetModal(b.dataset.edit)));
  box.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => {
    saveSnippets(getSnippets().filter((x) => x.id !== b.dataset.del));
    renderSnippets();
  }));
}

function openSnippetModal(id) {
  const s = id ? getSnippets().find((x) => x.id === id) : null;
  openModal(s ? '编辑文案' : '添加文案', `
    <div class="field"><label>标题</label><input type="text" id="f-title" value="${esc(s?.title || '')}"></div>
    <div class="field"><label>内容</label><textarea id="f-content">${esc(s?.content || '')}</textarea></div>
    <div class="modal-actions">
      <button class="btn-cancel" id="m-cancel">取消</button>
      <button class="btn btn-primary" id="m-save">保存</button>
    </div>`);
  $('#m-cancel').addEventListener('click', closeModal);
  $('#m-save').addEventListener('click', () => {
    const title = $('#f-title').value.trim();
    const content = $('#f-content').value;
    if (!content) { toast('内容不能为空'); return; }
    const list = getSnippets();
    if (s) { const t = list.find((x) => x.id === s.id); t.title = title; t.content = content; }
    else list.unshift({ id: uid(), title: title || '未命名', content });
    saveSnippets(list);
    closeModal(); renderSnippets(); toast('已保存');
  });
}

// ============================================================
// 常用网页（点卡片在浏览器打开）
// ============================================================
const getLinks = () => store.get('links', []);
const saveLinks = (list) => store.set('links', list);

function renderLinks() {
  const list = getLinks();
  const box = $('#links-list');
  if (!list.length) { box.innerHTML = `<div class="empty">还没有网页，点右上角「＋ 添加」</div>`; return; }
  box.innerHTML = list.map((l) => `
    <div class="item" data-open="${l.id}">
      <div class="item-title">
        <span>${esc(l.name || '未命名')}</span>
        <span class="item-actions">
          <button class="icon-btn" data-edit="${l.id}">✎</button>
          <button class="icon-btn danger" data-del="${l.id}">×</button>
        </span>
      </div>
      <div class="item-content">${esc(l.url)}</div>
    </div>`).join('');

  box.querySelectorAll('[data-open]').forEach((item) => {
    item.addEventListener('click', async (e) => {
      if (e.target.closest('[data-edit]') || e.target.closest('[data-del]')) return;
      const l = getLinks().find((x) => x.id === item.dataset.open);
      const ok = await window.api.openUrl(l.url);
      if (!ok) toast('链接无效');
    });
  });
  box.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => openLinkModal(b.dataset.edit)));
  box.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => {
    saveLinks(getLinks().filter((x) => x.id !== b.dataset.del));
    renderLinks();
  }));
}

function openLinkModal(id) {
  const l = id ? getLinks().find((x) => x.id === id) : null;
  openModal(l ? '编辑网页' : '添加网页', `
    <div class="field"><label>名称</label><input type="text" id="f-name" value="${esc(l?.name || '')}" placeholder="例如：飞书表格"></div>
    <div class="field"><label>网址</label><input type="text" id="f-url" value="${esc(l?.url || '')}" placeholder="https://..."></div>
    <div class="modal-actions">
      <button class="btn-cancel" id="m-cancel">取消</button>
      <button class="btn btn-primary" id="m-save">保存</button>
    </div>`);
  $('#m-cancel').addEventListener('click', closeModal);
  $('#m-save').addEventListener('click', () => {
    const name = $('#f-name').value.trim();
    let url = $('#f-url').value.trim();
    if (!url) { toast('网址不能为空'); return; }
    if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
    const list = getLinks();
    if (l) { const t = list.find((x) => x.id === l.id); t.name = name; t.url = url; }
    else list.unshift({ id: uid(), name: name || '未命名', url });
    saveLinks(list);
    closeModal(); renderLinks(); toast('已保存');
  });
}

// ============================================================
// 备忘
// ============================================================
const getMemos = () => store.get('memos', []);
const saveMemos = (list) => store.set('memos', list);

function renderMemos() {
  const list = getMemos();
  const box = $('#memos-list');
  if (!list.length) { box.innerHTML = `<div class="empty">还没有备忘，点右上角「＋ 添加」</div>`; return; }
  box.innerHTML = list.map((m) => `
    <div class="item" data-view="${m.id}">
      <div class="item-title">
        <span>${esc(m.title || '未命名')}</span>
        <span class="item-actions">
          <button class="icon-btn" data-edit="${m.id}">✎</button>
          <button class="icon-btn danger" data-del="${m.id}">×</button>
        </span>
      </div>
      <div class="item-content">${esc(m.content)}</div>
      <div class="item-meta">${esc(m.time || '')}</div>
    </div>`).join('');

  box.querySelectorAll('[data-view]').forEach((item) => {
    item.addEventListener('click', (e) => {
      if (e.target.closest('[data-edit]') || e.target.closest('[data-del]')) return;
      openMemoModal(item.dataset.view);
    });
  });
  box.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => openMemoModal(b.dataset.edit)));
  box.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => {
    saveMemos(getMemos().filter((x) => x.id !== b.dataset.del));
    renderMemos();
  }));
}

function openMemoModal(id) {
  const m = id ? getMemos().find((x) => x.id === id) : null;
  openModal(m ? '编辑备忘' : '添加备忘', `
    <div class="field"><label>标题</label><input type="text" id="f-title" value="${esc(m?.title || '')}"></div>
    <div class="field"><label>内容</label><textarea id="f-content" style="min-height:120px">${esc(m?.content || '')}</textarea></div>
    <div class="modal-actions">
      <button class="btn-cancel" id="m-cancel">取消</button>
      <button class="btn btn-primary" id="m-save">保存</button>
    </div>`);
  $('#m-cancel').addEventListener('click', closeModal);
  $('#m-save').addEventListener('click', () => {
    const title = $('#f-title').value.trim();
    const content = $('#f-content').value;
    if (!content && !title) { toast('内容不能为空'); return; }
    const list = getMemos();
    const now = new Date().toLocaleString('zh-CN', { hour12: false });
    if (m) { const t = list.find((x) => x.id === m.id); t.title = title || '未命名'; t.content = content; t.time = now; }
    else list.unshift({ id: uid(), title: title || '未命名', content, time: now });
    saveMemos(list);
    closeModal(); renderMemos(); toast('已保存');
  });
}

// ============================================================
// 「＋ 添加」按钮
// ============================================================
document.querySelectorAll('[data-add]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const kind = btn.dataset.add;
    if (kind === 'snippets') openSnippetModal(null);
    if (kind === 'links') openLinkModal(null);
    if (kind === 'memos') openMemoModal(null);
  });
});

// ============================================================
// 初始化
// ============================================================
renderStats();
renderSnippets();
renderLinks();
renderMemos();

// 恢复球的位置
const savedPos = store.get('ball.pos', null);
if (Array.isArray(savedPos) && savedPos.length === 2) {
  window.api.setBallPos(savedPos[0], savedPos[1]);
}
