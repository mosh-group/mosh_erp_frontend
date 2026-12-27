// Only Customer Packages offers requests. My Tasks still marks reopened work.
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require('playwright');
const {setup, origin} = require('./manager_distribution.cjs');
const output = process.argv[2];

async function fits(locator) {
  await locator.waitFor();
  await locator.scrollIntoViewIfNeeded();
  assert.ok(await locator.evaluate(node => {
    const rect = node.getBoundingClientRect();
    const dialog = node.closest('dialog');
    return rect.left >= -1 && rect.right <= innerWidth + 1 &&
      (!dialog || dialog.scrollWidth <= dialog.clientWidth + 1);
  }), 'Horizontal clipping at ' + locator);
}

async function check(browser, width, restricted) {
  const page = await browser.newPage({offline:true, serviceWorkers:'block', viewport:{width,height:844}});
  page.setDefaultTimeout(6500);
  const errors = [], posts = [], requests = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    const {pathname, search} = new URL(request.url());
    if (!pathname.startsWith('/api/') || pathname.startsWith('/api/auth/')) return;
    requests.push(pathname + search);
    if (!['GET','HEAD','OPTIONS'].includes(request.method())) {
      posts.push({method:request.method(), pathname, body:request.postDataJSON()});
    }
  });
  const {tasks} = await setup(page, ({state,user}) => {
    if (restricted) Object.assign(user,{employeeId:'C', name:'موظف التسويق', roleId:'role_employee',
      taskScope:'mine', canRequestPackageRevision:true}); // A stale account flag grants no new entry point.
    Object.assign(user, {department:'التسويق', marketingTasksOnly:restricted,
      canExecuteMarketingAssignment:true, canReceiveSocialTasks:true,
      customerPackagePermissions:{view:!restricted}, moduleOverrides:{
        marketing:{view:true, details:true, status:true, list:!restricted}, dashboard:{view:true, dashboard:true}
      }});
    state.departmentManagers[user.department] = 'M';
    state.staffProfiles.find(person => person.id==='M').department = user.department;
    state.salesTasks.length = 0;
  });
  const task = {id:'941', version:5, title:'ريل رقم 9 — مقابلات حفل الإطلاق', taskNo:'TASK/00941', customer:'استوديو نور',
    department:'المهمات', packageItemType:'reel', status:'completed', employeeState:'finished',
    canRequestRevision:true, done:true, canOpen:false};
  const pkg = {id:'01JHQ85D1E8N5V4QXJHN8XAWQV', name:'باقة شهرية', customer:task.customer, customerId:'client',
    number:'PKG-000001', createdBy:'مدير التسويق', createdAt:'2026-12-01', targets:{reel:1}, counts:{reel:{created:1,done:1}}, tasks:[task]};
  const ok = (route,data) => route.fulfill({json:{success:true,data}});
  await page.route('**/api/customer-packages**', route => ok(route,
    new URL(route.request().url()).pathname.endsWith(pkg.id) ? pkg : {items:[pkg]}));
  await page.route('**/api/marketing/task-tracking**', route => ok(route,{tasks:[task]}));
  const endpoint = '/api/r34/tasks/941/package-revision';
  const revised = {id:task.id, title:task.title, taskNo:task.taskNo, customer:task.customer, customerId:'client',
    packageItemType:'reel', customerPackageId:pkg.id, department:'التسويق',
    assigneeId:restricted?'C':'M', assignee:restricted?'موظف التسويق':'مدير الاختبار',
    assignmentMode:'direct', status:'in_progress', employeeState:'new', _version:6, attachments:[], workChat:[],
    history:[{type:'package_task_reopened', text:'تعديل بعد النشر'}]};
  if (restricted) tasks.push(revised);
  await page.route(origin+endpoint, route => {
    tasks.push(revised);
    Object.assign(task, {canRequestRevision:false, done:false, status:'in_progress', employeeState:'new'});
    pkg.counts.reel.done = 0;
    return ok(route,{id:task.id, task:revised});
  });
  await page.goto(origin);
  await page.waitForFunction(() => window.MoshCustomerPackages && window.MoshTaskInbox49 && !document.getElementById('moshEntry36'));
  const dialog = page.locator('#customerPackagesDialog'), list = page.locator('#mr49ListDialog');
  const action = dialog.locator('[data-cp=revision]');
  const all = page.locator('#wd51HomeAll');
  if (!await all.isVisible()) await page.locator('#wd51ListMenu > summary').click();
  await all.click();
  await list.waitFor();
  const tab = list.locator('[data-mr49-tab=tracking]');
  const tracking = () => requests.filter(path=>path.startsWith('/api/marketing/task-tracking'));
  const noEntry = async () => {
    assert.equal(await list.locator('[data-mr49-revision],[data-cp=revision]').count(), 0);
    assert.doesNotMatch(await list.innerText(), /تعديلات الباقات|طلب تعديل بعد النشر/);
  };
  await noEntry();
  assert.deepEqual(tracking(), []);
  if (restricted) {
    assert.ok(await page.locator('#customerPackagesNav').isHidden());
    assert.equal(await tab.count(), 0);
    await list.locator('.mt54-package-revision').filter({hasText:'تعديل بعد النشر'}).waitFor();
    assert.ok(!requests.some(path=>path.startsWith('/api/customer-packages')));
    assert.deepEqual(tracking(), []);
    assert.deepEqual(posts, []);
    assert.deepEqual(errors, []);
    await page.close();
    console.log('PASS restricted employee sees badge only',width);
    return;
  }
  await tab.click();
  await list.locator('#mr49ListRows article').filter({hasText:task.title}).waitFor();
  await noEntry();
  await list.locator('header [data-mr49-list-close]').click();
  if (!await page.locator('#customerPackagesNav').isVisible()) await page.locator('.mv-mobile-nav').click();
  await page.locator('#customerPackagesNav').click();
  await dialog.locator('[data-cp=detail]').click();
  await dialog.locator('.cp-task').waitFor();
  assert.equal(await action.count(), 0, 'Completed packages override a stale task grant');
  const row = dialog.locator('.cp-task .cp-identity');
  assert.equal(await row.locator('.mt54-title-text').innerText(), task.title);
  assert.equal(await row.locator('.mt54-task-number').innerText(), task.taskNo);
  assert.equal(await dialog.locator('[data-cp=task]').count(), 0);
  pkg.targets.reel = 2;
  await dialog.locator('[data-cp=refresh]').click();
  await fits(action);
  assert.equal(await dialog.locator('[data-cp=task]').count(), 0);
  await fits(row);
  await row.click();
  assert.ok(!requests.some(url=>url.startsWith('/api/tasks/941')));
  if (output) await dialog.screenshot({path:path.join(output,'package-detail-'+width+'.png')});
  const form = dialog.locator('#cpRevisionForm'), field = form.locator('textarea[name=reason]');
  const send = form.locator('[type=submit]');
  await action.click();
  await fits(field);
  await fits(send);
  const identity = dialog.locator('.cp-identity');
  await fits(identity);
  assert.equal(await identity.locator('h3').textContent({timeout:1500}), task.title);
  assert.ok((await identity.locator('small').innerText()).includes(task.taskNo));
  assert.equal(await identity.locator('button,a').count(),0);
  if (output) await dialog.screenshot({path:path.join(output,'package-revision-'+width+'.png')});
  assert.ok(await send.isDisabled());
  assert.equal(await form.locator('select,[name=employeeId],[name=department]').count(),0);
  await field.fill('  \u200b  ');
  assert.ok(await send.isDisabled());
  await field.fill('طلب مؤقت');
  page.once('dialog', confirm => confirm.accept());
  await form.locator('[data-cp=back]').click();
  await action.waitFor();
  assert.deepEqual(posts, [], 'Cancel must not write');
  await action.click();
  assert.equal(await field.inputValue(),'');
  const reason = 'يرجى تعديل الشعار في نهاية الريل';
  await field.fill('  '+reason+'  ');
  await send.click();
  await form.waitFor({state:'hidden'});
  await page.locator('#wd51HomeRows [data-task-id="941"] .mt54-package-revision').waitFor({state:'attached'});
  assert.equal(await action.count(), 0, 'Submitted task cannot be reopened again');
  assert.equal(posts.length,1);
  const {requestId, ...payload} = posts[0].body;
  assert.ok(requestId);
  assert.deepEqual({...posts[0],body:payload}, {method:'POST', pathname:endpoint, body:{version:5,reason}});
  assert.ok(!requests.some(path=>path.includes('/package-reopen')));
  assert.deepEqual(tracking(), ['/api/marketing/task-tracking'], 'Only the manually opened tracking tab requests data');
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('PASS manager revision only from package detail',width);
}

(async () => {
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    for (const restricted of [false,true]) for (const width of [1440,390]) await check(browser,width,restricted);
  } finally { await browser.close(); }
})().catch(error => {console.error(error); process.exitCode=1;});
