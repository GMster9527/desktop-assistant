const $ = selector => document.querySelector(selector);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => crypto.randomUUID();
const bridge = window.api;
const modules = { tasks:'需求任务', levels:'等级明细', webdata:'导入需求', stats: '需求统计', snippets: '常用文案', links: '常用网页', memos: '随手备忘', translate:'中英翻译' };
const defaults = {
  'stats.scene': 'saturn', 'translate.online': false,
  'stats.config': [
    { type: '常规视频', score: 0.65 },
    { type: '宠物视频', score: 2 },
    { type: '活动视频', score: 7.2 }
  ],
  'stats.goals': {}, 'stats.operators': [], 'stats.rows': [], 'stats.goal': 0, 'stats.estimate': '',
  snippets: [], links: [], memos: [], 'ball.pos': null, theme: 'dark'
};

// 异常数据禁止用默认值覆盖。可通过经过校验的备份恢复。
const readErrors = new Set();
function readData(key) {
  try {
    const raw = localStorage.getItem(key);
    if (raw !== null) {
      const value = JSON.parse(raw);
      if (Array.isArray(defaults[key]) && (!Array.isArray(value) ||
          value.some(item => key === 'stats.operators' ? typeof item !== 'string' || !item.trim() : !item || typeof item !== 'object'))) throw Error();
      if (key === 'stats.goals' && (!value || Array.isArray(value) || Object.values(value).some(n=>!Number.isFinite(n) || n<=0))) throw Error();
      if (key !== 'ball.pos' && typeof value !== typeof defaults[key]) throw Error();
      return value;
    }
  } catch {
    readErrors.add(key);
    storageError();
  }
  return structuredClone(defaults[key]);
}

function storageError() {
  $('#save-state').classList.add('error');
  $('#save-state').textContent = '本地数据读写异常';
  toast('请检查本地数据及可用空间');
}

function writeData(key, value) {
  if (readErrors.has(key)) {
    toast('原数据读取异常，已阻止覆盖。请先恢复备份。');
    return false;
  }
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    storageError();
    return false;
  }
}

let toastTimer;
const modal = $('#modal');
const notice = $('#toast');
function toast(message) {
  clearTimeout(toastTimer);
  (modal.open ? modal : document.body).append(notice);
  notice.textContent = message;
  notice.hidden = false;
  toastTimer = setTimeout(() => { notice.hidden = true; }, 2300);
}

function openModal(title, bodyHtml, onSubmit, submitText = '保存') {
  if (modal.open) closeModal();
  modal.innerHTML = `<form>
    <div class="modal-title"><h2 id="modal-title">${esc(title)}</h2>${iconButton('cancel', '关闭', 'close')}</div>
    <div class="modal-body">${bodyHtml}</div>
    ${onSubmit ? `<div class="modal-actions">
      <button type="button" class="btn secondary cancel">取消</button>
      <button type="submit" class="btn ${submitText === '删除' ? 'destructive' : 'primary'}">${esc(submitText)}</button>
    </div>` : ''}
  </form>`;
  modal.querySelectorAll('.cancel').forEach(button => button.onclick = closeModal);
  modal.querySelector('form').onsubmit = event => {
    event.preventDefault();
    onSubmit?.();
  };
  modal.showModal();
  modal.querySelector('input:not([type=hidden]):not([type=file]), textarea')?.focus();
}

function closeModal() {
  if (modal.querySelector("#direct-box")) stopWaitingDirect();
  if (modal.contains(notice)) {
    document.body.append(notice);
    notice.hidden = true;
  }
  modal.close();
  modal.replaceChildren();
}
modal.oncancel = event => { event.preventDefault(); closeModal(); };
modal.onclick = event => { if (event.target === modal) closeModal(); };

function confirmDelete(label, remove) {
  openModal('确认删除', `<p class="hint">确定删除“${esc(label)}”吗？删除后无法恢复。</p>`, () => {
    if (remove()) {
      closeModal();
      toast('已删除');
    }
  }, '删除');
}

document.querySelectorAll('[data-icon]').forEach(element => {
  element.insertAdjacentHTML('afterbegin', icon(element.dataset.icon));
  if (element.title) element.setAttribute('aria-label', element.title);
});

function setTool(button, title, symbol) {
  button.title = title;
  button.setAttribute('aria-label', title);
  if (symbol) button.innerHTML = icon(symbol);
}

function applyTheme(theme) {
  const dark = theme === 'dark';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  setTool($('#btn-theme'), dark ? '切换浅色模式' : '切换深色模式', dark ? 'sun' : 'moon');
}
applyTheme(readData('theme'));
$('#btn-theme').onclick = () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  if (writeData('theme', next)) applyTheme(next);
};

// 模块、快捷菜单共用名称与图标
let current = 'stats';
const menu = $('#ball-menu');
const groups=[
 ['工作台',['stats','tasks']],
 ['快捷工具',['snippets','links','memos','translate']]
];
$('#tabs').innerHTML=groups.map(([title,keys])=>
 `<div class="nav-group" role="group" aria-label="${title}"><span class="section-label">${title}</span>`+
 keys.map(key=>`<button class="ptab" data-tab="${key}" title="${modules[key]}" aria-pressed="${key===current}"><span class="nav-glyph">${orbitGlyph(key==='tasks'?'webdata':key)}</span><span>${modules[key]}</span></button>`).join('')+'</div>').join('');
$('#ball-button').innerHTML=vortex()+'<span class="debris" aria-hidden="true">'+Array.from({length:13},(_,i)=>`<i style="--phase:${-i*1.87}s;--pace:${4+i%4*1.36}s;--dist:${27+i%5*1.9}px"></i>`).join('')+'</span>';
$('#brand-mark').innerHTML=vortex();
$('#honor').onclick=()=>switchTab('levels');
const shortcuts={stats:'需求统计',tasks:'需求任务',translate:'中英翻译',memos:'随手备忘',links:'常用网页',snippets:'常用文案'};
menu.innerHTML = Object.entries(shortcuts).map(([key, title]) =>
  `<button type="button" data-quick="${key}" aria-label="${title}">
    <span class="flight"><span class="glyph">${orbitGlyph(key==="tasks"?"webdata":key)}</span><span class="orbit-label">${title}</span></span>
  </button>`
).join('');
const buttons = Array.from(menu.querySelectorAll('[data-quick]'));
let flights = [];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
function stopFlights(){
  for (const animation of flights) animation.cancel();
  flights = [];
}
function fly(inward = false){
  const corner = menu.classList.contains('corner');
  const rest = Number(getComputedStyle(wrap).getPropertyValue('--rest')) || 1;
  const start = `scale(${rest})`;
  const full = `scale(${rest * 1.04})`;
  const reverse = flights.length && wrap.classList.contains('closing') && !inward;
  const live = [ball,...buttons.map(btn=>btn.firstElementChild)].map(el=>{
    const style = getComputedStyle(el);
    return {transform:style.transform,opacity:style.opacity};
  });
  stopFlights();
  if (calm.matches||document.body.classList.contains('still')) return;
  const make=(el, frames, duration, delay=0)=>{
    const anim=el.animate(frames, {duration,delay,fill:'both',easing:'linear'});
    flights.push(anim);
  };
  const ease='cubic-bezier(.22,.65,.24,1)';
  make(ball, [
    { transform: inward || reverse ? live[0].transform : start, easing: ease },
    { transform: inward ? start : full }
  ], 165);
  buttons.forEach((button,i)=>{
    const el=button.firstElementChild;
    const X=parseFloat(button.style.getPropertyValue('--dx'));
    const Y=parseFloat(button.style.getPropertyValue('--dy'));
    const step=(radius,turn,s,angle,opacity,offset,easing='linear')=>{
      // 贴角时让大小跟随弧的半径，收窄旋转和回弹幅度，避免边缘图标扫出窗口。
      if (corner) {
        turn *= .18;
        angle *= .18;
        radius = Math.min(radius, 1.035);
        s = Math.min(s, radius);
      }
      const dx=radius*(X*Math.cos(turn)-Y*Math.sin(turn))-X;
      const dy=radius*(X*Math.sin(turn)+Y*Math.cos(turn))-Y;
      return {transform:`translate(${dx}px,${dy}px) rotate(${angle}deg) scale(${s})`,opacity,offset,easing};
    };
    const end=step(1,0,1,0,1,1);
    if(inward) make(el,[{...live[i+1],easing:'ease-in'},step(.67,-.12,.88,-6,1,.53),
      step(.02,-.52,.12,-38,0,1)],155,(5-i)*7);
    else if(reverse) make(el,[{...live[i+1],easing:ease},end],235);
    else make(el,[
      step(0,-.66,.14,-40,0,0,'cubic-bezier(.4,0,.8,.5)'),
      step(.48,-.29,.73,-20,.98,.22,'cubic-bezier(.18,.64,.45,1)'),
      step(1.06,.026,1.04,5,1,.54,'ease-in-out'),
      step(.977,-.007,.98,-1,1,.78,'ease-in-out'),
      end],440,35+i*23);
  });
}


function switchTab(key) {
  if(!Object.hasOwn(modules,key))return;
  current = key;
  $('#webdata').hidden=key!=='webdata';
  $('#levels').hidden=key!=='levels';
  $('#tasks').hidden=key!=='tasks';
  $('#panel').dataset.page=key;
  $('#page-title').textContent=modules[key];
  $('#honor').setAttribute('aria-pressed',key==='levels');
  $('#back-tasks').hidden=key!=='webdata';
  $('#back-tasks').onclick=()=>switchTab('tasks');
  $('.month-switch').hidden=!['stats','levels'].includes(key);
  $('main').scrollTop=0;
  if(key==='levels')renderRanks();
  if(key==='tasks')renderTaskList();
  document.querySelectorAll('.ptab').forEach(tab => tab.setAttribute('aria-pressed', tab.dataset.tab === (key==='webdata'?'tasks':key)));
  $('#view-stats').hidden = key !== 'stats';
  $('#collection').hidden = !collections[key];
  $('#view-translate').hidden = key !== 'translate';
  $('#panel').classList.toggle('translating', key === 'translate');
  if(key==='stats')$('#stats-table-wrap').scrollLeft=0;
  if (key === 'translate') requestAnimationFrame(() => $('#source-text').focus({preventScroll:true}));
  if (collections[key]) {
    $('#query-list').value = '';
    renderCollection();
    $('#items').scrollTop = 0;
  }
}
$('#tabs').onclick = event => {
  const tab = event.target.closest('[data-tab]');
  if (tab && current !== tab.dataset.tab) switchTab(tab.dataset.tab);
};

// 悬停与拖动共用黑洞的固定中心。
const ball = $('#ball-button');
const wrap = $('#ball');
let hoverTimer, leaveTimer, closeTimer, mouseOpenTimer, opening = false, pointer = null, suspendedDialog = false;
let inOrbit, trackingMouse = false;

function cancelLeave() {
  clearTimeout(leaveTimer);
  clearTimeout(closeTimer);
  leaveTimer = closeTimer = null;
  if (wrap.classList.contains('closing') && !menu.hidden) fly();
  wrap.classList.remove('closing');
}

function cancelMouseOpen() {
  clearTimeout(mouseOpenTimer);
  mouseOpenTimer = null;
}

function resetMenu(shrink = true) {
  if (shrink) cancelMouseOpen();
  clearTimeout(hoverTimer);
  wrap.classList.remove('closing');
  cancelLeave();
  stopFlights();
  if (shrink && (opening || !menu.hidden)) bridge.closeBallMenu();
  opening = false;
  inOrbit = null;
  trackingMouse = false;
  delete wrap.dataset.hover;
  menu.hidden = true;
  ball.setAttribute('aria-expanded', 'false');
  wrap.classList.remove('radial');
}

// 快捷菜单使用实际像素。原点固定在黑洞，只有图标向可用空间展开。
function orbitLayout(cx, cy, size, rest) {
  const core = Math.ceil(35 * rest * 1.04);
  let hit = Math.min(Math.max(44, Math.round(size * .124)), Math.max(22, Math.floor(.38 * size) - 48));
  let glyph = Math.min(Math.max(36, Math.round(size * .104)), Math.round(hit * .84));
  // 贴边半圆的相邻夹角为 36°，小工作区也为两处点击区域留出至少 4px。
  const minRadius = (hit + 4) / (2 * Math.sin(Math.PI / 10));
  const radius = Math.max(core + hit / 2 + 8, size * .263, minRadius);
  const safe = radius + hit / 2 + 7;
  const side = c => c < safe ? 1 : size - c < safe ? -1 : 0;
  const sx = side(cx), sy = side(cy);
  const points = [];
  const add = (degrees, r) => {
    const a = degrees * Math.PI / 180;
    points.push({x: Math.cos(a) * r, y: Math.sin(a) * r});
  };
  if (sx && sy) {
    // 在最靠近的角落计算一条等距圆弧，再沿两轴镜像。优先用足边缘留白，
    // 只有当相邻按钮的弦长不够时才增大半径，不移动黑洞本身。
    hit = Math.min(hit, 54);
    glyph = Math.min(glyph, 45);
    const margin = hit / 2 + 7;
    const nearX = Math.min(cx, size - cx), nearY = Math.min(cy, size - cy);
    const limit = size - Math.max(nearX, nearY) - margin;
    const spacing = Math.max(hit + 8, glyph * 1.42);
    let r = radius, start, pitch;
    const extra = near => Math.asin(Math.min(Math.SQRT1_2, (near - margin) / r));
    while (true) {
      start = -extra(nearY);
      pitch = (Math.PI / 2 + extra(nearX) - start) / 5;
      if (2 * r * Math.sin(pitch / 2) >= spacing || r >= limit) break;
      r = Math.min(limit, r + 1);
    }
    for (let i = 0; i < 6; i++) {
      const angle = start + pitch * i;
      points.push({x: sx * r * Math.cos(angle), y: sy * r * Math.sin(angle)});
    }
  } else if (sx || sy) {
    const axis = Math.atan2(sy, sx) * 180 / Math.PI;
    for (let i = 0; i < 6; i++) add(axis - 90 + i * 36, radius);
  } else {
    for (let i = 0; i < 6; i++) add(i * 60 - 90, radius);
  }

  // 为悬停文字选择图标旁的空位，优先在下方，靠边时翻转或横移。
  const labelScale = size < 235 ? .75 : size < 320 ? .89 : 1;
  const w = Math.ceil(33 * labelScale), h = Math.ceil(11 * labelScale);
  const place = (v, center, margin) => Math.max(margin - center, Math.min(v, size - center - margin));
  for (const p of points) {
    const dx = hit / 2 + w - 1, dy = hit / 2 + h - 1;
    const options = [[0, dy], [0, -dy], [dx, 0], [-dx, 0]];
    for (const shift of [-31, 31]) options.push([shift, dy], [shift, -dy]);
    // 仅当相邻按钮挡住常用位置时，继续从近到远寻找空位。
    function* candidates() {
      yield* options;
      for (let r = 24; r <= 168; r += 6) {
        for (let a = 0; a < 32; a++) {
          const angle = a * Math.PI / 16;
          yield [r * Math.cos(angle), r * Math.sin(angle), true];
        }
      }
    }
    let best = Infinity;
    for (const [u, v, fallback] of candidates()) {
      const x = place(p.x + u, cx, w + 2), y = place(p.y + v, cy, h + 2);
      const overlap = (px, py, r) => Math.max(0, r - Math.hypot(
        Math.max(0, Math.abs(x - px) - w), Math.max(0, Math.abs(y - py) - h)));
      let cost = 120 * overlap(0, 0, core) + 4 * overlap(p.x, p.y, hit / 2 - 1);
      if (fallback) cost += (sx && sy ? .045 : .1) * Math.hypot(x - p.x, y - p.y);
      for (const q of points) if (q !== p) cost += 120 * overlap(q.x, q.y, hit / 2 + 1);
      if (cost < best) {
        p.labelX = x - p.x;
        p.labelY = y - p.y;
        best = cost;
      }
      if (best < .01) break;
    }
  }
  return {hit, glyph, points, labelScale, corner: !!(sx && sy)};
}

function applyBallLayout({ left, top, size, collapsed }) {
  const cx = left + 32, cy = top + 32;
  if (collapsed) {
    resetMenu(false);
    wrap.style.setProperty('--cx', cx + 'px');
    wrap.style.setProperty('--cy', cy + 'px');
    wrap.classList.add('anchored');
    return;
  }
  if (!opening) return;
  const rest = Number(getComputedStyle(wrap).getPropertyValue('--rest')) || 1;
  const {hit, glyph, points, labelScale, corner} = orbitLayout(cx, cy, size, rest);
  // 球与图标间留通道，贴边或贴角时排除没有按钮的透明区域。
  const reach = hit / 2 + 8;
  const extent = (axis, sign) => Math.max(36, ...points.map(p => sign * p[axis] + reach));
  const leftEdge = cx - extent('x', -1), rightEdge = cx + extent('x', 1);
  const topEdge = cy - extent('y', -1), bottomEdge = cy + extent('y', 1);
  const radius = Math.max(...points.map(p => Math.hypot(p.x, p.y))) + reach;
  inOrbit = (x, y) => x >= leftEdge && x <= rightEdge && y >= topEdge && y <= bottomEdge &&
    Math.hypot(x - cx, y - cy) <= radius;
  menu.classList.toggle('corner', corner);
  wrap.style.setProperty('--cx', cx + 'px');
  wrap.style.setProperty('--cy', cy + 'px');
  wrap.style.setProperty('--hit', hit + 'px');
  wrap.style.setProperty('--glyph', glyph + 'px');
  buttons.forEach((button, i) => {
    const {x, y, labelX, labelY} = points[i];
    button.style.setProperty('--dx', x + 'px');
    button.style.setProperty('--dy', y + 'px');
    button.style.setProperty('--label-x', labelX + 'px');
    button.style.setProperty('--label-y', labelY + 'px');
    button.querySelector('.orbit-label').style.scale = labelScale;
  });
}
bridge.onBallMenuLayout(applyBallLayout);

async function expandOrbit(focusFirst = false, hover = false) {
  if (pointer || mouseOpenTimer || opening || !menu.hidden || wrap.hidden) return;
  // 拖动、快速移出或点击展开面板后，旧请求的应答不能重播弹出动画。
  const request = Symbol();
  opening = request;
  const layout = await bridge.openBallMenu(hover);
  if (opening !== request) return;
  // 桌面端把布局和打开结果一起返回，预览页同步调用布局回调。
  if (layout && typeof layout === 'object') applyBallLayout(layout);
  opening = false;
  if (!layout) return;
  trackingMouse = hover;
  wrap.classList.add('radial');
  menu.hidden = false;
  fly();
  ball.setAttribute('aria-expanded', 'true');
  if (focusFirst) menu.querySelector('button').focus();
}

function scheduleLeave() {
  clearTimeout(hoverTimer);
  if (pointer || (menu.hidden && !opening) || leaveTimer || closeTimer) return;
  leaveTimer = setTimeout(() => {
    leaveTimer = null;
    if (pointer || wrap.hidden) return;
    if (menu.hidden) {
      if (opening) resetMenu();
      return;
    }
    wrap.classList.add('closing');
    fly(true);
    closeTimer = setTimeout(() => resetMenu(), calm.matches ? 0 : 205);
  }, 95);
}

function checkOrbit(point) {
  if (pointer || wrap.hidden || menu.hidden || !inOrbit) return;
  // 方向键或触摸打开时，等鼠标首次进入后再按悬停规则收起。
  const rect = wrap.getBoundingClientRect();
  if (point && (inOrbit(point.x - rect.left, point.y - rect.top) ||
      document.elementFromPoint(point.x, point.y)?.closest('#ball-menu button'))) {
    trackingMouse = true;
    if (leaveTimer || closeTimer) cancelLeave();
  } else if (trackingMouse) scheduleLeave();
}
if (bridge.onBallMenuCursor) bridge.onBallMenuCursor(checkOrbit);
else wrap.onmousemove = event => {
  if (!event.sourceCapabilities?.firesTouchEvents) checkOrbit(event);
};
wrap.onmouseenter = event => {
  if (pointer || wrap.hidden || event.sourceCapabilities?.firesTouchEvents) return;
  if (!menu.hidden) return checkOrbit(event);
  cancelLeave();
  if (opening) return;
  clearTimeout(hoverTimer);
  hoverTimer = setTimeout(() => expandOrbit(false, true), 105);
};
wrap.onmouseleave = event => {
  if (!event.sourceCapabilities?.firesTouchEvents) scheduleLeave();
};
wrap.onkeydown = event => {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
  if (!step) return;
  event.preventDefault();
  if (menu.hidden) return expandOrbit(true);
  const buttons = Array.from(menu.querySelectorAll('button'));
  const index = buttons.indexOf(document.activeElement);
  buttons[index < 0 ? 0 : (index + step + buttons.length) % buttons.length].focus();
};

wrap.oncontextmenu = event => {
  event.preventDefault();
  resetMenu();
  bridge.ballContextMenu();
};
ball.onpointerdown = event => {
  if (event.button !== 0 || pointer || wrap.hidden) return;
  const secondClick = !!mouseOpenTimer;
  if (secondClick) cancelMouseOpen();
  if (opening) resetMenu();
  clearTimeout(hoverTimer);
  cancelLeave();
  const rect = ball.getBoundingClientRect();
  ball.setPointerCapture(event.pointerId);
  pointer = {
    id: event.pointerId, x: event.screenX, y: event.screenY, dragging: false,
    waitForSecondClick: (!event.pointerType || event.pointerType === 'mouse') && !secondClick,
    fromMenu: !menu.hidden, touch: event.pointerType === 'touch',
    left: event.clientX - rect.left - rect.width / 2 + 32,
    top: event.clientY - rect.top - rect.height / 2 + 32
  };
};
ball.onpointermove = event => {
  if (!pointer || pointer.id !== event.pointerId || pointer.dragging) return;
  if (Math.hypot(event.screenX - pointer.x, event.screenY - pointer.y) > 5) {
    pointer.dragging = true;
    resetMenu(!pointer.fromMenu);
    bridge.beginDrag(pointer.left, pointer.top, pointer.fromMenu);
  }
};
async function finishDrag() {
  const moved = pointer?.dragging;
  pointer = null;
  if (moved) {
    bridge.endDrag();
    const pos = await bridge.getBallPos();
    if (Array.isArray(pos)) writeData('ball.pos', pos);
  }
}
ball.onpointerup = event => {
  if (!pointer || pointer.id !== event.pointerId) return;
  const click = !pointer.dragging;
  const firstTap = pointer.touch && menu.hidden;
  const wait = pointer.waitForSecondClick;
  finishDrag();
  if (!click) return;
  if (firstTap) return expandOrbit();
  if (!wait) return openPanel();
  // 保持球在原位接收快速双击的第二次按下，避免第二击落在新面板或桌面。
  // 第二次按下会撤销计时，松开时只打开一次。拖动、失焦、切换模式也会取消。
  resetMenu();
  mouseOpenTimer = setTimeout(() => openPanel(), 260);
};
ball.onpointercancel = ball.onlostpointercapture = finishDrag;
ball.onclick = e => { if (e.detail === 0) openPanel(); }; // 键盘及辅助技术
window.addEventListener('blur', () => { finishDrag(); resetMenu(); });

function showPin(pinned) {
  $('#btn-pin').setAttribute('aria-pressed', !!pinned);
  setTool($('#btn-pin'), pinned ? '取消面板置顶' : '置顶面板');
}
function applyMode(mode) {
  const panel = mode === 'panel';
  cancelMouseOpen();
  finishDrag();
  resetMenu(false);
  wrap.hidden = panel;
  $('#panel').hidden = !panel;
  showPin(false);
  // 全局快捷键收起时保留编辑中的表单，下次展开再恢复。
  if (!panel) {
    notice.hidden = true;
    if (modal.open) {
      suspendedDialog = true;
      modal.close();
    }
  } else if (suspendedDialog) {
    suspendedDialog = false;
    modal.showModal();
  }
}
bridge.onModeChanged(applyMode);
function openPanel(tab) {
  cancelMouseOpen();
  resetMenu(false);
  if (tab) switchTab(tab);
  bridge.showPanel(); // 主进程用 mode-changed 同步形态
}
menu.onclick = event => {
  const key = event.target.closest('[data-quick]')?.dataset.quick;
  if (key) openPanel(key);
};

$('#btn-collapse').onclick = async () => applyMode(await bridge.toggleMode());
$('#btn-close').onclick = $('#btn-collapse').onclick;
$('#btn-pin').onclick = async () => showPin(await bridge.toggleOnTop());

document.addEventListener('keydown', event => {
  if (event.isComposing) return;
  if (modal.open) {
    if (event.ctrlKey && event.key === 'Enter') {
      event.preventDefault();
      modal.querySelector('form').requestSubmit();
    }
    return;
  }
  if (wrap.hidden === false) {
    if (event.key === 'Escape') resetMenu();
    return;
  }
  if (current==='tasks'||current==='levels'||current==='webdata') {if(event.key==='Escape')switchTab(current==='webdata'?'tasks':'stats');return;}
  if (current === 'translate') {
    if (event.key === 'Escape') $('#btn-close').click();
    return;
  }
  if (event.key === 'Escape') {
    if (current === 'stats') clearFilter();
    else { $('#query-list').value = ''; renderCollection(); }
    return;
  }
  if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
  const key = event.key.toLowerCase();
  if (!['n', 'f'].includes(key)) return;
  event.preventDefault();
  if (key === 'n') {
    if (current === 'stats') addRow();
    else editItem();
  } else if (current === 'stats') findStats();
  else $('#query-list').select();
});

function refreshData() {
  readErrors.clear();
  normalizeStats();
  $('#save-state').classList.remove('error');
  $('#save-state').innerHTML = icon('checkCircle') + '仅保存在本机';
  $('#query-list').value = '';
  clearFilter();
  if (collections[current]) renderCollection();
}

const savedPos = readData('ball.pos');
if (Array.isArray(savedPos) && savedPos.length === 2) bridge.setBallPos(...savedPos);
