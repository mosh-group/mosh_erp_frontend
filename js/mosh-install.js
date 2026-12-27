// One install entry in More. The share receiver already registers the app worker.
(() => {
  'use strict';

  const button = document.getElementById('moshInstall');
  const help = document.getElementById('moshInstallHelp');
  const installNow = document.getElementById('moshInstallNow');
  const standalone = matchMedia('(display-mode: standalone), (display-mode: window-controls-overlay)');
  let offer = null;
  let installed = false;

  function refresh() {
    button.hidden = installed || standalone.matches || navigator.standalone === true;
    installNow.hidden = !offer;
    if (button.hidden && help.open) help.close();
  }

  window.addEventListener('beforeinstallprompt', event => {
    if (typeof event.prompt !== 'function') return;
    event.preventDefault();
    offer = event;
    refresh();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    offer = null;
    refresh();
  });
  standalone.addEventListener?.('change', refresh);
  window.addEventListener('pageshow', refresh);

  function steps() {
    const ua = navigator.userAgent;
    if (!window.isSecureContext) return [
      ['افتح موش عبر اتصال آمن (HTTPS) ثم أعد المحاولة.', 'Open MOSH over HTTPS and try again.']
    ];
    if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return [
      ['افتح موش في سفاري واضغط على زر المشاركة.', 'Open MOSH in Safari and tap Share.'],
      ['اختر «إضافة إلى الشاشة الرئيسية».', 'Choose “Add to Home Screen”.'],
      ['فعّل «فتح كتطبيق ويب» إذا ظهر، ثم اضغط «إضافة».', 'Turn on “Open as Web App” if shown, then tap Add.']
    ];
    if (/Android/.test(ua)) return [
      ['افتح موش في كروم واضغط على قائمة ⋮.', 'Open MOSH in Chrome and tap the ⋮ menu.'],
      ['اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية» ثم أكّد التثبيت.', 'Choose “Install app” or “Add to Home screen”, then confirm installation.']
    ];
    if (/Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome|Chromium|Edg/.test(ua)) return [
      ['من قائمة «ملف» في سفاري اختر «إضافة إلى Dock».', 'In Safari, choose File → Add to Dock.'],
      ['أكّد اسم التطبيق واضغط «إضافة».', 'Confirm the app name and click Add.']
    ];
    if (/Edg\//.test(ua)) return [
      ['افتح قائمة ⋯ في إيدج، ثم اختر «التطبيقات».', 'Open the ⋯ menu in Edge, then choose Apps.'],
      ['اختر «تثبيت هذا الموقع كتطبيق» وأكّد التثبيت.', 'Choose “Install this site as an app” and confirm.']
    ];
    return [
      ['افتح موش في كروم واضغط على أيقونة التثبيت في شريط العنوان.', 'Open MOSH in Chrome and select the install icon in the address bar.'],
      ['إذا لم تظهر، افتح قائمة ⋮ ثم «البث والحفظ والمشاركة» واختر «تثبيت الصفحة كتطبيق».', 'If the icon is missing, open ⋮ → Cast, save, and share → Install page as app.']
    ];
  }

  function showHelp() {
    const english = document.documentElement.lang === 'en';
    help.dir = english ? 'ltr' : 'rtl';
    help.querySelector('ol').replaceChildren(...steps().map(([ar, en]) => {
      const li = document.createElement('li');
      li.textContent = english ? en : ar;
      return li;
    }));
    help.showModal();
  }

  async function install() {
    if (button.hidden || button.disabled) return;
    document.getElementById('topAccount')?.hidePopover?.();
    if (!offer) return showHelp();
    // A prompt is single-use and requires a user gesture. Don't await before prompt().
    const current = offer;
    offer = null;
    button.disabled = true;
    if (help.open) help.close();
    try {
      const choice = await current.prompt() || await current.userChoice;
      if (choice?.outcome === 'accepted') installed = true;
    } catch {
      if (!button.hidden) showHelp();
    } finally {
      button.disabled = false;
      refresh();
    }
  }

  button.addEventListener('click', install);
  installNow.addEventListener('click', install);
  document.getElementById('moshInstallClose').addEventListener('click', () => help.close());
  refresh();
})();
