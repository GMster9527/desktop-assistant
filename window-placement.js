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

function cancelCentering(win) {
  pending.get(win)?.();
}

// 在 show/restore 和原生窗口样式切换后调用。Windows 可能稍后才应用
// DPI 或外框变化。只在打开后的短时间内复查，用户一开始拖动就结束。
function centerWindow(win, area, preferredWidth, preferredHeight) {
  cancelCentering(win);
  const target = centeredBounds(area, preferredWidth, preferredHeight);
  const timers = [];
  let acceptedSize;

  function stop() {
    if (pending.get(win) !== stop) return;
    for (const timer of timers) clearTimeout(timer);
    for (const event of stopEvents) win.removeListener(event, stop);
    pending.delete(win);
  }

  function check() {
    if (win.isDestroyed() || !win.isVisible() || win.isMinimized() ||
        win.isMaximized() || win.isFullScreen()) return stop();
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
    if (Math.abs(b.x - x) > 1 || Math.abs(b.y - y) > 1) win.setPosition(x, y);
  }

  pending.set(win, stop);
  for (const event of stopEvents) win.on(event, stop);
  timers.push(setTimeout(check, 40), setTimeout(() => { check(); stop(); }, 200));
  check();
}

module.exports = { centeredBounds, centerWindow, cancelCentering };
