// Full ERP runtime with an open project and independently completed work.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup,origin} = require('./manager_distribution.cjs');

(async()=>{
  const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  const errors=[];
  try{
    const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1440,height:960}});
    page.setDefaultTimeout(6500);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('dialog',async d=>{errors.push(d.message());await d.dismiss()});
    const rootTitle='معرض نيكست', parentTaskNo='TASK/50000';
    const family=await setup(page,({state,user})=>{
      Object.assign(user,{isRoot:true,roleId:'app_programmer',taskScope:'all',canOpenTasksSection:true,
        canBillApprovedTasks:true,canBillSalesTasks:false});
      state.finance21={...state.finance21,version:1,audit:[]};
      const root={...state.salesTasks[1],id:'project',taskNo:parentTaskNo,title:rootTitle,pricingStatus:'open'};
      const child={...root,parentTaskId:root.id,parentTaskNo,parentTaskTitle:root.title,
        status:'awaiting_invoice',department:'المحاسبة',employeeState:'finished'};
      state.salesTasks.splice(0,state.salesTasks.length,root,
        {...child,id:'free',title:'خدمة مجانية',taskNo:'TASK/50001',pricingStatus:'free'},
        {...child,id:'paid',title:'تصميم جناح',taskNo:'TASK/50002',pricingStatus:'approved',approvedInvoiceId:'INV:posted'},
        {...child,id:'draft',title:'إعلان',taskNo:'TASK/50003',pricingStatus:'approved'},
        {...child,id:'open',title:'تصوير',taskNo:'TASK/50004',status:'in_progress',department:'التصميم',employeeState:'submitted'},
        {...child,id:'step',title:'خطوة',parentTaskId:'paid',taskNo:'TASK/50005',status:'completed',pricingStatus:undefined});
    });
    const ok=(route,data)=>route.fulfill({json:{success:true,data}});
    await page.route('**/api/tasks/open',route=>{
      const patch=route.request().postDataJSON();
      family.writes.push(patch);
      const row=family.tasks.find(t=>t.id==='open');
      Object.assign(row,patch,{_version:2,pricingStatus:'pending'});
      return ok(route,row);
    });
    await page.route('**/api/r34/sales-task-billing?*',route=>ok(route,{page:1,lastPage:1,total:1,items:[
      {id:'draft',taskNo:'TASK/50003',customer:'عميل اختبار',title:'إعلان',parentTaskNo,parentTaskTitle:rootTitle,
        billingState:'ready',currency:'USD',total:'25.00',reviewKey:'a'.repeat(64)}
    ]}));
    await page.goto(origin);
    await page.waitForFunction(()=>window.MoshTaskPricing&&!document.getElementById('moshEntry36'));
    assert.deepEqual(await page.evaluate(()=>{
      const find=id=>state.salesTasks.find(t=>t.id===id), child=find('open');
      return [taskNeedsPricing(child),taskNeedsPricing(find('step')),isLegacyAccountingPackage(find('project')),
        getAccountingPackageTasks().length,normalizeLegacyPackageSubTasks(),find('free').status,find('paid').status,
        ...[{sharedDistributionChild:true},{customerPackageId:'P1'},{packageItemType:'post'},
          {salesOrderId:'S1'},{salesOrderNo:'SO-1'},{pricingStatus:'sales_order'}]
          .map(fields=>isIndependentPricingChild({...child,...fields}))];
    }),[true,false,false,0,false,'awaiting_invoice','awaiting_invoice',false,false,false,false,false,false]);
    assert.equal(await page.evaluate(()=>managerFinishPackageSubTask('open','project','','التصميم')),true);
    assert.equal(family.writes.length,1);
    assert.equal(family.writes[0].status,'completed');
    assert.equal(family.writes[0].employeeState,'finished');
    assert.equal('pricingStatus' in family.writes[0],false);
    assert.equal(family.tasks[0].status,'in_progress');
    await page.locator('#appSidebar [href="?section=accounting"]').click();
    await page.locator('#billingTaskRows').waitFor({state:'attached'});
    await page.evaluate(()=>{renderAccountingPackages();renderBillingTasks();});
    const rows=page.locator('#billingTaskRows .billing-task-row');
    assert.equal(await rows.count(),3);
    assert.match(await rows.nth(1).textContent(),/TASK\/50000.*معرض نيكست/);
    await page.evaluate(()=>openBillingTaskPreview('paid'));
    assert.match(await page.locator('#billingTaskPreviewBody').innerText(),/TASK\/50000.*معرض نيكست/);
    await page.evaluate(()=>{closeBillingTaskPreview();requestBillingFinalize('free','no_invoice')});
    assert.match(await page.locator('#billingFinalizeMeta').textContent(),/خدمة مجانية/);
    await page.evaluate(()=>closeBillingFinalizeModal());
    await page.locator('[data-department-action=approvedBilling]').click();
    const dialog=page.locator('#salesTaskBillingDialog[open]');
    await dialog.locator('[data-sales-task-billing-review]').waitFor();
    assert.match(await dialog.innerText(),/TASK\/50000.*معرض نيكست/);
    await dialog.locator('[data-sales-task-billing-review]').click();
    assert.match(await dialog.innerText(),/TASK\/50000.*معرض نيكست/);
    await page.keyboard.press('Escape');
    await page.locator('#appSidebar [href="?section=archive"]').click();
    await page.locator('#archiveTaskListsWorkspace').waitFor({state:'attached'});
    const checked=await page.evaluate(()=>{
      const find=id=>state.salesTasks.find(t=>t.id===id), archive=MoshFinance21.finalBilling;
      const protectedDecision=(id,mode,invoice='')=>{
        try{archive(id,mode,invoice,'test');return false;}catch{return true;}
      };
      state.invoices.push({id:'posted',number:'INV/1',customer:find('paid').customer,
        finance21:{status:'posted',pricedTaskId:'paid',currency:'USD',total:1000}});
      const blocked=[protectedDecision('free','invoiced','INV:posted'),protectedDecision('paid','no_invoice'),
        protectedDecision('draft','invoiced','INV:posted'),protectedDecision('step','no_invoice')];
      archive('free','no_invoice','','معفاة');
      archive('paid','invoiced','INV:posted','INV/1');
      blocked.push(protectedDecision('paid','invoiced','INV:posted'));
      renderArchivedTasks();
      return {blocked,paid:archivedTaskList('invoiced').map(t=>t.id),free:archivedTaskList('no_invoice').map(t=>t.id),
        root:find('project').status,pricing:find('project').pricingStatus,billing:state.salesTasks.filter(taskAwaitingBilling).map(t=>t.id)};
    });
    assert.deepEqual(checked,{blocked:[true,true,true,true,true],paid:['paid'],free:['free'],
      root:'in_progress',pricing:'open',billing:['draft']});
    const archive=page.locator('#archiveTaskListsWorkspace');
    assert.equal(await archive.locator('.archive-restore-btn').count(),0);
    assert.match(await archive.textContent(),/TASK\/50000.*معرض نيكست/);
    assert.deepEqual(errors,[]);
    console.log('PASS: ordinary child pricing, free and paid billing, archive, separate parent and step');
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
