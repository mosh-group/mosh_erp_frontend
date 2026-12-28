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
    const errors = [], sent = [], created = [], previews = [], coverageChecks = [];
    let releaseFirstCheck,started;
    const checkStarted=new Promise(resolve=>{started=resolve;});
    page.on('pageerror', e => errors.push(e.message));
    const confirmations=[];
    page.on('dialog', async d => {
      const expected=confirmations.shift();
      if(d.type()!=='confirm'||!expected||!expected.message.test(d.message()))errors.push(d.message());
      if(expected?.accept)await d.accept();else await d.dismiss();
    });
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
    await page.route('**/api/task-customer-correction*', async route => {
      const req = route.request();
      if(req.method()==='GET'){
        const targetCustomerId=new URL(req.url()).searchParams.get('customerId');
        if(targetCustomerId){
          const n=coverageChecks.push(targetCustomerId);
          if(n===1)await new Promise(resolve=>{releaseFirstCheck=resolve;started();});
          return ok(route,{...scope,targetCustomerId,previewKey:n===2?'stale':previews.at(-1).key,
            coverageWarning:n===4?'مخصّصات الأفق ناقصة بمبلغ 20 <USD>':''});
        }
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
    const financial = dialog.locator('input[name=confirmFinancial]');
    const reserved = dialog.locator('input[name=confirmReserved]');
    const reason = dialog.locator('input[name=reason]');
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

    // Cancelling before confirmation leaves both the customer and the money untouched.
    scope.pricingWarning='الباقة مسعّرة وسيبقى السعر كما هو.';
    scope.financialAmounts={price:{USD:'1200.00'}};
    await action.click();
    await choice.selectOption('client');
    assert.match(await dialog.innerText(),/الباقة مسعّرة وسيبقى السعر كما هو/);
    assert.match(await dialog.locator('[data-amount=price]').innerText(),/1,200.00 USD/);
    assert.match(await submit.innerText(),/نعم، انقل الكل/);
    const cancel=dialog.locator('form [data-r34=close]');
    assert.match(await cancel.innerText(),/لا، إلغاء/);
    await cancel.click();
    assert.equal(sent.length,3);
    assert.equal(task.customerId,'client-2');

    // One explicit Yes covers the whole selection, including draft invoices.
    scope.draftCount=2;
    delete scope.financialAmounts;
    await action.click();
    await dialog.locator('[role=alert]').waitFor();
    assert.equal(await submit.count(),0,'never confirm an invoice without its amount');
    await page.keyboard.press('Escape');
    await dialog.waitFor({state:'hidden'});
    scope.financialAmounts={draft:{JOD:'100.015',USD:'800.00'}};
    await action.click();
    await choice.selectOption('client');
    assert.match(await dialog.innerText(),/مسودات الفواتير/);
    const valuesText=await dialog.locator('[data-amount=draft]').innerText();
    assert.match(valuesText,/100.015 JOD/);
    assert.match(valuesText,/800.00 USD/);
    assert.equal(await drafts.count()+await financial.count()+await reason.count(),0);
    assert.ok(await submit.isEnabled());
    await choice.selectOption('');
    assert.ok(await submit.isDisabled());
    assert.ok(!await dialog.locator('[data-financial-transfer]').isVisible());
    await choice.selectOption('client');
    await submit.click();
    await dialog.waitFor({state:'hidden'});
    assert.equal(sent.length,4);
    assert.deepEqual(sent.at(-1).body,{taskId:task.id,customerId:'client',customerName:'عميل اختبار',
      previewKey:previews.at(-1).key,confirmDrafts:true,requestId:sent.at(-1).body.requestId});
    await list.getByText('عميل اختبار',{exact:false}).first().waitFor();

    // A partially paid invoice moves as a whole, without adding the payment to the amount due.
    Object.assign(scope,{draftCount:0,invoiceCount:1,paymentCount:1,fundingCount:0,
      financialAmounts:{posted:{USD:'100.00'},paid:{USD:'40.00'},remaining:{USD:'60.00'}}});
    await action.click();
    await choice.selectOption('client-2');
    const review=dialog.locator('[data-financial-transfer]');
    assert.match(await review.innerText(),/تُلغى الفواتير وسندات القبض/);
    assert.match(await dialog.locator('[data-customer-confirmation]').innerText(),/الباقة كاملة.*عميل ثان/);
    assert.deepEqual(await review.locator('dd bdi').allTextContents(),['100.00 USD','40.00 USD','60.00 USD']);
    assert.equal(await dialog.locator('input[type=checkbox]').count(),0);
    assert.ok(await submit.isEnabled());
    await dialog.locator('form').evaluate(form=>form.requestSubmit());
    assert.equal(sent.length,4,'financial transfer requires an explicit Yes');
    await page.setViewportSize({width:390,height:844});
    assert.ok(await dialog.evaluate(node=>node.scrollWidth<=node.clientWidth+1));
    await cancel.click();
    await page.setViewportSize({width:1440,height:960});
    assert.equal(sent.length,4);
    assert.equal(task.customerId,'client');

    // Funding still requires a fresh coverage check and a separate opt-in for shortages.
    Object.assign(scope,{draftCount:1,invoiceCount:2,paymentCount:3,fundingCount:4,
      financialAmounts:{draft:{USD:'10.00'},posted:{USD:'100.00'},paid:{USD:'40.00'},remaining:{USD:'60.00'},funding:{USD:'15.00'}}});
    await action.click();
    await choice.selectOption('client-2');
    await checkStarted;
    assert.ok(await submit.isDisabled());
    assert.match(await review.locator('[data-amount=funding]').innerText(),/15.00 USD/);
    assert.match(await review.locator('[data-amount=remaining]').innerText(),/60.00 USD/);
    await choice.selectOption('');
    await choice.selectOption('client-2');
    await dialog.locator('[role=alert]').filter({hasText:'تغيّرت المهمة'}).waitFor();
    releaseFirstCheck();
    assert.ok(await submit.isDisabled());
    await choice.selectOption('');
    await choice.selectOption('client-2');
    await dialog.locator('button[type=submit]:enabled').waitFor();
    assert.ok(!await reserved.isVisible());
    assert.equal(await reason.inputValue(),'تصحيح إسناد الباقة إلى العميل');
    await dialog.locator('details.mw08-transfer-reason summary').click();
    await reason.fill('  أ    ');
    assert.ok(await submit.isDisabled());
    await choice.selectOption('');
    await choice.selectOption('client-2');
    await reserved.waitFor();
    assert.match(await dialog.locator('[data-coverage]').innerText(),/الأفق ناقصة بمبلغ 20 <USD>/);
    assert.equal(await reason.inputValue(),'تصحيح إسناد الباقة إلى العميل');
    assert.equal(await financial.count()+await drafts.count(),0);
    await dialog.locator('details.mw08-transfer-reason summary').click();
    await reason.fill('  تصحيح اسم العميل  ');
    assert.ok(await submit.isDisabled());
    await reserved.check();
    assert.equal(sent.length,4);
    await submit.click();
    await dialog.waitFor({state:'hidden'});
    assert.equal(sent.length,5);
    assert.deepEqual(sent.at(-1).body,{taskId:task.id,customerId:'client-2',customerName:'عميل ثانٍ',
      previewKey:previews.at(-1).key,confirmDrafts:true,confirmFinancial:true,confirmReserved:true,reason:'تصحيح اسم العميل',
      requestId:sent.at(-1).body.requestId});
    await list.getByText('عميل ثانٍ',{exact:false}).first().waitFor();

    // Invoice-only corrections skip card checks. Funding with sufficient coverage has no extra consent.
    for(const [customerId,invoiceCount,fundingCount] of [['client',1,0],['client-2',0,1]]){
      const financialAmounts=invoiceCount?{posted:{USD:'45.00'},paid:{USD:'0.00'},remaining:{USD:'45.00'}}:{funding:{USD:'8.90'}};
      Object.assign(scope,{draftCount:0,invoiceCount,paymentCount:0,fundingCount,financialAmounts});
      await action.click();
      await choice.selectOption(customerId);
      assert.equal(await drafts.count()+await financial.count(),0);
      assert.ok(!await reserved.isVisible());
      await submit.click();
      await dialog.waitFor({state:'hidden'});
      const {body}=sent.at(-1);
      assert.equal(body.customerId,customerId);
      assert.equal(body.confirmFinancial,true);
      assert.equal(body.reason,'تصحيح إسناد الباقة إلى العميل');
      assert.equal(Object.hasOwn(body,'confirmReserved'),false);
      await list.getByText(body.customerName,{exact:false}).first().waitFor();
    }
    assert.deepEqual(coverageChecks,Array(5).fill('client-2'));
    // A standalone task must not offer moving a whole package.
    Object.assign(scope,{packageId:null,roots:1,branches:0,fundingCount:0,invoiceCount:1,paymentCount:1,
      financialAmounts:{posted:{USD:'100.00'},paid:{USD:'40.00'},remaining:{USD:'60.00'}}});
    Object.assign(task,{customerPackageId:null,packageItemType:null});
    await page.evaluate(id=>openTaskDetailsFromAll(id),task.id);
    await action.click();
    await choice.selectOption('client');
    assert.match(await dialog.locator('[data-customer-confirmation]').innerText(),/تنقل المهمة.*عميل اختبار/);
    assert.doesNotMatch(await dialog.innerText(),/الباقة كاملة/);
    assert.equal(await reason.inputValue(),'تصحيح إسناد المهمة إلى العميل');
    await cancel.click();
    assert.equal(sent.length,7);
    assert.deepEqual(created,[],'no new customer records');
    assert.deepEqual(writes,[],'no generic task PATCH');
    // Admin edits should warn before changing local state and leave task references intact.
    const batches=[];
    await page.route('**/api/transactions', route=>{
      const {operations}=route.request().postDataJSON();
      batches.push(operations);
      const changes=operations.filter(op=>op.resource==='tasks').map(op=>{
        const row=tasks.find(t=>t.id===op.id);
        Object.assign(row,op.data,{_version:row._version+1});
        return {resource:'tasks',id:op.id,data:row};
      });
      return ok(route,{transactionId:'fixture',changes});
    });
    const priced={...task,id:'393',taskNo:'TASK/00393',department:'التصميم',customerPackageId:null,
      packageItemType:null,pricingStatus:'approved',employeeState:'finished',status:'awaiting_invoice'};
    tasks.push(priced);
    await page.evaluate(id=>openTaskDetailsFromAll(id),priced.id);
    await list.locator('.mw08-editor summary').first().click();
    await list.locator('#taskEditTitle_393').fill('مهمة مصححة');
    assert.ok(await list.locator('#taskEditCustomer_393').evaluate(el=>el.readOnly));
    const save=list.locator('.mw08-save-actions .save-btn');
    confirmations.push({message:/السعر المعتمد/,accept:false});
    await save.click();
    assert.equal(confirmations.length,0);
    assert.equal(batches.length,0);
    assert.equal(await page.evaluate(()=>state.salesTasks.find(t=>t.id==='393').title),priced.title);
    confirmations.push({message:/السعر المعتمد/,accept:true});
    await save.click();
    await page.waitForFunction(()=>!MoshApi.isSaving());
    assert.equal(confirmations.length,0);
    assert.equal(batches.length,1);
    assert.equal(priced.title,'مهمة مصححة');
    assert.equal(priced.pricingStatus,'approved');
    assert.equal(priced.origin,undefined,'display fallback must not overwrite the origin');
    assert.equal(priced.customerId,task.customerId);
    assert.equal(priced.department,'التصميم');
    const published={...task,id:'394',taskNo:'TASK/00394',customerPackageId:null,packageItemType:null,
      status:'in_progress',employeeState:'new',followUp:{stage:'published',spentAmount:'7.00',currency:'EUR'}};
    tasks.push(published);
    await page.evaluate(id=>openTaskDetailsFromAll(id),published.id);
    await list.locator('.mw08-editor summary').first().click();
    assert.ok(await list.locator('#taskEditDepartment_394').isDisabled());
    assert.ok(await list.locator('#taskEditCustomer_394').evaluate(el=>el.readOnly));
    await list.locator('#taskEditTitle_394').fill('تصحيح العنوان بعد النشر');
    confirmations.push({message:/سجل النشر والتمويل/,accept:true});
    await save.click();
    await page.waitForFunction(()=>!MoshApi.isSaving());
    assert.equal(confirmations.length,0);
    assert.equal(batches.length,2);
    assert.equal(published.title,'تصحيح العنوان بعد النشر');
    assert.deepEqual(published.followUp,{stage:'published',spentAmount:'7.00',currency:'EUR'});
    await page.evaluate(id=>{MoshApi.user.canCorrectTaskCustomer=false;openTaskDetailsFromAll(id);},published.id);
    await list.locator('.mw08-editor').first().waitFor({state:'hidden'});
    assert.deepEqual(errors,[]);
    console.log('PASS: Tasks customer correction, permissions, stale requests, retries, draft and financial transfer consent');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
