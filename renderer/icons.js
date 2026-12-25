// 24 × 24 的本地图标。调用处只传固定的图标名。
const paths = {
  calendar:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7 3v4m10-4v4M3 10h18M8 15h2m4 0h2',
  team:'M10 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM3 20v-1a5 5 0 0 1 5-4h4a5 5 0 0 1 5 4v1M17 5a3.5 3.5 0 0 1 0 6.5M19 15a4 4 0 0 1 3 4v1',
  translate: 'M2 5h12M8 2v3m4 0c-.5 5.2-4.2 9.2-9.2 11.3M5 8c1.3 2.7 3.1 4.6 5.3 6M12 21l4.6-11h.8L22 21m-8-4h6',
  swap: 'M3 8h17l-4-4m5 12H4l4 4',
  stats: 'M4 20h16M6 16v-5m6 5V4m6 12V8',
  snippets: 'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-6-6ZM14 3v6h6M8 12h8m-8 4h5',
  links: 'M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2m3 4a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
  memos: 'M8 2v4m8-4v4M5 4h14a2 2 0 0 1 2 2v10l-5 5H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM15 21v-6h6M7 10h9m-9 4h4',
  hide: 'M4 14v5h16v-5M12 3v11m-5-5 5 5 5-5',
  database: 'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0',
  moon: 'M20.9 13.1A9 9 0 0 1 10.9 3a9 9 0 1 0 10 10.1Z',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5',
  pin: 'M14 3l7 7-2 2-2-1-4 5v3l-8-8h3l5-4-1-2 2-2ZM9 15l-6 6',
  minus: 'M5 12h14',
  close: 'M5 5l14 14M5 19 19 5',
  plus: 'M5 12h14M12 5v14',
  search: 'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 5 5',
  sliders: 'M3 7h4m4 0h10M3 17h10m4 0h4M7 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0Zm6 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0Z',
  target: 'M20.8 10a9 9 0 1 1-6.8-6.8M17 12a5 5 0 1 1-5-5m0 5 5-5m0 0V4l3-2v3h3l-3 3-3-1Z',
  trash: 'M3 6h18M9 6V3h6v3M5 6l1 13a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-13m-9 4v7m4-7v7',
  edit: 'M4 20l5-1L21 7l-4-4L5 15l-1 5ZM14 6l4 4',
  copy: 'M9 9h12v12H9ZM15 5V3H3v12h2',
  open: 'M13 4h7v7m0-7L10 14m-1-9H4v15h15v-5',
  checkCircle: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM8 12l3 3 5-6',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l3 2',
  download: 'M4 16v4h16v-4M12 3v12m-5-5 5 5 5-5',
  upload: 'M4 16v4h16v-4M12 15V3M7 8l5-5 5 5',
  right: 'M9 6l6 6-6 6',
  down: 'M6 9l6 6 6-6'
};

function icon(name) {
  return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
}

function iconButton(action, label, name, pressed) {
  const toggle = pressed == null ? '' : ` aria-pressed="${pressed}"`;
  return `<button type="button" class="icon-btn ${action}" data-action="${action}" title="${label}" aria-label="${label}"${toggle}>${icon(name)}</button>`;
}
