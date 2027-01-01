// Offline accounting UI. Number of tasks must not multiply the contractual amount.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {setup,origin}=require('./manager_distribution.cjs');

async function test(browser){
  const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1380,height:840}});
  page.setDefaultTimeout(5600);
  const errors=[],writes=[];
  page.on('pageerror',err=>errors.push(err.message));
  const order={id:'Q/1',kind:'order',title:'طلب صور',customer:'العميل الأول',number:'S00301',stage:'ready',
    completed:3,count:3,currency:'USD',total:19.95,reviewKey:'key1'};
  const items=[
    order,
    {...order,id:'Q2',stage:'waiting',count:0,completed:0,number:'S00302',total:'100.10'},
    {...order,id:'Q3',stage:'in_progress',completed:1,number:'S00303',total:'10.20'},
    {...order,id:'Q4',stage:'ready',number:'S00304',total:'2.301',currency:'JOD',withoutTasks:true,count:0,completed:0},
    {...order,id:'Q5',stage:'review',number:'S00305',reason:'تحتاج مراجعة',total:null},
    {...order,id:'Q6',stage:'invoiced',number:'S00306',invoice:{id:'paid',number:'INV/00999',status:'posted'}},
    {id:'P1',kind:'package',title:'باقة رمضان',customer:'شركة أ',stage:'in_progress',total:'1300.00',
      currency:'USD',completed:3,count:15},
    {id:'P2',kind:'package',title:'باقة العيد',customer:'شركة ب',stage:'ready',total:'20.00',
      currency:'USD',completed:4,count:4},
  ];
  await setup(page,({state,user})=>{
    state.salesTasks=[];
    state.finance21={...state.finance21,version:1,audit:[]};
    state.quotations=[
      {id:'Q/1',status:'order',number:'S00301',customer:'العميل الأول',salesReview:{state:'approved'}},
      {id:'legacy',status:'order',number:'S00001',customer:'العميل الأول'}
    ];
    user.moduleOverrides.accounting={...user.moduleOverrides.editing};
    state.departmentManagers={'المحاسبة':'M'};
    state.staffProfiles[0].department='المحاسبة';
    Object.assign(user,{department:'المحاسبة',canBillApprovedTasks:true,
      customerPackagePermissions:{view:true,bill:true,pricing:true}});
  });
  const reply=(route,data)=>route.fulfill({json:{success:true,data}});
  await page.route('**/api/sales/outlook',route=>reply(route,{items}));
  await page.route('**/api/sales/order-invoice-draft',route=>{
    writes.push(route.request().postDataJSON());
    if(writes.length===1)return route.fulfill({status:409,json:{success:false,message:'حدّث البيانات'}});
    order.invoice={id:'draft',number:'INV/00123',status:'draft'};
    order.stage='draft';
    return reply(route,{created:true,invoice:order.invoice});
  });
  try{
    await page.goto(origin+'/?section=accounting');
    await page.locator('#accountingApp.active').waitFor();
    const entry=page.locator('[data-department-action="salesOutlook"]');
    await entry.click();
    const panel=page.locator('#salesOutlookDialog[open]');
    const rows=panel.locator('[data-outlook-row]');
    const filter=key=>panel.locator('[data-group="'+key+'"]');
    const action=key=>panel.locator('[data-outlook="'+key+'"]');
    await rows.first().waitFor();
    assert.equal(await rows.count(),items.length);
    for(const width of [1380,390]){
      await page.setViewportSize({width,height:840});
      assert.ok(await panel.locator('.r34-table-wrap').evaluate(table=>table.scrollWidth<=table.clientWidth+1));
    }
    await page.setViewportSize({width:1380,height:840});
    assert.deepEqual(await filter('in_progress').locator('strong bdi').allTextContents(),['1,410.30 USD']);
    assert.deepEqual(await filter('ready').locator('strong bdi').allTextContents(),['2.301 JOD','39.95 USD']);
    assert.equal(await action('review').count(),2);
    assert.equal(await action('package').count(),1);
    assert.equal(await rows.filter({hasText:'بدون مهام'}).count(),1);
    await rows.filter({hasText:'S00304'}).locator('[data-outlook=review]').click();
    assert.ok((await panel.locator('.r34-card').innerText()).includes('بدون مهام'));
    await action('back').click();
    await filter('review').click();
    assert.equal(await rows.count(),1);
    assert.ok((await rows.innerText()).includes('S00305'));
    await filter('ready').click();
    assert.equal(await rows.count(),3);
    await panel.locator('[data-outlook-search]').fill('S00301');
    assert.equal(await rows.count(),1);
    await action('review').click();
    await action('back').click();
    assert.equal(writes.length,0);
    await action('review').click();
    await action('confirm').click();
    await panel.locator('[data-r34-error]').waitFor();
    assert.equal(await action('confirm').count(),0);
    order.reviewKey='key2';
    await action('refresh').click();
    await action('review').click();
    await action('confirm').click();
    await panel.getByText('INV/00123').waitFor();
    assert.deepEqual(writes,[{id:'Q/1',reviewKey:'key1'},{id:'Q/1',reviewKey:'key2'}]);
    assert.deepEqual(await filter('draft').locator('strong bdi').allTextContents(),['19.95 USD']);
    assert.deepEqual(await filter('ready').locator('strong bdi').allTextContents(),['2.301 JOD','20.00 USD']);
    assert.equal(await action('review').count(),0);
    await action('all').click();
    await page.evaluate(()=>{window.MoshCustomerPackages.show=id=>window.selectedPackage=id});
    await action('package').click();
    assert.equal(await page.evaluate(()=>window.selectedPackage),'P2');
    await panel.waitFor({state:'hidden'});

    // The legacy manual invoice feature may not reprice or re-select managed orders.
    await page.evaluate(()=>{
      const open=document.createElement('button');
      open.dataset.f21='new-invoice';
      document.body.append(open);open.click();open.remove();
    });
    const modal=page.locator('#f21Modal');
    await modal.locator('#f21Quote').waitFor();
    assert.equal(await modal.locator('option[value="Q/1"]').count(),0);
    assert.equal(await modal.locator('option[value="legacy"]').count(),1);
    await modal.locator('[data-f21="close"]').first().click();
    await modal.waitFor({state:'detached'});
    await page.evaluate(()=>{
      state.invoices.push({id:'draft',number:'INV/00123',customer:'العميل الأول',finance21:{
        status:'draft',currency:'USD',date:'2026-02-01',dueDate:'2026-02-01',total:1995,
        lines:[{name:'خدمة',qty:1,price:'19.95',tax:0,discount:0}],salesOrderId:'Q/1',sourceId:'Q/1'}});
      const open=document.createElement('button');
      open.dataset.f21='doc';open.dataset.value='INV:draft';
      document.body.append(open);open.click();open.remove();
    });
    await modal.locator('[data-f21="submit"]').waitFor();
    assert.equal(await modal.locator('[data-f21="cancel-doc"]').count(),1);
    assert.equal(await modal.locator('[data-f21="edit-doc"]').count(),0);
    await modal.locator('[data-f21="close"]').first().click();
    await modal.waitFor({state:'detached'});
    await entry.click();
    await rows.first().waitFor();
    await page.evaluate(()=>{
      MoshApi.user.canBillApprovedTasks=false;
      document.dispatchEvent(new Event('mosh:permissions-applied'));
    });
    await panel.waitFor({state:'hidden'});
    assert.equal(await page.evaluate(()=>MoshSalesOutlook.open()),false);
    assert.deepEqual(errors,[]);
  }catch(e){
    console.error(errors,(await page.locator('#salesOutlookDialog').innerText({timeout:400}).catch(()=>'' )).slice(0,480));
    throw e;
  }finally{await page.close()}
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND']});
  try{await test(browser);console.log('PASS accounting sales outlook totals, stale draft, package link, manual invoice isolation and access revocation')}
  finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
