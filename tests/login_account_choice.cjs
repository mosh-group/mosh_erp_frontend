// Real entry script in an isolated DOM and API fixture. No network or database.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../js/api-boot.js'), 'utf8');

function element() {
  return {
    value: '', hidden: false, disabled: false, handlers: {}, attributes: {}, isConnected: true,
    addEventListener(type, fn) {
      const previous=this.handlers[type];
      this.handlers[type]=previous ? event=>{previous(event);return fn(event);} : fn;
    },
    getAttribute(key) { return this.attributes[key] ?? null; },
    setAttribute(key, value) { this.attributes[key] = value; },
    removeAttribute(key) { delete this.attributes[key]; },
    remove() { this.isConnected = false; },
    focus() { this.handlers.focus?.(); },
    blur() {},
  };
}

async function page(options = {}) {
  const calls = [], expectedBootstrapIds = [];
  const counts = {manifest: 0, bootstrap: 0, initialized: 0, finished: 0, reloads: 0};
  const form = element(), submit = element(), status = element(), retry = element(), entry = element();
  const refresh = element(), shell = element();
  const server = options.server || {accountId: options.authenticated === false ? null : 'previous-account'};
  form.elements = {username: element(), password: element()};
  form.reportValidity = () => true;
  const elements = {
    moshEntry36: entry, entry36Form: form, entry36Submit: submit, entry36Status: status,
    entry36Retry: retry, moshRefreshPage: refresh, appShell: shell,
  };
  if(options.browser){
    for(const id of ['entry36Remember','entry36Suggestions','entry36Quick','entry36QuickLabel','entry36TogglePassword']){
      elements[id]=element();
    }
    elements.entry36Suggestions.replaceChildren=()=>{};
    elements.entry36Suggestions.append=()=>{};
  }
  let failBootstrap = !!options.failBootstrap, failStatus = !!options.failStatus;
  const api = {
    initialState: {}, user: null,
    async request(route, request = {}) {
      calls.push({route, method: request.method || 'GET', body: request.body});
      if (route === '/auth/status') {
        if (failStatus) { failStatus = false; throw new Error('status unavailable'); }
        const authenticated = !!server.accountId;
        return {
          authenticated, setupRequired: !!options.setupRequired,
          ...(options.legacyStatus ? {} : {accountId: server.accountId}),
        };
      }
      if (route === '/auth/session'||route === '/auth/session?idle=1') {
        return {authenticated: !!server.accountId, accountId: server.accountId, idleSeconds: server.idleSeconds ?? 14400,
          salesCustomerRevision:server.salesCustomerRevision};
      }
      if (route === '/auth/activity') return {idleSeconds:14400};
      if (route === '/auth/me') return {id: server.accountId};
      if (route === '/auth/login') {
        if (request.body.password === 'incorrect') throw Object.assign(new Error('invalid credentials'), {status: 401});
        server.accountId = request.body.username;
        return {user: {id: server.accountId, welcomeAcknowledgedAt: '2026-12-01T09:00:00Z'}};
      }
      throw new Error('Unexpected API route: ' + route);
    },
    async bootstrap() {
      counts.bootstrap++;
      expectedBootstrapIds.push(api.status?.accountId);
      if (failBootstrap) { failBootstrap = false; throw new Error('bootstrap unavailable'); }
      options.beforeBootstrap?.(server);
      if (api.status?.accountId && api.status.accountId !== server.accountId) {
        throw Object.assign(new Error('account changed'), {status: 409, reason: 'account_changed'});
      }
      api.user = {id: server.accountId};
      return {user: api.user};
    },
    initialize: () => counts.initialized++, showError() {}, checkSalesCustomerRevision() {},
  };
  const eventTarget = () => {
    const events = new Map();
    return {
      addEventListener(type, fn, options = {}) {
        if (!events.has(type)) events.set(type, []);
        events.get(type).push({fn, options});
      },
      async dispatchEvent(event) {
        for (const item of [...(events.get(event.type) || [])]) {
          if (item.options.signal?.aborted) continue;
          if (item.options.once) events.get(event.type).splice(events.get(event.type).indexOf(item), 1);
          await item.fn(event);
        }
      },
    };
  };
  const window = {
    BroadcastChannel:options.browser?.Channel,
    ...eventTarget(), MoshApi: api, MoshAuth37: {}, MoshWorkdesk50: {render() {}},
    MoshBoot9: {waitForLogin() {}, loading() {}, finish() { counts.finished++; }},
    MoshPages: {configure() {}, async load() {}, installNavigation() {}, linkedSection: () => ''},
    MoshUiUpdates: options.resume ? {resume: options.resume, setManifest() {}, ready() {}} : undefined,
  };
  const document = {
    ...eventTarget(), getElementById: id => elements[id] || null, querySelectorAll: () => [],
    createElement: () => element(), body: {append(script) { if (script.onload) queueMicrotask(() => script.onload()); }},
    documentElement: {classList: {add() {}}}, readyState: 'complete', visibilityState: 'visible',
  };
  class FakeEvent {
    constructor(type, options = {}) { this.type = type; this.detail = options.detail; }
  }
  let now=100000;
  const context = vm.createContext({
    BroadcastChannel:options.browser?.Channel,crypto:require('node:crypto').webcrypto,
    localStorage:options.browser?.storage, sessionStorage:options.tabStorage,
    Date:{now:()=>now},
    window, document, navigator: {onLine: true}, performance: {mark() {}, getEntriesByType:()=>[{type:options.navigation}]}, AbortController,
    setTimeout: (fn, ms) => ms === 2000 ? null : setTimeout(fn, ms), clearTimeout, queueMicrotask,
    requestAnimationFrame: fn => queueMicrotask(fn), CustomEvent: FakeEvent, Event: FakeEvent,
    location: {reload() { counts.reloads++; }},
    fetch: async (url, request) => {
      options.onManifest?.(url,request);
      counts.manifest++;
      return {ok: true, json: async () => ({resources: {}, settings: {}, scripts: ['fixture-module.js']})};
    },
  });
  await vm.runInContext(source, context);
  return {
    elements, document, api, form, submit, status, retry, entry, calls, counts, server, shell, expectedBootstrapIds, window, eventTarget,
    routes: () => calls.map(call => call.route),
    login: async (username, password) => {
      form.elements.username.focus();
      form.elements.username.value = username;
      form.elements.password.focus();
      form.elements.password.value = password;
      await form.handlers.submit({preventDefault() {}});
    },
    retryStartup: async () => {
      retry.handlers.click();
      for (let n = 0; n < 100 && !counts.finished && retry.hidden && (form.hidden || submit.disabled); n++) {
        await new Promise(resolve => setTimeout(resolve, 2));
      }
    },
    async focus() { await window.dispatchEvent(new FakeEvent('focus')); },
    async interact(type, trusted=true) { await document.dispatchEvent({type,isTrusted:trusted}); },
    hide(hidden) { document.visibilityState=hidden?'hidden':'visible'; },
    goOffline() { context.navigator.onLine=false; },
    advance(seconds) { now+=seconds*1000; },
  };
}

test('a fresh open stops at login even when the browser already has a valid session', async () => {
  const manifests = [];
  const p = await page({onManifest:(url,request)=>manifests.push([url,request.cache])});
  assert.equal(p.form.hidden,false);
  assert.equal(p.api.user,null);
  assert.equal(p.api.status.authenticated,false);
  assert.equal(manifests.length,0);
  assert.equal(p.counts.bootstrap,0);
  assert.deepEqual(p.routes(),['/auth/status']);
  await p.login('previous-account','correct');
  assert.equal(manifests.length,1);
  assert.match(manifests[0][0],/^api-map\.json\?mosh_boot=\d+$/);
  assert.equal(manifests[0][1],'no-store');
  assert.equal(p.api.user.id, 'previous-account');
  assert.equal(p.entry.isConnected, false);
  assert.equal(p.counts.bootstrap, 1);
  assert.equal(p.counts.finished, 1);
  assert.deepEqual(p.expectedBootstrapIds, ['previous-account']);
  assert.equal(p.routes().includes('/auth/login'), true);
});

test('a legacy status response also waits for manual password entry', async () => {
  const p = await page({legacyStatus: true});
  assert.equal(p.api.user, null);
  assert.equal(p.form.hidden, false);
  assert.equal(p.counts.finished, 0);
  assert.deepEqual(p.expectedBootstrapIds, []);
  assert.equal(p.routes().includes('/auth/session'), true);
  assert.equal(p.routes().includes('/auth/login'), false);
});

test('submitted credentials choose the account when the session is unauthenticated', async () => {
  const p = await page({authenticated: false});
  await p.login('  another-user  ', 'chosen-password');
  const login = p.calls.find(call => call.route === '/auth/login');
  assert.equal(login.method, 'POST');
  assert.equal(login.body.username, 'another-user');
  assert.equal(login.body.password, 'chosen-password');
  assert.equal(p.api.user.id, 'another-user');
  assert.deepEqual(p.expectedBootstrapIds, ['another-user']);
  assert.equal(p.counts.bootstrap, 1);
  assert.equal(p.counts.finished, 1);
  assert.equal(p.form.elements.password.value, '');
});

test('rejected credentials never fall back to a server account detected later', async () => {
  const p = await page({authenticated: false});
  p.server.accountId = 'other-tab-user';
  await p.login('another-user', 'incorrect');
  assert.equal(p.counts.bootstrap, 0);
  assert.equal(p.counts.manifest, 0);
  assert.equal(p.counts.finished, 0);
  assert.equal(p.form.hidden, false);
  assert.equal(p.submit.disabled, false);
  assert.equal(p.form.elements.password.value, '');
  assert.equal(p.status.attributes.role, 'alert');
  await p.login('another-user', 'correct');
  assert.equal(p.api.user.id, 'another-user');
  assert.equal(p.counts.finished, 1);
});

test('opening a new tab requires credentials again without disturbing an active tab', async () => {
  const server = {accountId: null};
  const first = await page({server});
  await first.login('another-user', 'correct');
  assert.equal(first.counts.finished, 1);
  const next = await page({server});
  assert.equal(next.counts.finished, 0);
  assert.equal(next.form.hidden, false);
  assert.equal(next.api.user, null);
  assert.equal(next.routes().includes('/auth/login'), false);
  assert.equal(first.api.user.id, 'another-user');

  server.accountId = null;
  const loggedOut = await page({server});
  assert.equal(loggedOut.form.hidden, false);
  assert.equal(loggedOut.counts.bootstrap, 0);
});

test('startup data retry preserves the explicit account without replaying credentials', async () => {
  const p = await page({authenticated: false, failBootstrap: true});
  await p.login('another-user', 'correct');
  assert.equal(p.retry.hidden, false);
  assert.equal(p.counts.finished, 0);
  await p.retryStartup();
  assert.equal(p.counts.bootstrap, 2);
  assert.equal(p.counts.finished, 1);
  assert.equal(p.api.user.id, 'another-user');
  assert.equal(p.routes().filter(route => route === '/auth/login').length, 1);
});

test('status connection retry still shows sign-in if there is no valid session', async () => {
  const p = await page({authenticated: false, failStatus: true});
  assert.equal(p.submit.disabled, true);
  assert.equal(p.retry.hidden, false);
  await p.retryStartup();
  assert.equal(p.submit.disabled, false);
  assert.equal(p.form.hidden, false);
  assert.equal(p.counts.bootstrap, 0);
  assert.equal(p.counts.manifest, 0);
});

test('initial installation still loads without opening employee workspace data', async () => {
  const setup = await page({authenticated: false, setupRequired: true});
  assert.equal(setup.counts.initialized, 1);
  assert.equal(setup.counts.finished, 1);
  assert.equal(setup.counts.bootstrap, 0);
});

test('a revision reload resumes a matching authenticated account', async () => {
  const p = await page({resume: {id: 'previous-account'}});
  assert.equal(p.counts.finished, 1);
  assert.equal(p.api.user.id, 'previous-account');
  assert.equal(p.routes().includes('/auth/login'), false);
});

test('session polling locks a changed sales workspace with an open dialog and resumes the same account', async () => {
  const values = new Map(), tabStorage = {
    setItem:(key,value)=>values.set(key,value), getItem:key=>values.get(key), removeItem:key=>values.delete(key),
  };
  const server = {accountId:'sales', salesCustomerRevision:'first'};
  const p = await page({resume:{id:'sales'}, server, tabStorage});
  const dialog = {open:true, close(){this.open=false;}};
  p.document.querySelectorAll = selector => selector === 'dialog[open]' ? [dialog] : [];
  p.api.checkSalesCustomerRevision = revision => {
    if(revision === 'second') p.document.dispatchEvent({type:'mosh:sales-customers-changed'});
  };
  await p.focus();
  assert.equal(p.counts.reloads, 0);
  assert.equal(dialog.open, true);
  server.salesCustomerRevision = 'second';
  await p.focus();
  await p.focus();
  assert.equal(p.counts.reloads, 1);
  assert.equal(p.shell.attributes.inert, '');
  assert.equal(dialog.open, false);
  assert.equal(p.retry.hidden, false);
  assert.deepEqual(p.routes(), ['/auth/status','/auth/session?idle=1','/auth/session?idle=1']);
  const resumed = await page({navigation:'reload', server, tabStorage});
  assert.equal(resumed.api.user.id, 'sales');
  assert.equal(resumed.counts.bootstrap, 1);
  assert.deepEqual(resumed.routes(), ['/auth/status']);
});

test('a revision marker cannot resume a different or logged-out account', async () => {
  for (const opts of [{resume: {id: 'another-account'}}, {authenticated: false, resume: {id:'previous-account'}}]) {
    const p = await page(opts);
    assert.equal(p.counts.bootstrap, 0);
    assert.equal(p.counts.finished, 0);
    assert.equal(p.form.hidden, false);
  }
});

test('boot and retries never switch to another tab’s new account', async () => {
  for (const authenticated of [true, false]) {
    const p = await page({authenticated, resume: authenticated ? {id:'previous-account'} : null, beforeBootstrap(server) { server.accountId = 'other-tab-user'; }});
    if (!authenticated) await p.login('explicit-user', 'correct');
    const selected = authenticated ? 'previous-account' : 'explicit-user';
    assert.equal(p.counts.finished, 0);
    assert.equal(p.api.user, null);
    assert.deepEqual(p.expectedBootstrapIds, [selected]);
    assert.equal(p.retry.hidden, false);
    await p.retryStartup();
    assert.equal(p.counts.finished, 0);
    assert.notEqual(p.api.user?.id, 'other-tab-user');
    assert.ok(p.expectedBootstrapIds.every(id => id === selected));
    assert.equal(p.routes().filter(route => route === '/auth/login').length, authenticated ? 0 : 1);
  }
});

test('only trusted interaction renews a live workspace and background activity does not', async () => {
  const p = await page({resume:{id:'previous-account'}});
  await p.focus();
  await p.interact('pointerdown',false);
  p.hide(true);
  await p.interact('keydown');
  assert.deepEqual(p.routes(), ['/auth/status', '/auth/session?idle=1']);
  p.hide(false);
  await p.interact('keydown');
  await p.interact('input');
  assert.equal(p.calls.filter(item=>item.route==='/auth/activity'&&item.method==='POST').length,1);
  p.advance(16);
  await p.interact('wheel');
  assert.equal(p.routes().filter(route=>route==='/auth/activity').length,2);
  assert.equal(p.routes().includes('/auth/login'), false);
  assert.equal(p.api.user.id, 'previous-account');
  assert.equal(p.counts.bootstrap, 1);
  p.server.accountId = 'another-account';
  await p.focus();
  assert.equal(p.routes().at(-1), '/auth/session?idle=1');
  assert.equal(p.api.user, null);
  await p.interact('pointerdown');
  assert.equal(p.routes().at(-1), '/auth/session?idle=1');
});

test('an offline workspace locks at four hours or at a shorter deadline confirmed by the server',async()=>{
  for(const seconds of [14400,90]){
    const p=await page({resume:{id:'previous-account'}});
    p.server.idleSeconds=seconds;
    await p.focus();
    p.goOffline();p.advance(seconds-1);await p.focus();
    assert.equal(p.api.user.id,'previous-account');
    p.advance(1);await p.focus();
    assert.equal(p.api.user,null);
    assert.equal(p.shell.attributes.inert,'');
    assert.equal(p.routes().includes('/auth/activity'),false);
  }
});

test('a tab stops showing its old workspace when the browser account changes', async () => {
  const p = await page();
  await p.login('previous-account','correct');
  assert.equal(p.api.user.id, 'previous-account');
  p.server.accountId = 'other-tab-user';
  await p.focus();
  assert.equal(p.api.user, null);
  assert.equal(p.shell.attributes.inert, '');
  assert.equal(p.counts.bootstrap, 1);
});
// Separate JS contexts, real BroadcastChannel, simulated server and browser storage.
function testBrowser(t) {
  const channels=new Set(), values=new Map(),group=require('node:crypto').randomUUID();
  const close=()=>{for(const ch of channels)ch.close();channels.clear();};
  t.after(close);
  return {close,closeFirst:()=>channels.values().next().value.close(),storage:{
    getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value),
    removeItem:key=>values.delete(key),values,
  },Channel:class extends BroadcastChannel {
    constructor(name){super(name+group);channels.add(this);}
  }};
}
const enter=p=>p.form.handlers.submit({preventDefault(){}});
async function optedIn(t){
  const browser=testBrowser(t),server={accountId:null};
  const open=()=>page({browser,server});
  const first=await open();
  first.elements.entry36Quick.checked=true;
  first.elements.entry36Quick.handlers.change();
  await first.login('sample','temporary-test!');
  assert.equal(first.counts.finished,1);
  assert.deepEqual([...browser.storage.values.values()],['["sample"]']);
  return {first,open,server,browser};
}
test('quick entry needs an explicit click and rechecks the session without sending credentials',async t=>{
  const {open}=await optedIn(t);
  const p=await open();
  assert.equal(p.form.elements.username.value,'sample');
  assert.equal(p.form.elements.password.value,'');
  assert.equal(p.form.elements.password.required,false);
  assert.equal(p.elements.entry36TogglePassword.hidden,true);
  assert.equal(p.counts.bootstrap,0);
  await enter(p);
  assert.deepEqual(p.routes().slice(0,2),['/auth/status','/auth/status']);
  assert(!p.routes().includes('/auth/login'));
  assert.equal(p.counts.finished,1);
});
test('browser restart keeps only a name even when the test server restores its cookie',async t=>{
  const {open,browser}=await optedIn(t);
  browser.close();
  const p=await open();
  assert.equal(p.form.elements.username.value,'sample');
  assert.equal(p.form.elements.password.value,'');
  assert(!p.elements.entry36Quick.checked);
  assert.equal(p.counts.bootstrap,0);
  await p.login('sample','incorrect');
  assert.equal(p.counts.bootstrap,0);
});
for(const action of ['change','expire','logout','optout','edit','close']){
 test('quick entry falls back to password on '+action,async t=>{
  const {open,first,server,browser}=await optedIn(t);
  const p=await open();
  assert.equal(p.elements.entry36Quick.checked,true);
  if(action==='change'||action==='expire'||action==='close'){
    if(action==='close')browser.closeFirst();
    else server.accountId=action==='change'?'someone-else':null;
    await enter(p);
  }else if(action==='logout'){
    await first.document.dispatchEvent({type:'mosh:logout-complete'});
    for(let i=0;i<30&&p.elements.entry36Quick.checked;i++)await new Promise(r=>setTimeout(r,5));
  }else if(action==='edit')p.form.elements.password.focus();
  else {p.elements.entry36Quick.checked=false;p.elements.entry36Quick.handlers.change();}
  assert.equal(p.counts.bootstrap,0);
  assert.equal(p.form.elements.password.required,true);
  assert.equal(p.elements.entry36Quick.checked,false);
  assert.equal(p.form.elements.password.value,'');
 });
}
test('remember-name by itself never enables quick entry',async t=>{
 const browser=testBrowser(t),server={accountId:null};
 const p=await page({browser,server});
 p.elements.entry36Remember.checked=true;
 await p.login('sample','test');
 const second=await page({browser,server});
 assert.equal(second.form.elements.username.value,'sample');
 assert.equal(second.counts.bootstrap,0);
 assert(!second.elements.entry36Quick.checked);
});

test('only real input from the currently authorized board frame counts as session activity', async () => {
  const p=await page({resume:{id:'previous-account'}});
  const child=p.eventTarget(), frame={id:'salesBoardsWorkspace',contentWindow:{},contentDocument:child};
  let owner=frame.contentWindow;
  p.window.MoshSalesBoards={ownsFrame:value=>value===owner};
  const count=()=>p.routes().filter(r=>r==='/auth/activity').length;
  const interact=(trusted=true)=>child.dispatchEvent({type:'keydown',isTrusted:trusted});
  await p.document.dispatchEvent({type:'load',target:frame});
  await interact(false);assert.equal(count(),0);
  p.hide(true);await interact();assert.equal(count(),0);
  p.hide(false);await interact();assert.equal(count(),1);
  await p.interact('input');assert.equal(count(),1);
  p.advance(16);await interact();assert.equal(count(),2);
  owner={};p.advance(16);await interact();assert.equal(count(),2);
  owner=frame.contentWindow;frame.contentDocument=p.eventTarget();
  await interact();assert.equal(count(),2);
  await p.document.dispatchEvent({type:'load',target:frame});
  await frame.contentDocument.dispatchEvent({type:'wheel',isTrusted:true});assert.equal(count(),3);
  await p.document.dispatchEvent({type:'mosh:logout-complete'});
  p.advance(16);await frame.contentDocument.dispatchEvent({type:'keydown',isTrusted:true});assert.equal(count(),3);
});
