const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.resolve(__dirname, '../js/02-mosh-core-runtime-14.js'), 'utf8');
function between(start, end) {
  const pos = source.indexOf(start), last = source.indexOf(end, pos);
  assert.ok(pos >= 0 && last > pos, start);
  return source.slice(pos, last);
}
const runtime = [
  between('function normalizeStaffName(', 'function getManagedDepartmentsForStaff('),
  between('function resetTaskReviewWorkflow(', 'function resetTaskApprovalWorkflow('),
  between('function assignTaskWorkflow(', 'function managerTakeTaskSelf('),
  between('function managerAssignTask(', 'let pendingManagerFinishAction'),
  between('function taskViewAssigneeOptionAttributes(', 'function productiveTaskStateKey('),
  between('function departmentAssigneeOptions(', 'function productiveTeamReportHtml('),
  between('function isAssignedToDistributingManager(', 'async function assignProductiveTaskFromBoard('),
  between('function taskDepartmentLocked(', 'function openTaskDetails(')
].join('\n');

const design = 'التصميم', photo = 'التصوير', editing = 'المونتاج', admin = 'الإدارة';
function fixture() {
  const fields = {}, errors = [], writes = [], closed = [];
  const task = {id:'T', department:design, status:'in_progress', employeeState:'new', assignee:'', assigneeId:'',
    history:[{text:'بدأت المهمة'}], attachments:[{id:'image'}]};
  const staffProfiles = [
    {id:'manager', name:'المدير', department:editing},
    {id:'p', name:'موظف', department:photo},
    {id:'d', name:'موظف', department:design},
    {id:'x', name:'مونتير', department:editing},
    {id:'old', name:'سابق', department:design, employmentStatus:'resigned'},
    {id:'archived', name:'أرشيف', department:design, archivedAt:'2026-01-01'},
    {id:'deleted', name:'محذوف', department:design, deletedAt:'2026-01-01'},
    {id:'a', name:'مسؤول', department:admin}
  ];
  const state = {salesTasks:[task], staffProfiles, departmentManagers:{[design]:'manager',[photo]:'manager',[editing]:'manager'}};
  const ctx = {
    state, fields, errors, writes, closed, task,
    document:{getElementById:id=>fields[id]}, Option:class {constructor(text,value){Object.assign(this,{text,value});}},
    getProductiveConfig:key=>({department:{design,photo,editing}[key]}), MoshAuth37:{canModule:()=>true},
    MoshApi:{user:{id:'u',employeeId:'manager'},showError:e=>errors.push(e.message),
      async commitTask(id, buildPatch) {
        assert.equal(id, task.id);
        const patch = buildPatch({...task});
        writes.push(patch);
        return Object.assign(task, patch);
      }},
    canEditTaskAssignment:()=>true, esc:String, alert:text=>errors.push(text),
    save:async()=>writes.push({...task}), pushAppUndo(){}, closeTaskWorkSession:(t,why)=>closed.push(why),
    currentUserDisplayName:()=>'المدير', activityTimestamp:()=>42, departmentDisplayName:s=>s,
    getProductiveContext:()=>null, openDepartmentTaskDetails(){}, salesTaskDepartments:[design,photo,editing,admin],
    refreshProductiveDepartmentAfterAction:()=>true, renderAllTasks(){}, openTaskDetails(){}
  };
  ctx.window=ctx;
  vm.runInNewContext(runtime,ctx);
  return ctx;
}
function ids(markup) {
  return [...markup.matchAll(/<option value="([^"]+)"/g)].map(match=>match[1]).sort();
}

function managerViews() {
  const c=fixture();
  c.MoshApi.user.name='المدير';
  c.MoshAuth37.taskScope=()=>'department';
  c.fields.designApp={dataset:{}};
  const toggle={
    addEventListener(event,handler){assert.equal(event,'click');this.click=handler;},
    focus(){this.focused=true;}
  };
  c.fields.designTasks={querySelector:selector=>selector==='[data-subtasks-only]'?toggle:null};
  c.toggle=toggle;
  Object.assign(c,{
    getProductiveConfig:key=>({department:{design,photo,editing}[key],label:design,appId:key+'App',workspaceId:key+'Tasks'}),
    productiveRunningFilters:{},appListStates:{},appListSearchTimers:{},clearTimeout,
    setProductiveTopTab(){},resetAppListPage(){},appListPagerHtml:()=>'',workflowStatusClass:()=>'working',
    MoshTaskUI:{arg:JSON.stringify,title:t=>t.title},filterAndPageAppList:(page,items)=>{
      c.page=page;
      c.rows=Array.from(items,t=>t.id);
      return {items,total:items.length,start:0};
    }
  });
  c.PRODUCTIVE_DEPARTMENTS={design:c.getProductiveConfig('design')};
  vm.runInNewContext([
    between('function taskViewMarkup(', 'function getProductiveConfig('),
    between('function getProductiveAssignablePeople(', 'function departmentAssigneeOptions('),
    between('function productiveTeamReportHtml(', 'function setProductiveTopTab('),
    between('function productiveTaskCustomer(', 'function openProductiveTaskDetails('),
  ].join('\n'),c);
  c.show=kind=>{
    c.fields.designApp.dataset.departmentTaskKind=kind;
    c.renderProductiveRunningTasks('design');
    return c.fields.designTasks.innerHTML;
  };
  c.filter=(field,value)=>c.setProductiveRunningFilter('design',field,value);
  return c;
}

test('assigning to myself puts the same task in my list and the department; reassignment removes it from mine', async ()=>{
  const c=managerViews();
  c.show('main');
  assert.deepEqual(c.rows,[]);
  assert.equal(await c.saveDepartmentTaskAssignment('design',c.task,'manager'),true);
  assert.equal(c.task.assignmentMode,'manager_self');
  assert.match(c.show('personal'),/المهام الموكلة إليك/);
  assert.deepEqual(c.rows,['T']);
  assert.equal(c.page,'prod_design_personal');
  assert.match(c.show('main'),/مهام قسم التصميم/);
  assert.deepEqual(c.rows,['T']);
  assert.equal(c.page,'prod_design_running');
  assert.equal(await c.saveDepartmentTaskAssignment('design',c.task,'d'),true);
  c.show('personal');
  assert.deepEqual(c.rows,[]);
  assert.equal(c.state.salesTasks.length,1);
  assert.equal(c.writes.length,2);
});

test('a received legacy task waits for distribution until an explicit, confirmed choice', async () => {
  for(const id of ['manager','d']){
    const c=managerViews(), t=c.task;
    Object.assign(t,{assigneeId:'manager',assignee:'المدير',assignmentMode:'direct',
      pendingManagerDistribution:true,employeeState:'received'});
    assert.equal(c.needsDepartmentDistribution(t,'design'),true);
    assert.equal(c.needsDepartmentDistribution(t,'photo'),false);
    c.show('personal');
    assert.deepEqual(c.rows,[]);
    const commit=c.MoshApi.commitTask;
    c.MoshApi.commitTask=async (...args)=>{
      const saved=await commit(...args);
      delete saved.pendingManagerDistribution;
      return saved;
    };
    assert.equal(await c.saveDepartmentTaskAssignment('design',t,id),true);
    assert.equal(t.assignmentMode,id==='manager'?'manager_self':'manager_assigned');
    assert.equal(t.employeeState,'new');
    assert.equal(c.needsDepartmentDistribution(t,'design'),false);
    c.show('personal');
    assert.deepEqual(c.rows,id==='manager'?['T']:[]);
    assert.equal(c.writes.length,1);
    assert.equal(t.history.length,2);
    assert.deepEqual(t.attachments,[{id:'image'}]);
  }
});

test('only the current manager can select themselves, and stale distribution cannot override it',async ()=>{
  const c=fixture(),t=c.task;
  c.MoshApi.user.employeeId='other';
  assert.equal(await c.saveDepartmentTaskAssignment('design',t,'manager'),false);
  assert.equal(c.writes.length,0);
  c.MoshApi.user.employeeId='manager';
  Object.assign(t,{assigneeId:'manager',assignee:'المدير',assignmentMode:'direct',pendingManagerDistribution:true});
  const commit=c.MoshApi.commitTask;
  c.MoshApi.commitTask=(...args)=>{
    delete t.pendingManagerDistribution;
    t.assignmentMode='manager_self';
    return commit(...args);
  };
  assert.equal(await c.saveDepartmentTaskAssignment('design',t,'d'),false);
  assert.equal(c.writes.length,0);
  assert.equal(t.assigneeId,'manager');
});

test('department and manager lists isolate filters, active assignments and departments without copying records',()=>{
  const c=managerViews();
  const staff=c.state.staffProfiles;
  staff.push({id:'d2',name:'موظف',department:design});
  const base={...c.task,assigneeId:'manager',assignee:'المدير',customer:'Client A'};
  c.state.salesTasks=[
    base,{...base,id:'my-subtask',parentTaskId:'T'},
    {...base,id:'other',department:photo},{...base,id:'private',origin:'personal-task'},
    {...base,id:'archived',archivedAt:'now'},{...base,id:'deleted',deletedAt:'now'},
    {...base,id:'ended',status:'completed'},{...base,id:'container',sharedTeamContainer:true},
    {...base,id:'root',sharedDistributionRoot:true},{...base,id:'empty',assigneeId:'',employeeId:'manager'},
    {...base,id:'assigned',assigneeId:'d',customer:'Client B',employeeState:'working'},
    {...base,id:'sub',assigneeId:'d2',customer:'Client C',parentTaskId:'assigned'},
    {...base,id:'team',sharedDistributionChild:true,sharedNodeType:'member',parentTaskId:'container',assigneeId:'d'},
  ];
  const before=JSON.stringify(c.state);
  const html=c.show('main');
  assert.match(html,/productiveEmployeeFilter_design/);
  assert.match(html,/data-subtasks-only aria-pressed="false"/);
  assert.match(html,/موظف · d<\/option>/);
  assert.match(html,/موظف · d2<\/option>/);
  assert.deepEqual(c.rows,['T','my-subtask','assigned','sub','team']);
  c.toggle.click();
  assert.equal(c.toggle.focused,true);
  assert.match(c.fields.designTasks.innerHTML,/data-subtasks-only aria-pressed="true"/);
  assert.deepEqual(c.rows,['my-subtask','sub','team']);
  c.toggle.click();
  assert.deepEqual(c.rows,['T','my-subtask','assigned','sub','team']);
  c.filter('employee','d');
  assert.deepEqual(c.rows,['assigned','team']);
  c.toggle.click();
  assert.deepEqual(c.rows,['team']);
  c.toggle.click();
  assert.deepEqual(c.rows,['assigned','team']);
  c.filter('customer','Client B');
  assert.deepEqual(c.rows,['assigned']);
  assert.doesNotMatch(c.show('personal'),/productiveEmployeeFilter|r38-task-insights|Client B|Client C|موظف/);
  assert.deepEqual(c.rows,['T','my-subtask']);
  c.toggle.click();
  assert.deepEqual(c.rows,['my-subtask']);
  c.show('main');
  assert.deepEqual(c.rows,['assigned']);
  c.filter('customer','');
  c.filter('employee','d2');
  c.toggle.click();
  assert.deepEqual(c.rows,['sub']);
  assert.equal(JSON.stringify(c.state),before);
});

test('department subtask filter stays on the same tab and retains the customer filter',()=>{
  const c=managerViews();
  c.MoshApi.user={id:'staff',employeeId:'d'};
  const base={...c.task,assigneeId:'d',assignee:'موظف',customer:'Client A'};
  c.state.salesTasks=[base,{...base,id:'child',parentTaskId:'T'},
    {...base,id:'second',parentTaskId:'T',customer:'Client B'}];
  // A stale view from the removed tab must not restrict the list.
  assert.match(c.show('subtask'),/data-subtasks-only aria-pressed="false"/);
  assert.deepEqual(c.rows,['T','child','second']);
  c.show('main');
  c.filter('customer','Client A');
  const modes=[];
  c.MoshUI15={tabState:(_,mode)=>modes.push(mode)};
  c.toggle.click();
  assert.equal(c.page,'prod_design_running');
  assert.equal(c.fields.designApp.dataset.departmentTaskKind,'main');
  assert.match(c.fields.designTasks.innerHTML,/data-subtasks-only aria-pressed="true"/);
  assert.deepEqual(c.rows,['child']);
  c.toggle.click();
  assert.deepEqual(c.rows,['T','child']);
  assert.equal(c.fields.designApp.dataset.departmentTaskKind,'main');
  assert.deepEqual(modes,[]);
});

test('employee refreshes always render the personal list, even after a manager used the same page',()=>{
  const c=managerViews();
  Object.assign(c.task,{assigneeId:'manager',assignee:'المدير'});
  assert.match(c.show('main'),/productiveEmployeeFilter_design/);
  c.MoshApi.user={id:'staff',employeeId:'d'};
  c.MoshPermissions38={
    ownTasksOnly:key=>key==='design',
    renderMine:key=>{c.fields[key+'Tasks'].innerHTML='personal list';}
  };
  for(const kind of ['main','personal','subtask']){
    assert.equal(c.show(kind),'personal list');
  }
});

test('subtasks show the visible parent name below the title in the department, personal and customer views',()=>{
  const c=managerViews();
  const base={...c.task,assigneeId:'manager',assignee:'المدير',customer:'المقهى'};
  c.state.salesTasks=[
    {...base,title:'الحملة الصيفية'},
    {...base,id:'child',title:'تصميم منشور',parentTaskId:'T',parentTaskTitle:'الاسم القديم',assigneeId:'d'},
    {...base,id:'remote',title:'تصميم غلاف',parentTaskId:'elsewhere',parentTaskTitle:'باقة أول الشهر'},
    {...base,id:'elsewhere',department:photo,title:'عنوان خارج القسم'},
    {...base,id:'standalone',title:'تصميم مستقل',parentTaskTitle:'اسم بلا رابط'}
  ];
  const before=JSON.stringify(c.state.salesTasks);
  const html=c.show('main');
  assert.equal((html.match(/task-parent-line/g)||[]).length,2);
  assert.match(html,/تصميم منشور<small class="task-parent-line">تابعة لـ <bdi data-mosh-record>الحملة الصيفية<\/bdi><\/small>/);
  assert.doesNotMatch(html,/الاسم القديم|عنوان خارج القسم|اسم بلا رابط/);
  c.filter('employee','d');
  c.toggle.click();
  assert.deepEqual(c.rows,['child']);
  assert.match(c.fields.designTasks.innerHTML,/الحملة الصيفية/);
  c.filter('customer','المقهى');
  assert.match(c.fields.designTasks.innerHTML,/<summary>1\. تصميم منشور<small [^>]+>تابعة لـ .*الحملة الصيفية.*<\/small><\/summary>/);
  assert.match(c.show('personal'),/تصميم غلاف<small [^>]+>تابعة لـ .*باقة أول الشهر/);
  assert.equal(JSON.stringify(c.state.salesTasks),before);
});

test('manager work follows current recipients and excludes actions waiting for distribution or approval',()=>{
  const c=managerViews();
  const base={...c.task,assigneeId:'manager',assignee:'المدير'};
  c.state.salesTasks=[
    ...['distribution','production_assignment','production_review','production_approval','approval']
      .map(stage=>({...base,id:stage,socialFlow:{stage}})),
    {...base,id:'shared',assigneeId:'d',socialFlow:{stage:'production',pendingProductionIds:['manager','d']}},
    {...base,id:'pending',socialFlow:{stage:'production',pendingProductionIds:['d']}},
    {...base,id:'old',assigneeId:'d',employeeId:'manager'},
    {...base,id:'finished',employeeState:'finished'},
  ];
  c.show('personal');
  assert.deepEqual(c.rows,['shared']);
  c.show('main');
  c.filter('employee','d');
  assert.deepEqual(c.rows,['shared','pending','old']);
});

test('manager tab follows effective department coverage and never overrides mine-only access',()=>{
  const c=managerViews();
  assert.equal(c.productiveTaskManager('design'),c.MoshApi.user);
  c.MoshApi.departmentManagerCoverage={effective:{[design]:'d',[photo]:'manager'}};
  assert.equal(c.productiveTaskManager('design'),null);
  assert.equal(c.productiveTaskManager('photo'),c.MoshApi.user);
  c.MoshAuth37.taskScope=()=>'mine';
  assert.equal(c.productiveTaskManager('photo'),null);
  c.MoshAuth37.taskScope=()=>'department';
  c.MoshAuth37.canModule=(_,action)=>action!=='running';
  assert.equal(c.productiveTaskManager('photo'),null);
});

test('a manager change drops previous employee, customer and search filters',()=>{
  const c=managerViews();
  c.show('main');
  c.filter('employee','manager');
  c.filter('customer','Old customer');
  c.appListStates[c.page]={search:'Old search'};
  c.MoshApi.user={id:'new-user',employeeId:'d'};
  c.state.departmentManagers[design]='d';
  Object.assign(c.task,{assigneeId:'d',assignee:'موظف'});
  assert.doesNotMatch(c.show('main'),/Old customer/);
  assert.equal(c.appListStates[c.page],undefined);
  assert.deepEqual(c.rows,['T']);
});

test('social handoffs and team production cannot be changed through ordinary assignment', async () => {
  const c=fixture();
  c.fields.managerAssignee_T={value:'d'};
  for(const stage of ['distribution','key_account','approval','publishing','production_assignment','production','production_review','requester_review','production_approval']){
    c.task.socialFlow={stage,pendingProductionIds:stage==='production'?['p','x']:[]};
    assert.equal(c.canDistributeDepartmentTask(c.task,'design'),false);
    assert.equal(await c.saveDepartmentTaskAssignment('design',c.task,'d'),false);
    c.managerAssignTask('T','box',design);
    assert.equal(c.writes.length,0);
  }
  c.task.socialFlow={stage:'production'};
  assert.equal(c.canDistributeDepartmentTask(c.task,'design'),false);
  assert.equal(c.canShareDepartmentTask(c.task,'design'),false);
});

test('one manager has independent rosters that track the effective HR mapping', () => {
  const c=fixture();
  assert.deepEqual(ids(c.productiveAssigneeOptions('design')),['d','manager']);
  assert.deepEqual(ids(c.productiveAssigneeOptions('photo')),['manager','p']);
  assert.deepEqual(ids(c.productiveAssigneeOptions('editing')),['manager','x']);
  c.MoshApi.departmentManagerCoverage={effective:{...c.state.departmentManagers,[photo]:'p'}};
  assert.deepEqual(ids(c.productiveAssigneeOptions('photo')),['p']);
  assert.deepEqual(ids(c.productiveAssigneeOptions('design')),['d','manager']);
  assert.doesNotMatch(c.departmentAssigneeOptions(design,'p','موظف'),/ selected/);
  assert.match(c.departmentAssigneeOptions(design,'','موظف'),/value="d" selected/);
});

test('both assignment controls reject a different department and resolve duplicate names by ID', async () => {
  const c=fixture();
  c.fields.managerAssignee_T={value:'p'};
  c.managerAssignTask('T','box',design);
  assert.equal(await c.saveDepartmentTaskAssignment('design',c.task,'p'),false);
  assert.equal(c.writes.length,0);
  assert.equal(c.task.department,design);
  c.fields.managerAssignee_T.value='d';
  c.managerAssignTask('T','box',design);
  assert.equal(c.task.assigneeId,'d');
  assert.equal(c.task.assignmentMode,'manager_assigned');
  assert.equal(c.writes.length,1);
});

test('transfer goes to the receiving queue before the same manager assigns, keeping the original record', async () => {
  const c=fixture(), t=c.task;
  Object.assign(t,{assigneeId:'manager',assignee:'المدير',assignmentMode:'manager_self',
    employeeState:'submitted',reviewManager:'المدير',approvalRoute:['old'],returnedForRevision:true});
  c.fields.managerTransferDept_T={value:photo};
  assert.equal(await c.managerTransferTask('T','box',design),true);
  assert.equal(c.state.salesTasks.length,1);
  assert.equal(c.state.salesTasks[0],t);
  assert.equal(t.department,photo);
  assert.equal(t.assignmentMode,'manager');
  assert.equal(t.assigneeId,'');
  assert.equal(t.assignee,'');
  assert.equal(t.employeeState,'new');
  assert.equal(t.reviewManager,'');
  assert.equal(t.approvalRoute,undefined);
  assert.equal(t.returnedForRevision,false);
  assert.deepEqual(c.closed,['transferred']);
  assert.equal(c.canDistributeDepartmentTask(t,'design'),false);
  assert.equal(c.canDistributeDepartmentTask(t,'photo'),true);
  assert.equal(await c.saveDepartmentTaskAssignment('photo',t,'d'),false);
  assert.equal(await c.saveDepartmentTaskAssignment('photo',t,'p'),true);
  assert.equal(t.assigneeId,'p');
  assert.equal(t.history.length,3);
  assert.deepEqual(t.attachments,[{id:'image'}]);
  assert.equal('department' in c.writes[1],false);
});

test('revalidate the roster when an assignment waits on another save', async () => {
  const c=fixture(), commit=c.MoshApi.commitTask;
  c.MoshApi.commitTask=(...args)=>{
    c.state.staffProfiles.find(p=>p.id==='d').department=photo;
    return commit(...args);
  };
  assert.equal(await c.saveDepartmentTaskAssignment('design',c.task,'d'),false);
  assert.equal(c.writes.length,0);
  assert.equal(c.task.assigneeId,'');
});

test('editing a task or subtask never carries the same executor across departments', () => {
  const c=fixture(), t=c.task;
  Object.assign(t,{parentTaskId:'P',assignee:'المدير',assigneeId:'manager'});
  const dep=c.fields.taskEditDepartment_T={value:design,addEventListener(_,fn){this.update=fn;}};
  const field=c.fields.taskEditAssignee_T={tagName:'SELECT',replaceChildren(...opts){this.options=opts;this.value=opts[0].value;}};
  c.mountTaskEditorAssignees(t);
  assert.equal(field.value,'manager');
  dep.value=photo;
  dep.update();
  assert.equal(field.options.length,1);
  assert.equal(field.value,'');
  field.value='p';
  assert.deepEqual({...c.readTaskEditorAssignment(t,dep,field)},{department:photo,assignee:'',assigneeId:'',changed:true});
  dep.value=design;
  dep.update();
  assert.equal(field.value,'manager');
  assert.equal(c.readTaskEditorAssignment(t,dep,field).changed,false);
});

test('saving notes in an old manager task leaves it queued until the executor is explicitly selected',()=>{
  const c=fixture(),t=c.task;
  Object.assign(t,{assigneeId:'manager',assignee:'المدير',pendingManagerDistribution:true});
  const read=value=>c.readTaskEditorAssignment(t,{value:design},{tagName:'SELECT',value});
  assert.equal(c.taskEditorCurrentAssignee(t),'');
  assert.equal(read('').changed,false);
  assert.equal(read('manager').assignmentMode,'manager_self');
  assert.equal(read('d').assignmentMode,'manager_assigned');
});

test('shared units cannot switch departments and administration still receives a direct assignment', async () => {
  const c=fixture(), t=c.task;
  c.fields.managerTransferDept_T={value:photo};
  t.sharedDistributionChild=true;
  assert.equal(await c.managerTransferTask('T','box',design),false);
  assert.equal(c.readTaskEditorAssignment(t,{value:photo},{tagName:'SELECT',value:'p'}),null);
  assert.equal(c.writes.length,0);
  t.sharedDistributionChild=false;
  c.fields.managerTransferDept_T.value=admin;
  c.fields.managerTransferAdmin_T={value:'a'};
  assert.equal(await c.managerTransferTask('T','box',design),true);
  assert.equal(t.assigneeId,'a');
  assert.equal(t.assignmentMode,'direct');
});
