'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const M=require('../js/55-mosh-workday-model.js');
const R=require('../js/53-mosh-task-receipts-model.js');

const paused=()=>({
 id:'one',title:'تصميم',assigneeId:'A',assignee:'أحمد',employeeState:'paused',status:'in_progress',workChat:[],
 workTiming:{activity:{pendingIdle:{employeeName:'أحمد',fromAt:Date.now()-7*60000}},sessions:[],totalMs:120000,activeStartedAt:0}
});
const plan=(task,kind,extra={})=>M.plan({kind,taskId:task.id,tasks:[task],
 presenceId:'id:A',presence:{mode:'active',noWork:true},employee:{id:'A',name:'أحمد'},actor:'أحمد',receiptModel:R,
 canTask:t=>t.assigneeId==='A',...extra});

test('finish and submit ignore old idle metadata without starting a session or ending waiting',()=>{
 for(const kind of ['finish','submit']){
  const t=paused(), before=JSON.stringify(t);
  const ops=plan(t,kind);
  assert.equal(ops.length,1);
  assert.equal(ops[0].data.employeeState,'submitted');
  assert.equal(ops[0].data.workTiming,undefined);
  assert.equal(R.events(ops[0].data).at(-1).kind,'submit');
  assert.equal(JSON.stringify(t),before);
 }
});
test('manual resume switches tasks and ends waiting without sending client clock data',()=>{
 const t=paused(),other={...t,id:'two',employeeState:'working',workTiming:{}};
 const ops=plan(t,'start',{tasks:[t,other]});
 assert.deepEqual(ops.map(op=>[op.id,op.data.employeeState||op.data.mode]),[['two','paused'],['one','working'],['id:A','active']]);
 assert.ok(ops.every(op=>!Object.hasOwn(op.data,'workTiming')));
 assert.equal(ops[2].data.noWork,false);
});
test('old idle metadata does not bypass permission, receipt or status rules',()=>{
 for(const kind of ['start','submit']){
  const t=paused();
  assert.throws(()=>plan({...t,assigneeId:'B'},kind),/صلاحية/);
  assert.throws(()=>plan({...t,status:'completed'},kind),/متاحة/);
  assert.throws(()=>plan({...t,employeeState:'new'},kind),/استلام|تنفيذ/);
 }
});
test('manual breaks, waiting, and ending the workday still pause a running task',()=>{
 for(const kind of ['break','no_work','work_end']){
  const t={...paused(),employeeState:'working',workTiming:{}};
  const ops=plan(t,kind,{presence:{mode:'active',noWork:false}});
  assert.equal(ops.length,2);
  assert.equal(ops[0].data.employeeState,'paused');
  assert.equal(ops[0].data.workTiming,undefined);
  assert.equal(ops[1].resource,'work-presence');
 }
});
