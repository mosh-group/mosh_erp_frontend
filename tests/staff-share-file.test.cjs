'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');
const source = readFileSync(join(__dirname, '../js/staff-share-file.js'), 'utf8');
const pdf = new Blob(['%PDF-1.7\n', Uint8Array.of(0, 255, 200), '\n%%EOF\n'], {type:'application/pdf'});
const attachment = {key:'f #?ن', name:'ملف.PDF', mime:'application/pdf'};

function environment() {
  const requests = [], shares = [], checks = [], events = {};
  const meta = {...attachment, size:pdf.size, name:'تقرير العمل.pdf'};
  const api = {
    user:{id:'employee1'}, content:pdf,
    async request(path, options) {
      requests.push({path,options});
      return options.binary ? this.content : meta;
    },
  };
  const navigator = {
    canShare(data) { checks.push(data); return true; },
    share(data) { shares.push(data); return Promise.resolve(); },
  };
  const addEventListener = (event, fn) => { events[event] = fn; };
  const window = {isSecureContext:true, MoshApi:api, addEventListener};
  vm.runInNewContext(source, {window, document:{addEventListener}, navigator, File, Blob, DOMException});
  return {helper:window.MoshStaffShare, api, navigator, window, events, requests, shares, checks, meta};
}

test('prepare fetches authorized bytes only; a later explicit share passes just the exact file synchronously', async () => {
  const {helper, requests, shares, checks} = environment();
  assert.equal(helper.isPDF(attachment), true);
  assert.equal(helper.supported(), true);
  const file = await helper.prepare(attachment);
  const path = '/files/' + encodeURIComponent(attachment.key);
  assert.deepEqual(requests.map(r => r.path), [path, path + '/content']);
  assert.ok(requests.every(r => r.options.cache === 'no-store' && r.options.redirect === 'error' &&
    !r.options.body && !r.options.method));
  assert.equal(requests[1].options.binary, true);
  assert.ok(file instanceof File);
  assert.equal(file.name, 'تقرير العمل.pdf');
  assert.equal(file.type, 'application/pdf');
  assert.deepEqual(await file.arrayBuffer(), await pdf.arrayBuffer());
  assert.equal(shares.length, 0);
  const result = helper.share(file);
  assert.equal(shares.length, 1);
  assert.equal(shares[0], checks[0]);
  assert.deepEqual(Object.keys(shares[0]), ['files']);
  assert.equal(shares[0].files.length, 1);
  assert.equal(shares[0].files[0], file);
  await result;
});

test('feature detection and native refusal never send data through another route', async () => {
  for (const disable of [app => { app.window.isSecureContext = false; },
    app => { delete app.navigator.share; }, app => { delete app.navigator.canShare; }]) {
    const app = environment();
    disable(app);
    assert.equal(app.helper.supported(), false);
    await assert.rejects(app.helper.prepare(attachment), {name:'NotSupportedError'});
    assert.equal(app.requests.length, 0);
  }
  const {helper, navigator, shares} = environment();
  const file = await helper.prepare(attachment);
  navigator.canShare = () => false;
  assert.throws(() => helper.share(file), {name:'NotSupportedError'});
  assert.equal(shares.length, 0);
  navigator.canShare = () => true;
  navigator.share = () => Promise.reject(new DOMException('Cancelled', 'AbortError'));
  await assert.rejects(helper.share(file), {name:'AbortError'});
});

test('reject non-PDF, inaccessible, oversized, mismatched or unsafe metadata before fetching content', async () => {
  const {helper, requests, api} = environment();
  for (const bad of [null, {...attachment, name:'project.ai'}, {...attachment, deletedAt:'yesterday'},
    {...attachment, name:'file.pdf.exe'}, {...attachment, mime:'text/html'}]) {
    assert.equal(helper.isPDF(bad), false);
    await assert.rejects(helper.prepare(bad), {name:'DataError'});
  }
  await assert.rejects(helper.prepare({...attachment, key:'..'}), {name:'DataError'});
  assert.equal(requests.length, 0);
  api.request = async () => { throw Object.assign(new Error('Denied'), {status:403}); };
  await assert.rejects(helper.prepare(attachment), {status:403});
  for (const update of [{size:100*1024*1024 + 1}, {size:0}, {size:'n/a'}, {key:'other'},
    {name:'../private.pdf'}, {name:'unsafe\u202efile.pdf'}, {mime:'text/html'}]) {
    const app = environment();
    Object.assign(app.meta, update);
    await assert.rejects(app.helper.prepare(attachment), {name:update.size > 0 ? 'QuotaExceededError' : 'DataError'});
    assert.equal(app.requests.length, 1);
    assert.equal(app.shares.length, 0);
  }
});

test('task conversations share multiple images, voice recordings and videos in selection order', async () => {
  // Synthetic headers exercise the same signatures as browser-produced recordings.
  const fixtures = [
    ['jpg','image/jpeg','\xff\xd8\xff'],
    ['jpeg','image/jpeg','\xff\xd8\xff'],
    ['png','image/png','\x89PNG\r\n\x1a\n'],
    ['webp','image/webp','RIFF....WEBP'],
    ['gif','image/gif','GIF89a'],
    ['heic','image/heic','....ftypheic'],
    ['heif','image/heif','....ftypmif1'],
    ['mp3','audio/mpeg','ID3'],
    ['wav','audio/x-wav','RIFF....WAVE','audio/wav'],
    ['ogg','audio/ogg;codecs=opus','OggS','audio/ogg'],
    ['opus','audio/opus','OggS','audio/ogg'],
    ['webm','audio/webm;codecs=opus','\x1a\x45\xdf\xa3','audio/webm','video/webm'],
    ['m4a','audio/mp4','....ftypM4A ','audio/mp4','video/mp4'],
    ['aac','audio/aac','\xff\xf1'],
    ['flac','audio/flac','fLaC'],
    ['webm','video/webm','\x1a\x45\xdf\xa3'],
    ['mp4','video/mp4','....ftypisom'],
    ['mov','video/quicktime','....ftypqt  '],
  ];
  const {helper, api, shares, navigator} = environment();
  const stored = new Map();
  const messages = fixtures.map(([ext, mediaType, header, , servedType], i) => {
    const key = 'task/' + i, name = 'ملف ' + i + '.' + ext;
    const mime = servedType || mediaType;
    const content = new Blob([Buffer.from(header, 'latin1'), '\nfixture ' + i], {type:mime});
    const metadata = {key, name, mime, size:content.size};
    const path = '/files/' + encodeURIComponent(key);
    stored.set(path, metadata);
    stored.set(path + '/content', content);
    assert.equal(helper.isShareable(metadata), true);
    assert.equal(helper.isPDF(metadata), false);
    return {kind:'media', attachmentKey:key, name, mediaType, size:content.size};
  });
  api.request = async path => {
    assert.ok(stored.has(path));
    return stored.get(path);
  };
  const ready = await helper.prepareAll(messages);
  assert.equal(ready.length, messages.length);
  for (const [i, file] of ready.entries()) {
    assert.equal(file.name, messages[i].name);
    assert.equal(file.type, fixtures[i][3] || fixtures[i][1]);
    const blob = stored.get('/files/' + encodeURIComponent(messages[i].attachmentKey) + '/content');
    assert.deepEqual(await file.arrayBuffer(), await blob.arrayBuffer());
  }
  assert.equal(helper.canShare(ready), true);
  assert.equal(shares.length, 0);
  const send = helper.share(ready);
  assert.equal(shares.length, 1);
  assert.deepEqual(Object.keys(shares[0]), ['files']);
  assert.deepEqual(shares[0].files, ready);
  await send;
  navigator.canShare = data => data.files.length === 1;
  assert.equal(helper.canShare(ready), false);
  assert.equal(helper.canShare([ready[0]]), true);
  assert.equal(helper.canShare(ready[1]), true);
  assert.throws(() => helper.share(ready), {name:'NotSupportedError'});
  assert.equal(shares.length, 1);
});

test('enforce aggregate limits before fetching an excessive payload and before sharing', async () => {
  const {helper, meta, api, shares, requests} = environment();
  assert.equal(helper.MAX_FILES, 20);
  assert.equal(helper.MAX_BYTES, 100*1024*1024);
  await assert.rejects(helper.prepareAll([]), {name:'DataError'});
  await assert.rejects(helper.prepareAll(Array(21).fill(attachment)), {name:'QuotaExceededError'});
  assert.equal(requests.length, 0);
  const file = await helper.prepare(attachment);
  const twenty = Array(20).fill(file);
  assert.equal(helper.canShare(twenty), true);
  assert.equal(helper.canShare([]), false);
  assert.equal(helper.canShare([...twenty, file]), false);
  assert.throws(() => helper.share([...twenty, file]), {name:'QuotaExceededError'});
  const request = api.request.bind(api);
  api.request = async (path, opts) => path.endsWith('/second') ? {...meta,key:'second',size:helper.MAX_BYTES} : request(path, opts);
  await assert.rejects(helper.prepareAll([attachment, {...attachment,key:'second'}]), {name:'QuotaExceededError'});
  assert.equal(requests.filter(r => r.options.binary).length, 2, 'only the two small PDFs fetched');
  assert.equal(shares.length, 0);
});

test('reject MIME and signature mismatches, non-media, and revoked access midway through preparation', async () => {
  const app = environment();
  for (const item of [{name:'image.png', mediaType:'audio/webm'}, {name:'app.exe', mime:'image/jpeg'},
    {name:'notes.txt'}, {name:'voice.webm', type:'text/html'}, {name:'bad.svg', type:'image/svg+xml'}]) {
    assert.equal(app.helper.isShareable(item), false);
  }
  const image = {name:'photo.png', key:'image', mime:'image/png'};
  Object.assign(app.meta, image);
  app.api.content = new Blob([pdf], {type:image.mime});
  await assert.rejects(app.helper.prepare(image), {name:'DataError'});
  const other = environment();
  const request = other.api.request.bind(other.api);
  other.api.request = async (path, options) => {
    if (options.binary) other.events['mosh:session-expired']();
    return request(path, options);
  };
  await assert.rejects(other.helper.prepareAll([attachment, image]), {name:'InvalidStateError'});
  assert.equal(other.requests.length, 2);
  assert.equal(other.shares.length, 0);
});

test('reject invalid file signatures, types and incomplete bytes', async () => {
  for (const [content, size] of [[new Blob(['<html>%PDF-1.4\n%%EOF'])], [new Blob(['%PDF-1.4\ntruncated'])],
    [new Blob([pdf], {type:'text/html'})], [new Blob([pdf, 'extra bytes']), pdf.size]]) {
    const app = environment();
    app.api.content = content;
    app.meta.size = size ?? content.size;
    await assert.rejects(app.helper.prepare(attachment), {name:'DataError'});
    assert.equal(app.shares.length, 0);
  }
});

test('closing a review stops preparation before the next download',async()=>{
  const {api,helper,meta,shares}=environment(),controller=new AbortController();
  let requests=0;
  api.request=async(path,opts)=>{
    assert.equal(opts.signal,controller.signal);
    requests++;
    controller.abort();
    return meta;
  };
  await assert.rejects(helper.prepareAll([attachment,attachment],controller.signal),{name:'AbortError'});
  assert.equal(requests,1);
  assert.equal(shares.length,0);
});

test('only files prepared in the same active session can be shared', async () => {
  const {api, helper, requests, shares} = environment();
  assert.throws(() => helper.share(new File([pdf], attachment.name)), {name:'InvalidStateError'});
  const pending = helper.prepare(attachment);
  api.user.id = 'employee2';
  await assert.rejects(pending, {name:'InvalidStateError'});
  assert.equal(requests.length, 1);
  const file = await helper.prepare(attachment);
  api.user.id = 'employee3';
  assert.throws(() => helper.share(file), {name:'InvalidStateError'});
  assert.equal(shares.length, 0);
  for (const event of ['mosh:logout-complete', 'mosh:session-expired', 'mosh:account-changed', 'mosh:login-complete', 'pagehide']) {
    const app = environment();
    const ready = await app.helper.prepare(attachment);
    const downloading = app.helper.prepare(attachment);
    app.events[event]();
    await assert.rejects(downloading, {name:'InvalidStateError'});
    assert.throws(() => app.helper.share(ready), {name:'InvalidStateError'});
    assert.equal(app.shares.length, 0);
  }
});
