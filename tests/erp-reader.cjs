const {app,BrowserWindow,protocol}=require('electron'),fs=require('node:fs');
const os=require('node:os'),path=require('node:path');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'assistant-erp-test-'));
app.setPath('userData',profile);
app.setPath('sessionData',profile);
app.once('quit',()=>{try{ fs.rmSync(profile,{recursive:true,force:true,maxRetries:2}); }catch{}});
// data: 和模拟跳转使用的本地自定义协议均只加载下方测试数据。
const local='erp-test://fixture';
protocol.registerSchemesAsPrivileged([{scheme:'erp-test',privileges:{standard:true,secure:true}}]);
const source=fs.readFileSync(path.join(__dirname,'../renderer/erp-reader.js'),'utf8');
const assert=require('assert/strict');
const html=`<!doctype html><html><head><meta charset="utf-8"></head><body><div id="outer"><div id="mine" class="layui-form-radio layui-form-radioed"><span>仅查看自己</span></div><div id="team" class="layui-form-radio">查看小组</div>
<ul class="layui-tab-title"><li class="layui-this">待提交(3)</li><li>待审核(2)</li><li>审核失败(0)</li><li>审核通过(2)</li><li>已作废(0)</li><li>全部(4)</li></ul>
<div class="bootstrap-table">
<table><thead><tr><th></th><th>需求编号</th><th>任务类型</th><th>需求发布人</th><th>需求发布时间</th><th>进展状态</th><th>需求明细数</th><th id="st">审核状态</th><th>操作</th></tr></thead><tbody id="body"></tbody></table>
<ul class="pagination"><li class="active">1</li><li class="page-next"><a href="#">›</a></li></ul>
</div>
</div><script>
const tab=document.querySelector('.layui-tab-title'), next=document.querySelector('.page-next');
const pages=[[[1,2],[3]],[[10,11]],[[]],[[21,22]],[[]],[[31,32],[32,33],[34]]];
const body=document.getElementById('body');
let which=0,page=0;
function draw(){
 const rows=pages[which][page];
 document.querySelector('.pagination .active').textContent=String(page+1);
 next.classList.toggle('disabled',page===pages[which].length-1);
 body.innerHTML=rows.map(id=>'<tr><td></td><td>t'+id+' 任务流程</td><td>常规视频（条）</td><td>测试发布人甲</td><td>2025-01-01 00:00:00</td><td>进行中</td><td>当前任务数：10</td><td>'+(which===5?(id%2?'待提交':'审核通过'):tab.children[which].textContent.split('(')[0])+'</td><td><button onclick="window.written=true">提交</button></td></tr>').join('') ||'<tr><td colspan="9">没有找到匹配的记录</td></tr>';
}
draw();
tab.onclick=e=>{which=[...tab.children].indexOf(e.target); [...tab.children].forEach(el=>el.className=el===e.target?'layui-this':'');page=0;if(!window.ignore)setTimeout(draw,100)};
next.onclick=e=>{e.preventDefault();page++;setTimeout(draw,100)};
</script></body></html>`;
app.whenReady().then(async()=>{
 protocol.handle('erp-test',request=>new Response(new URL(request.url).pathname==='/login'?'<!doctype html><body></body>':html,
  {headers:{'content-type':'text/html;charset=utf-8'}}));
 let win=new BrowserWindow({width:1024,height:800,frame:false});
 const run=code=>win.webContents.executeJavaScript(code,true);
 const collect=code=>win.webContents.executeJavaScriptInIsolatedWorld(1004,[{code}],true);
 const check=async(status,action='',short='',route='')=>{
  await win.loadURL(route?local+route:'data:text/html;charset=utf-8,'+encodeURIComponent(html));
  if(action)await run('(async()=>{'+action+'})()');
  const reader=source.replace("'https://shopifymgr.doub8.com'",JSON.stringify(route?local:'null')).replace('13000',short||'13000');
  const result=await collect('(async()=>{const logs=[];try {const out=await ('+reader+')('+JSON.stringify(status)+',v=>logs.push(v),()=>document.body.hasAttribute("data-cancel"));return {out,logs}}catch(err){return {error:err.message,logs}}})()');
  assert.equal(await run('!!window.written'),false);
  console.log(status,result.error||[result.out.rows.map(x=>x[0]),result.out.warning],result.logs||'');
  return result;
 };
 const expired='ERP 登录已失效，请重新登录。';
 assert.equal((await check('待提交','','','/login?next=tasks')).error,expired);
 const redirected=await check('待提交',`
   const f=document.createElement('iframe');
   const ready=new Promise(done=>f.onload=()=>done());
   f.src='/tasks';
   document.body.replaceChildren(f);
   await ready;
   f.contentDocument.querySelector('.page-next').onclick=e=>{e.preventDefault();f.src='/login'};
 `,'2400','/home');
 assert.deepEqual(redirected,{error:expired,logs:[{pages:1,rows:2}]});
 const mid=await check('待提交',`
   next.onclick=e=>{
     e.preventDefault();
     setTimeout(()=>document.body.insertAdjacentHTML('beforeend','<div class="layui-layer-content">会话已过期</div>'),80);
   };
 `,'2400');
 assert.deepEqual(mid,{error:expired,logs:[{pages:1,rows:2}]});
 for (const [role,msg] of [['alert','登录超时'],['dialog','请 重新登录'],['status','登录失效'],['alertdialog','登录失败']]) {
   const failed=await check('待审核',`document.body.insertAdjacentHTML('beforeend','<div role="${role}">${msg}</div>')`);
   assert.deepEqual(failed,{error:msg==='登录失败'?'ERP 登录失败，请重新登录。':expired,logs:[]});
   assert.equal(await run('which'),0);
 }
 const unrelated=await check('待提交',`
   document.body.insertAdjacentHTML('beforeend','<div role="alert" hidden>登录失败</div><div class="alert">搜索失败</div><div>请重新登录</div>');
   body.rows[0].cells[2].innerHTML='<span role="status">登录超时</span>';
   body.rows[1].cells[2].textContent='登录失败';
   document.querySelector('#outer').setAttribute('role','dialog');
 `,'','/login-help');
 assert.equal(unrelated.out.complete,true);
 assert.equal(unrelated.out.rows[0][1],'登录超时');
 const blank=await check('已作废',"tab.children[0].className='';tab.children[2].className='layui-this';which=2; draw()");
 assert(blank.out.complete && !blank.out.rows.length);
 const reset=await check('待提交',"page=1;draw();const l=document.createElement('li');l.innerHTML='<a href=#>1</a>';l.onclick=e=>{e.preventDefault();page=0;draw()};next.parentNode.prepend(l)");
 assert(reset.out.complete && reset.out.rows.length===3);
 const t=await check('待提交');
 assert.equal(t.out.complete,true);assert.equal(t.out.rows.length,3);assert.equal(t.out.rows[0][2],'测试发布人甲');assert(!t.out.names.includes('操作'));
 const all=await check('全部');
 assert.equal(all.out.complete,true);assert.equal(all.out.rows.length,4);assert.equal(all.out.rows[0].at(-1),'待提交');assert.equal(all.out.rows[1].at(-1),'审核通过');
 assert.equal(all.out.counts['待审核'],2);
 const empty=await check('审核失败');
 assert.deepEqual(empty.out.rows,[]);assert(empty.out.complete);
 const n=await check('待审核',"document.getElementById('st').textContent='无关列'");
 assert.equal(n.out.rows[0].at(-1),'待审核');
 const no=await check('全部',"document.getElementById('st').textContent='无关列'");
 assert(!no.out.names.includes('审核状态'));
 const group=await check('已作废',"document.getElementById('team').classList.add('layui-form-radioed')");
 assert(group.error.includes('仅查看自己'));
 const noCount=await check('审核通过',"tab.children[3].textContent='审核通过'");
 assert.equal(noCount.out.complete,false);assert.equal(noCount.out.counts['审核通过'],undefined);
 const cancel=await check('待提交','document.body.setAttribute("data-cancel","1")');
 assert(cancel.error.includes('已取消'));
 const stale=await check('待审核','window.ignore=true','1600');
 assert(stale.error.includes('无法确认'));
 const notFirst=await check('待提交','page=1; draw()');
 assert(!notFirst.out.complete && notFirst.out.warning.includes('第一页'));
 const partial=await check('待提交','pages[0].pop();draw()');
 assert(!partial.out.complete && partial.out.rows.length===2);
 const redraw=await check('全部', `
  pages[5]=[[1,2],[31,32]];
  document.getElementById('st').textContent='其他列';
  document.querySelectorAll('tbody td:nth-child(8)').forEach(t=>t.textContent='待提交');
 `);
 assert(redraw.out.complete && redraw.out.rows.length===4);
 const refreshed=await check('待提交', `
  const toolbar=document.createElement('div');
  toolbar.className='fixed-table-toolbar';
  toolbar.innerHTML='<button name="refresh" type="button" title="刷新"></button>';
  document.querySelector('.bootstrap-table').prepend(toolbar);
  toolbar.firstChild.onclick=()=>{pages[0][0]=[101,102]; setTimeout(draw,100)};
 `);
 assert.equal(refreshed.out.rows[0][0],'t101');
 const framed=await check('待审核', `
   const f=document.createElement('iframe');
   f.srcdoc='<!doctype html><body>'+document.body.innerHTML;
   const ready=new Promise(done=>f.onload=()=>done());
   document.body.replaceChildren(f);
   await ready;
 `);
 assert.equal(framed.out.rows[0][0],'t10');
 assert.equal(framed.out.rows[0][2],'测试发布人甲');
 const delayed=await check('待审核',`
   const header=document.querySelector('thead'), mount=document.querySelector('table');
   header.rows[0].cells[6].textContent+='\uE607';
   header.remove();
   tab.hidden=true;
   setTimeout(()=>tab.hidden=false,220);
   setTimeout(()=>mount.prepend(header),500);
 `);
 assert(delayed.out.complete && delayed.out.names.includes('需求明细数'));
 const aborted=await check('待提交',`
   tab.hidden=true;
   setTimeout(()=>document.body.setAttribute("data-cancel","1"),200);
 `);
 assert(aborted.error.includes('已取消'));
 const unsafe=await check('待提交',`
   next.firstChild.setAttribute('href','/edit');
 `);
 assert(!unsafe.out.complete && unsafe.out.warning.includes('安全'));
 const duplicate=await check('待提交',`
   const table=document.querySelector('table');
   table.after(table.cloneNode(true));
 `);
 assert(duplicate.error.includes('多个可见'));
 const unexpected=await check('提交');
 assert(unexpected.error.includes('有效状态'));
 console.log('ALL PASS');
 app.exit(0);
}).catch(e=>{console.error(e);app.exit(1)});
