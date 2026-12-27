// Offline personal log for tasks no longer included in the current employee's inbox.
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
const {fixture,origin,now,timeZone}=require('./work_board.cjs');
const output=process.argv[2],date='2026-12-27';
const at=clock=>Date.parse(date+'T'+clock+'+03:00');
function task(id,taskTitle,customer,start,end){
  return {kind:'task',taskId:id,taskNo:'TASK/00'+id,taskTitle,customer,startAt:at(start),endAt:at(end)};
}
const activities=[
  task('428','ريل افتتاح المعرض','نيكست إكسبو','09:00:00','10:04:46'),
  task('429','منشور رقم 8 — عروض شهر كانون الأول','استوديو نور','10:04:46','10:19:02'),
  task('430','تصميم غلاف الكتيّب','شركة الأفق','10:19:02','10:31:45'),
  {kind:'break',startAt:at('10:31:45'),endAt:at('10:41:45')},
  task('431','منشور رقم 6 — قائمة الشتاء','مطعم الياسمين','10:41:45','10:54:13'),
  task('432','تصميم غلاف الكتيّب','فندق الشام','10:54:13','10:58:58'),
  task('433','تعديل ألوان الهوية البصرية','شركة الأفق','10:58:58','11:00:06')
];
const backgroundActivities=[task('434','معالجة الصور','استوديو نور','09:28:00','09:37:28')];
async function check(browser,mobile){
  const width=mobile?390:1440,height=mobile?890:1060;
  const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width,height},locale:'ar-SY',
    timezoneId:timeZone,colorScheme:'dark',reducedMotion:'reduce',isMobile:mobile,hasTouch:mobile});
  page.setDefaultTimeout(10000);
  const errors=[],opens=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',req=>{if(/\/api\/tasks\/(428|429|430|431|432|433|434)/.test(req.url()))opens.push(req.url())});
  await page.clock.setFixedTime(new Date(now));
  await page.addInitScript(()=>Object.defineProperty(navigator,'onLine',{get:()=>true}));
  const writes=await fixture(page,({state})=>{
    state.salesTasks.length=0;
    state.workEvidence['id:D'].startedAt=at('09:00:00');
  });
  const report={date,timeZone,employeeId:'D',asOf:now,live:true,complete:true,issues:[],coverage:[],workSlots:[],
    attendance:[{date,inTime:'09:00',outTime:'11:00:06'}],activities,backgroundActivities};
  let legacy=false;
  await page.route(origin+'/api/workday*',route=>route.fulfill({json:{success:true,data:{serverNow:now,timeZone,
    workday:legacy?{...report,activities:[{...activities[0],taskTitle:'<strong>تصميم</strong>',taskNo:'',customer:''}]}:report}}}));
  try{
    await page.goto(origin);
    await page.locator('#workBoard').waitFor();
    await page.evaluate(()=>MoshWorkdesk50.showLog());
    const dialog=page.locator('#wd50LogDialog');
    const list=dialog.locator('#wd50LogTasks'),daily=dialog.locator('#wd50LogRows');
    await list.getByText('TASK/00430',{exact:true}).waitFor();
    const rows=list.locator('.wd50-log-task');
    assert.equal(await rows.count(),6);
    assert.equal(await rows.nth(2).locator('td').last().innerText(),'00:12:43');
    assert.equal(await rows.nth(4).locator('td').last().innerText(),'00:04:45');
    for(const [i,t] of activities.filter(t=>t.kind==='task').entries()){
      const inList=await rows.nth(i).innerText(),line=await daily.locator('[data-kind=task]').nth(i).innerText();
      for(const part of [t.taskTitle,t.taskNo,t.customer]){
        assert.ok(inList.includes(part),part);assert.ok(line.includes(part),part);
      }
    }
    assert.match(await daily.locator('[data-kind=background]').innerText(),/TASK\/00434/);
    assert.equal(await list.locator('a,button,[role=button]').count(),0);
    await rows.nth(2).locator('b').click();
    assert.ok(await dialog.isVisible());
    for(const w of mobile?[320,360,width]:[690,960,width]){
      await page.setViewportSize({width:w,height});
      const overflow=await dialog.evaluate(el=>[el,...el.querySelectorAll('#wd50LogTasks,.wd50-log-task,.wd50-log-task td,.wd50-log-label,.wd50-table-wrap')]
        .filter(n=>n.scrollWidth>n.clientWidth+2).map(n=>[n.tagName,n.id,n.clientWidth,n.scrollWidth]));
      assert.deepEqual(overflow,[],'overflow '+w);
    }
    if(output){
      await dialog.evaluate(el=>{el.scrollTop=0});
      await dialog.screenshot({path:path.join(output,'daily-log-'+width+'.png')});
    }
    legacy=true;
    await page.evaluate(()=>MoshWorkdesk50.loadReport(undefined,true));
    assert.equal(await list.locator('strong').count(),0);
    assert.match(await list.innerText(),/<strong>تصميم<\/strong>/);
    // No attendance. A first-day worker has explicit, live workday coverage.
    legacy=false;
    const window={startAt:at('09:00:00'),endAt:now,open:true};
    Object.assign(report,{attendance:[],complete:false,historyPartial:true,coverage:[window],workdayWindows:[window]});
    const checkIdle=async expected=>{
      await page.evaluate(()=>MoshWorkdesk50.render());
      await page.waitForFunction(value=>document.querySelector('[data-wb-total="waste"]')?.textContent===value,expected);
      assert.equal(await daily.locator('[data-kind=waste] td').last().innerText(),expected);
      assert.ok((await dialog.locator('#wd50LogMetrics').innerText()).includes(expected));
      assert.equal(await page.evaluate(()=>MoshWorkdesk50.report().presenceMs),0);
    };
    await page.evaluate(()=>MoshWorkdesk50.loadReport(undefined,true));
    await checkIdle('00:41:54');
    await page.clock.setFixedTime(new Date(now+10000));
    await checkIdle('00:42:04');
    // End of the employee's workday, no punch-out required.
    assert.equal(await page.evaluate(end=>{
      Object.assign(state.workEvidence['id:D'],{mode:'off',endedAt:end});
      return MoshWorkdesk50.report().wasteKnown;
    },now),false,'do not extend an old open shift after ending work');
    report.workdayWindows=[{...window,open:false}];
    await page.evaluate(()=>MoshWorkdesk50.loadReport(undefined,true));
    await page.clock.setFixedTime(new Date(now+600000));
    await checkIdle('00:41:54');
    assert.deepEqual(opens,[]);assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);
    console.log('PASS personal log',width);
  }finally{await page.close()}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-sync',
    '--disable-component-update','--host-resolver-rules=MAP * ~NOTFOUND']});
  try{await check(browser,false);await check(browser,true)}finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
