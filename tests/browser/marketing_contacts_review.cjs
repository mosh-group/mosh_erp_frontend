// Narrow contact and manager controls in a real, offline copy of the app.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {setup,origin}=require('./manager_distribution.cjs');
const {prepare}=require('./marketing_client_ui.cjs');
const now='2026-01-01T09:30:00Z';
const api=(r,data)=>r.fulfill({json:{success:true,data}});
async function test(browser,role,width){
 const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width,height:900}});
 page.setDefaultTimeout(5500);
 const errors=[],writes=[],privateReads=[];
 page.on('pageerror',err=>errors.push(err.message));
 const sales=role==='sales',primaryAdmin=role==='primary-admin',programmer=role==='programmer';
 const admin=primaryAdmin||role==='admin',canHide=primaryAdmin||sales;
 const section=admin||sales||programmer?'sales':'marketing';
 await setup(page,boot=>{
   prepare(boot,role==='reader'?'reader':'manager');
   boot.user.canUseCustomerContacts=true;
   boot.user.canManageCustomerRecords=sales||admin;
   boot.user.canManageCustomerAssignments=sales||admin;
   if(role==='admin')boot.user.roleId='role_admin';
   if(primaryAdmin||programmer)Object.assign(boot.user,{roleId:'app_programmer',username:primaryAdmin?'mosh_admin':'developer',isRoot:true});
   boot.user.canManageCustomerPrivacy=canHide;
   boot.user.canViewPrivateCustomerDetails=admin;
   boot.user.moduleOverrides.sales={...boot.user.moduleOverrides.marketing,view:true,list:true,details:true};
   boot.state.customers[1]={id:'c1',name:'شركة خاصة',customerPrivate:true,_version:1};
   if(primaryAdmin||sales){
     boot.user.department='المبيعات';
     boot.user.moduleOverrides.sales={...boot.user.moduleOverrides.marketing,create:true};
     boot.user.globalOverrides={...boot.user.globalOverrides,editCustomers:true};
     boot.state.staffProfiles.find(p=>p.id==='M').department='المبيعات';
     boot.state.departmentManagers={'المبيعات':'M'};
   }
 });
 const rows=[{customerId:'c0',customerName:'دار ألوان <موقع>',requestedBy:'عضو الفريق',requestedAt:now,reason:'تغيير العنوان',_version:1,canDecide:true},
  {customerId:'c1',customerName:'المكتبة',requestedBy:'مدير التسويق',requestedAt:now,reason:'طلب ذاتي',_version:1,canDecide:false}];
 const v={id:'prev/1',actor:'فريق المبيعات',createdAt:now,questionCount:1,answeredCount:1};
 const customer={customerId:'c0',name:'مقهى ورد',_version:1,contact:'مسؤول الفرع',phone:'009',
   secondaryContacts:[],canEdit:true,canEditOpinion:true,canManageCustomerPrivacy:canHide,canViewPrivate:admin,salesOpinion:'تعليق داخلي'};
 await page.route('**/api/marketing/surveys/**',route=>{
   const req=route.request(),url=new URL(req.url());
   if(req.method()==='POST'){
     writes.push(req.postDataJSON());
     return api(route,{_version:2,success:true});
   }
   if(url.pathname.endsWith('/requests'))return api(route,{requests:rows});
   if(url.pathname.endsWith('/history'))return api(route,url.searchParams.has('versionId')?
     {version:{...v,questions:[{question:'ماذا تفضل؟',answer:'<img src=x>',internalNote:'خاص'}]}}:{versions:[v]});
   return route.fallback();
 });
 const privateDrafts=new Map();
 await page.route('**/api/customers**',route=>{
   const req=route.request();
   if(req.method()==='POST'){
     const body=req.postDataJSON();writes.push(body);
     if(body.customerPrivate){
       privateDrafts.set(body.id,{customerId:body.id,name:body.name,_version:1,customerPrivate:true,
         canManageCustomerPrivacy:true,canViewPrivate:true,canEditPrivateProfile:true,canEdit:true,canEditOpinion:true,
         phone:body.phone,email:body.email,secondaryContacts:body.secondaryContacts||[],
         privateDetails:{industry:body.industry,legalName:body.legalName}});
       return api(route,{id:body.id,name:body.name,customerPrivate:true,_version:1});
     }
     return api(route,{...body,_version:1});
   }
   return api(route,{id:'c0',name:customer.name,_version:customer._version,active:true,phone:customer.phone});
 });
 await page.route('**/api/customer-contacts**',route=>{
   const req=route.request(),id=new URL(req.url()).searchParams.get('customerId');
   if(req.method()==='POST'){
     const body=req.postDataJSON();writes.push(body);
     const saved=privateDrafts.get(body.customerId);
     if(saved){
       assert.equal(body._version,saved._version);
       Object.assign(saved.privateDetails,body.privateDetails);
       if(body.phone!==undefined)saved.phone=body.phone;
       saved._version++;
       return api(route,saved);
     }
     Object.assign(customer,body,{_version:customer._version+1});
     if(customer.customerPrivate&&admin)Object.assign(customer,{canEditPrivateProfile:canHide,privateDetails:{industry:'مقهى'}});
     if(customer.customerPrivate&&!admin)return api(route,{customerId:customer.customerId,name:customer.name,
       _version:customer._version,customerPrivate:true,canManageCustomerPrivacy:false,canViewPrivate:false,canEdit:false,canEditOpinion:false});
     return api(route,customer);
   }
   if(admin&&privateDrafts.has(id)){
     return api(route,privateDrafts.get(id));
   }
   if(id)privateReads.push(id);
   if(role==='admin'&&id==='c1')return api(route,{customerId:'c1',name:'شركة خاصة',customerPrivate:true,canViewPrivate:true,
     canEdit:false,canEditPrivateProfile:false,canEditOpinion:false,canManageCustomerPrivacy:false,_version:1,privateDetails:{website:'shop.example'},
     phone:'999',salesOpinion:'للقراءة فقط'});
   if(!id)return api(route,{customers:[{id:'c0',name:customer.name},{id:'c1',name:'شركة خاصة'}]});
   return api(route,id==='c0'?customer:{customerId:'c1',name:'شركة خاصة',customerPrivate:true,canViewPrivate:false,
     canEdit:false,canEditOpinion:false,_version:1,phone:'MUST_NOT_RENDER',salesOpinion:'MUST_NOT_RENDER'});
 });
 const d=page.locator('#moshCustomerContacts');
 const main=page.locator('#marketingExecContentV33');
 try{
   await page.goto(origin+'/?section='+section);
   await page.locator('#'+section+'App.active').waitFor();
   await page.waitForFunction(()=>window.MoshCustomerContacts&&window.MoshSurveyReview&&window.MoshAuth37?.current());
   if(primaryAdmin){
     await page.evaluate(()=>renderNewCustomerForm());
     await page.locator('#newCustomerName').fill('اتفاق خاص');
     await page.locator('#newCustomerPhone').fill('0900123456');
     await page.locator('#newCustomerIndustry').fill('إنتاج مرئي');
     await page.locator('#newCustomerPrivate').check();
     assert(await page.locator('#newCustomerPhone').isHidden());
     await page.locator('#newCustomerPrivate').uncheck();
     assert.equal(await page.locator('#newCustomerPhone').inputValue(),'0900123456');
     await page.locator('#newCustomerPrivate').check();
     await page.locator('#newCustomerSaveButton').click();
     await page.locator('#salesDynamic [data-customer-contacts]').first().waitFor();
     assert.equal(writes[0].customerPrivate,true);
     assert.equal(writes[0].phone,'0900123456');
     assert.equal(writes[0].industry,'إنتاج مرئي');
     const savedId=writes[0].id;
     const summary=page.locator('#salesDynamic');
     await summary.getByRole('row').filter({hasText:'اتفاق خاص'}).click();
     assert.equal(await summary.locator('#privateCustomerPhone').inputValue(),'0900123456');
     await summary.getByText('مخفي',{exact:true}).first().waitFor();
     // Re-run the actual permission sweep after the interactive form replaces the loading state.
     await page.evaluate(()=>new Promise(resolve=>{
       document.addEventListener('mosh:permissions-applied',()=>requestAnimationFrame(resolve),{once:true});
       document.dispatchEvent(new CustomEvent('mosh:refreshed'));
     }));
     for(const name of ['حفظ التعديلات','إلغاء الأمر','حذف العميل']){
       assert(await summary.getByRole('button',{name}).isVisible(),name);
     }
     assert(await summary.getByRole('button',{name:'حذف العميل'}).isDisabled());
     assert.match(await summary.innerText(),/إلغاء إخفاء|ألغِ إخفاء|إلغاء الإخفاء/);
     assert.equal(await summary.locator('#newCustomerPrivate').count(),0);
     await summary.locator('[data-customer-contacts]').click();
     assert.equal(await d.locator('[name=phone]').inputValue(),'0900123456');
     await d.locator('summary').click();
     assert.match(await d.innerText(),/إنتاج مرئي/);
     await d.locator('[data-cc=close]').click();
     await page.evaluate(()=>salesList('editcustomer'));
     await summary.getByRole('row').filter({hasText:'اتفاق خاص'}).click();
     await summary.locator('#privateCustomerLegalName').fill('Hidden Office LLC');
     await summary.locator('#privateCustomerPhone').fill('0999888777');
     await summary.locator('#privateCustomerEmail').fill('invalid-email');
     await summary.getByRole('button',{name:'حفظ التعديلات'}).click();
     assert.equal(writes.length,1);
     assert.equal(await summary.locator('#privateCustomerLegalName').inputValue(),'Hidden Office LLC');
     await summary.locator('#privateCustomerEmail').fill('');
     await summary.getByRole('button',{name:'حفظ التعديلات'}).click();
     await page.waitForFunction(id=>state.customers.find(c=>c.id===id)?._version===2,savedId);
     assert.deepEqual(writes[1],{customerId:savedId,_version:1,privateDetails:{legalName:'Hidden Office LLC'},phone:'0999888777'});
     const publicSnapshots=await page.evaluate(()=>JSON.stringify([state.customers,lastSavedStateRaw,localStorage,sessionStorage]));
     assert.doesNotMatch(publicSnapshots,/0900123456|0999888777|Hidden Office LLC|إنتاج مرئي/);
     await page.evaluate(()=>salesList('customergroup'));
     await summary.getByRole('row').filter({hasText:'اتفاق خاص'}).click();
     assert.equal(await summary.locator('#privateCustomerLegalName').inputValue(),'Hidden Office LLC');
     assert.equal(await summary.locator('#privateCustomerPhone').inputValue(),'0999888777');
     await page.evaluate(()=>renderCustomerDetails('c0'));
     const info=page.locator('#salesDynamic');
     await info.locator('[data-cc-privacy-action="hide"]').click();
     await info.getByText('مخفي',{exact:true}).first().waitFor();
     assert.equal(await d.count(),0);
     assert.deepEqual(writes[2],{customerId:'c0',_version:1,customerPrivate:true});
     const c=await page.evaluate(()=>state.customers.find(c=>c.id==='c0'));
     assert.equal(c.customerPrivate,true);assert.equal(c.phone,undefined);assert.equal(c.salesOpinion,undefined);
     page.once('dialog',dialog=>dialog.accept());
     await info.locator('[data-cc-privacy-action="unhide"]').click();
     await page.waitForFunction(()=>state.customers.find(c=>c.id==='c0')?.phone==='009');
     assert.deepEqual(writes.at(-1),{customerId:'c0',_version:2,customerPrivate:false});
     assert.equal(await d.count(),0);
     await info.locator('[data-cc-profile]').waitFor({state:'detached'});
     await page.evaluate(()=>renderNewCustomerForm());
     await page.locator('#newCustomerName').fill('عميل بالاسم فقط');
     await page.locator('#newCustomerPrivate').check();
     await page.locator('#newCustomerSaveButton').click();
     await page.locator('#salesDynamic [data-customer-contacts]').first().waitFor();
     assert.deepEqual(Object.keys(writes.at(-1)).sort(),['customerPrivate','id','name']);
     await page.evaluate(()=>salesList('editcustomer'));
     await summary.getByRole('row').filter({hasText:'مقهى ورد'}).click();
     assert.equal(await summary.locator('#newCustomerName').inputValue(),'مقهى ورد');
     assert.equal(await summary.locator('[data-cc-profile]').count(),0);
     assert(await summary.getByRole('button',{name:'حذف العميل'}).isEnabled());
     await page.evaluate(()=>renderCustomerDetails('c0'));
     await summary.locator('[data-customer-contacts=c0]').click();
     assert.match(await d.locator('.cc-private').innerText(),/الأدمن فقط/);
     await d.locator('[name=phone]').fill('+999');
     await d.locator('[data-cc=add]').click();
     await d.locator('[name=name]').fill('فرع ثان');
     await d.locator('input[name=customerPrivate]').check();
     await d.locator('[type=submit]').click();
     await d.getByText('حُفظت التعديلات').first().waitFor();
     assert.deepEqual(writes.at(-1),{customerId:'c0',_version:3,customerPrivate:true,phone:'+999',
       secondaryContacts:[{name:'فرع ثان',phone:'',whatsapp:'',jobTitle:'',email:''}]});
     await d.locator('[data-cc=close]').click();
   }else if(sales){
     const info=page.locator('#salesDynamic');
     await page.evaluate(()=>salesList('editcustomer'));
     await info.getByRole('row').filter({hasText:'مقهى ورد'}).click();
     const hide=info.locator('[data-cc-privacy-action=hide]');
     const name=info.locator('#newCustomerName'),original=await name.inputValue();
     await name.fill('تعديل غير محفوظ');
     await hide.click();
     assert.equal(writes.length,0);
     assert.equal(await name.inputValue(),'تعديل غير محفوظ');
     await name.fill(original);
     const readsBeforeHide=privateReads.length;
     await hide.click();
     await info.getByText('مخفي',{exact:true}).first().waitFor();
     assert.equal(await d.count(),0);
     assert.deepEqual(writes,[{customerId:'c0',_version:1,customerPrivate:true}]);
     assert.equal(await info.locator('[data-cc-privacy-action=unhide],#privateCustomerPhone,#newCustomerName').count(),0);
     assert.equal(await page.evaluate(()=>state.customers.find(c=>c.id==='c0')?.industry),undefined);
     await page.evaluate(()=>renderCustomerDetails('c0'));
     await info.getByText('مخفي',{exact:true}).first().waitFor();
     assert.equal(privateReads.length,readsBeforeHide);
     assert(await info.locator('[data-customer-assignment=c0]').isVisible());
     assert.equal(await info.locator('[data-customer-contacts]').count(),0);
   }else if(programmer){
     await page.evaluate(()=>renderCustomerDetails('c1'));
     const profile=page.locator('#salesDynamic');
     await profile.getByText('مخفي',{exact:true}).first().waitFor();
     assert.equal(await profile.locator('[data-cc-privacy-action],#privateCustomerPhone').count(),0);
     assert.deepEqual(privateReads,[]);
   }else if(role==='admin'){
     await page.evaluate(()=>salesList('customergroup'));
     const profile=page.locator('#salesDynamic');
     await profile.getByRole('row').filter({hasText:'شركة خاصة'}).click();
     assert.equal(await profile.locator('#privateCustomerWebsite').inputValue(),'shop.example');
     assert.equal(await profile.locator('#privateCustomerPhone').inputValue(),'999');
     assert.equal(await profile.locator('#privateCustomerPhone').isEditable(),false);
     assert.equal(await profile.locator('#privateCustomerWebsite').isEditable(),false);
     assert.equal(await profile.getByRole('button',{name:'حفظ التعديلات'}).and(profile.locator(':enabled')).count(),0);
     await page.evaluate(()=>MoshCustomerContacts.open('c1'));
     assert.equal(await d.locator('[name=phone]').inputValue(),'999');
     assert(await d.locator('[name=phone]').isDisabled());
     assert.equal(await d.locator('[name=salesOpinion]').inputValue(),'للقراءة فقط');
     assert(await d.locator('[name=salesOpinion]').evaluate(n=>n.readOnly));
     assert.equal(await d.locator('input[name=customerPrivate],[type=submit]').count(),0);
     await d.locator('summary').click();
     assert.match(await d.innerText(),/shop\.example/);
     assert.deepEqual(writes,[]);
     await page.evaluate(()=>{
       MoshApi.user.canViewPrivateCustomerDetails=false;
       document.dispatchEvent(new CustomEvent('mosh:permissions-applied'));
     });
     await d.waitFor({state:'detached'});
     await profile.locator('#privateCustomerPhone').waitFor({state:'detached'});
     assert.doesNotMatch(await profile.innerHTML(),/shop\.example|999/);
     await page.evaluate(()=>{
       MoshApi.user.canViewPrivateCustomerDetails=true;
       document.dispatchEvent(new CustomEvent('mosh:permissions-applied'));
     });
     await profile.locator('#privateCustomerPhone').waitFor();
     await page.evaluate(()=>document.dispatchEvent(new CustomEvent('mosh:session-expired')));
     await profile.locator('#privateCustomerPhone').waitFor({state:'detached'});
   }else if(role==='reader'){
     const host=page.locator('#auth38EmployeeTasksHost_marketing');
     await host.locator('[data-customer-contacts]').click();
     await d.locator('[type=search]').fill('خاصة');
     assert.equal(await d.locator('[data-cc-row]').count(),1);
     await d.locator('[data-cc-row=c1]').click();
     await d.getByText(/عميل خاص/).first().waitFor();
     assert.doesNotMatch(await d.innerHTML(),/MUST_NOT_RENDER/);
     assert.equal(await d.locator('input,textarea').count(),0);
     await d.locator('[data-cc=list]').click();
     await d.locator('[type=search]').fill('مقهى');
     await d.locator('[data-cc-row=c0]').click();
     assert.equal(await d.locator('[name=phone]').inputValue(),'009');
     assert(await d.locator('[name=phone]').isDisabled());
     assert.equal(await d.locator('input[name=customerPrivate]').count(),0);
     assert.equal(await d.locator('[data-cc=add]').count(),0);
     await d.locator('[name=salesOpinion]').fill('رأي داخلي');
     await d.locator('[type=submit]').click();
     await d.getByText('حُفظت التعديلات').first().waitFor();
     assert.deepEqual(writes,[{customerId:'c0',_version:1,salesOpinion:'رأي داخلي'}]);
     assert.equal(await d.evaluate(n=>n.scrollWidth<=n.clientWidth+1),true);
     const c=await page.evaluate(()=>state.customers.find(c=>c.id==='c0'));
     assert.equal(c._version,2);assert.equal(c.phone,'009');assert.equal(c.salesOpinion,undefined);
     assert.equal(c.marketingProfile.discoveryQuestions.length,15);
     await page.keyboard.press('Escape');await d.waitFor({state:'detached'});
     await host.locator('[data-client-profiles]').click();
     await main.locator('[data-id=c0]').first().waitFor();
     assert.equal(await page.locator('#mkSurveyRequests').count(),0);
     await page.evaluate(()=>goApp('sales'));
     await page.locator('#salesApp.active').waitFor();
     await page.evaluate(()=>salesList('customergroup'));
     const profile=page.locator('#salesDynamic');
     await profile.getByRole('row').filter({hasText:'شركة خاصة'}).click();
     await profile.getByText('مخفي',{exact:true}).first().waitFor();
     assert.equal(await profile.locator('#privateCustomerPhone').count(),0);
     assert.doesNotMatch(await profile.innerHTML(),/MUST_NOT_RENDER|shop\.example/);
     assert.equal(privateReads.filter(id=>id==='c1').length,1,'only the earlier contact-dialog request loaded the private card');
   }else{
     await page.evaluate(()=>MoshMarketingV33.openDashboard());
     const button=main.locator('#mkSurveyRequests');
     await button.locator('bdi',{hasText:'2'}).waitFor();
     await button.click();
     const review=page.locator('#mkSurveyReview');
     await review.locator('[data-review=approve]').click();
     assert.equal(await review.locator('[data-review=reject]').count(),1);
     await review.locator('textarea').fill('مراجعة');
     await review.locator('[type=submit]').click();
     await review.getByText('فُتح التعديل').first().waitFor();
     assert.deepEqual(writes[0],{customerId:'c0',_version:1,action:'approve',reason:'مراجعة'});
     await review.locator('[data-review=close]').click();
     await page.evaluate(()=>MoshSurveyReview.history('c0','أعمال الشركة',2,()=>window.restoreConfirmed=true));
     await review.locator('[data-review=preview]').click();
     await review.locator('[data-review=restore]').click();
     assert.equal(await review.locator('img').count(),0);
     assert.match(await review.innerText(),/<img src=x>/);
     assert.equal(writes.length,1);
     await review.locator('[data-review=confirm]').click();
     await page.waitForFunction(()=>window.restoreConfirmed);
     assert.deepEqual(writes[1],{customerId:'c0',versionId:'prev/1',_version:2});
     await page.evaluate(()=>renderNewCustomerForm());
     assert.equal(await page.locator('#newCustomerName,#r25MarketingAddCustomer').count(),0);
   }
   assert.deepEqual(errors,[]);
 }catch(e){console.error(role,errors,writes,await page.locator('#'+section+'App').innerText().then(s=>s.slice(0,300)));throw e}
 finally{await page.close()}
}
(async()=>{
 const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true,
  args:['--disable-background-networking','--disable-component-update','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND']});
 try{
   await test(browser,'reader',390);
   await test(browser,'manager',1440);
   await test(browser,'sales',1440);
   await test(browser,'primary-admin',1440);
   await test(browser,'programmer',1440);
   await test(browser,'admin',1440);
   console.log('PASS customer contact permissions, privacy, survey review and history');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
