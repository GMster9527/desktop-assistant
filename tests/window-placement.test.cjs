'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { setTimeout: pause } = require('node:timers/promises');
const { centeredBounds, centerWindow, cancelCentering, centeringDisplayId } = require('../window-placement');

const left = { x: -1920, y: -126, width: 1920, height: 1040 };
const above = { x: 30, y: -720, width: 1024, height: 680 };
const desktop = { x: 0, y: 0, width: 1920, height: 1032 };
const ball = { x: 4, y: 4, width: 368, height: 368 };

class Window extends EventEmitter {
  bounds = { ...ball };
  isDestroyed() { return false; }
  isMinimized() { return false; }
  isMaximized() { return false; }
  isFullScreen() { return false; }
  isVisible() { return true; }
  getBounds() { return { ...this.bounds }; }
  setBounds(b) { this.bounds = { ...b }; }
  setPosition(x, y) { this.bounds = { ...this.bounds, x, y }; }
}

test('副屏原点、顶部任务栏、小屏缩放与半像素取整', () => {
  assert.deepEqual(centeredBounds(desktop, 1166, 802), { x: 377, y: 115, width: 1166, height: 802 });
  assert.deepEqual(centeredBounds(left, 1166, 802), { x: -1543, y: -7, width: 1166, height: 802 });
  assert.deepEqual(centeredBounds(above, 1166, 802), { x: 42, y: -708, width: 1000, height: 656 });
  const area = { x: 0, y: 41, width: 1537, height: 845 };
  assert.deepEqual(centeredBounds(area, 1166, 802), { x: 186, y: 63, width: 1166, height: 802 });
});

test('Windows 实际外框有偏差时根据回读尺寸修正位置', () => {
  const win = new Window();
  win.setBounds = b => { win.bounds = { ...b, width: 1182, height: 820 }; };
  centerWindow(win, left, 1166, 802);
  assert.deepEqual(win.getBounds(), { x: -1551, y: -16, width: 1182, height: 820 });
  cancelCentering(win);
});

test('首次调整被忽略或显示后尺寸变化时补偿，切换屏幕后旧请求失效', async () => {
  const win = new Window();
  centerWindow(win, left, 1166, 802);
  let ignore = true;
  win.setBounds = b => {
    if (ignore) ignore = false;
    else win.bounds = { ...b };
  };
  centerWindow(win, above, 1166, 802);
  const second = new Window();
  centerWindow(second, left, 1166, 802);
  second.setBounds(ball);
  await pause(260);
  assert.deepEqual(win.getBounds(), centeredBounds(above, 1166, 802));
  assert.deepEqual(second.getBounds(), centeredBounds(left, 1166, 802));
  cancelCentering(win);
  cancelCentering(second);
});

test('显示延迟、200 ms 后发生的原生位移、无通知的位置还原和复查退出', async () => {
  const win = new Window();
  let visible = false;
  win.isVisible = () => visible;
  const expected = { x: 377, y: 115, width: 1166, height: 802 };
  centerWindow(win, desktop, 1166, 802, 0);
  assert.deepEqual(win.getBounds(), ball);
  visible = true;
  win.emit('show');
  await pause(280);
  assert.deepEqual(win.getBounds(), expected);
  assert.equal(centeringDisplayId(win), 0);
  // 复现反馈中的 X -5 / Y -48。仅移窗的调用被系统忽略时需重新提交完整边界。
  const shifted = { ...expected, x: 372, y: 67 };
  win.setPosition = () => {};
  win.setBounds(shifted);
  win.emit('move');
  await pause(90);
  assert.deepEqual(win.getBounds(), expected);
  await pause(200);
  win.setBounds(shifted);
  await pause(710);
  assert.deepEqual(win.getBounds(), expected);
  assert.equal(centeringDisplayId(win), undefined);
  assert.deepEqual(win.eventNames(), []);
  win.setBounds(shifted);
  win.emit('move');
  await pause(90);
  assert.deepEqual(win.getBounds(), shifted);
});

test('混合缩放跨屏时丢弃旧的延迟回调，按目标工作区 DIP 重新计算', async () => {
  const win = new Window();
  const secondary = { id: 2, scaleFactor: 1.5, workArea: above };
  centerWindow(win, desktop, 1166, 802, 1);
  win.emit('move');
  centerWindow(win, secondary.workArea, 1166, 802, secondary.id);
  win.setBounds({ x: 377, y: 115, width: 1166, height: 802 });
  win.emit('resize');
  await pause(100);
  assert.deepEqual(win.getBounds(), { x: 42, y: -708, width: 1000, height: 656 });
  assert.equal(centeringDisplayId(win), 2);
  cancelCentering(win);
  assert.deepEqual(win.eventNames(), []);
});

test('拖动、缩放、隐藏、最小化、关闭或收回悬浮球后不再复位', async () => {
  const windows = [];
  for (const event of ['will-move', 'will-resize', 'hide', 'minimize', 'maximize', 'closed', 'ball']) {
    const win = new Window();
    centerWindow(win, left, 1166, 802);
    win.emit('move');
    if (event === 'ball') cancelCentering(win);
    else win.emit(event);
    assert.deepEqual(win.eventNames(), []);
    win.setBounds(ball);
    windows.push(win);
  }
  await pause(260);
  for (const win of windows) assert.deepEqual(win.getBounds(), ball);
});
