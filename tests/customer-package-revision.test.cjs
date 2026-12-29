const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = name => fs.readFileSync(path.join(__dirname, '../js', name), 'utf8');
const tick = () => new Promise(resolve => setImmediate(resolve));

// Exercise the package screen with the real request-id and account guards, without a server.
function fixture(lang = 'ar') {
  const nodes = new Map(), events = {}, requests = [], notices = [];
  const task = {id:'T/7', taskNo:'TASK-07', packageItemType:'post', done:true,
    canOpen:false, canRequestRevision:true, version:4};
  const pkg = {id:'P1', name:'حملة', tasks:[task], targets:{post:1, story:1},
    counts:{post:{created:1, done:1}, story:{created:0, done:0}}};
  const user = {id:'person', customerPackagePermissions:{view:true}};
  const app = {
    user, refreshes:0,
    async request(url, options) {
      requests.push({url, ...options});
      return options.method === 'POST' ? this.save() : pkg;
    },
    save() {return {id:task.id, task:{id:task.id, _version:5}};},
    async refresh() {this.refreshes++;}
  };
  const node = name => {
    if (!nodes.has(name)) nodes.set(name, {
      dataset:{}, value:'', isConnected:true,
      setAttribute(){}, removeAttribute(){}, focus(){}, scrollIntoView(){}, remove(){},
      querySelector:node, querySelectorAll:()=>[], replaceChildren(){},
      addEventListener(type, fn){this[type]=fn;},
      showModal(){this.open=true;}, close(){this.open=false;},
    });
    return nodes.get(name);
  };
  const dialog = node('dialog'), form = node('cpRevisionForm'), field = node('reason');
  const send = node('[type=submit]'), error = node('[role=alert]');
  form.elements = {reason:field};
  dialog.querySelectorAll = () => [field,send];
  const document = {
    documentElement:{lang}, body:{append(){}}, querySelector:()=>null,
    getElementById:node, createElement:node,
    addEventListener(type, fn){(events[type] ||= []).push(fn);},
  };
  let serial = 0;
  const context = {document, addEventListener(){}, crypto:{randomUUID:()=>String(++serial)}, confirm:()=>true,
    MoshApi:app, MoshUI19:{toast:(...args)=>notices.push(args)}};
  context.window = context;
  vm.runInNewContext([source('action-guard.js'),source('r34-ui.js'),source('customer-packages.js')].join('\n'), context);
  return {api:context.MoshCustomerPackages, ui:context.Mosh34, app, user, pkg, task, requests, dialog, send, field, error, notices,
    click:cp=>dialog.click({target:{closest:()=>({dataset:{cp, id:task.id}})}}),
    emit:type=>events[type]?.forEach(handler=>handler()),
    enter:value=>{field.value=value;field.oninput();},
    submit:()=>form.onsubmit({preventDefault(){}}),
  };
}

test('a concurrent command sends one write and an uncertain retry keeps its request ID', async () => {
  const f = fixture(), holder = {}, payload = {reason:'Revision'};
  let fail;
  f.app.save = () => new Promise((_, reject) => { fail = reject; });
  const first = f.ui.commit(holder,'/revision',payload);
  const second = f.ui.commit(holder,'/revision',payload);
  assert.equal(f.requests.length,1);
  await assert.rejects(f.ui.commit(holder,'/revision',{reason:'Different'}));
  fail(new Error('Lost connection'));
  const outcomes = await Promise.allSettled([first,second]);
  assert.ok(outcomes.every(row => row.status === 'rejected'));
  f.app.save = () => ({saved:true});
  await f.ui.commit(holder,'/revision',payload);
  assert.equal(f.requests.length,2);
  assert.equal(f.requests[0].body.requestId,f.requests[1].body.requestId);
  await f.ui.commit(holder,'/revision',payload);
  assert.notEqual(f.requests[1].body.requestId,f.requests[2].body.requestId);
});

test('the server grant is independent of task read access, with per-deliverable completion and archive guards', async () => {
  const f = fixture();
  await f.api.show(f.pkg.id);
  assert.match(f.dialog.innerHTML, /طلب تعديل بعد النشر/);
  assert.doesNotMatch(f.dialog.innerHTML, /data-cp="task"/);
  f.click('revision');
  assert.match(f.dialog.innerHTML, /TASK-07/);
  assert.match(f.dialog.innerHTML, /required maxlength="1000"/);
  assert.match(f.dialog.innerHTML, /مهامي/);
  f.click('back');
  await tick();
  for (const patch of [{canRequestRevision:false},{canRequestRevision:1},{version:'4'},{version:0},{version:1.5}]) {
    f.pkg.tasks = [{...f.task,...patch}];
    await f.api.show(f.pkg.id);
    assert.doesNotMatch(f.dialog.innerHTML, /data-cp="revision"/);
  }
  f.pkg.tasks = [f.task];
  f.pkg.counts.post = {created:2,done:2};
  await f.api.show(f.pkg.id);
  assert.match(f.dialog.innerHTML, /data-cp="revision"/, 'extra posts cannot replace missing stories');
  f.pkg.counts.story.done = 1;
  await f.api.show(f.pkg.id);
  assert.doesNotMatch(f.dialog.innerHTML, /data-cp="revision"/);
  f.pkg.counts.story.done = 0;
  f.pkg.archive = {at:'2026-12-20'};
  await f.api.show(f.pkg.id);
  assert.doesNotMatch(f.dialog.innerHTML, /data-cp="revision"/);
});

test('nonblank reason, busy state, safe retry and package refresh', async () => {
  const f = fixture('en');
  await f.api.show(f.pkg.id);
  f.click('revision');
  for (const text of ['  ', '\u200B', 'x'.repeat(1001)]) {
    f.enter(text);
    assert.equal(f.send.disabled,true);
    await f.submit();
  }
  assert.equal(f.requests.length,1);
  f.enter('  Update the logo  ');
  const saved = f.app.save;
  f.app.save = async () => {throw new Error('Connection lost');};
  const first = f.submit();
  assert.equal(f.field.disabled,true);
  f.click('close');
  await f.submit();
  await first;
  assert.equal(f.requests.length,2);
  assert.equal(f.error.textContent,'Connection lost');
  assert.equal(f.field.readOnly,true);
  f.app.save = saved;
  await f.submit();
  await tick();
  const [post,retry] = f.requests.filter(row => row.method === 'POST');
  assert.equal(post.url,'/r34/tasks/T%2F7/package-revision');
  assert.deepEqual({...post.body},{version:4,reason:'Update the logo',requestId:'r34-1'});
  assert.equal(post.body.requestId,retry.body.requestId);
  assert.equal(f.requests.at(-1).url,'/customer-packages/P1');
  assert.equal(f.app.refreshes,1);
  assert.match(f.dialog.innerHTML,/back in My Tasks/);
});

test('revisions require a visible package and never start from tracking', async () => {
  const f = fixture();
  f.user.customerPackagePermissions = {};
  f.user.canExecuteMarketingAssignment = true;
  assert.equal(f.api.requestTrackedRevision,undefined);
  await f.api.show(f.pkg.id);
  assert.equal(f.requests.length,0);
  assert.ok(!f.dialog.open);
});

test('a stale task cannot be sent, and switching accounts invalidates pending submissions', async () => {
  const f = fixture();
  await f.api.show(f.pkg.id);
  f.click('revision');
  f.enter('تغيير الصورة');
  f.task.version++;
  await f.submit();
  assert.equal(f.send.disabled,true);
  assert.equal(f.requests.length,1);
  f.click('back');
  await tick();
  f.click('revision');
  f.enter('تغيير الصورة');
  const pending = f.submit();
  f.emit('mosh:logout-complete');
  f.user.id = 'new-account';
  await pending;
  assert.equal(f.dialog.open,false);
  assert.equal(f.app.refreshes,0);
  assert.equal(f.notices.length,0);
});
