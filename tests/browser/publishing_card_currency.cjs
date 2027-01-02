// Use the application forms on a disposable JOD ledger, including pre-currency expenses.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');
const {setup,origin}=require('./manager_distribution.cjs');

(async()=>{
  const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try{
    const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1280,height:1120}});
    page.setDefaultTimeout(8500);
    const errors=[],writes=[];
    page.on('pageerror',e=>errors.push(e.message));
    await setup(page,({user,state})=>{
      state.salesTasks.length=0;
      state.staffProfiles[0].department='النشر';
      Object.assign(user,{department:'النشر',canViewPublishingCards:true,canManagePublishingCards:true,
        canUsePublishingCards:true,roleId:'role_employee',moduleOverrides:{...user.moduleOverrides,social:user.moduleOverrides.design}});
    });
    const base={at:'2027-01-02T09:00:00Z',by:'النشر',usdRateMicros:708000};
    const old={...base,id:'old',kind:'expense',note:'اشتراك برنامج',feeBps:520,amountCents:300000,feeCents:15600,balanceCents:684400};
    const usd={...old,id:'usd',replacesId:old.id,amountCents:212400,feeCents:11045,sourceCurrency:'USD',sourceCents:30000,balanceCents:776555};
    const card={id:'demo',bank:'بطاقة تجريبية',last4:'0012',currency:'JOD',usdRateMicros:710000,feeBps:520,
      version:3,entries:[old,{...base,id:'opening',kind:'opening',amountCents:1000000,feeCents:0,balanceCents:1000000}],
      balanceCents:684400,allocations:[],availableCents:684400,reservedCents:0};
    await page.route('**/api/publishing-payment-cards**',route=>{
      const req=route.request(),url=new URL(req.url()).pathname;
      const ok=data=>route.fulfill({json:{success:true,data}});
      if(req.method()==='GET')return ok(url.endsWith('/demo')?card:{canManage:true,cards:[card]});
      const b=req.postDataJSON();
      writes.push({url,...b});
      if(b.entryId==='old'){
        card.entries.unshift(usd,{...old,id:'rev1',kind:'reversal',originalKind:'expense',reversesId:'old',
          reason:b.reason,action:'edit',balanceCents:1000000});
        card.version+=2;
        card.balanceCents=card.availableCents=usd.balanceCents;
      }else if(b.entryId==='usd'){
        card.entries.unshift({...old,id:'native',replacesId:'usd'},
          {...usd,id:'rev2',kind:'reversal',originalKind:'expense',reversesId:'usd',reason:b.reason,action:'edit',balanceCents:1000000});
        card.version+=2;
        card.balanceCents=card.availableCents=old.balanceCents;
      }
      return ok(card);
    });
    await page.goto(origin);
    await page.waitForFunction(()=>window.MoshPublishingCards&&!document.getElementById('moshEntry36'));
    await page.evaluate(()=>window.MoshPublishingCards.open());
    const root=page.locator('#publishingCardsDialog[open]');
    const field=name=>root.locator('[name="'+name+'"]');
    const btn=name=>root.locator('[data-pc="'+name+'"]').first();
    const edit=id=>root.locator('[data-pc=correct][data-entry="'+id+'"]');
    const unit=field('source'),amount=field('amount'),reason=field('reason');
    const save=root.locator('button[type=submit]'),preview=root.locator('#pcPreview');
    const shot=async name=>{
      assert(await root.evaluate(d=>d.scrollWidth<=d.clientWidth+1));
      if(process.env.MOSH_TEST_SCREENSHOTS)await root.screenshot({path:path.join(process.env.MOSH_TEST_SCREENSHOTS,name+'.png')});
    };
    await edit('old').click();
    assert.equal(await unit.inputValue(),'JOD');
    assert.equal(await amount.inputValue(),'300.000');
    await unit.selectOption('USD');
    assert.equal(await amount.inputValue(),'300.00');
    assert.match(await reason.inputValue(),/JOD.*USD/);
    assert.match(await preview.innerText(),/212\.400 JOD/);
    assert.match(await preview.innerText(),/11\.045 JOD/);
    assert.match(await preview.innerText(),/223\.445 JOD/);
    assert.match(await preview.innerText(),/776\.555 JOD/);
    assert.equal(writes.length,0);
    await shot('fix-currency');
    await save.click();
    await edit('usd').waitFor();
    assert.equal(writes[0].amountCents,30000);
    assert.equal(writes[0].sourceCurrency,'USD');
    assert.equal(writes[0].usdRateMicros,708000);
    assert.equal(writes[0].action,'edit');
    assert.match(writes[0].url,/\/corrections$/);
    assert.match(await root.locator('.pc-entry').first().innerText(),/300\.00 USD/);
    await btn('report').click();
    await root.locator('[data-pc-filter=expense]').click();
    assert.match(await root.locator('#pcTotals').innerText(),/300\.00 USD/);
    assert.match(await root.locator('#pcTotals').innerText(),/212\.400 JOD/);
    await btn('back').click();
    await edit('usd').click();
    assert.equal(await unit.inputValue(),'USD');
    assert.equal(await amount.inputValue(),'300.00');
    await unit.selectOption('JOD');
    await amount.fill('300.001');
    await unit.selectOption('USD');
    assert(await save.isDisabled());
    assert.equal(await amount.inputValue(),'300.001');
    await amount.fill('300');
    await reason.fill('راجعت الكشف');
    await unit.selectOption('JOD');
    assert.equal(await reason.inputValue(),'راجعت الكشف');
    await save.click();
    await edit('native').waitFor();
    assert.equal(writes[1].amountCents,300000);
    assert.equal(writes[1].sourceCurrency,'JOD');
    assert.equal(writes[1].usdRateMicros,undefined);
    await page.setViewportSize({width:375,height:940});
    await btn('expense').click();
    assert.equal(await unit.inputValue(),'USD');
    await amount.fill('100');
    await field('note').fill('تجديد اشتراك');
    assert.match(await preview.innerText(),/74\.692 JOD/);
    await shot('new-purchase');
    await save.click();
    await btn('deposit').click();
    assert.equal(writes[2].amountCents,10000);
    assert.equal(writes[2].usdRateMicros,710000);
    assert.equal(writes[2].sourceCurrency,'USD');
    assert.equal(await unit.count(),0);
    assert.equal(await root.locator('[data-unit]').innerText(),'JOD');
    await amount.fill('25.001');
    await save.click();
    await btn('expense').waitFor();
    assert.equal(writes[3].amountCents,25001);
    assert.equal(writes[3].sourceCurrency,undefined);
    assert.equal(writes[3].usdRateMicros,undefined);
    assert.deepEqual(errors,[]);
    console.log('PASS: JOD deposits, USD purchases, currency-only corrections, historical FX, precision and statement.');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
