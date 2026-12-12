// Real transport with a mocked server. No network or browser storage.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../js/api-client.js'), 'utf8');
const response = (data, status = 200) => new Response(JSON.stringify(data), {status});
const ok = data => response({success: true, data});
const mismatch = error => error.status === 409 && error.reason === 'account_changed';

function transport(handle = () => ok({})) {
  const requests = [], events = [], listeners = new Map();
  const document = {
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatchEvent(event) {
      events.push(event);
      listeners.get(event.type)?.forEach(fn => fn(event));
    },
  };
  const context = vm.createContext({
    API_BASE_URL: 'https://fixture.example.invalid/api', document, Headers, Blob, FormData, AbortController,
    CustomEvent, URLSearchParams, setTimeout, clearTimeout, addEventListener() {},
    async fetch(url, options) {
      const request = {url: new URL(url), ...options};
      requests.push(request);
      return handle(request);
    },
  });
  context.window = context;
  vm.runInContext(source, context);
  return {api: context.MoshApi, requests, events};
}

test('only protected workspace requests carry the authenticated account hint', async () => {
  const {api, requests} = transport();
  api.status = {accountId: 'EMP/A%'};
  await api.request('/tasks');
  await api.request('/tasks/1', {method: 'PATCH', body: {title: 'Fixture'}});
  await api.request('/auth/session');
  await api.request('/auth/status');
  await api.request('/auth/login', {method: 'POST', body: {username: 'new-user', password: 'synthetic'}});
  assert.deepEqual(requests.map(({headers}) => headers.get('X-Mosh-Account')), [
    encodeURIComponent('EMP/A%'), encodeURIComponent('EMP/A%'), null, null, null,
  ]);
});

test('a server account mismatch locks stale workspace reads and writes until sign-in', async () => {
  const {api, requests, events} = transport(({url, headers}) => {
    if (url.pathname.endsWith('/auth/login')) return ok({user: {id: 'current-user'}});
    if (headers.get('X-Mosh-Account') === 'current-user') return ok({id: 'current-user-data'});
    return response({success: false, reason: 'account_changed'}, 409);
  });
  api.user = {id: 'old-user'};
  await assert.rejects(api.request('/tasks'), mismatch);
  await assert.rejects(api.request('/transactions', {method: 'POST', body: {operations: []}}), mismatch);
  assert.equal(requests.length, 1);
  assert.deepEqual(events.map(event => [event.type, event.detail.reason]), [['mosh:session-expired','account_changed']]);

  await api.request('/auth/login', {method: 'POST', body: {username: 'current-user', password: 'synthetic'}});
  api.user = {id: 'current-user'};
  assert.equal((await api.request('/tasks')).id, 'current-user-data');
  assert.equal(requests.length, 3);
  assert.equal(requests[2].headers.get('X-Mosh-Account'), 'current-user');
});

test('an ordinary record conflict leaves the session usable', async () => {
  let conflict = true;
  const {api, requests, events} = transport(() => {
    if (conflict) { conflict = false; return response({success: false, message: 'stale record'}, 409); }
    return ok({id: 'same-account-data'});
  });
  api.user = {id: 'current-user'};
  await assert.rejects(api.request('/tasks/1'), {status: 409});
  assert.equal((await api.request('/tasks/1')).id, 'same-account-data');
  assert.equal(requests.length, 2);
  assert.deepEqual(events, []);
});

test('bootstrap verifies the response account before applying any business data', async () => {
  const {api, requests, events} = transport(() => ok({
    user: {id: 'other-user'}, state: {salesTasks: [{id: 'other-account-task'}]}, settings: {},
  }));
  api.status = {accountId: 'current-user'};
  await assert.rejects(api.bootstrap(), mismatch);
  assert.equal(requests[0].url.pathname, '/api/bootstrap');
  assert.equal(requests[0].headers.get('X-Mosh-Account'), 'current-user');
  assert.equal(api.user, undefined);
  assert.deepEqual(Object.keys(api.initialState), []);
  assert.equal(events[0].detail.reason, 'account_changed');
});

test('an in-flight response cannot be returned after the account changes locally', async () => {
  let deliver;
  const {api, events} = transport(({headers}) => headers.get('X-Mosh-Account') === 'current-user'
    ? ok({id: 'current-account-data'})
    : new Promise(resolve => { deliver = resolve; }));
  api.user = {id: 'old-user'};
  const request = api.request('/tasks');
  api.user = {id: 'current-user'};
  deliver(ok({id: 'old-account-data'}));
  await assert.rejects(request, mismatch);
  assert.deepEqual(events, []);
  assert.equal((await api.request('/tasks')).id, 'current-account-data');
});
