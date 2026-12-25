(() => {
  'use strict';
  const input = $('#source-text'), output = $('#target-text'), state = $('#translate-state');
  const runBtn = $('#do-translate'), netBtn = $('#use-network'), copy = $('#copy-text');
  const cancelBtn = $('#cancel-text'), swap = $('#swap-lang');
  const language = {en:'英语',zh:'简体中文'};
  let from = 'zh', to = 'en', locked = false, active = null, version = 0;
  let sample = 0;
  function note(text, bad = false){
    state.textContent = text;
    state.classList.toggle('error',bad);
  }
  function lock(busy){
    cancelBtn.hidden = !busy;
    netBtn.hidden = busy;
    runBtn.disabled = busy;
  }
  function stop(){
    active?.abort();
    active = null;
    lock(false);
  }
  function display(){
    $('#characters').textContent = input.value.length + ' / 1000';
    $('#source-name').textContent = language[from];
    $('#target-name').textContent = language[to];
    copy.disabled = !output.value;
  }
  async function reset(keep = false){
    stop();
    if (!keep) output.value = '';
    if (!input.value.trim()) locked = false;
    if (!locked && input.value.trim()){
      from = /\p{Script=Han}/u.test(input.value) ? 'zh' : 'en';
      to = from === 'zh' ? 'en' : 'zh';
    }
    display();
    const n = ++version;
    runBtn.textContent = '本地翻译';
    if (window.phraseLookup(input.value.trim(),from,to)) {
      note('可使用本地短语库');
      return;
    }
    const available = await window.lingo.availability(from,to);
    if (n !== version) return;
    note(({available:'可在本机翻译', downloadable:'首次本地翻译需下载语言包',
       downloading:'浏览器正在下载语言包', unavailable:'本机仅支持常用短语，其他内容可选联网翻译。'})[available]);
  }
  async function run(remote){
    const text = input.value.trim();
    if (!text){ input.focus(); note('请输入需要翻译的内容'); return; }
    stop();
    const n = ++version;
    output.value = '';
    copy.disabled = true;
    if (!remote) {
      const phrase = window.phraseLookup(text,from,to);
      if (phrase) {output.value = phrase;display();note('已用本地短语库翻译');return;}
      if(!window.Translator?.create) {note('本地短语库未收录，点击「联网翻译」可继续。');return;}
    }
    const request = new AbortController();
    active = request;
    lock(true);
    note(remote ? '正在联网翻译…':'正在本机翻译…');
    try {
      const result = await window.lingo[remote?'online':'local'](text,from,to,{
        signal:request.signal,
        progress:value=>{if (n === version) note(value<1?'下载语言包 '+Math.round(value*100)+'%':'正在本机翻译…');}
      });
      if (n !== version) return;
      output.value = result;
      output.scrollTop=0;
      display();
      note(remote ? '由 MyMemory 翻译':'已在本机翻译');
    } catch (err) {
      if (n !== version) return;
      note(err.name === 'AbortError'?'已取消翻译':err.message + (remote?'':'，可选择联网翻译。'),true);
    } finally {
      if (active === request) {active=null;lock(false);}
    }
  }
  input.oninput = ()=>reset();
  input.onkeydown = e=>{
    if (e.key==='Enter' && (e.ctrlKey || e.metaKey) && !e.isComposing){e.preventDefault();run(false);}
  };
  $('#clear-text').onclick=()=>{input.value='';reset();input.focus();};
  $('#try-text').onclick=()=>{
    input.value=['请确认样品颜色。','Have a nice day!','请确认交货日期。','Hello, world!'][sample++%4];
    locked=false;reset();run(false);
  };
  swap.onclick=()=>{
    [from,to]=[to,from];
    locked=true;
    const old=input.value;
    if (output.value){
      if(output.value.length>1000) {
        [from,to]=[to,from];
        locked=false;
        note('译文超过 1000 字，无法直接交换。',true);return;
      }
      input.value=output.value;
      output.value=old;
      reset(true);
    } else reset();
    input.focus();
  };
  runBtn.onclick=()=>run(false);
  netBtn.onclick=()=>run(true);
  cancelBtn.onclick=()=>{++version;stop();note('已取消翻译');};
  copy.onclick=async()=>{
    if (await bridge.copyText(output.value)) toast('已复制译文');
    else {output.focus();output.select();toast('请按 Ctrl+C 复制所选译文');}
  };
  reset();
})();
