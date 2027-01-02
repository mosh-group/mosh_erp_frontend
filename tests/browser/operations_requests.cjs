// Real MOSH runtime, all API and employee data supplied locally.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {setup,origin}=require('./manager_distribution.cjs');

// Task-only accounts use the employee tasks host rather than the manager dashboard.
async function staffBoard(browser,app,department){
  const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1366,height:920}});
  const errors=[],type=app==='purchases'?'purchase':'logistics';
  page.setDefaultTimeout(5500);
  page.on('pageerror',e=>errors.push(e.message));
  await setup(page,boot=>{
    const {state,user,roles}=boot;
    boot.operationsRequests={enabled:true};
    const rights={view:true,running:true,list:true,details:true};
    Object.assign(user,{id:'account-C',employeeId:'C',roleId:'role_employee',name:'موظف القسم',department,
      taskScope:'mine',moduleOverrides:{[app]:rights,dashboard:{view:true,dashboard:true}}});
    roles.push({id:'role_employee',scope:'department_limited',taskScope:'mine',scopeActions:{...rights,status:true}});
    state.departmentManagers[department]='M';
    state.departmentManagers['التسويق']='M';
    state.staffProfiles[0].department=state.staffProfiles.at(-1).department=department;
    state.salesTasks=[];
  });
  const data={member:{[type]:true},manager:{},userId:'account-C',today:'2027-01-03',approvals:[],owners:{},
    items:[{id:'submitted',title:'اختبار الطلب',requestNo:'REQ-1',type,status:'new',canTake:true}]};
  await page.route('**/api/operations/requests*',route=>route.fulfill({json:{success:true,data}}));
  await page.goto(origin);
  await page.waitForFunction(()=>window.OperationsRequests&&!document.getElementById('moshEntry36'));
  await page.evaluate(app=>goApp(app),app);
  const board=page.locator('#'+app+'App.auth38-task-only #auth38EmployeeTasksHost_'+app+' [data-operations-board="'+type+'"] .or-root');
  await board.locator('[data-or-row="submitted"] [data-or="'+(type==='logistics'?'assign':'take')+'"]').waitFor();
  assert.equal(await board.locator('.or-column').count(),type==='logistics'?2:3);
  assert.equal(await board.locator('[data-or="direct"]').count(),1);
  assert.equal(await board.locator('[name="filter"],[data-or="dispatch-settings"],[data-or="finance-settings"]').count(),0);
  assert.deepEqual(errors,[]);
  await page.close();
}

async function run(browser){
  const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1366,height:920}});
  page.setDefaultTimeout(5500);
  const errors=[],writes=[];
  const me='fixture-manager';
  const people=[{id:'W',name:'وليد',department:'التصميم'},{id:'T',name:'تقى',department:'التسويق'}];
  const task={id:'single',taskNo:'TASK/00392',title:'تصوير المعرض',customer:'NEXT'};
  const row=(id,extra)=>({id,_version:1,requestNo:'REQ-'+id,title:'طلب '+id,department:'التصميم',
    details:'تفاصيل '+id,creatorName:'تقى',creatorId:'T',ownerId:me,ownerName:'وليد',type:'logistics',
    stage:'قيد التنفيذ',lastUpdate:'',status:'active',canAct:true,updatedToday:true,updatedAt:'2027-01-03T11:10:00+03:00',...extra});
  const data={userId:me,today:'2027-01-03',manager:{purchase:true,logistics:true},member:{purchase:true,logistics:true},
    owners:{purchase:[{id:'A',name:'سارة'}],logistics:[]},approvals:[],canPurchase:true,canConfigure:true,
    items:[
      row('1',{status:'new',ownerId:'',ownerName:'',canTake:true,canAct:false}),
      row('2',{updatedToday:false}),row('3',{due:'2027-01-01'}),row('4',{due:'2027-01-03'}),
      row('5',{workerId:'A',workerName:'أحمد',due:'2027-01-08'}),
      row('6',{type:'purchase',canFinance:true,financeStatus:'pending',orderNo:'PR-100'}),
      row('7',{type:'purchase',status:'new',canTake:true,canAct:false,ownerId:'',ownerName:''}),
      row('8',{creatorId:me,ownerId:'A',result:'تم التسليم',status:'done',canAct:false,unread:true,taskId:task.id}),
      row('9',{type:'employee',taskId:task.id,taskNo:task.taskNo,taskTitle:task.title,
        details:'<img src=x onerror=alert(1)>',files:[{name:'attachment.png',key:'preview'}]}),
      row('10',{type:'employee',taskId:task.id,linkedOnly:true,canAct:false,ownerId:'other'})
    ]};
  page.on('pageerror',e=>errors.push(e.message));
  page.on('dialog',async e=>{errors.push(e.message());await e.dismiss()});
  await setup(page,boot=>{boot.operationsRequests={enabled:true};});
  await page.route('**/api/operations/**',async route=>{
    const req=route.request(),url=new URL(req.url()),ok=data=>route.fulfill({json:{success:true,data}});
    if(url.pathname.endsWith('/people'))return ok({items:people});
    if(url.pathname.endsWith('/requests/9/files/preview'))return route.fulfill({contentType:'image/png',
      body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64')});
    if(!url.pathname.includes('/requests'))return ok({});
    if(req.method()==='GET')return ok(url.searchParams.has('taskId')?
      {...data,task,items:data.items.filter(r=>r.taskId===task.id)}:{...data,items:data.items.filter(r=>!r.linkedOnly)});
    const payload=req.postDataJSON();
    writes.push(payload);
    if(payload.action){
      const id=url.pathname.split('/').pop(),r=data.items.find(x=>x.id===id);
      if(payload.version!==r._version)return route.fulfill({status:409,json:{message:'تغيّر الطلب'}});
      if(payload.action==='read')r.unread=false;
      else r._version++;
      if(payload.action==='update')Object.assign(r,{lastUpdate:payload.note,updatedToday:true,due:payload.due});
      if(payload.action==='done')Object.assign(r,{status:'done',result:payload.note,canAct:false});
      if(payload.action==='transfer')Object.assign(r,{type:'purchase',status:'new',canTake:true,canAct:false});
      if(payload.action==='take')Object.assign(r,{status:'active',ownerId:payload.ownerId||me,canTake:false,canAct:true});
      return ok({id});
    }
    const id=String(data.items.length+1);
    data.items.push(row(id,{...payload,title:payload.details.slice(0,80),creatorId:me,ownerId:payload.recipientId||'',canAct:false,status:'new'}));
    return ok({id});
  });
  await page.goto(origin);
  await page.waitForFunction(()=>window.MoshOps18&&!document.getElementById('moshEntry36'));
  await page.waitForFunction(()=>window.OperationsRequests);
  await page.evaluate(async()=>{
    const slot=document.createElement('div');
    slot.id='test-queue';
    slot.style='position:fixed;inset:0;background:#111;z-index:2147483000;overflow:auto;padding:12px';
    document.body.append(slot);
    await OperationsRequests.board('logistics',slot);
  });
  const host=page.locator('#test-queue');
  const card=id=>host.locator('[data-or-row="'+id+'"]');
  const btn=(scope,key)=>scope.locator('[data-or="'+key+'"]');
  const dialog=page.locator('#operationsRequestDialog');
  const formButton=dialog.locator('button[type=submit]');
  const ranks=await host.locator('.or-column').evaluateAll(cols=>cols.map(c=>Array.from(c.querySelectorAll('.or-card'),r=>r.dataset.orRow)));
  assert.deepEqual(ranks,[['1'],['3','2','4','5']]);
  assert.equal(await card('4').evaluate(el=>el.classList.contains('or-today')),true);
  assert.equal(await btn(card('1'),'assign').count(),1);
  assert.equal(await btn(card('1'),'take').count(),0);
  assert.equal(await card('3').getAttribute('data-rank'),'2');
  assert.equal(await card('2').getAttribute('data-rank'),'1');
  assert.equal(await btn(card('5'),'done').count(),0);
  assert.equal(await btn(card('5'),'transfer').count(),0);
  await btn(card('2'),'edit').click();
  assert(await host.locator('[name=filter]').isDisabled());
  await card('2').locator('textarea').fill('تم التنسيق');
  await page.evaluate(()=>OperationsRequests.refresh());
  assert.equal(await card('2').locator('textarea').inputValue(),'تم التنسيق');
  await card('2').locator('[type=submit]').click();
  await host.locator('[data-or-row="2"][data-rank="0"]').waitFor();
  assert(await host.locator('[name=filter]').isEnabled());
  await btn(card('3'),'edit').click();
  await card('3').locator('[name=due]').fill('2027-01-03');
  await card('3').locator('[name=reason]').fill('تغيّر الموعد');
  await card('3').locator('[type=submit]').click();
  await host.locator('.or-column').nth(1).locator('.or-today[data-or-row="3"]').waitFor();
  assert.equal(writes.at(-1).reason,'تغيّر الموعد');
  await btn(card('1'),'transfer').click();
  await card('1').locator('textarea').fill('بحاجة لشراء');
  await card('1').locator('[type=submit]').click();
  await card('1').waitFor({state:'detached'});
  assert.equal(writes.at(-1).reason,'بحاجة لشراء');
  await page.evaluate(()=>OperationsRequests.board('purchase',document.querySelector('#test-queue')));
  assert.equal(await host.locator('.or-column').count(),3);
  assert.equal(await btn(host,'finance-settings').count(),1);
  data.canConfigure=false;
  await page.evaluate(()=>OperationsRequests.refresh());
  assert.equal(await btn(host,'finance-settings').count(),0);
  assert.equal(await btn(card('6'),'finance').count(),1);
  assert.equal(await btn(card('6'),'done').count(),0);
  data.items.find(r=>r.id==='6').financeStatus='approved';
  await page.evaluate(()=>OperationsRequests.refresh());
  assert.equal(await btn(card('6'),'done').count(),0);
  assert.equal(await btn(card('6'),'finance').innerText(),'تسجيل الشراء');
  data.items.find(r=>r.id==='6').financeStatus='purchased';
  await page.evaluate(()=>OperationsRequests.refresh());
  assert.equal(await btn(card('6'),'done').count(),1);
  await card('7').locator('[name=ownerId]').selectOption('A');
  await card('7').locator('[name=takeDue]').fill('2027-01-08');
  await card('1').locator('[name=takeDue]').fill('2027-01-09');
  // Simulate unrelated inbox activity, including a change to row order.
  data.items.find(r=>r.id==='6').unread=true;
  data.items.reverse();
  await page.evaluate(()=>OperationsRequests.refresh());
  assert.equal(await card('7').locator('[name=ownerId]').inputValue(),'A');
  assert.equal(await card('7').locator('[name=takeDue]').inputValue(),'2027-01-08');
  assert.equal(await card('1').locator('[name=ownerId]').inputValue(),'');
  assert.equal(await card('1').locator('[name=takeDue]').inputValue(),'2027-01-09');
  await card('1').locator('[name=ownerId]').selectOption('A');
  data.items.find(r=>r.id==='1')._version++;
  await page.evaluate(()=>OperationsRequests.refresh());
  assert.equal(await card('1').locator('[name=ownerId]').inputValue(),'');
  assert.equal(await card('1').locator('[name=takeDue]').inputValue(),'');
  assert.match(await card('1').locator('.or-error').innerText(),/راجع المسؤول والموعد/);
  await btn(card('7'),'take').click();
  await btn(card('7'),'edit').waitFor();
  assert.equal(writes.at(-1).ownerId,'A');
  assert.equal(writes.at(-1).due,'2027-01-08');
  await host.locator('[name=filter]').selectOption('A');
  assert.equal(await host.locator('.or-card').count(),1);
  await btn(host,'direct').click();
  const period=dialog.locator('[name=period]'),clock=dialog.locator('[name=neededTime]');
  const details=dialog.locator('[name=details]');
  await details.fill('طباعة أوراق');
  await period.selectOption('7');
  await formButton.click();
  await dialog.waitFor({state:'detached'});
  assert.equal(writes.at(-1).direct,true);
  assert.equal(writes.at(-1).due,'2027-01-10');
  assert.equal(writes.at(-1).type,'purchase');
  await page.evaluate(()=>OperationsRequests.create('logistics'));
  assert.equal(await dialog.locator('[name=title],[name=destination]').count(),0);
  await details.fill('سيارة للفريق إلى المعرض');
  assert(await clock.isHidden());
  const day=dialog.locator('[name=neededDate]');
  for(const [choice,expected] of [['0','01-03'],['1','01-04'],['2','01-05'],['3','01-06'],['7','01-10'],['14','01-17'],['month','02-03']]){
    await period.selectOption(choice);
    assert.equal(await day.inputValue(),'2027-'+expected);
    assert(await day.isHidden());
    assert.equal(await dialog.locator('.or-chosen input:visible').count(),0);
    assert.match(await dialog.locator('output').innerText(),new RegExp(expected.split('-').reverse().join('/')+'/2027'));
  }
  await clock.fill('12:30');
  await period.selectOption('');
  assert(await clock.isHidden());
  assert.equal(await clock.inputValue(),'');
  assert.equal(await day.inputValue(),'');
  await period.selectOption('custom');
  await day.fill('2027-01-05');
  await clock.fill('14:30');
  await dialog.locator('[name=attachments]').setInputFiles({name:'brief.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4')});
  await formButton.click();
  await dialog.waitFor({state:'detached'});
  assert.equal(writes.at(-1).details,'سيارة للفريق إلى المعرض');
  assert(!('title' in writes.at(-1))&&!('destination' in writes.at(-1)));
  assert.equal(writes.at(-1).neededTime,'14:30');
  assert.equal(writes.at(-1).neededDate,'2027-01-05');
  assert.equal(writes.at(-1).files[0].name,'brief.pdf');
  assert.match(writes.at(-1).files[0].content,/^data:application\/pdf;base64,/);
  assert(!('taskId' in writes.at(-1))&&!('direct' in writes.at(-1)));
  data.today='2028-01-31';
  await page.evaluate(()=>OperationsRequests.create('purchase','single'));
  await period.selectOption('month');
  assert.equal(await day.inputValue(),'2028-02-29');
  await details.fill('حجز الاستديو');
  await clock.fill('17:00');
  await formButton.click();
  await dialog.waitFor({state:'detached'});
  assert.equal(writes.at(-1).neededDate,'2028-02-29');
  assert.equal(writes.at(-1).neededTime,'17:00');
  data.today='2027-01-03';
  await page.setViewportSize({width:375,height:800});
  await page.evaluate(()=>OperationsRequests.task('single',document.querySelector('#test-queue')));
  assert.equal(await host.locator('.or-mini img').count(),0);
  assert.equal(await btn(host,'read').count(),0);
  await page.evaluate(()=>OperationsRequests.create('picker','single'));
  await dialog.locator('[data-or=choose]').first().waitFor();
  assert.equal(await btn(dialog,'choose').count(),3);
  assert.ok((await dialog.innerText()).includes(task.taskNo));
  await dialog.locator('[data-or-id=employee]').click();
  await dialog.locator('[name=department]').selectOption('التصميم');
  assert.equal(await dialog.locator('[name=recipientId] option').count(),2);
  await dialog.locator('[name=recipientId]').selectOption('W');
  await details.fill('تحديد مكان الصور وإرسال الرابط');
  await period.selectOption('2');
  assert(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await formButton.click();
  await dialog.waitFor({state:'detached'});
  assert.equal(writes.at(-1).taskId,task.id);
  assert.equal(writes.at(-1).recipientId,'W');
  assert.equal(writes.at(-1).neededDate,'2027-01-05');
  assert(!('neededTime' in writes.at(-1)));
  assert(!('department' in writes.at(-1)));
  await host.locator('[data-or-id="10"]').click();
  await dialog.locator('.or-detail').waitFor();
  assert.equal(await btn(dialog,'edit').count(),0);
  assert.match(await dialog.innerText(),/متابعة الحالة فقط/);
  await btn(dialog,'close').click();
  await page.evaluate(()=>OperationsRequests.home(document.querySelector('#test-queue')));
  assert.match(await host.innerText(),/تم التسليم/);
  await btn(card('8'),'read').click();
  await btn(card('8'),'read').waitFor({state:'detached'});
  assert.equal(await btn(card('6'),'read').count(),1);
  await host.locator('[data-or-id="9"]').click();
  await btn(dialog,'file').click();
  await page.locator('dialog.mosh-preview img').waitFor();
  assert.match(await dialog.innerText(),/تصوير المعرض/);
  await page.locator('dialog.mosh-preview header button').last().click();
  await btn(dialog,'done').click();
  await dialog.locator('textarea').fill('أرسلت الرابط');
  await formButton.click();
  await dialog.waitFor({state:'detached'});
  assert.equal(writes.at(-1).action,'done');
  await btn(host,'mine').click();
  await dialog.locator('.or-mini').first().waitFor();
  assert.ok((await dialog.innerText()).includes('تحديد مكان الصور'));
  assert.equal(writes.length,new Set(writes.map(x=>x.requestId)).size);
  await page.evaluate(()=>OperationsRequests.clear());
  assert.equal(await dialog.count(),0);
  assert.deepEqual(errors,[]);
  await page.close();
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try{
    await run(browser);
    await staffBoard(browser,'purchases','المشتريات');
    await staffBoard(browser,'logistics','الخدمات الإدارية');
    console.log('PASS: manager and staff boards, history, task picker, files, approval gates, transfer, read and delivery.');
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
