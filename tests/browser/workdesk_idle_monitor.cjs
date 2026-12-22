// No mouse activity in a tab does not mean the employee stopped working.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup, origin} = require('./manager_distribution.cjs');
const receipt = require('../../js/53-mosh-task-receipts-model.js');
const minute = 60000;

function runningTask(employee, start) {
  const task = {
    id:'running-'+employee.id, taskNo:'TASK/'+employee.id, title:'عمل تجريبي', customerId:'client',
    customer:'عميل اختبار', department:employee.department, assigneeId:employee.id, assignee:employee.name,
    assignmentMode:'direct', status:'in_progress', employeeState:'working', _version:4,
    workChat:[], history:[], attachments:[], returnedForRevision:false, reviewManager:'',
    workTiming:{activeWorkerId:employee.id,activeWorker:employee.name,activeStartedAt:start,
      receivedAt:start-minute,finishedAt:0,totalMs:0,sessions:[],activity:{}}
  };
  for (const [kind,time] of [['receive',start-minute],['start',start]]) {
    task.workChat.push({...receipt.message(kind,task,employee.name,'',()=>kind),time:new Date(time).toISOString()});
  }
  return task;
}

async function checkMonitor(browser, own) {
  const page = await browser.newPage({offline:true, serviceWorkers:'block', viewport:{width:1440,height:900}});
  try {
    const start = Date.now(), errors = [], writes = [];
    page.setDefaultTimeout(7000);
    page.on('pageerror',error=>errors.push(error.message));
    page.on('dialog',async dialog=>{errors.push(dialog.message());await dialog.dismiss();});
    page.on('request',request=>{
      if (request.url().startsWith(origin+'/api/') && !['GET','HEAD','OPTIONS'].includes(request.method())) {
        writes.push([request.method(),request.url()]);
      }
    });
    await page.clock.install({time:start});
    await page.addInitScript(()=>{
      window.idlePermissionRequests = 0;
      if (window.IdleDetector) window.IdleDetector.requestPermission = async ()=>{
        window.idlePermissionRequests++;
        return 'denied';
      };
    });
    await setup(page,({state,user})=>{
      const worker = state.staffProfiles.find(p=>p.id==='D');
      if (own) Object.assign(user,{
        id:'fixture-worker',name:worker.name,employeeId:worker.id,department:worker.department,
        roleId:'role_employee',taskScope:'mine',
        moduleOverrides:{dashboard:{view:true,dashboard:true},design:{view:true,running:true,details:true,status:true}}
      });
      state.salesTasks.splice(0,state.salesTasks.length,runningTask(worker,start));
      state.workEvidence['id:D'] = {
        id:'id:D',employeeId:'D',mode:'active',noWork:false,startedAt:start-minute,updatedAt:start,_version:2
      };
    });
    await page.goto(origin);
    await page.waitForFunction(()=>window.MoshWorkdesk50 && !document.getElementById('moshEntry36'));
    if (!own) {
      await page.locator('#appSidebar [href="?section=design"]').click();
      await page.locator('#designApp.active').waitFor();
    }
    const snapshot = ()=>page.evaluate(()=>({
      task:state.salesTasks.find(t=>t.id==='running-D'), presence:state.workEvidence['id:D']
    }));
    const before = await snapshot();
    assert.equal(before.task.employeeState,'working');
    assert.equal(before.task.workTiming.activeStartedAt,start);
    assert.equal(before.presence.mode,'active');
    assert.equal(await page.evaluate(()=>MoshApi.user.employeeId),own?'D':'M');
    const at = await page.evaluate(()=>MoshApi.serverNow());
    await page.clock.fastForward(11*minute);
    await page.waitForFunction(()=>!MoshApi.isSaving());
    assert.ok(await page.evaluate(()=>MoshApi.serverNow()) >= at+11*minute);
    assert.deepEqual(await snapshot(),before,'no idle pause, clock reset or workday change while using other software');
    assert.equal(await page.evaluate(()=>window.idlePermissionRequests),0);
    assert.equal(await page.locator('dialog[open],#wd50EnableIdle').count(),0);
    assert.deepEqual(writes,[['POST',origin+'/api/auth/login']],'only explicit sign-in may write while offline');
    assert.deepEqual(errors,[]);
  } finally { await page.close(); }
}

(async()=>{
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    await checkMonitor(browser,true);
    await checkMonitor(browser,false);
    console.log('PASS: eleven minutes away from the page do not change employee or manager-visible timers');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
