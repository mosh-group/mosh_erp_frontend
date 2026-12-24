// Legacy records can contain numeric JSON IDs. Loading recipients must compare
// the same task identity without dropping the genuine version/conflict checks.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup,origin} = require('./manager_distribution.cjs');

(async()=>{
 const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
   args:['--disable-background-networking','--disable-component-update','--disable-sync']});
 try {
  for (const scenario of [
   {name:'numeric legacy package ID',id:94122412,responseId:94122412,allowed:true},
   {name:'text ID and numeric response',id:'94122412',responseId:94122412,allowed:true},
   {name:'text IDs',id:'94122412',responseId:'94122412',allowed:true},
   {name:'different task',id:94122412,responseId:94122413,allowed:false},
   {name:'different server version',id:94122412,responseId:94122412,version:5,allowed:false},
   {name:'local task changes while loading',id:94122412,responseId:94122412,changeLocal:true,allowed:false},
  ]) {
   const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1480,height:1000}});
   page.setDefaultTimeout(7500);
   const errors=[],sent=[];
   page.on('pageerror',e=>errors.push(e.message));
   await setup(page,({state,user})=>{
    user.department='التسويق';user.name='مدير التسويق التجريبي';
    user.moduleOverrides.marketing={...user.moduleOverrides.design};
    const own=state.staffProfiles.find(p=>p.id===user.employeeId);own.department=user.department;own.name=user.name;
    state.departmentManagers['التسويق']=user.employeeId;
    const row=state.salesTasks.find(t=>t.id==='queue');
    state.salesTasks.splice(0,state.salesTasks.length,{...row,id:scenario.id,_version:4,title:'تحويل مهمة باقة تجريبية',taskNo:'DEMO/ID',
     department:'التسويق',assigneeId:user.employeeId,assignee:user.name,assignmentMode:'follow_up',employeeState:'new',
     customerPackageId:'fixture-package',packageItemType:'post',handoffAvailable:true,
     socialFlow:{stage:'key_account',keyAccountId:user.employeeId,keyAccountIds:[user.employeeId]}});
   });
   await page.route('**/api/r34/tasks/*/handoff-options',async route=>{
    if(scenario.changeLocal)await page.evaluate(()=>{state.salesTasks[0]._version=5});
    await route.fulfill({json:{success:true,data:{id:scenario.responseId,version:scenario.version||4,
     teams:{'التسويق':{employees:[{id:'C',name:'موظف التسويق التجريبي'}]}}}}});
   });
   await page.route('**/api/r34/tasks/*/handoff',async route=>{
    sent.push(route.request().postDataJSON());
    await route.fulfill({json:{success:true,data:{id:String(scenario.id),task:null}}});
   });
   await page.goto(origin);
   await page.waitForFunction(()=>window.MoshTaskWorkspace08&&!document.getElementById('moshEntry36'));
   await page.evaluate(id=>window.MoshEmployeeTaskOverlay47.open(id),scenario.id);
   await page.locator('#emp47TaskStage [data-follow-command="handoff"]:visible').click();
   const form=page.locator('#taskFollowUpDialog[open] form');
   await page.waitForFunction(()=>{const d=document.querySelector('#taskFollowUpDialog[open]');return d &&
    (d.innerText.includes('تغيّرت المهمة. حدّث القائمة.')||d.querySelector('[name=department]').options.length>1)});
   const error=(await page.locator('#taskFollowUpDialog').innerText()).includes('تغيّرت المهمة. حدّث القائمة.');
   assert.equal(error,!scenario.allowed,scenario.name);
   if(scenario.allowed){
    await form.locator('[name=department]').selectOption('التسويق');
    await form.locator('[name=employeeId]').selectOption('C');
    await form.locator('[type=submit]').click();
    await form.waitFor({state:'hidden'});
    assert.equal(sent.length,1,scenario.name);
    const {requestId,...payload}=sent[0];assert.ok(requestId);
    assert.deepEqual(payload,{version:4,department:'التسويق',employeeId:'C',note:''});
   }else{
    assert.equal(await form.locator('[type=submit]').isDisabled(),true);
    assert.equal(sent.length,0);
   }
   assert.deepEqual(errors,[]);
   console.log('PASS:',scenario.name);
   await page.close();
  }
 } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
