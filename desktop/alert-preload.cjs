const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('MoshAlertWindow', {
  onShow(callback) {
    if (typeof callback === 'function') ipcRenderer.on('mosh:desktop:present', (_event, notice) => callback(notice));
  },
  dismiss() {
    ipcRenderer.send('mosh:desktop:dismiss');
  },
  open() {
    ipcRenderer.send('mosh:desktop:open');
  },
});
