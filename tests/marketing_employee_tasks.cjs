const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname,'../js/02-mosh-core-runtime-14.js'),'utf8');
const subtaskHelpers = source.slice(source.indexOf('function productiveIsSubtask('),source.indexOf('function productiveAssigneeIds('));

function workspace(scope, app='marketing') {
  const user = {id:'user', employeeId:'E1', active:true, taskScope:scope,
    ...(app==='marketing'
      ? {department:'السوشال ميديا',marketingTasksOnly:true,canReceiveSocialTasks:true,canExecuteMarketingAssignment:true}
      : {department:'التصميم',roleId:'role_employee',name:'نور علي'})};
  const departmentApp = (department=user.department)=>({
    'التصميم':'design','التسويق':'marketing','السوشال ميديا':'social','النشر':'social'
  })[department];
  const filter = {addEventListener(event,listener){this.select = value => listener({target:{value}});}};
  const search = {addEventListener(event,listener){
    if(event==='input')this.enter=value=>{this.value=value;listener({target:this});};
  }};
  const toggle = {
    addEventListener(event,listener){
      if(event==='click')this.click=()=>listener({target:this,currentTarget:this});
    },
    getAttribute(key){
      if(key==='aria-pressed')return host.innerHTML.match(/<button\b(?=[^>]*data-subtasks-only)[^>]*aria-pressed="(true|false)"/)?.[1];
    },
    focus(){}
  };
  const host = {dataset:{}, style:{setProperty(){}},
    querySelector:key=>({'#auth38CustomerFilter':filter,'[data-subtasks-only]':toggle,'#auth38MySearch':search})[key]||null,
    querySelectorAll:()=>[]};
  const tabs = {id:'m15Tabs_'+app, style:{display:'none'}, classList:{contains:()=>false}};
  const section = {
    id:app+'App', dataset:{}, children:[tabs,host], querySelector:()=>host,
    classList:{toggle(){}, contains:key=>key==='active'}
  };
  const document = Object.assign(new EventTarget(), {
    readyState:'loading', querySelector:key=>key==='.view.active'?section:null,
    getElementById:id=>id===section.id?section:null
  });
  const view = {
    document, state:{salesTasks:[]}, setTimeout(){}, setInterval(){},
    Mosh34:{E:String}, MoshApi:{user},
    MoshAuth37:{current:()=>user, taskScope:()=>scope, departmentApp,
      canModule:(key,action)=>app==='design'&&key==='design'&&['view','running','details','status'].includes(action)},
    staffManagesDepartment:()=>false, productiveTaskManager:()=>null,
    MoshUI15:{tabState:(key,mode)=>{if(key===app)tabs.active=mode;}},
    MoshTaskUI:{nameHtml:t=>view.esc(t.title||t.id), clientHtml:t=>t.customer},
    productiveTaskCustomer:t=>t.customer,
    productiveCustomerOptions:(tasks,selected)=>[...tasks.map(t=>t.customer),selected].join(','),
    productiveCustomerTaskCard:()=>'', taskCustomerHeading:()=>'', taskViewMarkup:String,
    taskViewDepartmentMarkup:String
  };
  view.window = view;
  const context = vm.createContext(view);
  vm.runInContext(source.match(/^function esc\(s\).+$/m)[0],context);
  vm.runInContext(subtaskHelpers,context);
  for(const file of ['social-subtasks.js','44-mosh-v38-my-tasks-enforcement-js.js','45-mosh-v41-employee-task-sync-js.js']){
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../js',file),'utf8'),context);
  }
  const refresh = () => {
    document.dispatchEvent(new Event('mosh:tasks-refreshed'));
    return [...host.innerHTML.matchAll(/data-auth38-open="([^"]+)"/g)].map(match=>match[1]);
  };
  return {view, host, tabs, section, refresh, filter, toggle, search};
}

test('employee subtasks show and search the current authorized parent even when it is filtered out',()=>{
  const {view,host,refresh,toggle,search}=workspace('all','design');
  const parent={id:42,title:'حملة الربيع',department:'التصميم',assigneeId:'E1',customer:'عميل',
    status:'in_progress',employeeState:'new'};
  const child={...parent,id:'child',title:'تصميم البوستر',parentTaskId:'42',parentTaskTitle:'العنوان القديم'};
  view.state.salesTasks=[parent,child];
  assert.deepEqual(refresh(),['42','child']);
  const cell=()=>[...host.innerHTML.matchAll(/<td\b[^>]*>(.*?)<\/td>/gs)].find(match=>match[1].includes(child.title))?.[1];
  assert.match(cell(),/تصميم البوستر.*task-parent-line.*تابعة لـ.*حملة الربيع/s);
  assert.equal((host.innerHTML.match(/task-parent-line/g)||[]).length,1);
  toggle.click();
  assert.deepEqual(refresh(),['child']);
  assert.match(cell(),/تابعة لـ.*حملة الربيع/s);
  // A title-only change must invalidate the child rendering without new version fields.
  parent.title='حملة الصيف <عرض> & هدية';
  assert.deepEqual(refresh(),['child']);
  assert.match(cell(),/حملة الصيف &lt;عرض&gt; &amp; هدية/);
  assert.doesNotMatch(host.innerHTML,/العنوان القديم|حملة الربيع|<عرض>/);
  search.enter('الصيف');
  assert.deepEqual(refresh(),['child']);
  search.enter('الربيع');
  assert.deepEqual(refresh(),[]);
  parent.assigneeId='E2';
  search.enter('');
  assert.deepEqual(refresh(),['child']);
  assert.match(cell(),/تابعة لـ.*العنوان القديم/s);
  assert.doesNotMatch(cell(),/حملة الصيف/);
});

test('employee links use only the stored title for inaccessible parents and never substitute parent IDs',()=>{
  const {view,host,refresh,toggle,search}=workspace('department','design');
  const own={department:'التصميم',assigneeId:'E1',customer:'عميل',status:'in_progress',employeeState:'new'};
  const parent={...own,id:'hidden-parent-id',title:'عنوان محجوب',assigneeId:'E2'};
  view.state.salesTasks=[
    parent,
    {...own,id:'linked',title:'بوستر',parentTaskId:parent.id,parentTaskTitle:'عرض <img src=x> & شعار'},
    {...own,id:'unloaded',title:'طباعة',parentTaskId:'unloaded-id',parentTaskTitle:'حملة محفوظة'},
    {...own,id:'unnamed',title:'تعديل',parentTaskId:'missing-title-id',parentTaskTitle:'  '}
  ];
  assert.equal(view.MoshPermissions38.canTask(parent),false);
  assert.deepEqual(refresh(),['linked','unloaded','unnamed']);
  toggle.click();
  assert.deepEqual(refresh(),['linked','unloaded','unnamed']);
  assert.equal((host.innerHTML.match(/task-parent-line/g)||[]).length,2);
  assert.match(host.innerHTML,/تابعة لـ.*عرض &lt;img src=x&gt; &amp; شعار/s);
  assert.match(host.innerHTML,/تابعة لـ.*حملة محفوظة/s);
  assert.doesNotMatch(host.innerHTML,/عنوان محجوب|hidden-parent-id|unloaded-id|missing-title-id|<img/);
  search.enter('محجوب');
  assert.deepEqual(refresh(),[]);
  search.enter('شعار');
  assert.deepEqual(refresh(),['linked']);
});

test('the single personal heading follows account changes without a separate task category',()=>{
  const {view,host,section,refresh} = workspace('mine');
  const user = view.MoshApi.user;
  user.name='  أحمد   الشويكي ';
  refresh();
  assert.equal(view.MoshPermissions38.personalTabName('marketing'),'أحمد الشويكي');
  assert.doesNotMatch(host.innerHTML,/auth38-my-kind|المهام الرئيسية|>المهام الفرعية</);
  assert.match(host.innerHTML,/المهام الخاصة بـ <bdi>أحمد الشويكي<\/bdi>/);
  assert.match(host.innerHTML,/يا <bdi>أحمد<\/bdi>، هذه المهام الموكلة إليك/);
  section.dataset.departmentTaskKind='subtask';
  refresh();
  assert.match(host.innerHTML,/<b>0<\/b><span>مهمة مفتوحة<\/span>/);
  assert.doesNotMatch(host.innerHTML,/auth38-my-kind|المهام الرئيسية|>المهام الفرعية<|مساحة الموظف · مهماتي فقط/);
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

test('subtask filtering respects the client, department allocations and account changes',()=>{
  const {view,refresh,filter,toggle}=workspace('all','design');
  const own={department:'التصميم',assigneeId:'E1',customer:'client-a',status:'in_progress',employeeState:'new'};
  view.state.salesTasks=[
    {...own,id:'allocation',parentTaskId:'shared',sharedDistributionChild:true,sharedNodeType:'department'},
    {...own,id:'child-a',parentTaskId:'allocation'},
    {...own,id:'child-b',parentTaskId:'main-b',customer:'client-b'},
    {...own,id:'other',assigneeId:'E2',customer:'client-b'}
  ];
  assert.deepEqual(refresh(),['allocation','child-a','child-b']);
  filter.select('client-a');
  assert.deepEqual(refresh(),['allocation','child-a']);
  toggle.click();
  assert.deepEqual(refresh(),['child-a']);
  Object.assign(view.MoshApi.user,{id:'other-user',employeeId:'E2'});
  assert.deepEqual(refresh(),['other']);
  assert.equal(toggle.getAttribute('aria-pressed'),'false');
});

for(const scope of ['mine','department','all']){
  test('Marketing combines assigned tasks, queues and publication handoffs under '+scope+' scope',()=>{
    const {view,host,tabs,section,refresh,filter,toggle} = workspace(scope);
    const own = {id:'own', department:'التسويق', customer:'visible', assigneeId:'E1',
      status:'in_progress', employeeState:'new'};
    const excluded = {...own, customer:'excluded'};
    const queued = {...own, id:'queue', customer:'queue-client', parentTaskId:'parent', assigneeId:'E2',
      socialFlow:{stage:'key_account', keyAccountId:'E2', keyAccountIds:['E2','E1']}};
    const published = {...own, id:'published', parentTaskId:'parent',
      socialFlow:{stage:'published', keyAccountId:'E1', spentAmount:'42', currency:'USD'}};
    view.state.salesTasks = [
      own, queued, published,
      {...excluded, id:'other-child', assigneeId:'E2', parentTaskId:'parent'},
      {...excluded, id:'other', assigneeId:'E2'}, {...excluded, id:'design', department:'التصميم'},
      {...excluded, id:'closed', status:'completed'}, {...excluded, id:'deleted', deletedAt:'now'},
      {...excluded, id:'archive', archivedAt:'now'}, {...excluded, id:'private', origin:'personal-task'},
      {...excluded, id:'team', sharedTeamContainer:true}
    ];
    assert.equal(view.MoshPermissions38.ownTasksOnly('marketing'),true);
    assert.deepEqual(refresh(), ['own','queue','published']);
    assert.match(host.innerHTML,/<b>3<\/b><span>مهام مفتوحة<\/span>/);
    assert.equal(tabs.active, 'running');
    assert.equal(tabs.style.display, '');
    assert.doesNotMatch(host.innerHTML, /excluded|data-mr49-list/);
    section.dataset.departmentTaskKind = 'subtask';
    assert.deepEqual(refresh(), ['own','queue','published']);
    assert.equal(tabs.active, 'running');
    assert.match(host.innerHTML, /بانتظار تأكيد الإنهاء/);
    assert.doesNotMatch(host.innerHTML, /excluded|data-mr49-list/);
    assert.match(host.innerHTML,/المهام الفرعية فقط/);
    assert.equal(toggle.getAttribute('aria-pressed'),'false');
    toggle.click();
    assert.deepEqual(refresh(), ['queue','published']);
    assert.equal(toggle.getAttribute('aria-pressed'),'true');
    assert.equal(tabs.active,'running');
    assert.doesNotMatch(host.innerHTML,/excluded/);
    filter.select('queue-client');
    assert.deepEqual(refresh(), ['queue']);
    assert.match(host.innerHTML,/<b>1<\/b><span>مهمة مفتوحة<\/span>/);
    queued.socialFlow.keyAccountIds = ['E2'];
    assert.deepEqual(refresh(), ['published']);
    toggle.click();
    assert.equal(toggle.getAttribute('aria-pressed'),'false');
    assert.deepEqual(refresh(), ['own','published']);
    assert.doesNotMatch(host.innerHTML, /queue-client/);
    published.status = 'completed';
    assert.deepEqual(refresh(), ['own']);
    own.status = 'completed';
    assert.deepEqual(refresh(), []);
  });

  test('Design employees see only their own active tasks regardless of '+scope+' scope',()=>{
    const {view,host,tabs,section,refresh,filter,toggle} = workspace(scope,'design');
    const permissions = view.MoshPermissions38;
    const own = {id:'main', department:'التصميم', customer:'first-client', assigneeId:'E1',
      assignee:'نور علي', status:'in_progress', employeeState:'new'};
    const child = {...own, id:'child', parentTaskId:'parent', customer:'second-client'};
    const excluded = {...own,customer:'excluded-client'};
    const colleague = {...excluded,id:'colleague',assigneeId:'E2'};
    const unassigned = {...excluded,id:'unassigned',assigneeId:'',assignee:''};
    view.state.staffProfiles = ['E2','E1'].map(id=>({id,name:own.assignee,department:own.department}));
    view.state.salesTasks = [
      own,child,colleague,unassigned,
      {...colleague,id:'other-child',parentTaskId:'parent'},
      {...excluded,id:'stale-name',assigneeId:''}, {...excluded,id:'team',sharedTeamContainer:true},
      {...excluded,id:'deleted',deletedAt:'now'}, {...excluded,id:'archive',archivedAt:'now'},
      {...excluded,id:'closed',status:'completed'}, {...excluded,id:'cancelled',status:'cancelled'}
    ];
    assert.equal(permissions.ownTasksOnly('design'),true);
    assert.equal(permissions.personalTabName('design'),own.assignee);
    assert.equal(permissions.canTask(own),true);
    assert.equal(permissions.canTask(colleague),false);
    assert.equal(permissions.canTask(unassigned),false);
    section.dataset.departmentTaskKind='subtask';
    assert.deepEqual(refresh(),['main','child']);
    assert.equal(tabs.active,'running');
    assert.equal(tabs.style.display,'');
    assert.match(host.innerHTML,/المهام الخاصة بـ <bdi>نور علي<\/bdi>/);
    assert.doesNotMatch(host.innerHTML,/excluded-client|المهام الرئيسية|>المهام الفرعية<|auth38-my-kind/);
    assert.match(host.innerHTML,/المهام الفرعية فقط/);
    assert.equal(toggle.getAttribute('aria-pressed'),'false');
    toggle.click();
    assert.deepEqual(refresh(),['child']);
    assert.equal(toggle.getAttribute('aria-pressed'),'true');
    assert.equal(tabs.active,'running');
    assert.doesNotMatch(host.innerHTML,/excluded-client/);
    toggle.click();
    assert.deepEqual(refresh(),['main','child']);
    assert.equal(toggle.getAttribute('aria-pressed'),'false');
    filter.select('second-client');
    assert.deepEqual(refresh(),['child']);
    // Stale display names must not keep a task or its client visible after reassignment.
    child.assigneeId='E2';
    assert.equal(permissions.canTask(child),false);
    assert.deepEqual(refresh(),['main']);
    assert.doesNotMatch(host.innerHTML,/second-client|excluded-client/);
  });
}
