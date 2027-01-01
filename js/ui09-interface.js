/* UI09: presentation and validation. Existing permissions and save handlers remain authoritative. */
(()=>{'use strict';
const $=(s,r=document)=>r.querySelector(s),all=(s,r=document)=>[...r.querySelectorAll(s)];
const make=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls||'';if(text!=null)n.textContent=text;return n;};
const auth=()=>window.MoshAuth37,toast=t=>window.MoshUI19?.toast(t),uid=()=>crypto.randomUUID();
const eye='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
let seq=0;
window.MoshConfirm09=(message,english)=>new Promise(resolve=>{
 const d=document.createElement('dialog');d.className='ui09-confirm';d.dir='rtl';
 const text=make('p','',message),heading=make('header','ui09-close-heading');
 const closeButton=make('button','btn ui09-close','×'),buttons=make('div','ui09-confirm-actions');
 const yes=make('button','btn primary','تأكيد'),no=make('button','btn','إلغاء');
 if(window.MoshLanguage){
  window.MoshLanguage.setText(text,message,english);
  window.MoshLanguage.setText(yes,'تأكيد','Confirm');
  window.MoshLanguage.setText(no,'إلغاء','Cancel');
  window.MoshLanguage.setAttribute(closeButton,'aria-label','إغلاق','Close');
  window.MoshLanguage.setAttribute(closeButton,'title','إغلاق','Close');
 }else{
  closeButton.setAttribute('aria-label','إغلاق');
  closeButton.title='إغلاق';
 }
 closeButton.type=yes.type=no.type='button';
 heading.append(closeButton);buttons.append(yes,no);d.append(heading,text,buttons);document.body.append(d);
 let done=false;
 const finish=value=>{if(done)return;done=true;d.close();d.remove();resolve(value);};
 yes.onclick=()=>finish(true);no.onclick=closeButton.onclick=()=>finish(false);
 d.addEventListener('cancel',e=>{e.preventDefault();finish(false);});
 d.addEventListener('close',()=>finish(false));d.showModal();no.focus();
});

function clearField(f){if(!f)return;f.removeAttribute('aria-invalid');f.classList.remove('ui09-invalid');const id=f.dataset.ui09Error;if(id){document.getElementById(id)?.remove();const ids=(f.getAttribute('aria-describedby')||'').split(' ').filter(x=>x!==id);if(ids.length)f.setAttribute('aria-describedby',ids.join(' '));else f.removeAttribute('aria-describedby');delete f.dataset.ui09Error;}}
function mark(f,message){if(!f)return;clearField(f);const e=make('small','ui09-field-error','! ');const language=window.MoshLanguage;e.append(language?.label(message,language.errorTranslation?.(message))??document.createTextNode(message));e.id='ui09-error-'+(++seq);e.setAttribute('role','alert');f.classList.add('ui09-invalid');f.setAttribute('aria-invalid','true');f.dataset.ui09Error=e.id;f.setAttribute('aria-describedby',((f.getAttribute('aria-describedby')||'')+' '+e.id).trim());(f.closest('.ui09-password,#standaloneTaskModal .mosh-dropdown-search-field')||f).after(e);}
function reveal(f){if(!f)return;let p=f.parentElement;while(p){if(p.tagName==='DETAILS')p.open=true;p=p.parentElement;}const pane=f.closest('[data-hr-tab-panel],.hr-tab-panel,.hr-profile-pane');if(pane&&typeof switchHrEmployeeTab==='function')switchHrEmployeeTab(pane.dataset.hrTabPanel||pane.dataset.pane||pane.id.replace(/^hrTab_/,''));requestAnimationFrame(()=>{f.scrollIntoView({block:'center',behavior:'smooth'});f.focus({preventScroll:true});});}
function report(entries){entries=entries.filter(([f])=>f);entries.forEach(([f,m])=>mark(f,m));reveal(entries[0]?.[0]);return entries.length===0;}
function nativeMessage(f){const v=f.validity;return v.valueMissing?'هذا الحقل مطلوب.':v.typeMismatch?'أدخل قيمة صحيحة.':v.tooShort?'القيمة أقصر من المطلوب.':v.rangeUnderflow||v.rangeOverflow?'القيمة خارج النطاق المسموح.':v.patternMismatch?'القيمة غير مطابقة للتنسيق المطلوب.':'تحقق من قيمة هذا الحقل.';}
function server(error,root=document,map={}){const entries=[];for(const [k,msg] of Object.entries(error.errors||{})){const key=k.split('.').at(-1),id=map[key]||($('#staffName')?({name:'staffName',employeeNo:'staffEmployeeNo',department:'staffDepartment',jobTitle:'staffJobTitle',hireDate:'staffHireDate',attendanceMode:'staffAttendanceMode',workdayHours:'staffWorkdayHours',zktecoEnrollmentNumber:'staffZktecoEnrollmentNumber'})[key]:null);let f=id?document.getElementById(id):null;if(!f)f=all('input,select,textarea',root).find(x=>x.name===key||x.id===key);if(f)entries.push([f,Array.isArray(msg)?msg[0]:msg]);}report(entries);return entries.length>0;}
window.MoshValidation09={mark,clear:clearField,report,reveal,server};
document.addEventListener('invalid',e=>{e.preventDefault();mark(e.target,nativeMessage(e.target));if(!document._ui09Invalid){document._ui09Invalid=true;setTimeout(()=>{reveal($('[aria-invalid="true"]'));document._ui09Invalid=false;},0);}},true);
for(const ev of ['input','change'])document.addEventListener(ev,e=>{const f=e.target;if(f.matches?.('.ui09-invalid')&&f.validity?.valid&&(f.type==='checkbox'||f.type==='radio'||f.value.trim()))clearField(f);});
// Forms made by newer modules use native constraints; show all errors together.
document.addEventListener('submit',e=>{const invalid=all('input,select,textarea',e.target).filter(f=>f.willValidate&&!f.validity.valid);if(invalid.length){e.preventDefault();e.stopImmediatePropagation();report(invalid.map(f=>[f,nativeMessage(f)]));}},true);
document.addEventListener('mosh:validation-error',e=>{const root=all('dialog[open],#moshAuthEditor').filter(n=>n.getClientRects().length).at(-1)||$('.view.active')||document;server(e.detail,root,{employeeId:'auth37UStaff',username:'auth37UUsername',password:'auth37UPass'});});

function passwordEyes(){for(const input of all('input[type=password]')){if(input.dataset.ui09Eye||input.readOnly)continue;input.dataset.ui09Eye='1';const wrap=make('span','ui09-password'),b=make('button','ui09-eye');b.type='button';b.innerHTML=eye;(window.MoshLanguage?window.MoshLanguage.writeUiAttribute(b,'aria-label',window.MoshLanguage.uiCaption('إظهار كلمة السر',"Show Password")):(b.setAttribute('aria-label','إظهار كلمة السر')));if(window.MoshLanguage)window.MoshLanguage.setAttribute(b,'title','إظهار كلمة السر','Show Password');else b.title='إظهار كلمة السر';b.setAttribute('aria-pressed','false');input.before(wrap);wrap.append(input,b);b.onclick=()=>{const shown=input.type==='password';input.type=shown?'text':'password';b.setAttribute('aria-pressed',String(shown));const source=shown?'إخفاء كلمة السر':'إظهار كلمة السر',english=shown?'Hide Password':'Show Password';if(window.MoshLanguage){window.MoshLanguage.setAttribute(b,'title',source,english);window.MoshLanguage.setAttribute(b,'aria-label',source,english)}else{b.title=source;b.setAttribute('aria-label',source)}};}}
function closeIcons(){for(const b of all('button')){if(b.dataset.ui09Close||!['إغلاق','اغلاق'].includes(b.textContent.trim()))continue;b.dataset.ui09Close='1';(window.MoshLanguage?window.MoshLanguage.writeUiAttribute(b,'aria-label',window.MoshLanguage.uiCaption('إغلاق',"Close")):(b.setAttribute('aria-label','إغلاق')));if(window.MoshLanguage)window.MoshLanguage.setAttribute(b,'title','إغلاق (Esc)','Close (Esc)');else b.title='إغلاق (Esc)';b.textContent='×';b.classList.add('ui09-close');}}
// Keep the buttons owned by their modules, including permission checks and counters.
const toolbarActions = [
 ['[onclick*="undoLastEdit"]','التراجع عن آخر خطوة','Undo last action','<path d="M9 5 4 10l5 5M4 10h10a6 6 0 0 1 4 10"/>'],
 ['#systemSettingsBtn','إعدادات النظام','System settings','<path d="m9.5 4 .5-2h4l.5 2 2 1.2 2.2-.5 2 3.5-1.6 1.6v4.4l1.6 1.6-2 3.5-2.2-.5-2 1.2-.5 2h-4l-.5-2-2-1.2-2.2.5-2-3.5 1.6-1.6V9.8L3.3 8.2l2-3.5 2.2.5z"/><circle cx="12" cy="12" r="3.3"/>'],
 ['#moshMiniToggle18','لوحة عملي المصغّرة','My work mini panel','<rect x="2" y="7" width="16" height="14" rx="2"/><path d="M6 7V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-2"/>'],
 ['#c09Shortcut','الدردشة','Chat','<path d="M21.5 11c0 4.5-4.2 8-9.5 8a11 11 0 0 1-4-.7L3 21l1.4-5.1A7.4 7.4 0 0 1 2.5 11c0-4.5 4.2-8 9.5-8s9.5 3.5 9.5 8Z"/><path d="M8 11h.1m3.9 0h.1m3.9 0h.1" stroke-width="2.4"/>'],
 ['#auth37LogoutBtn','تسجيل الخروج','Sign out','<path d="M9 4H4v16h5M9 12h12m-4-4 4 4-4 4"/>'],
 ['#o18QuickNew [data-value="purchase"]','طلب شراء','Purchase request'],
 ['#o18QuickNew [data-value="logistics"]','طلب لوجستي','Logistics request']
];
function setupToolbarMenu(menu,toggle){
 const position=()=>{
  const rect=toggle.getBoundingClientRect();
  const width=Math.min(286,innerWidth-16);
  const x=rect.left<innerWidth/2?rect.left:rect.right-width;
  const y=Math.min(rect.bottom+10,innerHeight*.45);
  menu.style.width=width+'px';
  menu.style.left=Math.max(8,Math.min(x,innerWidth-width-8))+'px';
  menu.style.top=y+'px';
  menu.style.maxHeight=Math.max(0,innerHeight-y-10)+'px';
 };
 menu.addEventListener('beforetoggle',event=>{
  const opening=event.newState==='open';
  toggle.setAttribute('aria-expanded',String(opening));
  if(!opening)return;
  const undo=$('[onclick*="undoLastEdit"]',menu);
  undo.hidden=typeof appUndoStack==='undefined'||!appUndoStack.length;
  position();
 });
 menu.addEventListener('click',event=>{
  if(event.target.closest('button')&&menu.matches(':popover-open'))menu.hidePopover();
 });
 menu.addEventListener('keydown',event=>{
  if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return;
  const buttons=all('button:enabled',menu).filter(b=>b.getClientRects().length);
  const i=buttons.indexOf(document.activeElement);
  const next=event.key==='Home'?0:event.key==='End'?buttons.length-1:i+(event.key==='ArrowDown'?1:-1);
  event.preventDefault();
  buttons[(next+buttons.length)%buttons.length]?.focus();
 });
 window.addEventListener('resize',()=>{if(menu.matches(':popover-open'))position();});
 for(const type of ['mosh:logout-complete','mosh:session-expired','mosh:section-enter']){
  document.addEventListener(type,()=>{if(menu.matches(':popover-open'))menu.hidePopover();});
 }
 toggle.dataset.toolbarReady='1';
}
function groupToolbar(top) {
 const menu=$('#topAccount',top),activity=$('#topActivity',top),more=$('#topMoreBtn',top);
 if(!menu||!activity||!more)return;
 if(!more.dataset.toolbarReady)setupToolbarMenu(menu,more);
 // The account and messaging modules may mount in either order. Move their actual controls only once.
 const bar=$('#auth37UserBar',top),chat=$('#c09Shortcut',top),approval=$('#r34ApprovalsTop',top);
 if(bar&&bar.parentElement!==menu)menu.append(bar);
 if(chat&&chat.parentElement!==activity)more.before(chat);
 if(approval&&approval.parentElement!==activity)(chat||more).before(approval);
 for(const [selector,ar,en,path] of toolbarActions){
   const b=$(selector,top);
   if(!b||b.dataset.ui09Icon)continue;
   b.dataset.ui09Icon='1';
   for(const attr of ['title','aria-label']){
     if(window.MoshLanguage)window.MoshLanguage.setAttribute(b,attr,ar,en);
     else b.setAttribute(attr,ar);
   }
   if(!path)continue;
   const icon=$('svg',b);
   if(icon)icon.innerHTML=path;
   else b.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>';
   b.append(window.MoshLanguage?.label(ar,en)??ar);
 }
}
function header(){
 const top=$('.top-actions');
 if(top)groupToolbar(top);
 const approval=$('#r34ApprovalsTop');if(approval){approval.classList.add('ui09-approval-icon');(window.MoshLanguage?window.MoshLanguage.writeUiAttribute(approval,'aria-label',window.MoshLanguage.uiTemplate(["اعتماداتي",""],"My Approvals [MOSH0]",[(Number(approval.dataset.count)>0?'، '+approval.dataset.count+' طلب':'')])):(approval.setAttribute('aria-label','اعتماداتي'+(Number(approval.dataset.count)>0?'، '+approval.dataset.count+' طلب':''))));}
const crumb=$('#crumb');if(crumb){let name=$('#ui09CurrentName');if(!name){name=make('small','ui09-current-name');name.id='ui09CurrentName';crumb.after(name);}const value=auth()?.current()?.name||'';if(name.textContent!==value)name.textContent=value;crumb.parentElement.classList.add('ui09-page-heading');}
 const create=$('.top-actions [onclick*="openStandaloneTaskModal"]');if(create&&!create.dataset.ui09Compact){create.dataset.ui09Compact='1';if(window.MoshLanguage)window.MoshLanguage.setText(create,'+ مهمة جديدة');else window.MoshLanguage ? window.MoshLanguage.setText(create,'+ مهمة جديدة') : (create.textContent='+ مهمة جديدة');(window.MoshLanguage?window.MoshLanguage.writeUiAttribute(create,"title",window.MoshLanguage.uiCaption('إنشاء مهمة جديدة',"New Task")):(create.title='إنشاء مهمة جديدة'));}
  const back=$('#backBtn');if(back&&!back.dataset.ui09Back){back.dataset.ui09Back='1';back.textContent='→';(window.MoshLanguage?window.MoshLanguage.writeUiAttribute(back,"title",window.MoshLanguage.uiCaption('الصفحة السابقة',"Previous Page")):(back.title='الصفحة السابقة'));back.setAttribute('aria-label',back.title);back.onclick=previous;}
}
// Remember actual navigation actions so returning restores the previous list/subpage.
let trail=[],restoring=false,lastNavigation=null,hrDialogReturn=null;
function remember(action,key){
 if(restoring)return;
 if(lastNavigation?.key!==key){
  if(lastNavigation)trail.push(lastNavigation);
  if(hrDialogReturn?.key===lastNavigation?.key)hrDialogReturn=null;
 }
 lastNavigation={action,key};
}
const hrActive=()=>$('#hrApp')?.classList.contains('active');
const hrVisible=el=>Boolean(el?.getClientRects().length&&!el.hidden);
function hrTaskBack(){
 if(!hrActive()||!hrVisible($('#hrAppTasks .sales-task-card')))return null;
 return all('button',$('#hrAppTasks')).find(button=>hrVisible(button)&&button.textContent.trim().startsWith('رجوع'));
}
function hrPage(){
 if(!hrActive()||hrTaskBack())return null;
 if(hrVisible($('#hrFieldWorkContentV30B')))return {key:'field',run:()=>window.MoshFieldWorkV30B?.showSettings()};
 if(hrVisible($('#hrWisdomContent')))return {key:'wisdom',run:()=>$('#hrWisdomTab')?.click()};
 const payroll=$('#hrProContent [data-p23-hr]');
 if(hrVisible(payroll)){
  const hours=payroll.dataset.p23Hr==='hours';
  return {key:hours?'payroll-hours':'payroll-runs',run:()=>window.MoshFinance23?.[hours?'hours':'payroll']()};
 }
 if(hrVisible($('#hrProContent #m15Comms')))return {key:'communications',run:()=>window.openHRPro('communications')};
 if(hrVisible($('#hrStandaloneContent'))&&typeof hrStandaloneMode!=='undefined'&&typeof window.hrOpenHrPanel==='function'){
  const mode=hrStandaloneMode,query=hrStandaloneQuery,filter=hrStandaloneFilter;
  return {key:'standalone:'+mode,run:()=>{
   window.hrOpenHrPanel(mode);
   hrStandaloneQuery=query;hrStandaloneFilter=filter;
   hrRenderStandalonePage();
  }};
 }
 const hr=$('#hrApp');
 if(hrVisible($('#hrAppContent'))){
  if(hr.dataset.taskView==='assign')return {key:'assignment',run:()=>openDepartmentTaskView('hr','assign')};
  if(hr.dataset.departmentTaskKind==='personal')return {key:'personal',run:()=>openDepartmentTaskView('hr','running','personal')};
 }
 const current=window.MoshHR13?.navigation();
 if(!current)return null;
 return {...current,run:()=>{
  if(hr.dataset.departmentTaskKind==='personal')hr.dataset.departmentTaskKind='main';
  return current.run();
 }};
}
function enterHrPage(page){
 const render=()=>{
  if(!auth()?.canModule('hr','view'))return false;
  for(const selector of ['#hrFieldWorkContentV30B','#hrWisdomContent']){const panel=$(selector);if(panel)panel.style.display='none';}
  return page.run();
 };
 return hrActive()?render():window.openAppWith('hr',render);
}
function rememberHrPage(){
 const page=hrPage();
 if(restoring||!page)return;
 remember(()=>enterHrPage(page),'hr:'+page.key);
 return page.key;
}
const nativeGo=window.goApp;
if(typeof nativeGo==='function')window.goApp=function(app,link,...rest){
 if(hrActive()&&app!=='hr')rememberHrPage();
 const result=nativeGo.call(this,app,link,...rest);
 if(result!==false&&$('#'+app+'App')?.classList.contains('active')){
  if(app==='hr')schedule();
  else if(app!=='tasks'||auth()?.canOpenTasksSection?.()===true)remember(()=>window.goApp(app,null,false),'app:'+app);
 }
 return result;
};
function navigateSafely(action){if(typeof appIsDirty!=='undefined'&&appIsDirty&&window.MoshR14Polish)return MoshR14Polish.requestUnsavedExit(action);return action();}
async function previous(bypass=false){
 if(restoring)return false;
 if(bypass!==true&&typeof appIsDirty!=='undefined'&&appIsDirty&&window.MoshR14Polish)return MoshR14Polish.requestUnsavedExit(()=>previous(true));
 const close=$('.mw08-workspace .mw08-chrome [data-ui09-close]');
 if(hrVisible(close)){close.click();return;}
 const taskBack=hrTaskBack();
 if(taskBack){taskBack.click();return;}
 rememberHrPage();
 const entry=trail.at(-1),returnDialog=hrDialogReturn?.key===lastNavigation?.key?hrDialogReturn:null;
 const actor=window.MoshApi?.user?.id;
 restoring=true;
 try{
  const result=await (entry?entry.action():window.goApp('dashboard',null,false));
  if(result===false||actor!==window.MoshApi?.user?.id)return false;
  if(entry)trail.pop();
  lastNavigation=entry||{key:'app:dashboard',action:()=>window.goApp('dashboard',null,false)};
  if(returnDialog){hrDialogReturn=null;await returnDialog.reopen();}
 }catch(error){toast(error.message||'تعذر الرجوع إلى الصفحة السابقة.');return false;}
 finally{restoring=false;schedule();}
}
remember(()=>window.goApp('dashboard',null,false),'app:dashboard');
window.MoshPrevious09=previous;
previous.recordHrPage=rememberHrPage;
previous.restoreHrDialog=function(reopen){
 rememberHrPage();
 if(lastNavigation?.key.startsWith('hr:form:'))hrDialogReturn={key:lastNavigation.key,reopen};
};
function hrBackControls(){
 if(!hrActive())return;
 const back=$('#hrPageBack');
 if(back)back.onclick=()=>previous();
 const selectors=[
  'dialog.r19-dialog[open]:not(#r29HR):not(#r19Unsaved) .r19-dialog-head [data-r19-close]',
  '#hrProModalRoot .hr-pro-modal-head button[onclick*="hrProCloseModal"]',
  '#f21Modal .f21-dialog > header button[data-f21="close"]',
  '#moshZktecoAdmin header button[data-close]',
  '#mgr28Modal header button[onclick*="close"]'
 ];
 for(const button of all(selectors.join(','))){
  if(!hrVisible(button)||button.dataset.hrBackLabel)continue;
  button.dataset.hrBackLabel='1';
  button.classList.remove('r19-dialog-close','ui09-close','icon');
  button.classList.add('btn');
  window.MoshLanguage ? window.MoshLanguage.setText(button,'رجوع') : (button.textContent='رجوع');
  const stepBack=button.closest('#hrProModalRoot')?.hrStepBack;
  const [label,english]=stepBack?['الرجوع لاختيار الإجراء','Back to action selection']:['رجوع للصفحة السابقة','Back to Previous Page'];
  for(const name of ['aria-label','title']){
   if(window.MoshLanguage)window.MoshLanguage.setAttribute(button,name,label,english);
   else button.setAttribute(name,label);
  }
  window.MoshUI19.addCloseAction(button,stepBack?()=>window.hrProCloseModal():()=>button.click());
  if(stepBack){
   button.setAttribute('data-hr-step-back','');
   button.onclick=stepBack;
  }
 }
}

const departmentIds=new Set(['admin','hr','sales','marketing','social','design','photo','editing','promotion','it','logistics','purchases','accounting','warehouses','platform']);
function openDepartmentTaskView(app,action,kind='main'){
 const running=action==='running';
 if(running){
  const view=document.getElementById(app+'App');
  if(view&&view.dataset.departmentTaskKind!==kind){
   view.dataset.departmentTaskKind=kind;
   resetAppListPage('prod_'+app+(kind==='personal'?'_personal':'_running'));
  }
 }
 if(app==='admin')return window.MoshAdministration24.openTasks(running?'running':'assign');
 if(!running)return window.MoshDepartmentDashboard.openAssignment(app);
 return window.openProductiveRunningTasksPage?.(app);
}
function openHRDepartmentDashboard(){const result=window.MoshHR13.go('home');window.MoshUI19?.tabState?.('hr','distribution');return result;}
function openSidebarDepartment(app,link){
 const finish=result=>{
  const view=$('#'+app+'App');
  if(result===false||!view?.classList.contains('active'))return;
  if(window.MoshPermissions38?.ownTasksOnly?.(app)&&auth()?.canModule(app,'running','work')){
   return openDepartmentTaskView(app,'running');
  }
  if(auth()?.canModule(app,'dashboard')){
   if(app==='hr')return openHRDepartmentDashboard();
   // goApp opens the native IT and admin screens and builds productive dashboards.
   if((app==='it'&&window.MoshIT31)||(app==='admin'&&window.MoshAdministration24)){
    delete view.dataset.taskView;
    return;
   }
   if(!view.querySelector?.('.db9[data-department="'+app+'"]'))return window.MoshDepartmentDashboard.openDashboard(app);
  }else if(auth()?.canModule(app,'running','work')){
   openDepartmentTaskView(app,'running');
  }
 };
 const result=window.goApp(app,link);
 return typeof result?.then==='function'?result.then(finish):finish(result);
}
window.MoshSidebar09={
 departments:Object.freeze([...departmentIds]),
 openLinkedSection(app){
  if(app==='tasks'?auth()?.canOpenTasksSection?.()!==true:!auth()?.canModule(app,'view'))return false;
  if(app==='warehouses')return window.MoshOps18.open(app,'home');
  const link=all('#appSidebar .nav a').find(anchor=>anchor.getAttribute('href')==='?section='+app);
  return departmentIds.has(app)?openSidebarDepartment(app,link):window.goApp(app,link);
 }
};
const boundDepartmentLinks=new WeakSet();
function sidebar(){
 for(const link of all('#appSidebar .nav a[onclick]')){
  if(boundDepartmentLinks.has(link))continue;
  const app=link.getAttribute('onclick')?.match(/goApp\(['"]([^'"]+)/)?.[1];
  if(!departmentIds.has(app))continue;
  boundDepartmentLinks.add(link);
  link.onclick=event=>{
   event.preventDefault();
   if(auth()?.canModule(app,'view'))navigateSafely(()=>openSidebarDepartment(app,link));
  };
 }
}

// Keep actions without a native tab in the department header.
function departmentHeaderActions(){
 const view=$('.view.active'),app=view?.id.replace(/App$/,'');
 if(!departmentIds.has(app)||window.MoshPages?.pending(app))return;
 const admin=app==='admin'&&view.classList.contains('r24-admin-mode');
 const bar=$(admin?'#r24AdminRoot .r24-tabs':'#m15Tabs_'+app,view);
 if(!bar)return;
 function action(key,label,english,allowed,run){
  const canOpen=()=>auth()?.canModule(app,'view')&&allowed();
  let button=$('[data-department-action="'+key+'"]',bar);
  if(!canOpen()){button?.remove();return;}
  if(button){
   if(key==='personal'){
    if(window.MoshLanguage)window.MoshLanguage.setText(button,label,english);
    else if(button.textContent!==label)button.textContent=label;
   }
   return button;
  }
  button=make('button',admin?'r24-tab r35-ui-navigation':'r35-ui-navigation',label);
  button.type='button';
  button.dataset.departmentAction=key;
  window.MoshLanguage?.setText(button,label,english);
  if(run)button.onclick=()=>{if(canOpen())navigateSafely(run);};
  bar.append(button);
  return button;
 }
 const canRun=()=>auth()?.canModule(app,'running','work');
 const own=()=>window.MoshPermissions38?.ownTasksOnly?.(app)===true;
 const name=window.MoshPermissions38?.personalTabName?.(app);
 const label=name?'المهام الخاصة بـ '+name:'مهامي';
 const english=name?'Tasks for '+name:'My tasks';
 if(admin)action('running','المهام الجارية','Running Tasks',canRun,()=>openDepartmentTaskView(app,'running'));
 const title=admin?$('[data-department-action="running"]',bar):$('[data-department-running-label]',bar);
 if(title){
  // Reuse the native task tab (and its icon/permissions). Restore its label on account changes.
  if(own()){
   title.dataset.teamLabel??=title.textContent;
   if(window.MoshLanguage)window.MoshLanguage.setText(title,label,english);
   else if(title.textContent!==label)title.textContent=label;
  }else if(title.dataset.teamLabel!=null){
   if(window.MoshLanguage)window.MoshLanguage.setText(title,title.dataset.teamLabel);
   else title.textContent=title.dataset.teamLabel;
   delete title.dataset.teamLabel;
  }
 }
 // The temporary manager needs direct task controls without gaining
 // department dashboard, personnel or financial permissions.
 const delegation=()=>window.MoshApi?.user?.workPermissions?.[app];
 if(delegation()||bar.querySelector?.('[data-department-action="workAssign"],[data-department-action="workApprove"]')){
  action('workAssign','توزيع المهام','Assign tasks',()=>delegation()?.assign===true,()=>openDepartmentTaskView(app,'assign'));
  action('workApprove','اعتماد المهام','Review tasks',()=>delegation()?.approve===true,()=>window.MoshManagerApprovals28?.open(app));
 }
 // Employees use the native running tab. Only managers also need their own list.
 const personal=action('personal',label,english,()=>canRun()&&!own()&&!!window.productiveTaskManager?.(app),
  ()=>openDepartmentTaskView(app,'running','personal'));
 if(personal&&!admin){
  personal.dataset.mode='personal';
  const running=$('[data-mode="running"].active',bar);
  if(running&&view.dataset.departmentTaskKind==='personal'){
   running.classList.remove('active');
   running.removeAttribute('aria-current');
   personal.classList.add('active');
   personal.setAttribute('aria-current','page');
  }
 }
 if(app==='sales')action('billing','فوترة مهام المبيعات','Sales Task Billing',()=>window.MoshSalesTaskBilling?.available(),()=>window.MoshSalesTaskBilling.open());
 if(app==='admin')action('taskPricing','اعتماد أسعار المهام','Approve task prices',()=>window.MoshTaskPricing?.available(),()=>window.MoshTaskPricing.open());
 if(app==='admin')action('customerAssignments','توزيع العملاء','Assign customers',()=>{
  const u=window.MoshApi?.user;
  return !!u?.id&&u.active!==false&&!u.mustChange&&u.canManageCustomerAssignments===true&&!!window.MoshCustomerContacts?.open;
 },()=>window.MoshCustomerContacts.open('',null,true));
 if(app==='accounting'){
  action('salesOutlook','المبيعات المتوقعة','Sales outlook',()=>window.MoshSalesOutlook?.available(),()=>window.MoshSalesOutlook.open());
  action('approvedBilling','فوترة المهام','Task billing',()=>window.MoshSalesTaskBilling?.available(true),()=>window.MoshSalesTaskBilling.open(true));
  action('packageBilling','فوترة الباقات','Package billing',()=>window.MoshApi?.user?.customerPackagePermissions?.bill===true&&!!window.MoshCustomerPackages?.openBilling,()=>window.MoshCustomerPackages.openBilling());
  action('publishingCardReport','تقرير بطاقات الدفع','Payment card report',()=>window.MoshPublishingCards?.available(true),()=>window.MoshPublishingCards.open(true));
 }
 if(['sales','marketing','accounting','admin'].includes(app))action('customerPackages','باقات العملاء','Customer packages',()=>window.MoshCustomerPackages?.available(),()=>window.MoshCustomerPackages.open());
 if(app==='sales')action('boards','اللوحات الطرقية','Roadside billboards',()=>window.MoshSalesBoards?.available(),()=>window.MoshSalesBoards.open());
 if(app==='social'){
  action('publishingCards','بطاقات الدفع','Payment cards',()=>window.MoshPublishingCards?.available(),()=>window.MoshPublishingCards.open());
  socialHeaderMenu(bar,action('social-menu','قائمة القسم ⌄','Department Menu ⌄',()=>true));
 }
}
function socialHeaderMenu(bar,toggle){
 let menu=$('#ui09SocialMenu',bar);
 if(!toggle){menu?.remove();return;}
 if(!menu){
  menu=make('div');menu.id='ui09SocialMenu';menu.setAttribute('popover','auto');
  const customers=make('button','ui09-tree-leaf r35-ui-navigation','عملاء قسم النشر');
  window.MoshLanguage?.setText(customers,'عملاء قسم النشر','Publishing Customers');
  customers.type='button';
  customers.dataset.mode='customers';
  customers.onclick=()=>{if(auth()?.canModule('social','view'))navigateSafely(()=>window.openSocialCustomers());};
  menu.append(customers);
  menu.addEventListener('click',event=>{
   if(event.target.closest('button')||event.target.closest('summary')&&event.defaultPrevented)menu.hidePopover();
  });
  toggle.setAttribute('popovertarget',menu.id);
  menu.addEventListener('beforetoggle',event=>{
   if(event.newState!=='open')return;
   const rect=toggle.getBoundingClientRect();
   menu.style.top=Math.min(rect.bottom+4,innerHeight*.4-8)+'px';
   menu.style.left=Math.max(8,Math.min(rect.right-280,innerWidth-288))+'px';
  });
  bar.append(menu);
 }
 window.MoshPublishingCalendar?.mountSidebar(menu);
}

async function lifecycle(p,action){const archive=action==='archive';if(!await MoshConfirm09(archive?'أرشفة '+p.name+' وإيقاف حسابه؟ سيبقى تاريخ المهام والدوام والمستندات محفوظاً.':'استعادة '+p.name+' إلى دليل الموظفين بحالة غير نشط؟ تفعيل الملف والحساب يتم بصورة مستقلة.',archive?'Archive '+p.name+' and suspend their account? Their task history, attendance, and documents will stay available.':'Restore '+p.name+' to the employee directory as inactive? Profile and account activation are separate.'))return;try{await MoshApi.flush();const result=await MoshApi.request('/hr/employee-lifecycle',{method:'POST',body:{employeeId:String(p.id),action,_version:p._version,requestId:uid()}});MoshApi.acceptServerChanges(result.changes,MoshApi.user.id);if(archive&&MoshApi.auth?.users)MoshApi.auth.users.forEach(u=>{if(String(u.employeeId)===String(p.id))u.active=false;});hrStaffFormOpen=false;hrStaffEditingId='';if(window.MoshHR13)MoshHR13.go('employees');else window.renderStaffWorkflowConfig?.();toast(archive?'تمت الأرشفة وحُفظ التاريخ.':'تمت الاستعادة بحالة غير نشط.');return true;}catch(e){toast(e.message);return false;}}
window.deleteStaffProfile=id=>{const p=state.staffProfiles.find(x=>String(x.id)===String(id));return p?lifecycle(p,'archive'):false;};
window.MoshEmployees09={archive:window.deleteStaffProfile};
async function archived(){try{const items=await MoshApi.request('/hr/archived-employees');const esc=window.MoshUI19.esc;const d=MoshUI19.dialog('ui09Archived',(window.MoshLanguage?window.MoshLanguage.uiCaption('الموظفون المؤرشفون',"Archived Employees"):('الموظفون المؤرشفون')),`<p><span data-mosh-language-label="History is retained. Restoring a record does not automatically reactivate its account."><span data-mosh-arabic-source>التاريخ محفوظ. الاستعادة لا تعيد تفعيل الحساب تلقائياً.</span></span></p><div class="ui09-archive-list">${items.map((p,i)=>`<article><b>${esc(p.name)}</b><span>${window.MoshHR13?.departmentLabel(p.department||'')??esc(p.department||'')}</span><button class="btn" data-history="${i}"><span data-mosh-language-label="View History"><span data-mosh-arabic-source>عرض التاريخ</span></span></button>${auth().canModule('hr','delete')?`<button class="btn" data-restore="${i}"><span data-mosh-language-label="Restore"><span data-mosh-arabic-source>استعادة</span></span></button>`:''}</article>`).join('')||'<p><span data-mosh-language-label="No archived employees."><span data-mosh-arabic-source>لا يوجد موظفون مؤرشفون.</span></span></p>'}</div>`);window.MoshLanguage?.setText(d.querySelector('.r19-dialog-head h2'), 'الموظفون المؤرشفون');all('[data-history]',d).forEach(b=>b.onclick=()=>MoshR29.openHR(String(items[Number(b.dataset.history)].id)));all('[data-restore]',d).forEach(b=>b.onclick=async()=>{b.disabled=true;if(await lifecycle(items[Number(b.dataset.restore)],'restore')){MoshUI19.close('ui09Archived');await archived();}else b.disabled=false;});}catch(e){toast(e.message);}}
function attendanceControls(){const exempt=$('#staffZktecoExempt');if(!exempt||$('#staffAttendanceMode'))return;const p=typeof hrStaffEditingId!=='undefined'?state.staffProfiles.find(x=>String(x.id)===String(hrStaffEditingId)):null;const box=make('div','field-grid');box.innerHTML='<div class="field"><label for="staffAttendanceMode"><span data-mosh-language-label="Work Schedule"><span data-mosh-arabic-source>نظام الدوام</span></span></label><select id="staffAttendanceMode"><option value="fingerprint" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Office Fingerprint Clock&quot;]}">بصمة مكتبية</option><option value="field" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Field Clock-in&quot;]}">بصمة ميدانية</option></select></div><div class="field"><label for="staffWorkdayHours"><span data-mosh-language-label="Hours per Workday"><span data-mosh-arabic-source>ساعات يوم العمل</span></span></label><input id="staffWorkdayHours" type="number" min="0.1" max="24" step="0.5"></div>';exempt.closest('.field-grid').after(box);const mode=$('#staffAttendanceMode'),hours=$('#staffWorkdayHours');mode.value=staffProfilePunchMode(p);hours.value=p?.workdayHours||8;
 const exemptionField=exempt.closest('.field');
 if(exemptionField)exemptionField.hidden=true;
 mode.onchange=()=>{
  if(mode.value)exempt.value='0';
  syncStaffEnrollmentNumber();
 };
 const number=$('#staffEmployeeNo');
 if(number&&!number.readOnly){
  number.addEventListener('input',syncStaffEnrollmentNumber);
  number.addEventListener('change',()=>{
   const normalized=normalizeStaffNumber(number.value);
   if(normalized)number.value=normalized;
   syncStaffEnrollmentNumber();
  });
 }
 mode.onchange();}
function archiveControls(){for(const b of all('[onclick*="deleteStaffProfile("]')){if(b.dataset.ui09Archive)continue;b.dataset.ui09Archive='1';window.MoshLanguage ? window.MoshLanguage.setText(b,'أرشفة') : (b.textContent='أرشفة');b.title='أرشفة الموظف مع حفظ تاريخه';}for(const b of all('[data-m14="employee-remove"]')){window.MoshLanguage ? window.MoshLanguage.setText(b,'أرشفة') : (b.textContent='أرشفة');b.disabled=!auth()?.canModule('hr','delete');}const host=$('#h13EmployeesBody')||$('#staffWorkflowConfig');if(host&&auth()?.canModule('hr','details')&&!$('#ui09ArchivedButton',host)){const b=make('button','btn r35-ui-navigation','الموظفون المؤرشفون');b.id='ui09ArchivedButton';window.MoshLanguage?.setText(b,'الموظفون المؤرشفون');b.type='button';b.onclick=archived;host.prepend(b);}}
const oldSave=window.saveStaffProfile;if(typeof oldSave==='function')window.saveStaffProfile=async function(...args){syncStaffEnrollmentNumber();const status=$('#staffEmploymentStatus')?.value;const rules=[['staffName','اسم الموظف مطلوب.']];if(status!=='draft')rules.push(['staffDepartment','اختر القسم.']);if(status==='active')rules.push(['staffJobTitle','أدخل المسمى الوظيفي.'],['staffHireDate','حدد تاريخ التعيين.']);const errors=rules.filter(([id])=>document.getElementById(id)&&!document.getElementById(id).value.trim()).map(([id,m])=>[document.getElementById(id),m]);const employeeNo=$('#staffEmployeeNo');
 if(employeeNo&&!employeeNo.readOnly&&employeeNo.value.trim()&&!normalizeStaffNumber(employeeNo.value))errors.push([employeeNo,'أدخل رقم موظف صحيحاً من 1 إلى 12 خانة.']);
 if(status==='active'){const mode=$('#staffAttendanceMode')?.value,number=$('#staffZktecoEnrollmentNumber'),hours=$('#staffWorkdayHours');if(mode==='fingerprint'&&!number?.value.trim()&&!number?.hasAttribute('data-employee-enrollment'))errors.push([number,'أدخل رقم التسجيل في جهاز البصمة.']);if(mode&&hours&&(!(Number(hours.value)>0)||Number(hours.value)>24))errors.push([hours,'أدخل عدد ساعات أكبر من صفر وحتى 24.']);}if(!report(errors))return false;return oldSave.apply(this,args);};

const oldStandaloneSave=window.saveStandaloneTask;
if(typeof oldStandaloneSave==='function')window.saveStandaloneTask=function(...args){const errors=[],title=$('#standaloneTaskTitle'),customer=$('#standaloneTaskCustomer'),person=$('#standaloneTaskAssignee'),mode=$('#standaloneTaskAssignmentMode')?.value;
 if(!title?.value.trim())errors.push([title,'اكتب اسم المهمة.']);
 if(!window.MoshCustomerPackageTasks?.draft&&!customer?.value.trim())errors.push([customer,customer?.disabled?'حدّد العميل في أمر المبيعات أولاً.':'اختر العميل.']);
 if(mode==='direct'&&canChooseTaskAssignees()&&person?.value.trim()){const p=getStaffProfileByName(person.value);if(!p?.id)errors.push([person,'اختر موظفاً مسجلاً في الموارد البشرية.']);else if(!isStaffAssignable(p))errors.push([person,'اختر موظفاً نشطاً.']);}
 if(errors.length)selectTaskCreatePanel('details');
 if(!report(errors))return false;return oldStandaloneSave.apply(this,args);};
function departmentHome(){
 const view=$('.view.active'),app=view?.id.replace(/App$/,'');
 if(!app)return;
 if(!['admin','it','hr','accounting'].includes(app))return;
 const existing=view.querySelector('[data-embedded-dashboard]');
 const visible=selector=>all(selector,view).find(el=>el.getClientRects().length);
 let home=null;
 if(app==='admin')home=visible('#r24Page:has(button[data-r24="employee-status"])');
 if(app==='hr'&&window.MoshHR13?.navigation()?.key==='home:')home=visible('#hrProContent:has(.h13-page-head)');
 if(app==='it')home=visible('#it31Body > .it31:has(> .it31-kpis)');
 if(app==='accounting'&&visible('#f21Rail [data-value="home"].active, #m15Tabs_accounting [data-mode="distribution"].active'))home=visible('#f21Page');
 if(!home||!auth().canModule(app,'dashboard')||!window.MoshDepartmentDashboard){
  existing?.remove();return;
 }
 if(existing?.parentElement===home)return;
 const host=make('div','department-home');
 host.dataset.embeddedDashboard=app;
 home.prepend(host);
 window.MoshDepartmentDashboard.renderEmbedded(app);
}
// Keep the read-only list of live clocks separate from editable task records.
// Only the open department polls. Discard replies after a switch of account or manager.
let activity=null;
function clearActivity(){
 if(!activity)return;
 clearTimeout(activity?.timer);
 activity?.controller?.abort();
 activity.rows=[];
 activity.failed=false;
 all('[data-department-work] [data-work-kind="working"]').forEach(el=>el.remove());
 activity=null;
}
function refreshActivity(){
 if(!activity)return;
 activity.dirty=true;
 schedule();
}
async function readActivity(current){
 clearTimeout(current.timer);
 current.dirty=false;
 current.controller=new AbortController();
 try{
  const result=await window.MoshApi.request('/task-views/department-activity?'+new URLSearchParams({department:current.department}),
   {cache:'no-store',timeoutMs:12000,signal:current.controller.signal});
  if(current!==activity||current.dirty)return;
  if(result?.department!==current.department||!Array.isArray(result.rows))throw new Error('Invalid department activity');
  current.rows=result.rows;
  current.failed=false;
 }catch(error){
  if(current!==activity||current.dirty)return;
  current.rows=[];
  current.failed=![401,403].includes(error.status);
 }finally{
  if(current===activity){
   current.controller=null;
   current.timer=setTimeout(refreshActivity,30000);
   schedule();
  }
 }
}
function departmentActivity(department){
 const user=window.MoshApi.user,owner=JSON.stringify([user.id,user.employeeId,department]);
 if(activity?.owner!==owner){
  clearActivity();
  activity={owner,department,rows:[],dirty:true};
 }
 if(activity.dirty&&!activity.controller&&!document.hidden)void readActivity(activity);
 return activity;
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshActivity();});
for(const event of ['mosh:refreshed','mosh:tasks-refreshed','mosh:task-committed','mosh:saved'])
 document.addEventListener(event,refreshActivity);
for(const event of ['mosh:logout-complete','mosh:session-expired','mosh:login-complete','mosh:work-manager-changed'])
 document.addEventListener(event,clearActivity);

function drawActivity(panel,live,local){
 const rows=live.rows.map(r=>({
  ...r,minutes:Number.isFinite(r.elapsedMs)?Math.floor(r.elapsedMs/60000):null,
  open:['task','shared'].includes(r.kind)&&!!r.taskId&&local.has(String(r.taskId))
 }));
 const signature=JSON.stringify([live.failed,rows],(k,v)=>k==='elapsedMs'?undefined:v);
 if(panel.activitySignature===signature)return;
 panel.activitySignature=signature;
 const prior=$('[data-work-kind="working"]',panel);
 if(!rows.length&&!live.failed){prior?.remove();return;}
 const box=prior||make('div');
 box.dataset.workKind='working';
 const label=(ar,en)=>window.MoshLanguage?.markup(ar,en)??esc(ar);
 const count=new Set(rows.map(r=>r.employeeId)).size;
 const offset=$('.dw-running',box)?.scrollTop||0;
 const heading='<strong>'+label('قيد التنفيذ','In progress')+'</strong>';
 if(live.failed){
  box.innerHTML='<div class="dw-heading">'+heading+'<span role="status">'+label('تعذّر تحديث القائمة','Could not refresh activity')+
   '</span><button class="btn" type="button" data-retry-activity>'+label('إعادة المحاولة','Retry')+'</button></div>';
  $('[data-retry-activity]',box).onclick=refreshActivity;
 }else{
  box.innerHTML='<div class="dw-heading">'+heading+'<span>'+label('عدد الموظفين','Employees')+' ('+count+')</span></div>'+
   '<div class="dw-running">'+rows.map(r=>{
    const badge=r.kind==='direct'?label('مهمة جانبية','Side task'):r.kind==='shared'?label('مهمة مشتركة','Shared task'):'';
    const name='<b data-mosh-record>'+esc(r.employeeName)+'</b>';
    const time=r.minutes===null?'':label('وقت التنفيذ','Time worked')+' <bdi dir="ltr">'+Math.floor(r.minutes/60)+':'+String(r.minutes%60).padStart(2,'0')+'</bdi>';
    const meta=[name,badge&&'<span class="dw-kind">'+badge+'</span>',esc(r.customer),esc(r.dueDate),time].filter(Boolean);
    const title=window.MoshTaskUI?.titleHtml?.(r)??esc(r.title);
    const details=r.open?'<button type="button" class="btn" data-work-open>'+label('التفاصيل','Details')+'</button>':'';
    return '<div class="dw-row" data-worker-id="'+esc(r.employeeId)+'" data-activity-kind="'+esc(r.kind)+'"'+
     (r.open?' data-work-id="'+esc(r.taskId)+'"':'')+'><div class="dw-name">'+title+'<small>'+meta.join(' · ')+'</small></div>'+details+'</div>';
   }).join('')+'</div>';
  $('.dw-running',box).scrollTop=offset;
 }
 if(!prior)panel.append(box);
}

// Actionable work belongs to the department, independently of report filters.
function departmentWork(){
 const view=$('.view.active'),key=view?.id.replace(/App$/,'');
 const existing=$('[data-department-work]',view||document);
 const config=key&&typeof getProductiveConfig==='function'&&getProductiveConfig(key);
 const can=action=>auth()?.canModule(key,action,'work');
 if(!config||!can('view')||!can('details')||(!can('assign')&&!can('approve'))||
    !(productiveTaskManager(key)||window.MoshApi?.user?.isRoot)){
  clearActivity();existing?.remove();return;
 }
 const visible=selector=>all(selector,view).find(el=>el.getClientRects().length);
 let anchor=visible('.db9')?.querySelector('.db9-heading');
 if(!anchor&&window.MoshApi.user.workPermissions?.[key]&&view.dataset.taskView!=='assign')
  anchor=visible('#m15Tabs_'+key);
 if(!anchor){clearActivity();existing?.remove();return;}
 if(!can('list'))clearActivity();
 const live=can('list')?departmentActivity(config.department):null;
 const approvals=window.MoshManagerApprovals28,assignable=can('assign'),reviewable=can('approve');
 const reviews=new Set(reviewable&&approvals?approvals.taskManagerItems(config.department):[]);
 const today=new Date(),date=[today.getFullYear(),String(today.getMonth()+1).padStart(2,'0'),String(today.getDate()).padStart(2,'0')].join('-');
 const queues={assign:[],review:[],late:[]};
 const local=new Set();
 for(const t of state.salesTasks||[]){
  if(t.department!==config.department||t.status!=='in_progress'||t.archivedAt||t.deletedAt||
     t.employeeState==='finished'||t.origin==='personal-task'||t.followUpWaiting)continue;
  local.add(String(t.id));
  if(assignable&&needsDepartmentDistribution(t,key))queues.assign.push(t);
  else if(reviews.has(t)||(reviewable&&t.followUp?.stage==='final'&&t.followUpActions?.includes('deliver')))queues.review.push(t);
  else if(t.dueDate&&t.dueDate<date)queues.late.push(t);
 }
 if(!live?.failed&&!live?.rows.length&&!Object.values(queues).some(rows=>rows.length)){existing?.remove();return;}
 const options=queues.assign.length?productiveAssigneeOptions(key):'';
 const panel=existing||make('section','department-work');
 const sig=JSON.stringify([key,window.MoshApi.user.employeeId,options,can('approve'),date,!!approvals, ...Object.values(queues).map(rows=>
  rows.map(t=>[t.id,t._version,t.title,t.customer,t.taskNo,t.assigneeId,t.assignee,t.dueDate,t.employeeState,t.followUpActions,t.socialFlow?.stage]))]);
 if(panel.workSignature===sig&&panel.workAnchor===anchor&&panel.workActivity===live){
  if(live)drawActivity(panel,live,local);
  return;
 }
 panel.workActivity=live;
 const selections=new Map(all('[data-work-id] select',panel).map(el=>[el.closest('[data-work-id]').dataset.workId,el.value]));
 panel.workSignature=sig;panel.workAnchor=anchor;panel.dataset.departmentWork=key;panel.dataset.managerTasks='';
 const labels={assign:'بحاجة توزيع',review:'بانتظار اعتمادك',late:'متأخرة'};
 const pages=panel.workPages||={};
 function row(t,kind){
  const assign=kind==='assign',review=kind==='review';
  let actions='';
  if(assign){
   actions=needsSocialDistribution(t)?window.MoshSocialSubtask.button(t,'btn primary'):
    '<select aria-label="اختر المنفذ">'+options+'</select><button type="button" class="btn primary" data-work-assign>توزيع</button>';
   if(!needsSocialDistribution(t))actions+=departmentAssignmentButtons(key,t);
   actions+=window.MoshTaskFollowUp?.buttons(t)||'';
  }
  if(review)actions=reviews.has(t)?approvals.taskReviewActions(key,t):window.MoshTaskFollowUp.buttons(t);
  if(!reviews.has(t))actions+='<button type="button" class="btn" data-work-open>التفاصيل</button>';
  const timing=t.employeeState==='working'&&window.MoshWorkdayModel50?.taskTiming(t,Date.now());
  const minutes=timing?.valid?Math.floor(timing.totalElapsedMs/60000):null;
  const meta=[t.customer,!assign&&t.assignee,t.dueDate,minutes!==null&&'وقت التنفيذ '+Math.floor(minutes/60)+':'+String(minutes%60).padStart(2,'0')].filter(Boolean);
  return '<div class="dw-row" data-work-id="'+esc(t.id)+'"><div class="dw-name">'+
    (window.MoshTaskUI?.titleHtml?.(t)??esc(t.title))+'<small>'+meta.map(v=>esc(v)).join(' · ')+'</small></div><div class="dw-actions">'+actions+'</div></div>';
 }
 function render(){
  panel.innerHTML=Object.entries(queues).map(([kind,rows])=>{
   if(!rows.length)return '';
   const page=pages[kind]=Math.min(pages[kind]||0,Math.floor((rows.length-1)/5));
   const nav=rows.length>5?'<button type="button" class="btn" data-step="-1" '+(!page?'disabled':'')+'>السابق</button>'+
    (page+1)+' / '+Math.ceil(rows.length/5)+'<button type="button" class="btn" data-step="1" '+((page+1)*5>=rows.length?'disabled':'')+'>التالي</button>':'';
   return '<div data-work-kind="'+kind+'"><div class="dw-heading"><strong>'+labels[kind]+' ('+rows.length+')</strong>'+nav+'</div>'+
    rows.slice(page*5,page*5+5).map(t=>row(t,kind)).join('')+'</div>';
  }).join('');
  panel.activitySignature=null;
  if(live)drawActivity(panel,live,local);
  for(const el of all('[data-work-id] select',panel)){
   const value=selections.get(el.closest('[data-work-id]').dataset.workId);
   if(value&&Array.from(el.options).some(o=>o.value===value))el.value=value;
  }
 }
 panel.onclick=async e=>{
  const button=e.target.closest('button[data-step],button[data-work-open],button[data-work-assign]');
  if(!button)return;
  if(button.dataset.step){pages[button.closest('[data-work-kind]').dataset.workKind]+=Number(button.dataset.step);render();return;}
  const item=button.closest('[data-work-id]');
  const t=state.salesTasks.find(task=>String(task.id)===item.dataset.workId&&task.department===config.department);
  if(!t||!can('details'))return;
  if(button.hasAttribute('data-work-open'))return openProductiveTaskDetails(key,t.id,'distribution');
  if(!can('assign')||!needsDepartmentDistribution(t,key))return;
  button.disabled=true;
  try{
   const saved=await saveDepartmentTaskAssignment(key,t,item.querySelector('select').value);
   if(saved&&panel.isConnected&&view.classList.contains('active')&&panel.closest('.db9')&&can('view')){
    window.MoshDepartmentDashboard.renderEmbedded(key);
   }
  }
  finally{button.disabled=false;schedule();}
 };
 render();
 anchor.after(panel);
}
let frame=0;function decorate(){frame=0;if(!auth()?.current()){clearActivity();all('[data-department-work]').forEach(p=>p.remove());return;}passwordEyes();closeIcons();header();sidebar();departmentHeaderActions();attendanceControls();archiveControls();departmentHome();departmentWork();rememberHrPage();hrBackControls();}function schedule(){if(!frame)frame=requestAnimationFrame(decorate);}
new MutationObserver(ms=>{if(ms.some(m=>[...m.addedNodes].some(n=>n.nodeType===1)))schedule();}).observe(document.body,{childList:true,subtree:true});
for(const ev of ['mosh:ui-ready','mosh:section-enter','mosh:refreshed','mosh:permissions-applied','mosh:approvals-refreshed','mosh:tasks-refreshed','mosh:task-committed','mosh:work-manager-changed','mosh:saved'])document.addEventListener(ev,schedule);
for(const ev of ['mosh:logout-complete','mosh:session-expired'])document.addEventListener(ev,()=>{trail=[];lastNavigation=null;hrDialogReturn=null;all('.ui09-password input').forEach(f=>f.type='password');});
schedule();
})();
