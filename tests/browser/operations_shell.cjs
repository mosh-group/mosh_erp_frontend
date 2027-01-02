// Exercise the real shell entry points, independently of the form fixtures.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {setup,origin}=require('./manager_distribution.cjs');

(async()=>{
  const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true});
  try{
    const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1460,height:950}});
    page.setDefaultTimeout(6000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await setup(page,boot=>{
      Object.assign(boot.user,{isRoot:true,roleId:'app_programmer',taskScope:'all',canOpenTasksSection:true});
      boot.operationsRequests={enabled:true,worker:false,configure:true};
      for(const area of ['purchases','logistics','admin'])boot.user.moduleOverrides[area]=boot.user.moduleOverrides.design;
      for(const dept of ['المشتريات','الخدمات الإدارية','اللوجستيات'])boot.state.departmentManagers[dept]='M';
    });
    const data={userId:'fixture-manager',today:'2027-01-01',manager:{purchase:true,logistics:true},
      member:{purchase:true,logistics:true},owners:{purchase:[],logistics:[]},canPurchase:true,canConfigure:true,
      approvals:[{id:'review',title:'تغطية',requestNo:'REQ-123',stage:'بانتظار الموافقة'}],items:[]};
    const task={id:'forwarded',title:'اختبار',department:'التصميم',assigneeId:'M',status:'in_progress',taskNo:'TASK/00392',_version:1};
    await page.route('**/api/tasks?*',route=>route.fulfill({json:{success:true,data:[task],meta:{total:1,lastPage:1,customers:[]}}}));
    await page.route('**/api/r34/approvals*',route=>route.fulfill({json:{success:true,data:{pendingCount:1,damage:[],hr:[]}}}));
    await page.route('**/api/operations/**',route=>{
      const id=new URL(route.request().url()).searchParams.get('taskId');
      return route.fulfill({json:{success:true,data:{...data,task:id===task.id?task:null}}});
    });
    await page.goto(origin);
    await page.waitForFunction(()=>window.MoshTaskWorkspace08&&!document.getElementById('moshEntry36'));
    await page.locator('#opsHomeRequests [data-or="mine"]').waitFor();
    const dialog=page.locator('#operationsRequestDialog');
    await page.locator('#opsMyRequests').click();
    await dialog.locator('[data-or="tab"]').first().waitFor();
    await page.keyboard.press('Escape');
    await page.evaluate(()=>MoshGovernance34.openInbox('pending'));
    await page.locator('#r34Inbox [data-or="finance"][data-or-id="review"]').waitFor();
    assert.equal(await page.locator('#r34ApprovalsTop').getAttribute('data-count'),'1');
    await page.keyboard.press('Escape');
    for(const type of ['logistics','purchase']){
      await page.locator('#o18QuickNew [data-value="'+type+'"]').click();
      await dialog.locator('form [name=details]').waitFor();
      if(type==='logistics'){
        const route=await page.locator('a[href="?section=logistics"] .nav-icon path').first().getAttribute('d');
        assert.ok(route);
        assert.equal(await page.locator('#o18QuickNew [data-value=logistics] path').first().getAttribute('d'),route);
        assert.equal(await dialog.locator('#or-dialog-title path').getAttribute('d'),route);
      }
      assert.ok((await dialog.innerText()).includes(type==='purchase'?'طلب شراء':'طلب لوجستي'));
      await page.keyboard.press('Escape');
    }
    for(const area of ['logistics','purchases']){
      await page.evaluate(area=>goApp(area),area);
      const dashboard=page.locator('#'+area+'App .db9 [data-operations-board]:visible');
      await dashboard.locator('[data-or="direct"]').waitFor();
      assert.equal(await dashboard.locator('.or-column').count(),area==='logistics'?2:3);
      await page.evaluate(area=>MoshOps18.open(area,'requests'),area);
      const section=page.locator('#o18Page_'+area);
      await section.locator('[data-or="direct"]').waitFor();
      assert.equal(await section.locator('.or-column').count(),area==='logistics'?2:3);
      await section.locator('.ops-previous > summary').click();
      await section.locator('.ops-previous[open] #o18Search').waitFor({state:'attached'});
    }
    await page.evaluate(()=>goApp('admin'));
    await page.locator('#r24ToolsMenu #opsAuthoritySettings').waitFor({state:'attached'});
    await page.evaluate(()=>goApp('tasks'));
    await page.waitForFunction(()=>document.querySelector('#tasksApp.active')&&!window.MoshPages?.pending('tasks'));
    await page.evaluate(()=>window.openTaskDetailsFromAll('forwarded'));
    await page.locator('.mw08-header [data-task-needs-create]').click();
    await dialog.locator('[data-or=choose]').first().waitFor();
    assert.equal(await dialog.locator('[data-or=choose]').count(),3);
    assert.ok((await dialog.innerText()).includes(task.taskNo));
    assert.deepEqual(errors,[]);
    console.log('Operations shell entry points passed');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
