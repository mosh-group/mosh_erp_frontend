// Exercise the real Tasks workspace, customer selection and correction dialog offline.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup,origin} = require('./manager_distribution.cjs');

(async () => {
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    const page = await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1440,height:960}});
    page.setDefaultTimeout(15000);
    const errors = [], sent = [], created = [], previews = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', async d => {errors.push(d.message());await d.dismiss();});
    let customers;
    const {tasks,writes} = await setup(page, ({state,user}) => {
      Object.assign(user,{username:'mosh_admin',isRoot:true,roleId:'app_programmer',taskScope:'all',
        canOpenTasksSection:true,canTrackCompanyTasks:false,canCorrectTaskCustomer:true,
        customerPackagePermissions:{view:true}});
      customers = state.customers;
      customers.push({id:'client-2',name:'عميل ثانٍ',_version:1},
        {id:'inactive',name:'عميل مؤرشف',active:false,_version:1});
      const task = {...state.salesTasks[1],id:'392',taskNo:'TASK/00392',title:'ريل صيفي',department:'التسويق',
        customerPackageId:'01JHWDVY5XZY6RFPJAK9CRW3EF',packageItemType:'reel',dueDate:'2027-01-01'};
      state.salesTasks.splice(0,state.salesTasks.length,task);
    });
    const [task] = tasks;
    const scope = {taskId:task.id,packageId:task.customerPackageId,roots:5,branches:2,draftCount:0};
    const ok = (route,data) => route.fulfill({json:{success:true,data}});
    await page.route('**/api/tasks?*', route => route.fulfill({json:{success:true,data:tasks,
      meta:{total:1,lastPage:1,customers:[]}}}));
    await page.route('**/api/customers', route => {
      if(route.request().method()!=='POST')return route.fallback();
      created.push(route.request().postDataJSON());
      return route.fulfill({status:405,body:'{}'});
    });
    await page.route('**/api/task-customer-correction*', route => {
      const req = route.request();
      if(req.method()==='GET'){
        const key = String(previews.length+1).padStart(64,'0');
        previews.push({id:new URL(req.url()).searchParams.get('taskId'),key});
        return ok(route,{...scope,version:task._version,customer:task.customer,customerId:task.customerId,
          packageNumber:'PKG-000042',packageName:'باقة صيفية',previewKey:key});
      }
      const body = req.postDataJSON();
      sent.push({body,method:req.method()});
      if(sent.length===1)return route.fulfill({status:409,json:{success:false,message:'تغيّرت الباقة، أعد فتحها.'}});
      if(sent.length===2)return route.fulfill({status:503,json:{success:false,message:'تعذّر تأكيد التغيير.'}});
      const target = customers.find(c=>c.id===body.customerId);
      Object.assign(task,{customerId:target.id,customer:target.name,_version:task._version+1});
      return ok(route,{...scope,customerId:task.customerId,customer:task.customer});
    });

    await page.goto(origin);
    await page.waitForFunction(()=>window.MoshTaskWorkspace08 && !document.getElementById('moshEntry36'));
    await page.evaluate(()=>goApp('tasks'));
    const list = page.locator('#allTasksContainer');
    const action = list.locator('[data-correct-task-customer]');
    const dialog = page.locator('#taskCustomerCorrectionDialog[open]');
    const choice = dialog.locator('select[name=customerId]');
    const submit = dialog.locator('button[type=submit]');
    const drafts = dialog.locator('input[name=confirmDrafts]');
    await list.locator('.mt54-task-name').first().click();
    await action.waitFor();
    // A viewer without the grant or outside the Tasks detail must not have the action.
    const denied = await page.evaluate(()=>{
      const actor=MoshApi.user, box=document.querySelector('#allTasksContainer');
      const visible=()=>{
        MoshTaskWorkspace08.decorate();
        return !!box.querySelector('[data-correct-task-customer]')?.getClientRects().length;
      };
      return [[actor,'canCorrectTaskCustomer',false],[actor,'canOpenTasksSection',false],
        [box.dataset,'taskPageView','opening']].map(([obj,key,value])=>{
          const old=obj[key];obj[key]=value;
          const shown=visible();obj[key]=old;visible();
          return shown;
        });
    });
    assert.deepEqual(denied,[false,false,false]);
    assert.equal(previews.length,0);
    await action.click();
    await choice.waitFor({state:'attached'});
    assert.equal(previews[0].id,task.id);
    const summary = await dialog.innerText();
    assert.match(summary,/PKG-000042/);
    assert.match(summary,/عميل اختبار/);
    assert.match(summary,/المهام الرئيسية\s+[5٥]/);
    assert.match(summary,/المهام الفرعية\s+[2٢]/);
    assert.ok(await submit.isDisabled());
    assert.equal(await drafts.count(),0);
    assert.equal(await dialog.locator('[data-create-customer]').count(),0);
    assert.doesNotMatch(summary,/إضافة عميل/);
    const values = await choice.locator('option:enabled').evaluateAll(nodes=>nodes.map(n=>n.value).filter(Boolean));
    assert.deepEqual(values,['client-2']);
    await choice.selectOption('client-2');
    assert.match(await dialog.locator('[data-customer-confirmation]').innerText(),/عميل ثان/);
    await dialog.locator('[data-r34=close]').click();
    assert.equal(sent.length,0,'closing the preview must never move work');
    await action.click();
    await choice.selectOption('client-2');
    await page.evaluate(()=>MoshApi.user.canCorrectTaskCustomer=false);
    await submit.click();
    await dialog.locator('[role=alert]').waitFor();
    assert.equal(sent.length,0,'revoked access while preview was open');
    await page.evaluate(()=>MoshApi.user.canCorrectTaskCustomer=true);
    await dialog.locator('[data-r34=close]').click();
    await action.click();
    await choice.selectOption('client-2');
    await submit.click();
    await dialog.locator('[role=alert]').filter({hasText:'أعد فتحها'}).waitFor();
    assert.ok(await submit.isDisabled());
    assert.equal(task.customerId,'client');
    assert.equal(sent.length,1);
    assert.equal(sent[0].method,'POST');
    assert.ok(sent[0].body.requestId);
    assert.deepEqual(sent[0].body,{taskId:task.id,customerId:'client-2',customerName:'عميل ثانٍ',
      previewKey:previews.at(-1).key,requestId:sent[0].body.requestId});
    await dialog.locator('[data-r34=close]').click();

    // A stale preview must be reopened and explicitly reconfirmed.
    await action.click();
    await choice.selectOption('client-2');
    assert.equal(sent.length,1);
    await submit.click();
    await dialog.locator('[role=alert]').waitFor();
    assert.equal(sent.length,2);
    assert.equal(task.customerId,'client');
    assert.ok(await choice.isDisabled());
    await submit.click();
    await dialog.waitFor({state:'hidden'});
    assert.equal(sent.length,3);
    assert.deepEqual(sent[2],sent[1],'retry must reuse the same request ID and confirmed destination');
    assert.equal(sent[1].method,'POST');
    assert.notEqual(sent[1].body.requestId,sent[0].body.requestId);
    assert.deepEqual(sent[1].body,{taskId:task.id,customerId:'client-2',customerName:'عميل ثانٍ',
      previewKey:previews.at(-1).key,requestId:sent[1].body.requestId});
    await page.waitForFunction(()=>state.salesTasks.some(t=>t.id==='392'&&t.customer==='عميل ثانٍ'));
    await list.getByText('عميل ثانٍ',{exact:false}).first().waitFor();
    assert.deepEqual(await page.evaluate(()=>{
      const t=state.salesTasks.find(t=>t.id==='392');
      return [t.customerId,t.customerPackageId,t.department,t.workChat[0].text,MoshApi.taskMatchesBaseline(t)];
    }),['client-2',scope.packageId,'التسويق','محادثة محفوظة',true]);

    // Confirm draft transfers separately for the selected customer.
    scope.draftCount=2;
    await action.click();
    await drafts.waitFor();
    assert.match(await dialog.innerText(),/مسودات الفواتير\s*\([2٢]\)/);
    assert.ok(await drafts.isDisabled());
    await choice.selectOption('client');
    assert.ok(await submit.isDisabled());
    await dialog.locator('form').evaluate(form=>form.requestSubmit());
    assert.equal(sent.length,3);
    await drafts.check();
    assert.ok(await submit.isEnabled());
    await choice.selectOption('');
    await choice.selectOption('client');
    assert.ok(!await drafts.isChecked());
    assert.ok(await submit.isDisabled());
    await drafts.check();
    await submit.click();
    await dialog.waitFor({state:'hidden'});
    assert.equal(sent.length,4);
    assert.deepEqual(sent.at(-1).body,{taskId:task.id,customerId:'client',customerName:'عميل اختبار',
      previewKey:previews.at(-1).key,confirmDrafts:true,requestId:sent.at(-1).body.requestId});
    assert.deepEqual(created,[],'no new customer records');
    assert.deepEqual(writes,[],'no generic task PATCH');
    assert.deepEqual(errors,[]);
    console.log('PASS: Tasks customer correction, grants, package preview, cancel, stale request, existing customer, retry, refresh and draft transfer consent');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
