// Exercise a real task board with an isolated, in-memory delegation and no network.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup,origin} = require('./manager_distribution.cjs');
const department = 'التصميم';
const employee = {view:true,running:true,status:true,details:true,attachments:true,list:true};
const work = {...employee,approve:true,approvals:true,assign:true,edit:true,create:true};
function handover(boot,active) {
  const managers = boot.state.departmentManagers;
  const manual = active ? {[department]:{id:'W1',department,managerId:'M',delegateId:'D',managerName:'مدير الاختبار',
    delegateName:'موظف التصميم',startsAt:new Date().toISOString(),endsAt:new Date(Date.now()+7200000).toISOString()}} : {};
  const acting = active ? {[department]:'D'} : {};
  boot.departmentManagerCoverage = {effective:managers,acting:{},workManual:manual,workActing:acting,workEffective:{...managers,...acting}};
  boot.user.workPermissions = active ? {design:work} : {};
}

(async()=>{
 const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true,
   args:['--disable-background-networking','--disable-component-update','--disable-sync']});
 try{
  const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1440,height:960}});
  page.setDefaultTimeout(7500);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('dialog',async dialog=>{errors.push(dialog.message());await dialog.dismiss();});
  let boot;
  const {writes}=await setup(page,data=>{
    boot=data;
    Object.assign(boot.user,{id:'fixture-employee',employeeId:'D',roleId:'role_employee',name:'موظف التصميم',taskScope:'mine',
      moduleOverrides:{design:employee,dashboard:{view:true,dashboard:true}}});
    const own={...boot.state.salesTasks[3],id:'review',taskNo:'R42',title:'مهمة بانتظار الاعتماد',employeeState:'submitted',
      assigneeId:'D',assignee:boot.user.name,assignmentMode:'manager_self',_workDelegated:true};
    boot.state.salesTasks[3]._workDelegated=true;
    boot.state.salesTasks.push(own);
    handover(boot,true);
  });
  await page.route('**/api/task-views/department-activity?*',route=>route.fulfill({json:{success:true,data:{
    department,rows:[{employeeId:'M',employeeName:'مدير الاختبار',kind:'direct',taskId:null,title:'متابعة التعليقات',elapsedMs:60000}]
  }}}));
  await page.route('**/api/work-delegations/task-actions?*',route=>route.fulfill({json:{success:true,data:{actions:[{
   at:'2026-03-01T10:00:00Z',actorName:'موظف التصميم',managerName:'مدير الاختبار',action:'اعتماد المهمة',department,selfApproval:true
  }]}}}));
  await page.goto(origin);
  await page.waitForFunction(()=>window.MoshTaskWorkspace08&&!document.getElementById('moshEntry36'));
  await page.locator('#appSidebar [href="?section=design"]').click();
  assert.deepEqual(await page.evaluate(dept=>[
    getDepartmentManager(dept).id,getDepartmentManager(dept,'work').id,
    MoshAuth37.canModule('design','approve'),MoshAuth37.canModule('design','approve','work'),
    MoshAuth37.canModule('hr','approve'),MoshAuth37.canModule('accounting','approve'),
    MoshAuth37.taskScope(),!!productiveTaskManager('design'),!!productiveTaskManager('editing'),
    MoshManagerApprovals28.countFor(dept)
  ],department),['M','D',false,true,false,false,'department',true,false,1]);
  await page.locator('#designApp [data-department-work] [data-work-id="queue"] [data-work-assign]:visible').waitFor();
  await page.locator('#designApp [data-work-kind="working"] [data-worker-id="M"]').getByText('متابعة التعليقات',{exact:false}).waitFor();
  await page.locator('#designApp [data-department-work] [data-work-id="review"] [onclick*="approve"]:visible').first().waitFor();
  await page.locator('#designApp [data-department-action="workApprove"]:visible').click();
  await page.locator('#mgr28Modal .mgr28-task-review-item:visible').first().waitFor();
  await page.locator('#mgr28Modal .mgr28-task-review-actions [onclick*="approve"]').first().click();
  await page.locator('#managerFinishConfirmModal.show #managerFinishConfirmAction:visible').waitFor();
  await page.locator('#managerFinishConfirmAction').click();
  await page.waitForFunction(()=>state.salesTasks.find(t=>t.id==='review')?.employeeState==='finished');
  assert.equal(writes[0].id,'review');
  await page.evaluate(()=>closeManagerFinishConfirm());
  await page.locator('#designApp [data-department-action="workAssign"]:visible').click();
  const select=page.locator('#designAssign_queue:visible');
  await select.selectOption('D');
  await select.locator('xpath=ancestor::tr[1]').locator('button[onclick*="assignProductiveTaskFromBoard"]').click();
  await page.waitForFunction(()=>state.salesTasks.find(t=>t.id==='queue')?.assigneeId==='D');
  assert.equal(writes.length,2);
  await page.evaluate(()=>openProductiveTaskDetails('design','queue','running'));
  const log=page.locator('#designApp details.mt3-log:visible').first();
  await log.locator(':scope > summary').click();
  await log.getByText('اعتمد مهمته بنفسه').waitFor();
  assert.match(await log.innerText(),/بتفويض من.*مدير الاختبار/);
  handover(boot,false);
  await page.evaluate(()=>MoshApi.refreshWorkManagers());
  await page.locator('#designApp [data-department-action="workAssign"]').waitFor({state:'detached'});
  assert.deepEqual(await page.evaluate(dept=>[
    getDepartmentManager(dept,'work').id,MoshAuth37.taskScope(),MoshAuth37.canModule('design','approve','work'),
    !!productiveTaskManager('design'),MoshManagerApprovals28.countFor(dept)
  ],department),['M','mine',false,false,0]);
  assert.equal(await page.locator('#designApp [data-department-work]').count(),0);
  handover(boot,true);
  await page.evaluate(()=>MoshApi.refreshWorkManagers());
  await page.locator('#designApp [data-department-action="workAssign"]:visible').waitFor();
  await page.close();
  // The permanent manager also leads editing. That department and HR rights
  // must be unchanged throughout the design delegation.
  const principal=await browser.newPage({offline:true,serviceWorkers:'block'});
  principal.setDefaultTimeout(7500);
  principal.on('pageerror',error=>errors.push(error.message));
  await setup(principal,data=>{
    handover(data,true);
    data.user.workPermissions={design:{...employee,approve:false,approvals:false,assign:false,edit:false,create:false}};
  });
  await principal.goto(origin);
  await principal.waitForFunction(()=>window.MoshTaskWorkspace08&&!document.getElementById('moshEntry36'));
  await principal.locator('#appSidebar [href="?section=design"]').click();
  assert.deepEqual(await principal.evaluate(dept=>[
    getDepartmentManager(dept).id,getDepartmentManager(dept,'work').id,
    MoshAuth37.canModule('design','approve'),MoshAuth37.canModule('design','approve','work'),
    MoshAuth37.canModule('editing','approve','work'),!!productiveTaskManager('design'),!!productiveTaskManager('editing')
  ],department),['M','D',true,false,true,false,true]);
  assert.deepEqual(errors,[]);
  console.log('PASS: work-only role, own approval, assignment, provenance, authority refresh and other department retained');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
