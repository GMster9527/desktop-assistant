'use strict';

const statusText = document.getElementById('status');
const details = document.getElementById('details');
const updated = document.getElementById('updated');
const feedback = document.getElementById('feedback');
const copy = document.getElementById('copy');
let resetFeedback;

async function refresh(copyLatest = false) {
  if (copyLatest) copy.disabled = true;
  try {
    const snapshot = await (copyLatest ? window.diagnostics.copy() : window.diagnostics.read());
    if (!snapshot) throw Error();
    // 内容未变时保留文字选择，也避免读屏软件重复朗读。
    if (statusText.textContent !== snapshot.status) statusText.textContent = snapshot.status;
    if (details.textContent !== snapshot.details) details.textContent = snapshot.details;
    updated.textContent = '每秒刷新 · ' + new Date().toTimeString().slice(0, 8);
    if (copyLatest) feedback.textContent = '已复制';
  } catch {
    if (copyLatest) feedback.textContent = '复制失败';
    else updated.textContent = '暂时无法刷新';
  } finally {
    if (copyLatest) {
      copy.disabled = false;
      clearTimeout(resetFeedback);
      resetFeedback = setTimeout(() => { feedback.textContent = ''; }, 2000);
    }
  }
}

copy.addEventListener('click', () => refresh(true));
document.getElementById('close').addEventListener('click', () => window.close());
document.addEventListener('keydown', event => { if (event.key === 'Escape') window.close(); });
refresh();
const polling = setInterval(refresh, 1000);
window.addEventListener('pagehide', () => {
  clearInterval(polling);
  clearTimeout(resetFeedback);
});
