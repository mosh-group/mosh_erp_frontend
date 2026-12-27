// Real workdesk controller and API adapters against an offline audit timeline.
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {setup,origin}=require('./manager_distribution.cjs');

(async()=>{
  const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND']});
  try {
    const page=await browser.newPage({offline:true,serviceWorkers:'block',timezoneId:'Asia/Damascus'});
    page.setDefaultTimeout(10000);
    const errors=[],shares=[],transactions=[];
    page.on('pageerror',err=>errors.push(err.message));
    page.on('dialog',async dialog=>{errors.push(dialog.message());await dialog.dismiss();});
    await page.addInitScript(()=>Object.defineProperty(navigator,'onLine',{get:()=>true}));
    const minute=60000,date='2026-12-23',at=n=>Date.parse(date+'T12:00:00+03:00')+n*minute;
    let now=at(10),slots=['ordinary'],incomplete=false,missingReport=false,side;
    await page.clock.setFixedTime(new Date(now));
    const presence={id:'id:D',employeeId:'D',mode:'active',noWork:false,pausedTaskId:'',_version:1};
    const teammate={state:'working',activeStartedAt:at(-30),totalMs:45*minute};
    const {tasks,writes}=await setup(page,({state,user})=>{
      Object.assign(user,{employeeId:'D',name:'موظف التصميم',roleId:'role_employee',taskScope:'mine'});
      state.workEvidence[presence.id]=presence;
      const team=state.salesTasks.find(t=>t.id==='queue');
      Object.assign(team,{title:'تصميم مشترك',assigneeId:'M',assignee:'مدير الاختبار',
        customerPackageId:'package',workTiming:{totalMs:90*minute},socialFlow:{stage:'production',
          productionDepartment:'التصميم',keyAccountId:'C',productionIds:['M','D'],
          pendingProductionIds:['M','D'],productionTimers:{M:teammate}}});
      const single={...team,id:'ordinary',assignmentMode:'direct',assigneeId:'D',assignee:user.name,employeeState:'working',
        title:'تصميم فردي',socialFlow:undefined,workTiming:{activeStartedAt:at(0),totalMs:0,activeWorkerId:'D'}};
      state.salesTasks.splice(0,state.salesTasks.length,team,single,
        {...single,id:'extra',employeeState:'received',title:'مهمة إضافية',workTiming:{totalMs:0}});
    });
    const [team]=tasks,timers=team.socialFlow.productionTimers;
    const ok=(route,data)=>route.fulfill({json:{success:true,data}});
    await page.route('**/api/task-views/mine*',route=>ok(route,{tasks}));
    await page.route('**/api/r19/notifications*',route=>ok(route,{items:[],directWorkEnabled:true}));
    await page.route('**/api/transactions',route=>{
      const {operations}=route.request().postDataJSON(),[{resource,id,data,version}]=operations;
      transactions.push(operations);
      if(operations.length!==1||resource!=='work-presence'||typeof data.directWork!=='boolean'||version!==presence._version)
        return route.fulfill({status:422,json:{success:false,message:'unexpected transaction'}});
      if(data.directWork){
        slots=data.workOrder;
        side={kind:'direct',directWorkTitle:data.directWorkTitle,startAt:now,open:true};
        Object.assign(presence,{directWork:true,directWorkTitle:data.directWorkTitle,directWorkAt:now,
          directWorkAssignedBy:data.directWorkAssignedBy,directWorkBillable:data.directWorkBillable});
      }else{
        slots=slots.filter(id=>id!=='@direct');
        Object.assign(side,data.directWorkDetails,{assignedBy:presence.directWorkAssignedBy,billable:presence.directWorkBillable,endAt:now,open:false});
        Object.assign(presence,{directWork:false,directWorkAt:0});
        delete presence.directWorkTitle;
        delete presence.directWorkAssignedBy;
        delete presence.directWorkBillable;
      }
      presence._version++;
      return ok(route,{transactionId:'test'+transactions.length,changes:[{resource,id,data:presence}]});
    });
    await page.route('**/api/r34/social-subtasks/queue',route=>{
      const body=route.request().postDataJSON(),previous=timers.D;
      shares.push(body);
      team._version++;
      if(body.command==='pause_share'){
        slots=slots.filter(id=>id!==team.id);
        timers.D={state:'paused',totalMs:previous.totalMs+now-previous.activeStartedAt};
        return ok(route,{id:team.id,task:team});
      }
      slots=body.workOrder;
      timers.D={state:'working',activeStartedAt:now,totalMs:previous?.totalMs||0};
      presence._version++;
      return ok(route,{id:team.id,task:team,presence});
    });
    await page.route('**/api/workday*',route=>{
      if(missingReport)return ok(route,{serverNow:now});
      const row=(taskId,start,end)=>({kind:'task',taskId,taskTitle:tasks.find(t=>t.id===taskId).title,
        startAt:at(start),endAt:end==null?now:at(end),open:end==null});
      const focused=slots[0]===team.id;
      const activities=[
        {kind:'direct',description:'مهمة منتهية',startAt:at(-30),endAt:at(-15)},
        row('ordinary',0,focused?21:null)
      ];
      const backgroundActivities=side?[{endAt:now,...side}]:[];
      if(shares.length)backgroundActivities.push(row('queue',15,shares.length===1?null:20));
      if(focused){
        if(!incomplete)activities.push(row('queue',21));
        backgroundActivities.push(row('ordinary',21));
      }
      return ok(route,{serverNow:now,workday:{employeeId:'D',date,timeZone:'Asia/Damascus',asOf:now,live:true,
        workSlots:slots,activities,backgroundActivities,attendance:[{date,inTime:'11:30'}],complete:true,issues:[]}});
    });
    await page.goto(origin);
    await page.waitForFunction(()=>window.MoshWorkdesk50?.boardState().supported&&!document.getElementById('moshEntry36'));
    const action=(kind,id,slots)=>page.evaluate(([kind,id,slots])=>MoshWorkdesk50.boardAction(kind,id,{slots}),[kind,id,slots]);
    const read=()=>page.evaluate(()=>{
      const wd=window.MoshWorkdesk50,s=wd.boardState(),day=wd.report(),team=s.rows.find(t=>t.id==='queue');
      return {slots:s.slots,side:s.slotMs('@direct'),share:s.slotMs('queue'),clock:s.timingFor(team).totalElapsedMs,
        state:s.workState(team),primary:wd.miniSnapshot().activeId,focus:wd.miniSnapshot().primaryMs,
        totals:day.totals,valid:day.presenceComplete,
        version:s.presence._version,error:s.error};
    });
    await page.evaluate(()=>MoshApi.setDirectWorkEnabled(true));
    assert.equal(await page.evaluate(()=>MoshWorkdesk50.boardAction('direct_start',null,{
      title:'  رد على التعليقات  ',assignedBy:' وليد ',billable:true,slots:['ordinary','@direct']
    })),true);
    assert.equal(transactions[0][0].data.directWorkTitle,'رد على التعليقات');
    now=at(15);
    await page.evaluate(()=>MoshWorkdesk50.loadReport(undefined,true));
    assert.deepEqual((await read()).side,{focus:0,back:5*minute});
    const middle=['ordinary','queue','@direct'];
    assert.equal(await action('start','queue',middle),true);
    assert.deepEqual(shares[0].workOrder,middle);
    assert.equal(shares[0].slot,'back');
    assert.equal(shares[0].presenceVersion,2);
    assert.equal((await read()).version,3);
    assert.deepEqual((await read()).slots,middle);
    assert.equal((await read()).state,'working');
    assert.equal(await action('start','extra'),false);
    assert.match((await read()).error,/٤/);
    now=at(20);
    assert.equal(await action('pause','queue'),true);
    assert.equal((await read()).clock,5*minute);
    assert.deepEqual(Object.keys(shares[1]).sort(),['command','requestId','version']);
    now=at(21);
    missingReport=true;
    assert.equal(await action('start','queue',['queue','ordinary','@direct']),true);
    // A missing read must not undo the committed order or invent clock values.
    assert.deepEqual((await read()).slots,['queue','ordinary','@direct']);
    assert.equal((await read()).share,null);
    missingReport=false;
    assert.equal(shares[2].slot,'focus');
    assert.equal(shares[2].presenceVersion,3);
    assert.deepEqual(shares.map(s=>s.command),['start_share','pause_share','resume_share']);
    now=at(30);
    await page.evaluate(()=>MoshWorkdesk50.loadReport(undefined,true));
    const snapshot=await read();
    assert.equal(snapshot.primary,'queue');
    assert.equal(snapshot.focus,9*minute);
    assert.equal(snapshot.valid,true);
    assert.equal(snapshot.clock,14*minute);
    assert.deepEqual(snapshot.share,{focus:9*minute,back:5*minute});
    assert.deepEqual(snapshot.side,{focus:0,back:20*minute});
    assert.equal(snapshot.totals.task,30*minute);
    assert.equal(snapshot.totals.direct,15*minute);
    assert.equal(snapshot.totals.waste,15*minute);
    assert.equal(snapshot.totals.review,0);
    // Closing the background session, even after permission is revoked, must
    // keep the main clock and its version intact and retain billing review.
    await page.evaluate(()=>MoshApi.setDirectWorkEnabled(false));
    const ended=action('direct_end');
    const form=page.locator('#wdDirectEnd[open]');
    assert.equal(await form.locator('[name=description]').inputValue(),'رد على التعليقات');
    assert.equal(await form.locator('[name=assignedBy],[name=billable]').count(),0);
    await form.locator('[type=submit]').click();
    assert.equal(await ended,true);
    assert.equal(transactions.length,2);
    assert.deepEqual(transactions[1][0].data.directWorkDetails,{description:'رد على التعليقات'});
    assert.equal(side.assignedBy,'وليد');
    assert.equal(side.billable,true);
    assert.deepEqual((await read()).slots,['queue','ordinary']);
    assert.equal((await read()).focus,snapshot.focus);
    assert.equal(shares.length,3);
    await page.evaluate(()=>MoshWorkdesk50.showLog());
    const log=page.locator('#wd50LogRows [data-kind="background"]');
    assert.equal(await log.count(),3);
    assert.match((await log.allTextContents()).join(' '),/رد على التعليقات/);
    incomplete=true;
    await page.evaluate(()=>MoshWorkdesk50.loadReport(undefined,true));
    assert.equal((await read()).valid,false);
    assert.equal((await read()).totals.waste,0);
    assert.deepEqual(timers.M,teammate);
    assert.deepEqual(writes,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS workdesk shared clock, atomic middle slot, promotion, private logs and incomplete report');
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
