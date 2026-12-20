(function () {
  'use strict';

  const status = document.getElementById('pageLoadStatus');
  const styleSlots = new Map(Array.from(document.querySelectorAll('[data-page-style]'), slot => [
    slot.dataset.pageStyle, slot
  ]));
  const pages = new Map(Array.from(document.querySelectorAll('section.view[data-page]'), shell => [
    shell.dataset.page, {shell, loaded: false, request: null}
  ]));
  let navigation = 0;
  let freshEntry = null;
  const requests = new Set();
  let navigationError = '';
  let finishNavigationLoad = null;
  const needsData = app => pages.has(app) && window.MoshApi?.sectionPending(app);

  function linkedSection() {
    const app = new URL(location.href).searchParams.get('section');
    return pages.has(app) ? app : null;
  }

  // Keep ordinary clicks inside MOSH and let the browser handle opening another tab or window.
  document.addEventListener('click', event => {
    if (!event.target.closest?.('#appSidebar .nav a[href^="?section="]')) return;
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
      event.stopImmediatePropagation();
    } else event.preventDefault();
  }, true);

  function configure(manifest) {
    for (const [app, page] of pages) {
      const entry = manifest.pages?.[app];
      if (!entry?.html || (entry.style && !styleSlots.has(app))) {
        throw new Error('ملفات أقسام الواجهة غير مكتملة.');
      }
      page.assets = entry;
      page.styleSlot = styleSlots.get(app);
    }
  }

  function insertAsset(element, append) {
    return new Promise((resolve, reject) => {
      function finish(error) {
        clearTimeout(timer);
        element.onload = element.onerror = null;
        if (error) {
          element.remove();
          reject(error);
        } else resolve();
      }
      const timer = setTimeout(() => finish(new Error('تأخر تحميل ملف من ملفات القسم.')), 15000);
      element.onload = () => finish();
      element.onerror = () => finish(new Error('تعذر تحميل ملف من ملفات القسم.'));
      append(element);
    });
  }

  async function loadStyle(page) {
    if (!page.assets.style || page.styleLoaded) return;
    const style = document.createElement('link');
    style.rel = 'stylesheet';
    style.href = page.assets.style;
    await insertAsset(style, element => page.styleSlot.after(element));
    page.styleLoaded = true;
  }

  const scripts = new Map();
  function loadScript(src) {
    if (!scripts.has(src)) {
      const script = document.createElement('script');
      script.src = src;
      const request = insertAsset(script, element => document.head.append(element)).catch(error => {
        scripts.delete(src);
        throw error;
      });
      scripts.set(src, request);
    }
    return scripts.get(src);
  }

  async function mount(page) {
    // Fetch the three assets together, but keep stylesheet, DOM and script execution in order.
    const hints = [];
    for (const as of ['style', 'script']) {
      if (!page.assets[as] || (as === 'style' && page.styleLoaded)) continue;
      const link = document.createElement('link');
      link.rel = 'preload';
      link.as = as;
      link.href = page.assets[as];
      document.head.append(link);
      hints.push(link);
    }
    try { await mountContent(page); }
    finally { hints.forEach(link => link.remove()); }
  }

  async function readContent(page, options) {
    const response = await fetch(page.assets.html, options);
    if (!response.ok) throw new Error('تعذر تحميل محتوى القسم.');
    const template = document.createElement('template');
    template.innerHTML = await response.text();
    const source = template.content.firstElementChild;
    if (template.content.childElementCount !== 1 || source?.id !== page.shell.id ||
        !source.matches('section.view')) {
      throw new Error('محتوى القسم غير صالح.');
    }

    return source;
  }

  // Keep the templates detached. Mounting a page starts its scripts and changes
  // the routing of shortcuts that depend on pending() until the first visit.
  const templates = new Map();
  const prefetchLinks = new Set();
  let session = 0;
  let preparation = null;
  function stopPreparation() {
    preparation?.abort();
    preparation = null;
    templates.clear();
    for (const link of prefetchLinks) link.remove();
    prefetchLinks.clear();
  }

  async function prepareDepartments(departments) {
    const api = window.MoshApi, auth = window.MoshAuth37;
    const owner = api?.user?.id;
    if (!owner || api.user.mustChange || !departments?.length || preparation ||
        document.documentElement.classList.contains('mosh-mini-window18') ||
        document.hidden || navigator.onLine === false || navigator.connection?.saveData ||
        ['slow-2g', '2g'].includes(navigator.connection?.effectiveType)) return;
    const allowed = departments.filter(app => pages.has(app) && auth?.canModule(app, 'view'));
    if (!allowed.length) return;
    const own = auth.departmentApp?.();
    const queue = allowed.includes(own) ? [own, ...allowed.filter(app => app !== own)] : allowed;
    const controller = new AbortController();
    preparation = controller;
    const data = api.prepareDepartments([...queue]);

    async function worker() {
      while (queue.length && !controller.signal.aborted && !document.hidden && api.user?.id === owner) {
        const app = queue.shift(), page = pages.get(app);
        if (page.loaded || page.request || !auth.canModule(app, 'view')) continue;
        for (const as of ['style','script']) {
          if (!page.assets[as]) continue;
          const link = document.createElement('link');
          link.rel = 'prefetch';
          link.as = as;
          link.href = page.assets[as];
          link.onload = link.onerror = () => { link.remove(); prefetchLinks.delete(link); };
          prefetchLinks.add(link);
          document.head.append(link);
        }
        const read = new AbortController();
        const abort = () => read.abort();
        const timer = setTimeout(abort, 4000);
        controller.signal.addEventListener('abort', abort, {once:true});
        const template = {abort, content:readContent(page, {signal:read.signal, priority:'low'}).catch(() => null)};
        templates.set(page, template);
        const source = await template.content;
        clearTimeout(timer);
        controller.signal.removeEventListener('abort', abort);
        if (!source && templates.get(page) === template) templates.delete(page);
      }
    }
    // Two small reads at a time leave room for active navigation.
    void Promise.all([worker(), worker()]).catch(stopPreparation);
    // Keep the remaining work in the background on slower connections.
    let timer;
    const budget = new Promise(resolve => { timer = setTimeout(resolve, 300); });
    try { await Promise.race([data, budget]); }
    finally { clearTimeout(timer); }
  }

  async function mountContent(page) {
    const app = page.shell.dataset.page;
    const started = session;
    const checkSession = () => {
      if (session !== started) throw new DOMException('Session ended', 'AbortError');
    };
    const prepared = templates.get(page);
    templates.delete(page);
    let source;
    if (prepared) {
      // Give a pending low-priority fetch a short head start before retrying
      // at normal priority. A stalled prefetch must not block a click.
      const timer = setTimeout(prepared.abort, 150);
      try { source = await prepared.content; }
      finally { clearTimeout(timer); }
    }
    checkSession();
    if (!source) {
      source = await readContent(page, {signal:AbortSignal.timeout(15000)});
      checkSession();
    }
    window.MoshLanguage?.prepareStatic(source);
    await loadStyle(page);
    checkSession();
    const nodes = Array.from(source.childNodes);
    page.shell.prepend(...nodes);
    if (page.assets.script) {
      try {
        await loadScript(page.assets.script);
      } catch (error) {
        nodes.forEach(node => node.remove());
        throw error;
      }
    }

    page.loaded = true;
    document.dispatchEvent(new CustomEvent('mosh:page-mounted', {detail: {app}}));
  }

  function load(app) {
    const page = pages.get(app);
    if (!page || page.loaded) return Promise.resolve();
    // One request per page, including when its menu and a shortcut are opened together.
    if (!page.request) page.request = mount(page).finally(() => { page.request = null; });
    return page.request;
  }

  function pending(app) {
    const page = pages.get(app);
    return !!page && !page.loaded;
  }

  function renderStatus() {
    const loading = requests.size > 0;
    const text = loading ? 'جارٍ التحميل…' : navigationError;
    status.classList.toggle('is-loading', loading);
    status.setAttribute('role', !loading && navigationError ? 'alert' : 'status');
    if (window.MoshLanguage) window.MoshLanguage.setText(status, text);
    else status.textContent = text;
    status.hidden = !text;
  }

  function beginLoading() {
    const request = {};
    requests.add(request);
    if (requests.size === 1) renderStatus();
    return () => {
      if (!requests.delete(request) || requests.size > 0) return;
      renderStatus();
    };
  }

  function cancel(nextApp) {
    navigation++;
    window.MoshApi?.cancelSectionLoad?.(nextApp);
    navigationError = '';
    finishNavigationLoad?.();
    finishNavigationLoad = null;
    renderStatus();
  }

  function clearSessionLoading() {
    session++;
    stopPreparation();
    requests.clear();
    cancel();
  }

  function open(app, action, onError, trigger, taskDetail = false) {
    cancel(app);
    const auth = window.MoshAuth37;
    const allowed = () => app === 'tasks' && !taskDetail
      ? auth?.canOpenTasksSection?.() === true : auth?.canModule?.(app, 'view');
    if (app === 'tasks' && !allowed()) return false;
    // A linked task needs the detail shell only. Its family is read separately.
    const fetchData = !taskDetail && needsData(app);
    if (!pending(app) && !fetchData) return action();
    if (!allowed()) return false;
    const ticket = navigation;
    const owner = window.MoshApi?.user?.id;
    const stopLoading = beginLoading();
    const target = trigger instanceof HTMLElement ? trigger : pages.get(app).shell;
    target.setAttribute('aria-busy', 'true');
    const finishLoading = () => {
      target.removeAttribute('aria-busy');
      stopLoading();
    };
    finishNavigationLoad = finishLoading;
    return Promise.resolve().then(() => ticket === navigation && Promise.all([
      load(app), fetchData ? window.MoshApi.ensureSection(app) : null
    ])).then(result => {
      if (ticket !== navigation || owner !== window.MoshApi?.user?.id) return false;
      if (!allowed()) return false;
      if (fetchData && !result[1]?.revalidate) freshEntry = app;
      try { return action(); } finally { if (fetchData) freshEntry = null; }
    }, error => {
      if (ticket !== navigation || owner !== window.MoshApi?.user?.id) return false;
      console.error('MOSH section load:', app, error);
      navigationError = 'تعذر تحميل القسم. حاول فتحه مرة أخرى.';
      onError?.();
      return false;
    }).finally(() => {
      if (finishNavigationLoad !== finishLoading) return;
      finishNavigationLoad = null;
      finishLoading();
    });
  }

  function installNavigation() {
    const navigate = window.goApp;
    window.MoshPages.openTaskDetail = () => window.MoshAuth37?.canOpenTasksSection?.() === true
      ? window.goApp('tasks') : open('tasks', () => navigate.call(window, 'tasks'), null, null, true);
    window.goApp = function (app, ...args) {
      if (app === 'tasks') return open(app, () => navigate.call(this, app, ...args), null, args[0]);
      if ((!pending(app) && !needsData(app)) || !window.MoshAuth37?.canModule(app, 'view')) {
        cancel();
        return navigate.call(this, app, ...args);
      }
      return open(app, () => navigate.call(this, app, ...args), null, args[0]);
    };
    const goHome = window.goMainMenu;
    window.goMainMenu = function (...args) {
      cancel();
      return goHome.apply(this, args);
    };
    for (const event of ['mosh:logout-complete', 'mosh:session-expired']) {
      document.addEventListener(event, clearSessionLoading);
    }
  }

  window.MoshPages = {configure, load, loadScript, open, pending, installNavigation, cancel, beginLoading, prepareDepartments,
    linkedSection, hasFreshEntry: app => freshEntry === app};
})();
