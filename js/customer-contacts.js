// Both teams share this limited projection. The internal opinion never enters
// a general customer record, marketing brief, generated survey or local storage.
(function(){
 'use strict';
 const api=()=>window.MoshApi;
 const user=()=>api()?.user;
 const granted=key=>!!user()?.id&&user().active!==false&&!user().mustChange&&user()[key]===true;
 const allowed=()=>granted('canUseCustomerContacts');
 const canManage=()=>granted('canManageCustomerRecords');
 const canAssign=()=>granted('canManageCustomerAssignments');
 const route='/customer-contacts';
 const assignmentRoute='/sales/customer-assignments';
 const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
 const local=(ar,en)=>window.MoshLanguage?.markup(ar,en)??esc(ar);
 const label=(ar,en)=>document.documentElement.lang==='en'?en:ar;
 // These actions use the scoped contact endpoint, not generic marketing edits.
 const control=(key,ar,en)=>`<button type="button" class="r35-ui-navigation" data-cc="${key}">${local(ar,en)}</button>`;
 const title=()=>local('التواصل ورأي المبيعات','Contacts and sales feedback');
 const record=value=>`<bdi data-mosh-record>${esc(value)}</bdi>`;
 const norm=value=>String(value||'').trim().toLowerCase().replace(/[أإآ]/g,'ا').replace(/[\u064B-\u065F]/g,'');
 const fields={
   contact:['الشخص المسؤول','Primary contact',200],jobTitle:['المسمى الوظيفي','Job title',200],
   phone:['الهاتف','Phone',60,'tel'],alternatePhone:['هاتف إضافي','Alternate phone',60,'tel'],
   whatsapp:['واتساب','WhatsApp',60,'tel'],email:['البريد الإلكتروني','Email',254,'email'],
   preferredContact:['طريقة التواصل المفضلة','Preferred contact method',100]
 };
 const secondary={name:['الاسم','Name',200],jobTitle:fields.jobTitle,phone:fields.phone,whatsapp:fields.whatsapp,email:fields.email};
 function button(customerId=''){
   if(!allowed())return '';
   return `<button type="button" class="btn mk33-btn r35-ui-navigation" aria-haspopup="dialog" data-customer-contacts="${esc(customerId)}">${title()}</button>`;
 }
 function assignmentButton(customerId=''){
   if(!canAssign())return '';
   return `<button type="button" class="btn r35-ui-navigation" aria-haspopup="dialog" data-customer-assignment="${esc(customerId)}">${customerId?local('إسناد العميل','Assign customer'):local('توزيع العملاء','Assign customers')}</button>`;
 }
 function privacyToggle(creating,checked){
   const label=local('إخفاء معلومات العميل','Hide customer details');
   const note=local('تُحفظ التفاصيل الخاصة ويشاهدها الأدمن فقط. يظهر اسم العرض لباقي المستخدمين.','Private details are saved and visible only to admins. Other users see the display name.');
   return `<label class="cc-private"><input type="checkbox" ${creating?'id="newCustomerPrivate"':'name="customerPrivate"'} ${checked?'checked':''}>${label}<small>${note}</small></label>`;
 }
 function setupCreation(host){
   if(host.id!=='salesDynamic'||!allowed()||!canManage()||!user().canManageCustomerPrivacy)return;
   const sections=host.querySelectorAll('.customer-form-section');
   if(!sections.length)return;
   sections[0].insertAdjacentHTML('afterbegin',privacyToggle(true,false));
   const toggle=host.querySelector('#newCustomerPrivate');
   const name=host.querySelector('#newCustomerName');
   const title=name.closest('.field').querySelector('label');
   const original=title.innerHTML;
   toggle.onchange=()=>{
     title.innerHTML=toggle.checked?local('اسم العميل','Customer name'):original;
     if(toggle.checked&&!name.value)name.value=host.querySelector('#newCustomerNameEn').value;
     for(const section of [...sections].slice(1))section.classList.toggle('cc-private-hidden',toggle.checked);
     sections[0].querySelectorAll('.field').forEach(el=>{
       if(!el.querySelector('#newCustomerName'))el.classList.toggle('cc-private-hidden',toggle.checked);
     });
     if(toggle.checked)name.focus();
   };
 }
 const hiddenBadge=()=>`<span class="cc-hidden-badge"><svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.8 5.3a11 11 0 0 1 12 6.7 14 14 0 0 1-3.1 4.1M6.3 6.3A14 14 0 0 0 2 12c2 4.4 5.8 7 10 7a11 11 0 0 0 5.5-1.6"/></svg>${local('مخفي','Hidden')}</span>`;
 const mayReadProfile=()=>allowed()&&user().canViewPrivateCustomerDetails===true;
 const masterFields=['type','nameAr','nameEn','legalName','industry','website','country','city','address',
   'billingAddress','deliveryAddress','taxNumber','commercialRegister','paymentTerms','currency','source','notes'];
 let profile;
 const profileRights=()=>[user()?.id,mayReadProfile(),canManage(),canAssign(),user()?.canManageCustomerPrivacy].join('|');
 const currentProfile=ctx=>profile===ctx&&ctx.page.isConnected&&ctx.owner===user()?.id;
 async function publicCustomer(id,version,signal){
   const fresh=await api().request('/customers/'+encodeURIComponent(id),{cache:'no-store',signal});
   if(String(fresh?.id)!==String(id)||fresh.customerPrivate||!(Number(fresh._version)>=Number(version)))
     throw new Error(label('تغيّر ملف العميل. حدّث قائمة العملاء وأعد فتحه.','The customer changed. Refresh the customer list and reopen the record.'));
   // Public records omit the flag. Local projections merge fields, so they
   // need an explicit false to clear a previously confirmed private marker.
   return {...fresh,customerPrivate:false};
 }
 function setupPrivacyAction(panel,customer,{editing=false,privateCard=false,dirty}={}){
   if(!panel)return;
   if(!privateCard)panel.dataset.ccPublicCustomer=customer.id;
   if(!allowed()||!canManage()||!user().canManageCustomerPrivacy||
       (privateCard&&(!mayReadProfile()||!customer.canManageCustomerPrivacy)))return;
   const owner=user().id;
   const id=String(privateCard?customer.customerId:customer.id);
   const version=Number(customer._version);
   const button=document.createElement('button');
   button.type='button';button.className='btn r35-ui-navigation';
   button.dataset.ccPrivacyAction=privateCard?'unhide':'hide';
   button.innerHTML=privateCard?local('إلغاء إخفاء معلومات العميل','Unhide customer details'):local('إخفاء معلومات العميل','Hide customer details');
   const bar=panel.querySelector('.toolbar'),feedback=document.createElement('div');
   feedback.setAttribute('role','status');feedback.className='cc-profile-status';
   bar.append(button);bar.after(feedback);
   const formValues=()=>JSON.stringify([...panel.querySelectorAll('[id^="newCustomer"]:is(input,textarea,select), [data-secondary-field]')].map(el=>el.value));
   const initial=editing?formValues():null;
   button.onclick=async()=>{
     if(button.disabled||user()?.id!==owner||!allowed()||!canManage()||!user().canManageCustomerPrivacy||
       (privateCard&&!mayReadProfile())||panel.querySelector('[aria-busy="true"]'))return;
     if(dirty?.()||(editing&&formValues()!==initial)){
       feedback.textContent=label('احفظ تعديلاتك أولاً ثم غيّر إخفاء العميل.','Save your changes before changing customer visibility.');
       return;
     }
     if(privateCard&&!window.confirm(label('إظهار معلومات هذا العميل مجدداً للمخوّلين؟','Show customer details to authorized staff again?')))return;
     const hidden=!privateCard;
     button.disabled=true;panel.inert=true;panel.setAttribute('aria-busy','true');
     try{
       const saved=await api().request(route,{method:'POST',body:{customerId:id,_version:version,customerPrivate:hidden}});
       if(owner!==user()?.id)return;
       if(String(saved.customerId)!==id||saved.customerPrivate!==hidden||!(Number(saved._version)>version))
         throw new Error(label('لم يتأكد الحفظ. حدّث قائمة العملاء.','Save was not confirmed. Refresh the customer list.'));
       if(hidden)api().acceptCustomerContacts(saved,owner,version);
       else{
         const fresh=await publicCustomer(id,saved._version);
         if(owner!==user()?.id)return;
         api().acceptCreatedCustomer(fresh,owner);
       }
       if(button.isConnected&&owner===user()?.id)window.renderCustomerDetails(id);
       else if(hidden)concealOpenViews();
     }catch(error){
       if(button.isConnected&&owner===user()?.id)feedback.textContent=error.message||label('تعذّر تغيير إخفاء العميل. حدّث قائمة العملاء.','Could not update visibility. Refresh the customer list.');
     }finally{button.disabled=false;panel.inert=false;panel.removeAttribute('aria-busy')}
   };
 }
 // A public card or contact dialog can stay open while someone else hides the customer.
 function concealOpenViews(){
   if(typeof state==='undefined')return;
   const hidden=id=>state.customers?.find(c=>String(c.id)===id&&c.customerPrivate);
   const panel=document.querySelector('#salesDynamic [data-cc-public-customer]');
   if(panel&&hidden(panel.dataset.ccPublicCustomer)){
     if(panel.closest('#salesApp.active'))window.renderCustomerDetails(panel.dataset.ccPublicCustomer);
     else panel.replaceChildren();
   }
   if(active?.publicId&&!mayReadProfile()&&hidden(active.publicId))dispose();
 }
 function closeProfile(){
   if(!profile)return;
   const ctx=profile;
   profile=null;
   ctx.read.abort();
   ctx.observer.disconnect();
   ctx.page.replaceChildren();
 }
 function privateSummary(host,c){
   closeProfile();
   const page=document.createElement('section');
   page.dataset.ccProfile=c.id;
   host.replaceChildren(page);
   const ctx={page,id:String(c.id),name:c.name,owner:user()?.id,rights:profileRights(),read:new AbortController(),dirty:false,busy:false};
   profile=ctx;
   ctx.observer=new MutationObserver(()=>{if(!page.isConnected&&profile===ctx)closeProfile()});
   ctx.observer.observe(host,{childList:true});
   page.innerHTML=`<div class="panel"><div class="toolbar"><button type="button" class="btn" onclick="salesList('customergroup')">${local('رجوع','Back')}</button>
     <h3>${record(c.name)} ${hiddenBadge()}</h3>${assignmentButton(c.id)}</div><p role="status"></p></div>`;
   if(!mayReadProfile())return;
   const status=page.querySelector('[role=status]');
   status.innerHTML=local('جارٍ تحميل معلومات العميل…','Loading customer details…');
   api().request(route+'?customerId='+encodeURIComponent(ctx.id),{cache:'no-store',signal:ctx.read.signal}).then(async data=>{
     if(!currentProfile(ctx)||!mayReadProfile())return;
     status.textContent='';
     if(String(data.customerId)!==ctx.id)return;
     if(data.customerPrivate&&data.canViewPrivate)renderPrivateForm(ctx,data);
     if(data.customerPrivate===false){
       const fresh=await publicCustomer(ctx.id,data._version,ctx.read.signal);
       if(!currentProfile(ctx)||!mayReadProfile())return;
       const confirmed=api().acceptCreatedCustomer(fresh,ctx.owner);
       if(confirmed?.customerPrivate===false)window.renderCustomerDetails(ctx.id);
       else status.textContent=label('حدّث قائمة العملاء لعرض الملف الحالي.','Refresh the customer list to open the current record.');
     }
   }).catch(error=>{
     if(currentProfile(ctx))status.textContent=error.message||label('تعذّر تحميل معلومات العميل.','Unable to load customer details.');
   });
 }
 function renderPrivateForm(ctx,data){
   const page=ctx.page;
   const editContacts=canManage()&&data.canEdit===true&&user().canManageCustomerPrivacy===true;
   const editMaster=editContacts&&data.canEditPrivateProfile===true;
   ctx.name=data.name;ctx.dirty=false;
   // Render the catalogue form detached. Its ordinary save action and field IDs
   // must never see a private value, even if a second customer editor is open.
   const layout=document.createElement('div');
   window.renderNewCustomerForm(layout,true);
   for(const node of layout.querySelectorAll('[id^="newCustomer"]'))node.id=node.id.replace('newCustomer','privateCustomer');
   const secondaryHost=layout.querySelector('#secondaryCustomerContacts');
   secondaryHost.id='privateSecondaryCustomerContacts';
   const heading=layout.querySelector('.toolbar h3');
   heading.innerHTML=`${local(editMaster||editContacts?'تعديل معلومات عميل':'معلومات العميل',editMaster||editContacts?'Edit customer details':'Customer details')} — ${record(data.name)} ${hiddenBadge()}`;
   const sub=layout.querySelector('.toolbar .muted');
   sub.className='cc-private-heading';
   sub.innerHTML=button(ctx.id)+assignmentButton(ctx.id);
   const inputs=new Map();
   for(const key of [...masterFields,...Object.keys(fields)]){
     const suffix=key==='nameAr'?'Name':key[0].toUpperCase()+key.slice(1);
     const input=layout.querySelector('#privateCustomer'+suffix);
     const isContact=Object.hasOwn(fields,key);
     let value=(isContact?data:data.privateDetails)?.[key]??'';
     if(key==='nameAr'&&!value&&!data.privateDetails?.nameEn)value=data.name;
     if(input.tagName==='SELECT'&&![...input.options].some(o=>o.value===value))input.add(new Option(value||'—',value));
     input.value=value;
     input.disabled=isContact?!editContacts:!editMaster;
     if(!input.disabled)inputs.set(key,input);
   }
   const statusInput=layout.querySelector('#privateCustomerActive');
   statusInput.value='1';statusInput.disabled=true; // Archived customers use the existing archive workflow.
   const add=layout.querySelector('[onclick^="addSecondaryCustomerContact"]');
   add.removeAttribute('onclick');add.hidden=!editContacts;add.classList.add('r35-ui-navigation');
   const addContact=values=>{
     window.addSecondaryCustomerContact(values,secondaryHost);
     const row=secondaryHost.lastElementChild;
     const remove=row.querySelector('.secondary-contact-remove');
     remove.removeAttribute('onclick');remove.hidden=!editContacts;remove.classList.add('r35-ui-navigation');
     remove.onclick=()=>{row.remove();changed()};
     for(const input of row.querySelectorAll('input'))input.disabled=!editContacts;
     return row;
   };
   for(const contact of data.secondaryContacts||[])addContact(contact);
   const initialFields=Object.fromEntries([...inputs].map(([key,node])=>[key,node.value.trim()]));
   const secondaryValues=()=>[...secondaryHost.children].map(row=>Object.fromEntries(
     [...row.querySelectorAll('[data-secondary-field]')].map(node=>[node.dataset.secondaryField,node.value.trim()]))).filter(row=>Object.values(row).some(Boolean));
   const initialContacts=JSON.stringify(secondaryValues());
   const actions=layout.querySelector('.customer-form-actions');
   const save=actions.querySelector('.primary'),cancel=actions.querySelector('.btn:not(.primary)');
   // Like the contact dialog, these controls use the scoped response's grants.
   // The disabled delete control only explains why the action is unavailable.
   save.classList.add('r35-ui-navigation');cancel.classList.add('r35-ui-navigation');
   save.removeAttribute('onclick');save.innerHTML=local('حفظ التعديلات','Save changes');
   save.hidden=!(editMaster||editContacts);
   cancel.removeAttribute('onclick');cancel.innerHTML=local('إلغاء الأمر','Cancel');
   actions.insertAdjacentHTML('beforeend',`<button type="button" class="btn danger cc-profile-delete r35-ui-navigation" disabled aria-describedby="cc-profile-delete-note">${local('حذف العميل','Delete customer')}</button>
     <small id="cc-profile-delete-note">${local('ألغِ إخفاء معلومات العميل أولاً لتتمكّن من حذفه.','Unhide the customer before deleting it.')}</small>`);
   const feedback=document.createElement('div');
   feedback.setAttribute('role','status');
   feedback.className='cc-profile-status';
   actions.after(feedback);
   function changed(){
     ctx.dirty=[...inputs].some(([key,node])=>node.value.trim()!==initialFields[key])||JSON.stringify(secondaryValues())!==initialContacts;
     if(!ctx.busy&&!feedback.querySelector('button'))feedback.textContent='';
   }
   layout.oninput=layout.onchange=changed;
   add.onclick=()=>{if(editContacts&&secondaryHost.children.length<50)addContact({}).querySelector('input').focus()};
   cancel.onclick=()=>{if(!ctx.busy&&discard(ctx))window.salesList('customergroup')};
   save.onclick=async()=>{
     if(!currentProfile(ctx)||!mayReadProfile()||!canManage()||ctx.busy||save.hidden)return;
     const master={},patch={};
     for(const [key,input] of inputs){
       const value=input.value.trim();
       if(value===initialFields[key])continue;
       if(!input.checkValidity()){input.closest('details')?.setAttribute('open','');input.reportValidity();return}
       (Object.hasOwn(fields,key)?patch:master)[key]=value;
     }
     if(Object.hasOwn(master,'nameAr')||Object.hasOwn(master,'nameEn')){
       const name=inputs.get('nameAr').value.trim()||inputs.get('nameEn').value.trim();
       if(!name){feedback.textContent=label('أدخل اسم العميل بالعربية أو الإنكليزية.','Enter the customer name in Arabic or English.');return}
       if(name!==data.name)master.name=name;
     }
     if(Object.keys(master).length)patch.privateDetails=master;
     if(editContacts&&JSON.stringify(secondaryValues())!==initialContacts){
       const contacts=window.collectSecondaryCustomerContacts(secondaryHost);
       if(contacts===null)return;
       patch.secondaryContacts=contacts;
     }
     if(!Object.keys(patch).length){feedback.textContent=label('لا توجد تعديلات للحفظ.','No changes to save.');return}
     ctx.busy=true;layout.inert=true;layout.setAttribute('aria-busy','true');
     try{
       const saved=await api().request(route,{method:'POST',body:{customerId:ctx.id,_version:data._version,...patch}});
       if(!currentProfile(ctx)||!mayReadProfile())return;
       if(String(saved.customerId)!==ctx.id||!saved.customerPrivate||!saved.canViewPrivate||!(Number(saved._version)>=Number(data._version)))
         throw new Error(label('لم يتأكد الحفظ. أعد فتح الملف للتحقق.','Save not confirmed. Reopen the record to check.'));
       api().acceptCustomerContacts(saved,ctx.owner,data._version);
       renderPrivateForm(ctx,saved);
       page.querySelector('.cc-profile-status').textContent=label('حُفظت التعديلات','Changes saved');
     }catch(error){
       if(!currentProfile(ctx))return;
       if([401,403,404].includes(error.status)){page.replaceChildren();page.textContent=error.message;ctx.dirty=false;return}
       feedback.textContent=error.message||label('تعذّر حفظ التعديلات.','Unable to save changes.');
       if(error.status===409){
         const reload=document.createElement('button');reload.type='button';reload.className='btn r35-ui-navigation';
         reload.innerHTML=local('إعادة تحميل الملف','Reload profile');
         reload.onclick=()=>{if(discard(ctx))privateSummary(page.parentElement,{id:ctx.id,name:ctx.name})};
         feedback.append(' ',reload);
       }
     }finally{ctx.busy=false;layout.inert=false;layout.removeAttribute('aria-busy')}
   };
   setupPrivacyAction(layout,data,{privateCard:true,dirty:()=>ctx.dirty});
   page.replaceChildren(layout);
 }
 function privateDetails(data){
   if(!data.customerPrivate||!data.canViewPrivate||!data.privateDetails)return '';
   const labels={legalName:['الاسم القانوني','Legal name'],industry:['مجال العمل','Industry'],website:['الموقع الإلكتروني','Website'],
     country:['الدولة','Country'],city:['المدينة','City'],address:['العنوان','Address'],
     source:['المصدر','Source'],notes:['ملاحظات','Notes']};
   const fields=Object.entries(labels).filter(([key])=>data.privateDetails[key]).map(([key,[ar,en]])=>
     `<div><small>${local(ar,en)}</small><div>${record(data.privateDetails[key])}</div></div>`);
   return fields.length?`<details><summary>${local('معلومات العميل الخاصة','Private customer details')}</summary><div class="cc-grid">${fields.join('')}</div></details>`:'';
 }
 function inputs(data,schema){
   return Object.entries(schema).map(([name,[ar,en,max,type='text']])=>
     `<label>${local(ar,en)}<input type="${type}" name="${name}" maxlength="${max}" value="${esc(data[name])}" dir="${type==='text'?'auto':'ltr'}"></label>`).join('');
 }
 let active;
 const live=ctx=>ctx===active&&ctx.owner===user()?.id&&ctx.d.open&&
   ctx.rights===profileRights()&&(ctx.assigning?canAssign():allowed());
 function dispose(){
   if(!active)return;
   const {d}=active;
   active=null;
   d.close();d.remove();d.replaceChildren();
 }
 const discard=ctx=>!ctx.dirty||window.confirm(label('تجاهل التعديلات التي لم تُحفظ؟','Discard unsaved changes?'));
 async function run(ctx,work,writing=false){
   if(!live(ctx)||ctx.busy)return;
   ctx.busy=true;ctx.writing=writing;ctx.error.textContent='';
   ctx.d.setAttribute('aria-busy','true');
   ctx.body.inert=true;ctx.close.disabled=writing;
   try{await work()}
   catch(error){
     if(!live(ctx))return;
     if([401,403].includes(error.status)){ctx.body.replaceChildren();ctx.dirty=false}
     ctx.error.textContent=error.message||label('تعذّر فتح معلومات العميل.','Unable to load customer details.');
   }finally{
     ctx.busy=ctx.writing=false;
     ctx.d.removeAttribute('aria-busy');ctx.body.inert=false;ctx.close.disabled=false;
   }
 }
 async function list(ctx){
   await run(ctx,async()=>{
     const {customers}=await api().request(route,{cache:'no-store'});
     if(!live(ctx))return;
     ctx.body.innerHTML=`<label>${local('ابحث باسم العميل','Search by customer name')}<input type="search" autocomplete="off"></label><div class="cc-list"></div>`;
     const input=ctx.body.querySelector('input'),results=ctx.body.querySelector('.cc-list');
     input.oninput=()=>{
       ctx.query=input.value;
       const q=norm(input.value);
       results.innerHTML=customers.filter(c=>norm(c.name).includes(q)).map(c=>
         `<button type="button" class="r35-ui-navigation" data-cc-row="${esc(c.id)}">${record(c.name)}${c.customerPrivate?' · '+local('عميل خاص','Private customer'):''}</button>`).join('')||local('لا توجد نتائج.','No results.');
     };
     input.value=ctx.query||'';input.oninput();
     results.onclick=e=>{
       const row=e.target.closest('button[data-cc-row]');
       if(row)void details(ctx,row.dataset.ccRow);
     };
   });
   if(live(ctx))ctx.body.querySelector('[type=search]')?.focus();
 }
 async function details(ctx,id){
   await run(ctx,async()=>{
     const data=await api().request(route+'?customerId='+encodeURIComponent(id),{cache:'no-store'});
     if(live(ctx))form(ctx,data);
   });
 }
 function form(ctx,data){
   const {customerId,_version,canEditOpinion}=data;
   const canEdit=canManage()&&data.canEdit===true;
   const known=typeof state!=='undefined'&&state.customers?.find(c=>String(c.id)===String(customerId));
   const privateOnly=(data.customerPrivate&&(!mayReadProfile()||!data.canViewPrivate))||
     (!mayReadProfile()&&known?.customerPrivate&&Number(known._version)>=Number(_version));
   ctx.publicId=data.customerPrivate||privateOnly?null:String(customerId);
   const privacy=!!(canManage()&&user().canManageCustomerPrivacy&&data.canManageCustomerPrivacy);
   const heading=`<div class="cc-row"><h3>${record(data.name)}</h3>${ctx.fromList?control('list','قائمة العملاء','Customer list'):''}</div>`;
   ctx.dirty=false;
   if(privateOnly){
     ctx.body.innerHTML=heading+`<p role="status">${local('عميل خاص · معلومات التواصل ورأي المبيعات مخفية.','Private customer · Contact details and sales feedback are hidden.')}</p>`;
     const back=ctx.body.querySelector('[data-cc=list]');
     if(back)back.onclick=()=>void list(ctx);
     return;
   }
   ctx.body.innerHTML=`${heading}
     <form autocomplete="off">
       ${privacy?privacyToggle(false,data.customerPrivate):data.customerPrivate?local('عميل خاص','Private customer'):''}
       ${privateDetails(data)}
       <fieldset ${canEdit?'':'disabled'}>
         <div class="cc-grid" data-cc-main>${inputs(data,fields)}</div>
         <div class="cc-extra"></div>
         ${canEdit?control('add','+ إضافة شخص تواصل','+ Add a contact'):''}
       </fieldset>
       <label>${local('رأي المبيعات','Sales feedback')}
         <small>${local('ملاحظة داخلية للمبيعات والتسويق. لا تظهر للعميل.','Internal to Sales and Marketing. Never shown to the customer.')}</small>
         <textarea name="salesOpinion" dir="auto" maxlength="5000" rows="4" ${canEditOpinion?'':'readonly'}>${esc(data.salesOpinion)}</textarea></label>
       <footer><span role="status"></span>${canEdit||canEditOpinion||privacy?`<button type="submit" class="r35-ui-navigation" disabled>${local('حفظ التعديلات','Save changes')}</button>`:''}</footer>
     </form>`;
   const f=ctx.body.querySelector('form'),save=f.querySelector('[type=submit]');
   const extras=f.querySelector('.cc-extra'),add=f.querySelector('[data-cc=add]');
   const status=f.querySelector('[role=status]');
   const back=ctx.body.querySelector('[data-cc=list]');
   if(back)back.onclick=()=>{if(discard(ctx)){ctx.dirty=false;void list(ctx)}};
   const changed=()=>{ctx.dirty=true;status.textContent='';if(save)save.disabled=false};
   function addContact(values){
     const row=document.createElement('section');
     row.innerHTML=`<div class="cc-grid">${inputs(values,secondary)}</div>${canEdit?control('remove','إزالة جهة الاتصال','Remove contact'):''}`;
     const remove=row.querySelector('button');
     if(remove)remove.onclick=()=>{row.remove();add.disabled=false;changed()};
     extras.append(row);
     if(add)add.disabled=extras.childElementCount>=50;
     return row;
   }
   (data.secondaryContacts||[]).forEach(addContact);
   if(add)add.onclick=()=>{addContact({}).querySelector('input').focus();changed()};
   f.oninput=changed;
   const read=container=>Object.fromEntries([...container.querySelectorAll('input')].map(el=>[el.name,el.value.trim()]));
   const values=()=>{
     const values=canEdit?read(f.querySelector('[data-cc-main]')):{};
     if(canEdit)values.secondaryContacts=[...extras.children].map(read).filter(row=>Object.values(row).some(Boolean));
     if(privacy)values.customerPrivate=f.elements.customerPrivate.checked;
     if(canEditOpinion)values.salesOpinion=f.elements.salesOpinion.value.trim();
     return values;
   };
   const before=values();
   f.onsubmit=e=>{
     e.preventDefault();
     if(!save||save.disabled||ctx.busy||!live(ctx))return;
     const patch=Object.fromEntries(Object.entries(values()).filter(([key,v])=>JSON.stringify(v)!==JSON.stringify(before[key])));
     if(canEdit)for(const row of extras.children){
       const extra=read(row);
       if(!extra.name&&Object.values(extra).some(Boolean)){
         ctx.error.textContent=label('أدخل اسم جهة الاتصال الإضافية.','Enter a name for the additional contact.');
         row.querySelector('input').focus();return;
       }
     }
     if(!Object.keys(patch).length){ctx.dirty=false;save.disabled=true;return}
     if(patch.customerPrivate===false&&!window.confirm(label('إظهار معلومات هذا العميل مجدداً للمخوّلين؟','Show customer details to authorized staff again?')))return;
     void run(ctx,async()=>{
       const saved=await api().request(route,{method:'POST',body:{customerId,_version,...patch}});
       if(!live(ctx))return;
       if(String(saved?.customerId)!==String(customerId)||!(Number(saved?._version)>=Number(_version)))
         throw new Error(label('لم يتأكد الحفظ. أعد فتح الملف للتحقق.','Save not confirmed. Reopen the record to check.'));
       // A private card includes details for its authorized viewer only.
       // General customer data must come from the redacted customer endpoint.
       const existing=typeof state!=='undefined'&&state.customers?.find(c=>String(c.id)===String(customerId));
       if(existing&&existing.customerPrivate&&!saved.customerPrivate){
         try{
           const fresh=await publicCustomer(customerId,saved._version);
           if(!live(ctx))return;
           api().acceptCreatedCustomer(fresh,ctx.owner);
         }catch{
           if(!live(ctx))return;
           ctx.error.textContent=label('حُفظ التغيير. حدّث قائمة العملاء لعرض الملف مجدداً.','Saved. Refresh the customer list to reload the full profile.');
         }
       }else api().acceptCustomerContacts(saved,ctx.owner,_version);
       const entry=document.querySelector('#salesApp.active #salesDynamic .cc-private-heading [data-customer-contacts]');
       if(entry?.dataset.customerContacts===String(customerId))window.renderCustomerDetails(customerId);
       for(const node of document.querySelectorAll('[data-cc-summary]')){
         if(node.dataset.ccSummary!==String(customerId))continue;
         node.textContent=saved.customerPrivate?label('عميل خاص','Private customer'):(saved.contact||'—')+' · '+(saved.phone||saved.whatsapp||'—');
       }
       form(ctx,saved);
       ctx.body.querySelector('[role=status]').innerHTML=local('حُفظت التعديلات','Changes saved');
       if(saved.customerPrivate)concealOpenViews();
       await ctx.onSaved?.(saved,_version);
     },true);
   };
 }
 // Keep the roster and its versions inside this dialog. Customer profiles
 // and their legacy salesperson text are never an assignment source.
 const validId=id=>typeof id==='string'&&id.trim().length>0;
 const validRow=row=>validId(row?.customerId)&&Number.isSafeInteger(row.version)&&row.version>=0&&
   Array.isArray(row.employeeIds)&&row.employeeIds.every(validId)&&new Set(row.employeeIds).size===row.employeeIds.length;
 const assigned=(ctx,id)=>ctx.rows.get(id)?.employeeIds||[];
 const customerName=c=>window.MoshCustomerNames36.display(c)||c.id;
 function staffName(ctx,id){
   const name=ctx.staff.get(id);
   if(!name)return record(id)+' · '+local('لم يعد متاحاً','No longer eligible');
   return record(name)+(ctx.duplicates.has(norm(name))?' · '+record(id):'');
 }
 // Administration may manage customers without access to the Sales module.
 function masterAction(ctx,customer){
   if(!canManage()||!window.MoshMarketingCustomer25?.openFromAssignments||customer?.customerPrivate)return;
   const button=ctx.body.querySelector(customer?'[data-cc=editCustomer]':'[data-cc=newCustomer]');
   button.hidden=false;
   button.onclick=()=>{
     if(ctx.busy||!live(ctx)||!canManage()||!discard(ctx))return;
     dispose();
     window.MoshMarketingCustomer25.openFromAssignments(customer?.id);
   };
 }
 function assignmentList(ctx){
   if(!live(ctx))return;
   ctx.dirty=false;ctx.error.textContent='';
   ctx.body.innerHTML=`<label>${local('ابحث باسم العميل أو المندوب','Search by customer or sales rep')}<input type="search" autocomplete="off"></label>
     <div class="cc-row"><label class="cc-choice"><input type="checkbox">${local('العملاء غير المسندين فقط','Unassigned customers only')}</label>
       <button type="button" class="r35-ui-navigation" hidden data-cc="newCustomer">${local('إضافة عميل','Add customer')}</button></div>
     <div class="cc-list"></div>`;
   masterAction(ctx);
   const search=ctx.body.querySelector('[type=search]'),unassigned=ctx.body.querySelector('[type=checkbox]');
   const results=ctx.body.querySelector('.cc-list');
   search.value=ctx.query||'';unassigned.checked=!!ctx.unassigned;
   search.oninput=unassigned.onchange=()=>{
     ctx.query=search.value;ctx.unassigned=unassigned.checked;
     const q=norm(ctx.query);
     results.innerHTML=ctx.customers.map(c=>{
       const ids=assigned(ctx,c.id);
       if((ctx.unassigned&&(c.active===false||ids.some(id=>ctx.staff.has(id))))||(!ids.length&&c.active===false))return '';
       if(q&&!norm([customerName(c),c.id,...ids.map(id=>ctx.staff.get(id))].join(' ')).includes(q))return '';
       return `<button type="button" class="r35-ui-navigation" data-cc-client="${esc(c.id)}">
         <strong>${record(customerName(c))}</strong>${c.active===false?' · '+local('مؤرشف','Archived'):''}
         <small>${ids.length?ids.map(id=>staffName(ctx,id)).join('، '):local('غير مسند','Unassigned')}</small></button>`;
     }).join('')||(ctx.unassigned&&!q?local('لا يوجد عملاء غير مسندين.','No unassigned customers.'):local('لا يوجد عملاء مطابقون.','No matching customers.'));
   };
   results.onclick=e=>{
     const row=e.target.closest('[data-cc-client]');
     if(row)assignmentForm(ctx,row.dataset.ccClient);
   };
   search.oninput();search.focus();
 }
 async function loadAssignments(ctx,id){
   ctx.dirty=false;
   ctx.body.innerHTML=`<span role="status">${local('جارٍ تحميل الإسنادات…','Loading assignments…')}</span>`;
   await run(ctx,async()=>{
     const data=await api().request(assignmentRoute,{cache:'no-store'});
     if(!live(ctx))return;
     if(!Array.isArray(data?.employees)||!data.employees.every(e=>validId(e?.id)&&validId(e.name))||
        !Array.isArray(data.assignments)||!data.assignments.every(validRow))
       throw new Error(label('تعذّر قراءة إسنادات العملاء.','Could not read customer assignments.'));
     ctx.staff=new Map(data.employees.map(e=>[e.id,e.name]));
     ctx.rows=new Map(data.assignments.map(row=>[row.customerId,row]));
     if(ctx.staff.size!==data.employees.length||ctx.rows.size!==data.assignments.length)
       throw new Error(label('تكررت بعض السجلات. حدّث القائمة.','Duplicate records received. Refresh the list.'));
     const seen=new Set();
     ctx.duplicates=new Set();
     for(const name of ctx.staff.values()){
       const key=norm(name);
       if(seen.has(key))ctx.duplicates.add(key);
       seen.add(key);
     }
     ctx.customers=(state.customers||[]).filter(c=>validId(c.id)&&!c.deletedAt);
     if(id)assignmentForm(ctx,id);else assignmentList(ctx);
   });
   if(!live(ctx))return;
   if(ctx.error.textContent&&ctx.body.childElementCount){
     ctx.body.innerHTML=control('reload','إعادة المحاولة','Retry');
     ctx.body.querySelector('[data-cc=reload]').onclick=()=>void loadAssignments(ctx,id);
   }
   ctx.body.querySelector('[type=search]')?.focus();
 }
 function assignmentForm(ctx,customerId,saved=false){
   if(!live(ctx))return;
   const customer=ctx.customers.find(c=>c.id===customerId);
   if(!customer){ctx.body.innerHTML=local('العميل غير متاح. حدّث قائمة العملاء.','Customer unavailable. Refresh the customer list.');return}
   const row=ctx.rows.get(customerId),version=row?.version??0,original=new Set(assigned(ctx,customerId));
   const choices=new Set(original);
   if(customer.active!==false)for(const id of ctx.staff.keys())choices.add(id);
   ctx.dirty=false;ctx.error.textContent='';
   ctx.body.innerHTML=`<div class="cc-row"><h3>${record(customerName(customer))}</h3>
     <button type="button" class="r35-ui-navigation" hidden data-cc="editCustomer">${local('تعديل بيانات العميل','Edit customer')}</button>
     ${control('list','قائمة العملاء','Customer list')}</div>
     <small>${customer.active===false?local('العميل مؤرشف. يمكنك إزالة الإسناد فقط.','Archived customer. You can only remove assignments.'):
       local('اختر مندوباً أو أكثر ليتمكنوا من الاطلاع على العميل ومستندات المبيعات المرتبطة به. تبقى المعلومات الخاصة مخفية.','Select one or more reps to view the customer and linked sales documents. Private details stay hidden.')}</small>
     <label>${local('ابحث عن مندوب','Find a sales rep')}<input type="search" autocomplete="off"></label>
     <div class="cc-list">${[...choices].map(id=>`<label class="cc-choice"><input type="checkbox" value="${esc(id)}" ${original.has(id)?'checked':''}>${staffName(ctx,id)}</label>`).join('')}
       <small hidden>${choices.size?local('لا توجد نتائج.','No results.'):local('لا يوجد مندوبون متاحون للإسناد حالياً.','No eligible sales reps are available.')}</small></div>
     <small>${local('قبل الحفظ، تأكّد أن المندوبين المعنيين حفظوا مسوداتهم. ستتحدّث صفحاتهم تلقائياً.','Ask affected reps to save their drafts first. Their pages will refresh automatically.')}</small>
     <footer><span role="status"></span>${control('save','حفظ الإسناد','Save assignments')}</footer>`;
   masterAction(ctx,customer);
   const back=ctx.body.querySelector('[data-cc=list]'),save=ctx.body.querySelector('[data-cc=save]');
   const status=ctx.body.querySelector('[role=status]'),search=ctx.body.querySelector('[type=search]');
   const boxes=[...ctx.body.querySelectorAll('[type=checkbox]')],empty=ctx.body.querySelector('.cc-list > small');
   const selected=()=>boxes.filter(box=>box.checked).map(box=>box.value);
   back.onclick=()=>{if(!ctx.busy&&discard(ctx))assignmentList(ctx)};
   search.oninput=()=>{
     const q=norm(search.value);
     for(const box of boxes)box.parentElement.hidden=!norm(ctx.staff.get(box.value)||box.value).includes(q);
     empty.hidden=boxes.some(box=>!box.parentElement.hidden);
   };
   const changed=()=>{
     const ids=selected();
     ctx.dirty=ids.length!==original.size||ids.some(id=>!original.has(id));
     const unavailable=ids.some(id=>!ctx.staff.has(id));
     save.disabled=!ctx.dirty||unavailable;
     status.innerHTML=unavailable?local('أزل تحديد المندوب غير المتاح قبل الحفظ.','Deselect unavailable reps before saving.'):
       ids.length?local(`المحددون (${ids.length})`,`Selected (${ids.length})`):local('غير مسند','Unassigned');
   };
   for(const box of boxes)box.onchange=changed;
   search.oninput();changed();search.focus();
   if(saved)status.innerHTML=local('حُفظ الإسناد','Assignments saved');
   save.onclick=()=>{
     if(save.disabled||ctx.busy||!live(ctx))return;
     const employeeIds=selected();
     if(!employeeIds.length&&original.size&&!window.confirm(label('إزالة آخر إسناد؟ سيفقد المندوبون حق الاطلاع على العميل ومستنداته المرتبطة.','Remove the last assignment? Reps will lose access to this customer and linked documents.')))return;
     void run(ctx,async()=>{
       let result;
       try{
         result=await api().request(assignmentRoute,{method:'POST',body:{customerId,employeeIds,version}});
         if(!live(ctx))return;
         if(!validRow(result)||result.customerId!==customerId||result.version<=version||
            result.employeeIds.length!==employeeIds.length||!result.employeeIds.every(id=>employeeIds.includes(id)))
           throw new Error(label('لم يتأكد الحفظ. حدّث الإسناد للتحقق.','Save not confirmed. Refresh to check.'));
       }catch(error){
         if(!live(ctx))return;
         if(error.status===409)error.message=label('تغيّر الإسناد أثناء التعديل. حدّثه وراجع الأسماء قبل الحفظ.','Assignments changed. Refresh and review the names before saving.');
         if(![401,403,422].includes(error.status)){
           save.innerHTML=local('تحديث الإسناد','Refresh assignments');
           save.onclick=()=>{if(live(ctx)&&!ctx.busy&&discard(ctx))void loadAssignments(ctx,customerId)};
           for(const box of boxes)box.disabled=true;
         }
         throw error;
       }
       ctx.rows.set(customerId,result);
       assignmentForm(ctx,customerId,true);
     },true);
   };
 }
 async function open(customerId='',onSaved,assigning=false){
   if(active||!(assigning?canAssign():allowed()))return;
   const d=document.createElement('dialog');
   d.id='moshCustomerContacts';d.setAttribute('aria-labelledby','ccHeading');
   if(assigning)d.classList.add('cc-assignments');
   d.innerHTML=`<header><h2 id="ccHeading">${assigning?local('توزيع العملاء على المندوبين','Assign customers to sales reps'):title()}</h2>${control('close','إغلاق','Close')}</header>
     <div role="alert"></div><div class="cc-body"></div>`;
   const ctx={d,owner:user().id,assigning,rights:profileRights(),onSaved,fromList:!customerId,close:d.querySelector('[data-cc=close]'),
     body:d.querySelector('.cc-body'),error:d.querySelector('[role=alert]')};
   active=ctx;
   ctx.close.onclick=()=>{if(!ctx.writing&&discard(ctx))dispose()};
   d.addEventListener('keydown',e=>e.stopPropagation());
   d.oncancel=e=>{e.preventDefault();ctx.close.onclick()};
   d.onclose=()=>{if(active===ctx)dispose()};
   document.body.append(d);d.showModal();
   if(assigning)await loadAssignments(ctx,customerId);
   else if(customerId)await details(ctx,customerId);
   else await list(ctx);
 }
 document.addEventListener('click',e=>{
   const assignment=e.target.closest?.('[data-customer-assignment]');
   if(assignment&&!e.defaultPrevented)return void open(assignment.dataset.customerAssignment,null,true);
   const b=e.target.closest?.('[data-customer-contacts]');
   if(!b||e.defaultPrevented||active)return;
   if(profile?.page.contains(b)&&(profile.busy||!discard(profile)))return;
   void open(b.dataset.customerContacts,b.closest('#marketingExecContentV33')?.querySelector('[data-survey-editor]')?.survey?.contactSaved);
 });
 for(const event of ['mosh:session-expired','mosh:logout-complete','mosh:section-enter'])document.addEventListener(event,dispose);
 for(const event of ['mosh:session-expired','mosh:logout-complete'])document.addEventListener(event,closeProfile);
 for(const event of ['mosh:refreshed','mosh:saved'])document.addEventListener(event,concealOpenViews);
 document.addEventListener('mosh:section-enter',e=>{if(e.detail?.app!=='sales')closeProfile()});
 document.addEventListener('mosh:permissions-applied',()=>{
   if(active&&!live(active))dispose();
   if(!canAssign())document.querySelectorAll('[data-customer-assignment]').forEach(node=>node.remove());
   if(!profile||profile.rights===profileRights())return;
   if(!currentProfile(profile)){closeProfile();return}
   dispose();
   privateSummary(profile.page.parentElement,{id:profile.id,name:profile.name});
 });
 window.addEventListener('beforeunload',event=>{
   if(profile?.page.isConnected&&profile.dirty){event.preventDefault();event.returnValue=''}
 });
 window.MoshCustomerContacts={button,open,privateSummary,setupCreation,setupPrivacyAction,assignmentButton};
})();
