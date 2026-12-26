'use strict';

// workArea 和 BrowserWindow 都使用 DIP。混合缩放时保留副屏的原点，
// 不乘 scaleFactor，也不使用会把窗口移到主屏的 win.center()。
function position(area, width, height) {
  return {
    x: area.x + Math.round((area.width - width) / 2),
    y: area.y + Math.round((area.height - height) / 2)
  };
}

function centeredBounds(area, preferredWidth, preferredHeight) {
  const width = Math.max(1, Math.min(preferredWidth, area.width - 24));
  const height = Math.max(1, Math.min(preferredHeight, area.height - 24));
  return { ...position(area, width, height), width, height };
}

const pending = new WeakMap();
const stopEvents = ['will-move', 'will-resize', 'hide', 'minimize', 'maximize', 'close', 'closed'];
const checkEvents = ['show', 'move', 'resize'];

function cancelCentering(win) {
  pending.get(win)?.stop();
}

function centeringDisplayId(win) {
  return pending.get(win)?.displayId;
}

// 在 show/restore 和原生窗口样式切换后调用。Windows 可能稍后才应用
// DPI 或外框变化。只在打开后的短时间内复查，用户一开始拖动就结束。
function centerWindow(win, area, preferredWidth, preferredHeight, displayId) {
  cancelCentering(win);
  const target = centeredBounds(area, preferredWidth, preferredHeight);
  const timers = [];
  let acceptedSize, scheduled, adjusting = false;
  const request = { stop, displayId };

  function stop() {
    if (pending.get(win) !== request) return;
    clearTimeout(scheduled);
    for (const timer of timers) clearTimeout(timer);
    for (const event of stopEvents) win.removeListener(event, stop);
    for (const event of checkEvents) win.removeListener(event, schedule);
    pending.delete(win);
  }

  // move/resize 也可能由本次定位引起。合并异步事件，避免在原生回调中递归移窗。
  function schedule() {
    if (adjusting || scheduled || pending.get(win) !== request) return;
    scheduled = setTimeout(() => {
      scheduled = null;
      check();
    }, 40);
  }

  function check() {
    if (pending.get(win) !== request) return;
    if (win.isDestroyed() || win.isMaximized() || win.isFullScreen()) return stop();
    // show/restore 尚未生效时保留后面的检查。主动隐藏或最小化由事件取消。
    if (!win.isVisible() || win.isMinimized()) return;
    adjusting = true;
    try { align(); }
    finally { adjusting = false; }
  }

  function align() {
    let b = win.getBounds();
    const needsSize = Math.abs(b.width - target.width) > 1 || Math.abs(b.height - target.height) > 1;
    if (needsSize && (b.width !== acceptedSize?.width || b.height !== acceptedSize?.height)) {
      const before = b;
      win.setBounds(target);
      b = win.getBounds();
      // 忽略首次调整时稍后重试，已被系统限制尺寸时避免反复缩放。
      if (b.width !== before.width || b.height !== before.height) acceptedSize = b;
    }
    // 系统外框、最小尺寸和像素取整可能使实际尺寸与请求不同。
    const { x, y } = position(area, b.width, b.height);
    if (Math.abs(b.x - x) <= 1 && Math.abs(b.y - y) <= 1) return;
    win.setPosition(x, y);
    // 样式切换期间仅移窗的请求可能被忽略，保留实测尺寸再提交一次完整边界。
    const after = win.getBounds();
    if (after.x === b.x && after.y === b.y && after.width === b.width && after.height === b.height) {
      win.setBounds({ ...b, x, y });
    }
  }

  pending.set(win, request);
  for (const event of stopEvents) win.on(event, stop);
  for (const event of checkEvents) win.on(event, schedule);
  // 也覆盖无 move/resize 通知的延迟还原，不在后台持续锁定位置。
  for (const delay of [40, 160, 400, 800]) timers.push(setTimeout(check, delay));
  timers.push(setTimeout(() => { check(); stop(); }, 1200));
  check();
}

module.exports = { centeredBounds, centerWindow, cancelCentering, centeringDisplayId };
