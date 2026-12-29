// Node-only Sales navigation, authorization, CSRF-client handoff and session tests.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const navigation=require('./department_sidebar_header.cjs');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const manifest=read('api-map.json');
assert(manifest.includes('js/sales-boards.js?v=') && manifest.indexOf('js/sales-boards.js')<manifest.indexOf('js/ui09-interface.js'));
for (const app of ['sales','marketing','accounting','hr']) {
  const nav=navigation(app), calls=[];
  nav.window.MoshCustomerPackages={available:()=>true,open:()=>calls.push('packages')};
  nav.window.MoshSalesBoards={available:()=>true,open:()=>calls.push('boards')};
  nav.refresh();nav.refresh();
  assert.equal(nav.find('subtasks'),undefined);
  assert.equal(nav.find('personal'),undefined);
  if(app!=='sales'){assert.equal(nav.find('boards'),undefined);continue;}
  assert.equal(nav.find('boards').textContent,'اللوحات الطرقية');
  assert.equal(nav.buttons.indexOf(nav.find('boards')),nav.buttons.indexOf(nav.find('customerPackages'))+1);
  nav.find('boards').onclick();
  assert.deepEqual(calls,['boards']);
  const old=nav.find('boards');
  nav.permissions.delete('view');nav.refresh();
  assert(!nav.find('boards'));
  old.onclick();assert.deepEqual(calls,['boards']);
  nav.permissions.add('view');nav.window.MoshSalesBoards.available=()=>false;nav.refresh();
  assert(!nav.find('boards'));
}
const active=new Set(['active']), calls=[],events={};
const button={isConnected:true,remove(){this.isConnected=false;},classList:{add(){},remove(){}},setAttribute(){},removeAttribute(){}};
const bar={querySelector:()=>button,querySelectorAll:()=>[],addEventListener(){}};
const view={classList:active,dataset:{},append(frame){this.frame=frame;frame.isConnected=true;},removeAttribute(){delete this.dataset.salesBoards;}};
active.contains=active.has.bind(active);
const shortcut={hidden:true,addEventListener(key,fn){this[key]=fn;}};
const panel={open:false,addEventListener(key,fn){this['on'+key]=fn;},showModal(){this.open=true;},
  close(){this.open=false;this.onclose();},append(frame){this.frame=frame;frame.isConnected=true;}};
const document={
  createElement(tag){assert.equal(tag,'iframe');return{contentWindow:{},focus(){},remove(){this.isConnected=false;}};},
  getElementById:key=>({salesApp:view,m15Tabs_sales:bar,salesBoardsOnlyNav:shortcut,salesBoardsOnlyDialog:panel})[key],
  addEventListener:(type,fn)=>events[type]=fn
};
const window={
  MoshApi:{user:{id:'abc',canManageSalesBoards:true},request:async(path,input)=>{calls.push([path,input]);return 'ok';}},
  MoshAuth37:{current:()=>window.MoshApi.user,canModule:(app,mode)=>app==='sales'&&mode==='view'}
};
vm.runInNewContext(read('js/sales-boards.js'),{window,document,AbortController,Blob,MutationObserver:class{observe(){}disconnect(){}}});
async function test(){
 const boards=window.MoshSalesBoards;
 const clickShortcut=()=>shortcut.click({preventDefault(){}});
 const select=user=>{window.MoshApi.user=user;events['mosh:permissions-applied']();};
 for (const user of [
  {id:'manager',roleId:'role_manager',department:'المبيعات',canManageSalesBoards:false},
  {id:'admin2',isRoot:true,roleId:'app_programmer',canManageSalesBoards:false},
  {id:'employee',roleId:'role_employee'},
  {id:'disabled',canManageSalesBoards:true,active:false},
  {id:'reset',canManageSalesBoards:true,mustChange:true},
  {id:'wrong-type',canManageSalesBoards:'true'}
 ]) {
   select(user);
   assert(!boards.available() && !boards.open() && shortcut.hidden);
   clickShortcut();assert(!panel.open);
   await assert.rejects(()=>boards.request({},'/state'));
 }
 assert.equal(calls.length,0);
 select({id:'admin',canManageSalesBoards:true});button.isConnected=true;
 assert(boards.available() && shortcut.hidden);
 window.MoshPermissions38={ownTasksOnly:()=>true};assert.equal(boards.open(),false);
 window.MoshPermissions38.ownTasksOnly=()=>false;assert(boards.open());
 const frame=view.frame,source=frame.contentWindow;
 assert.match(frame.src,/^pages\/sales-boards\/index\.html/);
 assert(boards.open());assert.equal(view.frame,frame);
 const headerClick=action=>{
   const tab={dataset:{departmentAction:action},matches:()=>false};
   let stopped=false;
   events.click({target:{closest:q=>q==='#m15Tabs_sales button'?tab:null},preventDefault(){},stopImmediatePropagation(){stopped=true;}});
   return stopped;
 };
 source.moshBoardExitState=()=> 'draft';
 window.confirm=()=>{throw Error('An overlay should not ask the user to leave');};
 for(const item of ['billing','customerPackages']) {
   assert.equal(headerClick(item),false);assert(boards.ownsFrame(source));assert(frame.isConnected);
 }
 window.confirm=()=>false;
 assert(headerClick('personal'));assert(frame.isConnected);
 source.moshBoardExitState=()=> 'busy';
 window.confirm=()=>true;
 assert(headerClick('personal'));assert(frame.isConnected);
 delete source.moshBoardExitState;
 await boards.request(source,'/state');
 await boards.request(source,'/state',{method:'PUT',body:'{"revision":2}'});
 assert.equal(calls.at(-1)[1].body.revision,2);
 await boards.request(source,'/revision');
 await boards.request(source,'/media',{method:'POST',body:new Blob(['sample'])});
 assert(calls.at(-1)[1].body instanceof Blob);
 await boards.request(source,'/media/'+'a'.repeat(48));
 assert(calls.at(-1)[1].binary);
 assert(calls.every(([p])=>p.startsWith('/sales/boards/')));
 await assert.rejects(()=>boards.request({},'/state'));
 await assert.rejects(()=>boards.request(source,'/../../tasks'));
 window.MoshApi.user.id='different';
 await assert.rejects(()=>boards.request(source,'/state'));
 events['mosh:session-expired']();assert(!frame.isConnected);
 assert(calls[0][1].signal.aborted);assert.equal(calls.length,5);
 // No general Sales access is needed for the designated executive.
 window.MoshAuth37.canModule=()=>false;
 window.MoshAuth37.current=()=>({id:'previous'});
 select({id:'executive',roleId:'role_employee',canManageSalesBoards:true});
 assert(shortcut.hidden);
 window.MoshAuth37.current=()=>window.MoshApi.user;
 events['mosh:login-complete']();
 assert(!shortcut.hidden);assert(!boards.available());assert(!boards.open());
 clickShortcut();assert(panel.open);
 assert(boards.ownsFrame(panel.frame.contentWindow));assert(!boards.ownsFrame({}));
 await boards.request(panel.frame.contentWindow,'/state');
 select({id:'executive',canManageSalesBoards:false});
 assert(!panel.open && !panel.frame.isConnected && shortcut.hidden);
 await assert.rejects(()=>boards.request(panel.frame.contentWindow,'/state'));
 assert.equal(calls.length,6);
 window.MoshAuth37.canModule=()=>true;
 select({id:'gm',canManageSalesBoards:true});button.isConnected=true;
 assert(boards.open());assert(boards.ownsFrame(view.frame.contentWindow));assert(shortcut.hidden);
 window.MoshApi.request=async()=>{throw Object.assign(new Error('denied'),{status:403});};
 await assert.rejects(()=>boards.request(view.frame.contentWindow,'/revision'),/denied/);
 assert(!view.frame.isConnected && !boards.available() && shortcut.hidden && !button.isConnected);
 select({id:'new-exec',canManageSalesBoards:true});button.isConnected=true;
 assert(boards.open());view.frame.contentWindow.moshBoardExitState=()=> 'busy';
 events['mosh:account-changed']();
 assert(!view.frame.isConnected && !boards.available() && shortcut.hidden);
 const html=read('pages/sales-boards/index.html');
 assert(html.includes('<body hidden>') && !html.includes('seed.json'));
 for (const parent of [{}, {MoshSalesBoards:{ownsFrame:()=>false}}]){
   const body={hidden:true};const direct={};
   vm.runInNewContext(read('pages/sales-boards/erp.js'),{parent,document:{body},window:direct});
   assert(!direct.MoshBoardAPI && !body.hidden && body.textContent.includes('غير متاحة'));
   vm.runInNewContext(read('pages/sales-boards/app.js'),{window:direct});
 }
 console.log('PASS sales manager and unauthorized users hidden, executive-only access, manager access revoked, direct URL denied.');
 assert(read('pages/sales-boards/app.js').includes("page='stock'"));
 console.log('PASS Sales only, next to packages, no task handling, authorized frame, scoped requests, logout and account changes.');
}
test().catch(e=>{console.error(e);process.exitCode=1;});
