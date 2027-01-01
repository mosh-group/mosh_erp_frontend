// Full marketing profile, templates, manager controls and new customer picker.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {setup,origin}=require('./manager_distribution.cjs');
const customer={id:'client',name:'شركة إشبيلية',active:true,_version:1,industryBranches:['1-1'],
  marketingProfile:{guide:{likes:'الصور الطبيعية'},plans:[],notes:[{text:'خاص جداً'}]}};
async function check(page){
  const errors=[],writes=[];
  let templates=[];
  page.setDefaultTimeout(6000);
  page.on('pageerror',e=>errors.push(e.message));
  await setup(page,({state,user,roles})=>{
    Object.assign(user,{department:'التسويق',name:'مدير التسويق',employeeId:'M',canTrackMarketingCustomers:true,canManageCustomerRecords:true});
    user.moduleOverrides.marketing={view:true,list:true,details:true,status:true,edit:true,dashboard:true,running:true};
    roles.push({id:user.roleId,scope:'department',scopeActions:user.moduleOverrides.marketing,taskScope:'department'});
    state.departmentManagers={'التسويق':'M'};
    state.customers=[customer];
    state.salesTasks=[];
  });
  await page.route('**/api/marketing/**',route=>{
    const req=route.request(),path=new URL(req.url()).pathname;
    const ok=data=>route.fulfill({json:{success:true,data}});
    if(path.endsWith('/requests'))return ok({requests:[]});
    if(path.endsWith('/lock'))return ok({_version:customer._version,locked:false,canManage:true});
    if(path.endsWith('/status'))return ok({status:'none'});
    if(path.endsWith('/history'))return ok({versions:[]});
    if(path.endsWith('/templates')){
      if(req.method()==='POST')templates.push({id:'t1',...req.postDataJSON()});
      return ok({templates});
    }
    if(path.endsWith('/templates/t1')&&req.method()==='DELETE'){templates=[];return ok({templates})}
    errors.push('unexpected '+path);return route.abort();
  });
  await page.route('**/api/transactions',route=>{
    const operations=route.request().postDataJSON().operations;
    writes.push(operations);
    const op=operations[0];
    Object.assign(customer,op.data,{_version:customer._version+1});
    return route.fulfill({json:{success:true,data:{transactionId:'profile-save-'+writes.length,
      changes:[{resource:'customers',id:customer.id,data:customer}]}}});
  });
  page.on('dialog',d=>d.accept());
  await page.goto(origin+'/?section=marketing');
  await page.locator('#marketingApp.active').waitFor();
  await page.waitForFunction(()=>window.MoshSurvey&&window.MoshAuth37?.current());
  await page.evaluate(()=>window.MoshMarketingV33.openDashboard());
  const main=page.locator('#marketingExecContentV33');
  await main.locator('#mkSurveyRequests').click();
  await page.locator('#mkSurveyReview [data-review=close]').click();
  await main.locator('tr[data-id=client]').getByText('فتح الملف',{exact:true}).first().click();
  const root=main.locator('[data-survey-editor]');
  const action=k=>root.locator('[data-mqe='+k+']').first();
  const row=id=>root.locator('[data-qid="'+id+'"]');
  await root.locator('.mqe-more summary').click();
  await action('history').click();
  await page.locator('#mkSurveyReview [data-review=close]').click();
  assert.equal(await root.locator('[data-qid]').count(),28);
  assert.equal(await root.locator('[data-answer]').first().evaluate(e=>e.readOnly),false);
  await action('branches').click();
  const picker=page.locator('dialog[aria-label="قطاع العميل وفروعه"]');
  await picker.locator('select').selectOption('1');
  await picker.locator('input[value="1-3"]').check();
  await picker.locator('[data-mqe=apply]').click();
  assert.equal(await root.locator('[data-qid]').count(),31);
  const first=row('mq-01');
  await first.locator('[data-answer]').fill('المنتج التجريبي');
  await first.locator('summary').click();
  await first.locator('[data-note]').fill('سري للغاية');
  await first.locator('[data-mqe=delete]').click();
  assert.equal(await first.count(),0);
  await action('undo').click();
  assert.equal(await first.locator('[data-answer]').inputValue(),'المنتج التجريبي');
  await root.locator('.mqe-more summary').click();
  await action('templates').click();
  const modal=page.locator('dialog[aria-label="قوالبي"]');
  await modal.locator('input').fill('قالب تسويقي');
  await modal.locator('[data-mqe=store]').click();
  await modal.locator('[data-mqe=use]').waitFor();
  assert.doesNotMatch(JSON.stringify(templates),/سري للغاية|المنتج التجريبي|إشبيلية|internalNote/);
  await modal.locator('[data-mqe=use]').click();
  assert.equal(await first.locator('[data-answer]').inputValue(),'المنتج التجريبي');
  await root.locator('.mqe-more summary').click();
  assert.equal(await action('prompt').innerText(),'ملف العميل للذكاء الاصطناعي');
  await action('prompt').click();
  const prompt=page.locator('dialog[aria-label="ملف العميل للذكاء الاصطناعي"]');
  const text=await prompt.locator('textarea').inputValue();
  assert.match(text,/المنتج التجريبي/);assert.match(text,/الصور الطبيعية/);assert.doesNotMatch(text,/سري للغاية|خاص جداً/);
  await prompt.locator('[data-mqe=close]').click();
  await action('save').click();
  await root.getByText('تم الحفظ',{exact:true}).waitFor();
  assert.equal(writes.length,1);assert.equal(writes[0].length,1);
  assert.equal(writes[0][0].version,1);
  assert.deepEqual(Object.keys(writes[0][0].data),['marketingProfile']);
  assert.equal(customer.marketingProfile.discoveryQuestions[0].internalNote,'سري للغاية');
  assert.deepEqual(customer.marketingProfile.surveyBranches,['1-1','1-3']);
  assert.equal(customer.marketingProfile.notes[0].text,'خاص جداً');
  if(process.env.SURVEY_CAPTURE){
    await page.evaluate(()=>scrollTo(0,0));
    await page.screenshot({path:process.env.SURVEY_CAPTURE});
  }
  await root.locator('.mqe-more summary').click();
  await action('next').click();
  await main.locator('[data-guide=likes]').waitFor();
  assert.equal(writes.length,1);
  const selection=await page.evaluate(()=>{
    const host=document.createElement('div');
    document.body.append(host);window.renderNewCustomerForm(host);return !!host.querySelector('[data-mqe=industry]');
  });
  assert(selection);
  await page.locator('[data-mqe=industry]').last().click();
  await picker.locator('input[value="1-2"]').check();
  await picker.locator('[data-mqe=apply]').click();
  const created=await page.evaluate(()=>{
    const c={};MoshSurvey.prepareCustomer(c,document.querySelector('[data-mqe=industry]').previousElementSibling);return c;
  });
  assert.deepEqual(created.industryBranches,['1-2']);
  assert.equal(created.marketingProfile.discoveryQuestions.length,28);
  assert.deepEqual(errors,[]);
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true});
  try{
    const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1440,height:940}});
    try{await check(page)}
    catch(e){console.error((await page.locator('[data-survey-editor] [role=status]').allTextContents()));throw e}
    console.log('PASS marketing profile, templates, private notes, prompt and creation picker');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
