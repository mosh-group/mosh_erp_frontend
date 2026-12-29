// Use the real forms and hold each API response until a second submission is attempted.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {origin, setup} = require('./manager_distribution.cjs');

async function check(browser, type) {
  const page = await browser.newPage({offline:true, serviceWorkers:'block'});
  page.setDefaultTimeout(7500);
  const writes = [];
  try {
    await page.clock.setFixedTime(new Date('2026-12-23T12:00:00Z'));
    await setup(page, boot => {
      Object.assign(boot.state.staffProfiles[0], {hireDate:'2020-01-01',annualLeaveDays:14});
    });
    await page.route('**/api/r19/hr/advance-limit', route => route.fulfill({json:{success:true,
      data:{workedDays:14,monthDays:31,maxAmount:200,currency:'USD',hasSalary:true}}}));
    await page.route('**/api/hr-requests', async route => {
      if (route.request().method() !== 'POST') return route.fallback();
      const body = route.request().postDataJSON();
      const status = await new Promise(resolve => writes.push({
        body, key:route.request().headers()['idempotency-key'], respond:resolve
      }));
      return route.fulfill({status, json:status === 200
        ? {success:true,data:{...body,_version:1}}
        : {success:false,message:'Temporary fixture failure'}});
    });
    await page.goto(origin);
    await page.waitForFunction(() => window.MoshHR14 && !document.getElementById('moshEntry36'));
    await page.evaluate(type => hrProOpenRequestForm(type,'self'), type);
    const modal = page.locator('#hrProModalRoot');
    const submit = modal.locator('.hr-pro-modal-foot .primary');
    if (type === 'advance') {
      await modal.locator('#hrAdvanceAmount').fill('20');
      await modal.locator('#hrAdvanceReason').fill('سبب طلب السلفة');
    } else {
      await modal.locator('#hrReqStart').evaluate(el => {el.value='2026-12-24';});
      await modal.locator('#hrReqEnd').evaluate(el => {el.value='2026-12-24';});
      await modal.locator('#hrReqReason').fill('سبب طلب الإجازة');
    }

    for (const [index, status] of [422, 200].entries()) {
      const nextWrite = page.waitForRequest(req => req.method()==='POST' && req.url().endsWith('/api/hr-requests'));
      await submit.focus();
      await page.keyboard.press('Enter');
      await nextWrite;
      assert.equal(await submit.isDisabled(), true);
      assert.equal(await submit.getAttribute('aria-busy'), 'true');
      await page.keyboard.press('Enter');
      await modal.evaluate((root, type) => {
        root.querySelector('.hr-pro-modal-foot .primary').click();
        if (type==='advance') root.querySelector('form').requestSubmit();
        else hrProSubmitRequest(type,'self');
        root.querySelector('.hr-pro-modal-close').click();
        root.click();
        hrProOpenRequestForm(type,'self');
        if (root !== document.querySelector('#hrProModalRoot')) throw new Error('Pending form was replaced');
      }, type);
      assert.equal(writes.length, index+1);
      assert.equal(writes[index].body.id,writes[index].key);
      const response = page.waitForResponse(res => res.request().method()==='POST' && res.url().endsWith('/api/hr-requests'));
      writes[index].respond(status);
      await response;
      if (status===422) {
        await page.waitForFunction(() => !document.querySelector('#hrProModalRoot .primary')?.disabled);
        assert.equal(await submit.isEnabled(),true);
      }
    }
    await modal.waitFor({state:'detached'});
    assert.equal(writes.length, 2);
    assert.equal(writes[1].key,writes[0].key,'retry of the same draft must use the same request ID');
    console.log('PASS '+type+' ignores a second submit or reopen until the result, then permits retry');
  } finally {
    for (const write of writes) write.respond(422);
    await page.close();
  }
}

async function checkHrOperator(browser) {
  const page = await browser.newPage({offline:true,serviceWorkers:'block'});
  page.setDefaultTimeout(7500);
  try {
    await setup(page);
    await page.goto(origin);
    await page.waitForFunction(() => window.MoshHR14 && !document.getElementById('moshEntry36'));
    await page.evaluate(() => hrProOpenRequestForm('advance','hr'));
    const modal = page.locator('#hrProModalRoot');
    await modal.locator('#hrReqEmployeeId').selectOption('A');
    await modal.locator('#hrReqAmount').fill('20');
    await modal.locator('#hrReqReason').fill('طلب سلفة للموظف');
    // HR-created requests commit through the legacy state saver. Hold the commit to expose reentry.
    await page.evaluate(() => {
      const completion = new Promise(resolve => { window.finishHrCommit = resolve; });
      window.save = () => completion;
    });
    const submit = modal.locator('.hr-pro-modal-foot .primary');
    await submit.click();
    assert.equal(await submit.isDisabled(),true);
    await modal.evaluate(root => {
      root.querySelector('.hr-pro-modal-foot .primary').click();
      hrProSubmitRequest('advance','hr');
      root.click();
      hrProOpenRequestForm('advance','hr');
      if (root !== document.querySelector('#hrProModalRoot')) throw new Error('Pending HR form was replaced');
    });
    assert.equal(await page.evaluate(() => state.hrProRequests.filter(r=>r.type==='advance').length),1);
    await page.evaluate(() => finishHrCommit());
    await modal.waitFor({state:'detached'});
    console.log('PASS HR staff creates one request while the original save is pending');
  } finally { await page.close(); }
}

async function checkStageDecision(browser) {
  const page = await browser.newPage({offline:true,serviceWorkers:'block'});
  page.setDefaultTimeout(7500);
  try {
    await setup(page, boot => {
      boot.state.hrProRequests = ['first','second'].map(id => ({
        id,type:'secondment',status:'pending',employeeId:'A',stageIndex:0,_version:1,
        route:['مراجعة أولى','مراجعة ثانية','اعتماد نهائي'],history:[],data:{}
      }));
    });
    await page.goto(origin);
    await page.waitForFunction(() => window.MoshHR14 && !document.getElementById('moshEntry36'));
    await page.evaluate(() => {
      hrProOpenRequestDetails('first');
      const completion = new Promise(resolve => { window.finishHrCommit = resolve; });
      window.save = () => completion;
    });
    const approve = page.locator('#hrProModalRoot button[onclick*="hrProApproveRequest"]');
    await approve.click();
    assert.equal(await approve.getAttribute('aria-busy'),'true');
    const stages = await page.evaluate(() => {
      hrProApproveRequest('first');
      hrProRejectRequest('first');
      hrProApproveRequest('second');
      return state.hrProRequests.map(r=>[r.status,r.stageIndex,r.history.length]);
    });
    assert.deepEqual(stages,[['pending',1,1],['pending',1,1]]);
    await page.evaluate(() => finishHrCommit());
    await page.locator('#hrProModalRoot').waitFor({state:'detached'});
    console.log('PASS repeated or opposing HR decisions advance one stage; independent record still proceeds');
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true});
  try {
    await check(browser,'annual_leave');
    await check(browser,'advance');
    await checkHrOperator(browser);
    await checkStageDecision(browser);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
