// Exercise both native department headers without network, across the Damascus day boundary.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {setup,origin}=require('./manager_distribution.cjs');
const path=require('node:path');
const api='/api/publishing-payment-cards';

async function check(browser,accounting) {
  const page=await browser.newPage({offline:true,serviceWorkers:'block',timezoneId:'America/New_York',viewport:{width:1440,height:1020}});
  page.setDefaultTimeout(9000);
  const errors=[],writes=[],cards=[];
  page.on('pageerror',e=>errors.push(e.message));
  const section=accounting?'accounting':'social',department=accounting?'المحاسبة':'النشر';
  await setup(page,({user,state})=>{
    state.salesTasks.length=0;
    state.staffProfiles[0].department=department;
    Object.assign(user,{department,canViewPublishingCards:true,canManagePublishingCards:!accounting,
      canUsePublishingCards:!accounting,roleId:'role_employee',moduleOverrides:{...user.moduleOverrides,[section]:user.moduleOverrides.design}});
  });
  const add=(card,kind,amountCents,at,note='',source={})=>{
    const credit=kind==='deposit'||kind==='opening';
    const feeBps=credit?0:card.feeBps;
    const feeCents=Math.round(amountCents*feeBps/10000);
    card.version++;
    card.balanceCents+=credit?amountCents:-amountCents-feeCents;
    card.entries.unshift({id:String(card.version),kind,amountCents,feeBps,feeCents,balanceCents:card.balanceCents,
      at,by:'فريق النشر',note,...source});
  };
  const card={id:'test-card',bank:'بنك الشام',last4:'0042',currency:'USD',feeBps:520,entries:[],balanceCents:0,version:0};
  const opening='2026-12-25T13:45:00Z';
  const funding=()=>add(card,'funding',10000,'2026-12-25T21:00:00Z','',{taskNo:'TASK/00471',title:'تمويل ريل',customer:'عميل تجريبي'});
  if(accounting) {
    cards.push(card);
    add(card,'opening',50000,opening);funding();
    add(card,'deposit',20000,'2026-12-26T08:30:00Z');
    add(card,'expense',2000,'2026-12-26T20:59:59Z','اشتراك ChatGPT');
    add(card,'deposit',3000,'2026-12-26T21:00:00Z');
  }
  await page.route('**/api/publishing-payment-cards**',route=>{
    const req=route.request(),url=new URL(req.url()).pathname;
    const ok=data=>route.fulfill({json:{success:true,data}});
    if(req.method()==='GET'){
      if(url===api)return ok({canManage:!accounting,cards:cards.map(({entries,...c})=>c)});
      if(url===api+'/'+card.id)return ok(card);
    } else if(!accounting&&req.method()==='POST') {
      const body=req.postDataJSON();
      writes.push(body);
      if(url===api){
        cards.push(card);
        add(card,'opening',body.openingCents,opening);
        return ok(card);
      }
      if(url.endsWith('/entries')){
        add(card,body.kind,body.amountCents,body.kind==='expense'?'2026-12-26T20:59:59Z':'2026-12-26T08:30:00Z',body.note);
        return ok(card);
      }
      if(url.endsWith('/fee')){card.feeBps=body.feeBps;card.version++;return ok(card);}
    }
    errors.push(url);
    return route.fulfill({status:403});
  });
  const dialog=page.locator('#publishingCardsDialog[open]');
  const button=name=>dialog.locator('[data-pc="'+name+'"]');
  const field=name=>dialog.locator('[name="'+name+'"]');
  const submit=dialog.locator('button[type=submit]');
  const capture=async name=>{
    await dialog.evaluate(el=>{el.scrollTop=0;});
    await page.evaluate(()=>document.fonts.ready);
    assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Horizontal overflow at '+name);
    if(process.env.MOSH_TEST_SCREENSHOTS)await dialog.screenshot({path:path.join(process.env.MOSH_TEST_SCREENSHOTS,name+'.png')});
  };
  await page.goto(origin);
  await page.waitForFunction(()=>window.MoshPublishingCards&&!document.getElementById('moshEntry36'));
  await page.locator('#appSidebar [href="?section='+section+'"]:visible').first().click();
  await page.locator('[data-department-action="'+(accounting?'publishingCardReport':'publishingCards')+'"]:visible').click();
  if(!accounting) {
    await button('add').click();
    assert.equal(await field('fee').inputValue(),'5.2');
    await field('bank').fill('بنك الشام');
    await field('last4').fill('٠٠٤٢');
    await field('opening').fill('٥٠٠');
    await submit.click();
    await dialog.locator('[data-pc-balance]').waitFor();
    const {requestId,...payload}=writes[0];
    assert.ok(requestId);
    assert.deepEqual(payload,{bank:card.bank,last4:'0042',currency:'USD',feeBps:520,openingCents:50000});
    funding();
    await button('refresh').click();
    await dialog.locator('[data-kind=funding]').waitFor();
    await button('deposit').click();
    await field('amount').fill('200');
    await submit.click();
    await button('expense').click();
    await field('amount').fill('590');
    assert.equal(await submit.isDisabled(),true);
    await field('amount').fill('٢٠');
    await field('note').fill('اشتراك ChatGPT');
    assert.match(await dialog.locator('#pcPreview').innerText(),/21\.04/);
    await capture('cards-expense');
    await submit.click();
    await dialog.locator('[data-kind=expense]').waitFor();
    assert.match(await dialog.locator('[data-pc-balance]').innerText(),/573\.76/);
    await capture('cards-main');
    await page.setViewportSize({width:390,height:888});
    await capture('cards-mobile');
    await button('rate').click();
    await field('fee').fill('٣٫٥');
    await submit.click();
    await dialog.locator('[data-kind=expense]').waitFor();
    assert.match(await dialog.locator('[data-kind=expense]').innerText(),/5\.2%/);
    assert.equal(card.feeBps,350);
    assert.deepEqual(writes.slice(1).map(e=>e.version),[2,3,4]);
    assert.equal(new Set(writes.map(e=>e.requestId)).size,4);
    await button('report').click();
  }
  await field('from').fill('2026-12-26');
  await field('to').fill('2026-12-26');
  await field('to').blur();
  assert.deepEqual(await dialog.locator('#pcTotals strong').allTextContents(),
    ['500.00 USD','200.00 USD','100.00 USD','20.00 USD','6.24 USD','573.76 USD']);
  assert.equal(await dialog.locator('.pc-entry').count(),3);
  await capture(accounting?'cards-accounting':'cards-report-mobile');
  if(accounting) {
    assert.equal(writes.length,0);
    assert.equal(await button('print').isEnabled(),true);
    assert.equal(await button('correct').count(),0);
    assert.equal(await dialog.locator('[data-pc=add],[data-pc=deposit],[data-pc=expense],[data-pc=rate]').count(),0);
    await page.setViewportSize({width:320,height:820});
    await capture('cards-report-320');
  }
  await field('from').fill('2026-12-29');
  await field('from').blur();
  await dialog.locator('#pcTotals [role=alert]').waitFor();
  await field('to').fill('2026-12-30');
  await field('to').blur();
  assert.equal(await dialog.locator('.pc-entry').count(),0);
  const values=await dialog.locator('#pcTotals strong').allTextContents();
  assert.equal(values[0],values[5]);
  await button('reset').click();
  assert.equal(await dialog.locator('.pc-entry').count(),accounting?5:4);
  await page.evaluate(()=>document.dispatchEvent(new CustomEvent('mosh:session-expired')));
  await dialog.waitFor({state:'hidden'});
  assert.deepEqual(errors,[]);
  await page.close();
}
async function checkImport(browser) {
  const page=await browser.newPage({offline:true,serviceWorkers:'block',timezoneId:'Asia/Damascus',viewport:{width:1440,height:980}});
  page.setDefaultTimeout(7500);
  const errors=[],writes=[];
  page.on('pageerror',e=>errors.push(e.message));
  await setup(page,({user,state})=>{
    state.salesTasks.length=0;
    state.staffProfiles[0].department='النشر';
    Object.assign(user,{department:'النشر',canViewPublishingCards:true,canManagePublishingCards:true,
      canUsePublishingCards:true,roleId:'role_employee',moduleOverrides:{...user.moduleOverrides,social:user.moduleOverrides.design}});
  });
  const firstAt='2026-12-12T12:35:00+03:00',lastAt='2026-12-20T11:20:00+03:00';
  const history={count:2,firstAt,lastAt,amountCents:106200,feeCents:5523,totalCents:111723,sources:{USD:15000},currencies:['USD']};
  const base={kind:'funding',imported:true,sourceCurrency:'USD',usdRateMicros:708000,feeBps:520,by:'فريق النشر',balanceCents:null,customer:'عميل تجريبي'};
  const card={id:'dinar-example',bank:process.env.MOSH_DEMO_BANK||'بنك الاختبار',last4:process.env.MOSH_DEMO_LAST4||'0022',
    currency:'JOD',feeBps:520,usdRateMicros:708000,openingPending:true,version:1,history,balanceCents:null,entries:[
      {...base,at:lastAt,amountCents:35400,feeCents:1841,sourceCents:5000,title:'تمويل منشور',taskNo:'TASK/00243'},
      {...base,at:firstAt,amountCents:70800,feeCents:3682,sourceCents:10000,title:'تمويل ريل',taskNo:'TASK/00205'}
    ]};
  await page.route('**/api/publishing-payment-cards**',route=>{
    const req=route.request(),url=new URL(req.url());
    const ok=data=>route.fulfill({json:{success:true,data}});
    if(req.method()==='GET'){
      if(url.pathname===api)return ok({canManage:true,cards:[]});
      if(url.pathname===api+'/history'&&url.searchParams.get('currency')==='JOD'
        &&url.searchParams.get('usdRateMicros')==='708000'&&url.searchParams.get('feeBps')==='520'){
        return ok({...history,token:'x'.repeat(64)});
      }
    } else if(req.method()==='POST'){
      const body=req.postDataJSON();writes.push(body);
      if(url.pathname===api)return ok(card);
      if(url.pathname===api+'/'+card.id+'/opening'){
        card.version++;card.openingPending=false;card.balanceCents=body.openingCents-111723;
        card.entries[0].balanceCents=card.balanceCents;card.entries[1].balanceCents=body.openingCents-74482;
        card.entries.push({...base,kind:'opening',at:firstAt,by:'مدير النشر',amountCents:body.openingCents,
          feeCents:0,sourceCurrency:null,balanceCents:body.openingCents});
        return ok(card);
      }
      if(url.pathname===api+'/'+card.id+'/exchange'){
        card.usdRateMicros=body.usdRateMicros;card.version++;return ok(card);
      }
    }
    errors.push(url.pathname);
    return route.fulfill({status:403});
  });
  await page.goto(origin);
  await page.waitForFunction(()=>window.MoshPublishingCards&&!document.getElementById('moshEntry36'));
  await page.locator('#appSidebar [href="?section=social"]:visible').first().click();
  await page.locator('[data-department-action="publishingCards"]:visible').click();
  const dialog=page.locator('#publishingCardsDialog[open]');
  const button=name=>dialog.locator('[data-pc="'+name+'"]');
  const field=name=>dialog.locator('[name="'+name+'"]');
  const submit=dialog.locator('button[type=submit]');
  const capture=async name=>{
    await dialog.evaluate(el=>{el.scrollTop=0;});
    await page.evaluate(()=>document.fonts.ready);
    assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Horizontal overflow at '+name);
    if(process.env.MOSH_TEST_SCREENSHOTS)await dialog.screenshot({path:path.join(process.env.MOSH_TEST_SCREENSHOTS,'jod-'+name+'.png')});
  };
  await button('add').click();
  await field('bank').fill(card.bank);
  await field('last4').fill(card.last4);
  await field('currency').selectOption('JOD');
  await field('usdRate').fill('٠.٧٠٨');
  await field('linkHistory').check();
  assert.equal(await field('opening').isVisible(),false);
  await submit.click();
  await dialog.locator('#pcPreview strong').waitFor();
  assert.equal(writes.length,0);
  assert.match(await dialog.locator('#pcPreview').innerText(),/111\.723/);
  await capture('preview');
  await field('fee').fill('٥٫٢');
  assert.equal(await dialog.locator('#pcPreview strong').count(),0);
  await submit.click();
  await dialog.locator('#pcPreview strong').waitFor();
  await submit.click();
  await button('opening').waitFor();
  assert.equal(writes.length,1);
  assert.equal(writes[0].openingCents,undefined);
  assert.equal(writes[0].historyToken,'x'.repeat(64));
  assert.equal(writes[0].usdRateMicros,708000);
  assert.equal(await button('deposit').count(),0);
  assert.equal(await dialog.locator('[data-pc-balance]').count(),0);
  await capture('pending');
  await button('report').click();
  assert.deepEqual(await dialog.locator('#pcTotals strong').allTextContents(),['—','0.000 JOD','106.200 JOD','0.000 JOD','5.523 JOD','—']);
  await button('back').click();
  await button('opening').click();
  await field('opening').fill('111.722');
  assert.equal(await submit.isDisabled(),true);
  await field('opening').fill('٣٠٠٫٠٠٠');
  assert.match(await dialog.locator('#pcPreview').innerText(),/188\.277/);
  await capture('opening');
  await submit.click();
  await button('exchange').waitFor();
  assert.equal(writes[1].openingCents,300000);
  assert.match(await dialog.locator('[data-pc-balance]').innerText(),/188\.277 JOD/);
  assert.match(await dialog.locator('.pc-funds .pc-equiv').innerText(),/265\.93 USD/);
  await capture('balance');
  await button('report').click();
  await field('from').fill('2026-12-20');
  await field('to').fill('2026-12-20');
  await field('to').blur();
  assert.deepEqual(await dialog.locator('#pcTotals strong').allTextContents(),['225.518 JOD','0.000 JOD','35.400 JOD','0.000 JOD','1.841 JOD','188.277 JOD']);
  await capture('report');
  await button('back').click();
  await page.setViewportSize({width:390,height:890});
  await capture('mobile');
  await button('exchange').click();
  await field('usdRate').fill('0.71');
  await submit.click();
  await button('exchange').waitFor();
  assert.equal(writes[2].usdRateMicros,710000);
  assert.match(await dialog.locator('.pc-rate').last().innerText(),/0\.71 JOD/);
  assert.match(await dialog.locator('.pc-subject').first().innerText(),/0\.708 JOD/);
  assert.equal(writes.length,3);
  assert.deepEqual(errors,[]);
  await page.close();
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try{await checkImport(browser);await check(browser,false);await check(browser,true);console.log('PASS historical USD funding, JOD opening & FX, card management, inclusive dates and read-only accounting');}
  finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
