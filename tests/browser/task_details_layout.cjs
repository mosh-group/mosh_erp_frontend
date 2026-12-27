// Exercise the employee overlay and the All Tasks workspace with an offline API.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup, origin} = require('./manager_distribution.cjs');

async function openApp(page, tasks) {
  const ok = (route,data) => route.fulfill({json:{success:true,data}});
  await page.route('**/api/r34/chat?*',route => ok(route,{task:tasks[0],canPost:true,canAttach:true,messagePermissions:[]}));
  await page.route('**/api/r34/chat/deliveries*',route => ok(route,{saved:true}));
  await page.route('**/api/r34/chat/receipts*',route => ok(route,{receipts:[]}));
  await page.goto(origin);
  await page.waitForFunction(() => window.MoshTaskWorkspace08 && !document.getElementById('moshEntry36'));
}

async function checkCreationFiles(browser) {
  const page = await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1440,height:800}});
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  const attachments = Array.from({length:22}, (_,i) => ({
    key:'file-'+i, name:'WhatsApp Image 2026-12-22 at 4.45.'+i+' PM.jpeg', mime:'image/jpeg', size:500
  }));
  const {tasks,writes} = await setup(page, ({state,user}) => {
    Object.assign(user,{isRoot:true,roleId:'app_programmer',taskScope:'all',canOpenTasksSection:true});
    const task = state.salesTasks[2];
    delete task.pendingManagerDistribution;
    task.canManageTaskServices = true;
    task.attachments = attachments;
    task.workChat = Array.from({length:37}, (_,i) => ({...task.workChat[0],id:'msg-'+i}));
    state.salesTasks.splice(0,state.salesTasks.length,task);
  });
  await page.route('**/api/tasks?*', route => route.fulfill({json:{
    success:true,data:tasks,meta:{total:1,lastPage:1,customers:[]}
  }}));
  await openApp(page,tasks);
  await page.evaluate(() => goApp('tasks'));
  await page.locator('#allTasksContainer .mt54-task-name').first().click();
  const frame = page.locator('#allTasksContainer .mw08-workspace.mt3');
  const tab = key => frame.locator('.mw08-task-tabs [data-panel='+key+']');
  const side = frame.locator('.mt3-side'), chat = frame.locator('.r34-chat'), files = frame.locator('.mw08-task-files');
  await tab('messages').click();
  const details = await side.boundingBox(), messages = await chat.boundingBox();
  assert.ok(messages.height > (await chat.locator('.task-chat-composer').boundingBox()).height, 'Chat needs room for messages');
  assert.equal(messages.height,details.height);
  assert.equal(messages.y,details.y);
  const grid = await frame.locator(':scope > .sales-task-card').boundingBox();
  assert.equal(messages.y + messages.height, grid.y + grid.height, 'No extra row below the conversation');
  assert.ok(await frame.locator('.task-attachments-box').isHidden());
  assert.ok(await side.locator('[data-task-services-panel] [data-task-services-open]').isVisible());
  for (const width of [1440,390]) {
    await page.setViewportSize({width,height:800});
    await tab('files').click();
    assert.ok(await chat.isHidden() && await files.isVisible());
    assert.equal(await side.isVisible(),width > 800);
    assert.ok(await files.evaluate(el => el.scrollWidth <= el.clientWidth), 'Long filenames fit inside the files pane');
    for (const action of ['1','0']) {
      const buttons = files.locator('[data-file34-view="'+action+'"]:visible');
      assert.deepEqual(await buttons.evaluateAll(nodes => nodes.map(n => n.dataset.file34Link)),attachments.map(f => f.key));
    }
    assert.ok(await files.evaluate(el => {el.scrollTop=el.scrollHeight;return el.scrollTop>0;}));
    if (width > 800) assert.deepEqual(await side.boundingBox(),details);
    await tab('messages').click();
    assert.ok(await files.isHidden() && await chat.isVisible());
  }
  assert.deepEqual(writes,[]);
  assert.deepEqual(errors,[]);
  await page.close();
}

(async () => {
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome', headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    const page = await browser.newPage({offline:true, serviceWorkers:'block', viewport:{width:1440,height:900}});
    page.setDefaultTimeout(16000);
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    const {tasks,writes} = await setup(page, ({state,user}) => {
      Object.assign(user,{employeeId:'D', name:'موظف التصميم', roleId:'role_employee', taskScope:'mine'});
      const task = {...state.salesTasks[2], id:'layout', assigneeId:'D', assignee:user.name,
        assignmentMode:'direct', employeeState:'received', description:'مطلوب تعديل التصميم.\n'.repeat(80)};
      delete task.pendingManagerDistribution;
      state.salesTasks.splice(0,state.salesTasks.length,task);
    });
    await openApp(page,tasks);
    assert.ok(await page.evaluate(() => MoshEmployeeTaskOverlay47.open('layout')));
    const frame = page.locator('#emp47TaskStage .mw08-workspace[data-task-id=layout]');
    const heading = frame.locator('.mt3-details-heading'), side = frame.locator('.mt3-side');
    const chat = frame.locator('.r34-chat'), field = chat.locator('[data-text34]');
    const tab = key => frame.locator('.mw08-task-tabs [data-panel='+key+']');
    await field.waitFor();
    await frame.locator('[data-workflow-action=start]').waitFor();
    for (const width of [1440,1024,801]) {
      await page.setViewportSize({width,height:800});
      await heading.waitFor();
      // Measure the pinned actions after the overlay has settled at the new size.
      await (await side.elementHandle()).waitForElementState('stable');
      const a = await side.boundingBox(), b = await chat.boundingBox();
      assert.equal(a.y,b.y);
      assert.equal(a.height,b.height);
      assert.ok(a.width > b.width && b.width > 0);
      const body = side.locator('.mt3-body'), bar = side.locator('.mt3-bar');
      const before = await bar.boundingBox();
      assert.ok(await body.evaluate(el => {el.scrollTop=el.scrollHeight;return el.scrollTop>0;}));
      assert.deepEqual(await bar.boundingBox(),before,'Scrolling the brief keeps actions in place');
      await body.evaluate(el => {el.scrollTop=0;});
    }
    await field.fill('مسودة');
    await tab('files').click();
    assert.ok(await frame.locator('.mw08-task-files').isVisible());
    assert.ok(await side.isVisible());
    await tab('messages').click();
    await chat.locator('.mt3-expand').click();
    assert.ok(await heading.isHidden() && await side.isHidden());
    assert.equal((await chat.boundingBox()).width,page.viewportSize().width);
    await page.keyboard.press('Escape');
    await heading.waitFor();
    assert.equal(await field.inputValue(),'مسودة');
    for (const width of [800,390]) {
      await page.setViewportSize({width,height:800});
      assert.ok(await heading.isHidden() && await side.isHidden() && await chat.isVisible());
      await tab('details').click();
      assert.ok(await side.isVisible() && await chat.isHidden());
      await tab('messages').click();
      assert.equal(await field.inputValue(),'مسودة');
    }
    assert.deepEqual(writes,[]);
    assert.deepEqual(errors,[]);
    await checkCreationFiles(browser);
    console.log('PASS aligned panes, pinned actions, creation files, services, fullscreen chat, drafts and mobile tabs');
  } finally {await browser.close();}
})().catch(err => {console.error(err);process.exitCode=1;});
