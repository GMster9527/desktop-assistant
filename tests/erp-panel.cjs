// Exercise the packaged preload and renderer. The fake IPC endpoint never opens an ERP site.
const { app, BrowserWindow, ipcMain } = require('electron');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { setTimeout: wait } = require('node:timers/promises');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'erp-panel-'));
app.setPath('userData',dir);
app.setPath('sessionData',dir);
app.commandLine.appendSwitch('host-resolver-rules','MAP * ~NOTFOUND');
app.once('quit',()=>{try { fs.rmSync(dir,{recursive:true,force:true}); } catch {} });
const root = path.resolve(__dirname, '..');
const keys = ['待提交','待审核','审核失败','审核通过','已作废','全部'];
const counts = Object.fromEntries(keys.map((k,i)=>[k,[1,1,0,1,1,4][i]]));
const names = ['需求编号','需求名称','需求发布人','任务类型','需求发布时间','需求明细数','审核状态','进展状态'];
const rows = keys.slice(0,5).filter(k=>counts[k]).map((k,i)=>
  ['TASK0'+i,'方案'+i,'发布人'+k,'常规视频（条）','2026-12-25','当前任务数：8',k,'进行中']);
const requests = [];
let slow = false, fail = false, partial = false, diagnostics = 0;
ipcMain.on('show-diagnostics',()=>diagnostics++);
const opens = [];
ipcMain.handle('erp-open',(_,fresh)=>opens.push(fresh) === 1 ?
  {ok:false, message:'无法解析锐酷域名（ERR_NAME_NOT_RESOLVED）'} : {ok:true});
ipcMain.handle('baidu-status',()=>({configured:false}));
ipcMain.on('erp-command',(event, {kind,id,status})=>{
  const send = (k,params={})=>event.sender.send('erp-event',{id,status,kind:k,...params});
  if (kind==='stop') return send('bye');
  if (kind==='cancel') return send('cancelled');
  if (kind!=='read') return;
  requests.push(status);
  send('progress',{p:{pages:1,rows:1}});
  if (fail) return send('failed',{message:'读取超时'});
  const value={names,rows:rows.filter(r=>status==='全部'||r[6]===status),counts,complete:true};
  if(partial && status==='全部') {
    value.rows=value.rows.slice(0,1);
    value.complete=false;
    value.warning='页码异常，未能读全。';
  }
  setTimeout(()=>send('result',{value}),slow?800:35);
});
async function test(){
 const win=new BrowserWindow({width:1166,height:802,frame:false,webPreferences:{sandbox:true,contextIsolation:true,preload:path.join(root,'preload.js')}});
 const c=win.webContents,errors=[];
 c.on('console-message',(_,level,msg)=>{if(level>=3)errors.push(msg)});
 const ev=code=>c.executeJavaScript(code,true), hit=sel=>ev('document.querySelector('+JSON.stringify(sel)+').click()');
 const until=async code=>{
   for (let i=0;i<100;i++) {
     if(await ev(code))return;
     await wait(65);
   }
   throw Error(code+'\n'+errors.join('\n'));
 };
 await win.loadFile(path.join(root,'renderer/index.html'));
 await ev('applyMode("panel")');
 await until('$("#rk-first") && !$("#tasks").hidden');
 assert.equal(await ev('rkCount("全部")'),null);
 await hit('#task-fetch');
 await until('!$("#rk-fallback").hidden && $("#rk-guide-state").innerText.includes("ERR_NAME_NOT_RESOLVED")');
 assert.equal(await ev('$("#rk-read-now").disabled && $("#rk-read-now").hidden'),true);
 assert.equal(requests.length,0);
 await hit('#rk-open-erp');
 await until('!$("#rk-read-now").disabled');
 assert.equal(await ev('$("#rk-fallback").hidden && !$("#rk-read-now").hidden'),true);
 await hit('#rk-login-info');
 c.send('erp-event',{kind:'login-phase',message:'HTTP 200 · 测试业务码 501'});
 await until('$("#rk-guide-state").innerText.includes("业务码 501")');
 assert.equal(diagnostics,1);
 await hit('#rk-link #rk-relogin');
 await until('!$("#rk-read-now").disabled && $("#rk-guide-state").innerText.includes("全新登录窗口")');
 assert.deepEqual(opens,[false,false,true]);
 await hit('#rk-read-now');
 await until('!rk.job && rk.sets.size===6 && rkVisible().length===4');
 assert.deepEqual(requests,keys);
 await ev('window.originalSets=rk.sets');
 partial=true;
 await hit('#task-fetch');
 await until('!rk.job && rk.notice.includes("页码异常")');
 assert.equal(await ev('rk.sets===originalSets && rkVisible().length===4'),true);
 partial=false;
 await hit('#rk-connect');
 await until('!rk.job && rk.sets!==originalSets && rkVisible().length===4');
 assert.deepEqual(requests.slice(6),[...keys,...keys]);
 for(const k of keys){
   await hit('[data-rk-status="'+k+'"]');
   await until('!rk.job && rk.active==='+JSON.stringify(k));
   assert.equal(requests.at(-1),k);
   assert.equal(await ev('rkVisible().length'),counts[k]);
 }
 assert.equal(await ev('readData("stats.rows").length'),0);
 await hit('[data-rk-status="待提交"]');
 await until('!rk.job && rkVisible()[0].publisher==="发布人待提交"');
 fail=true;
 await hit('[data-rk-status="待提交"]');
 await until('!rk.job && rk.notice.includes("超时") && rkVisible().length===1');
 fail=false;slow=true;
 await hit('[data-rk-status="审核通过"]');
 await until('!!rk.job && !!$("#rk-stop")');
 await hit('#rk-stop');
 await until('!rk.job && rk.notice.includes("停止")');
 slow=false;
 await hit('[data-rk-status="待审核"]');
 await wait(980);
 await until('!rk.job && rkVisible()[0].publisher==="发布人待审核"');
 await hit('#task-import');
 await until('current==="webdata" && $("#wd-tally").innerText.includes("可导入 1 条")');
 assert.equal(await ev('readData("stats.rows").length'),0);
 await hit('#back-tasks');
 slow=true;
 const before=requests.length;
 await hit('#task-fetch');
 await until('!!rk.job && !!$("#rk-stop")');
 for(let i=0;i<30 && requests.length===before;i++) await wait(10);
 assert.equal(requests.length,before+1);
 c.send('erp-event',{kind:'expired',reason:'http-401'});
 await until('!rk.job && rk.action==="expired" && !!$("#rk-relogin")');
 assert.equal(await ev('rk.notice.includes("401") && rk.sets.size===6 && !rk.connected'),true);
 await wait(860);
 assert.equal(requests.length,before+1);
 slow=false;
 await hit('#rk-relogin');
 await until('!!$("#rk-read-now") && !$("#rk-read-now").disabled');
 assert.equal(opens.at(-1),true);
 await hit('#rk-read-now');
 await until('!rk.job && rk.connected && rkVisible().length===4');
 assert.deepEqual(requests.slice(before+1),keys);
 await hit('#rk-disconnect');
 await until('!rk.connected && rk.sets.size===6');
 await hit('#task-browser');
 const loadSnapshot = js=>ev(`(async()=>{
   const upload = new DataTransfer();
   const blocks=keysForTest.map(k=>({status:k,value:{names:${JSON.stringify(names)},rows:${JSON.stringify(rows)}.filter(r=>k==='全部'||r[6]===k),counts:${JSON.stringify(counts)},complete:true}}));
   ${js}
   upload.items.add(new File([JSON.stringify({format:'blackhole-ruiku-v1',blocks})],'local.json'));
   const picker=$('#rk-browser-json');
   picker.files=upload.files;
   await picker.onchange();
 })()`);
 await ev('window.keysForTest='+JSON.stringify(keys));
 await loadSnapshot('blocks.pop()');
 assert.equal(await ev('rk.sets.size===6 && !!$("#rk-browser-guide")'),true);
 await loadSnapshot('blocks[0].value.counts["全部"]=2');
 assert.equal(await ev('!!$("#rk-browser-guide")'),true);
 await loadSnapshot('');
 assert.equal(await ev('rkVisible().length===4 && rk.action==="snapshot" && !$("#rk-browser-guide")'),true);
 for(const k of keys){
   await hit('[data-rk-status="'+k+'"]');
   assert.equal(await ev('rkVisible().length'),counts[k]);
   assert.equal(await ev('rk.action'), 'snapshot');
 }
 assert.equal(await ev('rkVisible()[0].publisher'), '发布人待提交');
 assert.equal(await ev('readData("stats.rows").length'),0);
 assert.deepEqual(errors,[]);
 console.log('PASS 六项批量与单项、发布人、失败保留、迟到数据、会话过期与重新登录、核对、断开');
}
app.whenReady().then(test).then(()=>app.exit(0),e=>{console.error(e);app.exit(1)});
