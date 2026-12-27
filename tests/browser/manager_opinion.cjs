// Request feedback or hand off normally in the real UI with an isolated API fixture.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup, origin} = require('./manager_distribution.cjs');

async function check(browser, manager) {
  const page = await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1440,height:900}});
  page.setDefaultTimeout(6500);
  const errors = [], sent = [];
  page.on('pageerror',e => errors.push(e.message));
  const sender = {id:'D',name:'لين',department:'التصميم'};
  await setup(page,({state,user})=>{
    user.name = state.staffProfiles[0].name = 'وليد';
    state.staffProfiles[2].name = sender.name;
    if (!manager) {
      Object.assign(user,{employeeId:sender.id,name:sender.name,roleId:'role_employee',taskScope:'mine'});
      for (const k of ['edit','assign','approve','approvals','create']) user.moduleOverrides.design[k] = false;
    }
    const row = state.salesTasks.find(t=>t.id==='queue');
    const task = {...row,id:'feedback',taskNo:'TASK/123',title:'اختبار الرأي',employeeState:manager?'new':'received',
      assigneeId:user.employeeId,assignee:user.name,assignmentMode:'direct',handoffAvailable:true,
      customerPackageId:'P',packageItemType:'reel',socialFlow:{keyAccountId:'C',producerId:'D',
        productionDepartment:'التصميم',productionIds:['D'],directProduction:true,
        ...(manager?{stage:'opinion',opinionFrom:sender,opinionNote:'راجع المقاس'}:{stage:'production'})}};
    state.salesTasks.splice(0,state.salesTasks.length,task);
    if (!manager) state.salesTasks.push({...task,id:'revision',employeeState:'new',returnedForRevision:true,
      workChat:[{id:'MR49/return/opinion-first',kind:'text',text:'عدلي المقاس'}]});
  });
  const peer = {id:'other',name:'زميل'};
  await page.route('**/api/r34/tasks/*/handoff-options',route=>route.fulfill({json:{success:true,data:{
    id:'feedback',version:1,sender:manager?sender:null,teams:{
      'التصميم':manager?{employees:[sender,peer,{id:'M',name:'وليد',self:true}]}:
        {manager:'وليد',managerId:'M',opinion:true,employees:[peer]},
      'التصوير':{manager:'مدير التصوير',managerId:'A',employees:[{id:'F',name:'مصوّر'}]}
    }}}}));
  await page.route('**/api/r34/tasks/*/handoff',route=>{
    sent.push(route.request().postDataJSON());
    return route.fulfill({json:{success:true,data:{id:'feedback',task:null}}});
  });
  await page.goto(origin);
  await page.waitForFunction(()=>window.MoshTaskWorkspace08 && !document.getElementById('moshEntry36'));
  const tab = id => page.locator('[data-wd51-home-tab="'+id+'"]');
  await tab('all').waitFor();
  assert.equal(await page.locator('#wd51FilterToggle').count(),0);
  if (manager) {
    await tab('opinion').click();
    assert.equal(await tab('review').count(),0);
    assert.match(await tab('opinion').innerText(),/إبداء الرأي/);
    for (const key of ['new','active','returned']) assert.equal(await tab(key).locator('b').innerText(),'0');
    const row = page.locator('#wd51HomeRows [data-task-id="feedback"]');
    assert.match(await row.innerText(),/عرض المهمة وإبداء الرأي/);
    assert.equal(await row.locator('[data-wd50-action]').count(),0);
    await row.getByRole('button',{name:'عرض المهمة وإبداء الرأي'}).click();
  } else {
    assert.equal(await tab('opinion').isVisible(),false);
    await tab('returned').click();
    assert.match(await page.locator('#wd51HomeRows [data-task-id="revision"]').first().innerText(),/استلام التعديل/);
    const receipt = await page.evaluate(()=>{
      const t = state.salesTasks.find(t=>t.id==='revision');
      const [op] = MoshWorkdayModel50.plan({kind:'receive',taskId:t.id,tasks:[t],employee:{id:'D'},
        presenceId:'presence-D',actor:'لين',receiptModel:MoshReceiptModel49,canTask:()=>true});
      Object.assign(t,op.data,{_version:t._version+1});
      window.dispatchEvent(new Event('mosh-follow-up-changed'));
      return [MoshReceiptModel49.category(t),t.employeeState,MoshReceiptModel49.reason(t)];
    });
    assert.deepEqual(receipt,['active','received','عدلي المقاس']);
    await tab('active').click();
    await page.locator('#wd51HomeRows [data-task-id="revision"]').first().waitFor();
    await page.evaluate(()=>window.MoshEmployeeTaskOverlay47.open('feedback'));
  }
  const stage = page.locator('#emp47TaskStage');
  assert.equal(await stage.locator('[data-social-initial-command="send_manager"]').count(),0);
  await stage.locator('[data-follow-command="handoff"]:visible').first().click();
  const form = page.locator('#taskFollowUpDialog[open] form');
  const dept = form.locator('[name=department]'), person = form.locator('[name=employeeId]');
  const submit = form.locator('button[type=submit]');
  await dept.locator('option[value="التصوير"]').waitFor({state:'attached'});
  await dept.selectOption('التصوير');
  assert.match(await person.textContent(),/للتوزيع/);
  assert.doesNotMatch(await person.textContent(),/إبداء الرأي/);
  await person.selectOption('F');
  await dept.selectOption('التصميم');
  assert.doesNotMatch(await person.textContent(),/للتوزيع/);
  await person.selectOption('other');
  assert.equal(await submit.innerText(),'تحويل المهمة');
  if (manager) {
    assert.match(await form.innerText(),/راجع المقاس/);
    await person.selectOption('M');
    assert.equal(await submit.innerText(),'إسناد لنفسي');
    await form.locator('[data-back-sender]').click();
    assert.equal(await submit.innerText(),'إرجاع للمرسل');
  } else {
    assert.match(await person.textContent(),/وليد — لإبداء الرأي/);
    await person.selectOption('');
    assert.equal(await submit.innerText(),'إرسال لإبداء الرأي');
  }
  await form.locator('textarea').fill('ملاحظة');
  await submit.click();
  await form.waitFor({state:'hidden'});
  assert.equal(sent.length,1);
  const {requestId,...payload} = sent[0];
  assert.ok(requestId);
  assert.deepEqual(payload,{version:1,department:'التصميم',note:'ملاحظة',...(manager?{employeeId:'D'}:{})});
  assert.deepEqual(errors,[]);
  await page.close();
}

async function deliver(browser,team) {
  const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:team?390:1440,height:900}});
  const sent=[],errors=[],command=team?'deliver':'send_requester';
  page.setDefaultTimeout(10000);
  page.on('pageerror',e=>errors.push(e.message));
  const {tasks,writes}=await setup(page,({user,state})=>{
    Object.assign(user,{employeeId:'D',name:'موظف التصميم',roleId:'role_employee',taskScope:'mine'});
    const task=state.salesTasks.find(t=>t.id==='queue');
    Object.assign(task,{assigneeId:'D',assignee:user.name,assignmentMode:'direct',employeeState:'received',
      handoffAvailable:true,customerPackageId:'P',packageItemType:'reel',
      socialFlow:{stage:'production',productionDepartment:'التصميم',keyAccountId:'C',directProduction:true,
        ...(team?{productionIds:['M','D'],pendingProductionIds:['D']}:{producerId:'D'})}});
    state.salesTasks.splice(0,state.salesTasks.length,task);
  });
  await page.route(origin+'/api/r34/social-subtasks/queue',route=>{
    const request=route.request(),ok=data=>route.fulfill({json:{success:true,data}});
    if(request.method()==='GET')return ok({id:'queue',stage:'production',version:1,packageTask:true,
      requesterName:'موظف التسويق',actions:[command,'send_manager','request_info']});
    sent.push(request.postDataJSON());
    tasks.length=0;
    return ok({id:'queue',task:null});
  });
  await page.goto(origin);
  await page.waitForFunction(()=>window.MoshTaskWorkspace08&&!document.getElementById('moshEntry36'));
  await page.evaluate(()=>MoshEmployeeTaskOverlay47.open('queue'));
  const button=page.locator('#emp47TaskStage [data-workflow-action="social"]');
  assert.match(await button.innerText(),team?/تسليم حصتي/:/تسليم للتسويق/);
  await button.click();
  const dialog=page.locator('#moshSocialHandoff[open]');
  await dialog.locator('button[type="submit"]').waitFor();
  assert.match(await dialog.innerText(),/مباشرةً إلى موظف التسويق/);
  assert.doesNotMatch(await dialog.innerText(),/قبول العمل|الاعتماد النهائي/);
  assert.equal(await dialog.locator('[data-social-command="accept"]').count(),0);
  await dialog.locator('button[type="submit"]').click();
  await dialog.waitFor({state:'hidden'});
  await page.locator('#emp47TaskOverlay.show').waitFor({state:'hidden'});
  assert.equal(sent.length,1);
  const {requestId,...body}=sent[0];
  assert.ok(requestId);
  assert.deepEqual(body,{version:1,command});
  assert.deepEqual(writes,[]);
  assert.deepEqual(errors,[]);
  await page.close();
}

(async()=>{
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    await check(browser,false);
    await check(browser,true);
    for(const team of [false,true])await deliver(browser,team);
    console.log('PASS: manager feedback, return, self assignment and direct delivery for both single employees and teams');
  } finally { await browser.close(); }
})().catch(e=>{ console.error(e); process.exitCode=1; });
