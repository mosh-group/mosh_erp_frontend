// Exercise the real dashboard and dialog with synthetic manager-only responses.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {origin,setup} = require('./manager_distribution.cjs');

(async () => {
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    const page = await browser.newPage({offline:true,serviceWorkers:'block',timezoneId:'Asia/Damascus'});
    const errors = [], queries = [], decisions = [];
    let loads = 0, allow = false;
    const items = ['one','two'].map(id=>({
      id,employeeName:'موظف '+id,department:'التصميم',startedAt:Date.parse('2026-12-23T09:10:00+03:00'),
      endedAt:'2026-12-23T09:37:00+03:00',description:'تجهيز ملف <i>الطباعة</i>',assignedBy:'مدير الاختبار'
    }));
    page.on('pageerror',err=>errors.push(err.message));
    page.setDefaultTimeout(7500);
    await page.addInitScript(()=>Object.defineProperty(navigator,'onLine',{get:()=>true}));
    await setup(page);
    await page.route('**/api/r19/notifications*',r=>r.fulfill({json:{success:true,data:{
      items:[],directWorkReviewCount:allow ? items.length : 0
    }}}));
    await page.route('**/api/direct-work-reviews**',async route=>{
      const req=route.request(), url=new URL(req.url());
      const ok=data=>route.fulfill({json:{success:true,data}});
      if (url.pathname.endsWith('/customers')) {
        const q=url.searchParams.get('q');
        queries.push(q);
        return ok({customers:q==='س ن' ? [{id:'C99',name:'س ن <strong>حساب</strong>'}] : []});
      }
      if (url.pathname.endsWith('/resolve')) {
        const body=req.postDataJSON();
        decisions.push(body);
        items.splice(items.findIndex(i=>i.id===body.id),1);
        return ok({id:body.id,decision:body.decision});
      }
      loads++;
      return ok({reviews:items,count:items.length});
    });
    await page.goto(origin);
    await page.waitForFunction(()=>window.MoshDirectWorkReview && !document.getElementById('moshEntry36'));
    const entry=page.locator('#directWorkReviewEntry');
    const dialog=page.locator('#directWorkReviewDialog[open]');
    const rows=dialog.locator('[data-r34="review"]');
    const submit=dialog.locator('[type="submit"]');
    await page.evaluate(()=>MoshAlerts19.refresh(true));
    assert.equal(await entry.count(),0);
    allow = true;
    await page.evaluate(()=>MoshAlerts19.refresh(true));
    await entry.waitFor();
    assert.equal(await entry.locator('bdi').innerText(),'2');
    assert.equal(loads,0);
    await entry.click();
    await rows.first().waitFor();
    assert.equal(await rows.count(),2);
    assert.equal(await dialog.locator('i').count(),0);
    assert.match(await dialog.innerText(),/00:27:00/);
    assert.doesNotMatch(await dialog.innerText(),/Invalid Date/);
    await rows.first().click();
    const search=dialog.locator('input[name=customer]');
    assert.equal(await submit.innerText(),'اعتماد المهمة الجانبية');
    assert.equal(await submit.isDisabled(),true);
    assert.equal(queries.length,0);
    await search.fill('س');
    await page.waitForTimeout(380);
    assert.equal(queries.length,0);
    await search.fill('س ن');
    await dialog.locator('.dwr-results button').click();
    assert.equal(await dialog.locator('.dwr-results strong').count(),0);
    assert.equal(await submit.isEnabled(),true);
    await search.fill('س');
    assert.equal(await submit.isDisabled(),true);
    await search.fill('س ن');
    await dialog.locator('.dwr-results button').click();
    await submit.click();
    await rows.first().waitFor();
    assert.match(await dialog.innerText(),/تم اعتماد المهمة الجانبية/);
    assert.equal(await entry.locator('bdi').innerText(),'1');
    assert.equal(decisions.length,1);
    assert.ok(decisions[0].requestId.length>8);
    assert.deepEqual(decisions[0],{id:'one',decision:'approve',customerId:'C99',requestId:decisions[0].requestId});
    await dialog.locator('[data-r19-close]').click();
    await page.setViewportSize({width:360,height:720});
    await entry.click();
    await rows.first().click();
    await dialog.locator('[data-r34="reject"]').click();
    const reason=dialog.locator('[name=reason]');
    assert.equal(await reason.getAttribute('maxlength'),'500');
    await reason.fill('  ');
    assert.equal(await submit.isDisabled(),true);
    await reason.fill('  العمل داخلي  ');
    assert.equal(await dialog.evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
    assert.equal(await dialog.locator('.r34').evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
    await submit.click();
    await dialog.waitFor({state:'hidden'});
    assert.equal(await entry.count(),0);
    assert.equal(decisions.length,2);
    assert.deepEqual(decisions[1],{id:'two',decision:'reject',reason:'العمل داخلي',requestId:decisions[1].requestId});
    assert.notEqual(decisions[1].requestId,decisions[0].requestId);
    assert.match(await page.locator('#r19Toast').innerText(),/حُفظت المهمة الجانبية دون فوترة/);
    assert.deepEqual(errors,[]);
    console.log('PASS direct reviews, restricted customer selection, desktop approval and mobile nonbillable save');
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
