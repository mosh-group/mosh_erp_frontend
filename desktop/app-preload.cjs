const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('MoshDesktopAlerts', {
  supportsPrayerLeads: true,
  setAccount(accountId) {
    if (typeof accountId === 'string') ipcRenderer.send('mosh:desktop:account', accountId);
  },
  show(payload) {
    if (!payload || typeof payload !== 'object') return false;
    ipcRenderer.send('mosh:desktop:show', payload);
    return true;
  },
  onOpen(callback) {
    if (typeof callback !== 'function') return;
    ipcRenderer.on('mosh:desktop:open-in-app', (_event, details) => callback(details));
  },
});
