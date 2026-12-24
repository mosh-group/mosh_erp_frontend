// Real workspace and selectors, using a local bootstrap and no network.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup,origin} = require('./manager_distribution.cjs');

async function exercise(browser,manager) {
  const page = await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1440,height:960}});
  page.setDefaultTimeout(7500);
  const errors = [], sent = [];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('dialog',async dialog=>{errors.push(dialog.message());await dialog.dismiss();});
  const {tasks,writes} = await setup(page,({state,user})=>{
    if(!manager)Object.assign(user,{id:'fixture-employee',employeeId:'D',roleId:'role_employee',name:'موظف التصميم',
      taskScope:'mine',moduleOverrides:{design:{view:true,running:true,status:true,details:true,attachments:true,list:true},
        dashboard:{view:true,dashboard:true}}});
    const task = {...state.salesTasks[3],id:941,title:'ريل تجريبي',taskNo:'TEST/00941',assigneeId:'D',
      assignee:'موظف التصميم',assignmentMode:'manager_assigned',employeeState:'paused',_version:4};
    if(manager)task.managerRoutingAvailable=true;
    state.salesTasks.splice(0,state.salesTasks.length,task);
  });
  const [task]=tasks;
  let stale=false;
  await page.route('**/api/r34/tasks/941/manager-routing-options',route=>route.fulfill({json:{success:true,data:{
    id:'941',version:task._version+(stale?1:0),employees:[{id:'D2',name:'مصمم بديل',activeCount:3}],
    departments:[{name:'التسويق',manager:'مدير التسويق',approval:false},{name:'النشر',manager:'مدير النشر',approval:false}]
  }}}));
  await page.route('**/api/r34/tasks/941/manager-routing',route=>{
    const request=route.request(),body=request.postDataJSON();
    sent.push({method:request.method(),...body});
    if(body.employeeId)Object.assign(task,{assigneeId:body.employeeId,assignee:'مصمم بديل',employeeState:'new',_version:5});
    else tasks.splice(0);
    return route.fulfill({json:{success:true,data:{id:'941',task:tasks[0]??null}}});
  });
  await page.goto(origin);
  await page.waitForFunction(()=>window.MoshTaskWorkspace08&&!document.getElementById('moshEntry36'));
  if(manager){
    await page.locator('#appSidebar [href="?section=design"]').click();
    await page.evaluate(()=>openProductiveTaskDetails('design','941','running'));
  }else await page.evaluate(()=>MoshEmployeeTaskOverlay47.open('941'));
  const facts=page.locator('.mw08-workspace:visible .mw08-facts');
  await facts.getByText('موظف التصميم',{exact:true}).waitFor();
  if(!manager){
    assert.equal(await facts.locator('[data-manager-route]').count(),0);
  }else{
    const employee=facts.locator('[data-manager-route="employeeId"]');
    const department=facts.locator('[data-manager-route="department"]');
    const menu=page.locator('#managerRouteOptions');
    const replacement=menu.getByRole('option',{name:/مصمم بديل/});
    await employee.click();
    await replacement.waitFor();
    assert.match(await replacement.innerText(),/3/);
    assert.equal(await menu.getByRole('option').count(),1);
    await page.keyboard.press('Escape');
    await menu.waitFor({state:'detached'});
    assert.equal(await employee.getAttribute('aria-expanded'),'false');
    stale=true;
    await Promise.all([page.waitForResponse(r=>r.url().endsWith('/manager-routing-options')),employee.click()]);
    await menu.waitFor({state:'detached'});
    assert.deepEqual(sent,[]);
    stale=false;
    await employee.click();
    await replacement.click();
    await employee.filter({hasText:'مصمم بديل'}).waitFor();
    assert.equal(await page.evaluate(()=>state.salesTasks[0].assigneeId),'D2');
    await department.click();
    await menu.getByRole('option',{name:/التسويق.*مدير التسويق/}).waitFor();
    assert.doesNotMatch(await menu.innerText(),/بموافقة مدير التسويق/);
    assert.equal(await menu.getByRole('option').count(),2);
    await menu.getByRole('option',{name:/^النشر.*مدير النشر/}).click();
    await page.waitForFunction(()=>!state.salesTasks.some(t=>String(t.id)==='941'));
    await facts.waitFor({state:'hidden'});
    assert.equal(sent.length,2);
    assert.ok(sent[0].requestId && sent[1].requestId && sent[0].requestId!==sent[1].requestId);
    assert.deepEqual(sent.map(({requestId,...payload})=>payload),[
      {method:'POST',version:4,employeeId:'D2'},
      {method:'POST',version:5,department:'النشر'}
    ]);
  }
  assert.deepEqual(writes,[]);
  assert.deepEqual(errors,[]);
  await page.close();
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try{
    await exercise(browser,false);
    await exercise(browser,true);
    console.log('PASS manager routing visibility, workload, dismissal, stale choices, reassignment and department-only handoff');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
