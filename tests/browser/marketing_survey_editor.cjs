// Real shell, real editor and public page, with synthetic users and offline endpoints only.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup, origin} = require('./manager_distribution.cjs');

const base = '/api/marketing/surveys';
const token = '7a'.repeat(32);
const alias = 'دار الورد';
const privateNote = 'ملاحظة خاصة بالفريق';
const guestAnswer = 'التوصيل حتى الثامنة';
const reason = 'تعديل أوقات التوصيل';
const errors = [];

function prepare({state, user, roles}) {
  const access = {view:true, running:true, details:true, status:true};
  Object.assign(user, {employeeId:'C', name:'موظف التسويق', roleId:'role_employee', department:'التسويق',
    taskScope:'mine', marketingTasksOnly:false, canReceiveSocialTasks:true, canExecuteMarketingAssignment:true,
    marketingEmployeePermissions:access, moduleOverrides:{marketing:{...access}}});
  roles.push({id:user.roleId, scope:'department_limited', taskScope:'mine', scopeActions:access});
  state.departmentManagers['التسويق']='M';
  state.customers=[];
  state.salesTasks.splice(0);
}

async function fixture(page) {
  await setup(page,prepare);
  const client = {id:'client', name:'شركة ورد للاختبار', _version:1, marketingProfile:{discoveryQuestions:[
    {id:'product', question:'ما المنتج؟', group:'النشاط', answer:'باقة ورد'},
    {id:'delivery', question:'متى يتم التوصيل؟', group:'النشاط', answer:''},
    {id:'service', question:'ما خدماتكم؟', group:'النشاط', answer:''}
  ]}};
  const state = {locked:false, pending:false, canManage:false, canDecide:false};
  const link = {status:'none'};
  const writes = [];
  const status = () => ({...state, _version:client._version});
  await page.route(url=>url.pathname.startsWith(base), async route=>{
    const req = route.request(), url = new URL(req.url()), path = url.pathname.slice(base.length);
    const ok = data => route.fulfill({json:{success:true, data}});
    const fail = () => {
      errors.push(req.method()+' '+url.pathname);
      return route.fulfill({status:409,json:{success:false,message:'تعارض في الاختبار'}});
    };
    if (req.method()==='GET') {
      if (path==='/assigned'&&!url.searchParams.has('customerId')) return ok({customers:[
        {id:'another',name:'شركة زيتون'}, {id:client.id,name:client.name}
      ]});
      if (url.searchParams.get('customerId')!==client.id) return fail();
      if (path==='/assigned') return ok(client);
      if (path==='/lock') return ok(status());
      if (path==='/status') return ok(link);
      return fail();
    }
    const body=req.postDataJSON();
    writes.push({path,body});
    if (req.method()!=='POST'||body.customerId!==client.id||body._version!==client._version) return fail();
    if (path==='/draft'&&!state.locked&&body.requestId) {
      const {discoveryQuestions,surveyName,surveyBranches}=body;
      client.marketingProfile={discoveryQuestions,surveyName,surveyBranches};
      client._version++;
      return ok(client);
    }
    if (path===''&&!state.locked) {
      Object.assign(link,{status:'active',expiresAt:'2030-01-10T09:00:00Z'});
      return ok({...link,token});
    }
    if (path==='/lock'&&body.action==='request'&&state.locked&&!state.pending) {
      Object.assign(state,{pending:true,reason:body.reason,requestedBy:'موظف التسويق'});
      client._version++;
      return ok(status());
    }
    if (path==='/lock'&&body.action==='complete'&&!state.locked) {
      Object.assign(state,{locked:true,completedBy:'موظف التسويق'});
      client._version++;
      return ok(status());
    }
    return fail();
  });
  return {client,state,link,writes};
}

async function submitAsCustomer(page,href,fixture) {
  const guest = await page.context().newPage();
  guest.setDefaultTimeout(6000);
  guest.on('pageerror', error=>errors.push(error.message));
  const {client,state,link}=fixture;
  const calls=[];
  await guest.route('**/api/public/marketing-survey**', async route=>{
    const req=route.request(), body=req.postDataJSON();
    calls.push(body);
    const ok=data=>route.fulfill({json:{success:true,data}});
    const rows=client.marketingProfile.discoveryQuestions;
    if (req.url().endsWith('/submit')) {
      rows.find(q=>q.id==='delivery').answer=body.answers[0].answer;
      Object.assign(link,{status:'submitted'});
      Object.assign(state,{locked:true,completedAt:'2026-01-10T09:00:00Z',completedBy:'العميل عبر الاستبيان'});
      client._version++;
      return ok({submitted:true});
    }
    return ok({customerName:client.marketingProfile.surveyName,questions:rows.filter(q=>!q.answer)
      .map(({id,question,group,required})=>({id,question:question.replaceAll('{اسم العميل}',alias),group,required}))});
  });
  await guest.goto(href);
  await guest.locator('textarea').first().fill(guestAnswer);
  assert(!guest.url().includes(token));
  await guest.locator('.msv-toggle').click();
  await guest.getByText('إرسال الإجابات',{exact:true}).click();
  await guest.getByText('شكراً لوقتكم').waitFor();
  assert.deepEqual(calls,[{token},{token,answers:[{id:'delivery',answer:guestAnswer}]}]);
  await guest.close();
}

async function check(browser,width) {
  const mobile=width<700;
  const context=await browser.newContext({offline:true,serviceWorkers:'block',viewport:{width,height:940},
    isMobile:mobile,hasTouch:mobile});
  const page=await context.newPage();
  page.setDefaultTimeout(7000);
  page.on('pageerror',error=>errors.push(error.message));
  page.on('dialog',async d=>{
    if (d.type()==='confirm'&&d.message().includes('إقفاله')) return d.accept();
    errors.push(d.message()); await d.dismiss();
  });
  const fixtureData=await fixture(page);
  const {client,state,writes}=fixtureData;
  await page.goto(origin);
  await page.waitForFunction(()=>window.MoshTaskInbox49&&!document.getElementById('moshEntry36'));
  if (mobile) await page.locator('.mv-mobile-nav').click();
  await page.locator('#appSidebar [href="?section=marketing"]').click();
  const launch=page.locator('#marketingApp.active [data-client-surveys]:visible').first();
  await launch.waitFor();
  assert.equal(await page.evaluate(()=>MoshMarketingClientUI.canEdit()),false);
  assert.equal(await page.evaluate(()=>MoshApi.user.moduleOverrides?.marketing?.edit),undefined);
  await launch.click();
  const directory=page.locator('dialog[aria-label="استبيانات العملاء"]');
  await directory.locator('[data-mqe=open]').first().waitFor();
  await directory.locator('input[type=search]').fill('ورد');
  assert.equal(await directory.locator('[data-mqe=open]').count(),1);
  await directory.locator('[data-mqe=open]').click();
  const editor=page.locator('dialog.mqe-wide[open]');
  const action=name=>editor.locator('[data-mqe="'+name+'"]').first();
  const item=id=>editor.locator('[data-qid="'+id+'"]');
  const fit=dialog=>dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1&&d.getBoundingClientRect().width<=innerWidth+1);
  await action('preview').waitFor();
  assert(await fit(editor));
  assert.equal(await action('history').count(),0);
  await editor.locator('[data-alias]').fill(alias);
  const delivery=item('delivery');
  await delivery.locator('[data-question]').fill('متى توصل {اسم العميل} الطلبات؟');
  await delivery.locator('[data-required]').check();
  await delivery.locator('summary').click();
  await delivery.locator('[data-note]').fill(privateNote);
  await editor.locator('.mqe-more summary').click();
  await action('complete').click();
  await editor.getByText(/أكمل الأسئلة الإجبارية/).waitFor();
  const from=delivery.locator('[data-mqe=move]'), to=item('product').locator('[data-mqe=move]');
  await item('product').evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
  if (!mobile) {
    await from.dragTo(to);
  } else {
    const cdp=await context.newCDPSession(page);
    const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
    const center=async handle=>{
      const {x,y,width,height}=await handle.boundingBox();
      return {x:Math.round(x+width/2),y:Math.round(y+height/2)};
    };
    const start=await center(from);
    await touch('touchStart',start);
    await touch('touchMove',{x:start.x,y:start.y-16});
    await touch('touchMove',await center(to));
    await touch('touchEnd');
    await cdp.detach();
  }
  assert.deepEqual(await editor.locator('[data-qid]').evaluateAll(nodes=>nodes.map(n=>n.dataset.qid)),
    ['delivery','product','service']);
  await from.press('Alt+ArrowDown');
  assert.equal(await editor.locator('[data-qid]').first().getAttribute('data-qid'),'product');
  await from.press('Alt+ArrowUp');
  assert.equal(await editor.locator('[data-qid]').first().getAttribute('data-qid'),'delivery');
  await action('filter').click();
  assert.equal(await editor.locator('[data-qid]').count(),2);
  assert.equal(await action('move').count(),0);
  await action('filter').click();
  await action('preview').click();
  const preview=page.locator('dialog.msv-preview[open]');
  await preview.waitFor();
  assert(await fit(preview));
  assert.equal(await preview.locator('textarea').count(),2);
  assert.match(await preview.innerText(),/متى توصل دار الورد الطلبات/);
  assert(!(await preview.innerText()).includes(privateNote));
  assert(!(await preview.innerText()).includes('باقة ورد'));
  assert.equal(writes.length,0);
  await page.evaluate(blocked=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{
    if(blocked)throw Error('clipboard unavailable');
    window.testCopiedLink=text;
  }}}),mobile);
  await preview.locator('.msv-bar [data-mqe=issue]').click();
  const copy=page.locator('dialog[open]').filter({has:page.locator('[data-mqe=copy]')});
  let href;
  if(mobile){
    href=await copy.locator('textarea').inputValue();
    await copy.locator('[data-mqe=close]').click();
  }else{
    await preview.getByText('تم نسخ الرابط',{exact:true}).waitFor();
    href=await page.evaluate(()=>window.testCopiedLink);
    await preview.locator('.msv-close').click();
    // Copying a second time in the same editor must not invalidate the first invitation.
    await action('preview').click();
    await preview.locator('[data-mqe=issue]').click();
    await preview.getByText('تم نسخ الرابط',{exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>window.testCopiedLink),href);
    await preview.locator('.msv-close').click();
  }
  assert.equal(href,origin+'/pages/marketing-survey.html#'+token);
  assert.deepEqual(writes.map(w=>w.path),['/draft','']);
  assert.deepEqual(writes[1].body,{customerId:'client',_version:2});
  assert.equal(client.marketingProfile.discoveryQuestions[0].internalNote,privateNote);
  assert.equal(client.marketingProfile.discoveryQuestions[0].required,true);
  await submitAsCustomer(page,href,fixtureData);
  await editor.locator('.mqe-more summary').click();
  await action('refresh').click();
  await action('request').waitFor();
  assert.equal(await action('save').count(),0);
  assert.equal(await action('preview').count(),0);
  assert.equal(await delivery.locator('[data-answer]').inputValue(),guestAnswer);
  assert(await delivery.locator('[data-answer]').evaluate(el=>el.readOnly));
  assert.equal(await action('prompt').innerText(),'ملف العميل للذكاء الاصطناعي');
  await action('prompt').click();
  assert.equal(await copy.getAttribute('aria-label'),'ملف العميل للذكاء الاصطناعي');
  const prompt=await copy.locator('textarea').inputValue();
  assert(prompt.includes(guestAnswer)&&!prompt.includes(privateNote));
  await copy.locator('[data-mqe=close]').click();
  await action('request').click();
  const request=page.locator('dialog[aria-label="طلب تعديل الاستبيان"]');
  await request.locator('textarea').fill(reason);
  await request.locator('[data-mqe=send]').click();
  await editor.getByText(/طلب التعديل بانتظار القرار/).waitFor();
  assert.deepEqual(writes.at(-1).body,{action:'request',customerId:'client',_version:3,reason});
  assert.equal(await action('approve').count(),0);
  // The independent manager approves in another session, then the employee refreshes.
  Object.assign(state,{locked:false,pending:false,decision:'approve'});
  client._version++;
  await editor.locator('.mqe-more summary').click();
  await action('refresh').click();
  await action('save').waitFor();
  await delivery.locator('[data-answer]').fill('حتى التاسعة');
  await editor.locator('.mqe-more summary').click();
  await action('complete').click();
  await action('request').waitFor();
  assert.equal(client.marketingProfile.discoveryQuestions[0].answer,'حتى التاسعة');
  assert.equal(writes.at(-1).body.action,'complete');
  assert.equal(writes.at(-1).body._version,6);
  assert.equal(client._version,7);
  assert(await fit(editor));
  await editor.locator('[data-mqe=close]').click();
  await directory.locator('[data-mqe=close]').click();
  await context.close();
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true});
  try {
    await check(browser,1440);
    await check(browser,390);
    assert.deepEqual(errors,[]);
    console.log('PASS marketing survey editor, reorder, offline guest submission, lock and approved reopening.');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
