const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = name => fs.readFileSync(path.join(__dirname, '../js', name), 'utf8');
const core = source('02-mosh-core-runtime-14.js');
const section = (start, end) => core.slice(core.indexOf(start), core.indexOf(end, core.indexOf(start)));
const pkg = {id:'P1', name:'حملة', number:'PKG/1', customerId:'C1', customer:'شركة',
  targets:{story:3, post:1}, counts:{story:{created:1}, post:{created:1}}};

function fixture() {
  const listeners = {}, fields = {}, opened = [], posted = [], errors = [], invalid=[];
  const field = id => fields[id] ||= {
    value:'', options:[], classList:new Set(), setAttribute(){},
    replaceChildren(...children) {this.children=children;this.value=children[0]?.value || '';},
  };
  field('standaloneTaskModal').classList = {contains:()=>false, remove(){}};
  field('standaloneTaskDepartment').value = 'التصميم';
  const sandbox = {
    document: {getElementById:field, createElement:()=>({setAttribute(){},addEventListener(key,fn){this[key]=fn;}}),
      addEventListener:(key,handler)=>{listeners[key]=handler;}},
    Option:class {constructor(name,value){this.value=value;}},
    standaloneSaveBusy:false, standaloneTaskSourceOrderId:null, standaloneVoiceMode:null, state:{salesTasks:[]},
    customersCatalog:[{id:'C1',name:'شركة'},{id:'C2',name:'Archived',active:false},{id:'C3',name:'Deleted',deletedAt:'now'}],
    MoshValidation09:{report:entries=>invalid.push(...entries)},
    openStandaloneTaskModal(){}, cancelStandaloneTask(){sandbox.MoshCustomerPackageTasks.clear();},
    validateTaskCreationDepartment:()=>true, canChooseTaskAssignees:()=>false,
    taskIdentity:id=>({taskNo:id}), persistStandaloneAttachments:async()=>[], pushAppUndo(){},
    currentUserDisplayName:()=> 'A', activityTimestamp:()=> 'now',
    finishStandaloneTaskCreation(task, source, draft) {opened.push(draft?.customerPackageId);},
    MoshApi: {
      user:{id:'A', customerPackagePermissions:{view:true,link:true}},
      reserveTaskIds:async()=>1, showError:error=>errors.push(error),
      request:async(url,{body})=>{posted.push(body);return {outcome:'task_created',id:body.id};},
    },
    MoshCustomerPackages:{show:id=>opened.push(id)},
  };
  sandbox.window = sandbox;
  vm.runInNewContext(source('r36-customer-names.js')+source('customer-package-tasks.js') +
    section('function customerOptions(', 'function todayStr(') +
    section('async function saveStandaloneTask()', 'let currentParentTaskId='), sandbox);
  return {sandbox, api:sandbox.MoshCustomerPackageTasks, field, listeners, opened, posted, errors, invalid};
}

test('package items and standalone social services go to the marketing manager', async()=>{
  for(const mode of ['direct','team','departments']){
    const {sandbox,api,field,posted}=fixture();
    sandbox.canChooseTaskAssignees=()=>true;
    sandbox.refreshStandaloneAssignmentUI=()=>{};
    const department=field('standaloneTaskDepartment');
    if(mode==='direct'){
      department.options=[{value:'النشر'},{value:'التسويق'}];
      assert.equal(api.start(pkg,'story'),true);
      assert.equal(department.value,'التسويق');
    }else{
      department.value='التسويق';
      field('standaloneSocialTask').checked=true;
      field('standaloneTaskTitle').value='Task';
      field('standaloneTaskCustomer').value='شركة';
    }
    field('standaloneTaskAssignmentMode').value=mode;
    field('standaloneTaskAssignee').value='موظف';
    await sandbox.saveStandaloneTask();
    assert.equal(posted.length,1);
    assert.equal(posted[0].assignmentMode,'manager');
    assert.equal(posted[0].socialMediaTask,true);
    assert.equal(posted[0].assignee,'');
    assert.equal(posted[0].assigneeId,'');
  }
});

test('ordinary tasks require a registered, available customer before reserving IDs or uploading files', async()=>{
  const {sandbox,field,posted,invalid}=fixture();
  const input=field('standaloneTaskCustomer');
  field('standaloneTaskTitle').value='Task';
  const calls=[];
  sandbox.MoshApi.reserveTaskIds=async()=>{calls.push('reserve');return 3;};
  sandbox.persistStandaloneAttachments=async()=>{calls.push('upload');return [];};
  for(const name of ['','   ','Unknown','Archived','Deleted']){
    input.value=name;
    await sandbox.saveStandaloneTask();
    assert.equal(invalid.pop()[0],input);
  }
  assert.deepEqual(calls,[]);
  assert.equal(posted.length,0);
  input.value='شركة';
  await sandbox.saveStandaloneTask();
  assert.deepEqual(calls,['reserve','upload']);
  assert.equal(posted[0].customerId,'C1');
  assert.equal(posted[0].customer,'شركة');
});

test('order tasks keep the source customer regardless of the select and cannot start from an unlinked order',async()=>{
  const {sandbox,field,posted,invalid}=fixture();
  field('standaloneTaskTitle').value='Task';
  field('standaloneTaskCustomer').value='شركة';
  sandbox.standaloneTaskSourceOrderId=42;
  const order={id:42,status:'order'};
  sandbox.state.quotations=[order];
  sandbox.MoshSalesOrderWork={canCreate:id=>id===order.id};
  await sandbox.saveStandaloneTask();
  assert.equal(posted.length,0);
  assert.match(invalid[0][1],/أمر المبيعات/);
  Object.assign(order,{customerId:'C4',customer:'Client hidden from catalog'});
  await sandbox.saveStandaloneTask();
  assert.equal(posted[0].customerId,'C4');
  assert.equal(posted[0].customer,order.customer);
});

test('only available items start a draft and the package customer ID survives a filtered catalog', async () => {
  const {sandbox, api, field, posted, opened} = fixture();
  assert.equal(api.start(pkg, 'post'), false);
  assert.equal(api.start(pkg, 'other'), false);
  assert.equal(api.start(pkg, 'story'), true);
  assert.match(field('standaloneTaskTitle').value, /ستوري رقم 2/);
  assert.equal(field('standaloneTaskDepartment').value,'التصميم');
  field('standaloneTaskCustomer').value = 'Other';
  field('standaloneTaskTitle').value = 'Editable title';
  await sandbox.saveStandaloneTask();
  assert.equal(posted[0].customerId, 'C1');
  assert.equal(posted[0].customer, 'شركة');
  assert.equal(posted[0].title, 'Editable title');
  assert.equal(posted[0].customerPackageId, 'P1');
  assert.equal(posted[0].packageItemType, 'story');
  assert.deepEqual(opened, ['P1']);
});

test('session expiry during reservation abandons this draft before posting, even for the same ID', async () => {
  const {sandbox, api, listeners, field, posted, opened, errors} = fixture();
  api.start(pkg, 'story');
  sandbox.MoshApi.reserveTaskIds = async () => {listeners['mosh:session-expired']();return 5;};
  await sandbox.saveStandaloneTask();
  assert.equal(posted.length,0);
  assert.equal(opened.length,0);
  assert.equal(errors.length,1);
  assert.equal(api.draft,null);
  assert.equal(field('standaloneTaskCustomer').disabled,false);
  assert.equal(field('customerPackageContext').hidden,true);
});

test('package detail links recheck current viewer and access, and read-only users cannot start drafts', () => {
  const {sandbox, api, opened} = fixture();
  const task = {customerPackageId:'P1', packageItemType:'post'};
  const user = sandbox.MoshApi.user;
  user.customerPackagePermissions.link = false;
  assert.equal(api.start(pkg,'story'),false);
  const button = api.taskLink(task);
  button.click();
  user.id = 'B';
  button.click();
  user.id = 'A';
  user.customerPackagePermissions.view = false;
  button.click();
  assert.equal(api.taskLink(task),null);
  assert.deepEqual(opened,['P1']);
});

test('ordinary linked items with subtasks still go to follow-up, and legacy packages remain in accounting', () => {
  const linked = {id:1, department:'التصميم', customerPackageId:'P1', packageItemType:'story'};
  const legacy = {id:2, department:'التصميم'};
  const cancelled={id:3,status:'cancelled'}, finished={id:4,status:'completed'};
  const context = {window:{}, state:{salesTasks:[linked,legacy]}, getSubTasks:()=>[cancelled,finished]};
  vm.runInNewContext(section('function approvalSubTasks(', 'async function confirmManagerFinishAndInvoice(') +
    section('function getAccountingPackageTasks()', 'function accountingPackageStatusInfo('), context);
  assert.deepEqual(context.approvalSubTasks(linked),[finished]);
  assert.deepEqual(context.approvalSubTasks(legacy),[cancelled,finished]);
  assert.equal(context.taskFinishesToFollowUp(linked),true);
  assert.equal(context.taskFinishesToFollowUp(legacy),false);
  assert.deepEqual(context.getAccountingPackageTasks(),[legacy]);
});

test('linked shared roots require live member approvals and a permitted final reviewer', async () => {
  const task = {id:1, department:'المهمات', status:'in_progress', employeeState:'new',
    sharedDistributionRoot:true, sharedReady:true, customerPackageId:'P1', packageItemType:'post'};
  const team = {id:2, status:'shared_container', sharedTeamContainer:true};
  const employee = {id:3, status:'in_progress', employeeState:'submitted'};
  let canApprove=false, saved;
  const shared = source('37-mosh-v32-systematic-shared-distribution-js.js');
  const context = {
    MoshApi:{commitTask:async (_id,patch)=>{saved=patch({...task});return saved;}},
    MoshAuth37:{canModule:(app,action)=>canApprove && app==='tasks' && action==='approve'},
    activityTimestamp:()=> 'now', currentUserDisplayName:()=> 'Reviewer', taskFinishesToFollowUp:()=>false,
    deptUnits:()=>[team,{status:'canceled'}], members:()=>[employee,{deletedAt:'now'}],
    getSubTasks:()=>[team,{status:'cancelled'},{status:'canceled'},{deletedAt:'now'}],
    isRoot:t=>t.sharedDistributionRoot, isDone:t=>t.status==='completed',
  };
  context.window=context;
  vm.runInNewContext(shared.slice(shared.indexOf('function activePart('),shared.indexOf('function sharedPanelHtml(')) +
    section('function approvalSubTasks(', 'function isLegacyAccountingPackage(') +
    section('async function saveTaskCompletion(', 'function setDepartmentTaskFilter('), context);
  context.MoshSharedDistribution32 = {canApproveLinkedRoot:context.canApproveLinkedRoot};
  canApprove=true;
  assert.equal(await context.saveTaskCompletion(task),false);
  employee.status='completed';
  employee.employeeState='finished';
  canApprove=false;
  assert.equal(await context.saveTaskCompletion(task),false);
  canApprove=true;
  assert.equal(context.canApproveLinkedRoot({...task,customerPackageId:null}),false);
  assert.equal(await context.saveTaskCompletion(task),true);
  assert.equal(saved.status,'awaiting_invoice');
});
