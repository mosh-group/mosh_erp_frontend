// Real Tasks board and cancellation dialogs. All records and writes stay in this offline fixture.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup,origin} = require('./manager_distribution.cjs');

const ok = (route,data) => route.fulfill({json:{success:true,data}});
const active = t => !['cancelled','canceled'].includes(t.status);
function preview(task,family){
  const children=[], queue=[{id:task.id,depth:0}];
  for(const parent of queue){
    for(const t of family.filter(row=>row.parentTaskId===parent.id)){
      const {id,parentTaskId,title,taskNo,department,sharedDepartment,assignee,customer,status,employeeState,dueDate}=t;
      const depth=parent.depth+1;
      queue.push({id,depth});
      if(active(t))children.push({id,parentTaskId,title,taskNo,department,sharedDepartment,assignee,customer,status,employeeState,dueDate,depth});
    }
  }
  const pricingWarning=task.pricingStatus==='approved'?'هذه المهمة مسعّرة.':null;
  const token=children.length||pricingWarning ? children.map(t=>t.id).join('').padEnd(64,'a') : null;
  return {rootTaskId:task.id,parentTaskId:task.parentTaskId||null,children,token,blockedReason:null,pricingWarning};
}
async function expectPreview(scope,expected){
  await scope.waitFor();
  await scope.locator('[data-cascade-child="'+expected[0]+'"]').waitFor({state:'attached'});
  const ids=await scope.locator('[data-cascade-child]').evaluateAll(nodes=>nodes.map(n=>n.dataset.cascadeChild).sort());
  assert.deepEqual(ids,expected);
}
async function tryWithoutConfirmation(scope,submissions){
  const checkbox=scope.locator('[name=confirmCascade]'),submit=scope.locator('button[type=submit]');
  assert.equal(await checkbox.isChecked(),false);
  const before=submissions.length;
  if(await submit.isEnabled())await submit.click();
  assert.equal(submissions.length,before);
  assert.equal(await checkbox.evaluate(n=>n.required),true);
}

async function checkInlineArchive(page,family,root,child,grandchild){
  // Two independent records may have exactly the same title as an archived parent.
  const other={...root,id:'109',taskNo:'TASK/00109',department:'التصوير',sharedDistributionRoot:false,
    cancellation:{reason:'طلب مكرر',executedBy:'مدير الاختبار',at:'2027-01-03T11:00:00Z'}};
  const orphan={...other,id:'110',taskNo:'TASK/00110',parentTaskId:'outside-scope',canRestore:false};
  const older=Array.from({length:8},(_,index)=>({...other,id:String(120+index),taskNo:'TASK/00'+(120+index)}));
  const rows=[...family,other,orphan,...older], restored=[];
  let canRestore=true;
  await page.route('**/api/r34/cancelled-tasks',route=>ok(route,{items:rows.filter(t=>!active(t)),canRestore}));
  await page.route('**/api/r34/cancelled-tasks/restore',route=>{
    restored.push({method:route.request().method(),...route.request().postDataJSON()});
    Object.assign(other,{status:'in_progress',cancellation:null,_version:other._version+1});
    return ok(route,{task:other});
  });
  const tab=page.locator('#r34CancelledTab'), archive=page.locator('#archiveApp #r34Cancelled');
  const search=archive.locator('#r34CancelledSearch');
  const action=(task,kind='details')=>archive.locator('[data-r34="cancelled-'+kind+'"][data-id="'+task.id+'"]');
  await page.evaluate(()=>goApp('archive'));
  await tab.click();
  await action(root).waitFor();
  assert.equal(await page.locator('dialog[open]').count(),0);
  assert.equal(await tab.getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('#archiveTaskListsContent').isVisible(),false);
  await action(other).waitFor();
  await action(orphan).waitFor();
  assert.equal(await action(orphan,'restore').isVisible(),false);
  assert.equal(await action(older.at(-1)).isVisible(),false);
  await archive.locator('[data-r34=cancelled-next]').click();
  await action(older.at(-1)).waitFor();
  await archive.locator('[data-r34=cancelled-prev]').click();
  assert.equal(await action(child).isVisible(),false);
  await action(root,'children').click();
  await action(child).waitFor();
  assert.equal(await action(child,'restore').isVisible(),false,'restore the parent first');
  await action(root,'children').click();

  // Search must reach collapsed grandchildren. A single record opens and returns inline.
  await search.fill(grandchild.taskNo);
  await action(grandchild).waitFor();
  assert.equal(await action(other).isVisible(),false);
  assert.ok((await archive.innerText()).includes(grandchild.title));
  await page.setViewportSize({width:390,height:720});
  assert.ok(await archive.evaluate(n=>n.scrollWidth<=n.clientWidth+1),'the archive should fit a phone screen');
  await action(grandchild).click();
  const details=page.locator('#archiveApp #r34CancelledDetail');
  await details.waitFor();
  assert.equal(await page.locator('dialog[open]').count(),0);
  const text=await details.innerText();
  for(const value of [grandchild.title,grandchild.cancellation.reason,grandchild.workChat[0].text,
    grandchild.history[0].text,grandchild.attachments[0].name]){
    assert.ok(text.includes(value),'missing archived detail: '+value);
  }
  await details.locator('[data-r34=cancelled-back]').click();
  await action(grandchild).waitFor();
  assert.equal(await search.inputValue(),grandchild.taskNo);
  await page.setViewportSize({width:1440,height:960});

  const version=other._version, reason='استرجاع الطلب الصحيح';
  const numericQuery='٠٠١٠٩';
  await search.fill(numericQuery);
  await action(other,'restore').click();
  const restore=page.locator('#r34RestoreTask[open]');
  await restore.locator('[name=reason]').fill(reason);
  await restore.locator('button[type=submit]').click();
  await restore.waitFor({state:'hidden'});
  await action(other).waitFor({state:'hidden'});
  assert.equal(await search.inputValue(),numericQuery);
  assert.ok(restored[0]?.requestId);
  assert.deepEqual(restored,[{method:'POST',taskId:other.id,reason,_version:version,requestId:restored[0].requestId}]);
  await search.fill('');
  await action(root,'restore').waitFor();
  canRestore=false;
  await page.locator('#archiveApp button[onclick*="refreshCurrentArchiveSection"]').click();
  await action(root,'restore').waitFor({state:'hidden'});
  await action(root).waitFor();
  assert.equal(await action(root,'restore').isVisible(),false);
  assert.equal(await action(other).isVisible(),false);
  await page.locator('#archiveTabTasks').click();
  await page.locator('#archiveTaskListsContent').waitFor();
  assert.equal(await archive.count(),0,'leaving this tab clears the archived task data');
}

// A manager can request a cancellation. A separate account must confirm the same list.
async function checkApproval(browser,reviewer){
  const manager=await browser.newPage({offline:true,serviceWorkers:'block'});
  manager.setDefaultTimeout(7500);
  const errors=[],requests=[],approvals=[];
  manager.on('pageerror',err=>errors.push(err.message));
  const {tasks,writes}=await setup(manager,({state,user})=>{
    user.id='manager-requesting-cancellation';
    const root={...state.salesTasks[3],id:'201',taskNo:'TASK/00201',title:'طلب أرشفة'};
    state.salesTasks.splice(0,state.salesTasks.length,root);
  });
  const [task]=tasks;
  const branch={...task,id:'202',taskNo:'TASK/00202',title:'تصميم أول',parentTaskId:task.id};
  const summary=preview(task,[branch,{...branch,id:'203',taskNo:'TASK/00203',title:'تصميم ثان',parentTaskId:branch.id}]);
  const reason='ألغى العميل الطلب';
  const request={id:'review1',taskId:task.id,taskTitle:task.title,department:task.department,customer:task.customer,
    status:'pending',approvalMode:'account',requestedBy:'مدير الاختبار',reason,cascadeChildren:summary.children};
  await manager.route('**/api/r34/chat?*',route=>ok(route,{task,canCancel:true,canCancelDirectly:false,
    cancellationPreview:new URL(route.request().url()).searchParams.get('cancellationPreview')==='1'?summary:undefined}));
  await manager.route('**/api/r34/cancellations',route=>{
    if(route.request().method()==='GET')return ok(route,{items:requests.length?[request]:[],pendingCount:0});
    requests.push({method:route.request().method(),...route.request().postDataJSON()});
    return ok(route,{request});
  });
  await manager.goto(origin);
  await manager.waitForFunction(()=>window.MoshGovernance34 && !document.getElementById('moshEntry36'));
  await manager.evaluate(id=>MoshGovernance34.requestCancel(id),task.id);
  const dialog=manager.locator('#r34CancelRequest[open]');
  await expectPreview(dialog,['202','203']);
  await dialog.locator('[name=reason]').fill(reason);
  await tryWithoutConfirmation(dialog,requests);
  await dialog.locator('[name=confirmCascade]').check();
  await dialog.locator('button[type=submit]').click();
  const inbox=manager.locator('#r34Inbox[open]');
  await expectPreview(inbox,['202','203']);
  assert.equal(await inbox.locator('[data-r34=cancel-approve]').count(),0);
  assert.equal(requests.length,1);
  assert.ok(requests[0].requestId);
  assert.deepEqual(requests[0],{method:'POST',requestId:requests[0].requestId,taskId:task.id,
    cascadeToken:summary.token,approvalMode:'account',reason});
  assert.deepEqual(writes,[]);
  assert.deepEqual(errors,[]);
  await manager.close();

  await reviewer.route('**/api/r34/cancellations',route=>ok(route,{items:[{...request,canApprove:!approvals.length}],
    pendingCount:approvals.length?0:1}));
  await reviewer.route('**/api/r34/cancellations/review1/approve',route=>{
    approvals.push({method:route.request().method(),...route.request().postDataJSON()});
    request.status='approved';
    return ok(route,{request,task:{...task,status:'cancelled',_version:task._version+1},cancelledIds:['201','202','203']});
  });
  await reviewer.evaluate(()=>MoshGovernance34.openInbox('cancel'));
  const review=reviewer.locator('#r34Inbox[open]');
  await review.locator('details.r34-cascade summary').click();
  await expectPreview(review,['202','203']);
  await review.locator('[data-r34=cancel-approve]').click();
  const approval=reviewer.locator('#r34CancelApprove[open]');
  await expectPreview(approval,['202','203']);
  await tryWithoutConfirmation(approval,approvals);
  await approval.locator('[name=confirmCascade]').check();
  await approval.locator('button[type=submit]').click();
  await approval.waitFor({state:'hidden'});
  assert.equal(approvals.length,1);
  assert.ok(approvals[0].requestId);
  assert.deepEqual(approvals[0],{method:'POST',requestId:approvals[0].requestId,confirmCascade:true});
}

(async () => {
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    const page = await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1440,height:960}});
    page.setDefaultTimeout(7500);
    const errors = [], sent = [], archived = [], familyReads = [];
    page.on('pageerror', e => errors.push(e.message));
    const {tasks,writes} = await setup(page,({state,user})=>{
      Object.assign(user,{username:'mosh_admin',isRoot:true,roleId:'app_programmer',taskScope:'all',
        canOpenTasksSection:true,canTrackCompanyTasks:false,canCorrectTaskCustomer:true});
      const root = {...state.salesTasks[1],id:'100',taskNo:'TASK/00100',title:'أرشفة ترتيب ملفات',
        department:'المهمات',sharedDistributionRoot:true,assignmentMode:'shared',status:'shared_container',_version:7};
      state.salesTasks.splice(0,state.salesTasks.length,root);
    });
    // Neither bootstrap nor the main task page includes the children.
    const [root] = tasks;
    const direct = {...root,id:'101',taskNo:'TASK/00101',title:'ترتيب الملفات',parentTaskId:root.id,
      parentTaskTitle:root.title,sharedDistributionRoot:false,assignmentMode:'manager',department:'التصميم',
      status:'in_progress',dueDate:'2027-01-02',_version:3};
    const team = {...direct,id:'102',taskNo:'TASK/00102',sharedDistributionChild:true,sharedRootTaskId:root.id,
      sharedNodeType:'department',sharedTeamContainer:true,department:'المهمات',sharedDepartment:'المونتاج',
      status:'shared_container',assignmentMode:'shared_team',_version:4};
    const member = {...team,id:'103',taskNo:'TASK/00103',parentTaskId:team.id,sharedNodeType:'member',
      sharedTeamContainer:false,department:team.sharedDepartment,assignee:'موظف المونتاج',assigneeId:'A',
      status:'in_progress',assignmentMode:'manager_assigned',_version:5};
    const late = {...direct,id:'106',taskNo:'TASK/00106',title:'طلب إضافي',_version:2};
    const lateMember = {...member,id:'107',taskNo:'TASK/00107',title:'التصميم <الجديد>',parentTaskId:late.id,
      attachments:[{name:'تصميم أولي.pdf',key:'fixture-attachment'}]};
    const unrelated = {...direct,id:'108',taskNo:'TASK/00108',parentTaskId:null};
    const family = [root,direct,team,member,unrelated,
      {...direct,id:'104',taskNo:'TASK/00104',status:'cancelled'},
      {...direct,id:'105',taskNo:'TASK/00105',status:'canceled'}];
    await page.route('**/api/tasks?*',route=>route.fulfill({json:{success:true,data:tasks.filter(active),
      meta:{total:tasks.filter(active).length,lastPage:1,customers:[]}}}));
    await page.route('**/api/task-views/family/*',route=>{
      familyReads.push(new URL(route.request().url()).pathname.split('/').pop());
      return ok(route,family);
    });
    await page.route('**/api/r34/chat?*',route=>{
      const params = new URL(route.request().url()).searchParams, id=params.get('taskId');
      const task = family.find(t=>t.id===id);
      if(!task)return route.fulfill({status:404,json:{success:false}});
      const cancellationPreview=params.get('cancellationPreview')==='1'?preview(task,family):undefined;
      return ok(route,{task,canCancel:active(task),canCancelDirectly:active(task),messagePermissions:[],cancellationPreview});
    });
    let unsolicitedArchiveReads=0;
    await page.route('**/api/r34/cancelled-tasks',route=>{
      unsolicitedArchiveReads++;
      return ok(route,{items:family.filter(t=>!active(t))});
    });
    await page.route('**/api/r34/cancelled-tasks/cancel',route=>{
      const req=route.request(),body=req.postDataJSON(),task=family.find(t=>t.id===body.taskId);
      sent.push({method:req.method(),...body});
      const current=task&&preview(task,family);
      if(!task||!active(task)||task._version!==body._version||current.token!==(body.cascadeToken??null)){
        return route.fulfill({status:409,json:{success:false,message:'تغيّرت المهام الفرعية. راجع القائمة قبل الإلغاء.'}});
      }
      const cancelledIds=[...current.children.reverse().map(row=>row.id),task.id];
      for(const id of cancelledIds){
        const row=family.find(t=>t.id===id);
        Object.assign(row,{status:'cancelled',_version:row._version+1,cancellation:{reason:body.reason,
          executedBy:'مدير الاختبار',at:'2027-01-03T11:00:00Z',...(current.children.length?{cascadeRootId:task.id}:{})}});
        archived.push(id);
      }
      return ok(route,{task,cancelledIds});
    });

    await page.goto(origin);
    await page.waitForFunction(()=>window.MoshTaskWorkspace08 && !document.getElementById('moshEntry36'));
    const dialog=page.locator('#r34CancelRequest[open]');
    const archive=page.locator('#r34Cancelled:visible');
    const parent=page.locator('#allTasksContainer .mw08-workspace[data-task-id="100"]');
    const sub=id=>page.locator('#subTaskDetailsWorkspace .mw08-workspace[data-task-id="'+id+'"]');
    const child=(scope,id)=>scope.locator('[data-board-child="'+id+'"]');
    const submit=dialog.locator('button[type=submit]');
    const checkbox=dialog.locator('[name=confirmCascade]');
    const pricing=dialog.locator('[name=confirmPricing]');
    const reason=dialog.locator('textarea[name=reason]'),draft='كانت تجربة ولغيناها';
    const expectChildren=async(scope,expected)=>{
      await scope.waitFor();
      if(expected.length)await child(scope,expected[0]).waitFor();
      const ids=await scope.locator('[data-board-child]').evaluateAll(nodes=>nodes.map(n=>n.dataset.boardChild).sort());
      assert.deepEqual(ids,expected);
    };
    async function openCancel(scope){
      const management=scope.locator('.mw08-management');
      if(await management.getAttribute('open')===null)await management.locator('summary').click();
      await management.locator('.delete-task-btn').click();
      await dialog.waitFor();
    }
    async function archiveOne(scope,task){
      const reason='إلغاء التجربة '+task.taskNo,version=task._version,count=sent.length;
      const summary=preview(task,family);
      await openCancel(scope);
      await dialog.locator('textarea[name=reason]').fill(reason);
      if(summary.pricingWarning){
        assert.ok((await dialog.innerText()).includes(summary.pricingWarning));
        assert.equal(await checkbox.count(),0);
        await submit.click();
        assert.equal(sent.length,count);
        await pricing.check();
      }else assert.equal(await pricing.count(),0);
      await submit.click();
      await dialog.waitFor({state:'hidden'});
      assert.equal(sent.length,count+1);
      assert.ok(sent[count].requestId);
      assert.deepEqual(sent[count],{method:'POST',taskId:task.id,_version:version,reason,requestId:sent[count].requestId,
        ...(summary.pricingWarning?{cascadeToken:summary.token,confirmPricing:true}:{})});
    }

    // Outside the board, the normal cancellation form keeps its own workflow.
    await page.evaluate(id=>MoshGovernance34.requestCancel(id),direct.id);
    await submit.waitFor();
    assert.equal(await dialog.locator('[data-board-child]').count(),0);
    assert.equal(await checkbox.count(),0);
    await dialog.locator('[data-r34=close]').click();
    await page.setViewportSize({width:390,height:720});
    await page.evaluate(id=>MoshGovernance34.requestCancel(id),root.id);
    await expectPreview(dialog,['101','102','103']);
    assert.equal(await dialog.locator('[data-board-child]').count(),0);
    await checkbox.check();
    assert.equal(await reason.evaluate(n=>n.validity.valueMissing),true);
    if(await submit.isEnabled())await submit.click();
    assert.deepEqual(sent,[]);
    await checkbox.uncheck();
    await reason.fill(draft);
    await tryWithoutConfirmation(dialog,sent);
    assert.ok(await dialog.evaluate(d=>[d,...d.querySelectorAll('form,[data-cascade-child]')].every(n=>{
      const box=n.getBoundingClientRect();
      return box.left>=0 && box.right<=innerWidth && n.scrollWidth<=n.clientWidth+1;
    })),'the preview should fit a phone screen without horizontal scrolling');
    await dialog.locator('[data-r34=close]').click();
    await page.setViewportSize({width:1440,height:960});
    await page.evaluate(()=>goApp('tasks'));
    await page.locator('#allTasksContainer .mt54-task-name').first().click();
    await expectChildren(parent,['101','102']);
    assert.ok(familyReads.includes(root.id));
    await child(parent,direct.id).click();
    await sub(direct.id).waitFor();
    await sub(direct.id).locator('[data-subtask-back]').click();
    await expectChildren(parent,['101','102']);
    await child(parent,direct.id).click();
    await sub(direct.id).locator('.mw08-editor summary').first().click();
    await sub(direct.id).locator('#taskEditTitle_101').fill('تعديل غير محفوظ');
    await sub(direct.id).locator('.cancel-edit-btn').click();
    await page.locator('#r14UnsavedDialog[open]').getByText('الخروج دون حفظ',{exact:true}).click();
    await expectChildren(parent,['101','102']);
    assert.equal(await page.locator('#allTasksContainer').getAttribute('data-task-page-detail-id'),root.id);
    assert.deepEqual(sent,[]);

    // Neither an older server without a preview nor a blocked branch can allow a partial cancellation.
    const blockedReason='يتعذّر إلغاء مهمة فرعية مفوترة.';
    for(const cancellationPreview of [undefined,{...preview(root,family),blockedReason,token:null}]){
      await page.route('**/api/r34/chat?*',route=>ok(route,{task:root,canCancel:true,canCancelDirectly:true,
        messagePermissions:[],cancellationPreview}),{times:1});
      await openCancel(parent);
      await expectChildren(dialog,cancellationPreview?['101','102','103']:['101','102']);
      if(cancellationPreview)assert.ok((await dialog.innerText()).includes(blockedReason));
      assert.equal(await submit.count(),0);
      assert.equal(await checkbox.count(),0);
      await dialog.locator('[data-r34=close]').click();
    }

    await openCancel(parent);
    await expectChildren(dialog,['101','102','103']);
    await expectPreview(dialog,['101','102','103']);
    await submit.waitFor();
    assert.match(await dialog.innerText(),/TASK\/00101/);
    assert.match(await dialog.innerText(),/TASK\/00102/);
    const nested=dialog.locator('[data-cascade-child="103"]');
    assert.equal(await nested.getAttribute('data-depth'),'2');
    assert.match(await nested.innerText(),/TASK\/00103/);
    assert.match(await nested.innerText(),/موظف المونتاج/);
    assert.ok((await nested.innerText()).includes(member.dueDate));
    assert.ok((await dialog.locator('[data-cascade-child="102"]').innerText()).includes(team.sharedDepartment));
    await child(dialog,direct.id).click();
    await dialog.waitFor({state:'hidden'});
    await sub(direct.id).waitFor();
    assert.deepEqual(sent,[],'opening a same-named child must not archive any task');
    direct.pricingStatus='approved';
    await archiveOne(sub(direct.id),direct);
    await expectChildren(parent,['102']);
    assert.equal(await page.locator('#subTaskDetailsWorkspace').count(),0);
    assert.equal(await archive.count(),0);

    await child(parent,team.id).click();
    await openCancel(sub(team.id));
    await expectChildren(dialog,['103']);
    await child(dialog,member.id).click();
    await dialog.waitFor({state:'hidden'});
    await archiveOne(sub(member.id),member);
    await parent.or(sub(team.id)).filter({visible:true}).waitFor();
    if(await parent.isVisible())await child(parent,team.id).click();
    assert.equal(await archive.count(),0);
    await archiveOne(sub(team.id),team);
    await expectChildren(parent,[]);
    assert.equal(await archive.count(),0);
    assert.equal(await page.locator('#subTaskDetailsWorkspace').count(),0);

    // A second user creates a child after the check but before the parent is archived.
    await openCancel(parent);
    assert.equal(await checkbox.count(),0);
    await reason.fill(draft);
    root.pricingStatus='approved';
    family.push(late);
    await submit.click();
    await dialog.locator('[role=alert]').waitFor();
    await expectChildren(dialog,[late.id]);
    assert.equal(await reason.inputValue(),draft);
    assert.equal(sent.at(-1).taskId,root.id);
    assert.equal(sent.at(-1).reason,draft);
    assert.ok(active(root));
    assert.equal(await archive.count(),0);
    await tryWithoutConfirmation(dialog,sent);
    // The branch changes again after confirmation. The old token cannot cover a new grandchild.
    const oldToken=preview(root,family).token;
    await checkbox.check();
    await pricing.check();
    family.push(lateMember);
    await submit.click();
    await dialog.locator('[data-cascade-child="107"]').waitFor();
    await expectPreview(dialog,['106','107']);
    assert.ok((await dialog.innerText()).includes(lateMember.title));
    assert.equal(sent.at(-1).cascadeToken,oldToken);
    assert.equal(await reason.inputValue(),draft);
    await tryWithoutConfirmation(dialog,sent);
    assert.equal(await pricing.isChecked(),false,'a refreshed preview must reset the pricing confirmation');
    assert.ok([root,late,lateMember].every(active),'a conflict must not archive any task');
    const token=preview(root,family).token;
    // Also cover rows already cached on the dashboard at the time of cancellation.
    const cached=()=>page.evaluate(()=>state.salesTasks.map(t=>t.id).filter(id=>['100','106','107','108'].includes(id)).sort());
    await page.evaluate(rows=>{
      MoshApi.acceptServerChanges(rows.map(data=>({resource:'tasks',id:data.id,data})),MoshApi.user.id);
    },[late,lateMember,unrelated]);
    assert.deepEqual(await cached(),['100','106','107','108']);
    await checkbox.check();
    await pricing.check();
    await submit.click();
    await dialog.waitFor({state:'hidden'});
    await page.locator('#r19Toast:visible').filter({hasText:/مهمات ملغية.*3/}).waitFor();
    assert.ok(await page.locator('#tasksApp').isVisible());
    assert.equal(await archive.count(),0);
    assert.equal(unsolicitedArchiveReads,0);
    assert.deepEqual(sent.map(op=>op.taskId),['101','103','102','100','100','100']);
    assert.deepEqual(sent.at(-1),{method:'POST',taskId:root.id,_version:7,reason:draft,cascadeToken:token,confirmPricing:true,
      requestId:sent.at(-1).requestId});
    assert.ok(sent.at(-1).requestId&&sent.at(-1).requestId!==sent.at(-2).requestId);
    assert.deepEqual(archived,['101','103','102','107','106','100']);
    assert.ok(active(unrelated));
    assert.deepEqual(await cached(),['108']);
    await checkInlineArchive(page,family,root,direct,lateMember);
    await checkApproval(browser,page);
    assert.deepEqual(writes,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS: navigation, mobile, shared children, 409 reconfirmation, inline archive, restore and manager approval');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
