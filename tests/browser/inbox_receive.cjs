// Use the real employee inbox and workdesk with an isolated transaction endpoint.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup, origin} = require('./manager_distribution.cjs');

function prepare({state,user}) {
  const employee = state.staffProfiles.find(person => person.id === 'C');
  state.departmentManagers['التسويق'] = 'M';
  Object.assign(user, {employeeId:employee.id,name:employee.name,department:employee.department,
    roleId:'role_employee',taskScope:'mine',canReceiveSocialTasks:true,canExecuteMarketingAssignment:true,
    moduleOverrides:{dashboard:{view:true,dashboard:true},marketing:{view:true,details:true,status:true}}});
  const row = (id,extra={}) => ({
    id, taskNo:'TASK/'+id, title:'مهمة اختبار '+id, customer:'عميل اختبار', customerId:'client',
    department:employee.department, assigneeId:employee.id, assignee:employee.name, assignmentMode:'direct',
    status:'in_progress', employeeState:'new', _version:1, workChat:[], history:[], attachments:[], ...extra
  });
  state.salesTasks.splice(0,state.salesTasks.length,
    row('00469',{socialFlow:{stage:'key_account',keyAccountId:'C',assignedById:'M'}}),
    row('00470'),row('00471',{employeeState:'received'}),row('00472',{employeeState:'submitted'}),
    row('00473',{followUp:{stage:'review'},followUpActions:['approve_review']}),
    row('00474',{keyAccountFlow:{status:'pending'}}),
    row('00475',{socialFlow:{stage:'approval',keyAccountId:'C'}}),
    row('00476',{assigneeId:'',assignee:'',handoffAvailable:true,
      socialFlow:{stage:'key_account',keyAccountIds:['C','M']}}),
    row('00477',{employeeState:'paused',returnedForRevision:true}),
    row('00478',{assigneeId:'M'}));
}

(async () => {
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    const page = await browser.newPage({offline:true,serviceWorkers:'block'});
    page.setDefaultTimeout(6500);
    const errors = [], transactions = [];
    page.on('pageerror', error => errors.push(error.message));
    const {tasks,writes} = await setup(page,prepare);
    const claims = [];
    await page.route(origin+'/api/r34/social-subtasks/00476',route=>{
      const request=route.request(), task=tasks.find(t=>t.id==='00476');
      const ok=data=>route.fulfill({json:{success:true,data}});
      if(request.method()==='GET')return ok({id:task.id,stage:'key_account',version:1,actions:['claim','route']});
      claims.push(request.postDataJSON());
      Object.assign(task,{_version:2,employeeState:'received',assigneeId:'C',assignee:'موظف التسويق',
        socialFlow:{stage:'key_account',keyAccountId:'C',keyAccountIds:['C']}});
      return ok({id:task.id,task});
    });
    let confirm;
    const pending = new Promise(resolve => {confirm = resolve;});
    await page.route(origin+'/api/transactions', async route => {
      const {operations} = route.request().postDataJSON();
      transactions.push(operations);
      await pending;
      const changes = operations.map(({resource,id,data}) => {
        const task = tasks.find(t => t.id === id);
        Object.assign(task,data,{_version:task._version+1});
        return {resource,id,data:task};
      });
      return route.fulfill({json:{success:true,data:{transactionId:'receipt-'+transactions.length,changes}}});
    });
    await page.goto(origin);
    await page.waitForFunction(() => window.MoshWorkdesk50 && !document.getElementById('moshEntry36'));
    const all = page.locator('#wd51HomeAll');
    if (!await all.isVisible()) await page.locator('#wd51ListMenu > summary').click();
    await all.click();
    const list = page.locator('#mr49ListDialog[open]');
    await list.waitFor();
    const available = () => list.locator('[data-mr49-receive]').evaluateAll(nodes => nodes.map(n=>n.dataset.mr49Receive).sort());
    assert.deepEqual(await available(), ['00469','00470','00476','00477'], 'Review, handoff, blocked and received rows cannot be received');
    assert.match(await list.locator('[data-mr49-receive="00477"]').innerText(),/استلام التعديل/);
    const count = key => list.locator('[data-mr49-tab="'+key+'"] b').innerText().then(Number);
    const search = list.locator('#mr49ListSearch');
    for (const [id,width] of [['00469',1440],['00470',360]]) {
      await page.setViewportSize({width,height:830});
      if (width === 360) await list.locator('[data-mr49-tab="new"]').click();
      await search.fill(id);
      const button = list.locator('[data-mr49-receive="'+id+'"]');
      const before = [await count('new'),await count('active')];
      assert.match(await button.innerText(),/استلام المهمة/);
      assert.ok(await button.evaluate(node => {
        const rect = node.getBoundingClientRect();
        return rect.width > 0 && rect.left >= -1 && rect.right <= innerWidth + 1;
      }), 'Receipt button fits at '+width+'px');
      assert.ok(await list.locator('[data-mr49-open="'+id+'"]').isVisible());
      const sent = page.waitForRequest(origin+'/api/transactions');
      await button.click();
      await sent;
      if (id === '00469') {
        assert.equal(await count('active'),before[1], 'Wait for server confirmation');
        await button.evaluate(node => node.click());
        confirm();
      }
      await button.waitFor({state:'detached'});
      await list.locator('#mr49ReceiptNotice').filter({hasText:'تم استلام المهمة'}).waitFor();
      assert.ok(await list.isVisible());
      assert.equal(await page.locator('#emp47TaskOverlay.show').count(),0);
      assert.equal(await search.inputValue(),id);
      assert.deepEqual([await count('new'),await count('active')],[before[0]-1,before[1]+1]);
      const [op] = transactions.at(-1);
      assert.equal(transactions.at(-1).length,1, 'No timer or presence operation');
      assert.deepEqual([op.resource,op.id,op.version,op.data.employeeState],['tasks',id,1,'received']);
      assert.deepEqual(Object.keys(op.data).sort(),['employeeState','workChat']);
      assert.equal(op.data.workChat.length,1);
      assert.match(op.data.workChat[0].id,/^MR49\/receive\//);
      await search.clear();
    }
    const shared = list.locator('[data-mr49-receive="00476"]');
    const claim = page.locator('#moshSocialHandoff[open]');
    await shared.click();
    await claim.locator('button[type=submit]').waitFor();
    assert.match(await claim.innerText(),/بقية المستلمين/);
    assert.deepEqual(claims,[], 'Opening confirmation does not claim the shared task');
    await claim.locator('[data-r34=close]').click();
    assert.ok(await list.isVisible());
    await shared.click();
    await claim.locator('button[type=submit]').click();
    await shared.waitFor({state:'detached'});
    assert.deepEqual(claims.map(({command,version})=>[command,version]),[['claim',1]]);
    assert.ok(await list.isVisible());
    assert.equal(transactions.length,2, 'Exactly one transaction per task');
    await list.locator('[data-mr49-tab="returned"]').click();
    const revision=list.locator('[data-mr49-receive="00477"]');
    const conflict=route=>route.fulfill({status:409,json:{success:false,message:'تغيّرت المهمة.'}});
    await page.route(origin+'/api/transactions',conflict,{times:1});
    await revision.click();
    await list.locator('#mr49ReceiptNotice.mr49-receipt-error').waitFor();
    assert.ok(await revision.isEnabled(), 'A rejected receipt remains available after the error');
    await revision.click();
    await revision.waitFor({state:'detached'});
    const [retry]=transactions.at(-1);
    assert.equal(retry.id,'00477');
    assert.deepEqual(Object.keys(retry.data),['workChat'], 'Revision receipt leaves its paused timer untouched');
    assert.match(retry.data.workChat.at(-1).id,/^MR49\/receive\//);
    await list.locator('[data-mr49-tab="all"]').click();
    await list.locator('.task-client-picker .mosh-dropdown-search-trigger').click();
    const picker=page.locator('dialog[open] .mosh-dropdown-search-query');
    await picker.waitFor();
    await page.keyboard.press('Escape');
    await picker.waitFor({state:'hidden'});
    assert.ok(await list.isVisible(),'Escape closes only the customer picker above My Tasks');
    await search.fill('00469');
    await page.evaluate(()=>setDirtyState(true));
    await page.keyboard.press('Escape');
    await list.waitFor({state:'hidden'});
    assert.equal(await page.locator('#r14UnsavedDialog[open]').count(),0,'My Tasks owns Escape while open');
    assert.equal(await page.evaluate(()=>appIsDirty),true,'The underlying draft stays untouched');
    await page.evaluate(()=>setDirtyState(false));
    assert.deepEqual(writes,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS: direct receipts in My Tasks, filtering, counters, permissions and duplicate clicks');
  } finally {await browser.close();}
})().catch(error => {console.error(error);process.exitCode=1;});
