// Real header and account editor, with conflicting legacy and current task grants.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup, origin} = require('./manager_distribution.cjs');

async function open(page) {
  await page.goto(origin);
  await page.waitForFunction(() => window.MoshTaskWorkspace08 && !document.getElementById('moshEntry36'));
}

async function checkHeader(page, allowed) {
  await setup(page, ({user,state}) => {
    user.globalOverrides = {createTasks:!allowed};
    user.canCreateGeneralTask = user.generalTaskDefault = allowed;
    if (allowed) {
      Object.assign(user, {department:'المبيعات',roleId:'role_employee',taskScope:'mine'});
      state.staffProfiles[0].department = user.department;
      state.departmentManagers = {};
      user.moduleOverrides = {sales:{view:true,create:false},dashboard:{view:true}};
    }
  });
  const created = [];
  await page.route('**/api/task-views/reserve',route=>route.fulfill({json:{success:true,data:{first:901,last:901}}}));
  await page.route('**/api/tasks',route=>{
    const body=route.request().postDataJSON();
    created.push(body);
    return route.fulfill({json:{success:true,data:{...body,_version:1}}});
  });
  await open(page);
  const button = page.locator('.top-actions .new-task');
  await button.waitFor({state:'attached'});
  assert.equal(await button.isVisible(), allowed);
  if (allowed) {
    await button.click();
    await page.locator('#standaloneTaskModal.show').waitFor();
    await page.locator('#standaloneTaskTitle').fill('تصميم');
    await page.locator('#standaloneTaskCustomer').selectOption('عميل اختبار');
    await page.locator('#standaloneTaskDepartment').selectOption('التصميم');
    await page.locator('#standaloneTaskCreateBtn').click();
    await page.locator('#standaloneTaskModal').waitFor({state:'hidden'});
    assert.equal(created.length,1);
    assert.equal(created[0].department,'التصميم');
  } else {
    await button.evaluate(node => node.click());
    assert.equal(await page.evaluate(() => openStandaloneTaskModal()), false);
    assert.equal(await page.locator('#standaloneTaskModal.show').count(), 0);
    assert.equal(created.length,0);
  }
  await page.evaluate(grant => {
    MoshApi.user.globalOverrides.createGeneralTasks = grant;
    MoshApi.user.canCreateGeneralTask = grant;
    document.dispatchEvent(new CustomEvent('mosh:refreshed'));
  }, !allowed);
  assert.equal(await button.isVisible(), !allowed, 'live account grant must override department default');
}

async function checkEditor(page) {
  const target = {id:'designer',employeeId:'D',name:'موظف التصميم',username:'designer',department:'التصميم',
    roleId:'role_employee',active:true,taskScope:'mine',landing:'dashboard',_version:1,
    generalTaskDefault:false,canCreateGeneralTask:false,globalOverrides:{createTasks:true},moduleOverrides:{}};
  await setup(page, ({user,users}) => {
    Object.assign(user, {isRoot:true,roleId:'app_programmer',taskScope:'all',canCreateGeneralTask:true});
    users.push(target);
  });
  const writes = [];
  await page.route('**/api/users/designer/permissions', route => {
    const {globalOverrides,moduleOverrides} = route.request().postDataJSON();
    writes.push({globalOverrides:{...globalOverrides},moduleOverrides});
    if (globalOverrides.createGeneralTasks === null) delete globalOverrides.createGeneralTasks;
    Object.assign(target, {globalOverrides,moduleOverrides,_version:target._version+1,
      canCreateGeneralTask:globalOverrides.createGeneralTasks ?? target.generalTaskDefault});
    return route.fulfill({json:{success:true,data:target}});
  });
  await open(page);
  await page.evaluate(() => MoshAuth37.openAdmin());
  let current = 'inherit';
  for (const choice of ['inherit','allow','deny','inherit']) {
    await page.locator('[data-user-perm="designer"]').click();
    const grant = page.locator('#auth39GeneralTaskGrant');
    assert.equal(await grant.inputValue(), current);
    if (!writes.length) await page.locator('#moshAuthEditor [data-global="notifications"]').click();
    else await grant.selectOption(choice);
    await page.locator('#auth39Save').click();
    await page.locator('#moshAuthEditor').waitFor({state:'hidden'});
    current = choice;
  }
  assert.deepEqual(writes.map(row => row.globalOverrides.createGeneralTasks), [undefined,true,false,null]);
  for (const {globalOverrides:{createGeneralTasks,...other},moduleOverrides} of writes) {
    assert.deepEqual(other, {createTasks:true,notifications:true});
    assert.deepEqual(moduleOverrides, {});
  }
}

(async () => {
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    for (const test of [page => checkHeader(page,false), page => checkHeader(page,true), checkEditor]) {
      const page = await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1440,height:960}});
      page.setDefaultTimeout(6000);
      await test(page);
      await page.close();
    }
    console.log('PASS: general task header, inherited and explicit account grants');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
