(function(){
'use strict';
const KEY='mosh_erp_auth_v37';
const VERSION=2;
const ROOT_ROLE='app_programmer';
const APPS=[
 ['it','قسم تكنولوجيا المعلومات'],['dashboard','اللوحة الرئيسية'],['tasks','المهمات'],['admin','قسم الإدارة'],['hr','قسم الموارد البشرية'],['sales','قسم المبيعات'],['marketing','قسم التسويق'],['social','قسم النشر'],['design','قسم التصميم'],['photo','قسم التصوير'],['editing','قسم المونتاج'],['promotion','قسم الترويج'],['logistics','قسم الخدمات الإدارية'],['purchases','قسم المشتريات'],['accounting','قسم المحاسبة'],['warehouses','المستودعات العامة'],['platform','منصة MOSH MEDIA'],['archive','الأرشيف العام'],['instructions','تعليمات العمل بموش']
];
const ACTIONS=[['view','دخول / ظهور القسم'],['dashboard','لوحة التحكم'],['running','مهام جارية'],['approvals','اعتماد المدير'],['list','عرض القوائم والسجلات'],['details','فتح التفاصيل'],['create','إضافة / إنشاء'],['edit','تعديل / حفظ'],['status','تغيير الحالة'],['assign','توزيع / إسناد'],['delete','حذف'],['approve','اعتماد / رفض'],['attachments','المرفقات والرفع'],['reports','التقارير'],['print','طباعة / PDF'],['export','تصدير']];
const GLOBALS=[['communicationOversight','رقابة البريد الإلكتروني والدردشة — قراءة فقط'],["connectFacebook", "ربط صفحات Facebook الرسمية"],["publishFacebookDirect", "نشر Facebook مباشرة"],["scheduleFacebookDirect", "جدولة Facebook مباشرة"],["approveFacebookPosts", "اعتماد محتوى Facebook"],["viewFacebookInsights", "عرض إحصائيات Facebook"],['viewITSecrets','IT — إظهار ونسخ كلمات سر حسابات الشركة'],['manageITAccounts','IT — إدارة حسابات الشركة وتحديث أسرارها'],['connectInstagram','ربط حساب Instagram الرسمي'],['publishInstagramDirect','نشر Instagram مباشرة'],['scheduleInstagramDirect','جدولة Instagram مباشرة'],['approveInstagramPosts','اعتماد محتوى Instagram'],['viewInstagramInsights','عرض إحصائيات Instagram'],['appearanceSettings','ضبط المظهر والخطوط'],['systemCustomization','إعدادات النظام الكاملة'],['manageUsers','إدارة الحسابات'],['managePermissions','تعديل الصلاحيات'],['viewPasswords','إدارة كلمات السر'],['auditLog','سجل الدخول والتغييرات'],['createCustomers','إضافة عميل موحّد من التسويق أو المبيعات'],['editCustomers','تعديل بيانات العملاء الأساسية وحذفهم'],['manageOfficialStationery','إدارة ورقيات وختم موش الرسمي'],['approveOfficialSeal','اعتماد تغيير ختم موش الرسمي'],['publishAdministrativeCirculars','نشر تعميم إداري'],['notifications','التعاميم والتنبيهات'],['viewAllTasks','رؤية كامل المهام'],['editCoreTaskData','تعديل بيانات المهمة الأساسية'],['deleteTasks','حذف المهام'],['viewArchive','أرشيف المحذوف'],['zktecoStatus','البصمة — حالة الأجهزة'],['zktecoSyncActivity','البصمة — نشاط المزامنة'],['zktecoUnmapped','البصمة — سجلات غير مربوطة'],['zktecoRetry','البصمة — إعادة المحاولة'],['zktecoReconciliation','البصمة — المطابقة والتسوية'],['zktecoErrors','البصمة — أخطاء المزامنة'],['zktecoDeviceDetails','البصمة — تفاصيل الأجهزة'],['zktecoRawAudit','البصمة — السجل الخام'],['zktecoMappings','البصمة — ربط الموظفين'],['zktecoMappingActions','البصمة — تعديل الربط']];
const PERSONAL_TASK_GLOBALS=[
 ['personalTaskCompleted','مهامي المنجزة','إظهار زر وقائمة المهام التي أنجزها الموظف.'],
];
const ACCOUNT_GLOBALS=[...GLOBALS,...PERSONAL_TASK_GLOBALS,['completedPackageTasksOnly','مهام الباقات المنجزة فقط']];
const GLOBAL_HELP={...Object.fromEntries(PERSONAL_TASK_GLOBALS.map(([key,,help])=>[key,help])),viewITSecrets:'صلاحية مستقلة لكشف ونسخ أسرار حسابات الشركة عبر HTTPS وبعد تأكيد كلمة مرور موش. لا تكشف كلمات مرور دخول موش.',manageITAccounts:'إدارة بيانات حسابات الشركة وتحديث أسرارها. لا تمنح الاطلاع على الأسرار المحفوظة.',connectInstagram:'ربط وفصل حساب Instagram للعميل؛ لا يمنح النشر المباشر.',publishInstagramDirect:'إرسال المحتوى للنشر الفوري دون اعتماد آخر.',scheduleInstagramDirect:'اعتماد جدولة المحتوى مباشرة، منفصلة عن النشر الفوري.',approveInstagramPosts:'مراجعة واعتماد المحتوى المحال من مستخدم آخر. صلاحية مستقلة عن ربط الحساب.',viewInstagramInsights:'قراءة إحصائيات الحسابات والمنشورات من Instagram؛ لا يمنح النشر.',appearanceSettings:'يفتح فقط ضبط الخط، أحجام الكتابة، الألوان وراحة الواجهة. لا يفتح الحسابات أو تعديل الصلاحيات.',systemCustomization:'يفتح إعدادات النظام الكاملة مثل هوية النظام والسياسات. لا يمنح تعديل الصلاحيات إلا إذا سمحت بها منفصلة.',manageUsers:'إنشاء الحسابات وتعديلها وإيقافها وربطها بملفات الموظفين.',managePermissions:'فتح لوحة الصلاحيات وتغيير ما يراه ويفعله المستخدمون والأدوار.',viewPasswords:'إعادة تعيين كلمات السر من إدارة الحسابات؛ كلمات السر الحالية لا يمكن كشفها.',auditLog:'مشاهدة سجل الدخول والتغييرات الأمنية.',createCustomers:'صلاحية مستقلة لإضافة عميل من التسويق والمبيعات دون الدخول لقسم آخر.',editCustomers:'حق تعديل بطاقة العميل الأساسية، منفصل عن تعديل الملف التسويقي. يمنح عادة للمدير العام والمدير التنفيذي.',manageOfficialStationery:'تقديم طلب تغيير ختم موش الرسمي؛ الختم الحالي لا يتغير إلا بعد اعتماد المدير العام.',approveOfficialSeal:'الموافقة أو الرفض النهائي لطلب تغيير ختم الشركة الرسمي.',publishAdministrativeCirculars:'نشر قرار إداري لجميع الموظفين ورؤساء الأقسام لمدة محددة.',notifications:'إنشاء ومتابعة التعاميم والتنبيهات المسموح بها.',viewAllTasks:'رؤية مهمات أوسع من نطاق الموظف عندما تسمح صلاحيات القسم.',completedPackageTasksOnly:'يحصر المتابعة العامة للمهام بالخدمات المنجزة من الباقات. فعّل رؤية كامل المهام والمشاهدة والقائمة في قسم المهام.',editCoreTaskData:'تعديل عنوان المهمة والعميل والموعد والبيانات الأساسية.',deleteTasks:'الصلاحية القديمة محفوظة للتوافق. إلغاء المهام أصبح بطلب مصادقة التنفيذي ولا يجيز حذف سجل المهمة نهائياً.',viewArchive:'فتح أرشيف العناصر المحذوفة.',zktecoStatus:'عرض حالة أجهزة ZKTeco في الموارد البشرية.',zktecoSyncActivity:'عرض آخر نشاط ومزامنة للبصمة.',zktecoUnmapped:'عرض أحداث بصمة لم يتم ربطها بموظف.',zktecoRetry:'إعادة معالجة أحداث البصمة المعلقة.',zktecoReconciliation:'فتح أدوات المطابقة والتسوية.',zktecoErrors:'عرض أخطاء تكامل البصمة.',zktecoDeviceDetails:'عرض التفاصيل التقنية لأجهزة البصمة.',zktecoRawAudit:'عرض السجل الخام لتكامل البصمة.',zktecoMappings:'عرض ربط أرقام البصمة بملفات الموظفين.',zktecoMappingActions:'إضافة أو تعديل ربط الموظفين مع أجهزة البصمة.'};
const GLOBAL_GROUPS=[['رقابة التواصل',['communicationOversight']],["Facebook الرسمي", ["connectFacebook", "publishFacebookDirect", "scheduleFacebookDirect", "approveFacebookPosts", "viewFacebookInsights"]],['تكنولوجيا المعلومات وخزنة الشركة',['viewITSecrets','manageITAccounts']],['Instagram الرسمي',['connectInstagram','publishInstagramDirect','scheduleInstagramDirect','approveInstagramPosts','viewInstagramInsights']],['الواجهة والإعدادات',['appearanceSettings','systemCustomization']],['الحسابات والأمان',['manageUsers','managePermissions','auditLog']],['المهام والتواصل',['createGeneralTasks',...PERSONAL_TASK_GLOBALS.map(([key])=>key),'publishAdministrativeCirculars','notifications','viewAllTasks','completedPackageTasksOnly','editCoreTaskData','deleteTasks','viewArchive']],['إدارة العملاء',['createCustomers','editCustomers']],['الورقيات الرسمية',['manageOfficialStationery','approveOfficialSeal']],['تكامل البصمة ZKTeco',['zktecoStatus','zktecoSyncActivity','zktecoUnmapped','zktecoRetry','zktecoReconciliation','zktecoErrors','zktecoDeviceDetails','zktecoRawAudit','zktecoMappings','zktecoMappingActions']]];
const APP_HELP={it:'أرشيف المعدات والعهد وحسابات الشركة والاشتراكات ومهام قسم IT. كشف الأسرار يحتاج صلاحية مستقلة.',tasks:'تخصّ هذه الصلاحيات التعامل مع المهام. فتح قائمة المهمات العامة يتطلب إذناً مستقلاً.',admin:'لوحة الإدارة والتقارير والقرارات الإدارية.',hr:'الموظفون، الدوام، الإجازات، الطلبات، التقارير والبصمة حسب الصلاحيات الخاصة.',sales:'العملاء، الخدمات، عروض الأسعار وأوامر البيع.',marketing:'العملاء التسويقيون، الحملات وSocial Hub والتقارير.',design:'لوحة التصميم، المهام الجارية، المراجعات وتقارير الإنتاجية.',photo:'لوحة التصوير والمهام والتسليمات.',editing:'لوحة المونتاج والمهام والتسليمات.',promotion:'الترويج والحجوزات والمهام.',logistics:'طلبات اللوجستيات والحركة والعهد.',purchases:'طلبات وأوامر الشراء والموردون.',accounting:'الفواتير، السندات، القيود والتقارير المالية.',warehouses:'المستودعات والأصناف وحركات المخزون.',platform:'منصة MOSH MEDIA وما يرتبط بها.',archive:'أرشيف العناصر المحذوفة.',instructions:'دليل وسياسات الشركة.',dashboard:'الصفحة الرئيسية للموظف.'};
const ROLE_NAMES={role_admin:'مدير نظام',role_manager:'مدير قسم',role_employee:'موظف'};
let activeUser=null, adminTab='users', editorState=null, observer=null;
let runningLanding='';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const authCaption=(source,english)=>window.MoshLanguage?.markup(source,english)??esc(source);
const authOptionAttr=(source,english)=>window.MoshLanguage?.translatedAttributes("label",source,null,english)??"";
function shippedRoleName(role){const name=role?.id===ROOT_ROLE?"الحساب الأساسي / صانع التطبيق":ROLE_NAMES[role?.id];return name&&role.name===name?name:"";}
function authRoleCaption(role,fallback=""){const source=shippedRoleName(role);return source?authCaption(source):esc(role?.name??fallback);}
function authStaffOption(profile){const dept=profile.department||"بدون قسم",source=profile.name+" — "+dept;const translated=window.MoshLanguage?.translation(dept)??dept;return {source,attr:translated===dept?"":authOptionAttr(source,profile.name+" — "+translated)};}
function authSearchText(element){return [element?.textContent,...Array.from(element?.querySelectorAll("[data-mosh-language-label]")??[],marker=>marker.dataset.moshLanguageLabel)].join(" ");}
const clean=v=>String(v??'').trim();
const norm=v=>clean(v).toLowerCase().replace(/\s+/g,' ');
const iso=()=>new Date().toISOString();
const uid=p=>p+'-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);
function seal(s){return String(s);}
function unseal(){return "";}
function clone(x){return JSON.parse(JSON.stringify(x))}
function allModules(value=true){const o={};for(const [app] of APPS){o[app]={};for(const [a] of ACTIONS)o[app][a]=value;}return o}
function baseRoles(){
 const all=Object.fromEntries(GLOBALS.map(([k])=>[k,true]));
 const none=Object.fromEntries(GLOBALS.map(([k])=>[k,false]));
 const managerScope=Object.fromEntries(ACTIONS.map(([a])=>[a,true]));
 const employeeScope=Object.fromEntries(ACTIONS.map(([a])=>[a,['view','running','details','status'].includes(a)]));
 const managerBase=allModules(false); for(const app of ['dashboard','tasks']) for(const [a] of ACTIONS) managerBase[app][a]=['view','dashboard','running','list','details','create','edit','status','assign','print'].includes(a);
 const employeeBase=allModules(false);
 return [
  {id:ROOT_ROLE,name:'الحساب الأساسي / صانع التطبيق',protected:true,scope:'all',taskScope:'all',landing:'dashboard',scopeActions:managerScope,globals:all,modules:allModules(true)},
  {id:'role_admin',name:'مدير نظام',protected:true,scope:'all',taskScope:'all',landing:'dashboard',scopeActions:managerScope,globals:{...all,connectFacebook:false,publishFacebookDirect:false,scheduleFacebookDirect:false,approveFacebookPosts:false,viewFacebookInsights:false,viewITSecrets:false,manageITAccounts:false,viewPasswords:false,editCustomers:false,connectInstagram:false,publishInstagramDirect:false,scheduleInstagramDirect:false,approveInstagramPosts:false,viewInstagramInsights:false},modules:allModules(true)},
  {id:'role_manager',name:'مدير قسم',protected:true,scope:'department',taskScope:'department',landing:'dashboard',scopeActions:managerScope,globals:{...none,notifications:true,viewAllTasks:true},modules:managerBase},
  {id:'role_employee',name:'موظف',protected:true,scope:'department_limited',taskScope:'mine',landing:'running',scopeActions:employeeScope,globals:{...none,notifications:true},modules:employeeBase}
 ];
}
function defaultDb(){return {version:VERSION,users:[],roles:baseRoles(),security:{minLength:6,maxAttempts:5,lockMinutes:10,sessionMinutes:240,forceNewPassword:true},audit:[]}}
function normalizeDb(raw){
 const d=raw&&typeof raw==='object'?raw:defaultDb(); const oldVersion=Number(d.version)||1; d.version=VERSION; d.users=Array.isArray(d.users)?d.users:[]; d.roles=Array.isArray(d.roles)?d.roles:[]; d.security=Object.assign(defaultDb().security,d.security||{}); d.audit=Array.isArray(d.audit)?d.audit:[];
 const bases=baseRoles();
 for(const r of bases){
  const i=d.roles.findIndex(x=>x.id===r.id);
  if(i<0)d.roles.push(clone(r));
  else{
   const x=d.roles[i];x.protected=!!r.protected;
   if(r.id===ROOT_ROLE){Object.assign(x,clone(r));}
   else{
    if(oldVersion<2&&['role_employee','role_manager'].includes(r.id)){x.scope=r.scope;x.globals=clone(r.globals);x.modules=clone(r.modules);}
    x.scope=x.scope||r.scope;x.taskScope=x.taskScope||r.taskScope;x.landing=x.landing||r.landing;x.scopeActions=Object.assign({},r.scopeActions||{},x.scopeActions||{});
    x.globals=Object.assign({},r.globals||{},x.globals||{});
    x.modules=x.modules&&typeof x.modules==='object'?x.modules:{};
    for(const [app] of APPS){x.modules[app]=x.modules[app]&&typeof x.modules[app]==='object'?x.modules[app]:{};for(const [a] of ACTIONS)if(typeof x.modules[app][a]!=='boolean')x.modules[app][a]=!!r.modules?.[app]?.[a];}
   }
  }
 }
 d.users.forEach(u=>{u.globalOverrides=u.globalOverrides&&typeof u.globalOverrides==='object'?u.globalOverrides:{};u.moduleOverrides=u.moduleOverrides&&typeof u.moduleOverrides==='object'?u.moduleOverrides:{};u.active=u.active!==false;u.failed=Number(u.failed)||0;u.lockUntil=Number(u.lockUntil)||0;u.taskScope=['inherit','mine','department','all'].includes(u.taskScope)?u.taskScope:'inherit';u.landing=['inherit','running','dashboard'].includes(u.landing)?u.landing:'inherit';}); return d;
}
function loadDb(){return clone(MoshApi.auth);}
async function saveDb(d){return MoshApi.saveAccounts(d);}
function audit(){ /* Auth endpoints record server audit events. */ }
function roleOf(u=activeUser){if(!u)return null;return loadDb().roles.find(r=>r.id===u.roleId)||null}
function isRoot(u=activeUser){return !!u&&(u.isRoot===true||u.roleId===ROOT_ROLE)}
function deptApp(dept){const n=norm(dept);if(!n)return '';const map={
 'تكنولوجيا المعلومات':'it','قسم تكنولوجيا المعلومات':'it','it':'it',
 'الإدارة':'admin','قسم الإدارة':'admin','الموارد البشرية':'hr','قسم الموارد البشرية':'hr','المبيعات':'sales','قسم المبيعات':'sales','التسويق':'marketing','النشر':'social','قسم النشر':'social','السوشال ميديا':'social','السوشل ميديا':'social','قسم السوشال ميديا':'social','قسم التسويق':'marketing','التصميم':'design','قسم التصميم':'design','التصوير':'photo','قسم التصوير':'photo','المونتاج':'editing','قسم المونتاج':'editing','الترويج':'promotion','قسم الترويج':'promotion','اللوجستيات':'logistics','الخدمات الإدارية':'logistics','قسم الخدمات الإدارية':'logistics','المشتريات':'purchases','قسم المشتريات':'purchases','المحاسبة':'accounting','قسم المحاسبة':'accounting','المستودعات':'warehouses','المستودعات العامة':'warehouses','منصة mosh media':'platform','mosh media':'platform'};for(const k in map)if(norm(k)===n)return map[k];return ''}
function tri(v,base){return v===true?true:v===false?false:base}
const customerRecordGrant=key=>key==='createCustomers'||key==='editCustomers';
function customerRecordHelp(){
 const message='إضافة العملاء وتعديلهم من صلاحيات الأدمن والإدارة ومدير المبيعات الأساسي فقط.';
 return '<small>'+(window.MoshLanguage?.markup(message,'Only admins, Administration and the primary Sales manager can create and edit customers.')??message)+'</small>';
}
function globalPerm(key,u=activeUser){
 if(key==='personalTaskCreate'||!u||u.active===false)return false;
 if(customerRecordGrant(key)){
  const account=u===activeUser?window.MoshApi?.user:u;
  return !!account&&account.id===u.id&&account.active!==false&&!account.mustChange&&account.canManageCustomerRecords===true;
 }
 if(PERSONAL_TASK_GLOBALS.some(([permission])=>permission===key)&&typeof u[key]==="boolean")return u[key];
 if(isRoot(u))return true;
 // The header follows the server's current assignment, never old role or module checkboxes.
 if(key==='createTasks'||key==='createGeneralTasks')return u.canCreateGeneralTask===true;
 if(key==='appearanceSettings'&&globalPerm('systemCustomization',u))return true;
 const r=roleOf(u),override=u.globalOverrides?.[key];
 if(override===true||override===false)return override;
 if(Object.hasOwn(u.zktecoReadPermissions??{},key))return u.zktecoReadPermissions[key]===true;
 return !!r?.globals?.[key];
}
// The company board is a separate destination. A department can still open
// its own records with the ordinary task permissions.
function canOpenTasksSection(){
 return !!activeUser?.active&&!activeUser.mustChange&&activeUser.canOpenTasksSection===true;
}
function canNavigate(app){
 return app==='tasks'?canOpenTasksSection():modulePerm(app,'view');
}
// Only the signed-in employee's home follows HR. Explicit task departments
// and the account editor still use their original department values.
function currentDepartmentApp(department){
 if(department!==undefined)return deptApp(department);
 if(activeUser?.employeeId&&activeUser.marketingEmployeePermissions?.view===true)return 'marketing';
 return deptApp(activeUser?.department);
}
function modulePerm(app,action,u=activeUser){
 // Task commands opt into the server's scoped grant. Ordinary department
 // permissions (HR, invoices, plans, settings) always use the original role.
 if(u==='work'){
  u=activeUser;
  const grant=u?.workPermissions?.[app]?.[action];
  if(typeof grant==='boolean')return u.active!==false&&!u.mustChange&&grant;
 }
 // The assigned-work entry is a route, never a saved department permission.
 if(app==='marketing'&&u?.marketingTasksOnly===true&&!isRoot(u)){
  return u.active!==false&&!u.mustChange&&!!u.employeeId&&(action==='view'||action==='running');
 }
 const access=u?.marketingEmployeePermissions;
 if(access&&!isRoot(u)&&['view','running','details','status'].includes(action)){
  if(app==='marketing')return u.active!==false&&!u.mustChange&&!!u.employeeId&&access.view===true&&access[action]===true;
  if(app==='social'&&access.formerPreset===true)return false;
 }
 // Ignore a stale Social home for inherited access only. Never change the editor's saved values.
 if(app==='social'&&access&&deptApp(u.department)==='social')u={...u,department:'التسويق'};
 return configuredModulePerm(app,action,u);
}
function configuredModulePerm(app,action,u){
 if(!u||u.active===false)return false;
 // v40: the main employee dashboard is the universal home for every active account.
 // Department permissions still decide which department shortcuts/pages are available from it.
 if(app==='dashboard'||(app==='employeePortal'&&action==='view'))return true;
 if(app==='instructions'){
  if(action==='view')return true;
  if(['create','edit','delete'].includes(action))return u.canManageHandbook===true;
 }
  if(app==='tasks'&&action==='view'&&u.canTrackCompanyTasks===true)return true;
 if(app==='purchases'&&action==='approvals'&&u.purchaseExecutiveReviewer===true)return modulePerm(app,'view',u);
 if(isRoot(u))return true;const r=roleOf(u);let base=!!r?.modules?.[app]?.[action];
 const da=deptApp(u.department);
 if(r?.scope==='all')base=true;
 const profile=u?.employeeId&&typeof state!=='undefined'?(state.staffProfiles||[]).find(p=>String(p.id)===String(u.employeeId)):null;
 const managed=!!profile&&typeof isStaffAssignable==='function'&&isStaffAssignable(profile)&&Object.entries(effectiveDepartmentManagers()).some(([d,id])=>String(id)===String(u.employeeId)&&deptApp(d)===app);
 if((r?.scope==='department'||r?.scope==='department_limited')&&(app===da||managed))base=!!r?.scopeActions?.[action];
 if(app==='social'&&action==='view'&&configuredModulePerm('marketing','view',u)&&['connectInstagram','publishInstagramDirect','scheduleInstagramDirect','approveInstagramPosts','viewInstagramInsights','connectFacebook','publishFacebookDirect','scheduleFacebookDirect','approveFacebookPosts','viewFacebookInsights'].some(k=>globalPerm(k,u)))base=true;
const coverage=window.MoshApi?.departmentManagerCoverage;
 if(coverage?.actions?.[action]&&Object.entries(coverage.acting||{}).some(([department,id])=>String(id)===String(u.employeeId)&&deptApp(department)===app))base=true;
 const ov=u.moduleOverrides?.[app]?.[action]; return tri(ov,base);
}
function taskScopeOf(u=activeUser){if(!u)return 'none';if(isRoot(u))return 'all';const v=u.taskScope;if(['mine','department','all'].includes(v))return v;const r=roleOf(u);return ['mine','department','all'].includes(r?.taskScope)?r.taskScope:(r?.scope==='department_limited'?'mine':r?.scope==='department'?'department':'all')}
function landingOf(u=activeUser){if(!u)return 'running';const v=u.landing;if(v==='running'||v==='dashboard')return v;const r=roleOf(u);return r?.landing==='running'?'running':'dashboard'}
function hasAuthPermission(key){return globalPerm(key)}
function currentApp(){const v=$('.view.active');return v?.id?String(v.id).replace(/App$/,''):''}
function safeToast(msg,bad=false){if(window.MoshUI19?.toast)return MoshUI19.toast(msg);try{if(typeof toast==='function')return toast(msg,bad)}catch(e){};alert(window.MoshLanguage?.english(msg)??msg)}
function registerCoreRole(u){
 try{const d=loadDb();for(const r of d.roles){const p={};for(const [k] of GLOBALS)p[k]=!!r.globals?.[k];ROLE_DEFINITIONS[r.id]={id:r.id,name:r.name,permissions:p};}}
 catch(e){}
 try{if(u){currentUser.id=u.id;currentUser.employeeId=u.employeeId||'';currentUser.staffId=u.employeeId||'';currentUser.username=u.username;currentUser.name=u.name||u.username;currentUser.company=u.company||'Mosh Group';currentUser.roleId=u.roleId;}}catch(e){}
}
function updateIdentity(){
 if(!activeUser)return; const n=String(activeUser.name||activeUser.username||''),role=roleOf()?.name||'';
 const dn=$('#dashboardUserName');if(dn&&dn.textContent!==n)dn.textContent=n;
 const av=$('#topUserAvatar');
 if(av){(window.MoshLanguage?window.MoshLanguage.writeUiAttribute(av,"title",window.MoshLanguage.uiCaption('حسابي',"My account")):(av.title='حسابي'));av.style.cursor='pointer';av.onclick=openMyAccount;}
 const sc=$('#settingsCurrentAccount');const accountLabel=n+' — '+role;if(sc&&sc.textContent!==accountLabel)sc.innerHTML=esc(n)+' — '+(roleOf()?.id===ROOT_ROLE?(window.MoshLanguage?.markup(role)??esc(role)):esc(role));
 let bar=$('#auth37UserBar');if(!bar){bar=document.createElement('div');bar.id='auth37UserBar';bar.className='auth37-userbar';const host=$('.top-actions');if(host)host.appendChild(bar)}
 // Rebuild only when the identity changes: its child mutations are observed by applyPermissions.
 const identityKey=JSON.stringify([activeUser.id,n,role]);
 if(bar&&(bar.__moshIdentityKey!==identityKey||!bar.querySelector('#auth37LogoutBtn')||!bar.querySelector('#moshMiniToggle18'))){
 // Preserve the chat shortcut and its listeners across a header rebuild.
 const chat=bar.querySelector('#c09Shortcut');if(chat)bar.after(chat);
 bar.__moshIdentityKey=identityKey;
 bar.innerHTML='<div class="who"><b>'+esc(n)+'</b><small>'+(roleOf()?.id===ROOT_ROLE?(window.MoshLanguage?.markup(role)??esc(role)):esc(role))+'</small></div><button class="btn ghost mini18-top-button" type="button" id="moshMiniToggle18" title="لوحة عملي المصغّرة" aria-label="فتح لوحة عملي المصغّرة" aria-controls="moshMini18" aria-expanded="false" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;فتح لوحة عملي المصغّرة&quot;,&quot;Open up my little business painting&quot;],&quot;title&quot;:[&quot;لوحة عملي المصغّرة&quot;,&quot;My Work Mini Panel&quot;]}"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 8h18"/><rect x="12" y="11" width="6" height="6" rx="1"/></svg></button><button class="btn ghost auth37-logout" type="button" id="auth37LogoutBtn"><span data-mosh-language-label="Get out"><span data-mosh-arabic-source>خروج</span></span></button>';
 $('#auth37LogoutBtn')?.addEventListener('click',logout);
 $('#moshMiniToggle18')?.addEventListener('click',()=>window.MoshMini18?.toggle());
 }
}
function buildGate(){
 if($('#moshAuthGate'))return;const e=document.createElement('div');e.id='moshAuthGate';e.innerHTML='<div class="auth37-card"><div class="auth37-head"><div class="auth37-brand">MOSH ERP · SECURE ACCESS</div><h1 id="auth37GateTitle"><span data-mosh-language-label="Sign in"><span data-mosh-arabic-source>تسجيل الدخول</span></span></h1><p id="auth37GateSub"><span data-mosh-language-label="Entry into the company system"><span data-mosh-arabic-source>الدخول إلى نظام الشركة</span></span></p></div><div class="auth37-body"><div id="auth37GateMsg" class="auth37-msg" hidden></div><div id="auth37Setup" hidden></div><div id="auth37Login" hidden></div></div></div>';document.body.appendChild(e);
}
function gateMsg(t){
 const m=$('#auth37GateMsg');if(!m)return;
 m.hidden=!t;
 if(window.MoshLanguage)window.MoshLanguage.setText(m,t||'');else m.textContent=t||'';
}
function renderSetup(){
 buildGate();window.MoshLanguage ? window.MoshLanguage.setText($('#auth37GateTitle'),'إنشاء الحساب الأساسي') : ($('#auth37GateTitle').textContent='إنشاء الحساب الأساسي');window.MoshLanguage ? window.MoshLanguage.setText($('#auth37GateSub'),'يتم إنشاؤه مرة واحدة، ومنه تدير جميع الحسابات والصلاحيات.') : ($('#auth37GateSub').textContent='يتم إنشاؤه مرة واحدة، ومنه تدير جميع الحسابات والصلاحيات.');gateMsg('');
 $('#auth37Login').hidden=true;const p=$('#auth37Setup');p.hidden=false;p.innerHTML='<form id="auth37SetupForm"><div class="auth37-grid"><div class="auth37-field full"><label><span data-mosh-language-label="Name of principal account holder"><span data-mosh-arabic-source>اسم صاحب الحساب الأساسي</span></span></label><input id="auth37RootName" value="محمد الشويكي" required autocomplete="name"></div><div class="auth37-field full"><label><span data-mosh-language-label="Username"><span data-mosh-arabic-source>اسم المستخدم</span></span></label><input id="auth37RootUsername" required autocomplete="username" placeholder="مثال: mohamad" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;مثال: mohamad&quot;,&quot;Example: mohamad&quot;]}"></div><div class="auth37-field"><label><span data-mosh-language-label="Password"><span data-mosh-arabic-source>كلمة السر</span></span></label><input id="auth37RootPass" type="password" required autocomplete="new-password"></div><div class="auth37-field"><label><span data-mosh-language-label="Confirm password"><span data-mosh-arabic-source>تأكيد كلمة السر</span></span></label><input id="auth37RootPass2" type="password" required autocomplete="new-password"></div></div><div class="auth37-actions"><button class="auth37-btn primary" type="submit"><span data-mosh-language-label="Establishment of account and entry"><span data-mosh-arabic-source>إنشاء الحساب والدخول</span></span></button></div><div class="auth37-note"><span data-mosh-language-label="This account is protected from deleting or disruption, and the account management board has full powers."><span data-mosh-arabic-source>هذا الحساب محمي من الحذف أو التعطيل، ويملك لوحة إدارة الحسابات والصلاحيات كاملة.</span></span></div></form>';
 $('#auth37SetupForm').onsubmit=async e=>{e.preventDefault();const name=clean($('#auth37RootName').value),username=clean($('#auth37RootUsername').value),password=$('#auth37RootPass').value,password_confirmation=$('#auth37RootPass2').value;const button=e.submitter;if(button)button.disabled=true;try{await MoshApi.request('/auth/setup',{method:'POST',headers:{'Idempotency-Key':crypto.randomUUID()},body:{name,username,password,password_confirmation}});location.reload();}catch(error){gateMsg(error.message);}finally{if(button)button.disabled=false;}};
}
function renderLogin(message=''){
 buildGate();window.MoshLanguage ? window.MoshLanguage.setText($('#auth37GateTitle'),'تسجيل الدخول') : ($('#auth37GateTitle').textContent='تسجيل الدخول');window.MoshLanguage ? window.MoshLanguage.setText($('#auth37GateSub'),'اسم المستخدم وكلمة السر مطلوبان للدخول.') : ($('#auth37GateSub').textContent='اسم المستخدم وكلمة السر مطلوبان للدخول.');gateMsg(message);$('#auth37Setup').hidden=true;
 const p=$('#auth37Login');p.hidden=false;p.innerHTML='<form id="auth37LoginForm" autocomplete="off"><div class="auth37-field"><label for="auth37LoginUser"><span data-mosh-language-label="Username"><span data-mosh-arabic-source>اسم المستخدم</span></span></label><input id="auth37LoginUser" required maxlength="80" autocomplete="off" readonly><div id="auth37LoginSuggestions" class="entry36-suggestions" hidden></div></div><div class="auth37-field"><label for="auth37LoginPass"><span data-mosh-language-label="Password"><span data-mosh-arabic-source>كلمة السر</span></span></label><div class="auth40-passbox"><input id="auth37LoginPass" type="password" required maxlength="128" autocomplete="off" readonly><button class="auth40-eye" id="auth40PassToggle" type="button" title="إظهار كلمة السر" aria-label="إظهار كلمة السر" data-mosh-language-attributes="{&quot;title&quot;:[&quot;إظهار كلمة السر&quot;,&quot;Show Password&quot;],&quot;aria-label&quot;:[&quot;إظهار كلمة السر&quot;,&quot;Show Password&quot;]}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="3"/></svg></button></div></div><label class="auth40-remember"><input id="auth40RememberUser" type="checkbox" autocomplete="off"><span><span data-mosh-language-label="Suggest my username on this device"><span data-mosh-arabic-source>اقتراح اسم المستخدم على هذا الجهاز</span></span></span></label><div class="auth37-actions"><button class="auth37-btn primary auth41-login-submit" id="auth41LoginSubmit" type="submit" aria-live="polite"><span class="auth41-login-spinner" aria-hidden="true"></span><span class="auth41-login-label"><span data-mosh-language-label="Sign in"><span data-mosh-arabic-source>دخول</span></span></span></button></div><div class="auth41-login-progress" id="auth41LoginProgress" role="status" aria-live="polite" hidden><span data-mosh-language-label="Entry data check..."><span data-mosh-arabic-source>جارٍ التحقق من بيانات الدخول…</span></span></div><div class="auth37-note"><span data-mosh-language-label="Enter your password each time you sign in. Repeated failed attempts temporarily lock your account."><span data-mosh-arabic-source>أدخل كلمة السر عند كل تسجيل دخول. يُقفل الحساب مؤقتاً عند تكرار المحاولات الخاطئة.</span></span></div></form>';
 const pass=$('#auth37LoginPass'),eye=$('#auth40PassToggle');if(eye&&pass)eye.onclick=()=>{const show=pass.type==='password';pass.type=show?'text':'password';eye.classList.toggle('is-visible',show);const source=show?'إخفاء كلمة السر':'إظهار كلمة السر',english=show?'Hide password':'Show password';if(window.MoshLanguage){window.MoshLanguage.setAttribute(eye,'title',source,english);window.MoshLanguage.setAttribute(eye,'aria-label',source,english);}else{eye.title=source;eye.setAttribute('aria-label',source);}};
 const user=$('#auth37LoginUser'),checkbox=$('#auth40RememberUser'),suggestion=$('#auth37LoginSuggestions');
 for(const field of [user,pass]){
  field.value='';
  field.addEventListener('focus',()=>{field.readOnly=false;});
  field.addEventListener('input',()=>{if(field.readOnly)field.value='';});
 }
 checkbox.checked=false;
 const names=window.MoshLoginNames?.attach?.({username:user,password:pass,checkbox,suggestion});
 if(!names)checkbox.closest('label').hidden=true;
 $('#auth37LoginForm').onsubmit=async e=>{
  e.preventDefault();
  const form=e.currentTarget;
  if(form.dataset.submitting==='1')return;
  for(const field of [user,pass])if(!field.value)field.readOnly=false;
  if(!form.reportValidity())return;
  const username=clean(user.value),password=pass.value,remember=checkbox.checked;
  pass.value='';pass.type='password';suggestion.hidden=true;
  form.dataset.submitting='1';setLoginPending(true);
  try{
   if(await doLogin(username,password)){
    names?.save(username,remember);
    names?.reset();
    user.value='';
   }
  }finally{
   if(document.body.contains(form)){delete form.dataset.submitting;setLoginPending(false);}
  }
 };
}
window.addEventListener('pageshow',event=>{
 if(event.persisted&&$('#auth37LoginForm')&&!$('#moshAuthGate')?.hidden)renderLogin();
});
function setLoginPending(on){const form=$('#auth37LoginForm'),button=$('#auth41LoginSubmit'),label=button?.querySelector('.auth41-login-label'),progress=$('#auth41LoginProgress'),user=$('#auth37LoginUser'),pass=$('#auth37LoginPass'),remember=$('#auth40RememberUser'),eye=$('#auth40PassToggle');if(form)form.setAttribute('aria-busy',on?'true':'false');if(button){button.disabled=!!on;button.classList.toggle('is-loading',!!on)}if(label)(window.MoshLanguage?window.MoshLanguage.writeUiText(label,((on)?(window.MoshLanguage.uiCaption('جارٍ تسجيل الدخول…',"Signing in…")):(window.MoshLanguage.uiCaption('دخول',"Sign in"))),"textContent"):(label.textContent=on?'جارٍ تسجيل الدخول…':'دخول'));if(progress){progress.hidden=!on;if(on)window.MoshLanguage ? window.MoshLanguage.setText(progress,'جارٍ التحقق من بيانات الدخول…') : (progress.textContent='جارٍ التحقق من بيانات الدخول…')}[user,pass,remember,eye].forEach(el=>{if(el)el.disabled=!!on});}
function setLoginStage(text){
 const label=$('#auth41LoginSubmit .auth41-login-label'),progress=$('#auth41LoginProgress');
 const update=(element,fallback)=>{if(!element)return;const source=text||fallback;if(window.MoshLanguage)window.MoshLanguage.setText(element,source);else element.textContent=source;};
 update(label,'جارٍ تسجيل الدخول…');
 if(progress){progress.hidden=false;update(progress,'جارٍ فتح الحساب…');}
}
function refreshAuthenticatedUi(){try{if(typeof applySystemSettings==='function')applySystemSettings()}catch(e){}try{if(typeof renderDashboard==='function')renderDashboard()}catch(e){}try{window.MoshEmployeeView11?.refresh?.()}catch(e){}try{window.MoshTaskInbox49?.renderHome?.()}catch(e){}try{window.MoshWorkdesk50?.render?.(true)}catch(e){}try{window.MoshHomeNotices52?.render?.()}catch(e){}}
async function doLogin(username,password){
 try{
  const auth=await MoshApi.request('/auth/login',{method:'POST',body:{username,password}});
  if(!auth?.user?.id)throw new Error('تعذّر تأكيد الحساب بعد تسجيل الدخول.');
  if(!auth.user.welcomeAcknowledgedAt)await window.MoshWelcome?.show(auth.user.id);
  setLoginStage('جارٍ فتح حسابك…');
  const next=await MoshApi.refresh();
  const u=next?.user||auth.user;
  if(String(u.id)!==String(auth.user.id))throw new Error('تغيّر الحساب المسجّل دخوله في هذا المتصفح.');
  MoshApi.user=u;MoshApi.status={...(MoshApi.status||{}),authenticated:true,setupRequired:false};
  activeUser=u;activate(u,true);refreshAuthenticatedUi();
  document.dispatchEvent(new CustomEvent('mosh:login-complete'));
  return true;
 }catch(error){renderLogin(error.message);return false;}
}
function activate(u,fromGate=false){
 activeUser=u;registerCoreRole(u);document.documentElement.classList.remove('mosh-auth-pending');$('#appShell')?.style.removeProperty('visibility');const g=$('#moshAuthGate');if(g)g.hidden=true;updateIdentity();installAdminEntry();applyPermissions();startObserver();
 // v40: all accounts land on the universal employee home first; then the user opens any permitted department.
 try{if(typeof goApp==='function')goApp('dashboard')}catch(e){console.warn('auth home dashboard',e)}
 if(u.mustChange)setTimeout(()=>openMyAccount(true),100);
}
async function logout(){const name=(typeof currentUserDisplayName==='function'?currentUserDisplayName():(activeUser?.name||activeUser?.username||''));if(!confirm(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('هل أنت متأكد أنك تريد تسجيل الخروج؟'))??(window.MoshLanguage.uiCaption('هل أنت متأكد أنك تريد تسجيل الخروج؟',"Are you sure you want to log out?")))):(window.MoshLanguage?.english('هل أنت متأكد أنك تريد تسجيل الخروج؟') ?? 'هل أنت متأكد أنك تريد تسجيل الخروج؟')))))return;const button=$('#auth37LogoutBtn');if(button)button.disabled=true;const farewell=document.createElement('div');farewell.className='r14-farewell';farewell.innerHTML='<div><b><span data-mosh-language-label="God bless you,"><span data-mosh-arabic-source>يسّر الله أمرك،</span></span> '+esc(name||'صديقنا')+'</b><span><span data-mosh-language-label="Closing session..."><span data-mosh-arabic-source>جارٍ إنهاء الجلسة…</span></span></span></div>';document.body.appendChild(farewell);try{await MoshApi.flush();await MoshApi.request('/auth/logout',{method:'POST',body:{}});activeUser=null;MoshApi.user=null;document.dispatchEvent(new CustomEvent('mosh:logout-complete'));const sub=farewell.querySelector('span');if(sub)window.MoshLanguage ? window.MoshLanguage.setText(sub,'نلقاك على خير') : (sub.textContent='نلقاك على خير');setTimeout(()=>location.reload(),220);}catch(error){farewell.remove();if(button)button.disabled=false;safeToast(error.message,true);}}
function installAdminEntry(){
 const modal=$('#systemSettingsModal');if(modal&&!$('#auth37SettingsPanel')){const p=document.createElement('div');p.id='auth37SettingsPanel';p.className='settings-section';p.innerHTML='<div class="settings-section-title"><div><b><span data-mosh-language-label="Accounts and powers"><span data-mosh-arabic-source>الحسابات والصلاحيات</span></span></b><div class="muted"><span data-mosh-language-label="Entry registration, users, showing each account, addition, modification, deletion and appropriation powers."><span data-mosh-arabic-source>تسجيل الدخول، المستخدمون، ما يظهر لكل حساب، وصلاحيات الإضافة والتعديل والحذف والاعتماد.</span></span></div></div><button class="btn primary" type="button" id="auth37OpenAdminBtn"><span data-mosh-language-label="Open the board of powers"><span data-mosh-arabic-source>فتح لوحة الصلاحيات</span></span></button></div>';const anchor=modal.querySelector('.settings-account-panel');(anchor||modal.querySelector('.system-settings-head'))?.after(p);$('#auth37OpenAdminBtn').onclick=openAdmin;}
}
function openMyAccount(force=false){
 if(!activeUser)return;let m=$('#moshAccountModal');if(!m){m=document.createElement('div');m.id='moshAccountModal';document.body.appendChild(m)}m.hidden=false;m.dataset.force=force?'1':'0';const r=roleOf();m.innerHTML='<div class="auth37-editorback"><div class="auth37-editorbox" style="width:min(620px,100%)"><div class="auth37-editorhead"><div><b style="font-size:18px"><span data-mosh-language-label="My account"><span data-mosh-arabic-source>حسابي</span></span></b><div class="auth37-help">'+esc(r?.name||'')+' · '+esc(activeUser.department||'بدون قسم')+'</div></div>'+(force?'':'<button class="auth37-btn" id="auth37CloseAccount"><span data-mosh-language-label="Close"><span data-mosh-arabic-source>إغلاق</span></span></button>')+'</div><div class="auth37-editorbody"><div class="auth37-section"><h3>'+esc(activeUser.name||activeUser.username)+'</h3><p><span data-mosh-language-label="User name:"><span data-mosh-arabic-source>اسم المستخدم:</span></span> <bdi dir="ltr">'+esc(activeUser.username)+'</bdi></p></div>'+(force?'<div class="auth37-warn"><span data-mosh-language-label="The password must be changed before the application is followed."><span data-mosh-arabic-source>يجب تغيير كلمة السر قبل متابعة استخدام التطبيق.</span></span></div>':'')+'<form id="auth37PassForm" style="margin-top:15px"><div class="auth37-field"><label><span data-mosh-language-label="Current password"><span data-mosh-arabic-source>كلمة السر الحالية</span></span></label><input id="auth37CurPass" type="password" required></div><div class="auth37-grid"><div class="auth37-field"><label><span data-mosh-language-label="New password"><span data-mosh-arabic-source>كلمة السر الجديدة</span></span></label><input id="auth37NewPass" type="password" required></div><div class="auth37-field"><label><span data-mosh-language-label="Confirm the new password"><span data-mosh-arabic-source>تأكيد كلمة السر الجديدة</span></span></label><input id="auth37NewPass2" type="password" required></div></div><div id="auth37PassMsg" class="auth37-msg" hidden></div><div class="auth37-actions"><button class="auth37-btn primary" type="submit"><span data-mosh-language-label="Change the password"><span data-mosh-arabic-source>تغيير كلمة السر</span></span></button>'+(globalPerm('manageUsers')?'<button class="auth37-btn" type="button" id="auth37FromAccountAdmin"><span data-mosh-language-label="Accounts and powers"><span data-mosh-arabic-source>الحسابات والصلاحيات</span></span></button>':'')+'</div></form></div></div></div>';
 $('#auth37CloseAccount')?.addEventListener('click',()=>m.hidden=true);$('#auth37FromAccountAdmin')?.addEventListener('click',()=>{m.hidden=true;openAdmin()});
 $('#auth37PassForm').onsubmit=async e=>{e.preventDefault();const msg=$('#auth37PassMsg');try{const result=await MoshApi.request('/auth/password',{method:'PATCH',body:{current_password:$('#auth37CurPass').value,password:$('#auth37NewPass').value,password_confirmation:$('#auth37NewPass2').value}});activeUser=result.user;MoshApi.user=result.user;const d=loadDb();d.users=d.users.map(u=>u.id===activeUser.id?activeUser:u);MoshApi.auth=d;m.hidden=true;safeToast('تم تغيير كلمة السر.');if(force)location.reload();}catch(error){msg.hidden=false;msg.textContent=error.message;}};
}
function openAdmin(){if(!activeUser||!(globalPerm('manageUsers')||globalPerm('managePermissions')))return safeToast('لا تملك صلاحية إدارة الحسابات.',true);let a=$('#moshAuthAdmin');if(!a){a=document.createElement('div');a.id='moshAuthAdmin';document.body.appendChild(a)}a.hidden=false;renderAdmin(adminTab)}
function closeAdmin(){$('#moshAuthAdmin').hidden=true;editorState=null}
function renderAdmin(tab='users'){adminTab=tab;const a=$('#moshAuthAdmin');if(!a)return;const tabs=[['users','المستخدمون'],['roles','الأدوار'],['security','الأمان'],['audit','السجل']].filter(([id])=>id==='users'?globalPerm('manageUsers'):id==='roles'||id==='security'?globalPerm('managePermissions'):globalPerm('auditLog'));
 a.innerHTML='<div class="auth37-adminwin"><aside class="auth37-adminnav"><div class="title"><b><span data-mosh-language-label="Permissions"><span data-mosh-arabic-source>الصلاحيات</span></span></b><small>MOSH ERP</small></div>'+tabs.map(([id,n])=>'<button data-auth-tab="'+id+'" class="'+(id===tab?'active':'')+'">'+authCaption(n)+'</button>').join('')+'<div class="spacer"></div><button id="auth37AdminClose"><span data-mosh-language-label="Closing of the painting"><span data-mosh-arabic-source>إغلاق اللوحة</span></span></button></aside><main class="auth37-adminmain"><header class="auth37-admintop"><div><h2>'+authCaption(tabs.find(x=>x[0]===tab)?.[1]||'الصلاحيات')+'</h2><div class="auth37-help"><span data-mosh-language-label="Accounting control, what appears to the user, and what he can do."><span data-mosh-arabic-source>التحكم بالحسابات، ما يظهر للمستخدم، وما يستطيع تنفيذه.</span></span></div></div><div class="auth37-status on"><span data-mosh-language-label="Current account:"><span data-mosh-arabic-source>الحساب الحالي:</span></span> '+esc(activeUser.name||activeUser.username)+'</div></header><div id="auth37AdminContent" class="auth37-admincontent"></div></main></div>';
 $$('[data-auth-tab]').forEach(b=>b.onclick=()=>renderAdmin(b.dataset.authTab));$('#auth37AdminClose').onclick=closeAdmin;({users:renderUsers,roles:renderRoles,security:renderSecurity,audit:renderAudit}[tab]||renderUsers)();
}
function linkedStaff(u){try{const rows=Array.isArray(state?.staffProfiles)?state.staffProfiles:[];if(u?.employeeId){const p=rows.find(x=>String(x?.id)===String(u.employeeId)||String(x?.employeeNo||'')===String(u.employeeId));if(p)return p;}const n=norm(u?.name||u?.username||'');if(!n)return null;return rows.find(x=>norm(x?.name)===n||norm(x?.username)===n||norm(x?.email)===n)||null}catch(e){return null}}
function hasCompanyAccountDirectory(){
 return globalPerm('manageUsers') && activeUser?.canViewCompanyAccountDirectory===true;
}
function accountDate(value){
 return value?new Date(value).toLocaleString(window.MoshLanguage?.locale('ar-SY')??'ar-SY'):'—';
}
function userAccountRow(user, db, serial){
 const role=db.roles.find(item=>item.id===user.roleId);
 const linked=user.employeeId?linkedStaff(user):null;
 const own=user.id===activeUser.id;
 const flags=user.accountActions;
 const permitted=(key, fallback)=>flags ? flags[key]===true : fallback;
 const editable=db.users.some(item=>item.id===user.id);
 const id=esc(user.id);
 const actions=[];
 if(editable&&permitted('edit',!user.isRoot||isRoot()))actions.push(
  '<button class="auth37-btn auth37-mini" data-edit-user="'+id+'">'+authCaption('تعديل','Edit')+'</button>');
 if(editable&&permitted('permissions',!user.isRoot&&globalPerm('managePermissions')))actions.push(
  '<button class="auth37-btn auth37-mini" data-user-perm="'+id+'">'+authCaption('الصلاحيات','Permissions')+'</button>');
 if(editable&&!own&&permitted('toggle',!user.isRoot))actions.push(
  '<button class="auth37-btn auth37-mini" data-toggle-user="'+id+'">'+authCaption(user.active!==false?'إيقاف':'تفعيل')+'</button>');
 if(editable&&!own&&permitted('delete',!user.isRoot))actions.push(
  '<button class="auth37-btn danger auth37-mini" data-del-user="'+id+'">'+authCaption('حذف','Delete')+'</button>');
 const staff=linked?.name||user.employeeName||user.employeeId;
 return '<tr data-account-row="'+id+'"><td data-account-serial>'+serial+'</td><td><b data-mosh-record>'+esc(user.name||user.username)+'</b>'+
  (user.isRoot?'<div class="auth37-help">'+authCaption('الحساب الأساسي','Primary account')+'</div>':'')+
  '</td><td><bdi dir="ltr" data-mosh-record>'+esc(user.username)+'</bdi></td><td>'+authRoleCaption(role,user.roleId)+
  '<div class="auth37-help">'+authCaption(user.department||'بدون قسم')+'</div></td><td class="auth43-employee-cell">'+
  (staff?'<span class="auth43-linked" data-mosh-record>'+esc(staff)+'</span>':
   '<span class="auth43-unlinked">'+authCaption('غير مربوط','Unlinked')+'</span>')+
  '</td><td><span class="auth37-status '+(user.active!==false?'on':'off')+'">'+
  authCaption(user.active!==false?'مفعّل':'موقوف')+'</span></td><td>'+esc(accountDate(user.lastLogin))+
  '</td><td><div class="auth37-rowactions">'+(actions.join('')||authCaption('عرض فقط','View only'))+'</div></td></tr>';
}
function paintUserAccounts(content, users){
 const db=loadDb();
 const enabled=users.filter(user=>user.active!==false).length;
 const lastLogin=users.map(user=>user.lastLogin).filter(Boolean).sort().at(-1);
 const stat=(ar,en,value)=>'<div class="auth37-stat"><small>'+authCaption(ar,en)+'</small><b>'+esc(value)+'</b></div>';
 const headings=[['التسلسل','No.'],['المستخدم','User'],['اسم الدخول','Username'],['الدور / القسم','Role / Department'],
  ['الموظف المرتبط','Linked employee'],['الحالة','Status'],['آخر دخول','Last sign-in'],['إجراءات','Actions']];
 content.querySelector('#auth37UserCount').textContent=users.length;
 const list=content.querySelector('#auth37UsersList');
 list.innerHTML='<div class="auth37-cards" style="margin-bottom:14px">'+
  stat('الحسابات المفعّلة','Active accounts',enabled)+stat('الحسابات الموقوفة','Suspended accounts',users.length-enabled)+
  stat('آخر دخول','Last sign-in',accountDate(lastLogin))+
  '</div><div class="auth37-tablewrap"><table class="auth37-table"><thead><tr>'+
  headings.map(label=>'<th scope="col">'+authCaption(...label)+'</th>').join('')+
  '</tr></thead><tbody>'+users.map((user,index)=>userAccountRow(user,db,index+1)).join('')+
  '<tr id="auth37AccountNoMatches" hidden><td colspan="'+headings.length+'">'+
  authCaption('لا توجد حسابات مطابقة.','No matching accounts.')+'</td></tr></tbody></table></div>';
 const bind=(attribute, action)=>list.querySelectorAll('['+attribute+']').forEach(button=>{
  button.onclick=()=>action(button.getAttribute(attribute));
 });
 bind('data-edit-user',openUserEditor);
 bind('data-user-perm',openPermissionEditor);
 bind('data-toggle-user',toggleUser);
 bind('data-del-user',deleteUser);

 const input=content.querySelector('#auth37AccountSearch');
 const empty=list.querySelector('#auth37AccountNoMatches');
 const normalize=value=>norm(value.replace(/[_-]+/g,' '));
 const rows=Array.from(list.querySelectorAll('[data-account-row]'),row=>({
  row,
  search: normalize(Array.from(row.cells).slice(1, 6).map(authSearchText).join(' ')),
 }));
 const filter=()=>{
  const terms=normalize(input.value).split(' ').filter(Boolean);
  let hasResults=false;
  for(const {row,search} of rows){
   row.hidden=!terms.every(term=>search.includes(term));
   hasResults ||= !row.hidden;
  }
  empty.hidden=hasResults;
 };
 input.oninput=filter;
 filter();
}
async function renderUsers(){
 const content=$('#auth37AdminContent');
 if(!content||!globalPerm('manageUsers'))return;
 const owner=activeUser.id;
 const directory=hasCompanyAccountDirectory();
 const query=content.querySelector('#auth37AccountSearch')?.value ?? '';
 content.innerHTML='<div class="auth37-toolbar"><h3><span id="auth37UserCount"></span> '+authCaption('حساب','Accounts')+
  '</h3><div class="auth37-rowactions"><button type="button" class="auth37-btn primary" id="auth37AddUser">'+authCaption('+ إضافة مستخدم','Add user')+
  '</button>'+(canResetEmployeePasswords()?'<button type="button" class="auth37-btn" id="auth37PasswordReset">'+
  authCaption('إعادة تعيين كلمة السر','Reset Password')+'</button>':'')+
  '</div></div><div class="auth37-field" style="max-width:28rem"><label for="auth37AccountSearch">'+
  authCaption('بحث في الحسابات','Search accounts')+'</label><input id="auth37AccountSearch" type="search" autocomplete="off"></div>'+
  '<div id="auth37UsersList"></div>';
 content.querySelector('#auth37AccountSearch').value=query;
 content.querySelector('#auth37AddUser').onclick=()=>openUserEditor();
 content.querySelector('#auth37PasswordReset')?.addEventListener('click',openPasswordReset);
 if(!directory){
  paintUserAccounts(content,loadDb().users);
  return;
 }
 const list=content.querySelector('#auth37UsersList');
 list.innerHTML='<p role="status">'+authCaption('جارٍ تحميل الحسابات…','Loading accounts…')+'</p>';
 const current=()=>list.isConnected&&!$('#moshAuthAdmin')?.hidden&&activeUser?.id===owner
  && hasCompanyAccountDirectory();
 try{
  const users=[];
  let page=1,lastPage;
  do{
   const result=await MoshApi.request('/users?page='+page+'&perPage=100',{envelope:true,cache:'no-store'});
   if(!current())return;
   lastPage=Number(result?.meta?.lastPage);
   if(!Array.isArray(result?.data)||!Number.isInteger(lastPage)||lastPage<1){
    throw new Error('تعذّر تحميل قائمة الحسابات.');
   }
   users.push(...result.data);
   page++;
  }while(page<=lastPage);
  paintUserAccounts(content,users);
 }catch(error){
  if(!current())return;
  list.innerHTML='<p role="alert">'+esc(error.message)+'</p><button type="button" class="auth37-btn">'+
   authCaption('إعادة المحاولة','Try again')+'</button>';
  list.querySelector('button').onclick=()=>renderUsers();
 }
}
function staffOptions(selected='',eligible=null){
 const rows=(eligible??state.staffProfiles??[]).filter(profile=>profile?.name).sort((a,b)=>
  Number(!!a.hasAccount)-Number(!!b.hasAccount)||String(a.name).localeCompare(String(b.name),'ar')
 );
 const placeholder='<option value=""'+authOptionAttr('— اختر الموظف المرتبط —','— Choose an employee —')+'>— اختر الموظف المرتبط —</option>';
 return placeholder+rows.map(profile=>{
  const label=authStaffOption(profile);
  if(!eligible)return '<option value="'+esc(profile.id)+'" '+(String(selected)===String(profile.id)?'selected':'')+label.attr+'>'+esc(label.source)+'</option>';

  const [status,englishStatus]=profile.hasAccount?['عنده حساب','Has an account']:['بدون حساب','No account'];
  const department=profile.department||'بدون قسم';
  const englishDepartment=window.MoshLanguage?.translation(department)??department;
  const source=label.source+' · '+status;
  const english=profile.name+' — '+englishDepartment+' · '+englishStatus;
  return '<option value="'+esc(profile.id)+'" data-employee-name="'+esc(profile.name)+'" data-employee-department="'+esc(profile.department)+'" '+
   (profile.hasAccount?'disabled':'')+authOptionAttr(source,english)+'>'+esc(source)+'</option>';
 }).join('');
}
async function loadAccountEmployees(select,retry){
 const form=select.form;
 const submit=form.querySelector('button[type="submit"]');
 const status=form.querySelector('#auth37StaffStatus');
 const isOpen=()=>select.isConnected&&!select.closest('#moshAuthEditor')?.hidden;
 select.disabled=true;
 submit.disabled=true;
 retry.hidden=true;
 status.hidden=false;
 status.innerHTML=authCaption('جارٍ تحميل حالة حسابات الموظفين…','Loading employee account status…');
 try{
  const people=await MoshApi.request('/users/employee-account-status',{cache:'no-store'});
  if(!isOpen())return;
  select.innerHTML=staffOptions('',people);
  select.disabled=false;
  status.hidden=true;
  submit.disabled=false;
 }catch(error){
  if(!isOpen())return;
  status.innerHTML=authCaption('تعذّر تحميل حالة حسابات الموظفين.','Could not load employee account status.');
  retry.hidden=false;
 }
}
function roleOptions(selected=''){return loadDb().roles.filter(r=>r.id===selected||![ROOT_ROLE,'role_admin'].includes(r.id)).map(r=>'<option value="'+esc(r.id)+'" '+(r.id===selected?'selected':'')+(shippedRoleName(r)?authOptionAttr(r.name):'')+'>'+esc(r.name)+'</option>').join('')}
function deptOptions(selected=''){const vals=['الإدارة','الموارد البشرية','المبيعات','التسويق','النشر','التصميم','التصوير','المونتاج','الترويج','اللوجستيات','المشتريات','المحاسبة','المستودعات العامة','MOSH MEDIA',''];return vals.map(x=>'<option value="'+esc(x)+'" '+(x===selected?'selected':'')+authOptionAttr(x||'بدون قسم')+'>'+esc(x||'بدون قسم')+'</option>').join('')}
function showEditor(html){let e=$('#moshAuthEditor');if(!e){e=document.createElement('div');e.id='moshAuthEditor';document.body.appendChild(e)}e.hidden=false;e.innerHTML='<div class="auth37-editorback"><div class="auth37-editorbox">'+html+'</div></div>'}
function closeEditor(){$('#moshAuthEditor').hidden=true;editorState=null}
function openUserEditor(id=''){const d=loadDb(),u=d.users.find(x=>x.id===id),isNew=!u;if(u?.isRoot&&!isRoot())return;editorState={type:'user',id};showEditor('<div class="auth37-editorhead"><div><b style="font-size:18px">'+authCaption(isNew?'إضافة مستخدم':'تعديل المستخدم')+'</b><div class="auth37-help"><span data-mosh-language-label="Connect the account to a specific staff member so that my &amp;quot; assignments only &amp;quot; can be strictly limited to him."><span data-mosh-arabic-source>اربط الحساب بموظف محدد حتى يمكن حصر «مهماتي فقط» عليه بدقة.</span></span></div></div><button class="auth37-btn" id="auth37EditorClose"><span data-mosh-language-label="Close"><span data-mosh-arabic-source>إغلاق</span></span></button></div><form id="auth37UserForm" class="auth37-editorbody"><div class="auth37-grid"><div class="auth37-field"><label><span data-mosh-language-label="The apparent name"><span data-mosh-arabic-source>الاسم الظاهر</span></span></label><input id="auth37UName" value="'+esc(u?.name||'')+'" required></div><div class="auth37-field"><label><span data-mosh-language-label="User&#39;s name for entry"><span data-mosh-arabic-source>اسم المستخدم للدخول</span></span></label><input id="auth37UUsername" value="'+esc(u?.username||'')+'" required '+(u?.isRoot?'readonly':'')+'></div><div class="auth37-field auth43-linkbox"><label><span data-mosh-language-label="Computing Officer"><span data-mosh-arabic-source>الموظف المرتبط بالحساب</span></span> <b class="auth43-required">*</b></label><select id="auth37UStaff" '+(isNew?'disabled data-search-include-disabled aria-describedby="auth37StaffStatus"':'')+'>'+(isNew?'':staffOptions(u?.employeeId||''))+'</select>'+(isNew?'<div id="auth37StaffStatus" class="auth43-link-help" role="status" hidden></div><button id="auth37StaffRetry" type="button" class="auth37-btn auth37-mini" hidden>'+authCaption('إعادة المحاولة','Try again')+'</button>':'')+'<div class="auth43-link-help"><span data-mosh-language-label="This is the real employee &amp;apos; s file that will show him my &amp;quot; assignments only &amp;quot; , the staff member &amp;apos; s choice is mandatory for the staff member &amp;apos; s account."><span data-mosh-arabic-source>هذا هو ملف الموظف الحقيقي الذي ستظهر له «مهماتي فقط». اختيار الموظف إلزامي لحساب الموظف.</span></span></div></div><div class="auth37-field"><label><span data-mosh-language-label="Department"><span data-mosh-arabic-source>القسم</span></span></label><select id="auth37UDept">'+deptOptions(u?.department||'')+'</select></div><div class="auth37-field"><label><span data-mosh-language-label="Type of account/ role"><span data-mosh-arabic-source>نوع الحساب / الدور</span></span></label><select id="auth37URole" '+(u?.isRoot?'disabled':'')+'>'+roleOptions(u?.roleId||'role_employee')+'</select></div><div class="auth37-field"><label><span data-mosh-language-label="Scope of functions"><span data-mosh-arabic-source>نطاق المهمات</span></span></label><select id="auth37UTaskScope" '+(u?.isRoot?'disabled':'')+'><option value="inherit" '+(!u?.taskScope||u?.taskScope==='inherit'?'selected':'')+authOptionAttr("حسب الدور")+'>حسب الدور</option><option value="mine" '+(u?.taskScope==='mine'?'selected':'')+authOptionAttr("مهماتي فقط")+'>مهماتي فقط</option><option value="department" '+(u?.taskScope==='department'?'selected':'')+authOptionAttr("مهمات القسم")+'>مهمات القسم</option><option value="all" '+(u?.taskScope==='all'?'selected':'')+authOptionAttr("كل المهمات")+'>كل المهمات</option></select></div><div class="auth37-field"><label><span data-mosh-language-label="Entry page to the department"><span data-mosh-arabic-source>صفحة الدخول إلى القسم</span></span></label><select id="auth37ULanding" '+(u?.isRoot?'disabled':'')+'><option value="inherit" '+(!u?.landing||u?.landing==='inherit'?'selected':'')+authOptionAttr("حسب الدور")+'>حسب الدور</option><option value="running" '+(u?.landing==='running'?'selected':'')+authOptionAttr("المهمات الجارية / مهامي")+'>المهمات الجارية / مهامي</option><option value="dashboard" '+(u?.landing==='dashboard'?'selected':'')+authOptionAttr("لوحة التحكم")+'>لوحة التحكم</option></select></div><div class="auth37-field"><label>'+authCaption(isNew?'كلمة السر الأولية':'كلمة سر جديدة (اتركها فارغة بدون تغيير)')+'</label><input id="auth37UPass" type="password" '+(isNew?'required':'')+'></div><div class="auth37-field"><label><span data-mosh-language-label="Account Status"><span data-mosh-arabic-source>حالة الحساب</span></span></label><select id="auth37UActive" '+(u?.isRoot?'disabled':'')+'><option value="1" '+(u?.active!==false?'selected':'')+authOptionAttr("مفعّل")+'>مفعّل</option><option value="0" '+(u?.active===false?'selected':'')+authOptionAttr("موقوف")+'>موقوف</option></select></div><div class="auth37-field"><label><span data-mosh-language-label="Change the password on the first entry"><span data-mosh-arabic-source>تغيير كلمة السر عند أول دخول</span></span></label><select id="auth37UMust" '+(u?.isRoot?'disabled':'')+'><option value="1" '+((isNew?d.security.forceNewPassword:u?.mustChange)?'selected':'')+authOptionAttr("مطلوب")+'>مطلوب</option><option value="0" '+(!(isNew?d.security.forceNewPassword:u?.mustChange)?'selected':'')+authOptionAttr("غير مطلوب")+'>غير مطلوب</option></select></div></div><div id="auth37UserMsg" class="auth37-msg" hidden></div><div class="auth37-actions"><button class="auth37-btn primary" type="submit"><span data-mosh-language-label="Save account"><span data-mosh-arabic-source>حفظ الحساب</span></span></button></div></form>');$('#auth37EditorClose').onclick=closeEditor;$('#auth37UserForm').onsubmit=e=>{e.preventDefault();saveUser(id)};const staffSel=$('#auth37UStaff');if(staffSel)staffSel.onchange=()=>{
 const option=staffSel.selectedOptions[0];
 const profile=(state.staffProfiles||[]).find(item=>String(item.id)===staffSel.value);
 const department=option?.dataset.employeeDepartment??profile?.department;
 const name=option?.dataset.employeeName??profile?.name;
 if(department)$('#auth37UDept').value=department;
 if(name&&!$('#auth37UName').value.trim())$('#auth37UName').value=name;
 };
 if(isNew){
  const retry=$('#auth37StaffRetry');
  retry.onclick=()=>loadAccountEmployees(staffSel,retry);
  void loadAccountEmployees(staffSel,retry);
 }
}
async function saveUser(id){try{const d=loadDb(),old=d.users.find(x=>x.id===id),isNew=!old,msg=$('#auth37UserMsg');const bad=(t,fields=[])=>{msg.hidden=false;msg.textContent=t;window.MoshValidation09?.report(fields.map(id=>[document.getElementById(id),t]))};const name=clean($('#auth37UName').value),username=clean($('#auth37UUsername').value),pass=$('#auth37UPass').value,roleId=old?.isRoot?ROOT_ROLE:$('#auth37URole').value,taskScope=old?.isRoot?'all':$('#auth37UTaskScope').value,landing=old?.isRoot?'dashboard':$('#auth37ULanding').value,staffId=$('#auth37UStaff').value,selectedRole=d.roles.find(r=>r.id===roleId),mustLink=!old?.isRoot&&(taskScope==='mine'||roleId==='role_employee'||selectedRole?.scope==='department_limited');if(!name||!username)return bad('هذا الحقل مطلوب.',[...(!name?['auth37UName']:[]),...(!username?['auth37UUsername']:[])]);if(d.users.some(x=>x.id!==id&&norm(x.username)===norm(username)))return bad('اسم المستخدم مستخدم مسبقاً.',['auth37UUsername']);if((isNew||pass)&&pass.length<d.security.minLength)return bad('كلمة السر يجب ألا تقل عن '+d.security.minLength+' أحرف.',['auth37UPass']);if(isNew&&$('#auth37UStaff').disabled)return;if(isNew&&$('#auth37UStaff').selectedOptions[0]?.disabled)return bad('هذا الموظف عنده حساب بالفعل.',['auth37UStaff']);if(mustLink&&!staffId)return bad('اختر الموظف المرتبط بالحساب.',['auth37UStaff']);let u=old||{id:uid('USR'),createdAt:iso(),globalOverrides:{},moduleOverrides:{},failed:0,lockUntil:0,lastLogin:''};u.name=name;u.username=username;u.employeeId=staffId;u.department=$('#auth37UDept').value;u.roleId=roleId;u.taskScope=taskScope;u.landing=landing;u.active=(old?.isRoot||old?.id===activeUser?.id)?true:$('#auth37UActive').value==='1';u.mustChange=old?.isRoot?false:$('#auth37UMust').value==='1';if(pass)u.password=seal(pass);if(isNew)d.users.push(u);await saveDb(d);audit(isNew?'إضافة مستخدم':'تعديل مستخدم',(isNew?'تم إنشاء ':'تم تعديل ')+name);closeEditor();renderUsers();}catch(error){safeToast(error.message,true);}}
async function toggleUser(id){try{const d=loadDb(),u=d.users.find(x=>x.id===id);if(!u||u.isRoot)return;u.active=!u.active;if(!u.active&&activeUser?.id===u.id)return;await saveDb(d);audit(u.active?'تفعيل مستخدم':'إيقاف مستخدم',u.name||u.username);renderUsers()}catch(error){safeToast(error.message,true);}}
async function deleteUser(id){try{const d=loadDb(),u=d.users.find(x=>x.id===id);if(!u||u.isRoot)return;if(activeUser?.id===id)return safeToast('لا يمكن حذف الحساب المستخدم حالياً.',true);if(!confirm((window.MoshLanguage?window.MoshLanguage.uiPlain(window.MoshLanguage.uiTemplate(["حذف حساب ","؟"],"Delete the account for [MOSH0]?",[(u.name||u.username)])):('حذف حساب '+(u.name||u.username)+'؟'))))return;d.users=d.users.filter(x=>x.id!==id);await saveDb(d);audit('حذف مستخدم',u.name||u.username);renderUsers()}catch(error){safeToast(error.message,true);}}
function canResetEmployeePasswords(){
 const user=window.MoshApi?.user;
 return user?.isRoot===true&&user.active!==false&&!user.mustChange&&activeUser?.id===user.id;
}
function openPasswordReset(){
 if(!canResetEmployeePasswords())return;
 const actorId=window.MoshApi.user.id;
 const db=loadDb();
 const accounts=db.users.filter(account=>account.id!==actorId&&!isRoot(account));
 if(!accounts.length)return safeToast('لا توجد حسابات موظفين لإعادة تعيين كلمة سرها.',true);
 const choices=accounts.map(account=>{
  const name=account.name||account.username;
  const label=name===account.username?name:name+' · '+account.username;
  return '<option value="'+esc(account.id)+'">'+esc(label)+'</option>';
 }).join('');
 const reset={type:'password-reset'};
 const minLength=Math.max(6,Number(db.security.minLength)||6);
 editorState=reset;
 showEditor('<div class="auth37-editorhead"><b><span data-mosh-language-label="Reset Password"><span data-mosh-arabic-source>إعادة تعيين كلمة السر</span></span></b>'+
  '<button type="button" class="auth37-btn" id="auth37ResetClose"><span data-mosh-language-label="Close"><span data-mosh-arabic-source>إغلاق</span></span></button></div>'+
  '<div class="auth37-editorbody"><form id="auth37ResetPasswordForm">'+
  '<p class="auth37-help"><span data-mosh-language-label="The staff member will use the temporary word upon entry and then choose a new word."><span data-mosh-arabic-source>سيستخدم الموظف الكلمة المؤقتة عند الدخول ثم يختار كلمة جديدة. تنتهي جلساته المفتوحة بعد الحفظ.</span></span></p>'+
  '<div class="auth37-field"><label for="auth37ResetEmployee"><span data-mosh-language-label="Staff member &amp;apos; s account"><span data-mosh-arabic-source>حساب الموظف</span></span></label>'+
  '<select id="auth37ResetEmployee" name="employee_account" required><option value="" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Staff member selected&quot;]}">اختَر الموظف</option>'+choices+'</select></div>'+
  '<div class="auth37-grid">'+
  '<div class="auth37-field"><label for="auth37TemporaryPassword"><span data-mosh-language-label="Temporary password"><span data-mosh-arabic-source>كلمة السر المؤقتة</span></span></label>'+
  '<input id="auth37TemporaryPassword" name="password" type="password" autocomplete="new-password" required minlength="'+minLength+'" maxlength="128"></div>'+
  '<div class="auth37-field"><label for="auth37ConfirmTemporaryPassword"><span data-mosh-language-label="Confirmation of the provisional password"><span data-mosh-arabic-source>تأكيد كلمة السر المؤقتة</span></span></label>'+
  '<input id="auth37ConfirmTemporaryPassword" name="password_confirmation" type="password" autocomplete="new-password" required minlength="'+minLength+'" maxlength="128"></div></div>'+
  '<div class="auth37-msg" role="alert" hidden></div><div class="auth37-actions">'+
  '<button type="submit" class="auth37-btn primary"><span data-mosh-language-label="Appointment of a provisional word"><span data-mosh-arabic-source>تعيين كلمة مؤقتة</span></span></button>'+
  '<button type="button" class="auth37-btn" id="auth37ResetCancel"><span data-mosh-language-label="Cancel"><span data-mosh-arabic-source>إلغاء</span></span></button></div></form></div>');
 const host=$('#moshAuthEditor'),form=$('#auth37ResetPasswordForm');
 const message=form.querySelector('[role="alert"]'),submit=form.querySelector('button[type="submit"]');
 const close=$('#auth37ResetClose'),cancel=$('#auth37ResetCancel');
 const selection=form.elements.namedItem('employee_account');
 const password=form.elements.namedItem('password'),confirmation=form.elements.namedItem('password_confirmation');
 const current=()=>editorState===reset&&!host.hidden&&activeUser?.id===actorId&&canResetEmployeePasswords();
 const dismiss=()=>{form.reset();closeEditor();host.replaceChildren();};
 close.onclick=dismiss;
 cancel.onclick=dismiss;
 selection.onchange=()=>{
  password.value=confirmation.value='';
  message.hidden=true;
 };
 selection.focus();
 form.onsubmit=async event=>{
  event.preventDefault();
  if(submit.disabled||!current())return;
  message.hidden=true;
  const id=selection.value,account=loadDb().users.find(row=>row.id===id);
  if(!account||isRoot(account)||id===actorId){
   window.MoshLanguage ? window.MoshLanguage.setText(message,'اختَر حساب الموظف.') : (message.textContent='اختَر حساب الموظف.');
   message.hidden=false;
   selection.focus();
   return;
  }
  if(password.value!==confirmation.value){
   window.MoshLanguage ? window.MoshLanguage.setText(message,'كلمتا السر غير متطابقتين.') : (message.textContent='كلمتا السر غير متطابقتين.');
   message.hidden=false;
   confirmation.focus();
   return;
  }
  const body={password:password.value,password_confirmation:confirmation.value,_version:account._version};
  for(const control of [submit,close,cancel,selection,password,confirmation])control.disabled=true;
  form.setAttribute('aria-busy','true');
  try{
   const updated=await MoshApi.request('/users/'+encodeURIComponent(id)+'/password',{method:'POST',body});
   if(!current())return;
   const latest=loadDb();
   latest.users=latest.users.map(row=>row.id===id?updated:row);
   MoshApi.auth=latest;
   dismiss();
   safeToast('تم تعيين كلمة السر المؤقتة. سيُطلب من الموظف تغييرها عند أول دخول.');
  }catch(error){
   if(!current())return;
   (window.MoshLanguage?window.MoshLanguage.writeUiText(message,((error.status===409)?(window.MoshLanguage.uiCaption('تغيّر الحساب. حدّث الصفحة ثم أعد المحاولة.',"The account has changed. Refresh the page and try again.")):(error.message)),"textContent"):(message.textContent=error.status===409?'تغيّر الحساب. حدّث الصفحة ثم أعد المحاولة.':error.message));
   message.hidden=false;
  }finally{
   for(const control of [submit,close,cancel,selection,password,confirmation])control.disabled=false;
   form.removeAttribute('aria-busy');
  }
 }
}
for(const event of ['mosh:session-expired','mosh:logout-complete']){
 document.addEventListener(event,()=>{
  if(editorState?.type!=='password-reset')return;
  closeEditor();
  $('#moshAuthEditor')?.replaceChildren();
 });
}

function auth39Toggle(label,app,action,on,desc=''){
 return '<div class="auth39-permrow" data-auth39-search="'+esc(label+' '+desc)+'"><div class="auth39-permtext"><b>'+authCaption(label)+'</b>'+(desc?'<small>'+authCaption(desc)+'</small>':'')+'</div><button type="button" class="auth39-toggle '+(on?'allow':'deny')+'" data-auth39-toggle="1" '+(app?'data-mod="'+esc(app)+'" data-act="'+esc(action)+'"':'data-global="'+esc(action)+'"')+' data-state="'+(on?'1':'0')+'" aria-pressed="'+(on?'true':'false')+'"><span class="auth39-icon">'+(on?'✓':'✕')+'</span><span class="auth39-word">'+authCaption(on?'مسموح':'ممنوع')+'</span></button></div>';
}
function auth39SetToggle(btn,on){if(!btn)return;btn.dataset.state=on?'1':'0';btn.setAttribute('aria-pressed',on?'true':'false');btn.classList.toggle('allow',!!on);btn.classList.toggle('deny',!on);const i=btn.querySelector('.auth39-icon'),w=btn.querySelector('.auth39-word');if(i)i.textContent=on?'✓':'✕';if(w)(window.MoshLanguage?window.MoshLanguage.writeUiText(w,((on)?(window.MoshLanguage.uiCaption('مسموح',"Allowed")):(window.MoshLanguage.uiCaption('ممنوع',"Denied"))),"textContent"):(w.textContent=on?'مسموح':'ممنوع'))}
function auth39State(btn){return !!btn&&btn.dataset.state==='1'}
function auth39ModuleEffective(u,app,action){return configuredModulePerm(app,action,u)}
function auth39GlobalEffective(u,key){
 return key==='completedPackageTasksOnly'?u.globalOverrides?.[key]===true:globalPerm(key,u);
}
function auth39GeneralTaskPermission(user){
 const value=user.globalOverrides?.createGeneralTasks;
 const selected=value===true?'allow':value===false?'deny':'inherit';
 const inherited=user.generalTaskDefault===true;
 const choices=[
  ['inherit',inherited?'تلقائي (مسموح)':'تلقائي (ممنوع)',inherited?'Default (allowed)':'Default (denied)'],
  ['allow','سماح لهذا الحساب','Allow for this account'],
  ['deny','منع لهذا الحساب','Deny for this account']
 ];
 const options=choices.map(([key,ar,en])=>'<option value="'+key+'" '+(key===selected?'selected':'')+authOptionAttr(ar,en)+'>'+esc(ar)+'</option>').join('');
 return '<div class="auth39-permrow auth39-task-grant" data-auth39-search="إنشاء مهمة جديدة New task">'+
  '<div class="auth39-permtext"><label for="auth39GeneralTaskGrant"><b>'+authCaption('زر «مهمة جديدة»','New task button')+'</b></label>'+
  '<small>'+authCaption('إنشاء مهمة من الشريط العلوي. التفعيل التلقائي للإدارة والمبيعات ومدير التسويق ومدير النظام.','Create a task from the top bar. Enabled by default for Administration, Sales, the Marketing manager and system administrators.')+'</small></div>'+
  '<select id="auth39GeneralTaskGrant" data-auth39-grant data-mosh-select-search="off" data-default="'+(inherited?'1':'0')+'">'+options+'</select></div>';
}
function auth39SalesBoardsPermission(user){
 const override=user.moduleOverrides?.sales?.roadsideBoards;
 const selected=override===true?'allow':override===false?'deny':'inherit';
 const inherited=selected==='inherit'?(user.canManageSalesBoards===true?'1':'0'):'';
 const editable=MoshApi.user?.canManageSalesBoards===true;
 const options=[
  ['inherit','تلقائي حسب المنصب','Default for this position'],
  ['allow','مسموح','Allowed'],
  ['deny','مرفوض','Denied']
 ].map(([value,ar,en])=>'<option value="'+value+'" '+(selected===value?'selected':'')+authOptionAttr(ar,en)+'>'+ar+'</option>').join('');
 return '<div class="auth39-permrow auth39-task-grant" data-auth39-search="الإعلانات الطرقية الاعلانات الطرقية اللوحات الطرقية Roadside billboards">'+
  '<div class="auth39-permtext"><label for="auth39SalesBoardsGrant"><b>'+authCaption('الإعلانات الطرقية','Roadside advertising')+'</b></label>'+
  '<small>'+authCaption('فتح اللوحات الطرقية وإدارة التوفّر والعروض والأسعار والحجوزات.','Open roadside billboards and manage availability, offers, prices and bookings.')+'</small></div>'+
  '<select id="auth39SalesBoardsGrant" data-mod="sales" data-auth39-grant data-default="'+inherited+'" data-mosh-select-search="off" '+(editable?'':'disabled')+'>'+options+'</select></div>';
}
function auth39AppCard(u,app,name,open=false){
 if(app==='dashboard')return '<details class="auth39-app auth40-fixed-home" data-auth39-app="dashboard"><summary><div><b>'+authCaption(name)+'</b><small class="auth39-apphint"><span data-mosh-language-label="The main page of the user — always appear after entry logs"><span data-mosh-arabic-source>الصفحة الرئيسية للمستخدم — تظهر دائماً بعد تسجيل الدخول</span></span></small></div><div class="auth39-summary-right"><span class="auth40-fixedaccess"><span data-mosh-language-label="POPRC-5"><span data-mosh-arabic-source>✓ ثابتة للكل</span></span></span></div></summary><div class="auth39-appbody"><div class="auth40-home-note"><b><span data-mosh-language-label="This page is not denied by authority."><span data-mosh-arabic-source>هذه الصفحة لا تُمنع بالصلاحيات.</span></span></b><span><span data-mosh-language-label="Every user starts from it, then only shows him the departments and abbreviations he let him in."><span data-mosh-arabic-source>كل مستخدم يبدأ منها، ثم تظهر له فقط الأقسام والاختصارات التي سمحت له بالدخول إليها.</span></span></span></div></div></details>';
 const places=[['view','الدخول إلى القسم','إذا كان ممنوعاً يختفي القسم بالكامل من حساب الموظف.'],['dashboard','لوحة التحكم','عرض لوحة مؤشرات القسم.'],['running','المهام الجارية / مهامي','الدخول إلى شاشة المهمات.'],['approvals','اعتماد المدير','إظهار صفحة اعتماد المدير.'],['list','القوائم والسجلات','رؤية القوائم مثل العملاء، الفواتير، الأصناف والسجلات.'],['details','فتح التفاصيل','فتح بطاقة أو تفاصيل السجل/المهمة.'],['reports','التقارير','فتح تقارير هذا القسم.']];
 const actions=[['create','إضافة / إنشاء','إنشاء سجل أو طلب أو مهمة جديدة.'],['edit','تعديل / حفظ','تعديل البيانات وحفظها.'],['status','تغيير الحالة','تغيير حالة المهمة أو الطلب.'],['assign','توزيع / إسناد','إسناد العمل إلى موظف أو قسم.'],['delete',app==='hr'?'أرشفة الموظفين / حذف السجلات الأخرى':'حذف',app==='hr'?'أرشفة واستعادة الموظف مع حفظ تاريخه؛ وحذف سجلات الموارد البشرية الأخرى.':'حذف السجلات أو الطلبات.'],['approve','اعتماد / رفض','تنفيذ الموافقات أو الرفض.'],['attachments','المرفقات والرفع','رفع ملفات وصور ومرفقات.'],['print','طباعة / PDF','الطباعة أو حفظ PDF.'],['export','تصدير','تصدير Excel/CSV أو ما شابه.']];
 if(app==='tasks')places[0]=['view','فتح المهام المرتبطة','السماح بفتح المهام المتاحة للحساب من داخل الأقسام.'];
 const allowed=places.concat(actions).filter(x=>auth39ModuleEffective(u,app,x[0])).length;
 const access=app==='tasks'?u.canOpenTasksSection===true:auth39ModuleEffective(u,app,'view');
 return '<details class="auth39-app" data-auth39-app="'+esc(app)+'" '+(open?'open':'')+'><summary><div><b>'+authCaption(name)+'</b><small class="auth39-apphint">'+authCaption(access?'✓ ظاهر للموظف':'✕ مخفي عن الموظف')+' · '+authCaption(APP_HELP[app]||'صلاحيات هذا القسم')+'</small></div><div class="auth39-summary-right"><span class="auth39-count">'+allowed+'/'+(places.length+actions.length)+'</span><span class="auth39-access '+(access?'on':'off')+'">'+authCaption(access?'✓ ظاهر':'✕ مخفي')+'</span></div></summary><div class="auth39-appbody"><div class="auth39-reality"><b><span data-mosh-language-label="This section of the application:"><span data-mosh-arabic-source>هذا القسم في التطبيق:</span></span></b><span>'+authCaption(APP_HELP[app]||'')+'</span></div><div class="auth39-appquick"><button type="button" class="auth37-btn auth37-mini" data-auth39-appall="1" data-app="'+esc(app)+'"><span data-mosh-language-label="Basic section procedures"><span data-mosh-arabic-source>✓ إجراءات القسم الأساسية</span></span></button><button type="button" class="auth37-btn auth37-mini" data-auth39-viewonly="1" data-app="'+esc(app)+'"><span data-mosh-language-label="♪ Just watch ♪"><span data-mosh-arabic-source>👁 مشاهدة فقط</span></span></button><button type="button" class="auth37-btn auth37-mini" data-auth39-appall="0" data-app="'+esc(app)+'"><span data-mosh-language-label="⁇  Stop all the department"><span data-mosh-arabic-source>✕ منع كل القسم</span></span></button></div><div class="auth39-group"><h4><span data-mosh-language-label="What pages does he see?"><span data-mosh-arabic-source>ما الصفحات التي يراها؟</span></span></h4>'+places.map(x=>auth39Toggle(x[1],app,x[0],auth39ModuleEffective(u,app,x[0]),x[2])).join('')+(app==='sales'?auth39SalesBoardsPermission(u):'')+'</div><div class="auth39-group"><h4><span data-mosh-language-label="What procedures can it do?"><span data-mosh-arabic-source>ما الإجراءات التي يستطيع تنفيذها؟</span></span></h4>'+actions.map(x=>auth39Toggle(x[1],app,x[0],auth39ModuleEffective(u,app,x[0]),x[2])).join('')+'</div></div></details>';
}
function auth39PermissionCounts(host){
 const toggles=Array.from(host.querySelectorAll('[data-auth39-toggle]'));
 let total=toggles.length,allowed=toggles.filter(auth39State).length;
 for(const grant of host.querySelectorAll('[data-auth39-grant]')){
  // The server resolves the inherited position when an explicit board override is cleared.
  if(grant.value==='inherit'&&!grant.dataset.default)continue;
  if(grant.value==='allow'||(grant.value==='inherit'&&grant.dataset.default==='1'))allowed++;
  total++;
 }
 return {allowed,total};
}
function auth39RefreshSummary(){const host=$('#moshAuthEditor');if(!host)return;
 const counts=auth39PermissionCounts(host);
 const a=$('#auth39YesCount'),n=$('#auth39NoCount');if(a)a.textContent=counts.allowed;if(n)n.textContent=counts.total-counts.allowed;
 $$('#moshAuthEditor .auth39-app').forEach(card=>{
  const counts=auth39PermissionCounts(card),acc=card.querySelector('[data-act="view"]'),badge=card.querySelector('.auth39-access'),count=card.querySelector('.auth39-count'),hint=card.querySelector('.auth39-apphint');
  if(count)count.textContent=counts.allowed+'/'+counts.total;
  if(badge&&card.dataset.auth39App!=='tasks'){const on=auth39State(acc);badge.classList.toggle('on',on);badge.classList.toggle('off',!on);(window.MoshLanguage?window.MoshLanguage.writeUiText(badge,((on)?(window.MoshLanguage.uiCaption('✓ ظاهر',"✓ Visible")):(window.MoshLanguage.uiCaption('✕ مخفي',"✕ Hidden"))),"textContent"):(badge.textContent=on?'✓ ظاهر':'✕ مخفي'));if(hint){const app=card.dataset.auth39App||'';const markup=authCaption(on?'✓ ظاهر للموظف':'✕ مخفي عن الموظف')+' · '+authCaption(APP_HELP[app]||'صلاحيات هذا القسم');if(hint.innerHTML!==markup)hint.innerHTML=markup}}})}
function auth39SetApp(app,on){$$('#moshAuthEditor [data-mod="'+app+'"][data-act]').forEach(b=>auth39SetToggle(b,on&&!['delete','export','approve','print'].includes(b.dataset.act)));auth39RefreshSummary()}
function auth39SetAppViewOnly(app){const readable=new Set(['view','dashboard','running','list','details','reports']);$$('#moshAuthEditor [data-mod="'+app+'"][data-act]').forEach(b=>auth39SetToggle(b,readable.has(b.dataset.act)));auth39RefreshSummary()}
function auth39SetAll(on){$$('#moshAuthEditor [data-auth39-toggle]').forEach(b=>auth39SetToggle(b,on));auth39RefreshSummary()}
function auth39PresetMine(u){const app=deptApp(u.department);if(!app)return safeToast('حدد قسم المستخدم أولاً من تعديل الحساب.',true);$$('#moshAuthEditor [data-mod][data-act]').forEach(b=>auth39SetToggle(b,false));for(const a of ['view','running','details','status'])auth39SetToggle($('#moshAuthEditor [data-mod="'+app+'"][data-act="'+a+'"]'),true);$$('#moshAuthEditor [data-global]').forEach(b=>auth39SetToggle(b,false));auth39SetToggle($('#moshAuthEditor [data-global="notifications"]'),true);$('#auth39TaskScope').value='mine';$('#auth39Landing').value='running';const card=$('#moshAuthEditor [data-auth39-app="'+app+'"]');if(card)card.open=true;auth39RefreshSummary();safeToast('تم تجهيز الحساب كموظف: لا يرى إلا قسمه ومهماته المسندة إليه. اضغط حفظ.')}
function auth39PresetManager(u){const app=deptApp(u.department);if(!app)return safeToast('حدد قسم المستخدم أولاً من تعديل الحساب.',true);$$('#moshAuthEditor [data-mod][data-act]').forEach(b=>auth39SetToggle(b,false));$$('#moshAuthEditor [data-mod="'+app+'"][data-act]').forEach(b=>auth39SetToggle(b,!['delete','export','approve','print'].includes(b.dataset.act)));$$('#moshAuthEditor [data-global]').forEach(b=>auth39SetToggle(b,false));auth39SetToggle($('#moshAuthEditor [data-global="notifications"]'),true);$('#auth39TaskScope').value='department';$('#auth39Landing').value='dashboard';const card=$('#moshAuthEditor [data-auth39-app="'+app+'"]');if(card)card.open=true;auth39RefreshSummary();safeToast('تم تجهيز الحساب كمدير قسم. راجع العلامات ثم اضغط حفظ.')}
function openPermissionEditor(id){
 const d=loadDb(),u=d.users.find(x=>x.id===id);if(!u)return;if(u.isRoot){safeToast('الحساب الأساسي يملك كل الصلاحيات بشكل ثابت.');return}
 editorState={type:'permissions',id};const r=d.roles.find(x=>x.id===u.roleId),lp=linkedStaff(u),scope=taskScopeOf(u),landing=landingOf(u),own=deptApp(u.department);
 const general=GLOBAL_GROUPS.map(([title,keys])=>{const rows='<div class="auth39-permlist">'+keys.map(k=>{if(customerRecordGrant(k))return k==='createCustomers'?customerRecordHelp():'';if(k==='createGeneralTasks')return auth39GeneralTaskPermission(u);const item=ACCOUNT_GLOBALS.find(x=>x[0]===k);return item?auth39Toggle(item[1],'',k,auth39GlobalEffective(u,k),GLOBAL_HELP[k]||''):''}).join('')+'</div>';return title.includes('ZKTeco')?'<details class="auth39-globalgroup auth39-globaldetails"><summary>'+authCaption(title)+' <small><span data-mosh-language-label="Just open up if you&#39;re adjusting the fingerprint powers"><span data-mosh-arabic-source>افتح فقط إذا كنت تضبط صلاحيات البصمة</span></span></small></summary>'+rows+'</details>':'<div class="auth39-globalgroup"><h4>'+authCaption(title)+'</h4>'+rows+'</div>'}).join('');
 showEditor('<div class="auth37-editorhead auth39-head"><div><b style="font-size:20px"><span data-mosh-language-label="Terms of reference"><span data-mosh-arabic-source>صلاحيات</span></span> '+esc(u.name||u.username)+'</b><div class="auth37-help"><span data-mosh-language-label="Each authority is written in the name of what it actually does:"><span data-mosh-arabic-source>كل صلاحية مكتوبة باسم ما تفعله فعلياً:</span></span> <b style="color:#9bd3a9"><span data-mosh-language-label="✓ Green = permitted"><span data-mosh-arabic-source>✓ أخضر = يستطيع</span></span></b> · <b style="color:#efaaaa"><span data-mosh-language-label="He can&#39;t"><span data-mosh-arabic-source>✕ أحمر = لا يستطيع</span></span></b>.</div></div><button class="auth37-btn" id="auth37EditorClose"><span data-mosh-language-label="Close"><span data-mosh-arabic-source>إغلاق</span></span></button></div><div class="auth37-editorbody auth39-editor"><div class="auth39-top"><div class="auth39-person"><span><span data-mosh-language-label="User"><span data-mosh-arabic-source>المستخدم</span></span></span><b>'+esc(u.name||u.username)+'</b><small>'+authCaption(u.department||'بدون قسم')+' · '+authRoleCaption(r,u.roleId)+'</small><div style="margin-top:8px">'+(lp?'<span class="auth43-linked"><span data-mosh-language-label="Associated Officer:"><span data-mosh-arabic-source>الموظف المرتبط:</span></span> '+esc(lp.name)+'</span>':'<span class="auth43-unlinked"><span data-mosh-language-label="Associated Officer: not attached"><span data-mosh-arabic-source>الموظف المرتبط: غير مربوط</span></span></span>')+'</div></div><div class="auth39-stats"><div><b id="auth39YesCount">0</b><span><span data-mosh-language-label="Allowed"><span data-mosh-arabic-source>مسموح</span></span></span></div><div><b id="auth39NoCount">0</b><span><span data-mosh-language-label="Denied"><span data-mosh-arabic-source>ممنوع</span></span></span></div></div></div><div class="auth39-helpbox"><b><span data-mosh-language-label="How do you use it?"><span data-mosh-arabic-source>كيف تستخدمها؟</span></span></b><span><span data-mosh-language-label="The scope of the assignments, sections and procedures, and then review the special powers, under each option a short explanation of where the application appears and what is actually allowed, is the final decision of the staff member."><span data-mosh-arabic-source>حدد نطاق المهمات، ثم الأقسام والإجراءات، ثم راجع الصلاحيات الخاصة. تحت كل خيار شرح قصير يوضح أين يظهر في التطبيق وما الذي يسمح به فعلياً. ما تراه هنا هو القرار النهائي لهذا الموظف.</span></span></span></div><div class="auth39-presets"><button class="auth37-btn primary" type="button" id="auth39PresetMine"><span data-mosh-language-label="Officer — only my duties"><span data-mosh-arabic-source>موظف — مهماتي فقط</span></span></button><button class="auth37-btn" type="button" id="auth39PresetManager"><span data-mosh-language-label="Department Manager"><span data-mosh-arabic-source>مدير قسم</span></span></button><button class="auth37-btn" type="button" id="auth39AllowAll"><span data-mosh-language-label="Just watch"><span data-mosh-arabic-source>مشاهدة فقط</span></span></button><button class="auth37-btn danger" type="button" id="auth39DenyAll"><span data-mosh-language-label="Custom"><span data-mosh-arabic-source>مخصص</span></span></button></div><div class="auth37-section auth39-scope"><h3><span data-mosh-language-label="First, what are the missions he sees?"><span data-mosh-arabic-source>أولاً: ما هي المهمات التي يراها؟</span></span></h3><div class="auth37-grid"><div class="auth37-field"><label><span data-mosh-language-label="Scope of functions"><span data-mosh-arabic-source>نطاق المهمات</span></span></label><select id="auth39TaskScope"><option value="mine" '+(scope==='mine'?'selected':'')+authOptionAttr("مهماتي فقط — فقط المهمات المسندة لهذا الموظف")+'>مهماتي فقط — فقط المهمات المسندة لهذا الموظف</option><option value="department" '+(scope==='department'?'selected':'')+authOptionAttr("مهمات القسم كاملة")+'>مهمات القسم كاملة</option><option value="all" '+(scope==='all'?'selected':'')+authOptionAttr("كل مهمات الشركة")+'>كل مهمات الشركة</option></select></div><div class="auth37-field"><label><span data-mosh-language-label="First screen when he enters his department"><span data-mosh-arabic-source>أول شاشة عند دخول قسمه</span></span></label><select id="auth39Landing"><option value="running" '+(landing==='running'?'selected':'')+authOptionAttr("المهمات الجارية / مهامي")+'>المهمات الجارية / مهامي</option><option value="dashboard" '+(landing==='dashboard'?'selected':'')+authOptionAttr("لوحة التحكم")+'>لوحة التحكم</option></select></div></div>'+(scope==='mine'&&!u.employeeId?'<div class="auth37-warn"><span data-mosh-language-label="Attention: The account is not attached to a staff member."><span data-mosh-arabic-source>تنبيه: الحساب غير مربوط بموظف.</span></span> <button type="button" class="auth37-btn auth43-link-now" id="auth43LinkNow"><span data-mosh-language-label="Selection of a staff member now associated"><span data-mosh-arabic-source>اختيار الموظف المرتبط الآن</span></span></button></div>':'')+'</div><div class="auth37-section"><div class="auth39-section-title"><div><h3><span data-mosh-language-label="III. Special powers — expressly defined"><span data-mosh-arabic-source>ثالثاً: صلاحيات خاصة — تُحدد صراحةً</span></span></h3><p><span data-mosh-language-label="Things that don&#39;t belong to one department."><span data-mosh-arabic-source>أشياء لا تخص قسماً واحداً.</span></span></p></div></div><div class="auth39-permlist">'+general+'</div></div><div class="auth37-section"><div class="auth39-section-title"><div><h3><span data-mosh-language-label="II: Sections and procedures allowed"><span data-mosh-arabic-source>ثانياً: الأقسام والإجراءات المسموحة</span></span></h3><p><span data-mosh-language-label="Open the department to see the pages that will show him and the actions he will be able to carry out inside."><span data-mosh-arabic-source>افتح القسم لتشاهد الصفحات التي ستظهر له والإجراءات التي سيتمكن من تنفيذها داخلها.</span></span></p></div><input id="auth39Search" type="search" placeholder="ابحث: التسويق، حذف، طباعة، مهام..." data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;ابحث: التسويق، حذف، طباعة، مهام...&quot;,&quot;Look, marketing, deletion, printing, tasks...&quot;]}"></div><div class="auth39-apps">'+APPS.map(([app,n])=>auth39AppCard(u,app,n,app===own)).join('')+'</div></div><div class="auth39-sticky-actions"><button class="auth37-btn primary" id="auth39Save"><span data-mosh-language-label="Reservation of powers"><span data-mosh-arabic-source>حفظ الصلاحيات</span></span></button><button class="auth37-btn" id="auth39ResetRole"><span data-mosh-language-label="Return to the authority of the role"><span data-mosh-arabic-source>رجوع لصلاحيات الدور</span></span></button><span class="auth37-help"><span data-mosh-language-label="After archiving, all phasing and  ⁇  apparent becomes an explicit decision of this user."><span data-mosh-arabic-source>بعد الحفظ تصبح كل ✓ و✕ الظاهرة قراراً صريحاً لهذا المستخدم.</span></span></span></div></div>');
 const sections=$$('#moshAuthEditor .auth39-editor>.auth37-section');if(sections.length===3)sections[1].before(sections[2]);const print=document.createElement('a');print.className='auth37-btn ui09-permission-print';print.href='documents/MOSH_Employee_Permissions_Form.pdf';print.target='_blank';print.rel='noopener';window.MoshLanguage ? window.MoshLanguage.setText(print,'نموذج اعتماد الصلاحيات') : (print.textContent='نموذج اعتماد الصلاحيات');$('#moshAuthEditor .auth39-presets').append(print);
 $('#auth37EditorClose').onclick=closeEditor;const linkNow=$('#auth43LinkNow');if(linkNow)linkNow.onclick=()=>{closeEditor();openUserEditor(id)};
 $$('#moshAuthEditor [data-auth39-toggle]').forEach(b=>b.onclick=()=>{const on=!auth39State(b);auth39SetToggle(b,on);if(b.dataset.act==='view'&&!on)auth39SetApp(b.dataset.mod,false);auth39RefreshSummary()});
 $$('#moshAuthEditor [data-auth39-appall]').forEach(b=>b.onclick=()=>auth39SetApp(b.dataset.app,b.dataset.auth39Appall==='1'));$$('#moshAuthEditor [data-auth39-viewonly]').forEach(b=>b.onclick=()=>auth39SetAppViewOnly(b.dataset.app));
 $('#auth39PresetMine').onclick=()=>auth39PresetMine(u);$('#auth39PresetManager').onclick=()=>auth39PresetManager(u);$('#auth39AllowAll').onclick=()=>{auth39SetAll(false);const app=deptApp(u.department);if(app)auth39SetAppViewOnly(app);$('#auth39TaskScope').value='department';safeToast('مشاهدة فقط: لا تشمل الطباعة أو التصدير.');};$('#auth39DenyAll').onclick=()=>safeToast('عدّل الخيارات المطلوبة يدوياً ثم احفظ.');
 const taskGrant=$('#auth39GeneralTaskGrant');
 taskGrant.onchange=auth39RefreshSummary;
 const initialGrant=taskGrant.value;
 const boardGrant=$('#auth39SalesBoardsGrant');
 boardGrant.onchange=auth39RefreshSummary;
 const initialBoards=boardGrant.value;
 const initialToggles=new Map($$('#moshAuthEditor [data-auth39-toggle]').map(b=>[b,auth39State(b)]));
 $('#auth39Search').oninput=e=>{const q=norm(e.target.value);$$('#moshAuthEditor .auth39-app').forEach(card=>{if(!q){card.hidden=false;return}const ownText=norm(authSearchText(card)),match=ownText.includes(q);card.hidden=!match;if(match)card.open=true});$$('#moshAuthEditor .auth39-permrow').forEach(row=>{if(!q){row.hidden=false;return}row.hidden=!norm((row.dataset.auth39Search||'')+' '+authSearchText(row)).includes(q) && !norm(authSearchText(row.closest('.auth39-app')?.querySelector('summary'))).includes(q)});};
 $('#auth39Save').onclick=async()=>{try{
  const db=loadDb(),x=db.users.find(y=>y.id===id);if(!x)return;
  const ts=$('#auth39TaskScope').value,home=$('#auth39Landing').value;
  if(ts!==scope){
   if(ts==='mine'&&!x.employeeId)return safeToast('اربط الحساب بملف موظف أولاً حتى يعرف النظام من هو الموظف ويعرض مهماته فقط.',true);
   x.taskScope=ts;
  }
  if(home!==landing)x.landing=home;
  // Editing this one grant must not turn inherited access to other features into fixed overrides.
  for(const [button,initial] of initialToggles){
   const value=auth39State(button);
   if(value===initial)continue;
   const {global,mod,act}=button.dataset;
   if(global)x.globalOverrides={...x.globalOverrides,[global]:value};
   else if(mod&&act)x.moduleOverrides={...x.moduleOverrides,[mod]:{...x.moduleOverrides?.[mod],[act]:value}};
  }
  if(taskGrant.value!==initialGrant){
   const value=taskGrant.value==='inherit'?null:taskGrant.value==='allow';
   x.globalOverrides={...x.globalOverrides,createGeneralTasks:value};
  }
  if(!boardGrant.disabled&&boardGrant.value!==initialBoards){
   const value=boardGrant.value==='inherit'?null:boardGrant.value==='allow';
   x.moduleOverrides={...x.moduleOverrides,sales:{...x.moduleOverrides?.sales,roadsideBoards:value}};
  }
  await saveDb(db);audit('تعديل صلاحيات مستخدم — واجهة ✓/✕',x.name||x.username);closeEditor();renderUsers();
  if(activeUser?.id===x.id){activeUser=x;applyPermissions()}safeToast('تم حفظ الصلاحيات.');
 }catch(error){safeToast(error.message,true);}};
 $('#auth39ResetRole').onclick=async()=>{if(!confirm(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('ترجع هذا المستخدم لصلاحيات دوره الأساسية وتلغي كل ✓/✕ الخاصة به؟'))??(window.MoshLanguage.uiCaption('ترجع هذا المستخدم لصلاحيات دوره الأساسية وتلغي كل ✓/✕ الخاصة به؟',"This user relies on the basic terms of reference and cancels all its / ⁇ ?")))):(window.MoshLanguage?.english('ترجع هذا المستخدم لصلاحيات دوره الأساسية وتلغي كل ✓/✕ الخاصة به؟') ?? 'ترجع هذا المستخدم لصلاحيات دوره الأساسية وتلغي كل ✓/✕ الخاصة به؟')))))return;try{const db=loadDb(),x=db.users.find(y=>y.id===id);x.globalOverrides=typeof x.globalOverrides?.createGeneralTasks==='boolean'?{createGeneralTasks:null}:{};x.moduleOverrides=MoshApi.user?.canManageSalesBoards===true&&typeof x.moduleOverrides?.sales?.roadsideBoards==='boolean'?{sales:{roadsideBoards:null}}:{};x.taskScope='inherit';x.landing='inherit';await saveDb(db);audit('إعادة صلاحيات مستخدم للدور',x.name||x.username);closeEditor();renderUsers();safeToast('تمت إعادة الصلاحيات للدور الأساسي.');}catch(error){safeToast(error.message,true);}};
 auth39RefreshSummary();
}
function triSelect(prefix,key,label,val){return '<label class="auth37-check"><span style="flex:1">'+esc(label)+'</span><select data-tri="'+prefix+'" data-key="'+esc(key)+'"><option value="inherit" '+(val!==true&&val!==false?'selected':'')+'>توريث</option><option value="allow" '+(val===true?'selected':'')+'>سماح</option><option value="deny" '+(val===false?'selected':'')+'>منع</option></select></label>'}
function moduleMatrix(obj,triMode=false){return '<div class="auth37-matrix"><table><thead><tr><th><span data-mosh-language-label="Department"><span data-mosh-arabic-source>القسم</span></span></th>'+ACTIONS.map(([,n])=>'<th>'+authCaption(n)+'</th>').join('')+'</tr></thead><tbody>'+APPS.map(([app,n])=>'<tr><td>'+authCaption(n)+'</td>'+ACTIONS.map(([a])=>{const v=triMode?obj.moduleOverrides?.[app]?.[a]:!!obj.modules?.[app]?.[a];return '<td>'+(triMode?'<select data-mod="'+app+'" data-act="'+a+'"><option value="inherit" '+(v!==true&&v!==false?'selected':'')+'>توريث</option><option value="allow" '+(v===true?'selected':'')+'>سماح</option><option value="deny" '+(v===false?'selected':'')+'>منع</option></select>':'<input type="checkbox" data-mod="'+app+'" data-act="'+a+'" '+(v?'checked':'')+'>')+'</td>'}).join('')+'</tr>').join('')+'</tbody></table></div>'}
async function saveUserPermissions(id){try{const d=loadDb(),u=d.users.find(x=>x.id===id);if(!u)return;u.globalOverrides={};$$('#moshAuthEditor [data-tri="g"]').forEach(s=>{const v=s.value;if(v==='allow')u.globalOverrides[s.dataset.key]=true;else if(v==='deny')u.globalOverrides[s.dataset.key]=false});u.moduleOverrides={};$$('#moshAuthEditor [data-mod][data-act]').forEach(s=>{const v=s.value;if(v==='inherit')return;(u.moduleOverrides[s.dataset.mod]??={})[s.dataset.act]=v==='allow'});u.taskScope=$('#auth38TaskScope')?.value||'inherit';u.landing=$('#auth38Landing')?.value||'inherit';if(u.taskScope==='mine'&&!u.employeeId)return safeToast('اربط الحساب بملف موظف قبل استخدام «مهماتي فقط».',true);await saveDb(d);audit('تعديل صلاحيات مستخدم',u.name||u.username);closeEditor();renderUsers();if(u.id===activeUser.id){activeUser=u;applyPermissions()}}catch(error){safeToast(error.message,true);}}
function renderRoles(){const d=loadDb(),c=$('#auth37AdminContent');c.innerHTML='<div class="auth37-toolbar"><div><h3><span data-mosh-language-label="Accounts roles"><span data-mosh-arabic-source>أدوار الحسابات</span></span></h3><div class="auth37-help"><span data-mosh-language-label="The role is a skeleton of powers, and exceptions can be made to each user later."><span data-mosh-arabic-source>الدور قالب صلاحيات، ويمكن عمل استثناءات لكل مستخدم لاحقاً.</span></span></div></div><button class="auth37-btn primary" id="auth37AddRole"><span data-mosh-language-label="+ new role"><span data-mosh-arabic-source>+ دور جديد</span></span></button></div><div class="auth37-tablewrap"><table class="auth37-table"><thead><tr><th><span data-mosh-language-label="Role"><span data-mosh-arabic-source>الدور</span></span></th><th><span data-mosh-language-label="Scope"><span data-mosh-arabic-source>النطاق</span></span></th><th><span data-mosh-language-label="Number of users"><span data-mosh-arabic-source>عدد المستخدمين</span></span></th><th><span data-mosh-language-label="Actions"><span data-mosh-arabic-source>إجراءات</span></span></th></tr></thead><tbody>'+d.roles.map(r=>'<tr><td><b>'+authRoleCaption(r)+'</b>'+(r.protected?'<div class="auth37-help"><span data-mosh-language-label="A key role"><span data-mosh-arabic-source>دور أساسي</span></span></div>':'')+'</td><td>'+authCaption(r.scope==='all'?'كامل النظام':r.scope==='department'?'قسم المستخدم — مدير':r.scope==='department_limited'?'قسم المستخدم — موظف':'مخصص')+'</td><td>'+d.users.filter(u=>u.roleId===r.id).length+'</td><td><div class="auth37-rowactions">'+(r.id===ROOT_ROLE?'<span class="auth37-help"><span data-mosh-language-label="Full and steady powers"><span data-mosh-arabic-source>صلاحيات كاملة ثابتة</span></span></span>':'<button class="auth37-btn auth37-mini" data-edit-role="'+esc(r.id)+'">'+authCaption('تعديل')+'</button>'+(r.protected?'':'<button class="auth37-btn danger auth37-mini" data-del-role="'+esc(r.id)+'">'+authCaption('حذف')+'</button>'))+'</div></td></tr>').join('')+'</tbody></table></div>';$('#auth37AddRole').onclick=()=>openRoleEditor();$$('[data-edit-role]').forEach(b=>b.onclick=()=>openRoleEditor(b.dataset.editRole));$$('[data-del-role]').forEach(b=>b.onclick=()=>deleteRole(b.dataset.delRole));}
function openRoleEditor(id=''){const d=loadDb(),r=d.roles.find(x=>x.id===id),isNew=!r;if(r?.id===ROOT_ROLE)return;const obj=r||{id:uid('ROLE'),name:'',scope:'custom',taskScope:'department',landing:'dashboard',scopeActions:Object.fromEntries(ACTIONS.map(([a])=>[a,false])),globals:Object.fromEntries(GLOBALS.map(([k])=>[k,false])),modules:allModules(false)};editorState={type:'role',id:obj.id,isNew};showEditor('<div class="auth37-editorhead"><div><b style="font-size:18px">'+authCaption(isNew?'إضافة دور':'تعديل الدور')+'</b><div class="auth37-help"><span data-mosh-language-label="The role is sketchy, and a separate exception can subsequently be made for each user."><span data-mosh-arabic-source>الدور قالب. ويمكن لاحقاً عمل استثناء مستقل لكل مستخدم.</span></span></div></div><button class="auth37-btn" id="auth37EditorClose"><span data-mosh-language-label="Close"><span data-mosh-arabic-source>إغلاق</span></span></button></div><div class="auth37-editorbody"><div class="auth37-grid"><div class="auth37-field"><label><span data-mosh-language-label="Name of role"><span data-mosh-arabic-source>اسم الدور</span></span></label><input id="auth37RoleName" value="'+esc(obj.name)+'"></div><div class="auth37-field"><label><span data-mosh-language-label="Scope of the section"><span data-mosh-arabic-source>نطاق القسم</span></span></label><select id="auth37RoleScope"><option value="custom" '+(obj.scope==='custom'?'selected':'')+authOptionAttr("مخصص حسب الجدول")+'>مخصص حسب الجدول</option><option value="department" '+(obj.scope==='department'?'selected':'')+authOptionAttr("قسم المستخدم — مدير")+'>قسم المستخدم — مدير</option><option value="department_limited" '+(obj.scope==='department_limited'?'selected':'')+authOptionAttr("قسم المستخدم — موظف")+'>قسم المستخدم — موظف</option><option value="all" '+(obj.scope==='all'?'selected':'')+authOptionAttr("كامل الأقسام")+'>كامل الأقسام</option></select></div><div class="auth37-field"><label><span data-mosh-language-label="Scope of hypothetical functions"><span data-mosh-arabic-source>نطاق المهمات الافتراضي</span></span></label><select id="auth37RoleTaskScope"><option value="mine" '+(obj.taskScope==='mine'?'selected':'')+authOptionAttr("مهماتي فقط")+'>مهماتي فقط</option><option value="department" '+(obj.taskScope==='department'?'selected':'')+authOptionAttr("مهمات القسم")+'>مهمات القسم</option><option value="all" '+(obj.taskScope==='all'?'selected':'')+authOptionAttr("كل المهمات")+'>كل المهمات</option></select></div><div class="auth37-field"><label><span data-mosh-language-label="Virtual access interface"><span data-mosh-arabic-source>واجهة الدخول الافتراضية</span></span></label><select id="auth37RoleLanding"><option value="running" '+(obj.landing==='running'?'selected':'')+authOptionAttr("المهمات")+'>المهمات</option><option value="dashboard" '+(obj.landing!=='running'?'selected':'')+authOptionAttr("لوحة التحكم")+'>لوحة التحكم</option></select></div></div><div class="auth37-section"><h3><span data-mosh-language-label="Terms of reference of the user-related section"><span data-mosh-arabic-source>صلاحيات القسم المرتبط بالمستخدم</span></span></h3><p><span data-mosh-language-label="These are the powers automatically obtained within his section when selecting the scope of &amp;quot; section manager &amp;quot; or &amp;quot; staff member &amp;quot; ."><span data-mosh-arabic-source>هذه هي الصلاحيات التي يحصل عليها تلقائياً داخل قسمه عند اختيار نطاق «مدير قسم» أو «موظف».</span></span></p><div class="auth37-checks">'+ACTIONS.map(([a,n])=>'<label class="auth37-check"><input type="checkbox" data-scope-action="'+a+'" '+(obj.scopeActions?.[a]?'checked':'')+'><span>'+authCaption(n)+'</span></label>').join('')+'</div></div><div class="auth37-section"><h3><span data-mosh-language-label="General powers"><span data-mosh-arabic-source>الصلاحيات العامة</span></span></h3><div class="auth37-checks">'+GLOBALS.map(([k,n])=>customerRecordGrant(k)?(k==='createCustomers'?customerRecordHelp():''):'<label class="auth37-check"><input type="checkbox" data-role-global="'+k+'" '+(obj.globals?.[k]?'checked':'')+'><span>'+authCaption(n)+'</span></label>').join('')+'</div></div><div class="auth37-section"><h3><span data-mosh-language-label="Exemptions from other sections/areas"><span data-mosh-arabic-source>استثناءات الأقسام الأخرى / النطاق المخصص</span></span></h3>'+moduleMatrix(obj,false)+'</div><div class="auth37-actions"><button class="auth37-btn primary" id="auth37SaveRole"><span data-mosh-language-label="Preservation of the role"><span data-mosh-arabic-source>حفظ الدور</span></span></button></div></div>');$('#auth37EditorClose').onclick=closeEditor;$('#auth37SaveRole').onclick=()=>saveRole(obj.id,isNew);}
async function saveRole(id,isNew){try{const d=loadDb(),old=d.roles.find(x=>x.id===id),name=clean($('#auth37RoleName').value);if(!name)return safeToast('اكتب اسم الدور.',true);const r=old||{id,protected:false};r.name=name;r.scope=$('#auth37RoleScope').value;r.taskScope=$('#auth37RoleTaskScope').value;r.landing=$('#auth37RoleLanding').value;r.scopeActions={};$$('#moshAuthEditor [data-scope-action]').forEach(x=>r.scopeActions[x.dataset.scopeAction]=x.checked);r.globals={...r.globals};$$('#moshAuthEditor [data-role-global]').forEach(x=>r.globals[x.dataset.roleGlobal]=x.checked);r.modules=allModules(false);$$('#moshAuthEditor [data-mod][data-act]').forEach(x=>r.modules[x.dataset.mod][x.dataset.act]=x.checked);if(isNew)d.roles.push(r);await saveDb(d);audit(isNew?'إضافة دور':'تعديل دور',name);registerCoreRole(activeUser);closeEditor();renderRoles();applyPermissions()}catch(error){safeToast(error.message,true);}}
async function deleteRole(id){try{const d=loadDb(),r=d.roles.find(x=>x.id===id);if(!r||r.protected)return;if(d.users.some(u=>u.roleId===id))return safeToast('لا يمكن حذف دور مستخدم حالياً.',true);if(!confirm((window.MoshLanguage?window.MoshLanguage.uiPlain(window.MoshLanguage.uiTemplate(["حذف الدور ","؟"],"Delete the [MOSH0] role?",[(r.name)])):('حذف الدور '+r.name+'؟'))))return;d.roles=d.roles.filter(x=>x.id!==id);await saveDb(d);audit('حذف دور',r.name);renderRoles()}catch(error){safeToast(error.message,true);}}
function sessionMinutes(value){return Math.max(5,Math.min(240,Math.trunc(Number(value))||240));}
function renderSecurity(){const d=loadDb(),s=d.security,c=$('#auth37AdminContent');c.innerHTML='<div class="auth37-section"><h3><span data-mosh-language-label="Sign-in Policy"><span data-mosh-arabic-source>سياسة الدخول</span></span></h3><p><span data-mosh-language-label="Standardized preparation for all accounts."><span data-mosh-arabic-source>إعدادات موحدة لكل الحسابات.</span></span></p><div class="auth37-grid"><div class="auth37-field"><label><span data-mosh-language-label="Minimum password length"><span data-mosh-arabic-source>الحد الأدنى لطول كلمة السر</span></span></label><input id="auth37SecMin" type="number" min="6" max="128" value="'+s.minLength+'"></div><div class="auth37-field"><label><span data-mosh-language-label="Number of attempts before lock"><span data-mosh-arabic-source>عدد المحاولات قبل القفل</span></span></label><input id="auth37SecAttempts" type="number" min="1" max="20" value="'+s.maxAttempts+'"></div><div class="auth37-field"><label><span data-mosh-language-label="Lock time in minutes"><span data-mosh-arabic-source>مدة القفل بالدقائق</span></span></label><input id="auth37SecLock" type="number" min="1" max="1440" value="'+s.lockMinutes+'"></div><div class="auth37-field"><label><span data-mosh-language-label="Sign out after inactivity (5–240 minutes)"><span data-mosh-arabic-source>تسجيل الخروج بعد الخمول (٥–٢٤٠ دقيقة)</span></span></label><input id="auth37SecSession" type="number" min="5" max="240" value="'+sessionMinutes(s.sessionMinutes)+'"></div><div class="auth37-field"><label><span data-mosh-language-label="The new user changes the password with the first entry"><span data-mosh-arabic-source>المستخدم الجديد يغيّر كلمة السر بأول دخول</span></span></label><select id="auth37SecForce"><option value="1" '+(s.forceNewPassword?'selected':'')+authOptionAttr("نعم")+'>نعم</option><option value="0" '+(!s.forceNewPassword?'selected':'')+authOptionAttr("لا")+'>لا</option></select></div></div><div class="auth37-actions"><button class="auth37-btn primary" id="auth37SaveSecurity"><span data-mosh-language-label="Maintenance of safety preparations"><span data-mosh-arabic-source>حفظ إعدادات الأمان</span></span></button></div></div><div class="auth37-warn"><b><span data-mosh-language-label="Important for the experimental version:"><span data-mosh-arabic-source>مهم للنسخة التجريبية:</span></span></b> <span data-mosh-language-label="The passwords are kept on the server with a safe, undeliverable and retrievable retail."><span data-mosh-arabic-source>كلمات السر محفوظة على الخادم بتجزئة آمنة غير قابلة للعرض والاسترجاع. يمكن تعيين كلمة سر جديدة من تعديل الحساب.</span></span></div>';$('#auth37SaveSecurity').onclick=async()=>{try{const d=loadDb();d.security.minLength=Math.max(6,Math.min(128,Number($('#auth37SecMin').value)||8));d.security.maxAttempts=Math.max(1,Math.min(20,Number($('#auth37SecAttempts').value)||5));d.security.lockMinutes=Math.max(1,Math.min(1440,Number($('#auth37SecLock').value)||10));d.security.sessionMinutes=sessionMinutes($('#auth37SecSession').value);d.security.forceNewPassword=$('#auth37SecForce').value==='1';await saveDb(d);audit('تعديل الأمان','تم تحديث سياسة تسجيل الدخول');safeToast('تم حفظ إعدادات الأمان.')}catch(error){safeToast(error.message,true);}};}
async function renderAudit(){const d=loadDb();try{const rows=await MoshApi.listAll('auth/audit');d.audit=rows.map(x=>({id:x.id,at:x.created_at,type:x.action,detail:x.message,user:x.actor_name}));MoshApi.auth.audit=d.audit;}catch(error){safeToast(error.message,true);return;}const c=$('#auth37AdminContent');c.innerHTML='<div class="auth37-toolbar"><div><h3><span data-mosh-language-label="Safety record and changes"><span data-mosh-arabic-source>سجل الأمان والتغييرات</span></span></h3><div class="auth37-help"><span data-mosh-language-label="Another"><span data-mosh-arabic-source>آخر</span></span> '+d.audit.length+' <span data-mosh-language-label="Reserved operation."><span data-mosh-arabic-source>عملية محفوظة.</span></span></div></div><button class="auth37-btn" id="auth37ClearAudit"><span data-mosh-language-label="Survey of the registry"><span data-mosh-arabic-source>مسح السجل</span></span></button></div><div class="auth37-audit">'+(d.audit.length?d.audit.map(x=>'<div class="auth37-audit-row"><time>'+esc(new Date(x.at).toLocaleString((window.MoshLanguage?.locale('ar-SY') ?? 'ar-SY')))+'</time><span>'+esc(x.user)+'</span><b>'+esc(x.type)+' — '+esc(x.detail)+'</b></div>').join(''):'<div class="auth37-empty"><span data-mosh-language-label="No recorded operations."><span data-mosh-arabic-source>لا توجد عمليات مسجلة.</span></span></div>')+'</div>';$('#auth37ClearAudit').onclick=async()=>{try{if(!isRoot())return safeToast('الحساب الأساسي فقط يستطيع مسح السجل.',true);if(!confirm(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('مسح سجل الأمان والتغييرات؟'))??(window.MoshLanguage.uiCaption('مسح سجل الأمان والتغييرات؟',"Clear the safety record and changes?")))):(window.MoshLanguage?.english('مسح سجل الأمان والتغييرات؟') ?? 'مسح سجل الأمان والتغييرات؟')))))return;await MoshApi.request('/auth/audit',{method:'DELETE'});await renderAudit();}catch(error){safeToast(error.message,true);}};}
function semanticAction(el){
 if(el.closest('[data-chat34-task]')&&el.matches('[data-chat34="choose"],[data-chat34="link"],[data-chat34="remove"],[data-chat34="voice"],[data-chat34="view"][data-view="files"]'))return '';
 if(el.matches('[data-file34-link]')&&el.closest('[data-chat34-task],.mw08-task-files,.r34-chat-readonly'))return '';
 if(el.matches('[data-chat34-url]')&&el.closest('[data-chat34-task],.r34-chat-readonly'))return '';
 const t=clean((window.MoshLanguage?.sourceText(el) || el.innerText || el.textContent)||el.getAttribute?.('title')||'');if(!t)return '';
 if(/حذف|مسح|إلغاء الأمر|إلغاء العرض|إلغاء الطلب/.test(t))return 'delete';
 if(/اعتماد|موافقة|رفض/.test(t))return 'approve';
 if(/توزيع|إسناد|تعيين موظف|تحديد المسؤول/.test(t))return 'assign';
 if(/تغيير الحالة|بدء العمل|إنهاء العمل|استلام المهمة|إرسال للمراجعة|إعادة للتعديل|قيد التنفيذ/.test(t))return 'status';
 if(/مرفق|المرفقات|رفع ملف|رفع صورة|رفع فيديو/.test(t))return 'attachments';
 if(/تقرير|تقارير|كشف حساب|ميزان|قائمة دخل/.test(t))return 'reports';
 if(/طباعة|pdf/i.test(t))return 'print';
 if(/تصدير|excel|csv/i.test(t))return 'export';
 if(/^\s*\+|إنشاء|إضافة|جديد|استلام جديد|صرف جديد|إدخال/.test(t))return 'create';
 if(/تعديل|تحرير|حفظ/.test(t))return 'edit';
 if(/فتح|تفاصيل|عرض التفاصيل/.test(t))return 'details';
 if(/قائمة|سجل|الأرشيف|العملاء|الموردين|الأصناف|الفواتير/.test(t))return 'list'; return '';
}
function specialAction(el){const t=clean(window.MoshLanguage?.sourceText(el)||el.innerText||el.textContent||'');if(/لوحة التحكم|القائمة الرئيسية/.test(t))return 'dashboard';if(t==='مهام جارية'||t==='المهام الجارية'||t==='مهامي'||t==='مهام الإدارة'||t.startsWith('مهام قسم '))return 'running';if(t.includes('اعتماد المدير'))return 'approvals';return ''}
// A portfolio grants only these Sales screens and their document controls.
// Never turn it into a module grant (task creation, reports, catalogues, etc.).
function salesCustomerAllowed(action){
 const u=window.MoshApi?.user;
 return !!u?.salesCustomerRevision&&u.id===activeUser?.id&&u.active!==false&&!u.mustChange&&
   modulePerm('sales','view')&&u.moduleOverrides?.sales?.[action]!==false&&
   Array.isArray(u.salesCustomerActions)&&u.salesCustomerActions.includes(action);
}
function salesCustomerRoute(type){
 if(!['customergroup','quotes','orders','cancelledquotes','servicecontracts'].includes(type))return null;
 const u=window.MoshApi?.user;
 if(type==='customergroup'&&u?.canManageCustomerRecords===true)
  return globalPerm('editCustomers')&&modulePerm('sales','view');
 // null keeps the ordinary permissions for users outside the scoped workflow.
 return u?.salesCustomerRevision?salesCustomerAllowed('list'):null;
}
function salesCustomerControl(el,handler){
 if(el.dataset?.m15==='sales'&&salesCustomerRoute(el.dataset.value)!==null)return 'salesCustomerRoute';
 if(!window.MoshApi?.user?.salesCustomerRevision||!el.closest('#salesDynamic'))return '';
 const command=handler.split('(')[0];
 if(['renderCustomerDetails','openQuote','openServiceContract','previewQuote','saveQuotePdf'].includes(command))return 'salesCustomer:details';
 if(['sendPreviewWhatsApp','openEmail'].includes(command))return 'salesCustomer:edit';
 if(['newQuote','newServiceContract'].includes(command))return 'salesCustomer:create';
 if(['cancelQuote','renderServiceContracts'].includes(command))return 'salesCustomer:list';
 if(['saveServiceContract','addContractLine','removeContractLine'].includes(command))
  return currentServiceContractId===null?'salesCustomer:create':'salesCustomer:edit';
 if(['saveQuoteForm','setDocumentStage','addProductLine','addNoteLine','toggleQuoteServiceCatalog',
     'delLine','addOptional','addFollowupNote','deleteFollowupNote'].includes(command)||el.closest('#quoteServiceCatalog'))
  return currentQuoteId&&unsavedNewQuoteId===currentQuoteId?'salesCustomer:create':'salesCustomer:edit';
 return '';
}
function controlAction(el){
 // This grant belongs to the social workflow, independent of the department displaying the parent.
 const handler=el.getAttribute('onclick')||'';
 // The order summary authorizes this exact confirmed order, including for a
 // Sales employee whose module permissions only cover their own portfolio.
 if(handler==='openSalesTaskModal()' && window.MoshSalesOrderWork?.canCreate(getSavedQ()?.id))return '';
 const customer=salesCustomerControl(el,handler);
 if(customer)return customer;
 if(activeUser?.canCreateSocialSubtask===true&&handler.startsWith('openSubTaskModal('))return '';
 if(el.closest('#subTaskModal')){
  // A click in an input can resolve to the modal's backdrop handler. Cancelling a draft is not deletion.
  if(el.id==='subTaskModal'||handler==='cancelSubTask()')return '';
  if(handler==='saveSubTask()'&&activeUser?.canCreateSocialSubtask===true&&
     $('#subTaskType')?.value==='social'&&$('#subTaskModal.show #subTaskSocialAssignment:not([hidden])'))return '';
 }
 // Handbook titles and snippets are HR-authored text, not action labels.
 if(el.closest('#handbook17'))return el.hasAttribute('data-hb-print')?'print':'view';
 if(el.closest('#hbEditor'))return ''; // The editor and its API use canManageHandbook.
 return specialAction(el)||semanticAction(el);
}
function controlPermission(app,action,el){
 if(action==='salesCustomerRoute')return app==='sales'&&salesCustomerRoute(el.dataset.value)===true;
 if(action.startsWith('salesCustomer:'))return app==='sales'&&salesCustomerAllowed(action.slice('salesCustomer:'.length));
 if(el.matches('#customersDrop [onclick*=newcustomer],#customersDrop [onclick*=editcustomer],#m15SalesTools [data-value=newcustomer],#m15SalesTools [data-value=editcustomer],#r25MarketingAddCustomer')||
    el.closest('[data-customer-record]'))return globalPerm('editCustomers');
 if(!Object.keys(activeUser?.workPermissions||{}).length)return modulePerm(app,action);
 if(el.id==='managerFinishConfirmAction'){
  const department=typeof pendingManagerFinishAction==='undefined'?'':pendingManagerFinishAction?.department;
  return modulePerm(deptApp(department)||app,'approve','work');
 }
 if(el.id==='mgr28Tab_'+app)
  return modulePerm(app,'approvals')||modulePerm(app,'approvals','work');
 const workspace=el.closest('.mw08-workspace');
 if(workspace){
  const task=state.salesTasks?.find(row=>String(row.id)===workspace.dataset.taskId);
  app=deptApp(task?.department)||app;
 }
 if(workspace||el.closest('.design-distribution-table,.task-manager-controls,.mgr28-task-review-item,#sd32Modal,#subTaskModal,#marketingPublishingDecision,#mr49ReturnDialog,#moshSocialHandoff,#taskFollowUpDialog,[data-manager-tasks]')||
   el.matches('[data-action="assignment"],[data-department-assignment-entry],[data-m15="dept"][data-mode="assign"]'))
  return modulePerm(app,action,'work');
 return modulePerm(app,action);
}
function applyElement(el,hide){if(!el)return;if(hide){if(!el.hasAttribute('data-auth37-display')){el.setAttribute('data-auth37-display',el.style.getPropertyValue('display')||'');el.setAttribute('data-auth37-display-priority',el.style.getPropertyPriority('display')||'')}el.classList.add('mosh-auth-hidden');el.style.setProperty('display','none','important')}else{el.classList.remove('mosh-auth-hidden');if(el.hasAttribute('data-auth37-display')){const v=el.getAttribute('data-auth37-display')||'',p=el.getAttribute('data-auth37-display-priority')||'';if(v)el.style.setProperty('display',v,p);else el.style.removeProperty('display');el.removeAttribute('data-auth37-display');el.removeAttribute('data-auth37-display-priority')}}}
function navigationApp(el){return (el.getAttribute('onclick')||'').match(/\bgoApp\(\s*['"]([^'"]+)['"]/)?.[1]||'';}
function refreshPermissions(){
 const user=MoshApi.user;
 if(!activeUser||!user||String(user.id)!==String(activeUser.id))return;
 activeUser=user;applyPermissions();
 document.dispatchEvent(new CustomEvent('mosh:permissions-applied'));
}
function applyRunningLanding(){
 const app=currentApp();
 const required=app&&modulePerm(app,'view')&&!modulePerm(app,'dashboard')&&modulePerm(app,'running','work');
 const next=required?JSON.stringify([activeUser.id,app]):'';
 if(next===runningLanding)return;
 runningLanding=next;
 if(!next)return;
 const user=activeUser.id;
 setTimeout(()=>{
  if(activeUser?.id!==user||currentApp()!==app||runningLanding!==next)return;
  if(!modulePerm(app,'view')||modulePerm(app,'dashboard')||!modulePerm(app,'running','work'))return;
  const section=$('#'+app+'App');
  if(section?.classList.contains('auth38-task-only')||section?.dataset.r36EmployeeTask)return;
  if(section?.dataset.taskView==='assign'&&modulePerm(app,'assign','work'))return;
  if(window.MoshOps18?.isOperationPageOpen?.(app))return;
  if(typeof productiveTaskViewModes!=='undefined'&&productiveTaskViewModes[app]==='running')return;
  window.openProductiveRunningTasksPage?.(app);
 },0);
}
function applyPermissions(){
 if(!activeUser){runningLanding='';return}registerCoreRole(activeUser);
 const marketing=$('#marketingApp');
 if(activeUser.marketingTasksOnly===true)marketing?.setAttribute('data-marketing-tasks-only','');
 else marketing?.removeAttribute('data-marketing-tasks-only');
 for(const [app] of APPS){const allow=canNavigate(app);$$('[onclick*="goApp(\''+app+'\'"] , [onclick*="goApp(&quot;'+app+'&quot;"] ').forEach(el=>applyElement(el,!allow));const sec=$('#'+app+'App');if(sec){$$('#'+app+'App button, #'+app+'App a, #'+app+'App [role="button"]').forEach(el=>{if(el.classList.contains('r35-ui-navigation'))return;if(el.closest('#moshAuthAdmin,#moshAccountModal,#moshAuthEditor,#marketingSocialHubContent .ig28,.ig28-dialog,#it31Body,#it31Tabs,.it31-dialog'))return;const ac=controlAction(el),hide=ac&&!controlPermission(app,ac,el);if(hide)applyElement(el,true);else if(el.classList.contains('mosh-auth-hidden'))applyElement(el,false);});}
  const d1=$('#'+app+'DistributionTab');if(d1)applyElement(d1,!modulePerm(app,'dashboard'));const r1=$('#'+app+'RunningTab');if(r1)applyElement(r1,!modulePerm(app,'running','work'));$$('#m15Tabs_'+app+' [data-mode="distribution"]').forEach(x=>applyElement(x,!modulePerm(app,'dashboard')));$$('#m15Tabs_'+app+' [data-mode="running"]').forEach(x=>applyElement(x,!modulePerm(app,'running','work')));$$('#m15Tabs_'+app+' [data-mode="assign"]').forEach(x=>applyElement(x,!modulePerm(app,'assign','work')));const mg=$('#mgr28Tab_'+app);if(mg)applyElement(mg,!controlPermission(app,'approvals',mg));
 }
 // Route permissions are final, independent of a shortcut's label or host section.
 $$('[onclick]').forEach(el=>{const target=navigationApp(el);if(target)applyElement(el,!canNavigate(target));});
 const handbook=$('#hrHandbookTab');
 if(handbook)applyElement(handbook,activeUser.canManageHandbook!==true||!modulePerm('hr','view')||!modulePerm('instructions','view'));
 const sb=$('#systemSettingsBtn');if(sb)sb.style.display=(globalPerm('appearanceSettings')||globalPerm('systemCustomization')||globalPerm('manageUsers')||globalPerm('managePermissions'))?'':'none';
 const create=$('.top-actions .btn.primary[onclick*="openStandaloneTaskModal"]');if(create)applyElement(create,!globalPerm('createTasks'));
 $$('.top-actions [onclick*="openEmployeeAnnouncements"]').forEach(el=>applyElement(el,!globalPerm('notifications')));
 const panel=$('#auth37SettingsPanel');if(panel)panel.style.display=(globalPerm('manageUsers')||globalPerm('managePermissions'))?'':'none';updateIdentity();
 applyRunningLanding();
}
function blockUnauthorizedClick(e){if(!activeUser)return;if(e.target.closest?.('dialog[id^=c09]'))return;if(e.target.closest?.('#r14UnsavedDialog'))return;if(e.target.closest('#marketingSocialHubContent .ig28,.ig28-dialog,#it31Body,#it31Tabs,.it31-dialog'))return;if(e.target.closest('#moshAuthGate,#moshAuthAdmin,#moshAccountModal,#moshAuthEditor'))return;const el=e.target.closest('button,a,[role="button"],[onclick]');if(!el)return;
 if(el.id==='standaloneTaskModal'||el.closest('#standaloneTaskModal')&&el.getAttribute('onclick')==='cancelStandaloneTask()')return;
 // The header creates a task independently of the currently displayed module.
 if(el.matches('.top-actions .new-task[onclick*="openStandaloneTaskModal"]')){
  if(!globalPerm('createTasks')){e.preventDefault();e.stopImmediatePropagation();safeToast('لا تملك صلاحية إنشاء مهمة.',true);}
  return;
 }
 // Saving a selection in the new-task dialog only updates the draft.
 const draftSelection=el.id==='sd32SaveBtn'&&window.MoshSharedDistribution32?.isCreationDraft?.()&&$('#standaloneTaskModal.show');
 if(el.id==='standaloneTaskCreateBtn'||draftSelection){
  const linked=window.MoshCustomerPackageTasks?.draft||(typeof standaloneTaskSourceOrderId!=='undefined'&&standaloneTaskSourceOrderId!=null);
  if(linked && !window.MoshCustomerPackageTasks?.draft &&
     window.MoshSalesOrderWork?.canCreate(standaloneTaskSourceOrderId))return;
  const allowed=linked
   ? isRoot()||tri(activeUser.globalOverrides?.createTasks,roleOf()?.globals?.createTasks)||modulePerm(deptApp($('#standaloneTaskDepartment')?.value||''),'create',window.MoshCustomerPackageTasks?.draft?'work':activeUser)
   : globalPerm('createTasks');
  if(!allowed){e.preventDefault();e.stopImmediatePropagation();safeToast('لا تملك صلاحية إنشاء مهمة لهذا القسم.',true);}
  return;
 }
 const target=navigationApp(el);if(target&&!canNavigate(target)){e.preventDefault();e.stopImmediatePropagation();safeToast('لا تملك صلاحية الدخول إلى هذا القسم.',true);return}if(el.classList.contains('r35-ui-navigation'))return;const oc=el.getAttribute('onclick')||'';if(el.closest('#moshNoticeDialog52,#moshNoticeStrip52')||oc.includes('openEmployeeAnnouncements(')||el.matches('[data-es11-notices],[data-m15="notice-read"]'))return;
 const app=currentApp();if(!app)return;const ac=controlAction(el);if(ac&&!controlPermission(app,ac,el)){e.preventDefault();e.stopImmediatePropagation();safeToast('لا تملك صلاحية تنفيذ هذا الإجراء.',true)}}
// The entry script checks the server session.
function startObserver(){if(observer)return;document.addEventListener('click',blockUnauthorizedClick,true);observer=new MutationObserver(()=>{clearTimeout(observer._t);observer._t=setTimeout(applyPermissions,60)});observer.observe(document.body,{childList:true,subtree:true});}
function wrapNavigation(){try{const old=window.goApp;if(typeof old==='function'&&!old.__auth37){const fn=function(app){if(!activeUser)return false;if(!canNavigate(app)&&!(app==='tasks'&&modulePerm('tasks','view'))){safeToast('لا تملك صلاحية الدخول إلى هذا القسم.',true);return false}const r=old.apply(this,arguments);setTimeout(applyPermissions,0);return r};fn.__auth37=true;window.goApp=fn;}}catch(e){}}
function autoLinkEmployeeAccounts(){return false;}
function init(){buildGate();wrapNavigation();document.documentElement.classList.remove('mosh-auth-pending');if(MoshApi.bootError){renderLogin(MoshApi.bootError.message);return;}if(MoshApi.status?.setupRequired){renderSetup();return;}if(MoshApi.user){activeUser=MoshApi.user;activate(activeUser,false);}else{renderLogin();}}
function publicUser(u){if(!u)return null;const x=clone(u);delete x.password;delete x.failed;delete x.lockUntil;return x}
window.MoshAuth37={openAdmin,openMyAccount,openPasswordReset,logout,can:globalPerm,canModule:modulePerm,salesCustomerRoute,canOpenTasksSection,current:()=>publicUser(activeUser),taskScope:()=>{const scope=taskScopeOf(activeUser);return scope==='mine'&&Object.values(window.MoshApi?.departmentManagerCoverage?.workActing||window.MoshApi?.departmentManagerCoverage?.acting||{}).some(id=>String(id)===String(activeUser?.employeeId))?'department':scope;},landing:()=>landingOf(activeUser),departmentApp:currentDepartmentApp,db:()=>{const d=clone(loadDb());if(!isRoot())d.users=d.users.map(publicUser);return d}};
document.addEventListener('mosh:refreshed',refreshPermissions);
document.addEventListener('mosh:page-mounted',()=>queueMicrotask(applyPermissions));
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
