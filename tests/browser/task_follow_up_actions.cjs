// Full UI, with synthetic fixtures and no connection to any server or employee account.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { setup, origin } = require('./manager_distribution.cjs');

// Exercise every department's real navigation, including modules with their own dashboard.
const boards = {
  it:'تكنولوجيا المعلومات', admin:'الإدارة', hr:'الموارد البشرية', sales:'المبيعات',
  marketing:'التسويق', social:'النشر', design:'التصميم', photo:'التصوير', editing:'المونتاج',
  promotion:'الترويج', logistics:'اللوجستيات', purchases:'المشتريات', accounting:'المحاسبة',
  platform:'MOSH MEDIA', warehouses:'المستودعات العامة'
};

async function checkAllBoards(browser,errors) {
  const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1480,height:900}});
  page.setDefaultTimeout(7000);
  page.on('pageerror',e=>errors.push(e.message));
  await setup(page,({state,user})=>{
    const row=state.salesTasks.find(t=>t.id==='queue');
    // Access to inventory is independently required for the warehouses sidebar link.
    user.department=state.staffProfiles.find(p=>p.id===user.employeeId).department=boards.logistics;
    state.salesTasks.length=0;
    for (const [key,department] of Object.entries(boards)) {
      user.moduleOverrides[key]=user.moduleOverrides.design;
      state.departmentManagers[department]=user.employeeId;
      const senderDepartment=key==='marketing'?boards.sales:boards.marketing;
      state.salesTasks.push({...row,department,id:key,title:department,taskNo:key,
        followUp:{senderId:'C',senderName:'موظف الاختبار',senderDepartment,productionDepartment:department,stage:'routed'},
        followUpActions:['return_sender','reroute'],followUpDestinations:[senderDepartment]});
      // Social publishing requires approval, never a department redirect.
      if (key!=='social') state.salesTasks.push({...row,department,id:key+'-social',title:'طلب تنفيذ '+department,
        assigneeId:user.employeeId,assignee:user.name,taskNo:key+'-social',
        socialFlow:{stage:key==='marketing'?'distribution':'production_assignment',keyAccountId:'C',
          keyAccountIds:['C'],senderId:'D',senderDepartment}});
    }
  });
  await page.goto(origin);
  await page.waitForFunction(()=>window.MoshTaskWorkspace08 && !document.getElementById('moshEntry36'));
  for (const key of Object.keys(boards)) {
    await page.locator('#appSidebar [href="?section='+key+'"]:visible').first().click();
    const app=page.locator('#'+key+'App');
    await app.waitFor();
    const entry=app.locator('[data-action="assignment"]:visible,[data-department-assignment-entry]:visible').first();
    if (await entry.count()) await entry.click();
    else {
      // Some custom dashboards require unrelated data before mounting their own toolbar.
      await page.evaluate(key=>key==='admin' ? window.MoshAdministration24.openTasks('assign')
        : window.MoshDepartmentDashboard.openAssignment(key),key);
    }
    // The dashboard now has the same actions while the dedicated table is loading.
    const sender=app.locator('tr [data-follow-task="'+key+'"][data-follow-command="return_sender"]:visible');
    await sender.waitFor();
    const row=sender.locator('xpath=ancestor::tr[1]');
    assert.equal(await row.locator('[data-follow-command="reroute"]:visible').count(),1, key);
    assert.equal(await row.locator('button[onclick*="assignProductiveTaskFromBoard"]:visible').count(),1,key);
    if (key!=='social') {
      const actions=app.locator('[data-social-open="'+key+'-social"]:visible');
      assert.deepEqual(await actions.evaluateAll(nodes=>nodes.map(n=>n.dataset.socialInitialCommand||'assign')),
        ['assign','return_for_info','reroute'],key);
    }
  }
  await page.close();
}

function prepare({state, user}) {
  const row = state.salesTasks.find(t => t.id === 'queue');
  const routed = {senderId:'C',senderName:'مرسل الاختبار',senderDepartment:'التسويق',
    productionDepartment:'التصميم',workerName:'مصمم الاختبار',workerId:'D',stage:'routed'};
  row.followUp = routed;
  row.followUpActions = ['return_sender','reroute'];
  row.followUpDestinations = ['المونتاج','التصوير'];
  const incoming = state.salesTasks.find(t => t.id === 'incoming');
  incoming.followUpActions = ['reroute'];
  incoming.followUpDestinations = ['التصميم','النشر'];
  // A stale requester roster must not show on the unassigned manager queue.
  incoming.followUpEmployees = [{id:'D',name:'مصمم',department:'التصميم'}];
  Object.assign(state.salesTasks.find(t => t.id === 'single'), {
    followUp:{...routed, productionDepartment:'المونتاج'},
    followUpActions:['return_sender','reroute'], followUpDestinations:['التصميم','النشر']
  });
  state.departmentManagers['التصوير'] = user.employeeId;
  state.departmentManagers['التسويق'] = user.employeeId;
  user.moduleOverrides.marketing = user.moduleOverrides.design;
  user.moduleOverrides.photo = user.moduleOverrides.design;
  state.salesTasks.push({...row,id:'photo',title:'تصوير',taskNo:'photo',
    department:'التصوير',followUp:{...routed,productionDepartment:'التصوير'},followUpDestinations:['التصميم']});
  for (const [id,stage,actions] of [
    ['work','routed',['request_review']], ['delivery','final',['deliver','request_changes']],
    ['submitted','routed',['request_review']],
    ['info','routed',['request_review','request_info']], ['direct','returned',['reroute']],
    ...['manager_publish','manager_finish'].map(id=>[id,'delivered',['reroute','manager_publish','manager_finish']]),
    ['after-delivery','delivered',['reroute','request_changes']],
    ['revisit','review',['request_changes','supplement','approve_review']],['return','returned',['reroute']]
  ]) {
    state.salesTasks.push({...row,id,title:id,taskNo:id,employeeState:id==='work'?'working':id==='submitted'?'submitted':'new',
      assigneeId:user.employeeId,assignee:user.name,assignmentMode:'follow_up',
      ...(id.startsWith('manager_')?{department:'التسويق',followUpEmployees:[{id:'P',name:'تقى',department:'التسويق'},{id:'D',name:'أحمد',department:'التصميم'}]}:{}),
      ...(id==='direct'?{followUpEmployees:[{id:'P',name:'أحمد',department:'التصوير'},{id:'E',name:'أحمد',department:'المونتاج'}]}:{}),
      followUp:{...routed,stage,requiresReview:stage==='routed',actorName:'اسم <اختبار>',note:'القياس <b>كبير</b>',
        ...(id.startsWith('manager_')?{department:'التسويق',followUpEmployees:[{id:'P',name:'تقى',department:'التسويق'},{id:'D',name:'أحمد',department:'التصميم'}]}:{}),
      ...(id==='direct'?{returnedForInfo:true,needsExecution:true,requiresReview:true}:{}),
        ...(stage==='delivered'?{senderId:user.employeeId,senderName:user.name,senderDepartment:id.startsWith('manager_')?'التسويق':'التصميم',productionDepartment:'المونتاج'}:{})},
      followUpActions:actions,followUpDestinations:['المونتاج','التصوير']});
  }
  state.followUpWaiting = [{id:'out',title:'خارج القسم للمراجعة',assigneeId:'D',assignee:'مصمم الاختبار',
    department:'التصميم',followUpWaiting:true,departmentOnly:true,followUp:{...routed,stage:'review'}}];
}

(async () => {
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  const errors=[];
  try {
    const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1480,height:900}});
    page.setDefaultTimeout(7000);
    page.on('pageerror',e=>errors.push(e.message));
    const {tasks,writes}=await setup(page,prepare);
    const sent=[];
    await page.route('**/api/r34/tasks/*/follow-up', async route=>{
      const req=route.request(), body=req.postDataJSON();
      const id=decodeURIComponent(new URL(req.url()).pathname.split('/').at(-2));
      sent.push({id,body,method:req.method()});
      if (sent.length===1) return route.fulfill({status:409,json:{success:false,message:'يرجى التأكد من المستلم'}});
      const index=tasks.findIndex(t=>t.id===id);
      if (index>=0) tasks.splice(index,1);
      return route.fulfill({json:{success:true,data:{id,task:null,...(body.command==='request_review'?{stage:'delivered'}:{})}}});
    });
    await page.goto(origin);
    await page.waitForFunction(()=>window.MoshTaskWorkspace08 && !document.getElementById('moshEntry36'));
    const dialog=page.locator('#taskFollowUpDialog[open]');
    const send=dialog.locator('button[type="submit"]');
    const submit=async (id,command,version=1)=>{
      const before=sent.length;
      await send.click();
      await dialog.waitFor({state:'hidden'});
      assert.equal(sent.length,before+1);
      const last=sent.at(-1);
      assert.equal(last.method,'POST');
      assert.equal(last.id,id);
      assert.equal(last.body.version,version);
      assert.equal(last.body.command,command);
      assert.ok(last.body.requestId);
      assert.equal('assigneeId' in last.body,false);
    };
    await page.locator('#appSidebar [href="?section=design"]').click();
    await page.locator('#designApp [data-action="assignment"]:visible').first().click();
    const board=await page.evaluate(()=>{
      const manager=MoshApi.user;
      const team=productiveManagerList('التصميم',manager,false).tasks.find(t=>t.id==='out');
      const mine=productiveManagerList('التصميم',manager,true).tasks;
      return [team?.followUpWaiting,team&&productiveTaskStateLabel(team),mine.some(t=>t.id==='out')];
    });
    assert.deepEqual(board,[true,'تم التسليم إلى مرسل الاختبار',false]);
    const queue=page.locator('#designApp [data-follow-task="queue"][data-follow-command="return_sender"]:visible');
    await queue.waitFor();
    assert.equal(await page.locator('#designApp [data-follow-task="queue"][data-follow-command="reroute"]:visible').count(),1);
    assert.equal(await page.locator('#designApp [data-follow-task="forwarded"]').count(),0,'Unapproved actions must stay hidden');
    await queue.click();
    assert.match(await dialog.innerText(),/مرسل الاختبار/);
    await dialog.locator('textarea').fill('هذا ريل للمونتاج');
    await send.click();
    await dialog.locator('[role="alert"]').waitFor();
    assert.equal(await dialog.locator('textarea').inputValue(),'هذا ريل للمونتاج');
    await submit('queue','return_sender');
    await queue.waitFor({state:'hidden'});
    assert.equal(sent.at(-1).body.note,'هذا ريل للمونتاج');

    // The same controls are shared by departments, including a legacy manager assignment.
    for(const [app,id] of [['photo','photo'],['editing','single']]){
      await page.locator('#appSidebar [href="?section='+app+'"]').click();
      await page.locator('#'+app+'App [data-action="assignment"]:visible').first().click();
      const row=page.locator('#'+app+'Assign_'+id).locator('xpath=ancestor::tr[1]');
      await row.locator('[data-follow-command="return_sender"]').waitFor();
      await row.locator('[data-follow-command="reroute"]').click();
      await dialog.locator('[data-follow-cancel]').click();
      assert.equal(await row.locator('button[onclick*="assignProductiveTaskFromBoard"]:visible').count(),1);
    }
    const incoming=page.locator('#editingApp [data-follow-task="incoming"]');
    assert.equal(await incoming.count(),1);
    assert.equal(await incoming.getAttribute('data-follow-command'),'reroute','Unknown sender cannot receive a return');
    await incoming.locator('xpath=ancestor::tr[1]').locator('button.mt54-task-name').click();
    const workspace=page.locator('#editingApp .mw08-workspace[data-task-id="incoming"]');
    const reroute=workspace.locator('[data-follow-command="reroute"]');
    await reroute.waitFor();
    assert.equal(await workspace.locator('[id^="managerTransferDept_"]').count(),0,'No competing legacy transfer');
    await page.evaluate(()=>{
      const row=state.salesTasks.find(t=>t.id==='incoming');
      row._version=2;
      window.MoshTaskWorkspace08.schedule();
    });
    await workspace.locator('[data-follow-command="reroute"][data-follow-version="2"]').waitFor();
    await reroute.click();
    assert.deepEqual(await dialog.locator('select[name=department] option').evaluateAll(nodes=>nodes.map(n=>n.value)),
      ['', 'التصميم','النشر']);
    await dialog.locator('select[name=department]').selectOption('النشر');
    await dialog.locator('textarea').fill('الملف جاهز للنشر');
    await submit('incoming','reroute',2);
    assert.equal(sent.at(-1).body.department,'النشر');
    assert.equal(sent.at(-1).body.note,'الملف جاهز للنشر');
    assert.deepEqual(writes,[],'Handoffs never send ordinary edits or assign a worker');
    for (const [id,cmd] of [['revisit','request_changes'],['delivery','deliver'],['return','reroute'],
        ['info','request_info'],['direct','reroute'],
        ['after-delivery','request_changes'],['work','request_review'],['submitted','request_review']]) {
      await page.goto(origin);
      await page.waitForFunction(()=>window.MoshTaskWorkspace08 && !document.getElementById('moshEntry36'));
      await page.evaluate(id=>window.MoshEmployeeTaskOverlay47.open(id),id);
      const panel=page.locator('#emp47TaskStage .task-follow-panel');
      await panel.waitFor();
      // A stale server action list must not restore the obsolete acceptance button.
      assert.equal(await panel.locator('[data-follow-command="approve_review"]').count(),0);
      if(id==='revisit'){
        await panel.locator('[data-follow-command="supplement"]').click();
        assert.match(await dialog.innerText(),/ترجع لك المهمة للمتابعة/);
        assert.doesNotMatch(await dialog.innerText(),/اعتماد مدير القسم/);
        assert.equal(await dialog.locator('textarea').evaluate(n=>n.required),true);
        await dialog.locator('select[name="department"]').selectOption('التصوير');
        await dialog.locator('[data-follow-cancel]').click();
      }
      if(id==='revisit'||id==='delivery') {
        assert.equal(await panel.locator('.task-follow-note b').count(),0);
        assert.match(await panel.innerText(),/<b>كبير<\/b>/);
        assert.equal(await page.locator('#emp47TaskStage [data-workflow-action]:visible').count(),0);
        await panel.locator('[data-follow-command="request_changes"]').click();
        assert.match(await dialog.innerText(),/مصمم الاختبار/);
        if (id==='delivery') assert.match(await dialog.innerText(),/طالب التنفيذ/);
        await dialog.locator('[data-follow-cancel]').click();
      }
      if (cmd==='request_review') {
        const invalid=page.locator('#emp47TaskStage [data-workflow-action="finish"],#emp47TaskStage [data-workflow-action="approve"],#emp47TaskStage [data-manager-review-transfer]');
        assert.equal(await invalid.count(),0);
        const blocked=await page.evaluate(async id => [
          await MoshWorkdesk50.perform('finish',id),await MoshTaskInbox49.perform('submit',id),
          await managerFinishAndInvoice(id,'designTaskWorkspace','التصميم')
        ],id);
        assert.deepEqual(blocked,[false,false,false]);
      }
      await panel.locator('[data-follow-command="'+cmd+'"]').click();
      if (id==='after-delivery') {
        assert.equal(await panel.locator('[data-follow-command="reroute"]').count(),1);
        assert.match(await dialog.innerText(),/طلب تعديل من القسم المنفّذ/);
        assert.match(await dialog.innerText(),/المنفّذ السابق.*مصمم الاختبار/);
        assert.match(await dialog.innerText(),/مدير القسم لإعادة توزيعها/);
        assert.equal(await dialog.locator('select').count(),0);
        await dialog.locator('textarea').fill('  يرجى تعديل القياس بعد التسليم  ');
      }
      if (cmd==='request_review') assert.match(await dialog.innerText(),/تسليم لطالب التنفيذ/);
      if (id==='revisit') await dialog.locator('textarea').fill('عدّل القياس');
      if (['request_review','request_changes'].includes(cmd)) {
        assert.doesNotMatch(await dialog.innerText(),/قبول العمل|الاعتماد النهائي|اعتمادك النهائي/);
      }
      if (cmd==='request_info') {
        assert.match(await dialog.innerText(),/مرسل الاختبار/);
        const note=dialog.locator('textarea');
        assert.equal(await note.getAttribute('maxlength'),'1000');
        await note.fill(' \u200b ');
        assert.equal(await note.evaluate(el=>el.checkValidity()),false);
        await note.fill('  ما القياس؟  ');
      }
      if(id==='direct') {
        assert.match(await panel.innerText(),/تحويل المهمة/);
        assert.equal(await page.locator('#emp47TaskStage [data-workflow-action="finish"]').count(),0);
        assert.deepEqual(await dialog.locator('select optgroup').evaluateAll(groups=>groups.map(group=>Array.from(group.children,o=>o.text))),
          [['أحمد — التصوير','أحمد — المونتاج'],['المونتاج','التصوير']]);
        await dialog.locator('select').selectOption({label:'أحمد — التصوير'});
      } else if(cmd==='reroute') await dialog.locator('select').selectOption('المونتاج');
      await submit(id,cmd);
      if (cmd==='request_info') {
        const {requestId,...body}=sent.at(-1).body;
        assert.deepEqual(body,{command:cmd,version:1,note:'ما القياس؟'});
      }
      if(cmd==='reroute') {
        assert.equal(sent.at(-1).body.department,id==='direct'?'التصوير':'المونتاج');
        assert.equal(sent.at(-1).body.employeeId,id==='direct'?'P':undefined);
      }
      if (id==='after-delivery') {
        const {requestId,...body}=sent.at(-1).body;
        assert.deepEqual(body,{command:'request_changes',version:1,note:'يرجى تعديل القياس بعد التسليم'});
      }
    }
    const approvals=[];
    await page.route('**/api/r34/tasks/manager_publish/approve-publishing',route=>{
      approvals.push(route.request().postDataJSON());
      return route.fulfill({json:{success:true,data:{id:'manager_publish',task:null}}});
    });
    for(const id of ['manager_finish','manager_publish']){
      await page.goto(origin);
      await page.waitForFunction(()=>window.MoshTaskWorkspace08 && !document.getElementById('moshEntry36'));
      await page.evaluate(id=>window.MoshEmployeeTaskOverlay47.open(id),id);
      const panel=page.locator('#emp47TaskStage .task-follow-panel');
      await panel.locator('[data-follow-command="reroute"]').click();
      assert.deepEqual(await dialog.locator('select optgroup').evaluateAll(gs=>gs.map(g=>Array.from(g.children,o=>o.text))),
        [['تقى'],['أحمد — التصميم'],['المونتاج','التصوير']]);
      await dialog.locator('[data-follow-cancel]').click();
      await panel.locator('[data-follow-command="'+id+'"]').click();
      if(id==='manager_finish') await submit(id,id);
      else {
        await send.click();
        await dialog.waitFor({state:'hidden'});
        assert.deepEqual(Object.keys(approvals[0]).sort(),['requestId','version']);
      }
    }
    await page.close();
    await checkAllBoards(browser,errors);
    assert.deepEqual(errors,[]);
    console.log('PASS: manager return, conflict recovery, direct delivery, revisions, legacy delivery, rerouting');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
