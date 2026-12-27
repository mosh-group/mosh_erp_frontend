// Real application and task transactions with isolated employee and clock fixtures.
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require('playwright');
const {setup,origin} = require('./manager_distribution.cjs');
const receipt = require('../../js/53-mosh-task-receipts-model.js');
const now = Date.parse('2026-12-27T11:42:00+03:00');
const date = '2026-12-27', timeZone = 'Asia/Damascus';
const output = process.argv[2];

function prepare(boot) {
  const {state,user} = boot, name='أحمد مراد', employeeId='D', department='التصميم';
  boot.directWorkEnabled=true;
  Object.assign(user,{name,username:'ahmad',employeeId,department,roleId:'role_employee',taskScope:'mine',personalTaskCompleted:true,
    moduleOverrides:{dashboard:{view:true,dashboard:true},design:{view:true,running:true,details:true,status:true}}});
  state.staffProfiles.find(s=>s.id==='D').name=name;
  state.departmentManagers={[department]:'M'};
  state.customers=['شركة الأفق','مطعم الياسمين','استوديو نور','فندق الشام','نيكست إكسبو'].map((name,i)=>({name,id:'client'+i,_version:1}));
  function row(id,title,n,employeeState,day,seconds=0){
    const customer=state.customers[n];
    const task={id:String(id),_version:1,taskNo:'TASK/00'+id,title,customer:customer.name,customerId:customer.id,handoffAvailable:true,
      department,status:'in_progress',employeeState,assigneeId:employeeId,assignee:name,assignmentMode:'direct',
      workChat:[],history:[],attachments:[],dueDate:day>20?'2026-12-'+day:'2027-01-0'+day,
      workTiming:{totalMs:seconds*1000,activeStartedAt:0,sessions:[]}};
    if(employeeState!=='new'){
      task.workTiming.receivedAt=now-2600000;
      task.workChat.push({...receipt.message('receive',task,name,'',()=>String(id)),time:new Date(now-2600000).toISOString()});
    }
    if(seconds)task.workTiming.sessions.push({workerId:employeeId,id:'first',worker:name,startAt:now-2500000,endAt:now-2500000+1000*seconds});
    return task;
  }
  const active=row(471,'هوية حملة الإطلاق',0,'working',29);
  Object.assign(active.workTiming,{activeStartedAt:now-1334000,activeWorkerId:employeeId,activeWorker:name});
  state.salesTasks.splice(0,state.salesTasks.length,
    row(469,'بوست الافتتاح',0,'new',27),row(474,'غلاف الكتالوج',2,'new',28),row(478,'بطاقة الدعوة',3,'new',30),
    row(470,'غلاف الريل',2,'received',27),row(475,'قائمة الطعام',1,'received',30),active,
    row(472,'تصدير فيديو الحفل',2,'paused',28,334),row(476,'توليد صور المنتجات',1,'paused',28,190),
    {...row(473,'ريل الافتتاح',0,'new',27),returnedForRevision:true,followUp:{stage:'changes',note:'تكبير الشعار'}},
    {...row(477,'منشور الغداء',1,'new',28),returnedForRevision:true,followUp:{stage:'changes',note:'تصحيح العنوان'}},
    ...['دعوة حفل الإطلاق','تصميم اللوحة','ريل المطعم','هوية الجناح'].map((title,i)=>({
      ...row(500+i,title,i,'new',30),returnedForRevision:true,followUp:{stage:'changes',note:'تحديث الألوان'}})),
    row(466,'تعديل الشعار',2,'submitted',27,1620),
    ...['صور الجناح','كتيّب المنتجات','ملصق المعرض','إعلان ممول','بطاقة شكر','غلاف الدليل','دعوات المعرض','تحديث الشعار',
      'تجهيز المطبوعات','صور الكواليس','فيديو التعريف','تعديل الألوان','فيديو الافتتاح'].map((title,i)=>row(480+i,title,4,'received',1+i%6)));
  state.workEvidence['id:D']={id:'id:D',employeeId,mode:'active',noWork:false,directWork:false,pausedTaskId:'',startedAt:now-9180000,updatedAt:now-1500000,_version:1};
}

async function fixture(page,configure=()=>{}){
  let record,slots=['471'],at=now;
  const history=[];
  const live=new Map([['471',{id:'first',kind:'task',taskId:'471',startAt:now-1334000,background:false}]]);
  const requests=[];
  const {tasks}=await setup(page,boot=>{prepare(boot);configure(boot);record=boot.state.workEvidence['id:D']});
  await page.route(origin+'/api/task-views/received-order*',route=>{
    assert.equal(route.request().method(),'GET','moving between lanes must not save a new inbox order');
    return route.fulfill({json:{success:true,data:{taskIds:[],version:0}}});
  });
  await page.route(origin+'/api/r19/notifications*',route=>route.fulfill({json:{success:true,data:{items:[],directWorkEnabled:true}}}));
  await page.route(origin+'/api/workday*',route=>{
    const rows=[...history,...Array.from(live.values(),r=>({...r,open:true,endAt:at}))];
    if(record.mode==='break')rows.push({id:'break-'+record.breakAt,kind:'break',startAt:record.breakAt,endAt:at,open:true});
    const workday={date,employeeId:'D',timeZone,asOf:at,live:true,complete:true,breakSupported:true,issues:[],coverage:[],
      attendance:[{date,inTime:'11:10'}],workSlots:slots,activities:rows.filter(r=>!r.background),backgroundActivities:rows.filter(r=>r.background)};
    return route.fulfill({json:{success:true,data:{serverNow:at,timeZone,workday}}});
  });
  await page.route(origin+'/api/transactions',async route=>{
    const {operations}=route.request().postDataJSON();
    requests.push(operations);
    // A break is one presence request. The server returns the affected tasks as well.
    const command=operations[0]?.data?.breakCommand;
    let updates=operations;
    if(command){
      const pause=command==='pause',held=pause?slots:record.breakSlots;
      const presence={mode:pause?'break':'active',breakAt:pause?at:0,pausedTaskId:'',noWork:false,
        directWork:!pause&&held.includes('@direct'),workOrder:pause?[]:held};
      if(pause){
        presence.breakSlots=held;
        if(record.directWork){
          presence.directWorkFirstAt=record.directWorkFirstAt||record.directWorkAt;
          presence.directWorkElapsedMs=(record.directWorkElapsedMs||0)+at-record.directWorkAt;
          presence.directWorkAt=0;
        }
      }else{
        history.push({id:'break-'+record.breakAt,kind:'break',startAt:record.breakAt,endAt:at,open:false});
        delete record.breakSlots;
      }
      updates=held.filter(id=>id!=='@direct').map(id=>({resource:'tasks',id,data:{employeeState:pause?'paused':'working'}}));
      updates.push({resource:'work-presence',id:record.id,data:presence});
    }
    const changes=updates.map(({resource,id,data})=>{
      if(resource==='work-presence'){
        if(data.workOrder)slots=data.workOrder;
        const {workOrder,directWorkDetails,...saved}=data;
        if(directWorkDetails){
          slots=slots.filter(k=>k!=='@direct');
          for(const key of ['directWorkTitle','directWorkAssignedBy','directWorkBillable','directWorkFirstAt','directWorkElapsedMs','directWorkAt'])delete record[key];
        }
        Object.assign(record,saved,{_version:record._version+1,updatedAt:at});
        if(data.directWork)record.directWorkAt=at;
        return {resource,id,data:record};
      }
      const t=tasks.find(t=>t.id===id),workTiming=t.workTiming;
      if(data.employeeState==='working')Object.assign(workTiming,{activeStartedAt:at,activeWorkerId:'D',activeWorker:t.assignee});
      if(data.employeeState==='paused'){
        slots=slots.filter(k=>k!==id);
        workTiming.totalMs+=at-workTiming.activeStartedAt;
        workTiming.sessions.push({id:'session-'+id+'-'+at,workerId:'D',worker:t.assignee,startAt:workTiming.activeStartedAt,endAt:at});
        Object.assign(workTiming,{activeStartedAt:0,activeWorkerId:'',activeWorker:''});
      }
      Object.assign(t,data,{workTiming,_version:t._version+1});
      return {resource,id,data:t};
    });
    // Only role changes split a clock. Switching the primary must not lose its old work.
    for(const [id,row] of live){
      if(slots.includes(id)&&row.background===(id!==slots[0]))continue;
      history.push({...row,open:false,endAt:at});
      live.delete(id);
    }
    for(const id of slots)if(!live.has(id))live.set(id,{id:'slice-'+id+'-'+at,kind:id==='@direct'?'direct':'task',
      taskId:id,taskTitle:tasks.find(t=>t.id===id)?.title,background:id!==slots[0],startAt:at});
    at+=requests.length===1?97000:37000;
    await route.fulfill({json:{success:true,data:{transactionId:'change-'+requests.length,changes}}});
  });
  return requests;
}

async function exercise(browser,mobile){
  const width=mobile?390:1512;
  const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width,height:mobile?844:1120},
    locale:'ar-SY',timezoneId:timeZone,colorScheme:'dark',reducedMotion:'reduce',hasTouch:mobile,isMobile:mobile});
  const errors=[];
  page.on('pageerror',err=>{errors.push(err.message);console.error(err.stack)});
  page.on('dialog',d=>{errors.push(d.message());return d.dismiss()});
  page.setDefaultTimeout(7000);
  const board=page.locator('#workBoard');
  const shot=async name=>{if(output)await page.screenshot({path:path.join(output,'wb-'+name+'.png')})};
  const button=(kind,id)=>board.locator('[data-wb="'+kind+'"]'+(id?'[data-id="'+id+'"]':''));
  const press=async locator=>mobile?locator.tap():locator.click();
  const grip=id=>board.locator('button.grab[data-wb="move"][data-id="'+id+'"]:visible');
  const oldControls=board.locator('[data-wb="start"],[data-wb="pause"],[data-wb="promote"],[data-inbox-start],.wb-order,[data-wb=up],[data-wb=down]');
  const order=async ids=>page.waitForFunction(ids=>!MoshWorkdesk50.isBusy()&&
    [...document.querySelectorAll('#workBoard .wb-work .wb-running')].map(n=>n.dataset.id).join(',')===ids,ids.join(','));
  const zoom=button('expand','work'),expanded=board.locator('.wb-priorities[open]');
  const work=board.locator('.wb-work');
  const running=(id,scope=work)=>scope.locator('.wb-running[data-id="'+id+'"]');
  const returnTarget=mobile?button('tab','ready'):board.locator('.wb-ready .wb-head');
  const centerWork=async(bottom=false)=>work.evaluate((el,bottom)=>{
    el.scrollIntoView({block:'center',behavior:'instant'});
    const list=el.querySelector('.wb-items');
    list.scrollTop=bottom?list.scrollHeight:0;
  },bottom);
  const idsIn=locator=>locator.locator('.wb-card').evaluateAll(cards=>cards.map(c=>c.dataset.id));
  const cdp=await page.context().newCDPSession(page);
  const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const move=p=>mobile?touch('touchMove',p):page.mouse.move(p.x,p.y);
  const point=async (locator,fraction=.5)=>locator.evaluate((el,fraction)=>{
    const r=el.getBoundingClientRect();
    return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height*fraction)};
  },fraction);
  async function checkScroll(lane){
    const items=board.locator('.wb-'+lane+' .wb-items');
    await items.evaluate(el=>{el.scrollIntoView({block:'center',behavior:'instant'});el.scrollTop=0});
    assert.ok(await items.evaluate(el=>getComputedStyle(el).scrollbarWidth==='none'&&el.scrollHeight>el.clientHeight));
    const p=await point(items);
    if(mobile){
      // The native flick can outlast touchEnd and undo a programmatic scroll.
      const gesture=await items.evaluateHandle(el=>{
        const state={done:false};
        el.addEventListener('scrollend',()=>{state.done=true},{once:true});
        return state;
      });
      await touch('touchStart',{x:p.x,y:p.y+40});
      for(let dy=20;dy>=-60;dy-=20)await touch('touchMove',{x:p.x,y:p.y+dy});
      await touch('touchEnd');
      await page.waitForFunction(state=>state.done,gesture);
      await gesture.dispose();
    }else{
      await move(p);await page.mouse.wheel(0,160);
    }
    await page.waitForFunction(lane=>document.querySelector('.wb-'+lane+' .wb-items').scrollTop>0,lane);
    assert.equal(await board.locator('.received-ghost,.inbox-picker[open]').count(),0);
    await items.evaluate(el=>{el.scrollTop=el.scrollHeight});
    await page.waitForFunction(lane=>{
      const el=document.querySelector('.wb-'+lane+' .wb-items');
      return el.classList.contains('wb-above')&&!el.classList.contains('wb-below')&&el.lastElementChild.getBoundingClientRect().bottom<=el.getBoundingClientRect().bottom+1;
    },lane);
    await items.evaluate(el=>{el.scrollTop=0});
  }
  async function holdGrip(locator){
    await locator.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    const p=await point(locator);
    assert.ok(await locator.evaluate((el,p)=>el.contains(document.elementFromPoint(p.x,p.y)),p),'long-press target visible');
    await touch('touchStart',p);
    await page.waitForTimeout(560);
    await touch('touchEnd');
    // The compatibility click after release must not open details or select a destination.
    await page.waitForTimeout(230);
    assert.equal(await board.locator('dialog[open]').count(),0);
    assert.equal(await page.locator('#emp47TaskStage:visible').count(),0);
  }
  async function drag(from,to,position='',capture=''){
    const a=await point(from);
    assert.ok(a.y>0&&a.y<page.viewportSize().height,'grab point visible');
    assert.ok(await from.evaluate((el,p)=>el.contains(document.elementFromPoint(p.x,p.y)),a),'drag starts on the visible source');
    if(mobile)await touch('touchStart',a);
    else{await move(a);await page.mouse.down()}
    await move({x:a.x-32,y:a.y-10});
    const ghost=page.locator('.received-ghost');
    await ghost.waitFor();
    if(to==='cancel')await touch('touchCancel');
    else{
      const fraction=position==='before' ? .25 : position==='after' ? .75 : .5;
      const target=to?await point(to,fraction):{x:1,y:1};
      if(position==='gap')target.y=await to.evaluate(el=>Math.round(el.getBoundingClientRect().top-5));
      await move(target);
      if(position)await page.locator('.wb-insert-line:visible').waitFor();
      if(capture)await shot(capture);
      if(mobile)await touch('touchEnd');else await page.mouse.up();
    }
    await ghost.waitFor({state:'detached'});
    assert.equal(await page.locator('.wb-insert-line:visible').count(),0);
    // Touch browsers may emit a compatibility click on pointerup.
    await page.waitForTimeout(210);
  }
  try{
    await page.clock.setFixedTime(new Date(now));
    await page.addInitScript(()=>Object.defineProperty(navigator,'onLine',{get:()=>true}));
    const requests=await fixture(page);
    const headerAction=kind=>board.locator('.wb-work .wb-head [data-wb="'+kind+'"]');
    const checkBreak=async ids=>{
      const n=requests.length,clocks=board.locator('.wb-running [data-wb-clock]');
      await page.waitForFunction(()=>MoshWorkdesk50.boardState().day!==null);
      const frozen=await clocks.allTextContents();
      assert.equal(frozen.length,ids.length);
      assert.ok(frozen.every(value=>/^\d+:\d+:\d+$/.test(value)));
      assert.equal((await headerAction('break').innerText()).trim(),'استراحة');
      await press(headerAction('break'));
      await headerAction('work_start').waitFor();
      await order(ids);
      assert.equal(requests.length,n+1);
      assert.equal(requests[n].length,1);
      assert.equal(requests[n][0].resource,'work-presence');
      assert.deepEqual(requests[n][0].data,{breakCommand:'pause',breakSlots:ids});
      assert.equal((await headerAction('work_start').innerText()).trim(),'إنهاء الاستراحة');
      if(ids.length){
        await page.evaluate(()=>MoshWorkdesk50.refresh());
        await order(ids);
        assert.equal(await board.locator('.wb-running.wb-held').count(),ids.length);
        await press(zoom);
        assert.deepEqual(await idsIn(expanded),ids);
        assert.equal(await expanded.locator('[data-drag],.grab,.wb-order').count(),0,'no timer reorder while on break');
        await press(expanded.locator('[data-wb=collapse]'));
        await board.locator('.wb-priorities .wb-card').first().waitFor({state:'detached'});
        assert.equal(await board.locator('.wb-held.wb-primary').getAttribute('data-id'),ids[0]);
        assert.equal(await board.locator('.wb-held[data-drag],.wb-held [data-wb=move],[data-wb=direct_end],[data-wb=side]').count(),0);
        assert.equal(await page.locator('#wdTodayActions [data-wd-today=resume]:visible').count(),0);
        assert.deepEqual(await clocks.allTextContents(),frozen,'the break leaves primary and background clocks unchanged');
        assert.notEqual(await board.locator('[data-wb-total=break]').innerText(),'00:00:00');
        if(ids.includes('@direct')){
          assert.ok(await running('@direct').locator('.wb-kind').isVisible());
          assert.match(await board.locator('.wb-held[data-id="@direct"]').innerText(),/الرد على التعليقات/);
          assert.match(await running('@direct').locator('.wb-assigned').innerText(),/مسندة من وليد عادل/);
          assert.equal(await page.locator('#wdDirectEnd[open]').count(),0);
        }else{
          if(output)await board.locator('.wb-work').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
          await shot(mobile?'mobile-break':'break');
          await press(button('expand','ready'));
          await board.locator('[data-inbox-search]').fill('');
          await board.locator('.received-task').first().waitFor();
          for(const id of ids)assert.equal(await board.locator('.received-task[data-id="'+id+'"]').count(),0);
          assert.equal(await board.locator('.received-task [data-wb=move]').count(),0);
          await press(button('back'));
        }
      }
      await press(headerAction('work_start'));
      await headerAction('break').waitFor();
      await order(ids);
      assert.equal(requests.length,n+2);
      assert.equal(requests[n+1].length,1);
      assert.equal(requests[n+1][0].resource,'work-presence');
      assert.deepEqual(requests[n+1][0].data,{breakCommand:'resume'});
      assert.equal(await board.locator('.wb-held').count(),0);
      if(ids.length){
        assert.equal(await board.locator('.wb-running.wb-primary').getAttribute('data-id'),ids[0]);
        assert.ok(await grip(ids[0]).isVisible());
      }
    };
    await page.goto(origin);
    await page.waitForFunction(()=>window.MoshWorkdesk50&&!document.getElementById('moshEntry36'));
    await board.locator('.wb-work').waitFor();
    await order(['471']);
    const pin=page.locator('#sidebarPin');
    if(!mobile&&await pin.isVisible()&&await pin.getAttribute('aria-pressed')==='false')await pin.click();
    await page.evaluate(()=>document.fonts.ready);
    if(output){
      await page.getByText('عندك 3 مهام بانتظار الاستلام.',{exact:true}).waitFor({state:'hidden',timeout:6500});
      if(mobile)await board.locator('.wb-grid').evaluate(el=>el.scrollIntoView({block:'center'}));
      await shot(mobile?'mobile':'main');
    }
    assert.equal(await board.locator('[data-wb=side]').count(),1);
    assert.equal(await board.locator('.wb-opinion').count(),0);
    assert.equal(await board.locator('[data-wb-clock]').innerText(),'00:22:14');
    const returned=board.locator('.wb-returned');
    if(mobile)await press(button('tab','returned'));
    const original=await idsIn(returned);
    assert.equal(original.length,6,'returned tasks are not truncated to the first three');
    await checkScroll('returned');
    assert.equal(await returned.locator('.wb-order,[data-wb=up],[data-wb=down],[data-drag=work]').count(),0);
    assert.equal(requests.length,0,'scrolling returned tasks never changes their state');
    assert.deepEqual(await idsIn(returned),original);
    if(mobile)await press(button('tab','ready'));
    const ready=board.locator('.wb-ready'),received=await idsIn(ready);
    assert.equal(received.length,17,'all received tasks are reachable in the compact lane');
    await checkScroll('ready');
    assert.deepEqual(await idsIn(ready),received);
    assert.equal(requests.length,0,'scrolling received tasks never starts a timer');
    await returned.locator('.wb-items').evaluate(el=>{el.scrollTop=0});
    await press(zoom);
    assert.deepEqual(await idsIn(expanded),['471']);
    assert.equal(await expanded.locator('.wb-order').count(),0);
    await page.keyboard.press('Escape');
    await expanded.waitFor({state:'hidden'});
    assert.equal(await oldControls.count(),0);
    assert.equal(await board.locator('.wb-new [data-wb="move"]').count(),0);
    assert.ok(await grip('471').isVisible());
    if(!mobile){
      // The mini window normally hides the rest of the dashboard.
      await page.evaluate(()=>document.documentElement.classList.add('mosh-mini-window18'));
      await page.evaluate(()=>MoshWorkdesk50.perform('direct_start'));
      await page.locator('#wbPickerHost [data-place=back]').waitFor();
      assert.ok(await page.locator('#wbPickerHost [name=assignedBy]').isVisible());
      assert.equal(await page.locator('#wbPickerHost [name=billable]').count(),2);
      await page.locator('#wbPickerHost [data-wb=cancel]').click();
      await page.locator('#wbPickerHost').waitFor({state:'detached'});
      await page.evaluate(()=>document.documentElement.classList.remove('mosh-mini-window18'));
    }
    await press(button('expand','ready'));
    const rows=board.locator('.received-task'),search=board.locator('[data-inbox-search]');
    await search.waitFor();
    await shot(mobile?'mobile-list':'list');
    assert.equal(await rows.count(),17);
    assert.equal(await oldControls.count(),0);
    assert.equal(await rows.locator('button.grab[data-wb="move"]').count(),17);
    await search.fill('٠٠٤٧٠');
    assert.equal(await rows.count(),1);
    await search.fill('الافق');
    assert.equal(await rows.count(),0);
    await press(button('clear'));
    await board.locator('[data-inbox-client]').selectOption('نيكست إكسبو');
    await board.locator('[data-inbox-sort]').selectOption('late');
    assert.equal(await rows.count(),13);
    const list=board.locator('.received-list');
    const top=await list.evaluate(el=>{el.scrollTop=190;return el.scrollTop});
    assert.ok(top>0);
    await search.fill('نيكست');
    await list.evaluate((el,y)=>{el.scrollTop=y},top);
    const before=await rows.first().getAttribute('data-id');
    await drag(rows.nth(4).locator('.grab'),null);
    if(mobile)await drag(rows.nth(4).locator('.grab'),'cancel');
    await search.waitFor();
    assert.equal(await search.inputValue(),'نيكست');
    assert.equal(await board.locator('[data-inbox-client]').inputValue(),'نيكست إكسبو');
    assert.equal(await board.locator('[data-inbox-sort]').inputValue(),'late');
    assert.equal(await list.evaluate(el=>el.scrollTop),top);
    assert.equal(await rows.first().getAttribute('data-id'),before);
    assert.equal(requests.length,0);
    await search.fill('');
    await board.locator('[data-inbox-client]').selectOption('');
    await board.locator('[data-inbox-sort]').selectOption('soon');
    await press(grip('470'));
    if(mobile)await holdGrip(grip('470'));
    assert.equal(await board.locator('dialog[open]').count(),0,'the grip never opens a move picker');
    assert.equal(requests.length,0,'a click or long hold never writes');
    await drag(grip('470'),running('471'),'after');
    await order(['471','470']);
    await page.waitForFunction(()=>MoshWorkdesk50.boardState().day!==null);
    assert.equal(requests[0].find(op=>op.id==='470').data.workTiming._slot,'back');
    assert.deepEqual(requests[0].find(op=>op.resource==='work-presence').data.workOrder,['471','470']);
    assert.equal(await board.locator('[data-wb-total=task]').innerText(),'00:23:51');
    assert.equal(await board.locator('[data-wb-clock="470"]').innerText(),'00:01:37');
    await press(button('expand','ready'));
    await search.fill('قائمة الطعام');
    await drag(rows.first().locator('.grab'),running('471'),'before');
    await order(['475','471','470']);
    assert.equal(requests.at(-1).find(op=>op.id==='475').data.workTiming._slot,'focus');
    await search.waitFor({state:'hidden'});
    assert.equal(await board.locator('[data-wb-total=task]').innerText(),'00:24:28');
    assert.equal(await board.locator('[data-wb-clock="471"]').innerText(),'00:00:37');
    await page.evaluate(()=>MoshWorkdesk50.refresh());
    await order(['475','471','470']);
    await checkScroll('work');
    if(output){
      await page.getByText('عندك 3 مهام بانتظار الاستلام.',{exact:true}).waitFor({state:'hidden',timeout:6500});
      if(mobile)await page.waitForTimeout(550);
      await board.locator('.wb-work .wb-items').evaluate(el=>{el.scrollTop=0});
      await page.mouse.move(0,0);
      if(mobile)await board.locator('.wb-work').evaluate(el=>window.scrollBy({top:el.getBoundingClientRect().top-document.querySelector('#appShell .topbar').getBoundingClientRect().bottom-10,behavior:'instant'}));
      else await page.evaluate(()=>window.scrollTo(0,0));
      await page.waitForTimeout(250);
      await shot(mobile?'mobile-full':'full');
    }
    const beforeOrder=requests.length;
    await press(zoom);
    assert.deepEqual(await idsIn(expanded),['475','471','470']);
    assert.equal(await page.locator('#mr49ListDialog[open]').count(),0);
    assert.equal(await expanded.locator('[data-wb-clock="471"]').innerText(),await board.locator('.wb-work [data-wb-clock="471"]').innerText());
    assert.equal(await expanded.locator('.grab').count(),3);
    assert.equal(await oldControls.count(),0);
    if(output)await page.waitForTimeout(250);
    await shot(mobile?'mobile-priorities':'priorities');
    await drag(running('471',expanded).locator('.grab'),running('471',expanded));
    assert.equal(requests.length,beforeOrder,'dropping in place cannot affect timing');
    // Moving the last task to the top must shift the other two in order, never swap.
    const zoomSource=running('470',expanded).locator(mobile?'.grab':'.wb-open');
    await drag(zoomSource,running('475',expanded),'before',mobile?'mobile-insertion':'insertion');
    await order(['470','475','471']);
    assert.deepEqual(await idsIn(expanded),['470','475','471']);
    assert.equal(await expanded.locator('.wb-primary').getAttribute('data-id'),'470');
    await drag(running('470',expanded).locator('.grab'),running('471',expanded),'after');
    await order(['475','471','470']);
    assert.deepEqual(await idsIn(expanded),['475','471','470']);
    await page.keyboard.press('Escape');
    await expanded.waitFor({state:'hidden'});
    await board.locator('.wb-priorities .wb-card').first().waitFor({state:'detached'});
    await centerWork(true);
    await drag(mobile?grip('470'):running('470').locator('.wb-open'),running('471'),'gap',mobile?'mobile-between':'between');
    await order(['475','470','471']);
    await centerWork(true);
    await drag(grip('470'),running('471'),'after');
    await order(['475','471','470']);
    assert.equal(requests.length,beforeOrder+4);
    for(const ops of requests.slice(beforeOrder)){
      assert.equal(ops.length,1);
      assert.equal(ops[0].resource,'work-presence','priority shifts only change the active order');
      const {workOrder,...presence}=ops[0].data;
      assert.deepEqual(presence,{mode:'active',noWork:false,pausedTaskId:''});
      assert.deepEqual([...workOrder].sort(),['470','471','475']);
    }
    await checkBreak(['475','471','470']);
    const n=requests.length;
    await grip('472').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await drag(grip('472'),running('471'));
    await board.locator('[data-wb-note]').waitFor();
    assert.match(await board.locator('[data-wb-note]').innerText(),/٤/);
    assert.equal(requests.length,n,'no fourth task');
    await press(button('expand','ready'));
    await drag(rows.first().locator('.grab'),running('471'));
    assert.equal(requests.length,n,'a drop cannot bypass the three-task limit');
    assert.ok(await search.isVisible());
    await press(button('back'));
    await centerWork(true);
    await press(grip('470'));
    if(mobile)await holdGrip(grip('470'));
    assert.equal(requests.length,n,'touching a running task handle must not change its role');
    assert.equal(await board.locator('dialog[open]').count(),0);
    assert.equal(await oldControls.count(),0);
    await centerWork();
    await drag(grip('475'),mobile?'cancel':null);
    await order(['475','471','470']);
    assert.equal(requests.length,n,'cancel does not demote the primary');
    // Drag a background card to primary even when the board is full.
    await centerWork(true);
    await drag(grip('470'),running('471'),'before');
    await order(['475','470','471']);
    await centerWork();
    await drag(grip('470'),running('475'),'before');
    await order(['470','475','471']);
    assert.equal(requests.at(-1).length,1);
    assert.deepEqual(requests.at(-1)[0].data.workOrder,['470','475','471']);
    await centerWork(true);
    await drag(grip('475'),running('471'),'after');
    await order(['470','471','475']);
    if(mobile)await press(button('tab','returned'));
    await centerWork(true);
    await drag(mobile?grip('475'):running('475').locator('.wb-open'),returnTarget);
    await order(['470','471']);
    assert.equal(requests.at(-1).find(op=>op.id==='475').data.employeeState,'paused');
    if(mobile)await board.locator('.wb-tabs [data-id=ready][aria-pressed=true]').waitFor();
    await centerWork();
    await drag(grip('471'),returnTarget);
    await order(['470']);
    await centerWork();
    await drag(grip('470'),returnTarget);
    await order([]);
    // A formerly running task can be dragged from the compact view without opening it.
    const resumed=board.locator('.wb-ready .wb-card[data-id="470"] .grab');
    await resumed.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await drag(resumed,work.locator('.wb-idle'));
    await order(['470']);
    assert.equal(requests.at(-1).find(op=>op.id==='470').data.employeeState,'working');
    await centerWork();
    await drag(grip('470'),returnTarget);
    await order([]);
    assert.ok(await button('no_work').isVisible()&&await button('break').isVisible());
    await page.waitForFunction(()=>document.querySelector('#wd50Status[data-kind="ready"] #wd50StatusNote')?.innerText.includes('مهدوراً'));
    assert.equal(await page.locator('#wdTodayState').innerText(),'بانتظار بدء مهمة');
    assert.match(await page.locator('#wd50StatusNote').innerText(),/^ابدأ مهمة أو حدّد حالتك/);
    assert.equal(await page.locator('#wdTimeTitle').innerText(),'وقت غير مسجّل');
    await press(button('no_work'));
    await button('work_start').waitFor();
    assert.equal(requests.at(-1)[0].data.noWork,true);
    await press(button('work_start'));
    await button('no_work').waitFor();
    await checkBreak([]);
    await button('no_work').waitFor();
    await press(button('receive','469'));
    await grip('469').waitFor();
    assert.equal(await board.locator('.wb-running').count(),0,'receipt never starts a timer');
    const afterReceipt=requests.length;
    await press(grip('469'));
    assert.equal(await board.locator('dialog[open]').count(),0);
    assert.equal(requests.length,afterReceipt,'empty board still requires a drop');
    await grip('469').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await drag(grip('469'),work.locator('.wb-idle'));
    await order(['469']);
    if(await page.locator('#wdTodayChange').isVisible()){
      await press(page.locator('#wdTodayChange'));
      await page.locator('#wdTodayMenu').waitFor();
      assert.equal(await page.locator('#wdTodayMenu [data-wd50-day="direct_start"]:visible').count(),0);
      await page.keyboard.press('Escape');
      await page.locator('#wdTodayMenu').waitFor({state:'hidden'});
    }
    assert.ok(await button('side','@direct').locator('svg').isVisible(),'plus sign stays visible in the work column');
    await press(button('side','@direct'));
    const picker=board.locator('.inbox-picker[open]'),input=picker.locator('[data-side-name]');
    const assigner=picker.locator('[name=assignedBy]'),beforeStart=requests.length;
    assert.equal(await picker.locator('[name=billable]:checked').count(),0);
    assert.ok(await assigner.evaluate(el=>el.list.options.length>0));
    await input.fill('  ');
    await press(board.locator('[data-place=focus]'));
    assert.equal(await input.evaluate(el=>el.validity.valid),false);
    await input.fill('الرد على التعليقات');
    await assigner.fill('  ');
    await press(picker.locator('[data-place=back]'));
    assert.ok(await assigner.evaluate(el=>!el.validity.valid));
    await assigner.fill('  وليد عادل  ');
    await press(picker.locator('[data-place=back]'));
    assert.equal(requests.length,beforeStart,'missing assignment or billing consent cannot start the clock');
    await press(picker.locator('[name=billable][value='+(mobile?'no':'yes')+']').locator('..'));
    assert.match(await picker.locator('[data-direct-hint]').innerText(),mobile?/دون طلب فوترة/:/عند الإنهاء/);
    if(output)await picker.screenshot({path:path.join(output,mobile?'side-start-mobile.png':'side-start.png')});
    await press(picker.locator('[data-place=back]'));
    await order(['469','@direct']);
    assert.match(await board.locator('.wb-running[data-id="@direct"]').innerText(),/الرد على التعليقات/);
    const opened=requests.at(-1)[0].data;
    assert.equal(opened.directWorkTitle,'الرد على التعليقات');
    assert.equal(opened.directWorkAssignedBy,'وليد عادل');
    assert.equal(opened.directWorkBillable,!mobile);
    assert.ok(!('directWorkDetails' in opened));
    const checkSide=async (scope,primary)=>{
      const item=running('@direct',scope);
      assert.equal(await item.locator('.wb-kind').innerText(),'مهمة جانبية');
      assert.equal(await item.locator('.wb-assigned').innerText(),'مسندة من وليد عادل');
      assert.equal(await item.evaluate(el=>el.classList.contains('wb-primary')),primary);
      assert.notEqual(await item.evaluate(el=>getComputedStyle(el).backgroundColor),
        await running('469',scope).evaluate(el=>getComputedStyle(el).backgroundColor));
      if(primary)assert.ok(await item.locator('.wb-role svg').isVisible());
    };
    await checkSide(work,false);
    await centerWork();
    if(output)await work.screenshot({path:path.join(output,mobile?'side-mobile.png':'side-board.png')});
    await press(zoom);
    await checkSide(expanded,false);
    await page.keyboard.press('Escape');
    await board.locator('.wb-priorities .wb-card').first().waitFor({state:'detached'});
    await checkBreak(['469','@direct']);
    await centerWork();
    const beforeSide=requests.length;
    await drag(grip('@direct'),returnTarget);
    assert.equal(requests.length,beforeSide,'side tasks cannot be paused into received');
    await drag(grip('@direct'),running('469'),'before');
    await order(['@direct','469']);
    await checkSide(work,true);
    assert.match(await running('@direct').locator('.wb-role').innerText(),/الأساسية/);
    assert.equal(await page.evaluate(()=>MoshWorkdesk50.miniSnapshot().directAssignedBy),'وليد عادل');
    await press(zoom);
    await checkSide(expanded,true);
    if(output)await expanded.screenshot({path:path.join(output,mobile?'side-primary-mobile.png':'side-primary.png')});
    await page.keyboard.press('Escape');
    await board.locator('.wb-priorities .wb-card').first().waitFor({state:'detached'});
    assert.equal(await board.locator('[data-wb=side]').count(),0);
    await press(button('all'));
    await page.locator('#mr49ListDialog[open] [data-mr49-tab="all"].active').waitFor();
    assert.equal(await page.locator('[data-mr49-tab="review"]').count(),0);
    await page.keyboard.press('Escape');
    await page.locator('#mr49ListDialog[open]').waitFor({state:'detached'});
    const beforeDetails=requests.length;
    await press(board.locator('.wb-running[data-id="469"] .wb-open'));
    await page.locator('#emp47TaskStage:visible').waitFor();
    assert.equal(requests.length,beforeDetails,'a normal tap opens details and preserves clocks');
    await page.keyboard.press('Escape');
    if(!mobile)for(const w of [1280,1080,900,768,430,360,320]){
      await page.setViewportSize({width:w,height:900});
      const overflow=await board.evaluate(root=>[root,...root.querySelectorAll('.wb-lane,.wb-head,.wb-card,.wb-metrics')].filter(e=>e.offsetWidth&&e.scrollWidth>e.clientWidth+2).map(e=>[e.className,e.scrollWidth,e.clientWidth]));
      assert.deepEqual(overflow,[],'board width '+w+' '+JSON.stringify(overflow));
    }
    if(!mobile)await page.setViewportSize({width,height:1120});
    await centerWork();
    const end=page.locator('#wdDirectEnd[open]'),beforeEnd=requests.length;
    await press(button('direct_end','@direct'));
    assert.equal(await end.locator('[name=description]').inputValue(),'الرد على التعليقات');
    assert.equal(await end.locator('[name=assignedBy],[name=billable]').count(),0);
    if(output)await end.screenshot({path:path.join(output,mobile?'side-end-mobile.png':'side-end.png')});
    await press(end.locator('footer [data-r19-close]'));
    await end.waitFor({state:'hidden'});
    await checkSide(work,true);
    assert.equal(requests.length,beforeEnd);
    await press(button('direct_end','@direct'));
    await end.locator('[name=description]').fill('  تم الرد على جميع التعليقات  ');
    await press(end.locator('[type=submit]'));
    await order(['469']);
    const closed=requests.at(-1)[0].data;
    assert.equal(closed.directWork,false);
    assert.deepEqual(closed.directWorkDetails,{description:'تم الرد على جميع التعليقات'});
    assert.ok(!('directWorkAssignedBy' in closed||'directWorkBillable' in closed));
    assert.equal(await page.evaluate(()=>MoshWorkdesk50.miniSnapshot().directAssignedBy),'');
    assert.deepEqual(errors,[]);
    console.log('Personal board OK',width);
  }catch(e){
    await shot(mobile?'mobile-error':'error');
    console.error(await page.evaluate(()=>({board:document.querySelector('#workBoard')?.innerText.slice(0,520),error:window.MoshWorkdesk50?.boardState()?.error, supported:window.MoshWorkdesk50?.boardState()?.supported})));
    throw e;
  }finally{await page.close()}
}
module.exports={fixture,origin,now,timeZone};
if(require.main===module)(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-sync','--disable-component-update','--host-resolver-rules=MAP * ~NOTFOUND']});
  try{for(const mobile of [false,true])await exercise(browser,mobile)}finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
