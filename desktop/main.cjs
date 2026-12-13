const { app, BrowserWindow, Menu, Tray, dialog, ipcMain, nativeImage, powerMonitor, screen, shell } = require('electron');
const { createHash } = require('node:crypto');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { appUrl, present } = require('./notices.cjs');

const alertFile = path.join(__dirname, 'alert.html');
const alertUrl = pathToFileURL(alertFile).href;
const preferences = { nodeIntegration: false, contextIsolation: true, sandbox: true };
let mainWindow;
let alertWindow;
let tray;
let origin;
let account = '';
let current = null;
let alertReady = false;
let screenLocked = false;
let quitting = false;
let hideTimer;
const seen = new Set();

function focusMosh() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function hideAlert() {
  clearTimeout(hideTimer);
  current = null;
  if (alertWindow && !alertWindow.isDestroyed()) alertWindow.hide();
}

function setAccount(value) {
  if (typeof value !== 'string' || value.length > 190 || /[\x00-\x1f\x7f]/.test(value) || value === account) return;
  account = value;
  hideAlert();
  seen.clear();
}

function sameOrigin(url) {
  try { return new URL(url).origin === origin; } catch { return false; }
}

function fromMosh(event) {
  return mainWindow && event.sender === mainWindow.webContents
    && event.senderFrame === mainWindow.webContents.mainFrame && sameOrigin(event.senderFrame.url);
}

function fromAlert(event) {
  return alertWindow && event.sender === alertWindow.webContents
    && event.senderFrame === alertWindow.webContents.mainFrame && event.senderFrame.url === alertUrl;
}

function showAlert() {
  if (!current || !alertReady || screenLocked) return;
  const area = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  const width = Math.min(520, area.width);
  const height = Math.min(252, area.height);
  alertWindow.setBounds({
    x: area.x + Math.floor((area.width - width) / 2),
    y: area.y + Math.floor((area.height - height) / 2),
    width, height,
  });
  alertWindow.webContents.send('mosh:desktop:present', current.card);
  alertWindow.showInactive();
  clearTimeout(hideTimer);
  hideTimer = setTimeout(hideAlert, 11000);
}

function receiveNotice(event, raw) {
  if (!fromMosh(event) || !account || screenLocked || raw?.accountId !== account) return;
  const notice = present(raw);
  if (!notice || seen.has(notice.id)) return;
  seen.add(notice.id);
  if (seen.size > 512) seen.delete(seen.values().next().value);
  current = notice;
  showAlert();
}

function registerIpc() {
  ipcMain.on('mosh:desktop:account', (event, value) => { if (fromMosh(event)) setAccount(value); });
  ipcMain.on('mosh:desktop:show', receiveNotice);
  ipcMain.on('mosh:desktop:dismiss', event => { if (fromAlert(event)) hideAlert(); });
  ipcMain.on('mosh:desktop:open', event => {
    if (!fromAlert(event) || !account || !current || screenLocked) return;
    const details = { id: current.id, kind: current.card.kind };
    hideAlert();
    focusMosh();
    if (sameOrigin(mainWindow.webContents.getURL())) mainWindow.webContents.send('mosh:desktop:open-in-app', details);
  });
}

function createAlertWindow() {
  alertWindow = new BrowserWindow({
    width: 520, height: 252, show: false, frame: false, resizable: false, alwaysOnTop: true,
    skipTaskbar: true, autoHideMenuBar: true, backgroundColor: '#12181e',
    webPreferences: {
      ...preferences, preload: path.join(__dirname, 'alert-preload.cjs'),
      autoplayPolicy: 'no-user-gesture-required',
    },
  });
  alertWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  alertWindow.webContents.on('will-navigate', event => event.preventDefault());
  alertWindow.on('close', event => {
    if (!quitting) { event.preventDefault(); hideAlert(); }
  });
  alertWindow.webContents.on('did-finish-load', () => {
    alertReady = true;
    showAlert();
  });
  void alertWindow.loadFile(alertFile).catch(() => { alertReady = false; });
}

function createMoshWindow(url, icon) {
  const partition = 'persist:mosh-' + createHash('sha256').update(url.origin).digest('hex').slice(0, 24);
  mainWindow = new BrowserWindow({
    width: 1280, height: 880, show: false, title: 'MOSH ERP', icon, autoHideMenuBar: true,
    webPreferences: {
      ...preferences, partition, preload: path.join(__dirname, 'app-preload.cjs'), backgroundThrottling: false,
    },
  });
  mainWindow.webContents.on('will-navigate', event => {
    if (!sameOrigin(event.url)) event.preventDefault();
  });
  mainWindow.webContents.on('will-redirect', event => {
    if (event.isMainFrame && !sameOrigin(event.url)) event.preventDefault();
  });
  mainWindow.webContents.setWindowOpenHandler(({ url: destination }) => {
    try {
      const link = new URL(destination);
      if (link.protocol === 'https:' && !link.username && !link.password) void shell.openExternal(link.href).catch(() => {});
    } catch { /* Ignore invalid destinations. */ }
    return { action: 'deny' };
  });
  mainWindow.webContents.on('did-start-navigation', details => {
    if (details.isMainFrame && !details.isSameDocument) setAccount('');
  });
  mainWindow.webContents.on('render-process-gone', () => setAccount(''));
  const webSession = mainWindow.webContents.session;
  const allowed = new Set(['clipboard-sanitized-write']);
  const prompts = {
    media: 'هل تسمح لـ MOSH باستخدام الكاميرا أو الميكروفون؟',
    geolocation: 'هل تسمح لـ MOSH بالوصول إلى موقعك؟',
  };
  webSession.setPermissionCheckHandler((contents, permission, requestingOrigin) => (
    contents === mainWindow.webContents && sameOrigin(requestingOrigin) && allowed.has(permission)
  ));
  webSession.setPermissionRequestHandler((contents, permission, callback, details) => {
    if (contents !== mainWindow.webContents || !details.isMainFrame || !sameOrigin(details.requestingUrl)) {
      callback(false);
      return;
    }
    if (allowed.has(permission)) { callback(true); return; }
    if (!Object.hasOwn(prompts, permission)) { callback(false); return; }
    dialog.showMessageBox(mainWindow, {
      type: 'question', title: 'MOSH ERP', message: prompts[permission],
      buttons: ['سماح', 'رفض'], defaultId: 1, cancelId: 1,
    }).then(({ response }) => {
      const grant = response === 0 && sameOrigin(contents.getURL());
      if (grant) allowed.add(permission);
      callback(grant);
    }, () => callback(false));
  });
  mainWindow.on('close', event => {
    if (!quitting) { event.preventDefault(); mainWindow.hide(); }
  });
  mainWindow.once('ready-to-show', focusMosh);
  void mainWindow.loadURL(url.href).catch(() => {
    dialog.showErrorBox('MOSH ERP', 'تعذّر فتح رابط MOSH. شغّل النسخة المحلية أو تأكّد من عنوان السيرفر والاتصال.');
    app.quit();
  });
}

app.setName('MOSH ERP');
app.setAppUserModelId('com.mosh.erp.desktop');

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', focusMosh);
  app.on('before-quit', () => { quitting = true; });
  app.whenReady().then(() => {
    const value = process.argv.find(arg => arg.startsWith('--mosh-url='))?.slice(11)
      || process.env.MOSH_DESKTOP_URL || 'http://localhost:5500/';
    const url = appUrl(value);
    if (!url) {
      dialog.showErrorBox('MOSH ERP', 'استخدم رابط MOSH عبر HTTPS أو رابط النسخة المحلية على localhost.');
      app.quit();
      return;
    }
    origin = url.origin;
    const icon = nativeImage.createFromPath(path.join(__dirname, 'tray.png'));
    tray = new Tray(icon);
    tray.setToolTip('MOSH ERP');
    tray.on('click', focusMosh);
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'فتح MOSH ERP', click: focusMosh },
      { label: 'خروج', click: () => app.quit() },
    ]));
    powerMonitor.on('lock-screen', () => { screenLocked = true; hideAlert(); });
    powerMonitor.on('unlock-screen', () => { screenLocked = false; });
    Menu.setApplicationMenu(null);
    registerIpc();
    createAlertWindow();
    createMoshWindow(url, icon);
  }).catch(() => {
    dialog.showErrorBox('MOSH ERP', 'تعذّر تشغيل تطبيق سطح المكتب.');
    app.quit();
  });
}
