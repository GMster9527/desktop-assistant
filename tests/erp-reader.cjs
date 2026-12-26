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
// 本地模拟 Bootstrap Table 的可见结构。先更新分页，再异步替换表格行。
function bootstrap(mode, start=1, total=105) {
 const wrap=document.querySelector('.bootstrap-table'), table=body.closest('table');
 const totals=[8,12,0,601,105,total], last=Math.ceil(total/50);
 const labels=['待提交','待审核','审核失败','审核通过','已作废','全部'];
 [...tab.children].forEach((item,i)=>{
   item.textContent=labels[i]+'('+totals[i]+')';
   item.className=i===5?'layui-this':'';
 });
 wrap.innerHTML='<div class="fixed-table-container"><div class="fixed-table-body"></div></div>';
 wrap.querySelector('.fixed-table-body').append(table);
 const footer=document.createElement('div');
 footer.className='fixed-table-pagination';
 if(mode==='outside') wrap.after(footer);
 else if(mode==='container') {
   wrap.className='';
   wrap.firstChild.append(footer);
 } else wrap.append(footer);
 const bars=[footer];
 if(mode==='double') {
   const top=footer.cloneNode();
   wrap.prepend(top);
   bars.push(top);
 }
 window.visits=[];
 function paint(p) {
   const from=(p-1)*50+1,to=Math.min(total,p*50);
   const link=(cls,label,dest)=>'<li class="page-item '+cls+'"><a class="page-link" href="'+
     (p%2?'javascript:;':'javascript:void(0)')+'" data-go="'+dest+'">'+label+'</a></li>';
   const nav=[];
   if(mode!=='numbers') nav.push(link('page-first','首页',1));
   nav.push(link('page-pre'+(p===1?' disabled':''),'‹',p-1));
   for(let n=1;n<=last;n++) {
     if(Math.abs(n-p)>1 && (mode==='numbers'||n!==last)) continue;
     nav.push(link('page-number'+(n===p && mode!=='range'?' active':''),n,n));
   }
   if(mode!=='numbers') nav.push(link('page-next','<i>›</i>',p===last?1:p+1));
   nav.push(link('page-last','»',last));
   for(const bar of bars) {
     bar.innerHTML='<div class="pagination-detail"><span class="pagination-info">显示第 '+from+' 到第 '+to+
       ' 条记录，总共 '+total+' 条记录</span><span class="page-list"><button onclick="window.written=true">每页 50 条</button>'+
       '<ul><li class="active">50</li><li><button onclick="window.written=true">2</button></li></ul></span></div>'+
       '<div class="pull-right pagination"><ul class="pagination">'+nav.join('')+'</ul></div>';
     if (mode==='container' && p===2) {
       const links=bar.querySelector('.pagination');
       links.hidden=true;
       setTimeout(()=>links.hidden=false,1500);
     }
   }
   const rows=Array.from({length:to-from+1},(_,i)=>'<tr><td></td><td>p'+(i+from)+
     '</td><td>视频</td><td>甲</td><td></td><td></td><td></td><td>待提交</td>'+
     '<td><button class="page-next" onclick="window.written=true">提交</button></td></tr>');
   const redraw=()=>{body.innerHTML=rows.join('')};
   if(!window.visits.length) redraw();
   else setTimeout(redraw,p===2?650:55);
 }
 for(const bar of bars)bar.onclick=e=>{
   e.preventDefault();
   const a=e.target.closest('a[data-go]');
   if(!a) return;
   const n=Number(a.dataset.go);
   window.visits.push(n);
   paint(n);
 };
 paint(start);
}
// 没有分页栏。内层容器触底后追加行，同源 iframe 中的文档触底后整批替换。
async function scrollTable(mode) {
 const framed=mode==='replace';
 let doc=document;
 if(framed) {
   const f=document.createElement('iframe');
   const ready=new Promise(done=>f.onload=()=>done());
   f.src='/tasks';
   document.body.replaceChildren(f);
   await ready;
   doc=f.contentDocument;
 }
 const tabs=doc.querySelector('.layui-tab-title').children, rows=doc.querySelector('tbody');
 tabs[0].className='';
 tabs[4].className='layui-this';
 tabs[4].textContent='已作废(105)';
 doc.querySelector('.pagination').remove();
 doc.addEventListener('click',()=>window.written=true,true);
 const box=framed?doc.scrollingElement:doc.createElement('div');
 if(!framed) {
   const table=rows.closest('table');
   box.className='fixed-table-body';
   box.style.cssText='height:220px;overflow:auto';
   table.before(box);
   box.append(table);
 }
 const sample=rows.rows[0].cloneNode(true);
 sample.cells[7].textContent='已作废';
 rows.replaceChildren();
 function show(from,to) {
   if(framed) rows.replaceChildren();
   for(let n=from;n<=to;n++) {
     const row=sample.cloneNode(true);
     row.cells[1].textContent='s'+n+' 任务流程';
     rows.append(row);
   }
 }
 // 模拟上次停在列表中段，再次读取时须先回到顶部。
 let last=framed?99:50, loading=false;
 show(framed?50:1,last);
 if(framed) box.scrollTop=200;
 (framed?doc.defaultView:box).addEventListener('scroll',()=>{
   if(loading || last===105) return;
   if(framed && box.scrollTop===0) {
     last=50;
     show(1,last);
     return;
   }
   if(box.scrollTop+box.clientHeight<box.scrollHeight-1) return;
   loading=true;
   if(mode==='cancel') return document.body.setAttribute('data-cancel','1');
   if(mode==='team') return doc.querySelector('#team').classList.add('layui-form-radioed');
   if(mode==='repeat') return show(1,50);
   setTimeout(()=>{
     const first=framed?last:last+1; // 替换时保留上一批最后一条。
     last=Math.min(105,first+49);
     show(first,last);
     if(framed) box.scrollTop=40;
     loading=false;
   },framed?100:1100);
 });
}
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
  console.log(status,result.error||[result.out.rows.length,result.out.warning],result.logs||'');
  return result;
 };
 const fixture=(...args)=>'('+bootstrap+')(...'+JSON.stringify(args)+')';
 const scroll=mode=>check('已作废','await ('+scrollTable+')('+JSON.stringify(mode)+')','','/home');
 for(const mode of ['append','replace']) {
   const r=await scroll(mode);
   assert.equal(r.out.complete,true,mode+' '+r.out.warning);
   assert.deepEqual(r.out.rows.map(row=>row[0]),Array.from({length:105},(_,i)=>'s'+(i+1)));
   assert.deepEqual(r.logs.map(({pages,rows})=>({pages,rows})),[
     {pages:1,rows:50},{pages:2,rows:mode==='append'?100:99},{pages:3,rows:105}
   ]);
 }
 const repeated=await scroll('repeat');
 assert.equal(await run('body.rows.length'),100);
 assert.deepEqual(repeated.logs.map(v=>v.rows),[50]);
 assert(!repeated.out.complete && repeated.out.rows.length===50 && repeated.out.warning.includes('105'));
 assert.equal((await scroll('cancel')).error,'读取已取消。');
 assert.match((await scroll('team')).error,/仅查看自己/);
 const full=await check('全部',fixture('outside',1,726));
 assert.equal(full.out.complete,true,full.out.warning);
 assert.deepEqual(full.out.counts,{'待提交':8,'待审核':12,'审核失败':0,'审核通过':601,'已作废':105,'全部':726});
 assert.deepEqual(full.out.rows.map(r=>r[0]),Array.from({length:726},(_,i)=>'p'+(i+1)));
 assert.deepEqual(full.logs,Array.from({length:15},(_,i)=>({pages:i+1,rows:Math.min(726,(i+1)*50)})));
 assert.deepEqual(await run('window.visits'),Array.from({length:14},(_,i)=>i+2));
 for(const [mode,start,expected] of [
   ['container',1,[2,3]],['double',3,[1,2,3]],['range',2,[1,2,3]],['numbers',3,[2,1,2,3]]
 ]) {
   const r=await check('全部',fixture(mode,start));
   assert.equal(r.out.complete,true,mode+' '+r.out.warning);
   assert.deepEqual(r.out.rows.map(row=>row[0]),Array.from({length:105},(_,i)=>'p'+(i+1)));
   assert.deepEqual(await run('window.visits'),expected);
 }
 for (const symbol of ['›','»','››']) {
   const arrows=await check('待提交',`
     document.querySelector('.pagination .active').hidden=true;
     next.className='';
     next.firstChild.textContent='${symbol}';
     next.before(Object.assign(document.createElement('button'),{textContent:'‹',onclick:()=>window.written=true}));
     next.after(Object.assign(document.createElement('button'),{textContent:'»',title:'末页',onclick:()=>window.written=true}));
   `);
   assert.equal(arrows.out.complete,true);
   assert.deepEqual(arrows.logs,[{pages:1,rows:2},{pages:2,rows:3}]);
 }
 for (const [nav,control] of [['el-pagination','btn-next'],['layui-laypage','layui-laypage-next'],['ant-pagination','ant-pagination-next']]) {
   const other=await check('待提交',`
     const bar=next.parentElement;
     bar.className='${nav}';
     next.className='${control}';
     next.innerHTML='<button type="button"><i></i></button>';
     next.onclick=()=>{
       bar.querySelector('.active').textContent='2';
       body.deleteRow(1);
       body.rows[0].cells[1].textContent='t3';
     };
   `);
   assert.equal(other.out.complete,true,nav);
 }
 const numeric=await check('待提交',`
   next.classList.add('disabled');
   next.before(Object.assign(document.createElement('button'),{textContent:'2',onclick:next.onclick}));
   next.onclick=()=>window.written=true;
 `);
 assert.equal(numeric.out.complete,true);
 const conflict=await check('全部',fixture('double')+`;
   document.querySelector('.fixed-table-pagination .page-number.active a').textContent='2';
 `);
 assert(!conflict.out.complete && conflict.out.warning.includes('不一致'));
 assert.deepEqual(await run('window.visits'),[]);
 const foreign=await check('全部',fixture('outside')+`;
   document.querySelector('.fixed-table-pagination').after(document.createElement('table'));
 `);
 assert(!foreign.out.complete && foreign.out.warning.includes('未找到'));
 assert.deepEqual(await run('window.visits'),[]);
 const stop=await check('待提交',`
   next.onclick=e=>{e.preventDefault();setTimeout(()=>document.body.setAttribute('data-cancel','1'),80)};
 `);
 assert.deepEqual(stop,{error:'读取已取消。',logs:[{pages:1,rows:2}]});
 for(const change of [
   "document.querySelector('.pagination .active').textContent='2'",
   "page=1; draw(); document.querySelector('.pagination .active').textContent='3'"
 ]) {
   const stuck=await check('待提交','next.onclick=e=>{e.preventDefault();'+change+'}','1800');
   assert(!stuck.out.complete && stuck.out.warning.includes('第 2 页'));
   assert.deepEqual(stuck.logs,[{pages:1,rows:2}]);
 }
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
