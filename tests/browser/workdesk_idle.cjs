// Real workdesk UI, one employee, isolated API. Legacy idle markers must never block work.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup, origin} = require('./manager_distribution.cjs');
const receipt = require('../../js/53-mosh-task-receipts-model.js');

function prepare({state, user}) {
  const employee = state.staffProfiles.find(person => person.id === 'D');
  Object.assign(user, {
    id:'fixture-worker', name:employee.name, employeeId:employee.id, department:employee.department,
    roleId:'role_employee', taskScope:'mine',
    moduleOverrides:{dashboard:{view:true,dashboard:true},design:{view:true,running:true,details:true,status:true}}
  });
  const now = Date.now(), startAt = now-30*60000, fromAt = now-17*60000, detectedAt = now-7*60000;
  const task = {
    id:'idle',taskNo:'TASK/IDLE',title:'تصميم متوقف مؤقتاً',customerId:'client',customer:'عميل اختبار',
    department:employee.department,assigneeId:employee.id,assignee:employee.name,assignmentMode:'direct',
    status:'in_progress',employeeState:'paused',_version:4,history:[],attachments:[],workChat:[],
    workTiming:{receivedAt:startAt-60000,activeStartedAt:0,totalMs:fromAt-startAt,
      sessions:[{id:'first',workerId:employee.id,worker:employee.name,startAt,endAt:fromAt}],
      activity:{pendingIdle:{fromAt,detectedAt,employeeName:employee.name}}}
  };
  for (const [kind,time] of [['receive',startAt-60000],['start',startAt],['pause',detectedAt]]) {
    task.workChat.push({...receipt.message(kind,task,employee.name,'',()=>kind), time:new Date(time).toISOString()});
  }
  state.salesTasks.splice(0,state.salesTasks.length,task);
  state.workEvidence['id:D'] = {
    id:'id:D',employeeId:employee.id,mode:'active',noWork:true,noWorkAt:detectedAt,
    pausedTaskId:'',startedAt:startAt-90000,updatedAt:detectedAt,_version:3
  };
}

async function checkLegacyTask(browser, action, unsupported=false) {
  const resume=action==='start', expectedState=resume?'working':'submitted';
  const page = await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1440,height:900}});
  try {
    page.setDefaultTimeout(7000);
    const errors = [], transactions = [], confirmations = [];
    if (unsupported) await page.addInitScript(()=>{delete window.IdleDetector;});
    page.on('pageerror',error=>errors.push(error.message));
    page.on('dialog',async dialog=>{
      if (resume || dialog.type()!=='confirm') {
        errors.push(dialog.message());
        return dialog.dismiss();
      }
      confirmations.push(dialog.message());
      if (confirmations.length===2) await dialog.accept();
      else await dialog.dismiss();
    });
    const {tasks,writes} = await setup(page,prepare);
    await page.route(origin+'/api/transactions',async route=>{
      const request = route.request(), {operations} = request.postDataJSON();
      transactions.push({method:request.method(),key:request.headers()['idempotency-key'],operations});
      const changes = operations.map(({resource,id,data})=>{
        if(resource==='work-presence')return {resource,id,data:{...data,id,employeeId:'D',_version:4}};
        const task = tasks.find(t=>t.id===id);
        if (resource !== 'tasks' || !task) return {resource,id,data:null};
        // Only the server clears legacy markers and supplies authoritative timing.
        const workTiming = {...task.workTiming,activity:{pendingIdle:null}};
        if(resume)Object.assign(workTiming,{activeStartedAt:Date.now()-100,activeWorkerId:'D',activeWorker:task.assignee});
        Object.assign(task,data,{workTiming,_version:task._version+1});
        return {resource,id,data:task};
      });
      await route.fulfill({json:{success:true,data:{transactionId:'idle-finish',changes}}});
    });
    await page.goto(origin);
    await page.waitForFunction(()=>window.MoshWorkdesk50 && !document.getElementById('moshEntry36'));
    if (unsupported) assert.equal(await page.evaluate(()=>typeof window.IdleDetector),'undefined');
    await page.locator('#wd51HomeRows [data-task-id="idle"] [data-wd50-select]').click();
    const button = page.locator('#wd50Task [data-task-id="idle"][data-wd50-action="'+action+'"]');
    const snapshot = () => page.evaluate(()=>({presence:state.workEvidence['id:D'],task:state.salesTasks.find(t=>t.id==='idle')}));
    const before = await snapshot();
    assert.equal(before.presence.noWork,true);
    assert.ok(receipt.receipt(before.task));
    assert.ok(before.task.workTiming.activity.pendingIdle);
    if (!resume) {
      await button.click();
      assert.equal(confirmations.length,1);
      assert.match(confirmations[0],/إنهاء تنفيذ المهمة|Finish this task/);
      assert.deepEqual(await snapshot(),before,'cancelling must leave the timer, receipt and day status intact');
      assert.deepEqual(transactions,[]);
    }
    await button.click();
    assert.equal(await page.locator('dialog[open] [data-wd-idle], dialog[open] textarea[name="reason"]').count(),0);
    assert.equal(confirmations.length,resume?0:2);
    if (!resume) assert.equal(confirmations[1],confirmations[0]);
    await page.waitForFunction(expected=>state.salesTasks.find(t=>t.id==='idle')?.employeeState===expected ||
      document.getElementById('wd50Error')?.innerText.trim(),expectedState);
    assert.equal(await page.locator('#wd50Error').innerText(),'');
    assert.equal(transactions.length,1);
    const [{method,key,operations}] = transactions;
    assert.equal(method,'POST');
    assert.ok(key);
    assert.equal(operations.length,resume?2:1,'only resuming the task should affect day status');
    const [op] = operations;
    assert.deepEqual([op.resource,op.action,op.id,op.version,op.data.employeeState],['tasks','update','idle',4,expectedState]);
    for (const key of ['workTiming','classification','reason']) {
      assert.equal(Object.hasOwn(op.data,key),false,'ordinary task edit must omit '+key);
    }
    assert.deepEqual(receipt.events(op.data).map(event=>event.kind),['receive','start','pause',resume?'start':'submit']);
    const after = await snapshot();
    assert.equal(after.task.employeeState,expectedState);
    assert.equal(after.task.workTiming.activity.pendingIdle,null);
    assert.equal(after.task.workTiming.totalMs,before.task.workTiming.totalMs);
    if(resume){
      assert.deepEqual(operations[1],{resource:'work-presence',action:'update',id:'id:D',version:3,
        data:{mode:'active',noWork:false,pausedTaskId:''}});
      assert.equal(after.presence.noWork,false);
      await page.locator('#wd50Status[data-kind="task"]').waitFor();
      assert.equal(await page.locator('#wdTodayState').innerText(),'أنا أُنجز');
      const startBreak = page.locator('#wdTodayMenu [data-wd50-day="break"]');
      assert.equal(await startBreak.isVisible(),false);
      await page.locator('#wdTodayChange').click();
      await startBreak.waitFor();
      assert.match(await startBreak.innerText(),/^بدء الاستراحة/);
      assert.equal(await startBreak.evaluate(button=>button.classList.contains('wd-primary')),false);
      await page.keyboard.press('Escape');
      await startBreak.waitFor({state:'hidden'});
      assert.equal(transactions.length,1,'closing the menu must not start a break');
      await page.locator('#wdRunningTask [data-task-id="idle"][data-wd50-action="pause"]').waitFor();
      assert.equal(await page.locator('#wd51HomeRows [data-task-id="idle"]').count(),0,'do not repeat the running task');
    }else{
      assert.deepEqual(after.presence,before.presence);
      await page.locator('#wd51HomeRows [data-task-id="idle"]').waitFor();
      assert.equal(await page.locator('#wd51HomeTabs [data-wd51-home-tab="review"]').count(),0);
      assert.equal(await page.locator('#wd51HomeTabs [data-wd51-home-tab="all"] b').innerText(),'1');
    }
    assert.deepEqual(writes,[],'no separate task edit');
    assert.deepEqual(errors,[]);
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    await checkLegacyTask(browser,'finish');
    await checkLegacyTask(browser,'finish',true);
    await checkLegacyTask(browser,'start',true);
    console.log('PASS: cancel, finish or resume legacy idle task without classification, including unsupported browsers');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
