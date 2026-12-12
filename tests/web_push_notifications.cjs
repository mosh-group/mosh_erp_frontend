const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../mosh-push-sw.js'), 'utf8');
const application = 'https://mosh.example/erp/';
const binding = 'DEVICE_001';
const payload = {
  bindingId: binding, id: 'communication:chat:MESSAGE-1', kind: 'chat',
  title: 'رسالة جديدة', body: 'افتح الدردشة لقراءة الرسالة.', silent: false,
};

function worker({storage = new Map(), clients = []} = {}) {
  const events = new Map();
  const notifications = [];
  const windows = [];
  const registration = {
    scope: application,
    showNotification: async (title, options) => {
      notifications.push({title, ...options, close() { this.closed = true; }});
    },
    getNotifications: async () => notifications.filter(item => !item.closed),
  };
  const self = {
    registration,
    clients: {matchAll: async () => clients, openWindow: async url => windows.push(url)},
    addEventListener: (type, listener) => events.set(type, listener),
  };
  const caches = {
    open: async () => ({
      match: async key => storage.has(String(key)) ? new Response(storage.get(String(key))) : undefined,
      put: async (key, response) => storage.set(String(key), await response.text()),
    }),
  };
  vm.runInNewContext(source, {self, caches, URL, URLSearchParams, Response});
  const dispatch = async (type, fields) => {
    let task;
    events.get(type)({...fields, waitUntil: work => { task = work; }});
    await task;
  };
  return {
    notifications,
    windows,
    push: data => dispatch('push', {data: {json: () => data}}),
    click: notification => dispatch('notificationclick', {notification}),
    async message(data, url = application) {
      let reply;
      await dispatch('message', {
        data, source: {url}, ports: [{postMessage: value => { reply = value; }}],
      });
      return reply?.result;
    },
  };
}

test('worker and polling share a durable receipt and preserve the native sound preference', async () => {
  const storage = new Map();
  const first = worker({storage});
  assert.equal(await first.message({action:'SET_MOSH_BINDING', bindingId:binding}), true);
  assert.equal(await first.message({action:'SHOW_MOSH_NOTIFICATION', notification:payload}), true);
  await first.push(payload);
  assert.equal(first.notifications.length, 1);
  assert.equal(first.notifications[0].silent, false);
  assert.equal(first.notifications[0].requireInteraction, true);

  const restarted = worker({storage});
  await restarted.push(payload);
  assert.equal(restarted.notifications.length, 0);
  const ids = [payload.id, 'inbox:unseen'];
  assert.deepEqual(Array.from(await restarted.message({action:'GET_MOSH_RECEIPTS', bindingId:binding, ids})), [payload.id]);
  assert.equal(await restarted.message({action:'GET_MOSH_RECEIPTS', bindingId:'OTHER_DEVICE', ids}), false);
  await restarted.push({...payload, id:'communication:chat:MESSAGE-2', silent:true});
  assert.equal(restarted.notifications.length, 1);
  assert.equal(restarted.notifications[0].silent, true);
});

test('changing the browser binding closes old notifications and rejects a stale clear or click', async () => {
  const app = worker();
  await app.message({action:'SET_MOSH_BINDING', bindingId:binding});
  await app.push(payload);
  const old = app.notifications[0];
  assert.equal(await app.message({action:'SET_MOSH_BINDING', bindingId:'DEVICE_002'}, 'https://other.example/'), undefined);
  await app.message({action:'SET_MOSH_BINDING', bindingId:'DEVICE_002'});
  assert.equal(old.closed, true);
  await app.message({action:'CLEAR_MOSH_BINDING', bindingId:binding});
  assert.equal(await app.message({action:'GET_MOSH_BINDING'}), 'DEVICE_002');
  await app.push({...payload, id:'communication:chat:MESSAGE-3'});
  await app.click(old);
  assert.equal(app.notifications.length, 1);
  assert.equal(app.windows.length, 0);
});

test('notification clicks focus the MOSH window or open its own scope with a safe destination', async () => {
  const opened = [];
  const current = worker({clients:[
    {url:'https://mosh.example/other-app/', focus:async () => { throw Error('Wrong app'); }},
    {url:application + 'index.html', focus:async () => {}, postMessage: value => opened.push(value)},
  ]});
  await current.message({action:'SET_MOSH_BINDING', bindingId:binding});
  await current.push(payload);
  await current.click(current.notifications[0]);
  assert.equal(opened[0].kind, 'chat');
  assert.equal(opened[0].id, payload.id);
  assert.equal(current.windows.length, 0);

  const closed = worker();
  await closed.message({action:'SET_MOSH_BINDING', bindingId:binding});
  await closed.push({...payload, kind:'task', url:'https://other.example/private', id:'inbox:N19-TASK-1'});
  await closed.click(closed.notifications[0]);
  const url = new URL(closed.windows[0]);
  assert.equal(url.origin + url.pathname, application);
  assert.equal(new URLSearchParams(url.hash.slice(1)).get('kind'), 'task');
  assert.equal(new URLSearchParams(url.hash.slice(1)).get('id'), 'inbox:N19-TASK-1');
});
