// Offline UI integration. Server accounting rules are exercised by PublishingPaymentCardTest.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {setup,origin}=require('./manager_distribution.cjs');
const path=require('node:path');
const api='/api/publishing-payment-cards';
async function run(browser) {
  const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1350,height:1050},timezoneId:'America/New_York'});
  page.setDefaultTimeout(7500);
  const errors=[],writes=[];
  page.on('pageerror',e=>errors.push(e.message));
  await setup(page,({user,state})=>{
    state.salesTasks.length=0;
    state.staffProfiles[0].department='النشر';
    Object.assign(user,{department:'النشر',canViewPublishingCards:true,canManagePublishingCards:true,
      canUsePublishingCards:true,roleId:'role_employee',moduleOverrides:{...user.moduleOverrides,social:user.moduleOverrides.design}});
  });
  const name='شركة الأفق';
  const client={customerId:'A',customer:name};
  const card={id:'test',bank:'بنك الاختبار',last4:'0012',currency:'JOD',usdRateMicros:708000,
    feeBps:520,version:0,entries:[],balanceCents:0,allocations:[],availableCents:0,reservedCents:0};
  function post(kind,amountCents,feeCents,balanceCents,fields={}) {
    const id=String(++card.version);
    card.balanceCents=balanceCents;
    card.reservedCents+=fields.allocationDeltaCents||0;
    card.availableCents=balanceCents-card.reservedCents;
    card.allocations=card.reservedCents?[{...client,amountCents:card.reservedCents}]:[];
    card.entries.unshift({id,kind,amountCents,feeCents,feeBps:feeCents?520:0,balanceCents,
      note:'',by:'النشر',at:'2026-12-'+(card.version<3?'23':'24')+'T12:10:00Z',usdRateMicros:708000,...fields});
  }
  post('opening',0,0,0);
  await page.route('**/api/publishing-payment-cards**',route=>{
    const req=route.request(),url=new URL(req.url()).pathname;
    const ok=data=>route.fulfill({json:{success:true,data}});
    if(req.method()==='GET'){
      if(url===api)return ok({canManage:true,cards:[card]});
      if(url===api+'/customers')return ok({customers:[{id:'A',name},{id:'B',name}]});
      if(url===api+'/test')return ok(card);
    } else if(req.method()==='POST') {
      const b=req.postDataJSON();
      writes.push({url,...b});
      if(b.version!==card.version)errors.push('wrong version');
      if(b.kind==='deposit')post('deposit',200000,0,200000,{...client,allocationDeltaCents:100000});
      if(b.kind==='expense')post('expense',150000,7800,42200,{note:b.note,shortfallCents:57800,
        affectedCustomers:[{...client,amountCents:57800}]});
      if(b.action==='edit'){
        post('reversal',150000,7800,200000,{action:'edit',reversesId:'3',originalKind:'expense',reason:b.reason});
        post('expense',50000,2600,147400,{note:b.note,replacesId:'3'});
      }
      if(b.action==='refund')post('reversal',50000,0,197400,{action:'refund',reversesId:'5',originalKind:'expense',keepFee:true,reason:b.reason});
      if(b.kind==='funding')post('funding',70800,3682,122918,{...client,note:b.note,sourceCurrency:'USD',sourceCents:10000,allocationDeltaCents:-70800});
      if(b.action==='void')post('reversal',70800,3682,197400,{...client,action:'void',reversesId:'7',originalKind:'funding',
        sourceCurrency:'USD',sourceCents:10000,allocationDeltaCents:70800,reason:b.reason});
      return ok(card);
    }
    errors.push(url);
    return route.fulfill({status:403});
  });
  await page.goto(origin);
  await page.waitForFunction(()=>window.MoshPublishingCards&&!document.getElementById('moshEntry36'));
  await page.evaluate(()=>window.MoshPublishingCards.open());
  const dialog=page.locator('#publishingCardsDialog[open]');
  const button=name=>dialog.locator('[data-pc="'+name+'"]');
  const field=name=>dialog.locator('[name="'+name+'"]');
  const correct=id=>dialog.locator('[data-pc=correct][data-entry="'+id+'"]');
  const preview=dialog.locator('#pcPreview');
  const submit=dialog.locator('button[type=submit]');
  const shot=async id=>{
    await dialog.evaluate(el=>el.scrollTop=0);
    assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Dialog overflow '+id);
    if(process.env.MOSH_TEST_SCREENSHOTS)await dialog.screenshot({path:path.join(process.env.MOSH_TEST_SCREENSHOTS,id+'.png')});
  };
  assert.ok(await page.evaluate(()=>{
    const label='<img onerror=alert(1)>';
    const box=document.createElement('div');
    box.innerHTML=window.MoshCardReserves.warning({shortfallCents:100,affectedCustomers:[{customer:label,amountCents:100}]},'JOD');
    return box.textContent.includes(label)&&!box.querySelector('img');
  }));
  await button('transfer').click();
  await field('customerId').selectOption('A');
  assert.match(await field('customerId').locator('option:checked').innerText(),/ · A/);
  await field('amount').fill('٣٠٠٠');
  await field('allocation').fill('٣٠٠١');
  assert.ok(await submit.isDisabled());
  await field('allocation').fill('٢٣٥٠');
  assert.match(await preview.innerText(),/650\.000 JOD/);
  await shot('reserve-transfer');
  await field('amount').fill('200');
  await field('allocation').fill('100');
  await submit.click();
  await correct('2').waitFor();
  assert.equal(writes[0].customerId,'A');
  assert.equal(writes[0].amountCents,200000);
  assert.equal(writes[0].allocationCents,100000);
  await dialog.locator('summary').click();
  assert.match(await dialog.locator('.pc-clients').innerText(),/100\.000/);
  await button('expense').click();
  assert.equal(await field('source').inputValue(),'USD');
  await field('source').selectOption('JOD');
  await field('note').fill('اشتراك');
  await field('amount').fill('200');
  assert.ok(await submit.isDisabled());
  await field('amount').fill('150');
  const ack=dialog.locator('[data-confirm-reserved]');
  assert.ok(await submit.isDisabled());
  assert.match(await dialog.locator('[data-risk]').innerText(),/57\.800/);
  assert.ok((await dialog.locator('[data-risk]').innerText()).includes(name));
  assert.equal(await dialog.locator('[data-risk] img').count(),0);
  await page.setViewportSize({width:375,height:896});
  await shot('reserve-warning');
  await ack.check();
  await field('amount').fill('160');
  assert.equal(await ack.isChecked(),false);
  await field('amount').fill('150');
  await ack.check();
  await submit.click();
  await correct('3').waitFor();
  assert.equal(writes[1].confirmReserved,true);
  assert.equal(writes[1].sourceCurrency,'JOD');
  assert.equal(writes[1].usdRateMicros,undefined);
  assert.equal(writes[1].customerId,undefined);
  assert.match(await dialog.locator('.pc-breakdown').innerText(),/57\.800/);
  await correct('3').click();
  assert.equal(await field('source').inputValue(),'JOD');
  await field('amount').fill('50');
  await field('reason').fill('تم تصحيح القيمة');
  await shot('reserve-correction');
  await submit.click();
  await correct('5').waitFor();
  assert.equal(await correct('3').count(),0);
  assert.equal(writes[2].url,api+'/test/corrections');
  assert.equal(writes[2].entryId,'3');
  assert.equal(writes[2].action,'edit');
  assert.equal(writes[2].amountCents,50000);
  assert.equal(writes[2].confirmReserved,undefined);
  await correct('5').click();
  await field('correction').selectOption('refund');
  await field('keepFee').check();
  await field('reason').fill('رد المبلغ بدون العمولة');
  assert.match(await preview.innerText(),/197\.400/);
  await submit.click();
  await button('funding').click();
  assert.equal(writes[3].action,'refund');
  assert.equal(writes[3].keepFee,true);
  assert.equal(writes[3].amountCents,undefined);
  await field('customerId').selectOption('A');
  await field('source').selectOption('USD');
  await field('amount').fill('100');
  await field('note').fill('تمويل يدوي');
  assert.match(await preview.innerText(),/29\.200/);
  assert.match(await preview.innerText(),/122\.918/);
  await shot('reserve-manual');
  await submit.click();
  await correct('7').click();
  assert.equal(writes[4].sourceCurrency,'USD');
  assert.equal(writes[4].usdRateMicros,708000);
  assert.equal(writes[4].amountCents,10000);
  assert.equal(await field('amount').inputValue(),'100.00');
  await field('correction').selectOption('void');
  await field('reason').fill('لم تتم الدفعة');
  await submit.click();
  await button('report').click();
  assert.equal(writes[5].action,'void');
  assert.equal(writes[5].entryId,'7');
  assert.equal(await correct('2').count(),0);
  await field('from').fill('2026-12-24');
  await field('to').fill('2026-12-23');
  await field('to').blur();
  assert.ok(await button('print').isDisabled());
  await field('to').fill('2026-12-24');
  await field('to').blur();
  assert.deepEqual(await dialog.locator('#pcTotals strong').allTextContents(),
    ['200.000 JOD','0.000 JOD','0.000 JOD','0.000 JOD','2.600 JOD','197.400 JOD']);
  assert.deepEqual(await dialog.locator('.pc-client-table tbody td').allTextContents(),
    ['100.000 JOD','0.000 JOD','0.000 JOD','0.000 JOD','100.000 JOD']);
  await shot('reserve-report-mobile');
  await page.setViewportSize({width:1400,height:1150});
  await shot('reserve-report');
  // Capture the isolated browser print document without invoking a system printer.
  await page.evaluate(()=>{
    const append=document.body.append.bind(document.body);
    document.body.append=(...nodes)=>{
      append(...nodes);
      for(const n of nodes)if(n.className==='pc-paper')n.contentWindow.print=()=>n.dataset.print='yes';
    };
  });
  await button('print').click();
  const frame=page.locator('iframe.pc-paper[data-print=yes]');
  const html=await frame.evaluate(f=>f.contentDocument.documentElement.outerHTML);
  assert.ok(html.includes('تم تصحيح القيمة')&&html.includes('197.400 JOD'));
  assert.ok(!html.includes('2026-12-23')&&!html.includes('<img')&&!html.includes('appSidebar'));
  const paper=await browser.newPage({offline:true,viewport:{width:733,height:1070}});
  await paper.setContent(html);
  assert.equal(await paper.locator('.ledger tbody tr').count(),6);
  assert.equal(await paper.locator('html').getAttribute('dir'),'rtl');
  assert.ok(await paper.evaluate(()=>document.body.scrollWidth<=document.body.clientWidth+1));
  const pdf=await paper.pdf({preferCSSPageSize:true});
  assert.ok(pdf.length>10000);
  if(process.env.MOSH_TEST_SCREENSHOTS)await paper.screenshot({path:path.join(process.env.MOSH_TEST_SCREENSHOTS,'reserve-paper.png'),fullPage:true});
  await paper.close();
  await button('close').click();
  assert.equal(await frame.count(),0);
  assert.equal(new Set(writes.map(w=>w.requestId)).size,writes.length);
  assert.deepEqual(errors,[]);
  await page.close();
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try{await run(browser);console.log('PASS transfer, funding, reserve acknowledgement, corrections, net totals and A4 print');}
  finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
