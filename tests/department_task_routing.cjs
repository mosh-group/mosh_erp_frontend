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
