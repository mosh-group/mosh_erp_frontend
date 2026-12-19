const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const receipts = require('../js/53-mosh-task-receipts-model.js');

const src = fs.readFileSync(path.resolve(__dirname, '../js/social-subtasks.js'), 'utf8');
const social = 'السوشال ميديا';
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

test('the current social manager distributes and approves in separate stages',()=>{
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

test('production returns to Key Account and only the publisher gets a completion receipt without a second review',()=>{
  const {flow,task,actor} = load();
  const t = task('production','employee');
  t.department = 'التصوير';
  actor('employee');
  assert.match(flow.entry(t)[0],/إعادة/);
  actor('photo-manager');
  assert.match(flow.entry(t)[0],/إعادة/);
  actor('manager');
  assert.equal(flow.entry(t),null);
  const publishing = task('publishing','publisher');
  actor('publisher');
  assert.equal(flow.pending(publishing),false);
  assert.equal(flow.entry(publishing),null);
  const submit = t => receipts.message('submit',t,'actor','',()=> 'uuid').text;
  assert.match(submit(publishing),/إنهاء مهمة النشر/);
  assert.doesNotMatch(submit(publishing),/مراجعة/);
  assert.match(submit({}),/مراجعة المدير/);
  publishing.status = 'completed';
  assert.ok(!flow.stage(publishing));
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

test('command bodies preserve the task version and use employee IDs for distribution, return and publishing',()=>{
  const {ctx}=load();
  // Exercise the same private payload builder used on form submit.
  vm.runInNewContext(src.replace('= {pending,shared,queued,','= {payload,pending,shared,queued,'),ctx);
  const {payload}=ctx.window.MoshSocialSubtask;
  const data={version:7,walid:{department:'التصميم',id:'W'}};
  const form={elements:{note:{value:'   note   '},department:{value:'المونتاج'},employeeId:{value:'E'}},
    querySelectorAll:()=>[{value:'one'},{value:'two'}]};
  const body=command=>JSON.parse(JSON.stringify(payload(data,form,command)));
  assert.deepEqual(body('distribute'),{version:7,command:'distribute',employeeIds:['one','two'],note:'note'});
  assert.deepEqual(body('claim'),{version:7,command:'claim'});
  assert.deepEqual(body('route'),{version:7,command:'route',department:'المونتاج',employeeId:'E',note:'note'});
  form.elements.employeeId.value='@manager';
  assert.equal(body('route').employeeId,undefined);
  form.elements.department.value='@walid';
  assert.deepEqual(body('route'),{version:7,command:'route',department:'التصميم',employeeId:'W',note:'note'});
  form.elements.employeeId.value='one';
  assert.equal(body('return').employeeId,'one');
  assert.deepEqual(body('review'),{version:7,command:'review',note:'note'});
  form.elements.employeeId.value='publisher';
  assert.deepEqual(body('approve'),{version:7,command:'approve',employeeId:'publisher',note:'note'});
});
