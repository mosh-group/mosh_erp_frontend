// The manager's own work and feedback requests share a board, not a timer.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup, origin} = require('./manager_distribution.cjs');

const now = Date.parse('2026-12-23T10:42:00+03:00');
const sender = {id:'D',name:'لين',department:'التصميم'};

async function check(browser) {
  const page = await browser.newPage({offline:true,serviceWorkers:'block',timezoneId:'Asia/Damascus',
    viewport:{width:1440,height:960}});
  const errors = [], transactions = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.message));
  await page.clock.setFixedTime(new Date(now));
  await page.addInitScript(()=>Object.defineProperty(navigator,'onLine',{get:()=>true}));
  const fixture = await setup(page,({state,user})=>{
    user.name = state.staffProfiles.find(e=>e.id==='M').name = 'وليد';
    state.staffProfiles.find(e=>e.id===sender.id).name = sender.name;
    state.workEvidence['id:M'] = {id:'id:M',employeeId:'M',name:user.name,mode:'active',
      startedAt:now-60000,updatedAt:now-60000,noWork:false,pausedTaskId:'',_version:1};
    const own = {...state.salesTasks.find(t=>t.id==='queue'),id:'own',taskNo:'TASK/121',
      title:'تصميم الكتالوج',employeeState:'received',assigneeId:'M',assignee:user.name,assignmentMode:'direct'};
    const feedback = {...own,id:'feedback',taskNo:'TASK/122',title:'رأي في التصميم',employeeState:'new',
      handoffAvailable:true,customerPackageId:'P',packageItemType:'reel',socialFlow:{stage:'opinion',
        keyAccountId:'C',producerId:'D',productionDepartment:'التصميم',productionIds:['D'],
        directProduction:true,opinionFrom:sender,opinionNote:'راجع المقاس'}};
    // Department visibility includes a teammate's assignment. It must stay off this personal board.
    const peer = {...own,id:'peer',taskNo:'TASK/123',title:'مهمة الزميلة',assigneeId:sender.id,assignee:sender.name};
    state.salesTasks.splice(0,state.salesTasks.length,own,feedback,peer);
  });
  await page.route('**/api/workday*',route=>route.fulfill({json:{success:true,data:{serverNow:now,
    workday:{employeeId:'M',date:'2026-12-23',timeZone:'Asia/Damascus',asOf:now,live:true,complete:true,
      workSlots:[],backgroundActivities:[],activities:[],attendance:[],issues:[]}}}}));
  await page.route('**/api/transactions',route=>{
    transactions.push(route.request().postDataJSON());
    return route.fulfill({status:405,json:{success:false}});
  });
  await page.route('**/api/r34/tasks/feedback/handoff-options',route=>route.fulfill({json:{success:true,
    data:{id:'feedback',version:1,sender,teams:{'التصميم':{employees:[sender,{id:'M',name:'وليد',self:true}]}}}}}));
  await page.goto(origin);
  const board = page.locator('#workBoard');
  const opinion = board.locator('[data-lane="opinion"]');
  const row = opinion.locator('article[data-id="feedback"]');
  const ready = board.locator('[data-lane="ready"]');
  await row.waitFor();
  assert.match(await opinion.innerText(),/إبداء الرأي/);
  assert.equal(await board.locator('[data-wb="side"]').count(),0,'Side tasks require permission');
  if(process.argv[2]){
    await page.setViewportSize({width:1512,height:1220});
    const pin=page.locator('#sidebarPin');
    if(await pin.isVisible()&&await pin.getAttribute('aria-pressed')==='false')await pin.click();
    await page.evaluate(()=>document.fonts.ready);
    await page.screenshot({path:process.argv[2]});
  }
  assert.match(await row.innerText(),/لين/);
  const top = await board.locator('[data-lane="new"]').boundingBox();
  const strip = await opinion.boundingBox(), column = await ready.boundingBox();
  assert.ok(top.y+top.height<=strip.y && strip.y+strip.height<=column.y && strip.width>column.width*2,
    'Feedback is a full-width row below new tasks, above the personal lanes');
  for (const width of [1440,390]) {
    await page.setViewportSize({width,height:900});
    const ids = await board.locator('article[data-id]').evaluateAll(nodes=>nodes.map(n=>n.dataset.id).sort());
    assert.deepEqual(ids,['feedback','own'],'One card per personal assignment, no department work');
    assert.equal(await board.locator('[data-wb="start"],[data-wb="pause"],[data-wb="promote"],[data-inbox-start]').count(),0);
    assert.equal(await row.locator('[data-wb="move"],[data-wb="receive"],[data-wb="claim"]').count(),0);
    assert.ok(await ready.locator('article[data-id="own"] button.grab[data-wb="move"]').isVisible());
    assert.ok(await row.isVisible());
  }
  await row.getByRole('button',{name:'رأي',exact:true}).click();
  await page.locator('#emp47TaskStage [data-follow-command="handoff"]:visible').first().click();
  const form = page.locator('#taskFollowUpDialog[open] form');
  await form.locator('[data-back-sender]').click();
  assert.match(await form.innerText(),/راجع المقاس/);
  assert.equal(await form.locator('[name=employeeId]').inputValue(),sender.id);
  assert.equal(await form.locator('button[type=submit]').innerText(),'إرجاع للمرسل');
  assert.deepEqual(transactions,[]);
  assert.deepEqual(fixture.writes,[]);
  assert.deepEqual(errors,[]);
}

(async()=>{
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    await check(browser);
    console.log('PASS manager personal board, feedback strip, scoped tasks and return-to-sender action');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
