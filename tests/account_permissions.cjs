// Real permission functions with an isolated DOM and API snapshot; no network/database.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../js/43-mosh-auth-v37-js.js'),'utf8');
function between(start,end){const a=source.indexOf(start),b=source.indexOf(end,a+start.length);assert.ok(a>=0&&b>a);return source.slice(a,b);}
class Element{
 constructor(text='',onclick=''){this.textContent=text;this.attrs=new Map();this.classes=new Set();this.hidden=false;this.values={};this.priorities={};if(onclick)this.attrs.set('onclick',onclick);this.style={getPropertyValue:k=>this.values[k]||'',getPropertyPriority:k=>this.priorities[k]||'',setProperty:(k,v,p)=>{this.values[k]=v;this.priorities[k]=p;},removeProperty:k=>{delete this.values[k];delete this.priorities[k];}};this.classList={add:k=>this.classes.add(k),remove:k=>this.classes.delete(k),contains:k=>this.classes.has(k)};}
 hasAttribute(k){return this.attrs.has(k);}getAttribute(k){return this.attrs.get(k)??null;}setAttribute(k,v){this.attrs.set(k,String(v));}removeAttribute(k){this.attrs.delete(k);}
 closest(selector){return selector==='button,a,[role="button"],[onclick]'?this:null;}matches(){return false;}
}
function fixture({tabs=false,sourceCode=source}={}){
 const context=vm.createContext({});
 vm.runInContext(between('const APPS=','const GLOBAL_HELP='),context);
 const apps=vm.runInContext('APPS.map(([app])=>app)',context),actions=vm.runInContext('ACTIONS.map(([action])=>action)',context);
 const modules=Object.fromEntries(apps.map(app=>[app,Object.fromEntries(actions.map(action=>[action,['marketing','tasks'].includes(app)||app==='social'&&['view','approvals','reports'].includes(action)]))]));
 const user={id:'restricted-manager',roleId:'role_manager',department:'التسويق',active:true,moduleOverrides:modules,globalOverrides:{},taskScope:'department'};
 const role={id:'role_manager',scope:'department',scopeActions:Object.fromEntries(actions.map(a=>[a,true])),modules:{},globals:{}};
 const links=Object.fromEntries(apps.map(app=>[app,new Element(app,`goApp('${app}',this)`)]));
 const ids=new Map(),controls=new Map(),listeners=new Map(),events=[],toasts=[];
 for(const app of apps){if(tabs){ids.set('#'+app+'App',new Element());for(const mode of ['distribution','running','assign'])controls.set('#m15Tabs_'+app+' [data-mode="'+mode+'"]',[new Element(),new Element()]);}}
 const extraLinks=[new Element('لوحة التحكم','goApp( "sales", this)'),new Element('قائمة القسم',"goApp('hr',this)")];
 function select(selector){
  if(selector==='[onclick]')return [...Object.values(links),...extraLinks];
  if(selector==='#appSidebar [onclick]')return Object.values(links);
  if(controls.has(selector))return controls.get(selector);
  const legacy=selector.match(/goApp\('\s*([a-z]+)'/);if(selector.startsWith('[onclick*=')&&legacy)return [...Object.values(links),...extraLinks].filter(el=>el.getAttribute('onclick').includes("goApp('"+legacy[1]+"'"));
  return [];
 }
 Object.assign(context,{activeUser:user,runningLanding:'',MoshApi:{user,auth:{roles:[role]}},ROOT_ROLE:'app_programmer',state:{staffProfiles:[],departmentManagers:{}},norm:v=>String(v||'').trim().toLowerCase().replace(/\s+/g,' '),clean:v=>String(v??'').trim(),loadDb:()=>context.MoshApi.auth,
  $:selector=>ids.get(selector)||select(selector)[0]||null,$$:select,registerCoreRole(){},updateIdentity(){},currentApp:()=>'',setTimeout(){},safeToast:message=>toasts.push(message),
  document:{addEventListener:(name,fn)=>listeners.set(name,fn),dispatchEvent:event=>{events.push(event.type);listeners.get(event.type)?.(event);}},CustomEvent:class{constructor(type){this.type=type;}}
 });
 context.window=context;
 vm.runInContext(between('function roleOf(','function taskScopeOf('),context);
 const start=sourceCode.indexOf('function semanticAction('),end=sourceCode.indexOf('function startObserver(',start);
 vm.runInContext(sourceCode.slice(start,end),context);
 if(sourceCode.includes("document.addEventListener('mosh:refreshed',refreshPermissions);"))vm.runInContext("document.addEventListener('mosh:refreshed',refreshPermissions);",context);
 return {context,user,links,ids,controls,extraLinks,events,toasts,refresh(){context.document.dispatchEvent(new context.CustomEvent('mosh:refreshed'));}};
}
test('a Sales portfolio grants only the customer directory and scoped document controls',()=>{
 const {context:c,user}=fixture();
 Object.assign(user,{department:'المبيعات',roleId:'role_employee',taskScope:'mine',salesCustomerRevision:'first',
  salesCustomerActions:['list','details','create','edit']});
 c.MoshApi.auth.roles=[{id:'role_employee',scope:'department_limited',scopeActions:{view:true,running:true,details:true}}];
 user.moduleOverrides.sales={};
 const allowed=(command,label='')=>{
  const el=new Element(label,command);
  el.closest=selector=>selector==='#salesDynamic'?{}:null;
  const action=c.controlAction(el);
  return !action||c.controlPermission('sales',action,el);
 };
 for(const type of ['quotes','orders','cancelledquotes','servicecontracts','customergroup'])assert.equal(c.salesCustomerRoute(type),true);
 assert.equal(c.salesCustomerRoute('settings15'),null);
 for(const op of ['list','create','edit','assign','dashboard'])assert.equal(c.modulePerm('sales',op),false,op);
 assert.equal(allowed('openSalesTaskModal()','إنشاء مهمة مبيعات'),false);
 assert.equal(allowed('deleteQuote()','حذف'),false);
 assert.equal(c.globalPerm('createCustomers'),false);
 assert.equal(allowed('newQuote()'),true);
 assert.equal(allowed('newServiceContract()'),true);
 assert.equal(allowed("renderCustomerDetails('one')"),true);
 c.currentQuoteId='draft';c.unsavedNewQuoteId='draft';c.currentServiceContractId=null;
 user.moduleOverrides.sales.edit=false;
 for(const handler of ['saveQuoteForm()','saveServiceContract()','addContractLine()','addProductLine()'])assert.equal(allowed(handler),true,handler);
 c.currentQuoteId='existing';c.currentServiceContractId='existing';
 for(const handler of ['saveQuoteForm()','saveServiceContract()','addContractLine()','addProductLine()'])assert.equal(allowed(handler),false,handler);
 user.moduleOverrides.sales={create:false,details:false};
 assert.equal(allowed('newQuote()'),false);
 assert.equal(allowed("openQuote('one')"),false);
 assert.equal(allowed('saveServiceContract()'),true);
 user.salesCustomerActions=[];
 assert.equal(c.salesCustomerRoute('customergroup'),false);
 assert.equal(allowed('saveServiceContract()'),false);
 user.salesCustomerActions=['list'];
 user.moduleOverrides.sales.view=false;
 assert.equal(c.salesCustomerRoute('quotes'),false);
});
test('assigned Marketing entry overrides legacy navigation only and never grants other module rights',()=>{
 const f=fixture({tabs:true});
 Object.assign(f.user,{department:'السوشال ميديا',employeeId:'E1',roleId:'role_employee',taskScope:'mine',
  marketingTasksOnly:true,canReceiveSocialTasks:true,globalOverrides:{connectInstagram:true}});
 f.user.moduleOverrides.marketing={view:false,running:false,dashboard:true,assign:true};
 f.user.moduleOverrides.social={};
 f.refresh();
 assert.equal(f.links.marketing.classList.contains('mosh-auth-hidden'),false);
 assert.equal(f.ids.get('#marketingApp').hasAttribute('data-marketing-tasks-only'),true);
 for(const mode of ['running','distribution','assign']){
  for(const tab of f.controls.get('#m15Tabs_marketing [data-mode="'+mode+'"]')){
   assert.equal(tab.classList.contains('mosh-auth-hidden'),mode!=='running');
  }
 }
 for(const action of ['view','running'])assert.equal(f.context.modulePerm('marketing',action),true);
 for(const action of ['dashboard','list','details','status','create','assign','edit','approve','approvals','reports']){
  assert.equal(f.context.modulePerm('marketing',action),false,action);
 }
 assert.equal(f.context.modulePerm('social','view'),false);
 assert.equal(f.context.configuredModulePerm('marketing','view',f.user),false);
 for(const change of [{active:false},{employeeId:''},{mustChange:true},{marketingTasksOnly:false}]){
  assert.equal(f.context.modulePerm('marketing','view',{...f.user,...change}),false);
 }
 f.context.MoshApi.user={...f.user,department:'التسويق',marketingTasksOnly:false};
 f.refresh();
 assert.equal(f.links.marketing.classList.contains('mosh-auth-hidden'),true);
 assert.equal(f.ids.get('#marketingApp').hasAttribute('data-marketing-tasks-only'),false);
});
test('HR Marketing employees use their own workspace without inheriting legacy Social or management access',()=>{
 const f=fixture({tabs:true});
 const access={view:true,running:true,details:true,status:true};
 Object.assign(f.user,{department:'السوشال ميديا',employeeId:'E1',roleId:'role_employee',taskScope:'mine',
  marketingTasksOnly:false,marketingEmployeePermissions:{...access,formerPreset:true},
  moduleOverrides:{marketing:{view:false,running:false,details:false,status:false},social:access}});
 f.context.MoshApi.auth.roles=[{id:'role_employee',scope:'department_limited',scopeActions:access}];
 f.refresh();
 assert.equal(f.links.marketing.classList.contains('mosh-auth-hidden'),false);
 assert.equal(f.links.social.classList.contains('mosh-auth-hidden'),true);
 assert.equal(f.ids.get('#marketingApp').hasAttribute('data-marketing-tasks-only'),false);
 assert.equal(f.context.currentDepartmentApp(),'marketing');
 assert.equal(f.context.currentDepartmentApp(f.user.department),'social');
 for(const action of Object.keys(access)){
  assert.equal(f.context.modulePerm('marketing',action),true,action);
  assert.equal(f.context.modulePerm('social',action),false,action);
 }
 for(const action of ['dashboard','list','create','assign','edit','approve','approvals','reports']){
  assert.equal(f.context.modulePerm('marketing',action),false,action);
 }
 for(const change of [{active:false},{employeeId:''},{mustChange:true},{marketingEmployeePermissions:null}]){
  assert.equal(f.context.modulePerm('marketing','view',{...f.user,...change}),false);
 }
 assert.equal(f.context.configuredModulePerm('marketing','view',f.user),false);
 f.user.marketingEmployeePermissions={...access,status:false};
 assert.equal(f.context.modulePerm('social','view'),true);
 delete f.user.moduleOverrides.social;
 assert.equal(f.context.modulePerm('social','view'),false);
 assert.equal(f.context.configuredModulePerm('social','view',f.user),true);
 assert.equal(f.user.department,'السوشال ميديا');
 assert.equal(f.context.modulePerm('marketing','status'),false);
 f.user.workPermissions={marketing:{status:true,details:false,assign:true}};
 assert.equal(f.context.modulePerm('marketing','status','work'),true);
 assert.equal(f.context.modulePerm('marketing','details','work'),false);
 assert.equal(f.context.modulePerm('marketing','assign','work'),true);
 assert.equal(f.context.modulePerm('marketing','assign'),false);
 f.user.marketingEmployeePermissions.view=false;
 f.user.marketingTasksOnly=true;
 f.refresh();
 assert.equal(f.ids.get('#marketingApp').hasAttribute('data-marketing-tasks-only'),true);
 assert.equal(f.context.modulePerm('marketing','view'),true);
 assert.equal(f.context.modulePerm('marketing','details'),false);
});
test('active employees can read the handbook even with an old denial and without HR access',()=>{
 const f=fixture();
 delete f.user.moduleOverrides.instructions;
 f.context.applyPermissions();
 assert.equal(f.links.instructions.classList.contains('mosh-auth-hidden'),false);
 assert.equal(f.links.hr.classList.contains('mosh-auth-hidden'),true);
 assert.equal(f.context.modulePerm('instructions','edit'),false);
 assert.equal(f.context.modulePerm('instructions','view',{...f.user,active:false}),false);
 f.user.moduleOverrides.instructions={view:false,edit:true,create:true,delete:true,print:false};
 f.refresh();
 assert.equal(f.links.instructions.classList.contains('mosh-auth-hidden'),false);
 assert.equal(f.context.modulePerm('instructions','print'),false);
 for(const action of ['create','edit','delete']){
  assert.equal(f.context.modulePerm('instructions',action),false);
  assert.equal(f.context.modulePerm('instructions',action,{...f.user,isRoot:true,roleId:'app_programmer'}),false);
  assert.equal(f.context.modulePerm('instructions',action,{...f.user,canManageHandbook:true}),true);
 }
});
test('HR editor entry follows the current server capability and both routes',()=>{
 const f=fixture(),tab=new Element('إدارة تعليمات العمل');
 f.ids.set('#hrHandbookTab',tab);
 f.user.moduleOverrides.instructions={view:true};
 f.user.moduleOverrides.hr={view:true,edit:true};
 const visible=()=>{f.refresh();return !tab.classList.contains('mosh-auth-hidden');};
 assert.equal(visible(),false);
 f.user.canManageHandbook=true;
 assert.equal(visible(),true);
 f.user.moduleOverrides.hr.view=false;
 assert.equal(visible(),false);
 f.user.moduleOverrides.hr.view=true;
 f.user.moduleOverrides.instructions.view=false;
 assert.equal(visible(),true);
 f.user.moduleOverrides.instructions.view=true;
 f.user.canManageHandbook=false;
 assert.equal(visible(),false);
});
test('handbook titles do not trigger unrelated action checks and printing keeps its permission',()=>{
 const {context}=fixture(),button=new Element('حذف وتعديل مواعيد الدوام');
 assert.equal(context.controlAction(button),'delete');
 button.closest=selector=>selector==='#handbook17'?button:null;
 assert.equal(context.controlAction(button),'view');
 button.setAttribute('data-hb-print','all');
 assert.equal(context.controlAction(button),'print');
});
test('the new task button follows the server grant, ignoring legacy role and individual grants',()=>{
 const f=fixture(),header=new Element('+ مهمة جديدة','openStandaloneTaskModal()');
 f.ids.set('.top-actions .btn.primary[onclick*="openStandaloneTaskModal"]',header);
 f.context.MoshApi.auth.roles[0].globals.createTasks=true;
 f.user.globalOverrides.createTasks=true;
 const visible=()=>{f.refresh();return !header.classList.contains('mosh-auth-hidden')};
 assert.equal(visible(),false);
 f.user.canCreateGeneralTask=false;
 assert.equal(visible(),false);
 f.user.globalOverrides.createTasks=false;
 f.user.canCreateGeneralTask=true;
 assert.equal(visible(),true);
 f.user.canCreateGeneralTask=false;
 assert.equal(visible(),false);
 assert.equal(f.context.modulePerm('tasks','create'),true);
});
test('a task creator can distribute a new draft in Sales without editing existing assignments',()=>{
 const {context,user}=fixture();
 user.department='المبيعات';
 user.canCreateGeneralTask=true;
 user.globalOverrides.createTasks=false;
 user.moduleOverrides.sales={view:true,create:false,assign:false,edit:false};
 context.currentApp=()=> 'sales';
 context.$=selector=>selector==='#standaloneTaskModal.show'?{}:selector==='#standaloneTaskDepartment'?{value:'التصوير'}:null;
 const header=new Element('+ مهمة جديدة','openStandaloneTaskModal()');
 header.matches=selector=>selector.includes('.top-actions .new-task');
 const save=new Element('حفظ التوزيع');
 save.id='sd32SaveBtn';
 let draft=true;
 context.MoshSharedDistribution32={isCreationDraft:()=>draft};
 const blocked=target=>{
  let prevented=false;
  context.blockUnauthorizedClick({target,preventDefault(){prevented=true;},stopImmediatePropagation(){}});
  return prevented;
 };
 assert.equal(blocked(header),false);
 assert.equal(blocked(save),false);
 draft=false;
 assert.equal(blocked(save),true);
 draft=true;
 user.canCreateGeneralTask=false;
 user.globalOverrides.createTasks=true;
 user.moduleOverrides.photo={view:true,create:true};
 assert.equal(blocked(header),true);
 assert.equal(blocked(save),true);
 context.standaloneTaskSourceOrderId='ORDER';
 assert.equal(blocked(save),false);
 context.standaloneTaskSourceOrderId=null;
 context.MoshCustomerPackageTasks={draft:{customerPackageId:'P1'}};
 assert.equal(blocked(save),false);
});
test('social subtask grant allows the parent shortcut and social save only',()=>{
 const {context,user,ids,controls,refresh}=fixture({tabs:true});
 user.moduleOverrides.tasks={view:true,details:true,create:false,delete:false};
 context.currentApp=()=> 'tasks';
 const open=new Element('+ إضافة مهمة فرعية','openSubTaskModal("P1")');
 const save=new Element('حفظ وإضافة المهمة الفرعية','saveSubTask()');
 const cancel=new Element('إلغاء الأمر','cancelSubTask()');
 const other=new Element('إضافة مهمة','saveStandaloneTask()');
 const modal=new Element('حفظ وإضافة المهمة الفرعية إلغاء الأمر');
 modal.id='subTaskModal';
 for(const button of [modal,save,cancel]){
  button.closest=selector=>selector==='#subTaskModal'?modal:Element.prototype.closest.call(button,selector);
 }
 controls.set('#tasksApp button, #tasksApp a, #tasksApp [role="button"]',[open,other]);
 ids.set('#subTaskType',{value:'social'});
 const socialEditor='#subTaskModal.show #subTaskSocialAssignment:not([hidden])';
 ids.set(socialEditor,new Element());
 function blocked(target){
  let prevented=false;
  context.blockUnauthorizedClick({target,preventDefault(){prevented=true;},stopImmediatePropagation(){}});
  return prevented;
 }
 refresh();
 assert.ok(open.classList.contains('mosh-auth-hidden'));
 assert.ok(blocked(open)&&blocked(save));
 user.canCreateSocialSubtask=true;
 refresh();
 assert.ok(!open.classList.contains('mosh-auth-hidden'));
 assert.ok(!blocked(open)&&!blocked(save)&&!blocked(cancel)&&!blocked(modal));
 assert.ok(other.classList.contains('mosh-auth-hidden')&&blocked(other));
 ids.get('#subTaskType').value='department';
 assert.ok(blocked(save));
 ids.get('#subTaskType').value='social';
 ids.delete(socialEditor);
 assert.ok(blocked(save));
 user.canCreateSocialSubtask=false;
 refresh();
 assert.ok(open.classList.contains('mosh-auth-hidden')&&blocked(open));
});
test('permission pass completes with missing task tab groups and hides every denied department',()=>{
 const f=fixture();assert.doesNotThrow(()=>f.context.applyPermissions());
 for(const [app,link]of Object.entries(f.links)){assert.equal(link.classList.contains('mosh-auth-hidden'),!['dashboard','marketing','social','instructions'].includes(app),app);assert.equal(link.hasAttribute('aria-expanded'),false);}
});
test('task actions and a legacy company flag cannot grant the general task section',()=>{
 const f=fixture(),link=f.links.tasks;
 f.user.canTrackCompanyTasks=true;
 link.classList.add('r35-ui-navigation');
 f.refresh();
 assert.equal(f.context.modulePerm('tasks','view'),true);
 assert.equal(f.context.modulePerm('tasks','assign'),true);
 assert.equal(link.classList.contains('mosh-auth-hidden'),true);
 let blocked=false;
 f.context.blockUnauthorizedClick({target:link,preventDefault(){blocked=true;},stopImmediatePropagation(){}});
 assert.equal(blocked,true);
 f.user.canOpenTasksSection=true;
 f.refresh();
 assert.equal(link.classList.contains('mosh-auth-hidden'),false);
 f.user.canOpenTasksSection=false;
 f.refresh();
 assert.equal(link.classList.contains('mosh-auth-hidden'),true);
 assert.equal(link.style.getPropertyValue('display'),'none');
 assert.equal(f.context.modulePerm('marketing','assign'),true);
});
test('the account editor distinguishes a hidden general section from linked task permissions',()=>{
 const {context,user}=fixture();
 Object.assign(context,{esc:String,authCaption:String});
 vm.runInContext(between('const APP_HELP=', 'const ROLE_NAMES=') + between('function auth39Toggle(', 'function auth39SetApp('),context);
 const html=context.auth39AppCard(user,'tasks','المهمات');
 assert.match(html,/مخفي عن الموظف/);
 assert.match(html,/فتح المهام المرتبطة/);
 assert.match(html,/data-mod="tasks" data-act="view" data-state="1"/);
 assert.match(context.auth39AppCard(user,'marketing','التسويق'),/ظاهر للموظف/);
});
test('all task tabs, including multiple matching nodes, obey saved action permissions',()=>{
 const f=fixture({tabs:true});f.context.applyPermissions();
 for(const app of ['marketing','social','hr'])for(const [mode,action]of [['distribution','dashboard'],['running','running'],['assign','assign']])for(const tab of f.controls.get('#m15Tabs_'+app+' [data-mode="'+mode+'"]'))assert.equal(tab.classList.contains('mosh-auth-hidden'),!f.user.moduleOverrides[app][action],app+'/'+mode);
});
test('refresh replaces stale account permissions and hides previously allowed department links',()=>{
 const f=fixture();f.context.activeUser={...f.user,moduleOverrides:{...f.user.moduleOverrides,hr:{view:true}}};f.context.applyPermissions();assert.equal(f.links.hr.classList.contains('mosh-auth-hidden'),false);
 f.refresh();assert.equal(f.links.hr.classList.contains('mosh-auth-hidden'),true);assert.equal(f.links.hr.hasAttribute('aria-expanded'),false);assert.ok(f.events.includes('mosh:permissions-applied'));
});
test('navigation target is checked independently of its text and quote style',()=>{
 const f=fixture();f.context.applyPermissions();for(const link of f.extraLinks)assert.equal(link.classList.contains('mosh-auth-hidden'),true);
 const link=f.extraLinks[0];link.classList.add('r35-ui-navigation');let blocked=0;
 f.context.blockUnauthorizedClick({target:link,preventDefault(){blocked++;},stopImmediatePropagation(){blocked++;}});assert.equal(blocked,2);assert.equal(f.toasts.length,1);
});
test('root account retains access and a subsequently denied account cannot reuse its visible links',()=>{
 const f=fixture();const root={id:f.user.id,roleId:'app_programmer',isRoot:true,active:true,canOpenTasksSection:true};f.context.activeUser=root;f.context.MoshApi.user=root;f.context.applyPermissions();for(const link of Object.values(f.links))assert.equal(link.classList.contains('mosh-auth-hidden'),false);
 f.context.MoshApi.user=f.user;f.refresh();assert.equal(f.links.marketing.classList.contains('mosh-auth-hidden'),false);assert.equal(f.links.social.classList.contains('mosh-auth-hidden'),false);assert.equal(f.links.sales.classList.contains('mosh-auth-hidden'),true);
});
test('permission refresh cannot adopt another account identity',()=>{
 const f=fixture();f.context.MoshApi.user={id:'another-account',roleId:'app_programmer',active:true};f.refresh();assert.equal(f.context.activeUser.id,f.user.id);assert.equal(f.context.modulePerm('sales','view'),false);
});
test('permission updates leave an open warehouse screen in place',()=>{
 const f=fixture(),calls=[],timers=[];
 f.user.moduleOverrides.warehouses={view:true,running:true,dashboard:false};
 f.context.currentApp=()=> 'warehouses';
 f.context.setTimeout=callback=>timers.push(callback);
 f.context.openProductiveRunningTasksPage=app=>calls.push(app);
 f.context.applyPermissions();
 f.context.MoshOps18={isOperationPageOpen:app=>app==='warehouses'};
 assert.equal(timers.length,1);
 timers.shift()();
 for(let i=0;i<3;i++)f.context.applyPermissions();
 assert.deepEqual(timers,[]);
 assert.deepEqual(calls,[]);

 f.context.currentApp=()=> 'dashboard';
 f.context.applyPermissions();
 f.context.MoshOps18.isOperationPageOpen=()=>false;
 f.context.currentApp=()=> 'warehouses';
 f.context.applyPermissions();
 timers.shift()();
 f.context.applyPermissions();
 assert.deepEqual(calls,['warehouses']);
 assert.deepEqual(timers,[]);
});
test('completed-task access remains configurable and legacy creation grants are ignored',()=>{
 const f=fixture();
 const labels=vm.runInContext('ACCOUNT_GLOBALS.filter(([key])=>key.startsWith("personalTask")).map(([,label])=>label).join(" | ")',f.context);
 assert.equal(labels,'مهامي المنجزة');
 f.context.MoshApi.user={...f.user,personalTaskCreate:true,personalTaskCompleted:false};f.refresh();
 assert.equal(f.context.globalPerm('personalTaskCreate'),false);
 assert.equal(f.context.globalPerm('personalTaskCompleted'),false);
 f.context.MoshApi.user={...f.user,personalTaskCreate:false,personalTaskCompleted:true};f.refresh();
 assert.equal(f.context.globalPerm('personalTaskCreate'),false);
 assert.equal(f.context.globalPerm('personalTaskCompleted'),true);
});
test('regression fixture reproduces the former single-element forEach crash',()=>{
 const old=source.replaceAll("$$('#m15Tabs_'+app+' [data-mode=\"running\"]')","$('#m15Tabs_'+app+' [data-mode=\"running\"]')").replaceAll("$$('#m15Tabs_'+app+' [data-mode=\"assign\"]')","$('#m15Tabs_'+app+' [data-mode=\"assign\"]')");
 assert.notEqual(old,source);const f=fixture({sourceCode:old});assert.throws(()=>f.context.applyPermissions(),/forEach/);
});
