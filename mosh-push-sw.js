/* Native notifications for MOSH. This worker does not cache the application. */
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

// Reuse the notification worker for the installed app. Never cache pages, APIs,
// files, login responses or account data; a disconnected launch gets a public notice.
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || event.request.mode !== 'navigate' || !appWindow(event.request.url)) return;
  event.respondWith(fetch(event.request).catch(() => new Response(`<!doctype html>
<html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>MOSH ERP — لا يوجد اتصال</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0e10;color:#eee;font:18px/1.8 Arial;text-align:center}main{padding:24px;max-width:440px}button{padding:12px 24px;border:0;border-radius:10px;background:#d5ae48;font:inherit;cursor:pointer}</style>
<main><h1>MOSH ERP</h1><p>لا يوجد اتصال بالإنترنت. اتصل بالشبكة ثم أعد المحاولة لعرض بياناتك الحالية.</p><p lang="en" dir="ltr">You are offline. Reconnect to load your current data.</p><button onclick="location.reload()">إعادة المحاولة · Retry</button></main></html>`,
    {status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})));
});

self.addEventListener('message', event => {
  const channel = event.ports?.[0];
  if (!channel || !appWindow(event.source?.url)) return;
  const data = event.data || {};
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
