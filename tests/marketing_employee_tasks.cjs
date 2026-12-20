const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function workspace(scope) {
  const user = {id:'user', employeeId:'E1', active:true, department:'السوشال ميديا',
    marketingTasksOnly:true, canReceiveSocialTasks:true, canExecuteMarketingAssignment:true};
  const filter = {addEventListener(event,listener){this.select = value => listener({target:{value}});}};
  const host = {dataset:{}, style:{setProperty(){}},
    querySelector:key=>key==='#auth38CustomerFilter'?filter:null, querySelectorAll:()=>[]};
  const tabs = {id:'m15Tabs_marketing', style:{display:'none'}};
  const section = {
    id:'marketingApp', dataset:{}, children:[tabs,host], querySelector:()=>host,
    classList:{toggle(){}, contains:key=>key==='active'}
  };
  const document = Object.assign(new EventTarget(), {
    readyState:'loading', querySelector:key=>key==='.view.active'?section:null,
    getElementById:id=>id===section.id?section:null
  });
  const view = {
    document, state:{salesTasks:[]}, setTimeout(){}, setInterval(){},
    Mosh34:{E:String}, MoshApi:{user},
    MoshAuth37:{current:()=>user, taskScope:()=>scope, departmentApp:()=>'social', canModule:()=>false},
    MoshUI15:{tabState:(app,mode)=>{tabs.active=mode;}},
    MoshTaskUI:{nameHtml:t=>t.id, clientHtml:t=>t.customer},
    productiveTaskCustomer:t=>t.customer,
    productiveCustomerOptions:(tasks,selected)=>[...tasks.map(t=>t.customer),selected].join(','),
    productiveCustomerTaskCard:()=>'', taskCustomerHeading:()=>'', taskViewMarkup:String,
    taskViewDepartmentMarkup:String
  };
  view.window = view;
  const context = vm.createContext(view);
  for(const file of ['social-subtasks.js','44-mosh-v38-my-tasks-enforcement-js.js','45-mosh-v41-employee-task-sync-js.js']){
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../js',file),'utf8'),context);
  }
  const refresh = () => {
    document.dispatchEvent(new Event('mosh:tasks-refreshed'));
    return [...host.innerHTML.matchAll(/data-auth38-open="([^"]+)"/g)].map(match=>match[1]);
  };
  return {view, host, tabs, section, refresh, filter};
}

test('the personal heading follows account changes and keeps the selected task type visible',()=>{
  const {view,host,section,refresh} = workspace('mine');
  const user = view.MoshApi.user;
  user.name='  أحمد   الشويكي ';
  refresh();
  assert.match(host.innerHTML,/المهام الرئيسية/);
  assert.match(host.innerHTML,/المهام الخاصة بـ <bdi>أحمد الشويكي<\/bdi>/);
  assert.match(host.innerHTML,/يا <bdi>أحمد<\/bdi>، هذه المهام الموكلة إليك/);
  section.dataset.departmentTaskKind='subtask';
  refresh();
  assert.match(host.innerHTML,/المهام الفرعية/);
  user.name='نور <اسم> & علي';
  refresh();
  assert.match(host.innerHTML,/نور &lt;اسم&gt; &amp; علي/);
  assert.doesNotMatch(host.innerHTML,/أحمد|<اسم>/);
  user.name='';
  view.state.staffProfiles=[{id:'E2',name:'آخر'},{id:'E1',name:'سامي'}];
  refresh();
  assert.match(host.innerHTML,/المهام الخاصة بـ <bdi>سامي<\/bdi>/);
  assert.doesNotMatch(host.innerHTML,/آخر/);
});

for(const scope of ['mine','department']){
  test('Marketing employee tabs follow the actual assignment with legacy department and '+scope+' scope',()=>{
    const {view,host,tabs,section,refresh,filter} = workspace(scope);
    const own = {id:'own', department:'التسويق', customer:'visible', assigneeId:'E1',
      status:'in_progress', employeeState:'new'};
    const excluded = {...own, customer:'excluded'};
    const queued = {...own, id:'queue', customer:'queue-client', parentTaskId:'parent', assigneeId:'E2',
      socialFlow:{stage:'key_account', keyAccountId:'E2', keyAccountIds:['E2','E1']}};
    const published = {...own, id:'published', parentTaskId:'parent',
      socialFlow:{stage:'published', keyAccountId:'E1', spentAmount:'42', currency:'USD'}};
    view.state.salesTasks = [
      own, queued, published,
      {...excluded, id:'other', assigneeId:'E2'}, {...excluded, id:'design', department:'التصميم'},
      {...excluded, id:'closed', status:'completed'}, {...excluded, id:'deleted', deletedAt:'now'},
      {...excluded, id:'archive', archivedAt:'now'}, {...excluded, id:'private', origin:'personal-task'},
      {...excluded, id:'team', sharedTeamContainer:true}
    ];
    assert.deepEqual(refresh(), ['own']);
    assert.equal(tabs.active, 'running');
    assert.equal(tabs.style.display, '');
    assert.doesNotMatch(host.innerHTML, /excluded|data-mr49-list/);
    section.dataset.departmentTaskKind = 'subtask';
    assert.deepEqual(refresh(), ['queue','published']);
    assert.equal(tabs.active, 'subtasks');
    assert.match(host.innerHTML, /بانتظار تأكيد الإنهاء/);
    assert.doesNotMatch(host.innerHTML, /excluded|data-mr49-list/);
    filter.select('queue-client');
    assert.deepEqual(refresh(), ['queue']);
    queued.socialFlow.keyAccountIds = ['E2'];
    assert.deepEqual(refresh(), ['published']);
    assert.doesNotMatch(host.innerHTML, /queue-client/);
    published.status = 'completed';
    assert.deepEqual(refresh(), []);
  });
}
