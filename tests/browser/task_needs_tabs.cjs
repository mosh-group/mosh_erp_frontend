// Exercise task-linked requests in the real employee overlay with an offline API.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup, origin} = require('./manager_distribution.cjs');

async function run(browser) {
  const page = await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1440,height:900}});
  page.setDefaultTimeout(10000);
  const errors = [], actions = [];
  page.on('pageerror', error => errors.push(error.message));
  const {tasks,writes} = await setup(page, boot => {
    const {state,user} = boot;
    boot.operationsRequests = {enabled:true};
    Object.assign(user,{employeeId:'D',name:'موظف التصميم',roleId:'role_employee',taskScope:'mine'});
    const task = {...state.salesTasks[2],id:'needs',taskNo:'TASK/123',assigneeId:'D',assignee:user.name,
      assignmentMode:'direct',employeeState:'received'};
    delete task.pendingManagerDistribution;
    state.salesTasks.splice(0,state.salesTasks.length,task);
  });
  const [task] = tasks;
  const row = (id,day,unread,taskId=task.id) => ({id,taskId,unread,_version:1,type:'employee',status:'active',
    title:'طلب '+id,requestNo:'REQ-'+id,creatorId:'fixture-manager',creatorName:'موظف التصميم',
    updatedAt:'2027-01-0'+day+'T10:00:00+03:00'});
  const items = [row('seen',4,false),row('other',3,true,'different'),row('first',2,true),row('second',1,true)];
  const ok = (route,data) => route.fulfill({json:{success:true,data}});
  await page.route('**/api/r34/chat?*', route => ok(route,{task,canPost:true,canAttach:true,messagePermissions:[]}));
  await page.route('**/api/r34/chat/deliveries*', route => ok(route,{saved:true}));
  await page.route('**/api/r34/chat/receipts*', route => ok(route,{receipts:[]}));
  await page.route('**/api/operations/**', route => {
    const req = route.request(), url = new URL(req.url());
    if (req.method()==='GET') {
      // Include an unrelated unread request to catch counts or cards leaking across tasks.
      const linked = url.searchParams.get('taskId')===task.id;
      return ok(route,{userId:'fixture-manager',items,task:linked ? task : null});
    }
    const id = url.pathname.split('/').pop();
    const {action} = req.postDataJSON();
    actions.push({id,action});
    if (action==='read') items.find(r => r.id===id).unread=false;
    return ok(route,{id});
  });
  await page.goto(origin);
  await page.waitForFunction(() => window.MoshTaskWorkspace08 && window.OperationsRequests && !document.getElementById('moshEntry36'));
  assert.ok(await page.evaluate(() => MoshEmployeeTaskOverlay47.open('needs')));
  const frame = page.locator('#emp47TaskStage .mw08-workspace[data-task-id=needs]');
  const tab = key => frame.locator('.mw08-task-tabs [data-panel='+key+']');
  const badge = tab('requests').locator('.mt3-requests-badge');
  const create = frame.locator('.mw08-header button[data-task-needs-create]');
  const field = frame.locator('.r34-chat [data-text34]');
  const panel = frame.locator('.ops-task-slot');
  const cards = panel.locator('.or-mini[data-or=detail]');
  const dialog = page.locator('#operationsRequestDialog');
  await field.fill('مسودة المحادثة');
  await badge.waitFor();
  assert.match(await create.innerText(),/طلب احتياج لهذه المهمة/);
  for (const width of [1440,390]) {
    await page.setViewportSize({width,height:800});
    for (const control of [create,tab('messages'),tab('files'),tab('requests')]) {
      const rect = await control.boundingBox();
      assert.ok(rect && rect.x>=0 && rect.x+rect.width<=width+1,'Header action and tabs fit at '+width+'px');
    }
    assert.match(await tab('requests').innerText(),/\(3\)/);
    await tab('requests').click();
    await cards.first().waitFor();
    assert.ok(await field.isHidden() && await badge.isVisible());
    assert.deepEqual(await cards.evaluateAll(nodes => nodes.map(n => n.dataset.orId)),['first','second','seen']);
    assert.equal(await panel.locator('[data-or=read],[data-or=picker]').count(),0);
    await tab('files').click();
    assert.ok(await panel.isHidden() && await frame.locator('.mw08-task-files').isVisible());
    await tab('messages').click();
    assert.equal(await field.inputValue(),'مسودة المحادثة');
    await create.click();
    await dialog.locator('[data-or=choose]').first().waitFor();
    assert.ok((await dialog.innerText()).includes(task.taskNo));
    await dialog.locator('[data-or=close]').click();
    assert.deepEqual(actions,[],'Browsing tabs and opening the picker must not mark anything read');
  }

  await tab('requests').click();
  await cards.first().click();
  await dialog.locator('.or-detail[data-or-row=first]').waitFor();
  await panel.locator('[data-or-id=first] .or-new').waitFor({state:'detached'});
  await dialog.locator('[data-or=close]').click();
  assert.deepEqual(actions,[{id:'first',action:'read'}]);
  assert.equal(await cards.first().getAttribute('data-or-id'),'second');
  assert.ok(await badge.isVisible(),'The other unread update keeps the badge visible');

  // A read on another screen must clear the badge even while the chat is active.
  await tab('messages').click();
  items.find(r => r.id==='second').unread=false;
  await page.evaluate(() => OperationsRequests.refresh());
  await badge.waitFor({state:'hidden'});
  assert.match(await tab('requests').innerText(),/\(3\)/);
  assert.equal(await field.inputValue(),'مسودة المحادثة');
  await tab('requests').click();
  assert.equal(await cards.locator('.or-new').count(),0);
  assert.deepEqual(actions,[{id:'first',action:'read'}]);
  assert.deepEqual(writes,[]);
  assert.deepEqual(errors,[]);
}

(async () => {
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    await run(browser);
    console.log('PASS task request tabs, picker, drafts, unread order, automatic read and external refresh');
  } finally {await browser.close();}
})().catch(error => {console.error(error);process.exitCode=1;});
