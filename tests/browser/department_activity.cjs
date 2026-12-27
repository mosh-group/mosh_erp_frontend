// Real department panels, with an offline manager account and synthetic activity.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup, origin} = require('./manager_distribution.cjs');

const boards = {
  it:'تكنولوجيا المعلومات', admin:'الإدارة', hr:'الموارد البشرية', sales:'المبيعات',
  marketing:'التسويق', social:'النشر', design:'التصميم', photo:'التصوير', editing:'المونتاج',
  promotion:'الترويج', logistics:'اللوجستيات', purchases:'المشتريات', accounting:'المحاسبة',
  platform:'MOSH MEDIA', warehouses:'المستودعات العامة'
};
const names = {normal:'أمل', overdue:'باسل', shared:'جمانة', nominal:'دانية',
  paused:'رامي', received:'سعيد', direct:'ليلى', restricted:'سمر'};
const startedAt = Date.now() - 180000;

function fixture(boot, activities) {
  const {state,user} = boot;
  const base = state.salesTasks.find(t=>t.id==='queue');
  user.department = state.staffProfiles.find(p=>p.id===user.employeeId).department = boards.logistics;
  state.salesTasks.length = 0;
  for (const [app,department] of Object.entries(boards)) {
    user.moduleOverrides[app] = user.moduleOverrides.design;
    state.departmentManagers[department] = user.employeeId;
    const id = role => app+'-'+role;
    const name = role => names[role]+' '+app;
    for (const role in names) {
      state.staffProfiles.push({id:id(role), name:name(role), department, active:true, employmentStatus:'active', _version:1});
    }
    const rows = [];
    for (const [role,employeeState] of Object.entries({normal:'working',overdue:'working',shared:'new',paused:'paused',received:'received'})) {
      const assignee = role==='shared' ? 'nominal' : role;
      const t = {...base, id:id('task-'+role), title:'تكليف '+role, taskNo:id('number-'+role), department,
        employeeState, assignmentMode:'direct', assigneeId:id(assignee), assignee:name(assignee),
        dueDate:role==='overdue'?'2020-01-01':'', workTiming:{activeStartedAt:employeeState==='working'?startedAt:0,totalMs:0}};
      if (role==='shared') {
        const team = [id('nominal'),id('shared')];
        t.socialFlow = {stage:'production', keyAccountId:'C', keyAccountIds:['C'], productionDepartment:department,
          productionIds:team, pendingProductionIds:team, directProduction:true,
          productionTimers:{[team[0]]:{state:'paused',activeStartedAt:0,totalMs:60000},
            [team[1]]:{state:'working',activeStartedAt:startedAt,totalMs:0}}};
      }
      state.salesTasks.push(t);
      if (employeeState==='working' || role==='shared') {
        rows.push({employeeId:id(role), employeeName:name(role), kind:role==='shared'?'shared':'task',
          taskId:t.id, title:t.title, taskNo:t.taskNo, customer:t.customer, dueDate:t.dueDate, startedAt, elapsedMs:180000});
      }
    }
    // A side task and restricted work are visible only through the manager's projection.
    for (const kind of ['direct','restricted']) {
      rows.push({employeeId:id(kind), employeeName:name(kind), kind, taskId:null,
        title:kind==='direct'?'متابعة التعليقات':'مهمة قيد العمل',
        taskNo:'', customer:'', dueDate:'', startedAt, elapsedMs:180000});
    }
    activities.set(department,rows);
  }
}

async function check(browser) {
  const page = await browser.newPage({offline:true, serviceWorkers:'block', viewport:{width:1480,height:900}});
  const activities = new Map(), errors = [];
  let failure = 0;
  page.setDefaultTimeout(8000);
  page.on('pageerror',e=>errors.push(e.message));
  const {writes} = await setup(page,boot=>fixture(boot,activities));
  await page.route(url=>url.origin===origin && url.pathname==='/api/task-views/department-activity',route=>{
    const request = route.request();
    const department = new URL(request.url()).searchParams.get('department');
    assert.equal(request.method(),'GET');
    assert.ok(activities.has(department),department);
    if(failure)return route.fulfill({status:failure,json:{success:false}});
    return route.fulfill({json:{success:true,data:{department,rows:activities.get(department)}}});
  });
  await page.goto(origin);
  await page.waitForFunction(()=>window.MoshTaskWorkspace08 && !document.getElementById('moshEntry36'));
  for (const [app,department] of Object.entries(boards)) {
    await page.locator('#appSidebar [href="?section='+app+'"]:visible').first().click();
    const panel = page.locator('#'+app+'App [data-department-work="'+app+'"]:visible');
    const running = panel.locator('[data-work-kind=working]');
    const expected = activities.get(department);
    await running.locator('[data-activity-kind=direct]').waitFor();
    assert.equal(await running.locator('.dw-row').count(),expected.length,app);
    for (const item of expected) {
      const row = running.locator('.dw-row[data-worker-id="'+item.employeeId+'"][data-activity-kind="'+item.kind+'"]');
      const text = await row.innerText();
      assert.ok(text.includes(item.employeeName),app+' worker '+item.employeeName);
      if (item.kind!=='restricted') assert.ok(text.includes(item.title),app+' title '+item.title);
      if (item.taskId) assert.equal(await row.getAttribute('data-work-id'),item.taskId);
      else assert.equal(await row.locator('[data-work-open]').count(),0,app+' protected or side work');
    }
    assert.doesNotMatch(await running.innerText(),/دانية|رامي|سعيد/);
    assert.equal(await panel.locator('[data-work-kind=late] [data-work-id="'+app+'-task-overdue"]').count(),1,app);
  }
  const app = 'warehouses', department = boards[app];
  const refresh=()=>page.evaluate(app=>document.dispatchEvent(new CustomEvent('mosh:refreshed',{detail:{section:app}})),app);
  const panel = page.locator('#warehousesApp [data-department-work="warehouses"]:visible');
  const running = panel.locator('[data-work-kind=working]');
  const rows=activities.get(department);
  // All the clocks must be visible, including different people on the same task
  // and one person doing several jobs. Count that person just once.
  rows.push({...rows[2],employeeId:rows[0].employeeId,employeeName:rows[0].employeeName});
  rows.push({...rows[3],employeeId:rows[0].employeeId,employeeName:rows[0].employeeName,title:'<em>متابعة</em>'});
  await refresh();
  await running.locator('[data-worker-id="warehouses-normal"][data-activity-kind=direct]').waitFor();
  assert.equal(await running.locator('.dw-row').count(),7);
  assert.match(await running.locator('.dw-heading').innerText(),/\(5\)/);
  assert.equal(await running.locator('em').count(),0);
  assert.match(await running.innerText(),/<em>متابعة<\/em>/);
  assert.ok(await running.locator('.dw-running').evaluate(el=>el.scrollHeight>el.clientHeight));
  // A refreshed department with no local assignments still has a running side task.
  activities.set(department,[rows[3]]);
  await page.evaluate(dept=>{state.salesTasks = state.salesTasks.filter(t=>t.department!==dept);},department);
  await refresh();
  await panel.locator('[data-worker-id="warehouses-normal"]').first().waitFor({state:'detached'});
  await panel.locator('[data-work-kind=working] [data-activity-kind=direct]').waitFor();
  assert.equal(await panel.locator('.dw-row').count(),1);
  assert.equal(await panel.locator('[data-work-kind=late]').count(),0);
  failure=503;
  await refresh();
  await panel.locator('[data-retry-activity]').waitFor();
  assert.equal(await panel.locator('[data-worker-id]').count(),0);
  failure=0;
  await panel.locator('[data-retry-activity]').click();
  await running.locator('[data-activity-kind=direct]').waitFor();
  failure=403;
  await refresh();
  await panel.waitFor({state:'detached'});
  assert.deepEqual(writes,[]);
  assert.deepEqual(errors,[]);
  await page.close();
}

(async()=>{
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    await check(browser);
    console.log('PASS: current activity across 15 departments, overdue, shared, side and restricted work, refresh');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
