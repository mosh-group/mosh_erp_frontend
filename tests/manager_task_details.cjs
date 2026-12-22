const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'../js',name),'utf8');
const core=read('02-mosh-core-runtime-14.js'),auth=read('43-mosh-auth-v37-js.js');
function fixture(){
 const task={id:'T',department:'المونتاج',status:'in_progress',employeeState:'new',assigneeId:'manager'};
 const c={state:{salesTasks:[task]},activeTaskViewContext:{source:'employee'},task,
  MoshApi:{user:{employeeId:'manager'}},MoshAuth37:{departmentApp:d=>d==='المونتاج'?'editing':'design',canModule:()=>true},
  staffManagesDepartment:(id,dep)=>id==='manager'&&dep==='المونتاج',socialAssignmentLocked:t=>!!(t.socialFlow||t.legacySocialStage),
  taskManagerControlsHtml:()=>'<manager-controls>',taskSupportRequestsHtml:()=>'<support>',taskRunningChatHtml:()=>'<chat>',
  deptApp:d=>d==='المونتاج'?'editing':'design'};
 c.window=c;
 vm.runInNewContext(core.slice(core.indexOf('function canManageTaskFromDetails('),core.indexOf('async function renderAllTasks(')),c);
 vm.runInNewContext(auth.slice(auth.indexOf('function taskManagerControlApp('),auth.indexOf('function refreshPermissions(')),c);
 return c;
}
test('effective manager gets department controls from My Tasks and general details, independent of home department',()=>{
 const c=fixture();
 for(const source of ['employee','all','department']){
  c.activeTaskViewContext.source=source;
  assert.match(c.taskWorkflowPanelHtml(c.task,'overlay'),/manager-controls/);
 }
 c.activeTaskViewContext.source='workproof';
 assert.doesNotMatch(c.taskWorkflowPanelHtml(c.task,'overlay'),/manager-controls/);
});
test('ordinary employee, other manager, personal, social, archived and completed tasks do not gain controls',()=>{
 const c=fixture();
 c.MoshApi.user.employeeId='staff';assert.equal(c.canManageTaskFromDetails(c.task),false);
 c.MoshApi.user.employeeId='manager';
 for(const patch of [{department:'التصميم'},{status:'completed'},{deletedAt:'now'},{archivedAt:'now'},
  {socialFlow:{stage:'production'}},{legacySocialStage:'production'},{sharedDistributionRoot:true},{sharedTeamContainer:true}]){
  assert.equal(c.canManageTaskFromDetails({...c.task,...patch}),false);
 }
 c.MoshPersonalTask={isPersonal:()=>true};assert.equal(c.canManageTaskFromDetails(c.task),false);
 delete c.MoshPersonalTask;c.MoshAuth37.canModule=()=>false;assert.equal(c.canManageTaskFromDetails(c.task),false);
});
test('manager action permissions follow the task, including the team dialog over Dashboard',()=>{
 const c=fixture();
 const control={closest:selector=>selector==='.task-manager-controls'?{dataset:{taskManagerId:'T'}}:null};
 assert.equal(c.taskManagerControlApp(control,'dashboard'),'editing');
 c.MoshSharedDistribution32={assignmentTaskId:()=> 'T'};
 assert.equal(c.taskManagerControlApp({closest:selector=>selector==='#sd32Modal'?{}:null},'design'),'editing');
 c.MoshApi.user.employeeId='staff';assert.equal(c.taskManagerControlApp(control,'dashboard'),'dashboard');
 assert.equal(c.taskManagerControlApp({closest:()=>null},'design'),'design');
});
