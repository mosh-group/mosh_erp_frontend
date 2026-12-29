// Real department menus with an offline API. No ERP accounts or data are used.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {origin,setup} = require('./manager_distribution.cjs');
const design = 'التصميم', editing='المونتاج';
const dialog='#moshWorkDelegations';
const active = {
  id:'first',department:design,managerId:'M',managerName:'مدير الاختبار',
  delegateId:'D',delegateName:'موظف التصميم',reason:'meeting',details:'',hours:2,
  startsAt:new Date().toISOString(),endsAt:new Date(Date.now()+7200000).toISOString()
};
async function scenario(browser,role) {
  const page = await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1440,height:960}});
  page.setDefaultTimeout(7500);
  const errors=[],writes=[];
  page.on('pageerror',err=>errors.push(err.message));
  const manager=role==='manager',root=role==='root',delegate=role==='delegate';
  const row = {department:design,managerId:'M',managerName:active.managerName,enabled:true,
    isManager:manager,active:manager?null:active};
  const summary={admin:root,departments:[row],stamp:'initial'};
  if (root) summary.departments.push({...row,department:editing,active:null,enabled:false});
  await setup(page,boot=>{
    if (root) Object.assign(boot.user,{id:'admin',isRoot:true,employeeId:'',roleId:'role_admin'});
    if (delegate) Object.assign(boot.user,{id:'employee',employeeId:'D',name:active.delegateName,roleId:'role_employee',taskScope:'mine'});
    boot.departmentManagerCoverage={workDelegation:summary,effective:boot.state.departmentManagers};
  });
  let reminders=[];
  await page.route('**/api/r19/notifications*',route=>
    route.fulfill({json:{success:true,data:{items:reminders,workDelegationStamp:summary.stamp}}}));
  const history=[];
  await page.route('**/api/work-delegations**',async route=>{
    const req=route.request(),url=new URL(req.url());
    if (req.method()==='POST') {
      const body=req.postDataJSON();
      writes.push(body);
      if (body.action==='start') {
        row.active={...active,...body};
        history.unshift({...row.active,status:'active',actions:[
          {at:active.startsAt,action:'اعتماد المهمة',actorName:active.delegateName,title:'مهمة خاصة',taskNo:'TASK/00001',selfApproval:true}
        ]});
      }
      if (body.action==='revoke') {
        row.active=null;
        history[0].status='revoked';
      }
      if (body.action==='configure') {
        const item=summary.departments.find(d=>d.department===body.department);
        item.enabled=body.enabled;
        if (!item.enabled) item.active=null;
      }
      summary.stamp=String(writes.length);
    } else assert.equal(url.searchParams.get('page'),'1');
    return route.fulfill({json:{success:true,data:{...summary,page:1,pages:1,history,employees:[{id:'D',name:active.delegateName}]}}});
  });
  await page.goto(origin);
  await page.waitForFunction(()=>window.MoshWorkDelegations && !document.getElementById('moshEntry36'));
  const d=page.locator(dialog);
  if (manager) {
    await page.locator('#appSidebar [href="?section=design"]').click();
    await page.locator('#r23ManagerTools_design .r23-manager-tools-toggle').click();
    const tools=page.locator('#r23ManagerTools_design .r23-manager-tools-menu');
    await tools.waitFor({state:'visible'});
    assert.doesNotMatch(await tools.innerText(), /متابعة الطلبات|تقرير حضور القسم|إرسال تقرير للمدير التنفيذي|تقييمات وملفات فريقي|مهام الموظفين/);
    assert.equal(await page.locator('#designApp .menu-strip button[onclick*="openDeptExecReportStep3"]:visible').count(),0);
    await page.locator('#r23ManagerTools_design button').filter({hasText:'تفويض إدارة العمل'}).click();
    await d.locator('form').waitFor();
    assert.equal(await page.evaluate(()=>MoshWorkDelegations.departmentFor('editing')),undefined);
    assert.deepEqual(await d.locator('[name=hours]').evaluateAll(nodes=>nodes.map(n=>n.value)),['2','4','8']);
    await d.locator('[name=delegateId]').selectOption('D');
    await d.locator('[name=hours][value="4"]').check();
    await d.locator('[type=submit]').click();
    assert.equal(writes.length,0,'reason is required');
    await d.locator('[name=reason]').selectOption('other');
    await d.locator('[type=submit]').click();
    assert.equal(writes.length,0,'other requires details');
    await d.locator('[name=details]').fill('عمل <خارجي>');
    await d.locator('[type=submit]').click();
    await d.locator('[data-wdg=revoke]').waitFor();
    assert.equal(writes.length,1);
    assert.equal(typeof writes[0].requestId,'string');
    assert.deepEqual(writes[0],{action:'start',delegateId:'D',department:design,hours:4,
      reason:'other',details:'عمل <خارجي>',requestId:writes[0].requestId});
    await page.waitForFunction(()=>!!document.querySelector('#wdgHome [data-wdg-open]'));
    await d.locator('[data-wdg=history]').click();
    await d.locator('summary').click();
    assert.match(await d.innerText(),/اعتمد مهمته بنفسه/);
    assert.match(await d.innerText(),/عمل <خارجي>/);
    await d.locator('[data-r19-close]').click();
    await page.evaluate(()=>MoshSidebar09.openLinkedSection('dashboard'));
    await page.locator('#wdgHome [data-wdg-open]').click();
    page.once('dialog',dlg=>dlg.accept());
    await d.locator('[data-wdg=revoke]').click();
    await d.locator('form').waitFor();
    assert.equal(writes.length,2);
    assert.equal(writes[1].id,'first');
    await page.waitForFunction(()=>!document.getElementById('wdgHome'));
    await d.locator('[data-r19-close]').click();
    await page.setViewportSize({width:390,height:840});
    await page.locator('#topMoreBtn').click();
    await page.locator('#wdgShortcut').click();
    await d.locator('form').waitFor();
    assert.ok(await d.evaluate(node=>node.scrollWidth<=node.clientWidth && node.getBoundingClientRect().width<=innerWidth),'narrow screen delegation form');
  }
  if (root) {
    await page.locator('#appSidebar [href="?section=hr"]').click();
    await page.waitForFunction(()=>window.MoshHR13 && document.querySelector('#hrApp.active'));
    await page.evaluate(()=>MoshHR13.go('employees','managers'));
    await page.locator('#hrApp [data-work-delegations-admin]').click();
    await d.locator('[data-wdg=configure]').waitFor();
    assert.equal(await d.locator('form').count(),0);
    page.once('dialog',dlg=>dlg.dismiss());
    await d.locator('[data-wdg=configure]').click();
    assert.equal(writes.length,0,'cancel disabling active grant');
    page.once('dialog',dlg=>dlg.accept());
    await d.locator('[data-wdg=configure]').click();
    await d.locator('[aria-checked=false]').waitFor();
    assert.equal(writes[0].enabled,false);
    await d.locator('[data-wdg-department]').selectOption(editing);
    await page.waitForFunction(()=>document.querySelector('[data-wdg-department]')?.value==='المونتاج');
    await d.locator('[data-wdg=configure]').click();
    await d.locator('[aria-checked=true]').waitFor();
    assert.equal(writes[1].department,editing);
    assert.equal(writes[1].enabled,true);
  }
  if (delegate) {
    await page.locator('#wdgHome [data-wdg-end]').waitFor();
    assert.ok(await page.locator('#wdgShortcut').isHidden());
    assert.equal(await page.locator('#wdgHome button').count(),0);
    assert.equal(await page.evaluate(()=>MoshWorkDelegations.departmentFor('design')),undefined);
    await page.evaluate(end=>{MoshApi.serverNow=()=>Date.parse(end)-899000;},active.endsAt);
    await page.locator('#wdgHome .wdg-soon').waitFor();
    row.active=null;
    summary.stamp='expired';
    await page.evaluate(end=>{MoshApi.serverNow=()=>Date.parse(end)+100;},active.endsAt);
    await page.waitForFunction(()=>!document.getElementById('wdgHome'));
    assert.equal(writes.length,0);
    row.active=active;
    summary.stamp='renewed';
    await page.evaluate(()=>{MoshApi.serverNow=()=>Date.now();return MoshAlerts19.refresh(true);});
    await page.locator('#wdgHome [data-wdg-end]').waitFor();
    reminders=[{id:'W1',type:'work-delegation-ending',sourceId:active.id,
      source:'تفويض إدارة العمل',title:'اقترب انتهاء تفويض إدارة العمل في قسم التصميم',
      body:'تنتهي مدة التفويض قريباً',createdAt:new Date().toISOString(),recipientIds:['D']}];
    await page.evaluate(async()=>{ await MoshAlerts19.refresh(true);MoshAlerts19.open('W1'); });
    await page.locator('#r19Alerts .r19-alert-type.work-delegation-ending').waitFor();
    assert.match(await page.locator('#r19Alerts').innerText(),/تفويض إدارة العمل/);
  }
  assert.deepEqual(errors,[]);
  await page.close();
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    for (const role of ['manager','root','delegate']) await scenario(browser,role);
    console.log('PASS work delegation, role boundaries, history, restoration and expiry');
  } finally { await browser.close(); }
})();
