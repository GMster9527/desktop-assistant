// 独立运行于任务页。只查找可见的个人需求表，交互限于状态、刷新和分页。
async function collectRuiku(status, progress, aborted) {
  'use strict';
  const origin = 'https://shopifymgr.doub8.com';
  const states = ['待提交','待审核','审核失败','审核通过','已作废','全部'];
  const fields = ['需求编号','需求优先级','需求类型等级','进展状态','需求名称','任务类型','需求明细数','需求发布人','需求发布时间','需求开始时间','预计完成日期','交稿截止时间','当前任务数','总任务数','任务已提交','剩余未提交数','审核状态','提交状态','需求状态','运营','运营人员','数量','项目'];
  const fail = msg => { throw new Error(msg); };
  if (location.origin !== origin || !states.includes(status)) fail('请在锐酷 ERP 的所有任务页选择有效状态。');
  const visible = el => {
    if (!el?.isConnected || !el.getClientRects().length) return false;
    const s = el.ownerDocument.defaultView.getComputedStyle(el);
    return s.visibility === 'visible' && s.opacity !== '0' && !el.closest('[hidden],[aria-hidden="true"]');
  };
  const text = el => (el?.innerText || '').replace(/\s+/g,' ').trim();
  // Layui 可在标题里放入图标字体，忽略私用区图标，保留业务列原文。
  const compact = el => text(el).replace(/[\s\u200b\ue000-\uf8ff]/g,'');
  const listed = (root,selector) => [...root.querySelectorAll(selector)].filter(visible);
  const selected = el => !!el && (el.matches('.active,.selected,.current,.layui-this,.is-active,.is-checked,.checked,.layui-form-radioed,.ant-radio-wrapper-checked,.ant-tabs-tab-active,[aria-selected=true],[aria-checked=true],[aria-current=page],:checked') ||
    listed(el,':checked,[aria-selected=true],[aria-checked=true],.active,.is-active,.is-checked,.layui-form-radioed').length>0);
  const tabMatch = el => /^(待提交|待审核|审核失败|审核通过|已作废|全部)(?:[(（]([\d,，]+)[)）])?$/.exec(compact(el));
  function tabs(doc) {
    const groups = new Map();
    for (const el of listed(doc,'li,button,a,[role=tab],[role=tablist]>*,.layui-tab-title>*,.el-tabs__item,.ant-tabs-tab')) {
      const m = tabMatch(el);
      if (!m) continue;
      const root = el.parentElement;
      if (!groups.has(root)) groups.set(root,new Map());
      const group = groups.get(root);
      group.set(m[1],group.has(m[1]) ? null : el);
    }
    return [...groups.values()].filter(g=>states.every(s=>g.get(s)));
  }
  const expired = new Error('ERP 登录已失效，请重新登录。');
  const denied = new Error('ERP 登录失败，请重新登录。');
  const notices = '[role=alert],[role=alertdialog],[role=dialog],[role=status],dialog[open],.alert,.toast,.modal-body,.layui-layer-content,.layui-layer-msg,.layui-layer-dialog,.el-message,.el-message-box__message,.el-notification,.ant-message,.ant-notification';
  // 每次重新从顶层查找可见的同源页面，翻页时任务 iframe 可能已被登录页替换。
  function inspect(doc, sources) {
    if (/^\/login(?:\/|$)/i.test(doc.location.pathname)) throw expired;
    for (const notice of listed(doc,notices)) {
      const tableSelector='table,[role=table],[role=grid]';
      if (notice.closest(tableSelector) || notice.querySelector(tableSelector)) continue;
      const msg=compact(notice);
      if (/登录失败/.test(msg)) throw denied;
      if (/(?:登录(?:状态)?|会话)(?:已|已经)?(?:超时|过期|失效)|请(?:您)?重新登录/.test(msg)) throw expired;
    }
    // 公司入口也可能在任务页或同源子框架直接显示登录表单。只检查控件可见性。
    if (listed(doc,'input[type=password]').length) throw expired;
    if (sources) sources.push(...tabs(doc).map(()=>doc));
    for (const f of listed(doc,'iframe')) {
      let d;
      try { d=f.contentDocument; if (!d || d.location.origin !== origin) continue; } catch {continue;}
      inspect(d,sources);
    }
  }
  function guard(sources) {
    if (aborted?.()) fail('读取已取消。');
    inspect(document,sources);
  }
  function scope(doc) {
    let own=false, team=false;
    for (const radio of listed(doc,'label,.layui-form-radio,[role=radio],input[type=radio],.el-radio,.ant-radio-wrapper')) {
      if (!selected(radio)) continue;
      const value = (radio.getAttribute('aria-label') || radio.innerText || radio.labels?.[0]?.innerText || '').replace(/\s/g,'');
      if (value.includes('查看小组')) team=true;
      if (value.includes('仅查看自己')) own=true;
    }
    if (team || !own) fail('请先选择「仅查看自己」并搜索，确认结果后再读取。');
  }
  function control(doc) {
    guard();
    if (!doc.defaultView || doc.location.origin!==origin || (doc!==document && !visible(doc.defaultView.frameElement))) fail('任务页面已切换，请重新打开所有任务。');
    scope(doc);
    const groups = tabs(doc);
    if (groups.length!==1) fail('无法唯一识别六个状态页签，请回到所有任务。');
    const group = groups[0], counts = {};
    for (const [state,el] of group) {
      const value = tabMatch(el)?.[2]?.replace(/[,，]/g,'');
      if (value && /^\d+$/.test(value) && Number.isSafeInteger(+value)) counts[state]=+value;
    }
    const active=states.filter(s=>selected(group.get(s)));
    return {target:group.get(status), on:active.length===1 && active[0]===status, counts};
  }
  function table(doc) {
    const found=[];
    for (const t of listed(doc,'table')) {
      if (t.closest('.layui-table-fixed,.fixed-table-footer')) continue;
      const headers = [...(t.tHead?.rows || [t.rows[0]])].filter(h=>visible(h));
      for (const h of headers) {
        const columns=[];
        [...h.cells].forEach((cell,i)=>{
          if (!visible(cell)) return;
          const name = compact(cell).replace(/[ⓘℹ↑↓*]/g,'').replace(/[（(].*?[)）]$/,'');
          if (fields.includes(name) && !columns.some(c=>c.name===name)) columns.push({name,i});
        });
        const names=columns.map(c=>c.name);
        if (!names.includes('需求编号') || !names.includes('任务类型') || !names.some(n=>['需求名称','需求发布人','需求明细数'].includes(n))) continue;
        const wrap=t.closest('.bootstrap-table,.layui-table-view,.el-table,.ant-table-wrapper') || t.parentElement;
        const fixed=t.closest('.layui-table-header,.fixed-table-header,.el-table__header-wrapper');
        const body = fixed ? listed(wrap,'.layui-table-main table,.fixed-table-body table,.el-table__body-wrapper table')[0] : t;
        if (!body || found.some(f=>f.body===body)) continue;
        const rows=[], id=names.indexOf('需求编号');
        let malformed=0, empty=false;
        for (const tr of body.rows) {
          if (tr===h || tr.closest('thead,tfoot') || !visible(tr) || tr.closest('table')!==body) continue;
          if (tr.cells.length===1 && /无记录|暂无|无匹配|没有找到|没有记录|无数据|没有数据|no (?:matching|data|records)/i.test(text(tr))) { empty=true; continue; }
          if (tr.cells.length!==h.cells.length) {malformed++;continue;}
          const row=columns.map(c=>visible(tr.cells[c.i])?text(tr.cells[c.i]):'');
          row[id]=row[id].replace(/[\ue000-\uf8ff]/g,'').replace(/任务流程\s*$/,'').trim();
          if (!row[id]) {malformed++;continue;}
          rows.push(row);
        }
        const firstRow = body.tBodies[0]?.rows[0];
        found.push({body,firstRow,wrap,names,rows,id,malformed,empty,signature:JSON.stringify(rows)});
      }
    }
    if (found.length>1) fail('发现多个可见的需求表，请只保留当前任务页。');
    return found[0];
  }
  function pager(t) {
    const roots=listed(t.wrap,'.pagination,.layui-laypage,.el-pagination,.ant-pagination,[role=navigation][aria-label*="分页"]');
    const bars=roots.filter(a=>!roots.some(b=>b!==a&&a.contains(b)));
    if (bars.length>1) return {error:'发现多个分页栏，已停止翻页。'};
    const bar=bars[0];
    if (!bar) return {};
    const current=listed(bar,'.active,.layui-laypage-curr,.is-active,.ant-pagination-item-active,[aria-current=page]')[0];
    const number=Number(compact(current).match(/\d+/)?.[0]) || 0;
    const controls=listed(bar,'button,a,[role=button],li');
    const home=controls.find(el=>/^(?:1|首页)$/.test(compact(el)) && !el.closest('.page-prev,.page-next,.page-last,.disabled')) ||
      controls.find(el=>el.matches('.page-first,.layui-laypage-first') || /^(首页|First page)$/i.test(el.getAttribute('aria-label') || el.title));
    const next=controls.filter(el=>!el.closest('.page-last') && (el.matches('.page-next,.layui-laypage-next,.btn-next,.ant-pagination-next,[rel=next]') ||
        /^(?:下一页|下页|Next|Next page|›|>)$/i.test(el.getAttribute('aria-label')||el.title||compact(el))));
    const buttons=next.filter(a=>!next.some(b=>a!==b && b.contains(a)));
    if (buttons.length!==1) return {number,home,error:'无法唯一识别下一页，请核对分页。'};
    return {number,home,button:buttons[0]};
  }
  const disabled = el => el?.closest('.disabled,.is-disabled,.layui-disabled,.ant-pagination-disabled,[disabled],[aria-disabled=true]');
  function refreshControl(t) {
    // 仅使用 Bootstrap Table 自带的刷新按钮，不能误点其他工具栏的提交按钮。
    if (!t.wrap.matches('.bootstrap-table')) return null;
    const candidates=listed(t.wrap,'.fixed-table-toolbar button[name="refresh"]')
      .filter(b=>!b.form && !disabled(b) && /^(?:刷新|Refresh)$/i.test((b.title || b.getAttribute('aria-label') || compact(b)).trim()));
    return candidates.length===1 ? candidates[0] : null;
  }
  function click(el) {
    guard();
    const children=listed(el,'a,button,[role=tab]');
    if (children.length>1) fail('存在多个可点击的控件，已停止读取。');
    const node=children[0] || el;
    const href=node.getAttribute('href')?.trim() || '';
    if (!visible(node) || disabled(node) || (href && !/^(?:#.*|javascript:\s*(?:void\s*\(\s*0\s*\)\s*)?;?)$/i.test(href)) ||
        node.matches('button[type=submit],a[target],a[download]') || (node.tagName==='BUTTON' && node.form && node.type!=='button')) fail('无法安全切换页签或分页，请在 ERP 手动选择后重试。');
    node.click();
  }
  const wait = ms=>new Promise(resolve=>setTimeout(resolve,ms));
  async function settled(doc,previous,changingTab,reset=false) {
    const deadline=Date.now()+13000;
    let since=0, last='', selectedOnce=false;
    while(Date.now()<deadline) {
      const c=control(doc);
      if (c.on) selectedOnce=true;
      if (!c.on && (selectedOnce || !changingTab)) fail('任务状态已切换，已停止读取。');
      const busy=listed(doc,'.layui-layer-loading,.layui-table-init,.fixed-table-loading.open,.el-loading-mask,.ant-spin-spinning,[aria-busy=true]').length;
      const t=c.on && !busy ? table(doc) : null;
      const zero=c.counts[status]===0;
      // 切换到「全部」时第一页可能和上个状态相同。必须确认表格重新绘制，
      // 仅页签变色而原表尚未替换时，不能将旧数据贴上新状态。
      const changed=!previous || t?.signature!==previous.signature ||
        (changingTab && (t?.body!==previous.body || t?.firstRow!==previous.firstRow)) ||
        (zero && !t?.rows.length && !previous.rows.length);
      if (t && changed && (zero ? !t.rows.length && !t.malformed : t.rows.length || (t.empty && c.counts[status]==null))) {
        const bar=pager(t);
        if (reset ? bar.number!==1 : (!changingTab && previous?.page && bar.number && previous.page+1!==bar.number)) {since=0;await wait(180);continue;}
        const stamp=t.signature+'|'+bar.number+'|'+c.counts[status];
        if (!since || stamp!==last) {since=Date.now();last=stamp;}
        if (Date.now()-since>=540) return {...t,bar,counts:c.counts,page:bar.number};
      } else since=0;
      await wait(180);
    }
    guard();
    fail('无法确认「'+status+'」的新表格已加载，请检查页签、加载情况与分页。');
  }
  // 主窗口就绪后，任务 iframe 和 Bootstrap 表头还可能异步加载。
  // 等待期间不切页不刷新，每次都重新核对可见列表和个人范围。
  const deadline=Date.now()+3600;
  let doc, first, prior;
  for (;;) {
    const docs=[];
    guard(docs);
    if (docs.length>1) fail('发现多个任务列表，请在「所有任务」只保留一个可见列表。');
    doc=docs[0];
    if (doc) {
      first=control(doc);
      prior=table(doc);
      if (prior) break;
    }
    if (Date.now()>=deadline) {
      if (!doc) fail('未识别六个状态页签，请在「设计 → 所有任务」搜索并等列表显示后重试。');
      fail('已找到六个状态页签。请在「所有任务」显示需求编号、任务类型和需求名称列后重试。');
    }
    await wait(180);
  }
  const refresh=first.on && refreshControl(prior);
  if (!first.on) click(first.target);
  else if (refresh) click(refresh);
  const reloading=!first.on || !!refresh;
  let current=await settled(doc,reloading?prior:null,reloading);
  if (current.page>1 && current.bar.home && !disabled(current.bar.home)) {
    if (!control(doc).on) fail('页签已切换，请重新选择。');
    click(current.bar.home);
    current=await settled(doc,current,false,true);
  }
  const schema = current.names.join('|');
  const names=current.names.slice(), counts=current.counts, total=counts[status];
  const rows=[], seen=new Set(), issues=new Set(), id=current.id;
  if (!names.some(n=>['审核状态','提交状态','需求状态'].includes(n)) && status!=='全部') names.push('审核状态');
  if (current.page>1) issues.add('开始时不是第一页，前面的数据未读取。');
  for (let pages=1;;pages++) {
    guard();
    if (current.names.join('|')!==schema) { issues.add('表头发生变化，停止读取。'); break; }
    if (current.counts[status]!==total) issues.add('读取期间页签数量发生变化。');
    if (current.malformed) issues.add('有表格行无法识别，已跳过。');
    const before=rows.length;
    for (const row of current.rows) {
      const key=row[id].normalize('NFKC').toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      rows.push(names.length>row.length?[...row,status]:row);
    }
    progress?.({pages,rows:rows.length});
    guard();
    if (rows.length===total || (!rows.length&&current.empty)) break;
    if (rows.length===before) {issues.add('分页重复或为空，已停止。');break;}
    if (total!=null && rows.length>total) {issues.add('读取条数超过页签数量。');break;}
    const bar=current.bar;
    if (bar.error) {issues.add(bar.error);break;}
    if (!bar.button || disabled(bar.button)) break;
    if (pages>=300 || rows.length>=20000) {issues.add('本次读取已达上限。');break;}
    try {
      if (!control(doc).on) fail('页签已切换，已停止。');
      click(bar.button);
      current=await settled(doc,current,false);
    } catch(err) {
      // 会话失效时本次读取作废，不能把前几页作为部分成功返回。
      if (err===expired || err===denied) throw err;
      guard();issues.add(err.message);break;
    }
  }
  if (total==null) issues.add('未显示该页签总数，无法校验完整性。');
  else if (total!==rows.length) issues.add('页签显示 '+total+' 条，实际读取 '+rows.length+' 条。');
  return {names,rows,counts,complete:!issues.size,warning:[...issues].join(' ')};
}
