const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const code=fs.readFileSync(path.join(__dirname,'../js/30-mosh-manager-approvals-v28-js.js'),'utf8');
function setup(key='marketing',department='التسويق'){
 const task={id:'TASK/1',title:'إعداد النصوص',customer:'الياسمين',department,status:'in_progress',employeeState:'submitted',assignmentMode:'direct',assignee:'الموظف'};
 const perms={view:true,details:true,approve:true},listeners=new Map();let actor='المدير',employeeId='M',subs=[],events=[],nodes=new Map(),nativeCount=0;
 const native={id:'managerFinishBtn_TASK/1',hidden:false,disabled:false,style:{},classList:{contains:()=>false},closest:()=>null,click:()=>{nativeCount++;}};
 const card={querySelector:()=>native},title={id:'taskEditTitle_TASK/1',closest:()=>card};
 const box={querySelectorAll:()=>[native,title]};nodes.set('workspace',box);
 const context={state:{salesTasks:[task],staffProfiles:[],hrProRequests:[],departmentManagers:{}},getProductiveConfig:()=>({workspaceId:'workspace'}),getCurrentRole:()=>null,currentUserDisplayName:()=>actor,getDepartmentManager:()=>({id:'M',name:'المدير'}),getSubTasks:()=>subs,taskFinishesToFollowUp:()=>false,goApp:key=>events.push('go:'+key),document:{readyState:'loading',documentElement:{},body:{appendChild:n=>nodes.set(n.id,n)},querySelectorAll:()=>[],querySelector:()=>null,getElementById:id=>nodes.get(id)||null,createElement:()=>({dataset:{},get isConnected(){return nodes.get(this.id)===this;},classList:{add(){}},addEventListener(){},remove(){nodes.delete(this.id);}}),addEventListener(name,fn){listeners.set(name,fn);}},setTimeout(){},setInterval(){},clearTimeout(){},MutationObserver:class{observe(){}},console};
 context.window={MoshAuth37:{current:()=>({id:'U',employeeId}),canModule:(app,action)=>app===key&&perms[action]},MoshTaskUI:{title:t=>t.title},openProductiveRunningTasksPage:key=>events.push('running:'+key),openProductiveTaskDetails:(key,id,mode)=>events.push('details:'+id)};context.MoshTaskUI=context.window.MoshTaskUI;
 vm.createContext(context);vm.runInContext(code,context);return {task,perms,context,native,nodes,events,listeners,api:context.window.MoshManagerApprovals28,setActor:v=>actor=v,setEmployeeId:v=>employeeId=v,setSubs:v=>subs=v,count:()=>nativeCount};
}
test('manager queue displays task decisions at the beginning of the task card',()=>{
 const f=setup();f.api.open('marketing');const html=f.nodes.get('mgr28Modal').innerHTML;assert.match(html,/mgr28-task-review-item/);assert.match(html,/اعتماد وإنهاء للفوترة/);assert.match(html,/مراجعة تفاصيل المهمة/);assert.match(html,/إعادة للتعديل/);assert.ok(html.indexOf('mgr28-task-review-actions')<html.indexOf('إعداد النصوص'));assert.doesNotMatch(html,/فتح مهام جارية/);
});
test('ordinary manager submissions offer revision and transfer in every department',()=>{
 for(const [key,department] of Object.entries({it:'تكنولوجيا المعلومات',admin:'الإدارة',hr:'الموارد البشرية',
   sales:'المبيعات',marketing:'التسويق',social:'النشر',design:'التصميم',photo:'التصوير',editing:'المونتاج',
   promotion:'الترويج',logistics:'اللوجستيات',purchases:'المشتريات',warehouses:'المستودعات العامة',
   accounting:'المحاسبة',platform:'MOSH MEDIA'})){
  const f=setup(key,department);
  f.task.canApproveForPublishing=key==='marketing';
  f.api.open(key);
  const html=f.nodes.get('mgr28Modal').innerHTML;
  assert.match(html,/إعادة للتعديل/,key);
  assert.match(html,/تحويل لقسم آخر/,key);
  assert.equal(html.includes('تحديد قرار النشر'),key==='marketing',key);
  assert.doesNotMatch(html,/بانتظار اعتماد النشر|بانتظار اعتماد الإنجاز/,'legacy rows do not imply a request');
 }
});
test('ordinary Marketing review cards distinguish requests without granting approval rights',()=>{
 const f=setup();
 f.task.canApproveForPublishing=true;
 f.task.marketingApprovalIntent='publish';
 f.task.taskNo='TASK/401';
 f.context.state.salesTasks.push({...f.task,id:'other',taskNo:'TASK/402',marketingApprovalIntent:'finish'});
 f.api.open('marketing');
 const html=f.nodes.get('mgr28Modal').innerHTML;
 assert.match(html,/بانتظار اعتماد النشر/);
 assert.match(html,/بانتظار اعتماد الإنجاز/);
 assert.match(html,/اعتماد وإرسال للنشر/);
 assert.match(html,/اعتماد وإنهاء المهمة/);
 assert.match(html,/TASK\/402/);
 assert.match(html,/تغيير قرار النشر/);
 assert.equal(f.api.countFor('التسويق'),2);
 f.perms.approve=false;
 f.api.open('marketing');
 assert.doesNotMatch(f.nodes.get('mgr28Modal').innerHTML,/تغيير قرار النشر|اعتماد وإرسال للنشر|اعتماد وإنهاء المهمة/);
 assert.equal(f.api.reviewTask('marketing',f.task.id,'change'),false);
 assert.equal(f.count(),0);
 for(const attrs of [{status:'completed'},{employeeState:'working'},{department:'التصميم'},
    {parentTaskId:'p'},{socialFlow:{}},{customerPackageId:'c'},{marketingApprovalIntent:'unknown'}])
   assert.equal(f.api.intentStatus({...f.task,...attrs}),undefined);
});
test('a personal task displays a manager approval without a billing action',()=>{
 const f=setup();
 f.context.window.MoshPersonalTask={isPersonal:task=>task.origin==='personal-task'};
 f.task.origin='personal-task';
 f.api.open('marketing');
 const html=f.nodes.get('mgr28Modal').innerHTML;
 assert.match(html,/اعتماد وإنهاء المهمة/);
 assert.doesNotMatch(html,/اعتماد وإنهاء للفوترة/);
});
test('approval opens the exact selected task and delegates to its native confirmation button',()=>{
 const f=setup();assert.equal(f.api.reviewTask('marketing',f.task.id,'approve'),true);assert.deepEqual(f.events,['go:marketing','running:marketing','details:TASK/1']);assert.equal(f.count(),1);assert.equal(f.task.employeeState,'submitted');assert.equal(f.task.status,'in_progress');
});
test('details opens the task without approving it',()=>{const f=setup();assert.equal(f.api.reviewTask('marketing',f.task.id),true);assert.equal(f.count(),0);});
test('stale or transferred tasks cannot be approved from a stale queue card',()=>{
 const f=setup();f.task.status='completed';assert.equal(f.api.reviewTask('marketing',f.task.id,'approve'),false);f.task.status='in_progress';f.task.department='التصميم';assert.equal(f.api.reviewTask('marketing',f.task.id,'approve'),false);assert.equal(f.count(),0);assert.deepEqual(f.events,[]);
});
test('non-manager and revoked action permission cannot trigger approval',()=>{
 const f=setup();f.setEmployeeId('OTHER');assert.equal(f.api.reviewTask('marketing',f.task.id,'approve'),false);f.setEmployeeId('M');
 for(const key of ['view','details','approve']){f.perms[key]=false;assert.equal(f.api.reviewTask('marketing',f.task.id,'approve'),false);f.perms[key]=true;}assert.equal(f.count(),0);
});
test('manager queue recognizes the effective employee ID even if the display name changes',()=>{
 const f=setup();f.setActor('اسم عرض مختلف');f.api.open('marketing');
 assert.match(f.nodes.get('mgr28Modal').innerHTML,/إعداد النصوص/);
 assert.equal(f.api.reviewTask('marketing',f.task.id,'approve'),true);
 assert.equal(f.count(),1);
});
test('opening a manager queue reads the current section and does not reopen a dismissed queue',async()=>{
 const f=setup('sales','المبيعات');f.task.employeeState='working';
 const requests=[];
 f.context.window.MoshApi={user:{id:'U',employeeId:'M'},isSaving:()=>false,refresh:({section})=>{
  assert.equal(section,'sales');
  return new Promise(resolve=>requests.push(resolve));
 }};
 const open=f.api.open('sales');
 assert.equal(requests.length,1);
 assert.match(f.nodes.get('mgr28Modal').innerHTML,/جارٍ تحديث طلبات الاعتماد/);
 f.task.employeeState='submitted';requests[0]();
 await open;
 assert.match(f.nodes.get('mgr28Modal').innerHTML,/إعداد النصوص/);
 const reopen=f.api.open('sales');
 assert.equal(requests.length,2);
 f.api.close();requests[1]();
 await reopen;
 assert.equal(f.nodes.has('mgr28Modal'),false);
});
test('self-execution tasks retain approval but do not gain a new return action',()=>{
 const f=setup();f.task.assignmentMode='manager_self';f.api.open('marketing');const html=f.nodes.get('mgr28Modal').innerHTML;assert.match(html,/اعتماد وإنهاء للفوترة/);assert.doesNotMatch(html,/إعادة للتعديل/);assert.equal(f.api.reviewTask('marketing',f.task.id,'return'),false);
});
test('package parent cannot gain direct invoice approval through the queue',()=>{
 const f=setup();f.setSubs([{id:'child1'},{id:'child2'}]);f.api.open('marketing');assert.doesNotMatch(f.nodes.get('mgr28Modal').innerHTML,/اعتماد وإنهاء للفوترة/);
});
test('one customer package item with two subtasks still uses ordinary manager approval',()=>{
 const f=setup();f.task.customerPackageId='PKG/1';f.task.packageItemType='post';
 f.setSubs([{id:'child1'},{id:'child2'}]);f.api.open('marketing');
 assert.match(f.nodes.get('mgr28Modal').innerHTML,/اعتماد وإنهاء للفوترة/);
});
test('disabled or permission-hidden native decisions are never clicked',()=>{
 const f=setup();f.native.disabled=true;assert.equal(f.api.reviewTask('marketing',f.task.id,'approve'),false);f.native.disabled=false;f.native.style.display='none';assert.equal(f.api.reviewTask('marketing',f.task.id,'approve'),false);assert.equal(f.count(),0);
});
test('pending manager status before submission only offers task details',()=>{
 const f=setup();f.task.employeeState='working';f.task.managerApprovalStatus='pending';f.api.open('marketing');const html=f.nodes.get('mgr28Modal').innerHTML;assert.match(html,/مراجعة تفاصيل المهمة/);assert.doesNotMatch(html,/اعتماد وإنهاء للفوترة/);assert.equal(f.api.reviewTask('marketing',f.task.id,'approve'),false);
});

// Match the real sidebar department inventory, including the dynamically installed warehouse shell.
const sidebar=fs.readFileSync(path.join(__dirname,'../js/ui09-interface.js'),'utf8');
const departmentKeys=vm.runInNewContext(sidebar.match(/const departmentIds=new Set\((\[[^;]+?\])\)/)[1]);
function registry(file){
 const text=fs.readFileSync(path.join(__dirname,'../js/'+file),'utf8');
 const start=text.indexOf('const DEPTS='),end=text.indexOf('];',start)+2;
 return vm.runInNewContext(text.slice(start,end)+';DEPTS');
}
const managerDepartments=registry('30-mosh-manager-approvals-v28-js.js');
test('every existing sidebar department has a manager queue and a header approval entry',()=>{
 const inlineDepartments=registry('39-mosh-v32e-manager-inline-js.js');
 assert.deepEqual(Array.from(managerDepartments,d=>d.key).sort(),Array.from(departmentKeys).sort());
 assert.deepEqual(Array.from(inlineDepartments,d=>d.key).sort(),Array.from(departmentKeys).sort());
});
for(const {key,label} of managerDepartments){
 test(key+': top review actions route only the selected department task through its native approval',()=>{
  const f=setup(key,label);f.api.open(key);let html=f.nodes.get('mgr28Modal')?.innerHTML||'';
  assert.match(html,/mgr28-task-review-actions/);assert.match(html,/اعتماد وإنهاء للفوترة/);assert.match(html,/مراجعة تفاصيل المهمة/);assert.match(html,/إعادة للتعديل/);
  assert.ok(html.indexOf('mgr28-task-review-actions')<html.indexOf(f.task.title));
  assert.equal(f.api.reviewTask(key,f.task.id,'approve'),true);
  assert.deepEqual(f.events,['go:'+key,'running:'+key,'details:'+f.task.id]);assert.equal(f.count(),1);
  assert.equal(f.task.status,'in_progress');assert.equal(f.task.employeeState,'submitted');
  f.perms.approve=false;f.api.open(key);html=f.nodes.get('mgr28Modal').innerHTML;
  assert.doesNotMatch(html,/اعتماد وإنهاء للفوترة|إعادة للتعديل/);assert.equal(f.api.reviewTask(key,f.task.id,'approve'),false);assert.equal(f.count(),1);
  f.perms.approve=true;f.setEmployeeId('OTHER');assert.equal(f.api.reviewTask(key,f.task.id,'approve'),false);
  f.setEmployeeId('M');f.task.department=label==='التسويق'?'التصميم':'التسويق';assert.equal(f.api.reviewTask(key,f.task.id,'approve'),false);assert.equal(f.count(),1);
 });
}

test('social approvals open the handoff only for the current manager, with no billing or generic return',()=>{
 for(const [key,department,stage] of [
  ['design','التصميم','production_review'],['design','التصميم','production_approval'],['marketing','التسويق','approval']
 ]){
  const f=setup(key,department);
  Object.assign(f.task,{employeeState:'new',assigneeId:'M',socialFlow:{stage}});
  f.context.window.Mosh34={E:String};
  f.context.window.MoshApi={user:{employeeId:'M'}};
  f.context.effectiveDepartmentManagers=()=>({[department]:'M'});
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/social-subtasks.js'),'utf8'),f.context);
  f.api.open(key);
  const html=f.nodes.get('mgr28Modal').innerHTML;
  assert.equal((html.match(/data-social-open=/g)||[]).length,1);
  assert.match(html,/مراجعة تفاصيل المهمة/);
  assert.doesNotMatch(html,/اعتماد وإنهاء للفوترة|إعادة للتعديل/);
  assert.equal(f.api.reviewTask(key,f.task.id,'approve'),false);
  assert.equal(f.api.reviewTask(key,f.task.id,'return'),false);
  assert.equal(f.api.countFor(department),1);
  f.context.window.MoshApi.user.employeeId='another';
  assert.equal(f.api.countFor(department),0);
  f.context.window.MoshApi.user.employeeId='M';
  f.task.socialFlow.stage='production_assignment';
  assert.equal(f.api.countFor(department),0);
 }
});
