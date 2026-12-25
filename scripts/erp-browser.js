// User-initiated bookmark action. Only the visible ERP task table is read.
// This code never reads cookies, hidden form inputs, network responses, or credentials.
function readRuikuPage(){
 if (location.origin!=='https://shopifymgr.doub8.com') {alert('请在锐酷 ERP 的“所有任务”页面使用。');return}
 const allowed=['需求编号','需求优先级','需求类型等级','进展状态','需求名称','任务类型','需求明细数','需求发布人','需求发布时间','需求开始时间','预计完成日期','交稿截止时间','当前任务数','总任务数','任务已提交','剩余未提交数'];
 const visible=el=>!!el?.getClientRects().length && el.ownerDocument.defaultView.getComputedStyle(el).visibility==='visible';
 const findTable=doc=>{
   for(const t of doc.querySelectorAll('table')){
    if(!visible(t))continue;
    const head=[...t.querySelectorAll('tr')].find(tr=>tr.closest('table')===t&&[...tr.cells].some(c=>c.innerText?.replace(/\s/g,'').includes('需求编号'))&&[...tr.cells].some(c=>c.innerText?.includes('任务类型')));
    if(!head)continue;
    const cols=[...head.cells].map((c,i)=>[allowed.find(h=>c.innerText?.replace(/\s/g,'').startsWith(h)),i]).filter(([h])=>h);
    if(!cols.some(pair=>pair[0]==='需求编号'))continue;
    const rows=[...t.rows].filter(row=>row!==head&&row.closest('thead,tfoot')===null&&visible(row)&&row.cells.length===head.cells.length);
    if(!rows.length)continue;
    const out=rows.map(row=>cols.map(([,i])=>visible(row.cells[i])?row.cells[i].innerText.replace(/\s+/g,' ').trim():'')).filter(row=>row[cols.findIndex(([h])=>h==='需求编号')]);
    if(out.length)return [cols.map(([h])=>h),...out];
   }
   for(const f of doc.querySelectorAll('iframe')){
     if(!visible(f))continue;
     let child;try{child=f.contentDocument}catch{continue}
     if(child&&child.location.origin===location.origin){const res=findTable(child);if(res)return res}
   }
 };
 const data=findTable(document);
 if(!data){alert('未找到可见的任务表。请进入设计 → 所有任务并等待加载，或直接复制表格到黑洞助理。');return}
 const content=data.map(row=>row.map(value=>'"'+value.replaceAll('"','""')+'"').join('\t')).join('\n');
 if(!confirm('把当前页 '+(data.length-1)+' 条需求的可见任务字段（含发布人）复制到剪贴板？请确认查看范围正确。'))return;
 if(!navigator.clipboard?.writeText){alert('此浏览器不可用，请手动复制带表头的任务表。');return}
 navigator.clipboard.writeText(content).then(()=>alert('已复制。回到黑洞助理的“需求任务”，按 Ctrl + V 即可预览。'),()=>alert('剪贴板写入失败，请手动复制带表头的任务表。'));
}

// This function runs only when the user chooses the connection bookmark in their own ERP tab.
function connectRuiku(collect){
 'use strict';
 const origin='https://shopifymgr.doub8.com';
 if(location.origin!==origin || window!==window.top){alert('请在锐酷 ERP 的“所有任务”页面使用此书签。');return}
 const host=window.opener;
 if(!host||host.closed){alert('此页没有连接黑洞助理。请从本地 HTML 的「连接 ERP」打开网站，或改用复制表格。');return}
 const allowed=['待提交','待审核','审核失败','审核通过','已作废','全部'];
 const marker='BH-RK-PAGE-2';
 let phase=0,channel,active,latest=0;
 const send=(kind, data={})=>{try{channel?.postMessage({kind,...data})}catch{}};
 function stop(){
   if(active)active.aborted=true;
   phase=2;
   clearTimeout(timer);
   window.removeEventListener('message',receive);
   window.removeEventListener('pagehide',stop);
   send('bye');
   channel?.close();
 }
 async function route(event){
   const d=event.data;
   if(!d||phase!==1||location.origin!==origin)return;
   if(d.kind==='stop'){stop();return}
   if(d.kind==='ping'){send('pong');return}
   if(d.kind==='cancel'){if(active&&d.id===active.id)active.aborted=true;return}
   if(d.kind!=='read'||!allowed.includes(d.status)||!Number.isSafeInteger(d.id)||d.id<=latest)return;
   const id=d.id,status=d.status;
   if(active){send('failed',{id,status,message:'上一项还在停止，请稍后重试。'});return}
   latest=id;
   const job=active={id,aborted:false};
   const aborted=()=>job.aborted||host.closed||phase!==1;
   try{
     const value=await collect(status,p=>{if(!aborted())send('progress',{id,status,p})},aborted);
     if(!aborted())send('result',{id,status,value});
   }catch(e){
     if(!aborted())send('failed',{id,status,message:String(e.message||'任务页读取失败').slice(0,160)});
   }finally{
     active=null;
     if(job.aborted)send('cancelled',{id,status});
   }
 }
 function receive(event){
   if(event.source!==host||!['null','file://','file:'].includes(event.origin)||phase!==0||event.data?.kind!==marker||event.ports.length!==1||!/^\d{6}$/.test(event.data.code))return;
   window.removeEventListener('message',receive);
   clearTimeout(timer);
   channel=event.ports[0];
   if(!confirm('请核对本地黑洞助理显示的连接码 '+event.data.code+'。\n\n仅当你刚刚从自己的黑洞助理打开此页且数字一致时确认。允许该窗口切换任务页签、翻页、读取个人任务及发布人。不提交或修改任务。关闭页面即可断开。')){
     send('declined');stop();return;
   }
   phase=1;
   channel.onmessage=route;
   window.addEventListener('pagehide',stop);
   send('connected');
 }
 const timer=setTimeout(()=>{if(phase===0){stop();alert('连接未建立。请用本机浏览器打开下载的 HTML，再从助理打开锐酷 ERP 重试。')}},9000);
 window.addEventListener('message',receive);
 // Only a static readiness signal goes to the opaque file origin. The private port carries the records.
 host.postMessage(marker,'*');
}

function rkOpenLink(mode){
 if(location.protocol!=='file:'){rkPairStatus('请下载文件并在 Chrome 或 Edge 中双击打开，再连接锐酷 ERP。');return}
 if(rk.popup&&!rk.popup.closed&&rk.pairing){
   rk.pairing=mode;
   rk.popup.focus();
   return;
 }
 rkFinishLink();
 const w=window.open(erpLink,'_blank');
 if(!w){rkPairStatus('浏览器未能打开 ERP。请允许本页打开新标签，或使用手动导入。');return}
 rk.popup=w;rk.pairing=mode;
 rk.pairCode=String(100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000);
 rkPairStatus('待连接 · 核对码 '+rk.pairCode+'。请到刚打开的任务页点击连接书签。');
 rk.pulse=setInterval(()=>{
   if(rk.popup?.closed){rkDisconnect('ERP 标签页已关闭。');return}
   if(!rk.connected)return;
   if(Date.now()-rk.lastPong>90000&&document.visibilityState==='visible'){rkDisconnect('连接已失效，重新连接后可以继续拉取。');return}
   rk.port?.postMessage({kind:'ping'});
 },12000);
}
window.addEventListener('message',event=>{
 if(event.origin!=='https://shopifymgr.doub8.com'||!rk.popup||rk.popup!==event.source||event.data!=='BH-RK-PAGE-2'||!rk.pairing||rk.connected)return;
 if(rk.port){rk.port.close();rk.port=null}
 const ch=new MessageChannel();
 rk.port=ch.port1;
 ch.port1.onmessage=e=>{
   if(rk.port!==ch.port1)return;
   const data=e.data;
   if(!data||typeof data.kind!=='string')return;
   if(data.kind==='connected'&&!rk.connected&&rk.pairing){
     const start=rk.pairing;
     rk.pairing=null;rk.connected=true;rk.lastPong=Date.now();
     rk.sets.clear();rk.totals={};rk.times={};rk.failures={};rk.remote=true;
     if($('#rk-link')&&modal.open)closeModal();
     rkStart(start);
   }else if(data.kind==='bye'||data.kind==='declined'){
     rkDisconnect(data.kind==='declined'?'已取消连接。':'ERP 已离开任务页或重新加载，请重新连接。');
   }else if(data.kind==='pong'){rk.lastPong=Date.now()}
   else if(rk.connected){rk.lastPong=Date.now();rkTakeMessage(data)}
 };
 ch.port1.onmessageerror=()=>{if(rk.port===ch.port1)rkDisconnect('连接异常，请重试。')};
 event.source.postMessage({kind:'BH-RK-PAGE-2',code:rk.pairCode},event.origin,[ch.port2]);
});
function rkGuide(mode='batch'){
 const single=mode!=='batch';
 const caption=single?'拉取「'+mode+'」':'拉取六项';
 const waiting=rk.pairing&&rk.popup&&!rk.popup.closed;
 if(waiting)rk.pairing=mode;
 openModal('连接锐酷 ERP',`<div class="task-guide" id="rk-link">
   <p class="rk-lead">${single?'连接后将读取「'+esc(mode)+'」并更新六项计数。':'连接后按顺序读取六个状态的数量和任务明细。'}</p>
   <div class="rk-guide-row"><b>1</b><div>把下面的书签拖到浏览器书签栏。<small>按 <kbd>Ctrl Shift B</kbd> 可显示书签栏。首次使用时添加一次即可。</small>
    <a id="rk-connect-bookmark" draggable="true">${icon('links')}黑洞助理 · 连接任务</a>
   </div></div>
   <div class="rk-guide-row"><b>2</b><div>从这里打开锐酷 ERP 并登录。<small>进入「设计 → 所有任务」，选「仅查看自己」后搜索。请保留这个标签页。</small>
    <button type="button" id="rk-open-erp" class="btn primary">${icon('open')}${waiting?'返回 ERP 窗口':'打开锐酷 ERP'}</button>
   </div></div>
   <div class="rk-guide-row"><b>3</b><div>在 ERP 页面点击刚保存的书签。<small>核对两边显示的数字，一致后确认。返回助理即可查看进度。</small>
    <div id="rk-guide-state" role="status">${waiting?'待连接 · 核对码 '+esc(rk.pairCode):'等待连接 · '+esc(caption)}</div>
   </div></div>
   <p class="hint">仅在本次连接中读取个人任务。拉取会切换 ERP 页签和页码，不提交任务。刷新或关闭 ERP 后需重新连接。</p>
   <details class="rk-alt"><summary>无法连接时，手动复制任务</summary>
    <p>可复制包含表头的任务列表，或将下方书签拖到书签栏，在 ERP 中点击它复制当前页。回到助理按 <kbd>Ctrl V</kbd>。</p>
    <a id="task-bookmark" draggable="true">${icon('download')}黑洞助理 · 复制任务</a>
    <div class="detail-controls"><button type="button" class="btn secondary" id="task-file">导入文件</button><button type="button" id="task-paste" class="btn secondary">粘贴表格</button></div>
   </details>
 </div>`,null);
 const bookmark=$('#rk-connect-bookmark'),copy=$('#task-bookmark');
 bookmark.href='javascript:'+encodeURIComponent('('+connectRuiku.toString()+')('+collectRuiku.toString()+')');
 copy.href='javascript:'+encodeURIComponent('('+readRuikuPage.toString()+')()');
 bookmark.onclick=copy.onclick=e=>{e.preventDefault();toast('请将书签拖到书签栏，再到 ERP 任务页点击。')};
 $('#rk-open-erp').onclick=()=>{
   rkOpenLink(mode);
   if(rk.pairing){$('#rk-open-erp').innerHTML=icon('open')+'返回 ERP 窗口';rkPaint()}
 };
 $('#task-paste').onclick=()=>{closeModal();openImport(true)};
 $('#task-file').onclick=()=>{closeModal();openImport(false)};
}
