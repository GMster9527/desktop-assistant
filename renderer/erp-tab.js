// Runs only when the user clicks the direct connection bookmark on the ERP tab.
// No credentials, page HTML, storage or cookies are sent to the desktop app.
async function connectRuikuTab(collect, port) {
  'use strict';
  const id = 'blackhole-ruiku-direct';
  const site = 'https://shopifymgr.doub8.com';
  const states = ['待提交','待审核','审核失败','审核通过','已作废','全部'];
  const onLogin = () => /^\/login\/?$/i.test(location.pathname) ||
    [...document.querySelectorAll('input[type="password"]')].some(input => {
      if (!input.getClientRects().length || input.closest('[hidden],[aria-hidden="true"]')) return false;
      const style=getComputedStyle(input);
      return style.visibility==='visible' && style.opacity!=='0';
    });
  if (window !== window.top || location.origin !== site || !document.body || onLogin()) {
    alert('请登录锐酷，在「设计 → 所有任务」选择「仅查看自己」并搜索，再点击直连书签。');
    return;
  }
  if (document.getElementById(id)) {
    alert('本页已有直连提示。请在黑洞助理点「拉取六项」，或先断开旧连接。');
    return;
  }
  if (document.getElementById('blackhole-ruiku-export')) {
    alert('请先关闭旧版书签的导出提示。');
    return;
  }

  const host = document.createElement('div');
  host.id=id;
  host.style.cssText='all:initial;position:fixed;bottom:18px;right:18px;z-index:2147483647;max-width:calc(100vw - 36px);pointer-events:none';
  const panel=document.createElement('div');
  panel.style.cssText='font:14px/1.6 system-ui,sans-serif;width:252px;max-width:80vw;background:#1d2040;color:white;border:1px solid #484878;border-radius:16px;padding:14px 17px;box-shadow:0 6px 30px #14142f36';
  const title=document.createElement('strong'), line=document.createElement('div'), close=document.createElement('button');
  title.textContent='黑洞助理 · 浏览器直连';
  line.setAttribute('role','status');
  line.style.cssText='margin:6px 0;color:#dfdbff;font-size:13px';
  close.type='button';
  close.style.cssText='font:inherit;font-size:12px;padding:3px 11px;border:0;border-radius:6px;background:#e4e7ff;color:#24254e;cursor:pointer;pointer-events:auto';
  close.textContent='断开';
  panel.append(title,line,close);
  host.attachShadow({mode:'closed'}).append(panel);
  document.body.append(host);

  let token='', done=false, current=null, ready=false;
  const controller=new AbortController();
  const unavailable='未连上助理。请先在电脑端点「直连浏览器」，再点此书签。若本地网络连接被拒，请检查锐酷网站权限或联系管理员。';
  const expired='锐酷登录已失效。请在浏览器重新登录后，再连接任务页。';
  function info(text) { if (!done) line.textContent=text; }

  async function post(route, data={}, leave=false) {
    const headers={'Content-Type':leave?'text/plain':'application/json'};
    if (token && !leave) headers['X-BlackHole-Session']=token;
    const response=await fetch('http://127.0.0.1:'+port+'/'+route,{
      method:'POST',mode:'cors',cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',
      body:JSON.stringify(leave?{token}:data),headers,keepalive:leave,signal:leave?undefined:controller.signal
    });
    if (!response.ok) throw Error(response.status===409?'busy':'offline');
    return response.json();
  }
  function end(message, notify=false) {
    if (done) return;
    done=true;
    window.removeEventListener('pagehide',unload);
    if (notify && token) post('leave',{},true).catch(()=>{});
    controller.abort();
    host.remove();
    if (message) {
      line.textContent=message;
      close.textContent='关闭';
      close.onclick=()=>host.remove();
      host.removeAttribute('id');
      document.body.append(host);
      setTimeout(()=>host.remove(),15000);
    }
  }
  function unload() { end('',true); }
  close.onclick=unload;
  window.addEventListener('pagehide',unload);

  async function read(job) {
    const {id,status}=job;
    const cancelled=()=>done || current!==job || job.cancelled || !host.isConnected;
    const base={id,status};
    let packet;
    try {
      if (onLogin()) throw Error('请重新登录');
      const value=await collect(status,p=>{
        if (cancelled()) return;
        info(status+(p.scroll?' · 滚动加载 '+p.rows+' / '+p.total+' 条':' · 第 '+p.pages+' 页，已读 '+p.rows+' 条'));
        post('event',{...base,kind:'progress',p}).catch(()=>{});
      },cancelled);
      if (onLogin()) throw Error('请重新登录');
      if (!value.complete || value.warning || value.rows.length!==value.counts[status]) {
        throw Error(value.warning || '本次任务不完整，请重新搜索后再拉取。');
      }
      packet={...base,kind:'result',value};
    } catch (e) {
      const message=String(e?.message || '无法读取当前任务页。').slice(0,160);
      packet={...base,kind:onLogin() || /请重新登录|登录已失效/.test(message)?'expired':'failed',message};
    }
    if (done || current!==job) return;
    if (!host.isConnected) return end('',true);
    if (cancelled()) packet={...base,kind:'cancelled'};
    current=null;
    if (packet.kind==='expired') {
      try { await post('event',packet); } finally { end(expired); }
      return;
    }
    info(packet.kind==='result' ? '已传回「'+status+'」'+packet.value.rows.length+' 条。请保留此页。' :
      packet.kind==='cancelled' ? '已停止，仍保持连接。' : '本次读取失败。请查看助理提示。');
    await post('event',packet);
  }

  try {
    info('正在连接本机的黑洞助理…');
    // 保持 v2 配对，已安装 0.4.6 也能使用新书签。reader 标记支持滚动加载。
    const invite=await post('pair',{version:2,reader:3});
    if (done) return;
    if (!/^[a-f0-9]{64}$/.test(invite.token) || !/^\d{6}$/.test(invite.code)) throw Error();
    token=invite.token;
    info('连接码 '+invite.code+'。请回到助理核对号码，确认后开始读取。');
    while (!done) {
      const cmd=await post('poll');
      if (done) return;
      if (!host.isConnected || location.origin!==site || onLogin()) return end('',true);
      if (cmd.kind==='stop') return end('已断开连接。');
      if (cmd.kind==='wait') {
        if (!ready && cmd.approved) { ready=true;info('已连接。请保留本页，从助理拉取任务。'); }
        continue;
      }
      if (!Number.isSafeInteger(cmd.id) || cmd.id<1 || !states.includes(cmd.status)) throw Error();
      if (cmd.kind==='cancel') {
        if (current && cmd.id===current.id) current.cancelled=true;
        else await post('event',{kind:'cancelled',id:cmd.id,status:cmd.status});
      } else if (cmd.kind==='read' && !current) {
        ready=true;
        info('正在读取「'+cmd.status+'」，请勿操作任务表。');
        current={id:cmd.id,status:cmd.status,cancelled:false};
        read(current).catch(()=>end('与助理的连接已中断，请重新连接。',true));
      } else throw Error();
    }
  } catch (e) {
    end(e?.message==='busy'?'已有页面正在连接。请在助理断开后重试。':token?'连接已断开。需要时请重新连接。':unavailable,true);
  }
}
