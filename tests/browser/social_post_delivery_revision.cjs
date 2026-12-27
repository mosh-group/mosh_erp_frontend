// End-to-end UI against an offline fixture after direct production delivery.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { setup, origin } = require('./manager_distribution.cjs');

function prepare({user,state}) {
  Object.assign(user,{employeeId:'C',name:'موظف التسويق',department:'التسويق',
    canReceiveSocialTasks:true,canExecuteMarketingAssignment:true});
  user.moduleOverrides.marketing=user.moduleOverrides.design;
  state.departmentManagers['التسويق']='M';
  const template=state.salesTasks.find(t=>t.id==='queue');
  state.salesTasks.length=0;
  for (const id of ['direct','team','redistribute','legacy']) {
    const deliveredProduction={productionDepartment:'التصميم',directProduction:true,
      ...(id==='direct'?{producerId:'D'}:{productionIds:['D','E']})};
    state.salesTasks.push({...template,id,title:'طلب تصميم '+id,taskNo:id,department:'التسويق',
      employeeState:'new',assigneeId:'C',assignee:user.name,assignmentMode:'direct',
      socialFlow:{stage:'key_account',keyAccountId:'C',keyAccountIds:['C'],
        ...(id==='legacy'?{}:{deliveredProduction})}});
  }
  state.salesTasks.push({...template,id:'pkg',title:'تصميم للباقة',taskNo:'pkg',department:'التسويق',
    employeeState:'new',assigneeId:'C',assignee:user.name,assignmentMode:'direct',
    customerPackageId:'P',packageItemType:'reel',
    socialFlow:{stage:'key_account',keyAccountId:'C',keyAccountIds:['C'],
      deliveredProduction:{productionDepartment:'التصميم',producerId:'D'}}});
  for (const id of ['earlier','department']) {
    state.salesTasks.push({...template,id,title:'استكمال البيانات '+id,taskNo:id,department:'التسويق',
      employeeState:'new',assigneeId:'C',assignee:user.name,assignmentMode:'direct',
      socialFlow:{stage:'key_account',keyAccountId:'C',keyAccountIds:['C'],returnedForInfo:true,
        needsExecution:true,handoffNote:'ما القياس؟'}});
  }
}

(async () => {
  const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1480,height:900}});
    const errors=[],sent=[];
    page.setDefaultTimeout(7000);
    page.on('pageerror',e=>errors.push(e.message));
    const {tasks,writes}=await setup(page,prepare);
    await page.route('**/api/r34/social-subtasks/*',async route=>{
      const req=route.request(), id=new URL(req.url()).pathname.split('/').at(-1);
      const ok=data=>route.fulfill({json:{success:true,data}});
      if(req.method()==='GET' && id==='pkg')return ok({id,version:1,stage:'key_account',packageTask:true,
        actions:['revise','route'],productionDepartment:'التصميم',producerName:'المصمم',
        departments:[{name:'التصوير',manager:{name:'مدير التصوير'}}]});
      if (req.method()==='GET' && ['earlier','department'].includes(id))
        return ok({id,version:1,stage:'key_account',actions:['route'],transferEmployees:[
          {id:'D',name:'أحمد',department:'التصميم'},{id:'A',name:'أحمد',department:'المونتاج'}],
          departments:[{name:'التصميم',manager:{name:'وليد'}},{name:'المونتاج',manager:{name:'مدير المونتاج'}}]});
      if (req.method()==='GET') return ok({id,stage:'key_account',version:1,productionDepartment:'التصميم',
        actions:['route','review','revise'],producerName:'موظف التصميم',requesterName:'موظف التسويق',
        departments:[{name:'المونتاج',manager:{name:'مدير المونتاج'}}],
        ...(id==='team'?{revisionEmployees:[{id:'D',name:'موظف التصميم'}]}:{}),
        ...(id==='redistribute'?{reassignRevision:true}:{})});
      assert.equal(req.method(),'POST');
      sent.push({id,...req.postDataJSON()});
      tasks.splice(tasks.findIndex(t=>t.id===id),1);
      return ok({id,task:null});
    });
    const dialog=page.locator('#moshSocialHandoff[open]');
    const note=dialog.locator('textarea[name="note"]');
    const submit=dialog.locator('button[type="submit"]');
    const fields=dialog.locator('[data-social-fields]');
    const revise=dialog.locator('[data-social-command="revise"]');
    for (const id of ['direct','team','redistribute','legacy']) {
      await page.goto(origin);
      await page.waitForFunction(()=>window.MoshTaskWorkspace08 && !document.getElementById('moshEntry36'));
      await page.evaluate(id=>window.MoshEmployeeTaskOverlay47.open(id),id);
      const details=page.locator('#emp47TaskStage');
      const shortcut=details.locator('[data-workflow-action="revise"]');
      const main=details.locator('[data-workflow-action="social"]');
      assert.match(await main.innerText(),/تحويل أو طلب اعتماد/);
      const before=sent.length;
      if (id==='legacy') {
        assert.equal(await shortcut.count(),0);
        await main.click();
        await revise.click();
      } else await shortcut.click();
      assert.equal(await revise.getAttribute('aria-pressed'),'true');
      assert.equal(await note.evaluate(el=>el.required),true);
      if (id==='team') {
        assert.equal(await submit.isDisabled(),true);
        assert.equal(await fields.locator('input[name="employeeIds"]').count(),1);
        await fields.locator('input[value="D"]').check();
      } else if (id==='redistribute') {
        assert.match(await submit.innerText(),/مدير القسم/);
        assert.match(await fields.innerText(),/إعادة التوزيع/);
        assert.doesNotMatch(await dialog.innerText(),/موظف التصميم/);
      } else assert.match(await fields.innerText(),/مباشرة إلى.*موظف التصميم/);
      assert.equal(await submit.isEnabled(),true);
      await note.fill('   ');
      await submit.click();
      assert.equal(await note.evaluate(el=>el.checkValidity()),false);
      await note.fill('  عدّل القياس  ');
      if (id==='legacy') {
        await dialog.locator('[data-social-command="review"]').click();
        assert.equal(await note.inputValue(),'');
        assert.match(await fields.innerText(),/مدير التسويق/);
      }
      assert.equal(sent.length,before);
      await submit.click();
      await dialog.waitFor({state:'hidden'});
      assert.equal(sent.length,before+1);
      const {requestId,...body}=sent.at(-1);
      assert.ok(requestId);
      assert.deepEqual(body,id==='legacy'?{id,version:1,command:'review'}:
        {id,version:1,command:'revise',note:'عدّل القياس',...(id==='team'?{employeeIds:['D']}:{})});
    }
    for (const id of ['earlier','department']) {
      await page.goto(origin);
      await page.waitForFunction(()=>window.MoshTaskWorkspace08 && !document.getElementById('moshEntry36'));
      await page.evaluate(id=>window.MoshEmployeeTaskOverlay47.open(id),id);
      const details=page.locator('#emp47TaskStage');
      const main=details.locator('[data-workflow-action="social"]');
      assert.equal((await main.innerText()).trim(),'تحويل المهمة');
      assert.equal(await details.locator('[data-workflow-action="revise"]').count(),0);
      await main.click();
      assert.equal(await dialog.locator('[data-social-command="review"]').count(),0);
      const choice=fields.locator('select[name="department"]');
      await choice.selectOption({label:'أحمد — التصميم'});
      assert.match(await fields.innerText(),/إرسال مباشر إلى/);
      if (id==='department') {
        await choice.selectOption('التصميم');
        assert.match(await fields.innerText(),/وليد/);
      }
      await submit.click();
      await dialog.waitFor({state:'hidden'});
      const {requestId,...body}=sent.at(-1);
      assert.ok(requestId);
      assert.deepEqual(body,{id,version:1,command:'route',department:'التصميم',...(id==='earlier'?{employeeId:'D'}:{})});
    }
    await page.goto(origin);
    await page.waitForFunction(()=>window.MoshTaskWorkspace08 && !document.getElementById('moshEntry36'));
    await page.evaluate(()=>window.MoshEmployeeTaskOverlay47.open('pkg'));
    await page.locator('#emp47TaskStage [data-workflow-action="social"]').click();
    await dialog.locator('[data-social-command="route"]').click();
    await dialog.locator('select[name="department"]').selectOption('التصوير');
    assert.equal(await dialog.locator('[data-social-command="accept"]').count(),0);
    assert.doesNotMatch(await dialog.innerText(),/قبول العمل|الاعتماد النهائي/);
    await submit.click();
    await dialog.waitFor({state:'hidden'});
    const {requestId,...transfer}=sent.at(-1);
    assert.ok(requestId);
    assert.deepEqual(transfer,{id:'pkg',version:1,command:'route',department:'التصوير'});
    assert.deepEqual(writes,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS: direct and team revision after direct delivery, reassignment fallback and legacy Marketing approval');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
