// Offline Sales forms with a global numbering sequence beyond the visible rows.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {setup,origin}=require('./manager_distribution.cjs');

async function exercise(browser){
  const page=await browser.newPage({offline:true,serviceWorkers:'block'});
  const errors=[],reservations=[],writes=[];
  page.setDefaultTimeout(6500);
  page.on('pageerror',err=>errors.push(err.message));
  page.on('dialog',dialog=>dialog.accept());
  await setup(page,({state,user})=>{
    user.department='المبيعات';
    user.moduleOverrides.sales={...user.moduleOverrides.editing};
    state.departmentManagers={'المبيعات':'M'};
    state.staffProfiles[0].department='المبيعات';
    state.operations18.approvers=[];
    state.customers=[{id:'one',name:'عميل أول'},{id:'two',name:'عميل ثان'}];
    state.salesTasks=[];
  });
  const reply=(route,data)=>route.fulfill({json:{success:true,data}});
  await page.route('**/api/sales/document-number',route=>{
    reservations.push(route.request().postDataJSON());
    return reply(route,{number:['S00470','S00471','MSC/00980'][reservations.length-1]});
  });
  await page.route('**/api/transactions',route=>{
    const {operations}=route.request().postDataJSON();
    writes.push(...operations);
    return reply(route,{transactionId:'transaction'+writes.length,
      changes:operations.map(({id,resource,data})=>({id,resource,data:{...data,_version:1}}))});
  });
  try{
    await page.goto(origin+'/?section=sales');
    await page.locator('#salesApp.active').waitFor();
    await page.waitForFunction(()=>window.MoshAuth37?.current());
    await page.evaluate(()=>salesList('quotes'));
    const area=page.locator('#salesDynamic');
    await area.locator('[onclick="newQuote()"]').click();
    await area.locator('#fCustomer').selectOption({value:'عميل أول'});
    await area.locator('#fCustomer').selectOption({value:'عميل ثان'});
    await page.evaluate(()=>addNoteLine());
    assert.match(await area.innerText(),/S00470/);
    assert.equal(writes.length,0);
    await area.locator('[onclick="saveQuoteForm()"]').click();
    await area.locator('tr.data').filter({hasText:'S00470'}).click();
    assert.equal(writes[0].data.customerId,'two');
    assert.equal(writes[0].data.number,'S00470');
    await page.evaluate(()=>duplicateQuote());
    assert.equal(writes[1].data.number,'S00471');
    assert.equal(writes[1].data.customerId,'two');
    await page.evaluate(()=>salesList('servicecontracts'));
    await area.locator('[onclick="newServiceContract()"]').click();
    const customer=area.locator('select[onchange^=handleServiceContractCustomer]');
    await customer.selectOption({value:'عميل أول'});
    await customer.selectOption({value:'عميل ثان'});
    assert.match(await area.innerText(),/MSC\/00980/);
    await page.evaluate(()=>saveServiceContract());
    assert.equal(writes[2].data.customerId,'two');
    assert.equal(writes[2].data.contractNumber,'MSC/00980');
    assert.deepEqual(reservations,[{kind:'quotation'},{kind:'quotation'},{kind:'contract'}]);
    assert.deepEqual(errors,[]);
  }catch(error){
    console.error(errors,writes.map(w=>[w.resource,w.action,w.data?.customerId]),await page.evaluate(()=>({
      customer:workingQuote?.customer,customerId:workingQuote?.customerId,notes:workingQuote?.notes,
      records:state.quotations.map(q=>q.number),visible:document.querySelector('#salesDynamic')?.innerText.slice(0,200)
    })));
    throw error;
  }finally{await page.close()}
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND']});
  try{await exercise(browser);console.log('PASS sales quotation, duplicate and contract reservation')}
  finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
