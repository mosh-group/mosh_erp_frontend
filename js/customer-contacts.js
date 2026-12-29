// Both teams share this limited projection. The internal opinion never enters
// a general customer record, marketing brief, generated survey or local storage.
(function(){
 'use strict';
 const api=()=>window.MoshApi;
 const user=()=>api()?.user;
 const allowed=()=>!!(user()?.active!==false&&!user()?.mustChange&&user()?.canUseCustomerContacts===true);
 const route='/customer-contacts';
 const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
 const local=(ar,en)=>window.MoshLanguage?.markup(ar,en)??esc(ar);
 const label=(ar,en)=>document.documentElement.lang==='en'?en:ar;
 // These actions use the scoped contact endpoint, not generic marketing edits.
 const control=(key,ar,en)=>`<button type="button" class="r35-ui-navigation" data-cc="${key}">${local(ar,en)}</button>`;
 const title=()=>local('التواصل ورأي المبيعات','Contacts and sales feedback');
 const record=value=>`<bdi data-mosh-record>${esc(value)}</bdi>`;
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
 function privacyToggle(creating,checked){
   const label=local('إخفاء معلومات العميل','Hide customer details');
   const note=creating?local('يظهر اسم العميل فقط وتُحفظ المعلومات المُدخلة.','Only the customer name is shown. Any details you enter are saved.'):
     local('يرى مدير المبيعات والأدمن وحدهما التفاصيل الخاصة. يشمل الإخفاء بيانات الفوترة، ولن تتمكن المحاسبة من تعديلها حتى تُظهرها مجدداً. يبقى استبيان التسويق متاحاً.','Only the Sales manager and admins can view private details. Hiding billing details also prevents Accounting from editing them until you restore visibility. Marketing can still use the survey.');
   return `<label class="cc-private"><input type="checkbox" ${creating?'id="newCustomerPrivate"':'name="customerPrivate"'} ${checked?'checked':''}>${label}<small>${note}</small></label>`;
 }
 function setupCreation(host){
   if(host.id!=='salesDynamic'||!allowed()||!user().canManageCustomerPrivacy)return;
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
 function privateSummary(host,c){
   const access=user()?.canManageCustomerPrivacy||user()?.isRoot||user()?.roleId==='role_admin';
   host.innerHTML=`<div class="panel">
     <div class="toolbar"><button class="btn" onclick="salesList('customergroup')">${local('رجوع','Back')}</button><h3>${record(c.name)}</h3></div>
     <div class="customer-form-section cc-private-heading"><h4>${local('عميل خاص · المعلومات مخفية','Private customer · Details hidden')}</h4>
       ${access?button(c.id):''}</div></div>`;
 }
 function privateDetails(data){
   if(!data.customerPrivate||!data.canViewPrivate||!data.privateDetails)return '';
   const labels={legalName:['الاسم القانوني','Legal name'],industry:['مجال العمل','Industry'],website:['الموقع الإلكتروني','Website'],
     country:['الدولة','Country'],city:['المدينة','City'],address:['العنوان','Address'],salesperson:['موظف المبيعات','Salesperson'],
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
 const live=ctx=>ctx===active&&ctx.owner===user()?.id&&ctx.d.open&&allowed();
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
     const norm=value=>String(value||'').trim().toLowerCase().replace(/[أإآ]/g,'ا').replace(/[\u064B-\u065F]/g,'');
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
   const {customerId,_version,canEdit,canEditOpinion}=data;
   const privateOnly=data.customerPrivate&&!data.canViewPrivate;
   const privacy=!!(user().canManageCustomerPrivacy&&data.canManageCustomerPrivacy);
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
     for(const row of extras.children){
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
           const fresh=await api().request('/customers/'+encodeURIComponent(customerId),{cache:'no-store'});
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
       await ctx.onSaved?.(saved,_version);
     },true);
   };
 }
 async function open(customerId='',onSaved){
   if(active||!allowed())return;
   const d=document.createElement('dialog');
   d.id='moshCustomerContacts';d.setAttribute('aria-labelledby','ccHeading');
   d.innerHTML=`<header><h2 id="ccHeading">${title()}</h2>${control('close','إغلاق','Close')}</header>
     <div role="alert"></div><div class="cc-body"></div>`;
   const ctx={d,owner:user().id,onSaved,fromList:!customerId,close:d.querySelector('[data-cc=close]'),
     body:d.querySelector('.cc-body'),error:d.querySelector('[role=alert]')};
   active=ctx;
   ctx.close.onclick=()=>{if(!ctx.writing&&discard(ctx))dispose()};
   d.addEventListener('keydown',e=>e.stopPropagation());
   d.oncancel=e=>{e.preventDefault();ctx.close.onclick()};
   d.onclose=()=>{if(active===ctx)dispose()};
   document.body.append(d);d.showModal();
   if(customerId)await details(ctx,customerId);
   else await list(ctx);
 }
 document.addEventListener('click',e=>{
   const b=e.target.closest?.('[data-customer-contacts]');
   if(!b||e.defaultPrevented||active)return;
   void open(b.dataset.customerContacts,b.closest('#marketingExecContentV33')?.querySelector('[data-survey-editor]')?.survey?.contactSaved);
 });
 for(const event of ['mosh:session-expired','mosh:logout-complete','mosh:section-enter'])document.addEventListener(event,dispose);
 document.addEventListener('mosh:permissions-applied',()=>{if(active&&!live(active))dispose()});
 window.MoshCustomerContacts={button,open,privateSummary,setupCreation};
})();
