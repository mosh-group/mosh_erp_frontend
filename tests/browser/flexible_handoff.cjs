const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup,origin} = require('./manager_distribution.cjs');
(async()=>{
 const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
   args:['--disable-background-networking','--disable-component-update','--disable-sync']});
 try {
  const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1480,height:900}});
  page.setDefaultTimeout(7500);
  const errors=[], sent=[];
  page.on('pageerror',e=>errors.push(e.message));
  await setup(page,({state,user})=>{
    const row=state.salesTasks.find(t=>t.id==='queue');
    for (const id of ['direct','queue-send','back','publishing','publisher','shortcut','package','unavailable']) {
      const flow={handoffFrom:{id:'K',name:'تقى',department:'التسويق'},assignedByName:'وليد'};
      state.salesTasks.push({...row,id,taskNo:id,title:id,assigneeId:user.employeeId,assignee:user.name,
        assignmentMode:'follow_up',employeeState:'new',handoffAvailable:true,
        ...(id==='package'?{socialFlow:{...flow,stage:'production',keyAccountId:'K',producerId:user.employeeId,productionDepartment:'التصميم'}}:
          {followUp:{...flow,stage:'routed'},followUpActions:['reroute']})});
    }
  });
  await page.route('**/api/r34/tasks/*/handoff-options',route=>{
    const id=route.request().url().split('/').at(-2);
    return route.fulfill({json:{success:true,data:{id,version:1,teams:{
      'التسويق':{manager:'أحمد',employees:[{id:'K',name:'تقى'}]},
      'التصوير':{manager:'وليد',employees:[{id:'F',name:'موظف التصوير'}]},
      ...id==='unavailable'?{}:{'النشر':{manager:'مدير النشر',managerId:'PM',employees:[{id:'PUB',name:'فراس'}]}}
    }}}});
  });
  await page.route('**/api/r34/tasks/*/handoff',route=>{
    const id=route.request().url().split('/').at(-2);
    sent.push(route.request().postDataJSON());
    return route.fulfill({json:{success:true,data:{id,task:null}}});
  });
  for (const [id,department,employee] of [['direct','التصوير','F'],['queue-send','التصوير'],['back','التسويق','K'],['publishing','النشر'],['publisher','النشر','PUB'],['package','النشر','PUB'],['shortcut','النشر','PUB'],['unavailable','النشر']]){
    await page.goto(origin);
    await page.waitForFunction(()=>window.MoshTaskWorkspace08 && !document.getElementById('moshEntry36'));
    const shortcut=id==='shortcut'||id==='unavailable';
    if (shortcut) await page.evaluate(id=>window.MoshTaskFollowUp.openPublishing(state.salesTasks.find(t=>t.id===id)),id);
    else {
      await page.evaluate(id=>window.MoshEmployeeTaskOverlay47.open(id),id);
      const panel=page.locator('#emp47TaskStage .task-follow-panel');
      assert.match(await panel.innerText(),/تقى.*وليد/s);
      assert.equal(await panel.locator('[data-follow-command="reroute"]').count(),0);
      await panel.locator('[data-follow-command="handoff"]').click();
    }
    const form=page.locator('#taskFollowUpDialog[open] form');
    if (shortcut) {
      await form.locator('[name=department] option[value="النشر"]').waitFor({state:'attached'});
      assert.ok(await form.locator('[data-back-sender]').isHidden());
      assert.ok(await form.locator('[name=department]').isDisabled());
      assert.equal(await form.locator('[name=department]').inputValue(),'النشر');
      if (id==='unavailable') {
        assert.match(await form.innerText(),/لا يوجد مستلم متاح للنشر/);
        assert.ok(await form.locator('button[type=submit]').isDisabled());
        continue;
      }
    } else {
      await form.locator('[data-back-sender]').waitFor();
      if(id==='back') await form.locator('[data-back-sender]').click();
      else await form.locator('[name=department]').selectOption(department);
    }
    if(employee&&id!=='back') await form.locator('[name=employeeId]').selectOption(employee);
    if(department==='النشر'){
      assert.doesNotMatch(await form.innerText(),/اعتماد/);
      assert.match(await form.locator('button[type=submit]').innerText(),/إرسال للنشر/);
      if(!employee)assert.match(await form.innerText(),/يستلم مدير قسم النشر/);
    }
    await form.locator('textarea').fill('متابعة');
    await form.locator('button[type=submit]').click();
    await form.waitFor({state:'hidden'});
    const {requestId,...payload}=sent.at(-1);
    assert.ok(requestId);
    assert.deepEqual(payload,{version:1,department,note:'متابعة',...(employee?{employeeId:employee}:{})});
  }
  assert.equal(sent.length,7);
  assert.deepEqual(errors,[]);
  console.log('PASS: employee, manager, sender, direct ordinary and package publishing, department queue and unavailable recipients');
 } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
