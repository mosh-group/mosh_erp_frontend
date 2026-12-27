// Exercise the requester's delivered work and older pending reviews in the real overlay, entirely offline.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup,origin} = require('./manager_distribution.cjs');

async function checkReview(browser, flow, width) {
  const social=flow==='package'||flow==='social', packageTask=flow==='package';
  const legacy=flow==='legacy', command=social?'revise':'request_changes';
  const page = await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width,height:940}});
  try {
    page.setDefaultTimeout(18000);
    const errors=[], transactions=[], decisions=[];
    page.on('pageerror',e=>errors.push(e.message));
    const started=Date.now()-1200000;
    const previous={id:'design',workerId:'D',worker:'موظف التصميم',startAt:started,endAt:started+600000,durationMs:600000};
    const {tasks,writes}=await setup(page,({state,user})=>{
      Object.assign(user,{employeeId:'C',department:'التسويق',roleId:'role_employee',name:'موظف التسويق',
        marketingTasksOnly:!social,canReceiveSocialTasks:true,canExecuteMarketingAssignment:true,taskScope:'mine',
        moduleOverrides:{marketing:{view:true,details:true,status:true},dashboard:{view:true,dashboard:true}}});
      state.departmentManagers[user.department]='M';
      const row=(id,extra)=>({id,title:'مراجعة العمل '+id,taskNo:'TEST/'+id,department:user.department,
        status:'in_progress',employeeState:'new',assignmentMode:'follow_up',assigneeId:'C',assignee:user.name,
        _version:4,workChat:[],attachments:[],history:[],workTiming:{totalMs:600000,activeStartedAt:0,sessions:[previous]},
        ...extra});
      const followUp={stage:legacy?'review':'delivered',senderId:'C',senderDepartment:user.department,workerId:'D',
        workerName:previous.worker,productionDepartment:'التصميم'};
      const ordinary={keyAccountFlow:{status:'tracking',ownerId:user.id,ownerEmployeeId:'C',destination:'design'},
        followUp,followUpActions:legacy?['request_changes']:['request_changes','reroute'],handoffAvailable:!legacy};
      const production={assignmentMode:'direct',handoffAvailable:true,...(packageTask?{customerPackageId:'package',packageItemType:'reel'}:{}),
        socialFlow:{stage:'key_account',keyAccountId:'C',keyAccountIds:['C'],
          deliveredProduction:{productionDepartment:'التصميم',producerId:'D'}}};
      state.salesTasks.splice(0,state.salesTasks.length,row('399',social?production:ordinary),
        row('400',{...ordinary,followUp:{...followUp,stage:'review'},followUpActions:[],handoffAvailable:false}),
        row('401',{followUp:{...followUp,stage:'final'},followUpActions:['deliver']}),
        row('402',{followUp:{...followUp,stage:'published'},followUpActions:['confirm_published']}),
        row('403',{followUp:{...followUp,stage:'opinion'},handoffAvailable:true}));
    });
    const task=tasks[0], ok=(route,data)=>route.fulfill({json:{success:true,data}});
    function closeSession(){
      const timing=task.workTiming,startAt=timing.activeStartedAt,endAt=Date.now();
      timing.sessions.push({id:'review-'+task._version,workerId:'C',worker:task.assignee,
        startAt,endAt,durationMs:endAt-startAt});
      timing.totalMs+=endAt-startAt;
      Object.assign(timing,{activeStartedAt:0,activeWorkerId:'',activeWorker:''});
    }
    await page.route(origin+'/api/transactions',route=>{
      const {operations}=route.request().postDataJSON();
      transactions.push(operations);
      const changes=operations.map(({id,resource,data,version})=>{
        if(resource==='work-presence')return {id,resource,data:{...data,id,employeeId:'C',_version:(version||0)+1}};
        // Only the simulated server creates intervals and supplies clock values.
        if(data.employeeState==='working'){
          Object.assign(task.workTiming,{activeStartedAt:Date.now()-5000,activeWorkerId:'C',activeWorker:task.assignee});
        }else if(data.employeeState==='paused') closeSession();
        Object.assign(task,data,{_version:task._version+1});
        return {id,resource,data:task};
      });
      return ok(route,{transactionId:'review-'+transactions.length,changes});
    });
    const path=social?'/r34/social-subtasks/399':'/r34/tasks/399/follow-up';
    await page.route(origin+'/api'+path,route=>{
      const request=route.request();
      if(request.method()==='GET')return ok(route,{id:task.id,version:task._version,stage:'key_account',
        packageTask,actions:['route','revise'],productionDepartment:'التصميم',producerName:previous.worker});
      decisions.push(request.postDataJSON());
      closeSession();
      tasks.splice(0,1);
      return ok(route,{id:task.id,stage:social?'production':'changes',task:null});
    });
    await page.goto(origin);
    await page.waitForFunction(()=>window.MoshTaskWorkspace08 && window.MoshWorkdesk50 && !document.getElementById('moshEntry36'));
    const stage=page.locator('#emp47TaskOverlay.show #emp47TaskStage');
    const action=kind=>stage.locator('[data-workflow-action="'+kind+'"]');
    const clockSelector='[data-review-clock] [role=timer]';
    const clock=stage.locator(clockSelector);
    const open=async id=>{
      assert.ok(await page.evaluate(id=>MoshEmployeeTaskOverlay47.open(id),id));
      await stage.locator('.mw08-workspace[data-task-id="'+id+'"]').waitFor();
    };
    // Broad department access alone must never turn other decisions into timed reviews.
    if(packageTask)for(const id of ['400','401','402','403']){
      await open(id);
      assert.equal(await clock.count(),0,id);
      for(const kind of ['start','pause','receive','finish'])assert.equal(await action(kind).count(),0,id+' '+kind);
      await page.evaluate(()=>MoshEmployeeTaskOverlay47.close());
    }
    await open('399');
    const follow=key=>stage.locator('[data-follow-command="'+key+'"]').first();
    const choice=social?action('revise'):follow(command);
    const assertActions=async()=>{
      await choice.waitFor();
      assert.ok(await choice.isEnabled());
      assert.equal(await follow('approve_review').count(),0);
      assert.equal(await follow('deliver').count(),0);
      assert.doesNotMatch(await stage.innerText(),/قبول العمل|اعتماد نهائي/);
      if(social)assert.equal(await action('social').count(),0,'Only one social revision button');
      if(legacy)assert.equal(await action('finish').count(),0);
      else await follow('handoff').waitFor();
    };
    await assertActions();
    assert.deepEqual(transactions,[],'Opening delivered work never starts the clock');
    if(legacy){
      await clock.waitFor();
      assert.equal(await clock.innerText(),'00:10:00');
      assert.ok(await clock.evaluate(el=>{
        const box=el.getBoundingClientRect();
        return box.left>=-1 && box.right<=innerWidth+1 && box.width>0;
      }), 'The review clock fits at '+width+'px');
    }else{
      assert.equal(await clock.count(),0);
      await action('receive').click();
      await action('start').waitFor();
      assert.equal(transactions.length,1);
      assert.equal(transactions[0].length,1);
      assert.equal(transactions[0][0].data.employeeState,'received');
      assert.equal(task.workTiming.activeStartedAt,0);
    }
    assert.equal(await action('receive').count(),0);
    const mini=await page.evaluate(()=>MoshWorkdesk50.miniSnapshot().tasks.filter(t=>t.allowed).map(t=>[t.id,t.category]));
    assert.deepEqual(mini,[['399','active']]);
    const offset=legacy?0:1;
    for(const [index,kind] of ['start','pause','start'].entries()){
      const control=action(kind);
      assert.match(await control.innerText(),[/بدء التنفيذ/,/إيقاف مؤقت/,/استئناف التنفيذ/][index]);
      await control.click();
      const next=kind==='start'?'working':'paused';
      await page.waitForFunction(next=>state.salesTasks.find(t=>t.id==='399')?.employeeState===next&&!MoshWorkdesk50.isBusy(),next);
      await action(kind==='start'?'pause':'start').waitFor();
      await assertActions();
      assert.equal(transactions.length,index+1+offset);
      const [op,presence]=transactions[index+offset];
      assert.deepEqual([op.resource,op.id,op.version,op.data.employeeState],['tasks','399',4+index+offset,next]);
      assert.deepEqual(Object.keys(op.data).sort(),['employeeState','workChat']);
      assert.deepEqual(op.data.workChat.map(m=>m.id.split('/').slice(0,2).join('/')),
        ['MR49/receive','MR49/start','MR49/pause','MR49/start'].slice(1-offset,index+2));
      if(!index)assert.deepEqual([presence.resource,presence.id,presence.data.mode],['work-presence','id:C','active']);
      else assert.equal(presence,undefined);
      const saved=await page.evaluate(()=>state.salesTasks.find(t=>t.id==='399').workTiming);
      assert.deepEqual(saved.sessions[0],previous);
      if(index>0)assert.equal(saved.sessions[1].workerId,'C');
      if(!legacy){
        assert.equal(saved.activeWorkerId,next==='working'?'C':'');
        if(index>0)assert.ok(saved.totalMs>=605000);
        continue;
      }
      const display=await clock.innerText();
      const seconds=display.split(':').reduce((sum,n)=>sum*60+Number(n),0);
      if(next==='paused')assert.equal(seconds,Math.floor(saved.totalMs/1000));
      else {
        assert.equal(saved.activeWorkerId,'C');
        assert.ok(seconds>Math.floor(saved.totalMs/1000),'Count the current session after the server confirms it');
        if(!index)await page.waitForFunction(({clockSelector,display})=>{
          const value=document.querySelector('#emp47TaskStage '+clockSelector)?.innerText;
          return value && value!==display;
        },{clockSelector,display});
      }
    }
    await choice.click();
    const dialog=page.locator(social?'#moshSocialHandoff[open]':'#taskFollowUpDialog[open]');
    await dialog.locator('textarea[name=note]').fill('تعديل المقاس');
    assert.equal(await dialog.locator('[data-social-command="accept"]').count(),0);
    assert.doesNotMatch(await dialog.innerText(),/قبول العمل|اعتماد.*نهائي|final approval/i);
    await dialog.locator('button[type=submit]').click();
    await dialog.waitFor({state:'hidden'});
    await stage.waitFor({state:'hidden'});
    assert.equal(await page.evaluate(()=>MoshWorkdesk50.miniSnapshot().activeId),'');
    assert.equal(decisions.length,1);
    const {requestId,...payload}=decisions[0];
    assert.ok(requestId);
    assert.deepEqual(payload,{command,version:7+offset,note:'تعديل المقاس'});
    assert.deepEqual(task.workTiming.sessions.map(s=>s.workerId),['D','C','C']);
    assert.equal(transactions.length,3+offset,'Revision does not issue an independent timer change');
    assert.deepEqual(writes,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS requester timer and revision without an acceptance step',flow,width);
  } finally {await page.close();}
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    for(const width of [1440,390])for(const flow of ['ordinary','social','legacy','package'])await checkReview(browser,flow,width);
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
