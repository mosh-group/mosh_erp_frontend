// Two similarly named tasks in the real dashboard, with an isolated Publishing account.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup,origin} = require('./manager_distribution.cjs');

function prepare({state,user}) {
  user.department = state.staffProfiles[0].department = 'النشر';
  user.moduleOverrides.social = user.moduleOverrides.design;
  const common = {department:'النشر', assigneeId:user.employeeId, assignee:user.name,
    assignmentMode:'manager_assigned', customer:'عميل الاختبار', customerId:'client',
    title:'بوست صور أجواء الحفل وتجهيز نسخة للنشر على إنستغرام وفيسبوك بعد اعتماد الصور النهائية من العميل',
    status:'in_progress', employeeState:'new', _version:4, history:[], workChat:[], attachments:[],
    followUp:{stage:'routed', senderId:'original', senderName:'المرسل', senderDepartment:'التسويق',
      productionDepartment:'النشر'}, followUpActions:['publish_return']};
  state.salesTasks.splice(0,state.salesTasks.length,
    {...common,id:'first',taskNo:'TASK/00392'}, {...common,id:'second',number:'TASK/00393'});
}

(async()=>{
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    const page = await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1550,height:950}});
    page.setDefaultTimeout(8000);
    const sent=[], errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    const {tasks,writes} = await setup(page,prepare);
    const original={id:'original',name:'مرسل التسويق'};
    const alternate={id:'alternate',name:'مستلم <بديل>'};
    let roster=[alternate,original];
    await page.route('**/api/r34/tasks/*/publish-return-options',route=>{
      const id=new URL(route.request().url()).pathname.split('/').at(-2);
      return route.fulfill({json:{success:true,data:{id,version:4,senderId:'original',marketingEmployees:roster}}});
    });
    await page.route('**/api/r34/tasks/*/follow-up',route=>{
      const id=new URL(route.request().url()).pathname.split('/').at(-2);
      sent.push({id,...route.request().postDataJSON()});
      tasks.splice(tasks.findIndex(t=>t.id===id),1);
      return route.fulfill({json:{success:true,data:{id,task:null,stage:'returned'}}});
    });
    await page.goto(origin);
    await page.waitForFunction(()=>window.MoshTaskFollowUp && window.MoshWorkdesk50 && !document.getElementById('moshEntry36'));
    await page.locator('[data-wd51-home-tab=new]').click();
    const rows=page.locator('#wd51HomeRows');
    const title=rows.locator('[data-task-id=first] .mt54-title-text');
    await title.waitFor();
    assert.deepEqual((await rows.locator('.mt54-task-number').allTextContents()).sort(),['TASK/00392','TASK/00393']);
    for (const width of [1550,390]) {
      await page.setViewportSize({width,height:980});
      const layout=await title.evaluate(el=>{
        const number=el.previousElementSibling.getBoundingClientRect();
        const box=el.getBoundingClientRect();
        const range=document.createRange();
        range.selectNodeContents(el);
        const lines=[...range.getClientRects()];
        return {lines:lines.length, clear:lines.every(r=>r.right<=number.left && r.left>=box.left-1),
          width:box.width, overflow:el.scrollWidth>el.clientWidth+1};
      });
      assert.ok(layout.clear && !layout.overflow);
      if(width===390)assert.ok(layout.lines>1);
      else assert.ok(layout.width>620);
    }
    const search=page.locator('#wd51HomeSearch');
    await search.fill('00393');
    await rows.locator('[data-task-id=first]').waitFor({state:'detached'});
    assert.equal(await rows.locator('.mt54-task-number').innerText(),'TASK/00393');
    await search.fill('');
    await rows.locator('[data-wd50-select=first]').click();
    const open=page.locator('#wd50Task [data-follow-command=publish_return]');
    const dialog=page.locator('#taskFollowUpDialog');
    const select=dialog.locator('select[name=employeeId]');
    const submit=dialog.locator('button[type=submit]');
    const cancel=dialog.locator('[data-follow-cancel]');
    await open.click();
    await select.locator('option[value=original]').waitFor({state:'attached'});
    assert.equal(await select.inputValue(),original.id);
    assert.equal(await dialog.locator('.mt54-task-number').innerText(),'TASK/00392');
    await dialog.locator('textarea').fill('    ');
    await submit.click();
    assert.deepEqual(sent,[]);
    await select.selectOption(alternate.id);
    await dialog.locator('textarea').fill('  تعديل القياس  ');
    await submit.click();
    await dialog.waitFor({state:'hidden'});
    assert.equal(sent.length,1);
    const {requestId,...body}=sent[0];
    assert.ok(requestId);
    assert.deepEqual(body,{id:'first',version:4,command:'publish_return',employeeId:alternate.id,note:'تعديل القياس'});

    await rows.locator('[data-wd50-select=second]').click();
    roster=[alternate];
    await open.click();
    await select.locator('option[value=alternate]').waitFor({state:'attached'});
    assert.equal(await select.inputValue(),'');
    await cancel.click();
    roster=[];
    await open.click();
    await dialog.getByText(/لا يوجد موظف تسويق/).waitFor();
    assert.equal(await submit.isDisabled(),true);
    await cancel.click();
    assert.equal(sent.length,1);
    assert.deepEqual(writes,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS: task numbers and wrapping, search, original and alternate recipients, mandatory note and empty directory');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
