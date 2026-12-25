'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname,'../renderer/erp-export.js'),'utf8');
const origin = 'https://shopifymgr.doub8.com';
const statuses = ['待提交','待审核','审核失败','审核通过','已作废','全部'];
const counts = Object.fromEntries(statuses.map((s,i)=>[s,[1,0,0,1,0,2][i]]));
function fixture(status) {
  const names = ['需求编号','任务类型','需求发布人'];
  const data = [['A','常规','模拟甲'],['B','常规','模拟乙']];
  const rows = status==='全部' ? data : counts[status] ? [data[status==='待提交'?0:1]] : [];
  return {names,rows,counts:{...counts},complete:true,warning:''};
}

function browser({url=origin,pathname='/tasks',top=true,agree=true}={}) {
  const nodes = [], files = [], links = [], calls = [], events = new Map();
  const alerts=[], location={origin:url,pathname};
  let host, prompts=0;
  const window = {
    addEventListener:(k,f)=>events.set(k,f),
    removeEventListener:k=>events.delete(k)
  };
  window.top = top ? window : {};
  const document = {
    body:{append(el){host=el;el.isConnected=true;}},
    getElementById:id=>host?.isConnected && host.id===id ? host : null,
    createElement(tag){
      const node = {
        tag,style:{},textContent:'',setAttribute(){},append(){},
        attachShadow(){return this;},
        remove(){this.isConnected=false;},
        click(){links.push([this.href,this.download]);}
      };
      nodes.push(node);
      return node;
    }
  };
  const context = vm.createContext({
    window,location,document,Blob,alert(msg){alerts.push(msg);},
    confirm(){prompts++;return agree;},
    URL:{createObjectURL(file){files.push(file);return 'blob:mock';},revokeObjectURL(){}},
    setTimeout(fn){fn();}
  });
  const bookmark = vm.runInContext('('+source+')',context);
  return {
    run(fn=fixture){return bookmark((s,p,a)=>{calls.push(s);return fn(s,p,a);});},
    button:label=>nodes.find(n=>n.tag==='button' && n.textContent===label),
    text:()=>nodes.map(n=>n.textContent).join(' '),
    get prompts(){return prompts;},
    files,links,calls,events,alerts,location
  };
}
const click = (button,isTrusted=true)=>button.onclick({stopPropagation(){},isTrusted});
test('only confirmed top-level ERP reads are allowed',async()=>{
  for(const options of [{url:origin+'.invalid'},{url:origin.replace('https:','http:')},{top:false},{agree:false}]) {
    const b = browser(options);
    await b.run();
    assert.equal(b.prompts,options.agree===false?1:0);
    assert.deepEqual(b.calls,[]);
    assert.equal(b.files.length,0);
  }
});
test('login page, expiry during a read and redirects before saving never export',async()=>{
  const page=browser({pathname:'/login'});
  await page.run();
  assert.match(page.alerts[0],/请重新登录/);
  assert.equal(page.prompts,0);
  assert.deepEqual(page.calls,[]);
  for (const reason of ['expired','redirect']) {
    const b=browser();
    await b.run(s=>{
      if (s==='审核通过') {
        if (reason==='expired') throw Error('private mock detail 请重新登录。');
        b.location.pathname='/login/';
      }
      return fixture(s);
    });
    assert.deepEqual(b.calls,statuses.slice(0,4));
    assert.match(b.text(),/审核通过.*未导出.*请重新登录/);
    assert.doesNotMatch(b.text(),/private mock detail|六项已读完/);
    assert.equal(b.button('保存明文 JSON'),undefined);
    assert.equal(b.files.length,0);
  }
  const b=browser();
  await b.run();
  b.location.pathname='/login';
  click(b.button('保存明文 JSON'));
  assert.match(b.alerts[0],/请重新登录/);
  assert.equal(b.files.length,0);
});
test('six completed states, explicit save, one plain JSON file with exact fields', async()=>{
  const b = browser();
  await b.run(s=>({...fixture(s),extra:'not exported'}));
  assert.deepEqual(b.calls,statuses);
  assert.match(b.text(),/明文/);
  const save = b.button('保存明文 JSON');
  assert.ok(save);
  click(save,false);
  assert.equal(b.files.length,0);
  click(save);
  click(save);
  assert.equal(b.files.length,1);
  assert.match(b.files[0].type,/^application\/json/);
  assert.deepEqual(b.links,[['blob:mock','黑洞助理-个人任务.json']]);
  assert.deepEqual(JSON.parse(await b.files[0].text()),{
    format:'blackhole-ruiku-v1',blocks:statuses.map(status=>({status,value:fixture(status)}))
  });
  assert.equal(b.events.size,0);
});
test('cancel, pagehide or close never exports, duplicate bookmarks do not race',async()=>{
  for(const reason of ['取消读取','pagehide']) {
    const b = browser();
    let cancelled;
    await b.run((s,progress,aborted)=>{
      progress({pages:2,rows:15});
      assert.match(b.text(),/第 2 页.*15 条/);
      b.run();
      if(reason==='pagehide') b.events.get(reason)();
      else click(b.button(reason));
      cancelled=aborted();
      return fixture(s);
    });
    assert.equal(cancelled,true);
    assert.deepEqual(b.calls,['待提交']);
    assert.equal(b.prompts,1);
    assert.equal(b.button('保存明文 JSON'),undefined);
    assert.equal(b.files.length,0);
  }
  const b = browser();
  await b.run();
  click(b.button('关闭'));
  click(b.button('保存明文 JSON'));
  assert.equal(b.files.length,0);
});
test('failure, warning, missing rows or changed totals prevent any export',async()=>{
  for(const fail of [
    ()=>{throw Error('private mock detail');},
    v=>({...v,complete:false}),
    v=>({...v,warning:'private mock detail'}),
    v=>({...v,rows:[]}),
    v=>({...v,counts:{...counts,'全部':3}})
  ]) {
    const b = browser();
    await b.run(s=>s==='审核通过'?fail(fixture(s)):fixture(s));
    assert.deepEqual(b.calls,statuses.slice(0,4));
    assert.match(b.text(),/审核通过.*未导出/);
    assert.doesNotMatch(b.text(),/private mock detail/);
    assert.equal(b.button('保存明文 JSON'),undefined);
    assert.equal(b.files.length,0);
  }
});
