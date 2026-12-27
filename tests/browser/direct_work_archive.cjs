// The real archive UI against a read-only, isolated API fixture.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {setup,origin}=require('./manager_distribution.cjs');

async function check(browser,width){
  const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width,height:900},
    hasTouch:width<600,isMobile:width<600,timezoneId:'America/New_York'});
  page.setDefaultTimeout(8000);
  const errors=[],reads=[],writes=[];
  page.on('pageerror',e=>errors.push(e.message));
  await setup(page,({user})=>Object.assign(user,{username:'mosh_admin',isRoot:true,roleId:'app_programmer',taskScope:'all'}));
  const employees=[{id:'D',name:'موظف التصميم',department:'التصميم'},{id:'M',name:'مدير الاختبار',department:'المونتاج'}];
  const startedAt=Date.parse('2026-12-26T22:15:00Z'),endedAt=startedAt+3600000;
  const items=Array.from({length:21},(_,i)=>({
    id:String(i),employeeId:'D',employeeName:employees[0].name,department:'التصميم',
    title:i===0?'متابعة التعليقات':'مهام مساعدة '+i,description:'مراجعة <img src=x> الطلبات',assignedBy:'مدير الاختبار',
    billable:i!==1,startedAt,endedAt,durationMs:2700000
  }));
  let late,fail=false;
  await page.route(origin+'/api/direct-work-archive?*',async route=>{
    if(route.request().method()!=='GET')writes.push(route.request().method());
    const query=Object.fromEntries(new URL(route.request().url()).searchParams);
    reads.push(query);
    if(query.q==='slow')await new Promise(resolve=>{late=resolve});
    if(fail)return route.fulfill({status:403,json:{success:false,message:'غير مسموح'}});
    const perPage=Number(query.perPage),pageNumber=Number(query.page);
    const rows=query.q==='empty'?[]:query.q==='slow'?[{...items[0],title:'Stale'}]:
      query.q?[items[1]]:items.slice((pageNumber-1)*perPage,pageNumber*perPage);
    return route.fulfill({json:{success:true,data:{
      items:rows,total:query.q?rows.length:items.length,durationMs:query.q?rows.length*2700000:93603000,
      page:pageNumber,perPage,employees,timeZone:'Asia/Damascus'
    }}});
  });
  try{
    await page.goto(origin);
    await page.waitForFunction(()=>window.MoshDirectWorkArchive&&!document.getElementById('moshEntry36'));
    await page.evaluate(()=>goApp('archive'));
    const tab=page.locator('#archiveTabDirect'),host=page.locator('#archiveDirectContent');
    const rows=host.locator('.da-item'),field=name=>host.locator('[name="'+name+'"]');
    const loaded=()=>host.locator('[data-count]').waitFor();
    await tab.waitFor();
    assert.equal(reads.length,0,'no history request until selected');
    await tab.click();await loaded();
    assert.equal(await tab.getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('#archiveTaskListsContent').isVisible(),false);
    assert.equal(await rows.count(),20);
    assert.equal(await host.locator('[data-count]').innerText(),'21');
    assert.equal(await host.locator('[data-duration]').innerText(),'26:00:03');
    assert.equal(await rows.first().locator('.da-duration').innerText(),'00:45:00');
    assert.match(await rows.first().locator('.da-date').innerText(),/27\/12\/2026.*02:15/);
    assert.match(await rows.first().locator('.da-request').innerText(),/طُلبت فوترة/);
    await rows.first().locator('summary').click();
    assert.match(await rows.first().locator('dl').innerText(),/مراجعة <img src=x> الطلبات/);
    assert.equal(await host.locator('img').count(),0);
    assert.ok(await host.evaluate(n=>n.scrollWidth<=n.clientWidth+1&&[...n.querySelectorAll('.da-filters,.da-item,.da-summary')].every(el=>el.scrollWidth<=el.clientWidth+1)),'archive fits the viewport');
    await host.locator('button[data-page="2"]').click();await loaded();
    assert.equal(await rows.count(),1);
    assert.equal(reads.at(-1).page,'2');
    await field('employeeId').selectOption('D');
    await field('from').fill('2026-12-27');
    await field('to').fill('2026-12-25');
    await host.locator('[role=alert]').waitFor();
    await field('to').fill('2026-12-28');
    await field('billable').selectOption('0');
    await field('q').fill('slow');
    await page.waitForRequest(req=>req.url().includes('q=slow'));
    await field('q').fill('مساعدة');
    await loaded();
    assert.deepEqual(reads.at(-1),{page:'1',perPage:'20',employeeId:'D',from:'2026-12-27',to:'2026-12-28',q:'مساعدة',billable:'0'});
    const completed=page.waitForResponse(r=>r.url().includes('q=slow'));
    late();await completed;
    assert.equal(await rows.count(),1);
    assert.match(await rows.first().innerText(),/مهام مساعدة 1/);
    assert.equal(await host.locator('[data-duration]').innerText(),'00:45:00');
    await field('q').fill('empty');await loaded();
    assert.equal(await rows.count(),0);
    await host.locator('[data-clear]').click();await loaded();
    assert.deepEqual(reads.at(-1),{page:'1',perPage:'20'});
    await page.evaluate(()=>{
      document.documentElement.setAttribute('data-mosh-theme','light');
      document.documentElement.lang='en';
      document.dispatchEvent(new CustomEvent('mosh:interface-language',{detail:{language:'en'}}));
    });
    await loaded();
    assert.match(await host.innerText(),/Billing requested/);
    assert.ok(await host.evaluate(n=>n.scrollWidth<=n.clientWidth+1));
    fail=true;await page.evaluate(()=>refreshCurrentArchiveSection());
    await host.locator('[role=alert]').waitFor();
    assert.equal(await rows.count(),0);
    assert.equal(await field('employeeId').locator('option').count(),1);
    fail=false;
    await page.evaluate(()=>refreshCurrentArchiveSection());await loaded();
    await page.locator('#archiveTabTasks').click();
    assert.equal(await host.locator('form').count(),0);
    await tab.click();await loaded();
    await page.evaluate(()=>goApp('dashboard'));
    assert.equal(await host.locator('form').count(),0);
    assert.deepEqual(writes,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS side task archive',width);
  }finally{late?.();await page.close()}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-sync','--disable-component-update','--host-resolver-rules=MAP * ~NOTFOUND']});
  try{for(const width of [1440,390])await check(browser,width)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
