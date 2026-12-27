'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const source = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const base = 'https://mosh.example/erp/';
const endpoint = base + 'share-target';
const file = new File(['synthetic'], 'عمل.txt', {type:'text/plain'});

function environment(fetch) {
  const listeners = {}, registrations = [];
  let now = Date.now();
  const common = {URL, Response, File, atob, crypto, Date:{now:()=>now}, setTimeout(){}, clearTimeout(){}};
  const self = {registration:{scope:base}, addEventListener:(name, fn) => { listeners[name] = fn; }};
  vm.runInNewContext(source('mosh-push-sw.js'), {...common, self, fetch});

  function intercept(request) {
    let result;
    listeners.fetch({request, respondWith:value=>{result = value;}});
    return result;
  }
  function post(fields, url = endpoint, method = 'POST') {
    const body = new FormData();
    for (const [name, value] of fields) body.append(name, value);
    const request = new Request(url, {method, body:method === 'GET' ? undefined : body});
    return intercept(request);
  }
  async function share(fields) {
    const response = await post(fields);
    assert.equal(response.status, 303);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const redirect = new URL(response.headers.get('location'));
    assert.equal(redirect.origin + redirect.pathname + redirect.search, base + 'index.html');
    assert.match(redirect.hash, /^#moshShare=[0-9a-f-]{36}$/);
    return redirect.hash;
  }
  function message(token, url) {
    let reply;
    listeners.message({data:{action:'TAKE_MOSH_SHARE', token}, source:{url},
      ports:[{postMessage:value=>{reply = value;}}]});
    return reply;
  }
  function page(hash = '', owner = '', secure = true) {
    const location = new URL('index.html?lang=ar' + hash, base);
    const history = {replaceState(_a,_b,url){location.href = new URL(url, location).href;}};
    const events = {};
    const document = {addEventListener:(name, fn)=>{events[name] = fn;}};
    const window = {isSecureContext:secure, MoshApi:{user:{id:owner}}};
    class MessageChannel {
      port1 = {close(){}};
      port2 = {postMessage:value => queueMicrotask(()=>this.port1.onmessage({data:value}))};
    }
    const scriptURL = base + 'mosh-push-sw.js';
    const controller = {scriptURL, postMessage:(data, [port]) => {
      listeners.message({data, source:{url:location.href}, ports:[port]});
    }};
    const navigator = {serviceWorker:{controller, register:(url, options)=>registrations.push([url, options.scope])}};
    vm.runInNewContext(source('js/mosh-share-receiver.js'), {...common, location, history, document, window, navigator, MessageChannel});
    return {location, events, window, take:window.MoshShareReceiver.take};
  }
  return {share, post, intercept, message, page, registrations, expire:()=>{now += 300001;}};
}

test('only failed app launches receive a private-data-free retry page, never API responses or HTTP errors', async () => {
  const launch = {method:'GET', mode:'navigate', destination:'document', url:base};
  const requests = [];
  let response;
  const app = environment(async request => {
    requests.push(request);
    if (response) return response;
    throw new TypeError('offline');
  });
  for (const other of [
    {method:'POST'}, {mode:'same-origin'}, {destination:'iframe'}, {url:base + 'api/session'},
    {url:base + 'other.html'}, {url:'https://other.example/erp/'}, {url:endpoint},
  ]) assert.equal(app.intercept({...launch, ...other}), undefined);
  assert.equal(requests.length, 0);

  for (const url of [base, base + 'index.html?section=private_route']) {
    const fallback = await app.intercept({...launch, url});
    assert.equal(fallback.status, 503);
    assert.equal(fallback.headers.get('cache-control'), 'no-store');
    assert.match(fallback.headers.get('content-type'), /text\/html/);
    const html = await fallback.text();
    assert.match(html, /إعادة المحاولة/);
    assert.doesNotMatch(html, /private_route/);
  }
  for (const status of [200, 401, 503]) {
    response = new Response('server result', {status});
    assert.equal(await app.intercept(launch), response);
    assert.equal(requests.at(-1), launch);
  }
});

test('explicit Apple shortcut paste decodes only tagged PDF data into an attachment', async () => {
  const {decodePDF}=environment().page('#moshShare=clipboard').window.MoshShareReceiver;
  const pdf='%PDF-1.5\nExample\x00\xff\n%%EOF';
  const file=decodePDF('MOSH-PDF:'+btoa(pdf));
  assert.equal(file.name,'WhatsApp.pdf');
  assert.equal(file.type,'application/pdf');
  assert.deepEqual(Buffer.from(await file.arrayBuffer()),Buffer.from(pdf,'latin1'));
  for(const bad of ['', btoa(pdf), 'ordinary text','MOSH-PDF:'+btoa('<html>'), 'MOSH-PDF:JVBERi0=', 'MOSH-PDF:JVBERi0!']){
    assert.equal(decodePDF(bad),null);
  }
});

test('only the exact share POST is intercepted; text and files cross one in-memory handoff', async () => {
  const app = environment();
  for (const other of [base, endpoint + '?copy=1', endpoint + '/', 'https://elsewhere.example/erp/share-target']) {
    assert.equal(app.post([], other), undefined);
  }
  assert.equal(app.post([], endpoint, 'GET'), undefined);
  const hash = await app.share([['title','عنوان'], ['text','تفاصيل'], ['url','https://example.org/'],
    ['files',file], ['files',new File(['second'], 'second.txt')]]);
  const token = hash.split('=')[1];
  for (const source of ['https://other.example/erp/', base + 'other.html']) {
    assert.equal(app.message(token, source), undefined);
  }
  const page = app.page(hash);
  assert.equal(page.location.href, base + 'index.html?lang=ar');
  assert.equal(app.message(token, base).error, true, 'claimed before login');
  page.window.MoshApi.user.id = 'one';
  page.events['mosh:login-complete']();
  const [value, duplicate] = await Promise.all([page.take(), page.take()]);
  assert.equal(value.text, 'عنوان\nتفاصيل\nhttps://example.org/');
  assert.equal(value.files.length, 2);
  assert.equal(value.files[0].name, file.name);
  assert.equal(await value.files[1].text(), 'second');
  assert.equal(duplicate, null);
  assert.equal((await app.page(hash).take()).error, true);
});

test('validation, lifetime, restart and unsupported environments fail closed', async () => {
  const app = environment();
  for (const fields of [[], [['text','  ']], [['files','text']], [['text','a'.repeat(20001)]],
    [['title','header'], ['text','a'.repeat(20000)]], Array.from({length:21},()=>['files',file])]) {
    assert.equal((await app.page(await app.share(fields)).take()).error, true);
  }
  const hash = await app.share([['text','ttl']]);
  app.expire();
  assert.equal((await app.page(hash).take()).error, true);
  const waiting = app.page(await app.share([['files',file]]));
  app.expire();
  assert.equal((await waiting.take()).error, true);
  assert.equal((await environment().page(hash).take()).error, true);
  assert.equal((await app.page('#moshShare=invalid').take()).error, true);
  assert.equal((await app.page(hash,'',false).take()).error, true);
});

test('file count, text length and per-file limits include the exact boundary', async () => {
  const app = environment();
  const valid = await app.share([['text','a'.repeat(20000)], ...Array.from({length:20},()=>['files',file])]);
  const result = await app.page(valid).take();
  assert.equal(result.files.length, 20);
  assert.equal(result.text.length, 20000);
  // Keep CI lightweight while testing each side of the 25 MiB boundary.
  for (const extra of [0,1]) {
    const sample = new File(['x'], 'test.txt');
    Object.defineProperty(sample, 'size', {value:25*1024*1024 + extra});
    const response = await app.intercept({method:'POST', url:endpoint,
      headers:new Headers({'Content-Type':'multipart/form-data; boundary=test'}),
      formData:async()=>({getAll:key=>key === 'files' ? [sample] : []})});
    const item = await app.page(new URL(response.headers.get('location')).hash).take();
    if (extra) assert.equal(item.error, true);
    else assert.equal(item.files[0].size, sample.size);
  }
});

test('session boundaries discard the share, including a response still in flight', async () => {
  const app = environment();
  for (const name of ['mosh:logout-complete','mosh:session-expired']) {
    const page = app.page(await app.share([['text','discard']]), 'one');
    const result = page.take();
    page.events[name]();
    assert.equal(await result, null);
  }
  const page = app.page(await app.share([['text','discard']]), 'one');
  page.window.MoshApi.user.id = 'two';
  assert.equal(await page.take(), null);
});

test('ordinary startup reuses push registration; clipboard marker is passive', async () => {
  const app = environment();
  const page = app.page('#moshPush=abc');
  assert.equal(await page.take(), null);
  assert.equal(page.location.hash, '#moshPush=abc');
  assert.deepEqual(app.registrations, [[base + 'mosh-push-sw.js',base]]);
  const apple = app.page('#moshShare=clipboard');
  assert.equal((await apple.take()).clipboard, true);
  assert.equal(await apple.take(), null);
  assert.equal(apple.location.hash, '');
  assert.equal(app.registrations.length, 1);
});
