// An archived assignment notification still opens a delivered task for revision.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup,origin} = require('./manager_distribution.cjs');

function prepare({state,user}) {
  Object.assign(user,{employeeId:'C',department:'التسويق',roleId:'role_employee',name:'موظف التسويق',
    marketingTasksOnly:true,canReceiveSocialTasks:true,canExecuteMarketingAssignment:true,taskScope:'mine'});
  state.departmentManagers[user.department]='M';
  user.moduleOverrides={marketing:{view:true,details:true,status:true,list:false},dashboard:{view:true,dashboard:true}};
  const task={id:399,title:'اختبار مراجعة العمل',taskNo:'TEST/399',department:user.department,
    status:'in_progress',employeeState:'new',assignmentMode:'follow_up',assigneeId:'C',assignee:user.name,
    _version:4,workChat:[],attachments:[],history:[],
    keyAccountFlow:{status:'tracking',ownerId:user.id,ownerEmployeeId:'C',destination:'design'},
    followUp:{stage:'delivered',senderId:'C',senderDepartment:user.department,workerId:'D',productionDepartment:'التصميم'},
    followUpActions:['request_changes','reroute'],handoffAvailable:true};
  const incoming={...task,id:401,taskNo:'TEST/401',title:'تحويل مباشر من زميل',
    keyAccountFlow:{status:'tracking',ownerEmployeeId:'A'},
    followUp:{stage:'routed',senderId:'A',senderDepartment:user.department,productionDepartment:user.department,
      handoffFrom:{id:'A',department:user.department}},followUpActions:[],handoffAvailable:true};
  state.salesTasks.splice(0,state.salesTasks.length,task,
    {...task,id:400,taskNo:'TEST/400',followUpActions:[],handoffAvailable:false},incoming,
    {...incoming,id:402,taskNo:'TEST/402',handoffAvailable:false});
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1440,height:940}});
    page.setDefaultTimeout(8000);
    const errors=[], sent=[];
    page.on('pageerror',e=>errors.push(e.message));
    const fixture=await setup(page,prepare);
    const items=fixture.tasks.filter(t=>t.followUp.stage==='delivered').map(t=>({id:'review-'+t.id,taskId:String(t.id),recipientIds:['C'],type:'task',
      taskEvent:'assignment',title:(t.id===400?'مطلوب مراجعتك: ':'تم تسليم العمل إليك: ')+t.title,source:'فريق التصميم',body:'يمكنك متابعة المهمة أو طلب تعديل.',
      createdAt:'2026-01-02T10:01:00Z',readAt:'2026-01-02T10:02:00Z'}));
    await page.route('**/api/r19/notifications*',route=>route.fulfill({json:{success:true,data:{items,_version:1}}}));
    await page.route('**/api/r34/tasks/399/follow-up',route=>{
      const req=route.request();
      sent.push({method:req.method(),...req.postDataJSON()});
      // The requester no longer owns the task once it goes back to Design.
      fixture.tasks.splice(fixture.tasks.findIndex(t=>t.id===399),1);
      return route.fulfill({json:{success:true,data:{id:'399',stage:'changes',task:null}}});
    });
    await page.goto(origin);
    await page.waitForFunction(()=>window.MoshTaskWorkspace08&&window.MoshAlerts19&&!document.getElementById('moshEntry36'));
    const row=id=>page.locator('#wd51HomeRows article[data-task-id="'+id+'"]');
    const title=id=>row(id).locator('.wd51-task-title');
    const openNotice=id=>page.evaluate(async id=>{
      await MoshAlerts19.refresh(true);
      MoshAlerts19.open('review-'+id);
    },id);
    const notice=page.locator('#r19Alerts[open] .r19-alert-detail');
    const stage=page.locator('#emp47TaskOverlay.show #emp47TaskStage');
    for (const width of [1440,390]) {
      await page.setViewportSize({width,height:940});
      assert.equal(await title(400).isDisabled(),true);
      assert.equal(await row(400).locator('[data-follow-command]').count(),0);
      await openNotice(400);
      assert.match(await notice.innerText(),/فتح المهمة غير متاح/);
      assert.equal(await notice.locator('[data-r19-alert-task]').count(),0);
      await page.keyboard.press('Escape');
      await notice.waitFor({state:'hidden'});

      assert.equal(await title(402).isDisabled(),true);
      await title(401).click();
      await stage.locator('[data-workflow-action="receive"]:enabled').first().waitFor();
      assert.equal(await stage.locator('[data-follow-command="approve_review"]').count(),0);
      await page.evaluate(()=>MoshEmployeeTaskOverlay47.close());

      assert.equal(await title(399).isEnabled(),true);
      await title(399).click();
      await stage.locator('[data-follow-command="request_changes"]').first().waitFor();
      assert.equal(await stage.locator('[data-follow-command="approve_review"]').count(),0);
      await stage.locator('[data-workflow-action="receive"]:enabled').waitFor();
      await page.evaluate(()=>MoshEmployeeTaskOverlay47.close());
      await openNotice(399);
      assert.match(await notice.innerText(),/محفوظ في الأرشيف/);
      assert.match(await notice.innerText(),/متابعة المهمة أو طلب تعديل/);
      assert.doesNotMatch(await notice.innerText(),/قبول العمل|اعتمده/);
      await notice.locator('[data-r19-alert-task="399"]').click();
      await stage.locator('[data-follow-command="request_changes"]').first().click();
      await page.locator('#taskFollowUpDialog[open] [data-follow-cancel]').click();
      await page.evaluate(()=>MoshEmployeeTaskOverlay47.close());
      console.log('PASS tracked delivery from My Tasks and the archive at',width);
    }
    assert.deepEqual(sent,[],'Reading a notice and cancelling a dialog never send commands');
    await title(399).click();
    await stage.locator('[data-follow-command="request_changes"]').first().click();
    const form=page.locator('#taskFollowUpDialog[open] [data-follow-form]');
    const note='يرجى تعديل موعد العرض في التصميم';
    await form.locator('textarea[name="note"]').fill(note);
    await form.locator('[type="submit"]').click();
    await form.waitFor({state:'hidden'});
    await row(399).waitFor({state:'hidden'});
    assert.equal(sent.length,1);
    const {requestId,...payload}=sent[0];
    assert.ok(requestId);
    assert.deepEqual(payload,{method:'POST',command:'request_changes',version:4,note});
    assert.deepEqual(errors,[]);
    assert.deepEqual(fixture.writes,[]);
    console.log('PASS one revision request with the current version and no assignment edits');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
