// Full UI, with synthetic fixtures and no connection to any server or employee account.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { setup, origin } = require('./manager_distribution.cjs');

// Exercise every department's real navigation, including modules with their own dashboard.
const boards = {
  it:'تكنولوجيا المعلومات', admin:'الإدارة', hr:'الموارد البشرية', sales:'المبيعات',
  marketing:'التسويق', social:'النشر', design:'التصميم', photo:'التصوير', editing:'المونتاج',
  promotion:'الترويج', logistics:'اللوجستيات', purchases:'المشتريات', accounting:'المحاسبة',
  platform:'MOSH MEDIA', warehouses:'المستودعات العامة'
};

async function checkAllBoards(browser,errors) {
  const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1480,height:900}});
  page.setDefaultTimeout(7000);
  page.on('pageerror',e=>errors.push(e.message));
  const {writes}=await setup(page,({state,user})=>{
    const row=state.salesTasks.find(t=>t.id==='queue');
    // Access to inventory is independently required for the warehouses sidebar link.
    user.department=state.staffProfiles.find(p=>p.id===user.employeeId).department=boards.logistics;
    state.supportRequests=[{id:'LOG-001',type:'logistics',title:'طلب اختبار',status:'new',department:boards.logistics,createdBy:user.name}];
    state.salesTasks.length=0;
    for(const [id,employeeState,dueDate] of [['review','submitted',''],['late','new','2020-01-01'],['active','working','']]){
      state.salesTasks.push({...row,id,employeeState,dueDate,assigneeId:'D',assignee:'موظف التصميم',assignmentMode:'manager_assigned',workTiming:{totalMs:60000,activeStartedAt:new Date().toISOString()}});
    }
    for (const [key,department] of Object.entries(boards)) {
      user.moduleOverrides[key]=user.moduleOverrides.design;
      state.departmentManagers[department]=user.employeeId;
      const senderDepartment=key==='marketing'?boards.sales:boards.marketing;
      state.salesTasks.push({...row,department,id:key,dueDate:"2020-01-01",title:department,taskNo:key,
        followUp:{senderId:'C',senderName:'موظف الاختبار',senderDepartment,productionDepartment:department,stage:'routed'},
        followUpActions:['return_sender','reroute'],followUpDestinations:[senderDepartment]});
      // Social publishing requires approval, never a department redirect.
      if (key!=='social') state.salesTasks.push({...row,department,id:key+'-social',title:'طلب تنفيذ '+department,
        assigneeId:user.employeeId,assignee:user.name,taskNo:key+'-social',
        socialFlow:{stage:key==='marketing'?'distribution':'production_assignment',keyAccountId:'C',
          keyAccountIds:['C'],senderId:'D',senderDepartment}});
    }
  });
  await page.goto(origin);
  await page.waitForFunction(()=>window.MoshTaskWorkspace08 && !document.getElementById('moshEntry36'));
  for (const key of Object.keys(boards)) {
    await page.locator('#appSidebar [href="?section='+key+'"]:visible').first().click();
    const app=page.locator('#'+key+'App');
    await app.waitFor();
    const panel=app.locator('[data-department-work="'+key+'"]:visible');
    const row=panel.locator('[data-work-id="'+key+'"]');
    await row.locator('[data-work-assign]:visible').waitFor();
    const board=app.locator('.db9:visible');
    await board.locator('.db9-heading:visible + [data-department-work]').waitFor();
    await board.locator('.db9-follow:visible').waitFor();
    await board.locator('.r38-db9-insights:visible').waitFor();
    assert.equal(await board.locator('.db9-follow select[data-field=employee]').count(),1,key);
    assert.equal(await panel.locator('[data-work-kind=assign] .dw-row').count(),key==='social'?1:2,key);
    if(key!=='social')await panel.locator('[data-work-id="'+key+'-social"] .dw-actions button.primary:visible').waitFor();
    if(['logistics','purchases','warehouses'].includes(key)){
      const tools=board.locator('.o18-home:visible');
      const checkTools=async()=>{
        await tools.waitFor();
        assert.equal(await app.locator('.o18-home').count(),1,key);
        if(key==='logistics')await tools.getByText('طلب اختبار',{exact:false}).first().waitFor();
      };
      await checkTools();
      const original=await board.elementHandle();
      await board.locator('[data-action=refresh]').click();
      await page.waitForFunction(el=>!el.isConnected,original);
      await checkTools();
      if(key==='logistics'){
        await tools.getByRole('button',{name:'جدول التنفيذ',exact:true}).click();
        await app.locator('#o18Page_logistics:visible').waitFor();
        await app.locator('[data-mode=distribution]:visible').first().click();
        await checkTools();
      }
    }
    if(key!=='design')continue;
    await panel.locator('[data-work-kind=working] [data-work-id=active]').waitFor();
    assert.deepEqual(await panel.locator('[data-work-kind]').evaluateAll(nodes=>nodes.map(n=>n.dataset.workKind)),['assign','review','late','working']);
    await panel.locator('[data-work-id=review] [onclick*="approve"]:visible').first().waitFor();
    await app.locator('.db9-follow select[data-field=filter]').evaluate(el=>{el.value='nodate';el.dispatchEvent(new Event('change',{bubbles:true}));});
    await row.locator('select').selectOption('D');
    await row.locator('[data-work-assign]').click();
    await panel.locator('[data-work-kind=assign] [data-work-id=design]').waitFor({state:'detached'});
    await page.waitForFunction(()=>state.salesTasks.find(t=>t.id==='design').assigneeId==='D');
    assert.equal(await panel.locator('[data-work-kind=assign] [data-work-id=design]').count(),0);
    assert.equal(writes.length,1);
  }
  await page.close();
}
(async()=>{let b=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true});try{const errors=[];await checkAllBoards(b,errors);assert.deepEqual(errors,[]);console.log('PASS: manager work on 15 dashboards and inline assignment')}finally{await b.close()}})()
