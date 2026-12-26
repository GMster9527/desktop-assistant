'use strict';

// 离线 Electron 集成测试。所有请求由此分区的内存页面处理，绝不连接真实账号。
const { app, BrowserWindow, session } = require('electron');
const { registerERP, loginURL } = require('../erp-window');
const { EventEmitter } = require('node:events');
const { setTimeout: wait } = require('node:timers/promises');
const assert = require('node:assert/strict');
const os = require('node:os'), path = require('node:path'), fs = require('node:fs');
const dir = fs.mkdtempSync(path.join(os.tmpdir(),'bh-login-test-'));
app.setPath('userData',dir);
app.setPath('sessionData',dir);
app.commandLine.appendSwitch('host-resolver-rules','MAP * ~NOTFOUND');
app.on('window-all-closed',()=>{});
app.once('quit',()=>{try { fs.rmSync(dir,{recursive:true,force:true}); } catch {} });
const html = `<!doctype html><meta charset="UTF-8"><div class="layui-layer-content">正在验证登录</div>
<script>
  const handlers = {};
  window.jQuery = () => ({on(names,handler) {
    for(const name of names.split(' ')) handlers[name.split('.')[0]]=handler;
  }});
  async function go() {
    const xhr={}, settings={url:'/login?tag=never-copy',type:'POST'};
    const fire=(type,value)=>handlers[type]?.({type},xhr,settings,value);
    fire('ajaxSend');
    const response = await fetch(settings.url,{method:'POST'});
    try { fire('ajaxSuccess',await response.json()); }
    catch { fire('ajaxError'); }
  }
</script>`;
async function main(){
  const events=[], messages=[];
  let win, answer, visits=0, posts=0, onStart, onFinish, release;
  const homes=[];
  const ipcMain=new EventEmitter();
  ipcMain.handle=(key,fn)=>{ipcMain[key]=fn;};
  ipcMain.removeHandler=key=>{delete ipcMain[key];};
  const sender={mainFrame:{},isDestroyed:()=>false,send:(_key,msg)=>events.push(msg)};
  const erp=registerERP({
    BrowserWindow: function(options){return win=new BrowserWindow({...options,frame:false});},
    ipcMain, fromAssistant:()=>true, getMainWindow:()=>({webContents:sender,isDestroyed:()=>false}),
    dialog:{showMessageBox:async (_parent,opts)=>{
      messages.push(opts.detail);
      return {response:opts.buttons[1]==='新窗口打开后台' ? 1 : 0};
    }},
    session:{fromPartition(name,options){
      const isolated=session.fromPartition(name,options);
      // protocol.handle 的内存响应不会自动触发 webRequest，在测试分区补发元数据。
      isolated.webRequest.onBeforeRequest = handler=>{ onStart=handler; };
      isolated.webRequest.onCompleted = (_filter,handler)=>{ onFinish=handler; };
      isolated.protocol.handle('https',request=>{
        const url=new URL(request.url);
        if(url.origin!==new URL(loginURL).origin)return Response.error();
        if(request.method==='POST' && url.pathname==='/login'){
          const meta={id:++posts, url:request.url, method:'POST', resourceType:'xhr'};
          onStart(meta,({cancel})=>assert.ok(!cancel));
          onFinish({...meta,statusCode:200});
          return new Response(answer,{status:200,headers:{'Content-Type':'application/json'}});
        }
        if(url.pathname==='/index'){
          visits++;
          homes.push([request.method,url.pathname+url.search]);
          if(url.search) {
            onStart({id:101, url:request.url, method:'GET', resourceType:'mainFrame'},({cancel})=>assert.ok(!cancel));
            return new Promise(resolve=>{release=()=>resolve(new Response('late'));});
          }
        }
        return new Response(url.pathname==='/index'?'<title>Home</title>':html,
          {headers:{'Content-Type':'text/html;charset=utf-8'}});
      });
      return isolated;
    }}
  });
  const until=async (fn,timeout=3000)=>{
    for(let i=0;i<timeout/50;i++){
      if(fn())return;
      await wait(50);
    }
    throw Error('未观察到预期事件，当前状态 '+erp.diagnostic());
  };
  async function submit(text) {
    answer=text;
    await win.webContents.executeJavaScript('go()');
  }
  try {
    assert.equal((await ipcMain['erp-open']({})).ok,true);
    await submit('{"code":501,"msg":"never-copy"}');
    await until(()=>/业务码 501/.test(erp.diagnostic()));
    assert.match(erp.diagnostic(),/HTTP 200/);
    assert.equal(visits,0);
    await submit('{"code":"never-copy","msg":"never-copy"}');
    await until(()=>/未识别/.test(erp.diagnostic()));
    await submit('invalid');
    await until(()=>/未能处理/.test(erp.diagnostic()));
    await until(()=>messages.length===1,9500);
    assert.equal(visits,0);
    assert.equal(posts,3);
    assert.ok(!JSON.stringify({events,messages}).includes('never-copy'));
    await submit('{"code":"0"}');
    await until(()=>/业务码 0/.test(erp.diagnostic()));
    await until(()=>visits===1 && events.some(e=>e.state==='site'),4000);
    assert.equal(posts,4);
    assert.equal(visits,1);
    // 模拟站点主动跳转、旧页阻止卸载，首个后台请求一直挂起。
    assert.equal((await ipcMain['erp-open']({},true)).ok,true);
    const old=win, partition=old.webContents.session;
    await submit('{"code":0}');
    await old.webContents.executeJavaScript(`
      localStorage.setItem('qa', 'kept');
      window.onbeforeunload=e=>{e.preventDefault();e.returnValue='';};
      location.href='/index?never-copy'; void 0;`,true);
    await until(()=>visits===2);
    ipcMain.emit('erp-command',{}, {kind:'home'});
    await until(()=>messages.length===2 && win!==old && win.webContents.getURL().endsWith('/index'),12500);
    release();
    assert.match(messages[1],/主文档已请求.*等待服务器响应/);
    assert.ok(old.isDestroyed());
    assert.equal(win.webContents.session,partition);
    assert.equal(await win.webContents.executeJavaScript("localStorage.getItem('qa')"),'kept');
    assert.equal(await win.webContents.executeJavaScript('!!(window.require || window.api)'),false);
    assert.equal(BrowserWindow.getAllWindows().length,1);
    assert.deepEqual(homes.slice(1),[['GET','/index?never-copy'],['GET','/index']]);
    assert.equal(posts,5);
    assert.match(erp.diagnostic(),/新窗口已打开站内页面/);
    assert.ok(!JSON.stringify({events,messages}).includes('never-copy'));
    assert.ok(!events.some(e=>e.kind==='bye'));
    console.log('PASS 内置登录状态、诊断脱敏、自动跳转、卡住后由用户确认换窗、原分区保留且不重放表单');
  } finally { erp.dispose(); }
}
app.whenReady().then(main).then(()=>app.exit(0),err=>{console.error(err);app.exit(1);});
