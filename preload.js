// 预加载脚本：在渲染进程里安全地暴露少量系统能力
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  openERP: (fresh = false) => ipcRenderer.invoke('erp-open', fresh === true),
  erpCommand: ({ kind, id, status }) => ipcRenderer.send('erp-command', { kind, id, status }),
  onERP: cb => ipcRenderer.on('erp-event', (_event, data) => cb(data)),
  getBaiduStatus: () => ipcRenderer.invoke('baidu-status'),
  saveBaiduSettings: ({ appid, secret }) => ipcRenderer.invoke('baidu-save', { appid, secret }),
  clearBaiduSettings: () => ipcRenderer.invoke('baidu-clear'),
  translateBaidu: ({ id, text, from, to }) => ipcRenderer.invoke('baidu-translate', { id, text, from, to }),
  cancelBaidu: id => ipcRenderer.send('baidu-cancel', id),
  copyText: (text) => ipcRenderer.invoke('copy-text', text),
  openUrl: (url) => ipcRenderer.invoke('open-url', url),
  minimize: () => ipcRenderer.invoke('window-minimize'),
  hide: () => ipcRenderer.invoke('window-hide'),
  close: () => ipcRenderer.invoke('window-close'),
  showPanel: () => ipcRenderer.invoke('window-show-panel'),
  toggleOnTop: () => ipcRenderer.invoke('window-toggle-ontop'),
  toggleMode: () => ipcRenderer.invoke('window-toggle-mode'),
  beginDrag: (left, top, fromMenu = false) => ipcRenderer.invoke('ball-begin-drag', left, top, fromMenu),
  endDrag: () => ipcRenderer.send('ball-end-drag'),
  getBallPos: () => ipcRenderer.invoke('ball-get-pos'),
  setBallPos: (x, y) => ipcRenderer.send('ball-set-pos', x, y),
  openBallMenu: hover => ipcRenderer.invoke('ball-menu-open', !!hover),
  closeBallMenu: () => ipcRenderer.invoke('ball-menu-close'),
  ballContextMenu: () => ipcRenderer.send('ball-context-menu'),
  onBallMenuLayout: (cb) => ipcRenderer.on('ball-menu-layout', (e, layout) => cb(layout)),
  onBallMenuCursor: cb => ipcRenderer.on('ball-menu-cursor', (e, point) => cb(point)),
  onModeChanged: (cb) => ipcRenderer.on('mode-changed', (e, m) => cb(m))
});
