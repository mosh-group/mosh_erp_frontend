/* Per-browser Web Push enrollment and notification navigation. */
(function () {
  'use strict';

  const path = '/notification-push/subscription';
  const scope = new URL('./', document.baseURI);
  const workerUrl = new URL('mosh-push-sw.js', scope).href;
  const kinds = new Set(['chat', 'mail', 'task', 'notice', 'deadline']);
  const worker = navigator.serviceWorker;
  const supported = () => !!(window.isSecureContext && worker && window.PushManager && window.Notification);
  const account = () => {
    const user = window.MoshApi?.user;
    return user && !user.mustChange ? String(user.id || '') : '';
  };
  const language = () => document.documentElement.lang === 'en' ? 'en' : 'ar';
  const validBinding = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value);
  const validId = value => typeof value === 'string' && /^[\w:/.-]{1,240}$/.test(value);
  const repaint = () => document.dispatchEvent(new Event('mosh:r19-change'));
  const toast = (ar, en) => window.MoshUI19?.toast(ar, en);
  const appWorker = registration => registration?.active?.scriptURL === workerUrl;
  let enrollment = null;
  let pending = false;
  let epoch = 0;
  let restoreCheck = null;

  function current() {
    return enrollment?.accountId === account() && window.Notification?.permission === 'granted' ? enrollment : null;
  }

  function status() {
    return {supported: supported(), active: !!current(), pending};
  }

  function tellWorker(registration, message) {
    if (!appWorker(registration)) return Promise.resolve(null);
    return new Promise(resolve => {
      const channel = new MessageChannel();
      const finish = value => {
        clearTimeout(timer);
        channel.port1.close();
        resolve(value);
      };
      const timer = setTimeout(() => finish(null), 3500);
      channel.port1.onmessage = event => finish(event.data?.result ?? null);
      try { registration.active.postMessage(message, [channel.port2]); }
      catch (_) { finish(null); }
    });
  }

  async function registerWorker() {
    const registration = await worker.register(workerUrl, {scope:scope.href, updateViaCache:'none'});
    if (appWorker(registration)) return registration;
    let timer;
    try {
      await Promise.race([worker.ready, new Promise(resolve => { timer = setTimeout(resolve, 10000); })]);
      if (!appWorker(registration)) throw new Error('Worker did not activate');
      return registration;
    } finally { clearTimeout(timer); }
  }

  function publicKey(value) {
    const normal = value.replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(normal.padEnd(Math.ceil(normal.length / 4) * 4, '=')), c => c.charCodeAt(0));
    if (bytes.length !== 65 || bytes[0] !== 4) throw new Error('Invalid application server key');
    return bytes;
  }

  function register(subscription, sound) {
    const {endpoint, keys} = subscription.toJSON();
    return window.MoshApi.request(path, {method:'POST', body:{endpoint, keys, language:language(), sound:!!sound}});
  }

  function withEnrollmentLock(operation) {
    return navigator.locks?.request ? navigator.locks.request('mosh-push-enroll:' + scope.href, operation) : operation();
  }

  function canRestore() {
    return supported() && account() && window.Notification.permission === 'granted' && !pending;
  }

  function restore() {
    if (current() || !canRestore()) return Promise.resolve();
    if (restoreCheck?.epoch === epoch && restoreCheck.accountId === account()) return restoreCheck.promise;
    const check = {accountId:account(), epoch};
    check.promise = findEnrollment(check).finally(() => {
      if (restoreCheck === check) restoreCheck = null;
    });
    restoreCheck = check;
    return check.promise;
  }

  async function findEnrollment({accountId, epoch:started}) {
    try {
      const registration = await worker.getRegistration(scope.href);
      if (!appWorker(registration)) return;
      const subscription = await registration.pushManager.getSubscription();
      if (!subscription) return;
      const info = await window.MoshApi.request(path, {cache:'no-store'});
      if (!info?.available || !validBinding(info.bindingId)) return;
      const local = await tellWorker(registration, {action:'GET_MOSH_BINDING'});
      if (local !== info.bindingId || accountId !== account() || started !== epoch || pending) return;
      enrollment = {accountId, bindingId:local, registration, subscription};
      repaint();
    } catch (_) { /* Local native notifications remain available. */ }
  }

  async function enable(sound) {
    const accountId = account();
    const started = epoch;
    const stillCurrent = () => accountId === account() && started === epoch;
    const permission = window.Notification.permission === 'default'
      ? await window.Notification.requestPermission() : window.Notification.permission;
    if (permission !== 'granted') {
      if (stillCurrent()) toast('اسمحي بإشعارات MOSH من إعدادات المتصفح.', 'Allow MOSH notifications in your browser settings.');
      return false;
    }
    return withEnrollmentLock(async () => {
      if (!stillCurrent()) return false;
      const info = await window.MoshApi.request(path, {cache:'no-store'});
      if (!stillCurrent()) return false;
      if (!info?.available || !info.publicKey) {
        toast('الإرسال الفوري يحتاج تفعيل على السيرفر.', 'Push delivery needs to be configured on the server.');
        return false;
      }
      const key = publicKey(info.publicKey);
      const registration = await registerWorker();
      let subscription = await registration.pushManager.getSubscription();
      if (!stillCurrent()) return false;
      const existingKey = subscription?.options?.applicationServerKey;
      if (existingKey && new Uint8Array(existingKey).some((value, i) => value !== key[i])) {
        await subscription.unsubscribe();
        subscription = null;
      }
      subscription ??= await registration.pushManager.subscribe({userVisibleOnly:true, applicationServerKey:key});
      if (!stillCurrent()) return false;
      const result = await register(subscription, sound);
      if (!stillCurrent()) return false;
      if (!validBinding(result?.bindingId)) throw new Error('Invalid active binding');
      if (!await tellWorker(registration, {action:'SET_MOSH_BINDING', bindingId:result.bindingId})) {
        if (stillCurrent()) await window.MoshApi.request(path, {method:'DELETE'});
        throw new Error('Worker did not save the subscription');
      }
      if (!stillCurrent()) {
        await tellWorker(registration, {action:'CLEAR_MOSH_BINDING', bindingId:result.bindingId});
        return false;
      }
      enrollment = {accountId, bindingId:result.bindingId, registration, subscription};
      return true;
    });
  }

  async function revoke() {
    const active = current();
    if (!active || pending) return !active;
    pending = true;
    epoch++;
    repaint();
    try {
      return await withEnrollmentLock(async () => {
        if (active !== current()) return false;
        await window.MoshApi.request(path, {method:'DELETE'});
        await tellWorker(active.registration, {action:'CLEAR_MOSH_BINDING', bindingId:active.bindingId});
        if (enrollment === active) enrollment = null;
        return true;
      });
    } catch (_) {
      toast('تعذّر إيقاف الإرسال الفوري. جرّبي مجدداً.', 'Could not turn off push notifications. Try again.');
      return false;
    } finally { pending = false; repaint(); }
  }

  async function toggle(sound) {
    if (!supported() || !account() || pending) return;
    if (current()) { await revoke(); return; }
    pending = true;
    repaint();
    const accountId = account();
    try {
      if (await enable(sound) && accountId === account()) {
        toast('صار الإشعار يوصلك حتى لو تبويب MOSH مسكّر.', 'Notifications can now arrive with the MOSH tab closed.');
        return true;
      }
    } catch (_) {
      if (accountId === account()) toast('تعذّر تفعيل الإرسال الفوري. جرّبي مجدداً.', 'Could not enable push notifications. Try again.');
    } finally { pending = false; repaint(); }
  }

  function updatePreferences(sound) {
    const active = current();
    if (!active || pending) return;
    void withEnrollmentLock(async () => {
      if (active !== current()) return;
      const result = await register(active.subscription, sound);
      if (active !== current() || result?.bindingId === active.bindingId) return;
      enrollment = null;
      await tellWorker(active.registration, {action:'CLEAR_MOSH_BINDING', bindingId:active.bindingId});
      repaint();
    }).catch(() => {});
  }

  function showLocal({id,kind,silent}) {
    const active = current();
    if (!active || !validId(id)) return null;
    kind ??= id.startsWith('communication:chat:') ? 'chat' : id.startsWith('communication:mail:') ? 'mail' : null;
    if (!kinds.has(kind)) return null;
    const en = language() === 'en';
    const titles = en
      ? {chat:'New chat message', mail:'New email', task:'Task update', deadline:'Task deadline approaching', notice:'New notification'}
      : {chat:'وصلتك رسالة جديدة', mail:'وصلك بريد جديد', task:'عندك تحديث على مهمة', deadline:'اقترب موعد تسليم المهمة', notice:'وصلك إشعار جديد'};
    return tellWorker(active.registration, {
      action:'SHOW_MOSH_NOTIFICATION', notification:{
        bindingId:active.bindingId, id, kind, silent,
        title:'MOSH · ' + titles[kind], body:en ? 'Open MOSH to view the notification.' : 'افتح MOSH للاطلاع على الإشعار.',
      },
    });
  }

  function filterUnpresented(ids) {
    if (!ids.length || !canRestore()) return null;
    return restore().then(async () => {
      const active = current();
      if (!active) return ids;
      const seen = await tellWorker(active.registration, {action:'GET_MOSH_RECEIPTS', bindingId:active.bindingId, ids});
      return Array.isArray(seen) ? ids.filter(id => !seen.includes(id)) : ids;
    });
  }

  async function navigate({bindingId,id,kind}) {
    if (!validBinding(bindingId) || !validId(id) || !kinds.has(kind)) return;
    if (!current()) await restore();
    const active = current();
    if (!active || active.bindingId !== bindingId) return;
    if (kind === 'mail' || kind === 'chat') {
      await window.MoshCommunication09?.open(kind);
    } else {
      const alerts = window.MoshAlerts19;
      await alerts?.refresh(true);
      if (active === current()) {
        if (id.startsWith('inbox:')) alerts?.openIncoming(id.slice(6));
        else alerts?.open('all');
      }
    }
  }

  async function refreshTasks(bindingId, source) {
    if (!validBinding(bindingId) || location.origin !== scope.origin
      || (location.pathname !== scope.pathname && location.pathname !== new URL('index.html', scope).pathname)) return;
    const started = epoch;
    if (!current()) await restore();
    const active = current();
    if (!active || pending || epoch !== started || active.bindingId !== bindingId
      || active.registration.scope !== scope.href || active.registration.active !== source) return;
    await window.MoshTaskInbox49?.requestRefresh?.();
  }

  worker?.addEventListener('message', event => {
    if (event.source?.scriptURL !== workerUrl) return;
    if (event.data?.type === 'MOSH_TASKS_CHANGED') {
      void refreshTasks(event.data.bindingId, event.source).catch(() => {});
    } else if (event.data?.type === 'MOSH_NOTIFICATION_OPEN') {
      void navigate(event.data).catch(() => {});
    }
  });
  function start() {
    const route = new URLSearchParams(location.hash.slice(1));
    if (!route.has('moshPush')) { void restore(); return; }
    history.replaceState(history.state, '', location.pathname + location.search);
    void navigate({bindingId:route.get('moshPush'), id:route.get('id'), kind:route.get('kind')}).catch(() => {});
  }
  document.addEventListener('mosh:ui-ready', start);
  document.addEventListener('mosh:login-complete', start);
  for (const event of ['mosh:logout-complete', 'mosh:session-expired']) {
    document.addEventListener(event, () => {
      const old = enrollment;
      epoch++;
      enrollment = null;
      if (old) void tellWorker(old.registration, {action:'CLEAR_MOSH_BINDING', bindingId:old.bindingId});
    });
  }

  window.MoshPushNotifications = {status, toggle, revoke, updatePreferences, showLocal, filterUnpresented};
})();
