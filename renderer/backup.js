// 备份只包含业务数据。主题、窗口位置等设备偏好不参与迁移。
(() => {
  const isText = value => typeof value === 'string';
  const nonNegative = value => Number.isFinite(value) && value >= 0;
  const isMonth = value => isText(value) && /^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(value);
  const isDate = value => value === '' || (isText(value) && /^\d{4}-\d\d-\d\d$/.test(value)
    && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value));
  const isWeb = url => isText(url) && /^https?:\/\//i.test(url) && URL.canParse(url);
  const card = item => item.pinned === undefined || typeof item.pinned === 'boolean';

  const checks = {
    'stats.config': c => isText(c.type) && c.type.trim() && nonNegative(c.score),
    'stats.rows': r => isDate(r.startDate) && isDate(r.doneDate)
      && ['需要', '无需'].includes(r.needShoot) && isText(r.operator)
      && (r.requestNo === undefined || isText(r.requestNo))
      && (r.month === undefined || isMonth(r.month))
      && isText(r.type) && (r.quantity === '' || nonNegative(r.quantity)),
    snippets: s => card(s) && isText(s.title) && isText(s.content),
    links: l => card(l) && isText(l.name) && isWeb(l.url),
    memos: m => card(m) && isText(m.title) && isText(m.content) && isText(m.time)
  };
  const keys = [...Object.keys(checks), 'stats.goal', 'stats.estimate', 'stats.goals', 'stats.operators'];

  function valid(data) {
    if (!data || !nonNegative(data['stats.goal']) || !isText(data['stats.estimate'])) return false;
    const goals = data['stats.goals'];
    if (!goals || typeof goals !== 'object' || Array.isArray(goals)
      || !Object.entries(goals).every(([month, goal]) => isMonth(month) && Number.isFinite(goal) && goal > 0)) return false;
    const names = data['stats.operators'];
    if (!Array.isArray(names) || !names.every(name => isText(name) && name.trim())
      || new Set(names.map(name => name.trim())).size !== names.length) return false;
    return Object.entries(checks).every(([key, check]) => {
      const seen = new Set();
      return Array.isArray(data[key]) && data[key].every(item => {
        if (!item || !check(item)) return false;
        const id = key === 'stats.config' ? item.type : item.id;
        if (!isText(id) || !id.trim() || seen.has(id)) return false;
        seen.add(id);
        return true;
      });
    });
  }

  function download() {
    const data = Object.fromEntries(keys.map(key => [key, readData(key)]));
    if (keys.some(key => readErrors.has(key))) return toast('原数据读取异常，无法导出完整备份');
    const exportedAt = new Date().toISOString();
    const json = JSON.stringify({ app: 'desktop-assistant', version: 1, exportedAt, data });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    link.download = 'desktop-assistant-' + exportedAt.slice(0, 19).replace(/:/g, '-') + '.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    if (!valid(data)) toast('已有数据格式异常，请检查后再用此备份恢复');
  }

  function restore(data) {
    // localStorage 没有跨键事务。先写入可释放空间的键，异常时倒序回滚。
    const applied = [];
    try {
      const changes = keys.map(key => {
        const before = localStorage.getItem(key);
        const after = JSON.stringify(data[key]);
        return { key, before, after, delta: after.length - (before?.length || 0) };
      });
      for (const change of changes.sort((a, b) => a.delta - b.delta)) {
        localStorage.setItem(change.key, change.after);
        applied.push(change);
      }
    } catch {
      try {
        for (const { key, before } of applied.reverse()) {
          if (before === null) localStorage.removeItem(key);
          else localStorage.setItem(key, before);
        }
        toast('导入失败，原数据已保留，请检查本地存储空间');
      } catch {
        toast('导入中断，未能完整恢复，请检查本地数据');
      }
      return;
    }
    closeModal();
    refreshData();
    toast('备份已恢复');
  }

  async function selectFile(event) {
    const input = event.target;
    const file = input.files[0];
    if (!file) return;
    input.value = '';
    let backup;
    try {
      backup = JSON.parse(await file.text());
    } catch {
      if (input.closest('dialog[open]')) toast('无法读取，请选择有效的 JSON 备份');
      return;
    }
    if (!input.closest('dialog[open]')) return;
    const data = backup?.data;
    if (data && typeof data === 'object') {
      if (!Object.hasOwn(data, 'stats.goal')) data['stats.goal'] = 0;
      if (!Object.hasOwn(data, 'stats.estimate')) data['stats.estimate'] = '';
      if (!Object.hasOwn(data, 'stats.goals')) data['stats.goals'] = {};
      // 仅为缺少名单的旧备份提取运营，保留用户主动清空的名单。
      if (!Object.hasOwn(data, 'stats.operators') && Array.isArray(data['stats.rows'])) {
        const names = data['stats.rows'].map(row => isText(row?.operator) ? row.operator.trim() : '');
        data['stats.operators'] = [...new Set(names.filter(Boolean))];
      }
    }
    if (backup?.app !== 'desktop-assistant' || backup.version !== 1 || !valid(data)) {
      toast('备份不兼容或数据有误，未导入');
      return;
    }
    openModal('确认覆盖本地数据？', `
      <p class="hint">将从「${esc(file.name)}」恢复以下内容</p>
      <p class="field">统计 ${data['stats.rows'].length} 条 · 文案 ${data.snippets.length} 条 · 网页 ${data.links.length} 条 · 备忘 ${data.memos.length} 条</p>
      <p class="hint">将覆盖全部月份的记录、计分设置、目标和预设运营。此操作无法撤销，建议先导出当前数据。</p>
      <button type="button" class="btn secondary" id="backup-first">${icon('download')}导出当前数据</button>
    `, () => restore(data), '确认覆盖');
    $('#backup-first').onclick = download;
  }

  $('#btn-backup').onclick = () => {
    openModal('数据备份', `
      <p class="hint">备份包含所有月份的统计与编号、计分设置、目标、预设运营、文案、网页和备忘。请妥善保管明文 JSON 文件。</p>
      <div class="backup-actions">
        <button type="button" class="btn secondary" id="backup-export">${icon('download')}导出备份</button>
        <button type="button" class="btn secondary" id="backup-import">${icon('upload')}导入备份</button>
        <input id="backup-file" type="file" accept=".json,application/json" hidden>
      </div>
    `, null);
    $('#backup-export').onclick = download;
    $('#backup-import').onclick = () => $('#backup-file').click();
    $('#backup-file').onchange = selectFile;
  };
})();
