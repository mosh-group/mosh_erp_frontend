// Playwright regression with an isolated Chrome profile and intercepted local files/API only.
const assert = require('node:assert/strict');
const {fixtureSignIn} = require('./fixture_signin.cjs');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');

const root = path.resolve(__dirname, '../..');
const {resources,settings:settingPaths} = JSON.parse(fs.readFileSync(path.join(root,'api-map.json')));
const origin = 'http://localhost:5500';
const endpoint = '/api/personal-reminders';
const headers = {
  'Access-Control-Allow-Origin':origin, 'Access-Control-Allow-Credentials':'true',
  'Access-Control-Allow-Headers':'Content-Type, X-CSRF-TOKEN, X-Mosh-Account, Idempotency-Key',
  'Access-Control-Allow-Methods':'GET, POST, OPTIONS'
};

function bootstrap(id) {
  const state = {salesOrders:[]};
  function set(key,value) {
    const keys = key.split('.');
    let node = state;
    for (const part of keys.slice(0,-1)) node = node[part] ||= {};
    node[keys.at(-1)] = value;
  }
  for (const entry of Object.values(resources)) set(entry.statePath, entry.mode === 'map' ? {} : []);
  for (const key of Object.values(settingPaths)) set(key,{});
  const user = {id, name:'اختبار', username:id, active:true, isRoot:false, _version:1,
    roleId:'role_employee', department:'التصميم', taskScope:'mine', landing:'dashboard', moduleOverrides:{}};
  return {state, user, users:[user], roles:[], security:{sessionMinutes:480}, resources, settingPaths,
    loadedResources:Object.keys(resources), settings:{}, csrfToken:'test-token', revision:1};
}

const uid = alias => '01JHQ85D1E8N5V4QXJHN8XAWQ'+alias.toUpperCase();
const reminder = (alias,title,dueAt=null) => ({id:uid(alias),title,dueAt,repeat:'none',completedAt:null});
const first = 'مراجعة المخطط';
const due = 'موعدي الخاص';
const done = 'تمت المراجعة';
const initial = [
  reminder('a',first,new Date(Date.now()+7*86400000).toISOString()),
  reminder('b','الاتصال بالعميل'),
  reminder('c',due,new Date().toISOString()),
  {...reminder('d',done),completedAt:new Date().toISOString()}
];

function apply(store,change) {
  const item = store.items.find(row=>row.id === change.id);
  const fields = {title:change.title,dueAt:change.dueAt,repeat:change.repeat};
  switch (change.action) {
    case 'reorder': {
      const open = store.items.filter(row=>!row.completedAt);
      assert.deepEqual([...change.ids].sort(),open.map(row=>row.id).sort());
      store.items = [...change.ids.map(id=>open.find(row=>row.id===id)),...store.items.filter(row=>row.completedAt)];
      break;
    }
    case 'create': store.items.push({...reminder('e'),...fields}); break;
    case 'edit': Object.assign(item,fields); break;
    case 'delete': assert.ok(item); store.items.splice(store.items.indexOf(item),1); break;
    case 'complete': item.completedAt = new Date().toISOString(); break;
    case 'reopen': item.completedAt = null; break;
    case 'snooze': item.dueAt = change.dueAt; break;
    default: assert.fail('Unexpected reminder action '+change.action);
  }
  store.version++;
}

async function setup(page) {
  const store = {version:0,items:structuredClone(initial)};
  const api = {store,boot:bootstrap('STAFF'),writes:[],fail:false};
  await fixtureSignIn(page, () => api.boot);
  await page.context().route('**/*',async route=>{
    const req = route.request();
    const url = new URL(req.url());
    const {pathname} = url;
    if (!pathname.startsWith('/api/')) {
      if (url.origin !== origin) return route.abort();
      const file = path.resolve(root,'.'+decodeURIComponent(pathname==='/'?'/index.html':pathname));
      if (!file.startsWith(root+path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return route.fulfill({status:404});
      return route.fulfill({path:file});
    }
    const ok = data => route.fulfill({headers,json:{success:true,data}});
    const {boot} = api;
    if (req.method()==='OPTIONS') return ok({});
    if (pathname==='/api/bootstrap') return ok(boot);
    if (pathname!==endpoint) {
      if (req.method()!=='GET') assert.doesNotMatch(pathname,/^\/api\/(transactions|tasks)(?:\/|$)/);
      return ok({items:[],employees:[],totals:{},capabilities:{}});
    }
    assert.equal(req.headers()['x-mosh-account'],boot.user.id);
    if (req.method()==='GET') return ok(api.store);
    assert.equal(req.method(),'POST');
    assert.equal(req.headers()['x-csrf-token'],boot.csrfToken);
    const change = req.postDataJSON();
    api.writes.push(change);
    if (change.version!==api.store.version) {
      return route.fulfill({headers,status:409,json:{success:false,message:'تغيّر الترتيب'}});
    }
    if (api.fail) return route.fulfill({headers,status:503,json:{success:false,message:'تعذّر حفظ الترتيب'}});
    apply(api.store,change);
    return ok(api.store);
  });
  await page.goto(origin);
  return api;
}

async function capture(page,label) {
  const dir = process.env.MOSH_TEST_SCREENSHOTS;
  if (dir) await page.screenshot({path:path.join(dir,'personal-reminders-'+label+'.png')});
}

const dialog = '#personalRemindersDialog';
const action = (root,name) => root.locator('[data-pr-action="'+name+'"]');
const row = (panel,id) => panel.locator('[data-pr-id="'+uid(id)+'"]');

async function expectOrder(panel,aliases) {
  const expected = aliases.map(uid);
  await panel.page().waitForFunction(({dialog,expected})=>{
    const ids = [...document.querySelectorAll(dialog+' [data-pr-id]')].map(row=>row.dataset.prId);
    return ids.length===expected.length && ids.every((id,i)=>id===expected[i]);
  },{dialog,expected});
}

async function drag(page,panel,id,target,selector='[data-pr-drag]') {
  const handle = row(panel,id).locator(selector);
  const source = await handle.boundingBox();
  const destination = await row(panel,target).boundingBox();
  const x = source.x+source.width/2, y = source.y+source.height/2;
  const drop = destination.y+destination.height*(destination.y<y?0.2:0.8);
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x,drop,{steps:18});
  await page.mouse.up();
}

async function write(page,api,name,interact,{hold=false,status=200}={}) {
  const before = api.writes.length;
  const [response] = await Promise.all([
    page.waitForResponse(r=>new URL(r.url()).pathname===endpoint && r.request().method()==='POST'),
    interact()
  ]);
  assert.equal(response.status(),status);
  assert.equal(api.writes.length,before+1);
  assert.equal(api.writes.at(-1).action,name);
  await response.finished();
  if (!hold) await page.locator(dialog+'[aria-busy=true]').waitFor({state:'hidden'});
  return api.writes.at(-1);
}

async function main() {
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
    args:['--disable-background-networking','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND']});
  const desktop = {width:1440,height:960};
  const page = await browser.newPage({offline:true,serviceWorkers:'block',viewport:desktop,timezoneId:'Asia/Damascus'});
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on('pageerror',error=>errors.push(error.message));
  try {
    const api = await setup(page);
    const panel = page.locator(dialog);
    const today = page.locator('#personalRemindersToday');
    const open = async () => {
      await page.waitForFunction(()=>window.MoshApi?.user?.id && !document.getElementById('moshEntry36'));
      assert.equal(await page.locator('#personalRemindersBtn').count(),0);
      await action(today,'planner').click();
      await page.locator(dialog+'[open]').waitFor();
    };
    const reorder = async (id,target,expected) => {
      const change = await write(page,api,'reorder',()=>drag(page,panel,id,target));
      assert.deepEqual(change.ids,expected.map(uid));
      await expectOrder(panel,expected);
    };

    await today.getByText(due,{exact:true}).waitFor();
    assert.ok(!(await today.innerText()).includes(done));
    const notice = page.locator('#personalRemindersNotice');
    await notice.waitFor();
    assert.ok(!(await notice.innerText()).includes(due),'Private titles must not appear in the floating alert');
    await capture(page,'dashboard');
    await action(notice,'planner').click();
    await expectOrder(panel,['a','b','c']);
    await action(panel,'close').click();
    await panel.waitFor({state:'hidden'});
    await open();
    await expectOrder(panel,['a','b','c']);
    await capture(page,'desktop');
    // Real mouse interaction in both directions. No form submission or extra save.
    await row(panel,'a').locator('[data-pr-drag]').click();
    assert.equal(api.writes.length,0);
    await reorder('c','a',['c','a','b']);
    assert.deepEqual(api.store.items,[initial[2],initial[0],initial[1],initial[3]]);
    await page.reload();
    await open();
    await expectOrder(panel,['c','a','b']);
    await reorder('c','b',['a','b','c']);
    assert.deepEqual(api.store.items,initial);
    assert.equal(api.writes.length,2);

    const handle = row(panel,'b').locator('[data-pr-drag]');
    await write(page,api,'reorder',()=>handle.press('ArrowUp'));
    await expectOrder(panel,['b','a','c']);
    await write(page,api,'reorder',()=>handle.press('ArrowDown'));
    await expectOrder(panel,['a','b','c']);
    assert.deepEqual(api.store.items,initial);

    const now = Date.now();
    const snooze = await write(page,api,'snooze',()=>action(row(panel,'c'),'snooze').click());
    assert.equal(snooze.id,uid('c'));
    assert.ok(Math.abs(Date.parse(snooze.dueAt)-now-600000)<60000);
    const form = panel.locator('#prForm');
    const title = form.locator('[name=title]');
    const schedule = form.locator('[name=dueAt]');
    const repeat = form.locator('[name=repeat]');
    const submit = () => form.locator('[type=submit]').click();
    await action(panel,'add').click();
    const text = 'تذكير <b>خاص</b>';
    await title.fill(text);
    const time = '2035-12-17T15:40';
    await schedule.fill(time);
    await repeat.selectOption('monthly');
    const created = await write(page,api,'create',submit);
    assert.equal(created.title,text);
    assert.equal(created.repeat,'monthly');
    assert.equal(created.dueAt,await page.evaluate(v=>new Date(v).toISOString(),time));
    await row(panel,'e').getByText(text,{exact:true}).waitFor();
    await action(row(panel,'e'),'edit').click();
    assert.equal(await title.inputValue(),text);
    assert.equal(await schedule.inputValue(),time);
    assert.equal(await repeat.inputValue(),'monthly');
    await title.fill('الموعد الجديد');
    await repeat.selectOption('none');
    const edit = await write(page,api,'edit',submit);
    assert.equal(edit.id,uid('e'));
    assert.equal(edit.title,'الموعد الجديد');
    assert.equal(edit.repeat,'none');
    await row(panel,'e').getByText(edit.title,{exact:true}).waitFor();

    await write(page,api,'complete',()=>action(row(panel,'e'),'complete').click());
    await row(panel,'e').waitFor({state:'hidden'});
    await action(panel,'completed').click();
    await row(panel,'d').waitFor();
    await write(page,api,'reopen',()=>action(row(panel,'e'),'reopen').click());
    await action(panel,'open').click();
    await row(panel,'e').waitFor();
    await action(panel,'close').click();
    await panel.waitFor({state:'hidden'});
    await page.setViewportSize({width:390,height:720});
    await open();
    await row(panel,'e').waitFor();
    await capture(page,'mobile');
    assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await action(row(panel,'e'),'edit').click();
    await form.waitFor();
    await capture(page,'mobile-edit');
    assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    page.once('dialog',d=>d.accept());
    const deletion = await write(page,api,'delete',()=>action(panel,'delete').click());
    assert.equal(deletion.id,uid('e'));
    await page.setViewportSize(desktop);
    await expectOrder(panel,['a','b','c']);
    await action(panel,'close').click();
    await panel.waitFor({state:'hidden'});

    // If persistence fails, priority must return to the last saved order.
    await open();
    await expectOrder(panel,['a','b','c']);
    api.fail = true;
    await write(page,api,'reorder',()=>drag(page,panel,'c','a'),{status:503});
    await expectOrder(panel,['a','b','c']);
    api.fail = false;
    // A second tab moved B to the top. An older view cannot overwrite the newer order.
    apply(api.store,{action:'reorder',ids:['b','a','c'].map(uid)});
    await write(page,api,'reorder',()=>drag(page,panel,'c','a','.pr-title'),{status:409});
    await expectOrder(panel,['b','a','c']);
    // Let a successful old-account save reach the transport, then hold its result across a login change.
    await page.evaluate(()=>{
      const request = MoshApi.request;
      MoshApi.request = async (...args)=>{
        const result = await request(...args);
        if (args[0]==='/personal-reminders' && args[1]?.method==='POST') {
          MoshApi.request = request;
          await new Promise(resolve=>window.releasePreviousSave=resolve);
        }
        return result;
      };
    });
    await action(panel,'add').click();
    await title.fill('مسودة خاصة');
    await write(page,api,'create',submit,{hold:true});
    await page.waitForFunction(()=>window.releasePreviousSave!==undefined);
    await page.evaluate(()=>{
      MoshApi.user=null;
      document.dispatchEvent(new CustomEvent('mosh:logout-complete'));
    });
    await panel.waitFor({state:'hidden'});
    assert.equal(await page.locator(dialog+' [data-pr-id], '+dialog+' #prForm').count(),0);
    assert.ok(!(await page.locator('body').textContent()).includes(due));
    api.boot=bootstrap('OTHER');
    api.store={version:0,items:[reminder('f','مهمة لحساب آخر')]};
    await page.evaluate(user=>{
      MoshApi.user=user;
      document.dispatchEvent(new CustomEvent('mosh:permissions-applied'));
    },api.boot.user);
    await open();
    await expectOrder(panel,['f']);
    await page.evaluate(()=>window.releasePreviousSave());
    await expectOrder(panel,['f']);
    assert.ok(!(await panel.innerText()).includes(first));
    assert.ok(!(await panel.innerText()).includes('مسودة خاصة'));
    assert.deepEqual(errors,[]);
    console.log('PASS private reminders, mouse/keyboard order, persistence, snooze, editing, completion, mobile, failed save, conflict and account switch.');
  } catch (error) {
    await capture(page,'error');
    if (errors.length) console.error(errors);
    throw error;
  } finally { await browser.close(); }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
