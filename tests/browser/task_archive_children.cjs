// Real Tasks board and cancellation dialogs. All records and writes stay in this offline fixture.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup,origin} = require('./manager_distribution.cjs');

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
        canOpenTasksSection:true,canTrackCompanyTasks:false});
      const root = {...state.salesTasks[1],id:'100',taskNo:'TASK/00100',title:'أرشفة ترتيب ملفات',
        department:'المهمات',sharedDistributionRoot:true,assignmentMode:'shared',status:'shared_container',_version:7};
      state.salesTasks.splice(0,state.salesTasks.length,root);
    });
    // Neither bootstrap nor the main task page includes the children.
    const [root] = tasks;
    const direct = {...root,id:'101',taskNo:'TASK/00101',title:'ترتيب الملفات',parentTaskId:root.id,
      parentTaskTitle:root.title,sharedDistributionRoot:false,assignmentMode:'manager',department:'التصميم',
      status:'in_progress',_version:3};
    const team = {...direct,id:'102',taskNo:'TASK/00102',sharedDistributionChild:true,sharedRootTaskId:root.id,
      sharedNodeType:'department',sharedTeamContainer:true,department:'المهمات',sharedDepartment:'المونتاج',
      status:'shared_container',assignmentMode:'shared_team',_version:4};
    const member = {...team,id:'103',taskNo:'TASK/00103',parentTaskId:team.id,sharedNodeType:'member',
      sharedTeamContainer:false,department:team.sharedDepartment,assignee:'موظف المونتاج',assigneeId:'A',
      status:'in_progress',assignmentMode:'manager_assigned',_version:5};
    const late = {...direct,id:'106',taskNo:'TASK/00106',title:'طلب إضافي',_version:2};
    const family = [root,direct,team,member,
      {...direct,id:'104',taskNo:'TASK/00104',status:'cancelled'},
      {...direct,id:'105',taskNo:'TASK/00105',status:'canceled'}];
    const active = t => !['cancelled','canceled'].includes(t.status);
    const ok = (route,data) => route.fulfill({json:{success:true,data}});
    await page.route('**/api/tasks?*',route=>route.fulfill({json:{success:true,data:tasks.filter(active),
      meta:{total:tasks.filter(active).length,lastPage:1,customers:[]}}}));
    await page.route('**/api/task-views/family/*',route=>{
      familyReads.push(new URL(route.request().url()).pathname.split('/').pop());
      return ok(route,family);
    });
    await page.route('**/api/r34/chat?*',route=>{
      const id = new URL(route.request().url()).searchParams.get('taskId');
      const task = family.find(t=>t.id===id);
      if(!task)return route.fulfill({status:404,json:{success:false}});
      return ok(route,{task,canCancel:active(task),canCancelDirectly:active(task),messagePermissions:[]});
    });
    await page.route('**/api/r34/cancelled-tasks',route=>ok(route,{items:family.filter(t=>!active(t))}));
    await page.route('**/api/r34/cancelled-tasks/cancel',route=>{
      const req=route.request(),body=req.postDataJSON(),task=family.find(t=>t.id===body.taskId);
      sent.push({method:req.method(),...body});
      if(!task||!active(task)||task._version!==body._version||family.some(t=>t.parentTaskId===task.id&&active(t))){
        return route.fulfill({status:409,json:{success:false,message:'ألغِ المهام الفرعية أولاً قبل إلغاء المهمة الأم.'}});
      }
      Object.assign(task,{status:'cancelled',_version:task._version+1,cancellation:{reason:body.reason}});
      archived.push(task.id);
      return ok(route,{task});
    });

    await page.goto(origin);
    await page.waitForFunction(()=>window.MoshTaskWorkspace08 && !document.getElementById('moshEntry36'));
    const dialog=page.locator('#r34CancelRequest[open]');
    const archive=page.locator('#r34Cancelled[open]');
    const parent=page.locator('#allTasksContainer .mw08-workspace[data-task-id="100"]');
    const sub=id=>page.locator('#subTaskDetailsWorkspace .mw08-workspace[data-task-id="'+id+'"]');
    const child=(scope,id)=>scope.locator('[data-board-child="'+id+'"]');
    const submit=dialog.locator('button[type=submit]');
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
      await openCancel(scope);
      await dialog.locator('textarea[name=reason]').fill(reason);
      await submit.click();
      await dialog.waitFor({state:'hidden'});
      assert.equal(sent.length,count+1);
      assert.ok(sent[count].requestId);
      assert.deepEqual(sent[count],{method:'POST',taskId:task.id,_version:version,reason,requestId:sent[count].requestId});
    }

    // Outside the board, the normal cancellation form keeps its own workflow.
    await page.evaluate(id=>MoshGovernance34.requestCancel(id),direct.id);
    await submit.waitFor();
    assert.equal(await dialog.locator('[data-board-child]').count(),0);
    await dialog.locator('[data-r34=close]').click();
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

    await openCancel(parent);
    await expectChildren(dialog,['101','102']);
    assert.equal(await submit.filter({visible:true}).count(),0);
    assert.match(await dialog.innerText(),/TASK\/00101/);
    assert.match(await dialog.innerText(),/TASK\/00102/);
    await child(dialog,direct.id).click();
    await dialog.waitFor({state:'hidden'});
    await sub(direct.id).waitFor();
    assert.deepEqual(sent,[],'opening a same-named child must not archive any task');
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
    const reason=dialog.locator('textarea[name=reason]'),draft='كانت تجربة ولغيناها';
    await reason.fill(draft);
    family.push(late);
    await submit.click();
    await dialog.locator('[role=alert]').waitFor();
    await expectChildren(dialog,[late.id]);
    assert.equal(await reason.inputValue(),draft);
    assert.equal(sent.at(-1).taskId,root.id);
    assert.equal(sent.at(-1).reason,draft);
    assert.ok(active(root));
    assert.equal(await archive.count(),0);
    await child(dialog,late.id).click();
    await dialog.waitFor({state:'hidden'});
    await sub(late.id).waitFor();
    await archiveOne(sub(late.id),late);
    await expectChildren(parent,[]);
    assert.equal(await archive.count(),0);
    assert.ok(active(root),'the failed parent request must never be resubmitted automatically');

    await archiveOne(parent,root);
    await archive.getByText(root.title,{exact:true}).waitFor();
    assert.deepEqual(sent.map(op=>op.taskId),['101','103','102','100','106','100']);
    assert.deepEqual(archived,['101','103','102','106','100']);
    assert.deepEqual(writes,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS: open and return, duplicate names, shared children, 409 recovery, parent archived last');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
