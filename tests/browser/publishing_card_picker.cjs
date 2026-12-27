// Exercise both publication dialogs with the application scripts and an offline card ledger.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup,origin} = require('./manager_distribution.cjs');
const path = require('node:path');

const ok = (route,data) => route.fulfill({json:{success:true,data}});
const types = ['ordinary','package','converted','local','packageJod','reserved','packageReserved','sameName','organic','unconfigured'];
const packaged = id => ['package','packageJod','packageReserved'].includes(id);

async function checkFunding(page) {
  const cards = [
    {id:'first',bank:'بنك أول',last4:'0032',currency:'USD',feeBps:520,balanceCents:10519},
    {id:'second',bank:'بنك ثان',last4:'1812',currency:'USD',feeBps:500,balanceCents:8000},
    {id:'other',bank:'بنك ثالث',last4:'8503',currency:'EUR',feeBps:0,balanceCents:9000},
    {id:'pending',bank:'بنك اختباري',last4:'6320',currency:'USD',feeBps:520,openingPending:true,balanceCents:null},
    {id:'dinar',bank:'بنك تجريبي',last4:'1234',currency:'JOD',feeBps:520,balanceCents:70800,usdRateMicros:708000}
  ];
  const sent = [];
  const {tasks,writes} = await setup(page,({state,user})=>{
    user.department = state.staffProfiles[0].department = 'النشر';
    user.canUsePublishingCards = true;
    user.moduleOverrides.social = user.moduleOverrides.design;
    const row=state.salesTasks.find(t=>t.id==='queue');
    state.salesTasks.splice(0,state.salesTasks.length,...types.map(id=>({...row,id,taskNo:id,department:user.department,
      assigneeId:user.employeeId,assignee:user.name,employeeState:'new',assignmentMode:'manager_assigned',
      ...(packaged(id)?{customerPackageId:'P',packageItemType:'reel',
        socialFlow:{stage:'publishing',publisherId:user.employeeId,packageSentBy:'C',additionalPublication:true}}:
        {followUp:{stage:'routed',senderId:'C',publishingDirect:true},followUpActions:['publish']})})));
  });
  const publish = (route,id) => {
    sent.push({id,...route.request().postDataJSON()});
    tasks.splice(tasks.findIndex(t=>t.id===id),1);
    return ok(route,{id,task:null,stage:'published'});
  };
  let unavailable = true;
  await page.route('**/api/publishing-payment-cards/options',route=>unavailable
    ? route.fulfill({status:503,json:{success:false}}) : ok(route,{cards}));
  await page.route('**/api/r34/tasks/*/follow-up',route=>publish(route,route.request().url().split('/').at(-2)));
  await page.route('**/api/r34/social-subtasks/package*',route=>{
    const id=route.request().url().split('/').at(-1);
    return route.request().method()==='GET'
      ? ok(route,{id,version:1,stage:'publishing',actions:['publish'],currency:'USD',
        packageBudget:{currency:'USD',budget:'100.00',remainingAmount:'74.50'}})
      : publish(route,id);
  });

  for (const id of types) {
    const pkg = packaged(id);
    if (id==='reserved') Object.assign(cards[0],{version:6,reservedCents:10500,availableCents:1500,allocations:[
      {customerId:'client',customer:'عميل اختبار',amountCents:6000},
      {customerId:'other',customer:'عميل ثان',amountCents:4500}
    ]});
    if (id==='packageReserved') Object.assign(cards[4],{version:3,reservedCents:70800,availableCents:0,allocations:[
      {customerId:'client',customer:'عميل اختبار',amountCents:36400},
      {customerId:'other',customer:'عميل <img src=x> ثان',amountCents:34400}
    ]});
    if (id==='sameName') Object.assign(cards[0],{version:8,reservedCents:10000,availableCents:2000,
      allocations:[{customerId:'different',customer:'عميل اختبار',amountCents:10000}]});
    if (id==='unconfigured') cards.length = 0;
    await page.goto(origin);
    await page.waitForFunction(()=>window.MoshTaskWorkspace08 && window.MoshPublishingCardPicker && !document.getElementById('moshEntry36'));
    await page.evaluate(id=>window.MoshEmployeeTaskOverlay47.open(id),id);
    await page.locator('#emp47TaskStage').locator(pkg?'[data-workflow-action=social]':'[data-follow-command=publish]').click();
    const dialog = page.locator(pkg?'#moshSocialHandoff[open]':'#taskFollowUpDialog[open]');
    const amount = dialog.locator('[name=spentAmount]');
    const submit = dialog.locator('[type=submit]');
    const select = dialog.locator('[name=paymentCardId]');
    const refresh = () => Promise.all([
      page.waitForResponse('**/api/publishing-payment-cards/options'),
      dialog.locator('[data-card-retry]').click()
    ]);
    const expected = {id,command:'publish',version:1,currency:'USD'};
    const checkPending = async () => {
      await select.selectOption('pending');
      assert.match(await dialog.locator('[data-card-message]').innerText(),/الرصيد الافتتاحي/);
      assert.ok(await dialog.locator('[data-card-preview]').isHidden());
      assert.ok(await submit.isDisabled());
      const count = sent.length;
      await select.evaluate(el=>el.form.requestSubmit());
      assert.equal(sent.length,count);
    };
    if (id==='ordinary') {
      await amount.fill('١٠٠٫٠٠');
      await dialog.getByText(/تعذّر تحميل البطاقات/).waitFor();
      assert.ok(await submit.isDisabled());
      unavailable = false;
      await refresh();
      await select.locator('option[value=first]').waitFor({state:'attached'});
      assert.deepEqual(await select.locator('option').evaluateAll(opts=>opts.map(o=>o.value)),['','first','second','pending','dinar']);
      assert.equal(await select.evaluate(el=>el.checkValidity()),false);
      await dialog.locator('[name=currency]').selectOption('SYP');
      assert.ok(await submit.isDisabled());
      await dialog.locator('[name=currency]').selectOption('USD');
      await checkPending();
      await select.selectOption('first');
      assert.equal(await dialog.locator('[data-card-current]').innerText(),'105.19 USD');
      assert.ok(await dialog.locator('[data-card-projection]').isHidden());
      assert.equal(await dialog.locator('[data-card-rate]').innerText(),'5.2%');
      assert.equal(await dialog.locator('[data-card-fee]').innerText(),'5.20 USD');
      assert.equal(await dialog.locator('[data-card-charge]').innerText(),'105.20 USD');
      assert.ok(await submit.isDisabled());
      assert.match(await dialog.locator('[data-card-message]').innerText(),/الرصيد لا يكفي/);
      cards[0].balanceCents = 12000;
      await refresh();
      await select.selectOption('first');
      assert.equal(await dialog.locator('[data-card-current]').innerText(),'120.00 USD');
      assert.equal(await dialog.locator('[data-card-remaining]').innerText(),'14.80 USD');
      Object.assign(expected,{spentAmount:'100.00',paymentCardId:'first',paymentFeeBps:520});
    } else if (id==='package') {
      await amount.fill('٠٫١٠');
      await checkPending();
      await select.selectOption('second');
      assert.equal(await dialog.locator('[data-card-fee]').innerText(),'0.01 USD');
      await amount.fill('50.00');
      assert.match(await dialog.locator('[data-publishing-projection]').innerText(),/24\.50 USD/);
      assert.equal(await dialog.locator('[data-card-charge]').innerText(),'52.50 USD');
      assert.equal(await dialog.locator('[data-card-current]').innerText(),'80.00 USD');
      assert.equal(await dialog.locator('[data-card-remaining]').innerText(),'27.50 USD');
      Object.assign(expected,{spentAmount:'50.00',paymentCardId:'second',paymentFeeBps:500});
    } else if (id==='local') {
      await amount.fill('50.00');
      await dialog.locator('[name=currency]').selectOption('JOD');
      await select.selectOption('dinar');
      assert.ok(await dialog.locator('[data-card-conversion]').isHidden());
      assert.equal(await dialog.locator('[data-card-charge]').innerText(),'52.600 JOD');
      assert.equal(await dialog.locator('[data-card-remaining]').innerText(),'18.200 JOD');
      Object.assign(expected,{currency:'JOD',spentAmount:'50.00',paymentCardId:'dinar',paymentFeeBps:520});
    } else if (id==='converted'||id==='packageJod') {
      await amount.fill('100');
      await select.selectOption('dinar');
      assert.ok(await submit.isDisabled());
      assert.equal(await dialog.locator('[data-card-current]').innerText(),'70.800 JOD');
      await amount.fill('0.10');
      assert.equal(await dialog.locator('[data-card-fee]').innerText(),'0.004 JOD');
      assert.equal(await dialog.locator('[data-card-charge]').innerText(),'0.075 JOD');
      await amount.fill('50.00');
      if (pkg) assert.match(await dialog.locator('[data-publishing-projection]').innerText(),/24\.50 USD/);
      assert.equal(await dialog.locator('[data-card-exchange]').innerText(),'1 USD = 0.708 JOD');
      assert.equal(await dialog.locator('[data-card-fee]').innerText(),'1.841 JOD');
      assert.equal(await dialog.locator('[data-card-charge]').innerText(),'37.241 JOD');
      assert.equal(await dialog.locator('[data-card-remaining]').innerText(),'33.559 JOD');
      assert.deepEqual(await dialog.locator('[data-card-usd]').allTextContents(),['≈ 100.00 USD','≈ 47.40 USD']);
      const picker=dialog.locator('[data-funding-picker]');
      assert.ok(await picker.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      if(process.env.MOSH_TEST_SCREENSHOTS)await picker.screenshot({path:path.join(process.env.MOSH_TEST_SCREENSHOTS,'funding-'+id+'.png')});
      Object.assign(expected,{spentAmount:'50.00',paymentCardId:'dinar',paymentFeeBps:520,paymentUsdRateMicros:708000});
    } else if (['reserved','packageReserved','sameName'].includes(id)) {
      const picker=dialog.locator('[data-funding-picker]');
      const warning=picker.locator('[data-card-warning]');
      const check=warning.locator('[data-confirm-reserved]');
      const covered=picker.locator('[data-card-covered]');
      await amount.fill('50');
      await select.selectOption(pkg?'dinar':'first');
      if (id==='reserved') {
        assert.equal(await covered.innerText(),'50.00 USD');
        assert.equal(await picker.locator('[data-card-available]').innerText(),'12.40 USD');
        assert.ok(await warning.isHidden());
        assert.ok(await submit.isEnabled());
        await amount.fill('90');
        assert.equal(await covered.innerText(),'60.00 USD');
        assert.equal(await picker.locator('[data-card-company]').innerText(),'34.68 USD');
        assert.equal(await picker.locator('[data-card-available]').innerText(),'−19.68 USD');
        assert.match(await warning.innerText(),/عميل ثان/);
        assert.match(await warning.innerText(),/19\.68 USD/);
        assert.ok(await submit.isDisabled());
        await check.check();
        assert.ok(await submit.isEnabled());
        await amount.fill('91');
        assert.ok(!await check.isChecked());
        assert.ok(await submit.isDisabled());
        await check.check();
        await select.selectOption('second');
        assert.ok(await warning.isHidden());
        assert.ok(await submit.isDisabled());
        await select.selectOption('first');
        assert.ok(!await check.isChecked());
        await check.check();
        cards[0].version = 7;
        await refresh();
        await select.selectOption('first');
        assert.ok(!await check.isChecked());
        assert.ok(await submit.isDisabled());
        await check.check();
        Object.assign(expected,{spentAmount:'91',paymentCardId:'first',paymentFeeBps:520,paymentCardVersion:7,paymentConfirmReserved:true});
      } else if (pkg) {
        assert.equal(await covered.innerText(),'35.400 JOD');
        assert.equal(await picker.locator('[data-card-customer-left]').innerText(),'1.000 JOD');
        assert.equal(await picker.locator('[data-card-company]').innerText(),'1.841 JOD');
        assert.match(await warning.innerText(),/عميل <img src=x> ثان/);
        assert.equal(await warning.locator('img').count(),0);
        assert.match(await warning.innerText(),/1\.841 JOD/);
        assert.ok(await submit.isDisabled());
        assert.ok(await picker.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
        if(process.env.MOSH_TEST_SCREENSHOTS)await picker.screenshot({path:path.join(process.env.MOSH_TEST_SCREENSHOTS,'funding-reserves.png')});
        await check.check();
        Object.assign(expected,{spentAmount:'50',paymentCardId:'dinar',paymentFeeBps:520,paymentUsdRateMicros:708000,
          paymentCardVersion:3,paymentConfirmReserved:true});
      } else {
        assert.equal(await covered.innerText(),'0.00 USD');
        assert.ok(await warning.isVisible());
        await amount.fill('0');
        assert.equal(await check.count(),0);
        await amount.fill('10');
        await select.selectOption('first');
        assert.ok(await warning.isHidden());
        Object.assign(expected,{spentAmount:'10',paymentCardId:'first',paymentFeeBps:520,paymentCardVersion:8});
      }
    } else {
      if (id==='organic') {
        await amount.fill('100');
        await checkPending();
      }
      expected.spentAmount = id==='organic' ? '0' : '1.00';
      await amount.fill(expected.spentAmount);
      await dialog.locator('[data-funding-picker]').waitFor({state:'hidden'});
    }
    await submit.click();
    await dialog.waitFor({state:'hidden'});
    const {requestId,...payload} = sent.at(-1);
    assert.ok(requestId);
    assert.deepEqual(payload,expected);
  }
  assert.equal(sent.length,types.length);
  assert.deepEqual(writes,[]);
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:390,height:950}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(8000);
    await checkFunding(page);
    assert.deepEqual(errors,[]);
    console.log('PASS: ordinary, package, JOD & USD conversion, customer allocations, consent resets, fees, insufficient funds, organic and unconfigured funding');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
