'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const script = fs.readFileSync(path.join(__dirname, '../js/54-mosh-task-inbox.js'), 'utf8');
const nextTurn = () => new Promise(resolve => setImmediate(resolve));

function fixture() {
  const events = new Map(), intervals = new Map(), clicks = [], requests = [], tasks = [];
  let account = {id:'U1', employeeId:'E1'};
  let canCreate = false;
  let canCompleted = true;
  let createCalls = 0;
  const dialog = {open:false, showModal(){ this.open=true; }, querySelector(){ return {}; }};
  const nodes = {
    mr49ListDialog:dialog, mr49ListSearch:{focus(){}}, mr49ListRows:{},
    mr49ListTabs:{}, mr49ListPage:{},
  };
  const api = {
    request(url, options) {
      return new Promise((resolve, reject) => requests.push({url, options, resolve, reject}));
    },
  };
  const context = {
    AbortController, console, MoshApi:api, state:{salesTasks:tasks},
    MoshAuth37:{current:()=>account, canModule:()=>false},
    MoshEmployeeTasks41:{isMine:task=>task.assigneeId===account.employeeId},
    MoshEmployeeTaskOverlay47:{open:()=>true},
    MoshPersonalTask:{available:()=>canCreate, completedAvailable:()=>canCompleted, open:()=>createCalls++,
      isPublishing:task=>task.origin==='personal-task'&&task.personalTaskKind==='publishing',
      owns:task=>task.personal&&task.assigneeId===account.employeeId},
    MoshReceiptModel49:{group:()=>({new:[],active:[],review:[]}), category:()=>'new'},
    document:{
      getElementById:id=>nodes[id],
      querySelector:()=>null,
      addEventListener(name, fn) {
        if(!events.has(name))events.set(name,[]);
        events.get(name).push(fn);
      },
    },
    addEventListener(name, fn){ if(name==='click')clicks.push(fn); },
    setInterval(fn, ms){intervals.set(ms, fn);},
  };
  context.window = context;
  vm.runInNewContext(script,context);
  return {
    nodes,dialog,requests,tasks, api:context.MoshTaskInbox49,transport:api,
    tick:()=>intervals.get(1500)(),
    setCanCreate(next){canCreate=next;},
    setCanCompleted(next){canCompleted=next;},
    createCalls:()=>createCalls,
    setAccount(next){account=next;},
    emit(name){ for(const fn of events.get(name)||[])fn({}); },
    click(attribute) {
      const target = {hasAttribute:key=>key===attribute};
      clicks.forEach(fn=>fn({
        target:{closest:selector=>selector.includes('['+attribute+']')?target:null},
        preventDefault(){},
        stopImmediatePropagation(){},
      }));
    },
  };
}

test('assignment hints wait for a save and preserve a second arrival during the first read',async()=>{
  const f=fixture(), reads=[];
  f.nodes.dashboardApp={classList:{contains:()=>true}};
  f.transport.isSaving=()=>true;
  f.transport.refreshDashboardTasks=()=>new Promise(resolve=>reads.push(resolve));
  f.api.requestRefresh(['A']);
  f.tick();
  assert.equal(reads.length,0);
  f.transport.isSaving=()=>false;
  f.tick();
  f.api.requestRefresh(['B']);
  f.tick();
  assert.equal(reads.length,1);
  f.tasks.push({id:'A',assigneeId:'E1'});
  reads[0](true);
  await nextTurn();
  f.tick();
  assert.equal(reads.length,2);
  f.tasks.push({id:'B',assigneeId:'E1'});
  reads[1](true);
  await nextTurn();
  f.api.requestRefresh(['B']);
  f.tick();
  assert.equal(reads.length,2);
});

test('pending assignment hints are cleared on logout',()=>{
  const f=fixture();
  let reads=0;
  f.transport.refreshDashboardTasks=async()=>{reads++;return true;};
  f.api.requestRefresh();
  f.emit('mosh:logout-complete');
  f.setAccount({id:'U2',employeeId:'E2'});
  f.nodes.dashboardApp={classList:{contains:()=>true}};
  f.tick();
  assert.equal(reads,0);
});

test('personal task control is offered and opens only when the current account is eligible',()=>{
  const f=fixture();
  f.api.showList('all');
  assert.doesNotMatch(f.nodes.mr49ListTabs.innerHTML,/data-mr49-create-personal/);
  f.setCanCreate(true);
  f.api.renderList();
  assert.match(f.nodes.mr49ListTabs.innerHTML,/data-mr49-create-personal>مهمة لنفسي/);
  f.click('data-mr49-create-personal');
  assert.equal(f.createCalls(),1);
  f.setCanCreate(false);
  f.click('data-mr49-create-personal');
  f.api.renderList();
  assert.equal(f.createCalls(),1);
  assert.doesNotMatch(f.nodes.mr49ListTabs.innerHTML,/data-mr49-create-personal/);
});

test('only an owned personal task uses own details and execution without department actions',()=>{
  const f=fixture();
  const own={id:'1',assigneeId:'E1',personal:true,status:'in_progress'};
  const other={...own,id:'2',assigneeId:'E2'};
  const regular={...own,id:'3',personal:false};
  f.tasks.push(own,other,regular);
  assert.equal(f.api.openTask(own.id),true);
  assert.match(f.api.actionHtml(own),/data-emp48-action="receive"/);
  assert.equal(f.api.openTask(other.id),false);
  assert.doesNotMatch(f.api.actionHtml(other),/data-emp48-action/);
  assert.equal(f.api.openTask(regular.id),false);
  assert.doesNotMatch(f.api.actionHtml(regular),/data-emp48-action/);
});

test('completed work loads on demand and displays the employee and approval state without editing links',async()=>{
  const f=fixture();
  f.api.showList('all');
  assert.equal(f.requests.length,0);
  assert.match(f.nodes.mr49ListTabs.innerHTML,/مهام منجزة/);
  f.api.showList('completed');
  assert.equal(f.requests[0].url,'/task-views/completed');
  assert.equal(f.requests[0].options.cache,'no-store');
  f.requests[0].resolve([
    {id:'1',title:'<Service A>',employeeName:'Employee A',department:'Sales',reviewStatus:'approved'},
    {id:'2',title:'Service B',employeeName:'Employee A',reviewStatus:'submitted'},
    {id:'3',title:'Unexpected row',reviewStatus:'cancelled'},
  ]);
  await nextTurn();
  const rows=f.nodes.mr49ListRows.innerHTML;
  assert.match(rows,/&lt;Service A&gt;/);
  assert.match(rows,/Employee A/);
  assert.match(rows,/معتمدة/);
  assert.match(rows,/بانتظار الاعتماد/);
  assert.doesNotMatch(rows,/Unexpected row|data-mr49-open|data-wd50-select/);
});

test('revoking completion permission hides its tab and discards a pending response',async()=>{
  const f=fixture();
  f.setCanCreate(true);
  f.api.showList('completed');
  f.setCanCompleted(false);
  f.emit('mosh:permissions-applied');
  assert.equal(f.requests[0].options.signal.aborted,true);
  assert.equal(f.api.showList('completed'),false);
  assert.doesNotMatch(f.nodes.mr49ListTabs.innerHTML,/data-mr49-tab="completed"/);
  assert.match(f.nodes.mr49ListTabs.innerHTML,/data-mr49-create-personal/);
  f.requests[0].resolve([{id:'1',title:'Private completion',reviewStatus:'approved'}]);
  await nextTurn();
  assert.doesNotMatch(f.nodes.mr49ListRows.innerHTML,/Private completion/);
});

test('completed publishing tasks show a final confirmation and ordinary submissions still mention review',()=>{
  const f=fixture();
  const task={origin:'personal-task',personalTaskKind:'publishing',status:'completed',employeeState:'finished'};
  assert.equal(f.api.finishMessage(task),'تم إنهاء مهمة النشر.');
  assert.match(f.api.finishMessage({data:null,outcome:'follow_up',pricingStatus:'pending'}),/اعتماد السعر من المدير التنفيذي/);
  assert.match(f.api.finishMessage({data:null,outcome:'follow_up'}),/المهمات للمتابعة/);
  assert.match(f.api.finishMessage({...task,status:'in_progress',employeeState:'submitted'}),/مراجعة مدير القسم/);
  assert.equal(f.api.finishMessage({...task,origin:'ordinary'}),'تم إنهاء المهمة.');
});

test('task refresh events coalesce while the history is open and stop refreshing after close',async()=>{
  const f=fixture();f.api.showList('completed');
  f.emit('mosh:tasks-refreshed');
  f.emit('mosh:tasks-refreshed');
  assert.equal(f.requests.length,1);
  f.requests[0].resolve([]);
  await nextTurn();
  assert.equal(f.requests.length,2);
  f.requests[1].resolve([{id:'1',title:'Updated',reviewStatus:'approved'}]);
  await nextTurn();
  assert.match(f.nodes.mr49ListRows.innerHTML,/Updated/);
  f.dialog.open=false;
  f.emit('mosh:tasks-refreshed');
  assert.equal(f.requests.length,2);
});

test('completion response for a previous account cannot appear in the new account',async()=>{
  const f=fixture();f.api.showList('completed');
  f.emit('mosh:session-expired');
  assert.equal(f.requests[0].options.signal.aborted,true);
  f.setAccount({id:'U2',employeeId:'E2'});
  f.api.showList('completed');
  f.requests[0].resolve([{id:'1',title:'Previous account private task',reviewStatus:'approved'}]);
  f.requests[1].resolve([{id:'2',title:'Current account task',reviewStatus:'approved'}]);
  await nextTurn();
  assert.match(f.nodes.mr49ListRows.innerHTML,/Current account task/);
  assert.doesNotMatch(f.nodes.mr49ListRows.innerHTML,/Previous account/);
});

test('failed completed request shows feedback and can be retried',async()=>{
  const f=fixture();f.api.showList('completed');
  f.requests[0].reject(new Error('Unavailable'));
  await nextTurn();
  assert.match(f.nodes.mr49ListRows.innerHTML,/تعذّر تحديث المهام المنجزة/);
  f.click('data-mr49-completed-refresh');
  assert.equal(f.requests.length,2);
  f.requests[1].resolve([]);
  await nextTurn();
  assert.match(f.nodes.mr49ListRows.innerHTML,/لا توجد مهام منجزة/);
});
