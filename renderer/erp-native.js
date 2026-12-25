// The login window has its own session. This bridge carries read-only task
// commands and results, never the sign-in form or the page's session data.
let openingERP = null;
async function showERPWindow() {
  if (openingERP) return openingERP;
  const no = '助理未收到登录窗口的响应，请退出后重试。（ERP_IPC）';
  openingERP = bridge.openERP().catch(() => ({ok:false,message:no}));
  try {
    const result=await openingERP;
    if (!result?.ok) {
      const message=result?.message || no;
      if ($('#rk-link')) rkPairStatus(message);
      else toast(message);
    }
    return result;
  } finally {
    openingERP=null;
  }
}

bridge.onERP(data => {
  if (!data || typeof data.kind !== 'string') return;
  if (data.kind === 'bye') {
    if (rk.connected || rk.pairing) {
      rkDisconnect('ERP 窗口已关闭。重新连接后可以继续拉取。');
      if ($('#rk-read-now')) $('#rk-read-now').disabled=true;
    }
    return;
  }
  if (rk.connected) rkTakeMessage(data);
});

function rkGuide(mode='batch') {
  if (rk.job || !(mode==='batch' || rkKeys.includes(mode))) return;
  const label = mode==='batch' ? '拉取六项' : '拉取「'+mode+'」';
  openModal('从锐酷 ERP 读取',`<div class="task-guide" id="rk-link">
    <p class="rk-lead">在独立窗口登录锐酷 ERP，完成搜索后回到黑洞助理。</p>
    <div class="rk-guide-row"><b>1</b><div>进入「设计 → 所有任务」<small>选择「仅查看自己」并点击搜索，等表格加载完成。请保留 ERP 窗口。</small></div></div>
    <div class="rk-guide-row"><b>2</b><div>回到这里，点击「${label}」<small>助理会切换任务状态和页码。读取期间请勿操作任务表。不会提交、退回或修改任何任务。</small></div></div>
    <div id="rk-guide-state" role="status">正在打开 ERP 登录页…</div>
    <div id="rk-fallback" hidden>
      <p class="hint">可在浏览器中打开锐酷，导出或复制带表头的任务后导入。浏览器登录状态不会同步到助理。</p>
      <div class="detail-controls">
        <button type="button" class="btn secondary" id="rk-browser">${icon('open')}浏览器打开</button>
        <button type="button" class="btn secondary" id="rk-file">${icon('upload')}导入表格</button>
      </div>
    </div>
    <div class="detail-controls">
      <button type="button" class="btn secondary" id="rk-open-erp">${icon('open')}前往 ERP</button>
      <button type="button" class="btn primary" id="rk-read-now" disabled>${icon('download')}${label}</button>
    </div>
    <p class="hint">仅本次连接保留登录状态。关闭 ERP 窗口后需重新登录。也可以使用「导入表格」核对导出的任务。</p>
  </div>`, null);
  const start=$('#rk-read-now'), open=$('#rk-open-erp'), fallback=$('#rk-fallback');
  $('#rk-browser').onclick=async()=>{
    try {
      if(await bridge.openUrl('https://shopifymgr.doub8.com/index')) return;
    } catch {}
    toast('请在浏览器中打开 shopifymgr.doub8.com');
  };
  $('#rk-file').onclick=()=>{ closeModal(); openImport(false); };
  function showFailure(failed) {
    fallback.hidden=!failed;
    start.hidden=failed;
    open.classList.toggle('primary',failed);
    open.classList.toggle('secondary',!failed);
    open.innerHTML=icon('open')+(failed?'重试连接':'前往 ERP');
    $('#rk-guide-state').classList.toggle('rk-error',failed);
    $('#rk-link > .hint').hidden=failed;
  }
  async function launch() {
    open.disabled=true;
    start.disabled=true;
    showFailure(false);
    rkPairStatus('正在打开 ERP 登录页，请稍候…');
    const result=await showERPWindow();
    if (!result?.ok) {
      if (!open.isConnected) return;
      rkPairStatus(result?.message || '无法打开登录页，请重试。');
      showFailure(true);
      open.disabled=false;
      return;
    }
    rk.pairing=mode;
    rkPaint();
    if (!start.isConnected) return;
    open.disabled=false;
    start.disabled=false;
    rkPairStatus('ERP 窗口已打开，请在任务表加载后继续。');
  }
  open.onclick=launch;
  start.onclick=()=>{
    if (start.disabled || rk.pairing!==mode || rk.job) return;
    closeModal();
    rk.port = { postMessage: data=>bridge.erpCommand(data), close(){} };
    rk.connected=true;
    rk.pairing=null;
    // Never merge a previous sign-in with the newly connected user's records.
    rk.sets.clear();
    rk.totals={};
    rk.failures={};
    rk.times={};
    rkStart(mode);
  };
  if (rk.pairing) {
    rk.pairing=mode;
    start.disabled=false;
    rkPairStatus('请确认 ERP 已显示「所有任务」列表。');
  } else launch();
}
