// Full creation, executive and accounting surfaces with synthetic offline data.
const assert = require('node:assert/strict');
const {chromium}=require('playwright');
const {setup,origin}=require('./manager_distribution.cjs');

(async()=>{
 const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
   args:['--disable-background-networking','--disable-component-update','--disable-sync']});
 const errors=[];
 try {
  const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1440,height:960}});
  page.setDefaultTimeout(6700);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('dialog',async d=>{errors.push(d.message());await d.dismiss();});
  const costs={count:3,totals:[{currency:'SYP',amount:'300000.00'},{currency:'JOD',amount:'15.125'}],
    references:['PR-1','PR-2','PR-3'],vendor:'private-vendor',quotes:['private-quote']};
  const offer={id:'offer',title:'مهمة بسعر مقترح',customer:'عميل اختبار',version:3,amount:'100.00',currency:'USD',
    parentTaskNo:'TASK/00999',parentTaskTitle:'تنظيم المعرض',purchaseRevision:'revision+opaque/1=',purchaseCosts:costs};
  const created=[],approved=[],drafts=[],stale=[],pricing=[
    offer,
    {id:'blank',title:'مهمة بلا سعر',customer:'عميل اختبار',version:2,amount:null,currency:'USD',purchaseRevision:'no-purchases',
      separateSubtasks:[{taskNo:'TASK/00411',title:'ريل نيكست',state:'invoiced'},{taskNo:'TASK/00412',title:'تصميم',state:'free'}]},
    {id:'gift',title:'مهمة مجانية',customer:'عميل اختبار',version:1,amount:'0.00',currency:'USD'}
  ];
  await setup(page,({state,user})=>{
    state.finance21={...state.finance21,version:1,audit:[]};
    Object.assign(user,{isRoot:true,roleId:'app_programmer',taskScope:'all',canOpenTasksSection:true,
      canApproveTaskPricing:true,canSetTaskPrice:true,canBillApprovedTasks:true,canBillSalesTasks:false});
    const base={...state.salesTasks[1],department:'المحاسبة',status:'awaiting_invoice',employeeState:'finished'};
    state.salesTasks.splice(0,state.salesTasks.length,
      {...base,id:'free',title:'مجانية',pricingStatus:'free'},
      {...base,id:'paid',title:'مدفوعة',pricingStatus:'approved'},
      {...base,id:'posted',title:'مرحّلة',pricingStatus:'approved',approvedInvoiceId:'INV:posted'},
      {...base,id:'legacy',title:'سابقة'},
      {...base,id:'open',title:'غير مكتملة',pricingStatus:'open',employeeState:'submitted'},
      {...base,id:'pending',title:'معلّقة',department:'المهمات',status:'in_progress',pricingStatus:'pending'});
  });
  const ok=(route,data)=>route.fulfill({json:{success:true,data}});
  await page.route('**/api/task-views/reserve',route=>ok(route,{first:901+created.length,last:901+created.length}));
  await page.route('**/api/tasks',route=>{
    const body=route.request().postDataJSON();
    created.push(body);
    const {pricing,...row}=body;
    return ok(route,{...row,_version:1});
  });
  await page.route('**/api/r34/task-pricing?*',route=>ok(route,{items:pricing,total:pricing.length,page:1,lastPage:1}));
  await page.route('**/api/r34/tasks/*/approve-pricing',route=>{
    const id=new URL(route.request().url()).pathname.split('/').at(-2);
    const body=route.request().postDataJSON();
    if(id==='offer' && body.purchaseRevision!==offer.purchaseRevision){
      stale.push(body);
      return route.fulfill({status:409,json:{message:'تغيّرت تكلفة الشراء. راجع السعر من جديد.'}});
    }
    approved.push({id,body});
    pricing.splice(pricing.findIndex(t=>t.id===id),1);
    return ok(route,{id,pricingStatus:body.amount==='0'?'free':'approved'});
  });
  await page.route('**/api/r34/sales-task-billing?*',route=>{
    if(new URL(route.request().url()).searchParams.get('approved')!=='1')return route.fulfill({status:403});
    return ok(route,{page:1,total:2,lastPage:1,items:[
      {id:'paid',title:'مدفوعة',customer:'عميل اختبار',billingState:'ready',currency:'USD',total:'150.00',reviewKey:'a'.repeat(64)},
      {id:'free',title:'مجانية',customer:'عميل اختبار',billingState:'free',currency:'USD',total:'0.00'}
    ]});
  });
  await page.route('**/api/r34/sales-task-billing/paid/draft',route=>{
    drafts.push(route.request().postDataJSON());
    return ok(route,{taskId:'paid',created:true,invoice:{id:'inv1',number:'INV/001',status:'draft'}});
  });
  await page.goto(origin);
  await page.waitForFunction(()=>window.MoshTaskPricing&&!document.getElementById('moshEntry36'));
  const create=async value=>{
    await page.evaluate(()=>openStandaloneTaskModal());
    await page.locator('#standaloneTaskTitle').fill('تصميم');
    await page.locator('#standaloneTaskCustomer').selectOption('عميل اختبار');
    await page.locator('#standaloneTaskDepartment').selectOption('التصميم');
    const amount=page.locator('#standalonePriceAmount');
    assert.equal(await amount.inputValue(),'');
    if(value){
      await amount.fill('100.123');
      await page.locator('#standaloneTaskCreateBtn').click();
      assert.equal(created.length,0);
      await amount.fill(value);
    }
    await page.locator('#standaloneTaskCreateBtn').click();
    await page.locator('#standaloneTaskModal').waitFor({state:'hidden'});
  };
  await create('١٢٥٫٥');
  assert.deepEqual(created[0].pricing,{amount:'125.50',currency:'USD'});
  await create('');
  assert.equal('pricing' in created[1],false);
  await page.locator('#taskPricingEntry').click();
  const dialog=page.locator('#taskPricingDialog[open]');
  const review=dialog.locator('[data-r34=price]').first(),submit=dialog.locator('button[type=submit]');
  const note=dialog.locator('[data-pricing-purchases]');
  const parent=dialog.locator('[data-pricing-parent]');
  await review.waitFor();
  assert.equal(await note.count(),1);
  assert.match(await note.innerText(),/مشتريات منفّذة.*3/);
  assert.match(await parent.innerText(),/TASK\/00999.*تنظيم المعرض/);
  assert.doesNotMatch(await dialog.innerText(),/private-|revision\+opaque|PR-1|300,000/);
  await review.click();
  assert.match(await parent.innerText(),/TASK\/00999.*تنظيم المعرض/);
  assert.match(await note.innerText(),/300,000\.00 SYP/);
  assert.match(await note.innerText(),/15\.125 JOD/);
  for(const ref of costs.references)assert.ok((await note.innerText()).includes(ref));
  assert.doesNotMatch(await dialog.innerText(),/private-|revision\+opaque/);
  assert.equal(await dialog.locator('[name=amount]').inputValue(),'100.00');
  offer.purchaseRevision='revision+opaque/2=';
  costs.totals[0].amount='321000.00';
  await submit.click();
  await dialog.getByText('تغيّرت تكلفة الشراء. راجع السعر من جديد.').waitFor();
  assert.equal(stale[0].purchaseRevision,'revision+opaque/1=');
  assert.ok(await submit.isDisabled());
  await dialog.locator('[data-r34=back]').click();
  await review.click();
  assert.match(await note.innerText(),/321,000\.00 SYP/);
  await dialog.locator('[name=amount]').fill('150');
  await submit.click();
  assert.equal(approved.length,0);
  await dialog.locator('[name=reason]').fill('تغيّر نطاق العمل');
  await submit.click();
  await review.click();
  assert.equal(await note.count(),0);
  assert.equal(await parent.count(),0);
  const separate=dialog.locator('[data-pricing-separate]');
  await separate.locator('summary').click();
  assert.match(await separate.innerText(),/TASK\/00411.*ريل نيكست.*تمت الفوترة/);
  assert.match(await separate.innerText(),/TASK\/00412.*تصميم.*مجانية/);
  await dialog.locator('[name=currency]').selectOption('JOD');
  await dialog.locator('[name=amount]').fill('8.123');
  await submit.click();
  await review.click();
  await submit.click();
  assert.equal(approved.length,2,'zero must be explicitly confirmed as free');
  await dialog.locator('[name=free]').check();
  await submit.click();
  assert.equal(approved.length,2);
  await dialog.locator('[name=reason]').fill('هدية');
  await submit.click();
  await dialog.locator('.r34-empty').waitFor();
  assert.deepEqual(approved.map(({id,body:{amount,currency,version,reason}})=>[id,amount,currency,version,reason]),
    [['offer','150.00','USD',3,'تغيّر نطاق العمل'],['blank','8.123','JOD',2,''],['gift','0','USD',1,'هدية']]);
  assert.ok(approved.every(r=>r.body.requestId));
  assert.equal(approved[0].body.purchaseRevision,'revision+opaque/2=');
  assert.equal(approved[1].body.purchaseRevision,'no-purchases');
  assert.equal('purchaseRevision' in approved[2].body,false);
  assert.doesNotMatch(JSON.stringify(approved),/purchaseCosts|private-|PR-1/);
  await page.keyboard.press('Escape');
  await page.locator('#appSidebar [href="?section=accounting"]').click();
  await page.locator('[data-department-action=approvedBilling]').click();
  const bills=page.locator('#salesTaskBillingDialog[open]');
  await bills.locator('[data-sales-task-billing-review]').waitFor();
  assert.equal(await bills.locator('[data-sales-task-billing-review]').count(),1);
  await bills.locator('[data-sales-task-billing-review]').click();
  await bills.locator('[data-sales-task-billing-confirm]').click();
  await bills.getByText('INV/001').waitFor();
  assert.deepEqual(drafts,[{confirmSale:true,approved:true,reviewKey:'a'.repeat(64)}]);
  await page.keyboard.press('Escape');
  assert.deepEqual(await page.evaluate(()=>state.salesTasks.map(t=>[t.id,billingDecisionAllowed(t,'invoiced'),billingDecisionAllowed(t,'no_invoice')])),
    [['free',false,true],['paid',false,false],['posted',true,false],['legacy',true,true],['open',false,false],['pending',false,false]]);
  assert.ok(await page.evaluate(()=>taskNeedsPricing(state.salesTasks.find(t=>t.id==='open'))));
  for (const link of ['pricedTaskId','customerPackageId','legacyDraft']) {
    await page.evaluate(link=>{
      const invoice={id:link,number:'INV/'+link,customer:'عميل اختبار',finance21:{
        status:'draft',currency:'USD',date:'2026-02-01',dueDate:'2026-02-01',total:15000,
        lines:[{name:'خدمة',qty:1,price:'150.00',tax:0,discount:0}], [link]:'1'}};
      state.invoices.push(invoice);
      const open=document.createElement('button');
      open.dataset.f21='doc';
      open.dataset.value='INV:'+link;
      document.body.append(open);
      open.click();
      open.remove();
    },link);
    const detail=page.locator('#f21Modal');
    await detail.locator('[data-f21="submit"]').waitFor();
    assert.equal(await detail.locator('[data-f21="cancel-doc"]').count(),1);
    assert.equal(await detail.locator('[data-f21="edit-doc"]').count(),link==='legacyDraft'?1:0);
    await detail.locator('[data-f21="close"]').first().click();
    await detail.waitFor({state:'detached'});
  }
  assert.deepEqual(await page.evaluate(()=>{
    const archive=MoshFinance21.finalBilling;
    const find=id=>state.salesTasks.find(t=>t.id===id);
    const blocked=(id,mode,link)=>{
      try {archive(id,mode,link,'test');return false;} catch {return find(id).status==='awaiting_invoice';}
    };
    const guards=[blocked('free','invoiced','INV:posted'),blocked('paid','no_invoice',''),
      blocked('paid','invoiced','INV:posted'),blocked('posted','invoiced','INV:wrong')];
    state.invoices.push({id:'posted',number:'INV/002',customer:find('posted').customer,
      finance21:{status:'posted',pricedTaskId:'posted',currency:'USD',total:15000}});
    archive('posted','invoiced','INV:posted','INV/002');
    archive('free','no_invoice','','مجانية');
    return [guards,find('posted').status,find('posted').finance21InvoiceId,find('free').status];
  }),[[true,true,true,true],'archived_invoiced','INV:posted','archived_no_invoice']);
  pricing.push(offer);
  await page.evaluate(()=>MoshTaskPricing.open());
  await review.click();
  await note.waitFor();
  assert.deepEqual(await page.evaluate(()=>{
    Object.assign(MoshApi.user,{canSetTaskPrice:false,canBillApprovedTasks:false,canApproveTaskPricing:false});
    document.dispatchEvent(new Event('mosh:permissions-applied'));
    openStandaloneTaskModal();
    return [document.querySelector('#standaloneTaskPricing').hidden,!!document.getElementById('taskPricingEntry'),MoshSalesTaskBilling.available(true)];
  }),[true,false,false]);
  assert.equal(await page.locator('#taskPricingDialog [data-pricing-purchases]').count(),0);
  await page.evaluate(()=>{
    MoshApi.user.canApproveTaskPricing=true;
    MoshTaskPricing.open();
  });
  await review.click();
  await note.waitFor();
  await page.evaluate(()=>document.dispatchEvent(new CustomEvent('mosh:session-expired',{detail:{reason:'expired'}})));
  assert.equal(await page.locator('#taskPricingDialog [data-pricing-purchases]').count(),0);
  assert.equal(await dialog.count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS: creator proposal, executive purchases, stale approvals, session cleanup, billing and archive eligibility');
 } catch(error) {console.error(errors);throw error;} finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
