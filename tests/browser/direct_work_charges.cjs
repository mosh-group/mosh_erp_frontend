// Synthetic executive and Accounting roles. Only the side charge endpoints may be written.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {origin,setup} = require('./manager_distribution.cjs');

(async () => {
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    const page = await browser.newPage({offline:true,serviceWorkers:'block',timezoneId:'Asia/Damascus'});
    const errors = [], writes = [], requests = [], prices = [], received = [];
    const items = ['one','two'].map(id=>({
      id,employeeName:'موظف '+id,department:'التصميم',startedAt:Date.parse('2026-12-23T09:10:00+03:00'),
      endedAt:'2026-12-23T09:37:00+03:00',description:'تجهيز ملف الطباعة',assignedBy:'مدير الاختبار',
      reviewer:'مدير القسم',customer:'عميل <i>تجريبي</i>'
    }));
    const queues={pricing:items,accounting:[],received:[]};
    page.on('pageerror',err=>errors.push(err.message));
    page.on('request',req=>{
      const path=new URL(req.url()).pathname;
      if (req.method()!=='GET' && !path.startsWith('/api/auth/')) writes.push(path);
    });
    page.setDefaultTimeout(7500);
    await page.addInitScript(()=>Object.defineProperty(navigator,'onLine',{get:()=>true}));
    await setup(page);
    await page.route('**/api/direct-work-charges**',async route=>{
      const req=route.request(), url=new URL(req.url());
      const ok=data=>route.fulfill({json:{success:true,data}});
      if (url.pathname.endsWith('/price')) {
        const body=req.postDataJSON();
        prices.push(body);
        const row=items.splice(items.findIndex(i=>i.id===body.id),1)[0];
        if (Number(body.amount)) queues.accounting.push({...row,amount:body.amount,currency:body.currency});
        return ok({id:body.id,status:Number(body.amount)?'priced':'free'});
      }
      if (url.pathname.endsWith('/receive')) {
        const body=req.postDataJSON();
        received.push(body);
        queues.received.push({...queues.accounting.shift(),receivedBy:'محاسب الشركة',receivedAt:'2026-12-23T11:00:00+03:00'});
        return ok({id:body.id,status:'received'});
      }
      const stage=url.searchParams.get('stage');
      requests.push(stage);
      const list=queues[stage];
      return ok({items:list,total:list.length,page:Number(url.searchParams.get('page')),lastPage:1});
    });
    await page.goto(origin);
    await page.waitForFunction(()=>window.MoshDirectWorkReview && !document.getElementById('moshEntry36'));
    const pricing=page.locator('#directWorkPricingEntry'), accounting=page.locator('#directWorkAccountingEntry');
    const dialog=page.locator('#directWorkChargesDialog[open]');
    const setPermissions=(price,bill)=>page.evaluate(([price,bill])=>{
      Object.assign(MoshApi.user,{canApproveTaskPricing:price,canBillApprovedTasks:bill});
      document.dispatchEvent(new CustomEvent('mosh:permissions-applied'));
    },[price,bill]);
    assert.equal(await pricing.count(),0);
    assert.equal(await accounting.count(),0);
    await setPermissions(true,false);
    await pricing.waitFor();
    assert.equal(await accounting.count(),0);
    assert.deepEqual(requests,[]);
    await pricing.click();
    const price=dialog.locator('[data-r34="price"]');
    await price.first().waitFor();
    assert.equal(await price.count(),2);
    assert.equal(await dialog.locator('i').count(),0);
    assert.match(await dialog.innerText(),/مدير القسم/);
    await price.first().click();
    const amount=dialog.locator('[name=amount]'), currency=dialog.locator('[name=currency]');
    const reason=dialog.locator('[name=reason]'), submit=dialog.locator('[type=submit]');
    await amount.fill('١٢٫٣٤٥');
    assert.equal(await submit.isDisabled(),true);
    await currency.selectOption('JOD');
    assert.equal(await submit.isEnabled(),true);
    await submit.click();
    await price.first().waitFor();
    assert.equal(await price.count(),1);
    assert.equal(prices.length,1);
    assert.ok(prices[0].requestId.length>8);
    assert.deepEqual(prices[0],{id:'one',amount:'12.345',currency:'JOD',requestId:prices[0].requestId});
    await page.setViewportSize({width:360,height:720});
    await price.first().click();
    await amount.fill('0');
    await reason.fill('   ');
    assert.equal(await submit.isDisabled(),true);
    assert.equal(await reason.getAttribute('maxlength'),'500');
    await reason.fill('  إعفاء خاص  ');
    assert.equal(await dialog.locator('.r34').evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
    await submit.click();
    await dialog.locator('.r34-empty').waitFor();
    assert.deepEqual(prices[1],{id:'two',amount:'0.00',currency:'USD',reason:'إعفاء خاص',requestId:prices[1].requestId});
    await setPermissions(false,true);
    await dialog.waitFor({state:'hidden'});
    assert.equal(await pricing.count(),0);
    await accounting.click();
    const receive=dialog.locator('[data-r34="receive"]');
    await receive.waitFor();
    assert.equal(await receive.count(),1);
    assert.match(await dialog.innerText(),/12\.345 JOD/);
    assert.equal(await dialog.locator('input').count(),0);
    await receive.click();
    await dialog.locator('.r34-empty').waitFor();
    assert.deepEqual(received,[{id:'one',requestId:received[0].requestId}]);
    await dialog.locator('[data-r34="received"]').click();
    await dialog.locator('.dwr-item').waitFor();
    assert.match(await dialog.innerText(),/محاسب الشركة/);
    assert.equal(await receive.count(),0);
    assert.equal(await dialog.locator('.r34').evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
    assert.deepEqual(requests,['pricing','pricing','pricing','accounting','accounting','received']);
    assert.deepEqual(writes,['/api/direct-work-charges/price','/api/direct-work-charges/price','/api/direct-work-charges/receive']);
    assert.equal(new Set([...prices,...received].map(item=>item.requestId)).size,3);
    await setPermissions(false,false);
    await dialog.waitFor({state:'hidden'});
    assert.equal(await accounting.count(),0);
    assert.deepEqual(errors,[]);
    console.log('PASS direct charges permissions, pricing, zero waiver, receipt and history on desktop and mobile');
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
