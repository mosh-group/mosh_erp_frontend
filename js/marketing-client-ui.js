// The employee board, the marketing profile and the cross-department tracker
// have separate permissions. All record access stays with the existing APIs.
(function(){
 'use strict';
 const account=()=>window.MoshApi?.user||window.MoshAuth37?.current?.();
 const granted=action=>window.MoshAuth37?.canModule?.('marketing',action)===true;
 const accessible=u=>!!u&&u.active!==false&&!u.mustChange&&!u.marketingTasksOnly&&(u.isRoot||granted('view'));
 const canEdit=()=>{const u=account();return !!(accessible(u)&&(u.isRoot||granted('edit')))};
 const canRead=()=>{const u=account();return !!(accessible(u)&&(u.isRoot||granted('details')&&(granted('list')||granted('edit'))))};
 const canTrack=()=>{const u=account();return !!(accessible(u)&&(u.isRoot||u.canTrackMarketingCustomers===true))};
 const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
 const local=(value,english)=>window.MoshLanguage?.markup(value,english)??esc(value);
 const icons={
   people:'<circle cx="9" cy="7.5" r="3.5"/><path d="M2 20v-1.5A4.5 4.5 0 0 1 6.5 14h5a4.5 4.5 0 0 1 4.5 4.5V20M16 4a3.5 3.5 0 0 1 0 7M18.5 14a4.6 4.6 0 0 1 3.5 4.5V20"/>',
   tasks:'<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M9 2v4h6V2M7 14l3 3 7-7"/>',
   plan:'<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M7.5 2.5v5M16.5 2.5v5M3 10h18m-13 5 3 2.5 5-4.5"/>',
   follow:'<path d="m5 3 3-.5 2.5 5.4L8 10.5c1.1 2.7 3 4.5 5.5 5.5l2.6-2.5 5.4 2.5-.5 3c-.2 1.8-1.8 2.6-3.4 2.3C9.5 20 4 14.5 2.7 6.4 2.4 4.8 3.3 3.3 5 3Z"/>',
   arrow:'<path d="M20 12H4m7 7-7-7 7-7"/>',
   guide:'<path d="M12 6C10 4 6 3 2 4v15c4-1 8 0 10 2 2-2 6-3 10-2V4c-4-1-8 0-10 2v15"/>',
   discovery:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 10h6M10 7v6"/>',
   notes:'<path d="M4 3h16v12l-6 6H4zM14 21v-6h6M8 8h8M8 12h4"/>',
   save:'<path d="M3 4a1 1 0 0 1 1-1h12l5 5v12l-1 1H4l-1-1ZM7 3v6h9V3M7 21v-8h10v8"/>'
 };
 const icon=name=>icons[name]?`<svg class="mk-client-icon mk-icon-${name}" viewBox="0 0 24 24" aria-hidden="true" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round">${icons[name]}</svg>`:'';
 const workButton=c=>canTrack()?`<button type="button" class="mk33-btn r35-ui-navigation" data-r29="${c?'customer-work':'customers'}" data-id="${esc(c?.id)}">${icon('tasks')}${c?local('مهام العميل عبر الأقسام','Tasks across departments'):local('متابعة أعمال العملاء','Track customer work')}</button>`:'';
 function employeeActions(){
   if(!accessible(account()))return '';
   const assigned=window.MoshSurvey?.canUseAssigned?.()===true;
   return (assigned?`<button type="button" class="btn r35-ui-navigation" data-client-surveys>${icon('notes')}${local('استبيانات العملاء','Customer surveys')}</button>`:'')
     +(canRead()?`<button type="button" class="btn r35-ui-navigation" data-client-profiles>${icon('people')}${local('ملفات العملاء','Customer profiles')}</button>`:'')
     +(window.MoshCustomerContacts?.button()||'')
     +workButton();
 }
 function employeeOpen(){
   const app=document.querySelector('#marketingApp.auth38-task-only.mk-client-open');
   return !!app&&app.dataset.mkClientOwner===String(account()?.id)&&canRead();
 }
 function backButton(){
   return employeeOpen()?`<button type="button" class="mk33-btn r35-ui-navigation" data-client-back>${local('العودة لمهامي','Back to my tasks')}</button>`:'';
 }
 function closeEmployee(){
   const app=document.querySelector('#marketingApp.mk-client-open');
   if(!app)return;
   app.classList.remove('mk-client-open');
   delete app.dataset.mkClientOwner;
   app.querySelector('#marketingExecV33')?.classList.remove('mk33-show');
 }
 function meter(id,percent,mode='list'){
   const label=mode==='guide'?local('اكتمال دليل العميل','Customer guide completion'):local('اكتمال الملف','Profile completion');
   const color=percent>=95?'high':percent>=50?'mid':'low';
   return `<button type="button" class="mk-client-meter mk-client-${mode} mk-client-${color} r35-ui-navigation" data-client-progress="${esc(id)}" aria-haspopup="dialog">
     <span class="${mode==='list'?'mk-client-sr':''}">${label}</span>
     <span class="mk33-progress"><i style="width:${percent}%"></i></span><bdi dir="ltr">${percent}%</bdi>
     <span class="mk-client-sr">${local('عرض تفاصيل الاكتمال','View completion details')}</span>
   </button>`;
 }
 function closeSummary(){
   const d=document.getElementById('mkClientProgress');
   if(d){d.close();d.remove()}
 }
 function showSummary(id){
   const data=window.MoshMarketingV33.completion(id);
   if(!data)return;
   closeSummary();
   const dlg=document.createElement('dialog');
   dlg.id='mkClientProgress';
   dlg.setAttribute('aria-labelledby','mkClientTitle');
   const list=items=>items.length?'<ul>'+items.map(item=>'<li>'+item+'</li>').join('')+'</ul>':'';
   function block(view,title,total,missing,info){
     const action=missing?`<button type="button" data-client-jump="${view}">${local('فتح','Open')} ${icon('arrow')}</button>`:'';
     return `<section><div><strong>${icon(view)}${title}</strong><bdi>${total}</bdi>${action}</div>${info}</section>`;
   }
   const {name,pct,questions,unanswered,guideTotal,missingGuide,plan,points}=data;
   const score=(completed,total,max)=>`<bdi dir="ltr">${completed}/${total}</bdi> · ${local('الوزن','Weight')} ${max}%`;
   dlg.innerHTML=`<header><div><h2 id="mkClientTitle">${local('اكتمال الملف','Profile completion')} · <bdi dir="ltr">${pct}%</bdi></h2><div data-mosh-record>${esc(name)}</div></div>
      <button type="button" data-client-close>${local('إغلاق','Close')}</button></header>
      ${block('discovery',local('استبيان العميل','Customer survey'),score(questions-unanswered.length,questions,40),unanswered.length,
        unanswered.length?`<p>${local('أسئلة بلا إجابة','Unanswered questions')}</p>`+list(unanswered.map(esc)):'')}
      ${block('guide',local('دليل العميل','Customer guide'),score(guideTotal-missingGuide.length,guideTotal,30),missingGuide.length,
        missingGuide.length?`<p>${local('حقول غير مكتملة','Missing fields')}</p>`+list(missingGuide.map(k=>local(k))):'')}
      ${block('plan',local('أحدث خطة تسويقية','Latest marketing plan'),`<bdi dir="ltr">${points}/30</bdi>`,points<30,
        `<p>${plan}${points<30?' · '+local('تكتمل نقاط الخطة عند اعتمادها','Approval gives the plan full points'):''}</p>`)}`;
   dlg.querySelector('[data-client-close]').onclick=closeSummary;
   const owner=account()?.id;
   dlg.querySelectorAll('[data-client-jump]').forEach(btn=>btn.onclick=()=>{
     closeSummary();
     if(!owner||owner!==account()?.id||!accessible(account()))return;
     const view=btn.dataset.clientJump;
     window.MoshMarketingV33.pickAndOpen(id,view);
     const root=document.getElementById('marketingExecContentV33');
     const field=view==='guide'?'[data-guide]':view==='discovery'?'[data-answer]':null;
     const target=field&&[...root.querySelectorAll(field)].find(input=>!input.value.trim());
     target?.focus({preventScroll:true});
     (target||root).scrollIntoView({block:target?'center':'start'});
   });
   dlg.addEventListener('close',()=>dlg.remove(),{once:true});
   document.body.append(dlg);
   dlg.showModal();
 }
 document.addEventListener('click',event=>{
   const b=event.target.closest?.('[data-client-progress],[data-client-profiles],[data-client-back],[data-client-surveys]');
   if(!b||b.disabled||!b.closest('#marketingApp.active'))return;
   if(b.hasAttribute('data-client-surveys')){
     if(accessible(account())&&window.MoshSurvey?.canUseAssigned?.())window.MoshSurvey.openAssigned();
   }else if(b.hasAttribute('data-client-profiles')){
     if(!canRead())return;
     const app=b.closest('#marketingApp');
     app.dataset.mkClientOwner=String(account().id);
     app.classList.add('mk-client-open');
     window.MoshMarketingV33.openDashboard();
   }else if(b.hasAttribute('data-client-back')){
     closeEmployee();
     window.MoshPermissions38.renderMine('marketing');
   }else if(accessible(account()))showSummary(b.dataset.clientProgress);
 });
 document.addEventListener('mosh:section-enter',()=>{closeSummary();closeEmployee()});
 document.addEventListener('mosh:permissions-applied',()=>{closeSummary();if(!employeeOpen())closeEmployee()});
 window.MoshMarketingClientUI={canEdit,canTrack,employeeActions,employeeOpen,closeEmployee,backButton,workButton,icon,meter};
})();
