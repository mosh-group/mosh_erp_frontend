// Real workspace and task actions, served by an offline fixture.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup,origin} = require('./manager_distribution.cjs');

(async () => {
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    const page = await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1440,height:960}});
    page.setDefaultTimeout(7500);
    const errors = [], sent = [];
    page.on('pageerror', error => errors.push(error.message));
    const {tasks,writes} = await setup(page, ({state,user}) => {
      Object.assign(user,{username:'mosh_admin',isRoot:true,roleId:'app_programmer',taskScope:'all',
        canOpenTasksSection:true,canTrackCompanyTasks:false});
      const task = {...state.salesTasks[1],id:941,taskNo:'TEST/00941',title:'ريل تجريبي للباقة',department:'المهمات',
        employeeState:'finished',status:'completed',assigneeId:'',assignee:'',assignmentMode:'manager',
        customerPackageId:'test-package',packageItemType:'reel',completedAt:'2026-12-01',completedBy:'الموظف',
        followUpFromDepartment:'التسويق',socialFlow:{stage:'completed',keyAccountId:'m1'}};
      state.salesTasks.splice(0,state.salesTasks.length,task);
    });
    const [task] = tasks;
    await page.route('**/api/tasks?*',route=>route.fulfill({json:{
      success:true,data:tasks,meta:{total:1,lastPage:1,customers:[]}
    }}));
    let mode='completed', checks=0;
    await page.route('**/api/r34/tasks/941/package-reopen-options',route=>{
      checks++;
      if(mode==='completed')return route.fulfill({status:409,json:{success:false,message:'اكتملت الباقة.'}});
      if(mode==='blocked')return route.fulfill({status:409,json:{success:false,message:'ترتبط الباقة بفاتورة أو مسودة.'}});
      return route.fulfill({json:{success:true,data:{id:'941',version:mode==='stale'?2:1,marketingEmployeeId:mode==='owner'?'m1':'',
        teams:{'التسويق':[{id:'m1',name:'موظف التسويق'},{id:'m2',name:'موظفة التسويق'}],
          'التصميم':[{id:'d1',name:'موظف التصميم'}]}}}});
    });
    await page.route('**/api/r34/tasks/941/package-reopen',route=>{
      const body=route.request().postDataJSON();
      sent.push(body);
      if(sent.length===1)return route.fulfill({status:409,json:{success:false,message:'تغيّرت المهمة. حدّث القائمة.'}});
      Object.assign(task,{department:body.department,assignee:'موظفة التسويق',assigneeId:body.employeeId,
        employeeState:'new',assignmentMode:'direct',status:'in_progress',_version:2,
        socialFlow:{stage:'key_account',keyAccountId:body.employeeId,handoffNote:body.reason}});
      for(const field of ['completedAt','completedBy','followUpFromDepartment'])delete task[field];
      return route.fulfill({json:{success:true,data:{id:String(task.id),task}}});
    });
    await page.goto(origin);
    await page.waitForFunction(()=>window.MoshTaskWorkspace08 && !document.getElementById('moshEntry36'));
    await page.evaluate(()=>goApp('tasks'));
    const list=page.locator('#allTasksContainer');
    const firstCheck=page.waitForResponse(res=>res.url().endsWith('/package-reopen-options'));
    await list.locator('.mt54-task-name').first().click();
    const details=list.locator('.mw08-workspace');
    const action=details.getByRole('button',{name:'إعادة فتح للتعديل',exact:true});
    const refresh=()=>page.evaluate(()=>document.dispatchEvent(new Event('mosh:refreshed')));
    assert.equal((await firstCheck).status(),409);
    await page.evaluate(()=>{for(let i=0;i<8;i++)MoshTaskWorkspace08.decorate();});
    assert.equal(await details.locator('.mw08-native-actions button').filter({hasText:'إعادة فتح للتعديل'}).count(),0);
    assert.equal(checks,1);
    mode='contact';
    await refresh();
    await details.locator('.mw08-management summary').click();
    await action.waitFor();
    assert.equal(checks,2);
    const badges=await page.evaluate(()=>{
      const row=state.salesTasks[0],original={...row};
      row.history=[...row.history,{type:'package_task_reopened'}];
      const check=changes=>{
        Object.assign(row,changes);
        MoshTaskWorkspace08.decorate();
        return document.querySelector('#allTasksContainer .mw08-section-head .mt54-package-revision')?.innerText||'';
      };
      const values=[check({}),check({status:'in_progress'}),check({employeeState:'new'}),check({deletedAt:'2026-12-26'})];
      delete row.deletedAt;
      values.push(check(original));
      return values;
    });
    assert.deepEqual(badges,['','','تعديل بعد النشر','','']);
    assert.equal(await details.locator('.mw08-status').innerText(),'منجزة');
    assert.match(await details.locator('.mw08-facts').innerText(),/لا يوجد تكليف حالي/);
    assert.match(await details.innerText(),/احتُسبت ضمن الباقة/);
    assert.doesNotMatch(await details.innerText(),/بانتظار المتابعة|بانتظار التوزيع|إرسالها إلى المهمات للمتابعة/);
    assert.ok(await list.locator('#taskEditDepartment_941').isDisabled());
    // Older items can have finished their department's work without being counted as complete.
    const waiting=await page.evaluate(()=>{
      const row=state.salesTasks[0],flow=row.socialFlow;
      row.status='in_progress';
      delete row.socialFlow;
      MoshTaskWorkspace08.decorate();
      const root=document.querySelector('#allTasksContainer .mw08-workspace');
      const result=[root.querySelector('.mw08-status').innerText,root.querySelector('.mw08-native-actions').innerText];
      row.status='completed';
      row.socialFlow=flow;
      MoshTaskWorkspace08.decorate();
      return result;
    });
    assert.equal(waiting[0],'بانتظار المتابعة');
    assert.match(waiting[1],/إعادة فتح للتعديل/);
    const denied = await page.evaluate(()=>{
      const row=state.salesTasks[0],actor=MoshApi.user;
      return [[actor,'isRoot',false],[actor,'username','other'],[row,'status','invoiced'],[row,'customerPackageId',''],
        [row,'parentTaskId','other'],[row,'sharedDistributionRoot',true],[row,'department','النشر']].map(([obj,key,value])=>{
        const old=obj[key];
        obj[key]=value;
        MoshTaskWorkspace08.decorate();
        const visible=[...document.querySelectorAll('.mw08-native-actions button')].some(b=>b.textContent.includes('إعادة فتح للتعديل')&&!b.hidden);
        if(old===undefined)delete obj[key];else obj[key]=old;
        MoshTaskWorkspace08.decorate();
        return visible;
      });
    });
    assert.equal(denied.some(Boolean),false);
    const dialog=page.locator('#packageReopenDialog[open]'),submit=dialog.locator('[type=submit]');
    const dept=dialog.locator('[name=department]'),recipient=dialog.locator('[name=employeeId]');
    const contact=dialog.locator('[name=marketingEmployeeId]'),reason=dialog.locator('textarea');
    const close=()=>dialog.locator('[data-r34=close]').click();
    for (const [test,message] of [['blocked','فاتورة'],['stale','تغيّرت المهمة']]) {
      await action.waitFor();
      mode=test;
      await action.click();
      const alert=dialog.locator('[role=alert]');
      await alert.waitFor();
      assert.match(await alert.innerText(),new RegExp(message));
      assert.ok(await submit.isDisabled());
      await close();
      mode='contact';
      await refresh();
    }
    mode='contact';
    await action.click();
    await dept.selectOption('التصميم');
    await recipient.selectOption('d1');
    await reason.fill('تعديل المقدمة');
    assert.ok(await contact.isVisible());
    assert.ok(await submit.isDisabled());
    await contact.selectOption('m1');
    await submit.click();
    await dialog.locator('[role=alert]').filter({hasText:'حدّث القائمة'}).waitFor();
    assert.ok(await submit.isDisabled());
    assert.equal(sent[0].marketingEmployeeId,'m1');
    assert.equal(task.status,'completed');
    await close();
    mode='owner';
    await refresh();
    await action.click();
    await dept.selectOption('التصميم');
    await recipient.selectOption('d1');
    assert.ok(await contact.isHidden());
    assert.match(await dialog.locator('[data-current-contact]').innerText(),/موظف التسويق/);
    await dept.selectOption('التسويق');
    assert.ok(await dialog.locator('[data-current-contact]').isHidden());
    assert.equal(await recipient.inputValue(),'');
    await recipient.selectOption('m2');
    await reason.fill('  \u200b  ');
    assert.ok(await submit.isDisabled());
    await reason.fill('  تعديل المقدمة  ');
    await submit.click();
    await dialog.waitFor({state:'hidden'});
    await page.waitForFunction(()=>state.salesTasks[0].assigneeId==='m2');
    assert.equal(sent.length,2);
    const {requestId,...payload}=sent[1];
    assert.ok(requestId);
    assert.deepEqual(payload,{department:'التسويق',employeeId:'m2',reason:'تعديل المقدمة',version:1});
    assert.equal(await page.evaluate(()=>!!state.salesTasks[0].completedAt),false);
    assert.deepEqual(writes,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS package reopen actions, permissions, invoice and stale errors, contact fallback, reason and selected employee');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
