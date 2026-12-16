(function(){
'use strict';
if(window.MoshSharedDistribution32)return;
var VERSION='32.0';
var BASE_GET_SUBTASKS=window.getSubTasks;
var BASE_WORKFLOW_LABEL=window.workflowEmployeeLabel;
var BASE_WORKFLOW_CLASS=window.workflowStatusClass;
var BASE_TASK_WORKFLOW_PANEL=window.taskWorkflowPanelHtml;
var BASE_TASK_MANAGER_CONTROLS=window.taskManagerControlsHtml;
var BASE_MANAGER_FINISH_SUB=window.managerFinishPackageSubTask;
var BASE_MANAGER_TRANSFER=window.managerTransferTask;
var BASE_RENDER_BOARD=window.renderProductiveDistributionBoard;
var BASE_OPEN_TASK_DETAILS=window.openTaskDetails;
var BASE_SAVE_TASK_CHANGES=window.saveTaskChanges;
var BASE_DELETE_MAIN=window.deleteMainTask;

function arr(v){return Array.isArray(v)?v:[]}
function clean(v){return String(v==null?'':v).trim()}
function esc2(v){return clean(v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
const L=(value,english)=>window.MoshLanguage?.markup(value,english)??esc2(value);
const englishLabel=value=>window.MoshLanguage?.translation(value)??value;
const setL=(node,value,english)=>{if(window.MoshLanguage)window.MoshLanguage.setText(node,value,english);else node.textContent=value;};
const setAttrL=(node,name,value,english)=>{if(window.MoshLanguage)window.MoshLanguage.setAttribute(node,name,value,english);else node.setAttribute(name,value);};
function nowText(){try{return activityTimestamp()}catch(e){return new Date().toISOString()}}
function currentName(){try{return clean(currentUserDisplayName())}catch(e){return 'النظام'}}
function list(){try{return arr(state&&state.salesTasks)}catch(e){return []}}
function task(id){return list().find(function(t){return String(t.id)===String(id)})||null}
function isRoot(t){return !!(t&&t.sharedDistributionRoot)}
function isShared(t){return !!(t&&t.sharedDistributionChild)}
function nodeType(t){return clean(t&&t.sharedNodeType)}
function rootIdOf(t){if(!t)return '';if(isRoot(t))return String(t.id);if(t.sharedRootTaskId)return String(t.sharedRootTaskId);var p=task(t.parentTaskId);if(p&&p.sharedRootTaskId)return String(p.sharedRootTaskId);if(p&&isRoot(p))return String(p.id);return ''}
function rootOf(t){var id=rootIdOf(t);return id?task(id):null}
function deptOfUnit(u){return clean(u&&u.sharedDepartment)||clean(u&&u.department)}
function deptUnits(rootId){return list().filter(function(x){return isShared(x)&&nodeType(x)==='department'&&String(x.parentTaskId)===String(rootId)})}
function members(unitId){return list().filter(function(x){return isShared(x)&&nodeType(x)==='member'&&String(x.parentTaskId)===String(unitId)})}
function isDone(t){return !!t&&['completed','awaiting_invoice','invoiced','archived_invoiced','archived_no_invoice'].includes(t.status)}
function allDepartments(){
 let departments;
 try{departments=arr(salesTaskDepartments).slice()}
 catch(e){departments=['التصميم','التصوير','المونتاج','التسويق','السوشال ميديا','المشتريات','الترويج','اللوجستيات','المبيعات','الموارد البشرية','الإدارة','المحاسبة']}
 return allowedTaskCreationDepartments(departments);
}
function assertTaskCreationDepartments(departments){
 if(departments.some(department=>!taskCreationDepartmentAllowed(department)))throw new Error('لا تملك صلاحية إنشاء مهمة لهذا القسم.');
}
function displayDepartment(dep){try{return departmentDisplayName(dep)}catch(e){return dep?'قسم '+dep:'-'}}
function staffFor(dep){var out=[];try{var m=getDepartmentManager(dep);if(m&&m.active!==false&&isStaffAssignable(m))out.push(m)}catch(e){}
 try{arr(getDepartmentStaff(dep)).forEach(function(p){if(p&&p.active!==false&&isStaffAssignable(p)&&!out.some(function(x){return String(x.id)===String(p.id)}))out.push(p)})}catch(e){}
 return out;
}
function saveSafe(){try{save();return true}catch(e){console.error('MOSH v32 save failed',e);alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('تعذر حفظ التوزيع.'))??(window.MoshLanguage.uiCaption('تعذر حفظ التوزيع.',"No distributing.")))):(window.MoshLanguage?.english('تعذر حفظ التوزيع.') ?? 'تعذر حفظ التوزيع.'))));return false}}
function pushUndo(){try{pushAppUndo()}catch(e){}}

// Shared-distribution children are NOT package services. Keep the existing package system untouched.
if(typeof BASE_GET_SUBTASKS==='function'){
 window.getSubTasks=function(parentId){return BASE_GET_SUBTASKS(parentId).filter(function(t){return !t.sharedDistributionChild})};
}

function createChild(id,parent,dep,type,assignee,extra){
 var r=rootOf(parent)||parent;
 var obj={
  ...taskIdentity(id),parentTaskId:parent.id,parentTaskNo:parent.taskNo||parent.number||'',parentTaskTitle:parent.title||'',
  salesOrderId:r.salesOrderId||null,salesOrderNo:r.salesOrderNo||'',origin:r.origin||(r.salesOrderId?'أمر مبيعات':'مهمة مباشرة'),createdBy:currentName(),
  customer:r.customer||'',customerId:r.customerId||'',title:r.title||'مهمة مشتركة',description:r.description||'',department:dep,assignee:clean(assignee),
  assigneeId:assignee?String(staffFor(dep).find(p=>clean(p.name)===clean(assignee))?.id||''):'',
  assignmentMode:assignee?'manager_assigned':'manager',employeeState:'new',reviewManager:'',returnedForRevision:false,dueDate:r.dueDate||'',notes:r.notes||'',
  status:'in_progress',createdAt:nowText(),history:[],sharedDistributionChild:true,sharedNodeType:type,sharedRootTaskId:r.id,sharedDepartment:dep,sharedVersion:VERSION
 };
 if(assignee){try{obj.reviewManager=getDirectManagerName(assignee,dep)||''}catch(e){}}
 if(extra)Object.keys(extra).forEach(function(k){obj[k]=extra[k]});
 obj.history.push({text:type==='department'?'تم إنشاء جزء تنفيذ للقسم ضمن مهمة مشتركة.':'تم تكليف الموظف ضمن فريق مهمة مشتركة.',time:obj.createdAt,by:currentName()});
 state.salesTasks.push(obj);return obj;
}
function makeRoot(t,mode,leadDep){
 if(isRoot(t))return t;
 var dep=clean(t.department);
 t.sharedDistributionRoot=true;t.sharedDistributionMode=mode;t.sharedDistributionVersion=VERSION;t.sharedOriginalDepartment=dep;t.sharedLeadDepartment=leadDep||dep;t.sharedCreatedAt=nowText();t.sharedCreatedBy=currentName();t.sharedReady=false;
 t.sharedPreviousDepartment=dep;t.department='المهمات';t.assignee='';t.assigneeId='';t.assignmentMode='shared';t.employeeState='new';t.reviewManager='';t.returnedForRevision=false;
 t.history=arr(t.history);t.history.push({text:mode==='departments'?'تم تحويل المهمة إلى مهمة مشتركة بين عدة أقسام.':'تم تحويل المهمة إلى مهمة مشتركة بين عدة موظفين.',time:nowText(),by:currentName()});
 return t;
}
function createDepartmentUnit(id,root,dep){
 return createChild(id,root,dep,'department','',{sharedTeamContainer:false,sharedDepartment:dep});
}
async function addDepartments(root,deps){
 const existing = deptUnits(root.id).map(deptOfUnit);
 const additions = deps.filter(department => !existing.includes(department));
 if (!additions.length) return false;
 assertTaskCreationDepartments(additions);
 const firstId = await MoshApi.reserveTaskIds(additions.length);
 if (task(root.id) !== root) throw new Error('تغيّرت المهمة أثناء تخصيص الأرقام. أعد فتحها.');
 pushUndo();
 additions.forEach((department,index) => createDepartmentUnit(firstId + index, root, department));
 root.sharedReady = false;
 root.history = arr(root.history);
 root.history.push({text:'تمت إضافة ' + additions.map(displayDepartment).join('، ') + ' إلى المهمة المشتركة.',time:nowText(),by:currentName()});
 syncStatuses(false);
 await save();
 refreshBoards();
 return true;
}
function syncStatuses(doSave){
 var changed=false;
 list().filter(function(x){return isShared(x)&&nodeType(x)==='department'&&x.sharedTeamContainer}).forEach(function(unit){
  if(!MoshApi.hasTaskFamily(unit.id))return;
  var ms=members(unit.id);var done=ms.length>0&&ms.every(isDone);
  if(done&&!isDone(unit)){unit.status='completed';unit.employeeState='finished';unit.completedAt=unit.completedAt||nowText();unit.completedBy=unit.completedBy||'النظام';changed=true}
  if(!done&&isDone(unit)){unit.status='shared_container';unit.employeeState='new';delete unit.completedAt;delete unit.completedBy;changed=true}
 });
 list().filter(isRoot).forEach(function(root){if(!MoshApi.hasTaskFamily(root.id))return;var us=deptUnits(root.id);var ready=us.length>0&&us.every(isDone);if(!!root.sharedReady!==ready){root.sharedReady=ready;root.sharedReadyAt=ready?nowText():'';changed=true}});
 if(changed&&doSave!==false)saveSafe();return changed;
}

function unitStatus(u){
 if(u.sharedTeamContainer){var ms=members(u.id),d=ms.filter(isDone).length;return {label:d+'/'+ms.length+' أفراد منتهين',tone:d===ms.length&&ms.length?'done':d?'work':'wait',done:d,total:ms.length}}
 if(isDone(u))return {label:'مكتمل',tone:'done',done:1,total:1};
 if(!clean(u.assignee))return {label:'بانتظار توزيع مدير القسم',tone:'wait',done:0,total:1};
 var label='قيد التنفيذ';try{label=BASE_WORKFLOW_LABEL?BASE_WORKFLOW_LABEL(u):workflowEmployeeLabel(u)}catch(e){}
 return {label:label,tone:u.employeeState==='submitted'?'review':'work',done:0,total:1};
}
function activePart(t){return !t.deletedAt && !['cancelled','canceled'].includes(t.status)}
function approvedPart(t){return isDone(t) && t.employeeState!=='submitted' && !t.returnedForRevision}
function rootProgress(root){
 const units=deptUnits(root.id);
 const active=root.customerPackageId?units.filter(activePart):units;
 const done=active.filter(unit=>{
  if(!root.customerPackageId)return isDone(unit);
  if(!unit.sharedTeamContainer)return approvedPart(unit);
  // The assigning manager may have approved all members without access to update the container.
  const team=members(unit.id).filter(activePart);
  return team.length>0 && team.every(approvedPart);
 }).length;
 return {total:active.length,done,ready:active.length>0 && done===active.length};
}
function canApproveLinkedRoot(t,progress){
 return !!(t.customerPackageId && isRoot(t) && t.status==='in_progress' && t.employeeState==='new'
  && t.department==='المهمات' && window.MoshAuth37?.canModule?.('tasks','approve')
  && (progress||rootProgress(t)).ready && approvalSubTasks(t).every(approvedPart));
}

function sharedPanelHtml(t,containerId){
 if(isRoot(t)){
  var us=deptUnits(t.id),pr=rootProgress(t);var available=allDepartments().filter(function(d){return !us.some(function(u){return deptOfUnit(u)===d})});
  return '<div class="sd32-root-panel">'+
   '<div class="sd32-root-head"><div><span class="sd32-kicker"><span data-mosh-language-label="Shared Task"><span data-mosh-arabic-source>مهمة مشتركة</span></span></span><h3><span data-mosh-language-label="Department and Team Assignments"><span data-mosh-arabic-source>توزيع الأقسام والفريق</span></span></h3><p><span data-mosh-language-label="Each department manages its own staff for this shared task."><span data-mosh-arabic-source>المهمة الرئيسية واحدة، وكل قسم يدير موظفيه بشكل مستقل.</span></span></p></div><div class="sd32-root-actions">'+
   (available.length?'<button type="button" class="btn primary" onclick="MoshSharedDistribution32.openAddDepartments(\''+esc2(t.id)+'\')">'+L('+ إضافة قسم')+'</button>':'')+
   (canApproveLinkedRoot(t,pr)?'<button type="button" class="btn primary" onclick="finishAllTask('+MoshTaskUI.arg(t.id)+')">'+L('اعتماد المهمة وإرسالها للمحاسبة','Approve task and send to accounting')+'</button>':'')+
   '</div></div>'+
   '<div class="sd32-summary"><span><span data-mosh-language-label="Sections"><span data-mosh-arabic-source>الأقسام</span></span> <b>'+us.length+'</b></span><span><span data-mosh-language-label="Completed"><span data-mosh-arabic-source>المكتمل</span></span> <b>'+pr.done+' / '+pr.total+'</b></span><span class="'+(pr.ready?'ready':'')+'">'+L(pr.ready?'جاهزة للاعتماد النهائي':'قيد التنفيذ')+'</span></div>'+
   '<div class="sd32-groups">'+us.map(function(u){var st=unitStatus(u),dep=deptOfUnit(u),ms=u.sharedTeamContainer?members(u.id):[];return '<div class="sd32-group '+st.tone+'"><div class="sd32-group-top"><div><b>'+L(displayDepartment(dep))+'</b><small>'+L(dep===t.sharedLeadDepartment?'القسم المسؤول الرئيسي':'قسم مشارك')+'</small></div><span>'+L(st.label)+'</span></div>'+
     (u.sharedTeamContainer?'<div class="sd32-members">'+ms.map(function(m){return '<span class="'+(isDone(m)?'done':'')+'">'+(m.sharedLead?'★ ':'')+(m.assignee?esc2(m.assignee):L('غير محدد'))+' · '+L(isDone(m)?'منتهٍ':(m.employeeState==='submitted'?'بانتظار المراجعة':'قيد التنفيذ'))+'</span>'}).join('')+'</div>':'<div class="sd32-unit-meta">'+(u.assignee?L('المسؤول:','Assignee:')+' <b>'+esc2(u.assignee)+'</b>':L('سيظهر عند مدير القسم ليختار موظفاً واحداً أو أكثر من موظف'))+'</div>')+
    '</div>'}).join('')+'</div>'+
   '<div class="sd32-note"><span data-mosh-language-label="Use Add Department after work has started. The new department gets its own part to assign without changing existing assignments."><span data-mosh-arabic-source>إذا احتجت قسم جديد بعد بدء التنفيذ، استخدم «+ إضافة قسم». ينضاف كجزء جديد بانتظار مديره، وما بيتغير أي توزيع سابق.</span></span></div></div>';
 }
 if(isShared(t)){
  var r=rootOf(t);if(!r)return '';
  var dep=clean(t.sharedDepartment)||clean(t.department);return '<div class="sd32-child-context"><div><span><span data-mosh-language-label="Part of a Shared Task"><span data-mosh-arabic-source>جزء من مهمة مشتركة</span></span></span><b class="mt54-task-name">'+esc2(MoshTaskUI.title(r))+'</b><small>'+L(displayDepartment(dep))+(nodeType(t)==='member'?' · '+L('عضو ضمن فريق','Team Member'):'')+'</small></div><button type="button" class="btn" onclick="MoshSharedDistribution32.openRoot(\''+esc2(r.id)+'\')"><span data-mosh-language-label="Open Parent Task"><span data-mosh-arabic-source>فتح المهمة الرئيسية</span></span></button></div>';
 }
 return '';
}

if(typeof BASE_TASK_WORKFLOW_PANEL==='function'){
 window.taskWorkflowPanelHtml=function(t,containerId){return sharedPanelHtml(t,containerId)+BASE_TASK_WORKFLOW_PANEL(t,containerId)};
}
if(typeof BASE_WORKFLOW_LABEL==='function'){
 window.workflowEmployeeLabel=function(t){if(isRoot(t))return t.sharedReady?'مهمة مشتركة — جاهزة للاعتماد':'مهمة مشتركة — قيد التنفيذ';if(isShared(t)&&t.sharedTeamContainer)return unitStatus(t).label;return BASE_WORKFLOW_LABEL(t)};
}
if(typeof BASE_WORKFLOW_CLASS==='function'){
 window.workflowStatusClass=function(t){if(isRoot(t))return t.sharedReady?'review':'working';return BASE_WORKFLOW_CLASS(t)};
}
if(typeof BASE_MANAGER_TRANSFER==='function'){
 window.managerTransferTask=function(id,containerId,department){var t=task(id);if(isShared(t)){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('هذا جزء من مهمة مشتركة. لإضافة قسم جديد افتح المهمة الرئيسية واستخدم «+ إضافة قسم».'))??(window.MoshLanguage.uiCaption('هذا جزء من مهمة مشتركة. لإضافة قسم جديد افتح المهمة الرئيسية واستخدم «+ إضافة قسم».',"This is part of a joint task to add a new section, open the main task and use &quot; + add a section &quot; .")))):(window.MoshLanguage?.english('هذا جزء من مهمة مشتركة. لإضافة قسم جديد افتح المهمة الرئيسية واستخدم «+ إضافة قسم».') ?? 'هذا جزء من مهمة مشتركة. لإضافة قسم جديد افتح المهمة الرئيسية واستخدم «+ إضافة قسم».'))));return false}return BASE_MANAGER_TRANSFER.apply(this,arguments)};
}
if(typeof BASE_MANAGER_FINISH_SUB==='function'){
 window.managerFinishPackageSubTask=async function(id,parentId,containerId,department){var shared=isShared(task(id));var result=await BASE_MANAGER_FINISH_SUB.apply(this,arguments);if(result&&shared){syncStatuses(true);refreshBoards()}return result};
}
if(typeof BASE_TASK_MANAGER_CONTROLS==='function'){
 window.taskManagerControlsHtml=function(t,containerId){var h=BASE_TASK_MANAGER_CONTROLS(t,containerId);if(!isShared(t))return h;
  h=h.replace('اعتماد وإنهاء الخدمة الفرعية','اعتماد وإنهاء الدور');
  h=h.replace(/<div class="task-manager-field">\s*<label>القسم التالي<\/label>[\s\S]*?<\/div>\s*<button type="button" class="btn" onclick="managerTransferTask\([\s\S]*?<\/button>/,'<span class="workflow-status review"><span data-mosh-language-label="This part is linked to the joint mission, adding a new section of the main task."><span data-mosh-arabic-source>هذا الجزء مرتبط بالمهمة المشتركة. إضافة قسم جديد تتم من المهمة الرئيسية.</span></span></span>');
  return h;
 };
}

function ensureModal(){
 if(document.getElementById('sd32Modal'))return;
 var m=document.createElement('div');m.id='sd32Modal';m.className='sd32-modal';m.innerHTML='<div class="sd32-dialog" dir="rtl"><div class="sd32-dialog-head"><div><span id="sd32ModalKicker"><span data-mosh-language-label="Distribution"><span data-mosh-arabic-source>التوزيع</span></span></span><h3 id="sd32ModalTitle"><span data-mosh-language-label="Assignment"><span data-mosh-arabic-source>توزيع المهمة</span></span></h3></div><button type="button" class="sd32-x" onclick="MoshSharedDistribution32.closeModal()">×</button></div><div id="sd32ModalBody" class="sd32-dialog-body"></div><div class="sd32-dialog-actions"><button type="button" class="btn" onclick="MoshSharedDistribution32.closeModal()"><span data-mosh-language-label="Cancel"><span data-mosh-arabic-source>إلغاء</span></span></button><button type="button" class="btn primary" id="sd32SaveBtn"><span data-mosh-language-label="Save Assignment"><span data-mosh-arabic-source>حفظ التوزيع</span></span></button></div></div>';
 document.body.appendChild(m);m.addEventListener('click',function(e){if(e.target===m)closeModal()});
}
var modalState=null;
function closeModal(){var m=document.getElementById('sd32Modal');if(m)m.classList.remove('show');modalState=null}
function teamCard(p){var n=clean(p.name);return '<label class="sd32-choice"><input type="checkbox" data-sd32-person="'+esc2(p.id)+'"><span><b>'+esc2(n)+'</b><small>'+L(p.department||'')+'</small></span><label class="sd32-lead"><input type="radio" name="sd32Lead" value="'+esc2(p.id)+'" disabled>' +L('مسؤول رئيسي')+'</label></label>'}
function canUseBoardDistribution(t,mode){
 const key=t&&Object.keys(PRODUCTIVE_DEPARTMENTS).find(app=>PRODUCTIVE_DEPARTMENTS[app].department===t.department);
 return !!key&&canShareDepartmentTask(t,key)&&(mode==='team'||(!isShared(t)&&!productiveTaskHasAssignment(t)));
}
function usesCreativeBoardRoster(department){
 return typeof creativeAssignmentDepartments!=='undefined'&&creativeAssignmentDepartments.includes(department);
}
function boardTeamStaff(department){
 return usesCreativeBoardRoster(department)
  ?creativeAssignmentRoster(department).map(({profile,department})=>({...profile,department}))
  :staffFor(department);
}
function installBoardTeamControls(body,searchable){
 const choices=body.querySelector('.sd32-choices');
 const bulk=document.createElement('label');
 bulk.className='sd32-choice';
 bulk.style.marginBlock='8px';
 bulk.innerHTML='<input type="checkbox" data-sd32-select-all><span><b>'+L('تحديد الكل','Select all')+'</b></span>';
 choices.before(bulk);

 const selectAll=bulk.querySelector('input');
 const rows=[...choices.children].map(card=>({
  card,member:card.querySelector('[data-sd32-person]'),lead:card.querySelector('input[type=radio]')
 }));
 const visibleRows=()=>rows.filter(({card,member})=>card.style.display!=='none'&&!member.disabled);
 function syncSelectAll(){
  const visible=visibleRows();
  const selected=visible.filter(({member})=>member.checked).length;
  selectAll.disabled=visible.length===0;
  selectAll.checked=selected>0&&selected===visible.length;
  selectAll.indeterminate=selected>0&&selected<visible.length;
 }
 function syncLead({member,lead}){
  lead.disabled=!member.checked;
  if(!member.checked)lead.checked=false;
 }
 rows.forEach(row=>row.member.addEventListener('change',()=>{
  syncLead(row);
  syncSelectAll();
 }));
 selectAll.addEventListener('change',()=>{
  for(const row of visibleRows()){
   row.member.checked=selectAll.checked;
   syncLead(row);
  }
  syncSelectAll();
 });
 syncSelectAll();
 if(!searchable)return null;

 const search=document.createElement('input');
 search.type='search';
 search.className='app-list-search';
 search.dataset.sd32TeamSearch='';
 setAttrL(search,'placeholder','بحث باسم الموظف','Search by employee name');
 setAttrL(search,'aria-label','بحث باسم الموظف','Search by employee name');
 const empty=document.createElement('p');
 empty.className='sd32-help';
 empty.setAttribute('role','status');
 empty.hidden=true;
 setL(empty,'ما في موظفين مطابقين للبحث.','No employees match your search.');
 bulk.before(search);
 choices.after(empty);
 const normalize=value=>value.normalize('NFKD').replace(/[\p{M}\u0640]/gu,'')
  .replace(/[ىی]/g,'ي').replace(/ة/g,'ه').toLocaleLowerCase().trim();
 const cards=rows.map(({card})=>({
  card,text:normalize(card.querySelector('b').textContent+' '+card.querySelector('small').textContent)
 }));
 search.addEventListener('input',()=>{
  const terms=normalize(search.value).split(/\s+/).filter(Boolean);
  let matches=0;
  for(const {card,text} of cards){
   const visible=terms.every(term=>text.includes(term));
   card.style.display=visible?'':'none';
   if(visible)matches++;
  }
  empty.hidden=matches!==0;
  setL(bulk.querySelector('b'),terms.length?'تحديد كل نتائج البحث':'تحديد الكل',terms.length?'Select all search results':'Select all');
  syncSelectAll();
 });
 return search;
}
function openTeamModal(id){
 var t=task(id);if(!canUseBoardDistribution(t,'team'))return;var dep=isShared(t)?deptOfUnit(t):clean(t.department);
 if(!taskCreationDepartmentAllowed(dep)){MoshApi.showError(new Error('لا تملك صلاحية إنشاء مهمة لهذا القسم.'));return;}
 var people=boardTeamStaff(dep);if(people.length<2){alert(window.MoshLanguage?.uiPlain(window.MoshLanguage.uiCaption('يلزم موظفان متاحان على الأقل لتوزيع المهمة على فريق.','At least two employees must be available to assign a team.'))??'يلزم موظفان متاحان على الأقل لتوزيع المهمة على فريق.');return}
 ensureModal();modalState={type:'team',taskId:String(id),department:dep};setL(document.getElementById('sd32ModalKicker'),displayDepartment(dep));window.MoshLanguage ? window.MoshLanguage.setText(document.getElementById('sd32ModalTitle'),'توزيع على أكثر من موظف') : (document.getElementById('sd32ModalTitle').textContent='توزيع على أكثر من موظف');
 document.getElementById('sd32ModalBody').innerHTML='<p class="sd32-help"><span data-mosh-language-label="Choose two or more employees and designate one as the lead assignee. Each employee will see their role in the shared task."><span data-mosh-arabic-source>اختر موظفين أو أكثر، وحدد واحداً منهم كمسؤول رئيسي. كل موظف سيظهر عنده دوره بشكل مستقل ضمن نفس المهمة.</span></span></p><div class="sd32-choices">'+people.map(teamCard).join('')+'</div>';
 const search=installBoardTeamControls(document.getElementById('sd32ModalBody'),usesCreativeBoardRoster(dep));
 document.getElementById('sd32SaveBtn').onclick=saveTeamModal;document.getElementById('sd32Modal').classList.add('show');
 search?.focus();
}
async function saveTeamModal(){
 if(!modalState||modalState.type!=='team')return;var t=task(modalState.taskId);if(!t)return;var checks=Array.from(document.querySelectorAll('#sd32ModalBody [data-sd32-person]:checked'));var names=checks.map(function(x){return x.getAttribute('data-sd32-person')});if(names.length<2){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('اختر موظفين اثنين على الأقل.'))??(window.MoshLanguage.uiCaption('اختر موظفين اثنين على الأقل.',"Choose at least two employees.")))):(window.MoshLanguage?.english('اختر موظفين اثنين على الأقل.') ?? 'اختر موظفين اثنين على الأقل.'))));return}
 var lead=document.querySelector('#sd32ModalBody input[name=sd32Lead]:checked');
 await distributeFromBoard(t,'team',names,lead?.value||names[0]);
}
function deptChoice(dep,selected,withLead){return '<label class="sd32-choice dep"><input type="checkbox" data-sd32-dep="'+esc2(dep)+'" '+(selected?'checked':'')+'><span><b>'+L(displayDepartment(dep))+'</b><small><span data-mosh-language-label="The department manager assigns this part of the task"><span data-mosh-arabic-source>يوصل الجزء لمدير القسم للتوزيع</span></span></small></span>'+(withLead?'<label class="sd32-lead"><input type="radio" name="sd32LeadDep" value="'+esc2(dep)+'" '+(selected?'':'disabled')+'>' +L('القسم الرئيسي')+'</label>':'')+'</label>'}
function openDepartmentsModal(id,mode){
 var t=task(id);if(!t)return;var add=mode==='add';var root=add?(isRoot(t)?t:rootOf(t)):null;if(add&&!root)return;var existing=add?deptUnits(root.id).map(deptOfUnit):[];var deps=allDepartments().filter(function(d){return !existing.includes(d)});
 if(!deps.length){
  const message='لا توجد أقسام أخرى متاحة للتوزيع.';
  const language=window.MoshLanguage;
  alert(language?language.uiPlain(language.uiCaption(message,'There are no other departments available for assignment.')):message);
  return;
 }
 var current=clean((root||t).sharedOriginalDepartment||t.department);ensureModal();modalState={type:add?'addDepartments':'departments',taskId:String((root||t).id)};setL(document.getElementById('sd32ModalKicker'),add?'توسيع التوزيع':'مهمة مشتركة');setL(document.getElementById('sd32ModalTitle'),add?'إضافة قسم للمهمة':'توزيع على أكثر من قسم');
 document.getElementById('sd32ModalBody').innerHTML='<p class="sd32-help">'+L(add?'القسم الجديد ينضاف بانتظار مديره، والتوزيع الموجود حالياً يبقى كما هو بدون أي تغيير.':'اختر قسمين أو أكثر. كل قسم سيستلم جزءاً من نفس المهمة، ومدير كل قسم يقرر موظفاً واحداً أو فريقاً.')+'</p><div class="sd32-choices">'+deps.map(function(d){return deptChoice(d,!add&&d===current,!add)}).join('')+'</div>';
 if(!add){var body=document.getElementById('sd32ModalBody');body.querySelectorAll('[data-sd32-dep]').forEach(function(ch){ch.addEventListener('change',function(){var radio=ch.closest('.sd32-choice').querySelector('input[type=radio]');radio.disabled=!ch.checked;if(!ch.checked&&radio.checked)radio.checked=false})});var cr=body.querySelector('input[name=sd32LeadDep][value="'+CSS.escape(current)+'"]');if(cr&&!cr.disabled)cr.checked=true}
 document.getElementById('sd32SaveBtn').onclick=saveDepartmentsModal;document.getElementById('sd32Modal').classList.add('show');
}
async function saveDepartmentsModal(){
 if(!modalState)return;var selected=Array.from(document.querySelectorAll('#sd32ModalBody [data-sd32-dep]:checked')).map(function(x){return x.getAttribute('data-sd32-dep')});
 if(modalState.type==='departments'){
  if(selected.length<2){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('اختر قسمين على الأقل.'))??(window.MoshLanguage.uiCaption('اختر قسمين على الأقل.',"Choose at least two departments.")))):(window.MoshLanguage?.english('اختر قسمين على الأقل.') ?? 'اختر قسمين على الأقل.'))));return}var t=task(modalState.taskId);if(!t)return;var lead=document.querySelector('#sd32ModalBody input[name=sd32LeadDep]:checked');await distributeFromBoard(t,'departments',selected,lead?.value||selected[0]);return;
 }
 if(modalState.type==='addDepartments'){
  if(!selected.length){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('اختر قسماً واحداً على الأقل.'))??(window.MoshLanguage.uiCaption('اختر قسماً واحداً على الأقل.',"Choose at least one department.")))):(window.MoshLanguage?.english('اختر قسماً واحداً على الأقل.') ?? 'اختر قسماً واحداً على الأقل.'))));return}
  const root=task(modalState.taskId), button=document.getElementById('sd32SaveBtn');
  if(!root||button.disabled)return;
  button.disabled=true;
  try{
   if(await addDepartments(root,selected)){closeModal();await openRoot(root.id);}
  }catch(error){MoshApi.showError(error);}
  finally{button.disabled=false;}
 }
}
function openRoot(id){return openAppWith('tasks',function(){return openTaskDetailsFromAll(id);});}


// Protect the shared root from accidental department reassignment and delete the whole shared tree safely.
if(typeof BASE_OPEN_TASK_DETAILS==='function'){
 window.openTaskDetails=function(id){var r=BASE_OPEN_TASK_DETAILS.apply(this,arguments);var t=task(id);if(isRoot(t)){setTimeout(function(){var d=document.getElementById('taskEditDepartment_'+id),a=document.getElementById('taskEditAssignee_'+id);if(d){d.value='المهمات';d.disabled=true;setAttrL(d,'title','القسم يتحدد من أجزاء المهمة المشتركة');}if(a){a.value='موزعة مشتركة';a.readOnly=true;}},0)}return r};
}
if(typeof BASE_SAVE_TASK_CHANGES==='function'){
 window.saveTaskChanges=function(id){var t=task(id),dep=isRoot(t)?'المهمات':'';var r=BASE_SAVE_TASK_CHANGES.apply(this,arguments);if(t&&isRoot(t)&&t.department!==dep){t.department=dep;t.assignee='';saveSafe()}return r};
}
function sharedDescendantIds(rootId){var ids=new Set([String(rootId)]),changed=true;while(changed){changed=false;list().forEach(function(x){if(x.parentTaskId!=null&&ids.has(String(x.parentTaskId))&&!ids.has(String(x.id))){ids.add(String(x.id));changed=true}})}return ids}
if(typeof BASE_DELETE_MAIN==='function'){
 window.deleteMainTask=function(id){var t=task(id);if(!isRoot(t))return BASE_DELETE_MAIN.apply(this,arguments);if(!confirm(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('حذف المهمة المشتركة سيحذف كل أجزاء الأقسام وأدوار الموظفين التابعة لها. هل تريد المتابعة؟'))??(window.MoshLanguage.uiCaption('حذف المهمة المشتركة سيحذف كل أجزاء الأقسام وأدوار الموظفين التابعة لها. هل تريد المتابعة؟',"Delete the joint task will delete all sections and their staff roles.")))):(window.MoshLanguage?.english('حذف المهمة المشتركة سيحذف كل أجزاء الأقسام وأدوار الموظفين التابعة لها. هل تريد المتابعة؟') ?? 'حذف المهمة المشتركة سيحذف كل أجزاء الأقسام وأدوار الموظفين التابعة لها. هل تريد المتابعة؟')))))return;pushUndo();var ids=sharedDescendantIds(id);for(var i=state.salesTasks.length-1;i>=0;i--){if(ids.has(String(state.salesTasks[i].id)))state.salesTasks.splice(i,1)}saveSafe();try{renderAllTasks()}catch(e){} };
}

function enhanceBoard(){
 document.querySelectorAll('.db9').forEach(function(board){
  board.querySelectorAll('.db9-table tbody tr').forEach(function(row){
   var taskBtn=row.querySelector('button[data-action="task"][data-value]');if(!taskBtn)return;var t=task(taskBtn.dataset.value);if(!t)return;
   if(isRoot(t)){
    var cells=row.children;if(cells.length>=5){var assigneeCell=cells.length===6?cells[2]:cells[1],statusCell=cells.length===6?cells[3]:cells[2];if(assigneeCell)assigneeCell.innerHTML='<span class="sd32-inline"><span data-mosh-language-label="Several sections/groups"><span data-mosh-arabic-source>عدة أقسام / فريق</span></span></span>';if(statusCell)statusCell.innerHTML='<span class="db9-tag gold">'+esc2(t.sharedReady?'جاهزة للاعتماد':'مهمة مشتركة')+'</span>'}return;
   }
   var assign=row.querySelector('.db9-assign');if(!assign||assign.dataset.sd32Ready==='1'||!canUseBoardDistribution(t,'team'))return;
   var oldSelect=assign.querySelector('select'),oldButton=assign.querySelector('button[data-action="assign"]');if(!oldSelect||!oldButton)return;
   var canSplitDepartments=canUseBoardDistribution(t,'departments');
   var bar=document.createElement('div');bar.className='sd32-modebar';bar.innerHTML='<button type="button" class="active" data-sd32-mode="single"><span data-mosh-language-label="One Employee"><span data-mosh-arabic-source>موظف واحد</span></span></button><button type="button" data-sd32-mode="team"><span data-mosh-language-label="Multiple Employees"><span data-mosh-arabic-source>أكثر من موظف</span></span></button>'+(canSplitDepartments?'<button type="button" data-sd32-mode="departments"><span data-mosh-language-label="Multiple Departments"><span data-mosh-arabic-source>أكثر من قسم</span></span></button>':'');
   var picker=oldSelect.closest('.mosh-dropdown-search-field')||oldSelect;var single=document.createElement('div');single.className='sd32-single';picker.parentNode.insertBefore(single,picker);single.appendChild(picker);single.appendChild(oldButton);assign.insertBefore(bar,single);
   var hint=document.createElement('small');hint.className='sd32-hint';setL(hint,canSplitDepartments?'حدد طريقة التوزيع أولاً.':'اختر منفذاً واحداً أو فريقاً لهذا القسم.');assign.appendChild(hint);
   bar.addEventListener('click',function(e){var b=e.target.closest('[data-sd32-mode]');if(!b)return;bar.querySelectorAll('button').forEach(function(x){x.classList.toggle('active',x===b)});var mode=b.dataset.sd32Mode;if(mode==='single'){single.style.display='grid';window.MoshLanguage ? window.MoshLanguage.setText(hint,'اختر الموظف ثم اضغط توزيع.') : (hint.textContent='اختر الموظف ثم اضغط توزيع.');return}single.style.display='none';if(mode==='team'){window.MoshLanguage ? window.MoshLanguage.setText(hint,'اختر أعضاء الفريق والمسؤول الرئيسي.') : (hint.textContent='اختر أعضاء الفريق والمسؤول الرئيسي.');openTeamModal(t.id)}else{window.MoshLanguage ? window.MoshLanguage.setText(hint,'اختر الأقسام المشاركة.') : (hint.textContent='اختر الأقسام المشاركة.');openDepartmentsModal(t.id,'create')}});
   assign.dataset.sd32Ready='1';
  });
 });
}
function refreshMarketingTaskList(){
 var cfg=getProductiveConfig('marketing'),view=document.getElementById(cfg.appId),box=document.getElementById(cfg.workspaceId);
 if(view?.classList.contains('active')&&productiveTaskViewModes.marketing==='running'&&box?.querySelector('.design-running-filter')){
  renderProductiveRunningTasks('marketing');
 }
}
function refreshBoards(department,owner){
 syncStatuses(false);
 setTimeout(()=>{
  if(owner&&String(MoshApi.user?.id||'')!==owner)return;
  const key=Object.keys(PRODUCTIVE_DEPARTMENTS).find(app=>PRODUCTIVE_DEPARTMENTS[app].department===department);
  const config=key&&getProductiveConfig(key),view=config&&document.getElementById(config.appId);
  const workspace=config&&document.getElementById(config.workspaceId);
  if(view?.classList.contains('active')&&workspace?.querySelector('.design-running-filter'))renderProductiveRunningTasks(key);
  if(view?.classList.contains('active')&&workspace?.querySelector('.design-distribution-table'))renderProductiveDistributionBoard(key);
  for(const board of document.querySelectorAll('.db9[data-department]'))window.MoshDepartmentDashboard?.refresh(board.dataset.department);
  if(key!=='marketing')refreshMarketingTaskList();
  setTimeout(enhanceBoard,30);
 },20);
}
if(typeof BASE_RENDER_BOARD==='function'){
 window.renderProductiveDistributionBoard=function(k){var r=BASE_RENDER_BOARD.apply(this,arguments);setTimeout(enhanceBoard,10);return r};
}
var obsTimer=0;new MutationObserver(function(){clearTimeout(obsTimer);obsTimer=setTimeout(enhanceBoard,25)}).observe(document.documentElement,{childList:true,subtree:true});
setInterval(function(){if(syncStatuses(true))setTimeout(enhanceBoard,20)},4000);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){ensureModal();syncStatuses(true);setTimeout(enhanceBoard,400)},{once:true});else{ensureModal();syncStatuses(true);setTimeout(enhanceBoard,200)}

let createDraft=null;
function departmentTeamEditor(host,department,previous,index){
 const staff=staffFor(department);
 const summary=document.createElement('summary');
 const name=displayDepartment(department);setL(summary,'اختيار موظفي '+name,'Select Employees · '+englishLabel(name));
 const details=document.createElement('details');
 details.append(summary);
 if(staff.length<2){
  const note=document.createElement('p');
  window.MoshLanguage ? window.MoshLanguage.setText(note,'لا يوجد موظفان نشطان في هذا القسم.') : (note.textContent='لا يوجد موظفان نشطان في هذا القسم.');
  details.append(note);
  host.append(details);
  return ()=>[];
 }
 const rows=staff.map(person=>{
  const id=String(person.id),row=document.createElement('div');
  row.className='sd32-choice';
  const member=document.createElement('input'),lead=document.createElement('input');
  member.type='checkbox';member.checked=previous.includes(id);
  member.setAttribute('aria-label',person.name);
  lead.type='radio';lead.name='createDepartmentLead'+index;
  lead.disabled=!member.checked;lead.checked=previous[0]===id;
  setAttrL(lead,'aria-label','المسؤول الرئيسي: '+person.name,'Lead Assignee: '+person.name);
  const name=document.createElement('label'),leadLabel=document.createElement('label');
  member.id='createDepartmentMember'+index+'_'+details.childElementCount;
  name.htmlFor=member.id;name.textContent=person.name;
  leadLabel.className='sd32-lead';leadLabel.append(lead,window.MoshLanguage?.label('مسؤول رئيسي')??'مسؤول رئيسي');
  member.onchange=()=>{lead.disabled=!member.checked;if(!member.checked)lead.checked=false;};
  row.append(member,name,leadLabel);details.append(row);
  return {id,member,lead};
 });
 details.open=previous.length>0;
 host.append(details);
 return ()=>{
  const selected=rows.filter(row=>row.member.checked),lead=selected.find(row=>row.lead.checked);
  if(!selected.length)return [];
  if(selected.length<2||!lead){
   details.open=true;
   throw new Error('اختر موظفين على الأقل وحدّد مسؤولاً رئيسياً في '+displayDepartment(department)+'.');
  }
  return [lead.id,...selected.filter(row=>row!==lead).map(row=>row.id)];
 };
}

function createDistributionUI(dep,mode){
 const bar=document.getElementById('createDistributionModes'),box=document.getElementById('createDistributionChoices');
 if(!bar||!box)return;
 const chooseAssignees=canChooseTaskAssignees();
 bar.style.gridTemplateColumns=chooseAssignees?'':'repeat(2,minmax(0,1fr))';
 if(createDraft&&(createDraft.dep!==dep||createDraft.mode!==mode
   || (mode==='departments'&&createDraft.ids.some(department=>!taskCreationDepartmentAllowed(department)))))createDraft=null;
  if(createDraft?.mode==='departments'){
  const english=createDraft.labels.map(value=>{const match=value.match(/^(.+?) \(([0-9]+) موظفين\)$/);return match?englishLabel(match[1])+' ('+match[2]+' employees)':englishLabel(value);}).join(', ');
  setL(box,createDraft.labels.join('، '),english);
 }else box.textContent=createDraft?createDraft.labels.join('، '):'';
 for(const button of bar.querySelectorAll('button')){
  const target=button.dataset.mode;
  if(target==='team')button.hidden=!chooseAssignees;
  if(target==='direct')setL(button,chooseAssignees?'موظف واحد':'قسم واحد',chooseAssignees?'One Employee':'One Department');
  button.classList.toggle('active',target===mode);
  button.setAttribute('aria-pressed',String(target===mode));
  button.onclick=()=>{
   if(target==='direct'){document.getElementById('standaloneTaskAssignmentMode').value=target;refreshStandaloneAssignmentUI();return;}
   const team=target==='team';
   if(team&&!chooseAssignees)return;
   if(team&&!taskCreationDepartmentAllowed(dep)){MoshApi.showError(new Error('لا تملك صلاحية إنشاء مهمة لهذا القسم.'));return;}
   const choices=team?staffFor(dep).map(p=>[String(p.id),p.name]):allDepartments().map(d=>[d,displayDepartment(d)]);
   if(choices.length<2){alert((window.MoshLanguage?window.MoshLanguage.uiPlain(((team)?(((window.MoshLanguage?.english('لا يوجد موظفان متاحان ضمن القسم.'))??(window.MoshLanguage.uiCaption('لا يوجد موظفان متاحان ضمن القسم.',"There are no staff available within the Section.")))):(((window.MoshLanguage?.english('لا يوجد قسمان متاحان.'))??(window.MoshLanguage.uiCaption('لا يوجد قسمان متاحان.',"There's no two available sections.")))))):(team?(window.MoshLanguage?.english('لا يوجد موظفان متاحان ضمن القسم.') ?? 'لا يوجد موظفان متاحان ضمن القسم.'):(window.MoshLanguage?.english('لا يوجد قسمان متاحان.') ?? 'لا يوجد قسمان متاحان.'))));return;}
   ensureModal();
   const modal=document.getElementById('sd32Modal'),body=document.getElementById('sd32ModalBody');
   setL(document.getElementById('sd32ModalKicker'),displayDepartment(dep));
   setL(document.getElementById('sd32ModalTitle'),team?'توزيع على أكثر من موظف':'توزيع على أكثر من قسم');
   const previous=createDraft?.mode===target?createDraft.ids:[];
   body.innerHTML='<p class="sd32-help">'+L(team?'اختر موظفين أو أكثر، وحدد واحداً منهم كمسؤول رئيسي. كل موظف سيظهر عنده دوره بشكل مستقل ضمن نفس المهمة.':'اختر قسمين أو أكثر وحدّد القسم الرئيسي. في كل قسم فيك تختار فريقاً أو تترك التوزيع لمدير القسم.')+'</p><div class="sd32-choices">'+choices.map(([id,label],i)=>{
    const checked=previous.includes(id);
    return '<div class="sd32-choice"><input type="checkbox" id="createMember'+i+'" '+(checked?'checked':'')+'><label for="createMember'+i+'"><b>'+(team?esc2(label):L(label))+'</b><small>'+L(team?displayDepartment(dep):'')+'</small></label><label class="sd32-lead"><input type="radio" name="createLead" '+(checked?'':'disabled')+' '+(previous[0]===id?'checked':'')+'>'+L(team?'مسؤول رئيسي':'القسم الرئيسي')+'</label></div>';
   }).join('')+'</div>';
   const rows=Array.from(body.querySelectorAll('.sd32-choice'));
   const teamEditors=new Map();
   rows.forEach((row,index)=>{
    const [check,lead]=row.querySelectorAll('input');
    let host;
    if(!team&&chooseAssignees){
     const department=choices[index][0];
     host=document.createElement('div');
     host.hidden=!check.checked;
     row.after(host);
     const prepare=()=>{
      if(check.checked&&!teamEditors.has(department)){
       const saved=createDraft?.teams?.[department]||[];
       teamEditors.set(department,departmentTeamEditor(host,department,saved,index));
      }
      host.hidden=!check.checked;
     };
     check.addEventListener('change',prepare);
     prepare();
    }
    check.onchange=()=>{lead.disabled=!check.checked;if(!check.checked)lead.checked=false;};
   });
   document.getElementById('sd32SaveBtn').onclick=()=>{
    const selected=choices.filter((_,i)=>rows[i].querySelector('input').checked);
    const lead=choices.find((_,i)=>rows[i].querySelector('input[type=radio]').checked);
    if(selected.length<2||!lead){alert((window.MoshLanguage?window.MoshLanguage.uiPlain(((team)?(((window.MoshLanguage?.english('اختر موظفين على الأقل وحدّد المسؤول الرئيسي.'))??(window.MoshLanguage.uiCaption('اختر موظفين على الأقل وحدّد المسؤول الرئيسي.',"Choose at least two employees and identify the principal.")))):(((window.MoshLanguage?.english('اختر قسمين على الأقل وحدّد القسم الرئيسي.'))??(window.MoshLanguage.uiCaption('اختر قسمين على الأقل وحدّد القسم الرئيسي.',"Choose at least two sections and identify the main department.")))))):(team?(window.MoshLanguage?.english('اختر موظفين على الأقل وحدّد المسؤول الرئيسي.') ?? 'اختر موظفين على الأقل وحدّد المسؤول الرئيسي.'):(window.MoshLanguage?.english('اختر قسمين على الأقل وحدّد القسم الرئيسي.') ?? 'اختر قسمين على الأقل وحدّد القسم الرئيسي.'))));return;}
    const teams={};
    try{
     if(!team&&chooseAssignees)for(const [department] of selected){
      const ids=teamEditors.get(department)?.()||[];
      if(ids.length)teams[department]=ids;
     }
    }catch(error){alert(error.message);return;}
    createDraft={dep,mode:target,ids:[lead[0],...selected.filter(x=>x!==lead).map(x=>x[0])],labels:selected.map(([id,label])=>teams[id]?label+' ('+teams[id].length+' موظفين)':label),teams};
    document.getElementById('standaloneTaskAssignmentMode').value=target;closeModal();refreshStandaloneAssignmentUI();
   };
   modalState={type:'createDraft'};
   modal.classList.add('show');
  };
 }
}
async function distributeFromBoard(t,mode,selected,lead){
 const saveButton=document.getElementById('sd32SaveBtn');
 if(saveButton.disabled)return;
 if(!canUseBoardDistribution(t,mode)){
  MoshApi.showError(new Error('المهمة لم تعد متاحة للتوزيع.'));
  return;
 }
 const owner=String(MoshApi.user?.id||'');
 const department=isShared(t)?deptOfUnit(t):t.department;
 const ordered=[lead,...selected.filter(value=>value!==lead)];
 const roster=mode==='team'?boardTeamStaff(department):[];
 const names=ordered.map(id=>roster.find(person=>String(person.id)===String(id))?.name).filter(Boolean);
 saveButton.disabled=true;
 try{
  const payload={department,status:'in_progress',employeeState:'new'};
  // The chosen date is already fixed. A previous date-rule preview cannot validate a new child.
  for(const field of ['title','customer','customerId','description','dueDate','notes','origin','salesOrderId','salesOrderNo']){
   if(t[field]!=null)payload[field]=t[field];
  }
  await createDistributed(payload,mode,ordered,owner,t);
  if(String(MoshApi.user?.id||'')!==owner)return;
  closeModal();
  refreshBoards(department,owner);
  if(names.length)window.MoshUI19?.toast('تم التوزيع على '+names.join('، '),'Assigned to '+names.join(', '));
  else window.MoshUI19?.toast('تم التوزيع','Assignment saved');
 }catch(error){alert((window.MoshLanguage?window.MoshLanguage.uiPlain(((error.message)||(((window.MoshLanguage?.english('تعذر حفظ توزيع المهمة.'))??(window.MoshLanguage.uiCaption('تعذر حفظ توزيع المهمة.',"It's impossible to keep the assignment.")))))):(error.message||(window.MoshLanguage?.english('تعذر حفظ توزيع المهمة.') ?? 'تعذر حفظ توزيع المهمة.'))));}
 finally{saveButton.disabled=false;}
}
async function createDistributed(payload,mode,selected,owner,existing=null,teams={}){
 const dep=payload.department,team=mode==='team';
 if(!existing&&!canChooseTaskAssignees()&&(team||Object.values(teams).some(ids=>ids.length)))throw new Error('اختيار منفّذي المهمة متاح لمدير القسم.');
 if(new Set(selected).size<2)throw new Error(team?'اختر موظفين على الأقل.':'اختر قسمين على الأقل.');
 let assignedTeams;
 if(existing&&team&&usesCreativeBoardRoster(dep)){
  const peopleById=new Map(boardTeamStaff(dep).map(person=>[String(person.id),person]));
  assignedTeams=new Map();
  for(const id of new Set(selected.map(String))){
   const person=peopleById.get(id);
   if(!person)throw new Error('تحقّق من الموظفين المختارين.');
   if(!assignedTeams.has(person.department))assignedTeams.set(person.department,[]);
   assignedTeams.get(person.department).push(person);
  }
  if([...assignedTeams.values()].flat().length<2)throw new Error('اختر موظفين على الأقل.');
 }else{
  assignedTeams=new Map((team?[dep]:selected).map(department=>{
   const ids=team?selected:(teams[department]||[]);
   if(!ids.length)return [department,[]];
   const staff=staffFor(department);
   const people=ids.map(id=>staff.find(person=>String(person.id)===String(id)));
   if(new Set(ids.map(String)).size<2||people.some(person=>!person)){
    throw new Error('تحقّق من الموظفين المختارين في '+displayDepartment(department)+'.');
   }
   return [department,people];
  }));
 }
 const departments=[...assignedTeams.keys()];
 assertTaskCreationDepartments(departments);
 const existingUnit=existing&&isShared(existing)&&nodeType(existing)==='department';
 const reusedDepartment=existingUnit?(assignedTeams.has(dep)?dep:departments[0]):null;
 const needsRootId = !existing && payload.id == null;
 const memberCount = [...assignedTeams.values()].reduce((sum, people) => sum + people.length, 0);
 const count = memberCount + assignedTeams.size - Number(existingUnit) + Number(needsRootId);
 let nextId = count ? await MoshApi.reserveTaskIds(count) : null;
 const root=existingUnit
  ? {id:existing.sharedRootTaskId,title:existing.parentTaskTitle,taskNo:existing.parentTaskNo}
  : existing
   ? {...existing,history:[...(existing.history||[])]}
   : {...payload,...taskIdentity(needsRootId ? nextId++ : payload.id)};
 if(!existingUnit)makeRoot(root,departments.length>1?'departments':mode,departments[0]);
 const rows=existingUnit?[]:[root];
 // Distribution assigns work within a single deliverable. Only its root counts against the package.
 const childPayload={...payload};
 delete childPayload.customerPackageId;
 delete childPayload.packageItemType;
 for(const [department,people] of assignedTeams){
  const hasTeam=people.length>0;
  const identity = department===reusedDepartment ? {id:existing.id,number:existing.number,taskNo:existing.taskNo} : taskIdentity(nextId++);
  const unit={...childPayload,...identity,attachments:[],parentTaskId:root.id,parentTaskNo:root.taskNo||root.number||'',parentTaskTitle:root.title,sharedDistributionChild:true,sharedRootTaskId:root.id,sharedDepartment:department,sharedNodeType:'department',sharedTeamContainer:hasTeam,department:hasTeam?'المهمات':department,status:hasTeam?'shared_container':'in_progress',assignmentMode:hasTeam?'shared_team':'manager',assignee:'',assigneeId:''};
  if(hasTeam)unit.sharedTeamLead=people[0].name;
  rows.push(unit);
  for(const [i,p] of people.entries())rows.push({...childPayload,...taskIdentity(nextId++),attachments:[],department,parentTaskId:unit.id,parentTaskNo:unit.taskNo||unit.number||'',parentTaskTitle:root.title,sharedDistributionChild:true,sharedRootTaskId:root.id,sharedDepartment:department,sharedNodeType:'member',sharedLead:i===0,assignee:p.name,assigneeId:String(p.id),assignmentMode:'manager_assigned'});
 }
 const operations=rows.map(data=>{
  if(!existing||data.id!==existing.id)return {resource:'tasks',action:'create',id:data.id,data};
  const changes={};
  for(const field of Object.keys(data)){
   if(!['id','attachments','workChat','parentTaskTitle'].includes(field)&&JSON.stringify(data[field])!==JSON.stringify(existing[field]))changes[field]=data[field];
  }
  return {resource:'tasks',action:'update',id:existing.id,version:existing._version,data:changes};
 });
 const requestId=window.Mosh34?.uid?.()||globalThis.crypto?.randomUUID?.()||'task-assignment-'+Date.now()+'-'+Math.random().toString(36).slice(2);
 const options={method:'POST',headers:{'Idempotency-Key':requestId},body:{operations}};
 function submit(){
  if(String(MoshApi.user?.id||'')!==owner)throw new Error('تغيّر حساب الدخول أثناء توزيع المهمة.');
  return MoshApi.request('/transactions',options);
 }
 let result;try{result=await submit();}catch(e){if(!e.network)throw e;result=await submit();}
 if(!result?.transactionId||!Array.isArray(result.changes))throw new Error('تعذّر تأكيد حفظ التوزيع. حدّث قائمة المهام قبل إعادة المحاولة.');
 if(String(MoshApi.user?.id||'')!==owner)throw new Error('تغيّر حساب الدخول أثناء توزيع المهمة.');
 for(const change of result.changes)if(change.resource==='tasks'&&change.data)MoshApi.acceptCreatedTask(change.data,owner);
 if(existing&&!result.changes.some(change=>change.resource==='tasks'&&String(change.id)===String(existing.id)&&change.data)){
  // A committed conversion can make the original central task unreadable to the department manager.
  // Drop only that obsolete copy. The transaction supplies the readable employee records.
  MoshApi.acceptServerChanges([{resource:'tasks',id:String(existing.id),data:null}],owner);
 }
 if(!existing)refreshMarketingTaskList();
 return root;
}
window.MoshSharedDistribution32={canApproveLinkedRoot,isCreationDraft:()=>modalState?.type==='createDraft',createDistributionUI,createDistributed,creationSelection:()=>createDraft?.ids.slice()||[],creationTeams:()=>canChooseTaskAssignees()?createDraft?.teams||{}:{},version:VERSION,openTeam:openTeamModal,openDepartments:function(id){openDepartmentsModal(id,'create')},openAddDepartments:function(id){openDepartmentsModal(id,'add')},closeModal:closeModal,openRoot:openRoot,sync:function(){syncStatuses(true);enhanceBoard()},inspect:function(id){var r=task(id);if(!r)return null;return {root:isRoot(r),mode:r.sharedDistributionMode,ready:r.sharedReady,departments:deptUnits(r.id).map(function(u){return {department:deptOfUnit(u),status:unitStatus(u),assignee:u.assignee,team:members(u.id).map(function(m){return {name:m.assignee,status:m.status,state:m.employeeState}})}})}}};
})();
