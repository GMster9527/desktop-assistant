'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const vm=require('node:vm');
const {once}=require('node:events');
const {setTimeout:pause}=require('node:timers/promises');
const {directLink,makeDirectGuide}=require('../erp-direct');
const origin='https://shopifymgr.doub8.com';
const read={id:1,status:'待提交',kind:'read'};

async function setup(t,options={}) {
  const events=[];
  const server=directLink(e=>events.push(e),{port:0,...options});
  t.after(()=>server.end());
  const {session,port,ok}=await server.open();
  assert.equal(ok,true);
  let token;
  function request(route,body={},headers={},method='POST'){
    return new Promise((resolve,reject)=>{
      const req=http.request({method,hostname:'127.0.0.1',port,path:route,agent:false,timeout:3000,
        headers:{Origin:origin,'Content-Type':'application/json',...(token?{'X-Blackhole-Session':token}:{}),...headers}},res=>{
        let data='';
        res.setEncoding('utf8');
        res.on('data',chunk=>{data+=chunk;});
        res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,data:data?JSON.parse(data):{}}));
      });
      req.on('timeout',()=>req.destroy(Error('timeout')));
      req.on('error',reject);
      req.end(method==='OPTIONS'?'':JSON.stringify(body));
    });
  }
  async function pair() {
    const {data}=await request('/pair',{version:2,reader:3});
    assert.match(data.token,/^[a-f\d]{64}$/);
    assert.match(data.code,/^\d{6}$/);
    assert.deepEqual(events.pop(),{kind:'pair',code:data.code,session});
    token=data.token;
  }
  return {events,request,pair,server,command:msg=>server.command({session,...msg})};
}

test('直连书签有独立名称，普通网站和登录页不发起连接',async()=>{
  const html=makeDirectGuide();
  assert.ok(html.includes('黑洞助理 · 直连')&&!html.includes('%%ACTION%%'));
  const src=decodeURIComponent(html.match(/href="javascript:([^"]+)"/)[1]);
  for(const location of [{origin:'https://example.org',pathname:'/tasks'},{origin,pathname:'/login'}]){
    const window={};window.top=window;
    let warnings=0;
    await vm.runInNewContext(src,{location,window,document:{body:{}},alert:()=>++warnings});
    assert.equal(warnings,1);
  }
});

test('本机服务限制来源、Host、端点、连接数量和口令，授权前不能发回内容',async t=>{
  const h=await setup(t),pair={version:2,reader:3};
  assert.equal((await h.server.open()).reason,'busy');
  const cors=await h.request('/pair',{}, {'Access-Control-Request-Method':'POST'},'OPTIONS');
  assert.equal(cors.status,204);
  assert.equal(cors.headers['access-control-allow-origin'],origin);
  assert.equal(cors.headers['access-control-allow-credentials'],undefined);
  for(const headers of [{Origin:origin+'.invalid'},{Origin:'null'},{Host:'localhost'},{Origin:'http://shopifymgr.doub8.com'}]) {
    const result=await h.request('/pair',pair,headers);
    assert.equal(result.status,403);
    assert.equal(result.headers['access-control-allow-origin'],undefined);
  }
  assert.equal((await h.request('/pair?q=1',pair)).status,403);
  assert.equal((await h.request('/pair',{version:2})).status,409);
  assert.equal(h.events.pop().kind,'outdated');
  assert.equal((await h.request('/pair',{version:1})).status,409);
  assert.equal(h.events.pop().kind,'outdated');
  assert.equal((await h.request('/pair',pair,{'Content-Type':'text/plain'})).status,415);
  assert.equal((await h.request('/pair',{version:2,reader:3,extra:'x'.repeat(600)})).status,400);
  assert.equal((await h.request('/poll')).status,403);
  await h.pair();
  assert.equal((await h.request('/pair',pair)).status,409);
  assert.equal((await h.request('/leave',{}, {'X-BlackHole-Session':'wrong'})).status,403);
  h.command(read);
  h.command({kind:'approve',session:'old'});
  assert.equal((await h.request('/event',read)).status,403);
  assert.equal(h.events.length,0);
});

test('确认后依次传回进度和任务，拒绝重复结果、未知列和错误计数',async t=>{
  const h=await setup(t);
  await h.pair();h.command({kind:'approve'});
  const valid={names:['需求编号','任务类型','需求发布人'],rows:[['A','视频','模拟甲']],counts:{待提交:1},complete:true};
  const inputs=[valid,{...valid,names:['需求编号','任务类型','未知列']},
    {...valid,counts:{待提交:2}},{...valid,rows:[valid.rows[0],valid.rows[0]],counts:{待提交:2}}];
  for(const [i,value] of inputs.entries()){
    const cmd={...read,id:i+1}, pending=h.request('/poll');
    h.command(cmd);
    assert.deepEqual((await pending).data,cmd);
    const p=i===0?{pages:1,rows:50,scroll:true,total:105}:{pages:1,rows:1};
    await h.request('/event',{...cmd,kind:'progress',p});
    assert.deepEqual(h.events.pop().p,p);
    const result={...cmd,kind:'result',value};
    await h.request('/event',result);
    const delivered=h.events.pop();
    assert.equal(delivered.kind,i===0?'result':'failed');
    if(!i)assert.deepEqual(delivered.value.rows,valid.rows);
    else assert.ok(!delivered.value);
    assert.equal((await h.request('/event',result)).data.stale,true);
    assert.equal(h.events.length,0);
  }
});

test('停止与返回竞态、过期断开和端口释放',async t=>{
  const h=await setup(t);await h.pair();h.command({kind:'approve'});
  h.command(read);
  assert.deepEqual((await h.request('/poll')).data,read);
  const cancel={...read,kind:'cancel'};
  h.command(cancel);
  assert.deepEqual((await h.request('/poll')).data,cancel);
  await h.request('/event',{...read,kind:'result'});
  assert.equal(h.events.pop().kind,'cancelled');
  const next={...read,id:2};
  h.command(next);
  assert.deepEqual((await h.request('/poll')).data,next);
  await h.request('/event',{...next,kind:'expired'});
  assert.equal(h.events.pop().reason,'expired');
  await assert.rejects(h.request('/poll'));
});

test('无人连接会超时关闭，端口占用时不向其他地址连接',async t=>{
  const h=await setup(t,{pairMs:30});
  await pause(70);
  assert.equal(h.events.pop().reason,'timeout');
  await assert.rejects(h.request('/pair',{version:2,reader:3}));
  const busy=http.createServer();
  busy.listen(0,'127.0.0.1');
  await once(busy,'listening');
  t.after(()=>busy.close());
  const link=directLink(()=>{},{port:busy.address().port});
  t.after(()=>link.end());
  assert.deepEqual(await link.open(),{ok:false,reason:'busy'});
});

test('页面退出用临时令牌断开，普通跨站表单不能关闭连接',async t=>{
  const h=await setup(t);
  const {data}=await h.request('/pair',{version:2,reader:3});
  const type={'Content-Type':'text/plain'};
  assert.equal((await h.request('/leave',{token:'invalid'},type)).status,403);
  assert.equal((await h.request('/leave',{token:data.token},{...type,Origin:'https://example.org'})).status,403);
  assert.equal((await h.request('/leave',{token:data.token},type)).status,200);
  assert.equal(h.events.at(-1).reason,'offline');
  await assert.rejects(h.request('/poll'));
});
