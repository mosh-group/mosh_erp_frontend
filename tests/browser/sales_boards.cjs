// Offline Playwright fixture. No real login, server, customer or inventory.
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=process.env.MOSH_FRONT_ROOT||path.resolve(__dirname,'../..');
const {fixtureSignIn}=require(path.join(root,'tests/browser/fixture_signin.cjs'));
const manifest=JSON.parse(fs.readFileSync(path.join(root,'api-map.json'),'utf8'));
const origin='http://localhost:5500';
const profiles={
 admin:['أدمن تجريبي',true,true,true],
 gm:['مدير عام تجريبي',false,true,true],
 executive:['مدير تنفيذي تجريبي',false,false,true],
 sales:['مدير مبيعات تجريبي',false,true,false],
 secondadmin:['مسؤول آخر',true,true,false],
 staff:['موظف تجريبي',false,false,false],
};
function bootstrap(key){
 const [name,isRoot,hasSales,canManageSalesBoards]=profiles[key];
 const state={salesOrders:[]};
 const set=(key,value)=>{
   const sections=key.split('.'); let a=state;
   for(const s of sections.slice(0,-1))a=a[s]??={};
   a[sections.at(-1)]=value;
 };
 for(const spec of Object.values(manifest.resources))set(spec.statePath,spec.mode==='map'?{}:[]);
 for(const spec of Object.values(manifest.settings))set(spec,{});
 const grants=Object.fromEntries('view dashboard running list details edit assign create status attachments approve approvals'.split(' ').map(x=>[x,hasSales]));
 const user={id:'TEST-'+key,employeeId:'E-'+key,name,username:'mock-'+key,active:true,isRoot,
 roleId:isRoot?'role_programmer':'role_manager',taskScope:isRoot?'all':'department',
 canManageSalesBoards,department:key==='sales'?'المبيعات':'الإدارة',landing:'dashboard',_version:1,
 moduleOverrides:{sales:grants,dashboard:{view:true,dashboard:true}},
 customerPackagePermissions:{view:hasSales,create:hasSales,link:hasSales},welcomeAcknowledgedAt:'2026-01-01'};
 state.staffProfiles=[{id:user.employeeId,name,department:user.department,active:true,employmentStatus:'active',_version:1}];
 state.departmentManagers=key==='sales'?{'المبيعات':user.employeeId}:{};
 state.customers=[{id:'QA01',name:'عميل تجريبي',_version:1}];
 return {state,user,users:[user],roles:[],security:{sessionMinutes:480},resources:manifest.resources,settingPaths:manifest.settings,
  loadedResources:Object.keys(manifest.resources),settings:{},csrfToken:'offline-ui-fixture',revision:1};
}
function inventory(){
 const boards=[1,2,3].map(i=>({id:'b'+i,company:'mu',code:'M000'+i,ref:String(i),gov:'دمشق',area:'منطقة تجريبية',address:'موقع تجريبي '+i,
 size:'6 × 3',light:'',note:'',publicNote:'',out:false,paired:i===2,
 faces:Array.from({length:i===2?2:1},(_,j)=>({id:'b'+i+'f'+j,label:i===2?(j?'الوجه الثاني':'الوجه الأول'):'وجه واحد',image:'',video:'',address:''}))}));
 return {revision:0,companies:[{id:'mu',name:'شركة تجريبية',start:'2027-01-01',days:14,auto:true}],
  boards,manual:{},offers:[],bookings:[],prefs:{},publicBase:''};
}
const types={'.js':'text/javascript','.css':'text/css','.json':'application/json','.html':'text/html','.svg':'image/svg+xml','.woff2':'font/woff2','.webp':'image/webp','.png':'image/png','.woff':'font/woff','.jpg':'image/jpeg'};
const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Credentials':'true',
 'Access-Control-Allow-Headers':'Content-Type, X-CSRF-TOKEN, Idempotency-Key, X-Mosh-Account',
 'Access-Control-Allow-Methods':'GET, HEAD, POST, PATCH, DELETE, PUT, OPTIONS'};
async function fixture(page,key,configure=()=>{}){
 const boot=bootstrap(key),errors=[],operations=[],failed=[];
 configure(boot);
 let boards=inventory(),access=boot.user.canManageSalesBoards;
 if(key==='admin'){
   boards.boards=[];boards.companies[0].name='ميديا أب';boards.publicBase='erp';boards.quotes=[];
 }
 if(key==='executive'){
   // Force a scrollable inventory even after the shortcut's dialog expands.
   const sample=boards.boards[0];
   for(let i=4;i<=30;i++)boards.boards.push({...sample,id:'b'+i,code:'M'+String(i).padStart(4,'0'),
     faces:[{...sample.faces[0],id:'b'+i+'f0'}]});
 }
 page.on('pageerror',e=>errors.push(e.message));
 await fixtureSignIn(page,()=>boot);
 await page.context().route('**/*',async route=>{
   const req=route.request(),{hostname,pathname}=new URL(req.url()),method=req.method();
   if(hostname!=='localhost')return route.abort();
   if(pathname.startsWith('/api/')){
     let data={items:[],employees:[],totals:{},capabilities:{}};
     if(method==='OPTIONS')return route.fulfill({status:204,headers});
     if(pathname==='/api/bootstrap')data=boot;
     if(pathname.startsWith('/api/sales/boards/')){
       operations.push(method+' '+pathname);
       if(req.headers()['x-mosh-account']!==boot.user.id)errors.push('Account header mismatch');
       if(!access)return route.fulfill({status:403,headers,json:{success:false,message:'لا توجد صلاحية'}});
       if(pathname.endsWith('/state')&&method==='GET')data=boards;
       else if(pathname.endsWith('/revision')&&method==='GET')data={revision:boards.revision};
       else if(pathname.endsWith('/state')&&method==='PUT'){
         const next=req.postDataJSON();
         if(req.headers()['x-csrf-token']!==boot.csrfToken)errors.push('No CSRF header');
         if(next.revision!==boards.revision)return route.fulfill({status:409,headers,json:{success:false}});
         boards={...next,revision:boards.revision+1};
         data={revision:boards.revision};
       }else errors.push('Unexpected board operation '+method+' '+pathname);
     }
     return route.fulfill({headers,json:{success:true,data}});
   }
   const file=path.resolve(root,'.'+decodeURIComponent(pathname==='/'?'/index.html':pathname));
   if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){
     failed.push(pathname);return route.fulfill({status:404,body:''});
   }
   return route.fulfill({body:fs.readFileSync(file),contentType:types[path.extname(file)]||'application/octet-stream'});
 });
 return {boot,errors,operations,failed,revoke(){access=false;},get boards(){return boards;}};
}
const byTab=k=>'#m15Tabs_sales [data-department-action="'+k+'"]';
async function verifyAccountPermission(browser) {
 const context=await browser.newContext({offline:true,serviceWorkers:'block',locale:'ar-SY'});
 try {
  const page=await context.newPage();
  page.setDefaultTimeout(10000);
  const employee=bootstrap('staff').user;
  Object.assign(employee,{roleId:'role_employee',department:'المبيعات',taskScope:'mine',
   moduleOverrides:{sales:{view:true,running:true,export:false},dashboard:{view:true}},
   globalOverrides:{createTasks:false}});
  const f=await fixture(page,'admin',boot=>{boot.users.push(employee);});
  const writes=[];
  await page.route('**/api/users/'+employee.id+'/permissions',route=>{
   if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
   const payload=route.request().postDataJSON();
   writes.push(structuredClone(payload));
   const {globalOverrides,moduleOverrides}=payload;
   if(moduleOverrides.sales.roadsideBoards===null)delete moduleOverrides.sales.roadsideBoards;
   Object.assign(employee,{globalOverrides,moduleOverrides,_version:employee._version+1,
    canManageSalesBoards:moduleOverrides.sales.roadsideBoards===true});
   return route.fulfill({headers,json:{success:true,data:employee}});
  });
  await page.goto(origin);
  await page.waitForFunction(()=>window.MoshAuth37?.current()?.id&&!document.getElementById('moshEntry36'));
  await page.evaluate(()=>MoshAuth37.openAdmin());
  const card=page.locator('#moshAuthEditor [data-auth39-app="sales"]');
  const select=card.locator('#auth39SalesBoardsGrant');
  const openEditor=async()=>{
   await page.locator('[data-user-perm="'+employee.id+'"]').click();
   if(!await card.evaluate(element=>element.open))await card.locator('summary').click();
   await select.waitFor();
  };
  for(const [previous,choice,override] of [
   ['inherit','allow',true],['allow','deny',false],['deny','inherit',null]
  ]) {
   await openEditor();
   assert.equal(await select.inputValue(),previous);
   await select.selectOption(choice);
   await page.locator('#auth39Save').click();
   await page.locator('#moshAuthEditor').waitFor({state:'hidden'});
   assert.deepEqual(writes.at(-1).moduleOverrides,{sales:{view:true,running:true,export:false,roadsideBoards:override},dashboard:{view:true}});
   assert.deepEqual(writes.at(-1).globalOverrides,{createTasks:false});
   if(override===null)continue;
   const staffContext=await browser.newContext({offline:true,serviceWorkers:'block',locale:'ar-SY'});
   try {
    const staff=await staffContext.newPage();
    const staffFixture=await fixture(staff,'staff',boot=>{
     Object.assign(boot.user,employee);
     boot.state.staffProfiles[0].department=employee.department;
    });
    await staff.goto(origin);
    await staff.waitForFunction(()=>window.MoshSalesBoards&&window.MoshAuth37?.current()?.id&&!document.getElementById('moshEntry36'));
    const shortcut=staff.locator('#salesBoardsOnlyNav');
    assert.equal(await shortcut.isVisible(),override);
    if(override) {
     await shortcut.click();
     await staff.frameLocator('#salesBoardsWorkspace').locator('[data-pick="b1f0"]').waitFor();
     assert.ok(staffFixture.operations.includes('GET /api/sales/boards/state'));
    }else{
     assert.equal(await staff.evaluate(()=>MoshSalesBoards.open()),false);
     assert.equal(staffFixture.operations.length,0);
    }
    assert.deepEqual(staffFixture.errors,[]);
   }finally{await staffContext.close();}
  }
  await openEditor();
  assert.equal(await select.inputValue(),'inherit');
  assert.equal(writes.length,3);
  assert.deepEqual(f.errors,[]);
  console.log('PASS individual Sales board permission editor, employee access and reset');
 }finally{await context.close();}
}
// The customer has no ERP session. Route the public projection separately and
// explicitly reject accidental inventory access, remote images and token leaks.
async function verifyPublic(browser){
 const context=await browser.newContext({viewport:{width:390,height:844},offline:true,serviceWorkers:'block',locale:'ar-SY'});
 try{
  const page=await context.newPage();
  page.setDefaultTimeout(10000);
  const token='3d'.repeat(32),api='http://localhost:8000',folder='/pages/sales-boards/';
  const url=origin+folder+'preview.html',errors=[],calls=[];
  const record={client:'عميل تجريبي',fields:['code','gov','area','address','size','period','image','label'],
   selected:[],submitted:'',items:[0,1,2].map(idx=>({
    idx,group:idx===2?2:0,paired:idx<2,available:idx<2,
    availabilityNote:idx===2?'تم تأكيد الحجز لعميل آخر':'',code:idx===2?'M0002':'M0001',
    gov:'دمشق',area:'منطقة تجريبية',address:'ساحة الاختبار',size:'6 × 3',label:'الوجه '+(idx+1),
    period:'2027-01-01 – 2027-01-14',
    image:idx===0?'/api/o/'+token+'/image/0':idx===1?'https://example.invalid/private-photo.jpg':''
   }))};
  let closed=false;
  const jpeg=Buffer.from(await page.evaluate(()=>document.createElement('canvas').toDataURL('image/jpeg').split(',')[1]),'base64');
  await context.addCookies([{url:api,name:'test_cookie',value:'never-forward'}]);
  page.on('pageerror',e=>errors.push(e.message));
  await context.route('**/*',async route=>{
   const req=route.request(),u=new URL(req.url());
   if(u.origin===origin&&['/config.js','preview.html','continuity.js','index.html','app.js','app.css','erp.js','export.js','catalogue.js','jspdf.js','jszip.js']
     .some(name=>u.pathname===(name[0]==='/'?name:folder+name))){
    const file=path.join(root,u.pathname);
    return route.fulfill({body:fs.readFileSync(file),contentType:types[path.extname(file)]});
   }
   const action=u.pathname.match(/^\/api\/public\/sales-boards\/(offer|submit|image)$/)?.[1];
   if(u.origin!==api||!action||u.search||u.hash){
    errors.push('Unexpected public request '+u.pathname);return route.abort();
   }
   if(req.method()==='OPTIONS')return route.fulfill({headers,status:204});
   calls.push({action,method:req.method(),headers:await req.allHeaders(),body:req.postDataJSON()});
   if(closed)return route.fulfill({headers,status:410,json:{message:'Closed'}});
   if(action==='image')return route.fulfill({headers,contentType:'image/jpeg',body:jpeg});
   if(action==='submit'){record.selected=[0,1];record.submitted='sent';}
   return route.fulfill({headers,json:action==='submit'?{submitted:true}:record});
  });
  await page.goto(url+'#invalid');
  await page.getByText('رابط العرض غير صالح.').waitFor();
  await page.goto(origin+folder+'index.html');
  await page.getByText('هذه الصفحة غير متاحة.').waitFor();
  assert.equal(calls.length,0);
  await page.goto(url+'#'+token);
  await page.locator('#line0 input').waitFor();
  assert.equal(await page.locator('#name').innerText(),record.client);
  assert.equal(await page.locator('#line2 input').isDisabled(),true);
  await page.locator('.photo img').scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>document.querySelector('.photo img')?.naturalWidth>0);
  assert.match(await page.locator('.photo img').getAttribute('src'),/^blob:/);
  await page.locator('#line0 input').check();
  await page.locator('#send').click();
  await page.locator('#submit').click();
  await page.locator('#message.good').waitFor();
  assert.equal(await page.locator('#bar').isVisible(),false);
  assert.deepEqual(calls.filter(c=>c.action==='submit').map(c=>c.body),[{token,selected:[0,1],itemCount:3}]);
  assert.ok(calls.some(c=>c.action==='image'));
  closed=true;
  await page.reload();
  await page.getByText(/العرض مغلق أو الرابط غير صالح/).waitFor();
  assert.equal(await page.locator('#offer').isVisible(),false);
  assert.equal(calls.at(-1).action,'offer');
  for(const call of calls){
   assert.equal(call.method,'POST');
   assert.match(call.headers['content-type'],/^application\/json/);
   for(const name of ['referer','cookie','authorization','x-csrf-token','x-mosh-account'])assert.equal(call.headers[name],undefined,name);
   if(call.action!=='submit')assert.deepEqual(call.body,call.action==='image'?{token,index:0}:{token});
  }
  assert.deepEqual(errors,[]);
  console.log('PASS public link, anonymous image, paired submission, denial, closure');
 }finally{await context.close();}
}
async function verifyZoom(page,frame,key){
 const zoom=frame.locator('#stockZoom'),search=frame.locator('#q'),list=frame.locator('#stockScroll');
 const pick=frame.locator('[data-pick="b1f0"]'),workspace=page.locator('#salesBoardsWorkspace');
 if(key==='gm'){
   await frame.locator('[data-a="range"]').click();
   const cycle=Number(await frame.locator('#cycleList input:checked').inputValue());
   await frame.locator('#cycleList input[value="'+(cycle+1)+'"]').check();
   await frame.locator('#rangeApply').click();
   await frame.locator('.planGrid').waitFor();
 }
 const term=key==='executive'?'M0':'M0001';
 await search.fill(term);
 const dates=await frame.locator('.planDate').allTextContents();
 if(key==='gm')assert.equal(dates.length,2);
 const offset=key==='executive'?240:0;
 if(offset)await list.evaluate((el,y)=>{el.scrollTop=y;},offset);
 const original=await workspace.boundingBox();
 async function check(expanded){
   await frame.locator('#stockZoom[aria-pressed="'+expanded+'"]').waitFor();
   assert.equal((await zoom.textContent()).trim(),expanded?'تصغير الجدول':'تكبير الجدول');
   assert.equal(await search.inputValue(),term);
   assert.equal(await frame.locator('.head').isVisible(),!expanded);
   assert.equal(await frame.locator('.finder').isVisible(),!expanded);
   assert.equal(await frame.locator('#foot').isVisible(),true);
   assert.equal(await frame.locator('[data-a="filters"]').isVisible(),true);
   assert.deepEqual(await frame.locator('.planDate').allTextContents(),dates);
   if(key==='gm'){
     const slots=frame.locator('[data-slot="b1f0"]');
     assert.equal(await slots.nth(0).isChecked(),true);
     assert.equal(await slots.nth(1).isChecked(),false);
   }else assert.equal(await pick.isChecked(),true);
   if(offset)assert.equal(await list.evaluate(el=>el.scrollTop),offset);
 }
 await check(false);
 await zoom.click();
 await page.waitForFunction(()=>{
   const r=document.getElementById('salesBoardsWorkspace')?.getBoundingClientRect();
   return r&&Math.abs(r.x)<2&&Math.abs(r.y)<2&&Math.abs(r.width-innerWidth)<2&&Math.abs(r.height-innerHeight)<2;
 });
 await check(true);
 if(key==='admin'){
   await pick.click();assert.equal(await pick.isChecked(),false);
   await pick.click();assert.equal(await pick.isChecked(),true);
   await zoom.click();
 }
 else{
   await frame.locator('[data-a="filters"]').click();
   await frame.locator('#dialog[open]').waitFor();
   await page.keyboard.press('Escape');
   await frame.locator('#dialog').waitFor({state:'hidden'});
   await check(true);
   await zoom.press('Escape');
 }
 await check(false);
 await page.waitForFunction(({width,height})=>{
   const r=document.getElementById('salesBoardsWorkspace')?.getBoundingClientRect();
   return r&&Math.abs(r.width-width)<2&&Math.abs(r.height-height)<2;
 },original);
 await search.fill('');
 console.log('PASS zoom',key);
}
async function verifyBookingDays(browser){
 const context=await browser.newContext({viewport:{width:1550,height:1020},offline:true,serviceWorkers:'block',locale:'ar-SY'});
 try{
  const page=await context.newPage();
  page.setDefaultTimeout(10000);
  const f=await fixture(page,'gm');
  // Keep the initial stock period stable, irrespective of when this test runs.
  await page.clock.setFixedTime(new Date('2027-01-03T10:00:00Z'));
  const item=(face,start,end,status='hold')=>({face,start,end,status,date:'',photo:''});
  const legacy=(id,...items)=>({id,client:'عميل '+id,offer:'',items});
  const confirmed=legacy('confirmed',item('b1f0','2027-01-15','2027-01-28','confirmed'));
  const held=legacy('held',item('b1f0','2027-02-12','2027-02-25'));
  const cycles=legacy('cycles',item('b3f0','2027-01-01','2027-01-14'),item('b3f0','2027-01-15','2027-01-28'));
  f.boards.bookings=[confirmed,held,cycles];
  f.boards.companies.push({...f.boards.companies[0],id:'manual',name:'مالك يدوي',auto:false});
  f.boards.boards[2].company='manual';
  f.boards.manual={'manual@2027-01-01':['b3f0'],'manual@2027-01-15':['b3f0']};
  const frame=page.frameLocator('#salesBoardsWorkspace'),dialog=frame.locator('#dialog'),sub=frame.locator('#sub');
  const stock=frame.locator('#tabs [data-v="stock"]'),book=frame.locator('#tabs [data-v="book"]');
  const save=dialog.locator('[data-a="addHold"]'),confirm=dialog.locator('[data-a="confirmBk"]');
  const yes=sub.locator('[data-a="yes"]'),close=dialog.locator('[data-a="close"]').first();
  const find=id=>f.boards.bookings.find(b=>b.id===id);
  const pick=face=>frame.locator('[data-pick="'+face+'"]');
  const enter=async(form,start,days)=>{
   await form.locator('#bookingStart').fill(start);
   await form.locator('#bookingDays').fill(days);
  };
  const blocked=async(form,button)=>{
   assert.ok(await button.isDisabled());
   assert.ok(await form.locator('#bookingIssue').isVisible());
   assert.ok((await form.locator('#bookingIssue').innerText()).trim());
  };
  const open=async()=>{
   await page.goto(origin,{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>window.MoshSalesBoards&&window.MoshAuth37?.current()?.id&&!document.getElementById('moshEntry36'));
   await page.locator('#appSidebar .nav a[href="?section=sales"]').click();
   await page.locator(byTab('boards')).click();
   await pick('b1f0').waitFor();
  };
  await open();
  await pick('b1f0').check();
  await frame.locator('[data-a="makehold"]').click();
  await dialog.locator('#client').fill('عميل بالأيام');
  await dialog.locator('#durationMode').selectOption('days');
  await enter(dialog,'2027-01-31','٣');
  assert.match(await dialog.locator('#bookingRange').innerText(),/02\/02\/2027/);
  await save.click();
  await confirm.waitFor();
  const direct=f.boards.bookings[0];
  assert.equal(direct.durationMode,'days');
  assert.deepEqual(direct.items,[item('b1f0','2027-01-31','2027-02-02')]);
  await confirm.click();
  assert.equal(await sub.locator('#durationMode').count(),0);
  assert.equal(await sub.locator('#bookingStart').inputValue(),'2027-01-31');
  assert.equal(await sub.locator('#bookingDays').inputValue(),'3');
  // Both endpoints are inclusive. Adjacent dates remain usable.
  await enter(sub,'2027-01-28','2');
  await blocked(sub,yes);
  assert.ok((await sub.locator('#bookingIssue').innerText()).includes(confirmed.client));
  await enter(sub,'2027-02-11','2');
  await blocked(sub,yes);
  assert.ok((await sub.locator('#bookingIssue').innerText()).includes(held.client));
  await enter(sub,'2027-01-29','13');
  await yes.click();
  await dialog.locator('[data-a="confirmationPdf"]').waitFor();
  assert.deepEqual(find(direct.id).items,[item('b1f0','2027-01-29','2027-02-10','confirmed')]);
  assert.deepEqual(find(confirmed.id),confirmed);
  assert.deepEqual(find(held.id),held);
  await close.click();
  await stock.click();
  await frame.locator('[data-a="next"]').click();
  await frame.locator('[data-a="next"]').click();
  await frame.locator('[data-face="b1f0"] [data-a="otherDays"]').click();
  await dialog.locator('#client').fill('حجز ملاصق');
  await enter(dialog,'2027-02-10','1');
  await blocked(dialog,save);
  await enter(dialog,'2027-02-11','1');
  await save.click();
  await confirm.waitFor();
  assert.deepEqual(f.boards.bookings[0].items,[item('b1f0','2027-02-11','2027-02-11')]);
  await close.click();

  // Keep the opposite face free. A pending hold has no invented cycle dates,
  // including after loading the saved record in a fresh workspace.
  await stock.click();
  await frame.locator('#draftMode').selectOption('separate');
  await pick('b2f0').check();
  await frame.locator('[data-a="makehold"]').click();
  await dialog.locator('#client').fill('حجز مؤقت');
  await dialog.locator('#durationMode').selectOption('pending');
  await save.click();
  await confirm.waitFor();
  const pending=f.boards.bookings[0];
  assert.equal(pending.durationMode,'pending');
  assert.equal(pending.pairMode,'separate');
  assert.deepEqual(pending.items,[item('b2f0','','')]);
  assert.doesNotMatch(await dialog.innerText(),/\d{2}\/\d{2}\/\d{4}/);
  assert.equal(await dialog.locator('[data-a="ownerpdf"],[data-a="ownerxlsx"]').count(),0);
  await close.click();
  await open();
  await frame.locator('#draftMode').selectOption('separate');
  await frame.locator('[data-face="b2f0"] .status.hold').waitFor();
  await frame.locator('[data-face="b2f1"] .status.free').waitFor();
  await pick('b2f1').check();
  await frame.locator('[data-a="makehold"]').click();
  await dialog.locator('#client').fill('طلب آخر');
  await dialog.locator('#durationMode').selectOption('days');
  await enter(dialog,'2028-01-01','1');
  assert.ok(await save.isEnabled());
  await dialog.locator('#formMode').selectOption('together');
  await blocked(dialog,save);
  assert.ok((await dialog.locator('#bookingIssue').innerText()).includes(pending.client));
  await close.click();
  await frame.locator('#clearpick').click();
  await book.click();
  const openPending=frame.locator('[data-a="confirmBk"][data-v="'+pending.id+'"]');
  await openPending.click();
  assert.equal(await sub.locator('#bookingStart').inputValue(),'');
  assert.equal(await sub.locator('#bookingDays').inputValue(),'');
  assert.ok(await yes.isDisabled());
  await enter(sub,'2028-02-29','1');
  await sub.locator('[data-a="subclose"]').first().click();
  assert.equal(f.boards.revision,4);
  assert.deepEqual(find(pending.id),pending);
  await openPending.click();
  await enter(sub,'','1');
  await blocked(sub,yes);
  await sub.locator('#bookingStart').fill('2027-01-07');
  for(const invalid of ['','0','-1','1.5','2e3','9999999']){
   await sub.locator('#bookingDays').fill(invalid);
   await blocked(sub,yes);
  }
  await sub.locator('#bookingDays').fill('١');
  await yes.click();
  await openPending.waitFor({state:'detached'});
  assert.equal(find(pending.id).durationMode,'days');
  assert.deepEqual(find(pending.id).items,[item('b2f0','2027-01-07','2027-01-07','confirmed')]);
  await stock.click();
  await frame.locator('#draftMode').selectOption('separate');
  assert.ok(await pick('b2f0').isDisabled());
  assert.ok(await pick('b2f1').isEnabled());
  await frame.locator('[data-a="next"]').click();
  assert.ok(await pick('b2f0').isEnabled());

  // Existing cycle holds can switch to calendar days or keep their old
  // confirmation behavior, including merged consecutive installation runs.
  await book.click();
  const existing=id=>frame.locator('#cardlist [data-a="confirmBk"][data-v="'+id+'"]');
  await existing('held').click();
  await sub.locator('#durationMode').selectOption('days');
  await enter(sub,'2028-02-28','16');
  assert.match(await sub.locator('#bookingRange').innerText(),/14\/03\/2028/);
  await yes.click();
  await existing('held').waitFor({state:'detached'});
  assert.equal(find('held').durationMode,'days');
  assert.deepEqual(find('held').items,[item('b1f0','2028-02-28','2028-03-14','confirmed')]);
  await existing('cycles').click();
  assert.equal(await sub.locator('#durationMode').inputValue(),'cycles');
  await sub.locator('#durationMode').selectOption('days');
  await enter(sub,'2027-01-14','15');
  assert.ok(await yes.isEnabled());
  await sub.locator('#bookingDays').fill('16');
  await blocked(sub,yes);
  await sub.locator('#durationMode').selectOption('cycles');
  await yes.click();
  await existing('cycles').waitFor({state:'detached'});
  assert.deepEqual(find('cycles'),{...cycles,items:[item('b3f0','2027-01-01','2027-01-28','confirmed')]});
  assert.equal(f.boards.revision,7);
  assert.deepEqual(f.errors,[]);
  console.log('PASS calendar days, undated holds, cancellation, conflicts, manual availability and legacy cycles');
 }finally{await context.close();}
}
async function verifyCatalogue(browser){
 const context=await browser.newContext({offline:true,serviceWorkers:'block',locale:'ar-SY'});
 try{
  const page=await context.newPage();page.setDefaultTimeout(10000);
  const f=await fixture(page,'admin'),state=f.boards;
  state.boards=inventory().boards;
  state.companies.push({...state.companies[0],id:'other',name:'مالك آخر'});
  const untouched=state.boards[2];untouched.company='other';
  await page.goto(origin,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.MoshSalesBoards&&window.MoshAuth37?.current()?.id&&!document.getElementById('moshEntry36'));
  await page.locator('#appSidebar .nav a[href="?section=sales"]').click();
  await page.locator(byTab('boards')).click();
  const frame=page.frameLocator('#salesBoardsWorkspace'),sub=frame.locator('#sub');
  await frame.locator('[data-a="settings"]').click();
  await frame.locator('[data-a="catalogue"]').click();
  const input=frame.locator('#catalogueFile');
  assert.ok(await input.isDisabled());
  const downloaded=page.waitForEvent('download');
  await frame.locator('[data-a="backupCatalogue"]').click();
  const file=await downloaded, doc=JSON.parse(fs.readFileSync(await file.path(),'utf8'));
  assert.deepEqual(doc.boards,state.boards.slice(0,2));
  doc.boards[0].out=true;doc.boards[1].paired=false;
  const confirmed={client:'تجربة',durationMode:'cycles',status:'confirmed',start:'2027-01-01',end:'2027-01-28',faces:['M0002/1']};
  doc.bookings=[confirmed,{...confirmed,client:'حجز سنوي',durationMode:'days',end:'2027-12-31',faces:['M0001/1'],keepMaintenance:true},
   {client:'انتظار',durationMode:'pending',start:'',end:'',status:'hold',faces:['M0002/2']}];
  const upload=data=>input.setInputFiles({name:'catalogue.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
  for(const [bad,why] of [[{...doc,revision:1},'تختلف الشركة'],[{...doc,bookings:[confirmed,confirmed]},'مكرّر'],
       [{...doc,bookings:[{...confirmed,faces:['M0001/1']}]},'خارج الخدمة']]){
   await upload(bad);
   await frame.locator('#toast').filter({hasText:why}).waitFor();
   assert.equal(f.boards.revision,0);
  }
  await upload(doc);
  await sub.locator('[data-a="subclose"]').first().click();
  assert.equal(f.boards.revision,0);
  await upload(doc);
  assert.match(await sub.innerText(),/غير جاهز للتركيب/);
  await sub.locator('[data-a="yes"]').click();
  await frame.locator('#dialog').waitFor({state:'hidden'});
  assert.equal(f.boards.revision,1);
  assert.deepEqual(f.boards.boards.find(b=>b.company==='other'),untouched);
  assert.equal(f.boards.boards.find(b=>b.out).bookingDuringMaintenance,true);
  assert.equal(new Set(f.boards.bookings.flatMap(b=>b.items.map(t=>t.face))).size,3);
  assert.deepEqual(f.boards.bookings.map(b=>b.items[0].end),['2027-01-28','2027-12-31','']);
  await frame.locator('[data-a="settings"]').click();
  assert.equal(await frame.locator('[data-a="catalogue"]').count(),0);
  assert.deepEqual(f.errors,[]);
  console.log('PASS backup, preview, cancel, revision, maintenance, face mapping and single-company import');
 }finally{await context.close();}
}
async function verify(browser,key){
 if(key==='catalogue')return verifyCatalogue(browser);
 if(key==='days')return verifyBookingDays(browser);
 if(key==='public')return verifyPublic(browser);
 if(key==='permissions')return verifyAccountPermission(browser);
 const context=await browser.newContext({viewport:{width:1550,height:1020},offline:true,serviceWorkers:'block',locale:'ar-SY'});
 const page=await context.newPage();
 page.setDefaultTimeout(10000);
 const f=await fixture(page,key);
 try{
  await page.goto(origin,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#appShell')&&!document.getElementById('moshEntry36'),null,{timeout:30000});
  const [name,isRoot,hasSales,allowed]=profiles[key];
  const nav=page.locator('#appSidebar .nav a[href="?section=sales"]'),shortcut=page.locator('#salesBoardsOnlyNav');
  const tab=page.locator(byTab('boards')),frame=page.frameLocator('#salesBoardsWorkspace');
  if(hasSales){
    await nav.click();
    await page.locator('#salesApp.active').waitFor();
    // All Sales fixtures have package access. Wait until department actions are mounted.
    await page.locator(byTab('customerPackages')).waitFor({state:'attached'});
    assert.equal(await page.locator(byTab('subtasks')).count(),0);
    assert.equal(await page.locator(byTab('personal')).count(),key==='sales'?1:0);
    assert.equal(await shortcut.isVisible(),false);
  }
  if(!allowed){
    assert.equal(await tab.isVisible(),false);
    assert.equal(await shortcut.isVisible(),false);
    assert.equal(await page.evaluate(()=>window.MoshSalesBoards.open()),false);
    assert.equal(await page.locator('#salesBoardsWorkspace').count(),0);
    const direct=await context.newPage();
    direct.setDefaultTimeout(10000);
    direct.on('pageerror',e=>f.errors.push(e.message));
    await direct.goto(origin+'/pages/sales-boards/index.html',{waitUntil:'load'});
    await direct.getByText('هذه الصفحة غير متاحة.').waitFor();
    await direct.close();
    assert.equal(f.operations.length,0);
  }else{
    if(hasSales)await tab.click();
    else {assert.equal(await nav.isVisible(),false);await shortcut.click();}
    const pick=frame.locator('[data-pick="b1f0"]');
    if(key==='admin'){
      await frame.locator('[data-a="settings"]').click();
      const sample=inventory();
      sample.companies[0].name='ميديا أب';
      sample.offers=[{id:'do-not-import'}];
      const source='<script>window.MOSH_LOCAL='+JSON.stringify(sample)+';window.MOSH_PREVIEW="";throw new Error("must never execute")</script>';
      await frame.locator('#starterFile').setInputFiles({name:'sample.html',mimeType:'text/html',buffer:Buffer.from(source)});
      await frame.locator('#sub [data-a=yes]').click();
      await pick.waitFor();
      assert.equal(f.boards.revision,1);
      assert.equal(f.boards.offers.length,0);
      assert.equal(f.boards.boards.length,3);
      await frame.locator('[data-a="settings"]').click();
      await frame.locator('#dialog[open]').waitFor();
      assert.equal(await frame.locator('#starterFile').count(),0);
      await frame.locator('#dialog [data-a="close"]').first().click();
      console.log('PASS private catalogue import and duplicate prevention');
    }
    await pick.waitFor();
    assert.equal(await frame.locator('#stockBody tr').count(),f.boards.boards.reduce((n,b)=>n+b.faces.length,0));
    assert.ok(f.operations.includes('GET /api/sales/boards/state'));
    await pick.click();assert.equal(await pick.isChecked(),true);
    await verifyZoom(page,frame,key);
    if(process.env.MOSH_QA_SCREENSHOT)await page.screenshot({path:path.join(__dirname,key+'.png')});
    if(key==='admin'){
      await page.locator(byTab('customerPackages')).click();
      const dialog=page.locator('#customerPackagesDialog');
      await dialog.waitFor();await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
      assert.equal(await pick.isChecked(),true,'Selection lost opening packages');
      await frame.locator('[data-a="makeoffer"]').click();
      await frame.locator('#client').fill('عميل تجريبي');
      await frame.locator('[data-a="saveOffer"]').click();
      await frame.locator('#review').waitFor();
      assert.equal(f.boards.revision,2);assert.equal(f.boards.offers.length,1);
      assert.equal(f.boards.offers[0].client,'عميل تجريبي');assert.equal(f.boards.offers[0].items.length,1);
      assert.equal(f.boards.offers[0].items[0].face,'b1f0');
    }else if(key==='gm'){
      await frame.locator('[data-pick="b2f0"]').click();
      assert.equal(await frame.locator('[data-pick="b2f1"]').isChecked(),true);
      await frame.locator('#clearpick').click();
      assert.equal(await frame.locator('[data-pick]:checked').count(),0);
      f.revoke();
      // Trigger a normal revision poll after a synthetic server-side revocation.
      await page.locator('#salesBoardsWorkspace').waitFor({state:'detached',timeout:16000});
      assert.equal(await tab.isVisible(),false);
    }else{
      await frame.locator('#clearpick').click();
      await page.locator('#closeSalesBoardsOnly').click();
      await page.locator('#salesBoardsWorkspace').waitFor({state:'detached'});
    }
  }
  assert.deepEqual(f.errors,[]);
  console.log('PASS',key,name,JSON.stringify(f.operations));
 }catch(e){
  const snapshot=await page.evaluate(()=>({text:document.body.innerText.slice(0,470),visibleSales:window.MoshAuth37?.canModule('sales','view'),
    grants:window.MoshApi?.user?.canManageSalesBoards,ready:window.MoshSalesBoards?.available(),
    tab:document.querySelector('#m15Tabs_sales')?.innerText.slice(0,420),
    frame:document.querySelector('#salesBoardsWorkspace')?.contentDocument?.body?.innerText.slice(0,630)})).catch(()=>null);
  console.error('FAIL',key,{snapshot,operations:f.operations,errors:f.errors,failed:f.failed.slice(0,10)});
  if(process.env.MOSH_QA_SCREENSHOT)await page.screenshot({path:path.join(__dirname,key+'-error.png')}).catch(()=>{});
  throw e;
 }finally{await context.close();}
}
module.exports={verify,fixture,bootstrap,inventory};
if(require.main===module)(async()=>{
 const {chromium}=require(process.env.CI ? 'playwright-core' : 'playwright');
 const browser=await chromium.launch({...(process.env.MOSH_BROWSER_PATH?{executablePath:process.env.MOSH_BROWSER_PATH}:{channel:process.env.MOSH_TEST_BROWSER||'chrome'}),headless:true,
   args:['--disable-background-networking','--disable-component-update','--disable-domain-reliability','--disable-sync','--no-first-run','--host-resolver-rules=MAP * ~NOTFOUND']});
 try{
  const chosen=process.argv.slice(2);
  for(const key of chosen.length?chosen:[...Object.keys(profiles),'public','permissions','days','catalogue'])await verify(browser,key);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
