/* MOSH notifications, share target and offline notice. No app data is cached. */
'use strict';

const scope = new URL(self.registration.scope);
const stateKey = new URL('.mosh-push-state', scope);
const kinds = new Set(['chat', 'mail', 'task', 'notice', 'deadline']);
const validBinding = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value);
const validId = value => typeof value === 'string' && /^[\w:/.-]{1,240}$/.test(value);
let operations = Promise.resolve();

function serialize(operation) {
  const result = operations.then(operation);
  operations = result.catch(() => {});
  return result;
}

async function store() {
  const cache = await caches.open('mosh-push-notifications-v1');
  const previous = await cache.match(stateKey);
  const {bindingId, seen} = previous ? await previous.json() : {};
  return {
    bindingId,
    seen: Array.isArray(seen) ? seen : [],
    save: value => cache.put(stateKey, new Response(JSON.stringify(value))),
  };
}

function appWindow(value) {
  try {
    const url = new URL(value);
    return url.origin === scope.origin
      && (url.pathname === scope.pathname || url.pathname === new URL('index.html', scope).pathname);
  } catch (_) { return false; }
}

function validEvent(data) {
  return data && validBinding(data.bindingId) && validId(data.id) && kinds.has(data.kind);
}

async function notifyTaskWindows(bindingId) {
  const clients = await self.clients.matchAll({type:'window', includeUncontrolled:true});
  for (const client of clients) {
    if (!appWindow(client.url)) continue;
    try { client.postMessage({type:'MOSH_TASKS_CHANGED', bindingId}); }
    catch (_) { /* A tab may have closed since matchAll. */ }
  }
}

async function show(data, fromPush = false) {
  if (!validEvent(data) || typeof data.title !== 'string' || !data.title.trim()) return false;
  const state = await store();
  if (state.bindingId !== data.bindingId) return false;
  if (state.seen.includes(data.id)) return true;

  const {bindingId, id, kind} = data;
  await self.registration.showNotification(data.title.slice(0, 160), {
    body: typeof data.body === 'string' ? data.body.slice(0, 400) : '',
    tag: 'mosh-push:' + bindingId + ':' + id,
    requireInteraction: true,
    silent: data.silent === true,
    data: {bindingId, id, kind},
  });
  await state.save({bindingId, seen: [...state.seen, id].slice(-256)});
  // Local notifications already came from the page. Only a fresh server push
  // invalidates its task list, and the page fetches its own authorized data.
  if (fromPush && kind === 'task') await notifyTaskWindows(bindingId).catch(() => {});
  return true;
}

self.addEventListener('install', event => { event.waitUntil(self.skipWaiting()); });
self.addEventListener('activate', event => { event.waitUntil(self.clients.claim()); });

// An installed share target POST is consumed locally, never proxied or cached.
// The redirect carries only a single-use capability. Worker restart loses the
// payload intentionally; the page can ask the user to share again.
const shareTarget = new URL('share-target', scope).href;
const pendingShares = new Map();
const maxShareFileSize = 25 * 1024 * 1024;

async function readShare(request) {
  if (!/^multipart\/form-data\s*;/i.test(request.headers.get('content-type') || '') ||
      Number(request.headers.get('content-length')) > 20 * maxShareFileSize + 1024 * 1024) return null;
  const form = await request.formData();
  const parts = [], files = form.getAll('files');
  for (const key of ['title', 'text', 'url']) {
    const values = form.getAll(key);
    if (values.length > 1) return null;
    const [value = ''] = values;
    if (typeof value !== 'string' || value.length > 20000) return null;
    const part = value.trim();
    if (part && !parts.includes(part)) parts.push(part);
  }
  const text = parts.join('\n');
  if ((!text && !files.length) || text.length > 20000 || files.length > 20 ||
      files.some(file => !(file instanceof File) || !file.name || !file.size || file.size > maxShareFileSize)) return null;
  return {text, files};
}

async function receiveShare(request) {
  const payload = await readShare(request).catch(() => null);
  const token = crypto.randomUUID();
  if (payload) {
    // Bound orphaned handoffs even when a share window never finishes loading.
    if (pendingShares.size >= 3) pendingShares.delete(pendingShares.keys().next().value);
    pendingShares.set(token, {payload, expiresAt:Date.now() + 300000});
    setTimeout(() => pendingShares.delete(token), 300000);
  }
  const destination = new URL('index.html', scope);
  destination.hash = 'moshShare=' + token;
  return new Response(null, {status:303, headers:{Location:destination.href, 'Cache-Control':'no-store'}});
}

// A failed launch must not display a cached session or include anything from
// the request URL. Reload keeps the original route and pending handoff intact.
function offlinePage() {
  return new Response(`<!doctype html>
<html lang="ar" dir="rtl">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#0b0e10">
<title>تعذّر الاتصال بموش</title>
<style>
body{margin:0;min-height:100vh;min-height:100dvh;display:grid;place-items:center;background:#0b0e10;color:#edece6;font:16px/1.6 system-ui,sans-serif;text-align:center}
main{padding:24px;max-width:23rem}
strong{color:#e8c66e;letter-spacing:2px}
h1{margin:18px 0 6px;font-size:1.5rem}
p{margin:0 0 24px;color:#c3c5cb}
button{font:inherit;font-weight:bold;color:#181309;background:#e8c66e;padding:10px 24px;border:0;border-radius:10px;cursor:pointer}
</style>
<main>
  <strong dir="ltr">MOSH ERP</strong>
  <h1>تعذّر الاتصال بموش</h1>
  <p>تأكّد من اتصالك بالإنترنت ثم أعد المحاولة.</p>
  <button type="button" onclick="location.reload()">إعادة المحاولة</button>
</main>
</html>`, {status:503, headers:{'Content-Type':'text/html; charset=utf-8', 'Cache-Control':'no-store'}});
}

self.addEventListener('fetch', event => {
  const {request} = event;
  if (request.method === 'POST' && request.url === shareTarget) {
    event.respondWith(receiveShare(request));
  } else if (request.method === 'GET' && request.mode === 'navigate' &&
      request.destination === 'document' && appWindow(request.url)) {
    event.respondWith(fetch(request).catch(offlinePage));
  }
});

self.addEventListener('message', event => {
  const channel = event.ports?.[0];
  if (!channel || !appWindow(event.source?.url)) return;
  const data = event.data || {};
  if (data.action === 'TAKE_MOSH_SHARE') {
    const item = pendingShares.get(data.token);
    pendingShares.delete(data.token);
    channel.postMessage(item && item.expiresAt > Date.now()
      ? {result:item.payload, expiresAt:item.expiresAt} : {error:true});
    return;
  }
  event.waitUntil(serialize(async () => {
    if (data.action === 'SHOW_MOSH_NOTIFICATION') return show(data.notification);
    const state = await store();
    if (data.action === 'GET_MOSH_BINDING') return state.bindingId || null;
    if (data.action === 'GET_MOSH_RECEIPTS' && state.bindingId && state.bindingId === data.bindingId && Array.isArray(data.ids)) {
      const requested = new Set(data.ids.slice(0, 256));
      return state.seen.filter(id => requested.has(id));
    }
    if (data.action === 'SET_MOSH_BINDING' && validBinding(data.bindingId)) {
      if (state.bindingId !== data.bindingId) await replaceBinding(state, data.bindingId);
      return true;
    }
    if (data.action === 'CLEAR_MOSH_BINDING' && validBinding(data.bindingId)) {
      if (state.bindingId === data.bindingId) await replaceBinding(state, null);
      return true;
    }
    return false;
  }).then(result => channel.postMessage({result}), () => channel.postMessage({error:true})));
});

async function replaceBinding(state, bindingId) {
  await state.save({bindingId, seen:[]});
  if (!state.bindingId) return;
  for (const notice of await self.registration.getNotifications()) {
    if (notice.data?.bindingId === state.bindingId) notice.close();
  }
}

self.addEventListener('push', event => {
  let data;
  try { data = event.data?.json(); } catch (_) { return; }
  event.waitUntil(serialize(() => show(data, true)));
});

self.addEventListener('notificationclick', event => {
  const data = event.notification.data;
  event.notification.close();
  if (!validEvent(data)) return;
  const {bindingId, id, kind} = data;
  event.waitUntil(serialize(async () => {
    if ((await store()).bindingId !== bindingId) return;
    const clients = await self.clients.matchAll({type:'window', includeUncontrolled:true});
    const open = clients.find(client => appWindow(client.url));
    if (open) {
      try {
        await open.focus();
        open.postMessage({type:'MOSH_NOTIFICATION_OPEN', bindingId, id, kind});
        return;
      } catch (_) { /* Open the same MOSH scope if the window disappeared. */ }
    }
    const url = new URL(scope);
    url.hash = new URLSearchParams({moshPush:bindingId, id, kind}).toString();
    await self.clients.openWindow(url.href);
  }));
});
