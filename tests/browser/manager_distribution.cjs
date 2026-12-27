// Exercise both department boards in the real application, with an offline API fixture.
const assert = require('node:assert/strict');
const {fixtureSignIn} = require('./fixture_signin.cjs');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');

const root = path.resolve(__dirname, '../..');
const origin = 'http://localhost:5500';
const {resources, settings:settingPaths} = JSON.parse(fs.readFileSync(path.join(root, 'api-map.json')));
const scenarios = [
  {app:'editing', department:'المونتاج', staff:'A', id:'single', legacy:'received', recipient:'M'},
  {app:'editing', department:'المونتاج', staff:'A', id:'incoming', recipient:'A'},
  {app:'design', department:'التصميم', staff:'D', id:'forwarded', legacy:'new', recipient:'D'},
  {app:'design', department:'التصميم', staff:'D', id:'queue', recipient:'M'}
];

function bootstrap() {
  const state = {salesOrders:[]};
  function set(key, value) {
    const names = key.split('.');
    let node = state;
    for (const name of names.slice(0,-1)) node = node[name] ||= {};
    node[names.at(-1)] = value;
  }
  for (const item of Object.values(resources)) set(item.statePath, item.mode === 'map' ? {} : []);
  for (const key of Object.values(settingPaths)) set(key, {});
  const actions = ['view','dashboard','running','list','details','edit','assign','create','status','attachments','approve','approvals'];
  const permissions = Object.fromEntries(actions.map(action => [action,true]));
  const user = {id:'fixture-manager', employeeId:'M', name:'مدير الاختبار', username:'fixture', active:true,
    isRoot:false, roleId:'role_manager', taskScope:'department', department:'التصميم', landing:'dashboard',
    _version:1, welcomeAcknowledgedAt:'2026-01-01',
    moduleOverrides:{editing:permissions, design:permissions, dashboard:{view:true,dashboard:true}}};
  state.staffProfiles = [
    ['M',user.name,'التصميم'], ['A','موظف المونتاج','المونتاج'],
    ['D','موظف التصميم','التصميم'], ['C','موظف التسويق','التسويق']
  ].map(([id,name,department]) => ({id,name,department,active:true,employmentStatus:'active',_version:1}));
  state.departmentManagers = {'المونتاج':'M','التصميم':'M','التسويق':'C'};
  state.customers = [{id:'client',name:'عميل اختبار',_version:1}];
  state.salesTasks = scenarios.map(({department,id,legacy}) => ({
    id, department, title:'مهمة اختبار '+id, taskNo:id, customer:'عميل اختبار', customerId:'client',
    status:'in_progress', employeeState:legacy || 'new', _version:1, creatorId:'origin',
    ...(legacy ? {assigneeId:'M',assignee:user.name,assignmentMode:'direct',pendingManagerDistribution:true}
      : {assigneeId:'',assignee:'',assignmentMode:'manager'}),
    history:[{text:'إنشاء المهمة',by:'منشئ المهمة',time:'2025-12-31'},
      {text:'أرسلها قسم التسويق',by:'مرسل',time:'2026-01-01'}],
    workChat:[{id:'msg-'+id,kind:'text',text:'محادثة محفوظة',by:'مرسل',time:'2026-01-01'}], attachments:[]
  }));
  return {state, user, users:[user], roles:[], resources, settingPaths, settings:{}, loadedResources:Object.keys(resources),
    security:{sessionMinutes:480}, csrfToken:'fixture-token', revision:1};
}

async function setup(page, prepare = () => {}, options = {}) {
  const boot = bootstrap(), tasks = boot.state.salesTasks, writes = [];
  prepare(boot);
  await fixtureSignIn(page, () => boot, options);
  await page.context().route('**/*', async route => {
    const req = route.request(), url = new URL(req.url()), p = url.pathname;
    if (url.origin !== origin) return route.abort();
    if (!p.startsWith('/api/')) {
      if (p === '/config.js') return route.fulfill({contentType:'text/javascript', body:`window.API_BASE_URL='${origin}/api';`});
      const file = path.resolve(root, '.'+decodeURIComponent(p === '/' ? '/index.html' : p));
      if (!file.startsWith(root+path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return route.fulfill({status:404});
      return route.fulfill({path:file});
    }
    const ok = data => route.fulfill({json:{success:true,data}});
    if (p === '/api/bootstrap') return ok(boot);
    if (p === '/api/auth/me') return ok({user:boot.user});
    if (p === '/api/task-views/department-activity') {
      const department = url.searchParams.get('department');
      const rows = tasks.filter(t=>t.department===department && t.status==='in_progress' && t.employeeState==='working')
        .map(t=>({employeeId:t.assigneeId, employeeName:t.assignee, kind:'task', taskId:t.id,
          title:t.title, taskNo:t.taskNo, customer:t.customer, dueDate:t.dueDate, elapsedMs:t.workTiming?.totalMs}));
      return ok({department,rows});
    }
    if (p === '/api/task-views/mine') {
      const mine = tasks.filter(t => t.assigneeId === boot.user.employeeId && !t.pendingManagerDistribution);
      return ok(url.searchParams.has('withWaiting') ? {tasks:mine,followUpWaiting:boot.state.followUpWaiting||[]} : mine);
    }
    if (p.startsWith('/api/task-views/family/')) return ok(tasks);
    if (p === '/api/tasks' || p.startsWith('/api/task-views/')) return ok({items:tasks,total:tasks.length,hasMore:false});
    if (p.startsWith('/api/tasks/')) {
      const task = tasks.find(t => t.id === p.slice('/api/tasks/'.length));
      if (!task) return route.fulfill({status:404});
      if (req.method() === 'PATCH') {
        const data = req.postDataJSON();
        writes.push({id:task.id,data});
        Object.assign(task, data, {_version:task._version+1});
        delete task.pendingManagerDistribution;
      }
      return ok(task);
    }
    if (req.method() !== 'GET') return route.fulfill({status:405,body:'{}'});
    return ok({items:[],employees:[],totals:{},capabilities:{}});
  });
  return {tasks,writes};
}

function ownership(page,id) {
  return page.evaluate(id => {
    const task = state.salesTasks.find(t => t.id === id);
    if (!task) return null;
    const personal = productiveManagerList(task.department,MoshApi.user,true);
    return {mine:MoshEmployeeTasks41.isMine(task), personal:personal.tasks.some(t => t.id === id),
      pending:!!task.pendingManagerDistribution};
  },id);
}

async function distribute(page, fixture, scenario) {
  const {app,staff,id,legacy,recipient} = scenario;
  const select = page.locator('#'+app+'Assign_'+id+':visible');
  await select.waitFor();
  assert.deepEqual(await ownership(page,id), {mine:false,personal:false,pending:!!legacy}, id+' before distribution');
  const options = await select.locator('option').evaluateAll(nodes => nodes.map(n => n.value).filter(Boolean).sort());
  assert.deepEqual(options,[staff,'M'].sort(), id+' only lists the manager and this department’s employee');
  assert.match(await select.locator('option[value="M"]').textContent(), /إسناد لنفسي/);
  const task = fixture.tasks.find(t => t.id === id);
  const original = structuredClone(task);
  await select.selectOption(recipient);
  const row = select.locator('xpath=ancestor::tr[1]');
  await row.locator('button[onclick*="assignProductiveTaskFromBoard"]').click();
  await select.waitFor({state:'hidden'});
  const writes = fixture.writes.filter(w => w.id === id);
  assert.equal(writes.length,1, id+' must save exactly once, including same-ID self-assignment');
  const self = recipient === 'M';
  assert.equal(writes[0].data.assigneeId,recipient);
  assert.equal(writes[0].data.assignmentMode,self ? 'manager_self' : 'manager_assigned');
  assert.equal(Object.hasOwn(writes[0].data,'pendingManagerDistribution'),false);
  assert.equal(task.department,original.department);
  assert.deepEqual(task.history.slice(0,original.history.length),original.history);
  assert.deepEqual(task.workChat,original.workChat);
  assert.deepEqual(await ownership(page,id),{mine:self,personal:self,pending:false},id+' after distribution');
}

module.exports = {setup, origin, bootstrap};

async function checkTaskDepartmentPicker(browser) {
  const page = await browser.newPage({offline:true,serviceWorkers:'block'});
  page.setDefaultTimeout(6500);
  const errors = [], writes = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('dialog', async dialog => { errors.push(dialog.message()); await dialog.dismiss(); });
  const {tasks} = await setup(page, ({state,user}) => {
    Object.assign(user,{isRoot:true,roleId:'app_programmer',taskScope:'all',canOpenTasksSection:true,canTrackCompanyTasks:false});
    const task = {...state.salesTasks[1],id:'post',department:'المهمات',taskNo:'POST/1',dueDate:'2027-01-01'};
    state.salesTasks.splice(0,state.salesTasks.length,task);
  });
  await page.route('**/api/tasks?*', route => route.fulfill({json:{
    success:true,data:tasks,meta:{total:1,lastPage:1,customers:[]}
  }}));
  await page.route('**/api/transactions', route => {
    const {operations} = route.request().postDataJSON();
    writes.push(operations);
    const changes = operations.filter(op => op.resource==='tasks').map(op => {
      const task = tasks.find(t => t.id===op.id);
      Object.assign(task,op.data,{_version:task._version+1});
      return {resource:'tasks',id:op.id,data:task};
    });
    return route.fulfill({json:{success:true,data:{transactionId:'test',changes}}});
  });
  await page.goto(origin);
  await page.waitForFunction(() => window.MoshTaskWorkspace08 && !document.getElementById('moshEntry36'));
  await page.evaluate(() => goApp('tasks'));
  await page.locator('#allTasksContainer .mt54-task-name').first().click();
  const department = page.locator('#taskEditDepartment_post');
  for (const panel of ['messages','files']) {
    await page.locator('.mw08-task-tabs [data-panel="'+panel+'"]').click();
    await page.locator('.mw08-head-actions button').filter({hasText:'تحويل المهمة'}).click();
    assert.ok(await department.isVisible(),panel+' should return to Details and show the picker');
    assert.equal(await department.evaluate(field => document.activeElement===field),true);
  }
  await page.locator('#taskEditDepartment_post + .mosh-dropdown-search-trigger').click();
  await page.locator('dialog[open] button').filter({hasText:'قسم التسويق'}).first().click();
  const handledByPicker = await department.evaluate(field =>
    field.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true})));
  assert.ok(handledByPicker,'the global Save shortcut must leave Enter to the native picker');
  assert.equal(await department.inputValue(),'التسويق');
  assert.deepEqual(writes,[],'the department picker must not submit the task');
  await page.locator('#allTasksContainer .mw08-save-actions .save-btn').click();
  await page.waitForFunction(() => !MoshApi.isSaving());
  assert.equal(writes.length,1);
  assert.equal(tasks[0].department,'التسويق');
  assert.equal(tasks[0].assigneeId,'');
  assert.equal(tasks[0].assignmentMode,'manager');
  // A protected publishing flow must keep its own return path even for the admin.
  tasks.push({...tasks[0],id:'locked',taskNo:'POST/2',department:'النشر',assigneeId:'P',
    socialFlow:{stage:'publishing',publisherId:'P',approvedBy:'M',approvedAt:'2026-12-10'}});
  await page.evaluate(() => openTaskDetailsFromAll('locked'));
  const locked = page.locator('#taskEditDepartment_locked');
  await locked.waitFor({state:'attached'});
  assert.ok(await locked.isDisabled());
  await page.locator('#allTasksContainer .mw08-editor summary').first().click();
  await page.locator('#allTasksContainer .field small').filter({hasText:'إرجاع للتعديل'}).waitFor();
  assert.equal(writes.length,1);
  assert.deepEqual(errors,[]);
  await page.close();
}

async function checkPublishingRefresh(browser) {
  const page = await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1440,height:960}});
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const fixture = await setup(page, boot => {
    boot.user.moduleOverrides.social = boot.user.moduleOverrides.design;
    boot.state.departmentManagers['النشر'] = 'M';
    boot.state.staffProfiles.push({id:'P',name:'ناشر الاختبار',department:'النشر',active:true,employmentStatus:'active',_version:1});
    const task = {...boot.state.salesTasks[1],id:'post1',taskNo:'POST/1',title:'صور الحفل',department:'النشر'};
    boot.state.salesTasks.splice(0,boot.state.salesTasks.length,task);
  });
  await page.goto(origin);
  await page.waitForFunction(() => window.MoshTaskWorkspace08 && !document.getElementById('moshEntry36'));
  await page.locator('#appSidebar [href="?section=social"]').click();
  await page.locator('#socialApp [data-action="assignment"]:visible').first().click();
  await page.locator('#socialAssign_post1').waitFor();
  const assignments = page.locator('#socialTaskWorkspace select[id^="socialAssign_"]');
  assert.equal(await assignments.count(),1);

  // Server changes while Publishing is already open. Re-entering must not reuse the old queue.
  const [first] = fixture.tasks;
  fixture.tasks.push({...first,id:'post2',taskNo:'POST/2',title:'صور الحفل رقم (2)'});
  await page.evaluate(async () => {
    MoshDepartmentDashboard.openDashboard('social');
    await MoshDepartmentDashboard.openAssignment('social');
  });
  assert.equal(await assignments.count(),2,'a second post for the same client should appear without a page reload');
  assert.equal((await ownership(page,'post2')).personal,false);
  Object.assign(first,{assigneeId:'P',assignee:'ناشر الاختبار',assignmentMode:'manager_assigned',_version:2});
  await page.evaluate(() => openProductiveRunningTasksPage('social'));
  await page.locator('#socialTaskWorkspace .mt54-task-name').filter({hasText:'صور الحفل'}).first().waitFor();
  await page.evaluate(() => MoshDepartmentDashboard.openAssignment('social'));
  assert.equal(await assignments.count(),1);
  assert.equal(await assignments.first().getAttribute('id'),'socialAssign_post2');
  assert.deepEqual(fixture.writes,[]);
  assert.deepEqual(errors,[]);
  await page.close();
}

if (require.main === module) (async () => {
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    const page = await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1440,height:960}});
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', async dialog => { errors.push(dialog.message()); await dialog.dismiss(); });
    const fixture = await setup(page);
    await page.goto(origin);
    await page.waitForFunction(() => window.MoshTaskWorkspace08 && !document.getElementById('moshEntry36'));
    for (const app of ['editing','design']) {
      await page.locator('#appSidebar [href="?section='+app+'"]').click();
      await page.locator('#'+app+'App [data-action="assignment"]:visible').first().click();
      for (const scenario of scenarios.filter(s => s.app === app)) await distribute(page,fixture,scenario);
      assert.equal(await page.locator('#'+app+'App select[id^="'+app+'Assign_"]:visible').count(),0);
    }
    assert.equal(fixture.writes.length,scenarios.length);
    assert.deepEqual(errors,[]);
    await checkPublishingRefresh(browser);
    await checkTaskDepartmentPicker(browser);
    console.log('PASS: manager distribution, legacy tasks, self-assignment, rosters, publishing refresh and task transfers');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
