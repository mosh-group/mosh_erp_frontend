'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const receipts=require('../js/53-mosh-task-receipts-model.js');
const workday=require('../js/55-mosh-workday-model.js');

function fixture(dashboard, extra={}){
  const task={id:'M1',taskNo:'TASK/00421',_version:4,title:'<ريل>',department:'التسويق',
    employeeState:'working',status:'in_progress',assigneeId:'one',assignee:'تقى',...extra};
  const user={employeeId:'one',id:'account',name:'تقى'}, writes=[],nodes={},handoffs=[];
  const state={salesTasks:[task]};
  const api={
    user,workdeskUncertain:()=>false,
    commitTask:async(id,build)=>{const patch=build({...task});writes.push(patch);return {...task,...patch};},
    commitWorkdesk:async build=>{
      const ops=build(state);
      writes.push(...ops.map(o=>o.data));
      return {changes:ops.map(o=>({...o,data:{...task,...o.data}}))};
    }
  };
  const ctx={
    MoshApi:api,state,MoshAuth37:{current:()=>user,canModule:()=>true},
    MoshEmployeeTasks41:{isMine:t=>t.assigneeId===user.employeeId},
    MoshTaskFollowUp:{openPublishing:t=>handoffs.push(t.id)},
    MoshReceiptModel49:receipts,MoshWorkdayModel50:workday,
    document:{getElementById:id=>nodes[id],querySelector:()=>null,addEventListener(){},dispatchEvent(){}},
    CustomEvent:class {},addEventListener(){},setTimeout(){},setInterval(){},
    confirm:()=>true,isLegacyAccountingPackage:t=>!!t.legacyPackage,
    Mosh34:{
      dialog(id,title,html){
        const buttons=['publish','finish'].map(intent=>Object.assign(new EventTarget(),{dataset:{intent}}));
        return nodes[id]=Object.assign(new EventTarget(),{html,open:true,buttons,querySelectorAll:()=>buttons});
      },
      B:()=>'',close(id){nodes[id].open=false;nodes[id].dispatchEvent(new Event('close'));},
      snapshot:()=>user.id,guard:id=>assert.equal(id,user.id)
    }
  };
  ctx.window=ctx;
  const scripts=['54-mosh-task-inbox.js'];
  if(dashboard)scripts.push('56-mosh-workdesk.js');
  for(const name of scripts)vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js',name),'utf8'),ctx);
  const inbox=ctx.MoshTaskInbox49;
  return {task, user, writes, handoffs, inbox, send:()=>inbox.perform('finish',task.id),dialog:()=>nodes.marketingSubmitIntent,
    cancel:()=>ctx.Mosh34.close('marketingSubmitIntent'),
    choose:value=>nodes.marketingSubmitIntent.buttons.find(el=>el.dataset.intent===value).dispatchEvent(new Event('click'))};
}

for(const dashboard of [false,true]){
  const source=dashboard?'workdesk':'task inbox';
  for(const intent of ['publish','finish'])test(source+' selects the appropriate Marketing route: '+intent,async()=>{
    const f=fixture(dashboard,{employeeState:intent==='publish'?'working':'paused'});
    assert.match(f.inbox.actionHtml(f.task),/إنهاء أو إرسال للنشر/);
    const save=f.send();
    assert.match(f.dialog().html,/إرسال مباشر للنشر/);
    assert.match(f.dialog().html,/إرسال للمدير للإنهاء دون نشر/);
    assert.match(f.dialog().html,/&lt;ريل&gt;/);
    assert.equal(f.writes.length,0);
    f.choose(intent);
    if(intent==='publish'){
      assert.equal(await save,false);
      assert.deepEqual(f.handoffs,['M1']);
      assert.equal(f.writes.length,0);
      return;
    }
    assert.equal(await save,true);
    assert.equal(f.writes.length,1);
    assert.equal(f.writes[0].marketingApprovalIntent,intent);
    assert.equal(f.writes[0].employeeState,'submitted');
    assert.equal(f.writes[0].workChat.length,1);
  });

  test(source+' cancels without changing work and does not send an outdated choice',async()=>{
    const f=fixture(dashboard);
    const first=f.send();
    f.cancel();
    assert.equal(await first,false);
    const stale=f.send();
    f.task._version++;
    f.choose('publish');
    assert.equal(await stale,false);
    assert.deepEqual(f.handoffs,[]);
    const second=f.send();
    f.task._version++;
    f.choose('finish');
    assert.equal(await second,false);
    assert.equal(f.writes.length,0);
  });

  test(source+' leaves regular submission in other departments unchanged',async()=>{
    const f=fixture(dashboard,{department:'التصميم'});
    assert.equal(await f.send(),true);
    assert.equal(f.dialog(),undefined);
    assert.equal(f.writes[0].employeeState,'submitted');
    assert.equal('marketingApprovalIntent' in f.writes[0],false);
  });
}

test('standalone Marketing tasks only, including manager self-assignment',()=>{
  const {inbox,task}=fixture(false);
  assert.equal(inbox.needsMarketingApproval({...task,assignmentMode:'manager_self'}),true);
  for(const overrides of [{customerPackageId:'P1'},{legacyPackage:true},{socialFlow:{stage:'key_account'}},
      {parentTaskId:'P1'},{origin:'personal-task'},{sharedDistributionRoot:true},{assignmentMode:'shared_team'},
      {keyAccountFlow:{status:'approved'}},{followUp:{requiresReview:true}},{followUp:{stage:'published'}}]){
    assert.equal(inbox.needsMarketingApproval({...task,...overrides}),false);
  }
});

test('a return for revision clears the previous intent in the inbox and save baseline',()=>{
  const task={id:'M1',employeeState:'submitted',_version:1,marketingApprovalIntent:'publish'};
  const ctx={URLSearchParams,AbortController,setTimeout,clearTimeout,CustomEvent,document:new EventTarget(),
    state:{salesTasks:[task],customers:[],services:[]},addEventListener(){},
    lastSavedStateRaw:'',customersCatalog:[],servicesCatalog:[]};
  ctx.window=ctx;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/api-client.js'),'utf8'),ctx);
  const api=ctx.MoshApi;
  api.resources={tasks:{statePath:'salesTasks',mode:'array'}};
  api.user={id:'account'};
  api.initialize();
  api.acceptServerChanges([{resource:'tasks',id:'M1',
    data:{id:'M1',employeeState:'paused',returnedForRevision:true,_version:2}}],api.user.id);
  assert.equal('marketingApprovalIntent' in task,false);
  assert.equal(api.taskMatchesBaseline(task),true);
});
