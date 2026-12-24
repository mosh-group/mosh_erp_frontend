// Two similarly named tasks in the real dashboard, with an isolated Publishing account.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup,origin} = require('./manager_distribution.cjs');

function prepare({state,user}) {
  user.department = state.staffProfiles[0].department = 'النشر';
  user.moduleOverrides.social = user.moduleOverrides.design;
  const common = {department:'النشر', assigneeId:user.employeeId, assignee:user.name,
    assignmentMode:'manager_assigned', customer:'عميل الاختبار', customerId:'client',
    title:'بوست صور أجواء الحفل وتجهيز نسخة للنشر على إنستغرام وفيسبوك بعد اعتماد الصور النهائية من العميل',
    status:'in_progress', employeeState:'new', _version:4, history:[], workChat:[], attachments:[],
    followUp:{stage:'routed', senderId:'original', senderName:'المرسل', senderDepartment:'التسويق',
      productionDepartment:'النشر', publishingApproved:true}, followUpActions:['publish','publish_return']};
  state.salesTasks.splice(0,state.salesTasks.length,
    {...common,id:'first',taskNo:'TASK/00392'}, {...common,id:'second',number:'TASK/00393'});
}

(async()=>{
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    const page = await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1550,height:950}});
    page.setDefaultTimeout(8000);
    const sent=[], errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    const {tasks,writes} = await setup(page,prepare);
    const original={id:'original',name:'مرسل التسويق'};
    const alternate={id:'alternate',name:'مستلم <بديل>'};
    let roster=[alternate,original];
    await page.route('**/api/r34/tasks/*/publish-return-options',route=>{
      const id=new URL(route.request().url()).pathname.split('/').at(-2);
      return route.fulfill({json:{success:true,data:{id,version:4,senderId:'original',marketingEmployees:roster}}});
    });
    await page.route('**/api/r34/tasks/*/follow-up',route=>{
      const id=new URL(route.request().url()).pathname.split('/').at(-2);
      sent.push({id,...route.request().postDataJSON()});
      tasks.splice(tasks.findIndex(t=>t.id===id),1);
      const stage=sent.at(-1).command==='publish'?'published':'returned';
      return route.fulfill({json:{success:true,data:{id,task:null,stage}}});
    });
    await page.goto(origin);
    await page.waitForFunction(()=>window.MoshTaskFollowUp && window.MoshWorkdesk50 && !document.getElementById('moshEntry36'));
    await page.locator('#wd51HomeCustomer').waitFor();
    assert.equal(await page.locator('#wd51FilterToggle').count(),0);
    assert.ok(await page.locator('#wd51HomeSearch').isVisible());
    await page.locator('[data-wd51-home-tab=new]').click();
    const rows=page.locator('#wd51HomeRows');
    const title=rows.locator('[data-task-id=first] .mt54-title-text');
    await title.waitFor();
    assert.deepEqual((await rows.locator('.mt54-task-number').allTextContents()).sort(),['TASK/00392','TASK/00393']);
    for (const width of [1550,390]) {
      await page.setViewportSize({width,height:980});
      const layout=await title.evaluate(el=>{
        const number=el.previousElementSibling.getBoundingClientRect();
        const box=el.getBoundingClientRect();
        const range=document.createRange();
        range.selectNodeContents(el);
        const lines=[...range.getClientRects()];
        return {lines:lines.length, clear:lines.every(r=>r.right<=number.left && r.left>=box.left-1),
          width:box.width, rowWidth:el.closest('[data-task-id]').getBoundingClientRect().width,
          overflow:el.scrollWidth>el.clientWidth+1};
      });
      assert.ok(layout.clear && !layout.overflow);
      if(width===390)assert.ok(layout.lines>1);
      else assert.ok(layout.width>layout.rowWidth/3, 'Leave at least one third of the four-column row for the title');
    }
    const search=page.locator('#wd51HomeSearch');
    await search.fill('00393');
    await rows.locator('[data-task-id=first]').waitFor({state:'detached'});
    assert.equal(await rows.locator('.mt54-task-number').innerText(),'TASK/00393');
    await search.fill('');
    await rows.locator('[data-wd50-select=first]').click();
    const open=page.locator('#wd50Task [data-follow-command=publish_return]');
    const dialog=page.locator('#taskFollowUpDialog');
    const select=dialog.locator('select[name=employeeId]');
    const submit=dialog.locator('button[type=submit]');
    const cancel=dialog.locator('[data-follow-cancel]');
    const publish=page.locator('#wd50Task [data-follow-command=publish]');
    const amount=dialog.locator('input[name=spentAmount]');
    const currency=dialog.locator('select[name=currency]');
    await publish.click();
    assert.match(await dialog.innerText(),/المرسل/);
    assert.equal(await dialog.locator('textarea').count(),0);
    assert.equal(await currency.inputValue(),'USD');
    assert.ok(await dialog.locator('.task-publish-spend').evaluate(el=>el.scrollWidth<=el.clientWidth+1),
      'Amount and currency fields must fit the mobile dialog');
    for (const raw of ['', ' ', '-1', '1.234', '1000000000000', '1e2', '۳٫٫۵']) {
      await amount.fill(raw);
      assert.equal(await amount.evaluate(el=>el.checkValidity()),false,raw);
    }
    for (const raw of ['0','999999999999.99']) {
      await amount.fill(raw);
      assert.equal(await amount.evaluate(el=>el.checkValidity()),true,raw);
    }
    await cancel.click();
    await open.click();
    await select.locator('option[value=original]').waitFor({state:'attached'});
    assert.equal(await select.inputValue(),original.id);
    assert.equal(await dialog.locator('.mt54-task-number').innerText(),'TASK/00392');
    await dialog.locator('textarea').fill('    ');
    await submit.click();
    assert.deepEqual(sent,[]);
    await select.selectOption(alternate.id);
    await dialog.locator('textarea').fill('  تعديل القياس  ');
    await submit.click();
    await dialog.waitFor({state:'hidden'});
    assert.equal(sent.length,1);
    const {requestId,...body}=sent[0];
    assert.ok(requestId);
    assert.deepEqual(body,{id:'first',version:4,command:'publish_return',employeeId:alternate.id,note:'تعديل القياس'});

    await rows.locator('[data-wd50-select=second]').click();
    roster=[alternate];
    await open.click();
    await select.locator('option[value=alternate]').waitFor({state:'attached'});
    assert.equal(await select.inputValue(),'');
    await cancel.click();
    roster=[];
    await open.click();
    await dialog.getByText(/لا يوجد موظف تسويق/).waitFor();
    assert.equal(await submit.isDisabled(),true);
    await cancel.click();
    assert.equal(sent.length,1);
    await page.setViewportSize({width:1480,height:950});
    await page.evaluate(()=>window.MoshEmployeeTaskOverlay47.open('second'));
    const publisher=page.locator('#emp47TaskStage');
    await publisher.locator('[data-follow-command=publish]').waitFor();
    assert.equal(await publisher.locator('[data-workflow-action=receive]:visible').count(),1);
    assert.equal(await publisher.locator('[data-workflow-action=finish]:visible,.mw08-editor-body:visible').count(),0);
    await publisher.locator('[data-follow-command=publish]').click();
    assert.equal(await amount.inputValue(),'');
    await currency.selectOption('SYP');
    await amount.fill('  ٣٢٥٫۷٠  ');
    await submit.click();
    await dialog.waitFor({state:'hidden'});
    assert.equal(sent.length,2);
    const {requestId:publishId,...published}=sent[1];
    assert.ok(publishId);
    assert.deepEqual(published,{id:'second',version:4,command:'publish',spentAmount:'325.70',currency:'SYP'});
    assert.deepEqual(writes,[]);
    await page.close();

    // The original Marketing submitter receives the same task as a new confirmation, without a timer.
    const marketing=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1480,height:950}});
    marketing.setDefaultTimeout(8000);
    marketing.on('pageerror',error=>errors.push(error.message));
    const receipt=await setup(marketing,({user,state})=>{
      user.department=state.staffProfiles[0].department='التسويق';
      user.employeeId=state.staffProfiles[0].id=original.id;
      user.name=state.staffProfiles[0].name=original.name;
      user.moduleOverrides.marketing=user.moduleOverrides.design;
      user.canUseKeyAccountFlow=true;
      const task={...state.salesTasks.find(t=>t.id==='queue'),id:'second',taskNo:'TASK/00393',_version:5,
        department:'التسويق',assigneeId:user.employeeId,assignee:user.name,assignmentMode:'follow_up',
        followUp:{stage:'published',senderId:original.id,repeat:true,spentAmount:'325.70',currency:'SYP',publisherName:'ناشر <اختبار>'},
        followUpActions:['confirm_published']};
      state.salesTasks.splice(0,state.salesTasks.length,task);
    });
    await marketing.route('**/api/r34/tasks/second/follow-up',route=>{
      sent.push({id:'second',...route.request().postDataJSON()});
      receipt.tasks.length=0;
      return route.fulfill({json:{success:true,data:{id:'second',task:null,stage:'completed'}}});
    });
    await marketing.goto(origin);
    await marketing.waitForFunction(()=>window.MoshTaskWorkspace08 && !document.getElementById('moshEntry36'));
    assert.equal(await marketing.locator('[data-wd51-home-tab=new] b').innerText(),'1');
    const notice=marketing.locator('#wd51HomeRows [data-task-id=second]');
    assert.match(await notice.innerText(),/تم النشر · بانتظار تأكيد الإنهاء/);
    assert.match(await notice.innerText(),/325.70 SYP/);
    assert.equal(await notice.locator('[data-follow-command=confirm_published]').count(),1);
    await marketing.evaluate(()=>window.MoshEmployeeTaskOverlay47.open('second'));
    const details=marketing.locator('#emp47TaskStage');
    await details.locator('[data-follow-command=confirm_published]').waitFor();
    assert.equal(await details.locator('[data-workflow-action]:visible,[data-key-account-open]:visible').count(),0);
    await details.locator('[data-follow-command=confirm_published]').click();
    const confirm=marketing.locator('#taskFollowUpDialog[open]');
    assert.match(await confirm.innerText(),/ناشر <اختبار>/);
    assert.match(await confirm.innerText(),/325.70 SYP/);
    assert.equal(await confirm.locator('input,select,textarea').count(),0);
    await confirm.locator('button[type=submit]').click();
    await confirm.waitFor({state:'hidden'});
    assert.equal(sent.length,3);
    const {requestId:confirmationId,...closed}=sent[2];
    assert.ok(confirmationId);
    assert.deepEqual(closed,{id:'second',version:5,command:'confirm_published'});
    assert.deepEqual(receipt.writes,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS: task titles, publishing returns, ad spend, new confirmation for Marketing and completion');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
