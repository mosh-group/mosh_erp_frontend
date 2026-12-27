// Department review inbox and task header, using the full app with offline API data.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup,origin} = require('./manager_distribution.cjs');

function prepare({state,user}) {
  user.department='التسويق';
  user.moduleOverrides.marketing=user.moduleOverrides.design;
  state.staffProfiles[0].department=user.department;
  state.departmentManagers[user.department]=user.employeeId;
  const base={...state.salesTasks[1],department:user.department,employeeState:'submitted',
    assigneeId:'C',assignee:'موظف التسويق',assignmentMode:'manager_assigned',reviewManager:user.name};
  const rows=['posted','private','finish','stale','other'].map((id,index)=>({...base,id,
    title:'مهمة اختبار '+id,taskNo:'TASK/'+(500+index),...(id==='other'?{}:{canApproveForPublishing:true})}));
  rows[0].marketingApprovalIntent='publish';
  rows[2].marketingApprovalIntent='finish';
  state.salesTasks.splice(0,state.salesTasks.length,...rows);
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  const errors=[],sent=[],closed=[];
  try {
    const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1480,height:960}});
    page.setDefaultTimeout(6200);
    page.on('pageerror',e=>errors.push(e.message));
    const {tasks,writes}=await setup(page,prepare);
    await page.route('**/api/r34/tasks/*/approve-publishing',route=>{
      const req=route.request(),id=new URL(req.url()).pathname.split('/').at(-2);
      sent.push({id,method:req.method(),body:req.postDataJSON()});
      if(id==='stale')return route.fulfill({status:409,json:{success:false,message:'تغيّرت المهمة.'}});
      if(sent.length===1)return route.fulfill({status:503,json:{success:false,message:'تعذّر تأكيد الإرسال.'}});
      const t=tasks.find(row=>row.id===id);
      Object.assign(t,{department:'النشر',employeeState:'new',assigneeId:'',assignee:'',assignmentMode:'manager',_version:2});
      delete t.canApproveForPublishing;
      if(id==='private')tasks.splice(tasks.indexOf(t),1);
      return route.fulfill({json:{success:true,data:{id,task:id==='private'?null:t}}});
    });
    await page.route('**/api/tasks/finish',route=>{
      const task=tasks.find(row=>row.id==='finish');
      if(route.request().method()==='PATCH'){
        closed.push(route.request().postDataJSON());
        tasks.splice(tasks.indexOf(task),1);
        return route.fulfill({json:{success:true,data:{id:'finish',outcome:'follow_up',pricingStatus:'pending'}}});
      }
      return route.fulfill({json:{success:true,data:task}});
    });
    await page.goto(origin);
    await page.waitForFunction(()=>window.MoshTaskWorkspace08&&!document.getElementById('moshEntry36'));
    await page.locator('#appSidebar [href="?section=marketing"]').click();
    const dialog=page.locator('#marketingPublishingDecision[open]');
    const publish=dialog.locator('[data-publish]');
    const finish=dialog.locator('[data-finish]');
    const header=page.locator('#marketingTaskWorkspace .mw08-workflow-actions');
    const label='اعتماد وإرسال للنشر';
    const openInbox=async id=>{
      await page.evaluate(()=>MoshManagerApprovals28.open('marketing'));
      const card=page.locator('#mgr28Modal .mgr28-task-review-item').filter({hasText:'مهمة اختبار '+id});
      await card.waitFor();
      return card;
    };
    const details=async (id,action='تحديد قرار النشر')=>{
      const row=await openInbox(id);
      await row.getByText('مراجعة تفاصيل المهمة').click();
      await header.getByText(action).click();
      await dialog.waitFor();
    };
    const employeeDialog=page.locator('#marketingSubmitIntent[open]');
    for(const choice of ['cancel','finish']){
      const selected=page.evaluate(async()=>{
        const row={...state.salesTasks.find(t=>t.id==='private'),employeeState:'working'};
        const getChoice=await MoshTaskInbox49.chooseMarketingIntent(row);
        return getChoice?getChoice(row):'cancel';
      });
      await employeeDialog.waitFor();
      await employeeDialog.locator(choice==='cancel'?'[data-r34=close]':'[data-intent="'+choice+'"]').click();
      assert.equal(await selected,choice);
    }
    let card=await openInbox('posted');
    const modal=page.locator('#mgr28Modal'), visible=modal.locator('.mgr28-task-review-item:visible');
    assert.equal(await visible.count(),5);
    await modal.locator('[data-intent-filter=finish]').click();
    assert.equal(await visible.count(),1);
    assert.match(await visible.innerText(),/بانتظار اعتماد الإنجاز/);
    assert.match(await visible.innerText(),/اعتماد وإنهاء المهمة/);
    assert.ok(await visible.getByText(label).isHidden());
    await visible.getByText('تغيير قرار النشر').click();
    await publish.waitFor();
    assert.equal(await page.evaluate(()=>state.customers.find(c=>c.id==='client')?.marketingProfile),undefined,
      'Manager review must work without creating a marketing profile for a new client');
    assert.ok(await finish.isHidden());
    await dialog.locator('[data-switch-decision]').click();
    assert.ok(await finish.isVisible());
    assert.ok(await publish.isHidden());
    await dialog.locator('[data-r34=close]').click();
    card=await openInbox('posted');
    await modal.locator('[data-intent-filter=publish]').click();
    assert.equal(await visible.count(),1);
    assert.match(await visible.innerText(),/بانتظار اعتماد النشر/);
    await modal.locator('[data-intent-filter=all]').click();
    assert.equal(await visible.count(),5);
    await page.setViewportSize({width:390,height:844});
    assert.ok(await modal.locator('main').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'the filters and decisions fit a phone screen');
    await page.setViewportSize({width:1480,height:960});
    assert.equal(sent.length+closed.length+writes.length,0);
    assert.ok(await card.getByText('إعادة للتعديل').isVisible());
    assert.ok(await card.getByText('اعتماد وإرسال للمتابعة').isHidden());
    await card.getByText('تحويل لقسم آخر').click();
    await page.locator('#managerTransferDept_posted').waitFor();
    assert.deepEqual(writes,[]);
    card=await openInbox('posted');
    await card.getByText(label).click();
    await dialog.waitFor();
    assert.match(await dialog.innerText(),/TASK\/500/);
    assert.ok(await finish.isHidden());
    assert.ok(await publish.isVisible());
    assert.deepEqual(sent,[]);
    assert.deepEqual(writes,[]);
    await dialog.locator('[data-r34=close]').click();
    assert.ok(await header.getByText('إعادة للتعديل').isVisible());
    await header.getByText(label).click();
    await publish.click();
    await dialog.locator('[role=alert]').waitFor();
    assert.ok(await finish.isDisabled(),'do not allow a lost response to trigger a competing completion');
    assert.ok(await dialog.locator('[data-switch-decision]').isDisabled());
    await publish.click();
    await dialog.waitFor({state:'hidden'});
    assert.equal(sent[0].id,'posted');
    assert.equal(sent[0].method,'POST');
    assert.ok(sent[0].body.requestId);
    assert.deepEqual(sent[0].body,{version:1,requestId:sent[0].body.requestId});
    assert.deepEqual(sent[1],sent[0]);
    assert.deepEqual(await page.evaluate(()=>{
      const t=state.salesTasks.find(t=>t.id==='posted');
      return [t.department,t.status,t.employeeState,t.assigneeId,t.workChat[0].text,'canApproveForPublishing' in t];
    }),['النشر','in_progress','new','','محادثة محفوظة',false]);
    await details('private');
    assert.ok(await finish.getByText('إنهاء دون نشر').isVisible(),'legacy submissions keep both choices');
    await publish.click();
    await dialog.waitFor({state:'hidden'});
    assert.equal(await page.evaluate(()=>state.salesTasks.some(t=>t.id==='private')),false);
    await details('stale');
    await publish.click();
    await dialog.locator('[role=alert]').waitFor();
    assert.ok(await finish.isDisabled());
    assert.ok(await publish.isDisabled());
    await dialog.locator('[data-r34=close]').click();
    assert.equal(sent.length,4);
    assert.equal(await page.evaluate(()=>saveTaskCompletion(state.salesTasks.find(t=>t.id==='finish'))),false);
    assert.deepEqual(closed,[],'the old generic finish cannot silently complete an eligible task');
    await details('finish','اعتماد وإنهاء المهمة');
    assert.ok(await publish.isHidden());
    await finish.click();
    await dialog.waitFor({state:'hidden'});
    assert.equal(closed.length,1);
    assert.equal(await page.evaluate(()=>state.salesTasks.some(t=>t.id==='finish')),false);
    assert.match(await page.locator('#r19Toast').textContent(),/للمدير التنفيذي لاعتماد السعر/);
    assert.equal(sent.length,4);
    card=await openInbox('other');
    assert.ok(await card.getByText(label).isHidden());
    assert.ok(await card.getByText('اعتماد وإرسال للتسعير').isVisible());
    assert.deepEqual(writes,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS: marketing approvals, publishing handoff, retry, stale/invisible rows and explicit finish');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
