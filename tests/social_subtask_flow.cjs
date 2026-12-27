const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const receipts = require('../js/53-mosh-task-receipts-model.js');

const src = fs.readFileSync(path.resolve(__dirname, '../js/social-subtasks.js'), 'utf8');
const social = 'التسويق';
function load() {
  const ui = {E:String};
  const window = {Mosh34:ui,MoshApi:{}};
  const managers = {[social]:'manager','التصوير':'photo-manager'};
  const ctx = {window,document:{addEventListener(){}},effectiveDepartmentManagers:()=>managers,state:{salesTasks:[]}};
  vm.runInNewContext(src+'\n',ctx);
  const flow = window.MoshSocialSubtask;
  function actor(employeeId,canUseKeyAccountFlow=false) {
    window.MoshApi.user = {employeeId,canUseKeyAccountFlow};
  }
  function task(stage, assigneeId, ids=[]) {
    const t = {id:'T1',_version:3,status:'in_progress',employeeState:'new',department:social,assigneeId,
      socialFlow:{stage,keyAccountIds:ids}};
    ctx.state.salesTasks=[t];
    return t;
  }
  return {ctx,window,ui,flow,actor,task,managers};
}

test('the current marketing manager distributes and approves in separate stages',()=>{
  const {flow,task,actor,managers} = load();
  const t = task('distribution','manager');
  actor('marketing');
  assert.equal(flow.entry(t),null);
  actor('manager');
  assert.match(flow.entry(t)[0],/توزيع/);
  assert.equal(flow.handoffOnly(t),true);
  t.socialFlow.stage='key_account';
  t.assigneeId='one';
  assert.match(flow.entry(t)[0],/تعديل التوزيع/);
  t.employeeState='received';
  assert.equal(flow.entry(t),null);
  const ready = task('approval','manager');
  assert.equal(flow.handoffOnly(ready),true);
  assert.match(flow.entry(ready)[0],/مراجعة النشر/);
  managers[social]='replacement';
  assert.equal(flow.entry(ready),null);
  actor('replacement');
  assert.match(flow.button(ready,'test'),/data-social-open="T1"/);
  actor('publisher');
  assert.equal(flow.entry(ready),null);
});

test('submitted legacy package items and pending requests stay transferable only by their owner',()=>{
  const {flow,task,actor} = load();
  const legacy = {id:42,status:'in_progress',employeeState:'submitted',assigneeId:'one',department:social,legacySocialStage:'key_account'};
  actor('one',true);
  assert.match(flow.button(legacy,'test'),/data-social-open="42"/);
  assert.equal(flow.handoffOnly(legacy),true);
  assert.match(flow.stage(legacy)[0],/اعتماد/);
  assert.equal(flow.entry({...legacy,keyAccountFlow:{status:'pending'}}),null);
  const review = task('approval','manager',['one']);
  review.socialFlow.keyAccountId='one';
  assert.equal(flow.queued(review),true);
  assert.match(flow.entry(review)[0],/تحويل/);
  actor('two',true);
  assert.equal(flow.entry(review),null);
  assert.equal(flow.entry(legacy),null);
  actor('manager');
  assert.match(flow.entry({...legacy,legacySocialStage:'approval'})[0],/مراجعة/);
});

test('client tracking is available again after the internal review and delivery',()=>{
  const {ctx,actor,window} = load();
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../js/mosh-key-account-flow.js'),'utf8'),ctx);
  actor('one',true);
  const button = followUp => window.MoshKeyAccountFlow.button({
    id:'T1',status:'in_progress',assigneeId:'one',department:social,followUp,keyAccountFlow:{status:'tracking'}
  });
  for (const stage of ['changes','review','final']) assert.equal(button({stage}),'');
  assert.equal(button({stage:'routed',requiresReview:true}),'');
  assert.ok(button({stage:'delivered'}));
});

test('a single owner records client approval separately without a manager request',()=>{
  const {ctx,actor,window,task} = load();
  const clientSrc=fs.readFileSync(path.resolve(__dirname,'../js/mosh-key-account-flow.js'),'utf8');
  vm.runInNewContext(clientSrc.replace('{available, button, open}', '{available, button, open, rowHtml}'),ctx);
  const client=window.MoshKeyAccountFlow;
  actor('one',true);
  const t=task('key_account','one',['one','two']);
  assert.equal(client.button(t),'');
  t.socialFlow.keyAccountIds=['one'];
  assert.match(client.button(t),/>موافقة العميل</);
  t.socialFlow.needsExecution=true;
  assert.equal(client.button(t),'');
  delete t.socialFlow;
  assert.equal(client.button({...t,employeeState:'submitted',legacySocialStage:'key_account'}),'');
  const row={id:'42',socialReview:true,flowStatus:'pending',actions:['approve']};
  for (const socialReview of [true,false]) {
    const pending=client.rowHtml({...row,socialReview});
    assert.match(pending,/تسجيل موافقة العميل/);
    assert.doesNotMatch(pending,/طلب اعتماد المدير|فراس/);
    const approved=client.rowHtml({...row,socialReview,flowStatus:'approved',actions:[]});
    assert.match(approved,/سُجّلت موافقة العميل/);
    assert.doesNotMatch(approved,/اعتماد المدير|فراس/);
  }
});

test('social assignment works for new staff without giving them client approval access',()=>{
  const {flow,task,window,ctx} = load();
  const clientSrc=fs.readFileSync(path.resolve(__dirname,'../js/mosh-key-account-flow.js'),'utf8');
  vm.runInNewContext(clientSrc,ctx);
  const t=task('key_account','one',['one','new']);
  window.MoshApi.user={employeeId:'new',canReceiveSocialTasks:true,canUseKeyAccountFlow:false};
  assert.equal(flow.queued(t),true);
  assert.match(flow.entry(t)[0],/تحويل/);
  t.assigneeId='new';
  t.socialFlow.keyAccountIds=['new'];
  assert.match(flow.entry(t)[0],/اعتماد/);
  assert.equal(window.MoshKeyAccountFlow.button(t),'');
  t.socialFlow.stage='approval';
  t.socialFlow.keyAccountId='new';
  t.assigneeId='manager';
  assert.match(flow.entry(t)[0],/تحويل/);
  window.MoshApi.user={employeeId:'new',canReceiveSocialTasks:false,canUseKeyAccountFlow:true};
  assert.equal(flow.entry(t),null);
  assert.equal(flow.queued(t),false);
});

test('both selected employees see one queued task, then only the claimant can route it',()=>{
  const {flow,task,actor} = load();
  const t = task('key_account','one',['one','two']);
  for (const id of ['one','two']) {
    actor(id,true);
    assert.ok(flow.queued(t));
    assert.ok(flow.handoffOnly(t));
    assert.match(flow.entry(t)[0],/تحويل/);
  }
  actor('one',false);
  assert.equal(flow.entry(t),null);
  actor('unselected',true);
  assert.equal(flow.entry(t),null);
  t.socialFlow.keyAccountIds=['two'];
  t.assigneeId='two';
  t.employeeState='received';
  actor('one',true);
  assert.equal(flow.entry(t),null);
  actor('two',true);
  assert.ok(flow.entry(t));
  assert.equal(flow.handoffOnly(t),false);
  assert.equal(flow.queued(t),false);
});

test('Marketing access follows the current assignment and does not grant department or approval rights',()=>{
  const {flow,task,window}=load();
  const user=window.MoshApi.user={employeeId:'two',canReceiveSocialTasks:true,canExecuteMarketingAssignment:true};
  const t=task('key_account','one',['one','two']);
  t.socialFlow.keyAccountId='one';
  assert.equal(flow.marketingAssignment(t),true);
  assert.equal(flow.marketingAssignment(t,'status'),false);
  assert.equal(flow.marketingAssignment({...t,employeeState:'received'}),false);
  t.socialFlow.keyAccountIds=['one'];
  assert.equal(flow.marketingAssignment(t),false);
  t.assigneeId='two';
  assert.equal(flow.marketingAssignment(t),false);
  t.socialFlow.keyAccountId='two';
  t.socialFlow.keyAccountIds=['two'];
  for(const action of ['view','details','status'])assert.equal(flow.marketingAssignment(t,action),true);
  for(const action of ['list','edit','assign','approve','attachments'])assert.equal(flow.marketingAssignment(t,action),false);
  for(const change of [{department:'النشر'},{deletedAt:'now'},{archivedAt:'now'},{status:'completed'},
    {assigneeId:'other'},{socialFlow:null}])assert.equal(flow.marketingAssignment({...t,...change}),false);
  for(const stage of ['distribution','production','production_review','publishing']){
    assert.equal(flow.marketingAssignment({...t,socialFlow:{...t.socialFlow,stage}}),false);
  }
  const legacy={...t,socialFlow:null,legacySocialStage:'key_account'};
  assert.equal(flow.marketingAssignment(legacy,'status'),true);
  assert.equal(flow.marketingAssignment({...legacy,assigneeId:'one'}),false);
  t.socialFlow.stage='requester_review';
  assert.equal(flow.marketingAssignment(t),true);
  assert.equal(flow.marketingAssignment(t,'status'),false);
  t.assigneeId='manager';
  assert.equal(flow.marketingAssignment(t),false);
  t.socialFlow.stage='approval';
  assert.equal(flow.marketingAssignment(t),true);
  assert.equal(flow.marketingAssignment(t,'status'),false);
  assert.equal(flow.marketingAssignment({...t,parentTaskId:'P'}),false);
  user.canReceiveSocialTasks=false;
  user.canUseKeyAccountFlow=true;
  assert.equal(flow.marketingAssignment(t),false);
  assert.equal(flow.marketingAssignment(legacy),false);
});

test('the tasks-only Marketing grant also opens ordinary assignments without exposing containers or unrelated work',()=>{
  const {flow,window}=load();
  const user=window.MoshApi.user={employeeId:'A',canReceiveSocialTasks:true,marketingTasksOnly:true};
  const t={status:'new',department:social,assigneeId:'A'};
  assert.equal(flow.marketingAssignment(t),true);
  assert.equal(flow.marketingAssignment(t,'status'),false);
  user.canExecuteMarketingAssignment=true;
  t.status='in_progress';
  assert.equal(flow.marketingAssignment(t,'status'),true);
  for (const action of ['list','create','edit','approve','assign']) assert.equal(flow.marketingAssignment(t,action),false);
  for (const change of [{department:'التصميم'},{assigneeId:'B'},{status:'completed'},{deletedAt:1},{archivedAt:1},
    {sharedDistributionRoot:true},{sharedTeamContainer:true},{sharedNodeType:'team'},{origin:'personal-task'},
    {socialMediaTask:true},{customerPackageId:'P'},{keyAccountFlow:{status:'pending'}},{socialFlow:{stage:'production'}}]) {
    assert.equal(flow.marketingAssignment({...t,...change}),false);
  }
  const legacy={status:'in_progress',department:social,employeeId:'A'};
  assert.equal(flow.marketingAssignment(legacy),true);
  assert.equal(flow.marketingAssignment(legacy,'status'),false);
  assert.equal(flow.marketingAssignment({...legacy,assigneeId:''}),false);
  user.marketingTasksOnly=false;
  assert.equal(flow.marketingAssignment(t),false);
});

test('only the assigned requester can review tracked work with current server actions',()=>{
  const {flow,window}=load();
  const user=window.MoshApi.user={employeeId:'A',canReceiveSocialTasks:true,marketingTasksOnly:true,canExecuteMarketingAssignment:true};
  const t={id:123,status:'in_progress',employeeState:'new',department:social,assigneeId:'A',
    keyAccountFlow:{status:'tracking',ownerEmployeeId:'A',destination:'design'},
    followUp:{stage:'review',senderId:'A',senderDepartment:social,workerId:'B',productionDepartment:'التصميم'},
    followUpActions:['request_changes']};
  for(const action of ['view','details'])assert.equal(flow.marketingAssignment(t,action),true);
  for(const action of ['status','assign','approve','edit','list','attachments'])assert.equal(flow.marketingAssignment(t,action),false);
  for(const change of [
    {assigneeId:'B'},{assigneeId:undefined,employeeId:'A'},{status:'new'},{status:'completed'},{archivedAt:1},{deletedAt:1},
    {pendingManagerDistribution:true},{followUpWaiting:true},{sharedTeamContainer:true},{customerPackageId:'P'},
    {sharedDistributionChild:true},{sharedRootTaskId:'P'},{sharedDistributionRoot:true},{socialMediaTask:true},
    {followUp:undefined},{followUpActions:[]},{followUpActions:undefined},{followUpActions:['approve_review']},
    {followUpActions:['reroute']},{followUpActions:'approve_review'},
    {followUp:{...t.followUp,senderId:'B'}},{followUp:{...t.followUp,senderDepartment:'التصوير'}},
    {followUp:{...t.followUp,stage:'final'}},{keyAccountFlow:{status:'pending'}},{keyAccountFlow:{status:'approved'}}
  ])assert.equal(flow.marketingAssignment({...t,...change}),false,JSON.stringify(change));
  for(const stage of ['returned','delivered']){
    const back={...t,followUp:{...t.followUp,stage},followUpActions:['reroute']};
    assert.equal(flow.marketingAssignment(back),true);
    assert.equal(flow.marketingAssignment(back,'status'),true);
    assert.equal(flow.marketingAssignment({...back,followUpActions:['request_changes']}),stage==='delivered');
    assert.equal(flow.marketingAssignment({...back,followUpActions:[]}),false);
  }
  for(const change of [{employeeId:'B'},{active:false},{mustChange:true},{marketingTasksOnly:false},{canReceiveSocialTasks:false}]){
    window.MoshApi.user={...user,...change};
    assert.equal(flow.marketingAssignment(t),false);
  }
});

test('a tracked handoff opens for the selected Marketing coworker, including a revision back to them',()=>{
  const {flow,window}=load();
  const user=window.MoshApi.user={employeeId:'B',canReceiveSocialTasks:true,marketingTasksOnly:true,canExecuteMarketingAssignment:true};
  const t={status:'in_progress',employeeState:'new',department:social,assignmentMode:'follow_up',assigneeId:'B',
    keyAccountFlow:{status:'tracking',ownerEmployeeId:'A'},handoffAvailable:true,followUpActions:[],
    followUp:{stage:'routed',senderId:'A',senderDepartment:social,productionDepartment:social,handoffFrom:{id:'A'}}};
  const revision={...t,followUp:{...t.followUp,stage:'changes',handoffFrom:undefined,workerId:'B'}};
  for (const task of [t,revision]) {
    for (const action of ['view','details','status']) assert.equal(flow.marketingAssignment(task,action),true);
    for (const action of ['edit','list','assign','approve']) assert.equal(flow.marketingAssignment(task,action),false);
    for (const change of [{assigneeId:'A'},{followUpWaiting:true},{pendingManagerDistribution:true},
      {handoffAvailable:false},{handoffAvailable:undefined},{assignmentMode:'manager'},
      {followUp:{...task.followUp,productionDepartment:'التصميم'}},{keyAccountFlow:{status:'pending'}}]) {
      assert.equal(flow.marketingAssignment({...task,...change}),false,JSON.stringify(change));
    }
  }
  assert.equal(flow.marketingAssignment({...t,followUp:{...t.followUp,handoffFrom:undefined}}),false);
  assert.equal(flow.marketingAssignment({...revision,followUp:{...revision.followUp,workerId:'C'}}),false);
  user.canExecuteMarketingAssignment=false;
  assert.equal(flow.marketingAssignment(t,'status'),false);
  user.employeeId='A';
  assert.equal(flow.marketingAssignment(t),false);
});

test('assigned Marketing tasks open from the inbox and notifications with the section hidden',()=>{
  const {flow,task,window,ctx}=load();
  const user=window.MoshApi.user={employeeId:'two',canReceiveSocialTasks:true,canExecuteMarketingAssignment:false};
  const t=task('key_account','one',['one','two']);
  t.socialFlow.keyAccountId='one';
  window.MoshAuth37={current:()=>user,canModule:()=>false};
  const mine=item=>flow.shared(item)?flow.queued(item):item.assigneeId===user.employeeId;
  window.MoshEmployeeTasks41={isMine:mine};
  const parts=(file,...ranges)=>{
    const code=fs.readFileSync(path.join(__dirname,'../js/'+file),'utf8');
    return ranges.map(([start,end])=>{
      const a=code.indexOf(start),b=code.indexOf(end,a);
      assert.ok(a>=0&&b>a,start);
      return code.slice(a,b);
    }).join('\n');
  };
  const checks=vm.runInNewContext([
    parts('54-mosh-task-inbox.js',['function allowed(t,action)','function myRows()'],['function actionHtml(','async function perform(']),
    parts('50-mosh-v47-employee-task-overlay-js.js',['function canDetails(','function ensure(']),
    parts('44-mosh-v38-my-tasks-enforcement-js.js',['function canOpenRow(','function rowActions(']),
    parts('r19-notifications.js',['function taskMine(','function scan(']),
    parts('56-mosh-workdesk.js',['function allowed(t)','function rows()']).replace('function allowed','function workdeskAllowed'),
    parts('task-workspace-08.js',['function workflowActions(','function syncWorkflowActions(']),
    '({allowed,canDetails,canOpenRow,taskMine,canViewTask,workdeskAllowed,workflowActions,nextReceiptAction,actionHtml})'
  ].join('\n'),{window,task:()=>ctx.state.salesTasks[0],user:()=>user,mine,own:mine,isMine:mine,
    taskApp:()=> 'marketing',app:()=> 'marketing',workflowApp:()=> 'marketing',all:()=>[],role:()=>'employee',
    deptMap:{[social]:'marketing'},str:String,text:String,model:receipts,busy:new Set(),errors:new Map()});
  const header=()=>Array.from(checks.workflowActions({id:t.id}),row=>row.kind);
  const access=expected=>{
    for(const open of [checks.taskMine,checks.canViewTask,item=>checks.allowed(item,'details'),
      item=>checks.canDetails('marketing',item),item=>checks.canOpenRow(item,'marketing')]){
      assert.equal(!!open(t),expected);
    }
  };
  access(true);
  assert.deepEqual(header(),['social']);
  assert.equal(checks.nextReceiptAction(t),'');
  t.assigneeId='two';
  t.socialFlow.keyAccountId='two';
  t.socialFlow.keyAccountIds=['two'];
  access(true);
  assert.equal(checks.workdeskAllowed(t),false);
  assert.match(checks.actionHtml(t),/data-social-open/);
  assert.doesNotMatch(checks.actionHtml(t),/data-emp48-action/);
  assert.deepEqual(header(),['social']);
  user.canExecuteMarketingAssignment=true;
  assert.equal(checks.workdeskAllowed(t),true);
  assert.equal(checks.nextReceiptAction(t),'receive');
  assert.deepEqual(header(),['social','receive']);
  t.socialFlow.stage='published';
  t.socialFlow.publishedAt='2026-12-20T08:11:55Z';
  access(true);
  assert.deepEqual(header(),['social']);
  assert.equal(checks.nextReceiptAction(t),'');
  assert.equal(checks.workdeskAllowed(t),false);
  assert.match(checks.actionHtml(t),/تم إنهاء والنشر/);
  assert.doesNotMatch(checks.actionHtml(t),/data-emp48-action/);
  t.assigneeId='one';
  t.socialFlow.keyAccountId='one';
  t.socialFlow.keyAccountIds=['one'];
  access(false);
  assert.equal(checks.workdeskAllowed(t),false);
  assert.deepEqual(header(),[]);
});

test('only the assigned worker can deliver to Marketing and existing publisher receipts still render',()=>{
  const {flow,task,actor} = load();
  const t = task('production','employee');
  t.department = 'التصوير';
  actor('employee');
  assert.equal(flow.entry(t)[0],'تسليم للتسويق');
  assert.equal(flow.handoffOnly(t),false);
  t.socialFlow.producerId='employee';
  assert.equal(flow.entry(t)[0],'تسليم للتسويق');
  t.socialFlow.revisionNote='تغيير لون الشعار';
  assert.match(flow.stage(t)[0],/للتعديل/);
  actor('photo-manager');
  assert.equal(flow.entry(t),null);
  assert.equal(flow.entry({...t,assigneeId:'photo-manager'}),null);
  actor('manager');
  assert.equal(flow.entry(t),null);
  const publishing = task('publishing','publisher');
  actor('publisher');
  assert.equal(flow.pending(publishing),true);
  assert.equal(flow.entry(publishing),null);
  const submit = t => receipts.message('submit',t,'actor','',()=> 'uuid').text;
  assert.match(submit(publishing),/إنهاء مهمة النشر/);
  assert.doesNotMatch(submit(publishing),/مراجعة/);
  assert.match(submit({}),/مراجعة المدير/);
  publishing.status = 'completed';
  assert.ok(!flow.stage(publishing));
});

function publishingTask(t) {
  t.department='النشر';
  t.assigneeId='publisher';
  t.socialFlow={stage:'publishing',publisherId:'publisher',keyAccountId:'requester',approvedBy:'manager',approvedAt:'2026-12-20T08:00:00Z'};
  return t;
}

test('direct social and package publications do not claim manager approval',()=>{
  const {flow,task,actor}=load();
  actor('publisher');
  for (const sent of ['directSentBy','packageSentBy']) {
    const t=publishingTask(task('publishing','publisher'));
    t.socialFlow={stage:'publishing',publisherId:'publisher',keyAccountId:'requester',[sent]:'sender'};
    assert.equal(flow.entry(t)[0],'إجراءات النشر');
    assert.equal(flow.stage(t)[0],'بانتظار النشر');
    assert.equal(flow.entry({...t,assigneeId:'other'}),null);
  }
});

test('a direct handoff replaces the old approval action for a marketing employee',()=>{
  const {flow,task,actor}=load();
  actor('one',true);
  const t={...task('key_account','one',['one']),handoffAvailable:true,keyAccountFlow:{status:'approved'}};
  assert.equal(flow.entry(t),null);
  assert.equal(flow.button(t),'');
  t.socialFlow.deliveredProduction={productionDepartment:'التصوير'};
  assert.equal(flow.entry(t),null);
  delete t.keyAccountFlow;
  assert.match(flow.entry(t)[0],/إجراءات التسويق/);
  assert.doesNotMatch(flow.button(t),/اعتماد/);
});

test('publishing distribution reminders use the handoff recipient picker',async()=>{
  const {flow,task,actor,window,managers}=load();
  managers['النشر']='manager';
  actor('manager');
  const t=task('production_assignment','manager');
  t.department='النشر';
  t.handoffAvailable=true;
  t.socialFlow.publishingQueue=true;
  assert.equal(flow.button(t),'');
  let opened;
  window.MoshTaskFollowUp={openPublishing:task=>{opened=task;}};
  await flow.open(t.id);
  assert.equal(opened,t);
});

test('the approved publisher can report without a timer, then only the Marketing owner can confirm',()=>{
  const {flow,task,actor,window}=load();
  const t=publishingTask(task('publishing','publisher'));
  actor('publisher');
  assert.equal(flow.entry(t)[0],'إجراءات النشر');
  for(const change of [{publisherId:'other'},{approvedBy:''},{approvedAt:''}])
    assert.equal(flow.entry({...t,socialFlow:{...t.socialFlow,...change}}),null);
  for(const change of [{department:social},{assigneeId:'someone'},{archivedAt:1},{deletedAt:1},{keyAccountFlow:{status:'pending'}}])
    assert.equal(flow.entry({...t,...change}),null);
  assert.equal(flow.pending({...t,origin:'personal-task',personalTaskKind:'publishing',socialFlow:null}),false);
  actor('requester',true);
  assert.equal(flow.entry(t),null);
  t.department=social;
  t.assigneeId='requester';
  t.socialFlow.stage='published';
  Object.assign(window.MoshApi.user,{canReceiveSocialTasks:true,canExecuteMarketingAssignment:true});
  assert.equal(flow.entry(t),null);
  Object.assign(t.socialFlow,{publishedAt:'2026-12-20T08:12:00Z',spentAmount:'0.00',currency:'USD'});
  assert.equal(flow.marketingAssignment(t),true);
  assert.equal(flow.marketingAssignment(t,'status'),false);
  assert.equal(flow.handoffOnly(t),true);
  assert.equal(flow.entry(t)[0],'تم إنهاء والنشر');
  assert.match(flow.stage(t)[0],/0\.00 USD/);
  for(const id of ['publisher','manager','someone']){
    window.MoshApi.user={employeeId:id,canReceiveSocialTasks:true};
    assert.equal(flow.entry(t),null);
    assert.equal(flow.entry({...t,assigneeId:id}),null);
  }
  window.MoshApi.user={employeeId:'requester',canReceiveSocialTasks:true};
  t.status='completed';
  t.socialFlow.stage='completed';
  assert.equal(flow.pending(t),false);
  assert.equal(flow.entry(t),null);
});

test('only pending production employees can deliver and the last one returns the task',()=>{
  const {flow,task,actor} = load();
  const t = task('production','A');
  t.department='التصوير';
  t.socialFlow.pendingProductionIds=['A','B'];
  for (const id of ['A','B']) {
    actor(id);
    assert.ok(flow.queued(t));
    assert.ok(flow.handoffOnly(t));
    assert.equal(flow.entry(t)[0],'تسليم حصتي');
  }
  actor('photo-manager');
  assert.equal(flow.entry(t),null);
  t.socialFlow.pendingProductionIds=['A'];
  actor('B');
  assert.equal(flow.queued(t),false);
  assert.equal(flow.entry(t),null);
  actor('A');
  assert.equal(flow.entry(t)[0],'تسليم للتسويق');
});

test('a team member sees only their own timer through the final delivery',()=>{
  const {flow,task,actor,window,ctx}=load();
  const t=task('production','A');
  Object.assign(t.socialFlow,{pendingProductionIds:['A','B'],productionTimers:{
    A:{state:'working',activeStartedAt:1700000000000,totalMs:2000}
  }});
  t.workTiming={totalMs:900000};
  window.MoshWorkdayModel50=require('../js/55-mosh-workday-model.js');
  window.MoshApi.serverNow=()=>1700000003000;
  ctx.MoshSocialSubtask=flow;
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../js/53-mosh-task-receipts-model.js'),'utf8'),ctx);
  const model=ctx.MoshReceiptModel49;
  actor('A');
  assert.match(flow.button(t,'test'),/00:00:05/);
  assert.equal(flow.myShare(t).command,'pause_share');
  assert.equal(model.category(t),'active');
  actor('B');
  assert.equal(model.category(t),'new');
  assert.equal(flow.myShare(t).command,'start_share');
  assert.match(flow.button(t,'test'),/00:00:00/);
  t.socialFlow.productionTimers.B={state:'paused',activeStartedAt:0,totalMs:65000};
  t.socialFlow.pendingProductionIds=['B'];
  assert.equal(model.category(t),'active');
  assert.equal(flow.myShare(t).command,'resume_share');
  assert.match(flow.button(t,'test'),/00:01:05/);
  assert.equal(t.employeeState,'new');
  actor('A');
  assert.equal(flow.myShare(t),null);
  assert.equal(flow.button(t,'test'),'');
  actor('outsider');
  assert.equal(flow.myShare(t),null);
  actor('B');
  for(const item of [{status:'completed'},{archivedAt:'2026-01-01'},{socialFlow:{stage:'production',producerId:'B'}}])
    assert.equal(flow.myShare({...t,...item}),null);
});

test('social handoff feedback passes both languages as text to the toast',async()=>{
  const {ctx,window,ui,actor,task} = load();
  const notices=[];
  window.MoshLanguage={uiCaption:(source,english)=>({source,english})};
  window.MoshUI19={toast:(...args)=>notices.push(args)};
  Object.assign(ui,{busy(){},close(){}});
  window.MoshApi.acceptServerChanges=()=>{};
  vm.runInNewContext(src.replace('= {pending,shared,queued,','= {finish,pending,shared,queued,'),ctx);
  const flow=window.MoshSocialSubtask;
  actor('one',true);
  const t=task('key_account','one',['one']);
  ctx.appIsDirty=true;
  await flow.open(t.id);
  assert.match(notices[0][0],/حفظ التعديلات/);
  assert.match(notices[0][1],/Finish saving/);
  ctx.appIsDirty=false;
  flow.finish({id:t.id,session:{}},{task:null},'route');
  assert.deepEqual(notices[1],['أُرسلت المهمة إلى مدير القسم لتوزيعها.','Task sent to the department manager for assignment.']);
});

test('a stale version, a session change or an unsaved edit cannot send a handoff',async()=>{
  const {ctx,window,ui,flow,actor,task} = load();
  actor('manager');
  const t=task('approval','manager');
  let reads=0,refreshes=0;
  const body={};
  const dialog={open:true,querySelector:()=>body,removeAttribute(){}};
  Object.assign(ui,{dialog:()=>dialog,snapshot:()=>window.MoshApi.user,guard(owner){
    if (owner!==window.MoshApi.user) throw new Error('session changed');
  },request:async()=>{reads++;return {id:t.id,version:2,stage:'approval',actions:['approve']};},
  commit:()=>assert.fail('stale task must not be sent')});
  window.MoshTaskInbox49={requestRefresh(){refreshes++;}};
  ctx.appIsDirty=true;
  await flow.open(t.id);
  assert.equal(reads,0);
  ctx.appIsDirty=false;
  await flow.open(t.id);
  assert.equal(refreshes,1);
  assert.match(body.innerHTML,/تغيّرت المهمة/);
  dialog.open=false;
  ui.dialog=()=>({...dialog,open:true});
  ui.request=async()=>{actor('stranger');return {id:t.id,version:3,stage:'approval',actions:['approve']};};
  await flow.open(t.id);
  assert.equal(refreshes,1);
  assert.doesNotMatch(body.innerHTML,/<form>/);
});

function handoffDialog() {
  const {ctx,ui,actor,task,flow,window}=load();
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../js/task-follow-up.js'),'utf8'),ctx);
  window.MoshApi.acceptServerChanges=()=>{};
  actor('manager');
  const item=task('distribution','manager');
  let result, form, fields, confirm, retry, onChange, selected;
  const reads=[], writes=[];
  const body={
    set innerHTML(html) {
      this.html=html;
      if(!html.includes('<form>')) return;
      selected=false;
      retry={};
      fields={projection:{},querySelector(selector){
        if(selector==='[data-social-department-manager]') return this.projection;
        if(selector==='[data-publishing-projection]' && this.innerHTML.includes('data-publishing-projection'))
          return this.projection;
        if(selector==='fieldset' && this.innerHTML.includes('<fieldset'))
          return {addEventListener(event,callback){onChange=callback;}};
        if(selector==='input:checked' && selected) return {value:selected};
        return null;
      }};
      confirm={};
      const commands=Array.from(html.matchAll(/data-social-command="([^"]+)"/g),([,socialCommand])=>({dataset:{socialCommand},setAttribute(){}}));
      const input=()=>({value:'',setCustomValidity(text){this.error=text;}});
      const elements={note:input(),employeeId:input(),department:input(),spentAmount:input(),currency:{value:'USD'}};
      const noteField={querySelector:()=>({})};
      form={elements,reportValidity:()=>!elements.note.error && (!fields.innerHTML.includes('name="spentAmount"') || !elements.spentAmount.error)
        && (!fields.innerHTML.includes('name="employeeId"') || !!elements.employeeId.value),
        querySelector:key=>({
          '[data-social-fields]':fields,'[type=submit]':confirm,'[data-social-note]':noteField,
          '[data-refresh-marketing]':fields.innerHTML?.includes('data-refresh-marketing') ? retry : null
        })[key],querySelectorAll:selector=>selector==='[data-social-command]'?commands:selector.includes('checked') && selected
          ? (Array.isArray(selected)?selected:[selected]).map(value=>({value})) : []};
    },
    querySelector:key=>key==='form' ? form : null
  };
  const dialog={open:true,removeAttribute(){},querySelector:key=>key==='[data-social-handoff]'?body:null};
  Object.assign(ui,{snapshot:()=>({}),guard(){},busy(){},dialog:()=>dialog,
    request:async(path,opts)=>{reads.push([path,opts.cache]);return {id:item.id,version:3,stage:'distribution',actions:['distribute'],...result};},
    commit:async(holder,path,input)=>{writes.push(input);return {id:item.id,task:null};},
    close(){dialog.open=false;},error(node,error){throw error;}});
  return {item,reads,writes,flow,body,dialog,window,get fields(){return fields;},get confirm(){return confirm;},get form(){return form;},
    open(data,initialCommand){result=data;return flow.open(item.id,undefined,initialCommand);},retry(data){result=data;return retry.onclick();},
    change(command){form.querySelectorAll('[data-social-command]').find(b=>b.dataset.socialCommand===command).onclick();},
    async submit(){form.onsubmit({preventDefault(){}});await new Promise(resolve=>setImmediate(resolve));},
    choose(id){selected=id;onChange();}};
}

async function publicationDialog(currency,packageBudget) {
  const f=handoffDialog();
  publishingTask(f.item);
  f.window.MoshApi.user={employeeId:'publisher'};
  await f.open({...f.item.socialFlow,currency,packageBudget,actions:['publish','publish_return']});
  return f;
}

test('publishing validates spend as decimal text, locks package currency and allows an explicit zero',async()=>{
  const f=await publicationDialog('SYP');
  assert.match(f.fields.innerHTML,/name="spentAmount"/);
  assert.match(f.fields.innerHTML,/SYP/);
  assert.doesNotMatch(f.fields.innerHTML,/name="currency"/);
  assert.match(f.body.html,/إرجاع للتعديل/);
  assert.equal(f.confirm.innerHTML,'تم النشر');
  for(const value of ['', '   ','-1','1.234','1000000000000','1e2','NaN','3,000']) {
    f.form.elements.spentAmount.value=value;
    await f.submit();
    assert.equal(f.writes.length,0,value);
    assert.ok(f.form.elements.spentAmount.error);
  }
  f.form.elements.spentAmount.value='0';
  await f.submit();
  assert.deepEqual(JSON.parse(JSON.stringify(f.writes)),[{version:3,command:'publish',spentAmount:'0',currency:'SYP'}]);
  assert.equal(f.dialog.open,false);
});

test('a publisher can hand off to one other publisher without recording publication or spending',async()=>{
  const f=handoffDialog();
  publishingTask(f.item);
  f.window.MoshApi.user={employeeId:'publisher'};
  await f.open({...f.item.socialFlow,actions:['publish','publish_transfer','publish_return'],
    publishers:[{id:'publisher',name:'Current publisher'},{id:'other',name:'Other publisher'}]});
  assert.match(f.body.html,/تحويل لموظف نشر/);
  f.change('publish_transfer');
  assert.match(f.fields.innerHTML,/<select required name="employeeId"/);
  assert.doesNotMatch(f.fields.innerHTML,/value="publisher"|type="checkbox"|spentAmount|name="currency"/);
  assert.match(f.fields.innerHTML,/value="other"/);
  assert.match(f.fields.innerHTML,/مع مرفقاتها/);
  assert.doesNotMatch(f.fields.innerHTML,/اعتمادها/);
  await f.submit();
  assert.equal(f.writes.length,0);
  f.form.elements.employeeId.value='other';
  f.form.elements.note.value='  يرجى النشر  ';
  f.form.elements.spentAmount.value='25';
  await f.submit();
  assert.deepEqual(JSON.parse(JSON.stringify(f.writes)),[{version:3,command:'publish_transfer',employeeId:'other',note:'يرجى النشر'}]);
  assert.equal(f.dialog.open,false);
});

test('an empty publishing roster disables transfer while keeping publication available',async()=>{
  const f=handoffDialog();
  publishingTask(f.item);
  f.window.MoshApi.user={employeeId:'publisher'};
  await f.open({...f.item.socialFlow,actions:['publish','publish_transfer','publish_return'],publishers:[]});
  f.change('publish_transfer');
  assert.equal(f.confirm.disabled,true);
  assert.match(f.fields.innerHTML,/لا يوجد موظف نشر آخر/);
  f.change('publish');
  assert.equal(f.confirm.disabled,false);
  f.form.elements.spentAmount.value='0';
  await f.submit();
  assert.equal(f.writes[0].command,'publish');
});

test('an older server does not expose a publishing transfer that it has not authorized',async()=>{
  const f=await publicationDialog('USD');
  assert.doesNotMatch(f.body.html,/data-social-command="publish_transfer"/);
  assert.match(f.body.html,/data-social-command="publish_return"/);
});

test('non-package publishing allows currency selection and accepts Arabic and Western decimal input',async()=>{
  for (const [value,expected] of [['١٢٫٥٠','12.50'],['۰٫۲','0.2'],['999999999999.99','999999999999.99']]) {
    const f=await publicationDialog(null);
    assert.match(f.fields.innerHTML,/name="currency"[^>]*><option value="USD"/);
    assert.doesNotMatch(f.fields.innerHTML,/data-publishing-projection|باقي/);
    f.form.elements.currency.value='AED';
    f.form.elements.spentAmount.value=value;
    await f.submit();
    assert.deepEqual(JSON.parse(JSON.stringify(f.writes)),[{version:3,command:'publish',spentAmount:expected,currency:'AED'}]);
  }
});

test('the publisher sees the actual balance and a non-blocking projected overrun without posting derived values',async()=>{
  const f=await publicationDialog('USD',{budget:'1000.00',spentAmount:'300.00',remainingAmount:'700.00',currency:'USD'});
  assert.match(f.fields.innerHTML,/باقي.*700\.00 USD.*من أصل.*1000\.00 USD/);
  const amount=f.form.elements.spentAmount;
  const preview=value=>{amount.value=value;amount.oninput();return f.fields.projection.innerHTML;};
  assert.match(preview('699.99'),/المتبقي بعد النشر.*0\.01 USD/);
  assert.match(preview('700'),/المتبقي بعد النشر.*0\.00 USD/);
  preview('-1');
  assert.equal(f.fields.projection.hidden,true);
  assert.match(preview('700.01'),/سيتجاوز.*0\.01 USD/);
  assert.equal(f.fields.projection.hidden,false);
  assert.equal(f.confirm.disabled,false);
  await f.submit();
  assert.deepEqual(JSON.parse(JSON.stringify(f.writes)),[{version:3,command:'publish',spentAmount:'700.01',currency:'USD'}]);
});

test('an older server without a Marketing roster still gets a reason and no recipient or spend',async()=>{
  const f=await publicationDialog('USD');
  f.form.elements.spentAmount.value='2.00';
  f.change('publish_return');
  assert.equal(f.confirm.innerHTML,'إرجاع للتعديل في التسويق');
  assert.doesNotMatch(f.fields.innerHTML,/spentAmount|employeeId/);
  const note=f.form.elements.note;
  assert.equal(note.required,true);
  note.value='  ';note.oninput();
  await f.submit();
  assert.equal(f.writes.length,0);
  note.value='  الفيديو لا يفتح  ';note.oninput();
  await f.submit();
  assert.deepEqual(JSON.parse(JSON.stringify(f.writes)),[{version:3,command:'publish_return',note:'الفيديو لا يفتح'}]);
});

const marketingRoster = [{id:'alternate',name:'سارة'},{id:'requester',name:'تقى'}];
async function marketingReturnDialog(marketingEmployees,initial='publish_return') {
  const f=handoffDialog();
  publishingTask(f.item);
  f.window.MoshApi.user={employeeId:'publisher'};
  const data={...f.item.socialFlow,actions:['publish','publish_transfer','publish_return'],currency:'USD',
    publishers:[{id:'other',name:'موظف نشر آخر'}],marketingEmployees,requesterName:'تقى'};
  await f.open(data,initial);
  return {f,data};
}

test('a return preselects the original Marketing requester by id and sends only the required reason',async()=>{
  const {f}=await marketingReturnDialog(marketingRoster);
  assert.match(f.fields.innerHTML,/موظف التسويق المستلم/);
  assert.match(f.fields.innerHTML,/<select required name="employeeId"/);
  assert.match(f.fields.innerHTML,/سارة.*تقى/);
  assert.match(f.fields.innerHTML,/إعادة إرسالها للنشر/);
  assert.doesNotMatch(f.fields.innerHTML,/اعتماد مدير التسويق/);
  assert.doesNotMatch(f.fields.innerHTML,/multiple|checkbox|name="department"|موظف نشر آخر|spentAmount|name="currency"/);
  assert.equal(f.form.elements.employeeId.value,'requester');
  const note=f.form.elements.note;
  note.value='  ';note.oninput();
  await f.submit();
  assert.deepEqual(f.writes,[]);
  note.value='  عدّل القياس  ';note.oninput();
  await f.submit();
  assert.deepEqual(JSON.parse(JSON.stringify(f.writes)),[{version:3,command:'publish_return',note:'عدّل القياس'}]);
});

test('a publisher may choose a single alternate without leaking the publishing transfer recipient, note or spend',async()=>{
  const {f}=await marketingReturnDialog(marketingRoster,'publish_transfer');
  const {employeeId,note,spentAmount}=f.form.elements;
  employeeId.value='other';
  note.value='رسالة النشر';
  spentAmount.value='99';
  f.change('publish_return');
  assert.equal(note.value,'');
  assert.equal(employeeId.value,'requester');
  note.value='  تعديل الفيديو  ';note.oninput();
  employeeId.value='other';
  await f.submit();
  assert.deepEqual(f.writes,[],'a publisher is not an eligible Marketing recipient');
  employeeId.value='alternate';
  f.change('publish_transfer');
  assert.equal(note.value,'رسالة النشر');
  assert.equal(employeeId.value,'other');
  f.change('publish_return');
  assert.equal(employeeId.value,'alternate');
  await f.submit();
  assert.deepEqual(JSON.parse(JSON.stringify(f.writes)),[{version:3,command:'publish_return',employeeId:'alternate',note:'تعديل الفيديو'}]);
});

test('an explicit empty roster blocks returns, and a newly eligible alternate must be selected deliberately',async()=>{
  const {f,data}=await marketingReturnDialog([]);
  assert.equal(f.confirm.disabled,true);
  assert.match(f.fields.innerHTML,/لا يوجد موظف تسويق متاح/);
  f.form.elements.note.value='تصحيح المقاس';f.form.elements.note.oninput();
  await f.submit();
  assert.deepEqual(f.writes,[]);
  await f.retry({...data,marketingEmployees:[null,marketingRoster[0]]});
  assert.match(f.fields.innerHTML,/المرسل الأصلي غير متاح/);
  assert.equal(f.form.elements.employeeId.value,'');
  assert.equal(f.form.elements.note.value,'تصحيح المقاس');
  await f.submit();
  assert.deepEqual(f.writes,[]);
  f.form.elements.employeeId.value='alternate';
  await f.submit();
  assert.deepEqual(JSON.parse(JSON.stringify(f.writes)),[{version:3,command:'publish_return',employeeId:'alternate',note:'تصحيح المقاس'}]);
});

test('only completion is submitted after review of returned publishing details on the same task',async()=>{
  for(const spentAmount of [undefined,'0.00','12.50']){
    const f=handoffDialog();
    f.item.assigneeId='requester';
    f.item.socialFlow={stage:'published',publishedAt:'2026-12-20T08:12:00Z',publisherName:'فراس',
      publisherId:'publisher',keyAccountId:'requester',currency:'USD',spentAmount};
    f.window.MoshApi.user={employeeId:'requester',canReceiveSocialTasks:true};
    const packageBudget={budget:'10.00',remainingAmount:'-2.50',spentAmount:'12.50',currency:'USD'};
    await f.open({...f.item.socialFlow,actions:['complete'],packageBudget:spentAmount==='12.50'?packageBudget:null});
    assert.deepEqual(f.reads,[['/r34/social-subtasks/T1','no-store']]);
    if(spentAmount===undefined){
      assert.match(f.body.html,/تغيّرت المهمة/);
      assert.doesNotMatch(f.body.html,/<form>/);
      continue;
    }
    assert.match(f.body.html,/فراس/);
    assert.ok(f.fields.innerHTML.includes(spentAmount+' USD'));
    if(spentAmount==='12.50') assert.match(f.fields.innerHTML,/تجاوزت الباقة ميزانيتها.*2\.50 USD.*10\.00 USD/);
    assert.doesNotMatch(f.fields.innerHTML,/<input/);
    assert.equal(f.confirm.innerHTML,'تم إنهاء والنشر');
    await f.submit();
    assert.deepEqual(JSON.parse(JSON.stringify(f.writes)),[{version:3,command:'complete'}]);
  }
});

test('a package reel reloads Marketing employees without losing the manager’s note or using stale recipients',async()=>{
  const f=handoffDialog();
  await f.open({marketingEmployees:[],marketingAvailability:'no_linked_account',keyAccounts:[{id:'wrong',name:'غير متاح'}]});
  assert.match(f.body.html,/بانتظار توزيع مدير التسويق/);
  assert.match(f.fields.innerHTML,/حسابات دخول/);
  assert.doesNotMatch(f.fields.innerHTML,/wrong|كي أكاونت/i);
  assert.equal(f.confirm.disabled,true);
  f.form.elements.note.value='مراجعة الريل';
  await f.retry({marketingEmployees:[null,{id:'new',name:'موظف جديد'}],keyAccounts:[]});
  assert.equal(f.reads.length,2);
  for(const read of f.reads) assert.deepEqual(read,['/r34/social-subtasks/T1','no-store']);
  assert.match(f.fields.innerHTML,/موظف جديد/);
  assert.equal(f.form.elements.note.value,'مراجعة الريل');
  assert.equal(f.confirm.disabled,true);
  assert.equal(f.writes.length,0);
  f.choose('new');
  assert.equal(f.confirm.disabled,false);
  f.form.onsubmit({preventDefault(){}});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(f.dialog.open,false);
  assert.deepEqual(JSON.parse(JSON.stringify(f.writes)),[{version:3,command:'distribute',employeeIds:['new'],note:'مراجعة الريل'}]);
});

test('an older server can populate the directory and refresh cannot silently accept a changed task',async()=>{
  const f=handoffDialog();
  await f.open({keyAccounts:[{id:'one',name:'ريم'}]});
  assert.match(f.fields.innerHTML,/ريم/);
  const changed=handoffDialog();
  await changed.open({marketingEmployees:[],marketingAvailability:'no_staff'});
  assert.match(changed.fields.innerHTML,/الموارد البشرية/);
  changed.item._version=4;
  await changed.retry({version:4,marketingEmployees:[{id:'one',name:'ريم'}]});
  assert.match(changed.body.html,/تغيّرت المهمة/);
  assert.equal(changed.writes.length,0);
});

test('a reserved publishing account is distinguished from a legacy permission response',()=>{
  const {flow}=load();
  assert.match(flow.rosterHint({marketingAvailability:'publishing_account'})[0],/للنشر/);
  assert.match(flow.rosterHint({marketingAvailability:'access_denied'})[0],/صلاحية/);
});

test('command bodies preserve the task version and use employee IDs for distribution, return and publishing',()=>{
  const {ctx}=load();
  // Exercise the same private payload builder used on form submit.
  vm.runInNewContext(src.replace('= {pending,shared,queued,','= {payload,pending,shared,queued,'),ctx);
  const {payload}=ctx.window.MoshSocialSubtask;
  const data={version:7,walid:{department:'التصميم',id:'W'}};
  const form={elements:{note:{value:'   note   '},department:{value:'المونتاج'},employeeId:{value:'E'},manager:{checked:false}},
    querySelectorAll:()=>[{value:'one'},{value:'two'}]};
  const body=command=>JSON.parse(JSON.stringify(payload(data,form,command)));
  assert.deepEqual(body('distribute'),{version:7,command:'distribute',employeeIds:['one','two'],note:'note'});
  assert.deepEqual(body('return'),{version:7,command:'return',employeeIds:['one','two'],note:'note'});
  assert.deepEqual(body('claim'),{version:7,command:'claim'});
  assert.deepEqual(body('route'),{version:7,command:'route',department:'المونتاج',note:'note'});
  data.canAssignTeam=true;
  assert.deepEqual(body('assign'),{version:7,command:'assign',employeeIds:['one','two'],note:'note'});
  assert.deepEqual(body('deliver'),{version:7,command:'deliver',note:'note'});
  form.querySelectorAll=()=>[{value:'E'}];
  assert.deepEqual(body('route'),{version:7,command:'route',department:'المونتاج',note:'note'});
  assert.deepEqual(body('assign'),{version:7,command:'assign',employeeIds:['E'],note:'note'});
  delete data.canAssignTeam;
  assert.deepEqual(body('assign'),{version:7,command:'assign',employeeId:'E',note:'note'});
  for (const command of ['send_requester','send_manager','revise','finalize']) {
    assert.deepEqual(body(command),{version:7,command,note:'note'});
  }
  form.querySelectorAll=()=>[{value:'one'}];
  assert.equal(body('return').employeeId,'one');
  assert.deepEqual(body('review'),{version:7,command:'review',note:'note'});
  form.elements.employeeId.value='publisher';
  assert.deepEqual(body('approve'),{version:7,command:'approve',employeeId:'publisher',note:'note'});
});

test('production manager steps follow current HR coverage, including old unassigned tasks',()=>{
  const {flow,task,actor,managers} = load();
  for (const [step,label] of [
    ['production_assignment',/إسناد/],['production',/إسناد/],
    ['production_review',/مراجعة/],['production_approval',/الاعتماد النهائي/]
  ]) {
    const t=task(step,step==='production'?'':'photo-manager');
    t.department='التصوير';
    managers[t.department]='photo-manager';
    assert.equal(flow.pending(t),true);
    assert.equal(flow.handoffOnly(t),true);
    for (const id of ['manager','worker','requester']) {
      actor(id,true);
      assert.equal(flow.entry(t),null);
      assert.equal(flow.queued(t),false);
    }
    actor('photo-manager');
    assert.match(flow.entry(t)[0],label);
    assert.equal(flow.queued(t),true);
    managers[t.department]='replacement';
    assert.equal(flow.entry(t),null);
    assert.equal(flow.queued(t),false);
    actor('replacement');
    assert.match(flow.entry(t)[0],label);
    assert.equal(flow.entry({...t,archivedAt:1}),null);
  }
});

test('manager shortcuts follow the sending person and current department until distribution only',()=>{
  const {flow,task,actor,managers}=load();
  const t=task('production_assignment','photo-manager');
  t.department='التصوير';
  t.socialFlow.keyAccountId='first';
  const buttons=()=>flow.button(t,'btn primary');
  actor('photo-manager');
  assert.match(buttons(),/data-social-initial-command="return_for_info"/);
  assert.match(buttons(),/data-social-initial-command="reroute"/);
  assert.equal(buttons().match(/primary/g).length,1);
  t.socialFlow.senderId='photo-manager';
  assert.doesNotMatch(buttons(),/return_for_info/);
  assert.match(buttons(),/reroute/);
  t.socialFlow.senderId='another-manager';
  managers[t.department]='new-manager';
  assert.equal(buttons(),'');
  actor('new-manager');
  assert.match(buttons(),/return_for_info/);
  t.socialFlow.stage='production';
  t.assigneeId='';
  assert.match(buttons(),/return_for_info/);
  t.assigneeId='worker';
  assert.doesNotMatch(buttons(),/return_for_info|reroute/);
  for (const stage of ['production_review','production_approval','publishing']) {
    t.socialFlow.stage=stage;
    assert.doesNotMatch(buttons(),/return_for_info|reroute/);
  }
});

test('return for information uses the sender and keeps the reason separate from assignment notes',async()=>{
  const f=handoffDialog();
  f.item.department='التصوير';
  f.window.MoshApi.user={employeeId:'photo-manager'};
  f.item.assigneeId='photo-manager';
  f.item.socialFlow={stage:'production_assignment',keyAccountId:'original'};
  await f.open({...f.item.socialFlow,requesterName:'صاحبة الطلب',actions:['assign','return_for_info','reroute'],
    employees:[],canAssignTeam:true},'return_for_info');
  assert.match(f.fields.innerHTML,/صاحبة الطلب/);
  const note=f.form.elements.note;
  note.value=' \u200b ';
  note.oninput();
  await f.submit();
  assert.deepEqual(f.writes,[]);
  note.value=' نحتاج القياس ';
  f.change('assign');
  assert.equal(note.value,'');
  note.value='ملاحظة للمنفذ';
  f.change('return_for_info');
  assert.equal(note.value,' نحتاج القياس ');
  await f.submit();
  assert.deepEqual({...f.writes[0]},{version:3,command:'return_for_info',note:'نحتاج القياس'});
});

test('missing information appears under follow-up until receipt, with escaped reason and no review lock',()=>{
  const {ctx,window,task,flow}=load();
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../js/task-follow-up.js'),'utf8'),ctx);
  const follow=window.MoshTaskFollowUp;
  const t=task('key_account','requester');
  Object.assign(t.socialFlow,{returnedForInfo:true,handoffNote:'مقاس <صورة>'});
  assert.equal(follow.category(t),'returned');
  assert.equal(follow.decision(t),false);
  assert.equal(flow.handoffOnly(t),false);
  assert.match(receipts.label(t),/معادة للمتابعة/);
  assert.match(flow.stage(t)[0],/معادة للمتابعة/);
  assert.equal(follow.label(t),flow.stage(t)[0]);
  for(const state of ['received','working','paused']){
    t.employeeState=state;
    assert.equal(follow.category(t),'');
    assert.equal(receipts.category(t),'active');
    assert.match(follow.summary(t),/مقاس &lt;صورة&gt;/);
  }
  t.employeeState='new';
  t.socialFlow={stage:'production_assignment',returnedForInfo:true,senderId:'mgr',handoffNote:'معلومة'};
  assert.equal(follow.category(t),'');
  assert.match(follow.summary(t),/معلومة/);
  t.socialFlow={stage:'production'};
  assert.equal(follow.summary(t),'');
  delete t.socialFlow;
  t.followUp={stage:'returned',returnedForInfo:true,needsExecution:true,requiresReview:true,note:'مقاس <صورة>'};
  t.followUpActions=['reroute'];
  assert.equal(follow.category(t),'returned');
  assert.equal(follow.blocksCompletion(t),true);
  assert.match(receipts.label(t),/معادة للمتابعة/);
  assert.match(follow.label(t),/معلومات ناقصة/);
  assert.match(follow.buttons(t),/تحويل المهمة/);
  t.employeeState='received';
  assert.equal(receipts.category(t),'active');
  assert.match(follow.summary(t),/مقاس &lt;صورة&gt;/);
});

test('only the current individual or last contributor can request missing information',async()=>{
  const f=handoffDialog();
  f.window.MoshApi.user={employeeId:'photo-manager'};
  const production={stage:'production',keyAccountId:'K',producerId:'photo-manager',directProduction:true};
  Object.assign(f.item,{assigneeId:'photo-manager',department:'التصوير',socialFlow:production});
  const shortcut=flow=>f.flow.button({...f.item,socialFlow:{...production,...flow}},'btn');
  const info=/data-social-initial-command="request_info"/;
  assert.match(shortcut({}),info);
  assert.match(shortcut({producerId:null,pendingProductionIds:['photo-manager']}),info);
  assert.doesNotMatch(f.flow.button({...f.item,employeeState:'submitted'},'btn'),info);
  for (const blocked of [{producerId:'other'},{keyAccountId:'photo-manager'},{stage:'production_review'},
    {stage:'production_approval'},{pendingProductionIds:['photo-manager','other']},{pendingProductionIds:['other']}])
    assert.doesNotMatch(shortcut(blocked),info);
  await f.open({...production,requesterName:'تقى',actions:['send_requester','send_manager','request_info']},'request_info');
  assert.match(f.fields.innerHTML,/تقى/);
  const note=f.form.elements.note;
  assert.ok(note.required);
  note.value=' \u200b ';
  note.oninput();
  await f.submit();
  assert.deepEqual(f.writes,[]);
  note.value='  نحتاج القياس  ';
  f.change('send_manager');
  assert.equal(note.value,'');
  f.change('request_info');
  assert.equal(note.value,'  نحتاج القياس  ');
  await f.submit();
  assert.deepEqual({...f.writes[0]},{version:3,command:'request_info',note:'نحتاج القياس'});
});

test('only the original Marketing employee can open revisions on legacy requester reviews',()=>{
  const {flow,task,actor} = load();
  const t=task('requester_review','one',['one']);
  t.socialFlow.keyAccountId='one';
  t.socialFlow.producerId='worker';
  t.socialFlow.productionDepartment='التصوير';
  assert.equal(flow.handoffOnly(t),true);
  actor('one',true);
  assert.match(flow.entry(t)[0],/مراجعة العمل/);
  assert.doesNotMatch(flow.button(t,'btn'),/النشر|التوزيع|قبول العمل/);
  for (const id of ['manager','photo-manager','two','worker']) {
    actor(id,true);
    assert.equal(flow.entry(t),null);
    assert.equal(flow.entry({...t,assigneeId:id}),null);
  }
  actor('one',false);
  assert.equal(flow.entry(t),null);
});

test('Marketing selects only a department and only the receiving manager selects execution employees',()=>{
  const {ctx}=load();
  vm.runInNewContext(src.replace('= {pending,shared,queued,','= {recipients,productionDetails,pending,shared,queued,'),ctx);
  const {recipients,productionDetails}=ctx.window.MoshSocialSubtask;
  let selected=[];
  const teamFields={addEventListener(event,fn){this.onchange=fn;}};
  const fields={querySelector:()=>teamFields},confirm={},noteTitle={},note={value:'   ',setCustomValidity(text){this.error=text;}};
  const noteField={querySelector:()=>noteTitle};
  const department={value:''};
  const form={elements:{note,department},querySelectorAll:()=>selected.map(value=>({value})),
    querySelector:key=>({'[data-social-fields]':fields,'[type=submit]':confirm,'[data-social-note]':noteField})[key]};
  const data={id:'A',departments:[{name:'التصميم',manager:{id:'W',name:'وليد'},employees:[]},
    {name:'المونتاج',manager:{id:'M',name:'مدير المونتاج'},employees:[]},{name:'التصوير',manager:null,employees:[]}],
    employees:[{id:'E',name:'مصمم'}],walid:{id:'W',name:'وليد'},publishers:[{id:'P',name:'فراس'}],
    productionDepartment:'التصميم',producerName:'المنفذ',requesterName:'الطالب'};
  recipients(form,data,'route');
  assert.match(fields.innerHTML,/name="department"/);
  for(const name of ['التصميم','المونتاج','التصوير']) assert.ok(fields.innerHTML.includes(name));
  assert.match(fields.innerHTML,/مدير القسم/);
  assert.doesNotMatch(fields.innerHTML,/name="employee|checkbox|مصمم|فراس/);
  assert.equal(confirm.disabled,true);
  department.value='التصميم'; department.onchange();
  assert.match(teamFields.innerHTML,/وليد/);
  assert.equal(confirm.disabled,false);
  department.value='المونتاج'; department.onchange();
  assert.match(teamFields.innerHTML,/مدير المونتاج/);
  assert.equal(confirm.disabled,false);
  department.value='التصوير'; department.onchange();
  assert.equal(confirm.disabled,true);
  assert.match(teamFields.innerHTML,/لا يوجد مدير متاح/);
  recipients(form,{...data,departments:[]},'route');
  assert.equal(confirm.disabled,true);
  assert.match(fields.innerHTML,/لا توجد أقسام/);
  // The new dialog can be published before the backend update: older servers already accept department-only routing.
  department.value='التصميم';
  recipients(form,{...data,departments:[{name:'التصميم',employees:[{id:'E',name:'مصمم'}]}]},'route');
  assert.equal(confirm.disabled,false);
  assert.doesNotMatch(fields.innerHTML,/checkbox|name="employee|مصمم/);
  recipients(form,data,'assign');
  assert.equal(confirm.disabled,false);
  assert.match(fields.innerHTML,/name="employeeId"/);
  assert.match(fields.innerHTML,/مصمم/);
  assert.doesNotMatch(fields.innerHTML,/checkbox|multiple|فراس|وليد/);
  recipients(form,{employees:[]},'assign');
  assert.equal(confirm.disabled,true);
  const teamData={...data,canAssignTeam:true,employees:[{id:'E',name:'مصمم'},{id:'E2',name:'مصمم ثان'}]};
  recipients(form,teamData,'assign');
  assert.equal(confirm.disabled,true);
  assert.match(fields.innerHTML,/name="employeeIds"/);
  assert.match(fields.innerHTML,/مصمم ثان/);
  assert.doesNotMatch(fields.innerHTML,/name="department"|فراس|وليد/);
  for(const ids of [['E'],['E','E2']]) {
    selected=ids; teamFields.onchange();
    assert.equal(confirm.disabled,false);
  }
  selected=['outsider']; teamFields.onchange(); assert.equal(confirm.disabled,true);
  selected=[]; teamFields.onchange(); assert.equal(confirm.disabled,true);
  recipients(form,{...teamData,employees:[]},'assign');
  assert.equal(confirm.disabled,true);
  assert.match(fields.innerHTML,/لا يوجد موظفون متاحون/);
  recipients(form,data,'revise');
  assert.equal(note.required,true);
  assert.ok(note.error);
  assert.match(noteTitle.innerHTML,/إلزامي/);
  note.value='عدّل التصميم';
  note.oninput();
  assert.equal(note.error,'');
  data.handoffNote='ملاحظات إضافية';
  assert.ok(productionDetails(data,{socialFlow:{}}).includes(data.handoffNote));
  const details=productionDetails(data,{socialFlow:{revisionNote:note.value}});
  assert.ok(!details.includes(data.handoffNote));
  const reassigned=productionDetails({...data,revisionNote:note.value},{socialFlow:{}});
  assert.ok(reassigned.includes(note.value) && reassigned.includes(data.handoffNote));
  const duplicate=productionDetails({...data,revisionNote:data.handoffNote},{socialFlow:{}});
  assert.equal(duplicate.split(data.handoffNote).length,2);
  for (const value of [data.productionDepartment,data.producerName,data.requesterName,note.value]) assert.ok(details.includes(value));
  for (const extra of [{productionIds:['A','B']},{revisionEmployees:[{id:'A',name:'مصمم'}]}]) {
    assert.ok(!productionDetails({...data,...extra},{socialFlow:{}}).includes(data.producerName));
  }
  note.value='';
  for(const command of ['send_requester','send_manager','finalize']) {
    recipients(form,data,command);
    assert.equal(note.required,false);
    assert.equal(note.error,'');
    assert.equal(confirm.disabled,false);
    assert.doesNotMatch(fields.innerHTML,/select|input|checkbox/);
  }
  recipients(form,{...data,directProduction:true},'deliver');
  assert.match(fields.innerHTML,/آخر حصة.*مباشرةً إلى موظف التسويق/);
  assert.doesNotMatch(fields.innerHTML,/الاعتماد النهائي|مدير القسم المنفّذ/);
  recipients(form,{...data,directProduction:true},'send_requester');
  assert.match(fields.innerHTML,/مباشرةً إلى موظف التسويق/);
  assert.doesNotMatch(fields.innerHTML,/الاعتماد النهائي|مدير القسم المنفّذ/);
});

function productionReview(stage,extra={}) {
  const f=handoffDialog();
  const requester=stage==='requester_review';
  const owner=requester?'one':'photo-manager';
  f.window.MoshApi.user={employeeId:owner,canReceiveSocialTasks:requester};
  Object.assign(f.item,{department:requester?social:'التصوير',assigneeId:owner,
    socialFlow:{stage,keyAccountId:'one',productionDepartment:'التصوير',directProduction:true,...extra}});
  const actions=requester?['revise']:['finalize','revise'];
  return {f,open:options=>f.open({...f.item.socialFlow,actions,...options})};
}

function deliveredSocial(production={producerId:'A'}) {
  const f=handoffDialog();
  f.window.MoshApi.user={employeeId:'one',canReceiveSocialTasks:true};
  Object.assign(f.item,{department:social,assigneeId:'one',socialFlow:{stage:'key_account',keyAccountId:'one',keyAccountIds:['one'],
    deliveredProduction:{productionDepartment:'التصوير',directProduction:true,...production}}});
  return f;
}

test('a same-task employee is identified by department and id, not display name or latest department',async()=>{
  const a={id:'D',name:'أحمد <أ>',department:'التصميم'};
  const transferEmployees=[a,{...a,id:'P',department:'التصوير'},a,{...a,department:'النشر'},null];
  const departments=[{name:'التصوير',manager:{name:'مدير التصوير'}}];
  for (const direct of [true,false]) {
    const f=deliveredSocial();
    delete f.item.socialFlow.deliveredProduction;
    Object.assign(f.item.socialFlow,{needsExecution:true,returnedForInfo:true});
    assert.equal(f.flow.entry(f.item)[0],'تحويل المهمة');
    await f.open({...f.item.socialFlow,actions:['route'],transferEmployees,departments});
    assert.doesNotMatch(f.fields.innerHTML,/<أ>|النشر/);
    assert.match(f.fields.innerHTML,/أحمد &lt;أ&gt; — التصميم/);
    const menu=f.window.MoshTaskFollowUp.transferMenu(transferEmployees,[]);
    assert.equal(menu.people.size,2);
    const choice=f.form.elements.department;
    choice.value='employee:invalid';
    choice.onchange();
    assert.ok(f.confirm.disabled);
    choice.value=Array.from(menu.people.keys())[0];
    choice.onchange();
    assert.match(f.fields.projection.innerHTML,/إرسال مباشر/);
    if (!direct) {
      choice.value='التصوير';
      choice.onchange();
      assert.match(f.fields.projection.innerHTML,/مدير التصوير/);
    }
    await f.submit();
    assert.deepEqual({...f.writes[0]},{version:3,command:'route',...(direct
      ? {department:'التصميم',employeeId:'D'} : {department:'التصوير'})});
  }
});

test('post-delivery revision shortcut belongs only to the current Marketing requester until the next handoff',()=>{
  const {flow,item}=deliveredSocial();
  const shortcut=/data-social-initial-command="revise"/;
  for (const employeeState of ['new','received','working','paused']) {
    const html=flow.button({...item,employeeState},'btn primary');
    assert.match(html,/تحويل أو طلب اعتماد/);
    assert.match(html,shortcut);
  }
  for (const extra of [{employeeState:'submitted'},{assigneeId:'other'},{department:'التصوير'},
    {status:'finished'},{archivedAt:1},{deletedAt:1},{keyAccountFlow:{status:'pending'}},{keyAccountFlow:{status:'approved'}},
    ...[{stage:'approval'},{keyAccountId:'other'},{keyAccountIds:['other']},{keyAccountIds:['one','two']},{deliveredProduction:null}]
      .map(flow=>({socialFlow:{...item.socialFlow,...flow}}))]) {
    assert.doesNotMatch(flow.button({...item,...extra},'btn'),shortcut);
  }
});

test('a flexible handoff removes the old manager request while keeping the revision action',async()=>{
  const f=deliveredSocial();
  f.item.handoffAvailable=true;
  const buttons=f.flow.button(f.item,'btn');
  assert.match(buttons,/data-social-initial-command="revise"/);
  assert.doesNotMatch(buttons,/قبول العمل|إجراءات التسويق|طلب اعتماد/);
  await f.open({stage:'key_account',producerName:'المصوّر السابق',actions:['route','review','revise']});
  assert.doesNotMatch(f.body.html,/data-social-command="(review|route)"|إرسال للاعتماد/);
  assert.match(f.fields.innerHTML,/مباشرة إلى.*المصوّر السابق/);
});

test('old deliveries fetch revise via the normal workflow if supported, and never infer it from the task alone',async()=>{
  for (const allowed of [true,false]) {
    const f=deliveredSocial();
    delete f.item.socialFlow.deliveredProduction;
    const actions=allowed?['route','review','revise']:['route','review'];
    await f.open({stage:'key_account',producerName:'المصوّر السابق',actions});
    assert.equal(f.body.html.includes('data-social-command="revise"'),allowed);
    if (allowed) {
      f.change('revise');
      assert.match(f.fields.innerHTML,/مباشرة إلى.*المصوّر السابق/);
      f.form.elements.note.value='ملاحظة للمنفّذ';
      f.form.elements.note.oninput();
    }
    f.change('review');
    assert.equal(f.form.elements.note.value,'');
    await f.submit();
    assert.deepEqual({...f.writes[0]},{version:3,command:'review'});
  }
});

test('after direct delivery request changes directly from an eligible contributor or through the manager when unavailable',async()=>{
  for (const target of ['single','team','unavailable','empty']) {
    const f=deliveredSocial(target==='single'?{producerId:'A'}:{productionIds:['A','B']});
    const options=target==='single'?{}:target==='team'?{revisionEmployees:[{id:'A',name:'مصوّر متاح'}]}:
      {reassignRevision:true,...(target==='empty'?{revisionEmployees:[]}:{})};
    await f.open({stage:'key_account',actions:['route','review','revise'],producerName:'المنفذ السابق',...options},'revise');
    assert.match(f.body.html,/التصوير/);
    assert.equal(f.form.elements.note.required,true);
    if (target==='team') {
      assert.match(f.fields.innerHTML,/مصوّر متاح/);
      assert.equal(f.confirm.disabled,true);
      f.choose(['A']);
    } else if (target==='single') assert.match(f.fields.innerHTML,/مباشرة إلى.*المنفذ السابق/);
    else {
      assert.match(f.confirm.innerHTML,/عبر مدير القسم/);
      assert.match(f.fields.innerHTML,/إعادة التوزيع/);
      assert.doesNotMatch(f.fields.innerHTML,/checkbox/);
      assert.doesNotMatch(f.body.html,/المنفذ السابق/);
    }
    assert.equal(f.confirm.disabled,false);
    await f.submit();
    assert.equal(f.writes.length,0);
    f.form.elements.note.value='  راجع المقاس  ';
    f.form.elements.note.oninput();
    await f.submit();
    assert.deepEqual(JSON.parse(JSON.stringify(f.writes)),[{version:3,command:'revise',note:'راجع المقاس',
      ...(target==='team'?{employeeIds:['A']}:{})}]);
  }
});

test('the requester never sees an acceptance button, even with a stale action list',async()=>{
  for (const packageTask of [false,true]) {
    const {f,open}=productionReview('requester_review',{producerId:'A'});
    await open({packageTask,actions:['accept','revise']});
    assert.doesNotMatch(f.body.html+f.fields.innerHTML,/قبول العمل|الاعتماد النهائي|data-social-command="(accept|finalize)"/);
    assert.match(f.confirm.innerHTML,/تعديل/);
    assert.equal(f.form.elements.note.required,true);
    assert.deepEqual(f.writes,[]);
  }
});

test('a designer can deliver directly to Marketing without sending anything for manager feedback',async()=>{
  for(const packageTask of [false,true])for(const team of [false,true]){
    const f=handoffDialog();
    f.window.MoshApi.user.employeeId='worker';
    Object.assign(f.item,{department:'التصميم',assigneeId:'worker',handoffAvailable:true,
      socialFlow:{stage:'production',directProduction:true,keyAccountId:'one',productionDepartment:'التصميم',
        ...(team?{productionIds:['other','worker'],pendingProductionIds:['worker']}:{producerId:'worker'})}});
    const command=team?'deliver':'send_requester';
    await f.open({...f.item.socialFlow,packageTask,actions:[command,'send_manager','request_info']});
    assert.match(f.confirm.innerHTML,team?/تسليم حصتي/:/تسليم للتسويق/);
    assert.match(f.fields.innerHTML,/مباشرةً إلى موظف التسويق/);
    assert.doesNotMatch(f.fields.innerHTML,/الاعتماد النهائي|قبول العمل/);
    await f.submit();
    assert.deepEqual(JSON.parse(JSON.stringify(f.writes)),[{version:3,command}]);
  }
});

test('requester review and legacy pending manager approval can request a revision from previous contributors only',async()=>{
  for (const stage of ['requester_review','production_approval']) {
    for (const ids of [['A'],['A','B']]) {
      const {f,open}=productionReview(stage,{productionIds:['A','B']});
      await open({employees:[{id:'C',name:'موظف آخر'}],revisionEmployees:[
        {id:'A',name:'مصوّر أول'},{id:'B',name:'مصوّر ثان'}]});
      assert.doesNotMatch(f.body.html,/data-social-command="(accept|review|publish|approve|assign)"/);
      if(stage==='production_approval'){
        assert.match(f.body.html,/data-social-command="finalize"/);
        f.change('revise');
      }
      assert.match(f.fields.innerHTML,/مصوّر أول.*مصوّر ثان/);
      assert.doesNotMatch(f.fields.innerHTML,/موظف آخر|\schecked\b/);
      assert.equal(f.confirm.disabled,true);
      const note=f.form.elements.note;
      f.choose(ids);
      assert.equal(f.confirm.disabled,false);
      await f.submit();
      assert.equal(f.writes.length,0,'Changes require a reason');
      note.value='  تعديل الألوان  ';
      note.oninput();
      if(stage==='production_approval'){
        f.change('finalize');
        assert.equal(note.value,'');
        f.change('revise');
        assert.equal(note.value,'  تعديل الألوان  ');
      }
      for (const invalid of [[],['C']]) {
        f.choose(invalid);
        assert.equal(f.confirm.disabled,true);
        await f.submit();
        assert.equal(f.writes.length,0);
      }
      f.choose(ids);
      await f.submit();
      assert.deepEqual(JSON.parse(JSON.stringify(f.writes)),[
        {version:3,command:'revise',note:'تعديل الألوان',employeeIds:ids}]);
    }
  }
});

test('single contributor revisions need no employee IDs, explicit empty team rosters block revision only',async()=>{
  for (const stage of ['requester_review','production_approval']) {
    const {f,open}=productionReview(stage,{producerId:'A'});
    await open({});
    if(stage==='production_approval') f.change('revise');
    assert.doesNotMatch(f.fields.innerHTML,/checkbox/);
    f.form.elements.note.value='أعد التصدير';
    f.form.elements.note.oninput();
    await f.submit();
    assert.deepEqual({...f.writes[0]},{version:3,command:'revise',note:'أعد التصدير'});

    const team=productionReview(stage,{productionIds:['A','B']});
    await team.open({revisionEmployees:[]});
    if(stage==='production_approval') team.f.change('revise');
    assert.equal(team.f.confirm.disabled,true);
    assert.match(team.f.fields.innerHTML,/لا يتوفر/);
    team.f.form.elements.note.value='راجع الألوان';
    team.f.form.elements.note.oninput();
    await team.f.submit();
    assert.equal(team.f.writes.length,0);
    if(stage==='production_approval'){
      team.f.change('finalize');
      await team.f.submit();
      assert.deepEqual({...team.f.writes[0]},{version:3,command:'finalize'});
    }else assert.doesNotMatch(team.f.body.html,/data-social-command="accept"/);
  }
});

test('a reviewing manager explicitly chooses a new employee or team instead of returning to the former worker',async()=>{
  for(const selection of [['worker'],['new-worker'],['new-worker','second-worker']]) {
    const f=handoffDialog();
    f.window.MoshApi.user.employeeId='photo-manager';
    Object.assign(f.item,{department:'التصوير',assigneeId:'photo-manager',
      socialFlow:{stage:'production_review',directProduction:true,producerId:'worker',keyAccountId:'requester'}});
    await f.open({...f.item.socialFlow,canAssignTeam:true,actions:['send_requester','assign'],
      employees:[{id:'worker',name:'المنفّذ السابق'},{id:'new-worker',name:'موظف جديد'},{id:'second-worker',name:'موظف ثان'}]});
    assert.match(f.body.html,/اختيار الموظفين من جديد/);
    assert.doesNotMatch(f.body.html,/data-social-command="revise"/);
    assert.match(f.body.html,/data-social-command="send_requester"/);
    f.change('assign');
    assert.match(f.confirm.innerHTML,/اختيار الموظفين من جديد/);
    assert.match(f.fields.innerHTML,/موظف جديد/);
    assert.doesNotMatch(f.fields.innerHTML,/\schecked(?:[\s>]|=)/);
    assert.equal(f.confirm.disabled,true);
    await f.submit();
    assert.equal(f.writes.length,0);
    f.choose(selection);
    assert.equal(f.confirm.disabled,false);
    f.form.elements.note.value='أكملوا تنفيذ التصميم';
    await f.submit();
    assert.deepEqual(JSON.parse(JSON.stringify(f.writes)),[
      {version:3,command:'assign',employeeIds:selection,note:'أكملوا تنفيذ التصميم'}]);
  }
});

test('optional manager feedback opens its own confirmation and cannot fall back to another action',async()=>{
  for(const allowed of [true,false]) {
    const f=handoffDialog();
    f.window.MoshApi.user.employeeId='worker';
    Object.assign(f.item,{department:'التصميم',assigneeId:'worker',socialFlow:{stage:'production',directProduction:true,producerId:'worker'}});
    const data={...f.item.socialFlow,actions:allowed?['send_requester','send_manager']:['send_requester']};
    await f.open(data,'send_manager');
    assert.equal(f.writes.length,0);
    if(allowed) {
      assert.match(f.confirm.innerHTML,/طلب رأي المدير/);
      assert.match(f.fields.innerHTML,/مدير قسمك/);
      f.form.elements.note.value='جاهزة للمراجعة';
      await f.submit();
      assert.equal(f.writes.length,1);
      assert.equal(f.writes[0].command,'send_manager');
      assert.equal(f.writes[0].note,'جاهزة للمراجعة');
      assert.equal(f.writes[0].version,3);
    } else assert.doesNotMatch(f.body.html,/<form>/);
  }
});

test('direct production keeps delivery available for every remaining recipient, including the last one',()=>{
  const {flow,task,actor}=load();
  const t=task('production','first');
  t.department='التصميم';
  Object.assign(t.socialFlow,{directProduction:true,productionIds:['first','last'],pendingProductionIds:['first','last']});
  for(const id of ['first','last']) {
    actor(id);
    assert.equal(flow.handoffOnly(t),true);
    assert.equal(flow.queued(t),true);
    assert.match(flow.entry(t)[0],/تسليم حصتي/);
    assert.doesNotMatch(flow.button(t,'test'),/data-social-initial-command/);
  }
  t.socialFlow.pendingProductionIds=['last']; t.assigneeId='last';
  actor('first'); assert.equal(flow.entry(t),null); assert.equal(flow.queued(t),false);
  actor('last'); assert.match(flow.entry(t)[0],/تسليم حصتي/);
  assert.match(flow.button(t,'test'),/data-social-initial-command="send_manager"/);
  actor('outsider'); assert.equal(flow.entry(t),null);
  delete t.socialFlow.pendingProductionIds;
  t.socialFlow.producerId='last';
  actor('last'); assert.match(flow.entry(t)[0],/تسليم للتسويق/);
  assert.match(flow.button(t,'test'),/طلب رأي المدير/);
  assert.equal((flow.button(t,'test').match(/data-social-open="T1"/g)||[]).length,2);
  actor('first'); assert.equal(flow.entry(t),null);
  assert.equal(flow.button(t,'test'),'');
});

test('workdesk and inbox render the handoff instead of ordinary submission, including stale clicks',async()=>{
  const {flow,task,actor,window,ctx}=load();
  const read=name=>fs.readFileSync(path.join(__dirname,'../js/'+name),'utf8');
  const workdesk=read('56-mosh-workdesk.js'),inbox=read('54-mosh-task-inbox.js');
  const part=(src,a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
  const opened=[];
  flow.open=id=>opened.push(id);
  const find=()=>ctx.state.salesTasks[0];
  const common={window,find,task:find,myShare:flow.myShare,user:()=>window.MoshApi.user,employee:()=>window.MoshApi.user,
    allowed:()=>true,esc:String,labels:String,text:String,icon:String,mine:()=>true,errors:new Map()};
  const desk=vm.runInNewContext(part(workdesk,'const heldSlots=',"let selected=")+
    part(workdesk,'function actionButtons(','function renderTask(')+
    part(workdesk,'async function perform(','async function refresh(')+'({actionButtons,perform})',
    {...common,busy:false,now:()=>42,R:receipts,A:{workdeskUncertain:()=>false},M:{taskTiming:()=>({valid:true})},
      confirmedSlots:null,daySnapshot:null,reportLoaded:true,directDialogId:'wdDirectEnd',$:()=>null,presence:()=>({record:null}),resetOwner(){},running:()=>[]});
  const box=vm.runInNewContext(part(inbox,'function actionHtml(','function canReturn(')+'({actionHtml,nextReceiptAction,perform})',
    {...common,busy:new Set(),model:receipts});
  for(const stage of ['production_assignment','production_review','production_approval','requester_review','published']){
    const requester=stage==='requester_review'||stage==='published';
    const t=task(stage,requester?'one':'photo-manager');
    t.socialFlow.keyAccountId='one';
    t.department=requester?social:'التصوير';
    actor(t.assigneeId,requester);
    if(stage==='published'){
      t.socialFlow.publishedAt='2026-12-20T08:12:00Z';
      window.MoshApi.user.canReceiveSocialTasks=true;
    }
    for(const html of [desk.actionButtons(t),box.actionHtml(t)]){
      assert.match(html,/data-social-open="T1"/);
      assert.doesNotMatch(html,/data-wd50-action|data-emp48-action/);
    }
    assert.equal(box.nextReceiptAction(t),'');
    assert.equal(await desk.perform('start',t.id),false);
    assert.equal(await box.perform('receive',t.id),false);
    actor('unauthorized');
    assert.equal(desk.actionButtons(t),'');
    assert.equal(box.actionHtml(t),'');
  }
  const t=task('production','worker');
  actor('worker');
  t.department='التصوير';
  t.employeeState='working';
  Object.assign(t.socialFlow,{directProduction:true,producerId:'worker'});
  for(const html of [desk.actionButtons(t),box.actionHtml(t)]){
    assert.match(html,/data-social-open="T1"/);
    assert.match(html,/تسليم للتسويق/);
    assert.match(html,/data-social-initial-command="send_manager"/);
    assert.match(html,/طلب رأي المدير/);
    assert.match(html,/action="pause"/);
    assert.doesNotMatch(html,/action="(finish|submit)"/);
  }
  assert.equal(await desk.perform('finish',t.id),false);
  assert.equal(await box.perform('submit',t.id),false);
  const publishing=publishingTask(task('publishing','publisher'));
  actor('publisher');
  for(const state of ['new','working','paused']){
    publishing.employeeState=state;
    for(const html of [desk.actionButtons(publishing),box.actionHtml(publishing)]){
      assert.match(html,/data-social-open="T1"/);
      assert.doesNotMatch(html,/action="(submit|finish)"/);
    }
  }
  assert.equal(await desk.perform('finish',publishing.id),false);
  assert.equal(await box.perform('submit',publishing.id),false);
  assert.deepEqual(opened,Array(14).fill(t.id));
});
