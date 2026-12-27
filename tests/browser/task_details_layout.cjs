// Real employee task overlay, with a long brief and a local conversation.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup, origin} = require('./manager_distribution.cjs');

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
    const ok = (route,data) => route.fulfill({json:{success:true,data}});
    await page.route('**/api/r34/chat?*',route => ok(route,{task:tasks[0],canPost:true,canAttach:true,messagePermissions:[]}));
    await page.route('**/api/r34/chat/deliveries*',route => ok(route,{saved:true}));
    await page.route('**/api/r34/chat/receipts*',route => ok(route,{receipts:[]}));
    await page.goto(origin);
    await page.waitForFunction(() => window.MoshTaskWorkspace08 && !document.getElementById('moshEntry36'));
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
    console.log('PASS aligned panes, pinned actions, files, fullscreen chat, drafts and mobile tabs');
  } finally {await browser.close();}
})().catch(err => {console.error(err);process.exitCode=1;});
