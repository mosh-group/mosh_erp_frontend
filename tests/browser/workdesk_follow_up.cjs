// Run against the real dashboard with isolated API responses and no network access.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup,origin} = require('./manager_distribution.cjs');

function prepare({state,user}) {
  const row = (id,employeeState='new',stage='',followUpActions=[]) => ({
    id,title:'اختبار '+id,department:'التصميم',assigneeId:user.employeeId,assignee:user.name,
    customer:'عميل اختبار',customerId:'client',status:'in_progress',employeeState,_version:1,
    workChat:[],history:[],attachments:[],
    ...(stage ? {followUpActions,followUp:{stage,actorName:'موظف المراجعة',note:'عدّل <المقاس>',senderName:'موظف الطلب'}}:{})
  });
  state.salesTasks.splice(0,state.salesTasks.length,
    row('first'),
    row('work','received','routed',['request_review']),
    row('correction','new','changes'),
    row('approval','new','review',['request_changes','approve_review']),
    row('delivery','new','final',['deliver']),
    {...row('legacy','paused'),returnedForRevision:true},
    row('submitted','submitted'),
    row('closed','finished'),
    {...row('queue'),pendingManagerDistribution:true}
  );
  const waiting={id:'waiting',title:'اختبار waiting',assigneeId:user.employeeId,department:'التصميم',
    followUpWaiting:true,followUp:{stage:'review',workerId:user.employeeId,senderName:'موظف الطلب'}};
  state.followUpWaiting=[waiting,{...waiting,id:'delivery'},{...waiting,id:'other',assigneeId:'D'},
    {...waiting,id:'department',departmentOnly:true}];
}

async function checkDashboard(page,width) {
  await page.setViewportSize({width,height:880});
  const tab = name => page.locator('[data-wd51-home-tab="'+name+'"]');
  const slot = id => page.locator('#wd51HomeRows [data-task-id="'+id+'"]');
  const panel = page.locator('#wd50Task');
  await tab('new').waitFor();
  assert.equal(await page.locator('#wd51FilterToggle').count(),0);
  assert.ok(await page.locator('#wd51HomeCustomer').isVisible());
  assert.ok(await page.locator('#wd51HomeSearch').isVisible());
  for (const [name,count] of Object.entries({all:8,new:1,active:1,returned:4})) {
    assert.ok(await tab(name).isVisible(),name);
    assert.equal(await tab(name).locator('b').innerText(),String(count),name);
  }
  const overflow = await page.locator('#wd51HomeTabs').evaluate(node =>
    node.scrollWidth>node.clientWidth+1 || [...node.children].some(b=>b.scrollWidth>b.clientWidth+1));
  assert.equal(overflow,false,'tabs fit at '+width);
  await tab('returned').click();
  await slot('approval').waitFor();
  const returns = await page.locator('#wd51HomeRows').innerText();
  assert.match(returns,/موظف المراجعة/);
  assert.match(returns,/<المقاس>/);
  assert.match(returns,/legacy/);
  assert.doesNotMatch(returns,/queue|first|submitted/);
  for (const [id,actions] of [['approval',['request_changes','approve_review']],['delivery',['deliver']]]) {
    const commands=await slot(id).locator('[data-follow-command]').evaluateAll(buttons=>buttons.map(b=>b.dataset.followCommand));
    assert.deepEqual(commands,actions);
    assert.equal(await slot(id).locator('[data-wd50-action]').count(),0);
  }
  await slot('correction').locator('[data-wd50-select]').click();
  await panel.locator('[data-wd50-action="receive"]').waitFor();
  await tab('active').click();
  await slot('work').locator('[data-wd50-select]').click();
  await panel.locator('[data-follow-command="request_review"]').waitFor();
  assert.equal(await tab('review').count(),0);
  await tab('all').click();
  const search = page.locator('#wd51HomeSearch');
  await search.fill('waiting');
  assert.match(await slot('waiting').innerText(),/بانتظار موافقة موظف الطلب/);
  assert.equal(await slot('waiting').locator('button').count(),0);
  await search.fill('submitted');
  assert.equal(await slot('submitted').count(),1);
  await search.clear();
  const allTasks = page.locator('#wd51HomeAll');
  if (!await allTasks.isVisible()) await page.locator('#wd51ListMenu > summary').click();
  await allTasks.click();
  await page.locator('[data-mr49-tab="returned"]').click();
  assert.equal(await page.locator('#mr49ListRows article').count(),4);
  assert.equal(await page.locator('[data-mr49-tab="review"]').count(),0);
  await page.locator('[data-mr49-tab="all"]').click();
  const waiting=page.locator('#mr49ListRows article').filter({hasText:'waiting'});
  assert.equal(await waiting.count(),1);
  assert.equal(await waiting.locator('button').count(),0);
  await page.locator('#mr49ListDialog [data-mr49-list-close]:visible').first().click();
  await tab('active').click();
}

(async () => {
  const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    const errors=[];
    const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1440,height:880}});
    page.setDefaultTimeout(8000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('dialog',async d=>{errors.push(d.message());await d.dismiss();});
    const fixture=await setup(page,prepare);
    await page.goto(origin);
    await page.waitForFunction(()=>window.MoshTaskFollowUp&&window.MoshWorkdesk50&&!document.getElementById('moshEntry36'));
    assert.equal(await page.locator('[data-wd51-home-tab="all"]').getAttribute('aria-pressed'),'true');
    for(const width of [1440,390])await checkDashboard(page,width);
    // An incoming change updates the selected task without waiting for the next timer tick.
    const actions=await page.evaluate(()=>{
      const t=state.salesTasks.find(t=>t.id==='work');
      t.followUp.stage='changes';
      t.employeeState='paused';
      t._version++;
      window.dispatchEvent(new Event('mosh-follow-up-changed'));
      return {
        selected:document.querySelector('#wd50Task').dataset.taskId,
        send:!!document.querySelector('#wd50Task [data-follow-command="request_review"]'),
        finish:!!document.querySelector('#wd50Task [data-wd50-action="finish"]'),
        decisions:window.MoshWorkdesk50.miniSnapshot().tasks.filter(task=>['approval','delivery','waiting'].includes(task.id)).length
      };
    });
    assert.deepEqual(actions,{selected:'work',send:true,finish:false,decisions:0});
    // The same row returns to the sender, moves to active after receipt, and
    // stays out of the first-time queue after another handoff to this employee.
    await page.evaluate(()=>{
      const t=state.salesTasks.find(t=>t.id==='first');
      Object.assign(t,{followUp:{stage:'returned',actorName:'المدير',note:'تحويل المقطع للمونتاج'},
        followUpActions:['reroute'],_version:2});
      window.dispatchEvent(new Event('mosh-follow-up-changed'));
      window.MoshWorkdesk50.select(t.id);
    });
    const current=()=>page.locator('#wd51HomeTabs [aria-pressed="true"]').getAttribute('data-wd51-home-tab');
    assert.equal(await current(),'returned');
    await page.locator('#wd50Task [data-follow-command="reroute"]').waitFor();
    assert.match(await page.locator('#wd50Task').innerText(),/تحويل المقطع للمونتاج/);
    for(const [employeeState,expected] of [['received','active'],['new','returned']]){
      await page.evaluate(next=>{
        const t=state.salesTasks.find(t=>t.id==='first');
        Object.assign(t,{employeeState:next,followUp:{stage:'routed',repeat:true},followUpActions:[],_version:t._version+1});
        window.dispatchEvent(new Event('mosh-follow-up-changed'));
      },employeeState);
      assert.equal(await current(),expected);
    }
    assert.deepEqual(fixture.writes,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS: workdesk follow-up tabs, worker, reviewer, manager, waiting summaries, mobile and desktop');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
