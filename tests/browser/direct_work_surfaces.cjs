// Real views with a synthetic running assignment. No employee accounts or API writes.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {origin,setup} = require('./manager_distribution.cjs');

const now = Date.parse('2026-12-23T09:10:00+03:00');
const start = now - 7 * 60000;

(async () => {
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    const page = await browser.newPage({offline:true,serviceWorkers:'block',timezoneId:'Asia/Damascus'});
    const errors = [], writes = [];
    page.on('pageerror',err=>errors.push(err.message));
    page.on('request',req=>{
      if (req.method()!=='GET' && !new URL(req.url()).pathname.startsWith('/api/auth/')) writes.push(req.url());
    });
    page.setDefaultTimeout(7500);
    await page.clock.setFixedTime(new Date(now));
    await page.addInitScript(()=>Object.defineProperty(navigator,'onLine',{get:()=>true}));
    await setup(page,({user,state})=>{
      user.moduleOverrides.admin={view:true,dashboard:true};
      state.workEvidence['id:M']={id:'id:M',employeeId:'M',mode:'active',noWork:false,directWork:true,
        directWorkAt:start,startedAt:start-60000,updatedAt:start,pausedTaskId:'',_version:1};
    });
    // Legacy workdays have no parallel slots. Break still requires a side-work note there.
    await page.route('**/api/workday*',route=>route.fulfill({json:{success:true,data:{serverNow:now,
      workday:{employeeId:'M',date:'2026-12-23',timeZone:'Asia/Damascus',asOf:now,live:true,
        activities:[{id:'run',kind:'direct',startAt:start,endAt:now,open:true}],attendance:[],issues:[]}
    }}}));
    await page.route('**/api/r24/admin/overview',route=>route.fulfill({json:{success:true,data:{
      employees:[
        {id:'M',name:'مدير الاختبار',department:'التصميم',status:'direct',sinceAt:start},
        {id:'A',name:'موظف آخر',department:'المونتاج',status:'untracked',sinceAt:start}
      ],totals:{direct:1,untracked:1}
    }}}));
    await page.goto(origin);
    await page.waitForFunction(()=>window.MoshMini18 && !document.getElementById('moshEntry36'));
    await page.evaluate(()=>{
      MoshApi.serverClockConfirmed=true;
      MoshMini18.show();
    });
    assert.equal(await page.locator('#mini18Status').innerText(),'أُنجز مهمة جانبية');
    assert.equal(await page.locator('#mini18End').innerText(),'انتهيت من العمل اليوم');
    assert.equal(await page.locator('#mini18Timer').innerText(),'00:07:00');
    assert.equal(await page.locator('#mini18Direct').isVisible(),false);
    assert.equal(await page.locator('#mini18Primary').innerText(),'إنهاء المهمة الجانبية');
    await page.locator('[data-mini18="compact"]').click();
    assert.equal(await page.locator('#mini18CompactTimer').innerText(),'00:07:00');
    await page.locator('[data-mini18="expand"]').click();
    for (const id of ['mini18Primary','mini18Break','mini18NoWork','mini18End']) {
      await page.locator('#'+id).click();
      const dialog=page.locator('#wdDirectEnd[open]');
      await dialog.waitFor();
      assert.equal(await dialog.locator('textarea:required,input[type=text]:required').count(),2);
      assert.equal(await dialog.locator('[name=billable]:required').count(),2);
      await dialog.locator('footer [data-r19-close]').click();
      await dialog.waitFor({state:'hidden'});
      assert.equal(await page.evaluate(()=>MoshWorkdesk50.miniSnapshot().kind),'direct');
    }
    await page.evaluate(()=>MoshMini18.hide());
    await page.locator('#appSidebar [href="?section=admin"]').click();
    const directCard=page.locator('#r24AdminRoot [data-status="direct"]');
    await directCard.waitFor();
    assert.equal(await directCard.locator('b').innerText(),'1');
    await directCard.click();
    const rows=page.locator('#r24EmployeeList tbody tr');
    await rows.first().waitFor();
    assert.equal(await rows.count(),1);
    assert.match(await rows.innerText(),/مهمة جانبية/);
    assert.match(await rows.innerText(),/مدير الاختبار/);
    assert.equal(await rows.locator('[data-r24="task"]').count(),0);
    await page.evaluate(()=>openWorkProofAdmin());
    const legacy=await page.locator('#adminWorkProofContent .work-proof-row').filter({hasText:'مدير الاختبار'}).textContent();
    assert.match(legacy,/مهمة جانبية/);
    assert.doesNotMatch(legacy,/بدون مهمة نشطة/);
    await page.setViewportSize({width:390,height:720});
    await page.goto(origin+'/?moshMini=1');
    await page.waitForFunction(()=>window.MoshMini18?.mode==='window' && !document.getElementById('moshEntry36'));
    await page.evaluate(()=>{MoshApi.serverClockConfirmed=true;MoshMini18.render();});
    assert.equal(await page.locator('#mini18Timer').innerText(),'00:07:00');
    await page.locator('#mini18Primary').click();
    const closeForm=page.locator('#wdDirectEnd[open]');
    await closeForm.waitFor();
    assert.ok(await closeForm.locator('[name=assignedBy]').isVisible());
    assert.ok(await closeForm.locator('[name=description]').isVisible());
    assert.ok(await closeForm.locator('[type=submit]').isVisible());
    assert.equal(await closeForm.evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
    await closeForm.locator('footer [data-r19-close]').click();
    assert.deepEqual(errors,[]);
    assert.deepEqual(writes,[]);
    console.log('PASS direct assignment in Mini, cancelled transitions and both administration views');
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
