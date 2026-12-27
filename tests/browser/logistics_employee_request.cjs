// Exercise the real logistics form and transaction serializer without a live account.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup, origin} = require('./manager_distribution.cjs');

function prepare({state, user, roles}) {
  Object.assign(user, {id:'employee-account', employeeId:'C', name:'موظف التسويق', roleId:'role_employee',
    department:'التسويق', taskScope:'mine', moduleOverrides:{}});
  roles.push({id:user.roleId, scope:'department_limited', taskScope:'mine',
    scopeActions:{view:true,running:true,details:true,status:true}});
  state.departmentManagers['التسويق']='M';
  state.salesTasks.length = 0;
  state.supportRequests.push({id:'old', requestNo:'LOG-00001', type:'logistics',
    sourceDepartment:'التصميم', destinationDepartment:'اللوجستيات', title:'مسودة سابقة',
    details:'معلومات الطلب السابق', createdById:user.employeeId, status:'new', _version:1,
    operation18:{version:1,phase:'draft',kind:'driver_vehicle',history:[]}});
}

async function check(browser, width) {
  const page = await browser.newPage({offline:true, serviceWorkers:'block', viewport:{width,height:940}});
  page.setDefaultTimeout(6500);
  const errors = [], operations = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('dialog', async dialog => { errors.push(dialog.message()); await dialog.dismiss(); });
  const fixture = await setup(page, prepare);
  const saved = new Map();
  await page.route('**/api/transactions', async route => {
    const request = route.request();
    const batch = request.postDataJSON().operations;
    if (request.method() !== 'POST' || batch.length !== 1 || batch[0].resource !== 'support-requests') {
      errors.push('Unexpected transaction');
      return route.fulfill({status:422, json:{success:false}});
    }
    const [op] = batch;
    operations.push(op);
    const data = {...saved.get(op.id), ...op.data, _version:(op.version || 0)+1};
    saved.set(op.id, data);
    await route.fulfill({json:{success:true,data:{transactionId:'fixture-'+operations.length,
      changes:[{resource:op.resource,id:op.id,data}]}}});
  });
  await page.goto(origin);
  await page.waitForFunction(()=>window.MoshOps18 && !document.getElementById('moshEntry36'));
  const receipt = page.locator('#o18Modal [data-logistics-receipt]');
  const close = page.locator('#o18Modal footer [data-o18="close"]');
  async function submit(action) {
    const before = operations.length;
    await page.locator('#o18Modal [data-o18="'+action+'"]').click();
    await page.locator('#o18ReqTitle').waitFor({state:'hidden'});
    if (action === 'send-draft') await page.locator('#o18Modal [data-o18="send-draft"]').waitFor({state:'detached'});
    await receipt.waitFor();
    assert.equal(operations.length,before+1);
    assert.equal(await page.locator('#logisticsApp.active').count(),0);
    assert.equal(await page.locator('#r19Toast:visible').filter({hasText:'لا تملك صلاحية الدخول'}).count(),0);
    return operations[before];
  }
  const open = page.locator('[data-o18="new"][data-value="logistics"]:visible').first();
  const department = page.locator('#o18ReqDept');
  await open.click();
  assert.equal(await department.inputValue(),'التسويق');
  await page.locator('#o18ReqTitle').fill('استلام شيك');
  await page.locator('#o18ReqCustomer').fill('عميل اختبار');
  await department.selectOption('المحاسبة');
  await page.locator('#o18ReqDate').fill('27/12/2026');
  await page.locator('#o18ReqLocation').fill('موش غروب');
  await page.locator('#o18ReqDestination').fill('مكتب العميل');
  await page.locator('#o18ReqDetails').fill('استلام مستند من العميل');
  const created = await submit('save-request');
  assert.equal(created.action,'create');
  assert.equal(created.data.type,'logistics');
  assert.equal(created.data.taskId,'');
  assert.equal(created.data.createdById,'C');
  assert.equal(created.data.sourceDepartment,'التسويق');
  assert.equal(created.data.destinationDepartment,'اللوجستيات');
  assert.equal(created.data.operation18.beneficiaryDepartment,'المحاسبة');
  assert.equal(created.data.operation18.phase,'new');
  assert.equal(created.data.operation18.kind,'driver_vehicle');
  assert.equal(created.data.neededDate,'2026-12-27');

  const confirmation = await receipt.innerText();
  for (const value of ['المحاسبة','موش غروب','مكتب العميل','سائق + سيارة',created.data.requestNo]) {
    assert.ok(confirmation.includes(value), value);
  }
  assert.equal((await close.innerText()).trim(),'تم');
  await close.click();
  await open.click();
  await page.locator('#o18ReqTitle').fill('طلب آخر');
  await page.locator('#o18ReqDetails').fill('طلب خدمة');
  await department.selectOption('المحاسبة');
  const draft = await submit('save-draft');
  assert.equal(draft.data.sourceDepartment,'التسويق');
  assert.equal(draft.data.operation18.phase,'draft');
  assert.equal(draft.data.operation18.beneficiaryDepartment,'المحاسبة');

  await page.locator('#o18Modal [data-o18="edit-request"]').click();
  assert.equal(await department.inputValue(),'المحاسبة');
  await department.selectOption('المبيعات');
  const edit = await submit('save-request');
  assert.equal(edit.action,'update');
  assert.equal(edit.id,draft.id);
  assert.equal(edit.data.operation18.beneficiaryDepartment,'المبيعات');
  assert.equal(saved.get(edit.id).sourceDepartment,'التسويق');
  assert.equal(saved.get(edit.id).operation18.phase,'draft');

  assert.match(await receipt.innerText(),/المبيعات/);
  const sent = await submit('send-draft');
  assert.equal(sent.id,draft.id);
  assert.equal(sent.data.operation18.phase,'new');
  assert.equal(sent.data.operation18.beneficiaryDepartment,'المبيعات');
  assert.equal(saved.get(sent.id).sourceDepartment,'التسويق');
  await close.click();

  // A request predating the split still shows its original beneficiary.
  await page.evaluate(()=>MoshOps18.requestEditor('logistics','','old'));
  assert.equal(await department.inputValue(),'التصميم');
  assert.equal(operations.length,4);
  assert.deepEqual(errors,[]);
  assert.deepEqual(fixture.writes,[]);
  await page.close();
}

(async () => {
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND']});
  try {
    await check(browser,1440);
    await check(browser,390);
    console.log('Logistics request for another department passed.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode=1; });
