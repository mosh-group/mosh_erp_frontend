// Real task editor and dialogs. All reads and writes stay inside this offline fixture.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup,origin} = require('./manager_distribution.cjs');

(async () => {
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    const page = await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1440,height:960}});
    page.setDefaultTimeout(7000);
    const errors = [], sent = [], edited = [];
    page.on('pageerror', error => errors.push(error.message));
    const {tasks,writes} = await setup(page, ({state,user}) => {
      Object.assign(user,{username:'mosh_admin',isRoot:true,roleId:'app_programmer',taskScope:'all',
        canOpenTasksSection:true,canTrackCompanyTasks:false});
      const task = {...state.salesTasks[1],id:'392',taskNo:'TASK/00392',title:'بوست صور حفل',department:'المهمات',
        employeeState:'finished',followUpFromDepartment:'النشر',reviewState:'approved',
        dueDate:'2027-01-01',adminTransferDestinations:['التسويق','التصميم']};
      state.salesTasks.splice(0,state.salesTasks.length,task);
    });
    const [task] = tasks;
    await page.route('**/api/tasks?*',route=>route.fulfill({json:{
      success:true,data:tasks,meta:{total:1,lastPage:1,customers:[]}
    }}));
    await page.route('**/api/transactions',route=>{
      const {operations} = route.request().postDataJSON();
      const changes = operations.filter(op=>op.resource==='tasks').map(op=>{
        edited.push(op);
        Object.assign(task,op.data,{_version:task._version+1});
        return {resource:op.resource,id:op.id,data:task};
      });
      return route.fulfill({json:{success:true,data:{transactionId:'edit',changes}}});
    });
    await page.route('**/api/r34/tasks/*/admin-transfer',route=>{
      const req=route.request(),body=req.postDataJSON();
      sent.push({method:req.method(),path:new URL(req.url()).pathname,body});
      if(sent.length===1)return route.fulfill({status:409,json:{success:false,message:'تغيّرت المهمة، أعد فتحها.'}});
      if(sent.length===2)return route.fulfill({status:503,json:{success:false,message:'تعذّر تأكيد النتيجة.'}});
      Object.assign(task,{department:body.department,assignee:'',assigneeId:'',employeeState:'new',assignmentMode:'manager',_version:task._version+1});
      delete task.adminTransferDestinations;
      delete task.reviewState;
      delete task.followUpFromDepartment;
      return route.fulfill({json:{success:true,data:{id:task.id,task}}});
    });

    await page.goto(origin);
    await page.waitForFunction(()=>window.MoshTaskWorkspace08 && !document.getElementById('moshEntry36'));
    await page.evaluate(()=>goApp('tasks'));
    const list = page.locator('#allTasksContainer');
    const more = list.locator('.mt3-more>summary');
    const action = list.locator('.mw08-head-actions button').filter({hasText:'إرسال إلى قسم'});
    const dialog = page.locator('#taskAdminTransferDialog[open]');
    const submit = dialog.locator('button[type=submit]');
    const reason = dialog.locator('textarea');
    const choice = dialog.locator('select');
    await list.locator('.mt54-task-name').first().click();
    await more.click();
    await action.waitFor();
    const department = page.locator('#taskEditDepartment_392');
    assert.ok(await department.isDisabled());
    assert.ok(await list.locator('.mw08-head-actions button').filter({hasText:'تحويل المهمة'}).isHidden());
    // A stale grant alone is insufficient, even if it survived an account or section change.
    const denied = await page.evaluate(()=>{
      const actor = MoshApi.user, row = state.salesTasks[0], container = document.querySelector('#allTasksContainer');
      const visible = () => {
        MoshTaskWorkspace08.decorate();
        return [...container.querySelectorAll('.mw08-head-actions button')].some(b=>b.textContent.includes('إرسال إلى قسم')&&!b.hidden);
      };
      return [[actor,'isRoot',false],[actor,'username','other'],[row,'department','النشر'],
        [row,'adminTransferDestinations',[]],[container.dataset,'taskPageView','opening']].map(([obj,key,value])=>{
        const original=obj[key];
        obj[key]=value;
        const shown=visible();
        obj[key]=original;
        visible();
        return shown;
      });
    });
    assert.deepEqual(denied,[false,false,false,false,false]);
    await list.locator('.mw08-editor summary').first().click();
    await page.locator('#taskEditTitle_392').fill('عنوان معدّل');
    await more.click();
    await action.click();
    assert.ok(await dialog.isHidden(),'an open draft must not be sent with the command');
    assert.equal(edited.length,0);
    assert.equal(sent.length,0);
    await list.locator('.mw08-save-actions .save-btn').click();
    await page.waitForFunction(()=>!MoshApi.isSaving());
    assert.equal(edited.length,1);
    assert.equal('adminTransferDestinations' in edited[0].data,false);
    assert.equal(task.department,'المهمات');
    assert.equal(task.assigneeId,'');
    await page.evaluate(()=>openTaskDetailsFromAll('392'));
    await list.locator('.mw08-task-tabs [data-panel="messages"]').click();
    await more.click();
    await action.click();
    assert.match(await dialog.innerText(),/TASK\/00392/);
    assert.match(await dialog.innerText(),/المهمات/);
    assert.deepEqual(await choice.locator('option').evaluateAll(opts=>opts.map(o=>o.value)),['','التسويق','التصميم']);
    await choice.selectOption('التسويق');
    await reason.fill('  \u200b  ');
    await submit.click();
    await dialog.locator('[role=alert]').waitFor();
    assert.equal(sent.length,0);
    await reason.fill('  تسليم للتوزيع  ');
    await page.evaluate(()=>state.salesTasks[0]._version++);
    await submit.click();
    assert.equal(sent.length,0,'a changed record must not be submitted');
    assert.ok(await submit.isDisabled());
    await page.evaluate(()=>state.salesTasks[0]._version--);
    await dialog.locator('[data-r34=close]').click();
    await page.evaluate(()=>openTaskDetailsFromAll('392'));
    await more.click();
    await action.click();
    await choice.selectOption('التسويق');
    await reason.fill('  تسليم للتوزيع  ');
    await submit.click();
    await dialog.locator('[role=alert]').filter({hasText:'أعد فتحها'}).waitFor();
    assert.ok(await submit.isDisabled());
    assert.equal((await reason.inputValue()).trim(),'تسليم للتوزيع');
    assert.equal(task.department,'المهمات');
    await dialog.locator('[data-r34=close]').click();
    await page.evaluate(()=>openTaskDetailsFromAll('392'));
    await more.click();
    await action.click();
    await choice.selectOption('التسويق');
    await reason.fill('  تسليم للتوزيع  ');
    await submit.click();
    await dialog.locator('[role=alert]').waitFor();
    await submit.click();
    await dialog.waitFor({state:'hidden'});
    await list.locator('.mt54-task-name').first().waitFor();
    assert.equal(sent.length,3);
    assert.equal(sent[1].method,'POST');
    assert.equal(sent[1].path,'/api/r34/tasks/392/admin-transfer');
    assert.ok(sent[1].body.requestId);
    assert.deepEqual(sent[1].body,{department:'التسويق',reason:'تسليم للتوزيع',version:2,requestId:sent[1].body.requestId});
    assert.deepEqual(sent[2],sent[1],'retry must use the same request ID');
    assert.deepEqual(await page.evaluate(()=>{
      const row=state.salesTasks[0];
      return [row.department,row.assigneeId,row.workChat[0].text,'adminTransferDestinations' in row,
        'followUpFromDepartment' in row,'reviewState' in row,MoshApi.taskMatchesBaseline(row)];
    }),['التسويق','','محادثة محفوظة',false,false,false,true]);
    await list.locator('.mt54-task-name').first().click();
    await page.locator('#taskEditDepartment_392').waitFor({state:'attached'});
    assert.ok(await action.isHidden());
    assert.equal(edited.length,1);
    assert.deepEqual(writes,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS: administrative send from Tasks, access, drafts, version checks, retry and refresh');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
