// Real marketing workspace with isolated application data and HTTP responses.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {setup,origin}=require('./manager_distribution.cjs');

function prepare({state,user,roles},role){
 const employee=role!=='manager',restricted=role==='restricted';
 const access={view:!restricted,running:true,details:!restricted,status:true,
   list:role==='manager'||role==='reader',edit:role==='manager',dashboard:!employee};
 Object.assign(user,{employeeId:employee?'C':'M',department:'التسويق',name:'موظف التسويق',roleId:employee?'role_employee':'role_manager',
   marketingTasksOnly:restricted,canTrackMarketingCustomers:!restricted,taskScope:employee?'mine':'department',
   moduleOverrides:{marketing:access,dashboard:{view:true,dashboard:true}},canReceiveSocialTasks:true});
 roles.push({id:user.roleId,scope:employee?'department_limited':'department',scopeActions:access,taskScope:user.taskScope});
 state.departmentManagers={'التسويق':'M'};
 state.customers=['مقهى ورد','دار ألوان','مكتبة اللوز'].map((name,i)=>({
  name,id:'c'+i,_version:1,active:true,industry:'مقهى',marketingProfile:{
   discoveryQuestions:Array.from({length:15},(_,j)=>({id:'Q'+j,custom:true,question:'سؤال العميل '+j,
    answer:j<(i===1?15:i===0?13:0)?'إجابة العميل':'',internalNote:'ملاحظة داخلية خاصة'})),
   guide:Object.fromEntries(['brandEssence','audience','tone','keyMessages','likes','dislikes','competitors','colors']
     .map(k=>[k,i===2?'':'نص تجريبي'])),
   plans:i===2?[]:[{id:'plan'+i,title:'خطة أولى',status:i===1?'approved':'draft'}],
   notes:[],interactions:[{id:'i',type:'اتصال هاتفي',summary:'اتصال الفرع',occurredAt:'2026-01-01T10:00:00Z'}]}}));
 state.salesTasks.splice(0,state.salesTasks.length,{id:'task1',customerId:'c0',title:'واجهة المقهى',customer:'مقهى ورد',
   taskNo:'TASK/234',assigneeId:user.employeeId,assignee:user.name,department:'التسويق',status:'in_progress',employeeState:'received',_version:1});
}
async function run(browser,role,width){
 const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width,height:940}});
 page.setDefaultTimeout(6000);
 const errors=[];
 page.on('pageerror',err=>errors.push(err.message));
 const data=await setup(page,boot=>prepare(boot,role));
 const received=[];
 await page.route('**/api/r29/customers**',r=>{
  received.push(r.request().url());
  const customer={id:'c0',ordinal:1,name:'مقهى ورد'};
  const payload=r.request().url().endsWith('/work')?{customer,tasks:[{id:'t1',title:'تصميم شعار',department:'التصميم',
    status:'in_progress',assignee:'المصمم',employeeState:'working'}]}:{items:[customer],page:1,pages:1,total:1,canTrackTasks:true};
  return r.fulfill({json:{success:true,data:payload}});
 });
 try{
  await page.goto(origin+'/?section=marketing');
  await page.locator('#marketingApp.active').waitFor();
  await page.waitForFunction(()=>window.MoshR29&&window.MoshMarketingV34&&window.MoshAuth37?.current());
  const host=page.locator('#auth38EmployeeTasksHost_marketing');
  const main=page.locator('#marketingExecContentV33');
  if(role==='restricted'){
   await host.waitFor();
   assert.equal(await host.locator('[data-client-profiles],[data-client-surveys],[data-r29="customers"]').count(),0);
   assert.deepEqual(received,[]);
   return;
  }
  if(role==='reader'){
   await host.locator('[data-client-profiles]').click();
   await page.waitForTimeout(1600); // Navigation enforcement must leave the employee's open profile in place.
   assert(await host.isHidden());
  }else await page.evaluate(()=>window.MoshMarketingV33.openDashboard());
  await main.waitFor();
  const row=main.locator('tr[data-id=c0]');
  await row.waitFor();
  assert.equal(await row.locator('bdi[dir=ltr]').last().textContent(),'80%');
  assert.equal(await main.locator('.mk-client-high').count(),1);
  assert.equal(await main.locator('.mk-client-low').count(),1);
  const search=main.locator('.r371-customer-toolbar input');
  await search.pressSequentially('مقهى ورد');
  assert.equal(await main.locator('tr[data-id]').count(),1);
  assert.equal(await search.inputValue(),'مقهى ورد');
  await row.locator('[data-client-progress]').click();
  const dlg=page.locator('#mkClientProgress');
  await dlg.waitFor();
  assert.equal(await dlg.locator('li').count(),2);
  assert.match(await dlg.innerText(),/13\/15/);
  assert.match(await dlg.innerText(),/15\/30/);
  assert.doesNotMatch(await dlg.innerText(),/ملاحظة داخلية خاصة/);
  await page.keyboard.press('Escape');
  await dlg.waitFor({state:'detached'});
  await main.locator('[data-r29="customers"]').click();
  await page.locator('#r29Customers [data-r29="customer-work"]').click();
  const work=page.locator('#r29TaskList');
  await work.getByText('تصميم شعار').waitFor();
  assert.match(await work.innerText(),/قيد العمل/);
  assert.equal(await work.locator('[data-r29="task-original"]').count(),0);
  await page.keyboard.press('Escape');await page.keyboard.press('Escape');
  await row.getByText('فتح الملف',{exact:true}).first().click();
  await main.locator('.mk33-client-head').waitFor();
  await main.locator('.mk33-step[onclick*="guide"]').click();
  const likes=main.locator('[data-guide=likes]');
  await likes.waitFor();
  assert.equal(await likes.evaluate(el=>el.readOnly),role==='reader');
  await main.locator('.mk34-follow-step').click();
  await main.locator('h2').getByText('سجل التواصل').first().waitFor();
  if(role==='manager')await main.locator('#mk34Summary').fill('مسودة جديدة');
  await main.locator('#mk34ListSearch').fill('اتصال');
  if(role==='manager')assert.equal(await main.locator('#mk34Summary').inputValue(),'مسودة جديدة');
  await main.locator('.mk33-btn[onclick*="openDashboard"]').click();
  await row.waitFor();
  if(role==='reader'){
   await main.locator('[data-client-back]').click();
   await host.waitFor();
   assert(await main.isHidden());
  }
  assert.deepEqual(data.writes,[]);
  assert.equal(received.length,2);
  assert.deepEqual(errors,[]);
 }catch(e){console.error(role,width,errors,await page.locator('#marketingApp').innerText().then(t=>t.slice(0,320)));throw e}
 finally{await page.close()}
}
module.exports={prepare};
if(require.main===module)(async()=>{
 const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true,
  args:['--disable-background-networking','--disable-component-update','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND']});
 try{
  await run(browser,'manager',1440);
  await run(browser,'reader',390);
  await run(browser,'restricted',1440);
  console.log('PASS marketing customer profiles, contact history, progress and permissions');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
