// Survey managers can review edit requests without loading the customer's answers.
(function(){
 'use strict';
 const api=()=>window.MoshApi;
 const owner=()=>api()?.user?.id;
 const route='/marketing/surveys/';
 const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
 const local=(ar,en)=>window.MoshLanguage?.markup(ar,en)??esc(ar);
 const control=(name,ar,en,primary='')=>`<button type="button" class="r35-ui-navigation ${primary}" data-review="${name}">${local(ar,en)}</button>`;
 const record=value=>`<bdi data-mosh-record>${esc(value)}</bdi>`;
 function time(value){
   const date=new Date(value);
   return Number.isFinite(+date)?date.toLocaleString(window.MoshLanguage?.locale()||'ar-SY',{dateStyle:'medium',timeStyle:'short'}):'—';
 }
 // This is only a hint to avoid loading the manager endpoint for ordinary
 // users. The server verifies the original appointment on every request.
 function manager(){
   const u=api()?.user;
   const primary=typeof state==='undefined'?null:state.departmentManagers?.['التسويق'];
   return !!(u&&u.active!==false&&!u.mustChange&&(u.isRoot||u.employeeId&&String(primary)===String(u.employeeId)));
 }
 let current,entry,sequence=0;
 const live=ctx=>current===ctx&&ctx.owner===owner()&&ctx.dialog.open;
 const get=(key,params)=>api().request(route+key+(params?'?'+new URLSearchParams(params):''),{cache:'no-store'});
 const post=(key,body)=>api().request(route+key,{method:'POST',body});
 function dispose(){
   if(current){current.dialog.close();current.dialog.remove();current=null}
 }
 function dialog(title){
   if(current?.busy)return null;
   dispose();
   const d=document.createElement('dialog');
   d.id='mkSurveyReview';
   d.setAttribute('aria-labelledby','mkSurveyReviewHeading');
   d.innerHTML=`<header><h2 id="mkSurveyReviewHeading">${title}</h2>${control('close','إغلاق','Close')}</header>
     <div class="mk-review-error" role="alert"></div><div class="mk-review-body"></div>`;
   const ctx={owner:owner(),dialog:d,body:d.querySelector('.mk-review-body'),error:d.querySelector('.mk-review-error'),busy:false};
   current=ctx;
   d.addEventListener('keydown',e=>e.stopPropagation());
   d.addEventListener('cancel',e=>{if(ctx.busy)e.preventDefault()});
   d.addEventListener('close',()=>{if(current===ctx)current=null;d.remove()},{once:true});
   d.querySelector('[data-review=close]').onclick=dispose;
   document.body.append(d);
   d.showModal();
   return ctx;
 }
 async function load(ctx,work,writing=false){
   if(!ctx||!live(ctx)||ctx.busy)return;
   ctx.busy=true;
   ctx.error.textContent='';
   ctx.dialog.setAttribute('aria-busy','true');
   const controls=[...ctx.dialog.querySelectorAll('button:not(:disabled)')];
   controls.forEach(b=>{if(writing||b.dataset.review!=='close')b.disabled=true});
   if(!writing&&!ctx.body.childElementCount)ctx.body.innerHTML=local('جارٍ التحميل…','Loading…');
   try{await work()}
   catch(error){
     if(!live(ctx))return;
     if(!ctx.body.childElementCount)ctx.body.replaceChildren();
     if([401,403].includes(error.status)){ctx.body.replaceChildren();entry?.remove()}
     ctx.error.textContent=error.message||'تعذّر تحميل بيانات الاستبيان.';
   }finally{
     ctx.busy=false;
     ctx.dialog.removeAttribute('aria-busy');
     controls.forEach(b=>{b.disabled=false});
   }
 }
 function badge(count){
   const el=entry?.querySelector('bdi');
   if(el)el.textContent=String(count);
 }
 async function mount(actions){
   if(!actions||!manager())return;
   const who=owner(),token=++sequence;
   const b=document.createElement('button');
   entry=b;
   b.type='button';b.className='mk33-btn r35-ui-navigation';b.id='mkSurveyRequests';
   b.innerHTML=local('طلبات تعديل الاستبيانات','Survey edit requests')+' <bdi aria-live="polite">…</bdi>';
   b.onclick=()=>requests();
   actions.append(b);
   try{
     const result=await get('requests');
     if(who!==owner()||token!==sequence||!manager())return;
     badge(result.requests.length);
   }catch(error){
     if([401,403].includes(error.status))b.remove();
     else if(who===owner()&&token===sequence)badge('—');
   }
 }
 function requests(){
   if(!manager())return;
   ++sequence;
   const ctx=dialog(local('طلبات تعديل الاستبيانات','Survey edit requests'));
   if(!ctx)return;
   function render(rows){
     badge(rows.length);
     ctx.body.innerHTML=`<div class="mk-review-actions">${control('refresh','تحديث','Refresh')}</div><p role="status"></p>`;
     ctx.body.querySelector('button').onclick=reload;
     if(!rows.length){
       ctx.body.querySelector('p').innerHTML=local('لا توجد طلبات تعديل معلّقة.','No pending edit requests.');
       return;
     }
     for(const row of rows){
       const card=document.createElement('article');
       card.innerHTML=`<h3>${record(row.customerName)}</h3><p>${record(row.requestedBy)} · ${record(time(row.requestedAt))}</p>
         ${row.reason?`<div class="mk-review-text">${record(row.reason)}</div>`:''}
         <div class="mk-review-actions">${control('profile','فتح الملف','Open profile')}
         ${row.canDecide===false?local('يحتاج طلبك إلى قرار مسؤول آخر.','Your request requires another reviewer.'):
           control('approve','السماح بالتعديل','Allow editing','mk-review-primary')+control('reject','رفض الطلب','Decline request')}</div>`;
       const open=card.querySelector('[data-review=profile]');
       const client=state.customers?.find(c=>String(c.id)===String(row.customerId));
       if(!client)open.remove();
       else open.onclick=()=>{
         if(!live(ctx))return;
         dispose();window.MoshMarketingV33.pickAndOpen(row.customerId,'discovery');
       };
       for(const decision of card.querySelectorAll('[data-review=approve],[data-review=reject]')){
         decision.onclick=()=>{
           ctx.body.querySelector('.mk-review-confirm')?.remove();
           const action=decision.dataset.review;
           const approve=action==='approve';
           const form=document.createElement('form');form.className='mk-review-confirm';
           form.innerHTML=`<label>${local('ملاحظة للموظف (اختياري)','Message for the employee (optional)')}<textarea maxlength="1000" rows="2"></textarea></label>
             <div class="mk-review-actions"><button class="mk-review-primary r35-ui-navigation" type="submit">${approve?local('تأكيد فتح التعديل','Confirm access'):local('تأكيد الرفض','Confirm decline')}</button>
             ${control('cancel','إلغاء','Cancel')}</div>`;
           form.querySelector('[data-review=cancel]').onclick=()=>form.remove();
           form.onsubmit=e=>{
             e.preventDefault();
             void load(ctx,async()=>{
               const {customerId,_version}=row;
               const reason=form.querySelector('textarea').value.trim();
               const result=await post('lock',{customerId,_version,action,...(reason?{reason}:{})});
               if(!live(ctx))return;
               render(rows.filter(r=>r!==row));
               ctx.body.querySelector('p').innerHTML=record(row.customerName)+' · '+(approve?
                 local('فُتح التعديل','Editing allowed'):local('رُفض الطلب','Request declined'));
               if(client&&Number(client._version)<Number(result._version)){
                 const fresh=await api().request('/customers/'+encodeURIComponent(customerId),{cache:'no-store'});
                 if(ctx.owner===owner())api().acceptCreatedCustomer(fresh,ctx.owner);
               }
             },true);
           };
           card.append(form);form.querySelector('textarea').focus();
         };
       }
       ctx.body.append(card);
     }
   }
   function reload(){
     return load(ctx,async()=>{
       const result=await get('requests');
       if(live(ctx))render(result.requests);
     });
   }
   return reload();
 }
 async function history(customerId,name,_version,onRestored){
   const ctx=dialog(local('سجل النسخ','Version history')+' · '+record(name));
   if(!ctx)return;
   const caption=v=>record(time(v.createdAt))+' · '+record(v.actor);
   function list(versions){
     ctx.body.innerHTML=versions.length?`<p>${local('كل نسخة تعرض الاستبيان قبل التغيير المذكور.','Each entry shows the survey before that change.')}</p>`:
       `<p>${local('لم تُحفظ نسخ سابقة لهذا الاستبيان.','There are no previous versions of this survey.')}</p>`;
     for(const version of versions){
       const card=document.createElement('article');
       card.innerHTML=`<h3>${caption(version)}</h3><div class="mk-review-actions">
         <bdi dir="ltr">${Number(version.answeredCount)}/${Number(version.questionCount)}</bdi>
         ${local('أسئلة مجاب عنها','questions answered')}${control('preview','معاينة النسخة','Preview version')}</div>`;
       card.querySelector('button').onclick=()=>load(ctx,async()=>{
         const {version:full}=await get('history',{customerId,versionId:version.id});
         if(!live(ctx))return;
         const c={name,marketingProfile:{surveyName:full.surveyName}};
         ctx.body.innerHTML=`<div class="mk-review-actions">${control('back','النسخ السابقة','All versions')}
           ${control('restore','استعادة هذه النسخة','Restore this version','mk-review-primary')}</div>
           <p>${caption(full)}</p><h3>${record(full.surveyName||name)}</h3>
           ${full.questions.map((q,i)=>`<article><strong>${i+1}. ${record(window.MoshSurvey?.text?.(q.question,c)??q.question)}</strong>
             <p class="mk-review-text">${q.answer?record(q.answer):local('بلا إجابة','No answer')}</p>
             ${q.internalNote?`<small>${local('ملاحظة داخلية','Internal note')} · ${record(q.internalNote)}</small>`:''}</article>`).join('')}`;
         ctx.dialog.scrollTop=0;
         ctx.body.querySelector('[data-review=back]').onclick=()=>list(versions);
         ctx.body.querySelector('[data-review=restore]').onclick=()=>{
           if(ctx.body.querySelector('.mk-review-confirm'))return;
           const warning=document.createElement('div');warning.className='mk-review-confirm';
           warning.innerHTML=`<p>${local('ستُستبدل الأسئلة والأجوبة وإعدادات الاستبيان بالنسخة المعروضة. يُحفظ الوضع الحالي في السجل ويُلغى رابط المشاركة السابق. لا تتغير حالة القفل.',
            'This replaces survey settings, questions and answers. The current saved version remains in history. The previous link is revoked and the lock stays as it is.')}</p>
             <div class="mk-review-actions">${control('confirm','تأكيد الاستعادة','Confirm restore','mk-review-primary')}${control('cancel','إلغاء','Cancel')}</div>`;
           ctx.body.querySelector('.mk-review-actions').after(warning);
           warning.querySelector('[data-review=cancel]').onclick=()=>warning.remove();
           warning.querySelector('[data-review=confirm]').onclick=()=>load(ctx,async()=>{
             const result=await post('restore',{customerId,versionId:version.id,_version});
             if(!live(ctx))return;
             ctx.body.innerHTML=`<p role="status">${local('تمت استعادة النسخة.','Survey restored.')}</p>`;
             await onRestored?.(result);
             if(live(ctx))dispose();
           },true);
         };
       });
       ctx.body.append(card);
     }
   }
   await load(ctx,async()=>{
     const result=await get('history',{customerId});
     if(live(ctx))list(result.versions);
   });
 }
 for(const event of ['mosh:logout-complete','mosh:session-expired','mosh:section-enter'])document.addEventListener(event,dispose);
 document.addEventListener('mosh:permissions-applied',()=>{
   if(current&&current.owner!==owner())dispose();
   if(!manager()){entry?.remove();dispose()}
 });
 window.MoshSurveyReview={mount,history};
})();
