// Ordinary Marketing task, no manager account required to submit a publishing handoff.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup, origin} = require('./manager_distribution.cjs');

async function exercise(browser, employee) {
  const page = await browser.newPage({offline:true, serviceWorkers:'block',viewport:{width:employee?1440:390,height:890}});
  const errors = [], sent = [];
  page.setDefaultTimeout(7500);
  page.on('pageerror',err=>errors.push(err.message));
  const {writes} = await setup(page,({state,user})=>{
    const person = state.staffProfiles.find(p=>p.id==='C');
    Object.assign(user,{employeeId:'C',department:person.department,name:person.name,roleId:'role_employee',taskScope:'mine',
      moduleOverrides:{dashboard:{view:true,dashboard:true},marketing:{view:true,details:true,running:true,status:true}}});
    state.departmentManagers['التسويق']='M';
    state.salesTasks.splice(0,state.salesTasks.length,{...state.salesTasks.find(t=>t.id==='queue'),id:'normal',
      title:'منشور عادي',taskNo:'TASK/321',department:user.department,assigneeId:'C',assignee:user.name,
      employeeState:'paused',assignmentMode:'direct',handoffAvailable:true});
  });
  await page.route('**/api/r34/tasks/normal/handoff-options',route=>route.fulfill({json:{success:true,data:{
    id:'normal',version:1,teams:{
      'التسويق':{managerId:'M',manager:'أحمد',opinion:true,employees:[]},
      'النشر':{managerId:'M',manager:'أحمد',employees:[{id:'PUB',name:'فراس'}]}
    }}}}));
  await page.route('**/api/r34/tasks/normal/handoff',route=>{
    sent.push(route.request().postDataJSON());
    return route.fulfill({json:{success:true,data:{id:'normal',task:null}}});
  });
  await page.goto(origin);
  await page.waitForFunction(()=>window.MoshTaskInbox49&&window.MoshTaskFollowUp&&!document.getElementById('moshEntry36'));
  await page.evaluate(()=>window.MoshWorkdesk50.select('normal'));
  const picker=page.locator('#taskFollowUpDialog[open]');
  for (const cancel of [true,false]){
    const finish=page.locator('#wd50Task [data-wd50-action="finish"]');
    assert.match(await finish.innerText(),/إنهاء أو إرسال للنشر/);
    await finish.click();
    const choice=page.locator('#marketingSubmitIntent[open]');
    assert.doesNotMatch(await choice.innerText(),/اعتماد/);
    await choice.locator('[data-intent="publish"]').click();
    await picker.locator('option[value="PUB"]').waitFor({state:'attached'});
    assert.equal(await picker.locator('[name=department]').inputValue(),'النشر');
    assert.equal(await picker.locator('[name=department]').isDisabled(),true);
    assert.equal(sent.length,0);
    assert.deepEqual(writes,[]);
    if (cancel) {
      await picker.locator('[data-follow-cancel]').click();
      await picker.waitFor({state:'hidden'});
      continue;
    }
    await picker.locator('[name=employeeId]').selectOption(employee);
    await picker.locator('button[type=submit]').click();
    await picker.waitFor({state:'hidden'});
  }
  assert.equal(sent.length,1);
  const {requestId,...payload}=sent[0];
  assert.ok(requestId);
  assert.deepEqual(payload,{version:1,department:'النشر',note:'',...(employee?{employeeId:employee}:{})});
  assert.deepEqual(writes,[]);
  assert.deepEqual(errors,[]);
  await page.close();
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    await exercise(browser,'PUB');
    await exercise(browser,'');
    console.log('PASS: Marketing chooses a publisher or the department, cancellation leaves the task intact');
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
