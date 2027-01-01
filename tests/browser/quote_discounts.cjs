// Quotation editor in the real app. All data and API calls are local fixtures.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {setup,origin}=require('./manager_distribution.cjs');

async function exercise(browser){
  const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1366,height:840}});
  const errors=[],prompts=[];
  page.setDefaultTimeout(5000);
  page.on('pageerror',err=>errors.push(err.message));
  page.on('dialog',dialog=>{prompts.push(dialog.message());return dialog.accept()});
  await setup(page,({state,user})=>{
    user.department='المبيعات';
    user.moduleOverrides.sales={...user.moduleOverrides.editing};
    state.departmentManagers={'المبيعات':'M'};
    state.staffProfiles[0].department='المبيعات';
    state.operations18.approvers=[];
    state.customers=[{id:'one',name:'عميل أول'}];
    state.services=[{id:'service1',name:'تصوير',serviceDescription:'خدمة تجريبية',active:true}];
    state.salesTasks=[];
  });
  await page.route('**/api/sales/document-number',route=>route.fulfill({json:{success:true,data:{number:'S00470'}}}));
  try{
    await page.goto(origin+'/?section=sales');
    await page.locator('#salesApp.active').waitFor();
    await page.waitForFunction(()=>window.MoshAuth37?.current());
    await page.evaluate(()=>salesList('quotes'));
    const area=page.locator('#salesDynamic');
    const field=(key,i=0)=>area.locator('[data-quote-field="'+key+'"]').nth(i);
    await area.locator('[onclick="newQuote()"]').click();
    await area.locator('#fCustomer').selectOption({value:'عميل أول'});
    await area.locator('#fQuoteCurrency').selectOption('USD');
    await area.locator('[onclick="addProductLine()"]').click();
    await field('product').fill('خدمة باتفاق هاتفي');
    await field('qty').fill('2');
    await field('price').fill('100');
    await field('discountAmount').fill('20');
    await field('tax').fill('10');
    assert.equal(await area.locator('#grandTotal').textContent(),'198.00');
    await area.locator('[aria-controls="quoteServiceCatalog"]').click();
    await area.locator('#quoteCatalogService').selectOption({value:'تصوير'});
    await area.locator('#quoteServiceCatalog [type=submit]').click();
    assert.equal(await field('product',1).inputValue(),'تصوير');
    await field('price',1).fill('100');
    assert.equal(await area.locator('#grandTotal').textContent(),'298.00');
    await area.locator('#quoteDiscountMode').selectOption('total');
    assert.match(prompts.at(-1),/سيمسح/);
    assert.equal(await field('discountAmount').count(),0);
    const total=area.locator('#quoteDiscountTotal');
    await total.fill('500');
    assert.match(await area.locator('#quoteDiscountError').textContent(),/الحسم أكبر/);
    await total.fill('30');
    assert.equal(await area.locator('#quoteDiscountError').textContent(),'');
    assert.equal(await area.locator('#grandTotal').textContent(),'288.00');
    const q=await page.evaluate(()=>syncQuoteFormToWorking());
    assert.equal(q.discountMode,'total');
    assert.equal(q.discountTotal,30);
    assert.equal(q.lines[0].product,'خدمة باتفاق هاتفي');
    assert.deepEqual(q.lines.map(l=>l.discount),[10,10]);
    assert.ok(q.lines.every(l=>l.discountAmount===undefined));
    assert.deepEqual(errors,[]);
  }finally{await page.close()}
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND']});
  try{await exercise(browser);console.log('PASS quotation editor, manual + catalog services and both discount methods')}
  finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
