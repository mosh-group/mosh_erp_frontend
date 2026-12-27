// Finishing a package only changes its list. Billing remains independent of that action.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup, origin} = require('./manager_distribution.cjs');

async function check(browser) {
  const page = await browser.newPage({offline:true, serviceWorkers:'block', viewport:{width:1440,height:960}});
  page.setDefaultTimeout(8500);
  const errors = [], writes = [], confirmations = [];
  page.on('pageerror',error => errors.push(error.message));
  page.on('dialog',async dialog => {
    if (dialog.type() !== 'confirm') errors.push(dialog.message());
    confirmations.push(dialog.type());
    await dialog.accept();
  });
  await setup(page,({user,state})=>{
    Object.assign(user,{roleId:'role_admin',isRoot:true,department:'الإدارة',
      customerPackagePermissions:{view:true,link:true,create:true,pricing:true,price:true,bill:true}});
    state.salesTasks.length = 0;
  });
  const pkg = {
    id:'first',number:'PKG-000001',name:'باقة كانون الأول',customerId:'client',customer:'عميل اختبار',
    createdBy:'مدير الاختبار',createdAt:'2026-12-01',notes:'ملاحظات العميل',targets:{reel:1,post:1,story:1},
    counts:{reel:{created:1,done:1},post:{created:1,done:1},story:{created:1,done:1}},
    currency:'EUR',budget:'25.50',spentAmount:'20.00',remainingAmount:'5.50',
    serviceFee:'80.00',adFee:'30.00',customerTotal:'110.00',adMargin:'4.50',billingStatus:'ready',version:3,
    tasks:['reel','post','story'].map((kind,i)=>({id:'T'+i,packageItemType:kind,title:'مهمة '+i,
      department:'التسويق',employeeState:'finished',status:'completed',done:true}))
  };
  const rows = [pkg,{...pkg,id:'second',number:'PKG-000002',name:'اتفاقية ثانية'},
    {...pkg,id:'partial',number:'PKG-000003',billingStatus:'pending',
      counts:{...pkg.counts,post:{created:1,done:0}},tasks:pkg.tasks.map(t=>({...t,done:t.packageItemType!=='post'}))}];
  const endpoint = '/api/customer-packages';
  let grant = false;
  await page.route('**/api/customer-packages**',route=>{
    const req = route.request(), url = new URL(req.url()), path = url.pathname;
    const ok = data => route.fulfill({json:{success:true,data}});
    if (req.method()==='GET') {
      if (path===endpoint) return ok({items:url.searchParams.has('archived')?[]:rows.map(({tasks,...info})=>info)});
      const item = rows.find(row=>path===endpoint+'/'+row.id);
      if (item) return ok(item===pkg && grant && !item.finishedAt ? {...item,finishVersion:3} : item);
    }
    if (req.method()==='POST') {
      const body = req.postDataJSON();
      writes.push({path,body});
      if (path===endpoint+'/first/finish') {
        Object.assign(pkg,{finishedAt:'2026-12-27T12:30:00Z',finishedBy:'مدير الاختبار',version:4});
        return ok(pkg);
      }
      if (path===endpoint) {
        const next = {...body,id:'new-package',number:'PKG-000004',customer:pkg.customer,createdBy:pkg.createdBy,
          createdAt:'2026-12-28',spentAmount:'0.00',remainingAmount:body.budget,tasks:[],billingStatus:'pending',
          counts:Object.fromEntries(Object.keys(pkg.targets).map(k=>[k,{created:0,done:0}]))};
        rows.unshift(next);
        return ok(next);
      }
    }
    errors.push(req.method()+' '+path);
    return route.fulfill({status:404});
  });

  await page.goto(origin);
  await page.waitForFunction(()=>window.MoshCustomerPackages?.available() && !document.getElementById('moshEntry36'));
  const dialog = page.locator('#customerPackagesDialog');
  const action = name => dialog.locator('[data-cp="'+name+'"]');
  const row = id => dialog.locator('[data-cp="detail"][data-id="'+id+'"]');
  const fits = async element => {
    await element.waitFor();
    assert.ok(await element.evaluate(el=>{
      const rect=el.getBoundingClientRect(), modal=el.closest('dialog');
      return rect.left>=-1 && rect.right<=innerWidth+1 && modal.scrollWidth<=modal.clientWidth+1;
    }),'Package controls should fit at 390px');
  };
  // A 100% package enters the billing queue even before a manager moves it.
  await page.evaluate(()=>MoshCustomerPackages.openBilling());
  assert.equal(await dialog.locator('#cpStage').inputValue(),'ready');
  await row('first').waitFor();
  assert.equal(await row('partial').count(),0);
  await row('first').click();
  await action('invoice').waitFor();
  assert.equal(await action('finish').count(),0,'No server grant');
  assert.equal(await action('renew').count(),0);
  await action('close').click();
  grant = true;
  await page.evaluate(()=>MoshCustomerPackages.open());
  await row('partial').click();
  await dialog.locator('.cp-overview').waitFor();
  assert.equal(await action('finish').count(),0);
  await action('back').click();
  await row('first').click();
  await action('finish').click();
  await row('second').waitFor();
  assert.equal(await action('current').getAttribute('aria-pressed'),'true');
  assert.equal(await row('first').count(),0);
  assert.deepEqual(confirmations,['confirm']);
  assert.equal(writes.length,1);
  assert.equal(writes[0].path,endpoint+'/first/finish');
  assert.ok(writes[0].body.requestId);
  assert.deepEqual({...writes[0].body,requestId:undefined},{version:3,requestId:undefined});
  await page.evaluate(()=>MoshCustomerPackages.openBilling());
  await row('first').waitFor();
  await row('second').waitFor();
  assert.equal(await action('detail').count(),2);
  await action('close').click();

  await page.setViewportSize({width:390,height:844});
  await page.evaluate(()=>MoshCustomerPackages.open());
  await fits(action('finished'));
  await action('finished').click();
  await fits(row('first'));
  assert.equal(await action('detail').count(),1);
  await dialog.locator('#cpYear').selectOption('2026');
  await dialog.locator('#cpMonth').selectOption('11');
  assert.equal(await action('detail').count(),0);
  await dialog.locator('#cpMonth').selectOption('12');
  await dialog.locator('#cpSearch').fill(pkg.customer);
  await row('first').waitFor();
  assert.match(await row('first').innerText(),/مدير الاختبار/);
  await row('first').click();
  await fits(dialog.locator('.cp-completion'));
  assert.equal(await action('renew').count(),0,'Finishing never offers to copy this agreement');
  assert.equal(await action('finish').count(),0);
  assert.equal(await dialog.locator('.cp-task').count(),3);
  await action('invoice').waitFor();
  await action('back').click();
  await row('first').waitFor();
  await action('current').click();
  await action('compose').click();
  const form = dialog.locator('#customerPackageForm');
  const field = name=>form.locator('[name="'+name+'"]');
  await fits(form.locator('[type=submit]'));
  assert.equal(await field('customerId').isEnabled(),true);
  for (const key of ['customerId','name','notes','reel','post','story','budget','serviceFee','adFee'])
    assert.equal(await field(key).inputValue(),'','New package should start blank: '+key);
  assert.equal(writes.length,1);
  await field('customerId').selectOption('client');
  await field('budget').fill('0');
  await field('name').fill('باقة كانون الثاني');
  await field('reel').fill('2');
  await form.locator('[type=submit]').click();
  await dialog.locator('.cp-overview').filter({hasText:'PKG-000004'}).waitFor();
  assert.equal(writes.length,2);
  assert.equal(writes[1].path,endpoint);
  const {requestId,...payload} = writes[1].body;
  assert.ok(requestId);
  assert.deepEqual(payload,{name:'باقة كانون الثاني',customerId:'client',targets:{post:0,story:0,reel:2},
    currency:'USD',budget:'0.00',notes:''});
  assert.equal(await dialog.locator('.cp-task').count(),0);
  assert.equal(await dialog.locator('[role=progressbar]').getAttribute('aria-valuenow'),'0');
  assert.equal(await action('invoice').count(),0);
  await action('back').click();
  await row('new-package').waitFor();
  assert.equal(await row('first').count(),0);
  await action('close').click();
  await page.evaluate(()=>{
    MoshApi.user.customerPackagePermissions={view:true,link:true};
    document.dispatchEvent(new CustomEvent('mosh:permissions-applied'));
    return MoshCustomerPackages.show('first');
  });
  await dialog.locator('.cp-completion').waitFor();
  assert.equal(await action('finish').count(),0);
  assert.equal(await dialog.locator('#cpBilling').count(),0);
  assert.equal(writes.length,2);
  assert.deepEqual(errors,[]);
  await page.close();
}

(async()=>{
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    await check(browser);
    console.log('PASS package finish, independent billing, finished list and independent blank creation on mobile');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
