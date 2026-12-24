// Real dashboard with synthetic employee data. No production API or login required.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup, origin} = require('./manager_distribution.cjs');
const receipt = require('../../js/53-mosh-task-receipts-model.js');

const now = Date.parse('2026-12-23T10:42:00+03:00');
function prepare({user, state}) {
  const employee = state.staffProfiles.find(person => person.id === 'A');
  Object.assign(user, {
    id:'fixture-worker', name:employee.name, employeeId:employee.id, department:employee.department,
    roleId:'role_employee', taskScope:'mine', personalTaskCreate:true, personalTaskCompleted:true,
    moduleOverrides:{dashboard:{view:true,dashboard:true},editing:{view:true,running:true,details:true,status:true}}
  });
  state.workEvidence['id:A'] = {
    id:'id:A', employeeId:employee.id, mode:'active', noWork:false, pausedTaskId:'',
    startedAt:now-90*60000, updatedAt:now-30*60000, _version:1
  };
  const tasks = [
    ['00428','مونتاج ريل افتتاح المعرض','نيكست إكسبو','working'],
    ['00421','تعديل نهاية الفيديو','رولانا سوريا','new'],
    ['00432','ريل عروض نهاية الشهر','يلا سيل','new'],
    ['00417','فيديو كواليس التصوير','موش غروب','submitted']
  ].map(([id,title,customer,employeeState]) => ({
    id, title, customer, customerId:'c'+id, taskNo:'TASK/'+id, employeeState,
    department:employee.department, assigneeId:employee.id, assignee:employee.name, assignmentMode:'direct',
    status:'in_progress', _version:1, history:[], attachments:[], workChat:[]
  }));
  const [live, returned] = tasks, startAt = now-1526000;
  live.workTiming = {receivedAt:startAt-60000,activeStartedAt:startAt,totalMs:0,
    activeWorkerId:employee.id,activeWorker:employee.name,sessions:[]};
  for (const [kind,time] of [['receive',startAt-60000],['start',startAt]]) {
    live.workChat.push({...receipt.message(kind,live,employee.name,'',()=>kind), time:new Date(time).toISOString()});
  }
  returned.followUp = {stage:'changes', actorName:'تقى', senderName:'تقى', note:'إظهار الشعار لمدة ثانيتين.'};
  returned.followUpActions = [];
  state.customers = tasks.map(t => ({id:t.customerId,name:t.customer,_version:1}));
  state.salesTasks.splice(0, state.salesTasks.length, ...tasks);
}

async function checkDashboard(page,width) {
  await page.setViewportSize({width,height:960});
  const timer = page.locator('#wdRunningTime #wd50StatusTimer');
  const live = page.locator('#wdRunningTask[data-task-id="00428"]');
  const inbox = page.locator('#mr49Inbox');
  const ids = () => inbox.locator('#wd51HomeRows article').evaluateAll(nodes => nodes.map(n=>n.dataset.taskId));
  const filter = key => inbox.locator('[data-wd51-home-tab="'+key+'"]').click();
  const search = inbox.locator('#wd51HomeSearch');
  const customer = inbox.locator('#wd51HomeCustomer');
  const assertPinned = async () => {
    assert.ok(await timer.isVisible(), 'Timer remains in the running task');
    assert.equal(await timer.innerText(), '00:25:26');
    assert.equal(await page.locator('#wd50StatusTimer').count(), 1);
    assert.equal(await inbox.locator('[data-task-id="00428"]').count(), 0);
    const task = await live.boundingBox(), list = await inbox.boundingBox();
    assert.ok(task.y + task.height <= list.y + 1, 'Current task stays above the inbox');
  };
  await live.waitFor();
  await assertPinned();
  assert.match(await live.innerText(), /TASK\/00428/);
  assert.ok(await live.locator('[data-wd50-action="pause"]').isVisible());
  assert.ok(await live.locator('[data-wd50-action="finish"]').isVisible());
  assert.equal(await inbox.locator('#wd07TaskCount').innerText(), '3');
  assert.deepEqual(await ids(), ['00421','00432','00417']);
  assert.ok(await inbox.locator('[data-wd50-action="receive"][data-task-id="00432"]').isEnabled());
  assert.equal(await inbox.locator('#wd51FilterToggle').count(), 0);
  for (const key of ['all','new','active','returned']) {
    const tab = inbox.locator('[data-wd51-home-tab="'+key+'"]');
    assert.ok(await tab.isVisible() && await tab.isEnabled(), key+' is directly available at '+width+'px');
  }
  assert.ok(await customer.isVisible() && await customer.isEnabled());
  assert.ok(await search.isVisible());
  assert.equal(await inbox.locator('.wd51-columns').isVisible(), width > 840, 'Only show column headings on wide screens');
  const overflow = await page.locator('#wdRunningTask,.wd51-toolbar,#wd51HomeTabs,#wd51HomeRows article')
    .evaluateAll(nodes => nodes.filter(el => {
      const rect = el.getBoundingClientRect();
      return rect.width < 1 || rect.left < -1 || rect.right > innerWidth+1 || el.scrollWidth > el.clientWidth+1;
    }).map(el => el.id || el.className));
  assert.deepEqual(overflow, [], 'Layout at '+width+'px');
  assert.equal(await inbox.locator('[data-wd51-home-tab="review"]').count(),0);
  assert.match(await inbox.locator('[data-wd51-home-tab="new"]').innerText(),/بانتظار الاستلام/);
  assert.match(await inbox.locator('[data-wd51-home-tab="active"]').innerText(),/مهام استلمتها/);
  for (const [key,expected] of [['new',['00432']],['returned',['00421']],['active',[]]]) {
    await filter(key);
    assert.deepEqual(await ids(), expected, key);
    await assertPinned();
  }
  await filter('all');
  await customer.selectOption('رولانا سوريا');
  assert.deepEqual(await ids(), ['00421']);
  await search.fill('00421');
  await filter('new');
  assert.deepEqual(await ids(), []);
  await filter('returned');
  assert.deepEqual(await ids(), ['00421']);
  assert.equal(await customer.inputValue(), 'رولانا سوريا');
  assert.equal(await search.inputValue(), '00421');
  await search.clear();
  await filter('all');
  await assertPinned();
  await customer.selectOption('');
  assert.ok(await inbox.locator('#wd51HomeTabs').isVisible());
  await search.fill('00432');
  assert.deepEqual(await ids(), ['00432']);
  await search.fill('no-such-task');
  assert.deepEqual(await ids(), []);
  assert.ok(await inbox.locator('.wd51-home-empty').isVisible());
  await assertPinned();
  await search.clear();
  assert.deepEqual(await ids(), ['00421','00432','00417']);
  await assertPinned();
}

(async () => {
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    const page = await browser.newPage({offline:true,serviceWorkers:'block',timezoneId:'Asia/Damascus'});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(6000);
    await page.clock.setFixedTime(new Date(now));
    const fixture = await setup(page,prepare);
    await page.goto(origin);
    await page.waitForFunction(()=>window.MoshWorkdesk50 && !document.getElementById('moshEntry36'));
    for (const width of [1440,390,320]) await checkDashboard(page,width);
    await page.locator('#wd51HomeRows [data-wd50-select="00421"]').click();
    assert.match(await page.locator('#wd50Task').innerText(),/إظهار الشعار لمدة ثانيتين/);
    assert.equal(await page.locator('#wdRunningTask').getAttribute('data-task-id'),'00428');
    // A cached create grant cannot restore the removed shortcut. Completed work is still accessible.
    await page.locator('#wd51ListMenu > summary').click();
    assert.ok(await page.locator('#wd51ListMenu [data-mr49-list="completed"]').isVisible());
    await page.locator('#wd51HomeAll').click();
    await page.locator('#mr49ListDialog[open]').waitFor();
    assert.equal(await page.locator('[data-mr49-create-personal]').count(), 0);
    assert.deepEqual(fixture.writes, []);
    assert.deepEqual(errors, []);
    console.log('PASS: running task, filters, timer, mobile layout and no personal task creation');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
