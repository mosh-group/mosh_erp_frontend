// Two employees, one shared task. Only the local employee's clock is actionable.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup,origin} = require('./manager_distribution.cjs');

(async () => {
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    const page = await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1440,height:940}});
    page.setDefaultTimeout(6000);
    const errors = [], sent = [], transactions = [];
    page.on('pageerror',error => errors.push(error.message));
    page.on('dialog',async dialog => { errors.push(dialog.message()); await dialog.dismiss(); });
    const other = {state:'working',totalMs:3600000,activeStartedAt:Date.now()-40000};
    const presence = {id:'id:D',employeeId:'D',mode:'active',noWork:false,pausedTaskId:'',_version:1};
    const {tasks,writes} = await setup(page,({state,user}) => {
      Object.assign(user,{employeeId:'D',name:'موظف التصميم',roleId:'role_employee',taskScope:'mine'});
      state.workEvidence = {'id:D':presence};
      const task = state.salesTasks.find(t => t.id === 'queue');
      Object.assign(task,{title:'تصميم مشترك',assigneeId:'M',assignee:'مدير الاختبار',
        customerPackageId:'package',workTiming:{totalMs:7200000},socialFlow:{stage:'production',
          productionDepartment:'التصميم',keyAccountId:'C',productionIds:['M','D'],pendingProductionIds:['M','D'],
          productionTimers:{M:other}}});
      state.salesTasks.splice(0,state.salesTasks.length,task);
    });
    const task = tasks[0], flow = task.socialFlow;
    const ok = (route,data) => route.fulfill({json:{success:true,data}});
    // Legacy single-share day, before workSlots and atomic group breaks were introduced.
    await page.route('**/api/workday*',route => {
      const asOf=Date.now(),timeZone='Asia/Damascus';
      const date=new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).format(asOf);
      return ok(route,{serverNow:asOf,workday:{employeeId:'D',date,timeZone,asOf,live:true,activities:[],attendance:[],issues:[]}});
    });
    await page.route('**/api/task-views/mine*',route => ok(route,{tasks:flow.pendingProductionIds.includes('D')?tasks:[]}));
    await page.route('**/api/transactions',route => {
      const operations = route.request().postDataJSON().operations;
      transactions.push(...operations);
      for (const op of operations) Object.assign(presence,op.data,{_version:presence._version+1});
      return ok(route,{changes:operations.map(op => ({...op,data:presence}))});
    });
    await page.route('**/api/r34/social-subtasks/queue',route => {
      const req = route.request();
      const timer = flow.productionTimers.D;
      if (req.method() === 'GET') return ok(route,{id:task.id,version:task._version,stage:'production',
        actions:['deliver',timer?.state==='working'?'pause_share':timer?'resume_share':'start_share']});
      const body = req.postDataJSON();
      sent.push(body);
      if (body.version !== task._version) return route.fulfill({status:409,json:{success:false,message:'تغيّرت المهمة'}});
      task._version++;
      if (body.command === 'deliver') {
        flow.pendingProductionIds=['M'];
        delete flow.productionTimers.D;
        return ok(route,{id:task.id,task:null});
      }
      flow.productionTimers.D = body.command === 'pause_share'
        ? {state:'paused',totalMs:64000,activeStartedAt:0}
        : {state:'working',totalMs:timer?.totalMs||0,activeStartedAt:Date.now()-5000};
      return ok(route,{id:task.id,task});
    });
    await page.goto(origin);
    await page.waitForFunction(()=>window.MoshTaskWorkspace08 && !document.getElementById('moshEntry36'));
    await page.locator('[data-wd50-select="queue"]').click();
    const desk = page.locator('#wd50Task:visible, #wdRunningTask:visible');
    const clock = root => root.locator('[data-social-share-clock="queue"]');
    const deskAction = name => desk.locator('[data-social-share-action="'+name+'"]');
    assert.equal(await clock(desk).innerText(),'00:00:00');
    // A concurrent teammate update conflicts once. No automatic replay.
    task._version++;
    await deskAction('start_share').click();
    await page.waitForFunction(()=>state.salesTasks.find(t=>t.id==='queue')?._version===2&&!window.MoshWorkdesk50.isBusy());
    assert.equal(sent.length,1);
    assert.equal(await clock(desk).innerText(),'00:00:00');
    await deskAction('start_share').click();
    await deskAction('pause_share').waitFor();
    assert.ok(await page.locator('#wdRunningTask').isVisible());
    assert.match(await clock(desk).innerText(),/^00:00:(0[5-9]|[1-5]\d)$/);
    assert.equal(await page.locator('#wdTimeTitle').innerText(),'وقت حصتي');
    const mini = () => page.evaluate(()=>window.MoshWorkdesk50.miniSnapshot());
    assert.equal((await mini()).activeId,'queue');
    assert.equal(await page.locator('#mr49ActiveCount').innerText(),'1');
    await desk.locator('[data-wd50-details]').click();
    const header = page.locator('#emp47TaskStage .mw08-workflow-actions');
    const headerAction = name => header.locator('[data-workflow-action="'+name+'"]');
    await headerAction('pause_share').click();
    await headerAction('resume_share').waitFor();
    assert.equal(await clock(header).innerText(),'00:01:04');
    assert.equal((await mini()).activeId,'');
    await headerAction('resume_share').click();
    await headerAction('pause_share').waitFor();
    await page.waitForFunction(()=>document.querySelector('#emp47TaskStage .mw08-workflow-actions [role=timer]')?.innerText.startsWith('00:01:1'));
    await page.locator('#emp47TaskStage .mw08-chrome > button:last-child').click();
    await header.waitFor({state:'hidden'});
    const change=page.locator('#wdTodayChange');
    const startBreak=page.locator('#wdTodayMenu [data-wd50-day="break"]');
    const status=page.locator('#wdTodayState');
    assert.equal(await status.innerText(),'أنا أُنجز');
    assert.equal(await page.locator('#wdTodayActions .wd-primary:visible').count(),0);
    await change.click();
    await startBreak.click();
    const resume=page.locator('[data-wd-today="resume"].wd-primary:visible');
    await resume.waitFor();
    assert.equal(await status.innerText(),'أنا باستراحة');
    assert.equal(await startBreak.isVisible(),false);
    assert.equal(await page.locator('#wdRunningTask').isVisible(),false);
    await resume.click();
    await deskAction('pause_share').waitFor();
    await change.click();
    await startBreak.waitFor();
    assert.equal(await status.innerText(),'أنا أُنجز');
    assert.match(await startBreak.innerText(),/^بدء الاستراحة/);
    await page.keyboard.press('Escape');
    await startBreak.waitFor({state:'hidden'});
    assert.deepEqual(transactions.map(op=>[op.resource,op.data.mode,op.data.pausedTaskId]),
      [['work-presence','break','queue'],['work-presence','active','']]);
    await desk.locator('[data-social-open="queue"]').click();
    const dialog = page.locator('#moshSocialHandoff[open]');
    await dialog.locator('button[type="submit"]').waitFor();
    assert.equal(await dialog.locator('[data-social-command]').count(),0);
    await dialog.locator('button[type="submit"]').click();
    await dialog.waitFor({state:'hidden'});
    assert.deepEqual(sent.map(row=>row.command),['start_share','start_share','pause_share','resume_share','pause_share','resume_share','deliver']);
    for (const [i,row] of sent.entries()) {
      assert.deepEqual(Object.keys(row).sort(),['command','requestId','version']);
      assert.equal(row.version,i+1);
    }
    assert.equal(new Set(sent.map(row=>row.requestId)).size,sent.length);
    assert.deepEqual(flow.productionTimers,{M:other});
    assert.equal(task.employeeState,'new');
    assert.equal(await desk.locator('[data-social-share-action]').count(),0);
    assert.deepEqual(writes,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS: independent team clocks, task detail, workdesk, break/resume and delivery');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
