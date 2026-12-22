// Exercise both department boards in the real application, with an offline API fixture.
const assert = require('node:assert/strict');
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

async function setup(page, prepare = () => {}) {
  const boot = bootstrap(), tasks = boot.state.salesTasks, writes = [];
  prepare(boot);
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
    if (p === '/api/auth/status' || p === '/api/auth/session') {
      return ok({authenticated:true,accountId:boot.user.id,setupRequired:false,csrfToken:boot.csrfToken});
    }
    if (p === '/api/bootstrap') return ok(boot);
    if (p === '/api/auth/me') return ok({user:boot.user});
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
    console.log('PASS: ordinary manager distribution, legacy tasks, self-assignment and department rosters');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
