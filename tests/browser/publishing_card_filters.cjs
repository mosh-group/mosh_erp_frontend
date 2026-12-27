// Offline Accounting statement, including older funding that only recorded a customer name.
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
const {setup,origin}=require('./manager_distribution.cjs');

function fixture() {
  const card={id:'example',bank:'بنك الاختبار',last4:'0042',currency:'JOD',usdRateMicros:708000,
    feeBps:520,entries:[],version:0,balanceCents:0};
  const first={customerId:'a',customer:'شركة الأفق'},second={customerId:'b',customer:'متجر الندى'};
  const post=(kind,at,amountCents,feeCents,data={})=>{
    const debit=kind==='funding'||kind==='expense';
    card.balanceCents+=(debit?-1:1)*(amountCents+feeCents);
    const id=String(++card.version);
    card.entries.unshift({id,kind,at:'2026-12-'+at+'Z',by:'فريق النشر',amountCents,feeCents,
      feeBps:feeCents?520:0,balanceCents:card.balanceCents,usdRateMicros:708000,...data});
    return id;
  };
  post('opening','22T09:00:00',120000,0);
  post('funding','23T20:59:59',4000,208,{customer:first.customer,title:'خارج الفترة'});
  post('funding','23T21:00:00',7080,368,{customer:first.customer,taskId:'r1',taskNo:'TASK/00001',title:'ريل الافتتاح',sourceCurrency:'USD',sourceCents:1000});
  post('deposit','24T07:00:00',50000,0,{...first,allocationDeltaCents:50000,note:'حوالة بنكية'});
  post('funding','24T08:00:00',28320,1473,{...first,taskId:'r2',taskNo:'TASK/00002',title:'ريل الموسم',sourceCurrency:'USD',sourceCents:4000,allocationDeltaCents:-28320});
  const old=post('funding','24T09:00:00',10000,520,{...second,title:'إعلان مكرّر'});
  post('reversal','24T09:10:00',10000,520,{...second,originalKind:'funding',action:'void',reversesId:old,reason:'لم يتم التمويل'});
  post('funding','24T09:20:00',90000,4680,{reportCustomerId:second.customerId,reportCustomer:second.customer,taskId:'r3',taskNo:'TASK/00003',title:'ريل المنتجات'});
  const paid=post('expense','24T10:00:00',15000,780,{note:'اشتراك تطبيق',shortfallCents:3589,
    affectedCustomers:[{...first,amountCents:3589}]});
  post('reversal','25T09:00:00',15000,0,{originalKind:'expense',reversesId:paid,action:'refund',keepFee:true,reason:'استرداد الاشتراك'});
  post('expense','25T20:59:59',20000,1040,{note:'اشتراك التصميم',shortfallCents:9629,
    affectedCustomers:[{...first,amountCents:9629}]});
  post('funding','25T21:00:00',1000,52,{...first,title:'خارج الفترة',allocationDeltaCents:-1000});
  return card;
}

async function check(browser) {
  const page=await browser.newPage({offline:true,serviceWorkers:'block',timezoneId:'America/New_York',viewport:{width:1400,height:1080}});
  page.setDefaultTimeout(8500);
  const errors=[],card=fixture();
  page.on('pageerror',e=>errors.push(e.message));
  await setup(page,({user,state})=>{
    state.salesTasks.length=0;
    user.department=state.staffProfiles[0].department='المحاسبة';
    Object.assign(user,{canViewPublishingCards:true,canManagePublishingCards:false,canUsePublishingCards:false,
      roleId:'role_employee',moduleOverrides:{...user.moduleOverrides,accounting:user.moduleOverrides.design}});
  });
  await page.route('**/api/publishing-payment-cards**',route=>{
    const req=route.request(),url=new URL(req.url()).pathname;
    if(req.method()!=='GET'||!['/api/publishing-payment-cards','/api/publishing-payment-cards/example'].includes(url)) {
      errors.push(req.method()+' '+url);
      return route.fulfill({status:403});
    }
    const data=url.endsWith('/example')?card:{canManage:false,cards:[card]};
    return route.fulfill({json:{success:true,data}});
  });
  await page.goto(origin);
  await page.waitForFunction(()=>window.MoshPublishingCards&&!document.getElementById('moshEntry36'));
  await page.evaluate(async()=>{
    // Keep printing entirely in-browser so the test can check the exact document sent to print.
    const append=document.body.append.bind(document.body);
    document.body.append=(...nodes)=>{
      append(...nodes);
      for(const n of nodes)if(n.className==='pc-paper')n.contentWindow.print=()=>n.dataset.print='yes';
    };
    await window.MoshPublishingCards.open(true);
  });
  const dialog=page.locator('#publishingCardsDialog[open]');
  const field=n=>dialog.locator('[name="'+n+'"]');
  const filter=n=>dialog.locator('[data-pc-filter="'+n+'"]');
  const actions=dialog.locator('#pcLedger'),customer=field('fundedCustomer');
  const options=()=>customer.locator('option:not([value=""])').allTextContents();
  const totals=()=>dialog.locator('#pcTotals strong').allTextContents();
  const report=async()=>{
    await dialog.locator('[data-pc=print]').click();
    return page.locator('iframe.pc-paper[data-print=yes]').evaluate(f=>f.contentDocument.body.textContent);
  };
  const shot=async name=>{
    await dialog.evaluate(el=>el.scrollTop=0);
    assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Horizontal overflow '+name);
    if(process.env.MOSH_TEST_SCREENSHOTS)await dialog.screenshot({path:path.join(process.env.MOSH_TEST_SCREENSHOTS,name+'.png')});
  };
  await field('from').fill('2026-12-24');
  await field('to').fill('2026-12-25');
  await field('to').blur();
  assert.deepEqual((await options()).sort(),['شركة الأفق','متجر الندى'].sort());
  const all=await totals();
  assert.equal(all.length,6);
  assert.equal(await filter('all').getAttribute('aria-pressed'),'true');
  assert.equal(await actions.locator('.pc-entry').count(),9);
  assert.equal(await dialog.locator('[data-pc=correct]').count(),0);
  await customer.selectOption({label:'شركة الأفق'});
  assert.equal(await filter('funding').getAttribute('aria-pressed'),'true');
  assert.deepEqual(await totals(),['35.400 JOD','1.841 JOD','37.241 JOD']);
  assert.equal(await actions.locator('.pc-entry').count(),2);
  assert.equal(await dialog.locator('#pcClosing').textContent(),'');
  const excluded=/TASK\/00003|متجر الندى|حوالة بنكية|خارج الفترة|اشتراك|الرصيد بعد الحركة/;
  assert.doesNotMatch(await actions.innerText(),excluded);
  assert.match(await actions.innerText(),/TASK\/00001/);
  assert.match(await actions.innerText(),/TASK\/00002/);
  await shot('card-funding-filter');
  const paper=await report();
  for(const part of ['شركة الأفق','ريل الافتتاح','ريل الموسم','TASK/00001','TASK/00002','37.241 JOD','2026-12-24','2026-12-25'])assert.ok(paper.includes(part),part);
  assert.doesNotMatch(paper,excluded);
  await customer.selectOption({label:'متجر الندى'});
  assert.deepEqual(await totals(),['90.000 JOD','4.680 JOD','94.680 JOD']);
  assert.equal(await actions.locator('.pc-entry').count(),3);
  assert.doesNotMatch(await actions.innerText(),/شركة الأفق/);
  const related=actions.locator('.pc-entry').filter({hasText:'TASK/00003'});
  assert.match(await related.innerText(),/متجر الندى/);
  await filter('expense').click();
  assert.match(await filter('expense').innerText(),/مشتريات عامة/);
  assert.equal(await filter('expense').getAttribute('aria-pressed'),'true');
  assert.equal(await actions.locator('.pc-entry').count(),3);
  assert.deepEqual(await totals(),['20.000 JOD','1.820 JOD','21.820 JOD']);
  const unrelated=/متجر الندى|شركة الأفق|ريل |حوالة بنكية|الرصيد بعد الحركة/;
  assert.doesNotMatch(await actions.innerText(),unrelated);
  await shot('card-purchases-filter');
  const purchases=await report();
  assert.match(purchases,/مشتريات عامة/);
  assert.match(purchases,/21\.820 JOD/);
  assert.doesNotMatch(purchases,unrelated);
  await page.setViewportSize({width:375,height:890});
  await shot('card-purchases-mobile');
  await filter('all').click();
  assert.deepEqual(await totals(),all);
  await filter('funding').click();
  assert.deepEqual(await totals(),['125.400 JOD','6.521 JOD','131.921 JOD']);
  await customer.selectOption({label:'شركة الأفق'});
  await shot('card-funding-mobile');
  await field('from').fill('2026-12-25');
  await field('from').blur();
  assert.equal(await actions.locator('.pc-entry').count(),0);
  assert.deepEqual(await totals(),['0.000 JOD','0.000 JOD','0.000 JOD']);
  assert.deepEqual(await options(),['شركة الأفق']);
  assert.equal(await customer.locator('option:checked').innerText(),'شركة الأفق');
  await filter('all').click();
  assert.deepEqual(await options(),[]);
  assert.ok(await customer.isDisabled());

  // Two known IDs with the same label must stay separate from each other and legacy rows.
  const groups=await page.evaluate(()=>{
    const {rowsOf,report}=window.MoshCardStatement;
    const c={currency:'USD',entries:['one','two',''].map((customerId,i)=>({
      customerId,customer:'الندى',kind:'funding',id:String(i),amountCents:100,feeCents:5,at:'2026-12-24T09:00:00Z'
    }))};
    const select=key=>report(c,rowsOf(c),'','',()=>'', 'funding',key);
    return select('').customers.map(([key,label])=>({label,ids:select(key).list.map(e=>e.id)}));
  });
  assert.equal(new Set(groups.map(g=>g.label)).size,3);
  assert.deepEqual(groups.map(g=>g.ids).sort(),[['0'],['1'],['2']]);
  assert.deepEqual(errors,[]);
  await page.close();
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try{await check(browser);console.log('PASS funding customer, general purchases, reversals, Damascus dates and filtered print');}
  finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
