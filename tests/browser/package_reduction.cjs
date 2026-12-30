const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup, origin} = require('./manager_distribution.cjs');

async function check(browser) {
  const reason = 'طلب العميل تخفيض عدد الريلز لهذا الشهر';
  const pkg = {
    id:'package01', number:'PKG-000001', name:'باقة كانون الأول', customer:'شركة الاختبار',
    targets:{reel:5,post:6,story:0}, counts:{reel:{created:0,done:0},post:{created:0,done:0},story:{created:0,done:0}},
    tasks:[], createdAt:'2026-12-01', budget:'0.00', currency:'USD', reductionVersion:1
  };
  const endpoint = '/api/customer-packages/'+pkg.id;
  const writes = [];
  const departmentManagers = {'المبيعات':'sales-manager','التسويق':'marketing-manager'};
  async function session(employeeId, department, name) {
    const page = await browser.newPage({offline:true,serviceWorkers:'block'});
    page.setDefaultTimeout(7500);
    const manager = departmentManagers[department] === employeeId;
    const reviewer = employeeId === 'executive';
    await setup(page,({user,state})=>{
      Object.assign(user,{id:'user-'+employeeId,employeeId,name,department,isRoot:false,
        roleId:manager?'role_manager':'role_employee',taskScope:manager?'department':'mine',
        moduleOverrides:{dashboard:{view:true,dashboard:true}},
        customerPackagePermissions:{view:!reviewer,create:!reviewer,reviewReductions:reviewer}});
      state.departmentManagers={...departmentManagers};
      state.staffProfiles=[{id:employeeId,name,department,active:true,employmentStatus:'active',_version:1}];
      state.salesTasks.length=0;
    });
    const detail = () => ({...pkg,canRequestReduction:manager && !pkg.latestReduction,
      canReviewReduction:reviewer && pkg.latestReduction?.status==='pending'});
    await page.route('**/api/customer-packages**',async route=>{
      const request=route.request(), path=new URL(request.url()).pathname;
      if (request.method()==='POST') {
        const {requestId,...payload}=request.postDataJSON();
        assert.ok(requestId);
        writes.push(payload);
        if(path===endpoint+'/reductions') {
          assert.ok(manager);
          assert.deepEqual(payload,{version:1,kind:'reel',target:3,reason});
          pkg.latestReduction={id:'request01',kind:'reel',target:3,from:5,status:'pending',reason,
            requestedBy:name,requestedAt:'2026-12-30'};
        } else {
          assert.ok(reviewer);
          assert.equal(path,endpoint+'/reductions/request01/decision');
          assert.deepEqual(payload,{version:2,decision:'approve'});
          pkg.latestReduction.status='approved';
          pkg.targets.reel=3;
        }
        pkg.reductionVersion++;
      }
      await route.fulfill({json:{success:true,data:detail()}});
    });
    await page.route('**/api/r19/notifications*',route=>route.fulfill({json:{success:true,data:{_version:1,items:
      reviewer && pkg.latestReduction?.status==='pending' ? [{id:'notice01',type:'customer-package-reduction',sourceId:pkg.id,
        title:'طلب تخفيض محتوى الباقة: '+pkg.name,body:reason,recipientIds:[employeeId],createdAt:'2026-12-30'}] : []}}}));
    await page.goto(origin);
    await page.waitForFunction(()=>window.MoshCustomerPackages && !document.getElementById('moshEntry36'));
    return page;
  }
  for (const [id,department,name,canRequest] of [
    ['sales-employee','المبيعات','موظف المبيعات',false],
    ['marketing-employee','التسويق','موظف التسويق',false],
    ['marketing-manager','التسويق','مدير التسويق',true]
  ]) {
    const page=await session(id,department,name);
    await page.evaluate(id=>MoshCustomerPackages.show(id),pkg.id);
    await page.locator('#customerPackagesDialog .cp-overview').waitFor();
    assert.equal(await page.locator('[data-cp=reduction]').isVisible(),canRequest,name);
    assert.equal(await page.locator('[data-cp=approve-reduction]').count(),0);
    await page.close();
  }
  const sales=await session('sales-manager','المبيعات','مدير المبيعات');
  await sales.evaluate(id=>MoshCustomerPackages.show(id),pkg.id);
  await sales.locator('[data-cp=reduction]').click();
  const form=sales.locator('#cpReductionForm');
  await form.locator('[name=kind]').selectOption('reel');
  await form.locator('[name=target]').fill('3');
  await form.locator('[type=submit]').click();
  assert.equal(writes.length,0);
  await form.locator('[name=reason]').fill(reason);
  await form.locator('[type=submit]').click();
  await sales.locator('#customerPackagesDialog').getByText(reason,{exact:false}).waitFor();
  assert.equal(await sales.locator('[data-cp=approve-reduction]').count(),0);
  assert.deepEqual(pkg.targets,{reel:5,post:6,story:0});
  const reviewer=await session('executive','الإدارة','المدير التنفيذي');
  await reviewer.evaluate(async()=>{
    await MoshAlerts19.refresh(true);
    await MoshAlerts19.openIncoming('notice01');
  });
  const dialog=reviewer.locator('#customerPackagesDialog');
  await dialog.getByText(reason,{exact:false}).waitFor();
  await dialog.locator('[data-cp=approve-reduction]').click();
  await dialog.getByText('تمت الموافقة',{exact:false}).first().waitFor();
  assert.deepEqual(pkg.targets,{reel:3,post:6,story:0});
  assert.equal(writes.length,2);
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
    args:['--disable-background-networking','--disable-sync']});
  try { await check(browser); console.log('PASS package reduction request, approver notification and decision'); }
  finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
