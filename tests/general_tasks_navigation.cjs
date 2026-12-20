const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const sidebar = require('./department_sidebar_header.cjs');

function read(file) { return fs.readFileSync(path.join(__dirname, '../js', file), 'utf8'); }
const core = read('02-mosh-core-runtime-14.js');
const part = (start, end) => core.slice(core.indexOf(start), core.indexOf(end, core.indexOf(start)));

function fixture(lazy=false) {
  const calls = [], list = {};
  const user = {id:'user', canTrackCompanyTasks:true, canOpenTasksSection:false};
  const toolbar = {style:{setProperty(name,value){this[name]=value;},removeProperty(name){delete this[name];}}};
  const view = id => {
    const classes = new Set();
    return {id,classList:{add:x=>classes.add(x),remove:x=>classes.delete(x),contains:x=>classes.has(x)},
      querySelector:()=>toolbar};
  };
  const dashboard = view('dashboardApp'), tasks = view('tasksApp'), dept = view('designApp');
  Object.assign(tasks,{dataset:{page:'tasks'},setAttribute(){},removeAttribute(){},prepend(){}});
  dashboard.classList.add('active');
  const views = [dashboard, tasks, dept];
  const box = {dataset:{}, replaceChildren(){this.content='';}, setAttribute(){}, removeAttribute(){}};
  const status = {classList:{toggle(){}}, setAttribute(){}};
  const ids = {pageLoadStatus:status, crumb:{}, allTasksContainer:box};
  for(const node of views)ids[node.id]=node;
  const active = () => views.find(node=>node.classList.contains('active'));
  const document = Object.assign(new EventTarget(),{
    readyState:'loading', querySelector:active, getElementById:id=>ids[id],
    querySelectorAll:key=>key==='.view'?views:lazy&&key==='section.view[data-page]'?[tasks]:[],
    createElement:()=>({content:{childElementCount:1,firstElementChild:{id:tasks.id,matches:()=>true,childNodes:[]}}})
  });
  const api = {
    user, usesPersonalTasksBoard:()=>false, sectionPending:()=>true,
    ensureSection:async()=>{calls.push('bootstrap');},
    hydrateTaskFamily:async id=>{calls.push('family/'+id);return true;},
    taskPage:async ()=>{calls.push('list');return {data:[],meta:{total:0,lastPage:1}};}
  };
  const auth = {canOpenTasksSection:()=>user.canOpenTasksSection,canModule:()=>true,current:()=>user};
  const ctx = {document, AbortController, AbortSignal, CustomEvent, HTMLElement:class{},
    fetch:async()=>({ok:true,text:async()=>''}),
    MoshAuth37:auth, MoshApi:api, MENU_FIRST_DEPARTMENT_APPS:new Set(),
    PRODUCTIVE_DEPARTMENTS:{}, closeSubTaskWorkspace(){}, pushHistory(){}, APP_LIST_DEFAULT_PAGE_SIZE:20,
    getAppListState:()=>list, openTaskDetails:id=>{box.content=id;}, paintAllTasks:()=>{box.content='list';}};
  ctx.window=ctx;
  vm.createContext(ctx);
  vm.runInContext(part('function canOpenGeneralTaskList(', 'function toggleDrop(')+
    part('let activeTaskViewContext=', 'function formatTaskChatTime(')+
    part('async function renderAllTasks()', 'function companyTaskStatusMarkup('),ctx);
  ctx.allTasksFeedback=()=>{};
  vm.runInContext(read('page-loader.js'),ctx);
  ctx.MoshPages.configure({pages:{tasks:{html:'tasks.html'}}});
  ctx.MoshPages.installNavigation();
  vm.runInContext(read('44-mosh-v38-my-tasks-enforcement-js.js'),ctx);
  return {ctx,calls,active,user,box,toolbar,auth,api};
}

test('standalone task routes fail closed even with broad module permissions', async () => {
  const {ctx,active,auth,calls}=fixture();
  for(const flag of [()=>false,undefined]){
    auth.canOpenTasksSection=flag;
    assert.equal(ctx.goApp('tasks'),false);
    assert.equal(ctx.MoshPages.open('tasks',()=>assert.fail('list opened')),false);
    assert.equal(ctx.MoshPermissions38.renderMine('tasks'),false);
    assert.equal(active().id,'dashboardApp');
  }
  const nav=sidebar('tasks');
  assert.equal(nav.window.MoshSidebar09.openLinkedSection('tasks'),false);
  assert.deepEqual(nav.calls,[]);
  ctx.goApp('design');
  assert.equal(active().id,'designApp');
  assert.deepEqual(calls,[]);
});

test('internal record links keep their original permissions and cannot return to the general board', async () => {
  const {ctx,calls,active,toolbar,auth,box}=fixture(true);
  const open = () => ctx.openAppWith('tasks',()=>ctx.openTaskDetailsFromAll('T42'));
  auth.canModule=()=>false;
  assert.equal(await open(),false);
  auth.canModule=()=>true;
  assert.equal(await open(),true);
  assert.equal(box.content,'T42');
  assert.equal(toolbar.style.display,'none');
  assert.equal(active().id,'tasksApp');
  assert.equal(ctx.goApp('tasks'),false);
  await vm.runInContext(ctx.fullTaskBackAction(),ctx);
  assert.equal(active().id,'dashboardApp');
  assert.deepEqual(calls,['family/T42']);
});

test('a pending standalone navigation rechecks permission after the template and bootstrap arrive', async () => {
  const {ctx,user,api,active}=fixture(true);
  const pending=Promise.withResolvers();
  user.canOpenTasksSection=true;
  api.ensureSection=()=>pending.promise;
  const route=ctx.goApp('tasks');
  await Promise.resolve();
  user.canOpenTasksSection=false;
  pending.resolve();
  assert.equal(await route,false);
  assert.equal(active().id,'dashboardApp');
});

test('revoking the standalone section clears its list and blocks late paints', async () => {
  const {ctx,user,api,active,toolbar,box}=fixture();
  user.canOpenTasksSection=true;
  const pending=Promise.withResolvers();
  api.taskPage=({signal})=>{pending.signal=signal;return pending.promise;};
  ctx.goApp('tasks');
  assert.equal(active().id,'tasksApp');
  assert.equal(toolbar.style.display,undefined);
  box.content='old list';
  user.canOpenTasksSection=false;
  ctx.document.dispatchEvent(new Event('mosh:permissions-applied'));
  assert.equal(pending.signal.aborted,true);
  assert.equal(active().id,'dashboardApp');
  assert.equal(box.content,'');
  await ctx.openAppWith('tasks',()=>ctx.openTaskDetailsFromAll('T11'));
  pending.resolve({data:[],meta:{total:0,lastPage:1}});
  await pending.promise;
  assert.equal(box.content,'T11');
});
