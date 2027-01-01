// Real Sales screens with a restricted staff login and an offline order projection.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {setup,origin}=require('./manager_distribution.cjs');

async function exercise(browser){
  const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1366,height:840}});
  const errors=[],submitted=[],tasks=[];
  let canCreate=true,withoutTasks=false,version=0,confirm=false;
  const decisions=[];
  const id='QUOTE/aa-bb';
  const created={id:'one',name:'شركة الاختبار'};
  page.setDefaultTimeout(5200);
  page.on('pageerror',err=>errors.push(err.message));
  page.on('dialog',dialog=>{
    if(dialog.type()==='confirm')return confirm?dialog.accept():dialog.dismiss();
    errors.push(dialog.message());return dialog.dismiss();
  });
  await setup(page,({state,user})=>{
    Object.assign(user,{department:'المبيعات',employeeId:'A',roleId:'role_employee',taskScope:'mine',
      id:'sales-rep',name:'موظف المبيعات',canCreateGeneralTask:true,canSetTaskPrice:true,
      salesCustomerRevision:'scope',salesCustomerActions:['list','details','create','edit']});
    user.globalOverrides={createTasks:false};
    user.moduleOverrides.sales={view:true,running:true};
    state.departmentManagers={'المبيعات':'M'};
    state.staffProfiles[0].department=state.staffProfiles[1].department='المبيعات';
    state.operations18.approvers=[];
    state.customers=[created];
    state.salesTasks=[];
    state.quotations=[{id,number:'S00470',customer:created.name,customerId:created.id,
      status:'order',title:'خدمات تسويق',salesperson:user.name,quoteBuilder:{currency:'JOD'},
      lines:[{product:'تصميم',qty:1,price:197.631}],salesReview:{state:'approved'},_version:3}];
  });
  const ok=(route,data)=>route.fulfill({json:{success:true,data}});
  const summary=()=>({id,number:'S00470',stage:withoutTasks?'ready':canCreate?(tasks.length?'in_progress':'waiting'):'draft',
    withoutTasks,version,canMarkNoWork:canCreate&&!tasks.length,canCreate:canCreate&&!withoutTasks,
    canLink:canCreate&&!withoutTasks,tasks,completed:tasks.filter(t=>t.done).length,count:tasks.length});
  const existing={id:'past/2',taskNo:'TASK/00502',title:'تصميم بروشور',department:'التصميم',done:true,children:2,reviewKey:'d'.repeat(64)};
  let links=0;
  await page.route('**/api/sales/order-link*',route=>{
    if(route.request().method()==='GET'){
      assert.equal(new URL(route.request().url()).searchParams.get('id'),id);
      return ok(route,{id,items:links?[]:[{...existing,id:'past/1',taskNo:'TASK/00501',title:'منشور',done:false},existing]});
    }
    assert.deepEqual(route.request().postDataJSON(),{id,taskId:existing.id,reviewKey:existing.reviewKey});
    links++;
    tasks.push(existing);
    return ok(route,summary());
  });
  await page.route('**/api/sales/order-work*',route=>{
    if(route.request().method()==='POST'){
      const body=route.request().postDataJSON();
      assert.deepEqual(body,{id,version,withoutTasks:!withoutTasks});
      decisions.push(body.withoutTasks);
      withoutTasks=body.withoutTasks;
      version++;
    }else assert.equal(new URL(route.request().url()).searchParams.get('id'),id);
    return ok(route,summary());
  });
  await page.route('**/api/task-views/reserve',route=>ok(route,{first:901+submitted.length,last:901+submitted.length}));
  await page.route('**/api/tasks',route=>{
    assert.equal(route.request().method(),'POST');
    const body=route.request().postDataJSON();
    assert.equal(body.salesOrderId,id);
    assert.equal(body.salesOrderNo,'S00470');
    assert.equal(body.customerId,created.id);
    assert.equal(body.customer,created.name);
    for(const key of ['pricing','salesReview','lines','discountTotal','price'])assert.ok(!(key in body));
    assert.ok(!JSON.stringify(body).includes('197.63'));
    submitted.push(body);
    const {id:taskId,taskNo,title,department}=body;
    tasks.push({id:taskId,taskNo,title,department,done:false});
    // The rep only receives an acknowledgement for a task sent to another department.
    return ok(route,{id:taskId,outcome:'task_created'});
  });
  const area=page.locator('#salesDynamic'),panel=area.locator('[data-order-work]');
  try{
    await page.goto(origin+'/?section=sales');
    await page.locator('#salesApp.active').waitFor();
    await page.waitForFunction(()=>window.MoshAuth37?.current());
    await page.evaluate(()=>salesList('orders'));
    const orderRow=area.locator('tr.data').filter({hasText:'S00470'});
    assert.match(await orderRow.innerText(),/197\.631 JOD/);
    await orderRow.locator('button').click();
    await panel.locator('.sow-waiting').waitFor();
    assert.equal(await area.locator('#grandTotal').textContent(),'197.631');
    assert.equal(await area.locator('#fQuoteCurrency').inputValue(),'JOD');
    await panel.locator('[data-order-mode]').click();
    assert.deepEqual(decisions,[]);
    confirm=true;
    await panel.locator('[data-order-mode]').click();
    await panel.locator('.sow-ready').waitFor();
    assert.equal(await panel.locator('[data-order-link]').count(),0);
    assert.equal(await panel.locator('[onclick="openSalesTaskModal()"]').count(),0);
    await panel.locator('[data-order-mode]').click();
    await panel.locator('.sow-waiting').waitFor();
    assert.deepEqual(decisions,[true,false]);
    assert.equal(await page.evaluate(()=>getSavedQ()._version),3);
    for(const [title,department] of [['شعار جديد','التصميم'],['فيديو قصير','المونتاج']]){
      await panel.locator('[onclick="openSalesTaskModal()"]').click();
      await page.locator('#standaloneTaskModal.show').waitFor();
      assert.equal(await page.locator('#standaloneTaskCustomer').isDisabled(),true);
      assert.equal(await page.locator('#standalonePriceAmount').isVisible(),false);
      await page.locator('#standaloneTaskTitle').fill(title);
      await page.locator('#standaloneTaskDepartment').selectOption(department);
      await page.locator('#standaloneTaskCreateBtn').click();
      await page.locator('#standaloneTaskModal').waitFor({state:'hidden'});
      await panel.locator('li').filter({hasText:title}).waitFor();
    }
    assert.equal(await panel.locator('li').count(),2);
    assert.equal(await panel.locator('[data-order-mode]').count(),0);
    assert.equal(await page.evaluate(()=>state.salesTasks.length),0);
    assert.deepEqual(submitted.map(t=>t.department),['التصميم','المونتاج']);
    await panel.locator('[data-order-link]').click();
    await panel.locator('[data-candidates] li').first().waitFor();
    assert.equal(await panel.locator('[data-candidates] li').count(),2);
    await panel.locator('[data-link-action=close]').click();
    assert.equal(links,0);
    await page.setViewportSize({width:390,height:844});
    await panel.locator('[data-order-link]').click();
    const search=panel.locator('input[type=search]');
    await search.fill('بروشور');
    assert.equal(await panel.locator('[data-candidates] li').count(),1);
    await search.fill('00502');
    const candidate=panel.locator('[data-candidates] li');
    assert.match(await candidate.innerText(),/مكتملة/);
    assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+2));
    await candidate.locator('button').click();
    assert.match(await panel.innerText(),/الفرعية المشمولة\s*2/);
    await panel.locator('[data-link-action=back]').click();
    assert.equal(await search.inputValue(),'00502');
    await candidate.locator('button').click();
    await panel.locator('[data-link-action=confirm]').click();
    await panel.locator('li').filter({hasText:existing.taskNo}).waitFor();
    assert.equal(links,1);
    assert.equal(await panel.locator('li').count(),3);
    assert.equal(submitted.length,2);
    await panel.locator('[data-order-link]').click();
    await panel.getByText(/لا توجد مهام متاحة للربط/).waitFor();
    await panel.locator('[data-link-action=close]').click();
    canCreate=false;
    await panel.locator('[data-order-refresh]').click();
    await panel.locator('.sow-draft').waitFor();
    assert.equal(await panel.locator('[data-order-link]').count(),0);
    assert.equal(await panel.locator('[onclick="openSalesTaskModal()"]').count(),0);
    assert.equal(await page.evaluate(()=>openStandaloneTaskModal(getSavedQ().id)),false);
    assert.deepEqual(errors,[]);
  }catch(error){
    console.error({errors,submitted:submitted.length,visible:(await area.innerText()).slice(0,320)});
    throw error;
  }finally{await page.close()}
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND']});
  try{await exercise(browser);console.log('PASS no-task order, undo, multiple sales order tasks, masked task data, billing lock')}
  finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
