(function(){
'use strict';
if(window.MoshPermissions38)return;
const norm=v=>String(v==null?'':v).trim().toLowerCase().replace(/\s+/g,' ');
const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const arr=v=>Array.isArray(v)?v:[];
const appDept={admin:'الإدارة',hr:'الموارد البشرية',sales:'المبيعات',marketing:'التسويق',social:'النشر',design:'التصميم',photo:'التصوير',editing:'المونتاج',promotion:'الترويج',logistics:'اللوجستيات',purchases:'المشتريات',accounting:'المحاسبة',warehouses:'المستودعات العامة',platform:'MOSH MEDIA'};
let q='';let installing=false;const customerFilters=new Map(),rowActionsInFlight=new Set();
function user(){try{return window.MoshAuth37?.current?.()||null}catch(e){return null}}
function marketingOnly(app,u=user()){return app==='marketing'&&u?.marketingTasksOnly===true}
function scope(){try{return window.MoshAuth37?.taskScope?.()||'all'}catch(e){return 'all'}}
function deptApp(){try{return window.MoshAuth37?.departmentApp?.()||''}catch(e){return ''}}
function profile(u=user()){try{const staff=arr(appState()?.staffProfiles);const ids=[u?.employeeId,(typeof currentUser!=='undefined'?currentUser?.employeeId:''),(typeof currentUser!=='undefined'?currentUser?.staffId:'')].filter(Boolean).map(String);for(const id of ids){const p=staff.find(x=>String(x?.id)===id||String(x?.employeeNo||'')===id);if(p)return p;}const names=[u?.name,u?.username,(typeof currentUser!=='undefined'?currentUser?.name:''),(typeof currentUser!=='undefined'?currentUser?.username:'')].filter(Boolean).map(norm);for(const n of names){const p=staff.find(x=>norm(x?.name)===n||norm(x?.username)===n||norm(x?.email)===n);if(p)return p;}return null}catch(e){return null}}
function tokens(u=user()){const p=profile(u),cu=(typeof currentUser!=='undefined'?currentUser:null),ids=new Set(),names=new Set();[u?.employeeId,cu?.employeeId,cu?.staffId,p?.id,p?.employeeNo].filter(Boolean).forEach(x=>ids.add(String(x)));[u?.name,u?.username,cu?.name,cu?.username,cu?.email,p?.name,p?.username,p?.email,p?.systemUsername].filter(Boolean).forEach(x=>names.add(norm(x)));return {ids,names,p}}
function assignedValues(t){const vals=[];const keys=['assignee','assignedTo','assigneeName','employeeName','employeeId','assigneeId','assignedToId','assignedEmployeeId','worker','workerName'];for(const k of keys){const v=t?.[k];if(v!=null)vals.push(v)}for(const k of ['assignees','assignedEmployees','employees','team','members']){for(const x of arr(t?.[k]))vals.push(x)}return vals}
function matchValue(v,tk){if(v==null)return false;if(typeof v==='object')return ['id','employeeId','assigneeId','name','employeeName','username','email'].some(k=>v[k]!=null&&matchValue(v[k],tk));const raw=String(v),n=norm(raw);return tk.ids.has(raw)||tk.names.has(n)}
function isMine(t,u=user()){try{if(window.MoshEmployeeTasks41?.isMine)return !!window.MoshEmployeeTasks41.isMine(t)}catch(e){}const tk=tokens(u);return assignedValues(t).some(v=>matchValue(v,tk))}
function sameDept(t,u=user()){const a=norm(t?.department),b=norm(u?.department);return !!a&&!!b&&(a===b||a==='قسم '+b||'قسم '+a===b)}
function canTask(t,u=user()){if(!u||!t)return false;const s=scope();if(s==='all')return true;if(s==='department')return sameDept(t,u)||staffManagesDepartment(u.employeeId,t.department)||isMine(t,u);if(s==='mine')return isMine(t,u);return false}
function allTasks(){try{return arr(appState()?.salesTasks).filter(Boolean)}catch(e){return []}}
function activeTask(t){const st=norm(t?.status),es=norm(t?.employeeState);return !['completed','cancelled','canceled','deleted','done','منتهية','ملغاة'].includes(st)&&!['completed','done','منتهية'].includes(es)}
function rowActionKey(account,id){return JSON.stringify([account,id])}
function canOpenRow(t,app){return window.MoshAuth37?.canModule?.(app,'details')||window.MoshSocialSubtask?.marketingAssignment?.(t)}
function rowActions(t,app,openLabel='فتح'){
 if(!canOpenRow(t,app))return '';
 const scoped=window.MoshSocialSubtask?.marketingAssignment?.(t)?' r35-ui-navigation':'';
 const open='<button type="button" class="auth38-open'+scoped+'" data-auth38-open="'+esc(t.id)+'">'+taskViewMarkup(openLabel)+'</button>';
 const inbox=window.MoshTaskInbox49,action=inbox?.nextReceiptAction?.(t);
 if(!action)return open;
 const saving=rowActionsInFlight.has(rowActionKey(window.MoshApi?.user?.id,String(t.id)));
 const disabled=saving||inbox.isBusy?.(t.id);
 const label=saving?'جارٍ الحفظ…':action==='receive'?'استلام المهمة':'بدء التنفيذ';
 return '<div style="display:inline-flex;flex-wrap:wrap;gap:6px;align-items:center">'+open+
  '<button type="button" class="auth38-open r35-ui-navigation" data-auth38-action="'+action+
  '" data-auth38-action-task="'+esc(t.id)+'"'+(disabled?' disabled':'')+'>'+taskViewMarkup(label)+'</button></div>';
}
async function performRowAction(app,id,action){
 const owner=window.MoshApi?.user?.id;
 const section=document.getElementById(app+'App');
 const navigation=window.MoshNavigation33;
 const navigationState=navigation?.snapshot?.();
 const inbox=window.MoshTaskInbox49;
 const t=mineRows(app).find(task=>String(task.id)===id);
 const key=rowActionKey(owner,id);
 const stillHere=()=>window.MoshApi?.user?.id===owner&&section?.classList.contains('active')&&
  shouldMine(app)&&(!navigationState||navigation.isCurrent(navigationState));
 if(!owner||!t||!stillHere()||!canOpenRow(t,app)||!inbox?.perform||
    rowActionsInFlight.has(key)||inbox.isBusy?.(id)||inbox.nextReceiptAction?.(t)!==action)return;
 rowActionsInFlight.add(key);
 try{
  renderMine(app);
  const saved=await inbox.perform(action,id);
  if(!stillHere())return;
  if(!saved){
   const error=inbox.error?.(id);
   if(error)window.MoshUI19?.toast?.(error,true);
   return;
  }
  const overlay=window.MoshEmployeeTaskOverlay47;
  const opened=overlay?.current?.()?.id;
  if(!opened||opened===id)overlay?.open?.(id,'messages');
 }catch(error){
  if(stillHere())window.MoshUI19?.toast?.(error.message||'تعذّر تنفيذ إجراء المهمة.',true);
 }finally{
  rowActionsInFlight.delete(key);
  if(stillHere())renderMine(app);
 }
}
function mineRows(app){
 // The personal feed can also include tasks in other departments or private work.
 if(marketingOnly(app))return arr(window.MoshEmployeeTasks41?.mine?.())
  .filter(t=>window.MoshSocialSubtask?.marketingAssignment?.(t));
 let base=null;try{if(scope()==='mine'&&window.MoshEmployeeTasks41?.mine)base=window.MoshEmployeeTasks41.mine()}catch(e){}
 return Array.isArray(base)?base:allTasks().filter(t=>canTask(t)&&activeTask(t));
}
function rowStatus(t,app){
 const flow=window.MoshSocialSubtask;
 const stage=app==='marketing'&&flow?.handoffOnly?.(t)&&flow.stage?.(t);
 return stage?taskViewMarkup(...stage):taskViewMarkup(taskStatus(t));
}
function matchesTaskSearch(t){if(!q)return true;const text=[t.taskNo,t.number,t.id,t.title,t.customer,t.sharedDepartment,t.department,t.assignee,t.assigneeName,t.employeeName,t.description].map(norm).join(' ');return text.includes(norm(q))}
function taskStatus(t){if(norm(t?.employeeState)==='paused')return 'متوقفة مؤقتاً';if(['submitted','pending'].includes(norm(t?.employeeState))||norm(t?.managerApprovalStatus)==='pending')return 'بانتظار المراجعة';if(['working','received','paused'].includes(norm(t?.employeeState)))return 'قيد التنفيذ';if(norm(t?.status)==='in_progress')return 'جارية';return t?.employeeState||t?.status||'مُعيّنة'}
function openTask(id,app){
 if(marketingOnly(app))return mineRows(app).some(t=>String(t.id)===String(id))&&window.MoshEmployeeTaskOverlay47?.open?.(id);
 const t=allTasks().find(x=>String(x.id)===String(id));if(!canTask(t)){try{toast('هذه المهمة ليست ضمن صلاحية هذا الحساب.',true)}catch(e){}return false}try{if(scope()==='mine'&&window.MoshEmployeeTasks41?.openTask)return window.MoshEmployeeTasks41.openTask(id);if(typeof window.openProductiveTaskDetails==='function')return window.openProductiveTaskDetails(app,id,'running');if(typeof window.openTaskDetails==='function')return window.openTaskDetails(id)}catch(e){console.error(e)}return false}
function hostFor(app){const sec=document.getElementById(app+'App');if(!sec)return null;let h=sec.querySelector(':scope > [data-auth38-host="'+app+'"]');if(!h){h=document.createElement('div');h.id='auth38EmployeeTasksHost_'+app;h.dataset.auth38Host=app;sec.appendChild(h)}return h}
function setTaskOnlyLayout(app,on){
 const sec=document.getElementById(app+'App');
 if(!sec)return;
 sec.classList.toggle('auth38-task-only',!!on);
 const host=hostFor(app);
 const marketing=on&&marketingOnly(app);
 if(marketing)window.MoshUI15?.tabState?.(app,sec.dataset.departmentTaskKind==='subtask'?'subtasks':'running');
 for(const child of sec.children){
  if(child===host||(app==='social'&&child.id==='moshPublishingCalendar'))continue;
  if(marketing&&child.id==='m15Tabs_marketing'){child.style.display='';continue;}
  if(child.classList.contains('menu-strip')){
   child.style.display=on?'flex':'';
   for(const menu of child.querySelectorAll(':scope > .menu')){
    const running=menu.querySelector('#'+app+'RunningTab,[onclick*="openProductiveRunningTasksPage"]');
    menu.style.display=on&&!running?'none':'';
   }
  }else child.style.display=on?'none':'';
 }
 // The task workspace owns its visibility, even inside legacy department layouts.
 if(host)host.style.setProperty('display',on?'var(--auth38-task-host-display, block)':'none','important');
}
function personalTaskHeading(u,app,subtasks){
 const linked=u.employeeId&&typeof state!=='undefined'
  ?arr(state.staffProfiles).find(row=>String(row.id)===String(u.employeeId)):null;
 const name=String(u.name?.trim()||linked?.name?.trim()||u.username||'').trim().replace(/\s+/g,' ');
 const kind=app==='tasks'?taskViewMarkup('مهامي','My tasks')
  :subtasks?taskViewMarkup('المهام الفرعية','Subtasks'):taskViewMarkup('المهام الرئيسية','Main tasks');
 const title=name?taskViewMarkup('المهام الخاصة بـ','Tasks for')+' <bdi>'+esc(name)+'</bdi>':taskViewMarkup('مهامي','My tasks');
 const greeting=name?taskViewMarkup('يا','Hi')+' <bdi>'+esc(name.split(' ')[0])+'</bdi>'+taskViewMarkup('، ', ', '):'';
 const message=taskViewMarkup('هذه المهام الموكلة إليك. كل إنجاز منك يقرّب الفريق من هدفه.',
  'These are your assigned tasks. Every task you finish brings the team closer to its goal.');
 return '<div class="auth38-my-intro"><span class="auth38-my-kind">'+kind+'</span><h2>'+title+'</h2><p>'+greeting+message+'</p></div>';
}
function renderMine(app){
 if(app==='tasks'&&window.MoshAuth37?.canOpenTasksSection?.()!==true)return false;
 const sec=document.getElementById(app+'App');
 if(sec)delete sec.dataset.r36EmployeeTask;
 const u=user();if(!u)return false;
 const h=hostFor(app);if(!h)return false;
 setTaskOnlyLayout(app,true);
 const subtasks=sec?.dataset.departmentTaskKind==='subtask';
 const heading=personalTaskHeading(u,app,subtasks);
 const available=mineRows(app).filter(t=>app==='tasks'||!!t.parentTaskId===subtasks);
 const filterKey=JSON.stringify([u.id,u.employeeId,app,subtasks,marketingOnly(app,u)]);
 let customer=customerFilters.get(filterKey)||'';
 if(customer&&marketingOnly(app,u)&&!available.some(t=>productiveTaskCustomer(t)===customer)){
  customerFilters.delete(filterKey);
  customer='';
 }
 const rows=available.filter(t=>(!customer||productiveTaskCustomer(t)===customer)&&matchesTaskSearch(t));
 const customerOptions=productiveCustomerOptions(available,customer);
 const rowButtons=rows.map(t=>rowActions(t,app));
 const customerCard=productiveCustomerTaskCard(customer,rows,t=>rowActions(t,app,'فتح التفاصيل'));
 const sig=[filterKey,heading,q,customer,customerOptions,customerCard,rowButtons.join('|'),
  rows.map(x=>[x.id,x._version,x.status,x.employeeState,x.socialFlow?.stage,x.managerApprovalStatus,x.dueDate,x.assignee].join(':')).join('|')].join('~');
 if(h.dataset.auth38Sig===sig&&h.innerHTML)return true;
 h.dataset.auth38Sig=sig;
 h.innerHTML='<div class="auth38-my-tasks"><div class="auth38-my-head">'+heading+'<div class="auth38-my-count"><b>'+rows.length+'</b><span><span data-mosh-language-label="Open Task"><span data-mosh-arabic-source>مهمة مفتوحة</span></span></span></div></div>'+'<div class="auth38-my-toolbar"><input id="auth38MySearch" type="search" placeholder="بحث ضمن مهماتي..."'+(window.MoshLanguage?.translatedAttributes('placeholder','بحث ضمن مهماتي...')??'')+' value="'+esc(q)+'"><label><span data-mosh-language-label="Customer"><span data-mosh-arabic-source>العميل </span></span><select id="auth38CustomerFilter">'+customerOptions+'</select></label><span class="auth38-my-tag">'+taskViewDepartmentMarkup(appDept[app]||u.department||'')+'</span></div>'+(customerCard|| (rows.length?'<div class="auth38-my-scroll"><table class="auth38-my-table"><thead><tr><th scope="col"><span data-mosh-language-label="Order"><span data-mosh-arabic-source>تسلسل</span></span></th><th><span data-mosh-language-label="Task"><span data-mosh-arabic-source>المهمة</span></span></th><th><span data-mosh-language-label="Customer"><span data-mosh-arabic-source>العميل</span></span></th><th><span data-mosh-language-label="Department"><span data-mosh-arabic-source>القسم</span></span></th><th><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة</span></span></th><th><span data-mosh-language-label="Due Date"><span data-mosh-arabic-source>الموعد</span></span></th><th></th></tr></thead><tbody>'+rows.map((t,index)=>'<tr><td>'+(index+1)+'</td><td>'+MoshTaskUI.nameHtml(t)+'</td><td>'+MoshTaskUI.clientHtml(t)+'</td><td>'+taskViewDepartmentMarkup(t.department||'—')+'</td><td><span class="auth38-my-tag">'+rowStatus(t,app)+'</span></td><td>'+esc(t.dueDate||'—')+'</td><td>'+rowButtons[index]+'</td></tr>').join('')+'</tbody></table></div>':taskCustomerHeading(customer)+'<div class="auth38-my-empty">'+taskViewMarkup(available.length?'لا توجد مهام مفتوحة ضمن الفلتر الحالي.':'لا يوجد مهام')+'</div>'))+'</div>';
 h.querySelector('#auth38MySearch')?.addEventListener('input',e=>{
  const input=e.target, focused=document.activeElement===input;
  const start=input.selectionStart,end=input.selectionEnd;
  q=input.value;
  renderMine(app);
  const next=h.querySelector('#auth38MySearch');
  if(focused&&next&&next!==input){
   next.focus({preventScroll:true});
   next.setSelectionRange(start,end);
  }
 });
 h.querySelector('#auth38CustomerFilter')?.addEventListener('change',e=>{customerFilters.set(filterKey,e.target.value);renderMine(app)});h.querySelectorAll('[data-auth38-action]').forEach(b=>b.onclick=()=>void performRowAction(app,b.dataset.auth38ActionTask,b.dataset.auth38Action));h.querySelectorAll('[data-auth38-open]').forEach(b=>b.onclick=()=>openTask(b.dataset.auth38Open,app));if(app==='marketing'&&!marketingOnly(app,u)&&window.MoshTaskInbox49?.canTrackMarketing?.()){h.querySelector('.auth38-my-head')?.insertAdjacentHTML('beforeend','<button type="button" class="btn r35-ui-navigation" data-mr49-list="tracking"><span data-mosh-language-label="Track marketing tasks"><span data-mosh-arabic-source>متابعة مهام التسويق</span></span></button>');}return true}
function restore(app){setTaskOnlyLayout(app,false)}
function shouldMine(app){const u=user();if(marketingOnly(app,u))return true;if(!u||scope()!=='mine')return false;return app==='tasks'?window.MoshAuth37?.canOpenTasksSection?.()===true&&u.canTrackCompanyTasks!==true:app===deptApp()}
function enforce(app){
 const section=document.getElementById(app+'App');
 if(!user()||!section?.classList.contains('active')||window.MoshOps18?.isOperationPageOpen?.(app))return;
 if(shouldMine(app))return renderMine(app);
 if(section.classList.contains('auth38-task-only'))restore(app);
 return false;
}
function install(){if(installing)return;installing=true;try{
 const oldRun=window.openProductiveRunningTasksPage;if(typeof oldRun==='function'&&!oldRun.__auth38){const f=function(app){if(shouldMine(app))return renderMine(app);const r=oldRun.apply(this,arguments);setTimeout(()=>enforce(app),0);return r};f.__auth38=true;window.openProductiveRunningTasksPage=f}
 const oldDist=window.openProductiveDistributionPage;if(typeof oldDist==='function'&&!oldDist.__auth38){const f=function(app){if(shouldMine(app)){if(window.MoshPages?.pending(app))return openAppWith(app,()=>renderMine(app));try{if(typeof window.goApp==='function'&&document.getElementById(app+'App')&&!document.getElementById(app+'App').classList.contains('active'))window.goApp(app)}catch(e){}return renderMine(app)}if(window.MoshAuth37?.canModule&&!MoshAuth37.canModule(app,'dashboard')&&MoshAuth37.canModule(app,'running'))return window.openProductiveRunningTasksPage(app);return oldDist.apply(this,arguments)};f.__auth38=true;window.openProductiveDistributionPage=f}
 const oldGo=window.goApp;
 if(typeof oldGo==='function'&&!oldGo.__auth38){
  const f=function(app){
   const who=window.MoshApi?.user?.id;
   const r=oldGo.apply(this,arguments);
   if(r!==false)setTimeout(()=>{
    if(window.MoshApi?.user?.id===who&&shouldMine(app))enforce(app);
   },0);
   return r;
  };
  f.__auth38=true;window.goApp=f;
 }
 const oldDetails=window.openTaskDetails;if(typeof oldDetails==='function'&&!oldDetails.__auth38){const f=function(id){const t=allTasks().find(x=>String(x.id)===String(id));if(t&&!canTask(t)){try{toast('هذه المهمة ليست ضمن صلاحية هذا الحساب.',true)}catch(e){}return false}return oldDetails.apply(this,arguments)};f.__auth38=true;window.openTaskDetails=f}
 const oldPDetails=window.openProductiveTaskDetails;if(typeof oldPDetails==='function'&&!oldPDetails.__auth38){const f=function(app,id){const t=allTasks().find(x=>String(x.id)===String(id));if(t&&!canTask(t)){try{toast('هذه المهمة ليست ضمن صلاحية هذا الحساب.',true)}catch(e){}return false}return oldPDetails.apply(this,arguments)};f.__auth38=true;window.openProductiveTaskDetails=f}
 }finally{installing=false}}
function lockMineNavigation(){
 const u=user();if(!u)return;
 const active=document.querySelector('.view.active');
 const app=active?.id?.replace(/App$/,'');
 if(marketingOnly(app,u)){
  if(!active.dataset.r36EmployeeTask)enforce(app);
  return;
 }
 if(scope()!=='mine')return;
 const da=deptApp();if(!da)return;const sec=document.getElementById(da+'App');if(sec){document.getElementById(da+'DistributionTab')?.style.setProperty('display','none','important');document.querySelectorAll('#m15Tabs_'+da+' [data-mode="distribution"]').forEach(x=>x.style.setProperty('display','none','important'))}
 if(app&&shouldMine(app)&&!active.dataset.r36EmployeeTask)enforce(app)
}
document.addEventListener('mosh:section-enter',e=>{const section=document.getElementById(e.detail?.app+'App');if(section)delete section.dataset.r36EmployeeTask;});
for(const ev of ['mosh:tasks-refreshed','mosh:task-committed'])document.addEventListener(ev,()=>lockMineNavigation());
function start(){install();lockMineNavigation();let timer=0;new MutationObserver(()=>{clearTimeout(timer);timer=setTimeout(()=>{install();lockMineNavigation()},80)}).observe(document.body,{childList:true,subtree:true});setInterval(()=>{install();lockMineNavigation()},1500)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(start,30),{once:true});else setTimeout(start,30);
window.MoshPermissions38={version:'38.0',renderMine,restore,canTask,isMine,visibleTasks:()=>allTasks().filter(t=>canTask(t))};
})();
