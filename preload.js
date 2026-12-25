// 预加载脚本：在渲染进程里安全地暴露少量系统能力
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  copyText: (text) => ipcRenderer.invoke('copy-text', text),
  openUrl: (url) => ipcRenderer.invoke('open-url', url),
  minimize: () => ipcRenderer.invoke('window-minimize'),
  close: () => ipcRenderer.invoke('window-close'),
  toggleOnTop: () => ipcRenderer.invoke('window-toggle-ontop'),
  toggleMode: () => ipcRenderer.invoke('window-toggle-mode'),
  beginDrag: () => ipcRenderer.invoke('ball-begin-drag'),
  endDrag: () => ipcRenderer.send('ball-end-drag'),
  getBallPos: () => ipcRenderer.invoke('ball-get-pos'),
  setBallPos: (x, y) => ipcRenderer.send('ball-set-pos', x, y),
  ballContextMenu: () => ipcRenderer.send('ball-context-menu'),
  onModeChanged: (cb) => ipcRenderer.on('mode-changed', (e, m) => cb(m))
});
