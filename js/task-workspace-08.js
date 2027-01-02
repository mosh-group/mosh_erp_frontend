/* Revision 08: shared task presentation. Native records, controls and handlers stay authoritative. */
(()=>{'use strict';
 if(window.MoshTaskWorkspace08)return;
 const $=(s,r=document)=>r.querySelector(s),all=(s,r=document)=>Array.from(r.querySelectorAll(s));
 const make=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
 const set=(n,value)=>{const v=String(value??'');if(n&&n.textContent!==v)n.textContent=v;};
 const setLinks=(n,value)=>window.MoshLinkText?window.MoshLinkText.set(n,value):set(n,value);
 const setUi=(n,value,english)=>{if(window.MoshLanguage)window.MoshLanguage.setText(n,value,english);else set(n,value);};
 const nodeUi=(tag,cls,value)=>{const n=make(tag,cls);setUi(n,value);return n;};
 const attrUi=(n,name,value,english)=>{if(window.MoshLanguage)window.MoshLanguage.setAttribute(n,name,value,english);else if(n.getAttribute(name)!==String(value))n.setAttribute(name,value);};
 const e=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const uiLabel=(value,english)=>window.MoshLanguage?.markup(value,english)??e(value);
 const englishLabel=value=>window.MoshLanguage?.translation(value)??value;
 const assignmentReason='التنفيذ متاح للمسؤول عن المهمة: ';
 const reasonEnglish=value=>String(value??'').startsWith(assignmentReason)?'Only the task assignee can perform the task: '+String(value).slice(assignmentReason.length):undefined;
 const button=(label,fn)=>{const b=nodeUi('button','btn r35-ui-navigation',label);b.type='button';b.addEventListener('click',fn);return b;};
 const records=new WeakMap();let frame=0;
 const task=id=>{try{return (state.salesTasks||[]).find(t=>String(t.id)===String(id));}catch(_){return null;}};
 function permitted(el){
  if(!el||!el.isConnected||el.hidden||el.classList.contains('mosh-auth-hidden'))return false;
  for(let p=el;p&&p!==document.body;p=p.parentElement){if(p.hidden||p.classList.contains('mosh-auth-hidden')||p.style.display==='none')return false;}
  return true;
 }
 // Use the native control when this view renders one, or the same inbox action for execution.
 const workflowHandlers={employeeReceiveTask:'receive',employeeStartTask:'start',employeePauseTask:'pause',employeeSubmitTask:'finish',managerFinishAndInvoice:'approve',managerFinishPackageSubTask:'approve',finishSubTask:'approve',finishAllTask:'follow-up',managerReturnTask:'return'};
 function workflowApp(t){
  const department=t.sharedDepartment||t.department;
  try{const entry=Object.entries(PRODUCTIVE_DEPARTMENTS).find(([,v])=>v.department===department);if(entry)return entry[0];}catch(_){}
  return window.MoshAuth37?.departmentApp?.(department)||({'الخدمات الإدارية':'logistics','المهمات':'tasks'})[department]||'';
 }
 function workflowActions(r){
  const t=task(r.id),auth=window.MoshAuth37,app=t&&workflowApp(t);
  if(!t||t.status!=='in_progress'||t.pendingManagerDistribution||t.keyAccountFlow?.status==='pending'||!app||!auth?.current?.())return [];
  const reviewing=window.MoshTaskFollowUp?.canTimeReview?.(t)&&window.MoshWorkdesk50?.allowed(t);
  if(!reviewing&&window.MoshTaskFollowUp?.decision(t))return [];
  const social=window.MoshSocialSubtask,assignment=social?.marketingAssignment?.(t);
  const personal=window.MoshPersonalTask?.owns?.(t);
  if(!assignment&&!personal&&(!auth.canModule?.(app,'view','work')||!auth.canModule?.(app,'details','work')))return [];
  const model=window.MoshReceiptModel49,group=model?.category(t)||({new:'new',received:'active',working:'active',paused:'active',submitted:'review'})[t.employeeState||'new'];
  const mine=!!window.MoshEmployeeTasks41?.isMine?.(t),state=t.employeeState||'new',waiting=model?.label(t)?.includes('بانتظار البدء');
  const socialTitle=t.handoffAvailable&&t.socialFlow?.publishingQueue?null:social?.entry(t);
  const managed=social?.pending(t),reviewOnly=window.MoshTaskFollowUp?.requiresReview?.(t);
  const canExecute=mine&&(personal||social?.marketingAssignment?.(t,'status')||auth.canModule(app,'status','work'));
  const executionKinds=(managed&&(social.handoffOnly(t)||!mine||(assignment&&!canExecute))?[]:group==='new'?['receive']:group!=='active'?[]:
   state==='working'?['pause','finish']:state==='paused'&&!waiting?['start','finish']:['start']).filter(kind=>kind!=='finish'||!reviewOnly);
  const eligible=kind=>{
   if((managed||reviewOnly)&&['finish','approve','return','follow-up'].includes(kind))return false;
   if(kind==='follow-up')return app==='tasks'&&state==='finished'&&auth.canModule(app,'approve','work');
   if(kind==='approve'||kind==='return')return group==='review'&&auth.canModule(app,'approve','work');
   return canExecute&&executionKinds.includes(kind);
  };
  const inbox=window.MoshTaskInbox49,result=new Map(),busy=!!inbox?.isBusy?.(r.id);
  const share=social?.myShare?.(t);
  if(share)result.set(share.command,{kind:share.command,label:share.label[0],english:share.label[1],primary:share.state!=='working',disabled:busy,share:true});
  const shortcuts=socialTitle?social.queueActions?.(t)||[]:[];
  if(socialTitle&&!social.revisionOnly?.(t,shortcuts))result.set('social',{kind:'social',label:socialTitle[0],english:socialTitle[1],primary:!share||share.state==='working',disabled:busy});
  for(const [kind,[label,english]] of shortcuts){
   if(t.handoffAvailable&&kind==='reroute')continue;
   result.set(kind,{kind,label,english,primary:false,disabled:busy,socialCommand:kind});
  }
  const labels={receive:window.MoshTaskFollowUp?.receiptLabel?.(t)||'استلام المهمة',start:state==='paused'&&!waiting?'استئناف التنفيذ':'بدء التنفيذ',pause:'إيقاف مؤقت',finish:inbox?.needsMarketingApproval?.(t)?'إنهاء أو إرسال للنشر':'إنهاء المهمة',return:'إعادة للتعديل'};
  if(reviewing){
   // Keep review decisions separate from execution. Never inherit generic
   // complete, receive or manager controls from a hidden employee card.
   const kind=state==='working'?'pause':'start';
   const control={kind,label:labels[kind],primary:kind==='start',disabled:busy,reviewClock:true};
   return [control,...result.values()];
  }
  // Employee-overlay controls use delegated listeners. Clicking their native button preserves them.
  const sources=[...all('[data-emp48-action]',r.execution),...all('button[onclick]',r.card)];
  for(const source of sources){
   if(source.closest('.mw08-workspace')!==r.root||!permitted(source))continue;
   let kind=source.dataset.emp48Action;
   if(kind){if(String(source.closest('.emp48-workflow')?.dataset.taskId)!==String(r.id))continue;}
   else{
    const match=(source.getAttribute('onclick')||'').match(/^\s*(?:return\s+)?(?:window\.)?(\w+)\(\s*(?:(["'])(.*?)\2|(\d+))\s*[,)]/);
    if(!match||String(match[3]??match[4])!==String(r.id))continue;
    kind=workflowHandlers[match[1]];
   }
   if(!kind||!eligible(kind))continue;
   const disabled=source.disabled||source.getAttribute('aria-disabled')==='true'||busy;
   const existing=result.get(kind);
   if(existing&&(!existing.disabled||disabled))continue;
   result.set(kind,{kind,source,label:labels[kind]||source.textContent.trim(),primary:kind!=='pause'&&kind!=='return',disabled});
  }
  for(const kind of executionKinds){
   // Ordinary tasks need a live receipt handler. Social assignments also expose
   // the separate handoff action while receipt controls are loading.
   if((!inbox?.perform&&!assignment)||result.has(kind)||(managed&&kind==='finish'))continue;
   const reason=!mine?(t.assignee?assignmentReason+t.assignee:'لازم تتوزّع المهمة قبل الاستلام.'):
    !canExecute?'صلاحية تنفيذ المهمة غير مفعّلة لهذا الحساب.':'';
   result.set(kind,{kind,label:labels[kind],primary:kind!=='pause',disabled:!!reason||busy||!inbox?.perform,reason});
  }
  return [...result.values()].sort((a,b)=>Number(b.primary)-Number(a.primary));
 }
 function syncWorkflowActions(r){
  const items=workflowActions(r);r.workflowButtons=r.workflowButtons||new Map();
  const inbox=window.MoshTaskInbox49;
  const feedback=inbox?.isBusy?.(r.id)?'جارٍ حفظ إجراء المهمة…':inbox?.error?.(r.id)||inbox?.finishMessage?.(task(r.id))||items.find(item=>item.reason)?.reason||'';
  setUi(r.workflowFeedback,feedback,reasonEnglish(feedback));
  r.workflowFeedback.hidden=!r.workflowFeedback.textContent;
  for(const [kind,b]of r.workflowButtons)if(!items.some(item=>item.kind===kind)){b.remove();r.workflowButtons.delete(kind);}
  for(const item of items){
   let b=r.workflowButtons.get(item.kind);
   if(!b){
    b=button(item.label,()=>{
     // Re-resolve after every state/permission/render change; never click a stale control.
     const current=workflowActions(r).find(action=>action.kind===item.kind);
     if(!current||current.disabled){syncWorkflowActions(r);return;}
     if(current.share)void window.MoshWorkdesk50?.perform(current.kind,r.id);
     else if(current.kind==='social')void window.MoshSocialSubtask.open(r.id,r.root);
     else if(current.socialCommand)void window.MoshSocialSubtask.open(r.id,r.root,current.socialCommand);
     else if(current.source)current.source.click();
     else window.MoshTaskInbox49?.perform?.(current.kind,r.id);
     schedule();
    });
    b.classList.add('mw08-workflow-button');b.dataset.workflowAction=item.kind;
    r.workflowButtons.set(item.kind,b);r.workflowActions.append(b);
   }
   setUi(b,item.label,item.label==='إنهاء أو إرسال للنشر'?'Finish or send for publishing':item.english);b.classList.toggle('mw08-workflow-primary',item.primary);b.classList.toggle('primary',item.primary);
   attrUi(b,'title',item.reason||'',reasonEnglish(item.reason));
   if(b.disabled!==item.disabled)b.disabled=item.disabled;
  }
  // Keep the primary action first when pause/start changes without recreating the whole header.
  items.forEach((item,i)=>{const b=r.workflowButtons.get(item.kind);if(r.workflowActions.children[i]!==b)r.workflowActions.insertBefore(b,r.workflowActions.children[i]||null);});
  const clock=r.workflowActions.querySelector?.('.social-share-time');
  if(items.some(item=>item.share)){
   if(!clock)r.workflowActions.insertAdjacentHTML('beforeend',window.MoshSocialSubtask.shareClock(task(r.id)));
  }else clock?.remove();
  if(items.some(item=>item.reviewClock)){
   if(!r.reviewClock){
    const box=make('span','mw08-review-clock'),label=make('span'),value=make('bdi');
    setUi(label,'إجمالي وقت التنفيذ','Total task time');
    value.dir='ltr';value.dataset.taskWorkTime=r.id;value.setAttribute('role','timer');
    box.dataset.reviewClock='';box.append(label,value);r.workflowActions.append(box);
    r.reviewClock=box;
   }
   set(r.reviewClock.lastElementChild,formatTaskWorkDuration(taskActualWorkMs(task(r.id))));
  }else if(r.reviewClock){r.reviewClock.remove();r.reviewClock=null;}
  r.workflowActions.hidden=!items.length;
 }
 function disclosure(title,cls){const d=make('details',cls),s=nodeUi('summary','r35-ui-navigation',title);d.append(s);return d;}
 function taskInput(card,prefix,id){return all('[id]',card).find(n=>n.id===prefix+id);}
 function managesStore(r,t){
  const user=window.MoshApi?.user;
  return t?.department==='المهمات'&&user?.isRoot===true&&user.username==='mosh_admin'&&user.active&&!user.mustChange&&
    window.MoshAuth37?.canOpenTasksSection?.()===true&&r.root.isConnected&&
    !!r.root.closest('#tasksApp.active #allTasksContainer[data-task-page-view="detail"]');
 }
 function adminDestinations(r,t){
  if(!managesStore(r,t)||!Array.isArray(t.adminTransferDestinations))return [];
  return [...new Set(t.adminTransferDestinations.filter(d=>typeof d==='string'&&d.trim()&&d!=='المهمات'))];
 }
 function finishedPackage(t){
  return !!t?.customerPackageId&&t.department==='المهمات'&&t.employeeState==='finished'&&!t.assigneeId&&!t.assignee;
 }
 function canReopenPackage(r,t){
  return finishedPackage(t)&&managesStore(r,t)&&['completed','in_progress'].includes(t.status)&&
   ['post','reel','story'].includes(t.packageItemType)&&!t.parentTaskId&&!t.sharedDistributionRoot&&!t.sharedRootTaskId&&
   !t.sharedDistributionChild&&!t.sharedTeamContainer&&!t.deletedAt&&!t.archivedAt&&!t.finance21InvoiceId&&
   !t.finance21ExternalInvoice&&(!t.socialFlow||t.socialFlow.stage==='completed')&&t.keyAccountFlow?.status!=='pending'&&
   (!t.followUp||t.followUp.stage==='completed')&&!t.followUp?.pendingReviews?.length;
 }
 // Completion of other package items can close revisions without changing this task.
 let packageRefresh=0;
 document.addEventListener('mosh:refreshed',()=>{packageRefresh++;});
 function reopenAvailable(r,t){
  const U=window.Mosh34,version=Number(t?._version);
  if(!canReopenPackage(r,t)||!U||!Number.isSafeInteger(version)||version<1){r.reopenCheck=null;return false;}
  const session=U.snapshot(),key=JSON.stringify([session.owner,session.epoch,t.customerPackageId,version,packageRefresh]);
  if(r.reopenCheck?.key===key)return r.reopenCheck.allowed;
  const check=r.reopenCheck={key,allowed:false};
  U.request('/r34/tasks/'+encodeURIComponent(r.id)+'/package-reopen-options',{cache:'no-store'},session).then(data=>{
   if(r.reopenCheck!==check||String(data?.id)!==r.id||Number(data.version)!==version)return;
   check.allowed=true;
   schedule();
  }).catch(()=>{}); // Keep the action hidden until the server confirms eligibility.
  return false;
 }
 function hasTaskDraft(id,scope){
  const api=window.MoshApi,chat=window.MoshChat34?.inspect(id);
  return (typeof appIsDirty!=='undefined'&&appIsDirty)||api.hasRetainedDraft()||api.isSaving()||
   !api.taskMatchesBaseline(task(id))||chat?.busy||chat?.pending||chat?.files||
   all('[data-text34],[data-link34]',scope).some(field=>field.value.trim());
 }
 // The server grants this on individual task versions, including delegated managers.
 let routeMenu=null;
 const routing=new Set();
 const changedRoute=['تغيّرت المهمة أو الصلاحيات. أعد فتح المهمة من القائمة.','The task or permissions changed. Reopen the task from the list.'];
 const routeDraft=['احفظ أو ألغِ التعديلات والمسودات المفتوحة قبل تغيير التكليف.','Save or discard open edits and drafts before changing the assignment.'];
 function routeReady(v){
  const {r,version,session,trigger}=v,t=task(r.id);
  window.Mosh34.guard(session);
  if(!trigger.isConnected||!Number.isSafeInteger(version)||version<1||t?.managerRoutingAvailable!==true||
     Number(t._version)!==version||window.MoshTaskInbox49?.isBusy?.(r.id))return changedRoute;
  return hasTaskDraft(r.id,r.root)?routeDraft:null;
 }
 function closeRoute(focus=false){
  if(!routeMenu)return;
  const {controller,popup,trigger}=routeMenu;routeMenu=null;
  controller.abort();popup.remove();
  trigger.setAttribute('aria-expanded','false');trigger.removeAttribute('aria-controls');
  if(focus&&trigger.isConnected)trigger.focus({preventScroll:true});
 }
 function routePosition(v){
  const {trigger,popup}=v,box=trigger.getBoundingClientRect();
  if(!box.width||!box.height||box.bottom<0||box.top>innerHeight){closeRoute();return;}
  const below=innerHeight-box.bottom-16,above=box.top-16,up=below<230&&above>below;
  popup.style.maxHeight=Math.min(340,Math.max(96,up?above:below))+'px';
  const left=getComputedStyle(trigger).direction==='rtl'?box.right-popup.offsetWidth:box.left;
  popup.style.left=Math.max(8,Math.min(innerWidth-popup.offsetWidth-8,left))+'px';
  popup.style.top=(up?box.top-popup.offsetHeight-6:box.bottom+6)+'px';
 }
 function mountRoute(v){
  const {trigger,popup,controller}=v,options={capture:true,signal:controller.signal};
  popup.id='managerRouteOptions';popup.setAttribute('popover','manual');
  trigger.setAttribute('aria-expanded','true');trigger.setAttribute('aria-controls',popup.id);
  trigger.after(popup);popup.showPopover?.();routeMenu=v;routePosition(v);
  const outside=event=>{if(!trigger.contains(event.target)&&!popup.contains(event.target))closeRoute();};
  document.addEventListener('pointerdown',outside,options);
  document.addEventListener('focusin',outside,options);
  document.addEventListener('mosh:logout-complete',()=>closeRoute(),options);
  document.addEventListener('mosh:session-expired',()=>closeRoute(),options);
  window.addEventListener('resize',()=>routePosition(v),options);
  window.addEventListener('scroll',event=>{if(event.target!==popup)routePosition(v);},options);
  window.addEventListener('keydown',event=>{
   if(event.key==='Escape'){event.preventDefault();event.stopPropagation();closeRoute(true);return;}
   if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return;
   const items=all('[role="option"]',popup);if(!items.length)return;
   event.preventDefault();event.stopPropagation();
   const i=items.indexOf(document.activeElement);
   const next=event.key==='Home'?0:event.key==='End'?items.length-1:i+(event.key==='ArrowDown'?1:-1);
   items[(next+items.length)%items.length].focus();
  },options);
 }
 function routeFailure(v,error){
  try{window.Mosh34.guard(v.session);}catch{return;}
  if([403,404,409].includes(error.status)){
   window.MoshTaskInbox49?.requestRefresh?.();
   window.MoshUI19.toast(...changedRoute);
  }else window.MoshUI19.toast(error.message||'تعذّر تغيير التكليف. أعد فتح المهمة وحاول مجدداً.');
 }
 async function applyRoute(v,choice){
  const {r,session,version,path,key}=v,U=window.Mosh34,api=window.MoshApi;
  if(routeMenu!==v||routing.has(r.id))return;
  closeRoute(true);
  try{
   const reason=routeReady(v);if(reason){window.MoshUI19.toast(...reason);return;}
   routing.add(r.id);r.facts.setAttribute('aria-busy','true');
   // Keep the request ID for a retry of the same version after an uncertain response.
   const token=JSON.stringify([session.owner,session.epoch,version]);
   if(r.routeRequest?.token!==token)r.routeRequest={token};
   const employee=key==='employeeId';
   const result=await U.commit(r.routeRequest,path,{version,[key]:employee?choice.id:choice.name},'POST',session);
   U.guard(session);
   const updated=result?.task;
   if(String(result?.id)!==r.id||(updated!==null&&(String(updated?.id)!==r.id||!(Number(updated?._version)>version)))){
    window.MoshUI19.toast(...changedRoute);window.MoshTaskInbox49?.requestRefresh?.();return;
   }
   const current=task(r.id);
   const same=current&&Number(current._version)===version&&api.taskMatchesBaseline(current);
   const redraw=same&&r.root.isConnected&&r.root.getClientRects().length&&!hasTaskDraft(r.id,r.root);
   if(same)api.acceptServerChanges([updated?{resource:'tasks',id:r.id,data:updated}:
    {resource:'tasks',id:r.id,action:'delete',data:null}],session.owner);
   if(redraw&&r.root.isConnected){
    if(r.overlay&&String(window.MoshEmployeeTaskOverlay47?.current()?.id)===r.id)window.MoshEmployeeTaskOverlay47.close();
    else if(!employee||!updated)r.chrome.lastElementChild.click();
    else if(r.stage.id==='subTaskDetailsWorkspace')window.openSubTaskDetails(r.id,updated.parentTaskId);
    else window.openTaskDetails(r.id);
   }
   schedule();window.MoshWorkdesk50?.render?.(true);void window.MoshAlerts19?.refresh?.(true);
   window.MoshUI19.toast(...(employee?['أُسندت المهمة إلى '+choice.name+'.','Task assigned to '+choice.name+'.']:
    choice.approval?['أُرسلت المهمة لمدير التسويق لاعتماد النشر.','Task sent to the Marketing manager for publishing approval.']:
    ['أُرسلت المهمة إلى مدير قسم '+choice.name+' للتوزيع.','Task sent to the '+englishLabel(choice.name)+' manager for assignment.']));
   if(redraw&&!employee)void api.refresh().catch(()=>{
    try{U.guard(session);}catch{return;}
    window.MoshTaskInbox49?.requestRefresh?.();
   });
  }catch(error){routeFailure(v,error);}
  finally{routing.delete(r.id);r.facts.removeAttribute('aria-busy');}
 }
 async function openRoute(r,trigger,version,owner){
  const wasOpen=routeMenu?.trigger===trigger;closeRoute();
  if(wasOpen||routing.has(r.id))return;
  const U=window.Mosh34,session=U.snapshot(),key=trigger.dataset.managerRoute,employee=key==='employeeId';
  if(!session.owner||session.owner!==owner)return;
  const popup=make('div'),hint=make('p'),list=make('div');
  const v={r,trigger,version,session,key,popup,path:'/r34/tasks/'+encodeURIComponent(r.id)+'/manager-routing',controller:new AbortController()};
  try{
   const reason=routeReady(v);if(reason){window.MoshUI19.toast(...reason);return;}
   hint.setAttribute('role','status');setUi(hint,'جارٍ تحميل الخيارات…','Loading options…');
   list.setAttribute('role','listbox');attrUi(list,'aria-label',...(employee?['موظفو القسم','Department staff']:['الأقسام المستلمة','Receiving departments']));
   popup.append(hint,list);mountRoute(v);
   const data=await U.request(v.path+'-options',{cache:'no-store'},session);
   if(routeMenu!==v)return;
   const blocked=routeReady(v);
   if(blocked||String(data?.id)!==r.id||Number(data?.version)!==version){
    closeRoute(true);window.MoshUI19.toast(...(blocked||changedRoute));return;
   }
   const choices=employee?data.employees:data.departments;
   if(!Array.isArray(choices))throw new Error('تعذّر تحميل الخيارات. أعد فتح المهمة وحاول مجدداً.');
   if(!choices.length)setUi(hint,...(employee?['لا يوجد موظف آخر متاح في هذا القسم.','No other staff are available in this department.']:
    ['لا يوجد قسم متاح للتحويل حالياً.','No other department is currently available.']));
   else{
    setUi(hint,...(employee?['اختر موظفاً لإسناد المهمة إليه مباشرةً','Select an employee to assign the task immediately']:
     ['يستلم مدير القسم المختار المهمة لتوزيعها.','The selected department’s manager will assign the task.']));
    if(task(r.id)?.employeeState==='working'){
     const notice=make('span');
     setUi(notice,'يتوقف مؤقّت العمل الحالي ويُحفظ الوقت المنقضي.','The current timer will stop and elapsed time will be kept.');
     hint.append(make('br'),notice);
    }
   }
   for(const choice of choices){
    const option=make('button','r35-ui-navigation'),name=make('bdi'),info=make('small');
    option.type='button';option.tabIndex=-1;option.setAttribute('role','option');option.setAttribute('aria-selected','false');
    option.dataset.routeValue=employee?choice.id:choice.name;
    if(employee){
     name.dataset.moshRecord='';set(name,choice.name);
     setUi(info,'المهام النشطة '+choice.activeCount,'Active tasks '+choice.activeCount);
    }else{
     setUi(name,choice.name,englishLabel(choice.name));
     if(choice.approval)setUi(info,'بموافقة مدير التسويق أولاً','Marketing approval required first');
     else{info.dataset.moshRecord='';set(info,choice.manager?.name||choice.manager||'');}
    }
    option.append(name,info);option.addEventListener('click',()=>void applyRoute(v,choice));list.append(option);
   }
   routePosition(v);list.firstElementChild?.focus({preventScroll:true});
  }catch(error){if(routeMenu===v){closeRoute(true);routeFailure(v,error);}}
 }
 function routeTrigger(r,key,t,viewer){
  const trigger=make('button','r35-ui-navigation'),owner=String(viewer?.id||''),version=Number(t._version);
  trigger.type='button';trigger.dataset.managerRoute=key;
  trigger.setAttribute('aria-haspopup','listbox');trigger.setAttribute('aria-expanded','false');
  attrUi(trigger,'title',...(key==='employeeId'?['اختيار موظف من القسم','Select an employee in this department']:
   ['إرسال إلى مدير قسم آخر للتوزيع','Send to another department manager for assignment']));
  trigger.addEventListener('click',()=>void openRoute(r,trigger,version,owner));
  trigger.addEventListener('keydown',event=>{if(event.key==='ArrowDown'&&!routeMenu){event.preventDefault();trigger.click();}});
  return trigger;
 }
 function canCorrectCustomer(r,t){
  const user=window.MoshApi?.user;
  return !!t&&!t.parentTaskId&&!t.sharedRootTaskId&&!t.sharedDistributionChild&&!t.sharedTeamContainer&&
   !t.archivedAt&&!t.deletedAt&&t.origin!=='personal-task'&&user?.canCorrectTaskCustomer===true&&
   user.active!==false&&!user.mustChange&&window.MoshAuth37?.canOpenTasksSection?.()===true&&
   r.root.isConnected&&!!r.root.closest('#tasksApp.active #allTasksContainer[data-task-page-view="detail"]');
 }
 // Render exact server amounts. Never add receipts, funding or separate currencies to the invoice.
 function correctionMoney(preview){
  const amounts=preview.financialAmounts||{},rows=[];
  const line=(key,ar,en,count)=>{
   const entries=Object.entries(amounts[key]||{});
   if(!entries.length)return;
   const values=entries.map(([currency,amount])=>{
    const [whole,fraction]=String(amount).split('.');
    const number=whole.replace(/\B(?=(\d{3})+(?!\d))/g,',')+(fraction?'.'+fraction:'');
    return '<bdi dir="ltr" data-mosh-record>'+e(number)+' '+e(currency)+'</bdi>';
   }).join(' · ');
   rows.push('<div data-amount="'+key+'"><dt>'+uiLabel(ar,en)+(count>1?' ('+count+')':'')+'</dt><dd>'+values+'</dd></div>');
  };
  line('price',preview.packageId?'سعر الباقة':'السعر المعتمد',preview.packageId?'Package price':'Approved price');
  line('proposed','السعر المقترح','Proposed price');
  line('services','قيمة الخدمات','Service total');
  line('draft',preview.draftCount>1?'مسودات الفواتير':'مسودة الفاتورة','Draft invoice total',preview.draftCount);
  line('posted',preview.invoiceCount>1?'إجمالي الفواتير':'قيمة الفاتورة','Invoice total',preview.invoiceCount);
  if(preview.paymentCount>0){
   line('paid','المدفوع','Paid',preview.paymentCount);
   line('remaining','المتبقّي على العميل','Outstanding');
  }
  line('funding','التمويل الإعلاني','Ad funding');
  const unavailable=preview.fundingCount>0&&!Object.keys(amounts.funding||{}).length;
  return (rows.length?'<dl class="mw08-amounts">'+rows.join('')+'</dl>':'')+
   (unavailable?'<p>'+uiLabel('يوجد سجل تمويل سابق من دون مبلغ نقل مؤكّد.','A past funding record has no confirmed transfer amount.')+'</p>':'');
 }
 async function correctCustomer(r){
  const U=window.Mosh34,id='taskCustomerCorrectionDialog',path='/task-customer-correction',t=task(r.id);
  if(!U||!canCorrectCustomer(r,t)||document.getElementById(id)?.open)return;
  if(hasTaskDraft(r.id,r.root)){
   window.MoshUI19.toast('احفظ أو ألغِ المسودات المفتوحة قبل تغيير العميل.','Save or discard open drafts before changing the customer.');
   return;
  }
  const version=Number(t._version),session=U.snapshot(),holder={};
  const caption=(ar,en)=>window.MoshLanguage?.uiCaption(ar,en)??ar;
  const plain=(ar,en)=>window.MoshLanguage?.uiPlain(caption(ar,en))??ar;
  const changed=plain('تغيّرت المهمة أو الصلاحيات. أعد فتح المهمة من القائمة.','The task or permissions changed. Reopen the task from the list.');
  const valid=()=>{
   const current=task(r.id);
   return Number.isSafeInteger(version)&&version>0&&Number(current?._version)===version&&
    canCorrectCustomer(r,current)&&!hasTaskDraft(r.id,r.root);
  };
  const d=U.dialog(id,caption('تغيير العميل','Change customer'),
   '<div data-correction-preview role="status">'+uiLabel('جارٍ التحقق من المهام المرتبطة…','Checking related tasks…')+'</div>'+
   '<div data-r34-error class="r34-error"></div>');
  const host=$('[data-correction-preview]',d);
  const currentDialog=()=>d.open&&host.isConnected;
  const previewPath=path+'?taskId='+encodeURIComponent(r.id);
  const countFields=['draftCount','invoiceCount','fundingCount','paymentCount'];
  const hasAmounts=values=>!!values&&Object.keys(values).length>0&&Object.entries(values).every(([currency,value])=>
   /^[A-Z]{3}$/.test(currency)&&typeof value==='string'&&
   (currency==='JOD'?/^\d+\.\d{3}$/:/^\d+\.\d{2}$/).test(value));
  let preview;
  try{
   preview=await U.request(previewPath,{cache:'no-store'},session);
   if(!currentDialog())return;
   const sums=preview?.financialAmounts;
   if(String(preview?.taskId)!==r.id||Number(preview.version)!==version||!preview.previewKey||
     !Number.isInteger(preview.roots)||preview.roots<1||!Number.isInteger(preview.branches)||preview.branches<0||
     countFields.some(key=>preview[key]!==undefined&&(!Number.isSafeInteger(preview[key])||preview[key]<0))||
     (preview.draftCount>0&&!hasAmounts(sums?.draft))||(preview.invoiceCount>0&&!hasAmounts(sums?.posted))||
     (preview.paymentCount>0&&(!hasAmounts(sums?.paid)||!hasAmounts(sums?.remaining)))||
     (preview.fundingCount>0&&sums?.funding==null)||
     (preview.packageId||null)!==(t.customerPackageId||null)||!valid())throw new Error(changed);
  }catch(error){
   if(currentDialog()){host.replaceChildren();U.error(d,error);}
   return;
  }
  const customers=()=>customersCatalog.filter(c=>c.id&&c.name&&!c.deletedAt&&c.active!==false&&String(c.id)!==String(preview.customerId));
  const record=value=>'<bdi data-mosh-record dir="auto">'+e(value)+'</bdi>';
  const title=preview.packageId?[preview.packageNumber,preview.packageName].filter(Boolean).join(' · '):[t.taskNo||t.number,t.title].filter(Boolean).join(' · ');
  const checkCoverage=preview.fundingCount>0,moveFinancial=preview.invoiceCount>0||checkCoverage;
  const money=correctionMoney(preview);
  const linked=!!money||moveFinancial||preview.draftCount>0||!!preview.pricingWarning;
  const reasonText=preview.packageId?'تصحيح إسناد الباقة إلى العميل':'تصحيح إسناد المهمة إلى العميل';
  const financialNote=preview.invoiceCount>0?(preview.paymentCount>0?
   uiLabel('تُلغى الفواتير وسندات القبض السابقة وتصدر بدائل باسم العميل الجديد بتاريخ اليوم.','Invoices and receipts will be reversed and reissued for the new customer today.'):
   uiLabel('تُلغى الفواتير السابقة وتصدر بدائل باسم العميل الجديد بتاريخ اليوم.','Invoices will be reversed and reissued for the new customer today.')):'';
  const question=linked?(preview.packageId?
   uiLabel('تنقل الباقة كاملة مع حسابها المالي إلى','Transfer the entire package and its financial records to'):
   uiLabel('تنقل المهمة مع كل سجلاتها المالية إلى','Transfer the task and all its financial records to')):
   uiLabel('تغيير العميل إلى','Change customer to');
  const scope=preview.packageId?uiLabel('الباقة كاملة','Entire package')+' · '+uiLabel('المهام الرئيسية','Main tasks')+' '+preview.roots:
   uiLabel('المهمة مع فروعها','Task and subtasks');
  host.innerHTML='<form data-r34-form><h3>'+record(title)+'</h3>'+
   (preview.packageId||preview.branches?'<p class="mw08-scope">'+scope+
    (preview.branches?' · '+uiLabel('المهام الفرعية','Subtasks')+' '+preview.branches:'')+'</p>':'')+
   '<p>'+uiLabel('العميل الحالي','Current customer')+' <strong>'+record(preview.customer)+'</strong></p>'+
   '<label>'+uiLabel('العميل الجديد','New customer')+'<select name="customerId" required></select></label>'+
   '<div data-customer-review hidden>'+
    (linked?'<section data-financial-transfer>'+money+
     (preview.pricingWarning&&!preview.draftCount&&!preview.invoiceCount?'<small>'+e(preview.pricingWarning)+'</small>':'')+
     (financialNote?'<small>'+financialNote+'</small>':'')+
     (checkCoverage?'<small>'+uiLabel('ينتقل سجل التمويل من دون خصم جديد من البطاقة.','Funding moves without a new card debit.')+'</small>':'')+
     '</section>':'')+
    (checkCoverage?'<div data-coverage role="status"></div><div data-reserved hidden>'+
     '<label class="r34-cascade-confirm"><input type="checkbox" name="confirmReserved" required disabled><span>'+
     uiLabel('أوافق على المتابعة رغم نقص تغطية مخصّصات العملاء','I agree to continue despite the shortfall in customer allocations')+'</span></label></div>':'')+
    (moveFinancial?'<details class="mw08-transfer-reason"><summary>'+uiLabel('تعديل سبب النقل','Edit transfer reason')+'</summary>'+
     U.field(caption('سبب النقل','Transfer reason'),'reason',reasonText,'text','required minlength="3" maxlength="500" dir="auto"')+
     '</details>':'')+
    '<p data-customer-confirmation aria-live="polite">'+question+' <strong><bdi dir="auto" data-mosh-record></bdi></strong>'+uiLabel('؟','?')+'</p>'+
   '</div>'+
   '<footer class="r34-actions"><button class="r34-btn primary" type="submit" disabled>'+
    (linked?uiLabel('نعم، انقل الكل','Yes, transfer all'):uiLabel('تأكيد تغيير العميل','Confirm customer change'))+'</button>'+
    U.B(linked?caption('لا، إلغاء','No, cancel'):caption('إلغاء','Cancel'),'close',id)+'</footer></form>';
  const form=$('form',host),select=form.elements.customerId,submit=$('[type="submit"]',form);
  const review=$('[data-customer-review]',form),confirmation=$('[data-customer-confirmation]',form);
  const {confirmReserved:reserved,reason}=form.elements;
  const coverage=$('[data-coverage]',form),reservedRow=$('[data-reserved]',form);
  const names=new Map();
  select.append(new Option(plain('اختر عميلاً','Select a customer'),''));
  for(const c of customers()){
   names.set(String(c.id),c.name);
   const option=new Option(window.MoshCustomerNames36?.display(c)||c.name,String(c.id));
   option.dataset.moshRecord='';select.append(option);
  }
  let selection=0,checkedTarget='',needsReserveConsent=false;
  const ready=()=>!!select.value&&(!checkCoverage||checkedTarget===select.value)&&
   (!needsReserveConsent||reserved.checked)&&(!moveFinancial||
   (reason.value.replace(/[\s\p{C}]/gu,'').length>=3&&reason.value.trim().length<=500));
  const updateSubmit=()=>{submit.disabled=!ready();};
  const choose=async()=>{
   const request=++selection,target=select.value;
   review.hidden=!target;
   set($('strong bdi',confirmation),target?select.selectedOptions[0].textContent:'');
   if(reason){reason.value=reasonText;reason.closest('details').open=false;}
   checkedTarget='';needsReserveConsent=false;
   updateSubmit();
   if(!checkCoverage)return;
   reservedRow.hidden=true;reserved.checked=false;reserved.disabled=true;
   coverage.replaceChildren();
   set($('[data-r34-error]',d),'');
   if(!target)return;
   setUi(coverage,'جارٍ التحقق من مخصّصات العملاء…','Checking customer allocations…');
   const current=()=>currentDialog()&&request===selection&&select.value===target;
   try{
    const next=await U.request(previewPath+'&customerId='+encodeURIComponent(target),{cache:'no-store'},session);
    if(!current())return;
    if(!valid()||next?.previewKey!==preview.previewKey||String(next.targetCustomerId)!==target||
     next.roots!==preview.roots||next.branches!==preview.branches||
     countFields.some(key=>(next[key]??0)!==(preview[key]??0))||
     (next.coverageWarning!=null&&typeof next.coverageWarning!=='string'))throw new Error(changed);
    checkedTarget=target;
    needsReserveConsent=!!next.coverageWarning?.trim();
    coverage.innerHTML=needsReserveConsent?U.note(next.coverageWarning):'';
    reservedRow.hidden=reserved.disabled=!needsReserveConsent;
    updateSubmit();
   }catch(error){
    if(current()){coverage.replaceChildren();U.error(d,error);}
   }
  };
  select.addEventListener('change',choose);
  reserved?.addEventListener('change',updateSubmit);
  reason?.addEventListener('input',updateSubmit);
  reason?.addEventListener('keydown',event=>{if(event.key==='Enter')event.preventDefault();});
  if(!names.size){
   select.disabled=true;
   U.error(d,plain('لا يوجد عميل آخر نشط للاختيار.','No other active customer is available.'));
  }else select.focus();
  form.addEventListener('submit',async event=>{
   event.preventDefault();
   if(!currentDialog()||submit.disabled||!ready()||!form.reportValidity()||(linked&&event.submitter!==submit))return;
   const customerId=select.value,customerName=names.get(customerId);
   let locked=false;
   U.busy(d,true);
   try{
    U.guard(session);
    if(!valid()||!customerName||!customers().some(c=>String(c.id)===customerId&&c.name===customerName)){
     locked=true;throw new Error(changed);
    }
    const body={taskId:r.id,customerId,customerName,previewKey:preview.previewKey};
    if(preview.draftCount>0)body.confirmDrafts=true;
    if(moveFinancial){body.confirmFinancial=true;body.reason=reason.value.trim();}
    if(needsReserveConsent)body.confirmReserved=true;
    const result=await U.commit(holder,path,body,'POST',session);
    locked=true;
    U.guard(session);
    if(String(result?.taskId)!==r.id||String(result.customerId)!==customerId||result.roots!==preview.roots||
     result.branches!==preview.branches||(result.packageId||null)!==(preview.packageId||null))throw new Error(changed);
    if(!currentDialog())return;
    const redraw=valid();
    U.close(id);
    window.MoshUI19.toast('تم تغيير العميل إلى '+result.customer+'.','Customer changed to '+result.customer+'.');
    if(!redraw)return;
    try{
     if(preview.invoiceCount>0||preview.draftCount>0){
      // Receipts, journals and their invoices must come from the same accounting snapshot.
      await window.MoshApi.refresh({section:'accounting'});
      U.guard(session);
     }
     await window.MoshApi.refresh();
     U.guard(session);
     if(canCorrectCustomer(r,task(r.id))&&!hasTaskDraft(r.id,r.root))await window.openTaskDetailsFromAll(r.id);
    }catch{
     if(U.owner()===session.owner)window.MoshUI19.toast('تم تغيير العميل. حدّث قائمة المهام لرؤية التغيير.','Customer changed. Refresh the task list.');
    }
   }catch(error){
    if([403,404,409].includes(error.status))locked=true;
    if(currentDialog())U.error(d,error);
   }finally{
    if(host.isConnected){
     U.busy(d,false);
     if(locked||holder.pending){
      for(const field of [select,reserved,reason])if(field)field.disabled=true;
     }
     if(locked)submit.disabled=true;
    }
   }
  });
 }
 function sendFromTasks(r){
  const U=window.Mosh34,id='taskAdminTransferDialog',t=task(r.id),choices=adminDestinations(r,t);
  if(!choices.length||document.getElementById(id)?.open)return;
  if(hasTaskDraft(r.id,r.card)){
   window.MoshUI19.toast('احفظ أو ألغِ التعديلات والمسودات المفتوحة قبل إرسال المهمة.','Save or discard open changes and drafts before sending the task.');
   return;
  }
  const version=Number(t._version),session=U.snapshot(),request={};
  const caption=(ar,en)=>window.MoshLanguage?.uiCaption(ar,en)??ar;
  const d=U.dialog(id,caption('إرسال إلى قسم','Send to department'),
   '<form data-r34-form><h3 data-mosh-record dir="auto">'+e(t.title)+'</h3>'+
   '<p>'+uiLabel('رقم المهمة','Task number')+' <bdi dir="ltr">'+e(t.taskNo||t.number||r.id)+'</bdi> · '+
     uiLabel('القسم الحالي','Current department')+' <strong>'+uiLabel('المهمات','Tasks')+'</strong></p>'+
   U.select(caption('القسم المستلم','Receiving department'),'department',
    [['',caption('اختر القسم','Select a department')],...choices.map(name=>[name,name])],'','required')+
   U.area(caption('سبب الإرسال','Reason for sending'),'reason','','required maxlength="1000" dir="auto"')+
   '<p class="r34-note">'+uiLabel('ستصل المهمة إلى مدير القسم للتوزيع، وسيُحفظ السبب في سجل المهمة.','The receiving manager will assign the task. The reason will be recorded in its history.')+'</p>'+
   '<div data-r34-error class="r34-error"></div><footer class="r34-actions">'+
   '<button class="r34-btn primary" type="submit">'+uiLabel('تأكيد الإرسال','Confirm sending')+'</button>'+
   U.B(caption('إلغاء','Cancel'),'close',id)+'</footer></form>',true);
  const form=$('form',d),confirm=$('[type="submit"]',form);
  form.elements.department.focus();
  form.addEventListener('submit',async event=>{
   event.preventDefault();
   if(!d.open||confirm.disabled||!form.reportValidity())return;
   const department=form.elements.department.value,reason=form.elements.reason.value.trim();
   if(!/[^\s\p{C}]/u.test(reason)||reason.length>1000){U.error(d,'اكتب سبب الإرسال بما لا يزيد عن ١٠٠٠ حرف.');form.elements.reason.focus();return;}
   const current=task(r.id);
   if(!Number.isSafeInteger(version)||version<1||Number(current?._version)!==version||
      !choices.includes(department)||!adminDestinations(r,current).includes(department)||hasTaskDraft(r.id,r.card)){
    confirm.disabled=true;
    U.error(d,'تغيّرت المهمة أو الصلاحيات أو لديك تعديلات مفتوحة. أعد فتح المهمة من القائمة.');
    return;
   }
   let mustRefresh=false;
   U.busy(d,true);
   try{
    const result=await U.commit(request,'/r34/tasks/'+encodeURIComponent(r.id)+'/admin-transfer',{department,reason,version},'POST',session);
    mustRefresh=true;
    U.guard(session);
    const updated=result?.task;
    if(!updated||String(result.id)!==r.id||String(updated.id)!==r.id||updated.department!==department||!(Number(updated._version)>version))
     throw new Error('تعذّر تأكيد نتيجة الإرسال. أعد فتح المهمة من القائمة للتحقق.');
    const refresh=adminDestinations(r,task(r.id)).length&&!hasTaskDraft(r.id,r.card);
    if(window.MoshApi.taskMatchesBaseline(task(r.id)))U.accept('tasks',updated,session);
    U.close(id);
    if(refresh)void window.renderAllTasks();
    window.MoshUI19.toast('تم إرسال المهمة إلى '+department+' للتوزيع.','Task sent to '+englishLabel(department)+' for assignment.');
   }catch(error){
    if([403,404,409].includes(error.status))mustRefresh=true;
    if(d.open)U.error(d,error);
   }finally{
    U.busy(d,false);
    if(mustRefresh)confirm.disabled=true;
   }
  });
 }
 async function reopenPackage(r){
  const U=window.Mosh34,id='packageReopenDialog',t=task(r.id);
  if(!reopenAvailable(r,t)||document.getElementById(id)?.open)return;
  const check=r.reopenCheck;
  const denied=error=>{
   if(check===r.reopenCheck&&[403,404,409,422].includes(error.status)){check.allowed=false;schedule();}
  };
  if(hasTaskDraft(r.id,r.card)){
   window.MoshUI19.toast('احفظ أو ألغِ التعديلات والمسودات المفتوحة قبل إعادة فتح المهمة.','Save or discard open changes and drafts first.');
   return;
  }
  const version=Number(t._version),session=U.snapshot(),request={},path='/r34/tasks/'+encodeURIComponent(r.id)+'/package-reopen';
  const caption=(ar,en)=>window.MoshLanguage?.uiCaption(ar,en)??ar;
  const plain=(ar,en)=>window.MoshLanguage?.uiPlain(caption(ar,en))??ar;
  const choose=plain('اختر الموظف','Select an employee'),marketing='التسويق';
  const attrs='required disabled data-mosh-select-search="off"';
  const d=U.dialog(id,caption('إعادة فتح للتعديل','Reopen for revision'),
   '<form data-r34-form><h3 data-mosh-record dir="auto">'+e(t.title)+'</h3>'+
   '<p>'+uiLabel('رقم المهمة','Task number')+' <bdi dir="ltr">'+e(t.taskNo||t.number||r.id)+'</bdi></p>'+
   '<p class="r34-note">'+uiLabel('يستلم الموظف المهمة نفسها بملفاتها ومحادثتها وسجلّها. لن تتكرر في الباقة ولن يتغيّر مصروف النشر السابق.','The employee will receive the same task with its files, conversation and history. Package quantity and previous publishing spend will stay the same.')+'</p>'+
   U.select(caption('القسم المستلم','Receiving department'),'department',[['',caption('جارٍ التحقق من الباقة…','Checking the package…')]],'',attrs)+
   U.select(caption('الموظف المستلم','Receiving employee'),'employeeId',[['',choose]],'',attrs)+
   '<p data-current-contact hidden>'+uiLabel('متابعة التعديل في التسويق','Marketing contact')+' · <bdi data-mosh-record></bdi></p>'+
   '<div data-marketing-owner hidden>'+U.select(caption('موظف التسويق لمتابعة التعديل','Marketing contact for the revision'),'marketingEmployeeId',[],'',attrs)+'</div>'+
   U.area(caption('التعديل المطلوب','Requested changes'),'reason','','required disabled maxlength="1000" dir="auto"')+
   '<div data-r34-error class="r34-error"></div><footer class="r34-actions">'+
   '<button class="r34-btn primary" type="submit" disabled>'+uiLabel('إعادة الفتح والإسناد','Reopen and assign')+'</button>'+
   U.B(caption('إلغاء','Cancel'),'close',id)+'</footer></form>',true);
  const form=$('form',d),submit=$('[type="submit"]',form),contact=$('[data-marketing-owner]',form);
  const currentContact=$('[data-current-contact]',form);
  const {department,employeeId,marketingEmployeeId,reason}=form.elements;
  const valid=()=>Number.isSafeInteger(version)&&version>0&&Number(task(r.id)?._version)===version&&
   canReopenPackage(r,task(r.id))&&!hasTaskDraft(r.id,r.card);
  const changed=plain('تغيّرت المهمة أو الصلاحيات. أعد فتح المهمة من القائمة.','The task or permissions changed. Reopen the task from the list.');
  const options=people=>[new Option(choose,''),...people.map(p=>new Option(p.name,p.id))];
  let data;
  try{
   data=await U.request(path+'-options',{cache:'no-store'},session);
   if(!d.open||!form.isConnected)return;
   if(String(data?.id)!==r.id||Number(data.version)!==version||!valid())throw new Error(changed);
   if(!Array.isArray(data.teams?.[marketing])||!data.teams[marketing].length)
    throw new Error(plain('لا يوجد موظف تسويق متاح لمتابعة التعديل حالياً.','No marketing contact is available for this revision.'));
   const names=Object.keys(data.teams);
   const owner=data.teams[marketing].find(person=>person.id===data.marketingEmployeeId);
   if(owner)set($('bdi',currentContact),owner.name);
   department.replaceChildren(new Option(plain('اختر القسم','Select a department'),''),
    ...names.map(name=>new Option(plain(name,englishLabel(name)),name)));
   department.disabled=reason.disabled=false;
   department.focus();
  }catch(error){
   denied(error);
   if(d.open&&form.isConnected){
    department.replaceChildren(new Option(plain('الإسناد غير متاح','Assignment unavailable'),''));
    U.error(d,error);
   }
   return;
  }
  const ready=()=>{submit.disabled=!employeeId.value||(!marketingEmployeeId.disabled&&!marketingEmployeeId.value)||!/[^\s\p{C}]/u.test(reason.value);};
  department.addEventListener('change',()=>{
   const dept=department.value;
   employeeId.replaceChildren(...options(data.teams[dept]||[]));
   employeeId.disabled=!dept;
   currentContact.hidden=!dept||dept===marketing||!data.marketingEmployeeId;
   contact.hidden=marketingEmployeeId.disabled=!dept||dept===marketing||!!data.marketingEmployeeId;
   marketingEmployeeId.replaceChildren(...(contact.hidden?[]:options(data.teams[marketing])));
   ready();
  });
  employeeId.addEventListener('change',ready);
  marketingEmployeeId.addEventListener('change',ready);
  reason.addEventListener('input',ready);
  form.addEventListener('submit',async event=>{
   event.preventDefault();
   if(!d.open||submit.disabled||!form.reportValidity())return;
   if(!valid()){submit.disabled=true;U.error(d,changed);return;}
   const body={department:department.value,employeeId:employeeId.value,reason:reason.value.trim(),version};
   if(!marketingEmployeeId.disabled)body.marketingEmployeeId=marketingEmployeeId.value;
   let refresh=false;
   U.busy(d,true);
   try{
    const result=await U.commit(request,path,body,'POST',session);
    refresh=true;
    U.guard(session);
    const updated=result?.task;
    if(String(result?.id)!==r.id||String(updated?.id)!==r.id||updated.department!==body.department||
       String(updated.assigneeId)!==body.employeeId||!(Number(updated._version)>version))throw new Error(changed);
    const redraw=valid();
    if(window.MoshApi.taskMatchesBaseline(task(r.id)))U.accept('tasks',updated,session);
    U.close(id);
    if(redraw)void window.renderAllTasks();
    window.MoshUI19.toast('أُعيد فتح المهمة وأُسندت إلى '+updated.assignee+'.','Task reopened and assigned to '+updated.assignee+'.');
   }catch(error){
    denied(error);
    if([403,404,409,422].includes(error.status))refresh=true;
    if(d.open)U.error(d,error);
   }finally{
    U.busy(d,false);
    if(refresh)for(const field of [department,employeeId,marketingEmployeeId,reason,submit])field.disabled=true;
   }
  });
 }
 function explainDepartmentLock(card,id){
  const field=taskInput(card,'taskEditDepartment_',id);
  if(!field?.disabled||!card.closest('#allTasksContainer')||!window.MoshApi?.user?.isRoot)return;
  const t=task(id);
  let message;
  if(finishedPackage(t)&&['completed','in_progress'].includes(t.status)&&!t.sharedDistributionRoot){
   message=['يُحدَّد القسم عند إعادة فتح المهمة إذا كانت الباقة تسمح بالتعديل.','The department is selected when reopening the task if the package allows revisions.'];
  }else if(t?.sharedDistributionRoot||t?.sharedDistributionChild||t?.sharedTeamContainer){
   message=['هذه مهمة مشتركة. تُدار الأقسام من توزيع المهمة الرئيسية.','Manage the departments of this shared task from the parent task.'];
  }else if(t?.socialFlow?.stage==='publishing'&&t.socialFlow.publisherId&&((t.socialFlow.directSentBy&&t.socialFlow.keyAccountId)||t.socialFlow.packageSentBy||t.socialFlow.approvedAt&&t.socialFlow.approvedBy)){
   message=['لإعادتها للتسويق، يختار موظف النشر المكلّف «إرجاع للتعديل» من «إجراءات النشر».','The assigned publisher can return the task to Marketing using Return for revision in Publishing actions.'];
  }else if(t?.socialFlow||t?.legacySocialStage){
   message=['يتغيّر القسم من إجراءات مسار السوشال ميديا حسب مرحلة المهمة.','Department changes follow the current step of the social media workflow.'];
  }
  if(!message)return;
  const note=make('small','muted');
  setUi(note,...message);
  field.closest('.field')?.append(note);
 }
 // Only load the activity log on demand. Manager and actor names come
 // from the server at the time of the decision, independent of today's roster.
 async function showWorkActions(t,container){
  if(!t?._workDelegated||!container)return;
  const api=window.MoshApi,owner=api?.user?.id;
  if(!owner)return;
  const key=JSON.stringify([owner,t.id,t._version]);
  if(container.dataset.loadedWorkActions===key)return;
  container.dataset.loadedWorkActions=key;
  delete container.dataset.workLoadFailed;
  const current=()=>container.isConnected&&api.user?.id===owner&&container.dataset.loadedWorkActions===key;
  const notice=make('small');
  container.replaceChildren(notice);
  setUi(notice,'جارٍ تحميل إجراءات التفويض…','Loading delegated actions…');
  try{
   const result=await api.request('/work-delegations/task-actions?taskId='+encodeURIComponent(t.id),{cache:'no-store'});
   if(!current())return;
   const entries=result.actions.map(item=>{
    const row=make('article','mw08-event');
    const action=make('strong','',item.action);
    const date=new Date(item.at);
    const stamp=Number.isFinite(date.getTime())?date.toLocaleString(window.MoshLanguage?.locale?.('ar-SY')||'ar-SY'):'';
    row.append(make('small','',[item.department,stamp].filter(Boolean).join(' · ')),action);
    const actor=make('div');
    const role=make('span');
    setUi(role,'مدير مؤقت بتفويض من','Acting manager delegated by');
    actor.append(make('bdi','',item.actorName),' · ',role,' ',make('bdi','',item.managerName));
    row.append(actor);
    if(item.selfApproval){
     const label=make('strong');
     setUi(label,'اعتمد مهمته بنفسه','Approved own task');
     row.append(label);
    }
    return row;
   });
   container.replaceChildren(...entries);
  }catch(_){
   if(!current())return;
   // Wait until the user reopens the log. DOM observers also refresh open tabs.
   container.dataset.workLoadFailed='1';
   setUi(notice,'تعذّر تحميل إجراءات التفويض. أعد فتح السجل للمحاولة مجدداً.','Unable to load delegated actions. Reopen the log to retry.');
  }
 }
 // The workspace owns the layout only. Native controls, the chat composer and
 // the delegated work log continue to own permissions and mutations.
 const isReceipt=m=>/^MR49\/(receive|start|submit|pause|return)\//.test(m?.id||'');
 function positionChat(r){
  const chat=$('.r34-chat',r.card);
  if(!chat||!chat.getClientRects().length)return;
  if(window.MoshChat34?.layout)window.MoshChat34.layout(chat);
  else if(!r.mt.lastFeed){
   const feed=$('.task-running-thread',chat);
   if(feed){
    feed.scrollTop=feed.scrollHeight;
    requestAnimationFrame(()=>{if(feed.isConnected&&feed.clientHeight)feed.scrollTop=feed.scrollHeight;});
   }
  }
  r.mt.lastFeed=chat;
 }
 function setupDetails(r){
  const side=make('div','mt3-side'),content=make('div','mt3-body'),bar=make('div','mt3-bar');
  const more=disclosure('المزيد','mt3-more'),last=make('button','mt3-last r35-ui-navigation');
  more.firstElementChild.setAttribute('aria-label',englishLabel('المزيد'));
  last.type='button';
  const sender=make('b'),time=make('time'),preview=make('span');
  last.append(sender,time,preview);last.hidden=true;
  last.addEventListener('click',()=>{
   const b=r.taskTabs?.nav.querySelector('[data-panel="messages"]');
   if(b){b.click();b.focus({preventScroll:true});}
  });
  const log=make('div','mt3-timeline'),delegated=make('div','mt3-delegated');
  const read=nodeUi('small','mt3-read','البيانات الأساسية للقراءة فقط');
  setUi(read,'البيانات الأساسية للقراءة فقط','Basic details are read-only');
  r.readHead.append(read);
  const sub=disclosure('المهام الفرعية','mt3-sub');
  const brief=make('div','mt3-brief'),label=make('b'),copy=make('span');
  setUi(label,'المطلوب','Task brief');brief.append(label,copy);
  const ref=$('.mw08-meta',r.header);
  if(ref)ref.classList.add('mt3-ref');
  // Reuse the original close/back controls as well as the existing transfer handler.
  r.header.append(r.chrome);
  more.append(r.actions);
  bar.append(more,r.workflowActions);
  more.addEventListener('click',event=>{if(event.target.closest('button'))more.open=false;});
  more.addEventListener('keydown',event=>{
   if(event.key==='Escape'&&more.open){event.preventDefault();event.stopPropagation();more.open=false;more.firstElementChild.focus();}
  });
  more.addEventListener('focusout',event=>{if(event.relatedTarget&&!more.contains(event.relatedTarget))more.open=false;});
  r.root.addEventListener('pointerdown',event=>{if(more.open&&!more.contains(event.target))more.open=false;});
  r.root.classList.add('mt3');
  r.card.prepend(nodeUi('h3','mt3-details-heading','تفاصيل المهمة'),side);
  side.append(content,bar);
  content.append(r.top,r.execution,r.workflowFeedback,r.management);
  r.top.append(last,sub,log);
  r.mt={side,content,bar,more,last,preview,sender,time,log,sub,delegated,brief,copy,read,filter:'all'};
  log.addEventListener('click',e=>{
   const b=e.target.closest('[data-mt3-filter]');if(!b)return;
   r.mt.filter=b.dataset.mt3Filter;
   const record=task(r.id);if(record)updateLog(r,record);
   $('[aria-pressed="true"]',log)?.focus({preventScroll:true});
  });
 }
 function updateLog(r,t){
  const v=r.mt,model=window.MoshTaskTimeline;
  if(!model)return;
  const key=JSON.stringify([v.filter,document.documentElement.lang,t._workDelegated,t.history,
   (t.workChat||[]).filter(m=>m.system||isReceipt(m)).map(m=>[m.id,m.by,m.time,m.text])]);
  if(key!==v.logKey){
   const open=$('details',v.log)?.open||false;
   v.logKey=key;
   v.log.innerHTML=model.render(t,v.filter);
   const details=$('details',v.log);
   if(t._workDelegated){
    details.append(v.delegated);
    v.delegated.hidden=v.filter==='execution';
   }
   details.open=open;
   details.addEventListener('toggle',()=>{
    if(!details.open&&v.delegated.dataset.workLoadFailed)delete v.delegated.dataset.loadedWorkActions;
    if(details.open&&v.filter!=='execution')void showWorkActions(task(r.id),v.delegated);
   });
   r.root.classList.add('mt3-has-log');
  }
  if(t._workDelegated&&$('details',v.log)?.open&&v.filter!=='execution')void showWorkActions(t,v.delegated);
 }
 function present(r,t){
  if(!t)return;
  if(!r.mt)setupDetails(r);
  const v=r.mt,chat=$('.r34-chat',r.card),tabs=r.taskTabs;
  // A hidden panel may be selected without making its underlying controls available.
  const hasChat=!!(tabs&&chat&&permitted(chat)&&String(chat.dataset.chat34Task)===String(t.id));
  r.root.classList.toggle('mt3-has-chat',hasChat);
  // Keep the original controls in the scrolling details pane. As grid siblings
  // these panels create an extra row that can take all the space from chat.
  for(const panel of all(':scope > [data-task-services-panel], :scope > .task-attachments-box',r.card)){
   v.content.append(panel);
  }
  if(tabs&&tabs.nav.parentNode!==r.card){
   v.side.after(tabs.nav,v.brief);
   tabs.nav.addEventListener('click',()=>{v.more.open=false;});
  }
  if(tabs&&tabs.nav.hidden===hasChat)tabs.nav.hidden=!hasChat;
  // Keep a single live view. Some read-only workspaces have no conversation tabs.
  if(r.needs){
   const {slot}=r.needs;
   if(hasChat&&slot.parentNode!==r.card)r.card.append(slot);
   if(!hasChat&&slot.parentNode!==r.info)r.info.insertBefore(slot,r.editor);
  }
  if(r.follow&&r.follow.parentNode!==v.content)v.content.insertBefore(r.follow,r.top);
  if(!r.workflowFeedback.hidden&&r.workflowFeedback.textContent&&v.content.firstElementChild!==r.workflowFeedback)v.content.prepend(r.workflowFeedback);
  v.read.hidden=!r.readOnly;
  setUi($('h3',r.readHead),'المطلوب','Task brief');
  const available=all('button',r.actions).some(b=>!b.hidden&&!b.classList.contains('mosh-auth-hidden')&&b.style.display!=='none');
  v.more.hidden=!available;
  if(!available&&v.more.open)v.more.open=false;
  v.bar.hidden=!available&&r.workflowActions.hidden;
  const sub=$(':scope>.mw08-children:not(.sd32-root-panel,.sd32-child-context)',r.top);
  if(sub&&sub!==v.subPanel){
   v.subPanel=sub;
   v.sub.append(sub);
   if($('tr.data,[data-board-child]',sub))v.sub.open=true;
  }
  v.sub.hidden=!v.subPanel||v.subPanel.hidden;
  if(v.subPanel){
   const count=all('tr.data,[data-board-child]',v.subPanel).length;
   setUi($('summary',v.sub),'المهام الفرعية ('+count+')','Subtasks ('+count+')');
  }
  updateLog(r,t);
  if(hasChat){
   const messages=t.workChat||[];
   const m=messages.slice().reverse().find(m=>m&&!m.system&&!m.deletedAt&&!isReceipt(m));
   v.last.hidden=!m;
   if(m){
    const author=m.by||m.author||m.userName||m.sender||'';
    set(v.sender,document.documentElement.lang==='en'?'Last message'+(author?' from '+author:''):'آخر رسالة'+(author?' من '+author:''));
    const stamp=new Date(m.time||m.at||m.createdAt);
    set(v.time,Number.isFinite(stamp.getTime())?stamp.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}):'');
    set(v.preview,m.text||m.message||m.body||m.note||m.name||englishLabel('مرفق'));
   }
   setLinks(v.copy,t.description||'');
   v.brief.hidden=!t.description;
  }else v.last.hidden=true;
  window.MoshTaskExpand?.mount(r.root,t);
  if(hasChat&&chat!==v.lastFeed&&chat.getClientRects().length)positionChat(r);
 }

 function setupTaskNeeds(r){
  if(!window.MoshApi?.operationsRequests?.enabled||!window.OperationsRequests)return;
  const slot=make('section','ops-task-slot'),label=make('span'),badge=make('span','mt3-requests-badge');
  const create=button('',()=>window.OperationsRequests.create('picker',r.id));
  create.dataset.taskNeedsCreate='';
  create.disabled=true;
  setUi(create,'طلب احتياج لهذه المهمة','New request for this task');
  attrUi(slot,'aria-label','طلبات المهمة','Task requests');
  setUi(label,'الطلبات','Requests');
  setUi(badge,'تحديث جديد','New update');
  badge.hidden=true;
  r.header.append(create);
  r.info.insertBefore(slot,r.editor);
  r.needs={slot,label,badge};
  queueMicrotask(()=>{
   if(!slot.isConnected)return;
   window.OperationsRequests.task(r.id,slot,(count,unread)=>{
    create.disabled=count==null;
    const suffix=count==null?'':' ('+count+')';
    setUi(label,'الطلبات'+suffix,'Requests'+suffix);
    badge.hidden=!unread;
   });
  });
 }
 function updateTaskTabs(r,t,chat){
  if(!chat||!t)return;
  if(!r.taskTabs){
   const nav=make('nav','mw08-task-tabs'),files=make('section','mw08-task-files');
   attrUi(nav,'aria-label','أقسام المهمة');attrUi(files,'aria-label','مرفقات المهمة');
   const panels=[['details','التفاصيل'],['messages','المحادثة'],['files','المرفقات']];
   if(r.needs)panels.push(['requests','']);
   const overlay=r.overlay&&window.MoshEmployeeTaskOverlay47?.current()?.id===r.id?r.overlay:null;
   const initial=panels.some(([key])=>key===overlay?.dataset.taskPanel)?overlay.dataset.taskPanel:'details';
   for(const [key,label] of panels){
    const b=button(label,()=>{
     r.root.dataset.taskTab=key;
     if(overlay)overlay.dataset.taskPanel=key;
     if(key==='messages')positionChat(r);
     for(const tab of nav.children)tab.setAttribute('aria-pressed',String(tab===b));
    });
    if(key==='requests')b.replaceChildren(r.needs.label,r.needs.badge);
    b.dataset.panel=key;b.setAttribute('aria-pressed',String(key===initial));nav.append(b);
   }
   r.header.after(nav);r.card.append(files);r.root.dataset.taskTab=initial;
   r.taskTabs={nav,files};
  }
  const {nav,files}=r.taskTabs;
  const keyOf=item=>item.attachmentKey||item.key||item.fileKey||item.storageKey||item.id||item;
  const creation=new Map(),conversation=new Map();
  for(const item of t.attachments||[])if(!item.deletedAt)creation.set(keyOf(item),item);
  for(const message of t.workChat||[]){
   if(message.kind!=='media'&&!message.attachmentKey)continue;
   const key=keyOf(message),metadata=creation.get(key);
   creation.delete(key);
   if(message.deletedAt)conversation.delete(key);
   else conversation.set(key,{...metadata,...message});
  }
  const messageCount=(t.workChat||[]).filter(m=>!isReceipt(m)).length,fileCount=creation.size+conversation.size;
  setUi(nav.children[1],`المحادثة (${messageCount})`,`Conversation (${messageCount})`);
  setUi(nav.children[2],`المرفقات (${fileCount})`,`Attachments (${fileCount})`);
  const section=(label,items,empty)=>`<section><h3>${uiLabel(label+' ('+items.size+')',englishLabel(label)+' ('+items.size+')')}</h3>${items.size
   ?Array.from(items.values(),item=>'<div class="mw08-file-row">'+window.MoshChat34.attachmentHtml(item)+'</div>').join('')
   :`<p class="muted">${uiLabel(empty)}</p>`}</section>`;
  const content=section('مرفقات إنشاء المهمة',creation,'لم تُرفق ملفات عند الإنشاء.')+
   section('مرفقات المحادثة',conversation,'لم تُرسل ملفات في المحادثة.');
  if(r.filesMarkup!==content){files.innerHTML=content;r.filesMarkup=content;}
 }
 function ensure(card){
  let r=records.get(card);if(r)return r;
  const name=$('[id^="taskEditTitle_"]',card),toolbar=card.previousElementSibling;
  if(!name||!toolbar?.classList.contains('toolbar'))return null;
  const id=name.id.slice('taskEditTitle_'.length),nativeBack=$('.toolbar-left>button',toolbar);
  if(!nativeBack)return null;
  const stage=card.parentElement,overlay=card.closest('#emp47TaskStage'),root=make('section','mw08-workspace');root.dataset.taskId=id;
  const chrome=make('div','mw08-chrome'),crumb=nodeUi('span','','تفاصيل المهمة'),header=make('header','mw08-header'),identity=make('div','mw08-identity'),title=make('h2'),meta=make('p','mw08-meta'),status=make('span','mw08-status'),actions=make('div','mw08-head-actions');
  const taskReference=make('p','mw08-meta'),taskNumber=make('bdi');taskNumber.dir='ltr';
  taskReference.append(nodeUi('span','','رقم المهمة','Task Number'),document.createTextNode(' '),taskNumber);
  const parentTitle=make('h1','mw08-parent-title'),subtaskTitle=make('h3','mw08-subtask-title');
  parentTitle.hidden=subtaskTitle.hidden=true;
  const workflowActions=make('div','mw08-workflow-actions');workflowActions.setAttribute('role','group');attrUi(workflowActions,'aria-label','إجراءات تنفيذ المهمة ومراجعتها');workflowActions.hidden=true;
  const workflowFeedback=make('p','muted');workflowFeedback.setAttribute('role','status');workflowFeedback.hidden=true;
  identity.append(title,parentTitle,subtaskTitle,taskReference,meta);header.append(identity,status,actions);
  const top=make('div','mw08-top'),info=make('section','mw08-info'),readHead=make('div','mw08-section-head'),brief=make('p','mw08-brief'),facts=make('dl','mw08-facts');
  const editor=disclosure('تعديل التفاصيل','mw08-editor'),editorBody=make('div','mw08-editor-body'),saveActions=make('div','mw08-save-actions');editor.append(editorBody,saveActions);
  readHead.append(nodeUi('h3','','تفاصيل المهمة'));info.append(readHead,brief,facts,editor);top.append(info);
  const management=disclosure('إجراءات المهمة','mw08-management'),nativeActions=make('div','mw08-native-actions');management.append(nativeActions);
  const execution=make('div','mw08-execution');
  toolbar.before(root);root.append(chrome,header,workflowFeedback,execution,card);card.prepend(top);card.append(management);
  if(overlay){overlay.closest('#emp47TaskOverlay').classList.add('mw08-overlay');const originalClose=document.getElementById('emp47TaskClose');const close=button('إغلاق',()=>originalClose?.click());attrUi(close,'aria-label','إغلاق صفحة المهمة');if(/openTaskDetails\(/.test(nativeBack.getAttribute('onclick')||'')){nativeBack.dataset.closeModal='';chrome.append(nativeBack,close);}else{chrome.append(crumb,close);nativeBack.classList.add('mw08-native-back');}}
  else{const isParent=nativeBack.hasAttribute('data-subtask-back')||/openTaskDetails\(/.test(nativeBack.getAttribute('onclick')||'');if(isParent){chrome.append(nativeBack);const close=button('إغلاق',()=>{nativeBack.click();});attrUi(close,'aria-label','إغلاق المهمة الفرعية والرجوع للرئيسية');chrome.append(close);}else{window.MoshLanguage ? window.MoshLanguage.setText(nativeBack,'إغلاق') : (nativeBack.textContent='إغلاق');attrUi(nativeBack,'aria-label','إغلاق صفحة المهمة والرجوع للقائمة');chrome.append(crumb,nativeBack);}}
  chrome.insertBefore(workflowActions,chrome.lastElementChild);
  all('button',toolbar).forEach(b=>{if(b===nativeBack)return;if(b.matches('.save-btn,.cancel-edit-btn'))saveActions.append(b);else nativeActions.append(b);});
  toolbar.classList.add('mw08-original-toolbar');root.append(toolbar);
  explainDepartmentLock(card,id);
  const transfer=button('تحويل المهمة',()=>{
   const select=$('[id^="managerTransferDept_"]',card);
   const field=select||taskInput(card,'taskEditDepartment_',id);
   if(!field||field.disabled||!permitted(field))return;
   // The header stays visible on messages and files, but the transfer controls live in Details.
   if(r.taskTabs&&root.dataset.taskTab!=='details')$('[data-panel="details"]',r.taskTabs.nav)?.click();
   if(select)management.open=true;
   else{
    editor.open=true;
    const pv=$('.pv-task-info',editor);if(pv)pv.open=true;
   }
   field.scrollIntoView({block:'center',behavior:'auto'});
   field.focus({preventScroll:true});
  });
  transfer.hidden=true;actions.append(transfer,button('إجراءات المهمة',()=>{management.open=!management.open;if(management.open)management.scrollIntoView({block:'nearest',behavior:'auto'});}));
  r={id,card,stage,root,chrome,header,title,parentTitle,subtaskTitle,taskNumber,meta,status,actions,workflowActions,workflowFeedback,transfer,top,info,readHead,brief,facts,editor,editorBody,saveActions,management,nativeActions,execution,overlay,signature:''};records.set(card,r);
  setupTaskNeeds(r);
  if(overlay)window.MoshEmployeeTaskOverlay47?.enforce?.(id);
  root.addEventListener('input',e=>{if(e.target.closest('.mw08-editor'))schedule();});
  return r;
 }
 // A subtask is mounted next to the parent stage. Its controls cannot inherit
 // the parent's overlay lock. Check the child's own department instead.
 function guardSubtask(r,t,auth){
  if(r.stage.id!=='subTaskDetailsWorkspace'||!t?.parentTaskId)return;
  const app=workflowApp(t);
  const can=action=>!!(app&&auth?.canModule?.(app,action,'work'));
  if(!can('edit')){
   r.saveActions.hidden=true;
   for(const el of all('input,select,textarea,button',r.editorBody).concat(all('button',r.saveActions))){
    if(!el.disabled)el.disabled=true;
   }
  }
  for(const [selector,permission] of [['.delete-task-btn','delete'],['button[onclick*="finishSubTask"]','approve']]){
   if(can(permission))continue;
   for(const el of all(selector,r.nativeActions)){
    if(!el.disabled)el.disabled=true;
    if(!el.hidden)el.hidden=true;
   }
  }
 }
 function arrange(r){
  const {card,editorBody,info,top,management,nativeActions,execution}=r;
  // Preserve original field IDs and listeners, including deadline controls and permission locks.
  const pv=$(':scope>.pv-task-info',card),grid=$(':scope>.field-grid',card);
  if(pv){pv.open=true;editorBody.append(pv);}else if(grid)editorBody.append(grid);
  all(':scope>.field',card).forEach(n=>editorBody.append(n));
  const guide=$(':scope>.mk29-task-guide',card);if(guide)info.append(guide);
  const flags=$('.r19-task-status-panel',card);if(flags&&flags.parentElement!==info)info.insertBefore(flags,r.editor);
  const employee=$('.emp48-workflow',r.stage);if(employee&&employee.parentElement!==execution)execution.append(employee);
  const manager=$('.task-manager-controls',card);if(manager&&manager.parentElement!==management)management.append(manager);
  const support=$('.task-support-panel',card);if(support&&support.parentElement!==management)management.append(support);
  const shared=$('.sd32-root-panel,.sd32-child-context',card);if(shared&&shared.parentElement!==top){shared.classList.add('mw08-children');top.append(shared);}
  const childPanel=all('.panel',card).find(p=>!p.closest('.mw08-management')&&(p.hasAttribute('data-board-children')||$('button[onclick*="openSubTaskModal"]',p)||$('h3',p)?.textContent.trim()==='المهام الفرعية'));
  if(childPanel&&childPanel.parentElement!==top&&childPanel.parentElement!==r.mt?.sub){childPanel.classList.add('mw08-children');top.append(childPanel);}
  if(childPanel){const packageInfo=all(':scope>div',card).find(n=>n!==top&&n.textContent.trim().startsWith('تقدم الباقة:'));if(packageInfo){packageInfo.classList.add('mw08-package-info');childPanel.append(packageInfo);}const table=$('table',childPanel),headers=table?all('th',table).map(n=>n.textContent.trim()):[];if(table)all('tr.data',table).forEach(row=>all('td',row).forEach((cell,i)=>{if(headers[i])attrUi(cell,'data-mw08-label',headers[i]);}));}
  let chat=$('.r34-chat',card);const sourceTask=task(r.id);
  if(!chat&&sourceTask&&window.MoshAlerts19?.canViewTask(sourceTask)&&window.MoshChat34){card.insertAdjacentHTML('beforeend',window.MoshChat34.html(sourceTask));chat=$('.r34-chat',card);}
  if(chat&&chat.parentElement!==card)card.append(chat);
  updateTaskTabs(r,sourceTask,chat);
  // Existing subtask completion and package information remain available, with original actions.
  all(':scope>div',card).filter(n=>n!==top&&n!==r.mt?.side&&!n.classList.contains('r19-task-status-panel')&&!n.classList.contains('r34-chat')&&!n.classList.contains('mw08-management')).forEach(n=>{
   if(n.querySelector('button[onclick*="finishSubTask"]'))nativeActions.append(n);
   else if(n.classList.contains('panel')&&!n.children.length&&!n.textContent.trim())n.classList.add('mw08-empty-wrapper');
  });
  const hasChildren=all(':scope>.mw08-children,:scope>.mt3-sub>.mw08-children',top).some(p=>!p.hidden);r.root.classList.toggle('mw08-has-children',hasChildren);
  const auth=window.MoshAuth37;
  guardSubtask(r,sourceTask,auth);
  const deadline=taskInput(editorBody,'taskEditDueDate_',r.id);
  if(deadline?.disabled||deadline?.readOnly){
   for(const el of all('.r34-deadline select,.r34-deadline input',editorBody))if(!el.disabled)el.disabled=true;
  }
  const marketingEmployee=auth?.taskScope?.()==='mine'&&auth?.departmentApp?.()==='marketing';
  if(marketingEmployee){
   all('input,textarea,select,button',editorBody).forEach(control=>{if(!control.disabled)control.disabled=true;});
   r.saveActions.hidden=true;
  }
  r.readOnly=marketingEmployee||!!r.root.closest('.emp47-readonly')||r.saveActions.hidden||
   !all('.save-btn',r.saveActions).some(b=>permitted(b)&&!b.disabled);
  const editable=!r.readOnly&&all('input,textarea,select',editorBody).some(n=>!n.disabled&&!n.readOnly&&!n.hidden&&!n.closest('[hidden]'));
  setUi($('summary',r.editor),editable?'تعديل التفاصيل':'عرض التفاصيل');
  const target=$('[id^="managerTransferDept_"]',card)||taskInput(card,'taskEditDepartment_',r.id);
  const transferAction=$('button[onclick*="managerTransferTask"]',card),t=task(r.id);
  const canRoute=t?.managerRoutingAvailable===true;
  r.root.toggleAttribute('data-manager-routing',canRoute);
  const sendFromBoard=!canRoute&&adminDestinations(r,t).length>0;
  if(sendFromBoard){
   if(!r.adminTransfer){
    r.adminTransfer=button('إرسال إلى قسم',()=>sendFromTasks(r));
    setUi(r.adminTransfer,'إرسال إلى قسم','Send to department');
    r.transfer.before(r.adminTransfer);
   }
   const field=taskInput(card,'taskEditDepartment_',r.id);
   if(field&&!field.disabled)field.disabled=true;
  }
  if(r.adminTransfer)r.adminTransfer.hidden=!sendFromBoard;
  const reopen=reopenAvailable(r,t);
  if(reopen&&!r.reopen){
   r.reopen=button('إعادة فتح للتعديل',()=>reopenPackage(r));
   setUi(r.reopen,'إعادة فتح للتعديل','Reopen for revision');
   r.reopen.classList.add('primary');
   nativeActions.prepend(r.reopen);
  }
  if(r.reopen)r.reopen.hidden=!reopen;
  const locked=window.MoshTaskFollowUp?.decision(t)||t?.followUp?.stage==='changes';
  const hasRoute=t?.handoffAvailable||t?.followUpActions?.includes('reroute')||window.MoshTaskFollowUp?.requiresReview?.(t);
  const canTransfer=!canRoute&&!sendFromBoard&&!locked&&!hasRoute&&!!target&&!target.disabled&&permitted(target)&&(!transferAction||permitted(transferAction))&&!t?.sharedDistributionChild&&!t?.socialFlow;
  const reviewTransfer=!!transferAction&&t?.employeeState==='submitted'&&!t.customerPackageId;
  r.transfer.toggleAttribute('data-manager-review-transfer',reviewTransfer);
  setUi(r.transfer,reviewTransfer?'تحويل لقسم آخر':'تحويل المهمة',reviewTransfer?'Transfer to another department':'Transfer task');
  r.transfer.hidden=!canTransfer;r.transfer.disabled=!!transferAction?.disabled;
  const hasManagement=reopen||!locked&&(all('button',management).some(b=>permitted(b))||!!manager||!!support);
  execution.hidden=!!window.MoshTaskFollowUp?.decision(t);
  const editPublication=!r.readOnly&&canCorrectCustomer(r,t)&&window.adminPublicationEdit?.(t);
  r.editor.hidden=!editPublication&&!!(window.MoshTaskFollowUp?.decision(t)||window.MoshTaskFollowUp?.awaitingPublication?.(t));
  management.hidden=!hasManagement;r.actions.lastElementChild.hidden=!hasManagement;
 }
 function refresh(r){
  const row=task(r.id);
  if(!row){
   $('[data-correct-task-customer]',r.readHead)?.remove();r.signature='';
   if(r.facts.querySelector('[data-manager-route]')){r.facts.replaceChildren();r.signature='';}
   return;
  }
  const canRoute=row.managerRoutingAvailable===true;
  const waitingForDistribution=row.pendingManagerDistribution||
   (canRoute&&['distribution','production_assignment'].includes(row.socialFlow?.stage));
  const t=waitingForDistribution?{...row,assignee:'',assigneeId:''}:row;
  const name=window.MoshTaskUI?.title(t)||t.title||'المهمة';
  const parent=t.parentTaskId?task(t.parentTaskId):null;
  const parentName=parent?(window.MoshTaskUI?.title(parent)||parent.title):t.parentTaskTitle;
  const hasParentTitle=!!(t.parentTaskId&&parentName);
  const taskNumber=t.taskNo||t.number||t.id;
  const viewer=window.MoshApi?.user;
  const packageRevision=window.MoshTaskUI?.packageRevisionHtml?.(t)||'';
  const values=[name,hasParentTitle?parentName:'',taskNumber,t.customer,t.department,t.assignee,t.dueDate,t.description,t.notes,t.status,t.employeeState,t.returnedForRevision,t.keyAccountFlow?.status,t.customerPackageId,t.packageItemType,packageRevision,viewer?.id,viewer?.customerPackagePermissions?.view];const signature=JSON.stringify(values);
  const revision=t.socialFlow?.revisionNote;
  const flow=window.MoshTaskFollowUp;
  const canCorrect=canCorrectCustomer(r,t);
  const taskSignature=signature+JSON.stringify([canCorrect,t.customerId,canRoute,(canCorrect||canRoute||t.handoffAvailable)&&t._version,t.handoffAvailable,t.socialFlow?.handoffFrom,t.marketingApprovalIntent,t.socialFlow?.stage,revision,t.socialFlow?.returnedForInfo,t.socialFlow?.handoffNote,t.followUp,t.followUpActions,
    (t.followUp||t.followUpActions?.length)&&t._version]);
  if(taskSignature===r.signature)return;r.signature=taskSignature;
  const followHtml=(flow?.summary(t)||'')+(flow?.buttons(t)||'');
  if(followHtml){
   if(!r.follow){r.follow=make('div','task-follow-panel');r.header.after(r.follow);}
   r.follow.innerHTML=followHtml;
  }else if(r.follow){r.follow.remove();r.follow=null;}
  $('.customer-package-link',r.readHead)?.remove();
  $('.mt54-package-revision',r.readHead)?.remove();
  if(packageRevision)r.readHead.insertAdjacentHTML('beforeend',packageRevision);
  const packageLink=window.MoshCustomerPackageTasks?.taskLink(t);
  if(packageLink)r.readHead.append(packageLink);
  $('[data-correct-task-customer]',r.readHead)?.remove();
  if(canCorrect){
   const correction=button('تغيير العميل',()=>void correctCustomer(r));
   setUi(correction,'تغيير العميل','Change customer');
   correction.dataset.correctTaskCustomer='';r.readHead.append(correction);
  }
  if(r.title.hidden!==hasParentTitle)r.title.hidden=hasParentTitle;
  if(r.parentTitle.hidden===hasParentTitle)r.parentTitle.hidden=!hasParentTitle;
  if(r.subtaskTitle.hidden===hasParentTitle)r.subtaskTitle.hidden=!hasParentTitle;
  if(hasParentTitle||String(t.title||t.name||'').trim())set(r.title,hasParentTitle?'':name);else setUi(r.title,name);
  set(r.parentTitle,hasParentTitle?parentName:'');
  if(!hasParentTitle||String(t.title||t.name||'').trim())set(r.subtaskTitle,hasParentTitle?name:'');else setUi(r.subtaskTitle,name);
  set(r.taskNumber,taskNumber);
  const department=t.sharedDepartment||t.department,englishDepartment=englishLabel(department);
  const meta=[t.customer,department].filter(Boolean).join(' · ');
  if(englishDepartment!==department)setUi(r.meta,meta,[t.customer,englishDepartment].filter(Boolean).join(' · '));else set(r.meta,meta);
  const waitingForClient=t.keyAccountFlow?.status==='pending';
  const step=window.MoshSocialSubtask?.stage(t);
  const approval=window.MoshManagerApprovals28?.intentStatus?.(t);
  if(flow?.opinion?.(t))setUi(r.status,'للاطلاع وإبداء الرأي','Feedback requested');
  else if(t.customerPackageId&&t.status==='completed')setUi(r.status,'منجزة','Completed');
  else if(t.pendingManagerDistribution||(!t.assigneeId&&!t.assignee&&t.assignmentMode==='manager'&&t.status==='in_progress'&&!step&&!waitingForClient&&t.employeeState!=='finished'))
   setUi(r.status,'بانتظار التوزيع','Awaiting assignment');
  else if(step)setUi(r.status,...step);
  else if(approval)setUi(r.status,...approval);
  else if(flow?.label(t))setUi(r.status,flow.label(t));
  else setUi(r.status,waitingForClient?'بانتظار موافقة العميل':typeof workflowEmployeeLabel==='function'?workflowEmployeeLabel(t):t.status,waitingForClient?'Awaiting Client Approval':undefined);
  setLinks(r.brief,t.description||'');r.brief.hidden=!t.description;
  // The employee overlay already includes this note in its receipt panel.
  if(revision&&!r.card.closest('#emp47TaskStage')){
   if(!r.revision){
    r.revision=make('div','mr49-return-note');
    const heading=make('b'),body=make('p');body.dir='auto';body.dataset.moshRecord='';
    setUi(heading,'التعديل المطلوب','Requested changes');
    r.revision.append(heading,body);r.info.insertBefore(r.revision,r.brief);
   }
   setLinks($('p',r.revision),revision);
  }else if(r.revision){r.revision.remove();r.revision=null;}
  const noAssignment=finishedPackage(t);
  const facts=[['العميل',t.customer,false],['القسم',department,true,undefined,'department'],
   ['المسؤول',t.assignee||(noAssignment?'لا يوجد تكليف حالي':'بانتظار التوزيع'),!t.assignee,noAssignment?'No active assignment':undefined,'employeeId'],
   ['التسليم',t.dueDate||'غير محدد',!t.dueDate]];
  r.facts.replaceChildren();
  for(const [key,value,systemLabel,en,route] of facts){
   const item=make('div'),dd=make('dd'),label=canRoute&&route?routeTrigger(r,route,t,viewer):dd;
   if(systemLabel)setUi(label,value||'—',en);else set(label,value||'—');
   if(label!==dd)dd.append(label);
   item.append(nodeUi('dt','',key),dd);r.facts.append(item);
  }
  let note=$(':scope>.mw08-notes',r.info);if(!note){note=disclosure('ملاحظات قبل التنفيذ','mw08-notes');note.append(make('p'));r.info.insertBefore(note,r.editor);}setLinks($('p',note),t.notes||'');note.hidden=!t.notes;
 }
 function decorate(){
  frame=0;all('.sales-task-card').forEach(card=>{const r=ensure(card);if(r){arrange(r);refresh(r);syncWorkflowActions(r);present(r,task(r.id));}});
  if(routeMenu&&!routeMenu.trigger.getClientRects().length)closeRoute();
 }
 function schedule(){if(!frame)frame=requestAnimationFrame(decorate);}
 const observer=new MutationObserver(ms=>{if(ms.some(m=>m.type==='childList'||m.type==='attributes'&&m.oldValue!==m.target.getAttribute(m.attributeName)&&!m.target.closest?.('.mw08-workflow-actions')))schedule();});observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeOldValue:true,attributeFilter:['disabled','hidden','class','style','aria-disabled']});
 ['mosh:ui-ready','mosh:saved','mosh:refreshed','mosh:r19-change','mosh:permissions-applied'].forEach(e=>document.addEventListener(e,schedule));
 window.MoshTaskWorkspace08={decorate,schedule,hasTaskDraft,showWorkActions,version:'08'};schedule();
})();
