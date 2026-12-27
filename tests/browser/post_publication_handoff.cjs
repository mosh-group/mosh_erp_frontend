// The same published task can go to Design or be closed by Marketing, without starting a timer.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup,origin} = require('./manager_distribution.cjs');

const ok = (route,data) => route.fulfill({json:{success:true,data}});
const types = ['ordinary','package'];
const socialButton = '[data-workflow-action="social"]';
const follow = '#taskFollowUpDialog[open]';
const social = '#moshSocialHandoff[open]';

async function openTask(page,id) {
  await page.goto(origin);
  await page.waitForFunction(()=>window.MoshTaskWorkspace08 && !document.getElementById('moshEntry36'));
  await page.evaluate(id=>window.MoshEmployeeTaskOverlay47.open(id),id);
  return page.locator('#emp47TaskStage');
}

async function marketing(page) {
  const sent=[];
  const publication={stage:'published',publisherName:'ناشر الاختبار',publishedAt:'2026-12-27T09:00:00Z',
    spentAmount:'25.50',currency:'USD',handoffFrom:{id:'D',name:'موظف التصميم',department:'التصميم'},
    handoffNote:'أرفقت الغلاف'};
  const {tasks,writes}=await setup(page,({state,user})=>{
    Object.assign(user,{employeeId:'C',name:'موظف التسويق',department:'التسويق',roleId:'role_employee',taskScope:'mine',
      canReceiveSocialTasks:true,canUseKeyAccountFlow:true,canExecuteMarketingAssignment:true});
    user.moduleOverrides.marketing=user.moduleOverrides.design;
    state.departmentManagers['التسويق']='M';
    const row=state.salesTasks.find(t=>t.id==='queue');
    state.salesTasks.splice(0,state.salesTasks.length,...types.map(id=>({...row,id,taskNo:id,_version:5,
      title:'ريل منشور '+id,department:user.department,assigneeId:user.employeeId,assignee:user.name,
      employeeState:'new',handoffAvailable:true,
      ...(id==='package'?{customerPackageId:'P',packageItemType:'reel',assignmentMode:'direct',
        socialFlow:{...publication,keyAccountId:'C',keyAccountIds:['C']}}:
        {assignmentMode:'follow_up',followUp:{...publication,senderId:'C',repeat:true},followUpActions:['confirm_published']})})));
  });
  await page.route('**/api/r34/social-subtasks/package',route=>{
    assert.equal(route.request().method(),'GET');
    return ok(route,{id:'package',version:5,...publication,actions:['complete'],packageTask:true});
  });
  await page.route('**/api/r34/tasks/*/handoff-options',route=>ok(route,{
    id:route.request().url().split('/').at(-2),version:5,
    teams:{'التصميم':{employees:[{id:'D',name:'موظف التصميم'}]},
      'المونتاج':{employees:[{id:'E',name:'موظف المونتاج'}]},
      'النشر':{employees:[{id:'P',name:'موظف النشر'}]}}
  }));
  await page.route('**/api/r34/tasks/*/handoff',route=>{
    const id=route.request().url().split('/').at(-2);
    sent.push({id,...route.request().postDataJSON()});
    tasks.splice(tasks.findIndex(t=>t.id===id),1);
    return ok(route,{id,task:null});
  });
  for(const id of types){
    const stage=await openTask(page,id), pkg=id==='package';
    const panel=stage.locator('.task-follow-panel');
    const transfer=panel.locator('[data-follow-command=handoff]');
    await transfer.waitFor();
    const summary=await panel.innerText();
    for(const value of ['موظف التصميم','أرفقت الغلاف','ناشر الاختبار','25.50 USD'])assert.ok(summary.includes(value),summary);
    assert.equal(await stage.locator('[data-workflow-action]:not([data-workflow-action=social]):visible').count(),0);
    await stage.locator(pkg?socialButton:'[data-follow-command=confirm_published]').click();
    const confirmation=page.locator(pkg?social:follow);
    await confirmation.getByText('25.50 USD',{exact:true}).waitFor();
    await confirmation.locator(pkg?'form [data-r34=close]':'[data-follow-cancel]').click();
    await confirmation.waitFor({state:'hidden'});
    await transfer.click();
    const form=page.locator(follow+' form');
    const department=pkg?'النشر':'التصميم', employeeId=pkg?'P':'D';
    const note=pkg?'نشر البارزة المرفقة':'تصميم بارزة للريل';
    const departments=form.locator('[name=department]');
    await departments.selectOption(department);
    assert.deepEqual(await departments.locator('option').evaluateAll(options=>options.map(o=>o.value).filter(Boolean)),
      ['التصميم','المونتاج','النشر']);
    await form.locator('[name=employeeId]').selectOption(employeeId);
    await form.locator('[name=note]').fill(note);
    await form.locator('[type=submit]').click();
    await form.waitFor({state:'hidden'});
    const {requestId,...payload}=sent.at(-1);
    assert.ok(requestId);
    assert.deepEqual(payload,{id,version:5,department,employeeId,note});
  }
  assert.equal(sent.length,types.length);
  assert.deepEqual(writes,[]);
}

async function publisher(page) {
  const {writes}=await setup(page,({state,user})=>{
    user.department=state.staffProfiles[0].department='النشر';
    user.moduleOverrides.social=user.moduleOverrides.design;
    const row=state.salesTasks.find(t=>t.id==='queue');
    state.salesTasks.splice(0,state.salesTasks.length,...types.map(id=>({...row,id,taskNo:id,department:user.department,
      assigneeId:user.employeeId,assignee:user.name,employeeState:'new',assignmentMode:'manager_assigned',
      ...(id==='package'?{customerPackageId:'P',packageItemType:'reel',
        socialFlow:{stage:'publishing',publisherId:user.employeeId,packageSentBy:'C',additionalPublication:true}}:
        {followUp:{stage:'routed',senderId:'C',publishingDirect:true,additionalPublication:true},followUpActions:['publish']})})));
  });
  await page.route('**/api/r34/social-subtasks/package',route=>ok(route,{id:'package',version:1,stage:'publishing',
    actions:['publish'],currency:'USD',packageBudget:{currency:'USD',budget:'100.00',remainingAmount:'74.50'}}));
  for(const id of types){
    const stage=await openTask(page,id), pkg=id==='package';
    await stage.locator(pkg?socialButton:'[data-follow-command=publish]').click();
    const dialog=page.locator(pkg?social:follow), amount=dialog.locator('[name=spentAmount]');
    assert.equal(await amount.inputValue(),'');
    assert.match(await dialog.innerText(),/مبلغ التمويل الإضافي.*أدخل 0/s);
    await amount.fill('0');
    assert.ok(await amount.evaluate(input=>input.checkValidity()));
    if(pkg)assert.match(await dialog.locator('[data-publishing-projection]').innerText(),/74\.50 USD/);
  }
  assert.deepEqual(writes,[]);
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    for(const [test,width] of [[marketing,1480],[marketing,390],[publisher,390]]){
      const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width,height:950}});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.setDefaultTimeout(8000);
      await test(page);
      assert.deepEqual(errors,[]);
      await page.close();
    }
    console.log('PASS: Marketing publication confirmation and transfer on desktop and mobile, additional spend for new publication');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
