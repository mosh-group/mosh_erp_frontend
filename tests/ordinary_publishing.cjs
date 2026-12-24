const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const ctx={window:{},document:{addEventListener(){}},SALES_CATALOG_CURRENCIES:['USD','SYP']};
vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../js/task-follow-up.js'),'utf8'),ctx);
const follow=ctx.window.MoshTaskFollowUp;
const approved={id:'ordinary',status:'in_progress',employeeState:'new',department:'النشر',
  assigneeId:'publisher',followUp:{stage:'routed',publishingApproved:true},followUpActions:['publish','publish_return']};

test('approved publication replaces generic finish, leaving timing for the assigned publisher only',()=>{
  for (const employeeState of ['new','received','working','paused']) {
    const task={...approved,employeeState};
    assert.equal(follow.blocksCompletion(task),true);
    assert.equal(follow.decision(task),false);
    assert.match(follow.buttons(task),/data-follow-command="publish"/);
    assert.match(follow.buttons(task),/data-follow-command="publish_return"/);
  }
  const legacy={...approved,employeeState:'submitted',followUp:{stage:'routed'}};
  assert.equal(follow.decision(legacy),true);
  assert.match(follow.label(legacy),/تأكيد النشر/);
  const viewer={...approved,followUpActions:[]};
  assert.equal(follow.buttons(viewer),'');
  assert.equal(follow.blocksCompletion(viewer),true);
  const direct={...viewer,followUp:{stage:'routed',publishingDirect:true}};
  assert.equal(follow.blocksCompletion(direct),true);
  assert.equal(follow.buttons(direct),'');
  assert.equal(follow.blocksCompletion({...direct,followUp:{stage:'routed',publishingDirect:'false'}}),false);
  assert.match(follow.buttons({...direct,followUpActions:['publish','publish_return']}),/data-follow-command="publish_return"/);
  assert.equal(follow.blocksCompletion({...viewer,pendingManagerDistribution:true}),false);
  assert.equal(follow.blocksCompletion({...viewer,assigneeId:''}),false);
  assert.equal(follow.blocksCompletion({...viewer,followUp:{stage:'routed',publishingApproved:false}}),false);
});

test('a single direct transfer replaces the duplicate manager publish action, preserving older submissions',()=>{
  const task={followUpActions:['manager_publish','reroute','supplement']};
  assert.deepEqual(Array.from(follow.actions({...task,handoffAvailable:true})),['handoff']);
  assert.ok(follow.actions(task).includes('manager_publish'));
});

test('a published task is a new Marketing confirmation with the actual spend and no timer',()=>{
  const task={...approved,department:'التسويق',assigneeId:'requester',followUpActions:['confirm_published'],
    followUp:{stage:'published',repeat:true,spentAmount:'0.00',currency:'USD',publisherName:'ناشر <خاص>'}};
  assert.equal(follow.category(task),'new');
  assert.equal(follow.decision(task),true);
  assert.equal(follow.blocksCompletion(task),true);
  assert.match(follow.label(task),/بانتظار تأكيد الإنهاء/);
  assert.match(follow.summary(task),/0\.00 USD/);
  assert.match(follow.summary(task),/ناشر &lt;خاص&gt;/);
  assert.match(follow.buttons(task),/تم الإنهاء والنشر/);
  assert.equal(follow.buttons({...task,followUpActions:[]}),'');
  assert.equal(follow.summary({...task,followUpWaiting:true}),'');
  assert.equal(follow.summary({...task,followUp:{...task.followUp,currency:'???'}}),'');
  const closed={...task,status:'completed',employeeState:'finished',followUp:{...task.followUp,stage:'completed'},followUpActions:[]};
  assert.equal(follow.category(closed),'');
  assert.equal(follow.buttons(closed),'');
  assert.match(follow.summary(closed),/0\.00 USD/);
});
