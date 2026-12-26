const erpLink='https://shopifymgr.doub8.com/index';
let taskRows=[],taskSource='未读取',taskFilter='',taskLevel='',taskStage='',taskPage=0;
const tPageSize=18;
// Saving a task list is separate from adding a row to statistics.
const taskCache='erp.tasks.v1';
let storedTaskDate='',storedTasks=[],latestSaved=false;
try{
 const saved=JSON.parse(localStorage.getItem(taskCache)||'null');
 if(saved?.version===1&&typeof saved.time==='string'&&Array.isArray(saved.tasks)&&saved.tasks.length&&saved.tasks.length<=20000&&saved.tasks.every(t=>t&&typeof t==='object'&&typeof t.no==='string'&&typeof t.title==='string'&&Object.values(t).every(v=>typeof v==='string'))){
  taskSource='已保存';
  storedTasks=taskRows=saved.tasks;storedTaskDate=saved.time;latestSaved=true;
 }
}catch{}
function saveCurrentTasks(){
 const count=taskRows.length;
 openModal('在本机保留任务列表？',`<p class="hint">保留本次载入的 ${count} 项任务，包括需求编号、名称、发布人、进度和日期。数据以明文保存在本机，刷新后可以继续查看。共用电脑请勿保存。</p>
 <p class="hint">${storedTasks.length?'本次保存会替换上次保留的任务列表。':''}不会修改 ERP 或月度统计，也不会包含在统计备份中。</p>`,()=>{
   try{
    const time=new Date().toLocaleString('zh-CN',{hour12:false});
    localStorage.setItem(taskCache,JSON.stringify({version:1,time,tasks:taskRows}));
    storedTasks=taskRows;storedTaskDate=time;latestSaved=true;
    closeModal();renderTaskList();toast('任务已保存在本机');
   }catch{toast('本机无法保存，请检查本地存储空间。')}
 },storedTasks.length?'替换本机列表':'保存到本机')
}
function forgetTasks(){
 openModal('移除本机任务列表？','<p class="hint">清除本机保存的任务副本，已导入的统计和 ERP 原记录会保留。</p>',()=>{
   try{ localStorage.removeItem(taskCache) }catch{toast('本机无法移除本地副本');return}
   storedTasks=[];storedTaskDate='';latestSaved=false;
   if(taskSource==='已保存'){taskRows=[];taskSource='未读取';rkFromLocal();resetTaskSearch()}
   closeModal();renderTaskList();toast('已移除本机副本');
 },'移除副本')
}

const normName=s=>String(s||'').normalize('NFKC').replace(/[\sⓘℹ_*-]|\([^)]*\)/g,'').toLowerCase();
function parseERP({names,rows}){
 const keys=names.map(normName);
 // 发布人以原表为准。与运营同时存在时独立保存，空单元格不挪用其他人的姓名。
 const publisherIndex=['需求发布人','发布人','需求发布者','publisher'].map(h=>keys.indexOf(normName(h))).find(i=>i>=0);
 return rows.map((row,i)=>{
   const col=(...aliases)=>{for(const a of aliases){const j=keys.indexOf(normName(a));if(j>=0&&row[j]?.trim())return row[j].trim()}return ''};
   const details=col('需求明细数','数量','需求数量','quantity','qty').normalize('NFKC');
   const count=(key,alias)=>col(key,alias||key)||details.match(new RegExp(key+'\\s*:?\\s*([0-9.]+)'))?.[1]||'';
   const progress=col('进展状态','进展','进度','任务状态'),job=col('需求名称','任务名称','项目名称','名称','标题','项目');
   const targetDate=job.match(/预计完成日期\s*[：:]?\s*(\d{4}[-/.]\d+[-/.]\d+)/)?.[1];
   const start=col('需求开始时间','开始日期','开始时间','startDate')||(progress.includes('需求开始时间')?progress.match(/\d{4}[-/.]\d+[-/.]\d+(?:\s+\d+:\d+:\d+)?/)?.[0]:'');
   return {
     no:col('需求编号','任务编号','设计需求编号','编号','requestNo','需求ID','id').replace(/任务流程\s*$/,'').trim(),
     title:job.split('预计完成日期')[0].trim(),
     posted:col('需求发布时间','发布时间','日期','创建时间','date'),
     due:col('交稿截止时间','截止日期','截止时间','交稿时间','交稿日期','提交截止时间'),
     eta:col('预计完成日期','预计完成时间')||targetDate,start,
     priority:col('需求优先级','优先级'),level:col('需求类型等级','需求等级','级别','等级','需求等级类型').toUpperCase(),
     state:progress.match(/未开始|进行中|已完成|已暂停|已结束|暂停中|已提交/)?.[0]||progress.split(/\d{4}[-/.]/)[0].trim(),
     publisher:publisherIndex===undefined?'':String(row[publisherIndex]??'').trim().replace(/[\r\n]+/g,' '),
     operator:col('运营','需求发布人','发布人','需求发布者','publisher','运营人员','运营姓名','运营负责人','运营人','需求人','申请人','提交人','operator','owner'),
     kind:col('任务类型','项目类型','项目','需求类型','type','project').replace('新需求','').trim(),
     status:col('审核状态','提交状态','需求状态','任务状态','状态','审批状态','status'),note:col('需求详情','需求描述','备注'),
     now:count('当前任务数')||(/^\d+(\.\d+)?$/.test(details)?details:''),all:count('总任务数'),sent:count('任务已提交','已提交数'),left:count('剩余未提交数','未提交数')
   }
 });
}
const tasksHost=$('#tasks');
function publisherLabel(task){
 if(task.publisher)return task.publisher;
 return '—';
}
const erpDisplay=v=>v==null||v===''?'—':esc(v);
function resetTaskSearch(){taskFilter=taskLevel=taskStage='';taskPage=0;}
document.addEventListener('erp-preview',e=>{
 taskSource=e.detail.rows.length?(e.detail.sample?'演示':'本地'):'未读取';
 taskRows=taskSource==='未读取'?[]:parseERP(e.detail);
 latestSaved=false;
 if(!e.detail.rows.length && storedTasks.length){taskRows=storedTasks;taskSource='已保存';latestSaved=true}
 rkFromLocal();resetTaskSearch();
 if(current==='tasks')renderTaskList();
});
function openTaskDetail(t){
 const items=[['需求编号',t.no],['需求发布人',publisherLabel(t)],['需求等级',t.level],['优先级',t.priority],['进展状态',t.state],['任务类型',t.kind],['需求发布时间',t.posted],['交稿截止时间',t.due],['需求开始时间',t.start],['预计完成日期',t.eta]];
 if(t.status)items.push(['审核状态',t.status]);
 if(t.operator&&t.operator!==t.publisher)items.push(['运营',t.operator]);
 openModal('需求详情',`<div class="task-detail"><h3>${erpDisplay(t.title||t.no)}</h3>
  <div class="ticket-numbers">${[['总任务',t.all],['已提交',t.sent],['未提交',t.left],['当前任务',t.now]].map(([k,v])=>`<div><span>${k}</span><strong>${erpDisplay(v)}</strong></div>`).join('')}</div>
  <dl>${items.map(([k,v])=>`<div><dt>${k}</dt><dd>${erpDisplay(v)}</dd></div>`).join('')}</dl>
  ${t.note?'<p>'+esc(t.note)+'</p>':''}
  <p class="hint">${rk.remote?'读取结果只用于查看，未修改 ERP。':'本地预览，未写回 ERP。'} “—” 表示未提供。</p>
  <div class="detail-controls"><button id="copy-task-id" type="button" class="btn secondary" ${!t.no?'disabled':''}>${icon('copy')}复制编号</button><a href="${erpLink}" target="_blank" rel="noopener noreferrer" class="external-link">打开锐酷 ERP ${icon('open')}</a></div></div>`,null);
 $('#copy-task-id').onclick=async()=>{if(await bridge.copyText(t.no))toast('需求编号已复制');else{const r=document.createRange();r.selectNodeContents($('.task-detail dd'));window.getSelection().removeAllRanges();window.getSelection().addRange(r);toast('请按 Ctrl+C 复制编号')}};
}
const rkKeys=['待提交','待审核','审核失败','审核通过','已作废','全部'];
const rk={
 active:taskSource==='未读取'?'待提交':'全部', remote:false, sets:new Map(), totals:{}, times:{}, failures:{},
 port:null, connected:false, popup:null, pending:null, pairing:null, pairCode:'', job:null, seq:0,
 delay:null, timeout:null, pulse:null, lastPong:0, notice:'',action:'',showHint:false
};
function normalizeReview(value){
 const t=String(value||'').trim().normalize('NFKC').replace(/\s+/g,'').replace(/\(\d+\)$/,'');
 return rkKeys.slice(0,5).includes(t)?t:({__proto__:null,'已通过':'审核通过','审核不通过':'审核失败','已驳回':'审核失败','作废':'已作废','待审':'待审核','未提交':'待提交','已审核通过':'审核通过'})[t]||'';
}
function rkFromLocal(){
 if(rk.job)cancelRead();
 rk.remote=false;rk.active=taskSource==='未读取'?'待提交':'全部';
 rk.notice='';rk.showHint=false;rk.action='';
}
function rkCount(status){
 if(rk.remote)return rk.totals[status]??null;
 if(taskSource==='未读取')return null;
 if(status==='全部')return taskRows.length;
 const n=taskRows.filter(row=>normalizeReview(row.status)===status).length;
 if(n)return n;
 return taskRows.every(row=>normalizeReview(row.status))?0:null;
}
function rkVisible(){
 const state=rk.active;
 if(!rk.remote)return state==='全部'?taskRows:taskRows.filter(r=>normalizeReview(r.status)===state);
 if(rk.sets.has(state))return rk.sets.get(state).list;
 if(state==='全部'){
  const merged=new Map();
  for(const block of rk.sets.values())for(const row of block.list)merged.set(row.no,row);
  return [...merged.values()];
 }
 return rk.sets.get('全部')?.list.filter(r=>normalizeReview(r.status)===state)||[];
}
function rkClock(){return new Date().toLocaleTimeString('zh-CN',{hour12:false,hour:'2-digit',minute:'2-digit',second:'2-digit'})}
function rkPaint(){
 if(current!=='tasks'||!tasksHost.isConnected)return;
 const focusKey=document.activeElement?.dataset?.rkStatus;
 renderTaskList();
 if(focusKey)tasksHost.querySelector('[data-rk-status="'+focusKey+'"]')?.focus({preventScroll:true});
}
function rkPrepare(status,d){
 if(!rkKeys.includes(status)||!d||!Array.isArray(d.rows)||!Array.isArray(d.names)||d.names.length>80||d.rows.length>20000||d.names.some(n=>typeof n!=='string'||n.length>160))throw Error('收到的任务表不完整。');
 if(d.rows.length&&!d.names.includes('需求编号'))throw Error('表格缺少需求编号。');
 let bytes=0;
 const nr=d.names.indexOf('需求编号'), seen=new Set(), rows=[];
 const counts={};
 for(const key of rkKeys){const num=d.counts?.[key];if(Number.isSafeInteger(num)&&num>=0)counts[key]=num}
 for(const r of d.rows){
  if(!Array.isArray(r)||r.length!==d.names.length||r.some(t=>typeof t!=='string'||t.length>8000))throw Error('数据列不匹配，请重新拉取。');
  for(const v of r)bytes+=v.length;
  if(bytes>5000000)throw Error('任务列表过大，请在 ERP 中缩小时间范围后重试。');
  const no=r[nr].replace(/任务流程\s*$/,'').trim().toUpperCase();
  if(!no||seen.has(no))continue;
  seen.add(no);rows.push(r);
 }
 const list=parseERP({names:d.names,rows});
 if(status!=='全部')for(const item of list){
  const src=normalizeReview(item.status);
  if(src&&src!==status)throw Error('ERP 列表状态与所选页签不符，请等待加载完成后重试。');
  item.status=status;
 }
 const declared=counts[status];
 if(declared>0&&!list.length)throw Error('ERP 显示有任务，但本页没有读到明细。');
 if(!list.length&&declared!==0&&d.complete!==true)throw Error('暂时不能确认该状态是否为空。');
 if(declared!==undefined&&list.length>declared)throw Error('读取行数超过页签数量，请先刷新 ERP。');
 const complete=d.complete===true&&(declared===undefined||declared===list.length);
 if(complete)counts[status]=list.length;
 const warning=complete?'':String(d.warning||'仅取得部分明细，建议重新拉取。').slice(0,180);
 return {list,rows,names:d.names,counts,complete,warning,time:rkClock()};
}
function rkStore(status,value){
 const block=rkPrepare(status,value);
 if(bridge.openERP&&!block.complete)throw Error(block.warning||'读取未完成，已保留原有数据。');
 if(!rk.remote)rk.remote=true
 for(const key of rkKeys){
   const n=block.counts[key];
   if(n===undefined)continue;
   if(key!==status&&rk.sets.has(key)&&n!==rk.totals[key]){
     rk.sets.delete(key);delete rk.times[key];
     rk.failures[key]='ERP 数量已变化，请重新拉取该状态。';
   }
   rk.totals[key]=n;
 }
 if(block.counts[status]===undefined)delete rk.totals[status];
 rk.sets.set(status,block);rk.times[status]=block.time;
 if(block.warning)rk.failures[status]=block.warning;else delete rk.failures[status];
 return block;
}
function rkPairStatus(s){
 const line=$('#rk-guide-state');
 if(line)line.textContent=s;
}
function rkFinishLink(notify=true){
 clearInterval(rk.pulse);rk.pulse=null;
 clearTimeout(rk.timeout);clearTimeout(rk.delay);
 if(notify && !rk.port && (rk.pairing||rk.action==='expired') && bridge.erpCommand)bridge.erpCommand({kind:'stop'});
 if(rk.port){
  try{if(notify)rk.port.postMessage({kind:'stop'});rk.port.close()}catch{}
 }
 rk.port=null;rk.job=null;rk.connected=false;rk.direct=null;rk.pairing=null;rk.pairCode='';rk.popup=null;
 rk.retryMode=null;rk.loginStatus='';
}
function rkDisconnect(message='已断开连接'){
 rkFinishLink();rk.notice=message;rk.action='reconnect';
 rkPairStatus(message);rkPaint();
}
window.addEventListener('pagehide',rkFinishLink);
function rkStart(mode){
 if(rk.job||!rk.connected||!rk.port)return;
 if(rk.popup?.closed){rkDisconnect('ERP 窗口已关闭，请重新连接。');return}
 if(!rkKeys.includes(mode)&&mode!=='batch')return;
 rk.remote=true;
 if(mode!=='batch')rk.active=mode;
 const queue=mode==='batch'?rkKeys.slice():[mode];
 rk.job={queue,total:queue.length,completed:0,bad:[],mode};
 if(bridge.openERP && mode==='batch')rk.job.pendingBlocks=[];
 rk.notice='';rk.action='';rk.showHint=false;resetTaskSearch();
 rkNext();
}
function rkNext(){
 const job=rk.job;if(!job)return;
 if(!job.queue.length){
   clearTimeout(rk.timeout);rk.job=null;
   if(job.mode==='batch'&&job.completed){
     rk.active='全部';
     for(const k of rkKeys)if(!rk.sets.get(k)?.complete&&!job.bad.includes(k))job.bad.push(k);
   }
   if(job.bad.length){
    if(job.mode==='batch'){
     rk.notice=job.bad.length===6?'六项均未完整读取。'+(rk.failures[job.bad[0]]||'请检查任务页面。'):'未完整读取 '+job.bad.join('、')+'，点对应状态可重试。';
     rk.active=job.bad[0];
    }else rk.notice=job.status+' · '+rk.failures[job.status];
    rk.action='retry';
   }else{
    rk.notice=job.mode==='batch'?'六项已更新 · '+rkClock():job.status+'已更新 · '+rkClock();
    rk.action='ok';
   }
   rkPaint();return;
 }
 job.status=job.queue.shift();job.id=++rk.seq;job.stage=job.total-job.queue.length;job.pages=0;job.fetched=0;job.scrollTotal=0;
 const {id,status}=job;
 rkArmTimeout(id);rkPaint();
 try{rk.port.postMessage({kind:'read',id,status})}catch{rkDisconnect('连接中断，请重新连接。')}
}
function rkArmTimeout(id){
 clearTimeout(rk.timeout);
 rk.timeout=setTimeout(()=>{
   if(rk.job?.id!==id)return;
   rkDisconnect('ERP 长时间没有响应，保留上次读取结果。请重新连接。');
 },85000);
}
function rkTakeMessage(data){
 const job=rk.job;
 if(!job||data.id!==job.id||data.status!==job.status)return;
 if(job.cancelling){
   if(['cancelled','failed','result'].includes(data.kind)){
     clearTimeout(rk.timeout);rk.job=null;rk.notice='已停止拉取，已完成的结果保留。';rk.action='';rkPaint();
   }
   return;
 }
 if(data.kind==='progress'){
   job.pages=Math.max(0,parseInt(data.p?.pages)||0);job.fetched=Math.max(0,parseInt(data.p?.rows)||0);
   job.scrollTotal=data.p?.scroll===true && Number.isSafeInteger(data.p.total) && data.p.total>=job.fetched ? data.p.total : 0;
   rkArmTimeout(job.id);
   const line=$('#rk-progress');if(line)line.textContent=rkProgress();
   return;
 }
 if(!['failed','result'].includes(data.kind))return;
 clearTimeout(rk.timeout);
 if(job.pendingBlocks)return takeTaskBlock(job,data);
 const status=job.status;job.id=0;
 try{
   // 未登录或未选择个人任务时，只提示一次，避免连续六次访问错误页面。
   if(data.kind==='failed' && job.mode==='batch' && !job.completed &&
      /所有任务|仅查看自己|请登录|ERP 页面/.test(data.message)){
     job.queue.length=0;
     job.mode='blocked';
     rk.active=status;
   }
   if(data.kind==='failed')throw Error(String(data.message||'未找到任务列表。').slice(0,165));
   const block=rkStore(status,data.value);
   if(!block.complete)job.bad.push(status);
   job.completed++;
 }catch(e){
   rk.failures[status]=String(e.message||'读取失败').slice(0,180);
   job.bad.push(status);
 }
 if(job.queue.length){rk.delay=setTimeout(rkNext,320);rkPaint()}else rkNext();
}
function cancelRead(){
 const job=rk.job;if(!job||job.cancelling)return;
 clearTimeout(rk.delay);
 if(job.id){
   job.cancelling=true;
   rk.port?.postMessage({kind:'cancel',id:job.id,status:job.status});
   clearTimeout(rk.timeout);
   rk.timeout=setTimeout(()=>{if(rk.job===job)rkDisconnect('已停止拉取，请重新连接。')},7000);
 }else{rk.job=null;rk.notice='已停止拉取。'}
 rkPaint();
}
function rkProgress(){
 const j=rk.job;
 if(!j)return '';
 if(j.cancelling)return '正在停止拉取…';
 const label=(j.total>1?j.stage+' / '+j.total+' · ':'')+'正在拉取「'+j.status+'」';
 if(j.scrollTotal)return label+' · 滚动加载 '+j.fetched+' / '+j.scrollTotal+' 条';
 return label+(j.pages?' · 第 '+j.pages+' 页，已读 '+j.fetched+' 条':'…');
}

function rkPress(key){
 if(!rkKeys.includes(key)||rk.job)return;
 rk.active=key;
 resetTaskSearch();
 if(rk.connected){rkStart(key);return}
 if(rk.action==='expired'){rkPaint();return}
 if(rk.action==='snapshot'){rkPaint();return}
 if(!rk.remote&&taskSource==='未读取'){rkPaint();if(bridge.openDirect&&!rk.pairing)openDirectTasks();else rkGuide(key);return}
 if(rk.pairing)rk.pairing=key;
 rk.showHint=true;rk.action='connect';rk.notice='';rkPaint();
}
function rkLabel(){
 if(rk.direct)return '浏览器直连 · 仅查看自己';
 if(rk.remote)return rk.action==='snapshot'?'浏览器快照 · 仅查看自己':'锐酷 ERP · 仅查看自己';
 if(taskSource==='未读取')return '个人任务 · 等待读取';
 if(latestSaved)return '本机副本 · '+esc(storedTaskDate);
 return esc(taskSource)+'预览 · 共 '+taskRows.length+' 条';
}
function rkControls(){
 const offerDirect=bridge.openDirect&&!rk.connected&&!rk.job;
 const linkLabel=rk.action==='snapshot'?'本次导入':rk.connected?(!rk.direct&&bridge.openERP&&!rk.sets.size?'ERP 已打开':'已连接'):rk.pairing?'等待确认':'未连接';
 const sub=rk.connected||rk.pairing?'<button type="button" id="rk-disconnect" class="rk-connection" title="断开与 ERP 的连接">'+linkLabel+' · 断开</button>':'<span class="unlinked">'+linkLabel+'</span>';
 const localAction=rk.remote?!rk.sets.get(rk.active)?.rows.length:taskSource==='未读取'||taskSource==='已保存';
 return `<div class="task-top">
   <div class="task-source"><span class="satellite">${orbitGlyph('webdata')}</span><div><b>锐酷 ERP · 设计需求</b><p>${rkLabel()}${sub}</p></div></div>
   <div class="task-controls">${bridge.openERP&&!rk.job&&!rk.connected?'<button type="button" class="btn secondary" id="task-browser" title="导入旧版书签生成的任务文件">导入 JSON</button>':''}${bridge.openERP&&rk.connected&&!rk.direct?'<button class="btn secondary" id="rk-return" title="切换到锐酷 ERP 窗口">'+icon('open')+'查看 ERP</button>':''}<button type="button" id="task-import" class="btn secondary" ${rk.job?'disabled':''}>${icon(localAction?'upload':'sliders')}${localAction?'导入表格':rk.remote?'核对此类':'核对并导入统计'}</button>
   <button type="button" id="task-fetch" class="btn ${offerDirect?'secondary':'primary'}">${offerDirect?'':icon(rk.job?'close':'download')}${rk.job?'停止拉取':rk.connected?'拉取六项':rk.pairing?(bridge.openERP?'继续读取':'查看连接码'):offerDirect?'内置登录':'从 ERP 读取'}</button>
   ${offerDirect?'<button type="button" class="btn primary" id="task-direct">'+icon('open')+'直连浏览器</button>':''}</div>
  </div>
  <div class="erp-summary" role="group" aria-label="点击状态拉取对应任务" aria-busy="${!!rk.job}">${rkKeys.map((k,i)=>{
   const v=rkCount(k),selected=rk.active===k,ongoing=rk.job?.status===k;
   const state=ongoing?'reading':rk.remote&&rk.failures[k]?'warn':rk.remote&&rk.sets.get(k)?.complete?'done':'';
   const info=(rk.connected?'拉取':'查看并连接拉取')+k+(v==null?'，数量未知':'，'+v+' 项')+(rk.remote&&rk.times[k]?'，上次读取 '+rk.times[k]:'');
   return `<button type="button" class="rk-status ${state}" data-rk-status="${k}" aria-pressed="${selected}" aria-label="${esc(info)}" title="${esc(info)}" ${rk.job?'disabled':''}>
     <span>${k}</span><strong>${v??'—'}</strong><svg aria-hidden="true" class="rk-refresh icon" viewBox="0 0 24 24"><path d="M20 5v6h-6m6 0A8 8 0 1 0 17 18"/></svg>
   </button>`;
  }).join('')}</div>
  <div class="rk-bar" aria-live="polite">${rkHint()}</div>`;
}
function rkHint(){
 if(rk.job)return '<span class="rk-busy" id="rk-progress">'+esc(rkProgress())+'</span><button id="rk-stop">停止</button>';
 if(rk.action==='expired')return '<span class="rk-caution">'+esc(rk.notice)+'</span><button id="rk-relogin">重新登录'+icon('right')+'</button>';
 if(rk.pairing&&bridge.openERP)return '<span>'+esc(rk.loginStatus||'在 ERP 中选择「仅查看自己」并搜索，完成后开始拉取。')+'</span><button id="rk-connect">继续读取'+icon('right')+'</button>';
 if(rk.pairing)return '<span>等待 ERP 连接 · '+(rk.pairing==='batch'?'拉取六项':'拉取「'+rk.pairing+'」')+'</span><button id="rk-connect">查看连接码'+icon('right')+'</button>';
 if(rk.action==='connect'){
  const source=rk.remote?'上次读取':'本地';
  return '<span>当前显示'+source+'数据，连接后可拉取「'+rk.active+'」。</span><button id="rk-connect">'+(rk.pairing?(bridge.openERP?'继续读取':'查看连接码'):'连接并拉取')+icon('right')+'</button>';
 }
 if(rk.action==='snapshot')return '<span class="rk-success">'+esc(rk.notice)+'</span>';
 if(rk.notice)return '<span class="'+(rk.action==='ok'?'rk-success':'rk-caution')+'">'+esc(rk.notice)+'</span>'+(rk.action!=='ok'?'<button id="rk-connect">'+(rk.connected?'重试':'重新连接')+icon('right')+'</button>':'');
 if(rk.remote&&rk.connected)return '<span>点击状态可重新拉取，任务明细仅在本页暂存。</span>';
 if(taskSource==='未读取')return bridge.openDirect?'<span>浏览器已登录锐酷？点击「直连浏览器」即可读取个人任务。</span>':'<span>点选上方状态可单独拉取，点击「从 ERP 读取」可拉取六项。</span>';
 return '<span>按表格中的审核状态分类。缺少状态的任务仅显示在「全部」。</span>';
}
function rkImport(){
 if(!rk.remote)return openImport(false);
 const selected=rk.active, block=rk.sets.get(selected);
 if(!block?.rows.length)return openImport(false);
 const text=[block.names,...block.rows].map(r=>r.map(v=>'"'+v.replaceAll('"','""')+'"').join('\t')).join('\n');
 const prepare=()=>{
  if(modal.open)closeModal();
  switchTab('webdata');
  if(window.previewERP(text))$('#wd-filename').textContent='锐酷 ERP · '+selected+' · '+block.time;
 };
 if(!$('#wd-result').hidden||$('#wd-raw').value){
  openModal('替换当前导入预览？','<p class="hint">用「'+esc(rk.active)+'」的 '+block.rows.length+' 条记录替换上一次导入预览。已保存的需求统计不会改变。</p>',prepare,'核对本次任务');
 }else prepare();
}
function rkBind(){
 if($('#task-direct'))$('#task-direct').onclick=openDirectTasks;
 if(bridge.showDiagnostics){
  const diag=document.createElement('button');
  diag.type='button';diag.className='rk-connection';diag.textContent='诊断';
  diag.title='查看版本、窗口和登录状态';
  diag.onclick=()=>bridge.showDiagnostics();
  tasksHost.querySelector('.task-source p').append(diag);
 }
 tasksHost.querySelectorAll('[data-rk-status]').forEach(b=>b.onclick=()=>rkPress(b.dataset.rkStatus));
 $('#task-fetch').onclick=()=>{
   if(rk.job){cancelRead();return}
   if(rk.connected)rkStart('batch');
   else rkGuide(rk.pairing||'batch');
 };
 const relogin=tasksHost.querySelector('#rk-relogin');
 if(relogin)relogin.onclick=()=>restartLogin(rk.retryMode||'batch');
 if(!rk.direct && bridge.openERP && (rk.connected||rk.pairing) && !rk.job){
  const btn=document.createElement('button');
  btn.type='button'; btn.textContent='重新登录'; btn.className='rk-connection';
  btn.onclick=()=>restartLogin(rk.pairing||'batch');
  tasksHost.querySelector('.task-source p').append(btn);
 }
 if($('#rk-connect'))$('#rk-connect').onclick=()=>rk.connected?rkStart(rk.action==='batch-retry'?'batch':rk.active):bridge.openDirect&&!rk.pairing?openDirectTasks():rkGuide(rk.pairing||rk.active);
 if($('#rk-stop'))$('#rk-stop').onclick=cancelRead;
 if($('#rk-disconnect'))$('#rk-disconnect').onclick=()=>rkDisconnect('已断开，当前页面仍保留已读取的任务。');
 $('#task-import').onclick=rkImport;
 if($('#task-browser'))$('#task-browser').onclick=openBrowserTasks;
 if($('#rk-return'))$('#rk-return').onclick=showERPWindow;
}
function rkBottom(){
 if(!rk.remote){
   if(taskSource==='未读取')return '仅查看本人的任务，导入月度统计前需核对并确认。';
   return latestSaved?'本机副本仅供查看，不会改动需求统计。':'预览仅在本页暂存，导入统计前会再次确认。';
 }
 const block=rk.sets.get(rk.active);
 if(rk.action==='snapshot'&&block)return '浏览器快照 · '+block.rows.length+' 项 · 仅在本页暂存。';
 if(!block)return rk.job?'正在读取任务列表。':'尚未单独读取该状态，可点击上方数字拉取。';
 return '上次读取 '+block.time+' · '+block.rows.length+' 项'+(block.warning?' · '+esc(block.warning):' · '+(rk.connected?'仅在本页暂存':'已断开'))+'。';
}
function rkEmpty(){
 if(taskFilter||taskLevel||taskStage)return '没有匹配的需求。<button id="task-empty-reset">清空筛选</button>';
 const n=rkCount(rk.active);
 if(rk.job?.status===rk.active)return '正在读取「'+rk.active+'」…';
 if(!rk.remote&&taskSource==='未读取')return '<div class="erp-start"><div class="satellite">'+orbitGlyph('webdata')+'</div><strong>查看我的设计任务</strong><span>登录锐酷 ERP，选择「仅查看自己」后读取需求。</span><button id="rk-first" class="btn primary">'+(bridge.openDirect?'直连浏览器':'连接锐酷 ERP')+'</button></div>';
 if(!rk.remote)return n===0?'本地列表中此状态为 0 项。':'表格中没有对应的审核状态，请查看「全部」。';
 if(rk.failures[rk.active])return '这次未获得完整明细，请重新拉取。';
 if(n===0)return '上次读取「'+rk.active+'」为 0 项。';
 return '尚未读取「'+rk.active+'」的明细。';
}

function openImport(paste){
 switchTab('webdata');
 if(paste && !$('#wd-intro').hidden)$('#wd-paste').click();
 else if(paste && !$('#wd-result').hidden)toast('请先核对现有预览，清除后再粘贴下一批。');
}
function renderTaskList(){
 const visible=rkVisible();
 const levels=[...new Set(visible.map(r=>r.level).filter(Boolean))].sort();
 const states=[...new Set(visible.map(r=>r.state).filter(Boolean))];
 if(!levels.includes(taskLevel))taskLevel='';
 if(!states.includes(taskStage))taskStage='';
 tasksHost.innerHTML=`
  ${rkControls()}
  <div class="task-toolbar"><h2>${rk.active}<span id="tasks-count" class="count"></span></h2>
  <label class="search">${icon('search')}<input id="task-filter" aria-label="搜索任务" type="search" placeholder="编号、名称或需求发布人" value="${esc(taskFilter)}"></label>
  <select class="task-choose" id="task-level" aria-label="需求等级"><option value="">全部等级</option>${options(levels,taskLevel)}</select>
  <select class="task-choose" id="task-stage" aria-label="进展状态"><option value="">全部进展</option>${options(states,taskStage)}</select></div>
  <div class="task-sheet"><div class="task-x">
   <div class="task-grid task-label"><span>需求名称 / 编号</span><span class="task-rank">等级 / 优先级</span><span class="task-progress">进展状态</span><span>当前任务</span><span class="task-publisher">需求发布人</span><span class="task-due">交稿截止</span><span></span></div>
   <div id="task-lines"></div></div></div>
  <div class="task-bottom"><span>${rkBottom()}</span>
  ${rk.remote?'<button class="task-save" id="rk-show-local" '+(rk.job?'disabled':'')+'>查看本地</button>':latestSaved?'<button class="task-save" id="forget-tasks">移除本机副本</button>':taskSource==='本地'?'<button class="task-save" id="save-tasks">保留本机副本</button>':''}
  ${!rk.remote && rk.sets.size?'<button class="task-save" id="rk-show-erp">返回 ERP</button>':''}
  <div id="task-pages"></div></div>
 `;
 if($('#save-tasks'))$('#save-tasks').onclick=saveCurrentTasks;
 if($('#forget-tasks'))$('#forget-tasks').onclick=forgetTasks;
 const handler=()=>{taskFilter=$('#task-filter').value;taskStage=$('#task-stage').value;taskLevel=$('#task-level').value;taskPage=0;renderTaskRows()};
 $('#task-filter').oninput=handler;$('#task-level').onchange=handler;$('#task-stage').onchange=handler;
 rkBind();
 if($('#rk-show-local'))$('#rk-show-local').onclick=()=>{rkFromLocal();resetTaskSearch();rkPaint()};
 if($('#rk-show-erp'))$('#rk-show-erp').onclick=()=>{rk.remote=true;rk.notice='';rk.action='';rk.active=rk.sets.has('全部')?'全部':[...rk.sets.keys()][0];resetTaskSearch();rkPaint()};

 renderTaskRows();
}
function renderTaskRows(){
 const q=taskFilter.toLowerCase().trim();
 const all=rkVisible().filter(r=>(!taskLevel||taskLevel===r.level)&&(!taskStage||taskStage===r.state)&&(!q||[r.title,r.no,r.publisher,r.operator,r.kind].some(t=>String(t||'').toLowerCase().includes(q))));
 const full=rkCount(rk.active);
 $('#tasks-count').textContent=full==null&&!all.length?'—':full!=null&&all.length!==full?all.length+' / '+full:String(all.length);
 const host=$('#task-lines'),list=all.slice(taskPage*tPageSize,(taskPage+1)*tPageSize);
 host.innerHTML=list.map((r,i)=>`<button type="button" class="task-grid task-line" data-open-erp="${i}">
    <span class="task-main"><b>${erpDisplay(r.title||r.kind||r.no)}</b><small>${erpDisplay(r.no)}${r.level?'<span class="short-level"> · '+esc(r.level)+'</span>':''}</small></span>
    <span class="task-rank"><b class="task-lv" data-lv="${esc(r.level)}">${erpDisplay(r.level)}</b><small>${erpDisplay(r.priority)}</small></span>
    <span class="task-progress"><i class="task-state ${r.state==='进行中'?'rolling':''}">${erpDisplay(r.state)}</i></span>
    <span class="task-qty"><b>${erpDisplay(r.now)}</b><small>${r.sent==null||r.sent===''?'':('已提交 '+esc(r.sent))}</small></span>
    <span class="task-publisher${r.publisher?'':' unavailable'}" title="${esc(publisherLabel(r))}" aria-label="需求发布人 ${esc(publisherLabel(r))}">${esc(publisherLabel(r))}</span>
    <span class="task-due">${erpDisplay(r.due?.split(' ')[0])}</span>
    ${icon('right')}</button>`).join('')||'<div class="no-tasks">'+rkEmpty()+'</div>';
 host.onclick=e=>{if(e.target.closest('#rk-first')){if(bridge.openDirect)openDirectTasks();else rkGuide(rk.pairing||'batch');return}const row=e.target.closest('[data-open-erp]');if(row)openTaskDetail(list[+row.dataset.openErp]);else if(e.target.id==='task-empty-reset'){resetTaskSearch();renderTaskList()}};
 const pages=$('#task-pages'),pageCount=Math.ceil(all.length/tPageSize);
 pages.innerHTML=pageCount>1?`<button id="tprevious" ${taskPage===0?'disabled':''}>上一页</button>${taskPage+1} / ${pageCount}<button id="tnext" ${taskPage+1===pageCount?'disabled':''}>下一页</button>`:'';
 if(pageCount>1){$('#tprevious').onclick=()=>{taskPage--;renderTaskRows()};$('#tnext').onclick=()=>{taskPage++;renderTaskRows()}}
 $('.task-x').scrollTop=0;
}
document.addEventListener('paste',e=>{
 if(current!=='tasks'||rk.job||panelHost.hidden||e.target.closest?.('input,textarea')||modal.open&&!$('#task-bookmark'))return;
 const raw=e.clipboardData?.getData('text/plain')||'';
 if(!/(?:需求|任务)编号/.test(raw)||!raw.includes('\t')&&!e.clipboardData?.getData('text/html')?.includes('需求编号'))return;
 e.preventDefault();
 if(modal.open)closeModal();
 if(!$('#wd-result').hidden){switchTab('webdata');toast('请先核对或清除现有预览，再粘贴下一批。');return}
 openImport(true);
 const field=$('#wd-raw');
 field.value='';
 const paste=new ClipboardEvent('paste',{clipboardData:e.clipboardData,cancelable:true});
 if(field.dispatchEvent(paste))field.value=raw;
 $('#wd-apply').click();
 if(!$('#wd-result').hidden){switchTab('tasks');toast('已读取本页任务，核对后可导入统计')}
});
document.addEventListener('keydown',e=>{
 if(current==='tasks'&&!panelHost.hidden&&!modal.open&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='f'){e.preventDefault();$('#task-filter').select()}
});

