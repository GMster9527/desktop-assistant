// 保留原来的统计范围：每一行都计入合计，未设置分值的类型计 0 分。
const fmt = n => String(Math.round(n * 100) / 100);
const rowsBox = $('#stats-rows');
const filter = $('#query-stats');

function scores() {
  const prices = new Map();
  for (const c of readData('stats.config')) {
    if (!prices.has(c.type)) prices.set(c.type, Number(c.score) || 0);
  }
  return prices;
}
function points(row, prices) {
  return (prices.get(row.type) || 0) * (Number(row.quantity) || 0);
}

function options(list, selected) {
  return list.map(value =>
    `<option value="${esc(value)}"${value === selected ? ' selected' : ''}>${esc(value) || '—'}</option>`
  ).join('');
}

const todayKey = () => {
  const date = new Date();
  return [date.getFullYear(), date.getMonth()+1, date.getDate()].map(v=>String(v).padStart(2,'0')).join('-');
};
const currentKey = () => todayKey().slice(0,7);
const monthTitle = key => key.slice(0,4)+'年'+Number(key.slice(5))+'月';
const monthKey = (year, m) => String(year).padStart(4,'0')+'-'+String(m).padStart(2,'0');
let selectedMonth = currentKey();
const monthOf = row => row.startDate?.slice(0,7) || row.month || row.doneDate?.slice(0,7) || currentKey();
const forMonth = (rows=readData('stats.rows')) => rows.filter(r=>monthOf(r)===selectedMonth);
const targetScore = () => readData('stats.goals')[selectedMonth] || 100;
const idPrefix = month => month.slice(2).replace('-','') + '-';
function nextNumber(month,rows) {
  const prefix = idPrefix(month);
  const used = new Set(rows.map(row=>row.requestNo));
  let n = 1;
  while (used.has(prefix + String(n).padStart(3,'0'))) n++;
  return prefix + String(n).padStart(3,'0');
}
function normalizeStats(){
  const rows = readData('stats.rows');
  if (readErrors.has('stats.rows')) return;
  // 从旧版自由输入的运营姓名初始化下拉名单，只在缺少该键时迁移。
  // 用户主动清空的名单存为 []，下次启动也要保留。
  try {
    if (localStorage.getItem('stats.operators') === null && rows.length) {
      const names = rows.map(row => typeof row.operator === 'string' ? row.operator.trim() : '');
      writeData('stats.operators', [...new Set(names.filter(Boolean))]);
    }
  } catch {
    storageError();
  }
  let changed = false;
  for (const row of rows) {
    if (!row.month || (row.startDate && row.month !== monthOf(row))) {
      row.month = monthOf(row);
      changed = true;
    }
    if (row.requestNo == null) {
      row.requestNo = nextNumber(row.month,rows);
      changed = true;
    }
  }
  if(changed) writeData('stats.rows',rows);
}
function setMonth(key) {
  if(!/^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(key)) return;
  selectedMonth = key;
  clearFilter();
  $('#stats-table-wrap').scrollTop=0;
}
function monthStep(direction){
  const [year,m] = selectedMonth.split('-').map(Number);
  const i = m-1+direction;
  setMonth(monthKey(year+Math.floor(i/12),1+(i+12)%12));
}
$('#prev-month').onclick = ()=>monthStep(-1);
$('#next-month').onclick = ()=>monthStep(1);
$('#this-month').onclick = ()=>setMonth(currentKey());
$('#choose-month').onclick = () => {
  let year = Number(selectedMonth.slice(0,4));
  const rows = readData('stats.rows');
  openModal('选择月份',`<div class="year-steps">
      <button type="button" class="btn" aria-label="上一年" id="prev-year">${icon('right')}</button>
      <strong id="which-year"></strong>
      <button type="button" class="btn" aria-label="下一年" id="next-year">${icon('right')}</button>
    </div><div id="months"></div>
    <div class="month-foot"><span>按开始日期归月</span><button type="button" class="btn" id="go-to-now">回到本月</button></div>`,null);
  const renderMonths=()=>{
    $('#which-year').textContent=year+'年';
    $('#prev-year').disabled=year<=1;
    $('#next-year').disabled=year>=9999;
    const counts = new Map();
    for(const row of rows) counts.set(monthOf(row),(counts.get(monthOf(row))||0)+1);
    $('#months').innerHTML=Array.from({length:12},(_,i)=>{
      const key=monthKey(year,i+1), count=counts.get(key);
      return `<button type="button" data-month="${key}" aria-pressed="${selectedMonth===key}">
        ${i+1}月<small>${count?count+' 项':'—'}</small></button>`;
    }).join('');
  };
  $('#prev-year').onclick=()=>{year--;renderMonths();};
  $('#next-year').onclick=()=>{year++;renderMonths();};
  $('#go-to-now').onclick=()=>{closeModal();setMonth(currentKey());};
  $('#months').onclick=e=>{
    const which=e.target.closest('button')?.dataset.month;
    if (which) { closeModal();setMonth(which); }
  };
  renderMonths();
};

const hike = createProgressCard();

function dateField(key,label,value){
  let day = value ? value.slice(5).replace('-','/') : key==='startDate' ? '选日期':'待完成';
  if(value && value.slice(0,4)!==selectedMonth.slice(0,4)) day=value.slice(2).replaceAll('-','/');
  return `<button type="button" data-datefield="${key}" class="date-chip ${value?'set':''}"
    aria-label="${label} ${value||'未填'}" title="${value||label}" aria-haspopup="dialog">${icon('calendar')}${esc(day)}</button>`;
}
function chooseDate(btn){
  const id=btn.closest('tr').dataset.id, key=btn.dataset.datefield;
  const row=readData('stats.rows').find(r=>r.id===id);
  if(!row)return;
  window.pickDate(btn,{value:row[key],month:selectedMonth,label:key==='startDate'?'开始日期':'完成日期',
    onChange(value){
      const rows=readData('stats.rows');
      const record=rows.find(r=>r.id===id);
      if(!record)return;
      record[key]=value;
      if(key==='startDate') record.month=value?value.slice(0,7):selectedMonth;
      if(!writeData('stats.rows',rows))return;
      if(monthOf(record)!==selectedMonth){
        setMonth(monthOf(record));
        toast('该需求已归入'+monthTitle(selectedMonth));
      }else renderStats();
      const tr=[...rowsBox.rows].find(tr=>tr.dataset.id===id);
      tr?.querySelector(`[data-datefield="${key}"]`)?.focus();
    }
  });
}

function operatorField(value,operators){
  const list=operators.slice();
  if(value && !list.includes(value)) list.push(value);
  return `<select data-f="operator" aria-label="运营" title="${esc(value||'选择运营')}">
    <option value="">请选择</option>${options(list,value)}</select>`;
}
function operatorRow(value=''){
  return `<div class="op-row"><input aria-label="运营姓名" placeholder="输入姓名或昵称" required maxlength="60" value="${esc(value)}">${iconButton('delete','移除运营','trash')}</div>`;
}
$('#operator-settings').onclick=()=>{
  const operators=readData('stats.operators');
  openModal('运营名单',`<p class="hint">这份名单用于所有月份的下拉选择。改名或移除人员会保留原有需求中的姓名。</p>
    <div id="op-rows">${operators.length? operators.map(operatorRow).join(''):operatorRow()}</div>
    <button type="button" id="op-add" class="btn">${icon('plus')}添加运营</button>`,()=>{
    const names=[...document.querySelectorAll('#op-rows input')].map(el=>el.value.trim());
    if(names.some(n=>!n)||new Set(names).size!==names.length) return toast('姓名不能为空或重复');
    if(!writeData('stats.operators',names))return;
    closeModal();renderStats();toast('运营名单已保存');
  });
  $('#op-rows').onclick=e=>e.target.closest('.delete')?.closest('.op-row').remove();
  $('#op-add').onclick=()=>{
    $('#op-rows').insertAdjacentHTML('beforeend',operatorRow());
    $('#op-rows').lastElementChild.querySelector('input').focus();
  };
};
function openGoal(){
  const key=selectedMonth;
  openModal(monthTitle(key)+'目标',`<label class="field">目标分数<input id="goal" type="number" min="0.01" required step="0.01" value="${targetScore()}"></label>
    <p class="hint">每月默认 100 分。调整只对选中的月份生效。</p>
    <button type="button" class="btn" id="standard-goal">恢复 100 分</button>`,()=>{
    const goals=readData('stats.goals');
    goals[key]=$('#goal').valueAsNumber;
    if(!writeData('stats.goals',goals))return;
    closeModal();
    renderTotals(readData('stats.rows'),scores());
  });
  $('#standard-goal').onclick=()=>{$('#goal').value='100';};
}
$('#goal-action').onclick=openGoal;

function matches(row, query) {
  return [row.requestNo, row.startDate, row.doneDate, row.operator, row.needShoot, row.type]
    .some(value => String(value ?? '').toLowerCase().includes(query));
}

function renderStats() {
  const all = readData('stats.rows');
  const rows = forMonth(all);
  $('#clear-sample').hidden=!all.some(item=>/^seed-\d+$/.test(item.id));
  $('#month-name').textContent=monthTitle(selectedMonth);
  $('#prev-month').disabled=selectedMonth==='0001-01';
  $('#next-month').disabled=selectedMonth==='9999-12';
  $('#this-month').hidden=selectedMonth===currentKey();
  const prices = scores();
  const types = ['', ...prices.keys()];
  const query = filter.value.trim().toLowerCase();
  const operators=readData('stats.operators');
  const shown = rows.filter(row => matches(row, query));
  $('#record-count').textContent = query ? `${shown.length} / ${rows.length}` : rows.length;
  rowsBox.innerHTML = shown.map(row => {
    const unpriced = row.type && !prices.has(row.type);
    const choices = unpriced ? [...types, row.type] : types;
    return `<tr data-id="${esc(row.id)}">
      <td><input class="request-id" aria-label="需求编号" data-f="requestNo" placeholder="填写编号" title="${esc(row.requestNo)}" value="${esc(row.requestNo)}"></td>
      <td>${dateField('startDate', '开始日期', row.startDate)}</td>
      <td><select data-f="needShoot" aria-label="是否需要拍摄" class="${row.needShoot === '需要' ? 'needed' : ''}">${options(['无需','需要'], row.needShoot)}</select></td>
      <td>${dateField('doneDate', '完成日期', row.doneDate)}</td>
      <td>${operatorField(row.operator,operators)}</td>
      <td><select aria-label="项目类型" data-f="type" title="${esc(row.type)}${unpriced ? '（未设置分值）' : ''}">${options(choices, row.type)}</select></td>
      <td><input type="number" aria-label="数量" data-f="quantity" step="0.5" min="0" value="${esc(row.quantity)}" placeholder="0"></td>
      <td class="score">${fmt(points(row, prices))}</td>
      <td>${iconButton('delete', '删除记录', 'trash')}</td>
    </tr>`;
  }).join('');

  const empty = $('#stats-empty');
  empty.hidden = !!shown.length;
  if (!shown.length) {
    empty.innerHTML = query
      ? `${icon('search')}<b>没有匹配的记录</b><button class="btn">清除搜索</button>`
      : `<img src="../assets/notes.svg" alt=""><b>${monthTitle(selectedMonth)}还没有需求</b>
        <p>每月默认目标 100 分，按开始日期归月。</p>
        <button class="btn secondary">${icon('plus')}添加第一条记录</button>`;
    empty.querySelector('button').onclick = query ? clearFilter : addRow;
  }
  renderTotals(all, prices);
}

function renderTotals(allRows, prices) {
  const rows = forMonth(allRows);
  const quantity = rows.reduce((n, row) => n + Number(row.quantity || 0), 0);
  // 补偿求和，避免大量 0.65 等小数相加后让“还需”多算一条。
  let score = 0, error = 0;
  for (const row of rows) {
    const value = points(row, prices) - error;
    const next = score + value;
    error = (next - score) - value;
    score = next;
  }
  const target = targetScore();
  const gap = target - score;
  const tolerance = Number.EPSILON * Math.max(target, score) * 8;
  const reached = gap <= tolerance;
  $('#total-score').title = $('#total-score').textContent = fmt(score);
  $('#total-qty').title = $('#total-qty').textContent = fmt(quantity);
  $('#target-label').textContent = `/ ${target} 分`;
  const footer = $('#stats-footer');
  const percent = Math.max(0, score / target * 100);
  const display = reached ? Math.max(100, Math.round(percent * 10) / 10) : Math.min(99.9,Math.round(percent * 10) / 10);
  $('#completion').textContent = display + '%';
  $('.climb-meta').dataset.remaining = reached ? '目标已达成' : '还差 '+(fmt(gap)==='0'?'<0.01':fmt(gap))+' 分';
  rankUpdate(score,target,percent);
  hike(reached ? 1 : Math.min(.999,percent / 100));
  if (reached) {
    footer.innerHTML = `<span class="success">${icon('checkCircle')}本月目标已达成</span>
      <span>本月得分 <b>${fmt(score)}</b> 分</span>`;
    return;
  }
  const eligible = [...prices.keys()].filter(key => prices.get(key) > 0);
  const saved = readData('stats.estimate');
  const type = eligible.includes(saved) ? saved : eligible[0];
  let estimate = '请在计分设置中添加正分值类型';
  if (type) {
    // 消除小数运算对整数边界的微小误差，然后向上取整到整条。
    const count = Math.max(1, Math.ceil((gap - tolerance) / prices.get(type)));
    estimate = `按 <select id="estimate" aria-label="估算项目类型">${options(eligible, type)}</select> 还需 <b>${count}</b> 条`;
  }
  footer.innerHTML = `<span>${icon('target')}距目标还差 <b>${fmt(gap) === '0' ? '&lt;0.01' : fmt(gap)}</b> 分</span>
    <span>${estimate}</span>`;
}

$('#stats-footer').onchange = event => {
  if (writeData('stats.estimate', event.target.value)) renderTotals(readData('stats.rows'), scores());
};

function addRow() {
  const rows = readData('stats.rows');
  rows.push({
    id: uid(), month:selectedMonth, requestNo:nextNumber(selectedMonth,rows),
    startDate: selectedMonth===currentKey()?todayKey():selectedMonth+'-01', doneDate: '', needShoot: '无需', operator: '',
    type: readData('stats.config')[0]?.type || '', quantity: ''
  });
  if (!writeData('stats.rows', rows)) return;
  clearFilter();
  const row = rowsBox.lastElementChild;
  row.scrollIntoView({ block: 'nearest' });
  row.querySelector('[data-f=requestNo]').select();
}

rowsBox.oninput = event => {
  const input = event.target;
  const key = input.dataset.f;
  if (!key) return;
  const tr = input.closest('tr');
  const rows = readData('stats.rows');
  const row = rows.find(r => r.id === tr.dataset.id);
  if (!row) return;
  if (input.validity.badInput || input.validity.rangeUnderflow) return;
  if (key === 'quantity' && input.value && !Number.isFinite(input.valueAsNumber)) return;
  row[key] = key === 'quantity' && input.value ? input.valueAsNumber : input.value;
  if (!writeData('stats.rows', rows)) {
    renderStats();
    return;
  }
  if (key === 'needShoot') input.classList.toggle('needed', input.value === '需要');
  if (key === 'requestNo' || key === 'operator') input.title=input.value;
  if (key === 'type') input.title = input.value;
  if (key === 'type' || key === 'quantity') {
    const prices = scores();
    tr.querySelector('.score').textContent = fmt(points(row, prices));
    renderTotals(rows, prices);
  }
};

rowsBox.onfocusout = event => {
  const input = event.target;
  if (!input.dataset.f) return;
  if (input.validity.badInput || input.validity.rangeUnderflow) {
    const row = readData('stats.rows').find(r => r.id === input.closest('tr').dataset.id);
    input.value = row?.[input.dataset.f] ?? '';
    toast('输入无效，已恢复原值');
  }
  if (filter.value.trim()) {
    // 等用户离开整行再重查，避免输入中途跳焦点。
    const tr = input.closest('tr');
    setTimeout(() => {
      if (!tr.isConnected || tr.contains(document.activeElement)) return;
      const row = readData('stats.rows').find(r => r.id === tr.dataset.id);
      if (row && !matches(row, filter.value.trim().toLowerCase())) renderStats();
    }, 0);
  }
};

rowsBox.onclick = event => {
  const date = event.target.closest('[data-datefield]');
  if(date) return chooseDate(date);
  const del = event.target.closest('.delete');
  if (!del) return;
  const id = del.closest('tr').dataset.id;
  const row = readData('stats.rows').find(r => r.id === id);
  confirmDelete([row.requestNo,row.startDate, row.operator, row.type].filter(Boolean).join(' · ') || '这条记录', () => {
    if (!writeData('stats.rows', readData('stats.rows').filter(r => r.id !== id))) return false;
    renderStats();
    return true;
  });
};

function findStats() {
  $('#filter-bar').hidden = false;
  $('#find-stats').setAttribute('aria-expanded', true);
  filter.select();
}
function clearFilter() {
  filter.value = '';
  $('#filter-bar').hidden = true;
  $('#find-stats').setAttribute('aria-expanded', false);
  renderStats();
}
$('#find-stats').onclick = () => $('#filter-bar').hidden ? findStats() : clearFilter();
$('#clear-filter').onclick = clearFilter;
filter.oninput = renderStats;
$('#add-row').onclick = addRow;

function configRow({ type = '', score = '' } = {}) {
  return `<div class="score-row">
    <input class="s-type" aria-label="项目类型" value="${esc(type)}" placeholder="项目类型" required>
    <input class="s-score" aria-label="每条分值" value="${esc(score)}" type="number" min="0" step="any" placeholder="每条分值" required>
    ${iconButton('delete', '移除类型', 'trash')}
  </div>`;
}
$('#stats-settings').onclick = () => {
  openModal('计分设置', `
    <p class="hint">分数 = 每条分值 × 数量。保存后所有记录都会重新计分。删除或改名后，未匹配的旧类型按 0 分计算。</p>
    <div class="score-row labels"><span>项目类型</span><span>每条分值</span></div>
    <div id="score-rows">${readData('stats.config').map(configRow).join('')}</div>
    <button type="button" class="btn" id="s-add">${icon('plus')}添加类型</button>
  `, () => {
    const config = Array.from(document.querySelectorAll('.score-row:not(.labels)'), el => ({
      type: el.querySelector('.s-type').value.trim(), score: el.querySelector('.s-score').valueAsNumber
    }));
    const seen = new Set(config.map(c => c.type));
    if (seen.size !== config.length || seen.has('')) return toast('类型名称不能为空或重复');
    if (!writeData('stats.config', config)) return;
    closeModal();
    renderStats();
    toast('计分设置已保存');
  });
  $('#s-add').onclick = () => {
    $('#score-rows').insertAdjacentHTML('beforeend', configRow());
    $('#score-rows').lastElementChild.querySelector('input').focus();
  };
  $('#score-rows').onclick = event => event.target.closest('.delete')?.closest('.score-row').remove();
};
$('#clear-sample').onclick=()=> {
  openModal('清除示例需求？','<p class="hint">仅移除各月预置的示例需求（包括对示例的修改）。自行新增的需求、月度目标和运营名单会保留。</p>',()=>{
    if(!writeData('stats.rows',readData('stats.rows').filter(row=>!/^seed-\d+$/.test(row.id))))return;
    closeModal();clearFilter();toast('示例需求已清除');
  },'清除示例');
};
normalizeStats();
renderStats();
