// 文案、网页和备忘共用列表，保留各自的旧字段及单击行为。
const collections = {
  snippets: { name: '文案', action: '复制', symbol: 'copy', help: '保存常用文字，点击卡片即可复制。' },
  links: { name: '网页', action: '打开', symbol: 'open', help: '保存常用网址，点击卡片即可在默认浏览器打开。' },
  memos: { name: '备忘', action: '编辑', symbol: 'edit', help: '记下待办和想法，点击卡片即可继续编辑。' }
};

const queryList = $('#query-list');
const listBox = $('#items');
function renderCollection() {
  const meta = collections[current];
  const list = readData(current);
  const query = queryList.value.trim().toLowerCase();
  const visible = list.filter(item => [item.name, item.title, item.content, item.url, item.time]
    .some(field => field?.toLowerCase().includes(query)));
  visible.sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned));
  $('#collection-heading').innerHTML = `${modules[current]}<span class="count">${visible.length}</span>`;
  $('#add-item').innerHTML = icon('plus') + '添加' + meta.name;
  queryList.placeholder = '搜索' + meta.name;
  listBox.className = current;
  if (!visible.length) {
    listBox.innerHTML = `<div class="empty">
      ${query ? icon('search') : '<img src="../assets/notes.svg" alt="">'}
      <b>${query ? '没有匹配的' : '还没有'}${meta.name}</b>
      ${query ? '' : `<p>${meta.help}</p>`}
      <button class="btn secondary" data-action="empty">${query ? '清除搜索' : icon('plus') + '添加' + meta.name}</button>
    </div>`;
    return;
  }
  listBox.innerHTML = visible.map(item => {
    const title = item.name || item.title || '未命名';
    return `<article data-id="${esc(item.id)}">
      <div class="item-head">
        <span class="tile">${icon(current)}</span>
        <strong title="${esc(title)}">${esc(title)}</strong>
        ${iconButton('pin', item.pinned ? '取消置顶' : '置顶卡片', 'pin', !!item.pinned)}
        ${current === 'memos' ? '' : iconButton('edit', '编辑', 'edit')}
        ${iconButton('delete', '删除', 'trash')}
      </div>
      <p>${esc(item.url || item.content)}</p>
      <div class="item-foot">
        <span>${item.time ? icon('clock') + esc(item.time) : ''}</span>
        <button data-action="primary" aria-label="${meta.action}${esc(title)}">${icon(meta.symbol)}${meta.action}</button>
      </div>
    </article>`;
  }).join('');
}

function normalizeUrl(raw) {
  const value = raw.trim();
  if (!value || /[\s\\]/.test(value)) return null;
  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(value) && !/^[^/?#]+:\d+(?:[/?#]|$)/.test(value);
  const url = hasScheme ? value : 'https://' + value;
  if (!/^https?:\/\/[^/]/i.test(url) || !URL.canParse(url)) return null;
  const parsed = new URL(url);
  return parsed.hostname && !parsed.username && !parsed.password ? parsed.href : null;
}

function editItem(item) {
  const key = current;
  const link = key === 'links';
  const title = item?.name || item?.title || '';
  const heading = (item ? '编辑' : '添加') + collections[key].name;
  openModal(heading, `
    <label class="field">${link ? '名称' : '标题'}
      <input id="item-title" value="${esc(title)}" placeholder="${link ? '例如 飞书表格' : '输入标题'}">
    </label>
    <label class="field">${link ? '网址' : '内容'}
      ${link ? `<input id="item-value" value="${esc(item?.url)}" placeholder="https://example.com" required>`
        : `<textarea id="item-value" rows="7" placeholder="输入内容…"></textarea>`}
    </label>
    <p class="hint">按 Ctrl + Enter 保存</p>
  `, () => {
    const name = $('#item-title').value.trim();
    const content = $('#item-value').value;
    const draft = item ? { ...item } : { id: uid() };
    if (link) {
      draft.url = normalizeUrl(content);
      if (!draft.url) return toast('请输入有效的 HTTP 或 HTTPS 网址');
      draft.name = name || new URL(draft.url).hostname;
    } else {
      if (!content.trim() && (key === 'snippets' || !name)) return toast('请填写内容');
      draft.title = name || '未命名';
      draft.content = content;
      if (key === 'memos') draft.time = new Date().toLocaleString('zh-CN', { hour12: false });
    }
    const list = readData(key);
    if (item) list[list.findIndex(x => x.id === item.id)] = draft;
    else list.unshift(draft);
    if (!writeData(key, list)) return;
    closeModal();
    if (current === key) {
      queryList.value = '';
      renderCollection();
      Array.from(listBox.children).find(el => el.dataset.id === draft.id)?.scrollIntoView({ block: 'nearest' });
    }
    toast('已保存');
  });
  // 用 value 回填正文，保留开头的换行，并避免将用户文本解析成 HTML。
  if (!link) $('#item-value').value = item?.content ?? '';
}

queryList.oninput = renderCollection;
$('#add-item').onclick = () => editItem();
listBox.onclick = async event => {
  const action = event.target.closest('button')?.dataset.action;
  if (action === 'empty') {
    if (!queryList.value.trim()) return editItem();
    queryList.value = '';
    return renderCollection();
  }
  const card = event.target.closest('article');
  if (!card) return;
  const key = current;
  const list = readData(key);
  const item = list.find(x => x.id === card.dataset.id);
  if (!item) return;
  if (action === 'delete') {
    confirmDelete(item.name || item.title || '未命名', () => {
      if (!writeData(key, list.filter(x => x !== item))) return false;
      if (current === key) renderCollection();
      return true;
    });
  } else if (action === 'pin') {
    item.pinned = !item.pinned;
    if (writeData(key, list)) {
      renderCollection();
      if (item.pinned) listBox.scrollTop = 0;
    }
  } else if (action === 'edit' || key === 'memos') {
    editItem(item);
  } else {
    try {
      if (key === 'snippets') {
        toast(await bridge.copyText(item.content) ? '文案已复制' : '复制失败');
      } else {
        const url = normalizeUrl(item.url);
        if (!url || !await bridge.openUrl(url)) toast('无法打开，请检查网址');
      }
    } catch {
      toast(key === 'links' ? '浏览器打开失败' : '复制失败');
    }
  }
};
