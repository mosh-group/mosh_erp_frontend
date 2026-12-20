// Standalone Playwright regression. All API requests stay inside an offline context.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');

const root = path.resolve(__dirname, '../..');
const origin = 'http://localhost:5500';
const {resources, settings:settingPaths} = JSON.parse(fs.readFileSync(path.join(root, 'api-map.json')));
const seed = path.resolve(root, '../mosh_erp_backend/resources/handbook.json');
const initial = fs.existsSync(seed) ? JSON.parse(fs.readFileSync(seed)) : {
  topics:[{id:'hours', code:'HR-01', title:'ساعات العمل', category:'الدوام', summary:'الدوام في المكتب',
    keywords:'حضور', warning:'', pages:'5', blocks:[{title:'الدوام', body:'بداية الدوام'}]}], notes:[]
};
const headers = {
  'Access-Control-Allow-Origin':origin, 'Access-Control-Allow-Credentials':'true',
  'Access-Control-Allow-Headers':'Content-Type, X-CSRF-TOKEN, X-Mosh-Account',
  'Access-Control-Allow-Methods':'GET, POST, PUT, OPTIONS'
};

function bootstrap(manager) {
  const state = {salesOrders:[]};
  function set(key, value) {
    const names = key.split('.');
    let node = state;
    for (const name of names.slice(0,-1)) node = node[name] ||= {};
    node[names.at(-1)] = value;
  }
  for (const entry of Object.values(resources)) set(entry.statePath, entry.mode === 'map' ? {} : []);
  for (const key of Object.values(settingPaths)) set(key, {});
  const user = {id:manager?'HR':'STAFF', name:'اختبار', username:'test', active:true, isRoot:false, _version:1,
    roleId:manager?'role_manager':'role_employee', department:manager?'الموارد البشرية':'التصميم',
    taskScope:manager?'department':'mine', landing:'dashboard', canManageHandbook:manager,
    moduleOverrides:{instructions:{view:false, edit:!manager}, hr:{view:manager, edit:manager, dashboard:manager}}};
  return {state, user, users:[user], roles:[], security:{sessionMinutes:480}, resources, settingPaths,
    loadedResources:Object.keys(resources), settings:{}, csrfToken:'test-token', revision:1};
}

async function setup(page, store, manager, generalManager = false) {
  const boot = bootstrap(manager);
  if (generalManager) {
    Object.assign(boot.user, {id:'GENERAL', department:'الإدارة', roleId:'app_programmer', isRoot:true});
    delete boot.user.moduleOverrides.hr;
  }
  const writes = [];
  await page.context().route('**/*', async route => {
    const req = route.request();
    const {hostname,pathname} = new URL(req.url());
    if (!pathname.startsWith('/api/')) {
      if (hostname !== 'localhost') return route.abort();
      const file = path.resolve(root, '.'+decodeURIComponent(pathname === '/' ? '/index.html' : pathname));
      if (!file.startsWith(root+path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return route.fulfill({status:404});
      return route.fulfill({path:file});
    }
    const ok = data => route.fulfill({headers,json:{success:true,data}});
    if (req.method() === 'OPTIONS') return ok({});
    if (pathname === '/api/auth/status' || pathname === '/api/auth/session') {
      return ok({authenticated:true, accountId:boot.user.id, setupRequired:false, csrfToken:boot.csrfToken});
    }
    if (pathname === '/api/bootstrap') return ok(boot);
    if (pathname !== '/api/handbook') return ok({items:[], employees:[], totals:{}, capabilities:{}});
    assert.equal(req.headers()['x-mosh-account'],boot.user.id);
    const canManage = manager && store.allow;
    if (req.method() !== 'GET') {
      assert.equal(req.method(),'PUT');
      assert.equal(req.headers()['x-csrf-token'],boot.csrfToken);
      assert.ok(canManage);
      const change = req.postDataJSON();
      assert.ok(change.requestId);
      writes.push(change);
      if (writes.length === 1) {
        return route.fulfill({headers,status:503,json:{success:false,message:'انقطع الاتصال أثناء الحفظ'}});
      }
      if (change.version !== store.version) {
        return route.fulfill({headers,status:409,json:{success:false,message:'تغيّر الدليل أثناء التعديل'}});
      }
      store.handbook = change.handbook;
      store.version++;
    }
    return ok({canManage, version:store.version, handbook:store.handbook});
  });
  await page.goto(origin);
  await page.waitForFunction(() => window.MoshApi?.user?.id && !document.getElementById('moshEntry36'));
  return writes;
}

async function capture(page,name) {
  const dir = process.env.MOSH_TEST_SCREENSHOTS;
  if (dir) await page.screenshot({path:path.join(dir,'handbook-'+name+'.png')});
}

async function confirmClick(page,button,accept) {
  const [dialog] = await Promise.all([
    page.waitForEvent('dialog').then(async d => {await (accept?d.accept():d.dismiss()); return d;}),
    button.click()
  ]);
  assert.equal(dialog.type(),'confirm');
}

async function main() {
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome', headless:true,
    args:['--disable-background-networking','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND']});
  const options = {offline:true, serviceWorkers:'block', viewport:{width:1440,height:960}};
  const errors = [];
  async function open() {
    const page = await browser.newPage(options);
    page.setDefaultTimeout(7000);
    page.on('pageerror', e => errors.push(e.message));
    return page;
  }
  const store = {handbook:initial,version:0,allow:true};
  const page = await open();
  try {
    const writes = await setup(page,store,true);
    await page.locator('#appSidebar [href="?section=hr"]').click();
    await page.locator('#hrHandbookTab:not(.mosh-auth-hidden)').waitFor({state:'attached'});
    await page.locator('[data-r35-menu="hr"]').click();
    await page.locator('.pv-menu-group').filter({hasText:'التقييم والسياسات'}).click();
    await page.locator('.pv-menu-leaf').filter({hasText:'إدارة تعليمات العمل'}).click();
    const editor = page.locator('#hbEditor');
    const action = name => editor.locator('[data-edit="'+name+'"]');
    const blocks = editor.locator('.hb-edit-block');
    const notes = editor.locator('.hb-edit-note');
    const title = editor.locator('[name=title]');
    const alert = editor.locator('[role=alert]');
    const save = async () => {
      await action('save').click();
      await editor.waitFor({state:'hidden'});
    };
    await editor.waitFor();
    if (fs.existsSync(seed)) {
      assert.equal(await page.locator('#handbook17 .hb17-block table').count(),4);
      assert.equal(await page.locator('#handbook17 .hb17-clarification').count(),6);
      assert.equal(await page.locator('#handbook17 .hb17-block').count(),60);
    }
    await capture(page,'editor');
    await action('new-topic').click();
    const heading = 'موافقة على تعديل تقرير';
    const text = 'ورديات تجريبية <b>دون تنسيق</b>';
    const code = editor.locator('[name=code]');
    await code.fill(initial.topics[0].code);
    await title.fill(heading);
    await editor.locator('[name=summary]').fill('تجربة تعديل البنود');
    await blocks.first().locator('[name=block-title]').fill('بند مؤقت');
    await blocks.first().locator('[name=block-body]').fill('نص مؤقت');
    await action('save').click();
    await alert.waitFor();
    assert.match(await alert.innerText(),/رقم سياسة/);
    await code.fill('HR-TEST');
    await action('add-block').click();
    await blocks.last().locator('[name=block-title]').fill('طلب موافقة');
    await action('save').click();
    await alert.waitFor();
    assert.match(await alert.innerText(),/البند/);
    assert.equal(writes.length,0);
    await blocks.last().locator('[name=block-body]').fill(text);
    await blocks.last().locator('.hb-preview summary').click();
    await blocks.last().locator('.hb-preview p').waitFor();
    assert.equal(await blocks.last().locator('.hb-preview p').innerText(),text);
    await blocks.last().locator('[data-edit=block-up]').click();
    assert.equal(await blocks.first().locator('[name=block-body]').inputValue(),text);
    await action('topic-up').click();
    await action('save').click();
    await alert.waitFor();
    assert.equal(writes.length,1);
    assert.equal(store.version,0);
    assert.equal(await blocks.first().locator('[name=block-body]').inputValue(),text);
    await save();
    assert.deepEqual(writes[0],writes[1], 'A failed send must reuse the revision, payload and requestId');
    assert.equal(store.version,1);
    const created = store.handbook.topics.at(-2);
    assert.equal(created.title,heading);
    assert.equal(created.blocks[0].body,text);
    assert.deepEqual(store.handbook.topics.filter(t => t.id !== created.id),initial.topics);
    assert.deepEqual(store.handbook.notes,initial.notes);

    // A separate employee session must read the stored revision, including searchable Arabic action words.
    const staff = await open();
    const deniedWrites = await setup(staff,store,false);
    const nav = staff.locator('#appSidebar #instructionsNavLink');
    assert.match(await nav.textContent(),/تعليمات العمل بموش/);
    await nav.click();
    await staff.locator('#hb17Search').fill('ورديات');
    await staff.locator('[data-hb-result]').filter({hasText:heading}).click();
    const current = staff.locator('[data-hb-topic]:visible');
    await current.waitFor();
    assert.equal(await staff.locator('[data-hb-topic]').count(),initial.topics.length+1);
    assert.equal(await staff.locator('.hb17-block').count(),initial.topics.flatMap(t => t.blocks).length+2);
    assert.ok((await current.innerText()).includes(text));
    assert.ok(await staff.locator('#hbManage').isHidden());
    assert.equal(await staff.locator('#hbEditor[open]').count(),0);
    assert.equal(deniedWrites.length,0);
    await staff.evaluate(() => window.MoshHandbook17.preparePrint(true));
    assert.equal(await staff.locator('#hb17PrintRoot .hb17-print-topic').count(),initial.topics.length+1);
    await staff.evaluate(() => window.MoshHandbook17.cleanupPrint());
    await staff.setViewportSize({width:390,height:720});
    await capture(staff,'mobile-reader');
    assert.ok(await staff.locator('#handbook17').evaluate(el => el.scrollWidth <= el.clientWidth+1));

    const director = await open();
    const directorWrites = await setup(director,store,true,true);
    await director.locator('#instructionsNavLink').click();
    await director.locator('#hbManage').click();
    await director.locator('#hbEditor[open]').waitFor();
    assert.equal(directorWrites.length,0);

    await page.locator('#hbManage').click();
    await action('topic').filter({hasText:heading}).click();
    await page.setViewportSize({width:390,height:720});
    await capture(page,'mobile-editor');
    assert.ok(await editor.evaluate(el => el.scrollWidth <= el.clientWidth+1));
    await title.fill('نظام الورديات');
    const remove = blocks.last().locator('[data-edit=delete-block]');
    await confirmClick(page,remove,false);
    assert.equal(await blocks.count(),2);
    await confirmClick(page,remove,true);
    await action('notes').click();
    await action('add-note').click();
    await notes.last().locator('[name=note-title]').fill('توضيح إضافي');
    await notes.last().locator('[name=note-body]').fill('مذكرة داخلية');
    await save();
    assert.equal(store.handbook.topics.at(-2).title,'نظام الورديات');
    assert.equal(store.handbook.topics.at(-2).blocks.length,1);
    assert.equal(store.handbook.notes.at(-1).title,'توضيح إضافي');

    await page.setViewportSize(options.viewport);
    await page.locator('#hbManage').click();
    await action('topic').filter({hasText:'نظام الورديات'}).click();
    await confirmClick(page,action('delete-topic'),true);
    await action('notes').click();
    await confirmClick(page,notes.last().locator('[data-edit=delete-note]'),true);
    await save();
    assert.deepEqual(store.handbook,initial);
    assert.equal(store.version,3);

    // Another manager saves while this editor has a local draft.
    await page.locator('#hbManage').click();
    await action('topic').first().click();
    await title.fill('تعديل متزامن');
    store.version++;
    await action('save').click();
    await alert.waitFor();
    assert.equal(await title.inputValue(),'تعديل متزامن');
    assert.equal(await action('save').isDisabled(),true);
    assert.deepEqual(store.handbook,initial);
    assert.deepEqual(writes.map(item => item.version),[0,0,1,2,3]);
    await confirmClick(page,action('close'),true);
    await editor.waitFor({state:'hidden'});

    // The API is authoritative even when the session bootstrap still advertises editing access.
    store.allow = false;
    await page.goto(origin);
    await page.locator('#instructionsNavLink').click();
    await page.locator('[data-hb-topic]').first().waitFor({state:'attached'});
    assert.ok(await page.locator('#hbManage').isHidden());
    assert.equal(await page.locator('#hbEditor[open]').count(),0);
    // Removing the final topic must leave the saved edition empty, even after reloading.
    store.allow=true;
    store.handbook={topics:[initial.topics[0]], notes:[]};
    await page.goto(origin+'/?section=instructions');
    await page.locator('#hbManage').click();
    await confirmClick(page,action('delete-topic'),true);
    await save();
    assert.deepEqual(store.handbook,{topics:[],notes:[]});
    await page.reload();
    await page.locator('#handbook17 .hb17-empty').waitFor();
    assert.equal(await page.locator('[data-hb-topic]').count(),0);
    await page.locator('#hbManage').click();
    await action('new-topic').click();
    await title.fill('مسودة');
    await confirmClick(page,action('close'),true);
    assert.deepEqual(store.handbook,{topics:[],notes:[]});
    assert.deepEqual(errors,[]);
    console.log('PASS handbook HR navigation, validation, retry, editing, employee reading, search, print, mobile and version conflict.');
  } catch (error) {
    if (errors.length) console.error(errors);
    for (const [i,context] of browser.contexts().entries()) await capture(context.pages()[0],'error-'+i);
    throw error;
  } finally { await browser.close(); }
}
main().catch(error => {console.error(error);process.exitCode=1;});
