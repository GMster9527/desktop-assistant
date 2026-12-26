// The login window has its own session. This bridge carries read-only task
// commands and results, never the sign-in form or the page's session data.
let openingERP = null;
async function showERPWindow(fresh = false) {
  if (openingERP) return openingERP;
  const no = '助理未收到登录窗口的响应，请退出后重试。（ERP_IPC）';
  openingERP = bridge.openERP(fresh === true).catch(() => ({ok:false,message:no}));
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

function restartLogin(mode=rk.job?.mode || rk.pairing || 'batch') {
  if (openingERP) return;
  if (modal.open && !$('#rk-link')) {
    toast('请先关闭当前对话框，再重新登录。');
    return;
  }
  if (current!=='tasks') switchTab('tasks');
  rkFinishLink(false);
  rk.action='';
  rk.notice='';
  rkPaint();
  rkGuide(rkKeys.includes(mode) ? mode : 'batch',true);
}

function sessionExpired(reason) {
  const mode=rk.job?.mode || rk.pairing || 'batch';
  rkFinishLink(false);
  rk.retryMode=mode;
  rk.action='expired';
  const code=/^http-(401|419|440)$/.test(reason) ? '（HTTP '+reason.slice(5)+'）' : '';
  rk.notice='锐酷登录已失效'+code+'。请重新登录后再拉取。';
  if ($('#rk-link')) {
    const button=$('#rk-link #rk-relogin');
    if (button) button.id='rk-modal-reset';
    $('#rk-read-now').disabled=true;
    $('#rk-home').disabled=true;
    $('#rk-open-erp').disabled=true;
    $('#rk-guide-state').classList.add('rk-error');
    rkPairStatus(rk.notice);
  }
  rkPaint();
}

bridge.onERP(data => {
  if (!data || typeof data.kind !== 'string') return;
  if (rk.direct || $('#direct-box')) return;
  if (data.kind === 'expired') return sessionExpired(data.reason);
  if (data.kind === 'restart') return restartLogin(rk.retryMode || rk.job?.mode || rk.pairing || 'batch');
  if (data.kind === 'back') {
    if (!modal.open) {
      if (current!=='tasks') switchTab('tasks');
      if (rk.pairing) rkGuide(rk.pairing);
    }
    return;
  }
  if (data.kind === 'browser-error') return toast('请在常用浏览器中打开锐酷官网。');
  if (data.kind === 'login-status' || data.kind === 'login-phase') {
    const code=data.code || 'HTTP '+data.status;
    const status=data.kind==='login-phase' ? data.message : '登录请求返回 '+code+'。请点「登录诊断」查看验证和跳转状态。';
    if (rk.pairing) rk.loginStatus=status;
    if ($('#rk-link')) rkPairStatus(status);
    else if (rk.pairing) rkPaint();
    return;
  }
  if (data.kind === 'guide-error') {
    if ($('#rk-browser-guide')) rkPairStatus('无法打开本机说明页，请检查默认浏览器设置。');
    return;
  }
  if (data.kind === 'page') {
    rk.loginStatus='';
    if ($('#rk-link')) {
      const info = {
        login: '仍在登录页。请核对锐酷提示，或使用「直连浏览器」。',
        site: '已离开登录页。请进入「所有任务」，选择「仅查看自己」并搜索。',
        failed: '后台未能加载，请查看锐酷提示或使用「直连浏览器」。'
      };
      rkPairStatus(info[data.state] || '');
    }
    return;
  }
  if (data.kind === 'bye') {
    if (rk.connected || rk.pairing) {
      rkDisconnect('ERP 窗口已关闭。重新连接后可以继续拉取。');
      if ($('#rk-read-now')) $('#rk-read-now').disabled=true;
      if ($('#rk-home')) $('#rk-home').disabled=true;
    }
    return;
  }
  if (rk.connected) rkTakeMessage(data);
});

function rkGuide(mode='batch', fresh=false) {
  if (rk.job || !(mode==='batch' || rkKeys.includes(mode))) return;
  if (rk.action==='expired') return restartLogin(mode);
  const label = mode==='batch' ? '拉取六项' : '拉取「'+mode+'」';
  openModal('从锐酷 ERP 读取',`<div class="task-guide" id="rk-link">
    <p class="rk-lead">在锐酷窗口中登录。如长时间未操作或登录失败，点「重新登录」开启全新会话。</p>
    <div class="rk-guide-row"><b>1</b><div>进入「设计 → 所有任务」<small>选择「仅查看自己」并点击搜索，等表格加载完成。请保留 ERP 窗口。</small></div></div>
    <div class="rk-guide-row"><b>2</b><div>回到这里，点击「${label}」<small>助理会切换任务状态和页码。读取期间请勿操作任务表。不会提交、退回或修改任何任务。</small></div></div>
    <div id="rk-guide-state" role="status">正在打开 ERP 登录页…</div>
    <div id="rk-fallback" hidden>
      <p class="hint">可改用「直连浏览器」，从已登录的锐酷任务页读取六项。</p>
      <div class="detail-controls">
        <button type="button" class="btn secondary" id="rk-browser">${icon('open')}浏览器打开</button>
        <button type="button" class="btn secondary" id="rk-file">${icon('upload')}导入表格</button>
      </div>
    </div>
    <div class="detail-controls">
      <button type="button" class="btn secondary" id="rk-open-erp">${icon('open')}前往 ERP</button>
      <button type="button" class="btn secondary" disabled id="rk-home">进入后台</button>
      <button type="button" class="btn primary" id="rk-read-now" disabled>${icon('download')}${label}</button>
    </div>
    <p class="hint">重新登录会关闭助理中的旧 ERP 窗口，浏览器中的登录不受影响。已登录但没有跳转时可点「进入后台」。</p>
    <div class="detail-controls">
      <button type="button" class="btn secondary" id="rk-login-info">登录诊断</button>
      <button type="button" class="btn secondary" id="rk-via-browser">${icon('open')}直连浏览器</button>
      <button type="button" class="btn secondary" id="rk-relogin">重新登录</button>
    </div>
  </div>`, null);
  const start=$('#rk-read-now'), open=$('#rk-open-erp'), fallback=$('#rk-fallback');
  const home=$('#rk-home');
  const retry=$('#rk-link #rk-relogin');
  retry.onclick=()=>restartLogin(mode);
  $('#rk-login-info').onclick=()=>bridge.showDiagnostics();
  $('#rk-via-browser').onclick=openDirectTasks;
  home.onclick=()=>bridge.erpCommand({kind:'home'});
  $('#rk-browser').onclick=async()=>{
    try {
      if(await bridge.directHelp('login')) return;
    } catch {}
    toast('请在浏览器中打开 shopifymgr.doub8.com');
  };
  $('#rk-file').onclick=()=>{ closeModal(); openImport(false); };
  function showFailure(failed) {
    fallback.hidden=!failed;
    start.hidden=failed;
    home.hidden=failed;
    open.classList.toggle('primary',failed);
    open.classList.toggle('secondary',!failed);
    open.innerHTML=icon('open')+(failed?'重试连接':'前往 ERP');
    $('#rk-guide-state').classList.toggle('rk-error',failed);
    $('#rk-link > .hint').hidden=failed;
  }
  async function launch(force=false) {
    $('#rk-via-browser').disabled=true;
    open.disabled=true;
    retry.disabled=true;
    start.disabled=true;
    home.disabled=true;
    showFailure(false);
    rkPairStatus('正在打开 ERP 登录页，请稍候…');
    const result=await showERPWindow(force);
    if (!open.isConnected) {
      if (result?.ok && !rk.direct && !waitingDirect) rk.pairing=mode;
      return;
    }
    $('#rk-via-browser').disabled=false;
    retry.disabled=false;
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
    home.disabled=false;
    rkPairStatus(force ? '已打开全新登录窗口，请登录并搜索个人任务。' : 'ERP 窗口已打开，请在任务表加载后继续。');
  }
  open.onclick=()=>launch(false);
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
    home.disabled=false;
    rkPairStatus(rk.loginStatus || '请确认 ERP 已显示「所有任务」列表。');
  } else launch(fresh);
}

// 先校验完整的六个分组，再一次性切换视图。失败时保留原有任务及连接。
function browserTaskSnapshot(data) {
  const invalid = () => { throw Error('请选择书签生成的完整六项任务文件。'); };
  if (data?.format !== 'blackhole-ruiku-v1' || !Array.isArray(data.blocks) || data.blocks.length !== rkKeys.length) invalid();
  const sets=new Map(), totals={}, times={};
  for(const entry of data.blocks) {
    const key=entry?.status, value=entry?.value;
    if (!rkKeys.includes(key) || sets.has(key) || value?.complete!==true ||
        !Array.isArray(value.rows) || value.counts?.[key]!==value.rows.length ||
        !Array.isArray(value.names) || !value.names.includes('需求编号')) invalid();
    const block=rkPrepare(key,value);
    if(!block.complete || block.rows.length!==value.rows.length) invalid();
    for(const [status,n] of Object.entries(block.counts)) {
      if(totals[status]!==undefined && totals[status]!==n) invalid();
      totals[status]=n;
    }
    sets.set(key,block);
    times[key]=block.time;
  }
  return {sets,totals,times};
}

function openBrowserTasks() {
  if(rk.job)return;
  openModal('导入旧版 JSON', `<div id="rk-browser-guide" class="task-guide">
    <p class="rk-lead">在常用浏览器中登录锐酷。若页面已搁置较久，请先退出旧账号并重新登录，再打开个人任务表。</p>
    <button type="button" class="btn secondary" id="rk-browser-login">${icon('open')}打开锐酷登录页</button>
    <div class="rk-guide-row"><b>1</b><div>打开书签说明<small>将「黑洞助理 · 读取六项」拖到 Chrome 或 Edge 的书签栏。若要直接拉取，请回到需求任务点「直连浏览器」。</small></div></div>
    <div class="rk-guide-row"><b>2</b><div>在锐酷「所有任务」点击书签<small>选「仅查看自己」并搜索，等表格显示后使用书签。全部读完后，点「保存明文 JSON」。</small></div></div>
    <div class="rk-guide-row"><b>3</b><div>选择下载的任务文件<small>导入会断开已有连接并替换当前任务视图，不会写入月度统计。文件含工作信息，请妥善保管。</small></div></div>
    <div id="rk-guide-state" role="status"></div>
    <input type="file" id="rk-browser-json" accept=".json,application/json" hidden>
    <div class="detail-controls">
      <button class="btn secondary" type="button" id="rk-guide-open">${icon('open')}打开书签说明</button>
      <button class="btn primary" type="button" id="rk-load-json">${icon('upload')}导入六项</button>
    </div>
  </div>`,null);
  const input=$('#rk-browser-json'), button=$('#rk-load-json');
  $('#rk-browser-login').onclick=async()=>{
    try { if(await bridge.directHelp('login')) return; } catch {}
    rkPairStatus('请在常用浏览器中打开锐酷登录页。');
  };
  $('#rk-guide-open').onclick=()=>bridge.erpCommand({kind:'browser-guide'});
  button.onclick=()=>input.click();
  input.onchange=async()=>{
    const file=input.files[0];
    if (!file || button.disabled) return;
    button.disabled=true;
    input.value='';
    try {
      if (file.size>48*1024*1024) throw Error();
      const data=browserTaskSnapshot(JSON.parse((await file.text()).replace(/^\uFEFF/,'')));
      if(!button.isConnected || rk.job) return;
      rkFinishLink();
      Object.assign(rk,data,{active:'全部',remote:true,failures:{},action:'snapshot',showHint:false,
        notice:'已导入浏览器六项任务 · '+data.totals['全部']+' 条 · '+rkClock()});
      resetTaskSearch();
      closeModal();
      rkPaint();
    } catch {
      if (button.isConnected) rkPairStatus('文件不完整或格式不符。请使用读取六项书签导出的 JSON，原任务已保留。');
    } finally { button.disabled=false; }
  };
}

// 浏览器直连只在用户打开配对框时启用。连接有效期与浏览器页面一致。
let waitingDirect = null;
function stopWaitingDirect() {
  if (!waitingDirect) return;
  if (waitingDirect.session) bridge.directCommand({session:waitingDirect.session,kind:'stop'});
  waitingDirect=null;
}

function openDirectTasks() {
  if (rk.job || rk.connected || !bridge.openDirect) return;
  if (rk.pairing || rk.action==='expired') rkFinishLink();
  else if (openingERP) bridge.erpCommand({kind:'stop'});
  rk.action='';rk.notice='';rkPaint();
  openModal('直连浏览器',`<div id="direct-box" class="task-guide">
    <div class="direct-state" role="status">
      <span id="direct-state">正在准备本机连接…</span><b id="direct-code"></b>
    </div>
    <div class="rk-guide-row"><b>1</b><div>添加「黑洞助理 · 直连 0.4.5」<small>已有 0.4.5 书签可直接使用。首次使用或仍用 0.4.4 时，请将新按钮拖到 Chrome 或 Edge 书签栏。</small>
      <button type="button" id="direct-guide" class="btn secondary">${icon('open')}打开直连书签页</button></div></div>
    <div class="rk-guide-row"><b>2</b><div>在已登录的锐酷任务页点直连书签<small>进入「设计 → 所有任务」，选择「仅查看自己」并搜索。看到表格后再点书签。请核对网站后决定是否允许访问本机网络。</small></div></div>
    <div class="rk-guide-row"><b>3</b><div>核对两边显示的连接码<small>号码一致再确认。保留任务页，之后可在助理里直接刷新六项。</small></div></div>
    <div class="detail-controls">
      <button type="button" id="direct-login" class="btn secondary">浏览器登录锐酷</button>
      <button type="button" id="direct-start" class="btn primary" disabled>确认并拉取六项</button>
    </div>
  </div>`,null);
  const box=$('#direct-box'), state=$('#direct-state'), start=$('#direct-start');
  const pending=waitingDirect={box,state,start};
  const error=message=>{
    if (waitingDirect!==pending) return;
    state.textContent=message;
    $('#direct-code').textContent='';
    start.disabled=false; start.textContent='重新连接'; start.onclick=openDirectTasks;
    stopWaitingDirect();
  };
  pending.error=error;
  const help=async action=>{
    if (!await bridge.directHelp(action).catch(()=>false))
      toast('无法打开页面，请检查系统默认浏览器。');
  };
  $('#direct-guide').onclick=()=>help('guide');
  $('#direct-login').onclick=()=>help('login');
  start.onclick=()=>{
    if (pending!==waitingDirect || !pending.paired || !pending.session) return;
    const session=pending.session;
    waitingDirect=null;
    closeModal();
    rk.direct=session;
    rk.port={postMessage:data=>bridge.directCommand({...data,session}),close(){}};
    rk.connected=true;
    rk.port.postMessage({kind:'approve'});
    // Never mix another browser session's rows into the current task view.
    rk.sets.clear();rk.totals={};rk.failures={};rk.times={};
    rkStart('batch');
  };
  bridge.openDirect().then(result=>{
    if (pending!==waitingDirect) {
      if (result?.ok) bridge.directCommand({kind:'stop',session:result.session});
      return;
    }
    if (!result?.ok) return error(result?.reason==='busy'?'本机连接端口正忙，请先退出其他助理窗口再试。':'本机连接未开启，请检查电脑的网络权限。');
    pending.session=result.session;
    state.textContent='等待书签连接 · 请在 3 分钟内点击直连书签';
  }).catch(()=>error('无法开启直连。请退出旧版，安装最新版本后重试。'));
}

bridge.onDirect?.(data=>{
  const pending=waitingDirect;
  if (pending && data.session===pending.session) {
    if (data.kind==='outdated') {
      pending.state.textContent='书签版本过旧。点「打开直连书签页」替换书签后，在任务页点新书签。';
    } else if (data.kind==='lost') {
      pending.error(data.reason==='timeout'?'等待超时。请重新连接，然后点击直连书签。':'浏览器已断开，请确认锐酷任务页仍然打开。');
    } else if (data.kind==='pair' && /^\d{6}$/.test(data.code)) {
      pending.paired=true;
      pending.state.textContent='请核对锐酷网页右下角的连接码';
      pending.box.querySelector('#direct-code').textContent=data.code;
      pending.start.disabled=false;
    }
    return;
  }
  if (!rk.direct || data.session!==rk.direct) return;
  if (data.kind==='lost') {
    rkFinishLink(false);
    rk.notice=data.reason==='expired'?'锐酷登录已过期。请在浏览器重新登录后再直连。':'浏览器已断开。保留已读取的明细，重新连接后可刷新。';
    rk.action='reconnect';
    rkPaint();
    return;
  }
  rkTakeMessage(data);
});

// Publish a refresh as one snapshot. A cancelled, incomplete or expired refresh
// cannot replace some categories with new rows while leaving stale counts.
function takeTaskBlock(job,data) {
  const status=job.status;
  job.id=0;
  try {
    if (data.kind!=='result') throw Error(data.message||'读取中断，请重试。');
    if (data.value?.complete!==true || data.value?.counts?.[status]!==data.value?.rows?.length)
      throw Error(data.value?.warning || '本项记录不完整，已保留上次数据。');
    job.pendingBlocks.push({status,value:data.value});
    if (job.queue.length) {
      rk.delay=setTimeout(rkNext,180);
      return;
    }
    let next;
    try { next=browserTaskSnapshot({format:'blackhole-ruiku-v1',blocks:job.pendingBlocks}); }
    catch { throw Error('拉取期间任务数量变化或明细不完整。请重新搜索后再试。'); }
    Object.assign(rk,next,{job:null,active:'全部',failures:{},action:'ok',
      notice:'六项已更新 · 共 '+next.totals['全部']+' 条 · '+rkClock()});
  } catch(e) {
    rk.job=null;
    rk.notice='「'+status+'」'+e.message;
    rk.action='batch-retry';
  }
  rkPaint();
}
