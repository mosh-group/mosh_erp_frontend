(function(){
'use strict';
if(window.MoshManagerApprovals28)return;

const DEPTS=[
 {key:'it',label:'تكنولوجيا المعلومات',running:'itRunningTab'},
 {key:'admin',label:'الإدارة',running:'adminRunningTab'},
 {key:'hr',label:'الموارد البشرية',running:'hrRunningTab'},
 {key:'sales',label:'المبيعات',running:'salesRunningTab'},
 {key:'marketing',label:'التسويق',running:'marketingRunningTab'},
 {key:'social',label:'النشر',running:'socialRunningTab'},
 {key:'design',label:'التصميم',running:'designRunningTab'},
 {key:'photo',label:'التصوير',running:'photoRunningTab'},
 {key:'editing',label:'المونتاج',running:'editingRunningTab'},
 {key:'promotion',label:'الترويج',running:'promotionRunningTab'},
 {key:'logistics',label:'اللوجستيات',running:'logisticsRunningTab'},
 {key:'purchases',label:'المشتريات',running:'purchasesRunningTab'},
 {key:'warehouses',label:'المستودعات العامة',running:'warehousesRunningTab'},
 {key:'accounting',label:'المحاسبة',running:'accountingRunningTab'},
 {key:'platform',label:'MOSH MEDIA',running:'platformRunningTab'}
];
const deptByKey=k=>DEPTS.find(x=>x.key===k)||null;
const clean=v=>String(v==null?'':v).trim();
const comparer=new Intl.Collator('ar',{sensitivity:'base'});
const same=(a,b)=>comparer.compare(clean(a),clean(b))===0;
const esc28=v=>clean(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const arr=v=>Array.isArray(v)?v:[];
const now=()=>new Date().toISOString();

function systemOwner(){
 try{const r=typeof getCurrentRole==='function'?getCurrentRole():null;return r?.id==='app_programmer'||r?.permissions?.systemCustomization===true;}catch(e){return false;}
}
function currentName(){try{return clean(currentUserDisplayName())}catch(e){return ''}}
function currentProfile(){
 try{if(typeof hrProCurrentProfile==='function')return hrProCurrentProfile();}catch(e){}
 const n=currentName();return arr(state.staffProfiles).find(p=>same(p.name,n)||same(p.username,n)||same(p.email,n))||null;
}
function managerForDepartment(dept,purpose){
 try{const m=typeof getDepartmentManager==='function'?getDepartmentManager(dept,purpose):null;if(m)return m;}catch(e){}
 const map=effectiveDepartmentManagers(purpose);const id=map[dept];
 if(id){const p=arr(state.staffProfiles).find(x=>String(x.id)===String(id));if(p)return p;}
 return window.MoshApi?null:arr(state.staffProfiles).find(p=>p&&p.isManager&&p.active!==false&&same(p.department,dept))||null;
}
function isCurrentDepartmentManager(manager){
  const account=window.MoshApi?.user||window.MoshAuth37?.current?.();
  const employeeId=String(account?.employeeId||'');
  return !!employeeId&&employeeId===String(manager?.id||'');
}
function namedApprover(r){
 const assigned=r?.r34Approval?.byStage?.[Number(r.stageIndex)||0];
 if(!assigned)return null;
 const dept=clean(r.department), backup=clean(window.MoshApi?.departmentManagerCoverage?.acting?.[dept]);
 if(backup&&backup!==clean(r.employeeId)&&clean(assigned.employeeId)===clean(state.departmentManagers?.[dept])){
   const profile=arr(state.staffProfiles).find(p=>clean(p.id)===backup);
   return {employeeId:backup,name:profile?.name||'',department:profile?.department||dept};
 }
 const profile=arr(state.staffProfiles).find(p=>clean(p.id)===clean(assigned.employeeId));
 return {...assigned,department:profile?.department||dept};
}

function expectedManager(req,stage){
 const assigned=namedApprover(req);
 if(assigned&&stage===requestStage(req))return assigned;
 if(stage==='مدير القسم الجديد')return managerForDepartment(req?.data?.target||'');
 if(stage==='مدير القسم الحالي')return managerForDepartment(req?.department||'');
 if(stage==='المدير المباشر'){
   const byName=arr(state.staffProfiles).find(p=>same(p.name,req?.manager));
   const dept=req?.department||'';
   return !byName||String(byName.id)===String(state.departmentManagers?.[dept]||'')?managerForDepartment(dept):byName;
 }
 return null;
}
function isManagerStage(stage){return ['المدير المباشر','مدير القسم الحالي','مدير القسم الجديد'].includes(clean(stage));}
function requestStage(r){try{return hrProRequestStage(r)}catch(e){return r?.status==='pending'?(r.route||[])[Number(r.stageIndex)||0]||'':''}}
function targetDeptForRequest(r){
 const stage=requestStage(r);
 if(stage==='مدير القسم الجديد')return clean(r?.data?.target||'');
 return clean(r?.department||'');
}
function canManagerAct(r){
 const user=window.MoshApi?.user;
 if(user&&clean(r.employeeId)===clean(user.employeeId))return false;
 const assigned=namedApprover(r);
 if(assigned)return !!(user&&clean(assigned.employeeId)===clean(user.employeeId)&&(!assigned.userId||clean(assigned.userId)===clean(user.id)));
 if(systemOwner())return true;
 const stage=requestStage(r),m=expectedManager(r,stage);
 return !!(m&&(user?clean(m.id)===clean(user.employeeId):same(m.name,currentName())));
}
function isHrActor(){const p=currentProfile();return systemOwner()||same(p?.department,'الموارد البشرية');}
function saveSafe(){try{save();return true}catch(e){console.error('Manager approvals save failed',e);alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('تعذر حفظ القرار. تحقق من التخزين ثم أعد المحاولة.'))??(window.MoshLanguage.uiCaption('تعذر حفظ القرار. تحقق من التخزين ثم أعد المحاولة.',"You can't keep the decision, check the storage, then try again.")))):(window.MoshLanguage?.english('تعذر حفظ القرار. تحقق من التخزين ثم أعد المحاولة.') ?? 'تعذر حفظ القرار. تحقق من التخزين ثم أعد المحاولة.'))));return false}}
function decisionTone(r){
 if(['approve','approved'].includes(r?.managerDecision))return 'ok';
 if(['reject','rejected'].includes(r?.managerDecision))return 'bad';
 return 'wait';
}
function managerDecisionLabel(r){
 const tone=decisionTone(r);
 if(tone==='ok')return 'موافقة المدير المباشر';
 if(tone==='bad')return 'عدم موافقة المدير المباشر';
 return 'بانتظار قرار المدير المباشر';
}
function dateText(v){if(!v)return '—';try{return new Intl.DateTimeFormat((window.MoshLanguage?.locale('ar-SY') ?? 'ar-SY'),{dateStyle:'medium',timeStyle:'short'}).format(new Date(v))}catch(e){return clean(v)}}

// All leave requests, including sick leave, pass direct manager before HR.
try{if(typeof HR_PRO_REQUESTS==='object'&&HR_PRO_REQUESTS.sick_leave)Object.assign(HR_PRO_REQUESTS.sick_leave,{route:['الموارد البشرية'],description:'أرفق تقريراً طبياً لإرسال الطلب إلى الموارد البشرية.'});}catch(e){}

const originalSubmit=window.hrProSubmitRequest;
if(typeof originalSubmit==='function'){
 window.hrProSubmitRequest=function(){
   const before=arr(state.hrProRequests).length;
   const result=originalSubmit.apply(this,arguments);
   const after=arr(state.hrProRequests);
   if(after.length>before){
     for(let i=before;i<after.length;i++){
       const r=after[i];if(!r)continue;
       const stage=requestStage(r);
       if(stage==='المدير المباشر'){
         const m=expectedManager(r,stage);
         if(!clean(r.manager)&&m?.name)r.manager=m.name;
         r.managerDecision=r.managerDecision||'';
         r.managerDecisionBy=r.managerDecisionBy||'';
         r.managerDecisionAt=r.managerDecisionAt||'';
         r.managerNote=r.managerNote||'';
       }
     }
     saveSafe();
   }
   refreshBadges();
   return result;
 };
}

const decisionsInFlight=new Set();
async function directManagerDecision(id,decision,note=''){
 const r=arr(state.hrProRequests).find(x=>String(x.id)===String(id));
 if(!r||r.status!=='pending'||requestStage(r)!=='المدير المباشر'||decisionsInFlight.has(r.id))return false;
 if(!canManagerAct(r)){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('هذا الطلب بانتظار قرار المدير المباشر المحدد للموظف.'))??(window.MoshLanguage.uiCaption('هذا الطلب بانتظار قرار المدير المباشر المحدد للموظف.',"This request is pending the decision of the designated direct director of the staff member.")))):(window.MoshLanguage?.english('هذا الطلب بانتظار قرار المدير المباشر المحدد للموظف.') ?? 'هذا الطلب بانتظار قرار المدير المباشر المحدد للموظف.'))));return false;}
 const api=window.MoshApi, ownerId=String(api?.user?.id||'');
 if(!ownerId||!Number.isInteger(Number(r._version))){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('حدّث الطلب قبل حفظ قرارك.'))??(window.MoshLanguage.uiCaption('حدّث الطلب قبل حفظ قرارك.',"Call before you keep your decision.")))):(window.MoshLanguage?.english('حدّث الطلب قبل حفظ قرارك.') ?? 'حدّث الطلب قبل حفظ قرارك.'))));return false;}

 const managerDecision=decision==='approved'?'approved':'rejected';
 const stageIndex=Number(r.stageIndex)||0, last=stageIndex>=arr(r.route).length-1;
 const managerDecisionAt=now(), managerNote=clean(note), managerDecisionBy=currentName();
 const history=[...arr(r.history),{
   action:managerDecision==='approved'?'manager_approved':'manager_not_approved',
   stage:'المدير المباشر',by:managerDecisionBy,time:managerDecisionAt,note:managerNote
 }];
 const body={_version:r._version,managerDecision,managerDecisionBy,managerDecisionAt,managerNote,history,
   ...(last?{status:managerDecision}:{stageIndex:stageIndex+1})
 };
 const request={method:'PATCH',headers:{'Idempotency-Key':crypto.randomUUID()},body};
 const path='/hr-requests/'+encodeURIComponent(r.id);
 decisionsInFlight.add(r.id);
 try{
   let saved;
   try{saved=await api.request(path,request);}
   catch(error){
     if(!error.network||String(api.user?.id||'')!==ownerId)throw error;
     saved=await api.request(path,request);
   }
   if(saved!==null&&(saved?.id!==r.id||!Number.isInteger(Number(saved._version))))throw new Error('تعذّر تأكيد القرار. افتح القائمة مجدداً للتحقق.');
   api.acceptServerChanges([{resource:'hr-requests',id:String(r.id),data:saved}],ownerId);
   hrProUpdateEmployeeServiceStatus();
   refreshBadges();
   return true;
 }catch(error){
   if(String(api.user?.id||'')===ownerId)alert((window.MoshLanguage?window.MoshLanguage.uiPlain(((error.message)||(((window.MoshLanguage?.english('تعذّر حفظ قرار المدير.'))??(window.MoshLanguage.uiCaption('تعذّر حفظ قرار المدير.',"You can't keep the manager's decision.")))))):(error.message||(window.MoshLanguage?.english('تعذّر حفظ قرار المدير.') ?? 'تعذّر حفظ قرار المدير.'))));
   return false;
 }finally{
   decisionsInFlight.delete(r.id);
 }
}

const originalApprove=window.hrProApproveRequest;
const originalReject=window.hrProRejectRequest;
if(typeof originalApprove==='function'){
 window.hrProApproveRequest=async function(id){
   const r=arr(state.hrProRequests).find(x=>String(x.id)===String(id));
   if(!r||r.status!=='pending')return;
   const stage=requestStage(r);
   if(stage==='المدير المباشر'){
     const note=document.getElementById('mgr28DecisionNote')?.value||'';
     if(await directManagerDecision(id,'approved',note)){try{hrProCloseModal()}catch(e){};refreshOpenManagerModal();try{if(document.getElementById('hrApp')?.classList.contains('active'))openHRPro('requests')}catch(e){}}
     return;
   }
   if(stage==='الموارد البشرية'){
     if(arr(r.route).includes('المدير المباشر')&&!r.managerDecision){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('لا يمكن اعتماد الطلب نهائياً قبل تسجيل قرار المدير المباشر.'))??(window.MoshLanguage.uiCaption('لا يمكن اعتماد الطلب نهائياً قبل تسجيل قرار المدير المباشر.',"The request cannot be adopted once and for all before the direct director &apos; s decision is recorded.")))):(window.MoshLanguage?.english('لا يمكن اعتماد الطلب نهائياً قبل تسجيل قرار المدير المباشر.') ?? 'لا يمكن اعتماد الطلب نهائياً قبل تسجيل قرار المدير المباشر.'))));return;}
     if(!isHrActor()){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('الاعتماد في هذه المرحلة متاح للموارد البشرية فقط.'))??(window.MoshLanguage.uiCaption('الاعتماد في هذه المرحلة متاح للموارد البشرية فقط.',"Accreditation at this stage is available only for human resources.")))):(window.MoshLanguage?.english('الاعتماد في هذه المرحلة متاح للموارد البشرية فقط.') ?? 'الاعتماد في هذه المرحلة متاح للموارد البشرية فقط.'))));return;}
   }
   const result=originalApprove.apply(this,arguments);refreshBadges();return result;
 };
}
if(typeof originalReject==='function'){
 window.hrProRejectRequest=async function(id){
   const r=arr(state.hrProRequests).find(x=>String(x.id)===String(id));
   if(!r||r.status!=='pending')return;
   const stage=requestStage(r);
   if(stage==='المدير المباشر'){
     let note=document.getElementById('mgr28DecisionNote')?.value||'';
     if(!clean(note)){note=prompt(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('ملاحظة المدير / سبب عدم الموافقة:'))??(window.MoshLanguage.uiCaption('ملاحظة المدير / سبب عدم الموافقة:',"Note by the Director/Cause of disapproval:")))):(window.MoshLanguage?.english('ملاحظة المدير / سبب عدم الموافقة:') ?? 'ملاحظة المدير / سبب عدم الموافقة:'))),'')||'';if(!clean(note))return;}
     if(await directManagerDecision(id,'rejected',note)){try{hrProCloseModal()}catch(e){};refreshOpenManagerModal();try{if(document.getElementById('hrApp')?.classList.contains('active'))openHRPro('requests')}catch(e){}}
     return;
   }
   if(stage==='الموارد البشرية'){
     if(arr(r.route).includes('المدير المباشر')&&!r.managerDecision){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('لا يمكن إصدار القرار النهائي قبل تسجيل قرار المدير المباشر.'))??(window.MoshLanguage.uiCaption('لا يمكن إصدار القرار النهائي قبل تسجيل قرار المدير المباشر.',"The final decision cannot be made before the direct director &apos; s decision is recorded.")))):(window.MoshLanguage?.english('لا يمكن إصدار القرار النهائي قبل تسجيل قرار المدير المباشر.') ?? 'لا يمكن إصدار القرار النهائي قبل تسجيل قرار المدير المباشر.'))));return;}
     if(!isHrActor()){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('القرار النهائي في هذه المرحلة متاح للموارد البشرية فقط.'))??(window.MoshLanguage.uiCaption('القرار النهائي في هذه المرحلة متاح للموارد البشرية فقط.',"The final decision at this stage is available only for human resources.")))):(window.MoshLanguage?.english('القرار النهائي في هذه المرحلة متاح للموارد البشرية فقط.') ?? 'القرار النهائي في هذه المرحلة متاح للموارد البشرية فقط.'))));return;}
   }
   const result=originalReject.apply(this,arguments);refreshBadges();return result;
 };
}

const originalOpenDetails=window.hrProOpenRequestDetails;
if(typeof originalOpenDetails==='function'){
 window.hrProOpenRequestDetails=function(id){
   const result=originalOpenDetails.apply(this,arguments);
   const r=arr(state.hrProRequests).find(x=>String(x.id)===String(id));
   const root=document.getElementById('hrProModalRoot');if(!r||!root)return result;
   const body=root.querySelector('.hr-pro-modal-body');const foot=root.querySelector('.hr-pro-modal-foot');
   if(body&&arr(r.route).includes('المدير المباشر')){
     const block=document.createElement('div');block.className='mgr28-decision-card '+decisionTone(r);
     const m=expectedManager(r,'المدير المباشر');
     block.innerHTML=`<div><span><span data-mosh-language-label="Direct manager’s decision"><span data-mosh-arabic-source>قرار المدير المباشر</span></span></span><b>${hrProSystemCaption(managerDecisionLabel(r))}</b></div><small>${r.managerDecision?`${esc28(r.managerDecisionBy||m?.name||r.manager||'—')} · ${esc28(dateText(r.managerDecisionAt))}${r.managerNote?` · ${esc28(r.managerNote)}`:''}`:`${hrProSystemCaption('المدير:')} ${r.manager||m?.name?esc28(r.manager||m.name):hrProSystemCaption('غير محدد')}`}</small>`;
     body.appendChild(block);
   }
   if(r.status==='pending'&&foot){
     const stage=requestStage(r),reject=foot.querySelector('button[onclick^="hrProRejectRequest"]'),approve=foot.querySelector('button[onclick^="hrProApproveRequest"]');
     if(stage==='المدير المباشر'){
       if(canManagerAct(r)){
         const note=document.createElement('div');note.className='mgr28-note';note.innerHTML='<label for="mgr28DecisionNote"><span data-mosh-language-label="Note by the Director"><span data-mosh-arabic-source>ملاحظة المدير</span></span> <small><span data-mosh-language-label="(Select when approved, required when not approved)"><span data-mosh-arabic-source>(اختياري عند الموافقة، ومطلوب عند عدم الموافقة)</span></span></small></label><textarea id="mgr28DecisionNote" placeholder="اكتب ملاحظتك على الطلب..." data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;اكتب ملاحظتك على الطلب...&quot;,&quot;Write a note about the request…&quot;]}"></textarea>';body.appendChild(note);
         if(reject)window.MoshLanguage ? window.MoshLanguage.setText(reject,'عدم الموافقة وإرسال لـ HR') : (reject.textContent='عدم الموافقة وإرسال لـ HR');if(approve)window.MoshLanguage ? window.MoshLanguage.setText(approve,'موافقة وإرسال لـ HR') : (approve.textContent='موافقة وإرسال لـ HR');
       }else{
         [reject,approve].forEach(b=>{if(b){b.disabled=true;if(window.MoshLanguage)window.MoshLanguage.setAttribute(b,'title','بانتظار المدير المباشر','Awaiting direct manager');else b.title='بانتظار المدير المباشر';}});
         const info=document.createElement('span');info.className='mgr28-foot-info';window.MoshLanguage ? window.MoshLanguage.setText(info,'بانتظار قرار المدير المباشر قبل اعتماد الموارد البشرية.') : (info.textContent='بانتظار قرار المدير المباشر قبل اعتماد الموارد البشرية.');foot.prepend(info);
       }
     }else if(stage==='الموارد البشرية'){
       const hasManager=arr(r.route).includes('المدير المباشر');
       const blocked=hasManager&&!r.managerDecision;
       if(blocked||!isHrActor()){
         [reject,approve].forEach(b=>{if(b)b.disabled=true;});
         const info=document.createElement('span');info.className='mgr28-foot-info';(window.MoshLanguage?window.MoshLanguage.writeUiText(info,((blocked)?(window.MoshLanguage.uiCaption('بانتظار قرار المدير المباشر.',"Awaiting the direct manager's decision.")):(window.MoshLanguage.uiCaption('هذه المرحلة خاصة بالموارد البشرية.',"Human Resources handles this stage."))),"textContent"):(info.textContent=blocked?'بانتظار قرار المدير المباشر.':'هذه المرحلة خاصة بالموارد البشرية.'));foot.prepend(info);
       }else{
         const isLast=(Number(r.stageIndex)||0)>=arr(r.route).length-1;
         if(reject)window.MoshLanguage ? window.MoshLanguage.setText(reject,'رفض نهائي') : (reject.textContent='رفض نهائي');if(approve)(window.MoshLanguage?window.MoshLanguage.writeUiText(approve,((isLast)?(window.MoshLanguage.uiCaption('اعتماد نهائي',"Final Approval")):(window.MoshLanguage.uiTemplate(["اعتماد وتحويل إلى ",""],"Approve and forward to [MOSH0]",[window.MoshLanguage.uiCaption(arr(r.route)[(Number(r.stageIndex)||0)+1])]))),"textContent"):(approve.textContent=isLast?'اعتماد نهائي':`اعتماد وتحويل إلى ${arr(r.route)[(Number(r.stageIndex)||0)+1]}`));
       }
     }
   }
   return result;
 };
}

const originalRequestsTable=window.hrProRequestsTable;
if(typeof originalRequestsTable==='function'){
 window.hrProRequestsTable=function(req){
   const html=originalRequestsTable.apply(this,arguments);
   setTimeout(()=>{
     document.querySelectorAll('.hr-pro-table tbody tr').forEach((tr,i)=>{
       const r=req?.[i];if(!r||!arr(r.route).includes('المدير المباشر'))return;
       const td=tr.children[3];if(!td||td.querySelector('.mgr28-mini'))return;
       const x=document.createElement('div');x.className='mgr28-mini '+decisionTone(r);if(window.MoshLanguage)window.MoshLanguage.setText(x,managerDecisionLabel(r));else x.textContent=managerDecisionLabel(r);td.appendChild(x);
     });
   },0);
   return html;
 };
}

const originalEmployeeStatus=window.hrProUpdateEmployeeServiceStatus;
window.hrProUpdateEmployeeServiceStatus=function(){
 try{
   const el=document.getElementById('employeeServiceStatus');if(!el){if(typeof originalEmployeeStatus==='function')return originalEmployeeStatus();return;}
   const p=currentProfile(),name=currentName();
   const mine=arr(state.hrProRequests).filter(r=>p?String(r.employeeId)===String(p.id):same(r.employeeName,name)).sort((a,b)=>String(a.createdAt||'').localeCompare(String(b.createdAt||'')));
   const pending=mine.filter(r=>r.status==='pending');
   if(pending.length){const last=pending[pending.length-1];el.innerHTML=`لديك <b>${pending.length}</b> طلب قيد الإجراء · ${esc28(hrProTypeLabel(last.type))}: ${esc28(requestStage(last))}`;return;}
   const last=mine[mine.length-1];
   if(last){el.innerHTML=`آخر طلب: <b>${esc28(hrProTypeLabel(last.type))}</b> · <span class="mgr28-result ${last.status==='approved'?'ok':'bad'}">${(window.MoshLanguage?window.MoshLanguage.uiHtml(((last.status==='approved')?(window.MoshLanguage.uiCaption('معتمد',"Approved")):(((last.status==='rejected')?(window.MoshLanguage.uiCaption('مرفوض',"Rejected")):(window.MoshLanguage.uiCaption('مغلق',"Closed")))))):(last.status==='approved'?'معتمد':last.status==='rejected'?'مرفوض':'مغلق'))}</span>`;return;}
   window.MoshLanguage ? window.MoshLanguage.setText(el,'لا يوجد لديك طلبات معلقة حالياً.') : (el.textContent='لا يوجد لديك طلبات معلقة حالياً.');
 }catch(e){if(typeof originalEmployeeStatus==='function')return originalEmployeeStatus();}
};

function hrManagerItems(dept){return arr(state.hrProRequests).filter(r=>{if(!r||r.status!=='pending')return false;const st=requestStage(r);if(!isManagerStage(st))return false;const m=expectedManager(r,st);return same(targetDeptForRequest(r),dept)||same(m?.department,dept);});}
function viewerHrManagerItems(dept){const all=hrManagerItems(dept);if(systemOwner()||isCurrentDepartmentManager(managerForDepartment(dept)))return all;return all.filter(canManagerAct);}
function taskManagerItems(dept){
 const assignedManager=isCurrentDepartmentManager(managerForDepartment(dept,'work')),manager=systemOwner()||assignedManager;
 const social=window.MoshSocialSubtask;
 return arr(state.salesTasks).filter(t=>{
  if(!t||t.status!=='in_progress'||window.MoshTaskFollowUp?.requiresReview?.(t))return false;
  const waiting=t.employeeState==='submitted'||t.managerApprovalStatus==='pending';
  const stage=t.socialFlow?.stage||t.legacySocialStage;
  if((!waiting&&!stage)||!same(t.department,dept))return false;
  if(stage&&social?.pending(t))return assignedManager&&['production_review','production_approval','approval'].includes(stage)&&!!social.entry(t);
  return waiting&&(t.purchaseExecutiveReview?t.canReviewPurchaseTask===true:manager);
 });
}
function canViewDeptQueue(dept){
 return systemOwner()||isCurrentDepartmentManager(managerForDepartment(dept))||isCurrentDepartmentManager(managerForDepartment(dept,'work'))||
  (dept==='المشتريات'&&window.MoshApi?.user?.purchaseExecutiveReviewer===true)||viewerHrManagerItems(dept).length>0;
}
function countFor(dept){return viewerHrManagerItems(dept).length+taskManagerItems(dept).length;}

function refreshBadges(){
 DEPTS.forEach(d=>{const b=document.querySelector(`#mgr28Tab_${d.key} .mgr28-badge`);if(!b)return;const n=d.key==='marketing'&&typeof window.MoshMarketingV29?.approvalCount==='function'?MoshMarketingV29.approvalCount():countFor(d.label);if(b.textContent!==String(n))b.textContent=String(n);b.hidden=!n;document.getElementById(`mgr28Tab_${d.key}`)?.classList.toggle('has-pending',n>0);});
}
function insertTab(d){
 const running=document.getElementById(d.running);if(!running||document.getElementById(`mgr28Tab_${d.key}`))return;
 let btn;
 if(running.tagName==='LABEL'){
   btn=document.createElement('label');btn.className=running.className;btn.tabIndex=0;btn.setAttribute('role','button');
   btn.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open(d.key)}});
 }else{btn=document.createElement('button');btn.type='button';btn.className=running.className;}
 btn.id=`mgr28Tab_${d.key}`;btn.classList.add('mgr28-tab');
 btn.innerHTML=`<span><span data-mosh-language-label="Department Manager Approval"><span data-mosh-arabic-source>اعتماد مدير القسم</span></span></span><span class="mgr28-badge" hidden>0</span>`;
 btn.onclick=e=>{e.preventDefault();open(d.key)};
 const wrap=running.parentElement;
 if(wrap?.classList.contains('menu')){const w=document.createElement('div');w.className='menu';w.appendChild(btn);wrap.insertAdjacentElement('afterend',w);}else running.insertAdjacentElement('afterend',btn);
}
function installTabs(){DEPTS.forEach(insertTab);refreshBadges();}

function close(){document.getElementById('mgr28Modal')?.remove();document.querySelectorAll('.mgr28-tab.active').forEach(x=>x.classList.remove('active'));}
function openTaskQueue(key){close();return openAppWith(key,()=>openProductiveRunningTasksPage(key));}
// Open the selected review directly instead of sending the manager to a generic task list.
function taskReviewContext(key,id,action='details'){
 const d=deptByKey(key),t=arr(state.salesTasks).find(row=>String(row.id)===String(id));
 if(!d||!t||!same(t.department,d.label)||!taskManagerItems(d.label).includes(t))return null;
 if(action!=='details'&&window.MoshSocialSubtask?.pending(t))return null;
 if(action==='transfer'&&(t.purchaseExecutiveReview||t.customerPackageId||t.socialFlow||t.legacySocialStage||
    window.MoshPersonalTask?.isPersonal(t)||window.taskDepartmentLocked?.(t)||window.MoshTaskFollowUp?.decision(t)||
    t.followUp?.stage==='changes'||t.followUpActions?.includes('reroute')))return null;
 if(t.purchaseExecutiveReview)return t.canReviewPurchaseTask===true&&
  (action!=='return'||t.assignmentMode!=='manager_self')?{d,t}:null;
 const manager=managerForDepartment(d.label,'work'),auth=window.MoshAuth37;
 if(!systemOwner()&&!isCurrentDepartmentManager(manager))return null;
 if(!auth?.current?.()||!auth.canModule?.(key,'view','work')||!auth.canModule?.(key,'details','work'))return null;
 if(action!=='details'&&(!auth.canModule(key,'approve','work')||t.employeeState!=='submitted'))return null;
 if(action==='return'&&t.assignmentMode==='manager_self')return null;
 return {d,t};
}
const caption=(ar,en)=>window.MoshLanguage?.markup(ar,en)??esc28(ar);
const intentLabels={
 publish:{status:['بانتظار اعتماد النشر','Awaiting publishing approval'],action:['اعتماد وإرسال للنشر','Approve and send for publishing']},
 finish:{status:['بانتظار اعتماد الإنجاز','Awaiting completion approval'],action:['اعتماد وإنهاء المهمة','Approve and complete task']}
};
// A recommendation describes this submission only. It never grants approval rights.
function intentOf(t){
 if(t?.department!=='التسويق'||t.status!=='in_progress'||t.employeeState!=='submitted'||
    t.customerPackageId||t.parentTaskId||t.socialFlow||t.legacySocialStage||t.pendingManagerDistribution)return '';
 return ['publish','finish'].includes(t.marketingApprovalIntent)?t.marketingApprovalIntent:'';
}
const intentStatus=t=>intentLabels[intentOf(t)]?.status;
function approvalCaption(t){
 const intent=intentOf(t);
 if(!intent)return caption('تحديد قرار النشر','Choose publishing decision');
 const path=intent==='publish'?'M21 3 3 10l8 3 3 8 7-18ZM11 13 21 3':'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M8 12l3 3 5-6';
 return `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg> `+caption(...intentLabels[intent].action);
}
// Both the review inbox and the task header delegate to the same confirmation.
function choosePublishing(t,containerId,changeDecision=false){
 const U=window.Mosh34,api=window.MoshApi,dialogId='marketingPublishingDecision';
 const workspace=document.getElementById(containerId),id=String(t.id),version=t._version;
 const view=workspace?.closest('.view'),editor=document.getElementById('taskEditTitle_'+id);
 if(!U||!workspace||document.getElementById(dialogId)?.open)return;
 const session=U.snapshot();
 const current=()=>taskReviewContext('marketing',id,'approve')?.t;
 const inView=()=>workspace.isConnected&&(!view||view.classList.contains('active'))&&
   (!editor||editor.isConnected&&workspace.contains(editor));
 const allowed=()=>{
   const row=current();
   return row?.canApproveForPublishing===true&&row._version===version&&Number.isSafeInteger(version)&&version>0&&
     inView()&&window.MoshTaskWorkspace08?.hasTaskDraft(id,workspace)===false;
 };
 const stale='تغيّرت المهمة أو الصلاحيات، أو لديك تعديلات مفتوحة. احفظ تعديلاتك وأعد فتح المهمة.';
 if(!allowed()){window.MoshUI19.toast(stale);return;}
 const label=caption,intent=intentOf(t);
 const requestLabel=intent?'<p class="mgr28-recommendation">'+label('طلب الموظف','Employee request')+' · '+
   (intent==='publish'?label('النشر','Publish'):label('الإنهاء دون نشر','Complete without publishing'))+'</p>':'';
 const d=U.dialog(dialogId,window.MoshLanguage?.uiCaption('اعتماد المهمة','Approve task')??'اعتماد المهمة',
   '<h3 data-mosh-record dir="auto">'+esc28(t.title)+'</h3><p><bdi dir="ltr">'+esc28(t.taskNo||t.number||id)+'</bdi> · <span data-mosh-record>'+esc28(t.customer)+'</span></p>'+
   requestLabel+'<div class="'+(intent?'mgr28-confirm':'r34-grid')+'"><section class="r34-card"><button type="button" class="r34-btn primary" data-publish>'+
    label('اعتماد وإرسال للنشر','Approve and send for publishing')+'</button><p>'+
    label('تصل المهمة إلى مدير قسم النشر للتوزيع وتبقى مفتوحة.','The task stays open and goes to the publishing manager for assignment.')+'</p></section>'+
   '<section class="r34-card"><button type="button" class="r34-btn'+(intent?' primary':'')+'" data-finish>'+
    (intent?label(...intentLabels.finish.action):label('إنهاء دون نشر','Finish without publishing'))+'</button><p>'+
    label('ينتهي التنفيذ وتنتقل المهمة إلى المدير التنفيذي لاعتماد السعر.','Work ends and the executive director reviews the price.')+'</p></section></div>'+
   (intent?'<button type="button" class="r34-btn" data-switch-decision></button> ':'')+
   '<div data-r34-error class="r34-error"></div>'+U.B(window.MoshLanguage?.uiCaption('إلغاء','Cancel')??'إلغاء','close',dialogId));
 const publish=d.querySelector('[data-publish]'),finish=d.querySelector('[data-finish]'),request={};
 const change=d.querySelector('[data-switch-decision]');
 let sending=intent==='publish';
 if(change){
  if(changeDecision)sending=!sending;
  const display=()=>{
   publish.closest('section').hidden=!sending;
   finish.closest('section').hidden=sending;
   change.innerHTML=sending?label('تغيير القرار إلى إنهاء دون نشر','Switch to completion without publishing'):
     label('تغيير القرار إلى إرسال للنشر','Switch to publishing');
  };
  change.onclick=()=>{if(!change.disabled&&!request.pending){sending=!sending;display();}};
  display();
  (sending?publish:finish).focus();
 }
 const lock=()=>{publish.disabled=finish.disabled=true;if(change)change.disabled=true;};
 async function decide(send){
  if(!d.open||(send?publish:finish).disabled||(intent&&send!==sending))return;
  U.busy(d,true);
  let staleView=false;
  try{
   U.guard(session);
   if(!allowed()){staleView=true;throw new Error(stale);}
   if(send){
    const path='/r34/tasks/'+encodeURIComponent(id)+'/approve-publishing';
    const result=await U.commit(request,path,{version},'POST',session);
    U.guard(session);
    staleView=true;
    const updated=result?.task;
    if(String(result?.id)!==id||(updated!==null&&(!updated||String(updated.id)!==id||
       !Number.isSafeInteger(updated._version)||updated._version<=version||updated.department!=='النشر')))
     throw new Error('تعذّر تأكيد نتيجة الإرسال. حدّث قائمة المهام.');
    // The former department may have lost read access. Remove that projection
    // instead of keeping a clickable approval for a task it no longer owns.
    const local=current();
    if(local?._version===version&&api.taskMatchesBaseline(local))
     api.acceptServerChanges([{resource:'tasks',id,data:updated}],session.owner);
   }else{
    if(request.pending)return;
    if(!await saveTaskCompletion(current(),version))throw new Error('تعذّر تأكيد الإنهاء. حدّث قائمة المهام.');
    U.guard(session);
   }
   U.close(dialogId);
   if(inView()){
    if(containerId==='allTasksContainer')void window.renderAllTasks();
    else if(containerId==='salesTasksContainer')window.renderSalesTasks();
    else if(!refreshProductiveDepartmentAfterAction(containerId,'التسويق'))renderDepartmentTasks('التسويق',containerId);
   }
   refreshBadges();
   window.MoshTaskInbox49?.requestRefresh?.();
   void window.MoshAlerts19?.refresh?.(true);
   if(send)window.MoshUI19.toast('اعتُمدت المهمة وأُرسلت إلى قسم النشر للتوزيع.','Approved and sent to Publishing for assignment.');
  }catch(error){
   if([403,404,409].includes(error.status))staleView=true;
   if(d.open)U.error(d,error);
  }finally{
   U.busy(d,false);
   if(staleView)lock();
   // On a lost response only retry the original handoff with the same ID.
   if(request.pending){finish.disabled=true;if(change)change.disabled=true;}
  }
 }
 publish.onclick=()=>decide(true);
 finish.onclick=()=>decide(false);
}
function reviewTask(key,id,action='details'){
 const changeDecision=action==='change';
 if(changeDecision)action='approve';
 if(!['details','approve','return','transfer'].includes(action))return false;
 const context=taskReviewContext(key,id,action);if(!context)return false;
 if(changeDecision&&(!intentOf(context.t)||context.t.canApproveForPublishing!==true))return false;
 if(context.t.purchaseExecutiveReview&&action!=='details'){
  const {t,d}=context;
  const workspace=typeof getProductiveConfig==='function'?getProductiveConfig(key)?.workspaceId:'';
  close();
  if(action==='return')return window.MoshTaskInbox49?.requestReturn(t.id,workspace,d.label);
  if(t.parentTaskId)return window.managerFinishPackageSubTask?.(t.id,t.parentTaskId,workspace,d.label);
  return window.managerFinishAndInvoice?.(t.id,workspace,d.label);
 }
 if(typeof window.openProductiveTaskDetails!=='function')return false;
 if(window.MoshPages?.pending(key))return window.MoshPages.open(key,()=>reviewTask(key,id,changeDecision?'change':action));
 close();try{goApp(key);window.openProductiveRunningTasksPage?.(key);window.openProductiveTaskDetails(key,String(context.t.id),'running');}catch(error){console.error('Manager review open failed',error);return false;}
 if(action==='details')return true;
 // Use the actual rendered native button, including its original confirmation and permission gate.
 const fresh=taskReviewContext(key,id,action);if(!fresh)return false;
 const cfg=typeof getProductiveConfig==='function'?getProductiveConfig(key):null,box=cfg&&document.getElementById(cfg.workspaceId);
 if(!box)return false;
 let control=action==='approve'?Array.from(box.querySelectorAll('[id]')).find(node=>node.id==='managerFinishBtn_'+fresh.t.id):null;
 if(action==='transfer'){
  // Open the existing picker, never submit a transfer on the inbox click.
  window.MoshTaskWorkspace08?.decorate();
  control=Array.from(box.querySelectorAll('[data-manager-review-transfer]'))
   .find(node=>node.closest('.mw08-workspace')?.dataset.taskId===String(fresh.t.id));
 }
 if(action==='return'){
  const card=Array.from(box.querySelectorAll('[id]')).find(node=>node.id==='taskEditTitle_'+fresh.t.id)?.closest('.sales-task-card');
  control=card?.querySelector('button[onclick*="managerReturnTask("]');
 }
 if(!control||control.disabled||control.hidden||control.closest('.mosh-auth-hidden,[hidden]'))return false;
 for(let node=control;node&&node!==document.body;node=node.parentElement)if(node.style?.display==='none'||node.classList?.contains('mosh-auth-hidden'))return false;
 if(changeDecision){
  if(fresh.t.canApproveForPublishing!==true||!intentOf(fresh.t)||typeof window.managerFinishAndInvoice!=='function')return false;
  window.managerFinishAndInvoice(fresh.t.id,cfg.workspaceId,fresh.d.label,true);
 }else control.click();
 return true;
}
function taskReviewActions(key,t){
 const args=esc28(JSON.stringify(key))+','+esc28(JSON.stringify(String(t.id)));
 const call=action=>'MoshManagerApprovals28.reviewTask('+args+',&quot;'+action+'&quot;)';
 const details='<button type="button" class="btn r35-ui-navigation mgr28-view-task" onclick="'+call('details')+'">'+caption('مراجعة تفاصيل المهمة','Review task details')+'</button>';
 const classified=!!intentOf(t);
 let html=classified?'':details;
 if(window.MoshSocialSubtask?.pending(t)){
  if(taskReviewContext(key,t.id,'details'))html=window.MoshSocialSubtask.button(t,'btn primary')+html;
 }else if(taskReviewContext(key,t.id,'approve')){
  const packageParent=window.isLegacyAccountingPackage?.(t) ??
    (!t.parentTaskId&&!t.customerPackageId&&typeof getSubTasks==='function'&&getSubTasks(t.id).length>=2);
  const approvalLabel=t.canApproveForPublishing===true?approvalCaption(t):window.MoshPersonalTask?.isPersonal(t)?'اعتماد وإنهاء المهمة':
    t.parentTaskId&&!window.taskNeedsPricing?.(t)?(t.sharedDistributionChild?'اعتماد وإنهاء الدور':'اعتماد وإنهاء الخدمة الفرعية'):
    window.taskNeedsPricing?.(t)?'اعتماد وإرسال للتسعير':taskFinishesToFollowUp(t)?'اعتماد وإرسال للمتابعة':'اعتماد وإنهاء للفوترة';
  if(!packageParent)html='<button type="button" class="btn primary r35-ui-navigation" onclick="'+call('approve')+'">'+approvalLabel+'</button>'+html;
  if(taskReviewContext(key,t.id,'return'))html+='<button type="button" class="btn r35-ui-navigation" onclick="'+call('return')+'">'+caption('إعادة للتعديل','Return for revision')+'</button>';
  if(!packageParent&&t.canApproveForPublishing===true&&intentOf(t))html+='<button type="button" class="btn r35-ui-navigation" onclick="'+call('change')+'">'+caption('تغيير قرار النشر','Change publishing decision')+'</button>';
  if(taskReviewContext(key,t.id,'transfer'))html+='<button type="button" class="btn r35-ui-navigation" onclick="'+call('transfer')+'">'+
   (window.MoshLanguage?.markup('تحويل لقسم آخر','Transfer to another department')??'تحويل لقسم آخر')+'</button>';
 }
 if(classified)html+=details;
 return '<div class="mgr28-item-actions mgr28-task-review-actions" role="group" aria-label="إجراءات مراجعة المهمة" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;إجراءات مراجعة المهمة&quot;,&quot;Mission audit procedures&quot;]}">'+html+'</div>';
}
function marketingReviewRow(t){
 const intent=intentOf(t),number=t.taskNo||t.number;
 return `<div class="mgr28-item mgr28-task-review-item mgr28-classified" data-intent="${intent}">
   <div class="mgr28-task-top">
    <div class="mgr28-item-main">
     <div class="mgr28-title"><b class="mt54-task-name" data-mosh-record dir="auto">${esc28(MoshTaskUI.title(t))}</b>
      ${number?'<bdi dir="ltr" data-mosh-record>'+esc28(number)+'</bdi>':''}</div>
     <div class="mgr28-subtitle"><span data-mosh-record>${esc28(t.assignee||'بدون منفذ')}</span>
      <span aria-hidden="true">·</span><span class="mt54-client-name" data-mosh-record>${esc28(t.customer||'بدون عميل')}</span></div>
    </div>
    <span class="mgr28-intent">${caption(...intentStatus(t))}</span>
   </div>
   ${taskReviewActions('marketing',t)}
  </div>`;
}
function intentFilters(tasks){
 const counts={all:tasks.length,publish:0,finish:0};
 for(const t of tasks){const intent=intentOf(t);if(intent)counts[intent]++;}
 if(!counts.publish&&!counts.finish)return '';
 const filters=[['all','الكل','All'],['publish','للنشر','For publishing'],['finish','دون نشر','Without publishing']];
 return '<div class="mgr28-filters" role="group" aria-label="تصفية المهام">'+filters.map(([key,ar,en])=>
  `<button type="button" data-intent-filter="${key}" aria-pressed="${key==='all'}" ${counts[key]?'':'disabled'}>${caption(ar,en)} <bdi>${counts[key]}</bdi></button>`
 ).join('')+'</div>';
}
async function open(key){
 if(!deptByKey(key))return;
 const api=window.MoshApi, owner=String(api?.user?.id||'');
 if(!owner)return renderQueue(key);
 renderQueue(key,'loading');
 const modal=document.getElementById('mgr28Modal');
 const current=()=>modal?.isConnected&&String(api.user?.id||'')===owner;
 try{
   await api.refresh({section:key});
   if(key==='purchases'&&current()&&api.user?.purchaseExecutiveReviewer===true){
     const reviewRows=await api.listAll('tasks',{'filter[department]':'المشتريات','filter[status]':'in_progress'});
     if(!current())return;
     const existing=new Map(arr(state.salesTasks).map(t=>[String(t.id),Number(t._version)]));
     const changes=reviewRows.filter(t=>t.purchaseExecutiveReview&&t.canReviewPurchaseTask===true&&
       !(existing.get(String(t.id))>Number(t._version)))
       .map(t=>({resource:'tasks',id:String(t.id),data:t}));
     if(changes.length)api.acceptServerChanges(changes,owner);
   }
   if(current()){refreshBadges();renderQueue(key);}
 }catch(error){
   if(current())renderQueue(key,'error');
 }
}
function renderQueue(key,loadState=''){
 close();const d=deptByKey(key);if(!d)return;
 const hrs=viewerHrManagerItems(d.label),tasks=taskManagerItems(d.label);
 const deptMgr=managerForDepartment(d.label,hrs.length&&!tasks.length?'hr':'work');
 const mgr=deptMgr||(hrs[0]?expectedManager(hrs[0],requestStage(hrs[0])):null);
 const account=window.MoshApi?.user;
 const executive=key==='purchases'&&(account?.purchaseExecutiveSubmitter||account?.purchaseExecutiveReviewer)
  ?account.purchaseExecutiveReviewName||'غير محدد':'';
 const canView=canViewDeptQueue(d.label);
 const rows=canView?hrs.map(r=>{
   const stage=requestStage(r),can=canManagerAct(r),m=expectedManager(r,stage);
   return `<div class="mgr28-item"><div class="mgr28-item-main"><span class="mgr28-kind"><span data-mosh-language-label="Employee request"><span data-mosh-arabic-source>طلب موظف</span></span></span><b>${esc28(hrProTypeLabel(r.type))}</b><p>${esc28(r.employeeName)} · ${esc28(r.reason||'بدون ملاحظة')}</p><small>${esc28(r.createdDate||'')} <span data-mosh-language-label="Director:"><span data-mosh-arabic-source>· المدير:</span></span> ${esc28(m?.name||r.manager||'غير محدد')}</small></div><div class="mgr28-item-actions"><button class="btn" onclick="hrProOpenRequestDetails('${esc28(r.id)}')"><span data-mosh-language-label="Open details"><span data-mosh-arabic-source>فتح التفاصيل</span></span></button>${can&&stage==='المدير المباشر'?`<button class="btn" onclick="MoshManagerApprovals28.quick('${esc28(r.id)}','rejected')"><span data-mosh-language-label="Non-approval"><span data-mosh-arabic-source>عدم الموافقة</span></span></button><button class="btn primary" onclick="MoshManagerApprovals28.quick('${esc28(r.id)}','approved')"><span data-mosh-language-label="Approve"><span data-mosh-arabic-source>موافقة</span></span></button>`:''}</div></div>`;
 }).join(''):'';
 const taskRows=canView?(key==='marketing'?intentFilters(tasks):'')+tasks.map(t=>intentOf(t)?marketingReviewRow(t):`<div class="mgr28-item mgr28-task-review-item">${taskReviewActions(key,t)}<div class="mgr28-item-main"><span class="mgr28-kind task"><span data-mosh-language-label="Audit function"><span data-mosh-arabic-source>مهمة للمراجعة</span></span></span><b class="mt54-task-name">${esc28(MoshTaskUI.title(t))}</b><span class="mt54-client-name">${esc28(t.customer||'بدون عميل')}</span><p>${esc28(t.assignee||'بدون منفذ')}</p><small><span data-mosh-language-label="Mission pending review of the Director"><span data-mosh-arabic-source>المهمة بانتظار مراجعة المدير</span></span></small></div></div>`).join(''):'';
 const modal=document.createElement('div');modal.id='mgr28Modal';modal.className='mgr28-backdrop';modal.dataset.department=key;
 modal.innerHTML=`<div class="mgr28-modal" dir="rtl"><header><div><span><span data-mosh-language-label="Department"><span data-mosh-arabic-source>قسم</span></span> ${window.MoshLanguage?.markup(d.label)??esc28(d.label)}</span><h2><span data-mosh-language-label="Department Manager Approval"><span data-mosh-arabic-source>اعتماد مدير القسم</span></span></h2><p><span data-mosh-language-label="All the Director&#39;s decision needs before he moves to the next stage."><span data-mosh-arabic-source>كل ما يحتاج قرار المدير قبل انتقاله للمرحلة التالية.</span></span></p></div><button class="btn" onclick="MoshManagerApprovals28.close()"><span data-mosh-language-label="Close"><span data-mosh-arabic-source>إغلاق</span></span></button></header><div class="mgr28-summary"><div><strong>${loadState?'—':hrs.length}</strong><span><span data-mosh-language-label="Staff requests"><span data-mosh-arabic-source>طلبات موظفين</span></span></span></div><div><strong>${loadState?'—':tasks.length}</strong><span><span data-mosh-language-label="Audit functions"><span data-mosh-arabic-source>مهام للمراجعة</span></span></span></div><div><strong>${esc28(executive||mgr?.name||'—')}</strong><span>${executive?(window.MoshLanguage?.markup('المدير التنفيذي','Executive Director')??'المدير التنفيذي'):'<span data-mosh-language-label="Department Manager"><span data-mosh-arabic-source>مدير القسم</span></span>'}</span></div></div>${!canView&&executive?`<div class="mgr28-note-box">${window.MoshLanguage?.markup('مهامك المرسلة للمراجعة تظهر لدى المدير التنفيذي.','Your submitted tasks appear in the executive director’s review queue.')??'مهامك المرسلة للمراجعة تظهر لدى المدير التنفيذي.'}</div>`:!canView?`<div class="mgr28-note-box"><span data-mosh-language-label="This list is reserved for the Department Manager, details of requests will appear only to the designated director or the system official."><span data-mosh-arabic-source>هذه القائمة مخصصة لمدير القسم. لن تظهر تفاصيل الطلبات إلا للمدير المحدد أو مسؤول النظام.</span></span></div>`:''}<main>${loadState==='loading'?'<div class="mgr28-empty" role="status"><span data-mosh-language-label="Accreditation requests are being updated..."><span data-mosh-arabic-source>جارٍ تحديث طلبات الاعتماد…</span></span></div>':loadState==='error'?'<div class="mgr28-empty" role="alert"><span data-mosh-language-label="Applications for accreditation cannot be updated."><span data-mosh-arabic-source>تعذّر تحديث طلبات الاعتماد.</span></span> <button type="button" class="btn" onclick="MoshManagerApprovals28.open(this.closest(\'#mgr28Modal\').dataset.department)"><span data-mosh-language-label="Try again"><span data-mosh-arabic-source>إعادة المحاولة</span></span></button></div>':rows+(taskRows||'')+(canView&&!rows&&!taskRows?'<div class="mgr28-empty"><span data-mosh-language-label="There&#39;s nothing that needs to be approved by the department manager right now."><span data-mosh-arabic-source>لا يوجد شيء بحاجة لاعتماد مدير القسم حالياً.</span></span></div>':'')}</main></div>`;
 modal.addEventListener('click',e=>{
  if(e.target===modal){close();return;}
  const selected=e.target.closest('[data-intent-filter]');
  if(!selected||selected.disabled)return;
  const filter=selected.dataset.intentFilter;
  for(const button of modal.querySelectorAll('[data-intent-filter]'))button.setAttribute('aria-pressed',String(button===selected));
  for(const row of modal.querySelectorAll('.mgr28-task-review-item'))row.hidden=filter!=='all'&&row.dataset.intent!==filter;
 });
 document.body.appendChild(modal);document.getElementById(`mgr28Tab_${key}`)?.classList.add('active');
}
async function quick(id,decision){
 const r=arr(state.hrProRequests).find(x=>String(x.id)===String(id));if(!r)return;
 let note='';if(decision==='rejected'){note=prompt(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('سبب عدم الموافقة / ملاحظة المدير:'))??(window.MoshLanguage.uiCaption('سبب عدم الموافقة / ملاحظة المدير:',"Reason for disapproval/observation by the Director:")))):(window.MoshLanguage?.english('سبب عدم الموافقة / ملاحظة المدير:') ?? 'سبب عدم الموافقة / ملاحظة المدير:'))),'')||'';if(!clean(note))return;}
 else note=prompt(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('ملاحظة المدير (اختياري):'))??(window.MoshLanguage.uiCaption('ملاحظة المدير (اختياري):',"Manager note (optional):")))):(window.MoshLanguage?.english('ملاحظة المدير (اختياري):') ?? 'ملاحظة المدير (اختياري):'))),'')||'';
 if(requestStage(r)==='المدير المباشر'&&await directManagerDecision(id,decision,note)){refreshOpenManagerModal();try{if(document.getElementById('hrApp')?.classList.contains('active'))openHRPro('requests')}catch(e){}}
 else if(requestStage(r)!=='المدير المباشر')hrProOpenRequestDetails(id);
}
function refreshOpenManagerModal(){const key=document.getElementById('mgr28Modal')?.dataset.department;if(key)renderQueue(key);}

window.MoshManagerApprovals28={taskManagerItems,taskReviewActions,open,close,quick,refresh:refreshBadges,openTasks:openTaskQueue,reviewTask,choosePublishing,intentStatus,approvalCaption,countFor,version:'28.0'};
document.addEventListener('mosh:page-mounted',installTabs);
document.addEventListener('mosh:refreshed',refreshBadges);
['mosh:logout-complete','mosh:session-expired'].forEach(event=>document.addEventListener(event,close));
function init(){installTabs();try{hrProUpdateEmployeeServiceStatus()}catch(e){};setTimeout(installTabs,400);setTimeout(installTabs,1500);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
setInterval(refreshBadges,5000);
new MutationObserver(()=>{clearTimeout(window.__mgr28t);window.__mgr28t=setTimeout(installTabs,80)}).observe(document.documentElement,{childList:true,subtree:true});
})();
