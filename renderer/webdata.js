
// Raw ERP exports stay in this tab. Only confirmed, validated fields are appended to stats.
(() => {
  const host = document.getElementById('webdata');
  if (!host) return;
  const q = selector => host.querySelector(selector);
  host.innerHTML = `
    <input id="wd-file" hidden type="file" accept=".csv,.tsv,.json">
    <div id="wd-intro">
      <div class="wd-hero">
        <svg class="wd-space" aria-hidden="true" viewBox="0 0 340 240" fill="none">
          <defs>
            <radialGradient id="wd-planet" cx=".32" cy=".09" r=".83"><stop stop-color="#fffaff"/><stop offset=".07" stop-color="#bda5ff"/><stop offset=".28" stop-color="#7956df"/><stop offset=".62" stop-color="#322c80"/><stop offset="1" stop-color="#211e56"/></radialGradient>
            <linearGradient id="wd-metal" x2=".65" y2="1"><stop stop-color="#fff"/><stop offset=".48" stop-color="#cec8ff"/><stop offset="1" stop-color="#8e7dea"/></linearGradient>
            <linearGradient id="wd-energy" x2=".8" y2="1"><stop stop-color="#94e1ff"/><stop offset=".32" stop-color="#798bff"/><stop offset="1" stop-color="#5e3ddb"/></linearGradient>
            <linearGradient id="wd-trail"><stop stop-color="#a991ff" stop-opacity="0"/><stop offset=".57" stop-color="#e1dcff"/><stop offset="1" stop-color="#a699ff" stop-opacity=".18"/></linearGradient>
            <g id="wd-panel">
              <rect width="66" height="41" x="33" y="-20" rx="4" fill="#282873" transform="translate(0 4)"/>
              <rect width="66" height="41" x="33" y="-20" rx="4" fill="url(#wd-energy)" stroke="#d7d9ff" stroke-width="2.1"/>
              <path d="M49 -20V21M65 -20V21M81 -20V21M33 0H99" stroke="#d5d6ff" stroke-opacity=".8"/>
            </g>
            <path id="wd-spark" d="M0-7Q.8 0 5 0Q.8 0 0 7Q-.8 0-5 0Q-.8 0 0-7" fill="#fff"/>
          </defs>
          <g fill="#d6d3ff"><circle cx="26" cy="80" r="1.2"/><circle cx="67" cy="166" r="1"/><circle cx="289" cy="72" r="1.2"/><circle cx="74" cy="116" r="1"/><circle cx="191" cy="182" r="1"/><circle cx="174" cy="42" r=".9"/><circle cx="122" cy="66" r="1.4"/><circle cx="249" cy="28" r="1.3"/><circle cx="69" cy="25" r=".8"/></g>
          <use href="#wd-spark" x="99" y="38"/><use href="#wd-spark" x="58" y="140"/><use href="#wd-spark" x="242" y="137"/><use href="#wd-spark" x="298" y="46"/>
          <circle cx="284" cy="270" r="108" fill="#8b73ff" opacity=".09"/>
          <circle cx="284" cy="270" r="101" fill="#aab0ff" opacity=".1"/>
          <circle cx="284" cy="270" r="96" fill="url(#wd-planet)" stroke="#baaaff" stroke-width="1.6"/>
          <ellipse cx="167" cy="124" rx="153" ry="50" transform="rotate(-24 167 124)" stroke="url(#wd-trail)" opacity=".67"/>
          <ellipse cx="167" cy="124" rx="177" ry="58" transform="rotate(-24 167 124)" stroke="url(#wd-trail)" stroke-dasharray="2 6" opacity=".56"/>
          <circle cx="263" cy="132" r="9" fill="#d9d0ff" fill-opacity=".17"/><circle cx="263" cy="132" r="3" fill="#ffdfad"/>
          <g class="wd-sat"><g transform="translate(173 115) rotate(-23)" stroke-linecap="round" stroke-linejoin="round">
            <path d="M-50 1H50" stroke="url(#wd-metal)" stroke-width="8"/>
            <use href="#wd-panel"/><use href="#wd-panel" transform="scale(-1 1)"/>
            <rect x="-23" y="-28" width="46" height="61" rx="8" fill="#624bb7"/>
            <rect x="-23" y="-32" width="46" height="59" rx="8" fill="url(#wd-metal)" stroke="#eee8ff" stroke-width="1.1"/>
            <path d="M-22-16H22M-22-10H22" stroke="#8770dc" stroke-width="3"/>
            <rect x="-15" y="1" width="30" height="14" rx="6" fill="#45338b"/>
            <circle cx="-7" cy="8" r="3" fill="#75f6ff"/><path d="M1 8H8" stroke="#ffd58c" stroke-width="3"/>
            <path d="M0 31V42" stroke="#aea3f9" stroke-width="7"/>
            <path d="M-24 57C-23 32 23 32 24 57Z" fill="url(#wd-metal)"/>
            <ellipse cy="57" rx="24" ry="5" fill="#6751c1" stroke="#beb2ff" stroke-width="1.8"/>
            <path d="M0 57V69" stroke="#ffe1b7" stroke-width="3"/><circle cy="69" r="3.5" fill="#ffce89"/>
            <path d="M-11 75Q0 84 11 75M-17 82Q0 95 17 82" stroke="#ffe3ae" stroke-width="2" opacity=".9"/>
          </g></g>
        </svg>
        <div class="wd-copy">
          <span class="wd-state">本地核对 · 不修改 ERP</span>
          <h3>锐酷 ERP · 设计需求</h3>
          <p><a id="wd-erp" href="https://shopifymgr.doub8.com/index" target="_blank" rel="noopener noreferrer">打开锐酷 ERP ${icon('open')}</a><br>从「所有任务」复制或导出设计需求。</p>
          <div class="wd-controls">
            <button type="button" class="btn primary" id="wd-choose">${icon('upload')}选择文件</button>
            <button type="button" class="btn secondary" id="wd-paste">${icon('copy')}粘贴表格</button>
            <button class="btn" type="button" id="wd-sample">试用示例 ${icon('right')}</button>
          </div>
        </div>
      </div>
      <div class="wd-notes">
        <div>${icon('sliders')}<div><b>按需求编号去重</b><p>没有运营列时，以需求发布人作为运营。任务类型对应项目。按当前任务数计分，按开始时间归月，未开始则用发布时间。</p></div></div>
        <div>${icon('database')}<div><b>支持的格式</b><p>CSV、TSV 或 JSON 对象数组，UTF-8 编码，最大 2 MB。确认导入前只在本页预览。</p></div></div>
      </div>
    </div>
    <div id="wd-editor" hidden>
      <label for="wd-raw">粘贴表格或 JSON</label>
      <p>请包含列名，用制表符、逗号或分号分隔。日期请使用年、月、日顺序。</p>
      <textarea id="wd-raw" spellcheck="false" placeholder="在这里粘贴报表内容…"></textarea>
      <div class="wd-controls">
        <button class="btn secondary" type="button" id="wd-cancel">取消</button>
        <button class="btn primary" type="button" id="wd-apply">预览数据</button>
      </div>
    </div>
    <div id="wd-alert" role="alert" hidden></div>
    <div id="wd-result" hidden>
      <div class="wd-overview">
        <div class="wd-meta"><b id="wd-filename"></b><p id="wd-summary"></p></div>
        <button type="button" class="btn secondary" id="wd-clear">${icon('trash')}清除预览</button>
      </div>
      <div class="wd-check">
        <div id="wd-map"></div>
        <p id="wd-mapping-help"></p>
        <div class="wd-validate">
          <div aria-live="polite"><b id="wd-tally"></b><p id="wd-info"></p></div>
          <button type="button" class="btn primary" id="wd-import" disabled>${icon('plus')}导入需求统计</button>
        </div>
      </div>
      <div class="wd-filters">
        <label class="search">${icon('search')}<input type="search" id="wd-query" placeholder="搜索原表，按结果导入" aria-label="搜索原表，按结果导入"></label>
        <button type="button" class="btn secondary" id="wd-rawview" aria-pressed="false">查看原表</button>
        <button type="button" class="btn secondary" id="wd-pick" aria-expanded="false" aria-controls="wd-fields">${icon('sliders')}显示字段<span id="wd-count"></span></button>
      </div>
      <div id="wd-fields" hidden></div>
      <div class="wd-grid" tabindex="0" aria-label="导入数据预览">
        <table><thead></thead><tbody></tbody></table>
        <p id="wd-none" hidden>没有匹配的记录</p>
      </div>
      <div class="wd-pages">
        <span id="wd-page" aria-live="polite"></span>
        <button type="button" class="btn secondary" id="wd-prev">上一页</button>
        <button type="button" class="btn secondary" id="wd-next">下一页</button>
      </div>
    </div>`;

  const limit = 2 * 1024 * 1024, pageSize = 50;
  let names = [], rows = [], matched = [], selected = [], page = 0, sample = false, plan = null, rawMode = false;
  function alertUser(message = '') {
    q('#wd-alert').hidden = !message;
    q('#wd-alert').textContent = message;
  }
  function checkSize(bytes) {
    if (bytes > limit) throw new Error('数据超过 2 MB，请先筛选所需的列或行。');
  }
  function checkBounds(n, m) {
    if (m > 100 || n > 20000 || m * n > 200000) throw new Error('报表过大，最多支持 100 列、2 万行和 20 万个单元格。');
  }
  function csv(text, ext) {
    const header = text.split(/[\n\r]/,1)[0].replace(/"(?:[^"]|"")*"/g, '');
    const sep = ext === 'tsv' || header.includes('\t') ? '\t' : header.includes(';') && !header.includes(',') ? ';' : ',';
    const table = [];
    let row = [], part = '', quote = false, endQuote = false;
    for (let i = 0; i <= text.length; i++) {
      const c = text[i] ?? '\n';
      if (quote) {
        if (c === '"' && text[i+1] === '"') { part += '"'; i++; }
        else if (c === '"') { quote = false; endQuote = true; }
        else part += c;
      } else if (c === sep || c === '\n' || c === '\r') {
        row.push(part);
        if (row.length > 100) checkBounds(1,row.length);
        part = ''; endQuote = false;
        if (c !== sep) {
          if (c === '\r' && text[i+1] === '\n') i++;
          if (row.length > 1 || row[0].trim()) {
            checkBounds(table.length,row.length);
            if (table.length && row.length !== table[0].length) throw new Error('第 ' + (table.length+1) + ' 条记录的列数与表头不一致。');
            table.push(row);
          }
          row = [];
        }
      } else if (endQuote) {
        if (!/\s/.test(c)) throw new Error('引号后有多余字符，请检查分隔符。');
      } else if (c === '"' && part === '') quote = true;
      else part += c;
    }
    if (quote) throw new Error('有未闭合的双引号，请检查粘贴内容。');
    const labels = (table.shift() || []).map((s,i) => s.trim() || '列 ' + (i+1));
    return [labels, table];
  }
  function json(text) {
    let parsed;
    try { parsed = JSON.parse(text); }
    catch { throw new Error('JSON 格式有误，请复制完整的对象数组。'); }
    const list = Array.isArray(parsed) ? parsed : ['rows','data','records','items','list'].map(key => parsed?.[key]).find(Array.isArray);
    if (!list || !list.every(item => item && typeof item === 'object' && !Array.isArray(item))) throw new Error('请提供对象数组，或将数组放在 data、rows 等字段下。');
    const keys = [...new Set(list.flatMap(Object.keys))];
    checkBounds(list.length,keys.length);
    return [keys, list.map(item => keys.map(key => {
      const v = Object.prototype.hasOwnProperty.call(item,key) ? item[key] : null;
      return v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
    }))];
  }
  function load(text, filename, ext = '', isSample = false) {
    text = text.replace(/^\uFEFF/, '');
    const [labels, data] = ext === 'json' || (!ext && /^\s*(?:\[|\{)/.test(text)) ? json(text) : csv(text, ext);
    if (!labels.length || !data.length) throw new Error('没有数据，请至少包含一列和一条记录。');
    sample = isSample;
    names = labels;
    rows = data;
    selected = names.map(() => true);
    q('#wd-filename').textContent = filename;
    q('#wd-summary').textContent = rows.length + ' 条记录 · 原表 ' + names.length + ' 列 · 仅导入筛选结果中的五个字段';
    q('#wd-raw').value = q('#wd-query').value = '';
    q('#wd-intro').hidden = q('#wd-editor').hidden = true;
    q('#wd-result').hidden = false;
    q('#wd-fields').replaceChildren(...names.map((name,i) => {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = true;
      input.onchange = () => {
        if (!input.checked && selected.filter(Boolean).length === 1) {
          input.checked = true; toast('请至少保留一列'); return;
        }
        selected[i] = input.checked;
        draw();
      };
      label.append(input,document.createTextNode(name));
      return label;
    }));
    alertUser();
    rawMode = false;
    toggleFields(false);
    setupMapping();
    filter();
    host.scrollTop = 0;
    notifyPreview();
  }
  function filter() {
    const term = q('#wd-query').value.trim().toLowerCase();
    matched = term ? rows.filter(row => row.some(value => value.toLowerCase().includes(term))) : rows;
    page = 0;
    validate();
  }
  function draw() {
    const raw = rawMode || !!plan.error;
    q('#wd-rawview').hidden = !!plan.error;
    q('#wd-rawview').textContent = raw ? '查看导入结果' : '查看原表';
    q('#wd-rawview').setAttribute('aria-pressed',String(raw));
    q('#wd-pick').hidden = !raw;
    q('#wd-count').textContent = selected.filter(Boolean).length + '/' + names.length;
    if (!raw) toggleFields(false);
    q('.wd-grid').classList.toggle('wd-clean',!raw);
    function line(record, type, i = 0) {
      const tr = document.createElement('tr');
      const badge = document.createElement(type);
      const status = plan?.statuses[page * pageSize + i];
      badge.textContent = type === 'th' ? '校验' : status || '待匹配';
      badge.className = 'wd-fate';
      if (type === 'td') badge.dataset.kind = status === '可导入' ? 'ok' : status === '可导入 · 0分' ? 'warn' : !status ? '' : 'skip';
      tr.appendChild(badge);
      record.forEach((val,i) => {
        if (raw && !selected[i]) return;
        const cell = document.createElement(type);
        cell.textContent = val;
        tr.appendChild(cell);
      });
      return tr;
    }
    const pages = Math.max(1,Math.ceil(matched.length/pageSize));
    q('thead').replaceChildren(line(raw ? names : fields.map(field=>field[0]),'th'));
    const table = raw ? matched : plan.preview;
    q('tbody').replaceChildren(...table.slice(page*pageSize,(page+1)*pageSize).map((row,i) => line(row,'td',i)));
    q('#wd-none').hidden = !!matched.length;
    q('#wd-page').textContent = matched.length + ' 条记录 · 第 ' + (page+1) + ' / ' + pages + ' 页';
    q('#wd-prev').disabled = page === 0;
    q('#wd-next').disabled = page === pages-1;
    q('.wd-grid').scrollTop = q('.wd-grid').scrollLeft = 0;
  }
  q('#wd-query').oninput = filter;
  q('#wd-rawview').onclick = () => { rawMode = !rawMode; draw(); };
  q('#wd-prev').onclick = () => { page--; draw(); };
  q('#wd-next').onclick = () => { page++; draw(); };
  const toggleFields = show => {
    q('#wd-fields').hidden = !show;
    q('#wd-pick').setAttribute('aria-expanded',String(show));
  };
  q('#wd-pick').onclick = () => toggleFields(q('#wd-fields').hidden);
  q('#wd-clear').onclick = () => {
    rows = []; matched = []; names = []; selected = []; plan = null; sample = false;
    q('#wd-query').value = '';
    for (const id of ['thead','tbody','#wd-fields','#wd-filename','#wd-summary','#wd-page','#wd-count','#wd-map','#wd-tally','#wd-info','#wd-mapping-help']) q(id).replaceChildren();
    toggleFields(false);
    q('#wd-result').hidden = true;
    q('#wd-intro').hidden = false;
    host.scrollTop = 0;
    notifyPreview();
  };
  q('#wd-sample').onclick = () => {
    const date = todayKey();
    const prefix = 'DEMO-RK-' + date.slice(0,7).replace('-','');
    const demo = [
      ['需求编号','需求优先级','需求类型等级','进展状态','需求名称','任务类型','需求明细数','需求发布人','需求开始时间','需求发布时间','交稿截止时间'],
      [prefix+'-01 任务流程','P3-普通','L3','进行中','气球套装视频（演示）','常规视频（条） 新需求','总任务数：21 任务已提交：11 剩余未提交数：10 当前任务数：10','小林',date+' 11:00:00',date+' 10:00:00',date+' 18:00:00'],
      [prefix+'-02','P3-普通','L1','未开始','宠物视频（演示）','宠物视频（条）','当前任务数：2','Mia','',date+' 12:00:00',date+' 19:00:00']
    ];
    load(demo.map(row => row.join('\t')).join('\n'),'锐酷 ERP · 演示数据（2 条）','tsv',true);
  };
  q('#wd-choose').onclick = () => q('#wd-file').click();
  q('#wd-file').onchange = async event => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    try {
      checkSize(file.size);
      const ext = file.name.split('.').pop().toLowerCase();
      if (!['csv','tsv','json'].includes(ext)) throw new Error('请选择 CSV、TSV 或 JSON 文件。');
      q('#wd-choose').disabled = q('#wd-sample').disabled = q('#wd-paste').disabled = true;
      const content = new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      load(content,file.name,ext);
    } catch (error) {
      alertUser(error instanceof TypeError ? '请将文件另存为 UTF-8 编码后重试。' : error.message);
    } finally { q('#wd-choose').disabled = q('#wd-sample').disabled = q('#wd-paste').disabled = false; }
  };
  q('#wd-paste').onclick = () => {
    alertUser();
    q('#wd-intro').hidden = true;
    q('#wd-editor').hidden = false;
    q('#wd-raw').focus();
  };
  // Browser table copies often contain unquoted newlines in cells. Read only text
  // from an inert, disconnected template and never mount the clipboard markup.
  q('#wd-raw').onpaste = event => {
    const html = event.clipboardData?.getData('text/html');
    if (!html || html.length > limit || !html.includes('需求编号')) return;
    const template = document.createElement('template');
    template.innerHTML = html;
    const table = [...template.content.querySelectorAll('table')].find(t=>t.rows[0]?.textContent.includes('需求编号'));
    if (!table || table.rows.length < 2) return;
    table.querySelectorAll('script,style,template').forEach(el=>el.remove());
    table.querySelectorAll('br').forEach(br=>br.replaceWith(' '));
    table.querySelectorAll('div,p,li').forEach(el=>el.append(' '));
    const tsv = [...table.rows].map(row=>[...row.cells].map(cell=>'"'+cell.textContent.replace(/\s+/g,' ').trim().replaceAll('"','""')+'"').join('\t')).join('\n');
    if (tsv.length > limit) return;
    event.preventDefault();
    event.target.setRangeText(tsv,event.target.selectionStart,event.target.selectionEnd,'end');
  };
  q('#wd-cancel').onclick = () => {
    alertUser();
    q('#wd-raw').value = '';
    q('#wd-editor').hidden = true;
    q('#wd-intro').hidden = false;
    q('#wd-paste').focus();
  };
  q('#wd-apply').onclick = () => {
    try {
      const raw = q('#wd-raw').value;
      checkSize(new Blob([raw]).size);
      load(raw,'粘贴的表格');
    } catch (error) { alertUser(error.message); }
  };
  // -- ERP import --
  function notifyPreview() {
    document.dispatchEvent(new CustomEvent('erp-preview',{detail:{names:names.slice(),rows:rows.map(row=>row.slice()),sample}}));
  }
  window.previewERP = text => {
    try {
      checkSize(new Blob([text]).size);
      load(text,'任务列表','tsv');
      return true;
    } catch (error) { alertUser(error.message); return false; }
  };
  const fields = [
    ['需求编号', '任务编号','设计需求编号','需求单号','设计需求单号','编号','需求ID','requestNo','requestId','单号','id'],
    ['运营', '需求发布人','发布人','需求发布者','publisher','运营人员','运营姓名','运营负责人','运营人','需求人','申请人','提交人','operator','owner'],
    ['项目类型', '任务类型','项目','项目名称','需求类型','设计项目','设计类型','projectType','project','type'],
    ['数量', '当前任务数','需求明细数','需求数量','项目数量','设计数量','个数','条数','quantity','qty','count'],
    ['开始日期', '需求开始时间','需求开始日期','需求发布时间','日期','需求日期','提交日期','创建日期','创建时间','提交时间','开始时间','startDate','date','createdAt']
  ];
  const normalizeHeader = text => text.replace(/[ⓘℹ]/g,'').normalize('NFKC').replace(/[\s_*-]|\([^)]*\)/g,'').toLowerCase();
  const normalizeNo = text => String(text ?? '').normalize('NFKC').trim().toLowerCase();
  let startColumn, statusColumn, postedColumn;
  function setupMapping(){
    const columns = names.map(normalizeHeader);
    startColumn = ['需求开始时间','需求开始日期','开始时间','开始日期','startdate'].map(name=>columns.indexOf(name)).find(i=>i>=0) ?? -1;
    postedColumn = columns.indexOf('需求发布时间');
    statusColumn = columns.indexOf('进展状态');
    q('#wd-map').replaceChildren(...fields.map(aliases => {
      const label = document.createElement('label');
      const select = document.createElement('select');
      select.setAttribute('aria-label',aliases[0]+'对应列');
      select.add(new Option('选择列…',''));
      names.forEach((name,i) => select.add(new Option((i+1) + ' · ' + name, String(i))));
      const priority = aliases[0] === '数量' ? ['当前任务数','需求明细数',...aliases] : aliases;
      for (const alias of priority) {
        const idx = columns.indexOf(normalizeHeader(alias));
        if (idx < 0) continue;
        if (columns.lastIndexOf(columns[idx]) === idx) select.value = String(idx);
        break;
      }
      if (aliases[0] === '开始日期' && postedColumn >= 0 && (startColumn >= 0 || statusColumn >= 0)) {
        select.add(new Option('开始 → 发布','auto'),1);
        select.value = 'auto';
      }
      select.onchange = validate;
      label.append(aliases[0],select);
      return label;
    }));
  }
  function parseDate(text) {
    const date = text.normalize('NFKC').replace(/[年月]/g,'-').replace(/日/g,'').replace(/\s+/g,' ').trim();
    const match = /^((?!0000)\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T ](?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-]\d\d:?\d\d)?)?$/.exec(date);
    if (!match) return '';
    const iso = match.slice(1,4).map(s => s.padStart(2,'0')).join('-');
    return Number.isFinite(Date.parse(iso)) && new Date(iso).toISOString().startsWith(iso) ? iso : '';
  }
  function statusDate(value) {
    if (!value.includes('需求开始时间')) return '';
    return parseDate(value.match(/\d{4}[-/.]\d{1,2}[-/.]\d{1,2}/)?.[0] || '');
  }
  function autoDate(row) {
    const raw = row[startColumn]?.trim() || '';
    if (raw && !/^(?:--?|未开始|未设置|暂无|0000-00-00.*)$/.test(raw)) return parseDate(raw);
    return statusDate(row[statusColumn] || '') || parseDate(row[postedColumn]);
  }
  function prepare(){
    const cols = [...host.querySelectorAll('#wd-map select')].map(el => el.value);
    const result = {add:[], preview:[], statuses:[], unknown:new Set(), duplicate:0, bad:0, months:new Map(), error:''};
    if (cols.includes('') || new Set(cols).size !== fields.length) {
      result.error = '请为五个字段分别选择不同的列';
      return result;
    }
    const old = readData('stats.rows'), operators = readData('stats.operators'), prices = scores();
    if (['stats.rows','stats.operators','stats.config'].some(key=>readErrors.has(key))){
      result.error = '本地数据读取异常，已暂停导入';
      return result;
    }
    const seen = new Set(old.map(row => normalizeNo(row.requestNo)));
    const namesSet = new Set(operators.map(name=>name.trim()));
    const newNames = [];
    for (const row of matched) {
      const [no,person,project,n,date] = cols.map(index => index === 'auto' ? autoDate(row) : row[index].trim());
      const requestNo = no.replace(/任务流程\s*$/,'').trim();
      const operator = person.replace(/[\n\r]+/g,' ').trim();
      const type = project.replace(/新需求/g,'').replace(/\s*[（(]\s*(?:条|张|个|份|套|件|次|组|支|款)\s*[）)]\s*$/,'').trim();
      const key = normalizeNo(requestNo);
      const count = n.normalize('NFKC');
      const qtyText = count.match(/当前任务数\s*:?\s*(\d+(?:\.\d+)?)(?![.\d])/)?.[1] ?? count;
      const quantity = Number(qtyText);
      const startDate = parseDate(date) || statusDate(date);
      result.preview.push([requestNo,operator,type,qtyText,startDate || date]);
      let status = '';
      if (!key || !operator || !type) status = '字段为空';
      else if (seen.has(key)) status = '编号重复';
      else if (operator.length > 60 || requestNo.length > 256 || type.length > 256) status = '字段过长';
      else if ([operator,requestNo,type].some(s=>/[\u0000-\u001f\u007f]/.test(s))) status = '含控制符';
      else if (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(qtyText) || !(quantity > 0 && quantity <= Number.MAX_SAFE_INTEGER)) status = '数量无效';
      else if (!startDate) status = '日期无效';
      if (status) {
        if (status === '编号重复') result.duplicate++;
        else result.bad++;
        result.statuses.push(status);
        continue;
      }
      seen.add(key);
      if (!namesSet.has(operator)) { namesSet.add(operator); newNames.push(operator); }
      const month = startDate.slice(0,7);
      result.months.set(month, (result.months.get(month) || 0) + 1);
      if (!prices.has(type)) result.unknown.add(type);
      result.statuses.push(prices.has(type) ? '可导入' : '可导入 · 0分');
      result.add.push({requestNo,operator,type,quantity,startDate,month,doneDate:'',needShoot:'无需'});
    }
    result.old = old;
    result.operators = operators;
    result.newNames = newNames;
    return result;
  }
  const summary = p => '可导入 ' + p.add.length + ' 条 · 跳过重号 ' + p.duplicate + ' 条 · 无效 ' + p.bad + ' 条';
  const warning = p => p.unknown.size ? '未匹配计分规则，暂计 0 分：' + [...p.unknown].slice(0,3).map(t=>t.length>20?t.slice(0,20)+'…':t).join('、') + (p.unknown.size>3 ? '等 '+p.unknown.size+' 类' : '') : '';
  function validate(){
    plan = prepare();
    const dateChoice = q('#wd-map label:last-child select').value;
    q('#wd-mapping-help').textContent = (dateChoice === 'auto' ? '优先用需求开始时间，未开始则用需求发布时间。' : '所选日期作为开始日期，按月归档。') + '需求明细数只取当前任务数。';
    q('#wd-tally').textContent = plan.error || summary(plan);
    q('#wd-info').textContent = plan.error ? '请核对表头与下方的原始数据。' : warning(plan) || (plan.bad ? '请检查缺失项、正数数量及年/月/日格式。' : '按开始日期归月，只追加新编号。');
    q('#wd-info').classList.toggle('wd-caution',!!plan.unknown.size || !!plan.bad);
    q('#wd-import').disabled = !plan.add.length;
    draw();
  }
  const fingerprint = p => JSON.stringify([p.add,p.duplicate,p.bad,[...p.unknown],p.newNames]);
  q('#wd-import').onclick = () => {
    validate();
    const reviewed = plan;
    if (!reviewed.add.length) return;
    const months = [...reviewed.months.keys()].sort();
    const latest = months[months.length-1];
    const details = months.map(m => monthTitle(m)+' '+reviewed.months.get(m)+' 条').join('、');
    const first = reviewed.add[0];
    const guidance = [
      summary(reviewed),
      details,
      '首条记录 · '+[first.requestNo,first.operator,first.type,first.quantity,first.startDate].join(' / '),
      warning(reviewed),
      '只追加以上筛选结果中的有效需求，已有记录不变。新增运营 '+reviewed.newNames.length+' 人。拍摄默认无需，完成日期留空。',
      '导入后保存在本机。'
    ].filter(Boolean).map(t=>'<p class="hint" style="overflow-wrap:anywhere">'+esc(t)+'</p>').join('');
    openModal(sample ? '确认将演示数据加入需求统计？' : '确认追加到需求统计？',guidance,()=>{
      const now = prepare();
      if (now.error || fingerprint(now) !== fingerprint(reviewed)) {
        closeModal(); validate(); toast('本地数据已变化，请重新核对'); return;
      }
      const all = [...now.old,...now.add.map(item=>({...item,id:uid()}))];
      if (now.newNames.length && !writeData('stats.operators',[...now.operators,...now.newNames])) return;
      if (!writeData('stats.rows',all)) {
        if (now.newNames.length) writeData('stats.operators',now.operators);
        toast('导入失败，请检查本地存储空间');
        return;
      }
      closeModal();
      validate();
      switchTab('stats');
      setMonth(latest);
      document.querySelector('#stats-rows tr:last-child')?.scrollIntoView({block:'nearest'});
      toast('已追加 '+now.add.length+' 条需求 · '+months.length+' 个月');
    },sample ? '确认导入示例' : '确认追加');
  };
  // Existing records or score rules may change while the user visits another tab.
  new MutationObserver(() => {
    if (!host.hidden && !q('#wd-result').hidden) validate();
  }).observe(host,{attributes:true,attributeFilter:['hidden']});
  document.addEventListener('keydown',event => {
    if (host.hidden || !host.getClientRects().length || document.querySelector('dialog[open]')) return;
    if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'f' && !q('#wd-result').hidden) {
      event.preventDefault(); event.stopPropagation(); q('#wd-query').select();
    }
  },true);
})();

