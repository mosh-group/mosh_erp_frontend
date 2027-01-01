// Real Sales screens, offline API and synthetic customer/employee identifiers.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup,origin} = require('./manager_distribution.cjs');

async function exercise(browser,manager,width){
  const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width,height:820}});
  const errors=[],writes=[],prompts=[];
  let reads=0,confirm=false,conflict=false,invalid=false;
  const employees=[{id:'sales/a',name:'أحمد'}, {id:'sales/b',name:'ريما <img>'}];
  const assignments=[{customerId:'C/1',employeeIds:['sales/a'],version:6},
    {customerId:'C/3',employeeIds:['former'],version:2}];
  page.setDefaultTimeout(5500);
  page.on('pageerror',error=>errors.push(error.message));
  page.on('dialog',dialog=>{prompts.push(dialog.message());return confirm?dialog.accept():dialog.dismiss()});
  await setup(page,({state,user})=>{
    Object.assign(user,{department:'المبيعات',canManageCustomerRecords:manager,
      canManageCustomerAssignments:manager,globalOverrides:{createCustomers:!manager,editCustomers:!manager}});
    user.moduleOverrides.sales={...user.moduleOverrides.editing,create:!manager,edit:!manager};
    state.departmentManagers={'المبيعات':manager?'M':'D'};
    state.staffProfiles[0].department='المبيعات';
    state.customers=[{id:'C/1',name:'دار النشر',salesperson:'Historic rep',_version:1},
      {id:'C/2',name:'مقهى',customerPrivate:true,_version:1},
      {id:'C/3',name:'دار قديمة',active:false,_version:1}];
    state.salesTasks=[];
  });
  await page.route('**/api/sales/customer-assignments',route=>{
    const request=route.request();
    const reply=data=>route.fulfill({json:{success:true,data}});
    if(request.method()==='GET'){
      reads++;
      if(invalid)return reply({employees,assignments:[{customerId:'C/1',version:'not-a-version'}]});
      return reply({employees,assignments});
    }
    const body=request.postDataJSON();
    writes.push(body);
    if(conflict)return route.fulfill({status:409,json:{success:false,message:'Version conflict'}});
    const row={...body,version:body.version+1};
    assignments.splice(0,assignments.length,...assignments.filter(item=>item.customerId!==body.customerId),row);
    return reply(row);
  });
  const screen=page.locator('#salesDynamic'),dialog=page.locator('#moshCustomerContacts');
  const assign=screen.locator('[data-customer-assignment]');
  const save=dialog.locator('[data-cc=save]'),search=dialog.locator('input[type=search]');
  const row=id=>dialog.locator('[data-cc-client="'+id+'"]');
  const rep=id=>dialog.locator('input[value="'+id+'"]');
  const actions=page.locator('#m15SalesTools [data-value=newcustomer],#m15SalesTools [data-value=editcustomer]');
  try{
    await page.goto(origin+'/?section=sales');
    await page.locator('#salesApp.active').waitFor();
    await page.waitForFunction(()=>window.MoshCustomerContacts&&window.MoshAuth37?.current());
    await page.evaluate(()=>salesList('customergroup'));
    await screen.locator('.customer-list-name').first().waitFor();
    assert.equal(await actions.count(),manager?2:0);
    assert.equal(await assign.count(),manager?1:0);
    assert.equal(reads,0);
    if(!manager){
      await page.evaluate(()=>{
        renderNewCustomerForm();renderEditCustomerForm('C/1');
        MoshMarketingCustomer25.inject();
        return MoshCustomerContacts.open('C/1',null,true);
      });
      assert.equal(await page.locator('#newCustomerName,#r25MarketingAddCustomer').count(),0);
      assert.equal(await page.locator('#customersDrop [onclick*=newcustomer]:visible,#customersDrop [onclick*=editcustomer]:visible').count(),0);
      assert.equal(reads,0);
      return;
    }
    await assign.click();
    await row('C/1').waitFor();
    assert.match(await row('C/1').innerText(),/أحمد/);
    assert.match(await row('C/2').innerText(),/غير مسند/);
    assert.doesNotMatch(await dialog.innerText(),/Historic rep/);
    await search.fill('احمد');
    assert.equal(await dialog.locator('[data-cc-client]').count(),1);
    await search.clear();
    await dialog.locator('input[type=checkbox]').check();
    assert.equal(await dialog.locator('[data-cc-client]').count(),1);
    await search.fill('مقهى');
    await row('C/2').click();
    assert(await save.isDisabled());
    await rep('sales/a').check();
    await search.fill('ريما');
    assert(await rep('sales/a').isHidden());
    assert.equal(await dialog.locator('img').count(),0);
    await rep('sales/b').check();
    await save.click();
    await dialog.getByText('حُفظ الإسناد').waitFor();
    assert.deepEqual(writes,[{customerId:'C/2',employeeIds:['sales/a','sales/b'],version:0}]);
    assert(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await rep('sales/a').uncheck();
    await rep('sales/b').uncheck();
    await save.click();
    assert.match(prompts[0],/آخر إسناد/);
    assert.equal(writes.length,1);
    confirm=true;
    await save.click();
    await dialog.getByText('حُفظ الإسناد').waitFor();
    assert.deepEqual(writes[1],{customerId:'C/2',employeeIds:[],version:1});
    await dialog.locator('[data-cc=list]').click();
    await search.clear();
    await dialog.locator('input[type=checkbox]').uncheck();
    await row('C/3').click();
    assert.equal(await dialog.locator('[type=checkbox]').count(),1);
    assert(await rep('former').isChecked());
    assert.match(await dialog.innerText(),/أزل تحديد المندوب/);
    await rep('former').uncheck();
    assert(await save.isEnabled());
    await rep('former').check();
    await dialog.locator('[data-cc=list]').click();
    await row('C/1').click();
    conflict=true;
    await rep('sales/b').check();
    await save.click();
    await dialog.getByText(/تغيّر الإسناد/).waitFor();
    assert(await rep('sales/b').isDisabled());
    assert.equal(writes[2].version,6);
    assignments[0].version=7;
    await save.click();
    await rep('sales/b').waitFor();
    assert.equal(reads,2);
    assert.equal(writes.length,3);
    assert(!await rep('sales/b').isChecked());
    await dialog.locator('[data-cc=close]').click();
    await screen.locator('.customer-list-name').first().click();
    invalid=true;
    await assign.click();
    await dialog.getByText('تعذّر قراءة إسنادات العملاء.').waitFor();
    assert.equal(await save.count(),0);
    invalid=false;
    await dialog.locator('[data-cc=reload]').click();
    assert(await rep('sales/a').isChecked());
    assert.equal(writes.length,3);
    await page.evaluate(()=>{
      MoshApi.user.canManageCustomerAssignments=false;
      document.dispatchEvent(new Event('mosh:permissions-applied'));
    });
    await dialog.waitFor({state:'detached'});
    assert.equal(await assign.count(),0);
  }finally{
    await page.close();
    assert.deepEqual(errors,[]);
  }
}

async function administrationCustomers(browser){
  const page=await browser.newPage({offline:true,serviceWorkers:'block'});
  const customer={id:'admin-client',name:'مكتبة النور',_version:1};
  const writes=[],errors=[];
  page.setDefaultTimeout(5500);
  page.on('pageerror',error=>errors.push(error.message));
  page.on('dialog',dialog=>dialog.type()==='confirm'?dialog.accept():dialog.dismiss());
  page.on('request',request=>{
    const path=new URL(request.url()).pathname;
    if(request.method()!=='GET'&&/^\/api\/(customers|sales|transactions)(\/|$)/.test(path))writes.push(path);
  });
  try{
    await setup(page,({state,user})=>{
      Object.assign(user,{department:'الإدارة',roleId:'role_employee',taskScope:'mine',landing:'running',
        canManageCustomerRecords:true,canManageCustomerAssignments:true,
        moduleOverrides:{admin:{view:true,running:true,dashboard:false},sales:{view:false}}});
      state.staffProfiles[0].department='الإدارة';
      state.customers=[{id:'other',name:'عميل آخر',_version:1},customer];
      state.salesTasks=[];
    });
    await page.route('**/api/sales/customer-assignments',route=>route.fulfill({
      json:{success:true,data:{employees:[{id:'rep',name:'نور'}],assignments:[]}}
    }));
    await page.goto(origin+'/?section=admin');
    const entry=page.locator('#adminApp.active [data-department-action="customerAssignments"]');
    const dialog=page.locator('#moshCustomerContacts');
    const modal=page.locator('#r39MarketingCustomerModal');
    const name=modal.locator('#newCustomerName');
    await entry.waitFor();
    assert.equal(await page.evaluate(()=>MoshAuth37.canModule('sales','view')),false);
    for(const action of ['newCustomer','editCustomer']){
      await entry.click();
      if(action==='editCustomer')await dialog.locator('[data-cc-client="admin-client"]').click();
      await dialog.locator('[data-cc="'+action+'"]').click();
      await dialog.waitFor({state:'detached'});
      await name.waitFor();
      assert.equal(await name.inputValue(),action==='editCustomer'?customer.name:'');
      await modal.locator('[data-r39-close]').click();
      await modal.waitFor({state:'detached'});
      assert(await entry.isVisible());
    }
    assert.deepEqual(writes,[]);
    assert.deepEqual(errors,[]);
  }finally{await page.close()}
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND']});
  try{
    await administrationCustomers(browser);
    await exercise(browser,false,1280);
    await exercise(browser,true,390);
    await exercise(browser,true,1280);
    console.log('PASS customer assignments, legacy permission overrides, conflict and removal');
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
