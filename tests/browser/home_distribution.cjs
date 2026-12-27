// A manager's personal dashboard has notification-only queues, not the department's full task list.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup, origin} = require('./manager_distribution.cjs');

const now = Date.parse('2026-12-23T10:42:00+03:00');
const ok = (route,data) => route.fulfill({json:{success:true,data}});

async function check(browser) {
  const page = await browser.newPage({offline:true, serviceWorkers:'block', timezoneId:'Asia/Damascus',
    viewport:{width:1440,height:960}});
  page.setDefaultTimeout(9000);
  const errors = [], families = [];
  page.on('pageerror',e=>errors.push(e.message));
  await page.clock.setFixedTime(new Date(now));
  await page.addInitScript(()=>Object.defineProperty(navigator,'onLine',{get:()=>true}));
  let boot;
  const {tasks,writes} = await setup(page,data=>{
    boot = data;
    const {state,user} = data;
    user.customerPackagePermissions = {view:true,link:true};
    state.workEvidence['id:M'] = {id:'id:M',employeeId:'M',name:user.name,mode:'active',
      startedAt:now-60000,updatedAt:now-60000,noWork:false,pausedTaskId:'',_version:1};
    const row = state.salesTasks.find(t=>t.id==='queue');
    const manager = {...row,assigneeId:'M',assignee:user.name,assignmentMode:'direct'};
    const social = {...manager,id:'social',taskNo:'TASK/200',title:'تصميم منشور الباقة',customerPackageId:'P',
      packageItemType:'post',socialFlow:{stage:'production_assignment',keyAccountId:'C',
        keyAccountIds:['C'],productionDepartment:row.department}};
    const review = {...manager,id:'review',taskNo:'TASK/201',title:'مراجعة التصميم',
      socialFlow:{...social.socialFlow,stage:'production_review',producerId:'D'}};
    state.salesTasks.splice(0,state.salesTasks.length,row,social,review,
      {...row,id:'details',taskNo:'TASK/202',title:'غلاف الحملة',managerRoutingAvailable:true},
      {...row,id:'stale',taskNo:'TASK/203',title:'تصميم موزّع',_version:2,
        assigneeId:'D',assignee:'موظف التصميم',assignmentMode:'manager_assigned',employeeState:'working'});
  });
  await page.route('**/api/bootstrap*',route=>{
    const params = new URL(route.request().url()).searchParams;
    if(params.get('tasks')!=='mine')return ok(route,boot);
    return ok(route,{...boot,state:{...boot.state,salesTasks:tasks.filter(t=>t.assigneeId==='M')}});
  });
  await page.route('**/api/workday*',route=>ok(route,{serverNow:now,workday:{employeeId:'M',
    date:'2026-12-23',timeZone:'Asia/Damascus',asOf:now,live:true,complete:true,
    workSlots:[],backgroundActivities:[],activities:[],attendance:[],issues:[]}}));
  await page.route('**/api/task-views/family/*',route=>{
    const id = decodeURIComponent(new URL(route.request().url()).pathname.split('/').at(-1));
    families.push(id);
    return ok(route,tasks.filter(t=>t.id===id));
  });
  await page.route('**/api/r34/social-subtasks/social',route=>ok(route,{
    id:'social',stage:'production_assignment',version:1,productionDepartment:'التصميم',
    actions:['assign','return_for_info'],canAssignTeam:true,
    employees:[{id:'D',name:'موظف التصميم'},{id:'M',name:'مدير الاختبار'}]}));
  await page.route('**/api/r19/notifications*',route=>{
    const stamp = new Date(now-30000).toISOString();
    const notice = {recipientIds:['M'],createdAt:stamp,readAt:stamp,source:'التصميم'};
    const items = tasks.filter(t=>t.id==='stale'||!t.assigneeId).map(t=>({...notice,id:'notice-'+t.id,
      type:'task',taskEvent:'distribution',taskId:t.id,taskNumber:t.taskNo,customer:t.customer,
      title:'مهمة بانتظار التوزيع: '+t.title}));
    const queue = items.find(n=>n.taskId==='queue');
    if(queue)items.push({...queue,id:'repeat'});
    items.push({...notice,id:'package',type:'customer-package-distribution',source:'التسويق',
      sourceId:'P',taskId:'',title:'باقة بانتظار التوزيع',details:{number:'PKG/1',name:'حملة',pendingCount:2}});
    return ok(route,{items,_version:1});
  });
  await page.goto(origin);
  const dashboard = page.locator('#dashboardApp.active');
  const box = dashboard.locator('#workBoard .wb-distribution');
  const row = id=>box.locator('[data-home-assignment="'+id+'"]');
  const summary = box.locator('details > summary').first();
  await row('queue').waitFor({state:'attached'});
  assert.equal(await row('queue').count(),1,'Two notices for one task need a single assignment control');
  if(!await row('queue').isVisible())await summary.click();
  await row('queue').waitFor();
  assert.equal(await page.evaluate(()=>state.salesTasks.some(t=>t.id==='queue')),false);
  assert.equal(await row('social').locator('select').count(),0);
  await row('social').locator('button[data-social-open="social"]').first().waitFor();
  await row('social').locator('[data-home-details]').waitFor();
  assert.equal(await box.locator('[data-social-open="review"]').count(),1);
  assert.equal(await box.locator('[data-r19-alert-open="package"]').count(),1);
  assert.equal(await row('review').locator('[data-home-assign]').count(),0);
  for(const width of [390,1440]){
    await page.setViewportSize({width,height:960});
    await row('queue').locator('[data-home-assign]').waitFor();
    for(const key of ['assign','details']){
      const bounds = await row('queue').locator('button[data-home-'+key+']').boundingBox();
      assert.ok(bounds && bounds.x>=-1 && bounds.x+bounds.width<=width+1,'Visible '+key+' at '+width+'px');
    }
  }
  await row('social').locator('[data-social-open]').click();
  const dialog=page.locator('#moshSocialHandoff[open]');
  await dialog.locator('input[name="employeeIds"][value="D"]').check();
  await dialog.locator('input[name="employeeIds"][value="M"]').check();
  assert.equal(await dialog.locator('[type="submit"]').isEnabled(),true);
  await dialog.locator('[data-r34="close"]').click();
  await dialog.waitFor({state:'hidden'});
  await dashboard.waitFor();
  const select = row('queue').locator('select');
  assert.deepEqual(await select.locator('option').evaluateAll(options=>options.map(o=>o.value).filter(Boolean).sort()),['D','M']);
  await row('stale').locator('select').selectOption('M');
  await select.selectOption('D');
  const saved = page.waitForResponse(r=>r.request().method()==='PATCH' && r.url()===origin+'/api/tasks/queue');
  await row('queue').locator('button[data-home-assign]').evaluate(b=>{b.click();b.click();});
  await saved;
  await row('queue').waitFor({state:'detached'});
  await dashboard.waitFor();
  assert.ok(families.includes('queue'));
  assert.equal(writes.length,1);
  assert.equal(writes[0].id,'queue');
  assert.equal(writes[0].data.assigneeId,'D');
  assert.equal(writes[0].data.assignmentMode,'manager_assigned');
  assert.equal(writes[0].data.employeeState,'new');
  assert.equal(writes[0].data._version,1);

  // A notice can outlive distribution. Never take an active task away from a teammate.
  assert.equal(await row('stale').locator('select').inputValue(),'M','Keep the next choice through a queue refresh');
  const read = page.waitForResponse(r=>r.url()===origin+'/api/task-views/family/stale');
  await row('stale').locator('button[data-home-assign]').click();
  await read;
  await row('details').locator('button[data-home-details]').click();
  const workspace=page.locator('#designApp.active .mw08-workspace[data-task-id="details"]:visible');
  await workspace.locator('[data-manager-route="employeeId"]').waitFor();
  assert.equal(writes.length,1);
  assert.equal(tasks.find(t=>t.id==='stale').employeeState,'working');
  assert.deepEqual(errors,[]);
  await page.close();
}

(async()=>{
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    await check(browser);
    console.log('PASS: manager home distribution, personal scope, duplicate and stale notices, social actions and task details');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
