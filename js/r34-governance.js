/* R34 governed approvals. All roles, routing and decisions are revalidated by the server. */
(function(){'use strict';
const U=window.Mosh34,{E,$,$$}=U;
const localized = value => window.MoshLanguage?.markup(value) ?? E(value);
const caption = (arabic, english) => window.MoshLanguage?.uiCaption(arabic, english) ?? arabic;
const B=(label,...args)=>U.B(window.MoshLanguage?.uiCaption(label)??label,...args);
let cfg=null,who='',approvalOwner='',inbox=null,loading=null,view='cancel',codeTimer=null;
const names={pending:'بانتظار المصادقة',approved:'معتمد',rejected:'مرفوض',expired:'منتهي الصلاحية',locked:'أُبطل بعد محاولات خاطئة',invalidated:'يحتاج طلباً جديداً',executed:'نُفّذ الإتلاف',cancelled:'ملغى'};
const status=x=>names[x]||x||'—';
function reset(){cfg=null;inbox=null;loading=null;who='';approvalOwner='';if(codeTimer)clearTimeout(codeTimer);codeTimer=null;$('#r34ApprovalsTop')?.remove();document.dispatchEvent(new Event('mosh:approvals-refreshed'));}
async function hierarchy(force=false){const s=U.snapshot();if(cfg&&who===s.owner&&!force)return cfg;const data=await U.request('/r34/hierarchy',{},s);cfg=data;who=s.owner;window.MoshApi.setReportingHierarchy?.(data);return data;}
function noticeError(e){window.MoshUI19?.toast(e.message||String(e),true);}
async function openHierarchy(){
 const h=await hierarchy(true);
 const people=(h.people||[]).map(person=>({...person,id:String(person.id)}));
 const options=[['',window.MoshLanguage?.uiCaption('اختر المسؤول','Choose a supervisor')??'اختر المسؤول'],...people.map(person=>[
  person.id,
  [person.name||person.id,person.department,!person.hasAccount?'يحتاج ربط حساب دخول':''].filter(Boolean).join(' — ')
 ])];
 const managers=new Map();for(const [dept,id]of Object.entries(h.departmentManagers||{})){if(!id)continue;const arr=managers.get(String(id))||[];arr.push(dept);managers.set(String(id),arr);}
 let rows=new Map(Object.entries(h.reportsTo||{}));if(h.executiveId&&h.generalManagerId)rows.set(String(h.executiveId),String(h.generalManagerId));for(const id of managers.keys())if(!rows.has(id))rows.set(id,'');
 const positionField=(source,english,key)=>{
  const label=window.MoshLanguage?.uiCaption(source,english)??source;
  const person=people.find(candidate=>candidate.id===String(h[key]));
  if(!person)return U.select(label,key,options,h[key]);
  return U.field(label,key+'Display',person.name||person.id,'text','readonly')+
   `<input type="hidden" name="${E(key)}" value="${E(person.id)}">`;
 };
 const html=U.note((window.MoshLanguage?window.MoshLanguage.uiCaption('حدّد تبعية مدراء الأقسام ثم المسؤولين الأعلى حتى المدير العام. هذا لا ينقل الموظف من قسمه ولا يمنح صلاحيات إضافية. الطلبات السابقة تبقى على مساراتها المحفوظة.',"Set the reporting line from department managers to their supervisors and the General Manager. Employees keep their current departments and permissions. Existing requests keep their approval routes."):('حدّد تبعية مدراء الأقسام ثم المسؤولين الأعلى حتى المدير العام. هذا لا ينقل الموظف من قسمه ولا يمنح صلاحيات إضافية. الطلبات السابقة تبقى على مساراتها المحفوظة.')))+
 `<div class="r34-grid">${positionField('المدير العام','General Manager','generalManagerId')}${positionField('المدير التنفيذي — يتبع للمدير العام','Executive Director — Reports to the General Manager','executiveId')}</div>`+
 `<label><span><input type="checkbox" name="enabled" ${h.enabled?'checked':''}> <span data-mosh-language-label="Enable the approval workflow for new requests"><span data-mosh-arabic-source>تفعيل التسلسل للطلبات الجديدة</span></span></span></label>`+
 `<div class="r34-table-wrap"><table><thead><tr><th><span data-mosh-language-label="Manager or supervisor"><span data-mosh-arabic-source>المدير / المسؤول</span></span></th><th><span data-mosh-language-label="Departments managed"><span data-mosh-arabic-source>الأقسام التي يديرها</span></span></th><th><span data-mosh-language-label="Reports to"><span data-mosh-arabic-source>يتبع إدارياً إلى</span></span></th></tr></thead><tbody data-hierarchy34></tbody></table></div>`+
 `<div class="r34-grid">${U.select((window.MoshLanguage?window.MoshLanguage.uiCaption('موافقات الموارد البشرية',"HR Approvals"):('موافقات الموارد البشرية')),'routeHr',[['direct',(window.MoshLanguage?window.MoshLanguage.uiCaption('المدير الأعلى المباشر ثم بقية الإجراءات',"Direct Supervisor, Then Remaining Approval Steps"):('المدير الأعلى المباشر ثم بقية الإجراءات'))],['chain',(window.MoshLanguage?window.MoshLanguage.uiCaption('السلسلة كاملة حتى المدير العام ثم بقية الإجراءات',"Full Chain Through the General Manager, Then Remaining Approval Steps"):('السلسلة كاملة حتى المدير العام ثم بقية الإجراءات'))]],h.routes.hr)}${U.select((window.MoshLanguage?window.MoshLanguage.uiCaption('موافقات المشتريات',"Purchasing Approvals"):('موافقات المشتريات')),'routePurchases',[['direct',(window.MoshLanguage?window.MoshLanguage.uiCaption('المدير الأعلى ثم سياسة الشراء',"Supervisor, Then Purchasing Policy"):('المدير الأعلى ثم سياسة الشراء'))],['chain',(window.MoshLanguage?window.MoshLanguage.uiCaption('السلسلة حتى المدير العام ثم سياسة الشراء',"Chain Through the General Manager, Then Purchasing Policy"):('السلسلة حتى المدير العام ثم سياسة الشراء'))]],h.routes.purchases)}${U.select((window.MoshLanguage?window.MoshLanguage.uiCaption('موافقات الإتلاف',"Disposal Approvals"):('موافقات الإتلاف')),'routeDamage',[['direct',(window.MoshLanguage?window.MoshLanguage.uiCaption('المدير الأعلى المباشر',"Direct Supervisor"):('المدير الأعلى المباشر'))],['chain',(window.MoshLanguage?window.MoshLanguage.uiCaption('السلسلة كاملة حتى المدير العام',"Full Chain Through the General Manager"):('السلسلة كاملة حتى المدير العام'))]],h.routes.damage)}</div>`+
 U.note((window.MoshLanguage?window.MoshLanguage.uiCaption('إجازة المدير تذهب إلى مديره الأعلى، ولا يعتمد أي مستخدم طلبه الشخصي. تُرفض حلقات التبعية تلقائياً. يمكن حفظ التسلسل كمسودة قبل ربط الحسابات. عند التفعيل يلزم حساب دخول نشط واحد لكل مسؤول اعتماد. المدير العام والتنفيذي منصبان متزامنان داخل الإدارة، ولا يلغي تعيين أحدهما الآخر. التنفيذي يتبع للعام. تحديد المنصب لا يمنح صلاحيات جديدة ولا حق رؤية كلمات سر IT.',"Managers' leave requests go to their supervisors. Users must send their own requests to someone else for approval. Each reporting line must be free of cycles. Save the hierarchy as a draft while accounts are being linked. Activation requires one active sign-in account per approver. The General Manager and Executive Director are separate positions in Administration. The Executive Director reports to the General Manager. Positions leave existing permissions and access to IT secrets in place."):('إجازة المدير تذهب إلى مديره الأعلى، ولا يعتمد أي مستخدم طلبه الشخصي. تُرفض حلقات التبعية تلقائياً. يمكن حفظ التسلسل كمسودة قبل ربط الحسابات. عند التفعيل يلزم حساب دخول نشط واحد لكل مسؤول اعتماد. المدير العام والتنفيذي منصبان متزامنان داخل الإدارة، ولا يلغي تعيين أحدهما الآخر. التنفيذي يتبع للعام. تحديد المنصب لا يمنح صلاحيات جديدة ولا حق رؤية كلمات سر IT.')));
 const d=U.form('r34Hierarchy',(window.MoshLanguage?window.MoshLanguage.uiCaption('الإدارة — تبعية مدراء الأقسام',"Administration — Department Manager Reporting Lines"):('الإدارة — تبعية مدراء الأقسام')),html,async(fd,f,holder,s)=>{
  if(!h.canConfigure)throw new Error('ليس لديك صلاحية تعديل الهيكل.');const reportsTo={};$$('select[data-parent34]',f).forEach(el=>{if(el.value)reportsTo[el.dataset.parent34]=el.value;});
  const out=await U.commit(holder,'/r34/hierarchy',{_version:h._version,enabled:fd.has('enabled'),generalManagerId:fd.get('generalManagerId'),executiveId:fd.get('executiveId'),reportsTo,routes:{hr:fd.get('routeHr'),purchases:fd.get('routePurchases'),damage:fd.get('routeDamage')}},'PUT',s);cfg=out;who=s.owner;window.MoshApi.setReportingHierarchy?.(out);return out;
 },()=>{void poll();});
 const renderRows=()=>{const gm=$('[name=generalManagerId]',d).value,executive=$('[name=executiveId]',d).value;if(executive&&executive!==gm)rows.set(executive,gm);for(const id of [...rows.values()])if(id&&id!==gm&&!rows.has(id))rows.set(id,'');
  $('[data-hierarchy34]',d).innerHTML=[...rows].filter(([id])=>id!==gm).map(([id,parent])=>{const person=people.find(p=>p.id===id);const opt=options.filter(([v])=>v!==id);return `<tr><td>${E(person?.name||id)}${(window.MoshLanguage?window.MoshLanguage.uiHtml(((!person)?(window.MoshLanguage.uiCaption(' — غير نشط / يحتاج مراجعة',"— Inactive or needs review")):(''))):(!person?' — غير نشط / يحتاج مراجعة':''))}</td><td>${(id===executive?['المدير التنفيذي — قسم الإدارة']:(managers.get(id)||['مسؤول أعلى'])).map(localized).join(' · ')}</td><td><select ${id===executive?'disabled':''} data-parent34="${E(id)}" aria-label="المدير الأعلى لـ ${E(person?.name||id)}">${U.opts(opt,parent)}</select></td></tr>`;}).join('')||`<tr><td colspan="3"><span data-mosh-language-label="First assign department managers from the list above."><span data-mosh-arabic-source>عيّن مدراء الأقسام أولاً من القائمة أعلاه.</span></span></td></tr>`;
 };
 d.addEventListener('change',e=>{if(e.target.matches('[data-parent34]')){rows.set(e.target.dataset.parent34,e.target.value);renderRows();}else if(['generalManagerId','executiveId'].includes(e.target.name))renderRows();});renderRows();
 if(!h.canConfigure){$$('input,select,textarea,button[type=submit]',d).forEach(x=>x.disabled=true);U.error(d,new Error('للاطلاع فقط؛ تعديل التبعيات يحتاج صلاحية إدارة الموارد البشرية.'));}
}
async function poll(){if(!U.owner()||document.hidden)return;const s=U.snapshot();if(loading&&who===s.owner)return loading;who=s.owner;
 const job=Promise.all([U.request('/r34/cancellations',{},s),U.request('/r34/approvals',{},s)]).then(([cancel,approval])=>{U.guard(s);inbox={cancel,approval};approvalOwner=s.owner;const count=(cancel.pendingCount||0)+(approval.pendingCount||0);const b=$('#r34ApprovalsTop');if(b){(window.MoshLanguage?window.MoshLanguage.writeUiText(b,window.MoshLanguage.uiTemplate(["اعتماداتي",""],"My Approvals [MOSH0]",[(count?' ('+count+')':'')]),"textContent"):(b.textContent='اعتماداتي'+(count?' ('+count+')':'')));(window.MoshLanguage?window.MoshLanguage.writeUiAttribute(b,"title",((count)?(window.MoshLanguage.uiCaption('طلبات جديدة تحتاج إجراءً',"New requests need attention")):(window.MoshLanguage.uiCaption('طلبات الاعتماد',"Approval requests")))):(b.title=count?'طلبات جديدة تحتاج إجراءً':'طلبات الاعتماد'));b.dataset.count=String(count);}document.dispatchEvent(new Event('mosh:approvals-refreshed'));return inbox;}).finally(()=>{if(loading===job)loading=null;});loading=job;return job;
}
async function openInbox(next=view){
 const d=U.dialog('r34Inbox',(window.MoshLanguage?window.MoshLanguage.uiCaption('اعتماداتي — الطلبات المحفوظة',"My approvals — Saved requests"):('اعتماداتي — الطلبات المحفوظة')),U.empty((window.MoshLanguage?window.MoshLanguage.uiCaption('جارٍ تحميل الطلبات…',"Loading requests…"):('جارٍ تحميل الطلبات…'))));
 try{
  await poll();
  if(!d.isConnected||!d.open)return;
  if(next==='pending'){
   if(inbox?.approval?.hr?.some(row=>row.canDecide))view='hr';
   else if(inbox?.cancel?.pendingCount)view='cancel';
   else if(inbox?.approval?.damage?.some(row=>row.canDecide||row.canExecute))view='damage';
  }else view=next;
  renderInbox(d);
 }catch(e){U.error(d,e);}
}
function card(title,body,actions='',systemTitle=false){return `<article class="r34-card"><h4>${systemTitle?localized(title):E(title)}</h4>${body}<div class="r34-actions">${actions}</div></article>`;}
function approvalStageLabel(stage){
 if(!stage)return '—';
 if(typeof stage==='object')return stage.label?localized(stage.label):stage.name?E(stage.name):localized(stage.department||'—');
 return localized(stage);
}
function cancellationCard(request){
 const reviewing=request.approvalMode==='account'&&request.status==='pending';
 const currentStatus=reviewing
  ? window.MoshLanguage?.markup('بانتظار الاعتماد','Awaiting Approval')??'بانتظار الاعتماد'
  : localized(status(request.status));
 const expiry=request.expiresAt&&request.status==='pending'
  ? `<small><span data-mosh-language-label="Expires:"><span data-mosh-arabic-source>ينتهي:</span></span> ${E(U.stamp(request.expiresAt))}
   <span data-mosh-language-label="· Attempts remaining:"><span data-mosh-arabic-source>· المحاولات المتبقية:</span></span> ${E(request.attemptsRemaining)}</small>`
  : '';
 const actions=[
  B('تفاصيل المهمة','cancel-details',request.id),
  request.canApprove?U.B(caption('اعتماد الإلغاء','Approve Cancellation'),'cancel-approve',request.id,true):'',
  request.canReject||request.canReadCode?B('رفض الطلب','cancel-reject',request.id):'',
  request.canReadCode?B('عرض رمز المصادقة','cancel-code',request.id,true):'',
  request.canConfirm?B('إدخال الرمز وتأكيد الإلغاء','cancel-confirm',request.id,true):''
 ].join('');
 return card(request.taskTitle,`<div>${localized(request.department)} · ${E(request.customer)} · <b>${currentStatus}</b></div>
  <p><span data-mosh-language-label="Cancellation requested by:"><span data-mosh-arabic-source>طالب الإلغاء:</span></span> ${E(request.requestedBy)} — ${E(request.reason)}</p>
  ${expiry}`,actions);
}
function renderInbox(d){if(!inbox)return;const a=inbox.approval;const nav=`<nav>${B('مصادقات إلغاء المهام','inbox-cancel')}${B('إجازات وطلبات الموظفين','inbox-hr')}${B('طلبات إتلاف المخزن','inbox-damage')}${B('طلبات واعتمادات الشراء','purchases')}${B('تحديث','inbox-refresh')}</nav>`;let html='';
 if(view==='cancel')html=(inbox.cancel.items||[]).map(cancellationCard).join('')||U.empty(caption('لا توجد طلبات إلغاء مرتبطة بحسابك.','There are no cancellation requests linked to your account.'));
 if(view==='hr')html=(a.hr||[]).map(r=>card(hrRequestHeading(r),`<p>${E(r.employeeName||r.employeeId)} · ${localized(status(r.status))}</p><p>${E(r.reason||r.note||r.description||'')}</p><small><span data-mosh-language-label="Stage:"><span data-mosh-arabic-source>المرحلة:</span></span> ${approvalStageLabel((r.route||r.levels||[])[r.stageIndex??r.currentLevel??0])}</small>`,`${B('عرض التفاصيل','hr-details',r.resource+'|'+r.id)}${r.canDecide?B('موافقة','hr-approve',r.resource+'|'+r.id,true)+B('رفض','hr-reject',r.resource+'|'+r.id):''}`,isOneDayAnnualLeave(r)||!r.title)).join('')||U.empty((window.MoshLanguage?window.MoshLanguage.uiCaption('لا توجد طلبات موظفين لحسابك حالياً.',"There are no employee requests for your account right now."):('لا توجد طلبات موظفين لحسابك حالياً.')));
 if(view==='damage')html=(a.canRequestDamage?B('طلب إتلاف مواد','damage-new','',true):'')+(a.damage||[]).map(r=>card(r.itemName,`<p>${damageWarehouseName(r)} <span data-mosh-language-label="· Quantity:"><span data-mosh-arabic-source>· الكمية:</span></span> ${E(r.qty)} · <b>${localized(status(r.status))}</b></p><p>${E(r.reason)}</p><small><span data-mosh-language-label="Requester:"><span data-mosh-arabic-source>الطالب:</span></span> ${E(r.requestedBy)} <span data-mosh-language-label="· Current supervisor:"><span data-mosh-arabic-source>· المسؤول الحالي:</span></span> ${E(r.approvers?.[r.position]?.name||'—')}</small>`,`${B('سجل الطلب','damage-details',r.id)}${r.canDecide?B('موافقة','damage-approve',r.id,true)+B('رفض','damage-reject',r.id):''}${r.canExecute?B('تنفيذ سند الإتلاف','damage-execute',r.id,true):''}`)).join('');
 $('.r34',d).innerHTML=nav+(html||U.empty((window.MoshLanguage?window.MoshLanguage.uiCaption('لا توجد طلبات إتلاف.',"There are no disposal requests."):('لا توجد طلبات إتلاف.'))))+U.note((window.MoshLanguage?window.MoshLanguage.uiCaption('القبول الإداري لا ينقص مخزوناً. تنفيذ سند الإتلاف مرحلة مستقلة بعد اكتمال الموافقات. لا اعتماد ذاتياً لأي طلب.',"Approved disposal requests have a separate execution step. Stock is deducted when the disposal is recorded. Requests require another account's approval."):('القبول الإداري لا ينقص مخزوناً. تنفيذ سند الإتلاف مرحلة مستقلة بعد اكتمال الموافقات. لا اعتماد ذاتياً لأي طلب.')))+`<div data-r34-error class="r34-error"></div>`;
}
async function openCancellationTaskDetails(id){
 const s=U.snapshot();
 const request=approvalOwner===s.owner ? inbox?.cancel.items.find(row=>row.id===id) : null;
 if(!request)return;

 const {task}=await U.request('/r34/chat?taskId='+encodeURIComponent(request.taskId),{showLoading:true},s);
 const label=(arabic,english)=>window.MoshLanguage?.markup(arabic,english)??E(arabic);
 const record=value=>`<bdi data-mosh-record>${E(value || '—')}</bdi>`;
 const fields=[
  ['رقم المهمة','Task No.',record(task.taskNo || task.number || task.id)],
  ['العميل','Customer',record(task.customer)],
  ['القسم الحالي','Current Department',localized(task.department || '—')],
  ['الموظف المكلّف','Assigned Employee',record(task.assignee)]
 ];
 const summary=fields.map(([arabic,english,value])=>`
  <div class="r34-card">
   <dt class="r34-muted">${label(arabic,english)}</dt>
   <dd style="margin:0">${value}</dd>
  </div>`).join('');
 const description=String(task.description ?? '').trim() || String(task.caption ?? '').trim();
 const descriptionBlock=description ? `<section class="r34-card">
  <h4>${label('وصف المهمة','Task Description')}</h4>
  <div class="r34-message-text">${record(description)}</div>
 </section>` : '';
 const cancellationReason=`<section class="r34-note">
  <h4>${label('سبب الإلغاء','Cancellation Reason')}</h4>
  <div class="r34-message-text">${record(request.reason)}</div>
 </section>`;
 U.dialog('r34CancelTaskDetails',task.title,`
  <dl class="r34-grid" style="margin:0">${summary}</dl>
  ${descriptionBlock}
  ${cancellationReason}
  ${window.MoshChat34.readOnlyHtml(task.workChat || [])}`);
}
function acceptCancellationTask(result,session){
 if(result.task?.title!==undefined)U.accept('tasks',result.task,session);
 if(document.querySelector('#tasksApp.active'))void window.renderAllTasks?.();
}
// Use the latest readable family rather than the current page or the billing
// subset. A shared department can itself have assignments to review first.
function showBlockingChildren(task,children){
 const label=(ar,en)=>window.MoshLanguage?.markup(ar,en)??E(ar);
 const locked=children.some(row=>!['new','in_progress','shared_container'].includes(row.status)
   || ['finished','submitted'].includes(row.employeeState));
 U.dialog('r34CancelRequest',caption('المهام الفرعية المرتبطة','Linked subtasks'),
  '<h3 data-mosh-record>'+MoshTaskUI.titleHtml(task)+'</h3>'+
  U.note(caption('ألغِ المهام الفرعية أولاً، ثم ارجع لإلغاء المهمة الرئيسية.','Cancel the subtasks first, then return to cancel the parent task.'))+
  (locked?U.note(caption('بعض المهام لا تسمح حالتها الحالية بالإلغاء. افتحها لمراجعة حالتها.','Some subtasks cannot be canceled in their current state. Open them to review their status.')):'')+
  '<h4>'+label('المهام الفرعية','Subtasks')+' ('+children.length+')</h4>'+
  taskBoardChildList(children)+'<footer class="r34-actions">'+
  U.B(caption('رجوع','Back'),'close','r34CancelRequest')+'</footer>');
}
document.addEventListener('click',async event=>{
 const button=event.target.closest?.('.task-board-child')?.querySelector('[data-board-child]');
 if(!button||button.disabled)return;
 const {boardChild:id,boardParent:parentId}=button.dataset;
 const parent=window.taskBoardWorkspace?.(parentId);
 const dialog=button.closest('#r34CancelRequest[open]');
 if(!parent||(!parent.contains(button)&&!dialog))return;
 const report=message=>dialog?U.error(dialog,new Error(message)):window.MoshUI19.toast(message,true);
 if(window.MoshTaskWorkspace08.hasTaskDraft(parentId,parent)){
  report('احفظ أو ألغِ التعديلات والمسودات المفتوحة قبل فتح المهمة الفرعية.');
  return;
 }
 const session=U.snapshot();
 button.disabled=true;
 try{
  const opened=await openTaskDetailsFromAll(id,{boardPath:true},parentId);
  U.guard(session);
  if(opened){
   if(dialog?.open&&dialog.contains(button))U.close(dialog.id);
  }else if(dialog?.open&&dialog.contains(button))report('تعذّر فتح المهمة الفرعية. ارجع وحدّث تفاصيل المهمة الرئيسية.');
 }catch(error){if(button.isConnected&&session.owner===U.owner())report(error.message);}
 finally{button.disabled=false;}
});
async function requestCancel(taskId){
 const s=U.snapshot();
 const board=window.taskBoardWorkspace?.(taskId);
 const out=await U.request('/r34/chat?taskId='+encodeURIComponent(taskId),{showLoading:true},s);
 const direct=out.canCancelDirectly===true;
 if(!out.canCancel&&!direct)throw new Error('لا تملك صلاحية إلغاء هذه المهمة أو أن حالتها لا تسمح.');
 let parentId;
 const readChildren=async()=>{
  const family=await MoshApi.readTaskFamily(taskId);
  U.guard(s);
  const selected=family.find(row=>String(row.id)===String(taskId));
  parentId=selected.parentTaskId;
  return taskBoardChildren(taskId,family);
 };
 if(board){
  const children=await readChildren();
  if(board!==window.taskBoardWorkspace(taskId))return;
  if(children.length)return showBlockingChildren(out.task,children);
 }
 const title=direct?caption('إلغاء المهمة ونقلها للأرشيف','Cancel and Archive Task'):caption('طلب إلغاء المهمة','Request Task Cancellation');
 const instructions=direct
  ? caption('تنتقل المهمة إلى «مهمات ملغية» مع سجلها ومرفقاتها.','The task moves to Canceled Tasks with its history and attachments.')
  : caption('تبقى المهمة فعّالة حتى يعتمد الإلغاء المدير العام أو المدير التنفيذي.','The task stays active until the General Manager or Executive Director approves cancellation.');
 const button=direct?caption('إلغاء ونقل للأرشيف','Cancel and Archive'):caption('إرسال طلب الإلغاء','Send Cancellation Request');
 U.form('r34CancelRequest',title,
  (board?'<h3 data-mosh-record>'+MoshTaskUI.titleHtml(out.task)+'</h3>':U.note(out.task.title||'—'))+
  U.note(instructions)+U.area(caption('سبب الإلغاء','Cancellation Reason'),'reason','','required minlength="3" maxlength="3000"'),
  async(fd,f,holder,session)=>{
   const data={taskId:String(taskId),reason:fd.get('reason')};
   try{
    if(!direct)return await U.commit(holder,'/r34/cancellations',{...data,approvalMode:'account'},'POST',session);
    const result=await U.commit(holder,'/r34/cancelled-tasks/cancel',{...data,_version:out.task._version},'POST',session);
    if(board&&parentId&&board===window.taskBoardWorkspace(taskId))U.accept('tasks',result.task,session);
    else acceptCancellationTask(result,session);
    return result;
   }catch(error){
    // A subtask may have been added after the form opened. Keep the reason
    // and the original server error while making the new child reachable.
    if(board&&error.status===409){
     const children=await readChildren().catch(()=>[]);
     if(children.length&&f.isConnected&&board===window.taskBoardWorkspace(taskId)){
      f.querySelector('.task-board-children')?.remove();
      f.querySelector('footer').insertAdjacentHTML('beforebegin',taskBoardChildList(children));
     }
    }
    throw error;
   }
  },
  async()=>{
   if(!direct)return openInbox('cancel');
   if(board&&parentId&&board===window.taskBoardWorkspace(taskId)){
    if(!await openTaskDetailsFromAll(parentId,{boardPath:true})&&board===window.taskBoardWorkspace(taskId)){
     closeSubTaskWorkspace();
     await window.renderAllTasks();
    }
    return;
   }
   return cancelled();
  },button);
}
async function code(id){const s=U.snapshot(),r=await U.request('/r34/cancellations/'+encodeURIComponent(id)+'/code',{},s);const d=U.dialog('r34CancelCode',(window.MoshLanguage?window.MoshLanguage.uiCaption('رمز مصادقة المدير التنفيذي',"Executive director authentication code"):('رمز مصادقة المدير التنفيذي')),U.note(r.request.taskTitle+' — '+r.request.reason)+`<div class="r34-code" aria-label="رمز المصادقة" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;رمز المصادقة&quot;,&quot;Authentication code&quot;]}">${E(r.code)}</div>`+U.note((window.MoshLanguage?window.MoshLanguage.uiTemplate(["أعطِ الرمز لمدير القسم بعد مراجعة السبب فقط. الرمز لهذه المهمة ولمرة واحدة. ينتهي: ",""],"Review the reason before sharing the code with the department manager. It is valid once for this task and expires at [MOSH0].",[(U.stamp(r.expiresAt))]):('أعطِ الرمز لمدير القسم بعد مراجعة السبب فقط. الرمز لهذه المهمة ولمرة واحدة. ينتهي: '+U.stamp(r.expiresAt)))));if(codeTimer)clearTimeout(codeTimer);codeTimer=setTimeout(()=>{const box=$('.r34-code',d);if(box)window.MoshLanguage ? window.MoshLanguage.setText(box,'انتهت الصلاحية') : (box.textContent='انتهت الصلاحية');},Math.max(1,Date.parse(r.expiresAt)-Date.now()));}
function confirmCancel(id){const r=inbox?.cancel.items.find(r=>r.id===id);if(!r?.canConfirm)return;
 U.form('r34CancelConfirm',(window.MoshLanguage?window.MoshLanguage.uiCaption('تأكيد إلغاء المهمة',"Confirm Task Cancellation"):('تأكيد إلغاء المهمة')),U.note(r.taskTitle+' — '+r.reason)+U.field((window.MoshLanguage?window.MoshLanguage.uiCaption('رمز التنفيذي — ٥ أرقام',"Executive Director Code — 5 Digits"):('رمز التنفيذي — ٥ أرقام')),'code','','text','required inputmode="numeric" pattern="[0-9]{5}" minlength="5" maxlength="5" autocomplete="off"')+U.note((window.MoshLanguage?window.MoshLanguage.uiCaption('عند التأكيد تتوقف ساعة المهمة وتنتقل إلى «مهمات ملغية»، مع حفظ الوقت والمحادثة والمرفقات.',"Confirmation stops the task timer and moves the task to Canceled Tasks. Recorded time, conversations, and attachments remain available."):('عند التأكيد تتوقف ساعة المهمة وتنتقل إلى «مهمات ملغية»، مع حفظ الوقت والمحادثة والمرفقات.'))),async(fd,f,h,s)=>{const out=await U.commit(h,'/r34/cancellations/'+encodeURIComponent(id)+'/confirm',{code:fd.get('code')},'POST',s);U.accept('tasks',out.task,s);return out;},()=>openInbox('cancel'),(window.MoshLanguage?window.MoshLanguage.uiCaption('تأكيد الإلغاء',"Confirm cancellation"):('تأكيد الإلغاء')));
}
function approveCancel(id){
 const request=approvalOwner===U.owner()?inbox?.cancel.items.find(row=>row.id===id):null;
 if(!request?.canApprove)return;
 U.form('r34CancelApprove',caption('اعتماد إلغاء المهمة','Approve Task Cancellation'),
  U.note(request.taskTitle+' — '+request.reason)+U.note(caption('بتأكيد الاعتماد تتوقف ساعة المهمة وتنتقل إلى الأرشيف.','Approval stops the task timer and moves the task to the archive.')),
  async(fd,f,holder,session)=>{
   const result=await U.commit(holder,'/r34/cancellations/'+encodeURIComponent(id)+'/approve',{},'POST',session);
   acceptCancellationTask(result,session);
   return result;
  },()=>openInbox('cancel'),caption('اعتماد الإلغاء','Approve Cancellation'));
}
function rejectCancel(id){
 const request=approvalOwner===U.owner()?inbox?.cancel.items.find(row=>row.id===id):null;
 if(!request||!(request.canReject||request.canReadCode))return;
 U.form('r34CancelReject',caption('رفض طلب الإلغاء','Reject Cancellation Request'),
  U.note(request.taskTitle)+U.area(caption('سبب الرفض','Rejection Reason'),'reason','','required minlength="3" maxlength="3000"'),
  (fd,f,holder,session)=>U.commit(holder,'/r34/cancellations/'+encodeURIComponent(id)+'/reject',{reason:fd.get('reason')},'POST',session),
  ()=>openInbox('cancel'),caption('رفض الطلب','Reject Request'));
}
async function syncApprovedEmployeePhoto(request,session){
 if(request.type!=='profile_photo_change'||request.status!=='approved'||!request.employeeId)return;
 const api=window.MoshApi,id=String(request.employeeId);
 try{
  const profile=await U.request('/employees/'+encodeURIComponent(id),{},session);
  const known=(state.staffProfiles||[]).find(row=>String(row.id)===id);
  if(String(profile?.id||'')!==id||Number(known?._version||0)>=Number(profile._version||0))return;
  api.acceptServerChanges([{resource:'employees',id,data:profile}],session.owner);
 }catch(error){
  if(U.owner()===session.owner)console.warn('Could not reload the approved profile photo.',error);
 }
}
function hrDecision(ref,action){const at=ref.indexOf('|'),resource=ref.slice(0,at),id=ref.slice(at+1),r=hrRequest(ref);if(!r?.canDecide){noticeError(new Error('تغيّرت حالة الطلب. حدّث قائمة الاعتمادات.'));return;}
 const stage=(r.route||r.levels||[])[r.stageIndex??r.currentLevel??0];
 U.form('r34HrDecision',(window.MoshLanguage?((action==='approve')?(((stage==='الموارد البشرية')?(window.MoshLanguage.uiCaption('اعتماد الموارد البشرية',"HR Approval")):(window.MoshLanguage.uiCaption('موافقة المسؤول الأعلى',"Supervisor Approval")))):(window.MoshLanguage.uiCaption('رفض الطلب',"Reject Request"))):(action==='approve'?(stage==='الموارد البشرية'?'اعتماد الموارد البشرية':'موافقة المسؤول الأعلى'):'رفض الطلب')),U.note(hrRequestHeading(r)+' — '+(r.employeeName||'الموظف'))+U.area((window.MoshLanguage?((action==='reject')?(window.MoshLanguage.uiCaption('سبب الرفض',"Rejection Reason")):(window.MoshLanguage.uiCaption('ملاحظة',"Note"))):(action==='reject'?'سبب الرفض':'ملاحظة')),'reason','',action==='reject'?'required maxlength="3000"':'maxlength="3000"'),async(fd,f,h,s)=>{const doc=await U.commit(h,'/r34/approvals/hr',{resource,id,_version:r._version,action,reason:fd.get('reason')},'POST',s);U.accept(resource,doc,s);void syncApprovedEmployeePhoto(doc,s);return doc;},()=>{U.close('r34HrDetails');return openInbox('hr');},(window.MoshLanguage?((action==='approve')?(window.MoshLanguage.uiCaption('اعتماد المرحلة',"Approve This Stage")):(window.MoshLanguage.uiCaption('رفض الطلب',"Reject Request"))):(action==='approve'?'اعتماد المرحلة':'رفض الطلب')));
}
function damageWarehouseName(row) {
  const warehouse = {id:row.from, name:row.warehouseName};
  return window.MoshOps18?.warehouseNameHtml?.(warehouse) ?? E(warehouse.name);
}
async function damageForm(initial={}){const a=await U.request('/r34/approvals');if(!a.canRequestDamage)throw new Error('يلزم إعداد تبعية المدراء وصلاحية المستودع.');
 const data=a.stockOptions||{};const dialog=U.form('r34DamageNew',(window.MoshLanguage?window.MoshLanguage.uiCaption('طلب إتلاف مواد مخزن',"Request Warehouse Material Disposal"):('طلب إتلاف مواد مخزن')),U.note((window.MoshLanguage?window.MoshLanguage.uiCaption('يُرسل للمسؤولين حسب التبعية. لا ينقص الرصيد عند إنشاء الطلب أو الموافقة؛ ينقص فقط عند تنفيذ السند بعد الاعتماد.',"The request follows the reporting chain. Stock is deducted when the approved disposal is recorded."):('يُرسل للمسؤولين حسب التبعية. لا ينقص الرصيد عند إنشاء الطلب أو الموافقة؛ ينقص فقط عند تنفيذ السند بعد الاعتماد.')))+`<div class="r34-grid">${U.select((window.MoshLanguage?window.MoshLanguage.uiCaption('المستودع المصدر',"Source Warehouse"):('المستودع المصدر')),'from',[['',(window.MoshLanguage?window.MoshLanguage.uiCaption('اختر المستودع',"Select a warehouse"):('اختر المستودع'))],...(data.warehouses||[]).map(w=>[w.id,w.name])],initial.from||'','required')}${U.select((window.MoshLanguage?window.MoshLanguage.uiCaption('الصنف',"Item"):('الصنف')),'itemId',[['',(window.MoshLanguage?window.MoshLanguage.uiCaption('اختر الصنف',"Select an item"):('اختر الصنف'))],...(data.items||[]).map(i=>[i.id,i.name])],initial.itemId||'','required')}${U.field((window.MoshLanguage?window.MoshLanguage.uiCaption('الكمية',"Quantity"):('الكمية')),'qty',initial.qty||1,'number','required min="0.000001" step="any"')}</div>`+U.area((window.MoshLanguage?window.MoshLanguage.uiCaption('سبب الإتلاف',"Reason for Disposal"):('سبب الإتلاف')),'reason',initial.reason||'','required minlength="3" maxlength="3000"'),(fd,f,h,s)=>U.commit(h,'/r34/damage',{from:fd.get('from'),itemId:fd.get('itemId'),qty:Number(fd.get('qty')),reason:fd.get('reason')},'POST',s),()=>openInbox('damage'),(window.MoshLanguage?window.MoshLanguage.uiCaption('إرسال للاعتماد',"Submit for approval"):('إرسال للاعتماد')));
 const sources = new Map((data.warehouses || []).map(warehouse => [String(warehouse.id), warehouse]));
 for (const option of dialog.querySelectorAll('select[name=from] option')) {
   const english = option.value
     ? window.MoshOps18?.warehouseEnglishName?.(sources.get(option.value))
     : 'Select a warehouse';
   if (english) window.MoshLanguage?.markUiOption(option, english);
 }
}
function damageDecision(id,action){const r=inbox?.approval.damage.find(x=>x.id===id);if(!r)return;const execute=action==='execute';if(execute?!r.canExecute:!r.canDecide)return;
 U.form('r34DamageDecision',(window.MoshLanguage?((execute)?(window.MoshLanguage.uiCaption('تنفيذ سند الإتلاف',"Record Disposal")):(((action==='approve')?(window.MoshLanguage.uiCaption('موافقة على الإتلاف',"Approve Disposal")):(window.MoshLanguage.uiCaption('رفض الإتلاف',"Reject Disposal"))))):(execute?'تنفيذ سند الإتلاف':action==='approve'?'موافقة على الإتلاف':'رفض الإتلاف')),('<div class="r34-note">'+E(r.itemName)+' · '+damageWarehouseName(r)+' · '+E(r.qty)+' — '+E(r.reason)+'</div>')+(execute?U.note((window.MoshLanguage?window.MoshLanguage.uiCaption('سيخصم النظام الكمية من الرصيد الحالي مرة واحدة ويسجل سند حركة.',"MOSH deducts the quantity once and records a stock movement."):('سيخصم النظام الكمية من الرصيد الحالي مرة واحدة ويسجل سند حركة.'))):U.area((window.MoshLanguage?((action==='reject')?(window.MoshLanguage.uiCaption('سبب الرفض',"Rejection Reason")):(window.MoshLanguage.uiCaption('ملاحظة',"Note"))):(action==='reject'?'سبب الرفض':'ملاحظة')),'reason','',action==='reject'?'required maxlength="3000"':'maxlength="3000"')),(fd,f,h,s)=>U.commit(h,'/r34/damage/'+encodeURIComponent(id)+(execute?'/execute':'/decision'),{_version:r._version,...(execute?{}:{action,reason:fd.get('reason')})},'POST',s),async()=>{if(execute)await window.MoshApi.refreshFromServer?.();await openInbox('damage');},(window.MoshLanguage?((execute)?(window.MoshLanguage.uiCaption('تنفيذ السند',"Record Transaction")):(((action==='approve')?(window.MoshLanguage.uiCaption('موافقة',"Approve")):(window.MoshLanguage.uiCaption('رفض',"Reject"))))):(execute?'تنفيذ السند':action==='approve'?'موافقة':'رفض')));
}
function pendingHrApprovals(){
 if(!approvalOwner||approvalOwner!==U.owner())return [];
 return (inbox?.approval?.hr||[])
  .filter(row=>row.status==='pending'&&row.canDecide===true)
  .map(row=>({
   id:row.id,resource:row.resource,type:row.type,title:hrRequestHeading(row),systemTitle:isOneDayAnnualLeave(row)||!row.title,
   employeeName:row.employeeName,department:row.department
  }));
}
function hrRequest(ref){
 return approvalOwner===U.owner() ? inbox?.approval?.hr?.find(row=>row.resource+'|'+row.id===ref) : null;
}
async function openHrReview(ref){
 const session=U.snapshot();
 await poll();
 U.guard(session);
 const request=hrRequest(ref);
 if(!request?.canDecide||request.status!=='pending')throw new Error('تغيّرت حالة الطلب. حدّثت قائمة الاعتمادات.');
 hrRequestDetails(ref,request);
}

function hrRequestTitle(request){
 const legacyLabels={leave_override:'تعديل إجازة',reward:'مكافأة',disciplinary:'إجراء تأديبي'};
 const label=window.hrProTypeLabel?.(request.type);
 return request.title||legacyLabels[request.type]||(label!==request.type?label:'')||'طلب موظف';
}
function isOneDayAnnualLeave(request){
 const startDate=request.data?.startDate;
 return request.type==='annual_leave'&&!!startDate&&request.data?.endDate===startDate;
}
function hrRequestHeading(request){
 return isOneDayAnnualLeave(request)?'إجازة يوم واحد':hrRequestTitle(request);
}
function hrRequestDetails(ref,r){
 if(!r)return;
 const plain=value=>typeof value==='string'||typeof value==='number'?String(value).trim():'';
 const date=value=>{
  const raw=plain(value),match=/^(\d{4})-(\d{2})-(\d{2})(?:$|[T ])/u.exec(raw);
  return match?match[3]+'/'+match[2]+'/'+match[1]:raw;
 };
 const data=r.data||{},title=hrRequestTitle(r);
 const stage=(r.route||r.levels||[])[r.stageIndex??r.currentLevel??0];
 const currentStage=plain(stage)||plain(stage?.label)||plain(stage?.name)||plain(stage?.department);
 const statusLabel={pending:'بانتظار الاعتماد',approved:'معتمد',rejected:'مرفوض',cancelled:'ملغى'}[r.status]||'—';
 const start=date(data.startDate??r.startDate),end=date(data.endDate??r.endDate);
 const fields=[
  ['الموظف',r.employeeName||'—'],
  ['القسم',r.department],
  ['نوع الطلب',title],
  ['المدة',isOneDayAnnualLeave(r)?'يوم واحد':''],
  ['الحالة',statusLabel],
  ['المرحلة',currentStage],
  ['تاريخ التقديم',date(r.createdAt||r.createdDate)]
 ];
 if(start&&start===end)fields.push(['التاريخ',start]);
 else fields.push(['من تاريخ',start],['إلى تاريخ',end]);
 fields.push(
  ['التاريخ',date(data.date??r.date)],
  ['من الساعة',data.fromTime??r.fromTime],
  ['إلى الساعة',data.toTime??r.toTime],
  ['عدد الساعات',data.hours??data.durationHours??r.hours],
  ['عدد الأيام',data.days??r.days],
  ['المبلغ',data.amount],
  ['العملة',data.currency],
  ['الجهة',data.target],
  ['اللغة',data.language],
  ['نوع الوثيقة',data.docType],
  ['المسمى الوظيفي',data.jobTitle],
  ['العدد',data.headcount]
 );
 const renderFields=entries=>'<dl class="r34-grid">'+entries
  .filter(([,value])=>plain(value)!=='')
  .map(([label,value])=>'<div><dt>'+E(label)+'</dt><dd style="margin:0 0 10px"><strong>'+E(plain(value))+'</strong></dd></div>').join('')+'</dl>';
 const why=plain(r.reason)||plain(r.note)||plain(r.description);
 const managerDecision={approve:'موافق',approved:'موافق',reject:'مرفوض',rejected:'مرفوض'}[r.managerDecision];
 const managerFields=[
  ['النتيجة',managerDecision],
  ['المدير',r.managerDecisionBy],
  ['تاريخ القرار',date(r.managerDecisionAt)]
 ];
 const decision=managerFields.some(([,value])=>plain(value)!=='')||plain(r.managerNote)
  ? '<section class="r34-card"><h4><span data-mosh-language-label="Direct manager’s decision"><span data-mosh-arabic-source>قرار المدير المباشر</span></span></h4>'+renderFields(managerFields)
   +(plain(r.managerNote)?'<p style="white-space:pre-wrap">'+E(plain(r.managerNote))+'</p>':'')+'</section>'
  : '';
 const attachments=window.hrProMedicalReportButton(r)+window.hrProPhotoRequestButton(r);
 const actions=(r.canDecide===true&&r.status==='pending'
  ?B('موافقة','hr-approve',ref,true)+B('رفض','hr-reject',ref):'')+B('إغلاق','close','r34HrDetails');
 return U.dialog('r34HrDetails',(window.MoshLanguage?((isOneDayAnnualLeave(r))?(window.MoshLanguage.uiCaption('تفاصيل إجازة يوم واحد',"One-day leave details")):(window.MoshLanguage.uiCaption('تفاصيل طلب الموظف',"Employee request details"))):(isOneDayAnnualLeave(r)?'تفاصيل إجازة يوم واحد':'تفاصيل طلب الموظف')),
  '<section class="r34-card">'+renderFields(fields)+'</section>'
  +(why?'<section class="r34-card"><h4><span data-mosh-language-label="Request reason"><span data-mosh-arabic-source>سبب الطلب</span></span></h4><p style="white-space:pre-wrap">'+E(why)+'</p></section>':'')
  +(attachments?'<section class="r34-card">'+attachments+'</section>':'')
  +decision+'<footer class="r34-actions">'+actions+'</footer>');
}
function details(title,obj){const rows=Object.entries(obj).filter(([k])=>!k.startsWith('_')&&!['codeHash','encryptedCode'].includes(k));U.dialog('r34RecordDetails',title,`<dl>${rows.map(([k,v])=>`<dt>${E(({title:'العنوان',type:'النوع',status:'الحالة',reason:'السبب',employeeName:'الموظف',history:'سجل الإجراءات',approvers:'المعتمدون',createdAt:'تاريخ الإنشاء'})[k]||k)}</dt><dd style="white-space:pre-wrap;overflow-wrap:anywhere">${E(typeof v==='object'?JSON.stringify(v,null,2):v)}</dd>`).join('')}</dl>`);}
function restoreButton(dialog,task){
 return dialog._r34CanRestore&&task.canRestore!==false
  ? U.B(caption('استرجاع المهمة','Restore Task'),'cancelled-restore',task.id,true)
  : '';
}
async function cancelled(packageId=''){
 const s=U.snapshot();
 const d=U.dialog('r34Cancelled',packageId?caption('مهام الباقة المؤرشفة','Archived package tasks'):caption('الأرشيف — مهمات ملغية','Archive — Canceled Tasks'),
  U.empty(caption('جارٍ التحميل…','Loading…')));
 d._r34Tasks=[];
 d._r34CanRestore=false;
 d._r34ArchiveOwner=s.owner;
 try{
  const out=await U.request('/r34/cancelled-tasks',{},s);
  if(!d.isConnected||!d.open||d._r34ArchiveOwner!==U.owner())return;
  d._r34Tasks=(out.items||[]).filter(task=>!packageId||task.cancellation?.packageId===packageId);
  d._r34CanRestore=out.canRestore===true;
  const rows=d._r34Tasks.map(task=>card(task.title,
   `<p>${[task.taskNo||task.number,task.department,task.customer,task.cancellation?.reason].filter(Boolean).map(E).join(' · ')}</p>
   <small><span data-mosh-language-label="Canceled by:"><span data-mosh-arabic-source>ألغى:</span></span>
   ${E(task.cancellation?.executedBy||task.archivedBy||'—')} · ${E(U.stamp(task.cancellation?.at||task.archivedAt))}</small>`,
   B('السجل والمحادثة والمرفقات','cancelled-details',task.id)+restoreButton(d,task))).join('');
  $('.r34',d).innerHTML=rows||U.empty(caption('لا توجد مهام ملغية.','There are no canceled tasks.'));
 }catch(e){U.error(d,e);}
}
function cancelledDetail(id){
 const d=$('#r34Cancelled');
 const task=d?._r34ArchiveOwner===U.owner()?d._r34Tasks?.find(row=>String(row.id)===id):null;
 if(!task)return;
 U.dialog('r34CancelledDetail',task.title,
  U.note(task.cancellation?.reason||caption('مهمة ملغاة','Canceled Task'))+
  (task.cancellation?.packageId?(task.attachments||[]).map(file=>`<div class="r34-card">${window.MoshChat34.attachmentHtml(file)}</div>`).join(''):'')+
  window.MoshChat34.readOnlyHtml(task.workChat||[])+
  `<h4><span data-mosh-language-label="Task history"><span data-mosh-arabic-source>سجل المهمة</span></span></h4>
  ${(task.history||[]).map(h=>`<div class="r34-card">${E(h.text||h.action||'')}<small>${E(h.by||h.actorName||'')} · ${E(U.stamp(h.at||h.time||h.createdAt))}</small></div>`).join('')}
  <div class="r34-actions">${restoreButton(d,task)}</div>`);
}
function restoreCancelledTask(id){
 const d=$('#r34Cancelled');
 if(!d?._r34CanRestore||d._r34ArchiveOwner!==U.owner())return;
 const task=d._r34Tasks?.find(row=>String(row.id)===id);
 if(!task||task.canRestore===false)return;
 U.form('r34RestoreTask',caption('استرجاع المهمة','Restore Task'),
  U.note(task.title)+U.note(caption('ترجع المهمة إلى قائمة العمل بنفس رقمها وسجلها ومرفقاتها.','The task returns to the work list with the same number, history and attachments.'))+
  U.area(caption('سبب الاسترجاع','Reason for Restoration'),'reason','','required minlength="3" maxlength="3000"'),
  async(fd,f,holder,session)=>{
   const result=await U.commit(holder,'/r34/cancelled-tasks/restore',{taskId:id,reason:fd.get('reason'),_version:task._version},'POST',session);
   acceptCancellationTask(result,session);
   return result;
  },()=>{U.close('r34CancelledDetail');return cancelled();},caption('استرجاع المهمة','Restore Task'));
}
function mount(){if(!U.owner())return;const top=$('.topbar .top-actions');if(top&&!$('#r34ApprovalsTop')){const b=document.createElement('button');b.type='button';b.id='r34ApprovalsTop';b.className='btn ghost';b.dataset.r34='inbox-pending';window.MoshLanguage ? window.MoshLanguage.setText(b,'اعتماداتي') : (b.textContent='اعتماداتي');top.insertBefore(b,top.querySelector('#topUserAvatar'));}
 for(const panel of $$('.hr-manager-panel'))if(!panel.parentElement.querySelector('.r34-hierarchy-entry')){const entry=document.createElement('section');entry.className='r34-hierarchy-entry r34';entry.innerHTML='<h3><span data-mosh-language-label="Administration — Department manager reporting lines"><span data-mosh-arabic-source>الإدارة — تبعية مدراء الأقسام</span></span></h3><p><span data-mosh-language-label="Department manager → Higher supervisor → General manager"><span data-mosh-arabic-source>مدير القسم ← المسؤول الأعلى ← المدير العام</span></span></p>'+B('تحديد تبعية المدراء والتـنفيذي','hierarchy');panel.insertAdjacentElement('afterend',entry);}
 const archive=$('#archiveTabTasks')?.parentElement;
 if(archive){
  const hasPackages=window.MoshCustomerPackages?.available();
  let tab=$('#r34PackageArchive');
  if(hasPackages&&!tab){
   tab=document.createElement('button');tab.id='r34PackageArchive';tab.type='button';
   if(window.MoshLanguage)window.MoshLanguage.setText(tab,'باقات مؤرشفة','Archived packages');else tab.textContent='باقات مؤرشفة';
   tab.onclick=()=>window.MoshCustomerPackages.openArchive();
   archive.appendChild(tab);
  }
  if(tab && tab.hidden===!!hasPackages)tab.hidden=!hasPackages;
 }
 if(archive&&!$('#r34CancelledTab')){const b=document.createElement('button');b.id='r34CancelledTab';b.type='button';b.dataset.r34='cancelled';window.MoshLanguage ? window.MoshLanguage.setText(b,'مهمات ملغية') : (b.textContent='مهمات ملغية');archive.appendChild(b);}
}
let mountQueued=false;new MutationObserver(()=>{if(!mountQueued){mountQueued=true;requestAnimationFrame(()=>{mountQueued=false;mount();});}}).observe(document.body,{childList:true,subtree:true});
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-r34]');if(!b||b.dataset.r34==='close')return;const a=b.dataset.r34,id=b.dataset.id||'';let job;
 try{if(a==='hierarchy')job=openHierarchy();else if(a.startsWith('inbox-'))job=openInbox(a==='inbox-refresh'?view:a.slice(6));else if(a==='purchases'){window.MoshPurchasing24?.openQueue?.();return;}else if(a==='cancel-code')job=code(id);else if(a==='cancel-confirm')confirmCancel(id);else if(a==='cancel-approve')approveCancel(id);else if(a==='cancel-reject')rejectCancel(id);else if(a==='cancelled')job=cancelled();else if(a==='cancelled-details')cancelledDetail(id);else if(a==='cancelled-restore')restoreCancelledTask(id);else if(a==='cancel-details')job=openCancellationTaskDetails(id);
 else if(a==='hr-approve'||a==='hr-reject')hrDecision(id,a.slice(3));else if(a==='hr-review')job=openHrReview(id);else if(a==='hr-details'){const r=hrRequest(id);if(r)hrRequestDetails(id,r);}else if(a==='damage-new')job=damageForm();else if(a==='damage-details'){const r=inbox?.approval.damage.find(r=>r.id===id);if(r)details('طلب الإتلاف',r);}else if(a.startsWith('damage-'))damageDecision(id,a.slice(7));else return;
 e.preventDefault();if(job?.catch)job.catch(noticeError);
 }catch(err){noticeError(err);}
});
// The legacy stock form must not execute damage before the configured chain approves it.
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-o18="move-save"]');if(!b||$('#o18MoveType')?.value!=='damage')return;e.preventDefault();e.stopImmediatePropagation();
 const initial={itemId:$('#o18MoveItem')?.value,from:$('#o18MoveFrom')?.value,qty:$('#o18MoveQty')?.value,reason:$('#o18MoveReason')?.value};
 hierarchy(true).then(h=>{if(!h.enabled)throw new Error('فعّل تبعية المدراء أولاً لإرسال الإتلاف للاعتماد؛ لم يُخصم أي رصيد.');window.MoshOps18?.closeModal?.();return damageForm(initial);}).catch(noticeError);
},true);
for(const event of ['mosh:logout-complete','mosh:session-expired'])document.addEventListener(event,reset);
for(const event of ['mosh:ui-ready','mosh:section-enter'])document.addEventListener(event,()=>{mount();});
document.addEventListener('mosh:saved',event=>{
 if(event.detail?.changes?.some(change=>change.resource==='hr-requests'||change.resource==='hr-approvals'))void poll().catch(()=>{});
});
setInterval(()=>{if(U.owner())void poll().catch(()=>{});},60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden&&U.owner())void poll().catch(()=>{});});

for(const name of ['deleteMainTask','deleteSubTask'])window[name]=id=>requestCancel(String(id)).catch(noticeError);
window.confirmTaskDelete=()=>{try{window.closeDeleteTaskConfirm?.();}catch(_){}window.MoshUI19.toast('افتح تفاصيل المهمة لاستخدام إجراء الإلغاء.');};

window.MoshGovernance34={openHierarchy,openInbox,requestCancel,cancelled,damageForm,poll,pendingHrApprovals,inspect:()=>({tab:view,configured:!!cfg?.enabled,hasInbox:!!inbox})};mount();if(U.owner())void poll().catch(()=>{});
})();
