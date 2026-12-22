// A Design manager may return or reroute a task before choosing any employee.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup, origin} = require('./manager_distribution.cjs');

async function checkLayout(buttons,scrollableRow = false) {
  const page = buttons.page();
  const desktop = page.viewportSize();
  for (const width of [390,desktop.width]) {
    await page.setViewportSize({width,height:desktop.height});
    if (scrollableRow) await buttons.last().scrollIntoViewIfNeeded();
    await assertFits(buttons);
  }
}

async function assertFits(buttons) {
  const boxes = await buttons.evaluateAll(nodes => nodes.map(el => {
    const {left,right,top,bottom} = el.getBoundingClientRect();
    return {text:el.innerText,left,right,top,bottom,clipped:el.scrollWidth > el.clientWidth+1 ||
      el.scrollHeight > el.clientHeight+1 || left < -1 || right > window.innerWidth+1};
  }));
  assert.equal(boxes.length,3);
  for (const [index,box] of boxes.entries()) {
    assert.ok(!box.clipped && box.right > box.left && box.bottom > box.top,JSON.stringify(box));
    for (const other of boxes.slice(0,index))
      assert.ok(other.right <= box.left || box.right <= other.left || other.bottom <= box.top || box.bottom <= other.top,
        box.text+' overlaps '+other.text);
  }
}

(async () => {
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    const page = await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1480,height:900}});
    page.setDefaultTimeout(8000);
    const errors = [], sent = [], otherWrites = [];
    page.on('pageerror',error => errors.push(error.message));
    page.on('dialog',async dialog => { errors.push(dialog.message()); await dialog.dismiss(); });
    page.on('request',req => {
      if (req.method() !== 'GET' && /^\/api\/(?:transactions|tasks|r34\/tasks)(?:\/|$)/.test(new URL(req.url()).pathname))
        otherWrites.push(req.method()+' '+req.url());
    });
    const {tasks,writes} = await setup(page,({state}) => {
      state.departmentManagers['المونتاج'] = 'A';
      state.staffProfiles.find(p => p.id === 'A').name = 'مدير المونتاج';
      const task = state.salesTasks.find(t => t.id === 'queue');
      Object.assign(task,{title:'تصميم بوست',taskNo:'TASK/00392',_version:7,customerPackageId:'package',
        socialFlow:{stage:'production_assignment',productionDepartment:'التصميم',senderId:'S',keyAccountId:'C',keyAccountIds:['C']}});
      state.salesTasks.splice(0,state.salesTasks.length,task,
        {...task,id:'worker',taskNo:'TASK/00401',title:'تصميم بحاجة قياس',_version:10,
          assigneeId:'M',assignee:'مدير الاختبار',assignmentMode:'direct',
          socialFlow:{...task.socialFlow,stage:'production',producerId:'M',directProduction:true}},
        {...task,id:'move',taskNo:'TASK/00393',title:'إعداد فيديو',_version:9});
    });
    await page.route('**/api/r34/social-subtasks/*',async route => {
      const req = route.request();
      const id = new URL(req.url()).pathname.split('/').at(-1);
      const task = tasks.find(t => t.id === id);
      if (!task) return route.fulfill({status:404});
      const ok = data => route.fulfill({json:{success:true,data}});
      if (req.method() === 'GET' && id==='worker') return ok({id,version:10,stage:'production',requesterName:'تقى',
        actions:['send_requester','send_manager','request_info']});
      if (req.method() === 'GET') return ok({id,version:task._version,stage:task.socialFlow.stage,
        productionDepartment:task.department,requesterName:'موظف التسويق',senderName:'مرسل الطلب',senderId:'S',keyAccountId:'C',
        actions:['assign','return_for_info','reroute'],canAssignTeam:true,employees:[{id:'D',name:'موظف التصميم'}],
        transferEmployees:[{id:'D',name:'مصمم',department:'التصميم'}],
        departments:[{name:'التصوير',manager:null},{name:'المونتاج',manager:{id:'A',name:'مدير المونتاج'}}]});
      sent.push({id,method:req.method(),body:req.postDataJSON()});
      tasks.splice(tasks.indexOf(task),1); // Design loses access to the task after handoff.
      return ok({id,task:null});
    });
    await page.goto(origin);
    await page.waitForFunction(() => window.MoshTaskWorkspace08 && !document.getElementById('moshEntry36'));
    await page.locator('#appSidebar [href="?section=design"]').click();
    const app = page.locator('#designApp');
    await app.locator('[data-action="assignment"]:visible').first().click();
    const dialog = page.locator('#moshSocialHandoff[open]');
    const cancel = dialog.locator('[data-r34="close"]');
    const send = dialog.locator('button[type="submit"]');
    const note = dialog.locator('textarea[name="note"]');
    const returned = dialog.locator('[data-social-command="return_for_info"]');
    const reroute = dialog.locator('[data-social-command="reroute"]');
    const department = dialog.locator('select[name="department"]');
    async function submit(id,expected) {
      const before = sent.length;
      await send.click();
      await dialog.waitFor({state:'hidden'});
      assert.equal(sent.length,before+1);
      const last = sent.at(-1);
      assert.equal(last.id,id);
      assert.equal(last.method,'POST');
      const {requestId,...body} = last.body;
      assert.ok(requestId);
      assert.deepEqual(body,expected);
    }
    const row = app.locator('tr').filter({has:page.locator('[data-social-open="queue"]')});
    const shortcut = row.locator('[data-social-initial-command="return_for_info"]');
    await shortcut.waitFor();
    await checkLayout(row.locator('[data-social-open="queue"]'),true);
    assert.match(await shortcut.innerText(),/إعادة للمرسل/);
    assert.match(await row.locator('[data-social-initial-command="reroute"]').innerText(),/تحويل لقسم آخر/);
    assert.match(await row.locator('[data-social-open="queue"]:not([data-social-initial-command])').innerText(),/إسناد/);
    await shortcut.click();
    assert.equal(await returned.getAttribute('aria-pressed'),'true');
    await checkLayout(dialog.locator('[data-social-command]'));
    await cancel.click();
    await dialog.waitFor({state:'hidden'});

    await row.locator('button.mt54-task-name').click();
    const workspace = app.locator('.mw08-workspace[data-task-id="queue"]');
    const back = workspace.locator('[data-workflow-action="return_for_info"]');
    const move = workspace.locator('[data-workflow-action="reroute"]');
    const assign = workspace.locator('[data-workflow-action="social"]');
    assert.match(await assign.innerText(),/إسناد/);
    assert.match(await back.innerText(),/إعادة للمرسل/);
    assert.match(await move.innerText(),/تحويل لقسم آخر/);
    await checkLayout(workspace.locator('[data-workflow-action]'));
    await move.click();
    assert.equal(await reroute.getAttribute('aria-pressed'),'true');
    assert.equal(await note.evaluate(el => el.required),false);
    assert.ok(await send.isDisabled());
    assert.equal(await department.locator('optgroup').count(),0);
    await department.selectOption('التصوير');
    assert.ok(await send.isDisabled(),'A department without a manager cannot receive a task');
    await department.selectOption('المونتاج');
    assert.match(await dialog.locator('[data-social-department-manager]').innerText(),/مدير المونتاج/);
    assert.ok(await send.isEnabled());
    await note.fill('مسودة لن ترسل');
    await cancel.click();
    await dialog.waitFor({state:'hidden'});
    await assign.click();
    await dialog.locator('[name="employeeIds"][value="D"]').check();
    await returned.click();
    assert.equal(await dialog.locator('[name="employeeId"],[name="employeeIds"]').count(),0);
    assert.ok(await note.evaluate(el => el.required));
    for (const blank of ['', '   ']) {
      await note.fill(blank);
      assert.equal(await note.evaluate(el => el.checkValidity()),false,'Require a real explanation');
      await send.click();
      assert.ok(await dialog.isVisible());
    }
    await cancel.click();
    await dialog.waitFor({state:'hidden'});
    await back.click();
    assert.equal(await returned.getAttribute('aria-pressed'),'true');
    assert.match(await dialog.innerText(),/مرسل الطلب/);
    assert.equal(await note.inputValue(),'');
    const reason = 'يرجى تحديد قياس التصميم المطلوب';
    await note.fill('  '+reason+'  ');
    assert.deepEqual(sent,[],'Opening, switching, cancelling and entering an invalid reason must never send a command');
    await submit('queue',{command:'return_for_info',note:reason,version:7});

    await workspace.waitFor({state:'hidden'});
    await app.locator('[data-action="assignment"]:visible').first().click();
    await app.locator('[data-social-open="move"][data-social-initial-command="reroute"]').click();
    assert.equal(await reroute.getAttribute('aria-pressed'),'true');
    await department.selectOption('المونتاج');
    await note.fill('  هذا الطلب فيديو  ');
    assert.equal(sent.length,1);
    await submit('move',{command:'reroute',note:'هذا الطلب فيديو',department:'المونتاج',version:9});
    await page.goto(origin);
    await page.waitForFunction(()=>window.MoshTaskWorkspace08 && !document.getElementById('moshEntry36'));
    await page.evaluate(()=>window.MoshEmployeeTaskOverlay47.open('worker'));
    await page.locator('#emp47TaskStage [data-workflow-action="request_info"]').click();
    assert.equal(await dialog.locator('[data-social-command="request_info"]').getAttribute('aria-pressed'),'true');
    assert.match(await dialog.innerText(),/تقى/);
    assert.equal(await note.getAttribute('maxlength'),'1000');
    assert.equal(await note.evaluate(el=>el.checkValidity()),false);
    await note.fill('  '+reason+'  ');
    await submit('worker',{command:'request_info',note:reason,version:10});
    assert.deepEqual(otherWrites,[],'No normal assignment or implicit task save');
    assert.deepEqual(writes,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS: Design can return to sender with a reason or reroute before employee assignment');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
