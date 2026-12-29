/* The Sales workspace owns the session. The embedded board editor has no
   credentials or bundled inventory, and uses the ERP's account-bound client. */
(() => {
  'use strict';
  const account = () => window.MoshApi?.user;
  // Only the server resolves the primary administrator and the two designated executives.
  // The Sales grant controls placement only; it can never grant board access.
  let denied = null;
  const permitted = () => {
    const user = account();
    const auth = window.MoshAuth37;
    return !!user?.id && user !== denied && user.active !== false && !user.mustChange
      && user.canManageSalesBoards === true
      && String(auth?.current?.()?.id ?? '') === String(user.id);
  };
  const available = () => permitted()
    && window.MoshAuth37?.canModule('sales', 'view') === true
    && !window.MoshPermissions38?.ownTasksOnly?.('sales');
  const byId = id => document.getElementById(id);
  let current = null;
  const shortcut = byId('salesBoardsOnlyNav');
  const panel = byId('salesBoardsOnlyDialog');
  const buttonInSales = () => byId('m15Tabs_sales')?.querySelector('[data-department-action="boards"]');
  function syncAccess() {
    if (shortcut) shortcut.hidden = !permitted() || available();
    if (current && !valid(current)) close();
    if (!available()) buttonInSales()?.remove();
  }
  function makeFrame() {
    const frame = document.createElement('iframe');
    frame.title = 'اللوحات الطرقية';
    frame.id = 'salesBoardsWorkspace';
    frame.src = 'pages/sales-boards/index.html?v=b0a79dc137c2';
    frame.referrerPolicy = 'no-referrer';
    return frame;
  }
  // An executive without a regular Sales workspace can open only this tool.
  function openAlone() {
    if (!shortcut || !panel || shortcut.hidden || !permitted() || available()) return false;
    close();
    const frame = makeFrame();
    current = {panel, frame, user:account().id, controller:new AbortController()};
    panel.append(frame);
    panel.showModal();
    return true;
  }
  shortcut?.addEventListener('click', event => {event.preventDefault();openAlone();});
  panel?.addEventListener('close', () => {if (current?.panel && !panel.open) close();});
  function mayLeave() {
    if (!valid(current)) return true;
    const state = current.frame.contentWindow.moshBoardExitState?.();
    if (state === 'busy') {
      window.MoshUI19?.toast?.('انتظر انتهاء الحفظ أو رفع الصور.');
      return false;
    }
    return state !== 'draft' || window.confirm('عندك اختيارات أو تغييرات غير محفوظة باللوحات. بدك تغادر وتتجاهلها؟');
  }
  panel?.addEventListener('cancel', event => {
    if (current?.panel && current.frame.hasAttribute('data-stock-zoom')) {
      event.preventDefault();
      current.frame.contentWindow.moshCollapseStock?.();
    } else if (!mayLeave()) event.preventDefault();
  });
  byId('closeSalesBoardsOnly')?.addEventListener('click', () => {if (mayLeave()) close();});

  function close() {
    const entry = current;
    if (!entry) return;
    current = null;
    entry.controller.abort();
    if (entry.panel) {
      entry.frame.remove();
      if (entry.panel.open) entry.panel.close();
      return;
    }
    entry.observer.disconnect();
    entry.view.removeAttribute('data-sales-boards');
    entry.button.classList.remove('active');
    entry.button.removeAttribute('aria-current');
    entry.frame.remove();
  }
  function valid(entry) {
    if (!entry || current !== entry || !entry.frame.isConnected || !permitted() || account().id !== entry.user) return false;
    if (entry.panel) return entry.panel.open && !available();
    return entry.button.isConnected && entry.view.classList.contains('active') && available();
  }
  function open() {
    const view = byId('salesApp');
    const bar = byId('m15Tabs_sales');
    const button = bar?.querySelector('[data-department-action="boards"]');
    if (!button || !view?.classList.contains('active') || !available()) return false;
    if (valid(current)) { current.frame.focus(); return true; }
    close();
    const frame = makeFrame();
    const observer = new MutationObserver(() => { if (!valid(current)) close(); });
    const controller = new AbortController();
    current = {view, frame, user:account().id, observer, controller, button};
    for (const tab of bar.querySelectorAll('button[aria-current="page"]')) {
      tab.removeAttribute('aria-current');
      tab.classList.remove('active');
    }
    button.classList.add('active');
    button.setAttribute('aria-current','page');
    view.dataset.salesBoards = 'open';
    view.append(frame);
    observer.observe(view, {attributes:true, attributeFilter:['class'], childList:true});
    observer.observe(bar, {childList:true});
    // Package and billing dialogs are overlays. Leave the user's selection
    // mounted underneath. Only a real navigation may replace the editor.
    document.addEventListener('click', event => {
      const tab = event.target.closest('#m15Tabs_sales button');
      if (tab && (tab === button || ['customerPackages','billing'].includes(tab.dataset.departmentAction)
        || tab.matches('.pv-menu-trigger, [aria-haspopup], [popovertarget]'))) return;
      const route = event.target.closest('#m15SalesRail button, #appSidebar a[href^="?section="], #backBtn');
      if (!tab && !route) return;
      if (!mayLeave()) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      if (tab || route.matches('#m15SalesRail button, #appSidebar a[href="?section=sales"], #backBtn')) close();
    }, {capture:true, signal:controller.signal});
    return true;
  }
  async function request(source, path, options={}) {
    const entry = current;
    function check() {
      if (!valid(entry) || entry.frame.contentWindow !== source)
        throw new Error('أعد فتح اللوحات من قسم المبيعات.');
    }
    check();
    const method = options.method || 'GET';
    const photo = method === 'GET' && /^\/media\/[a-f0-9]{48}$/.test(path);
    if (!photo && !['GET /state', 'GET /revision', 'PUT /state', 'POST /media'].includes(method+' '+path))
      throw new Error('طلب غير صالح.');
    const input = {method, signal:entry.controller.signal, binary:photo};
    if (method==='PUT') input.body = JSON.parse(options.body);
    // Blob constructors differ between browsing contexts.
    if (method==='POST') input.body = new Blob([options.body],{type:'image/jpeg'});
    try {
      const data = await window.MoshApi.request('/sales/boards'+path,input);
      check();
      return data;
    } catch (error) {
      if (current === entry && (error.status === 403 || !valid(entry))) {
        if (error.status === 403 && entry.user === account()?.id) denied = account();
        close();
        syncAccess();
        window.MoshUI19?.toast?.('لا توجد صلاحية لفتح اللوحات الطرقية.');
      }
      throw error;
    }
  }
  for (const type of ['mosh:session-expired', 'mosh:logout-complete', 'mosh:account-changed']) document.addEventListener(type, () => {
    denied = account();
    close();
    if (shortcut) shortcut.hidden = true;
    buttonInSales()?.remove();
  });
  document.addEventListener('mosh:login-complete', () => {denied = null;syncAccess();});
  for (const type of ['mosh:permissions-applied','mosh:refreshed','mosh:ui-ready','mosh:r19-ready'])
    document.addEventListener(type, syncAccess);
  const ownsFrame = source => valid(current) && current.frame.contentWindow === source;
  window.MoshSalesBoards = Object.freeze({available,open,close,request,ownsFrame});
  syncAccess();
})();
