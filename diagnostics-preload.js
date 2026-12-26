'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('diagnostics', {
  read: () => ipcRenderer.invoke('diagnostics', 'read'),
  copy: () => ipcRenderer.invoke('diagnostics', 'copy')
});
