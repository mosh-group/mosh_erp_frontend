// Exercise the actual manager settings and notifications poll with an offline API.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {origin,setup} = require('./manager_distribution.cjs');
const design = 'التصميم', editing = 'المونتاج';

async function scenario(browser,role) {
  const page = await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1440,height:960}});
  const errors = [], changes = [], writes = [];
  const admin = role === 'admin', root = admin || role === 'other-root';
  let enabled = role === 'running' ? true : undefined, reads = 0, conflict = false;
  const departments = [{department:design,enabled:false},{department:editing,enabled:true}];
  const employees = [
    {department:design,id:'D',name:'موظف <تصميم>',employeeNo:'EMP-1',policy:'default'},
    {department:design,id:'M',name:'مدير التصميم',employeeNo:'EMP-2',policy:'default'},
    {department:editing,id:'A',name:'موظف المونتاج',employeeNo:'EMP-3',policy:'allow'}
  ];
  try {
    page.setDefaultTimeout(7500);
    page.on('pageerror',err=>errors.push(err.message));
    await page.addInitScript(()=>Object.defineProperty(navigator,'onLine',{get:()=>true}));
    await setup(page,boot=>{
      if (root) Object.assign(boot.user,{id:'admin',isRoot:true,employeeId:'',roleId:'app_programmer',
        username:admin ? 'mosh_admin' : 'different'});
      else {
        const now = Date.now();
        Object.assign(boot.user,{username:role==='employee' ? 'mosh_admin' : 'worker',employeeId:'D',
          name:'موظف التصميم',roleId:'role_employee',taskScope:'mine'});
        boot.state.workEvidence['id:D'] = {id:'id:D',employeeId:'D',name:boot.user.name,mode:'active',
          startedAt:now-60000,updatedAt:now-60000,directWork:role==='running',directWorkAt:role==='running'?now-5000:0,_version:1};
        boot.state.salesTasks = [];
      }
      boot.directWorkEnabled = enabled;
      boot.departmentManagerCoverage = {workDelegation:{admin:root,departments:[],stamp:'stamp'},effective:boot.state.departmentManagers};
    });
    await page.route('**/api/r19/notifications*',route=>
      route.fulfill({json:{success:true,data:{items:[],directWorkEnabled:enabled,workDelegationStamp:'stamp'}}}));
    await page.route('**/api/direct-work-settings',route=>{
      const req=route.request();
      if (req.method()==='POST') {
        const body=req.postDataJSON();
        writes.push(body);
        if (conflict) return route.fulfill({status:409,json:{success:false,message:'تغيّر الإعداد. حدّث القائمة.'}});
        if (body.employeeId) employees.find(row=>row.id===body.employeeId).policy=body.policy;
        else departments.find(row=>row.department===body.department).enabled=body.enabled;
      } else reads++;
      return route.fulfill({json:{success:true,data:{departments,employees:reads>1?employees:undefined,directWorkEnabled:false}}});
    });
    await page.goto(origin);
    await page.waitForFunction(()=>window.MoshDirectWorkSettings && window.MoshAlerts19 && window.MoshWorkdesk50
      && !document.getElementById('moshEntry36'));
    assert.equal(await page.evaluate(()=>MoshDirectWorkSettings.allowed()),admin);
    const entry = page.locator('#hrApp [data-direct-work-settings]');
    const shortcut = page.locator('#topPreferences #wdgShortcut + #directWorkShortcut');
    assert.equal(await shortcut.evaluate(b=>b.hidden),!admin);
    if (root) {
      await page.locator('#appSidebar [href="?section=hr"]').click();
      await page.waitForFunction(()=>window.MoshHR13 && document.querySelector('#hrApp.active'));
      await page.evaluate(()=>MoshHR13.go('employees','managers'));
      await page.locator('#hrApp [data-work-delegations-admin]').waitFor();
    }
    if (admin) {
      await entry.click();
      const dialog=page.locator('#directWorkSettingsDialog[open]');
      const toggle=name=>dialog.getByRole('switch',{name});
      await toggle(design).waitFor();
      assert.equal(await toggle(design).getAttribute('aria-checked'),'false');
      assert.equal(await toggle(editing).getAttribute('aria-checked'),'true');
      await toggle(design).click();
      await dialog.locator('[data-dws-index="0"][aria-checked="true"]').waitFor();
      assert.equal(await toggle(editing).getAttribute('aria-checked'),'true');
      await toggle(editing).click();
      await dialog.locator('[data-dws-index="1"][aria-checked="false"]').waitFor();
      assert.equal(await toggle(design).getAttribute('aria-checked'),'true');
      assert.equal(await page.evaluate(()=>MoshApi.directWorkEnabled),false,'admin is not in the edited department');
      for (const [i,department] of [design,editing].entries()) {
        const {requestId,...body} = writes[i];
        assert.ok(requestId.length>=8);
        assert.deepEqual(body,{department,enabled:i===0,expectedEnabled:i!==0});
      }
      assert.notEqual(writes[0].requestId,writes[1].requestId);
      conflict=true;
      departments[0].enabled=false;
      await toggle(design).click();
      await dialog.locator('[role="alert"]').waitFor();
      await dialog.locator('[data-r34="reload"]').click();
      await dialog.locator('[data-dws-index="0"][aria-checked="false"]').waitFor();
      assert.equal(reads,2);
      assert.equal(writes.length,3);
      await page.setViewportSize({width:390,height:760});
      conflict=false;
      const group = dialog.locator('[data-dws-people="0"]');
      const worker = group.locator('label').filter({hasText:'EMP-1'}).locator('select');
      await group.locator('summary').click();
      assert.ok((await group.innerText()).includes('موظف <تصميم>'));
      assert.equal(await worker.inputValue(),'default');
      await worker.selectOption('allow');
      await group.locator('select[data-policy="allow"]').waitFor();
      assert.ok(await worker.isVisible());
      assert.equal(await toggle(design).getAttribute('aria-checked'),'false');
      assert.equal(await group.locator('label').filter({hasText:'EMP-2'}).locator('select').inputValue(),'default');
      await toggle(design).click();
      await dialog.locator('[data-dws-index="0"][aria-checked="true"]').waitFor();
      assert.equal(await worker.inputValue(),'allow');
      await worker.selectOption('deny');
      await group.locator('select[data-policy="deny"]').waitFor();
      await worker.selectOption('default');
      await group.locator('label').filter({hasText:'EMP-1'}).locator('select[data-policy="default"]').waitFor();
      for(const [index,policy,expectedPolicy,expectedEnabled] of [[3,'allow','default',false],[5,'deny','allow',true],[6,'default','deny',true]]){
        const {requestId,...body}=writes[index];
        assert.ok(requestId.length>=8);
        assert.deepEqual(body,{department:design, employeeId:'D', expectedEnabled,policy,expectedPolicy});
      }
      assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth && el.getBoundingClientRect().width<=innerWidth));
      await dialog.locator('[data-r19-close]').click();
      await page.setViewportSize({width:390,height:844});
      await page.locator('#topMoreBtn').click();
      await shortcut.click();
      await dialog.locator('[data-dws-people]').first().waitFor();
      assert.equal(await page.locator('#topAccount').isVisible(),false);
      assert.equal(writes.length,7,'opening from More is read-only');
      await dialog.locator('[data-r19-close]').click();
    } else {
      assert.equal(await entry.count(),0);
      assert.equal(reads,0);
      assert.equal(writes.length,0);
      if (!root) {
        const running = role==='running';
        const start = page.locator('#wdTodayActions [data-wd50-day="direct_start"]');
        const end = page.locator('#wdTodayActions [data-wd50-day="direct_end"]');
        await page.locator('#wd50Status[data-kind="'+(running?'direct':'ready')+'"]').waitFor();
        assert.equal(await page.evaluate(()=>MoshApi.directWorkEnabled),running);
        await page.evaluate(()=>{
          window.directChanges=[];
          document.addEventListener('mosh:direct-work-setting',e=>directChanges.push(e.detail.directWorkEnabled));
        });
        if (!running) {
          assert.equal(await start.evaluate(el=>el.hidden),true,'old API must not expose direct starts');
          enabled=true;
          await page.evaluate(()=>MoshAlerts19.refresh(true));
          await page.locator('#wdTodayChange').click();
          await start.waitFor();
          await page.evaluate(()=>MoshAlerts19.refresh(true));
          // Show the existing five-minute reminder while the setting changes.
          await page.evaluate(async()=>{
            const original=MoshWorkdesk50.reminderContext;
            const start=Date.now()-360000;
            MoshWorkdesk50.reminderContext=()=>{
              const context=original(),end=context.now;
              return {...context,online:true,clockConfirmed:true,verifiedAt:end,
                snapshot:{employeeId:context.employeeId,date:context.date,live:true,asOf:end,complete:true},
                account:{windows:[{start,end}],segments:[{kind:'waste',start,end}],complete:true,live:true}};
            };
            await MoshActivityReminder51.tick();
          });
          await page.locator('#wd51DirectStart').waitFor();
          changes.push(true);
        }
        enabled=false;
        await page.evaluate(()=>MoshAlerts19.refresh(true));
        changes.push(false);
        assert.equal(await start.evaluate(el=>el.hidden),true);
        assert.deepEqual(await page.evaluate(()=>directChanges),changes);
        if (running) assert.ok(await end.isVisible(),'existing work can still finish after disabling');
        else {
          assert.ok(await page.locator('#wd51Reminder').isVisible());
          assert.equal(await page.locator('#wd51DirectStart').isVisible(),false);
          assert.equal(await page.evaluate(()=>MoshActivityReminder51.choose('direct_start')),false);
        }
      }
    }
    assert.deepEqual(errors,[]);
  } finally { await page.close(); }
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    for(const role of ['admin','other-root','employee','running'])await scenario(browser,role);
    console.log('PASS direct work department defaults, employee exceptions, stale updates, live changes and ongoing sessions');
  } finally { await browser.close(); }
})();
