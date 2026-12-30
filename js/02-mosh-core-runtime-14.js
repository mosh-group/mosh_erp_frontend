const STORAGE='mosh_erp_sales_deep_v1';const ROLE_DEFINITIONS={app_programmer:{id:'app_programmer',name:'صانع التطبيق',permissions:{systemCustomization:true,manageUsers:true,managePermissions:true,viewAllTasks:true,editCoreTaskData:true,deleteTasks:true,viewArchive:true
}
},system_supervisor:{id:'system_supervisor',name:'مشرف السيستم',permissions:{viewAllTasks:true,monitorAllTasks:true,editCoreTaskData:false,deleteTasks:false,viewArchive:false
}
}
};const currentUser=Object.assign({id:"",username:"",name:"",company:"Mosh Group",roleId:""},MoshApi.user||{});function getCurrentRole(){return ROLE_DEFINITIONS[currentUser.roleId]||null;}
function hasPermission(permission){try{if(window.MoshAuth37?.can)return !!window.MoshAuth37.can(permission);}catch(e){}const role=getCurrentRole();return !!(role && role.permissions && role.permissions[permission]);}
function currentUserDisplayName(){return currentUser.name||currentUser.username||'مستخدم';}
function currentUserInitial(){const name=currentUserDisplayName().trim();return name ? name.charAt(0):'م';}
let state=JSON.parse(JSON.stringify(MoshApi.initialState));
if(!Array.isArray(state.salesTasks))state.salesTasks=[];if(!Array.isArray(state.supportRequests))state.supportRequests=[];if(!Array.isArray(state.staffProfiles))state.staffProfiles=[];
const _managerByDepartment={};(state.staffProfiles||[]).forEach(p=>{if(p && p.isManager && p.department && p.active!==false)_managerByDepartment[p.department]=String(p.name||'').trim();});(state.staffProfiles||[]).forEach(p=>{if(!p)return;if(typeof p.directManager!=='string'){const legacy=Array.isArray(p.approvalChain)&&p.approvalChain.length?String(p.approvalChain[0]||'').trim():'';p.directManager=p.isManager?'':(legacy||_managerByDepartment[p.department]||'');}
if('approvalChain' in p)delete p.approvalChain;});(state.staffProfiles||[]).forEach((p,index)=>{if(!p)return;const numericId=String(p.id||'').match(/(\d+)$/)?.[1]||String(index+1);if(!p.employeeNo)p.employeeNo='EMP-'+String(numericId).padStart(5,'0');if(typeof p.jobTitle!=='string')p.jobTitle='';if(typeof p.phone!=='string')p.phone='';if(typeof p.email!=='string')p.email='';if(typeof p.hireDate!=='string')p.hireDate='';if(typeof p.employmentType!=='string')p.employmentType='دوام كامل';if(typeof p.notes!=='string')p.notes='';if(typeof p.active!=='boolean')p.active=true;});(state.staffProfiles||[]).forEach(p=>{if(!p)return;if(!['draft','active','inactive','resigned'].includes(p.employmentStatus)){p.employmentStatus=p.active===false?'inactive':'active';}
p.active=p.active!==false&&p.employmentStatus==='active';if(typeof p.resignationDate!=='string')p.resignationDate='';if(typeof p.resignationReason!=='string')p.resignationReason='';if(!Array.isArray(p.statusHistory))p.statusHistory=[];if(!Array.isArray(p.resignationHistory))p.resignationHistory=[];if(!Array.isArray(p.documents))p.documents=[];if(!Array.isArray(p.leaveRecords))p.leaveRecords=[];if(!Array.isArray(p.attendanceRecords))p.attendanceRecords=[];if(!Array.isArray(p.delayRecords))p.delayRecords=[];if(!Array.isArray(p.disciplinaryRecords))p.disciplinaryRecords=[];if(!Array.isArray(p.rewardRecords))p.rewardRecords=[];if(!Array.isArray(p.evaluationRecords))p.evaluationRecords=[];if(!Array.isArray(p.payrollRecords))p.payrollRecords=[];});if(!state.departmentManagers || typeof state.departmentManagers!=='object' || Array.isArray(state.departmentManagers)){state.departmentManagers={};}
(state.staffProfiles||[]).forEach(p=>{if(!window.MoshApi&&p&&p.id&&p.department&&p.isManager&&p.active!==false&&!state.departmentManagers[p.department]){state.departmentManagers[p.department]=String(p.id);}
});(state.supportRequests||[]).forEach(r=>{if(!r)return;if(!['purchase','logistics'].includes(r.type))r.type='purchase';if(!r.destinationDepartment)r.destinationDepartment=r.type==='purchase'?'المشتريات':'اللوجستيات';if(!['new','in_progress','completed','cancelled'].includes(r.status))r.status='new';if(!Array.isArray(r.history))r.history=[];if(!Array.isArray(r.attachments))r.attachments=[];if(typeof r.assignedTo!=='string')r.assignedTo='';if(typeof r.responseNote!=='string')r.responseNote='';});(state.salesTasks||[]).forEach(t=>{if(!Array.isArray(t.workChat))t.workChat=[];if(!t.assignmentMode)t.assignmentMode=t.assignee?'direct':'manager';if(!t.employeeState){if(t.status==='completed'||t.status==='awaiting_invoice'||t.status==='invoiced')t.employeeState='finished';else t.employeeState='new';}
if(t.employeeState==='approved')t.employeeState='submitted';if(typeof t.reviewManager!=='string')t.reviewManager='';if(typeof t.returnedForRevision!=='boolean')t.returnedForRevision=false;if((!t.workTiming || typeof t.workTiming!=='object' || Array.isArray(t.workTiming))&&(!t.work_timing||typeof t.work_timing!=='object'||Array.isArray(t.work_timing))){t.workTiming={totalMs:0,activeStartedAt:0,activeWorker:'',receivedAt:0,finishedAt:0,sessions:[]};}
if(!Array.isArray(t.workTiming.sessions))t.workTiming.sessions=[];if(!Number.isFinite(Number(t.workTiming.totalMs)))t.workTiming.totalMs=0;if(t.workTiming.activeStartedAt===undefined)t.workTiming.activeStartedAt=0;if(typeof t.workTiming.activeWorker!=='string')t.workTiming.activeWorker='';if(t.workTiming.receivedAt===undefined)t.workTiming.receivedAt=0;if(t.workTiming.finishedAt===undefined)t.workTiming.finishedAt=0;if('approvalRoute' in t)delete t.approvalRoute;if('approvalIndex' in t)delete t.approvalIndex;if('reviewState' in t)delete t.reviewState;if('managerFinalPending' in t)delete t.managerFinalPending;});const SYSTEM_APPEARANCE_DEFAULTS={fontFamily:'arial',headingSize:26,bodySize:16,smallSize:14,headingColor:'#f5f1e8',textColor:'#f5f1e8',mutedColor:'#b8b1a6',bgColor:'#090909',sidebarColor:'#101012',panelColor:'#121315',panel2Color:'#17181b',fieldColor:'#0d0f12',borderColor:'#2f3339',accentColor:'#d7ad45',accentColor2:'#f2cf77'
};const SYSTEM_APPEARANCE_LIGHT={headingColor:'#26241f',textColor:'#2d2a25',mutedColor:'#746f66',bgColor:'#f4f2ed',sidebarColor:'#fbfaf7',panelColor:'#ffffff',panel2Color:'#f0ede6',fieldColor:'#fbfaf7',borderColor:'#d8d1c5'};
function moshAppearanceTheme(){return document.documentElement?.dataset?.moshTheme==='light'?'light':'dark';}
function effectiveAppearancePalette(s){return moshAppearanceTheme()==='light'?{...s,...SYSTEM_APPEARANCE_LIGHT,accentColor:s.accentColor||SYSTEM_APPEARANCE_DEFAULTS.accentColor,accentColor2:s.accentColor2||SYSTEM_APPEARANCE_DEFAULTS.accentColor2}:s;}
if(!state.systemSettings || typeof state.systemSettings!=='object'){state.systemSettings={appName:'MOSH ERP',companyName:'Mosh Group',...SYSTEM_APPEARANCE_DEFAULTS};}
if(!state.systemSettings.appName)state.systemSettings.appName='MOSH ERP';if(!state.systemSettings.companyName)state.systemSettings.companyName='Mosh Group';Object.entries(SYSTEM_APPEARANCE_DEFAULTS).forEach(([key,value])=>{if(state.systemSettings[key]===undefined || state.systemSettings[key]===null || state.systemSettings[key]==='')state.systemSettings[key]=value;});if(!Array.isArray(state.customers))state.customers=[];
let customersCatalog=state.customers;if(!Array.isArray(state.services)){state.services=[];}
let servicesCatalog=state.services;if(!Array.isArray(state.salespeople)){const existingNames=[...new Set((state.quotations||[]).map(q=>String(q.salesperson||'').trim()).filter(Boolean))];state.salespeople=existingNames.map((name,index)=>({id:'SP/'+String(index+1).padStart(5,'0'),name,phone:'',email:'',jobTitle:'مندوب مبيعات',salesTeam:'',active:true,notes:'',createdAt:'',createdBy:''
}));}
if(!Array.isArray(state.salesTeamsCfg)){const existingTeams=[...new Set((state.quotations||[]).map(q=>String(q.salesTeam||'').trim()).filter(Boolean))];state.salesTeamsCfg=existingTeams.map((name,index)=>({id:'TEAM/'+String(index+1).padStart(5,'0'),name,leader:'',members:[],active:true,notes:'',createdAt:'',createdBy:''
}));}
if(!Array.isArray(state.quoteTemplates)){const existingTemplates=[...new Set((state.quotations||[]).map(q=>String(q.template||'').trim()).filter(Boolean))];state.quoteTemplates=existingTemplates.map((name,index)=>({id:'QTPL/'+String(index+1).padStart(5,'0'),name,style:'official',validityDays:'',defaultNotes:'',isDefault:index===0,active:true,createdAt:'',createdBy:''
}));}
(state.quoteTemplates||[]).forEach((t,index)=>{if(!t.style)t.style='official';if(typeof t.isDefault!=='boolean')t.isDefault=index===0;});
if(!Array.isArray(state.serviceContracts))state.serviceContracts=[];let lastSavedStateRaw=JSON.stringify(state);function findCustomer(name){return MoshCustomerNames36.find(customersCatalog,name)||{name:name||'',contact:'',phone:'',whatsapp:'',email:'',billingAddress:'',paymentTerms:''
};}
function customerInfoMarkup(info){
  if(!info)return "";
  const fields = [
    ["اسم العميل:", "Customer name:", MoshCustomerNames36.display(info)],
    ["المسؤول:", "Contact:", info.contact],
    ["الهاتف:", "Phone:", info.phone],
    ["واتساب:", "WhatsApp:", info.whatsapp],
    ["البريد:", "Email:", info.email],
    ["عنوان الفوترة:", "Billing address:", info.billingAddress]
  ];
  return fields.map(([source,english,value])=>taskViewMarkup(source,english)+' <span data-mosh-record>'+esc(value||"").replace(/\n/g,"<br>")+'</span>').join("<br>");
}
function customerOptions(selected,rows=customersCatalog){return rows.map(c=>`<option value="${esc(c.name)}" ${c.name===selected?'selected':''}>${esc(MoshCustomerNames36.display(c))}</option>`).join('');}
function normalizeCustomerName(value){return String(value||'').trim().toLocaleLowerCase();}
function getCatalogCustomerByName(value){const key=normalizeCustomerName(value);if(!key)return null;return MoshCustomerNames36.find(customersCatalog,value);}
function taskCustomerChoices(){
  return customersCatalog.filter(c=>c?.id && c.name?.trim() && !c.deletedAt && c.active!==false);
}
function orderTaskCustomer(order){
  if(!order)return null;
  const linked=order.customerId
    ? customersCatalog.find(c=>String(c.id)===String(order.customerId))
    : getCatalogCustomerByName(order.customer);
  if(linked)return linked;
  // An existing order can be readable even if its customer is outside the current catalog.
  return order.customer?.trim()?{id:order.customerId||'',name:order.customer}:null;
}
function renderStandaloneCustomerChoices(select, sourceOrder){
  window.MoshValidation09?.clear?.(select);
  const linked=orderTaskCustomer(sourceOrder);
  select.disabled=Boolean(sourceOrder);
  if(linked){
    select.replaceChildren(new Option(MoshCustomerNames36.display(linked),linked.name,true,true));
    return;
  }
  const rows=taskCustomerChoices();
  const placeholder = new Option(rows.length?'اختر العميل':'لا يوجد عملاء متاحون لهذا الحساب', '', true, true);
  placeholder.disabled=true;
  window.MoshLanguage?.markUiOption(placeholder, rows.length?'Choose a customer':'No customers available for this account');
  select.replaceChildren(placeholder);
  if(!sourceOrder)select.insertAdjacentHTML('beforeend',customerOptions(undefined,rows));
}
function validateTaskCustomerInput(input,sourceOrder){
  if(!input)return null;
  const customer=sourceOrder?orderTaskCustomer(sourceOrder):MoshCustomerNames36.find(taskCustomerChoices(),input.value);
  if(customer)return customer;
  if(input.closest?.('[data-create-panel]')?.hidden)selectTaskCreatePanel('details');
  const message=sourceOrder?'حدّد العميل في أمر المبيعات أولاً.':input.value.trim()?'اختر عميلاً مسجلاً من القائمة، أو أضفه أولاً.':'اختر العميل.';
  window.MoshValidation09?.report([[input,message]]);
  return null;
}
function todayStr(){return new Date().toISOString().slice(0,10);}
function activityTimestamp(){const d=new Date();const p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;}
let currentQuoteId=null;let workingQuote=null;let unsavedNewQuoteId=null;let appUndoStack=[];let appIsDirty=false;function setDirtyState(isDirty=true){appIsDirty=!!isDirty;document.querySelectorAll('.save-btn').forEach(btn=>{btn.classList.toggle('dirty',appIsDirty);});}
function refreshSaveButtons(){document.querySelectorAll('.save-btn').forEach(btn=>{btn.classList.toggle('dirty',appIsDirty);});}
function initSidebarState() {
 const app = document.getElementById('appShell');
 const rail = document.getElementById('appSidebar');
 const pin = document.getElementById('sidebarPin');
 if (!app || !rail || !pin) return;

 // Only an explicit pin should persist. The previous layout saved its default on every load.
 const key = 'mosh.sidebarPinned';
 const mobile = window.matchMedia('(max-width: 600px)');
 let pinned = false, timer;
 try { pinned = localStorage.getItem(key) === '1'; } catch {}

 function render(peek = false) {
  // On phones the hamburger controls visibility and the drawer always has labels.
  const folded = !mobile.matches && !pinned && !peek;
  app.classList.toggle('sidebar-peek', !mobile.matches && !pinned && peek);
  app.classList.toggle('sidebar-collapsed', folded);
  app.classList.toggle('mv-sidebar-collapsed', folded);
  const search = rail.querySelector('.mp-sidebar-search input');
  if (folded && search?.value) {
   search.value = '';
   search.dispatchEvent(new Event('input'));
  }
  pin.setAttribute('aria-pressed', String(pinned));
  pin.setAttribute('aria-expanded', String(!folded));
  const ar = pinned ? 'إلغاء تثبيت القائمة' : 'تثبيت القائمة';
  const en = pinned ? 'Unpin sidebar' : 'Pin sidebar';
  for (const attr of ['aria-label', 'title']) {
   if (window.MoshLanguage) window.MoshLanguage.setAttribute(pin, attr, ar, en);
   else pin.setAttribute(attr, ar);
  }
 }
 function showRail() {
  clearTimeout(timer);
  if (!pinned && !mobile.matches) render(true);
 }
 function leaveRail() {
  clearTimeout(timer);
  if (!app.classList.contains('sidebar-peek')) return;
  // Allow the pointer to move between the rail and the fixed header pin.
  timer = setTimeout(() => {
   if (!rail.querySelector(':focus-visible')) render();
  }, 200);
 }
 pin.addEventListener('click', () => {
  clearTimeout(timer);
  pinned = !pinned;
  try { localStorage.setItem(key, pinned ? '1' : '0'); } catch {}
  render();
 });
 pin.addEventListener('pointerenter', () => clearTimeout(timer));
 pin.addEventListener('pointerleave', leaveRail);
 rail.addEventListener('pointerenter', event => {
  if (event.pointerType !== 'touch') showRail();
 });
 rail.addEventListener('pointerleave', leaveRail);
 rail.addEventListener('click', event => {
  if (event.target.closest('.mp-sidebar-search') && !mobile.matches) {
   showRail();
   rail.querySelector('.mp-sidebar-search input')?.focus({preventScroll: true});
   return;
  }
  if (!app.classList.contains('sidebar-peek') || !event.target.closest('.nav a, #c09Nav button')) return;
  clearTimeout(timer);
  render();
 }, true);
 rail.addEventListener('focusin', event => {
  if (event.target.matches(':focus-visible')) showRail();
 });
 rail.addEventListener('focusout', event => {
  if (!rail.contains(event.relatedTarget) && !rail.matches(':hover')) leaveRail();
 });
 // Handle the drawer before the application's document-level Escape shortcut.
 window.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector('dialog[open], .modal.show')) return;
  const drawer = mobile.matches && document.documentElement.classList.contains('mv-mobile-sidebar');
  if (!drawer && !app.classList.contains('sidebar-peek')) return;
  event.preventDefault();
  event.stopPropagation();
  if (drawer) {
   const menu = app.querySelector('.mv-mobile-nav');
   menu?.click();
   menu?.focus({preventScroll: true});
  } else {
   if (rail.contains(document.activeElement)) pin.focus({preventScroll: true});
   render();
  }
 }, true);
 mobile.addEventListener('change', () => {
  clearTimeout(timer);
  document.documentElement.classList.remove('mv-mobile-sidebar');
  app.querySelector('.mv-mobile-nav')?.setAttribute('aria-expanded', 'false');
  render();
 });
 render();
}
let currentSalesMode='quotes';let navHistory=[];function pushHistory(entry){navHistory.push(entry);document.getElementById('backBtn').style.display = 'inline-block';}
function goMainMenu(){document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));const dashboard = document.getElementById('dashboardApp');if(dashboard)dashboard.classList.add('active');document.querySelectorAll('.nav a').forEach(a=>a.classList.remove('active'));const navLinks = document.querySelectorAll('.nav a');if(navLinks.length)navLinks[0].classList.add('active');document.getElementById('crumb').innerHTML='<b><span data-mosh-language-label="Home"><span data-mosh-arabic-source>اللوحة الرئيسية</span></span></b>';}
function applyCurrentUserUI(){const role=getCurrentRole();const displayName=currentUserDisplayName();const company=state.systemSettings?.companyName || currentUser.company || 'Mosh Group';const userName=document.getElementById('dashboardUserName');const accountName=document.getElementById('dashboardAccountName');const companyName=document.getElementById('dashboardCompanyName');const accountCompany=document.getElementById('dashboardAccountCompany');const accountRole=document.getElementById('dashboardAccountRole');const dashboardPhoto=document.getElementById('dashboardPhoto');const settingsBtn=document.getElementById('systemSettingsBtn');const archiveNavLink=document.getElementById('archiveNavLink');const archiveDashboardCard=document.getElementById('archiveDashboardCard');if(userName)userName.textContent=displayName;if(accountName)accountName.textContent=displayName;if(companyName)companyName.textContent=company;if(accountCompany)accountCompany.textContent=company;if(accountRole)(window.MoshLanguage?window.MoshLanguage.writeUiText(accountRole,((role)?(role.name):(window.MoshLanguage.uiCaption('مستخدم',"Used"))),"textContent"):(accountRole.textContent=role?role.name:'مستخدم'));if(dashboardPhoto && !dashboardPhoto.querySelector('img'))dashboardPhoto.textContent=currentUserInitial();if(settingsBtn){settingsBtn.style.display=(hasPermission('systemCustomization')||hasPermission('appearanceSettings'))?'inline-flex':'none';}
if(archiveNavLink){archiveNavLink.style.display=hasPermission('viewArchive')?'flex':'none';}
if(archiveDashboardCard){archiveDashboardCard.style.display=hasPermission('viewArchive')?'block':'none';}
}
function renderAppLogo(appName){
 const logo=document.getElementById('appLogo');
 if(!logo)return;
 const parts=String(appName||'MOSH ERP').trim().split(/\s+/);
 if(parts.join(' ').toUpperCase()==='MOSH ERP'){
  // Keep the system name available to reports that read appLogo.textContent.
  if(!logo.querySelector('.mosh-group-brand'))logo.innerHTML='<b class="mosh-group-brand" role="img" aria-label="موش غروب · MOSH GROUP">MOSH ERP</b>';
 }else if(parts.length>1){
  const last=parts.pop();
  logo.innerHTML=`${esc(parts.join(' '))} <span>${esc(last)}</span>`;
 }else{logo.textContent=appName||'MOSH ERP';}
}
function normalizeSystemAppearance(source={}){const d=SYSTEM_APPEARANCE_DEFAULTS;const clamp=(v,min,max,fallback)=>{const n=Number(v);return Number.isFinite(n)?Math.max(min,Math.min(max,n)):fallback;};const validColor=(v,fallback)=>/^#[0-9a-fA-F]{6}$/.test(String(v||''))?String(v):fallback;const fontKeys=['arial','tahoma','system'];const fontFamily=fontKeys.includes(String(source.fontFamily||''))?String(source.fontFamily):d.fontFamily;return{fontFamily,headingSize:clamp(source.headingSize,20,38,d.headingSize),bodySize:clamp(source.bodySize,13,22,d.bodySize),smallSize:clamp(source.smallSize,11,18,d.smallSize),headingColor:validColor(source.headingColor,d.headingColor),textColor:validColor(source.textColor,d.textColor),mutedColor:validColor(source.mutedColor,d.mutedColor),bgColor:validColor(source.bgColor,d.bgColor),sidebarColor:validColor(source.sidebarColor,d.sidebarColor),panelColor:validColor(source.panelColor,d.panelColor),panel2Color:validColor(source.panel2Color,d.panel2Color),fieldColor:validColor(source.fieldColor,d.fieldColor),borderColor:validColor(source.borderColor,d.borderColor),accentColor:validColor(source.accentColor,d.accentColor),accentColor2:validColor(source.accentColor2,d.accentColor2)
};}
function applyAppearanceSettings(source={}){const normalized=normalizeSystemAppearance(source),s=effectiveAppearancePalette(normalized);const root=document.documentElement;const fontMap={arial:'Arial, Helvetica, sans-serif',tahoma:'Tahoma, Arial, Helvetica, sans-serif',system:'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif'
};root.style.colorScheme=moshAppearanceTheme()==='light'?'light':'dark';root.style.setProperty('--ui-font-family',fontMap[normalized.fontFamily]||fontMap.arial);root.style.setProperty('--ui-heading-size',normalized.headingSize+'px');root.style.setProperty('--ui-body-size',normalized.bodySize+'px');root.style.setProperty('--ui-small-size',normalized.smallSize+'px');root.style.setProperty('--ui-heading',s.headingColor);root.style.setProperty('--ui-text',s.textColor);root.style.setProperty('--ui-muted',s.mutedColor);root.style.setProperty('--ui-bg',s.bgColor);root.style.setProperty('--ui-sidebar',s.sidebarColor);root.style.setProperty('--ui-panel',s.panelColor);root.style.setProperty('--ui-panel2',s.panel2Color);root.style.setProperty('--ui-field',s.fieldColor);root.style.setProperty('--ui-border',s.borderColor);root.style.setProperty('--gold',s.accentColor,'important');root.style.setProperty('--gold2',s.accentColor2,'important');root.style.setProperty('--bg',s.bgColor,'important');root.style.setProperty('--sidebar',s.sidebarColor,'important');root.style.setProperty('--panel',s.panelColor,'important');root.style.setProperty('--panel2',s.panel2Color,'important');root.style.setProperty('--field',s.fieldColor,'important');root.style.setProperty('--line',s.borderColor,'important');root.style.setProperty('--text',s.textColor,'important');root.style.setProperty('--muted',s.mutedColor,'important');updateAppearancePreview(normalized);}
function applySystemSettings(){const s=state.systemSettings||{};applyAppearanceSettings(s);renderAppLogo(s.appName||'MOSH ERP');document.title=s.appName||'MOSH ERP';currentUser.company=s.companyName||currentUser.company||'Mosh Group';applyCurrentUserUI();}
function setSettingInputValue(id,value){const el=document.getElementById(id);if(el)el.value=value;}
function populateAppearanceForm(source={}){const s=normalizeSystemAppearance(source);setSettingInputValue('systemSettingFontFamily',s.fontFamily);setSettingInputValue('systemSettingHeadingSize',s.headingSize);setSettingInputValue('systemSettingBodySize',s.bodySize);setSettingInputValue('systemSettingSmallSize',s.smallSize);setSettingInputValue('systemSettingHeadingColor',s.headingColor);setSettingInputValue('systemSettingTextColor',s.textColor);setSettingInputValue('systemSettingMutedColor',s.mutedColor);setSettingInputValue('systemSettingBgColor',s.bgColor);setSettingInputValue('systemSettingSidebarColor',s.sidebarColor);setSettingInputValue('systemSettingPanelColor',s.panelColor);setSettingInputValue('systemSettingPanel2Color',s.panel2Color);setSettingInputValue('systemSettingFieldColor',s.fieldColor);setSettingInputValue('systemSettingBorderColor',s.borderColor);setSettingInputValue('systemSettingAccentColor',s.accentColor);setSettingInputValue('systemSettingAccentColor2',s.accentColor2);updateAppearanceSizeOutputs(s);updateAppearancePreview(s);}
function readAppearanceForm(){const val=id=>document.getElementById(id)?.value;return normalizeSystemAppearance({fontFamily:val('systemSettingFontFamily'),headingSize:val('systemSettingHeadingSize'),bodySize:val('systemSettingBodySize'),smallSize:val('systemSettingSmallSize'),headingColor:val('systemSettingHeadingColor'),textColor:val('systemSettingTextColor'),mutedColor:val('systemSettingMutedColor'),bgColor:val('systemSettingBgColor'),sidebarColor:val('systemSettingSidebarColor'),panelColor:val('systemSettingPanelColor'),panel2Color:val('systemSettingPanel2Color'),fieldColor:val('systemSettingFieldColor'),borderColor:val('systemSettingBorderColor'),accentColor:val('systemSettingAccentColor'),accentColor2:val('systemSettingAccentColor2')
});}
function updateAppearanceSizeOutputs(s=readAppearanceForm()){const pairs=[['systemSettingHeadingSizeValue',s.headingSize],['systemSettingBodySizeValue',s.bodySize],['systemSettingSmallSizeValue',s.smallSize]
];pairs.forEach(([id,v])=>{const el=document.getElementById(id);if(el)el.textContent=v+'px';});}
function updateAppearancePreview(s=readAppearanceForm()){const preview=document.getElementById('systemAppearancePreview');if(!preview)return;const p=effectiveAppearancePalette(s);const previewFontMap={arial:'Arial, Helvetica, sans-serif',tahoma:'Tahoma, Arial, Helvetica, sans-serif',system:'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif'
};preview.style.setProperty('--preview-font-family',previewFontMap[s.fontFamily]||previewFontMap.arial);preview.style.setProperty('--preview-heading-size',s.headingSize+'px');preview.style.setProperty('--preview-body-size',s.bodySize+'px');preview.style.setProperty('--preview-small-size',s.smallSize+'px');preview.style.setProperty('--preview-heading',p.headingColor);preview.style.setProperty('--preview-text',p.textColor);preview.style.setProperty('--preview-muted',p.mutedColor);preview.style.setProperty('--preview-bg',p.panelColor);preview.style.setProperty('--preview-border',p.borderColor);preview.style.setProperty('--preview-accent',p.accentColor);}
function previewSystemSettingsFromForm(){const s=readAppearanceForm();updateAppearanceSizeOutputs(s);applyAppearanceSettings(s);}
function bindSystemAppearanceControls(){const modal=document.getElementById('systemSettingsModal');if(!modal || modal.dataset.appearanceBound==='1')return;modal.dataset.appearanceBound='1';const ids=['systemSettingFontFamily','systemSettingHeadingSize','systemSettingBodySize','systemSettingSmallSize','systemSettingHeadingColor','systemSettingTextColor','systemSettingMutedColor','systemSettingBgColor','systemSettingSidebarColor','systemSettingPanelColor','systemSettingPanel2Color','systemSettingFieldColor','systemSettingBorderColor','systemSettingAccentColor','systemSettingAccentColor2'
];ids.forEach(id=>{const el=document.getElementById(id);if(!el)return;el.addEventListener('input',previewSystemSettingsFromForm);el.addEventListener('change',previewSystemSettingsFromForm);});}
function openSystemSettings(){const full=hasPermission('systemCustomization'),appearance=full||hasPermission('appearanceSettings'),accounts=hasPermission('manageUsers')||hasPermission('managePermissions');if(!appearance&&!accounts)return;const s=state.systemSettings||{},modal=document.getElementById('systemSettingsModal');document.getElementById('systemSettingAppName').value=s.appName||'MOSH ERP';document.getElementById('systemSettingCompanyName').value=s.companyName||currentUser.company||'Mosh Group';populateAppearanceForm(s);bindSystemAppearanceControls();const role=getCurrentRole(),account=document.getElementById('settingsCurrentAccount');if(account){const roleName=role?.name||'مستخدم';account.innerHTML=esc(currentUserDisplayName())+' — '+(roleName==='مستخدم'||role?.id==='app_programmer'?taskViewMarkup(roleName):esc(roleName));}if(modal){modal.dataset.settingsMode=full?'full':appearance?'appearance':'accounts';const identity=document.getElementById('systemSettingAppName')?.closest('.settings-section'),font=document.getElementById('systemSettingFontFamily')?.closest('.settings-section'),textColors=document.getElementById('systemSettingHeadingColor')?.closest('.settings-section'),uiColors=document.getElementById('systemSettingBgColor')?.closest('.settings-section'),hr=modal.querySelector('.hr-policy-settings-section'),ui=modal.querySelector('#v25UiSettings'),auth=modal.querySelector('#auth37SettingsPanel'),preview=document.getElementById('systemAppearancePreview'),actions=modal.querySelector('.settings-actions');if(identity)identity.hidden=!full;if(font)font.hidden=!appearance;if(textColors)textColors.hidden=!appearance;if(uiColors)uiColors.hidden=!appearance;if(hr)hr.hidden=!full;if(ui)ui.hidden=!appearance;if(auth)auth.hidden=!accounts;if(preview)preview.hidden=!appearance;if(actions)actions.hidden=!appearance;const title=modal.querySelector('.system-settings-head h3'),sub=modal.querySelector('.system-settings-head .muted');if(title)(window.MoshLanguage?window.MoshLanguage.writeUiText(title,((full)?(window.MoshLanguage.uiCaption('إعدادات النظام',"System Settings")):(((appearance)?(window.MoshLanguage.uiCaption('ضبط المظهر والقراءة',"Adjust appearance and readability")):(window.MoshLanguage.uiCaption('الحسابات والصلاحيات',"Accounts and powers"))))),"textContent"):(title.textContent=full?'إعدادات النظام':appearance?'ضبط المظهر والقراءة':'الحسابات والصلاحيات'));if(sub)(window.MoshLanguage?window.MoshLanguage.writeUiText(sub,((full)?(window.MoshLanguage.uiCaption('إعدادات النظام والمظهر بحسب صلاحيات الحساب',"System and appearance settings for your account permissions")):(((appearance)?(window.MoshLanguage.uiCaption('الخط، أحجام الكتابة، الألوان وراحة الواجهة فقط — لا توجد صلاحية لإدارة الحسابات.',"You can change fonts, text sizes, colors, and display preferences. Account management is unavailable.")):(window.MoshLanguage.uiCaption('إدارة الحسابات والصلاحيات فقط — إعدادات المظهر والنظام غير متاحة لهذا الحساب.',"You can manage accounts and permissions. System and appearance settings are unavailable."))))),"textContent"):(sub.textContent=full?'إعدادات النظام والمظهر بحسب صلاحيات الحساب':appearance?'الخط، أحجام الكتابة، الألوان وراحة الواجهة فقط — لا توجد صلاحية لإدارة الحسابات.':'إدارة الحسابات والصلاحيات فقط — إعدادات المظهر والنظام غير متاحة لهذا الحساب.'));modal.classList.add('show');}}
function closeSystemSettings(keepPreview=false){const modal=document.getElementById('systemSettingsModal');if(modal)modal.classList.remove('show');if(!keepPreview)applySystemSettings();}
function resetSystemTypographyDefaults(){setSettingInputValue('systemSettingFontFamily',SYSTEM_APPEARANCE_DEFAULTS.fontFamily);setSettingInputValue('systemSettingHeadingSize',SYSTEM_APPEARANCE_DEFAULTS.headingSize);setSettingInputValue('systemSettingBodySize',SYSTEM_APPEARANCE_DEFAULTS.bodySize);setSettingInputValue('systemSettingSmallSize',SYSTEM_APPEARANCE_DEFAULTS.smallSize);previewSystemSettingsFromForm();}
function resetSystemAppearanceDefaults(){populateAppearanceForm(SYSTEM_APPEARANCE_DEFAULTS);previewSystemSettingsFromForm();}
function saveSystemSettings(){const full=hasPermission('systemCustomization'),appearanceAllowed=full||hasPermission('appearanceSettings');if(!appearanceAllowed)return;const appearance=readAppearanceForm();pushAppUndo();if(full){const appName=document.getElementById('systemSettingAppName').value.trim(),companyName=document.getElementById('systemSettingCompanyName').value.trim();if(!appName){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('اكتب اسم النظام.'))??(window.MoshLanguage.uiCaption('اكتب اسم النظام.',"Write the name of the system.")))):(window.MoshLanguage?.english('اكتب اسم النظام.') ?? 'اكتب اسم النظام.'))));return;}if(!companyName){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('اكتب اسم الشركة.'))??(window.MoshLanguage.uiCaption('اكتب اسم الشركة.',"Write the name of the company.")))):(window.MoshLanguage?.english('اكتب اسم الشركة.') ?? 'اكتب اسم الشركة.'))));return;}state.systemSettings={...(state.systemSettings||{}),appName,companyName,...appearance};}else state.systemSettings={...(state.systemSettings||{}),...appearance};save();applySystemSettings();closeSystemSettings(true);}
const ARCHIVE_DB_NAME='mosh_erp_archive_v1';const ARCHIVE_DB_VERSION=1;const ARCHIVE_STORE='entries';const ARCHIVE_AREA_LABELS={quotations:'عروض الأسعار',salesOrders:'أوامر المبيعات',invoices:'الفواتير',salesTasks:'المهمات',systemSettings:'إعدادات النظام',customers:'العملاء',services:'الخدمات',salespeople:'مندوبي المبيعات',salesTeamsCfg:'فرق المبيعات',quoteTemplates:'خيارات قوالب عرض السعر',serviceContracts:'عقود بيع خدمات موش غروب'
};function openArchiveDB(){throw new Error("الأرشيف محفوظ على الخادم.");}
function getArchiveAppLabel(){const active=document.querySelector('.view.active');const id=active?active.id:'dashboardApp';const labels={dashboardApp:'اللوحة الرئيسية',salesApp:'قسم المبيعات',tasksApp:'المهمات',designApp:'قسم التصميم',photoApp:'قسم التصوير',editingApp:'قسم المونتاج',marketingApp:'قسم التسويق',purchasesApp:'قسم المشتريات',promotionApp:'قسم الترويج',logisticsApp:'قسم اللوجستيات',accountingApp:'قسم المحاسبة',adminApp:'قسم الإدارة',hrApp:'قسم الموارد البشرية',instructionsApp:'تعليمات العمل بموش',platformApp:'منصة MOSH GROUP',archiveApp:'الأرشيف العام'
};return labels[id]||'النظام';}
function getChangedArchiveAreas(beforeState,afterState){const keys=new Set([...Object.keys(beforeState||{}),...Object.keys(afterState||{})
]);return[...keys].filter(key=>{try{return JSON.stringify(beforeState?.[key])!==JSON.stringify(afterState?.[key]);}catch(e){return true;}
});}
function getArchiveChangeType(beforeState,afterState,changedAreas){if(changedAreas.length!==1)return 'تعديل';const key=changedAreas[0];const beforeValue=beforeState?.[key];const afterValue=afterState?.[key];if(Array.isArray(beforeValue)&& Array.isArray(afterValue)){if(afterValue.length>beforeValue.length)return 'إنشاء';if(afterValue.length<beforeValue.length)return 'حذف';}
return 'تعديل';}
function archiveAreaText(areas){if(!areas || !areas.length)return 'بيانات النظام';return areas.map(k=>ARCHIVE_AREA_LABELS[k]||k).join('، ');}
const ARCHIVE_FIELD_LABELS={id:'المعرّف',number:'الرقم',taskNo:'رقم المهمة',title:'اسم المهمة',customer:'العميل',department:'القسم',assignee:'المسؤول',dueDate:'الموعد',description:'تفاصيل المهمة',notes:'ملاحظات',status:'الحالة',origin:'منشأ المهمة',createdBy:'أنشأها',updatedAt:'آخر تعديل',updatedBy:'عدّلها',createdAt:'تاريخ الإنشاء',salesOrderNo:'مرجع أمر المبيعات',salesOrderId:'أمر المبيعات',parentTaskNo:'رقم المهمة الأساسية',parentTaskTitle:'المهمة الأساسية',salesperson:'مسؤول المبيعات',salesTeam:'فريق المبيعات',company:'الشركة',expiration:'تاريخ الانتهاء',paymentTerms:'شروط الدفع',deliveryDate:'تاريخ التسليم',invoiceAddress:'عنوان الفاتورة',deliveryAddress:'عنوان التسليم',pricelist:'قائمة الأسعار',template:'القالب',customerReference:'مرجع العميل',sourceDocument:'المستند المصدر',type:'نوع العميل',legalName:'الاسم القانوني',industry:'مجال العمل',contact:'الشخص المسؤول',jobTitle:'المسمى الوظيفي',alternatePhone:'هاتف إضافي',whatsapp:'واتساب',email:'البريد الإلكتروني',website:'الموقع الإلكتروني',country:'الدولة',city:'المدينة',address:'العنوان',billingAddress:'عنوان الفوترة',deliveryAddress:'عنوان التسليم',taxNumber:'الرقم الضريبي',commercialRegister:'السجل التجاري',currency:'العملة',source:'مصدر العميل',preferredContact:'طريقة التواصل المفضلة',secondaryContacts:'أشخاص التواصل الإضافيين',active:'الحالة',serviceCode:'كود الخدمة',category:'تصنيف الخدمة',leader:'قائد الفريق',members:'أعضاء الفريق',validityDays:'مدة صلاحية العرض الافتراضية',defaultNotes:'ملاحظات وشروط افتراضية',salePrice:'سعر البيع',cost:'التكلفة',taxRate:'الضريبة',unit:'وحدة البيع',durationValue:'مدة التنفيذ',durationUnit:'وحدة المدة',responsibleDepartment:'القسم المسؤول',serviceDescription:'وصف الخدمة',appName:'اسم النظام',companyName:'اسم الشركة',accentColor:'اللون الرئيسي',accentColor2:'اللون الثانوي',lines:'بنود العرض',optional:'البنود الاختيارية',attachments:'المرفقات',history:'سجل النشاط',quoteBuilder:'تنسيق العرض'
};const ARCHIVE_STATUS_LABELS={draft:'مسودة',sent:'مرسل',order:'عرض سعر موافق',cancelled:'ملغي',canceled:'ملغي',in_progress:'قيد التنفيذ',completed:'مكتملة',awaiting_invoice:'بانتظار الفوترة',invoiced:'تمت الفوترة'
};function archiveFieldLabel(key){return ARCHIVE_FIELD_LABELS[key]||key;}
function archiveValue(value,key=''){if(value===null || value===undefined || value==='')return '—';if(key==='status'){return ARCHIVE_STATUS_LABELS[value]||String(value);}
if(typeof value==='boolean')return value?'نعم':'لا';if(Array.isArray(value)){if(key==='attachments')return value.length?`${value.length} مرفق`:'لا يوجد';if(key==='history')return value.length?`${value.length} حركة`:'لا يوجد';if(key==='lines')return value.length?`${value.length} بند`:'لا يوجد';if(key==='optional')return value.length?`${value.length} بند اختياري`:'لا يوجد';return value.length?`${value.length} عنصر`:'لا يوجد';}
if(typeof value==='object'){return 'تم تعديل التفاصيل';}
return String(value);}
function archiveRecordKey(record,index){if(!record || typeof record!=='object')return `idx:${index}`;if(record.id!==undefined && record.id!==null)return `id:${record.id}`;if(record.taskNo)return `task:${record.taskNo}`;if(record.number)return `number:${record.number}`;return `idx:${index}`;}
function archiveRecordTitle(record,areaKey){if(!record || typeof record!=='object')return ARCHIVE_AREA_LABELS[areaKey]||areaKey;if(areaKey==='salesTasks')return MoshTaskUI.title(record);
if(areaKey==='quotations'){const no=record.number||'';const title=record.title||'عرض سعر';return no ? `${no} — ${title}`:title;}
if(areaKey==='salesOrders'){const no=record.number||record.salesOrderNo||'';const customer=record.customer||'عرض سعر موافق';return no ? `${no} — ${customer}`:customer;}
if(areaKey==='invoices'){const no=record.number||'';const customer=record.customer||'فاتورة';return no ? `${no} — ${customer}`:customer;}
return record.title||record.name||record.number||ARCHIVE_AREA_LABELS[areaKey]||areaKey;}
function archiveImportantFields(record,areaKey){const fieldSets={salesTasks:['title','customer','department','assignee','dueDate','status','origin','salesOrderNo','createdBy','description','notes','attachments'],quotations:['number','title','customer','status','expiration','paymentTerms','salesperson','company','notes','lines','optional'],salesOrders:['number','customer','status','salesperson','company','deliveryDate','paymentTerms'],invoices:['number','customer','status','salesOrderNo','createdAt'],customers:['id','type','name','legalName','industry','contact','jobTitle','phone','alternatePhone','whatsapp','email','website','country','city','address','billingAddress','deliveryAddress','taxNumber','commercialRegister','paymentTerms','currency','salesperson','source','preferredContact','secondaryContacts','notes','active','createdAt','createdBy','updatedAt','updatedBy'],services:['id','serviceCode','name','category','active','serviceDescription','createdAt','createdBy','updatedAt','updatedBy'],salespeople:['id','name','jobTitle','phone','email','salesTeam','active','notes','createdAt','createdBy'],salesTeamsCfg:['id','name','leader','members','active','notes','createdAt','createdBy'],quoteTemplates:['id','name','style','validityDays','defaultNotes','isDefault','active','createdAt','createdBy'],serviceContracts:['id','contractNumber','contractTitle','customer','status','startDate','endDate','autoRenew','renewalPeriod','noticeDays','currency','billingCycle','paymentDueDays','taxRate','lines','scopeText','moshObligations','clientObligations','confidentiality','intellectualProperty','termination','forceMajeure','disputes','additionalTerms','clientSignatory','clientSignatoryTitle','moshSignatory','moshSignatoryTitle','createdAt','createdBy','updatedAt','updatedBy'],systemSettings:['appName','companyName','accentColor','accentColor2']
};return fieldSets[areaKey]||Object.keys(record||{}).slice(0,14);}
function archiveFieldChanges(beforeRecord,afterRecord,areaKey,mode='modify'){const keys=new Set([...archiveImportantFields(beforeRecord||{},areaKey),...archiveImportantFields(afterRecord||{},areaKey)
]);const changes=[];keys.forEach(key=>{const beforeValue=beforeRecord?.[key];const afterValue=afterRecord?.[key];let changed=false;try{changed=JSON.stringify(beforeValue)!==JSON.stringify(afterValue);}catch(e){changed=beforeValue!==afterValue;}
if(mode==='modify' && !changed)return;const oldText=archiveValue(beforeValue,key);const newText=archiveValue(afterValue,key);if(mode==='create' && newText==='—')return;if(mode==='delete' && oldText==='—')return;changes.push({field:archiveFieldLabel(key),before:mode==='create'?'—':oldText,after:mode==='delete'?'—':newText
});});return changes;}
function buildArchiveHumanChanges(entry){const result=[];const beforeState=entry.beforeState||{};const afterState=entry.afterState||{};const areas=entry.changedAreas||getChangedArchiveAreas(beforeState,afterState);areas.forEach(areaKey=>{const beforeValue=beforeState?.[areaKey];const afterValue=afterState?.[areaKey];if(Array.isArray(beforeValue)&& Array.isArray(afterValue)){const beforeMap=new Map(beforeValue.map((r,i)=>[archiveRecordKey(r,i),r]));const afterMap=new Map(afterValue.map((r,i)=>[archiveRecordKey(r,i),r]));const keys=new Set([...beforeMap.keys(),...afterMap.keys()]);keys.forEach(key=>{const beforeRecord=beforeMap.get(key);const afterRecord=afterMap.get(key);if(!beforeRecord && afterRecord){result.push({area:ARCHIVE_AREA_LABELS[areaKey]||areaKey,action:'إنشاء',title:archiveRecordTitle(afterRecord,areaKey),rows:archiveFieldChanges(null,afterRecord,areaKey,'create')
});return;}
if(beforeRecord && !afterRecord){result.push({area:ARCHIVE_AREA_LABELS[areaKey]||areaKey,action:'حذف',title:archiveRecordTitle(beforeRecord,areaKey),rows:archiveFieldChanges(beforeRecord,null,areaKey,'delete')
});return;}
let changed=false;try{changed=JSON.stringify(beforeRecord)!==JSON.stringify(afterRecord);}catch(e){changed=true;}
if(changed){const rows=archiveFieldChanges(beforeRecord,afterRecord,areaKey,'modify');if(rows.length){result.push({area:ARCHIVE_AREA_LABELS[areaKey]||areaKey,action:'تعديل',title:archiveRecordTitle(afterRecord||beforeRecord,areaKey),rows
});}
}
});return;}
if(beforeValue && afterValue &&
typeof beforeValue==='object' &&
typeof afterValue==='object' &&
!Array.isArray(beforeValue)&&
!Array.isArray(afterValue)
){const rows=archiveFieldChanges(beforeValue,afterValue,areaKey,'modify');if(rows.length){result.push({area:ARCHIVE_AREA_LABELS[areaKey]||areaKey,action:'تعديل',title:ARCHIVE_AREA_LABELS[areaKey]||areaKey,rows
});}
return;}
result.push({area:ARCHIVE_AREA_LABELS[areaKey]||areaKey,action:'تعديل',title:ARCHIVE_AREA_LABELS[areaKey]||areaKey,rows:[{field:ARCHIVE_AREA_LABELS[areaKey]||areaKey,before:archiveValue(beforeValue,areaKey),after:archiveValue(afterValue,areaKey)
}]
});});return result;}
function archiveEntryHeadline(entry){const changes=buildArchiveHumanChanges(entry);if(!changes.length){return `${entry.changeType||'تعديل'} — ${entry.changedAreasText||archiveAreaText(entry.changedAreas)}`;}
if(changes.length===1){return `${changes[0].action} — ${changes[0].title}`;}
const actions=[...new Set(changes.map(c=>c.action))];const actionText=actions.length===1?actions[0]:'عدة تغييرات';return `${actionText} — ${changes.length} سجلات`;}
function renderArchiveHumanDetails(entry){const changes=buildArchiveHumanChanges(entry);if(!changes.length){return '<div class="panel"><div class="muted"><span data-mosh-language-label="There are no additional details about this change."><span data-mosh-arabic-source>لا توجد تفاصيل إضافية لهذا التعديل.</span></span></div></div>';}
return changes.map(change=>`
  <div class="archive-change-card">
   <div class="archive-change-head">
    <div>
     <div class="archive-change-title">${esc(change.title)}</div>
     <div class="muted" style="font-size:12px;margin-top:4px">${esc(change.area)}</div>
    </div>
    <span class="archive-change-badge">${esc(change.action)}</span>
   </div>

   ${change.rows.length?`
   <table class="archive-change-table">
    <thead>
     <tr>
      <th><span data-mosh-language-label="Field"><span data-mosh-arabic-source>الحقل</span></span></th>
      <th><span data-mosh-language-label="Before"><span data-mosh-arabic-source>قبل</span></span></th>
      <th><span data-mosh-language-label="After"><span data-mosh-arabic-source>بعد</span></span></th>
     </tr>
    </thead>
    <tbody>
     ${change.rows.map(row=>`
      <tr>
       <td>${esc(row.field)}</td>
       <td class="${row.before==='—'?'archive-empty-value':'archive-old-value'}">${esc(row.before)}</td>
       <td class="${row.after==='—'?'archive-empty-value':'archive-new-value'}">${esc(row.after)}</td>
      </tr>
     `).join('')}
    </tbody>
   </table>`:'<div class="archive-detail-note"><span data-mosh-language-label="The change was recorded. There are no additional fields to show."><span data-mosh-arabic-source>تم تسجيل التغيير، ولا توجد حقول إضافية لعرضها.</span></span></div>'}
  </div>
 `).join('');}
async function writeArchiveEntry(){ /* The API appends authoritative audit events. */ }
function archiveStateChange(){}
async function getArchiveEntryCount(){const r=await MoshApi.request("/audit-events?perPage=1",{envelope:true});return r.meta.total;}
async function getArchiveEntriesPage(offset=0,limit=50){const r=await MoshApi.request("/audit-events?page="+(Math.floor(offset/limit)+1)+"&perPage="+limit);return r.map(MoshApi.archiveEntry);}
function formatArchiveDate(value){if(!value)return '—';const d=new Date(value);if(Number.isNaN(d.getTime()))return value;const p=n=>String(n).padStart(2,'0');return `${p(d.getDate())}/${p(d.getMonth()+1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;}
async function renderArchive(){if(!hasPermission('viewArchive')){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('ليس لديك صلاحية لعرض الأرشيف العام.'))??(window.MoshLanguage.uiCaption('ليس لديك صلاحية لعرض الأرشيف العام.',"You do not have access to the general archive.")))):(window.MoshLanguage?.english('ليس لديك صلاحية لعرض الأرشيف العام.') ?? 'ليس لديك صلاحية لعرض الأرشيف العام.'))));return}
const rows=document.getElementById('archiveRows'),empty=document.getElementById('archiveEmpty');if(!rows||!empty)return;const key='archive',st=getAppListState(key);rows.innerHTML='<tr><td colspan="6" class="muted"><span data-mosh-language-label="Loading page…"><span data-mosh-arabic-source>جارٍ تحميل الصفحة...</span></span></td></tr>';empty.style.display='none';const total=await getArchiveEntryCount(),totalPages=Math.max(1,Math.ceil(total/st.pageSize));if(st.page>totalPages)st.page=totalPages;const offset=(st.page-1)*st.pageSize;const[entries,latestEntries]=await Promise.all([getArchiveEntriesPage(offset,st.pageSize),getArchiveEntriesPage(0,1)]);const result={items:entries,total,rawTotal:total,page:st.page,pageSize:st.pageSize,totalPages,start:offset,end:Math.min(offset+entries.length,total)};const count=document.getElementById('archiveTotalCount'),latest=document.getElementById('archiveLatestTime'),user=document.getElementById('archiveCurrentUser');if(count)count.textContent=total.toLocaleString('en-US');if(latest)latest.textContent=latestEntries.length?formatArchiveDate(latestEntries[0].timestamp):'—';if(user)user.textContent=currentUserDisplayName();if(!total){rows.innerHTML='';empty.style.display='block';const oldPager=document.getElementById('archivePagerHost');if(oldPager)oldPager.remove();return}
empty.style.display='none';rows.innerHTML=entries.map(entry=>`<tr><td>${esc(formatArchiveDate(entry.timestamp))}</td><td><b>${esc(entry.userName||entry.username||'—')}</b><div class="muted" style="font-size:11px">${esc(entry.roleName||'')}</div></td><td>${esc(entry.app||'النظام')}</td><td>${esc((buildArchiveHumanChanges(entry)[0]||{}).action||entry.changeType||'تعديل')}</td><td>${esc(archiveEntryHeadline(entry))}</td><td><button class="btn" onclick="openArchiveDetails('${esc(entry.id)}')"><span data-mosh-language-label="View"><span data-mosh-arabic-source>عرض</span></span></button></td></tr>`).join('');let pager=document.getElementById('archivePagerHost');if(!pager){pager=document.createElement('div');pager.id='archivePagerHost';rows.closest('.panel')?.appendChild(pager)}if(pager)pager.innerHTML=appListPagerHtml(key,result,{search:false});}
let archiveBillingFilter='all';function archivedTaskList(filter=archiveBillingFilter){const all=(state.salesTasks||[]).filter(t=>
!t.parentTaskId&&['archived_invoiced','archived_no_invoice'].includes(t.status)
).slice().sort((a,b)=>String(b.archivedAt||'').localeCompare(String(a.archivedAt||'')));if(filter==='invoiced')return all.filter(t=>t.status==='archived_invoiced');if(filter==='no_invoice')return all.filter(t=>t.status==='archived_no_invoice');return all;}
function archiveBillingStatusLabel(task){return task?.status==='archived_no_invoice'?'غير بحاجة للفوترة':'مفوترة';}
function setArchiveBillingFilter(value){archiveBillingFilter=['all','invoiced','no_invoice'].includes(value)?value:'all';resetAppListPage('archive_tasks');renderArchivedTasks();}
const archiveSections={
 tasks:['archiveTabTasks','archiveTaskListsContent'],
 cancelled:['r34CancelledTab','archiveCancelledContent'],
 direct:['archiveTabDirect','archiveDirectContent'],
 packages:['r34PackageArchive','archivePackagesContent'],
 audit:['archiveTabAudit','archiveAuditContent']
};
function leaveArchiveLists(){
 document.getElementById('archiveCancelledContent')?.replaceChildren();
 window.MoshCustomerPackages?.clearArchive?.();
 window.MoshDirectWorkArchive?.clear();
}
document.addEventListener('mosh:section-enter',event=>{
 if(event.detail?.app!=='archive'&&['cancelled','packages','direct'].includes(archiveTaskSection)){
  leaveArchiveLists();
  archiveTaskSection='tasks';
 }
});
function openArchiveSection(mode='tasks'){
 if(mode==='invoiced'||mode==='no_invoice'){archiveBillingFilter=mode;mode='tasks';}
 if(!Object.hasOwn(archiveSections,mode)||(mode==='packages'&&!window.MoshCustomerPackages?.available())||
    (mode==='direct'&&!window.MoshDirectWorkArchive?.available()))mode='tasks';
 if(archiveTaskSection!==mode)leaveArchiveLists();
 archiveTaskSection=mode;
 for(const [key,[button,content]] of Object.entries(archiveSections)){
  const active=key===mode,tab=document.getElementById(button),panel=document.getElementById(content);
  if(panel)panel.style.display=active?'block':'none';
  tab?.classList.toggle('active',active);
  tab?.setAttribute('aria-pressed',String(active));
 }
 const crumb=document.getElementById('crumb'),tab=document.getElementById(archiveSections[mode][0]);
 if(crumb&&tab){
  crumb.innerHTML='<b>'+taskViewMarkup('الأرشيف العام','Archive')+'</b> / ';
  crumb.append(...Array.from(tab.childNodes,n=>n.cloneNode(true)));
 }
 return refreshCurrentArchiveSection();
}
function refreshCurrentArchiveSection(){
 if(archiveTaskSection==='audit')return renderArchive();
 if(archiveTaskSection==='direct')return window.MoshDirectWorkArchive.open(document.getElementById('archiveDirectContent'));
 if(archiveTaskSection==='cancelled')return window.MoshGovernance34.refreshCancelled(document.getElementById('archiveCancelledContent'));
 if(archiveTaskSection==='packages'){
  if(!window.MoshCustomerPackages?.available())return openArchiveSection('tasks');
  return window.MoshCustomerPackages.openArchive(document.getElementById('archivePackagesContent'));
 }
 return renderArchivedTasks();
}
function archiveRestoreDepartmentOptions(task){const preferred=String(task?.closedFromDepartment||task?.department||'');const options=['المهمات',...salesTaskDepartments];return options.map(d=>
`<option value="${esc(d)}" ${String(d)===preferred?'selected':''}>${d==='المهمات'?'قسم المهمات':esc(departmentDisplayName(d)||d)}</option>`
).join('');}
function restoreArchivedTask(id,selectId){const task=(state.salesTasks||[]).find(t=>String(t.id)===String(id)&&!t.parentTaskId);if(!task||!['archived_invoiced','archived_no_invoice'].includes(task.status))return;const select=document.getElementById(selectId);const department=String(select?.value||'').trim();if(!department){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('اختر القسم الذي تريد استعادة المهمة إليه.'))??(window.MoshLanguage.uiCaption('اختر القسم الذي تريد استعادة المهمة إليه.',"Choose the department you want to get the job back to.")))):(window.MoshLanguage?.english('اختر القسم الذي تريد استعادة المهمة إليه.') ?? 'اختر القسم الذي تريد استعادة المهمة إليه.'))));return;}
pushAppUndo();const previousArchiveStatus=task.status;const previousArchiveLabel=previousArchiveStatus==='archived_invoiced'
?'المهام المنتهية المفوترة'
:'مهام غير بحاجة للفوترة';task.status='in_progress';task.employeeState='new';task.department=department;task.assignee='';task.assigneeId='';task.assignmentMode='manager';task.reviewManager='';task.returnedForRevision=false;task.restoredAt=activityTimestamp();task.restoredBy=currentUserDisplayName();task.restoredFromArchiveStatus=previousArchiveStatus;task.restoredToDepartment=department;task.archivedAt='';task.archivedBy='';task.archiveBillingType='';task.finalizedAccountingAt='';task.finalizedAccountingBy='';task.closedAt='';task.closedBy='';task.noInvoiceAt='';task.invoicedAt='';task.history=Array.isArray(task.history)?task.history:[];task.history.push({text:department==='المهمات'
?'تمت استعادة المهمة من الأرشيف وإعادتها إلى قسم «المهمات».'
:`تمت استعادة المهمة من الأرشيف وإرسالها إلى ${departmentDisplayName(department)||department} لإعادة العمل عليها.`,time:task.restoredAt,by:currentUserDisplayName()
});save();renderArchivedTasks();}
function renderArchivedTasks(){const box=document.getElementById('archiveTaskListsWorkspace');if(!box)return;const full=(state.salesTasks||[]).filter(t=>!t.parentTaskId&&['archived_invoiced','archived_no_invoice'].includes(t.status));const list=archivedTaskList();const result=filterAndPageAppList('archive_tasks',list,t=>[t.taskNo,t.number,t.title,t.customer,t.salesOrderNo,t.closedFromDepartment,t.archivedBy,t.archivedAt,archiveBillingStatusLabel(t)].join(' ')
);const invoicedCount=full.filter(t=>t.status==='archived_invoiced').length;const noInvoiceCount=full.filter(t=>t.status==='archived_no_invoice').length;box.innerHTML=`<div class="archive-finished-hero">
  <div><h2><span data-mosh-language-label="Task Archive"><span data-mosh-arabic-source>أرشيف المهمات</span></span></h2><p><span data-mosh-language-label="All closed tasks in one list, with billing status filters."><span data-mosh-arabic-source>كل المهام المغلقة في قائمة واحدة، مع فلترة حسب حالة الفوترة.</span></span></p></div>
  <div class="archive-finished-count"><b>${full.length}</b><span><span data-mosh-language-label="Task"><span data-mosh-arabic-source>مهمة</span></span></span></div>
 </div>

 <div class="archive-unified-filter">
  <div>
   <label><span data-mosh-language-label="Billing status"><span data-mosh-arabic-source>حالة الفوترة</span></span></label>
   <select onchange="setArchiveBillingFilter(this.value)">
    <option value="all"${window.MoshLanguage?.translatedAttributes("label","الكل ("+full.length+")",null)??""} ${archiveBillingFilter==='all'?'selected':''}>الكل (${full.length})</option>
    <option value="invoiced"${window.MoshLanguage?.translatedAttributes("label","مفوترة ("+invoicedCount+")",null)??""} ${archiveBillingFilter==='invoiced'?'selected':''}>مفوترة (${invoicedCount})</option>
    <option value="no_invoice"${window.MoshLanguage?.translatedAttributes("label","غير بحاجة للفوترة ("+noInvoiceCount+")",null)??""} ${archiveBillingFilter==='no_invoice'?'selected':''}>غير بحاجة للفوترة (${noInvoiceCount})</option>
   </select>
  </div>
 </div>

 <div class="panel">
  ${result.total?`<table class="list-table archive-finished-table">
   <thead><tr><th class="mt54-reference" hidden aria-hidden="true"><span data-mosh-language-label="Task No."><span data-mosh-arabic-source>رقم المهمة</span></span></th><th><span data-mosh-language-label="Task"><span data-mosh-arabic-source>المهمة</span></span></th><th><span data-mosh-language-label="Customer"><span data-mosh-arabic-source>العميل</span></span></th><th><span data-mosh-language-label="Sales Order Reference"><span data-mosh-arabic-source>مرجع أمر المبيعات</span></span></th><th><span data-mosh-language-label="Last Department"><span data-mosh-arabic-source>القسم الأخير</span></span></th><th><span data-mosh-language-label="Billing status"><span data-mosh-arabic-source>حالة الفوترة</span></span></th><th><span data-mosh-language-label="Closing date"><span data-mosh-arabic-source>تاريخ الإغلاق</span></span></th><th><span data-mosh-language-label="Closed by"><span data-mosh-arabic-source>أغلقها</span></span></th><th><span data-mosh-language-label="Restore task"><span data-mosh-arabic-source>استعادة المهمة</span></span></th></tr></thead>
   <tbody>${result.items.map(t=>`<tr class="data" onclick="openBillingTaskPreview(${MoshTaskUI.arg(t.id)})" title="اضغط لعرض المهمة">
    <td class="mt54-reference" hidden aria-hidden="true"><b>${esc(t.taskNo||t.number||'')}</b></td>
    <td class="mt54-task-name">${esc(t.title||'')}</td>
    <td class="mt54-client-name">${esc(t.customer||'—')}</td>
    <td>${esc(t.salesOrderNo||'—')}</td>
    <td>${esc(t.closedFromDepartment||t.department||'—')}</td>
    <td><span class="workflow-status ${t.status==='archived_invoiced'?'done':'review'}">${esc(archiveBillingStatusLabel(t))}</span></td>
    <td>${esc(t.archivedAt||'—')}</td>
    <td>${esc(t.archivedBy||'—')}</td>
    <td class="archive-restore-cell" onclick="event.stopPropagation()">
     <div class="archive-restore-control">
      <select id="archiveRestoreDept_${t.id}" title="القسم الذي ستعود إليه المهمة" data-mosh-language-attributes="{&quot;title&quot;:[&quot;القسم الذي ستعود إليه المهمة&quot;,&quot;Department to Return the Task To&quot;]}">
       ${archiveRestoreDepartmentOptions(t)}
      </select>
      <button type="button" class="btn archive-restore-btn" onclick="restoreArchivedTask(${MoshTaskUI.arg(t.id)},'archiveRestoreDept_${MoshTaskUI.arg(t.id)}')"><span data-mosh-language-label="Restore task"><span data-mosh-arabic-source>استعادة المهمة</span></span></button>
     </div>
    </td>
   </tr>`).join('')}</tbody>
  </table>`:`<div class="archive-finished-empty"><div class="icon">✓</div><h3><span data-mosh-language-label="No tasks match"><span data-mosh-arabic-source>لا يوجد مهام مطابقة</span></span></h3><p><span data-mosh-language-label="Change the billing status filter or return to All."><span data-mosh-arabic-source>غيّر فلتر حالة الفوترة أو ارجع إلى «الكل».</span></span></p></div>`}
  ${appListPagerHtml('archive_tasks',result,{placeholder:'بحث باسم المهمة، العميل أو أمر المبيعات...'})}
 </div>`;}
async function getArchiveEntryById(id){return MoshApi.archiveEntry(await MoshApi.request("/audit-events/"+encodeURIComponent(id)));}
async function openArchiveDetails(id){if(!hasPermission('viewArchive'))return;const entry=await getArchiveEntryById(id);if(!entry){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('تعذر العثور على هذه النسخة المؤرشفة.'))??(window.MoshLanguage.uiCaption('تعذر العثور على هذه النسخة المؤرشفة.',"You couldn't find this archive.")))):(window.MoshLanguage?.english('تعذر العثور على هذه النسخة المؤرشفة.') ?? 'تعذر العثور على هذه النسخة المؤرشفة.'))));return;}
const meta=document.getElementById('archiveDetailsMeta');const summary=document.getElementById('archiveDetailsSummary');const details=document.getElementById('archiveHumanDetails');if(meta){meta.textContent=
`${formatArchiveDate(entry.timestamp)} • ${entry.userName||entry.username||'—'} • ${entry.app||'النظام'}`;}
if(summary){summary.textContent=archiveEntryHeadline(entry);}
if(details){details.innerHTML=renderArchiveHumanDetails(entry);}
document.getElementById('archiveDetailsModal').classList.add('show');}
function closeArchiveDetails(){const modal=document.getElementById('archiveDetailsModal');if(modal)modal.classList.remove('show');}
function save(){return MoshApi.save();}
function money(n){return Number(n||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})}
function esc(s){return String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m]))}
function quoteTotals(q){let subtotal=0,tax=0,cost=0;q.lines.filter(x=>x.type==='product').forEach(l=>{const base=Number(l.qty||0)*Number(l.price||0)*(1-Number(l.discount||0)/100);subtotal+=base;tax+=base*Number(l.tax||0)/100;cost+=Number(l.qty||0)*Number(l.cost||0)
});return{subtotal,tax,total:subtotal+tax,margin:subtotal-cost,marginPct:subtotal?((subtotal-cost)/subtotal*100):0};}
const MENU_FIRST_DEPARTMENT_APPS=new Set(['sales','admin','hr','marketing','social','design','photo','editing','promotion','logistics','purchases','accounting','platform'
]);const PRODUCTIVE_DEPARTMENTS={social:{app:'social',appId:'socialApp',contentId:'socialAppContent',workspaceId:'socialTaskWorkspace',department:'النشر',label:'النشر'},it:{app:'it',appId:'itApp',contentId:'itAppContent',workspaceId:'itTaskList',department:'تكنولوجيا المعلومات',label:'تكنولوجيا المعلومات'},admin:{app:'admin',appId:'adminApp',contentId:'adminProductiveWorkspace',workspaceId:'adminProductiveWorkspace',department:'الإدارة',label:'الإدارة'},sales:{app:'sales',appId:'salesApp',contentId:'salesDynamic',workspaceId:'salesDynamic',department:'المبيعات',label:'المبيعات'},hr:{app:'hr',appId:'hrApp',contentId:'hrAppContent',workspaceId:'hrAppTasks',department:'الموارد البشرية',label:'الموارد البشرية'},design:{app:'design',appId:'designApp',contentId:'designAppContent',workspaceId:'designTaskWorkspace',department:'التصميم',label:'التصميم'},marketing:{app:'marketing',appId:'marketingApp',contentId:'marketingAppContent',workspaceId:'marketingTaskWorkspace',department:'التسويق',label:'التسويق'},photo:{app:'photo',appId:'photoApp',contentId:'photoAppContent',workspaceId:'photoTaskWorkspace',department:'التصوير',label:'التصوير'},editing:{app:'editing',appId:'editingApp',contentId:'editingAppContent',workspaceId:'editingTaskWorkspace',department:'المونتاج',label:'المونتاج'},promotion:{app:'promotion',appId:'promotionApp',contentId:'promotionAppContent',workspaceId:'promotionTaskWorkspace',department:'الترويج',label:'الترويج'},logistics:{app:'logistics',appId:'logisticsApp',contentId:'logisticsAppContent',workspaceId:'logisticsAppTasks',department:'اللوجستيات',label:'اللوجستيات'},purchases:{app:'purchases',appId:'purchasesApp',contentId:'purchasesAppContent',workspaceId:'purchasesAppContent',department:'المشتريات',label:'المشتريات'},accounting:{app:'accounting',appId:'accountingApp',contentId:'accountingTasksContent',workspaceId:'accountingDepartmentTasks',department:'المحاسبة',label:'المحاسبة'},platform:{app:'platform',appId:'platformApp',contentId:'platformAppContent',workspaceId:'platformTaskWorkspace',department:'MOSH MEDIA',label:'MOSH MEDIA'}
};function resetDepartmentLanding(app){document.querySelectorAll('.dropdown').forEach(d=>d.classList.remove('show'));if(app==='sales'){const host=document.getElementById('salesDynamic');if(host)host.innerHTML='';currentSalesMode='';return;}
if(app==='accounting'){['accountingTasksContent','accountingPackagesContent','accountingBillingContent','accountingInvoicesContent'].forEach(id=>{const el=document.getElementById(id);if(el)el.style.display='none';});return;}
const content=document.getElementById(app+'AppContent');if(content)content.style.display='none';if(app==='purchases')document.getElementById('purchasesRequestsContent')?.style &&(document.getElementById('purchasesRequestsContent').style.display='none');if(app==='logistics')document.getElementById('logisticsRequestsContent')?.style &&(document.getElementById('logisticsRequestsContent').style.display='none');if(app==='hr'){const staff=document.getElementById('hrStaffConfigContent');if(staff)staff.style.display='none';}
}
function openDepartmentTasksPage(appId,department,containerId){const content=document.getElementById(appId+'Content');if(content)content.style.display='block';if(appId==='purchasesApp'){const r=document.getElementById('purchasesRequestsContent');if(r)r.style.display='none'}
if(appId==='logisticsApp'){const r=document.getElementById('logisticsRequestsContent');if(r)r.style.display='none'}
if(appId==='hrApp'){const staff=document.getElementById('hrStaffConfigContent');if(staff)staff.style.display='none';}
document.querySelectorAll('.dropdown').forEach(d=>d.classList.remove('show'));const labels={adminApp:'قسم الإدارة',hrApp:'قسم الموارد البشرية',marketingApp:'قسم التسويق',socialApp:'قسم النشر',designApp:'قسم التصميم',photoApp:'قسم التصوير',editingApp:'قسم المونتاج',promotionApp:'قسم الترويج',logisticsApp:'قسم اللوجستيات',purchasesApp:'قسم المشتريات'
};document.getElementById('crumb').innerHTML=`<b>${labels[appId]?taskViewMarkup(labels[appId]):taskViewDepartmentMarkup(department)}</b> / ${taskViewMarkup("مهام القسم")}`;renderDepartmentTasks(department,containerId);}
function openAccountingSection(mode){['accountingTasksContent','accountingPackagesContent','accountingBillingContent','accountingInvoicesContent'].forEach(id=>{const el=document.getElementById(id);if(el)el.style.display='none';});document.querySelectorAll('.dropdown').forEach(d=>d.classList.remove('show'));if(mode==='tasks'){const el=document.getElementById('accountingTasksContent');if(el)el.style.display='block';document.getElementById('crumb').innerHTML='<b><span data-mosh-language-label="Accounting"><span data-mosh-arabic-source>قسم المحاسبة</span></span></b> / '+taskViewMarkup('مهام القسم');renderDepartmentTasks('المحاسبة','accountingDepartmentTasks');return;}
if(mode==='packages'){const el=document.getElementById('accountingPackagesContent');if(el)el.style.display='block';document.getElementById('crumb').innerHTML='<b><span data-mosh-language-label="Accounting"><span data-mosh-arabic-source>قسم المحاسبة</span></span></b> / '+taskViewMarkup('قائمة الباقات');renderAccountingPackages();return;}
if(mode==='billing'){const el=document.getElementById('accountingBillingContent');if(el)el.style.display='block';document.getElementById('crumb').innerHTML='<b><span data-mosh-language-label="Accounting"><span data-mosh-arabic-source>قسم المحاسبة</span></span></b> / '+taskViewMarkup('مهام بانتظار الفوترة');renderBillingTasks();return;}
if(mode==='invoices'){const el=document.getElementById('accountingInvoicesContent');if(el)el.style.display='block';document.getElementById('crumb').innerHTML='<b><span data-mosh-language-label="Accounting"><span data-mosh-arabic-source>قسم المحاسبة</span></span></b> / '+taskViewMarkup('فواتير العملاء');renderInvoices();}
}
function canOpenGeneralTaskList(){return window.MoshAuth37?.canOpenTasksSection?.()===true;}
function openAppWith(app,action){
 const result=app==='tasks'?window.MoshPages.openTaskDetail():goApp(app);
 const onEntered=entered=>entered!==false&&document.getElementById(app+'App')?.classList.contains('active')?action():false;
 return typeof result?.then==='function'?result.then(onEntered):onEntered(result);
}
function goApp(app,link,addHistory=true){if(app==='archive' && !hasPermission('viewArchive')){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('ليس لديك صلاحية لعرض الأرشيف العام.'))??(window.MoshLanguage.uiCaption('ليس لديك صلاحية لعرض الأرشيف العام.',"You do not have access to the general archive.")))):(window.MoshLanguage?.english('ليس لديك صلاحية لعرض الأرشيف العام.') ?? 'ليس لديك صلاحية لعرض الأرشيف العام.'))));return;}
closeSubTaskWorkspace();
if(addHistory){const active=document.querySelector('.view.active');if(active){const id=active.id;if(id==='dashboardApp')pushHistory({type:'app',app:'dashboard'});else if(id==='salesApp')pushHistory({type:'quotes'});else if(id==='tasksApp'&&canOpenGeneralTaskList())pushHistory({type:'app',app:'tasks'});else if(id==='adminApp')pushHistory({type:'app',app:'admin'});else if(id==='hrApp')pushHistory({type:'app',app:'hr'});else if(id==='designApp')pushHistory({type:'app',app:'design'});else if(id==='photoApp')pushHistory({type:'app',app:'photo'});else if(id==='editingApp')pushHistory({type:'app',app:'editing'});else if(id==='marketingApp')pushHistory({type:'app',app:'marketing'});else if(id==='socialApp')pushHistory({type:'app',app:'social'});else if(id==='purchasesApp')pushHistory({type:'app',app:'purchases'});else if(id==='promotionApp')pushHistory({type:'app',app:'promotion'});else if(id==='logisticsApp')pushHistory({type:'app',app:'logistics'});else if(id==='accountingApp')pushHistory({type:'app',app:'accounting'});else if(id==='instructionsApp')pushHistory({type:'app',app:'instructions'});else if(id==='platformApp')pushHistory({type:'app',app:'platform'});else if(id==='archiveApp')pushHistory({type:'app',app:'archive'});}
}
document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));document.getElementById(app+'App').classList.add('active');document.querySelectorAll('.nav a').forEach(a=>a.classList.remove('active'));if(link)link.classList.add('active');const heading=({it:'قسم تكنولوجيا المعلومات',dashboard:'اللوحة الرئيسية',employeePortal:'بوابة الموظف',tasks:canOpenGeneralTaskList()?'المهمات':'تفاصيل المهمة',admin:'قسم الإدارة',hr:'قسم الموارد البشرية',sales:'قسم المبيعات',marketing:'قسم التسويق',social:'قسم النشر',design:'قسم التصميم',photo:'قسم التصوير',editing:'قسم المونتاج',promotion:'قسم الترويج',logistics:'قسم اللوجستيات',purchases:'قسم المشتريات',accounting:'قسم المحاسبة',instructions:'تعليمات العمل بموش',platform:'منصة MOSH GROUP',archive:'الأرشيف العام'}[app]);document.getElementById('crumb').innerHTML='<b>'+(window.MoshLanguage?.markup(heading)??heading)+'</b>';if(MENU_FIRST_DEPARTMENT_APPS.has(app))resetDepartmentLanding(app);if(PRODUCTIVE_DEPARTMENTS[app]&&app!=='admin'&&app!=='it')openProductiveDistributionPage(app);if(app==='tasks'&&syncGeneralTaskView())renderAllTasks();if(app==='archive')openArchiveSection('tasks');
}
function toggleDrop(id){document.querySelectorAll('.dropdown').forEach(d=>{if(d.id!==id)d.classList.remove('show')});document.getElementById(id).classList.toggle('show');}
document.addEventListener('click',e=>{if(!e.target.closest('.menu'))document.querySelectorAll('.dropdown').forEach(d=>d.classList.remove('show'))});const salesReportState={reportType:'customer',lockedType:'',query:'',dateFrom:'',dateTo:'',status:'',customer:'',salesperson:'',service:'',salesTeam:'',quoteNumber:'',generalSearch:'',totalMin:'',totalMax:'',groupBy:''
};function reportQuoteDate(q){const raw=q.createdAt||q.deliveryDate||q.expiration||'';if(!raw)return '';const s=String(raw);if(/^\d{4}-\d{2}-\d{2}/.test(s))return s.slice(0,10);const d=new Date(raw);if(Number.isNaN(d.getTime()))return '';const p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`;}
function reportQuoteStatus(q){if(q.status==='order')return 'approved';if(q.status==='cancel')return 'cancelled';return 'open';}
function reportStatusLabel(status){return{approved:'عرض سعر موافق',cancelled:'عرض سعر ملغي',open:'عرض سعر'
}[status]||status||'—';}
function reportQuoteServices(q){const values=[];(q.lines||[]).filter(l=>l.type==='product').forEach(l=>{const product=String(l.product||'').trim();const desc=String(l.description||'').trim();if(product && !values.includes(product))values.push(product);else if(!product && desc && !values.includes(desc))values.push(desc);});return values;}
function getReportCandidates(type){let values=[];if(type==='customer'){values=(state.quotations||[]).map(q=>String(q.customer||'').trim());}else if(type==='salesperson'){values=(state.quotations||[]).map(q=>String(q.salesperson||'').trim());(state.salespeople||[]).filter(p=>p.active!==false).forEach(p=>values.push(String(p.name||'').trim()));}else if(type==='service'){(state.services||[]).forEach(s=>{const n=String(s.name||'').trim();if(n)values.push(n);});(state.quotations||[]).forEach(q=>values.push(...reportQuoteServices(q)));}
return[...new Set(values.filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar'));}
function getReportSalesTeams(){return[...new Set((state.quotations||[]).map(q=>String(q.salesTeam||'').trim()).filter(Boolean))]
.sort((a,b)=>a.localeCompare(b,'ar'));}
function generalReportDatalistOptions(values){return values.map(v=>`<option value="${esc(v)}"></option>`).join('');}
function reportTypeLabel(type){return{general:'تقرير مبيعات مخصص',customer:'العميل',salesperson:'مندوب المبيعات',service:'الخدمة'
}[type]||'البحث';}
function reportTypeTitle(type){return{general:'تقرير مبيعات معيّن',customer:'تقرير مبيعات حسب العميل',salesperson:'تقرير مبيعات حسب مندوب المبيعات',service:'تقرير مبيعات حسب الخدمة'
}[type]||'تقرير المبيعات';}
function setSmartReportType(type){salesReportState.reportType=type||salesReportState.lockedType||'customer';salesReportState.lockedType=salesReportState.reportType;salesReportState.query='';renderSalesReport(salesReportState.reportType,true);}
function setSmartReportQuery(value){salesReportState.query=String(value||'').trim();resetAppListPage('report_specific');renderSalesReport(salesReportState.reportType,true);}
function setSmartReportFilter(key,value){salesReportState[key]=String(value||'');resetAppListPage('report_specific');renderSalesReport(salesReportState.reportType,true);}
function resetSmartReport(){salesReportState.query='';salesReportState.dateFrom='';salesReportState.dateTo='';salesReportState.status='';salesReportState.reportType=salesReportState.lockedType||salesReportState.reportType||'customer';renderSalesReport(salesReportState.reportType,true);}
function setGeneralReportFilter(key,value){salesReportState[key]=String(value||'');resetAppListPage('report_general');}
function applyGeneralSalesReport(){salesReportState.reportType='general';salesReportState.lockedType='general';renderGeneralSalesReport(true);}
function setGeneralReportGroup(value){salesReportState.groupBy=String(value||'');renderGeneralSalesReport(true);}
function resetGeneralSalesReport(){Object.assign(salesReportState,{reportType:'general',lockedType:'general',query:'',dateFrom:'',dateTo:'',status:'',customer:'',salesperson:'',service:'',salesTeam:'',quoteNumber:'',generalSearch:'',totalMin:'',totalMax:'',groupBy:''
});renderGeneralSalesReport(true);}
function reportMatchesQuery(q){const query=String(salesReportState.query||'').trim().toLocaleLowerCase();if(!query)return true;if(salesReportState.reportType==='customer'){return String(q.customer||'').toLocaleLowerCase().includes(query);}
if(salesReportState.reportType==='salesperson'){return String(q.salesperson||'').toLocaleLowerCase().includes(query);}
if(salesReportState.reportType==='service'){return reportQuoteServices(q).some(v=>String(v).toLocaleLowerCase().includes(query));}
return true;}
function generalReportSearchText(q){return[q.number,q.title,q.customer,q.salesperson,q.salesTeam,reportStatusLabel(reportQuoteStatus(q)),reportServicesText(q),quoteTotals(q).total
].join(' ').toLocaleLowerCase();}
function filterSalesReportRows(){return(state.quotations||[]).filter(q=>{if(salesReportState.reportType!=='general' && !reportMatchesQuery(q))return false;const d=reportQuoteDate(q);if(salesReportState.dateFrom &&(!d || d<salesReportState.dateFrom))return false;if(salesReportState.dateTo &&(!d || d>salesReportState.dateTo))return false;if(salesReportState.status && reportQuoteStatus(q)!==salesReportState.status)return false;if(salesReportState.reportType==='general'){const eq=(a,b)=>String(a||'').trim().toLocaleLowerCase()===String(b||'').trim().toLocaleLowerCase();const includes=(a,b)=>String(a||'').trim().toLocaleLowerCase().includes(String(b||'').trim().toLocaleLowerCase());if(salesReportState.customer && !includes(q.customer,salesReportState.customer))return false;if(salesReportState.salesperson && !includes(q.salesperson,salesReportState.salesperson))return false;if(salesReportState.salesTeam && !includes(q.salesTeam,salesReportState.salesTeam))return false;if(salesReportState.quoteNumber && !includes(q.number,salesReportState.quoteNumber))return false;if(salesReportState.service && !reportQuoteServices(q).some(v=>includes(v,salesReportState.service)))return false;const total=Number(quoteTotals(q).total||0);if(salesReportState.totalMin!=='' && total<Number(salesReportState.totalMin||0))return false;if(salesReportState.totalMax!=='' && total>Number(salesReportState.totalMax||0))return false;const general=String(salesReportState.generalSearch||'').trim().toLocaleLowerCase();if(general && !generalReportSearchText(q).includes(general))return false;}
return true;});}
function salesReportMetrics(rows){const all=rows||[];const approved=all.filter(q=>reportQuoteStatus(q)==='approved');const cancelled=all.filter(q=>reportQuoteStatus(q)==='cancelled');const open=all.filter(q=>reportQuoteStatus(q)==='open');const approvedValue=approved.reduce((sum,q)=>sum+Number(quoteTotals(q).total||0),0);const totalValue=all.reduce((sum,q)=>sum+Number(quoteTotals(q).total||0),0);const average=approved.length?approvedValue/approved.length:0;const decided=approved.length+cancelled.length;const approvalRate=decided?(approved.length/decided*100):0;return{totalCount:all.length,approvedCount:approved.length,cancelledCount:cancelled.length,openCount:open.length,approvedValue,totalValue,average,approvalRate
};}
function renderSmartReportMetrics(rows){const m=salesReportMetrics(rows);return `
  <div class="sales-report-metrics">
   <div class="sales-report-metric">
    <div class="label"><span data-mosh-language-label="Total quotations"><span data-mosh-arabic-source>إجمالي عروض السعر</span></span></div>
    <div class="value">${m.totalCount}</div>
    <div class="sub">${m.openCount} <span data-mosh-language-label="Quotation in follow-up"><span data-mosh-arabic-source>عرض قيد المتابعة</span></span></div>
   </div>
   <div class="sales-report-metric">
    <div class="label"><span data-mosh-language-label="Approved quotations"><span data-mosh-arabic-source>العروض الموافق عليها</span></span></div>
    <div class="value">${m.approvedCount}</div>
    <div class="sub"><span data-mosh-language-label="Approval rate"><span data-mosh-arabic-source>نسبة الموافقة</span></span> ${m.approvalRate.toFixed(1)}%</div>
   </div>
   <div class="sales-report-metric">
    <div class="label"><span data-mosh-language-label="Approved sales value"><span data-mosh-arabic-source>قيمة المبيعات المعتمدة</span></span></div>
    <div class="value">${money(m.approvedValue)}</div>
    <div class="sub"><span data-mosh-language-label="Average deal size"><span data-mosh-arabic-source>متوسط الصفقة</span></span> ${money(m.average)}</div>
   </div>
   <div class="sales-report-metric">
    <div class="label"><span data-mosh-language-label="Canceled quotations"><span data-mosh-arabic-source>العروض الملغية</span></span></div>
    <div class="value">${m.cancelledCount}</div>
    <div class="sub"><span data-mosh-language-label="Total quotation value"><span data-mosh-arabic-source>إجمالي قيمة العروض</span></span> ${money(m.totalValue)}</div>
   </div>
  </div>`;}
function reportServicesText(q){const arr=reportQuoteServices(q);return arr.length?arr.join('، '):'—';}
function renderSmartReportRows(rows,pageKey='report_specific'){const result=filterAndPageAppList(pageKey,rows,q=>[q.number,q.customer,q.salesperson,reportServicesText(q),reportStatusLabel(reportQuoteStatus(q)),quoteTotals(q).total].join(' '));if(!result.total)return '<div class="sales-report-empty"><span data-mosh-language-label="No matching results."><span data-mosh-arabic-source>لا يوجد نتائج مطابقة.</span></span></div>'+appListPagerHtml(pageKey,result,{placeholder:'بحث ضمن نتائج التقرير...'});const pageRows=result.items;return `<table class="list-table"><thead><tr><th><span data-mosh-language-label="No."><span data-mosh-arabic-source>الرقم</span></span></th><th><span data-mosh-language-label="Date"><span data-mosh-arabic-source>التاريخ</span></span></th><th><span data-mosh-language-label="Customer"><span data-mosh-arabic-source>العميل</span></span></th><th><span data-mosh-language-label="Sales representative"><span data-mosh-arabic-source>مندوب المبيعات</span></span></th><th><span data-mosh-language-label="Services"><span data-mosh-arabic-source>الخدمات</span></span></th><th><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة</span></span></th><th><span data-mosh-language-label="Total"><span data-mosh-arabic-source>الإجمالي</span></span></th></tr></thead><tbody>${pageRows.map(q=>`<tr class="data" onclick="openQuote('${esc(q.id)}')"><td>${esc(q.number||'—')}</td><td>${esc(reportQuoteDate(q)||'—')}</td><td>${esc(q.customer||'—')}</td><td>${esc(q.salesperson||'—')}</td><td>${esc(reportServicesText(q))}</td><td>${esc(reportStatusLabel(reportQuoteStatus(q)))}</td><td>${money(quoteTotals(q).total)}</td></tr>`).join('')}</tbody></table>${appListPagerHtml(pageKey,result,{placeholder:'بحث ضمن نتائج التقرير...'})}`}
function generalReportCriteriaSummary(){const parts=[];if(salesReportState.customer)parts.push(`العميل: ${salesReportState.customer}`);if(salesReportState.salesperson)parts.push(`المندوب: ${salesReportState.salesperson}`);if(salesReportState.service)parts.push(`الخدمة: ${salesReportState.service}`);if(salesReportState.salesTeam)parts.push(`فريق المبيعات: ${salesReportState.salesTeam}`);if(salesReportState.status)parts.push(`الحالة: ${reportStatusLabel(salesReportState.status)}`);if(salesReportState.quoteNumber)parts.push(`رقم العرض: ${salesReportState.quoteNumber}`);if(salesReportState.totalMin!=='')parts.push(`الإجمالي من: ${salesReportState.totalMin}`);if(salesReportState.totalMax!=='')parts.push(`الإجمالي إلى: ${salesReportState.totalMax}`);if(salesReportState.generalSearch)parts.push(`بحث عام: ${salesReportState.generalSearch}`);return parts.length?parts.join(' | '):'جميع المبيعات';}
function generalReportGroupLabel(groupBy){return{customer:'العميل',salesperson:'مندوب المبيعات',service:'الخدمة',status:'الحالة',salesTeam:'فريق المبيعات',month:'الشهر'
}[groupBy]||'بدون تجميع';}
function generalReportGroupKey(q){const groupBy=salesReportState.groupBy;if(groupBy==='customer')return q.customer||'بدون عميل';if(groupBy==='salesperson')return q.salesperson||'بدون مندوب';if(groupBy==='service'){const services=reportQuoteServices(q);if(!services.length)return 'بدون خدمة';return services.length===1?services[0]:'عدة خدمات';}
if(groupBy==='status')return reportStatusLabel(reportQuoteStatus(q));if(groupBy==='salesTeam')return q.salesTeam||'بدون فريق';if(groupBy==='month'){const d=reportQuoteDate(q);return d?d.slice(0,7):'تاريخ غير محدد';}
return '';}
function renderGeneralReportRows(rows){const result=filterAndPageAppList('report_general',rows,q=>[q.number,q.customer,q.salesperson,q.salesTeam,reportServicesText(q),reportStatusLabel(reportQuoteStatus(q)),quoteTotals(q).total].join(' '));if(!result.total)return '<div class="sales-report-empty"><span data-mosh-language-label="No matching results."><span data-mosh-arabic-source>لا يوجد نتائج مطابقة.</span></span></div>'+appListPagerHtml('report_general',result,{placeholder:'بحث ضمن نتائج التقرير...'});const pageRows=result.items;if(!salesReportState.groupBy)return renderSmartReportRowsUnpaged(pageRows)+appListPagerHtml('report_general',result,{placeholder:'بحث ضمن نتائج التقرير...'});const groups=new Map();pageRows.forEach(q=>{const key=generalReportGroupKey(q);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(q)});const grouped=[...groups.entries()].map(([key,list])=>{const m=salesReportMetrics(list);return `<div class="sales-report-group"><div class="sales-report-group-head"><b>${esc(key)}</b><div class="sales-report-group-summary"><span>${list.length} <span data-mosh-language-label="Showing on this page"><span data-mosh-arabic-source>عرض بهذه الصفحة</span></span></span><span>${m.approvedCount} <span data-mosh-language-label="Approved"><span data-mosh-arabic-source>موافق</span></span></span><span><span data-mosh-language-label="Sales"><span data-mosh-arabic-source>مبيعات</span></span> ${money(m.approvedValue)}</span></div></div>${renderSmartReportRowsUnpaged(list)}</div>`}).join('');return grouped+appListPagerHtml('report_general',result,{placeholder:'بحث ضمن نتائج التقرير...'})}
function renderSmartReportRowsUnpaged(rows){if(!rows.length)return '<div class="sales-report-empty"><span data-mosh-language-label="No matching results."><span data-mosh-arabic-source>لا يوجد نتائج مطابقة.</span></span></div>';return `<table class="list-table"><thead><tr><th><span data-mosh-language-label="No."><span data-mosh-arabic-source>الرقم</span></span></th><th><span data-mosh-language-label="Date"><span data-mosh-arabic-source>التاريخ</span></span></th><th><span data-mosh-language-label="Customer"><span data-mosh-arabic-source>العميل</span></span></th><th><span data-mosh-language-label="Sales representative"><span data-mosh-arabic-source>مندوب المبيعات</span></span></th><th><span data-mosh-language-label="Services"><span data-mosh-arabic-source>الخدمات</span></span></th><th><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة</span></span></th><th><span data-mosh-language-label="Total"><span data-mosh-arabic-source>الإجمالي</span></span></th></tr></thead><tbody>${rows.map(q=>`<tr class="data" onclick="openQuote('${esc(q.id)}')"><td>${esc(q.number||'—')}</td><td>${esc(reportQuoteDate(q)||'—')}</td><td>${esc(q.customer||'—')}</td><td>${esc(q.salesperson||'—')}</td><td>${esc(reportServicesText(q))}</td><td>${esc(reportStatusLabel(reportQuoteStatus(q)))}</td><td>${money(quoteTotals(q).total)}</td></tr>`).join('')}</tbody></table>`}
function buildGeneralReportPrintableRows(rows){if(!salesReportState.groupBy){return `
   <table>
    <thead><tr><th><span data-mosh-language-label="Quotation number"><span data-mosh-arabic-source>رقم العرض</span></span></th><th><span data-mosh-language-label="Date"><span data-mosh-arabic-source>التاريخ</span></span></th><th><span data-mosh-language-label="Customer"><span data-mosh-arabic-source>العميل</span></span></th><th><span data-mosh-language-label="Sales representative"><span data-mosh-arabic-source>مندوب المبيعات</span></span></th><th><span data-mosh-language-label="Services"><span data-mosh-arabic-source>الخدمات</span></span></th><th><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة</span></span></th><th><span data-mosh-language-label="Total"><span data-mosh-arabic-source>الإجمالي</span></span></th></tr></thead>
    <tbody>
     ${rows.length?rows.map(q=>`<tr>
      <td>${esc(q.number||'—')}</td>
      <td>${esc(reportQuoteDate(q)||'—')}</td>
      <td>${esc(q.customer||'—')}</td>
      <td>${esc(q.salesperson||'—')}</td>
      <td>${esc(reportServicesText(q))}</td>
      <td>${esc(reportStatusLabel(reportQuoteStatus(q)))}</td>
      <td>${money(quoteTotals(q).total)}</td>
     </tr>`).join(''):`<tr><td colspan="7" style="text-align:center;padding:28px"><span data-mosh-language-label="No matching results"><span data-mosh-arabic-source>لا يوجد نتائج مطابقة</span></span></td></tr>`}
    </tbody>
   </table>`;}
const groups=new Map();rows.forEach(q=>{const key=generalReportGroupKey(q);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(q);});return[...groups.entries()].map(([key,list])=>`
  <div style="margin-top:20px;font-weight:900;font-size:14px">${esc(generalReportGroupLabel(salesReportState.groupBy))}: ${esc(key)}</div>
  <table>
   <thead><tr><th><span data-mosh-language-label="Quotation number"><span data-mosh-arabic-source>رقم العرض</span></span></th><th><span data-mosh-language-label="Date"><span data-mosh-arabic-source>التاريخ</span></span></th><th><span data-mosh-language-label="Customer"><span data-mosh-arabic-source>العميل</span></span></th><th><span data-mosh-language-label="Sales representative"><span data-mosh-arabic-source>مندوب المبيعات</span></span></th><th><span data-mosh-language-label="Services"><span data-mosh-arabic-source>الخدمات</span></span></th><th><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة</span></span></th><th><span data-mosh-language-label="Total"><span data-mosh-arabic-source>الإجمالي</span></span></th></tr></thead>
   <tbody>${list.map(q=>`<tr>
    <td>${esc(q.number||'—')}</td>
    <td>${esc(reportQuoteDate(q)||'—')}</td>
    <td>${esc(q.customer||'—')}</td>
    <td>${esc(q.salesperson||'—')}</td>
    <td>${esc(reportServicesText(q))}</td>
    <td>${esc(reportStatusLabel(reportQuoteStatus(q)))}</td>
    <td>${money(quoteTotals(q).total)}</td>
   </tr>`).join('')}</tbody>
  </table>
 `).join('');}
function reportSelectedEntityLabel(){if(salesReportState.reportType==='general')return generalReportCriteriaSummary();const q=String(salesReportState.query||'').trim();return q || `كل ${reportTypeLabel(salesReportState.reportType)}`;}
function reportPeriodLabel(){if(salesReportState.dateFrom && salesReportState.dateTo){return `من ${salesReportState.dateFrom} إلى ${salesReportState.dateTo}`;}
if(salesReportState.dateFrom)return `من ${salesReportState.dateFrom}`;if(salesReportState.dateTo)return `حتى ${salesReportState.dateTo}`;return 'كامل الفترة';}
function buildSalesReportDocument(rows){const m=salesReportMetrics(rows);const generated=new Date().toLocaleString((window.MoshLanguage?.locale('ar') ?? 'ar'));const company=state.systemSettings?.companyName||'MOSH GROUP';return `
  <div class="report-paper">
   <div class="report-paper-head">
    <div>
     <div class="report-paper-brand">${esc(company)}</div>
     <div class="report-paper-title">${esc(reportTypeTitle(salesReportState.reportType))}</div>
    </div>
    <div class="report-paper-meta">
     <div><span data-mosh-language-label="Issue date:"><span data-mosh-arabic-source>تاريخ الإصدار:</span></span> ${esc(generated)}</div>
     <div><span data-mosh-language-label="Prepared by:"><span data-mosh-arabic-source>إعداد:</span></span> ${esc(currentUserDisplayName())}</div>
    </div>
   </div>

   <div class="report-paper-info">
    <div><div class="k"><span data-mosh-language-label="Report type"><span data-mosh-arabic-source>نوع التقرير</span></span></div><div class="v">${esc(reportTypeLabel(salesReportState.reportType))}</div></div>
    <div><div class="k">${(window.MoshLanguage?window.MoshLanguage.uiHtml(((salesReportState.reportType==='general')?(window.MoshLanguage.uiCaption('المعايير المختارة',"Selected criteria")):(window.MoshLanguage.uiCaption('الاسم / البحث',"Name or search term")))):(salesReportState.reportType==='general'?'المعايير المختارة':'الاسم / البحث'))}</div><div class="v">${esc(reportSelectedEntityLabel())}</div></div>
    <div><div class="k"><span data-mosh-language-label="Period"><span data-mosh-arabic-source>الفترة</span></span></div><div class="v">${esc(reportPeriodLabel())}</div></div>
   </div>

   <div class="report-paper-kpis">
    <div class="report-paper-kpi"><div class="k"><span data-mosh-language-label="Total quotations"><span data-mosh-arabic-source>إجمالي العروض</span></span></div><div class="v">${m.totalCount}</div></div>
    <div class="report-paper-kpi"><div class="k"><span data-mosh-language-label="Approved quotations"><span data-mosh-arabic-source>العروض الموافقة</span></span></div><div class="v">${m.approvedCount}</div></div>
    <div class="report-paper-kpi"><div class="k"><span data-mosh-language-label="Approved sales value"><span data-mosh-arabic-source>قيمة المبيعات المعتمدة</span></span></div><div class="v">${money(m.approvedValue)}</div></div>
    <div class="report-paper-kpi"><div class="k"><span data-mosh-language-label="Approval rate"><span data-mosh-arabic-source>نسبة الموافقة</span></span></div><div class="v">${m.approvalRate.toFixed(1)}%</div></div>
   </div>

   ${salesReportState.reportType==='general'?buildGeneralReportPrintableRows(rows):`
   <table>
    <thead>
     <tr>
      <th><span data-mosh-language-label="Quotation number"><span data-mosh-arabic-source>رقم العرض</span></span></th>
      <th><span data-mosh-language-label="Date"><span data-mosh-arabic-source>التاريخ</span></span></th>
      <th><span data-mosh-language-label="Customer"><span data-mosh-arabic-source>العميل</span></span></th>
      <th><span data-mosh-language-label="Sales representative"><span data-mosh-arabic-source>مندوب المبيعات</span></span></th>
      <th><span data-mosh-language-label="Services"><span data-mosh-arabic-source>الخدمات</span></span></th>
      <th><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة</span></span></th>
      <th><span data-mosh-language-label="Total"><span data-mosh-arabic-source>الإجمالي</span></span></th>
     </tr>
    </thead>
    <tbody>
     ${rows.length?rows.map(q=>`
      <tr>
       <td>${esc(q.number||'—')}</td>
       <td>${esc(reportQuoteDate(q)||'—')}</td>
       <td>${esc(q.customer||'—')}</td>
       <td>${esc(q.salesperson||'—')}</td>
       <td>${esc(reportServicesText(q))}</td>
       <td>${esc(reportStatusLabel(reportQuoteStatus(q)))}</td>
       <td>${money(quoteTotals(q).total)}</td>
      </tr>
     `).join(''):`<tr><td colspan="7" style="text-align:center;padding:28px"><span data-mosh-language-label="No matching results"><span data-mosh-arabic-source>لا يوجد نتائج مطابقة</span></span></td></tr>`}
    </tbody>
   </table>`}

   <div class="report-paper-foot">
    <span data-mosh-language-label="Report generated by MOSH ERP v185"><span data-mosh-arabic-source>تقرير صادر من MOSH ERP - v185</span></span>
   </div>
  </div>`;}
function openSalesReportPreview(){const rows=filterSalesReportRows();const previewRows=rows.slice(0,500);const body=document.getElementById('salesReportPreviewBody');if(body)body.innerHTML=(rows.length>500?`<div class="panel" style="margin-bottom:10px"><b><span data-mosh-language-label="Note:"><span data-mosh-arabic-source>ملاحظة:</span></span></b> <span data-mosh-language-label="The preview shows the first 500 records of"><span data-mosh-arabic-source>المعاينة تعرض أول 500 سجل فقط من</span></span> ${rows.length} <span data-mosh-language-label="to keep the preview responsive. Print and PDF files include all matching results."><span data-mosh-arabic-source>لتبقى سريعة. ملف الطباعة/PDF يشمل كل النتائج المطابقة.</span></span></div>`:'')+buildSalesReportDocument(previewRows);document.getElementById('salesReportPreviewModal').classList.add('show');}
function closeSalesReportPreview(){document.getElementById('salesReportPreviewModal')?.classList.remove('show');}
function printableSalesReportHtml(rows){const body=buildSalesReportDocument(rows);return `<!doctype html>
 <html lang="ar" dir="rtl">
 <head>
  <meta charset="utf-8">
  <title>${esc(window.MoshLanguage?.english(reportTypeTitle(salesReportState.reportType))??reportTypeTitle(salesReportState.reportType))}</title>
  <style>
   *{box-sizing:border-box}
   body{font-family:Arial,Tahoma,sans-serif;margin:0;padding:24px;background:#fff;color:#191919;direction:rtl}
   .report-paper{background:#fff;color:#191919;padding:12px;direction:rtl}
   .report-paper-head{display:flex;align-items:flex-start;justify-content:space-between;gap:24px;padding-bottom:18px;border-bottom:2px solid #222}
   .report-paper-brand{font-weight:900;font-size:23px}
   .report-paper-title{font-weight:900;font-size:21px;margin-top:5px}
   .report-paper-meta{font-size:12px;color:#555;line-height:1.8;text-align:left}
   .report-paper-info{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:18px 0}
   .report-paper-info>div,.report-paper-kpi{border:1px solid #ddd;border-radius:8px;padding:10px 12px}
   .report-paper-info .k,.report-paper-kpi .k{font-size:11px;color:#777;margin-bottom:5px}
   .report-paper-info .v{font-size:14px;font-weight:800}
   .report-paper-kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:18px 0}
   .report-paper-kpi .v{font-size:18px;font-weight:900;margin-top:5px}
   table{width:100%;border-collapse:collapse;margin-top:18px;font-size:11px}
   th,td{border:1px solid #ccc;padding:7px 8px;text-align:right;vertical-align:top}
   th{background:#f1f1f1;font-weight:800}
   .report-paper-foot{margin-top:24px;padding-top:12px;border-top:1px solid #ddd;color:#777;font-size:9px;text-align:center}
   @page{size:A4 landscape;margin:10mm}
   @media print{body{padding:0}}
  </style>
 </head>
 <body>${body}
</body>
 </html>`;}
function printSalesReportPdf(){const rows=filterSalesReportRows();const win=window.open('','_blank');if(!win){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('المتصفح منع فتح نافذة الطباعة. اسمح بالنوافذ المنبثقة ثم جرّب مرة ثانية.'))??(window.MoshLanguage.uiCaption('المتصفح منع فتح نافذة الطباعة. اسمح بالنوافذ المنبثقة ثم جرّب مرة ثانية.',"The browser stopped opening the print window.")))):(window.MoshLanguage?.english('المتصفح منع فتح نافذة الطباعة. اسمح بالنوافذ المنبثقة ثم جرّب مرة ثانية.') ?? 'المتصفح منع فتح نافذة الطباعة. اسمح بالنوافذ المنبثقة ثم جرّب مرة ثانية.'))));return;}
win.document.open();const html=printableSalesReportHtml(rows);win.document.write(window.MoshLanguage?.printableHtml(html)??html);win.document.close();win.focus();setTimeout(()=>win.print(),350);}
function renderGeneralSalesReport(preserveFilters=false){const host=document.getElementById('salesDynamic');if(!host)return;currentSalesMode='salesreport';if(!preserveFilters){Object.assign(salesReportState,{reportType:'general',lockedType:'general',query:'',dateFrom:'',dateTo:'',status:'',customer:'',salesperson:'',service:'',salesTeam:'',quoteNumber:'',generalSearch:'',totalMin:'',totalMax:'',groupBy:''
});}else{salesReportState.reportType='general';salesReportState.lockedType='general';}
const customers=getReportCandidates('customer');const salespeople=getReportCandidates('salesperson');const services=getReportCandidates('service');const teams=getReportSalesTeams();const rows=filterSalesReportRows();document.getElementById('crumb').innerHTML='<b><span data-mosh-language-label="Sales"><span data-mosh-arabic-source>قسم المبيعات</span></span></b> / إعداد التقارير / إعداد تقرير مبيعات معيّن';host.innerHTML=`
  <div class="toolbar">
   <div class="toolbar-left">
    <h2 style="margin:0"><span data-mosh-language-label="Create a Sales Report"><span data-mosh-arabic-source>إعداد تقرير مبيعات معيّن</span></span></h2>
    <span class="muted"><span data-mosh-language-label="Select any criteria, then generate the report."><span data-mosh-arabic-source>حدد أي مجموعة معايير تريدها ثم أنشئ التقرير</span></span></span>
   </div>
   <div class="toolbar-right">
    <button class="btn" onclick="openSalesReportPreview()"><span data-mosh-language-label="Report Preview"><span data-mosh-arabic-source>معاينة التقرير</span></span></button>
    <button class="btn primary" onclick="printSalesReportPdf()"><span data-mosh-language-label="Export as PDF"><span data-mosh-arabic-source>تحويل إلى PDF</span></span></button>
   </div>
  </div>

  <div class="panel" style="margin-bottom:14px">
   <div class="sales-report-filters">
    <div class="field">
     <label><span data-mosh-language-label="General search"><span data-mosh-arabic-source>بحث عام</span></span></label>
     <input value="${esc(salesReportState.generalSearch)}" placeholder="اسم، رقم عرض، عنوان، خدمة..." oninput="setGeneralReportFilter('generalSearch',this.value)" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;اسم، رقم عرض، عنوان، خدمة...&quot;,&quot;Name, quote number, title, or service…&quot;]}">
    </div>

    <div class="field">
     <label><span data-mosh-language-label="Quotation number"><span data-mosh-arabic-source>رقم عرض السعر</span></span></label>
     <input value="${esc(salesReportState.quoteNumber)}" placeholder="مثال: S00001" oninput="setGeneralReportFilter('quoteNumber',this.value)" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;مثال: S00001&quot;,&quot;Example: S00001&quot;]}">
    </div>

    <div class="field">
     <label><span data-mosh-language-label="Customer"><span data-mosh-arabic-source>العميل</span></span></label>
     <input list="generalReportCustomers" value="${esc(salesReportState.customer)}" placeholder="كل العملاء" oninput="setGeneralReportFilter('customer',this.value)" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;كل العملاء&quot;,&quot;All Customers&quot;]}">
     <datalist id="generalReportCustomers">${generalReportDatalistOptions(customers)}</datalist>
    </div>

    <div class="field">
     <label><span data-mosh-language-label="Sales representative"><span data-mosh-arabic-source>مندوب المبيعات</span></span></label>
     <input list="generalReportSalespeople" value="${esc(salesReportState.salesperson)}" placeholder="كل المندوبين" oninput="setGeneralReportFilter('salesperson',this.value)" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;كل المندوبين&quot;,&quot;All Sales Representatives&quot;]}">
     <datalist id="generalReportSalespeople">${generalReportDatalistOptions(salespeople)}</datalist>
    </div>

    <div class="field">
     <label><span data-mosh-language-label="Service"><span data-mosh-arabic-source>الخدمة</span></span></label>
     <input list="generalReportServices" value="${esc(salesReportState.service)}" placeholder="كل الخدمات" oninput="setGeneralReportFilter('service',this.value)" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;كل الخدمات&quot;,&quot;All Services&quot;]}">
     <datalist id="generalReportServices">${generalReportDatalistOptions(services)}</datalist>
    </div>

    <div class="field">
     <label><span data-mosh-language-label="Sales team"><span data-mosh-arabic-source>فريق المبيعات</span></span></label>
     <input list="generalReportTeams" value="${esc(salesReportState.salesTeam)}" placeholder="كل الفرق" oninput="setGeneralReportFilter('salesTeam',this.value)" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;كل الفرق&quot;,&quot;All Teams&quot;]}">
     <datalist id="generalReportTeams">${generalReportDatalistOptions(teams)}</datalist>
    </div>

    <div class="field">
     <label><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة</span></span></label>
     <select onchange="setGeneralReportFilter('status',this.value)">
      <option value="" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;All statuses&quot;]}">كل الحالات</option>
      <option value="open" ${salesReportState.status==='open'?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Quotation&quot;]}">عرض سعر</option>
      <option value="approved" ${salesReportState.status==='approved'?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Approved Quotation&quot;]}">عرض سعر موافق</option>
      <option value="cancelled" ${salesReportState.status==='cancelled'?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Canceled Quotation&quot;]}">عرض سعر ملغي</option>
     </select>
    </div>

    <div class="field">
     <label><span data-mosh-language-label="From Date"><span data-mosh-arabic-source>من تاريخ</span></span></label>
     <input type="date" value="${esc(salesReportState.dateFrom)}" onchange="setGeneralReportFilter('dateFrom',this.value)">
    </div>

    <div class="field">
     <label><span data-mosh-language-label="To Date"><span data-mosh-arabic-source>إلى تاريخ</span></span></label>
     <input type="date" value="${esc(salesReportState.dateTo)}" onchange="setGeneralReportFilter('dateTo',this.value)">
    </div>

    <div class="field">
     <label><span data-mosh-language-label="Total from"><span data-mosh-arabic-source>الإجمالي من</span></span></label>
     <input type="number" min="0" step="0.01" value="${esc(salesReportState.totalMin)}" placeholder="0" oninput="setGeneralReportFilter('totalMin',this.value)">
    </div>

    <div class="field">
     <label><span data-mosh-language-label="Total to"><span data-mosh-arabic-source>الإجمالي إلى</span></span></label>
     <input type="number" min="0" step="0.01" value="${esc(salesReportState.totalMax)}" placeholder="بدون حد" oninput="setGeneralReportFilter('totalMax',this.value)" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;بدون حد&quot;,&quot;No Limit&quot;]}">
    </div>

    <div class="field">
     <label><span data-mosh-language-label="Group by"><span data-mosh-arabic-source>تجميع حسب</span></span></label>
     <select onchange="setGeneralReportFilter('groupBy',this.value)">
      <option value="" ${!salesReportState.groupBy?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;No Grouping&quot;]}">بدون تجميع</option>
      <option value="customer" ${salesReportState.groupBy==='customer'?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Customer&quot;]}">العميل</option>
      <option value="salesperson" ${salesReportState.groupBy==='salesperson'?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Sales Representative&quot;]}">مندوب المبيعات</option>
      <option value="service" ${salesReportState.groupBy==='service'?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Service&quot;]}">الخدمة</option>
      <option value="status" ${salesReportState.groupBy==='status'?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Status&quot;]}">الحالة</option>
      <option value="salesTeam" ${salesReportState.groupBy==='salesTeam'?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Sales Team&quot;]}">فريق المبيعات</option>
      <option value="month" ${salesReportState.groupBy==='month'?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Month&quot;]}">الشهر</option>
     </select>
    </div>
   </div>

   <div class="sales-report-actions" style="margin-top:14px">
    <button class="btn primary" onclick="applyGeneralSalesReport()"><span data-mosh-language-label="Generate report"><span data-mosh-arabic-source>إنشاء التقرير</span></span></button>
    <button class="btn" onclick="resetGeneralSalesReport()"><span data-mosh-language-label="Clear criteria"><span data-mosh-arabic-source>مسح المعايير</span></span></button>
    <span class="muted"><span data-mosh-language-label="Use one or more criteria together."><span data-mosh-arabic-source>يمكنك استخدام معيار واحد أو عدة معايير معًا.</span></span></span>
   </div>
  </div>

  ${renderSmartReportMetrics(rows)}

  <div class="panel">
   <div class="toolbar" style="padding:10px 12px;margin:0">
    <div class="toolbar-left">
     <h3 style="margin:0"><span data-mosh-language-label="Report results"><span data-mosh-arabic-source>نتائج التقرير</span></span></h3>
     <span class="muted">${rows.length} <span data-mosh-language-label="Result"><span data-mosh-arabic-source>نتيجة</span></span></span>
    </div>
    <div class="toolbar-right">
     ${salesReportState.groupBy?`<span class="muted"><span data-mosh-language-label="Grouped by:"><span data-mosh-arabic-source>مجمّع حسب:</span></span> ${esc(generalReportGroupLabel(salesReportState.groupBy))}</span>`:''}
    </div>
   </div>
   ${renderGeneralReportRows(rows)}
  </div>`;}
function renderSalesReport(defaultType='customer',preserveType=false){const host=document.getElementById('salesDynamic');if(!host)return;currentSalesMode='salesreport';if(!preserveType){salesReportState.customer='';salesReportState.salesperson='';salesReportState.service='';salesReportState.salesTeam='';salesReportState.quoteNumber='';salesReportState.generalSearch='';salesReportState.totalMin='';salesReportState.totalMax='';salesReportState.groupBy='';if(defaultType==='salesperson'||defaultType==='service'||defaultType==='customer'){salesReportState.reportType=defaultType;salesReportState.lockedType=defaultType;}else{salesReportState.reportType='customer';salesReportState.lockedType='customer';}
salesReportState.query='';}
const candidates=getReportCandidates(salesReportState.reportType);const rows=filterSalesReportRows();const listId='smartReportCandidates';document.getElementById('crumb').innerHTML='<b><span data-mosh-language-label="Sales"><span data-mosh-arabic-source>قسم المبيعات</span></span></b> / إعداد التقارير';const placeholder={customer:'اكتب اسم العميل...',salesperson:'اكتب اسم مندوب المبيعات...',service:'اكتب اسم الخدمة...'
}[salesReportState.reportType];const fixedTitle={customer:'تقرير مبيعات حسب العميل',salesperson:'تقرير مبيعات حسب مندوب المبيعات',service:'تقرير مبيعات حسب الخدمة'
}[salesReportState.reportType];host.innerHTML=`
  <div class="toolbar">
   <div class="toolbar-left">
    <h2 style="margin:0">${esc(fixedTitle)}</h2>
    <span class="muted"><span data-mosh-language-label="Enter a name to display the report"><span data-mosh-arabic-source>اكتب الاسم لعرض التقرير مباشرة</span></span></span>
   </div>
   <div class="toolbar-right">
    <button class="btn" onclick="openSalesReportPreview()"><span data-mosh-language-label="Report Preview"><span data-mosh-arabic-source>معاينة التقرير</span></span></button>
    <button class="btn primary" onclick="printSalesReportPdf()"><span data-mosh-language-label="Export as PDF"><span data-mosh-arabic-source>تحويل إلى PDF</span></span></button>
   </div>
  </div>

  <div class="panel" style="margin-bottom:14px">
   <div class="smart-report-search" style="grid-template-columns:minmax(320px,1fr) auto">
    <div class="field">
     <label>${esc(reportTypeLabel(salesReportState.reportType))}</label>
     <input list="${listId}" value="${esc(salesReportState.query)}" placeholder="${esc(placeholder)}" oninput="setSmartReportQuery(this.value)" autocomplete="off">
     <datalist id="${listId}">
      ${candidates.map(v=>`<option value="${esc(v)}"></option>`).join('')}
     </datalist>
    </div>

    <div class="smart-report-actions">
     <button class="btn" onclick="resetSmartReport()"><span data-mosh-language-label="Clear"><span data-mosh-arabic-source>مسح</span></span></button>
    </div>
   </div>

   <div class="smart-report-hint">
    <span data-mosh-language-label="Type part of the name or select a full name from the suggestions. The report updates as you type."><span data-mosh-arabic-source>اكتب جزءًا من الاسم أو اختر الاسم الكامل من الاقتراحات. التقرير يتحدث مباشرة أثناء الكتابة.</span></span>
   </div>

   <div class="smart-report-secondary">
    <div class="field">
     <label><span data-mosh-language-label="From Date"><span data-mosh-arabic-source>من تاريخ</span></span></label>
     <input type="date" value="${esc(salesReportState.dateFrom)}" onchange="setSmartReportFilter('dateFrom',this.value)">
    </div>
    <div class="field">
     <label><span data-mosh-language-label="To Date"><span data-mosh-arabic-source>إلى تاريخ</span></span></label>
     <input type="date" value="${esc(salesReportState.dateTo)}" onchange="setSmartReportFilter('dateTo',this.value)">
    </div>
    <div class="field">
     <label><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة</span></span></label>
     <select onchange="setSmartReportFilter('status',this.value)">
      <option value="" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;All statuses&quot;]}">كل الحالات</option>
      <option value="open" ${salesReportState.status==='open'?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Quotation&quot;]}">عرض سعر</option>
      <option value="approved" ${salesReportState.status==='approved'?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Approved Quotation&quot;]}">عرض سعر موافق</option>
      <option value="cancelled" ${salesReportState.status==='cancelled'?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Canceled Quotation&quot;]}">عرض سعر ملغي</option>
     </select>
    </div>
   </div>
  </div>

  ${renderSmartReportMetrics(rows)}

  <div class="panel">
   <div class="toolbar" style="padding:10px 12px;margin:0">
    <div class="toolbar-left">
     <h3 style="margin:0">${esc(fixedTitle)}</h3>
     <span class="muted">${rows.length} <span data-mosh-language-label="Result"><span data-mosh-arabic-source>نتيجة</span></span></span>
    </div>
   </div>
   ${renderSmartReportRows(rows,'report_specific')}
  </div>`;}
const APP_LIST_DEFAULT_PAGE_SIZE=10;const APP_LIST_PAGE_SIZES=[10,20,30];const appListStates={};const appListSearchTimers={};function getAppListState(key){if(!appListStates[key])appListStates[key]={page:1,pageSize:APP_LIST_DEFAULT_PAGE_SIZE,search:''};return appListStates[key]}
function resetAppListPage(key){getAppListState(key).page=1}
function filterAndPageAppList(key,items,textFn=null){const st=getAppListState(key),source=Array.isArray(items)?items:[],query=String(st.search||'').trim().toLocaleLowerCase();let filtered=source;if(query&&typeof textFn==='function')filtered=source.filter(item=>String(textFn(item)||'').toLocaleLowerCase().includes(query));const total=filtered.length,totalPages=Math.max(1,Math.ceil(total/st.pageSize));if(st.page>totalPages)st.page=totalPages;if(st.page<1)st.page=1;const start=(st.page-1)*st.pageSize,end=Math.min(start+st.pageSize,total);return{items:filtered.slice(start,end),filtered,total,rawTotal:source.length,page:st.page,pageSize:st.pageSize,totalPages,start,end}}
function setAppListPage(key,page){getAppListState(key).page=Math.max(1,Number(page)||1);refreshPagedAppView(key)}
function setAppListPageSize(key,size){const st=getAppListState(key),parsed=Number(size)||APP_LIST_DEFAULT_PAGE_SIZE;st.pageSize=APP_LIST_PAGE_SIZES.includes(parsed)?parsed:APP_LIST_DEFAULT_PAGE_SIZE;st.page=1;refreshPagedAppView(key)}
function queueAppListSearch(key,value){const st=getAppListState(key);st.search=String(value||'');st.page=1;clearTimeout(appListSearchTimers[key]);appListSearchTimers[key]=setTimeout(()=>refreshPagedAppView(key),220)}
function clearAppListSearch(key){const st=getAppListState(key);st.search='';st.page=1;refreshPagedAppView(key)}
function appListPagerHtml(key,result,{search=true,placeholder='بحث...'}={}){const st=getAppListState(key),first=result.total?result.start+1:0,last=result.end;const label=(source,english)=>window.MoshLanguage?.markup(source,english)??esc(source);const filtered=result.rawTotal!==result.total;const range=label(`عرض ${first}-${last} من ${result.total}${filtered?` (من أصل ${result.rawTotal})`:'' }`,`Showing ${first}–${last} of ${result.total}${filtered?` (out of ${result.rawTotal})`:'' }`);return `<div class="app-list-performance-bar"><div class="app-list-performance-left">${search?`<input class="app-list-search" value="${esc(st.search||'')}" placeholder="${esc(placeholder)}"${window.MoshLanguage?.translatedAttributes("placeholder",placeholder)??""} oninput="queueAppListSearch('${esc(key)}',this.value)">${st.search?`<button class="btn" onclick="clearAppListSearch('${esc(key)}')">${label("مسح البحث")}</button>`:''}`:''}<span class="app-page-info">${range}</span></div><div class="app-list-performance-right"><span class="performance-note"><span data-mosh-language-label="Records per page"><span data-mosh-arabic-source>عدد السجلات بالصفحة</span></span></span><select class="app-page-size" onchange="setAppListPageSize('${esc(key)}',this.value)">${APP_LIST_PAGE_SIZES.map(n=>`<option value="${n}" ${st.pageSize===n?'selected':''}>${n}</option>`).join('')}</select><div class="app-pager"><button class="btn" ${result.page<=1?'disabled':''} onclick="setAppListPage('${esc(key)}',1)"><span data-mosh-language-label="First"><span data-mosh-arabic-source>الأولى</span></span></button><button class="btn" ${result.page<=1?'disabled':''} onclick="setAppListPage('${esc(key)}',${Math.max(1,result.page-1)})"><span data-mosh-language-label="Previous"><span data-mosh-arabic-source>السابق</span></span></button><span class="app-pager-page">${label(`صفحة ${result.page} / ${result.totalPages}`,`Page ${result.page} of ${result.totalPages}`)}</span><button class="btn" ${result.page>=result.totalPages?'disabled':''} onclick="setAppListPage('${esc(key)}',${Math.min(result.totalPages,result.page+1)})"><span data-mosh-language-label="Next"><span data-mosh-arabic-source>التالي</span></span></button><button class="btn" ${result.page>=result.totalPages?'disabled':''} onclick="setAppListPage('${esc(key)}',${result.totalPages})"><span data-mosh-language-label="Last"><span data-mosh-arabic-source>الأخيرة</span></span></button></div></div></div>`}
function refreshPagedAppView(key){if(key==='marketing_follow_up')return document.dispatchEvent(new Event('mosh:page-follow-up'));if(key==='purchase_requests')return renderSupportRequestsPage('purchase');if(key==='logistics_requests')return renderSupportRequestsPage('logistics');if(key==='hr_staff')return renderStaffWorkflowConfig();if(key.startsWith('prod_')){const m=key.match(/^prod_([^_]+)_(distribution|running|personal)$/);if(m){return m[2]==='distribution'?renderProductiveDistributionBoard(m[1]):renderProductiveRunningTasks(m[1])}}if(key==='quotes')return renderQuotationList(false);if(key==='orders')return renderOrdersList(false);if(key==='cancelledquotes')return renderCancelledQuotesList(false);if(key==='customers')return salesList('customergroup');if(key==='editcustomers')return renderEditCustomerList();if(key==='services')return renderServiceList();if(key==='editservices')return renderEditServiceList();if(key==='servicecontracts')return renderServiceContracts();if(key==='alltasks')return renderAllTasks();if(key==='billingtasks')return renderBillingTasks();if(key==='invoices')return renderInvoices();if(key==='archive_tasks')return renderArchivedTasks();if(key==='archive')return renderArchive();if(key==='report_general')return renderGeneralSalesReport(true);if(key==='report_specific')return renderSalesReport(salesReportState.reportType,true);if(key.startsWith('dept|')){const parts=key.split('|'),containerId=parts[1]||'',department=decodeURIComponent(parts.slice(2).join('|')||'');return renderDepartmentTasks(department,containerId)}}
function salesList(type){if(['newcustomer','editcustomer'].includes(type)&&!hasPermission(type==='newcustomer'?'createCustomers':'editCustomers')){alert((window.MoshLanguage?window.MoshLanguage.uiPlain(window.MoshLanguage.uiTemplate(["حسابك لا يملك صلاحية "," العملاء."],"Your account doesn't have permission to [MOSH0] customers.",[(((type==='newcustomer')?(window.MoshLanguage.uiCaption('إضافة',"Add")):(window.MoshLanguage.uiCaption('تعديل',"Edit"))))])):('حسابك لا يملك صلاحية '+(type==='newcustomer'?'إضافة':'تعديل')+' العملاء.')));return;}document.querySelectorAll('.dropdown').forEach(d=>d.classList.remove('show'));currentSalesMode=type;if(type==='quotes'){renderQuotationList();return}
if(type==='orders'){renderOrdersList();return}
if(type==='cancelledquotes'){renderCancelledQuotesList();return}
const names={teams:'فرق المبيعات',customers:'العملاء',customergroup:'قائمة العملاء',newcustomer:'إضافة عميل جديد',editcustomer:'تعديل معلومات عميل',newservice:'إضافة خدمة',editservice:'تعديل خدمة',servicelist:'قائمة الخدمات',salesreport:'إعداد تقرير مبيعات معيّن',customerreport:'تقرير حسب العملاء',salespeople:'تقرير حسب مندوبي المبيعات',productsreport:'تقرير حسب الخدمات',newsalesperson:'إضافة مندوب مبيعات',quotetemplates:'خيارات قوالب عرض السعر',servicecontracts:'عقد بيع خدمات موش غروب',salesteamscfg:'فرق المبيعات'};document.getElementById('crumb').innerHTML='<b><span data-mosh-language-label="Sales"><span data-mosh-arabic-source>قسم المبيعات</span></span></b> / '+taskViewMarkup(names[type]||'المبيعات');const isCustomerTool=type==='newcustomer'||type==='editcustomer'||type==='newservice'||type==='editservice'||type==='servicelist';if(type==='newsalesperson'){renderNewSalespersonForm();return;}
if(type==='quotetemplates'){renderQuoteTemplatesConfig();return;}
if(type==='servicecontracts'){renderServiceContracts();return;}
if(type==='salesteamscfg'){renderSalesTeamsConfig();return;}
if(type==='newcustomer'){renderNewCustomerForm();return;}
if(type==='editcustomer'){renderEditCustomerList();return;}
if(type==='newservice'){renderNewServiceForm();return;}
if(type==='editservice'){renderEditServiceList();return;}
if(type==='servicelist'){renderServiceList();return;}
if(type==='salesreport'){renderGeneralSalesReport();return;}
if(type==='customerreport'){renderSalesReport('customer');return;}
if(type==='salespeople'){renderSalesReport('salesperson');return;}
if(type==='productsreport'){renderSalesReport('service');return;}
if(type==='customergroup'){const allCustomers=(customersCatalog||[]).filter(c=>c.active!==false),result=filterAndPageAppList('customers',allCustomers,c=>[c.name,c.legalName,c.contact,c.phone,c.whatsapp,c.email,c.city,c.salesperson,c.source].join(' ')),customers=result.items;document.getElementById('salesDynamic').innerHTML=`<div class="panel"><div class="toolbar" style="padding:12px;margin:0"><div class="toolbar-left"><h3 style="margin:0"><span data-mosh-language-label="Customers"><span data-mosh-arabic-source>قائمة العملاء</span></span></h3>${window.MoshCustomerContacts?.button()||''}<button type="button" class="btn" onclick="MoshR29.openCustomers('archived')"><span data-mosh-language-label="Former customers"><span data-mosh-arabic-source>عملاء سابقون</span></span></button><span class="muted">${result.total} <span data-mosh-language-label="Customer"><span data-mosh-arabic-source>عميل</span></span></span></div></div>${customers.length?`<table class="list-table"><thead><tr><th><span data-mosh-language-label="Order"><span data-mosh-arabic-source>تسلسل</span></span></th><th><span data-mosh-language-label="Customer name"><span data-mosh-arabic-source>اسم العميل</span></span></th></tr></thead><tbody>${customers.map((c,i)=>`<tr onclick="renderCustomerDetails('${esc(c.id||'')}')" style="cursor:pointer"><td>${result.start+i+1}</td><td><div class="customer-list-name">${esc(MoshCustomerNames36.display(c)||'—')}</div></td></tr>`).join('')}</tbody></table>`:`<div class="empty"><span data-mosh-language-label="No customers match the search."><span data-mosh-arabic-source>لا يوجد عملاء مطابقين.</span></span></div>`}${appListPagerHtml('customers',result,{placeholder:'بحث باسم العميل أو جهة التواصل...'})}</div>`;return;}
document.getElementById('salesDynamic').innerHTML=`
 <div class="panel">
  <div class="toolbar" style="padding:12px;margin:0">
   <div class="toolbar-left">
    ${isCustomerTool?'':`<button class="btn primary"><span data-mosh-language-label="+ New"><span data-mosh-arabic-source>+ جديد</span></span></button>`}
    <h3 style="margin:0">${taskViewMarkup(names[type]||'المبيعات')}</h3>
   </div>
  </div>
  <div class="empty">${(window.MoshLanguage?window.MoshLanguage.uiHtml(window.MoshLanguage.uiCaption('القسم مُدرج في الهيكل التنظيمي. ستُستكمل تفاصيله في المرحلة المخصصة له.',"This department is listed in the organization chart. More details will be added in its designated phase.")):('القسم مُدرج في الهيكل التنظيمي. ستُستكمل تفاصيله في المرحلة المخصصة له.'))}</div>
 </div>`;}
function nextConfigId(list,prefix){let max=0;(list||[]).forEach(item=>{const m=String(item.id||'').match(/(\d+)$/);if(m)max=Math.max(max,Number(m[1])||0);});return prefix+'/'+String(max+1).padStart(5,'0');}
function activeSalespeople(){return(state.salespeople||[]).filter(p=>p.active!==false);}
function activeSalesTeams(){return(state.salesTeamsCfg||[]).filter(t=>t.active!==false);}
function quoteTemplateStyleLabel(style){return{official:'رسمي',compact:'مختصر',detailed:'تفصيلي'}[style]||'رسمي';}
function defaultQuoteTemplate(){return activeQuoteTemplates().find(t=>t.isDefault)||activeQuoteTemplates()[0]||null;}
function getQuoteTemplateOption(name){return(state.quoteTemplates||[]).find(t=>t.name===name)||defaultQuoteTemplate();}
function quoteTemplateSelectOptions(selected){return `<option value="" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;No template&quot;]}">بدون قالب</option>`+activeQuoteTemplates().map(t=>`<option value="${esc(t.name)}" ${String(selected||'')===String(t.name)?'selected':''}>${esc(t.name)} — ${esc(quoteTemplateStyleLabel(t.style))}${t.isDefault?' ★':''}</option>`).join('');}
function activeQuoteTemplates(){return(state.quoteTemplates||[]).filter(t=>t.active!==false);}
function salespersonDatalistOptions(){return activeSalespeople().map(p=>`<option value="${esc(p.name||'')}"></option>`).join('');}
function salesTeamDatalistOptions(){return activeSalesTeams().map(t=>`<option value="${esc(t.name||'')}"></option>`).join('');}
function quoteTemplateDatalistOptions(){return activeQuoteTemplates().map(t=>`<option value="${esc(t.name||'')}"></option>`).join('');}
function renderNewSalespersonForm(){const host=document.getElementById('salesDynamic');if(!host)return;document.getElementById('crumb').innerHTML='<b><span data-mosh-language-label="Sales"><span data-mosh-arabic-source>قسم المبيعات</span></span></b> / التهيئة / إضافة مندوب مبيعات';const teams=activeSalesTeams();host.innerHTML=`
  <div class="toolbar">
   <div class="toolbar-left">
    <h2 style="margin:0"><span data-mosh-language-label="Add Sales Representative"><span data-mosh-arabic-source>إضافة مندوب مبيعات</span></span></h2>
    <span class="muted"><span data-mosh-language-label="Set up sales representatives for quotations and reports"><span data-mosh-arabic-source>تعريف المندوب لاستخدامه بعروض الأسعار والتقارير</span></span></span>
   </div>
  </div>

  <div class="panel">
   <div class="customer-form-section" style="margin-top:0">
    <h4><span data-mosh-language-label="Sales representative details"><span data-mosh-arabic-source>بيانات المندوب</span></span></h4>
    <div class="customer-form-grid">
     <div class="field">
      <label><span data-mosh-language-label="Sales representative name"><span data-mosh-arabic-source>اسم المندوب</span></span> <span class="customer-required">*</span></label>
      <input id="cfgSalespersonName" placeholder="الاسم الكامل" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;الاسم الكامل&quot;,&quot;Full Name&quot;]}">
     </div>
     <div class="field">
      <label><span data-mosh-language-label="Job Title"><span data-mosh-arabic-source>المسمى الوظيفي</span></span></label>
      <input id="cfgSalespersonJobTitle" value="مندوب مبيعات">
     </div>
     <div class="field">
      <label><span data-mosh-language-label="Phone number"><span data-mosh-arabic-source>رقم الهاتف</span></span></label>
      <input id="cfgSalespersonPhone" placeholder="+963 ...">
     </div>
     <div class="field">
      <label><span data-mosh-language-label="Email"><span data-mosh-arabic-source>البريد الإلكتروني</span></span></label>
      <input id="cfgSalespersonEmail" type="email" placeholder="name@moshgroup.com">
     </div>
     <div class="field">
      <label><span data-mosh-language-label="Sales team"><span data-mosh-arabic-source>فريق المبيعات</span></span></label>
      <select id="cfgSalespersonTeam">
       <option value="" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Unspecified&quot;]}">بدون تحديد</option>
       ${teams.map(t=>`<option value="${esc(t.name)}">${esc(t.name)}</option>`).join('')}
      </select>
     </div>
     <div class="field">
      <label><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة</span></span></label>
      <select id="cfgSalespersonActive">
       <option value="1" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Active&quot;]}">نشط</option>
       <option value="0" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Inactive&quot;]}">غير نشط</option>
      </select>
     </div>
     <div class="field" style="grid-column:1/-1">
      <label><span data-mosh-language-label="Internal notes"><span data-mosh-arabic-source>ملاحظات داخلية</span></span></label>
      <textarea id="cfgSalespersonNotes" rows="4"></textarea>
     </div>
    </div>
   </div>
   <div class="customer-form-actions">
    <button class="btn primary" onclick="saveSalespersonConfig()"><span data-mosh-language-label="Save sales representative"><span data-mosh-arabic-source>حفظ المندوب</span></span></button>
    <button class="btn" onclick="renderNewSalespersonForm()"><span data-mosh-language-label="Clear fields"><span data-mosh-arabic-source>تفريغ الحقول</span></span></button>
   </div>
  </div>

  <div class="panel" style="margin-top:14px">
   <div class="toolbar" style="padding:12px;margin:0">
    <div class="toolbar-left">
     <h3 style="margin:0"><span data-mosh-language-label="Existing sales representatives"><span data-mosh-arabic-source>المندوبون الموجودون</span></span></h3>
     <span class="muted">${(state.salespeople||[]).length} <span data-mosh-language-label="Sales representative"><span data-mosh-arabic-source>مندوب</span></span></span>
    </div>
   </div>
   ${(state.salespeople||[]).length?`
   <table class="list-table">
    <thead><tr><th><span data-mosh-language-label="Name"><span data-mosh-arabic-source>الاسم</span></span></th><th><span data-mosh-language-label="Job Title"><span data-mosh-arabic-source>المسمى</span></span></th><th><span data-mosh-language-label="Team"><span data-mosh-arabic-source>الفريق</span></span></th><th><span data-mosh-language-label="Phone"><span data-mosh-arabic-source>الهاتف</span></span></th><th><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة</span></span></th><th></th></tr></thead>
    <tbody>${(state.salespeople||[]).map(p=>`
     <tr>
      <td><b>${esc(p.name||'—')}</b></td>
      <td>${esc(p.jobTitle||'—')}</td>
      <td>${esc(p.salesTeam||'—')}</td>
      <td>${esc(p.phone||'—')}</td>
      <td>${(window.MoshLanguage?window.MoshLanguage.uiHtml(((p.active===false)?(window.MoshLanguage.uiCaption('غير نشط',"Inactive")):(window.MoshLanguage.uiCaption('نشط',"Active")))):(p.active===false?'غير نشط':'نشط'))}</td><td><button class="btn danger" onclick="deleteSalespersonConfig('${esc(p.id)}')"><span data-mosh-language-label="Delete"><span data-mosh-arabic-source>حذف</span></span></button></td>
     </tr>`).join('')}</tbody>
   </table>`:`<div class="empty"><span data-mosh-language-label="No sales representatives have been added yet."><span data-mosh-arabic-source>لا يوجد مندوبون مضافون حتى الآن.</span></span></div>`}
  </div>`;document.getElementById('cfgSalespersonName')?.focus();}
function saveSalespersonConfig(){const get=id=>document.getElementById(id);const name=(get('cfgSalespersonName')?.value||'').trim();const email=(get('cfgSalespersonEmail')?.value||'').trim();if(!name){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('اسم مندوب المبيعات إجباري.'))??(window.MoshLanguage.uiCaption('اسم مندوب المبيعات إجباري.',"The name of the sales rep is mandatory.")))):(window.MoshLanguage?.english('اسم مندوب المبيعات إجباري.') ?? 'اسم مندوب المبيعات إجباري.'))));get('cfgSalespersonName')?.focus();return;}
const duplicate=(state.salespeople||[]).find(p=>String(p.name||'').trim().toLocaleLowerCase()===name.toLocaleLowerCase());if(duplicate){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('هذا المندوب موجود مسبقًا.'))??(window.MoshLanguage.uiCaption('هذا المندوب موجود مسبقًا.',"This delegate already exists.")))):(window.MoshLanguage?.english('هذا المندوب موجود مسبقًا.') ?? 'هذا المندوب موجود مسبقًا.'))));return;}
if(email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('البريد الإلكتروني غير صحيح.'))??(window.MoshLanguage.uiCaption('البريد الإلكتروني غير صحيح.',"The email address is invalid.")))):(window.MoshLanguage?.english('البريد الإلكتروني غير صحيح.') ?? 'البريد الإلكتروني غير صحيح.'))));get('cfgSalespersonEmail')?.focus();return;}
const salesperson={id:nextConfigId(state.salespeople,'SP'),name,jobTitle:(get('cfgSalespersonJobTitle')?.value||'').trim()||'مندوب مبيعات',phone:(get('cfgSalespersonPhone')?.value||'').trim(),email,salesTeam:get('cfgSalespersonTeam')?.value||'',active:get('cfgSalespersonActive')?.value!=='0',notes:(get('cfgSalespersonNotes')?.value||'').trim(),createdAt:new Date().toISOString(),createdBy:currentUserDisplayName()
};pushAppUndo();state.salespeople.push(salesperson);if(salesperson.salesTeam){const team=(state.salesTeamsCfg||[]).find(t=>t.name===salesperson.salesTeam);if(team){if(!Array.isArray(team.members))team.members=[];if(!team.members.includes(salesperson.name))team.members.push(salesperson.name);}
}
save();renderNewSalespersonForm();}
async function deleteSalespersonConfig(id){const person=(state.salespeople||[]).find(p=>String(p.id)===String(id));if(!person||!confirm(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('حذف مندوب المبيعات؟'))??(window.MoshLanguage.uiCaption('حذف مندوب المبيعات؟',"Delete sales rep?")))):(window.MoshLanguage?.english('حذف مندوب المبيعات؟') ?? 'حذف مندوب المبيعات؟')))))return;pushAppUndo();state.salespeople=state.salespeople.filter(p=>String(p.id)!==String(id));(state.salesTeamsCfg||[]).forEach(t=>{t.members=(t.members||[]).filter(n=>n!==person.name);if(t.leader===person.name)t.leader='';});try{await save();}catch(_){return;}renderNewSalespersonForm();}
function renderQuoteTemplatesConfig(){const host=document.getElementById('salesDynamic');if(!host)return;const templates=state.quoteTemplates||[];document.getElementById('crumb').innerHTML='<b><span data-mosh-language-label="Sales"><span data-mosh-arabic-source>قسم المبيعات</span></span></b> / التهيئة / خيارات قوالب عرض السعر';host.innerHTML=`
  <div class="toolbar">
   <div class="toolbar-left">
    <h2 style="margin:0"><span data-mosh-language-label="Quotation Template Options"><span data-mosh-arabic-source>خيارات قوالب عرض السعر</span></span></h2>
    <span class="muted"><span data-mosh-language-label="Quotation template options are available when editing a quotation. You can choose a default."><span data-mosh-arabic-source>خيارات جاهزة تظهر داخل عرض السعر ويمكن تحديد قالب افتراضي</span></span></span>
   </div>
  </div>

  <div class="panel">
   <div class="customer-form-section" style="margin-top:0">
    <h4><span data-mosh-language-label="Add template option"><span data-mosh-arabic-source>إضافة خيار قالب</span></span></h4>
    <div class="customer-form-grid">
     <div class="field"><label><span data-mosh-language-label="Option name"><span data-mosh-arabic-source>اسم الخيار</span></span> <span class="customer-required">*</span></label><input id="cfgTemplateName" placeholder="مثال: عرض رسمي للشركات" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;مثال: عرض رسمي للشركات&quot;,&quot;Example: Formal corporate quotation&quot;]}"></div>
     <div class="field"><label><span data-mosh-language-label="Template style"><span data-mosh-arabic-source>شكل القالب</span></span></label><select id="cfgTemplateStyle"><option value="official" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Official&quot;]}">رسمي</option><option value="compact" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Summary&quot;]}">مختصر</option><option value="detailed" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Detailed&quot;]}">تفصيلي</option></select></div>
     <div class="field"><label><span data-mosh-language-label="Default validity period"><span data-mosh-arabic-source>مدة الصلاحية الافتراضية</span></span></label><input id="cfgTemplateValidity" type="number" min="0" step="1" placeholder="عدد الأيام" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;عدد الأيام&quot;,&quot;Number of days&quot;]}"></div>
     <div class="field"><label><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة</span></span></label><select id="cfgTemplateActive"><option value="1" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Active&quot;]}">نشط</option><option value="0" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Inactive&quot;]}">غير نشط</option></select></div>
     <div class="field"><label><span data-mosh-language-label="Default template"><span data-mosh-arabic-source>القالب الافتراضي</span></span></label><select id="cfgTemplateDefault"><option value="0" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;No&quot;]}">لا</option><option value="1" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Yes&quot;]}">نعم</option></select></div>
     <div class="field" style="grid-column:1/-1"><label><span data-mosh-language-label="Default closing text"><span data-mosh-arabic-source>نص ختامي افتراضي</span></span></label><textarea id="cfgTemplateNotes" rows="4"></textarea></div>
    </div>
   </div>
   <div class="customer-form-actions"><button class="btn primary" onclick="saveQuoteTemplateConfig()"><span data-mosh-language-label="Save template option"><span data-mosh-arabic-source>حفظ خيار القالب</span></span></button></div>
  </div>

  <div class="panel" style="margin-top:14px">
   <div class="toolbar" style="padding:12px;margin:0"><div class="toolbar-left"><h3 style="margin:0"><span data-mosh-language-label="Existing options"><span data-mosh-arabic-source>الخيارات الموجودة</span></span></h3><span class="muted">${templates.length} <span data-mosh-language-label="Option"><span data-mosh-arabic-source>خيار</span></span></span></div></div>
   <div class="quote-template-cards" style="padding:12px">
    ${templates.map(t=>`
     <div class="quote-template-card ${t.isDefault?'default':''}">
      <h4>${esc(t.name||'—')}</h4>
      <div style="margin-bottom:10px">
       <span class="quote-template-badge">${esc(quoteTemplateStyleLabel(t.style))}</span>
       ${t.isDefault?'<span class="quote-template-badge gold"><span data-mosh-language-label="Default"><span data-mosh-arabic-source>افتراضي</span></span></span>':''}
       <span class="quote-template-badge">${(window.MoshLanguage?window.MoshLanguage.uiHtml(((t.active===false)?(window.MoshLanguage.uiCaption('غير نشط',"Inactive")):(window.MoshLanguage.uiCaption('نشط',"Active")))):(t.active===false?'غير نشط':'نشط'))}</span>
      </div>
      <div class="muted" style="font-size:12px">${t.validityDays?taskViewMarkup('صلاحية: '+t.validityDays+' يوم','Valid for '+t.validityDays+(Number(t.validityDays)===1?' day':' days')):''}</div>
      <div style="display:flex;gap:7px;margin-top:12px;flex-wrap:wrap">
       ${!t.isDefault&&t.active!==false?`<button class="btn" onclick="setDefaultQuoteTemplate('${esc(t.id)}')"><span data-mosh-language-label="Set as Default"><span data-mosh-arabic-source>تعيين افتراضي</span></span></button>`:''}
       <button class="btn" onclick="toggleQuoteTemplateActive('${esc(t.id)}')">${(window.MoshLanguage?window.MoshLanguage.uiHtml(((t.active===false)?(window.MoshLanguage.uiCaption('تفعيل',"Enable")):(window.MoshLanguage.uiCaption('إيقاف',"Disable")))):(t.active===false?'تفعيل':'إيقاف'))}</button>
       <button class="btn danger" onclick="deleteQuoteTemplateConfig('${esc(t.id)}')"><span data-mosh-language-label="Delete"><span data-mosh-arabic-source>حذف</span></span></button>
      </div>
     </div>`).join('')}
   </div>
  </div>`;}
function saveQuoteTemplateConfig(){const get=id=>document.getElementById(id);const name=(get('cfgTemplateName')?.value||'').trim();if(!name){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('اسم خيار القالب إجباري.'))??(window.MoshLanguage.uiCaption('اسم خيار القالب إجباري.',"The name of the coroner's choice is mandatory.")))):(window.MoshLanguage?.english('اسم خيار القالب إجباري.') ?? 'اسم خيار القالب إجباري.'))));return}
if((state.quoteTemplates||[]).some(t=>String(t.name||'').trim().toLocaleLowerCase()===name.toLocaleLowerCase())){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('يوجد خيار قالب بهذا الاسم مسبقًا.'))??(window.MoshLanguage.uiCaption('يوجد خيار قالب بهذا الاسم مسبقًا.',"There's a choice that's already in that name.")))):(window.MoshLanguage?.english('يوجد خيار قالب بهذا الاسم مسبقًا.') ?? 'يوجد خيار قالب بهذا الاسم مسبقًا.'))));return;}
const makeDefault=get('cfgTemplateDefault')?.value==='1';pushAppUndo();if(makeDefault)(state.quoteTemplates||[]).forEach(t=>t.isDefault=false);state.quoteTemplates.push({id:nextConfigId(state.quoteTemplates,'QTPL'),name,style:get('cfgTemplateStyle')?.value||'official',validityDays:(get('cfgTemplateValidity')?.value||'').trim(),defaultNotes:(get('cfgTemplateNotes')?.value||'').trim(),isDefault:makeDefault,active:get('cfgTemplateActive')?.value!=='0',createdAt:new Date().toISOString(),createdBy:currentUserDisplayName()
});if(!(state.quoteTemplates||[]).some(t=>t.isDefault&&t.active!==false)){const first=(state.quoteTemplates||[]).find(t=>t.active!==false);if(first)first.isDefault=true;}
save();renderQuoteTemplatesConfig();}
async function deleteQuoteTemplateConfig(id){const t=(state.quoteTemplates||[]).find(x=>String(x.id)===String(id));if(!t||!confirm(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('حذف خيار قالب عرض السعر؟'))??(window.MoshLanguage.uiCaption('حذف خيار قالب عرض السعر؟',"Delete the price-shaped option?")))):(window.MoshLanguage?.english('حذف خيار قالب عرض السعر؟') ?? 'حذف خيار قالب عرض السعر؟')))))return;pushAppUndo();state.quoteTemplates=state.quoteTemplates.filter(x=>String(x.id)!==String(id));if(t.isDefault){const first=state.quoteTemplates.find(x=>x.active!==false);if(first)first.isDefault=true;}try{await save();}catch(_){return;}renderQuoteTemplatesConfig();}
function setDefaultQuoteTemplate(id){const t=(state.quoteTemplates||[]).find(x=>String(x.id)===String(id));if(!t||t.active===false)return;pushAppUndo();(state.quoteTemplates||[]).forEach(x=>x.isDefault=String(x.id)===String(id));save();renderQuoteTemplatesConfig();}
function toggleQuoteTemplateActive(id){const t=(state.quoteTemplates||[]).find(x=>String(x.id)===String(id));if(!t)return;pushAppUndo();t.active=t.active===false;if(t.active===false&&t.isDefault){t.isDefault=false;const first=(state.quoteTemplates||[]).find(x=>x.active!==false&&String(x.id)!==String(id));if(first)first.isDefault=true;}
save();renderQuoteTemplatesConfig();}
function renderSalesTeamsConfig(){const host=document.getElementById('salesDynamic');if(!host)return;document.getElementById('crumb').innerHTML='<b><span data-mosh-language-label="Sales"><span data-mosh-arabic-source>قسم المبيعات</span></span></b> / التهيئة / فرق المبيعات';const people=activeSalespeople();host.innerHTML=`
  <div class="toolbar">
   <div class="toolbar-left">
    <h2 style="margin:0"><span data-mosh-language-label="Sales teams"><span data-mosh-arabic-source>فرق المبيعات</span></span></h2>
    <span class="muted"><span data-mosh-language-label="Create a team and assign its lead and members"><span data-mosh-arabic-source>إنشاء فريق وتحديد قائده وأعضائه</span></span></span>
   </div>
  </div>

  <div class="panel">
   <div class="customer-form-section" style="margin-top:0">
    <h4><span data-mosh-language-label="Add sales team"><span data-mosh-arabic-source>إضافة فريق مبيعات</span></span></h4>
    <div class="customer-form-grid">
     <div class="field">
      <label><span data-mosh-language-label="Team name"><span data-mosh-arabic-source>اسم الفريق</span></span> <span class="customer-required">*</span></label>
      <input id="cfgTeamName" placeholder="مثال: فريق الشركات" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;مثال: فريق الشركات&quot;,&quot;Example: Corporate team&quot;]}">
     </div>
     <div class="field">
      <label><span data-mosh-language-label="Team lead"><span data-mosh-arabic-source>قائد الفريق</span></span></label>
      <select id="cfgTeamLeader">
       <option value="" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Unspecified&quot;]}">بدون تحديد</option>
       ${people.map(p=>`<option value="${esc(p.name)}">${esc(p.name)}</option>`).join('')}
      </select>
     </div>
     <div class="field">
      <label><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة</span></span></label>
      <select id="cfgTeamActive"><option value="1" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Active&quot;]}">نشط</option><option value="0" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Inactive&quot;]}">غير نشط</option></select>
     </div>
     <div class="field" style="grid-column:1/-1">
      <label><span data-mosh-language-label="Team members"><span data-mosh-arabic-source>أعضاء الفريق</span></span></label>
      <select id="cfgTeamMembers" multiple size="${Math.max(4,Math.min(8,people.length||4))}">
       ${people.map(p=>`<option value="${esc(p.name)}">${esc(p.name)}</option>`).join('')}
      </select>
      <div class="muted" style="font-size:11px;margin-top:5px"><span data-mosh-language-label="You can select more than one sales representative."><span data-mosh-arabic-source>يمكن اختيار أكثر من مندوب.</span></span></div>
     </div>
     <div class="field" style="grid-column:1/-1">
      <label><span data-mosh-language-label="Internal notes"><span data-mosh-arabic-source>ملاحظات داخلية</span></span></label>
      <textarea id="cfgTeamNotes" rows="4"></textarea>
     </div>
    </div>
   </div>
   <div class="customer-form-actions"><button class="btn primary" onclick="saveSalesTeamConfig()"><span data-mosh-language-label="Save team"><span data-mosh-arabic-source>حفظ الفريق</span></span></button></div>
  </div>

  <div class="panel" style="margin-top:14px">
   <div class="toolbar" style="padding:12px;margin:0">
    <div class="toolbar-left"><h3 style="margin:0"><span data-mosh-language-label="Existing teams"><span data-mosh-arabic-source>الفرق الموجودة</span></span></h3><span class="muted">${(state.salesTeamsCfg||[]).length} <span data-mosh-language-label="Team"><span data-mosh-arabic-source>فريق</span></span></span></div>
   </div>
   ${(state.salesTeamsCfg||[]).length?`
   <table class="list-table">
    <thead><tr><th><span data-mosh-language-label="Team name"><span data-mosh-arabic-source>اسم الفريق</span></span></th><th><span data-mosh-language-label="Team lead"><span data-mosh-arabic-source>قائد الفريق</span></span></th><th><span data-mosh-language-label="Member count"><span data-mosh-arabic-source>عدد الأعضاء</span></span></th><th><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة</span></span></th><th></th></tr></thead>
    <tbody>${(state.salesTeamsCfg||[]).map(t=>`
     <tr><td><b>${esc(t.name||'—')}</b></td><td>${esc(t.leader||'—')}</td><td>${Array.isArray(t.members)?t.members.length:0}</td><td>${(window.MoshLanguage?window.MoshLanguage.uiHtml(((t.active===false)?(window.MoshLanguage.uiCaption('غير نشط',"Inactive")):(window.MoshLanguage.uiCaption('نشط',"Active")))):(t.active===false?'غير نشط':'نشط'))}</td><td><button class="btn danger" onclick="deleteSalesTeamConfig('${esc(t.id)}')"><span data-mosh-language-label="Delete"><span data-mosh-arabic-source>حذف</span></span></button></td></tr>
    `).join('')}</tbody>
   </table>`:`<div class="empty"><span data-mosh-language-label="No sales teams have been added yet."><span data-mosh-arabic-source>لا يوجد فرق مبيعات مضافة حتى الآن.</span></span></div>`}
  </div>`;document.getElementById('cfgTeamName')?.focus();}
function saveSalesTeamConfig(){const get=id=>document.getElementById(id);const name=(get('cfgTeamName')?.value||'').trim();if(!name){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('اسم فريق المبيعات إجباري.'))??(window.MoshLanguage.uiCaption('اسم فريق المبيعات إجباري.',"The sales team's name is mandatory.")))):(window.MoshLanguage?.english('اسم فريق المبيعات إجباري.') ?? 'اسم فريق المبيعات إجباري.'))));get('cfgTeamName')?.focus();return;}
const duplicate=(state.salesTeamsCfg||[]).find(t=>String(t.name||'').trim().toLocaleLowerCase()===name.toLocaleLowerCase());if(duplicate){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('يوجد فريق مبيعات بهذا الاسم مسبقًا.'))??(window.MoshLanguage.uiCaption('يوجد فريق مبيعات بهذا الاسم مسبقًا.',"There's a sales team in that name already.")))):(window.MoshLanguage?.english('يوجد فريق مبيعات بهذا الاسم مسبقًا.') ?? 'يوجد فريق مبيعات بهذا الاسم مسبقًا.'))));return;}
const members=[...(get('cfgTeamMembers')?.selectedOptions||[])].map(o=>o.value);const leader=get('cfgTeamLeader')?.value||'';if(leader && !members.includes(leader))members.unshift(leader);const team={id:nextConfigId(state.salesTeamsCfg,'TEAM'),name,leader,members,active:get('cfgTeamActive')?.value!=='0',notes:(get('cfgTeamNotes')?.value||'').trim(),createdAt:new Date().toISOString(),createdBy:currentUserDisplayName()
};pushAppUndo();state.salesTeamsCfg.push(team);(state.salespeople||[]).forEach(p=>{if(members.includes(p.name))p.salesTeam=name;});save();renderSalesTeamsConfig();}
async function deleteSalesTeamConfig(id){const team=(state.salesTeamsCfg||[]).find(t=>String(t.id)===String(id));if(!team||!confirm(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('حذف فريق المبيعات؟'))??(window.MoshLanguage.uiCaption('حذف فريق المبيعات؟',"Delete the sales team?")))):(window.MoshLanguage?.english('حذف فريق المبيعات؟') ?? 'حذف فريق المبيعات؟')))))return;pushAppUndo();state.salesTeamsCfg=state.salesTeamsCfg.filter(t=>String(t.id)!==String(id));(state.salespeople||[]).forEach(p=>{if(p.salesTeam===team.name)p.salesTeam='';});try{await save();}catch(_){return;}renderSalesTeamsConfig();}
let workingServiceContract=null;let currentServiceContractId=null;function nextServiceContractNumber(){let max=0;(state.serviceContracts||[]).forEach(c=>{const m=String(c.contractNumber||c.id||'').match(/(\d+)$/);if(m)max=Math.max(max,Number(m[1])||0);});return 'MSC/'+String(max+1).padStart(5,'0');}
function blankServiceContract(){const n=nextServiceContractNumber();return{id:n,contractNumber:n,contractTitle:'عقد بيع خدمات MOSH GROUP',customer:'',customerRepresentative:'',customerRepresentativeTitle:'',moshRepresentative:currentUserDisplayName(),status:'draft',startDate:'',endDate:'',autoRenew:false,renewalPeriod:'سنة',noticeDays:'30',currency:'USD',billingCycle:'شهري',paymentDueDays:'30',taxRate:0,lines:[],scopeText:'يحدد هذا العقد نطاق الخدمات التي تقدمها MOSH GROUP للعميل وفق الخدمات والمخرجات المعتمدة والمبينة في هذا العقد.',moshObligations:'تلتزم MOSH GROUP بتنفيذ الخدمات المتفق عليها بمهنية وضمن النطاق والمدة المحددين، وإبلاغ العميل بأي مستجدات جوهرية تؤثر على التنفيذ.',clientObligations:'يلتزم العميل بتوفير المعلومات والاعتمادات والموافقات اللازمة للتنفيذ في الوقت المناسب، وسداد المستحقات وفق الآلية المتفق عليها.',confidentiality:'يلتزم الطرفان بالمحافظة على سرية المعلومات والملفات والبيانات غير المتاحة للعامة التي يتم تبادلها بسبب هذا العقد.',intellectualProperty:'تحدد حقوق استخدام وتسليم الأعمال والمخرجات وفق ما هو متفق عليه لكل خدمة، ولا تنتقل حقوق غير منصوص عليها صراحة إلا بموافقة مكتوبة.',termination:'يجوز إنهاء العقد وفق إشعار خطي متفق عليه، مع تسوية قيمة الأعمال والخدمات المنفذة والمستحقات حتى تاريخ الإنهاء.',forceMajeure:'لا يعد أي طرف مسؤولاً عن التأخير الناتج مباشرة عن ظروف قاهرة خارجة عن السيطرة المعقولة، على أن يتم إشعار الطرف الآخر عند وقوعها.',disputes:'يسعى الطرفان أولاً إلى تسوية أي خلاف ودياً، وفي حال تعذر ذلك يتم الرجوع إلى الجهة المختصة وفق ما يتم اعتماده في النسخة النهائية من العقد.',additionalTerms:'',clientSignatory:'',clientSignatoryTitle:'',moshSignatory:currentUserDisplayName(),moshSignatoryTitle:'',createdAt:'',createdBy:'',updatedAt:'',updatedBy:''
};}
function contractStatusLabel(s){return{draft:'مسودة',active:'ساري',expired:'منتهي',cancelled:'ملغي'}[s]||s||'—'}
function contractSubtotal(c){return(c.lines||[]).reduce((sum,l)=>sum+(Number(l.qty)||0)*(Number(l.price)||0),0)}
function contractTax(c){return contractSubtotal(c)*(Number(c.taxRate)||0)/100}
function contractTotal(c){return contractSubtotal(c)+contractTax(c)}
function contractSearchText(c){return[c.contractNumber,c.contractTitle,c.customer,c.customerRepresentative,c.moshRepresentative,contractStatusLabel(c.status),c.startDate,c.endDate,...(c.lines||[]).flatMap(l=>[l.service,l.description])].join(' ')}
function contractsExpiringSoon(){const now=new Date(),max=new Date(now.getTime()+30*86400000);return(state.serviceContracts||[]).filter(c=>{if(c.status!=='active'||!c.endDate)return false;const d=new Date(c.endDate+'T12:00:00');return !Number.isNaN(d.getTime())&&d>=now&&d<=max;}).length;}
function renderServiceContracts(){const host=document.getElementById('salesDynamic');if(!host)return;workingServiceContract=null;currentServiceContractId=null;const all=state.serviceContracts||[],result=filterAndPageAppList('servicecontracts',all,contractSearchText),rows=result.items;const active=all.filter(c=>c.status==='active').length,drafts=all.filter(c=>c.status==='draft').length;document.getElementById('crumb').innerHTML='<b><span data-mosh-language-label="Sales"><span data-mosh-arabic-source>قسم المبيعات</span></span></b> / التهيئة / عقد بيع خدمات موش غروب';host.innerHTML=`
  <div class="toolbar"><div class="toolbar-left"><button class="btn primary" onclick="newServiceContract()"><span data-mosh-language-label="+ Create contract"><span data-mosh-arabic-source>+ إنشاء عقد جديد</span></span></button><h2 style="margin:0"><span data-mosh-language-label="MOSH GROUP service sales contract"><span data-mosh-arabic-source>عقد بيع خدمات موش غروب</span></span></h2></div></div>
  <div class="contract-kpis">
   <div class="contract-kpi"><div class="k"><span data-mosh-language-label="Total contracts"><span data-mosh-arabic-source>إجمالي العقود</span></span></div><div class="v">${all.length}</div></div>
   <div class="contract-kpi"><div class="k"><span data-mosh-language-label="Active contracts"><span data-mosh-arabic-source>العقود السارية</span></span></div><div class="v">${active}</div></div>
   <div class="contract-kpi"><div class="k"><span data-mosh-language-label="Drafts"><span data-mosh-arabic-source>المسودات</span></span></div><div class="v">${drafts}</div></div>
   <div class="contract-kpi"><div class="k"><span data-mosh-language-label="Expires within 30 days"><span data-mosh-arabic-source>تنتهي خلال 30 يوم</span></span></div><div class="v">${contractsExpiringSoon()}</div></div>
  </div>
  <div class="panel">
   <div class="toolbar" style="padding:10px 12px;margin:0"><div class="toolbar-left"><h3 style="margin:0"><span data-mosh-language-label="Contracts list"><span data-mosh-arabic-source>قائمة العقود</span></span></h3></div></div>
   ${rows.length?`<table class="list-table"><thead><tr><th><span data-mosh-language-label="Contract number"><span data-mosh-arabic-source>رقم العقد</span></span></th><th><span data-mosh-language-label="Customer"><span data-mosh-arabic-source>العميل</span></span></th><th><span data-mosh-language-label="Contract title"><span data-mosh-arabic-source>عنوان العقد</span></span></th><th><span data-mosh-language-label="Start"><span data-mosh-arabic-source>البداية</span></span></th><th><span data-mosh-language-label="End"><span data-mosh-arabic-source>النهاية</span></span></th><th><span data-mosh-language-label="Value"><span data-mosh-arabic-source>القيمة</span></span></th><th><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة</span></span></th></tr></thead>
   <tbody>${rows.map(c=>`<tr class="data" onclick="openServiceContract('${esc(c.id)}')"><td><b>${esc(c.contractNumber)}</b></td><td>${esc(c.customer||'—')}</td><td>${esc(c.contractTitle||'—')}</td><td>${esc(c.startDate||'—')}</td><td>${esc(c.endDate||'—')}</td><td>${money(contractTotal(c))} ${esc(c.currency||'')}</td><td><span class="contract-status ${esc(c.status)}">${esc(contractStatusLabel(c.status))}</span></td></tr>`).join('')}</tbody></table>`:'<div class="empty"><span data-mosh-language-label="No contracts match."><span data-mosh-arabic-source>لا يوجد عقود مطابقة.</span></span></div>'}
   ${appListPagerHtml('servicecontracts',result,{placeholder:'بحث برقم العقد، العميل، الخدمة...'})}
  </div>`;}
function newServiceContract(){currentServiceContractId=null;workingServiceContract=blankServiceContract();renderServiceContractForm()}
function openServiceContract(id){const c=(state.serviceContracts||[]).find(x=>String(x.id)===String(id));if(!c)return;currentServiceContractId=c.id;workingServiceContract=JSON.parse(JSON.stringify(c));renderServiceContractForm();}
function contractCustomerOptions(selected){return `<option value="" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Choose a customer&quot;]}">اختر العميل</option>`+(state.customers||[]).filter(c=>c.active!==false).map(c=>`<option value="${esc(c.name)}" ${String(selected||'')===String(c.name)?'selected':''}>${esc(MoshCustomerNames36.display(c))}</option>`).join('');}
function contractServiceOptions(selected){return `<option value="" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Select a service&quot;]}">اختر الخدمة</option>`+(state.services||[]).filter(s=>s.active!==false).map(s=>`<option value="${esc(s.name)}" ${String(selected||'')===String(s.name)?'selected':''}>${esc(s.name)}</option>`).join('');}
function contractLinesHtml(c){return(c.lines||[]).map((l,i)=>`<tr>
  <td><select onchange="updateContractLine(${i},'service',this.value)">${contractServiceOptions(l.service)}</select></td>
  <td><input value="${esc(l.description||'')}" onchange="updateContractLine(${i},'description',this.value)"></td>
  <td><input type="number" min="0" step="1" value="${Number(l.qty)||1}" onchange="updateContractLine(${i},'qty',this.value)"></td>
  <td><input type="number" min="0" step="0.01" value="${Number(l.price)||0}" onchange="updateContractLine(${i},'price',this.value)"></td>
  <td><b>${money((Number(l.qty)||0)*(Number(l.price)||0))}</b></td>
  <td><button class="btn red" onclick="removeContractLine(${i})"><span data-mosh-language-label="Delete"><span data-mosh-arabic-source>حذف</span></span></button></td>
 </tr>`).join('');}
function contractClauseField(key,title,value){return `<div class="contract-clause"><h5>${esc(title)}</h5><textarea rows="4" style="width:100%" onchange="updateServiceContractField('${esc(key)}',this.value)">${esc(value||'')}</textarea></div>`;}
function renderServiceContractForm(){const host=document.getElementById('salesDynamic');if(!host||!workingServiceContract)return;const c=workingServiceContract;document.getElementById('crumb').innerHTML=`<b><span data-mosh-language-label="Sales"><span data-mosh-arabic-source>قسم المبيعات</span></span></b> / عقد بيع خدمات موش غروب / ${esc(c.contractNumber)}`;host.innerHTML=`
  <div class="form-card">
   <div class="actionbar">
    <button class="btn save-btn" onclick="saveServiceContract()"><span data-mosh-language-label="Save contract"><span data-mosh-arabic-source>حفظ العقد</span></span></button>
    <button class="btn" onclick="openServiceContractPreview()"><span data-mosh-language-label="Preview"><span data-mosh-arabic-source>معاينة</span></span></button>
    <button class="btn" onclick="printServiceContractPdf()"><span data-mosh-language-label="PDF or print"><span data-mosh-arabic-source>PDF / طباعة</span></span></button>
    <button class="btn" style="margin-inline-start:auto" onclick="renderServiceContracts()"><span data-mosh-language-label="Back to list"><span data-mosh-arabic-source>رجوع للقائمة</span></span></button>
   </div>
   <div class="form-head"><div class="doc-title"><div><div class="muted"><span data-mosh-language-label="MOSH GROUP service sales contract"><span data-mosh-arabic-source>عقد بيع خدمات MOSH GROUP</span></span></div><h2>${esc(c.contractNumber)}</h2></div><span class="contract-status ${esc(c.status)}">${esc(contractStatusLabel(c.status))}</span></div></div>
   <div class="form-body">
    <div class="customer-form-section"><h4><span data-mosh-language-label="Contract details"><span data-mosh-arabic-source>بيانات العقد</span></span></h4><div class="customer-form-grid three">
     <div class="field"><label><span data-mosh-language-label="Contract number"><span data-mosh-arabic-source>رقم العقد</span></span></label><input value="${esc(c.contractNumber)}" readonly></div>
     <div class="field"><label><span data-mosh-language-label="Contract title *"><span data-mosh-arabic-source>عنوان العقد *</span></span></label><input value="${esc(c.contractTitle)}" onchange="updateServiceContractField('contractTitle',this.value)"></div>
     <div class="field"><label><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة</span></span></label><select onchange="updateServiceContractField('status',this.value)"><option value="draft" ${c.status==='draft'?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Draft&quot;]}">مسودة</option><option value="active" ${c.status==='active'?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Valid&quot;]}">ساري</option><option value="expired" ${c.status==='expired'?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Expired&quot;]}">منتهي</option><option value="cancelled" ${c.status==='cancelled'?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Cancelled&quot;]}">ملغي</option></select></div>
     <div class="field"><label><span data-mosh-language-label="Customer *"><span data-mosh-arabic-source>العميل *</span></span></label><select onchange="handleServiceContractCustomer(this.value)">${contractCustomerOptions(c.customer)}</select></div>
     <div class="field"><label><span data-mosh-language-label="Customer representative"><span data-mosh-arabic-source>ممثل العميل</span></span></label><input value="${esc(c.customerRepresentative)}" onchange="updateServiceContractField('customerRepresentative',this.value)"></div>
     <div class="field"><label><span data-mosh-language-label="Position"><span data-mosh-arabic-source>صفته</span></span></label><input value="${esc(c.customerRepresentativeTitle)}" onchange="updateServiceContractField('customerRepresentativeTitle',this.value)"></div>
     <div class="field"><label><span data-mosh-language-label="MOSH GROUP representative"><span data-mosh-arabic-source>ممثل MOSH GROUP</span></span></label><input list="contractSalespeople" value="${esc(c.moshRepresentative)}" onchange="updateServiceContractField('moshRepresentative',this.value)"><datalist id="contractSalespeople">${salespersonDatalistOptions()}</datalist></div>
    </div></div>

    <div class="customer-form-section"><h4><span data-mosh-language-label="Contract duration and renewal"><span data-mosh-arabic-source>مدة العقد والتجديد</span></span></h4><div class="customer-form-grid three">
     <div class="field"><label><span data-mosh-language-label="Start date"><span data-mosh-arabic-source>تاريخ البداية</span></span></label><input type="date" value="${esc(c.startDate)}" onchange="updateServiceContractField('startDate',this.value)"></div>
     <div class="field"><label><span data-mosh-language-label="End date"><span data-mosh-arabic-source>تاريخ النهاية</span></span></label><input type="date" value="${esc(c.endDate)}" onchange="updateServiceContractField('endDate',this.value)"></div>
     <div class="field"><label><span data-mosh-language-label="Auto-renewal"><span data-mosh-arabic-source>تجديد تلقائي</span></span></label><select onchange="updateServiceContractField('autoRenew',this.value==='1')"><option value="0" ${!c.autoRenew?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;No&quot;]}">لا</option><option value="1" ${c.autoRenew?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Yes&quot;]}">نعم</option></select></div>
     <div class="field"><label><span data-mosh-language-label="Renewal period"><span data-mosh-arabic-source>مدة التجديد</span></span></label><select onchange="updateServiceContractField('renewalPeriod',this.value)">${['شهر','3 أشهر','6 أشهر','سنة'].map(v=>`<option ${c.renewalPeriod===v?'selected':''}>${v}</option>`).join('')}</select></div>
     <div class="field"><label><span data-mosh-language-label="Nonrenewal notice before"><span data-mosh-arabic-source>إشعار عدم التجديد قبل</span></span></label><input type="number" min="0" value="${esc(c.noticeDays)}" onchange="updateServiceContractField('noticeDays',this.value)"></div>
    </div></div>

    <div class="customer-form-section"><h4><span data-mosh-language-label="Services and value"><span data-mosh-arabic-source>الخدمات والقيمة</span></span></h4>
     <table class="lines"><thead><tr><th><span data-mosh-language-label="Service"><span data-mosh-arabic-source>الخدمة</span></span></th><th><span data-mosh-language-label="Description"><span data-mosh-arabic-source>الوصف</span></span></th><th><span data-mosh-language-label="Quantity"><span data-mosh-arabic-source>الكمية</span></span></th><th><span data-mosh-language-label="Unit price"><span data-mosh-arabic-source>سعر الوحدة</span></span></th><th><span data-mosh-language-label="Total"><span data-mosh-arabic-source>المجموع</span></span></th><th></th></tr></thead><tbody>${contractLinesHtml(c)}</tbody></table>
     <div class="line-actions"><button class="link-btn" onclick="addContractLine()"><span data-mosh-language-label="+ Add service to contract"><span data-mosh-arabic-source>+ إضافة خدمة للعقد</span></span></button></div>
     <div class="customer-form-grid three" style="margin-top:14px">
      <div class="field"><label><span data-mosh-language-label="Currency"><span data-mosh-arabic-source>العملة</span></span></label><select onchange="updateServiceContractField('currency',this.value)">${['USD','SYP','AED','SAR','EUR'].map(v=>`<option ${c.currency===v?'selected':''}>${v}</option>`).join('')}</select></div>
      <div class="field"><label><span data-mosh-language-label="Billing frequency"><span data-mosh-arabic-source>دورية الفوترة</span></span></label><select onchange="updateServiceContractField('billingCycle',this.value)">${['دفعة واحدة','شهري','ربع سنوي','نصف سنوي','سنوي','حسب مراحل التنفيذ'].map(v=>`<option ${c.billingCycle===v?'selected':''}>${v}</option>`).join('')}</select></div>
      <div class="field"><label><span data-mosh-language-label="Payment term in days"><span data-mosh-arabic-source>مهلة السداد بالأيام</span></span></label><input type="number" min="0" value="${esc(c.paymentDueDays)}" onchange="updateServiceContractField('paymentDueDays',this.value)"></div>
      <div class="field"><label><span data-mosh-language-label="Tax %"><span data-mosh-arabic-source>الضريبة %</span></span></label><input type="number" min="0" step="0.01" value="${Number(c.taxRate)||0}" onchange="updateServiceContractField('taxRate',this.value)"></div>
     </div>
     <div class="totals"><div class="totalbox"><div class="totalrow"><span><span data-mosh-language-label="Before tax"><span data-mosh-arabic-source>قبل الضريبة</span></span></span><b>${money(contractSubtotal(c))}</b></div><div class="totalrow"><span><span data-mosh-language-label="Tax"><span data-mosh-arabic-source>الضريبة</span></span></span><b>${money(contractTax(c))}</b></div><div class="totalrow big"><span><span data-mosh-language-label="Contract value"><span data-mosh-arabic-source>قيمة العقد</span></span></span><b>${money(contractTotal(c))} ${esc(c.currency)}</b></div></div></div>
    </div>

    <div class="customer-form-section"><h4><span data-mosh-language-label="Contract terms"><span data-mosh-arabic-source>بنود العقد</span></span></h4><div style="display:grid;gap:12px">
     ${contractClauseField('scopeText','1. نطاق العقد',c.scopeText)}
     ${contractClauseField('moshObligations','2. التزامات MOSH GROUP',c.moshObligations)}
     ${contractClauseField('clientObligations','3. التزامات العميل',c.clientObligations)}
     ${contractClauseField('confidentiality','4. السرية',c.confidentiality)}
     ${contractClauseField('intellectualProperty','5. الملكية الفكرية',c.intellectualProperty)}
     ${contractClauseField('termination','6. إنهاء العقد',c.termination)}
     ${contractClauseField('forceMajeure','7. القوة القاهرة',c.forceMajeure)}
     ${contractClauseField('disputes','8. تسوية النزاعات',c.disputes)}
     ${contractClauseField('additionalTerms','9. أحكام إضافية',c.additionalTerms)}
    </div></div>

    <div class="customer-form-section"><h4><span data-mosh-language-label="Signature and approval"><span data-mosh-arabic-source>التوقيع والاعتماد</span></span></h4><div class="customer-form-grid">
     <div class="field"><label><span data-mosh-language-label="Customer’s authorized representative"><span data-mosh-arabic-source>المفوض عن العميل</span></span></label><input value="${esc(c.clientSignatory)}" onchange="updateServiceContractField('clientSignatory',this.value)"></div>
     <div class="field"><label><span data-mosh-language-label="Position"><span data-mosh-arabic-source>صفته</span></span></label><input value="${esc(c.clientSignatoryTitle)}" onchange="updateServiceContractField('clientSignatoryTitle',this.value)"></div>
     <div class="field"><label><span data-mosh-language-label="MOSH GROUP authorized representative"><span data-mosh-arabic-source>المفوض عن MOSH GROUP</span></span></label><input value="${esc(c.moshSignatory)}" onchange="updateServiceContractField('moshSignatory',this.value)"></div>
     <div class="field"><label><span data-mosh-language-label="Position"><span data-mosh-arabic-source>صفته</span></span></label><input value="${esc(c.moshSignatoryTitle)}" onchange="updateServiceContractField('moshSignatoryTitle',this.value)"></div>
    </div></div>
   </div>
  </div>`;}
function updateServiceContractField(k,v){if(workingServiceContract)workingServiceContract[k]=v}
function handleServiceContractCustomer(name){if(!workingServiceContract)return;workingServiceContract.customer=name;const c=(state.customers||[]).find(x=>x.name===name);if(c){if(!workingServiceContract.customerRepresentative)workingServiceContract.customerRepresentative=c.contact||'';if(!workingServiceContract.customerRepresentativeTitle)workingServiceContract.customerRepresentativeTitle=c.jobTitle||''}
renderServiceContractForm();}
function addContractLine(){if(!workingServiceContract)return;workingServiceContract.lines.push({service:'',description:'',qty:1,price:0});renderServiceContractForm()}
function updateContractLine(i,k,v){if(!workingServiceContract?.lines?.[i])return;if(k==='qty'||k==='price')v=Number(v)||0;workingServiceContract.lines[i][k]=v;if(k==='service'){const s=(state.services||[]).find(x=>x.name===v);if(s&&!workingServiceContract.lines[i].description)workingServiceContract.lines[i].description=s.serviceDescription||'';}
renderServiceContractForm();}
function removeContractLine(i){if(!workingServiceContract)return;workingServiceContract.lines.splice(i,1);renderServiceContractForm()}
function validateServiceContract(c){if(!String(c.contractTitle||'').trim()){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('عنوان العقد إجباري.'))??(window.MoshLanguage.uiCaption('عنوان العقد إجباري.',"Contract address is mandatory.")))):(window.MoshLanguage?.english('عنوان العقد إجباري.') ?? 'عنوان العقد إجباري.'))));return false}
if(!String(c.customer||'').trim()){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('اختر العميل.'))??(window.MoshLanguage.uiCaption('اختر العميل.',"Select the client.")))):(window.MoshLanguage?.english('اختر العميل.') ?? 'اختر العميل.'))));return false}
if(c.startDate&&c.endDate&&c.endDate<c.startDate){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('تاريخ نهاية العقد يجب أن يكون بعد تاريخ البداية.'))??(window.MoshLanguage.uiCaption('تاريخ نهاية العقد يجب أن يكون بعد تاريخ البداية.',"The date of the end of the contract must be after the beginning.")))):(window.MoshLanguage?.english('تاريخ نهاية العقد يجب أن يكون بعد تاريخ البداية.') ?? 'تاريخ نهاية العقد يجب أن يكون بعد تاريخ البداية.'))));return false}
if(c.status==='active'&&!(c.lines||[]).length){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('العقد الساري يجب أن يحتوي على خدمة واحدة على الأقل.'))??(window.MoshLanguage.uiCaption('العقد الساري يجب أن يحتوي على خدمة واحدة على الأقل.',"The contract in force must contain at least one service.")))):(window.MoshLanguage?.english('العقد الساري يجب أن يحتوي على خدمة واحدة على الأقل.') ?? 'العقد الساري يجب أن يحتوي على خدمة واحدة على الأقل.'))));return false}
return true;}
function saveServiceContract(){if(!workingServiceContract||!validateServiceContract(workingServiceContract))return;pushAppUndo();const now=new Date().toISOString(),idx=(state.serviceContracts||[]).findIndex(c=>String(c.id)===String(workingServiceContract.id));if(idx>=0){workingServiceContract.updatedAt=now;workingServiceContract.updatedBy=currentUserDisplayName();state.serviceContracts[idx]=JSON.parse(JSON.stringify(workingServiceContract))}
else{workingServiceContract.createdAt=now;workingServiceContract.createdBy=currentUserDisplayName();state.serviceContracts.push(JSON.parse(JSON.stringify(workingServiceContract)))}
save();alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('تم حفظ العقد.'))??(window.MoshLanguage.uiCaption('تم حفظ العقد.',"The contract was filed.")))):(window.MoshLanguage?.english('تم حفظ العقد.') ?? 'تم حفظ العقد.'))));openServiceContract(workingServiceContract.id);}
function contractDocumentClause(title,text){return String(text||'').trim()?`<div class="clause-title">${esc(title)}</div><div>${esc(text).replace(/\n/g,'<br>')}</div>`:''}
function buildServiceContractDocument(c){return `<div class="contract-paper">
  <div class="contract-head"><div><h1 style="margin:0">MOSH GROUP</h1><h2 style="margin:6px 0 0"><span data-mosh-language-label="Service sales contract"><span data-mosh-arabic-source>عقد بيع خدمات</span></span></h2></div><div style="text-align:left"><b>${esc(c.contractNumber)}</b><br>${esc(contractStatusLabel(c.status))}</div></div>
  <div class="meta"><div><div class="k"><span data-mosh-language-label="First party"><span data-mosh-arabic-source>الطرف الأول</span></span></div><div class="v">MOSH GROUP</div></div><div><div class="k"><span data-mosh-language-label="Second party"><span data-mosh-arabic-source>الطرف الثاني</span></span></div><div class="v">${esc(c.customer||'—')}</div></div><div><div class="k"><span data-mosh-language-label="Contract title"><span data-mosh-arabic-source>عنوان العقد</span></span></div><div class="v">${esc(c.contractTitle||'—')}</div></div><div><div class="k"><span data-mosh-language-label="Start"><span data-mosh-arabic-source>البداية</span></span></div><div class="v">${esc(c.startDate||'—')}</div></div><div><div class="k"><span data-mosh-language-label="End"><span data-mosh-arabic-source>النهاية</span></span></div><div class="v">${esc(c.endDate||'—')}</div></div><div><div class="k"><span data-mosh-language-label="Renewal"><span data-mosh-arabic-source>التجديد</span></span></div><div class="v">${(window.MoshLanguage?window.MoshLanguage.uiHtml(((c.autoRenew)?(`تلقائي - ${esc(c.renewalPeriod)}`):(window.MoshLanguage.uiCaption('غير تلقائي',"Manual")))):(c.autoRenew?`تلقائي - ${esc(c.renewalPeriod)}`:'غير تلقائي'))}</div></div></div>
  <p><span data-mosh-language-label="Agreed between"><span data-mosh-arabic-source>تم الاتفاق بين</span></span> <b>MOSH GROUP</b> <span data-mosh-language-label="and between"><span data-mosh-arabic-source>وبين</span></span> <b>${esc(c.customer||'العميل')}</b> <span data-mosh-language-label="to provide the services listed below under the terms of this contract."><span data-mosh-arabic-source>على تقديم الخدمات المبينة أدناه وفق بنود هذا العقد.</span></span></p>
  <table><thead><tr><th><span data-mosh-language-label="Service"><span data-mosh-arabic-source>الخدمة</span></span></th><th><span data-mosh-language-label="Description"><span data-mosh-arabic-source>الوصف</span></span></th><th><span data-mosh-language-label="Quantity"><span data-mosh-arabic-source>الكمية</span></span></th><th><span data-mosh-language-label="Unit price"><span data-mosh-arabic-source>سعر الوحدة</span></span></th><th><span data-mosh-language-label="Total"><span data-mosh-arabic-source>المجموع</span></span></th></tr></thead><tbody>${(c.lines||[]).length?(c.lines||[]).map(l=>`<tr><td>${esc(l.service||'—')}</td><td>${esc(l.description||'—')}</td><td>${Number(l.qty)||0}</td><td>${money(Number(l.price)||0)}</td><td>${money((Number(l.qty)||0)*(Number(l.price)||0))}</td></tr>`).join(''):'<tr><td colspan="5"><span data-mosh-language-label="There are no services"><span data-mosh-arabic-source>لا توجد خدمات</span></span></td></tr>'}</tbody></table>
  <div style="text-align:left;font-weight:900"><span data-mosh-language-label="Total before tax:"><span data-mosh-arabic-source>الإجمالي قبل الضريبة:</span></span> ${money(contractSubtotal(c))} ${esc(c.currency)}<br><span data-mosh-language-label="Tax:"><span data-mosh-arabic-source>الضريبة:</span></span> ${money(contractTax(c))} ${esc(c.currency)}<br><span data-mosh-language-label="Contract value:"><span data-mosh-arabic-source>قيمة العقد:</span></span> ${money(contractTotal(c))} ${esc(c.currency)}</div>
  <p><b><span data-mosh-language-label="Billing method:"><span data-mosh-arabic-source>آلية الفوترة:</span></span></b> ${esc(c.billingCycle)} <span data-mosh-language-label="— repayment period"><span data-mosh-arabic-source>— مهلة السداد</span></span> ${esc(c.paymentDueDays)} <span data-mosh-language-label="days."><span data-mosh-arabic-source>يوم.</span></span></p>
  ${contractDocumentClause('1. نطاق العقد',c.scopeText)}
  ${contractDocumentClause('2. التزامات MOSH GROUP',c.moshObligations)}
  ${contractDocumentClause('3. التزامات العميل',c.clientObligations)}
  ${contractDocumentClause('4. السرية',c.confidentiality)}
  ${contractDocumentClause('5. الملكية الفكرية',c.intellectualProperty)}
  ${contractDocumentClause('6. إنهاء العقد',c.termination)}
  ${contractDocumentClause('7. القوة القاهرة',c.forceMajeure)}
  ${contractDocumentClause('8. تسوية النزاعات',c.disputes)}
  ${contractDocumentClause('9. أحكام إضافية',c.additionalTerms)}
  <div class="signatures"><div class="signature-box"><b><span data-mosh-language-label="About the customer"><span data-mosh-arabic-source>عن العميل</span></span></b><br><span data-mosh-language-label="Name:"><span data-mosh-arabic-source>الاسم:</span></span> ${esc(c.clientSignatory||c.customerRepresentative||'')}<br><span data-mosh-language-label="Position:"><span data-mosh-arabic-source>الصفة:</span></span> ${esc(c.clientSignatoryTitle||c.customerRepresentativeTitle||'')}<br><br><span data-mosh-language-label="Signature: __________________"><span data-mosh-arabic-source>التوقيع: __________________</span></span></div><div class="signature-box"><b><span data-mosh-language-label="About MOSH GROUP"><span data-mosh-arabic-source>عن MOSH GROUP</span></span></b><br><span data-mosh-language-label="Name:"><span data-mosh-arabic-source>الاسم:</span></span> ${esc(c.moshSignatory||c.moshRepresentative||'')}<br><span data-mosh-language-label="Position:"><span data-mosh-arabic-source>الصفة:</span></span> ${esc(c.moshSignatoryTitle||'')}<br><br><span data-mosh-language-label="Signature: __________________"><span data-mosh-arabic-source>التوقيع: __________________</span></span></div></div>
 </div>`;}
function openServiceContractPreview(){if(!workingServiceContract)return;document.getElementById('serviceContractPreviewBody').innerHTML=buildServiceContractDocument(workingServiceContract);document.getElementById('serviceContractPreviewModal').classList.add('show')}
function closeServiceContractPreview(){document.getElementById('serviceContractPreviewModal')?.classList.remove('show')}
function printServiceContractPdf(){if(!workingServiceContract){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('افتح عقداً أولاً.'))??(window.MoshLanguage.uiCaption('افتح عقداً أولاً.',"Open a contract first.")))):(window.MoshLanguage?.english('افتح عقداً أولاً.') ?? 'افتح عقداً أولاً.'))));return}
const body=buildServiceContractDocument(workingServiceContract),w=window.open('','_blank');if(!w){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('المتصفح منع نافذة الطباعة.'))??(window.MoshLanguage.uiCaption('المتصفح منع نافذة الطباعة.',"The browser blocked the print window.")))):(window.MoshLanguage?.english('المتصفح منع نافذة الطباعة.') ?? 'المتصفح منع نافذة الطباعة.'))));return}
const html=`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${esc(workingServiceContract.contractNumber)} - ${window.MoshLanguage?.locale()==='en-GB'?'MOSH GROUP Contract':'عقد MOSH GROUP'}</title><style>*{box-sizing:border-box}body{font-family:Arial,Tahoma,sans-serif;padding:20px;direction:rtl;color:#181818}.contract-paper{line-height:1.85}.contract-head{display:flex;justify-content:space-between;border-bottom:2px solid #111;padding-bottom:16px}.meta{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:18px 0}.meta>div{border:1px solid #ddd;padding:8px}.k{font-size:10px;color:#777}.v{font-weight:800}table{width:100%;border-collapse:collapse;margin:18px 0;font-size:11px}th,td{border:1px solid #ccc;padding:7px;text-align:right}th{background:#f1f1f1}.clause-title{font-weight:900;margin-top:16px}.signatures{display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:45px}.signature-box{border-top:1px solid #999;padding-top:10px}@page{size:A4;margin:12mm}
/* MOSH ERP v168 — Department Manager / Employee Workflow */
.workflow-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:10px;margin-bottom:12px}
.workflow-kpi{border:1px solid var(--line);background:var(--panel);border-radius:12px;padding:12px;cursor:pointer;min-width:0}
.workflow-kpi:hover,.workflow-kpi.active{border-color:var(--gold)}
.workflow-kpi.active{outline:1px solid var(--gold)}
.workflow-kpi .n{font-size:22px;font-weight:900;margin-top:5px}
.workflow-manager-strip{display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:space-between;padding:10px 12px;border:1px solid var(--line);border-radius:12px;margin-bottom:12px;background:rgba(214,177,62,.05)}
.workflow-status{display:inline-flex;align-items:center;gap:5px;border:1px solid var(--line);border-radius:999px;padding:4px 9px;font-size:11px;font-weight:800;white-space:nowrap}
.workflow-status.new{border-color:#7f8c8d}.workflow-status.working{border-color:#d6b13e}.workflow-status.review{border-color:#b785ff}.workflow-status.done{border-color:#58b368}.workflow-status.returned{border-color:#e67e6c}
.workflow-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}
.workflow-card{border:1px solid var(--line);border-radius:12px;padding:14px;margin-top:12px;background:var(--panel)}
.approval-route{display:flex;gap:7px;align-items:center;flex-wrap:wrap;margin-top:8px}
.approval-step{border:1px solid var(--line);border-radius:999px;padding:5px 9px;font-size:11px}
.approval-step.done{border-color:#58b368;opacity:.8}.approval-step.current{border-color:var(--gold);font-weight:900}.approval-arrow{opacity:.5}
.staff-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(240px,100%),1fr));gap:10px}
.staff-card{border:1px solid var(--line);border-radius:12px;padding:12px;background:var(--panel)}.staff-card.manager{border-color:var(--gold)}
.staff-route{font-size:12px;line-height:1.8;margin-top:7px}
.employee-buckets{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:12px}
.employee-bucket{border:1px solid var(--line);border-radius:12px;padding:10px;min-width:0}.employee-bucket h4{margin:0 0 8px}
@media(max-width:900px){.employee-buckets{grid-template-columns:1fr}}


/* =========================================================
   MOSH ERP v168 — Sidebar toggle must always really open/close
   ========================================================= */
@media(max-width:1220px){
 #appShell:not(.sidebar-collapsed){
  grid-template-columns:clamp(190px,22vw,240px) minmax(0,1fr)!important;
 }
 #appShell:not(.sidebar-collapsed) .sidebar{
  width:auto!important;
  padding-left:12px!important;
  padding-right:12px!important;
 }
 #appShell:not(.sidebar-collapsed) .sidebar-head{
  justify-content:space-between!important;
 }
 #appShell:not(.sidebar-collapsed) .sidebar-head .logo{
  display:block!important;
 }
 #appShell:not(.sidebar-collapsed) .app-name{
  display:block!important;
 }
 #appShell:not(.sidebar-collapsed) .nav a{
  justify-content:flex-start!important;
  padding:10px 11px!important;
  gap:9px!important;
 }
 #appShell:not(.sidebar-collapsed) .nav a .nav-label{
  display:inline!important;
 }
 #appShell:not(.sidebar-collapsed) .nav a .nav-icon{
  width:24px!important;
  min-width:24px!important;
  font-size:18px!important;
 }
 #appShell:not(.sidebar-collapsed) .sidebar-toggle{
  transform:none!important;
 }

 #appShell.sidebar-collapsed{
  grid-template-columns:72px minmax(0,1fr)!important;
 }
 #appShell.sidebar-collapsed .sidebar{
  width:auto!important;
  padding-left:9px!important;
  padding-right:9px!important;
 }
 #appShell.sidebar-collapsed .sidebar-head{
  justify-content:center!important;
 }
 #appShell.sidebar-collapsed .sidebar-head .logo,
 #appShell.sidebar-collapsed .app-name,
 #appShell.sidebar-collapsed .nav a .nav-label{
  display:none!important;
 }
 #appShell.sidebar-collapsed .nav a{
  justify-content:center!important;
  padding:11px 8px!important;
  gap:0!important;
 }
 #appShell.sidebar-collapsed .nav a .nav-icon{
  width:28px!important;
  min-width:28px!important;
 }
 #appShell.sidebar-collapsed .sidebar-toggle{
  transform:rotate(180deg)!important;
 }
}

@media(max-width:720px){
 #appShell:not(.sidebar-collapsed){
  grid-template-columns:min(220px,48vw) minmax(0,1fr)!important;
 }
 #appShell:not(.sidebar-collapsed) .sidebar{
  display:block!important;
  width:auto!important;
  padding:8px!important;
 }
 #appShell.sidebar-collapsed{
  grid-template-columns:58px minmax(0,1fr)!important;
 }
 #appShell.sidebar-collapsed .sidebar{
  display:block!important;
  width:auto!important;
  padding:8px 5px!important;
 }
}


/* =========================================================
   MOSH ERP v168 — Running task conversation
   ========================================================= */
.task-running-chat{
 margin-top:12px;
 border:1px solid var(--line);
 border-radius:20px;
 background:#111114;
 overflow:hidden;
}
.task-running-thread{
 min-height:390px;
 max-height:58vh;
 overflow-y:auto;
 overflow-x:hidden;
 padding:18px;
 display:flex;
 flex-direction:column;
 gap:11px;
 background:#0d0d10;
 scroll-behavior:smooth;
}
.task-running-empty{
 margin:auto;
 text-align:center;
 opacity:.45;
 font-size:13px;
 line-height:1.8;
}
.task-chat-row{
 display:flex;
 width:100%;
}
.task-chat-row.mine{justify-content:flex-end}
.task-chat-row.other{justify-content:flex-start}
.task-chat-stack{
 display:flex;
 flex-direction:column;
 gap:4px;
 max-width:min(72%,720px);
}
.task-chat-row.mine .task-chat-stack{align-items:flex-end}
.task-chat-row.other .task-chat-stack{align-items:flex-start}
.task-chat-bubble{
 width:fit-content;
 max-width:100%;
 padding:10px 13px;
 border:1px solid rgba(255,255,255,.09);
 border-radius:17px;
 background:#18181c;
 font-size:13px;
 line-height:1.7;
 white-space:pre-wrap;
 overflow-wrap:anywhere;
}
.task-chat-row.mine .task-chat-bubble{
 background:rgba(214,177,62,.10);
 border-color:rgba(214,177,62,.28);
}
.task-chat-meta{
 display:flex;
 gap:5px;
 align-items:center;
 flex-wrap:wrap;
 padding:0 4px;
 font-size:9px;
 color:rgba(255,255,255,.45);
}
.task-chat-meta b{
 font-size:9px;
 font-weight:800;
 color:rgba(255,255,255,.62);
}
.task-chat-media-bubble{
 padding:7px;
 max-width:min(100%,440px);
}
.task-chat-media{
 min-width:220px;
 min-height:76px;
 display:flex;
 align-items:center;
 justify-content:center;
 overflow:hidden;
 border-radius:13px;
 background:#09090b;
}
.task-chat-media img{
 display:block;
 max-width:100%;
 max-height:300px;
 object-fit:contain;
 border-radius:13px;
}
.task-chat-media video{
 display:block;
 width:100%;
 max-height:320px;
 border-radius:13px;
 background:#000;
}
.task-chat-media audio{
 width:300px;
 max-width:100%;
}
.task-chat-media-loading{
 padding:18px;
 font-size:10px;
 opacity:.48;
}
.task-chat-file-name{
 margin-top:6px;
 padding:0 3px;
 font-size:9px;
 opacity:.58;
 overflow:hidden;
 white-space:nowrap;
 text-overflow:ellipsis;
}
.task-chat-composer{
 display:grid;
 grid-template-columns:auto minmax(0,1fr) auto;
 align-items:end;
 gap:9px;
 padding:13px 15px;
 border-top:1px solid rgba(255,255,255,.08);
 background:#121216;
}
.task-chat-media-actions{
 display:flex;
 gap:6px;
 align-items:center;
}
.task-chat-media-actions .attachment-icon-btn{
 width:40px;
 height:40px;
 min-width:40px;
 border-radius:12px;
}
.task-chat-input{
 min-height:46px;
 max-height:120px;
 resize:none;
 width:100%;
 border:1px solid var(--line);
 border-radius:14px;
 background:#0d0d10;
 color:var(--text);
 padding:11px 13px;
 font:inherit;
 font-size:12px;
 line-height:1.65;
 box-sizing:border-box;
 outline:none;
}
.task-chat-input:focus{border-color:rgba(214,177,62,.5)}
.task-chat-send{
 height:46px;
 min-height:46px;
 padding-inline:18px;
 border-radius:14px;
}
@media(max-width:760px){
 .task-running-thread{min-height:330px;padding:13px}
 .task-chat-stack{max-width:90%}
 .task-chat-composer{grid-template-columns:1fr auto}
 .task-chat-media-actions{grid-column:1 / -1}
 .task-chat-media{min-width:160px}
}


/* =========================================================
   MOSH ERP v168 — reliable media chat + side timestamp + folded activities
   ========================================================= */
.task-chat-line{
 display:flex;
 align-items:flex-end;
 gap:8px;
 width:100%;
}
.task-chat-row.mine .task-chat-line{
 justify-content:flex-end;
 flex-direction:row;
}
.task-chat-row.other .task-chat-line{
 justify-content:flex-start;
 flex-direction:row-reverse;
}
.task-chat-side-meta{
 flex:0 0 auto;
 display:flex;
 flex-direction:column;
 gap:1px;
 align-items:center;
 justify-content:flex-end;
 padding-bottom:4px;
 color:rgba(255,255,255,.34);
 font-size:8px;
 line-height:1.25;
 white-space:nowrap;
}
.task-chat-side-meta .who{
 font-size:8px;
 color:rgba(255,255,255,.44);
 font-weight:700;
 max-width:90px;
 overflow:hidden;
 text-overflow:ellipsis;
}
.task-chat-side-meta .clock{font-size:8px}
.task-chat-side-meta .date{font-size:7px;opacity:.82}

.task-chat-upload-state{
 border:1px dashed rgba(214,177,62,.35);
 background:rgba(214,177,62,.045);
 border-radius:13px;
 padding:14px;
 font-size:10px;
 opacity:.72;
}

.task-activities{
 margin-top:14px;
 border:1px solid var(--line);
 border-radius:13px;
 background:var(--panel);
 overflow:hidden;
}
.task-activities > summary{
 list-style:none;
 cursor:pointer;
 display:flex;
 align-items:center;
 justify-content:space-between;
 gap:10px;
 padding:11px 13px;
 font-weight:850;
 user-select:none;
}
.task-activities > summary::-webkit-details-marker{display:none}
.task-activities > summary::after{
 content:'فتح ▼';
 font-size:10px;
 opacity:.55;
}
.task-activities[open] > summary::after{
 content:'إغلاق ▲';
}
.task-activities-body{
 padding:0 10px 10px;
 border-top:1px solid var(--line);
}
.task-activities-count{
 font-size:10px;
 opacity:.5;
 font-weight:600;
 margin-inline-start:5px;
}


/* =========================================================
   MOSH ERP v168 — polished chat + manager controls + robust images
   ========================================================= */
.task-chat-line{
 display:flex!important;
 align-items:flex-end!important;
 gap:5px!important;
 width:100%!important;
 direction:ltr!important;
}
.task-chat-side-meta{
 flex:0 0 44px!important;
 width:44px!important;
 display:flex!important;
 flex-direction:column!important;
 gap:0!important;
 align-items:center!important;
 justify-content:flex-end!important;
 padding-bottom:2px!important;
 color:rgba(255,255,255,.18)!important;
 font-size:6px!important;
 line-height:1.05!important;
 white-space:nowrap!important;
 user-select:none!important;
}
.task-chat-side-meta .who{
 max-width:44px!important;
 overflow:hidden!important;
 text-overflow:ellipsis!important;
 font-size:5.5px!important;
 color:rgba(255,255,255,.21)!important;
 font-weight:700!important;
}
.task-chat-side-meta .clock{
 font-size:6.5px!important;
 color:rgba(255,255,255,.27)!important;
}
.task-chat-side-meta .date{
 font-size:5px!important;
 color:rgba(255,255,255,.14)!important;
}
.task-chat-bubble{direction:rtl!important}
.task-chat-row.mine .task-chat-line{justify-content:flex-end!important}
.task-chat-row.other .task-chat-line{justify-content:flex-start!important}

.task-manager-controls{
 border:1px solid rgba(255,255,255,.08);
 border-radius:14px;
 background:#111216;
 padding:10px;
 margin:8px 0 10px;
 display:grid;
 gap:8px;
}
.task-manager-summary{
 display:flex;
 align-items:center;
 gap:6px;
 flex-wrap:wrap;
}
.task-manager-chip{
 display:inline-flex;
 align-items:center;
 gap:4px;
 min-height:26px;
 padding:4px 8px;
 border:1px solid rgba(255,255,255,.08);
 border-radius:999px;
 background:#0e0f12;
 font-size:9px;
 color:rgba(255,255,255,.65);
}
.task-manager-chip b{color:var(--text);font-size:9px}
.task-manager-row{
 display:flex;
 align-items:end;
 gap:7px;
 flex-wrap:wrap;
}
.task-manager-field{
 flex:1 1 210px;
 min-width:180px;
}
.task-manager-field label{
 display:block;
 font-size:9px;
 opacity:.5;
 margin:0 3px 4px;
}
.task-manager-field input,
.task-manager-field select{
 width:100%;
 height:38px;
 border:1px solid var(--line);
 border-radius:9px;
 background:#0d0e11;
 color:var(--text);
 padding:7px 9px;
 box-sizing:border-box;
}
.task-manager-controls .btn{
 min-height:38px;
 padding:7px 11px;
 font-size:10px;
}
.task-manager-danger{border-color:rgba(225,92,92,.35)!important}

@media(max-width:700px){
 .task-chat-side-meta{flex-basis:36px!important;width:36px!important}
 .task-manager-field{flex-basis:100%}
}

</style>
<style id="v211-employee-daily-hub-css">
#dashboardApp .dashboard-user{padding:30px 34px!important;min-height:0!important}
.employee-daily-hub{width:100%;min-width:0}
.employee-daily-identity{font-size:16px;font-weight:800;color:var(--ui-text,var(--text));margin-top:2px}
.employee-daily-manager{font-size:13px;color:var(--ui-muted,var(--muted));margin-top:5px}
.employee-daily-actions{display:flex;align-items:center;gap:9px;flex-wrap:wrap;margin-top:15px}
.employee-announcement-btn{position:relative;display:inline-flex!important;align-items:center;gap:8px!important;background:var(--ui-panel2,var(--panel2))!important;border:1px solid var(--ui-border,var(--line))!important;color:var(--ui-text,var(--text))!important}
.employee-announcement-btn svg{width:19px;height:19px;flex:0 0 19px}
.employee-announcement-btn.has-unread{border-color:rgba(215,173,69,.75)!important;color:#f5d56f!important;background:rgba(215,173,69,.10)!important;box-shadow:0 0 0 1px rgba(215,173,69,.08) inset,0 0 24px rgba(215,173,69,.10)!important;animation:employeeNoticePulse 1.8s ease-in-out infinite}
.employee-announcement-btn.has-urgent{border-color:rgba(239,96,96,.72)!important;color:#ff9a9a!important;background:rgba(190,45,45,.11)!important}
.employee-announcement-count{display:inline-flex;align-items:center;justify-content:center;min-width:21px;height:21px;padding:0 6px;border-radius:999px;background:currentColor;color:#111;font-size:11px;font-weight:900}
@keyframes employeeNoticePulse{0%,100%{transform:translateY(0);filter:brightness(1)}50%{transform:translateY(-1px);filter:brightness(1.12)}}
.employee-daily-stats{grid-template-columns:repeat(4,minmax(150px,1fr))!important;margin-top:16px!important}
.employee-daily-stat{min-height:94px!important;display:flex;flex-direction:column;justify-content:center}
.employee-daily-stat>div:last-of-type{font-size:17px!important;font-weight:900!important;line-height:1.4}
.employee-daily-stat small{display:block;margin-top:6px;color:var(--ui-muted,var(--muted));font-size:12px;line-height:1.5}
.employee-daily-context{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px}
.employee-context-card{border:1px solid var(--ui-border,var(--line));border-radius:14px;background:var(--ui-field,#0d0f12);padding:12px 14px;text-align:right;color:var(--ui-text,var(--text));font:inherit;min-width:0}
button.employee-context-card{cursor:pointer}.employee-context-card.action{border-color:rgba(215,173,69,.32);background:rgba(215,173,69,.045)}
.employee-context-label{display:block;font-size:11px;font-weight:900;color:var(--gold2);margin-bottom:5px}
.employee-context-card b{display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.employee-context-card small{display:block;color:var(--ui-muted,var(--muted));font-size:11px;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.employee-announcements-list{display:grid;gap:9px}.employee-announcement-item{border:1px solid var(--ui-border,var(--line));border-radius:14px;background:var(--ui-field,#0d0f12);padding:13px}.employee-announcement-item.alert{border-inline-start:3px solid #db6666}.employee-announcement-item.action{border-inline-start:3px solid var(--gold)}.employee-announcement-type{font-size:11px;color:var(--gold2);font-weight:900}.employee-announcement-item h4{margin:4px 0 6px;font-size:16px}.employee-announcement-item p{margin:0;color:var(--ui-muted,var(--muted));line-height:1.75;font-size:13px}.employee-announcement-meta{margin-top:8px;font-size:11px;color:var(--ui-muted,var(--muted));display:flex;gap:8px;flex-wrap:wrap}
.hr-communications-box{margin-top:12px}.hr-communications-mini{display:grid;gap:6px}.hr-communications-mini-row{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--ui-border,var(--line))}.hr-communications-mini-row:last-child{border-bottom:0}.hr-communications-mini-row small{display:block;color:var(--ui-muted,var(--muted));margin-top:3px}
@media(max-width:950px){.employee-daily-stats{grid-template-columns:repeat(2,minmax(150px,1fr))!important}}
@media(max-width:650px){.employee-daily-stats,.employee-daily-context{grid-template-columns:1fr!important}.employee-daily-actions{align-items:stretch}.employee-daily-actions .btn{width:100%;justify-content:center}}
</style>
</head><body>${body}</body></html>`;w.document.open();w.document.write(window.MoshLanguage?.printableHtml(html)??html);w.document.close();w.focus();setTimeout(()=>w.print(),300);}
function customerDetailValue(value){if(value===null || value===undefined || value==='')return '—';return String(value);}
function renderCustomerDetails(customerId){const customer=(state.customers||[]).find(c=>String(c.id)===String(customerId));if(!customer){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('تعذر العثور على العميل.'))??(window.MoshLanguage.uiCaption('تعذر العثور على العميل.',"The customer could not be found.")))):(window.MoshLanguage?.english('تعذر العثور على العميل.') ?? 'تعذر العثور على العميل.'))));salesList('customergroup');return;}
const host=document.getElementById('salesDynamic');if(!host)return;document.getElementById('crumb').innerHTML=
`<b><span data-mosh-language-label="Sales"><span data-mosh-arabic-source>قسم المبيعات</span></span></b> / ${taskViewMarkup('قائمة العملاء')} / <span data-mosh-record>${esc(customer.name||customer.id||'')}</span>`;if(customer.customerPrivate){window.MoshCustomerContacts?.privateSummary(host,customer);return}
const secondary=customer.secondaryContacts||[];host.innerHTML=`
  <div class="panel">
   <div class="toolbar" style="padding:12px;margin:0">
    <div class="toolbar-left">
     <button class="btn" onclick="salesList('customergroup')"><span data-mosh-language-label="Back"><span data-mosh-arabic-source>رجوع</span></span></button>
     <div>
      <h3 style="margin:0">${esc(customer.name||'—')}</h3>
      <div class="muted" style="margin-top:4px">${esc(customer.id||'')}</div>
     </div>
    </div>
   </div>

   <div class="customer-form-section">
    <h4><span data-mosh-language-label="Basic details"><span data-mosh-arabic-source>البيانات الأساسية</span></span></h4>
    <div class="customer-form-grid">
     <div><div class="muted"><span data-mosh-language-label="Customer type"><span data-mosh-arabic-source>نوع العميل</span></span></div><b>${(window.MoshLanguage?window.MoshLanguage.uiHtml(((customer.type==='person')?(window.MoshLanguage.uiCaption('فرد',"Individual")):(window.MoshLanguage.uiCaption('شركة / مؤسسة',"Company or organization")))):(customer.type==='person'?'فرد':'شركة / مؤسسة'))}</b></div>
     <div><div class="muted"><span data-mosh-language-label="Legal name"><span data-mosh-arabic-source>الاسم القانوني</span></span></div><b>${esc(customerDetailValue(customer.legalName))}</b></div>
     <div><div class="muted"><span data-mosh-language-label="Industry"><span data-mosh-arabic-source>مجال العمل</span></span></div><b>${esc(customerDetailValue(customer.industry))}</b></div>
     <div><div class="muted"><span data-mosh-language-label="Website"><span data-mosh-arabic-source>الموقع الإلكتروني</span></span></div><b>${esc(customerDetailValue(customer.website))}</b></div>
     <div><div class="muted"><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة</span></span></div><b>${(window.MoshLanguage?window.MoshLanguage.uiHtml(((customer.active===false)?(window.MoshLanguage.uiCaption('غير نشط',"Inactive")):(window.MoshLanguage.uiCaption('نشط',"Active")))):(customer.active===false?'غير نشط':'نشط'))}</b></div>
    </div>
   </div>

   <div class="customer-form-section">
    <div class="cc-private-heading"><h4><span data-mosh-language-label="Contact details"><span data-mosh-arabic-source>بيانات التواصل</span></span></h4>${window.MoshCustomerContacts?.button(customer.id)||''}</div>
    <div class="customer-form-grid three">
     <div><div class="muted"><span data-mosh-language-label="Primary contact"><span data-mosh-arabic-source>الشخص المسؤول الأساسي</span></span></div><b>${esc(customerDetailValue(customer.contact))}</b></div>
     <div><div class="muted"><span data-mosh-language-label="Job Title"><span data-mosh-arabic-source>المسمى الوظيفي</span></span></div><b>${esc(customerDetailValue(customer.jobTitle))}</b></div>
     <div><div class="muted"><span data-mosh-language-label="Primary phone"><span data-mosh-arabic-source>الهاتف الرئيسي</span></span></div><b>${esc(customerDetailValue(customer.phone))}</b></div>
     <div><div class="muted"><span data-mosh-language-label="Additional phone"><span data-mosh-arabic-source>هاتف إضافي</span></span></div><b>${esc(customerDetailValue(customer.alternatePhone))}</b></div>
     <div><div class="muted"><span data-mosh-language-label="WhatsApp"><span data-mosh-arabic-source>واتساب</span></span></div><b>${esc(customerDetailValue(customer.whatsapp))}</b></div>
     <div><div class="muted"><span data-mosh-language-label="Email"><span data-mosh-arabic-source>البريد الإلكتروني</span></span></div><b>${esc(customerDetailValue(customer.email))}</b></div>
     <div><div class="muted"><span data-mosh-language-label="Preferred contact method"><span data-mosh-arabic-source>طريقة التواصل المفضلة</span></span></div><b>${esc(customerDetailValue(customer.preferredContact))}</b></div>
    </div>

    ${secondary.length?`
    <div class="secondary-contacts-wrap">
     ${secondary.map((c,i)=>`
      <div class="secondary-contact-card">
       <div class="secondary-contact-head"><b><span data-mosh-language-label="Additional contact"><span data-mosh-arabic-source>شخص تواصل إضافي</span></span> ${i+1}</b></div>
       <div class="customer-form-grid three">
        <div><div class="muted"><span data-mosh-language-label="Name"><span data-mosh-arabic-source>الاسم</span></span></div><b>${esc(customerDetailValue(c.name))}</b></div>
        <div><div class="muted"><span data-mosh-language-label="Job Title"><span data-mosh-arabic-source>المسمى الوظيفي</span></span></div><b>${esc(customerDetailValue(c.jobTitle))}</b></div>
        <div><div class="muted"><span data-mosh-language-label="Phone"><span data-mosh-arabic-source>الهاتف</span></span></div><b>${esc(customerDetailValue(c.phone))}</b></div>
        <div><div class="muted"><span data-mosh-language-label="WhatsApp"><span data-mosh-arabic-source>واتساب</span></span></div><b>${esc(customerDetailValue(c.whatsapp))}</b></div>
        <div><div class="muted"><span data-mosh-language-label="Email"><span data-mosh-arabic-source>البريد الإلكتروني</span></span></div><b>${esc(customerDetailValue(c.email))}</b></div>
       </div>
      </div>
     `).join('')}
    </div>`:''}
   </div>

   <div class="customer-form-section">
    <h4><span data-mosh-language-label="Addresses"><span data-mosh-arabic-source>العناوين</span></span></h4>
    <div class="customer-form-grid">
     <div><div class="muted"><span data-mosh-language-label="Country"><span data-mosh-arabic-source>الدولة</span></span></div><b>${esc(customerDetailValue(customer.country))}</b></div>
     <div><div class="muted"><span data-mosh-language-label="City"><span data-mosh-arabic-source>المدينة</span></span></div><b>${esc(customerDetailValue(customer.city))}</b></div>
     <div><div class="muted"><span data-mosh-language-label="Primary address"><span data-mosh-arabic-source>العنوان الرئيسي</span></span></div><b>${esc(customerDetailValue(customer.address))}</b></div>
     <div><div class="muted"><span data-mosh-language-label="Billing address"><span data-mosh-arabic-source>عنوان الفوترة</span></span></div><b>${esc(customerDetailValue(customer.billingAddress))}</b></div>
     <div><div class="muted"><span data-mosh-language-label="Delivery address"><span data-mosh-arabic-source>عنوان التسليم</span></span></div><b>${esc(customerDetailValue(customer.deliveryAddress))}</b></div>
    </div>
   </div>

   <div class="customer-form-section">
    <h4><span data-mosh-language-label="Billing and legal information"><span data-mosh-arabic-source>الفوترة والبيانات القانونية</span></span></h4>
    <div class="customer-form-grid three">
     <div><div class="muted"><span data-mosh-language-label="Tax number"><span data-mosh-arabic-source>الرقم الضريبي</span></span></div><b>${esc(customerDetailValue(customer.taxNumber))}</b></div>
     <div><div class="muted"><span data-mosh-language-label="Company registration number"><span data-mosh-arabic-source>السجل التجاري</span></span></div><b>${esc(customerDetailValue(customer.commercialRegister))}</b></div>
     <div><div class="muted"><span data-mosh-language-label="Payment terms"><span data-mosh-arabic-source>شروط السداد</span></span></div><b>${esc(customerDetailValue(customer.paymentTerms))}</b></div>
     <div><div class="muted"><span data-mosh-language-label="Default currency"><span data-mosh-arabic-source>العملة الافتراضية</span></span></div><b>${esc(customerDetailValue(customer.currency))}</b></div>
    </div>
   </div>

   <div class="customer-form-section">
    <h4><span data-mosh-language-label="Internal sales information"><span data-mosh-arabic-source>بيانات المبيعات الداخلية</span></span></h4>
    <div class="customer-form-grid">
     <div><div class="muted"><span data-mosh-language-label="Sales lead"><span data-mosh-arabic-source>مسؤول المبيعات</span></span></div><b>${esc(customerDetailValue(customer.salesperson))}</b></div>
     <div><div class="muted"><span data-mosh-language-label="Customer source"><span data-mosh-arabic-source>مصدر العميل</span></span></div><b>${esc(customerDetailValue(customer.source))}</b></div>
     <div style="grid-column:1/-1"><div class="muted"><span data-mosh-language-label="Internal notes"><span data-mosh-arabic-source>ملاحظات داخلية</span></span></div><b>${esc(customerDetailValue(customer.notes))}</b></div>
    </div>
   </div>
  </div>`;window.MoshCustomerContacts?.setupPrivacyAction(host.firstElementChild,customer);}
function renderEditCustomerList(){if(!hasPermission('editCustomers'))return;const host=document.getElementById('salesDynamic');if(!host)return;const allCustomers=(state.customers||[]).filter(c=>c.active!==false),result=filterAndPageAppList('editcustomers',allCustomers,c=>MoshCustomerNames36.search(c)),customers=result.items;document.getElementById('crumb').innerHTML='<b><span data-mosh-language-label="Sales"><span data-mosh-arabic-source>قسم المبيعات</span></span></b> / '+taskViewMarkup('تعديل معلومات عميل');host.innerHTML=`<div class="panel"><div class="toolbar" style="padding:12px;margin:0"><div class="toolbar-left"><h3 style="margin:0"><span data-mosh-language-label="Edit Customer"><span data-mosh-arabic-source>تعديل معلومات عميل</span></span></h3><span class="muted">${result.total} <span data-mosh-language-label="Customer"><span data-mosh-arabic-source>عميل</span></span></span></div></div>${customers.length?`<table class="list-table"><thead><tr><th><span data-mosh-language-label="Order"><span data-mosh-arabic-source>تسلسل</span></span></th><th><span data-mosh-language-label="Customer name"><span data-mosh-arabic-source>اسم العميل</span></span></th></tr></thead><tbody>${customers.map((c,i)=>`<tr onclick="renderEditCustomerForm('${esc(c.id||'')}')" style="cursor:pointer"><td>${result.start+i+1}</td><td><div class="customer-list-name">${esc(MoshCustomerNames36.display(c)||'—')}</div></td></tr>`).join('')}</tbody></table>`:`<div class="empty"><span data-mosh-language-label="No customers match the search."><span data-mosh-arabic-source>لا يوجد عملاء مطابقين.</span></span></div>`}${appListPagerHtml('editcustomers',result,{placeholder:'بحث باسم العميل...'})}</div>`}
function setCustomerFormValue(id,value){const el=document.getElementById(id);if(!el)return;el.value=value===undefined||value===null?'':String(value);}
function renderEditCustomerForm(customerId){if(!hasPermission('editCustomers'))return;const customer=(state.customers||[]).find(c=>String(c.id)===String(customerId));if(!customer){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('تعذر العثور على العميل.'))??(window.MoshLanguage.uiCaption('تعذر العثور على العميل.',"The customer could not be found.")))):(window.MoshLanguage?.english('تعذر العثور على العميل.') ?? 'تعذر العثور على العميل.'))));renderEditCustomerList();return;}
if(customer.customerPrivate){renderCustomerDetails(customerId);return}
renderNewCustomerForm(null,true);document.getElementById('crumb').innerHTML=
`<b><span data-mosh-language-label="Sales"><span data-mosh-arabic-source>قسم المبيعات</span></span></b> / ${taskViewMarkup('تعديل معلومات عميل')} / <span data-mosh-record>${esc(customer.name||customer.id||'')}</span>`;const host=document.getElementById('salesDynamic');if(!host)return;const heading=host.querySelector('.toolbar h3');if(heading)window.MoshLanguage ? window.MoshLanguage.setText(heading,'تعديل معلومات عميل') : (heading.textContent='تعديل معلومات عميل');const sub=host.querySelector('.toolbar .muted');if(sub)sub.textContent=`${customer.id||''} — ${customer.name||''}`;const primary=host.querySelector('.customer-form-actions .btn.primary');if(primary){primary.customerEditVersion=customer._version;window.MoshLanguage ? window.MoshLanguage.setText(primary,'حفظ التعديلات') : (primary.textContent='حفظ التعديلات');primary.setAttribute('onclick',`saveEditedCustomer('${String(customer.id||'').replace(/'/g,"\\'")}')`);}
const cancel=host.querySelector('.customer-form-actions .btn:not(.primary)');if(cancel){window.MoshLanguage ? window.MoshLanguage.setText(cancel,'إلغاء الأمر') : (cancel.textContent='إلغاء الأمر');cancel.setAttribute('onclick',"salesList('editcustomer')");}
const customerActions=host.querySelector('.customer-form-actions');if(customerActions)customerActions.insertAdjacentHTML('beforeend',`<button class="btn danger" onclick="deleteCustomerConfig('${String(customer.id||'').replace(/'/g,"\\'")}')">${taskViewMarkup('حذف العميل')}</button>`);
setCustomerFormValue('newCustomerType',customer.type||'company');setCustomerFormValue('newCustomerName',customer.nameAr||customer.name||'');setCustomerFormValue('newCustomerNameEn',customer.nameEn||'');setCustomerFormValue('newCustomerLegalName',customer.legalName||customer.name||'');setCustomerFormValue('newCustomerIndustry',customer.industry||'');setCustomerFormValue('newCustomerWebsite',customer.website||'');setCustomerFormValue('newCustomerActive',customer.active===false?'0':'1');setCustomerFormValue('newCustomerContact',customer.contact||'');setCustomerFormValue('newCustomerJobTitle',customer.jobTitle||'');setCustomerFormValue('newCustomerPhone',customer.phone||'');setCustomerFormValue('newCustomerAlternatePhone',customer.alternatePhone||'');setCustomerFormValue('newCustomerWhatsapp',customer.whatsapp||'');setCustomerFormValue('newCustomerEmail',customer.email||'');setCustomerFormValue('newCustomerPreferredContact',customer.preferredContact||'واتساب');setCustomerFormValue('newCustomerCountry',customer.country||'');setCustomerFormValue('newCustomerCity',customer.city||'');setCustomerFormValue('newCustomerAddress',customer.address||'');setCustomerFormValue('newCustomerBillingAddress',customer.billingAddress||'');setCustomerFormValue('newCustomerDeliveryAddress',customer.deliveryAddress||'');setCustomerFormValue('newCustomerTaxNumber',customer.taxNumber||'');setCustomerFormValue('newCustomerCommercialRegister',customer.commercialRegister||'');setCustomerFormValue('newCustomerPaymentTerms',customer.paymentTerms||'');setCustomerFormValue('newCustomerCurrency',customer.currency||'USD');setCustomerFormValue('newCustomerSalesperson',customer.salesperson||'');setCustomerFormValue('newCustomerSource',customer.source||'');setCustomerFormValue('newCustomerNotes',customer.notes||'');newCustomerSecondaryContactCounter=0;const contactsHost=document.getElementById('secondaryCustomerContacts');if(contactsHost)contactsHost.innerHTML='';(customer.secondaryContacts||[]).forEach(contact=>addSecondaryCustomerContact(contact));window.MoshCustomerContacts?.setupPrivacyAction(host.firstElementChild,customer,{editing:true});}
function updateCustomerNameReferences(){ /* Laravel maintains customer references atomically. */ }
async function saveEditedCustomer(customerId){if(!hasPermission('editCustomers')){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('لا تملك صلاحية تعديل العميل.'))??(window.MoshLanguage.uiCaption('لا تملك صلاحية تعديل العميل.',"You don't have the power to modify the client.")))):(window.MoshLanguage?.english('لا تملك صلاحية تعديل العميل.') ?? 'لا تملك صلاحية تعديل العميل.'))));return;}const customer=(state.customers||[]).find(c=>String(c.id)===String(customerId));if(!customer){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('تعذر العثور على العميل.'))??(window.MoshLanguage.uiCaption('تعذر العثور على العميل.',"The customer could not be found.")))):(window.MoshLanguage?.english('تعذر العثور على العميل.') ?? 'تعذر العثور على العميل.'))));return;}
const get=id=>document.getElementById(id);const nameAr=(get('newCustomerName')?.value||'').trim(),nameEn=(get('newCustomerNameEn')?.value||'').trim(),name=nameAr||nameEn;if(!name){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('أدخل اسم العميل بالعربية أو الإنكليزية.'))??(window.MoshLanguage.uiCaption('أدخل اسم العميل بالعربية أو الإنكليزية.',"Enter the customer name in Arabic or English.")))):(window.MoshLanguage?.english('أدخل اسم العميل بالعربية أو الإنكليزية.') ?? 'أدخل اسم العميل بالعربية أو الإنكليزية.'))));get('newCustomerName')?.focus();return;}
const duplicate=(state.customers||[]).find(c=>
String(c.id)!==String(customerId)&&
normalizeCustomerName(c.name)===normalizeCustomerName(name)
);if(duplicate){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('يوجد عميل آخر بهذا الاسم.'))??(window.MoshLanguage.uiCaption('يوجد عميل آخر بهذا الاسم.',"There's another agent by that name.")))):(window.MoshLanguage?.english('يوجد عميل آخر بهذا الاسم.') ?? 'يوجد عميل آخر بهذا الاسم.'))));get('newCustomerName')?.focus();get('newCustomerName')?.select();return;}
const email=(get('newCustomerEmail')?.value||'').trim();if(email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('البريد الإلكتروني غير صحيح.'))??(window.MoshLanguage.uiCaption('البريد الإلكتروني غير صحيح.',"The email address is invalid.")))):(window.MoshLanguage?.english('البريد الإلكتروني غير صحيح.') ?? 'البريد الإلكتروني غير صحيح.'))));get('newCustomerEmail')?.focus();return;}
const secondaryContacts=collectSecondaryCustomerContacts();if(secondaryContacts===null)return;const address=(get('newCustomerAddress')?.value||'').trim();const billingAddress=(get('newCustomerBillingAddress')?.value||'').trim()||address;const deliveryAddress=(get('newCustomerDeliveryAddress')?.value||'').trim()||address;const data={type:get('newCustomerType')?.value||'company',name,nameAr,nameEn,legalName:(get('newCustomerLegalName')?.value||'').trim()||name,industry:(get('newCustomerIndustry')?.value||'').trim(),contact:(get('newCustomerContact')?.value||'').trim(),jobTitle:(get('newCustomerJobTitle')?.value||'').trim(),phone:(get('newCustomerPhone')?.value||'').trim(),alternatePhone:(get('newCustomerAlternatePhone')?.value||'').trim(),whatsapp:(get('newCustomerWhatsapp')?.value||'').trim(),email,website:(get('newCustomerWebsite')?.value||'').trim(),country:(get('newCustomerCountry')?.value||'').trim(),city:(get('newCustomerCity')?.value||'').trim(),address,billingAddress,deliveryAddress,taxNumber:(get('newCustomerTaxNumber')?.value||'').trim(),commercialRegister:(get('newCustomerCommercialRegister')?.value||'').trim(),paymentTerms:get('newCustomerPaymentTerms')?.value||'',currency:get('newCustomerCurrency')?.value||'USD',salesperson:(get('newCustomerSalesperson')?.value||'').trim(),source:get('newCustomerSource')?.value||'',preferredContact:get('newCustomerPreferredContact')?.value||'واتساب',notes:(get('newCustomerNotes')?.value||'').trim(),active:get('newCustomerActive')?.value!=='0',secondaryContacts
};
const button = get('newCustomerSaveButton');
if (!button || button.disabled) return;
const ownerId = String(MoshApi.user?.id || '');
const version = button.customerEditVersion ?? customer._version;
const signature = JSON.stringify([ownerId, String(customerId), version, data]);
if (button.customerEditAttempt?.signature !== signature) {
  button.customerEditAttempt = {signature, key:crypto.randomUUID(), data, version};
}
const attempt = button.customerEditAttempt;
button.disabled = true;
button.setAttribute('aria-busy', 'true');
try {
  await MoshApi.updateCustomer(customerId, attempt.data, attempt.version, attempt.key, ownerId);
  delete button.customerEditAttempt;
  if (button.isConnected && String(MoshApi.user?.id || '') === ownerId) salesList('editcustomer');
} catch (error) {
  if (button.isConnected && String(MoshApi.user?.id || '') === ownerId) MoshApi.showError(error);
} finally {
  button.disabled = false;
  button.removeAttribute('aria-busy');
}
}
async function deleteCustomerConfig(customerId){if(!hasPermission('editCustomers')){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('لا تملك صلاحية حذف العميل.'))??(window.MoshLanguage.uiCaption('لا تملك صلاحية حذف العميل.',"You don't have the power to delete the client.")))):(window.MoshLanguage?.english('لا تملك صلاحية حذف العميل.') ?? 'لا تملك صلاحية حذف العميل.'))));return;}const customer=(state.customers||[]).find(c=>String(c.id)===String(customerId));if(!customer||!confirm(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('حذف العميل؟'))??(window.MoshLanguage.uiCaption('حذف العميل؟',"Delete the client?")))):(window.MoshLanguage?.english('حذف العميل؟') ?? 'حذف العميل؟')))))return;pushAppUndo();state.customers=state.customers.filter(c=>String(c.id)!==String(customerId));customersCatalog=state.customers;try{await save();}catch(_){return;}salesList('editcustomer');}
function nextServiceId(){let max=0;(state.services||[]).forEach(s=>{const m=String(s.id||'').match(/(\d+)$/);if(m)max=Math.max(max,Number(m[1])||0);});return 'SRV/'+String(max+1).padStart(5,'0');}
function findServiceByName(name){const key=String(name||'').trim().toLocaleLowerCase();if(!key)return null;return(state.services||[]).find(s=>String(s.name||'').trim().toLocaleLowerCase()===key)||null;}
const SALES_CATALOG_CURRENCIES = ['USD', 'SYP', 'EUR', 'AED', 'SAR', 'LBP', 'JOD', 'TRY', 'EGP'];
const SALES_CATALOG_MAX_UNIT_PRICE = 999999999.99;
function renderServiceList() { renderServiceCatalogList(); }
function renderEditServiceList() { renderServiceCatalogList(true); }
function renderServiceCatalogList(editing = false) {
  const host = document.getElementById('salesDynamic');
  if (!host) return;
  const listKey = editing ? 'editservices' : 'services';
  const title = editing
    ? '<span data-mosh-language-label="Edit Service"><span data-mosh-arabic-source>تعديل خدمة</span></span>'
    : '<span data-mosh-language-label="Services"><span data-mosh-arabic-source>قائمة الخدمات</span></span>';
  const result = filterAndPageAppList(listKey, state.services || [], service => [
    service.serviceCode, service.name, service.category, service.serviceDescription,
    service.defaultUnitPrice, service.defaultCurrency || 'USD',
    editing ? '' : (service.active === false ? 'غير نشطة' : 'نشطة'),
  ].join(' '));
  const openAction = editing ? 'renderEditServiceForm' : 'renderServiceDetails';
  document.getElementById('crumb').innerHTML = `<b><span data-mosh-language-label="Sales"><span data-mosh-arabic-source>قسم المبيعات</span></span></b> / ${title}`;
  host.innerHTML = `<div class="panel">
    <div class="toolbar" style="padding:12px;margin:0"><div class="toolbar-left">
      <h3 style="margin:0">${title}</h3>
      <span class="muted">${result.total} <span data-mosh-language-label="Service"><span data-mosh-arabic-source>خدمة</span></span></span>
    </div></div>
    <table class="list-table">
      <thead><tr>
        <th><span data-mosh-language-label="Service name"><span data-mosh-arabic-source>اسم الخدمة</span></span></th>
        <th><span data-mosh-language-label="Default unit price"><span data-mosh-arabic-source>سعر الوحدة الافتراضي</span></span></th>
        <th><span data-mosh-language-label="Currency"><span data-mosh-arabic-source>العملة</span></span></th>
      </tr></thead>
      <tbody>${result.items.length ? result.items.map(service => `<tr onclick="${openAction}(${MoshTaskUI.arg(service.id)})" style="cursor:pointer">
        <td><div class="service-list-name">${esc(service.name || '—')}</div></td>
        <td>${serviceCatalogPriceLabel(service.defaultUnitPrice)}</td>
        <td>${esc(service.defaultCurrency || 'USD')}</td>
      </tr>`).join('') : `<tr><td class="empty" colspan="3"><span data-mosh-language-label="No services match the search."><span data-mosh-arabic-source>لا يوجد خدمات مطابقة.</span></span></td></tr>`}</tbody>
    </table>
    ${appListPagerHtml(listKey, result, {placeholder: editing ? 'بحث باسم الخدمة...' : 'بحث باسم الخدمة أو التصنيف...'})}
  </div>`;
}
function serviceCatalogPriceLabel(price) {
  return price === null || price === undefined || price === '' ? '—' : money(price);
}
function serviceDetailValue(value,suffix=''){if(value===null || value===undefined || value==='')return '—';return String(value)+(suffix||'');}
function renderServiceDetails(serviceId){const service=(state.services||[]).find(s=>String(s.id)===String(serviceId));if(!service){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('تعذر العثور على الخدمة.'))??(window.MoshLanguage.uiCaption('تعذر العثور على الخدمة.',"The service could not be found.")))):(window.MoshLanguage?.english('تعذر العثور على الخدمة.') ?? 'تعذر العثور على الخدمة.'))));renderServiceList();return;}
const host=document.getElementById('salesDynamic');if(!host)return;document.getElementById('crumb').innerHTML=
`<b><span data-mosh-language-label="Sales"><span data-mosh-arabic-source>قسم المبيعات</span></span></b> / قائمة الخدمات / ${esc(service.name||service.id||'')}`;host.innerHTML=`
  <div class="panel">
   <div class="toolbar" style="padding:12px;margin:0">
    <div class="toolbar-left">
     <button class="btn" onclick="salesList('servicelist')"><span data-mosh-language-label="Back"><span data-mosh-arabic-source>رجوع</span></span></button>
     <div>
      <h3 style="margin:0">${esc(service.name||'—')}</h3>
      <div class="muted" style="margin-top:4px">${esc(service.serviceCode||service.id||'')}</div>
     </div>
    </div>
   </div>

   <div class="customer-form-section">
    <h4><span data-mosh-language-label="Service details"><span data-mosh-arabic-source>بيانات الخدمة</span></span></h4>
    <div class="customer-form-grid three">
     <div><div class="service-detail-label"><span data-mosh-language-label="Service number or code"><span data-mosh-arabic-source>رقم / كود الخدمة</span></span></div><span class="service-detail-value">${esc(serviceDetailValue(service.serviceCode||service.id))}</span></div>
     <div><div class="service-detail-label"><span data-mosh-language-label="Service name"><span data-mosh-arabic-source>اسم الخدمة</span></span></div><span class="service-detail-value">${esc(serviceDetailValue(service.name))}</span></div>
     <div><div class="service-detail-label"><span data-mosh-language-label="Service category"><span data-mosh-arabic-source>تصنيف الخدمة</span></span></div><span class="service-detail-value">${esc(serviceDetailValue(service.category))}</span></div>
     <div><div class="service-detail-label"><span data-mosh-language-label="Service status"><span data-mosh-arabic-source>حالة الخدمة</span></span></div><span class="service-detail-value">${service.active===false?'غير نشطة':'نشطة'}</span></div>
     <div><div class="service-detail-label"><span data-mosh-language-label="Default unit price"><span data-mosh-arabic-source>سعر الوحدة الافتراضي</span></span></div><span class="service-detail-value">${serviceCatalogPriceLabel(service.defaultUnitPrice)}</span></div>
     <div><div class="service-detail-label"><span data-mosh-language-label="Default currency"><span data-mosh-arabic-source>العملة الافتراضية</span></span></div><span class="service-detail-value">${esc(service.defaultCurrency || 'USD')}</span></div>
     <div style="grid-column:1/-1"><div class="service-detail-label"><span data-mosh-language-label="Service description"><span data-mosh-arabic-source>وصف الخدمة</span></span></div><span class="service-detail-value">${esc(serviceDetailValue(service.serviceDescription))}</span></div>
    </div>
   </div>
  </div>`;}
function renderNewServiceForm(){const host=document.getElementById('salesDynamic');if(!host)return;document.getElementById('crumb').innerHTML='<b><span data-mosh-language-label="Sales"><span data-mosh-arabic-source>قسم المبيعات</span></span></b> / إضافة خدمة';const autoCode=nextServiceId();host.innerHTML=`
  <div class="panel">
   <div class="toolbar" style="padding:12px;margin:0">
    <div class="toolbar-left">
     <h3 style="margin:0"><span data-mosh-language-label="Add Service"><span data-mosh-arabic-source>إضافة خدمة</span></span></h3>
     <span class="muted"><span data-mosh-language-label="Service record"><span data-mosh-arabic-source>بطاقة خدمة</span></span></span>
    </div>
   </div>

   <div class="customer-form-section">
    <h4><span data-mosh-language-label="Service details"><span data-mosh-arabic-source>بيانات الخدمة</span></span></h4>
    <div class="customer-form-grid">
     <div class="field">
      <label><span data-mosh-language-label="Service number or code"><span data-mosh-arabic-source>رقم / كود الخدمة</span></span></label>
      <input id="serviceCode" value="${esc(autoCode)}" readonly style="opacity:.78;cursor:not-allowed">
     </div>
     <div class="field">
      <label><span data-mosh-language-label="Service name"><span data-mosh-arabic-source>اسم الخدمة</span></span> <span class="customer-required">*</span></label>
      <input id="serviceName" placeholder="مثال: إدارة منصات التواصل الاجتماعي" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;مثال: إدارة منصات التواصل الاجتماعي&quot;,&quot;Example: Social media management&quot;]}">
     </div>
     <div class="field">
      <label><span data-mosh-language-label="Service category"><span data-mosh-arabic-source>تصنيف الخدمة</span></span></label>
      <input id="serviceCategory" placeholder="تصميم، تصوير، تسويق، طباعة..." data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;تصميم، تصوير، تسويق، طباعة...&quot;,&quot;Design, photography, marketing, printing…&quot;]}">
     </div>
     <div class="field">
      <label><span data-mosh-language-label="Service status"><span data-mosh-arabic-source>حالة الخدمة</span></span></label>
      <select id="serviceActive">
       <option value="1" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Active&quot;]}">نشطة</option>
       <option value="0" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Inactive&quot;]}">غير نشطة</option>
      </select>
     </div>
     <div class="field">
      <label for="serviceDefaultUnitPrice"><span data-mosh-language-label="Default unit price"><span data-mosh-arabic-source>سعر الوحدة الافتراضي</span></span></label>
      <input id="serviceDefaultUnitPrice" inputmode="decimal" dir="ltr" autocomplete="off" aria-describedby="serviceDefaultPriceHelp">
     </div>
     <div class="field">
      <label for="serviceDefaultCurrency"><span data-mosh-language-label="Default currency"><span data-mosh-arabic-source>العملة الافتراضية</span></span></label>
      <select id="serviceDefaultCurrency">${SALES_CATALOG_CURRENCIES.map(code => `<option value="${code}">${code}</option>`).join('')}</select>
     </div>
     <div class="field" style="grid-column:1/-1">
      <label><span data-mosh-language-label="Service description"><span data-mosh-arabic-source>وصف الخدمة</span></span></label>
      <textarea id="serviceDescription" rows="5" placeholder="وصف واضح لما تتضمنه الخدمة" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;وصف واضح لما تتضمنه الخدمة&quot;,&quot;Describe what the service includes&quot;]}"></textarea>
     </div>
    </div>

    <div id="serviceDefaultPriceHelp" class="muted" style="margin-top:12px;line-height:1.7">
     <span data-mosh-language-label="Selecting this service in a task fills in its default price and currency. You can edit both for each task. Leave the default price blank if needed."><span data-mosh-arabic-source>عند اختيار هذه الخدمة في مهمة، يظهر سعرها وعملتها الافتراضيان ويمكن تعديلهما لكل مهمة. يمكنك ترك السعر الافتراضي فارغًا.</span></span>
    </div>
   </div>

   <p id="newServiceError" class="muted" role="alert" hidden></p>
   <div class="customer-form-actions">
    <button type="button" id="newServiceSaveButton" class="btn primary" onclick="saveNewService()"><span data-mosh-language-label="Save service"><span data-mosh-arabic-source>حفظ الخدمة</span></span></button>
    <button class="btn" onclick="salesList('servicelist')"><span data-mosh-language-label="Cancel"><span data-mosh-arabic-source>إلغاء الأمر</span></span></button>
   </div>
  </div>`;document.getElementById('serviceName')?.focus();}
function readServiceForm() {
  const get = id => document.getElementById(id);
  const price = (get('serviceDefaultUnitPrice')?.value || '').trim()
    .replace(/[٠-٩]/g, digit => '٠١٢٣٤٥٦٧٨٩'.indexOf(digit))
    .replace(/[۰-۹]/g, digit => '۰۱۲۳۴۵۶۷۸۹'.indexOf(digit))
    .replace(/٫/g, '.');
  return {
    name: (get('serviceName')?.value || '').trim(),
    category: (get('serviceCategory')?.value || '').trim(),
    serviceDescription: (get('serviceDescription')?.value || '').trim(),
    active: get('serviceActive')?.value !== '0',
    defaultUnitPrice: price || null,
    defaultCurrency: get('serviceDefaultCurrency')?.value || 'USD',
  };
}
function validateServiceForm(data,excludeId=null){if(!data.name){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('اسم الخدمة إجباري.'))??(window.MoshLanguage.uiCaption('اسم الخدمة إجباري.',"Service name is mandatory.")))):(window.MoshLanguage?.english('اسم الخدمة إجباري.') ?? 'اسم الخدمة إجباري.'))));document.getElementById('serviceName')?.focus();return false;}
const duplicateName=(state.services||[]).find(s=>
String(s.id)!==String(excludeId||'')&&
String(s.name||'').trim().toLocaleLowerCase()===data.name.toLocaleLowerCase()
);if(duplicateName){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('يوجد خدمة بهذا الاسم مسبقًا.'))??(window.MoshLanguage.uiCaption('يوجد خدمة بهذا الاسم مسبقًا.',"There's a service with that name already.")))):(window.MoshLanguage?.english('يوجد خدمة بهذا الاسم مسبقًا.') ?? 'يوجد خدمة بهذا الاسم مسبقًا.'))));document.getElementById('serviceName')?.focus();return false;}
if (data.defaultUnitPrice !== null && (!/^\d+(?:\.\d{1,2})?$/.test(data.defaultUnitPrice) || Number(data.defaultUnitPrice) > SALES_CATALOG_MAX_UNIT_PRICE)) {
  alert(window.MoshLanguage?.locale() === 'en-GB'
    ? 'Enter a unit price from 0 to 999,999,999.99 with up to two decimal places.'
    : 'أدخل سعر الوحدة من 0 إلى 999,999,999.99 وبحد أقصى منزلتين عشريتين.');
  document.getElementById('serviceDefaultUnitPrice')?.focus();
  return false;
}
return true;}
async function saveNewService() {
  const button = document.getElementById('newServiceSaveButton');
  if (!button || button.disabled) return;
  const note = document.getElementById('newServiceError');
  note.hidden = true;
  note.textContent = '';
  const data = readServiceForm();
  if (!validateServiceForm(data)) return;

  const owner = String(MoshApi.user?.id || '');
  const signature = JSON.stringify([owner, data]);
  if (button.serviceAttempt?.signature !== signature) {
    const code = nextServiceId();
    button.serviceAttempt = {
      signature,
      key:crypto.randomUUID(),
      service:{id:code, serviceCode:code, ...data, createdAt:new Date().toISOString(), createdBy:currentUserDisplayName()},
    };
  }
  const attempt = button.serviceAttempt;
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  pushAppUndo();
  try {
    await MoshApi.createService(attempt.service, attempt.key);
    delete button.serviceAttempt;
    if (String(MoshApi.user?.id || '') === owner && button.isConnected &&
        document.getElementById('salesApp')?.classList.contains('active')) salesList('servicelist');
  } catch (error) {
    if (error.status && !error.network) delete button.serviceAttempt;
    if (String(MoshApi.user?.id || '') === owner && note.isConnected) {
      note.textContent = error.message || (window.MoshLanguage?.locale() === 'en-GB' ? 'Could not save the service.' : 'تعذّر حفظ الخدمة.');
      note.hidden = false;
    }
  } finally {
    button.disabled = false;
    button.removeAttribute('aria-busy');
  }
}
function setServiceFormValue(id,value){const el=document.getElementById(id);if(!el)return;el.value=value===undefined||value===null?'':String(value);}
function renderEditServiceForm(serviceId){const service=(state.services||[]).find(s=>String(s.id)===String(serviceId));if(!service){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('تعذر العثور على الخدمة.'))??(window.MoshLanguage.uiCaption('تعذر العثور على الخدمة.',"The service could not be found.")))):(window.MoshLanguage?.english('تعذر العثور على الخدمة.') ?? 'تعذر العثور على الخدمة.'))));renderEditServiceList();return;}
renderNewServiceForm();document.getElementById('crumb').innerHTML=
`<b><span data-mosh-language-label="Sales"><span data-mosh-arabic-source>قسم المبيعات</span></span></b> / تعديل خدمة / ${esc(service.name||service.id||'')}`;const host=document.getElementById('salesDynamic');const heading=host?.querySelector('.toolbar h3');if(heading)window.MoshLanguage ? window.MoshLanguage.setText(heading,'تعديل خدمة') : (heading.textContent='تعديل خدمة');const sub=host?.querySelector('.toolbar .muted');if(sub)sub.textContent=`${service.serviceCode||service.id||''} — ${service.name||''}`;const primary=host?.querySelector('.customer-form-actions .btn.primary');if(primary){window.MoshLanguage ? window.MoshLanguage.setText(primary,'حفظ التعديلات') : (primary.textContent='حفظ التعديلات');primary.setAttribute('onclick',`saveEditedService('${String(service.id||'').replace(/'/g,"\\'")}')`);}
const cancel=host?.querySelector('.customer-form-actions .btn:not(.primary)');if(cancel){window.MoshLanguage ? window.MoshLanguage.setText(cancel,'إلغاء الأمر') : (cancel.textContent='إلغاء الأمر');cancel.setAttribute('onclick',"salesList('editservice')");}
const serviceActions=host?.querySelector('.customer-form-actions');if(serviceActions)serviceActions.insertAdjacentHTML('beforeend',`<button class="btn danger" onclick="deleteServiceConfig('${String(service.id||'').replace(/'/g,"\\'")}')"><span data-mosh-language-label="Delete Service"><span data-mosh-arabic-source>حذف الخدمة</span></span></button>`);
setServiceFormValue('serviceCode',service.serviceCode||service.id||'');setServiceFormValue('serviceName',service.name||'');setServiceFormValue('serviceCategory',service.category||'');setServiceFormValue('serviceDescription',service.serviceDescription||'');setServiceFormValue('serviceActive',service.active===false?'0':'1');
setServiceFormValue('serviceDefaultUnitPrice', service.defaultUnitPrice);
setServiceFormValue('serviceDefaultCurrency', service.defaultCurrency || 'USD');}
async function saveEditedService(serviceId){const service=(state.services||[]).find(s=>String(s.id)===String(serviceId));if(!service){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('تعذر العثور على الخدمة.'))??(window.MoshLanguage.uiCaption('تعذر العثور على الخدمة.',"The service could not be found.")))):(window.MoshLanguage?.english('تعذر العثور على الخدمة.') ?? 'تعذر العثور على الخدمة.'))));return;}
const data=readServiceForm();if(!validateServiceForm(data,serviceId))return;pushAppUndo();const preservedCode=service.serviceCode||service.id||serviceId;['salePrice','cost','currency','taxRate','unit','durationValue','durationUnit','responsibleDepartment','notes']
.forEach(key=>delete service[key]);Object.assign(service,data,{serviceCode:preservedCode,updatedAt:new Date().toISOString(),updatedBy:currentUserDisplayName()
});servicesCatalog=state.services;try{await save();}catch(_){return;}salesList('editservice');}
async function deleteServiceConfig(serviceId){const service=(state.services||[]).find(s=>String(s.id)===String(serviceId));if(!service||!confirm(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('حذف الخدمة؟'))??(window.MoshLanguage.uiCaption('حذف الخدمة؟',"Delete the service?")))):(window.MoshLanguage?.english('حذف الخدمة؟') ?? 'حذف الخدمة؟')))))return;pushAppUndo();state.services=state.services.filter(s=>String(s.id)!==String(serviceId));servicesCatalog=state.services;try{await save();}catch(_){return;}salesList('editservice');}
function nextCustomerId(){return 'CUST/'+crypto.randomUUID();}
function renderNewCustomerForm(hostOverride,editing=false){const host=hostOverride||document.getElementById('salesDynamic');if(!host)return;newCustomerSecondaryContactCounter=0;host.innerHTML=`
  <div class="panel">
   <div class="toolbar" style="padding:12px;margin:0">
    <div class="toolbar-left">
     <h3 style="margin:0"><span data-mosh-language-label="Add Customer"><span data-mosh-arabic-source>إضافة عميل جديد</span></span></h3>
     <span class="muted"><span data-mosh-language-label="Full customer record"><span data-mosh-arabic-source>بطاقة عميل كاملة</span></span></span>
    </div>
   </div>

   <div class="customer-form-section">
    <h4><span data-mosh-language-label="Basic details"><span data-mosh-arabic-source>البيانات الأساسية</span></span></h4>
    <div class="customer-form-grid">
     <div class="field">
      <label><span data-mosh-language-label="Customer type"><span data-mosh-arabic-source>نوع العميل</span></span> <span class="customer-required">*</span></label>
      <select id="newCustomerType">
       <option value="company" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Company or organization&quot;]}">شركة / مؤسسة</option>
       <option value="person" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Individual&quot;]}">فرد</option>
      </select>
     </div>
     <div class="field">
      <label><span data-mosh-language-label="Customer name in Arabic"><span data-mosh-arabic-source>اسم العميل / عربي</span></span> <span class="customer-required">*</span></label>
      <input id="newCustomerName" placeholder="الاسم الذي سيظهر في النظام" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;الاسم الذي سيظهر في النظام&quot;,&quot;Name to display in MOSH&quot;]}">
     </div>
<div class="field"><label><span data-mosh-language-label="Customer name in English"><span data-mosh-arabic-source>اسم العميل / إنكليزي</span></span></label><input id="newCustomerNameEn" dir="ltr" maxlength="500" placeholder="English name"></div>
     <div class="field">
      <label><span data-mosh-language-label="Legal name"><span data-mosh-arabic-source>الاسم القانوني</span></span></label>
      <input id="newCustomerLegalName" placeholder="الاسم المسجل رسميًا" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;الاسم المسجل رسميًا&quot;,&quot;Registered legal name&quot;]}">
     </div>
     <div class="field">
      <label><span data-mosh-language-label="Industry"><span data-mosh-arabic-source>مجال العمل</span></span></label>
      <input id="newCustomerIndustry" placeholder="مثال: أغذية، عقارات، تجارة..." data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;مثال: أغذية، عقارات، تجارة...&quot;,&quot;Example: Food, real estate, or retail…&quot;]}">
     </div>
     <div class="field">
      <label><span data-mosh-language-label="Website"><span data-mosh-arabic-source>الموقع الإلكتروني</span></span></label>
      <input id="newCustomerWebsite" placeholder="www.example.com">
     </div>
     <div class="field">
      <label><span data-mosh-language-label="Customer status"><span data-mosh-arabic-source>حالة العميل</span></span></label>
      <select id="newCustomerActive">
       <option value="1" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Active&quot;]}">نشط</option>
       <option value="0" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Inactive&quot;]}">غير نشط</option>
      </select>
     </div>
    </div>
   </div>

   <div class="customer-form-section">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
     <h4 style="margin:0"><span data-mosh-language-label="Contact details"><span data-mosh-arabic-source>بيانات التواصل</span></span></h4>
     <button type="button" class="btn" onclick="addSecondaryCustomerContact()"><span data-mosh-language-label="+ Add another contact"><span data-mosh-arabic-source>+ إضافة شخص تواصل آخر</span></span></button>
    </div>

    <div class="customer-form-grid three" style="margin-top:14px">
     <div class="field">
      <label><span data-mosh-language-label="Primary contact"><span data-mosh-arabic-source>الشخص المسؤول الأساسي</span></span></label>
      <input id="newCustomerContact" placeholder="مثال: المدير العام" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;مثال: المدير العام&quot;,&quot;Example: General manager&quot;]}">
     </div>
     <div class="field">
      <label><span data-mosh-language-label="Job Title"><span data-mosh-arabic-source>المسمى الوظيفي</span></span></label>
      <input id="newCustomerJobTitle" placeholder="مدير عام، مدير مشتريات، مدير تسويق..." data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;مدير عام، مدير مشتريات، مدير تسويق...&quot;,&quot;General manager, purchasing manager, marketing manager…&quot;]}">
     </div>
     <div class="field">
      <label><span data-mosh-language-label="Primary phone"><span data-mosh-arabic-source>الهاتف الرئيسي</span></span></label>
      <input id="newCustomerPhone" placeholder="+963 ...">
     </div>
     <div class="field">
      <label><span data-mosh-language-label="Additional phone"><span data-mosh-arabic-source>هاتف إضافي</span></span></label>
      <input id="newCustomerAlternatePhone" placeholder="+963 ...">
     </div>
     <div class="field">
      <label><span data-mosh-language-label="WhatsApp"><span data-mosh-arabic-source>واتساب</span></span></label>
      <input id="newCustomerWhatsapp" placeholder="+963 ...">
     </div>
     <div class="field">
      <label><span data-mosh-language-label="Email"><span data-mosh-arabic-source>البريد الإلكتروني</span></span></label>
      <input id="newCustomerEmail" type="email" placeholder="name@company.com">
     </div>
     <div class="field">
      <label><span data-mosh-language-label="Preferred contact method"><span data-mosh-arabic-source>طريقة التواصل المفضلة</span></span></label>
      <select id="newCustomerPreferredContact">
       <option value="واتساب" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;WhatsApp&quot;]}">واتساب</option>
       <option value="هاتف" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Phone&quot;]}">هاتف</option>
       <option value="بريد إلكتروني" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Email&quot;]}">بريد إلكتروني</option>
      </select>
     </div>
    </div>

    <div id="secondaryCustomerContacts" class="secondary-contacts-wrap"></div>
   </div>

   <div class="customer-form-section">
    <h4><span data-mosh-language-label="Addresses"><span data-mosh-arabic-source>العناوين</span></span></h4>
    <div class="customer-form-grid">
     <div class="field">
      <label><span data-mosh-language-label="Country"><span data-mosh-arabic-source>الدولة</span></span></label>
      <input id="newCustomerCountry" value="سوريا">
     </div>
     <div class="field">
      <label><span data-mosh-language-label="City"><span data-mosh-arabic-source>المدينة</span></span></label>
      <input id="newCustomerCity">
     </div>
     <div class="field" style="grid-column:1/-1">
      <label><span data-mosh-language-label="Primary address"><span data-mosh-arabic-source>العنوان الرئيسي</span></span></label>
      <input id="newCustomerAddress">
     </div>
     <div class="field" style="grid-column:1/-1">
      <label><span data-mosh-language-label="Billing address"><span data-mosh-arabic-source>عنوان الفوترة</span></span></label>
      <input id="newCustomerBillingAddress" placeholder="إذا تركته فارغًا يعتمد العنوان الرئيسي" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;إذا تركته فارغًا يعتمد العنوان الرئيسي&quot;,&quot;Leave blank to use the primary address&quot;]}">
     </div>
     <div class="field" style="grid-column:1/-1">
      <label><span data-mosh-language-label="Delivery address"><span data-mosh-arabic-source>عنوان التسليم</span></span></label>
      <input id="newCustomerDeliveryAddress" placeholder="إذا تركته فارغًا يعتمد العنوان الرئيسي" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;إذا تركته فارغًا يعتمد العنوان الرئيسي&quot;,&quot;Leave blank to use the primary address&quot;]}">
     </div>
    </div>
   </div>

   <div class="customer-form-section">
    <h4><span data-mosh-language-label="Billing and legal information"><span data-mosh-arabic-source>الفوترة والبيانات القانونية</span></span></h4>
    <div class="customer-form-grid three">
     <div class="field">
      <label><span data-mosh-language-label="Tax number"><span data-mosh-arabic-source>الرقم الضريبي</span></span></label>
      <input id="newCustomerTaxNumber">
     </div>
     <div class="field">
      <label><span data-mosh-language-label="Company registration number"><span data-mosh-arabic-source>السجل التجاري</span></span></label>
      <input id="newCustomerCommercialRegister">
     </div>
     <div class="field">
      <label><span data-mosh-language-label="Payment terms"><span data-mosh-arabic-source>شروط السداد</span></span></label>
      <select id="newCustomerPaymentTerms">
       <option value="" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Unspecified&quot;]}">بدون تحديد</option>
       <option value="نقداً" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Cash&quot;]}">نقداً</option>
       <option value="7 أيام" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;7 days&quot;]}">7 أيام</option>
       <option value="15 يوم" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;15 days&quot;]}">15 يوم</option>
       <option value="30 يوم" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;30 days&quot;]}">30 يوم</option>
       <option value="45 يوم" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;45 days&quot;]}">45 يوم</option>
       <option value="60 يوم" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;60 days&quot;]}">60 يوم</option>
      </select>
     </div>
     <div class="field">
      <label><span data-mosh-language-label="Default currency"><span data-mosh-arabic-source>العملة الافتراضية</span></span></label>
      <select id="newCustomerCurrency">
       <option value="USD">USD</option>
       <option value="SYP">SYP</option>
       <option value="AED">AED</option>
       <option value="SAR">SAR</option>
       <option value="EUR">EUR</option>
      </select>
     </div>
    </div>
   </div>

   <div class="customer-form-section">
    <h4><span data-mosh-language-label="Internal sales information"><span data-mosh-arabic-source>بيانات المبيعات الداخلية</span></span></h4>
    <div class="customer-form-grid">
     <div class="field">
      <label><span data-mosh-language-label="Sales lead"><span data-mosh-arabic-source>مسؤول المبيعات</span></span></label>
      <input id="newCustomerSalesperson" list="customerSalespeopleList" placeholder="الموظف المسؤول عن العميل" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;الموظف المسؤول عن العميل&quot;,&quot;Employee responsible for the customer&quot;]}"><datalist id="customerSalespeopleList">${salespersonDatalistOptions()}</datalist>
     </div>
     <div class="field">
      <label><span data-mosh-language-label="Customer source"><span data-mosh-arabic-source>مصدر العميل</span></span></label>
      <select id="newCustomerSource">
       <option value="" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Unspecified&quot;]}">بدون تحديد</option>
       <option value="عميل سابق" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Former customer&quot;]}">عميل سابق</option>
       <option value="توصية" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Recommendation&quot;]}">توصية</option>
       <option value="اتصال مباشر" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Direct contact&quot;]}">اتصال مباشر</option>
       <option value="معرض" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Portfolio&quot;]}">معرض</option>
       <option value="سوشال ميديا" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Social Media&quot;]}">سوشال ميديا</option>
       <option value="موقع إلكتروني" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Website&quot;]}">موقع إلكتروني</option>
       <option value="أخرى" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Other&quot;]}">أخرى</option>
      </select>
     </div>
     <div class="field" style="grid-column:1/-1">
      <label><span data-mosh-language-label="Internal notes"><span data-mosh-arabic-source>ملاحظات داخلية</span></span></label>
      <textarea id="newCustomerNotes" rows="4" placeholder="أي معلومات مهمة عن العميل أو طريقة التعامل معه" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;أي معلومات مهمة عن العميل أو طريقة التعامل معه&quot;,&quot;Important information about the customer or working with them&quot;]}"></textarea>
     </div>
    </div>
   </div>

   <div class="customer-form-actions">
    <button id="newCustomerSaveButton" class="btn primary" onclick="saveNewCustomer()"><span data-mosh-language-label="Save customer"><span data-mosh-arabic-source>حفظ العميل</span></span></button>
    <button class="btn" onclick="salesList('customergroup')"><span data-mosh-language-label="Cancel"><span data-mosh-arabic-source>إلغاء الأمر</span></span></button>
   </div>
  </div>`;if(!editing){window.MoshSurvey?.setupCreation(host);window.MoshCustomerContacts?.setupCreation(host)}const nameEl=host.querySelector('#newCustomerName');if(nameEl)nameEl.focus();}
let newCustomerSecondaryContactCounter=0;function addSecondaryCustomerContact(prefill=null,host=document.getElementById('secondaryCustomerContacts')){if(!host)return;const id=++newCustomerSecondaryContactCounter;const data=prefill||{};const card=document.createElement('div');card.className='secondary-contact-card';card.dataset.contactId=String(id);card.innerHTML=`
  <div class="secondary-contact-head">
   <b><span data-mosh-language-label="Additional contact"><span data-mosh-arabic-source>شخص تواصل إضافي</span></span></b>
   <button type="button" class="secondary-contact-remove" onclick="removeSecondaryCustomerContact(${id})"><span data-mosh-language-label="Delete"><span data-mosh-arabic-source>حذف</span></span></button>
  </div>
  <div class="customer-form-grid three">
   <div class="field">
    <label><span data-mosh-language-label="Name"><span data-mosh-arabic-source>الاسم</span></span></label>
    <input data-secondary-field="name" value="${esc(data.name||'')}" placeholder="اسم الشخص" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;اسم الشخص&quot;,&quot;Person&#39;s Name&quot;]}">
   </div>
   <div class="field">
    <label><span data-mosh-language-label="Job Title"><span data-mosh-arabic-source>المسمى الوظيفي</span></span></label>
    <input data-secondary-field="jobTitle" value="${esc(data.jobTitle||'')}" placeholder="مدير عام، مدير مشتريات، مدير تسويق..." data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;مدير عام، مدير مشتريات، مدير تسويق...&quot;,&quot;General Manager, Purchasing Manager, Marketing Manager…&quot;]}">
   </div>
   <div class="field">
    <label><span data-mosh-language-label="Phone"><span data-mosh-arabic-source>الهاتف</span></span></label>
    <input data-secondary-field="phone" value="${esc(data.phone||'')}" placeholder="+963 ...">
   </div>
   <div class="field">
    <label><span data-mosh-language-label="WhatsApp"><span data-mosh-arabic-source>واتساب</span></span></label>
    <input data-secondary-field="whatsapp" value="${esc(data.whatsapp||'')}" placeholder="+963 ...">
   </div>
   <div class="field">
    <label><span data-mosh-language-label="Email"><span data-mosh-arabic-source>البريد الإلكتروني</span></span></label>
    <input data-secondary-field="email" type="email" value="${esc(data.email||'')}" placeholder="name@company.com">
   </div>
  </div>
 `;host.appendChild(card);}
function removeSecondaryCustomerContact(id){const host=document.getElementById('secondaryCustomerContacts');if(!host)return;const card=host.querySelector(`.secondary-contact-card[data-contact-id="${id}"]`);if(card)card.remove();}
function collectSecondaryCustomerContacts(host=document.getElementById('secondaryCustomerContacts')){if(!host)return[];const contacts=[];const cards=[...host.querySelectorAll('.secondary-contact-card')];for(const card of cards){const getField=name=>card.querySelector(`[data-secondary-field="${name}"]`);const contact={name:(getField('name')?.value||'').trim(),jobTitle:(getField('jobTitle')?.value||'').trim(),phone:(getField('phone')?.value||'').trim(),whatsapp:(getField('whatsapp')?.value||'').trim(),email:(getField('email')?.value||'').trim()
};const hasAny=Object.values(contact).some(Boolean);if(!hasAny)continue;if(!contact.name){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('اكتب اسم شخص التواصل الإضافي أو احذف البطاقة الفارغة.'))??(window.MoshLanguage.uiCaption('اكتب اسم شخص التواصل الإضافي أو احذف البطاقة الفارغة.',"Write the name of the extra communicator or delete the empty card.")))):(window.MoshLanguage?.english('اكتب اسم شخص التواصل الإضافي أو احذف البطاقة الفارغة.') ?? 'اكتب اسم شخص التواصل الإضافي أو احذف البطاقة الفارغة.'))));getField('name')?.focus();return null;}
if(contact.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email)){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('البريد الإلكتروني لشخص التواصل الإضافي غير صحيح.'))??(window.MoshLanguage.uiCaption('البريد الإلكتروني لشخص التواصل الإضافي غير صحيح.',"The e-mail of an overcommunication person is not right.")))):(window.MoshLanguage?.english('البريد الإلكتروني لشخص التواصل الإضافي غير صحيح.') ?? 'البريد الإلكتروني لشخص التواصل الإضافي غير صحيح.'))));getField('email')?.focus();return null;}
contacts.push(contact);}
return contacts;}
async function saveNewCustomer(){if(!hasPermission('createCustomers')){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('لا تملك صلاحية إضافة عميل.'))??(window.MoshLanguage.uiCaption('لا تملك صلاحية إضافة عميل.',"You don't have the power to add a client.")))):(window.MoshLanguage?.english('لا تملك صلاحية إضافة عميل.') ?? 'لا تملك صلاحية إضافة عميل.'))));return;}const get=id=>document.getElementById(id);const nameAr=(get('newCustomerName')?.value||'').trim(),nameEn=(get('newCustomerNameEn')?.value||'').trim(),name=nameAr||(get('newCustomerPrivate')?.checked?'':nameEn);if(!name){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('أدخل اسم العميل بالعربية أو الإنكليزية.'))??(window.MoshLanguage.uiCaption('أدخل اسم العميل بالعربية أو الإنكليزية.',"Enter the customer name in Arabic or English.")))):(window.MoshLanguage?.english('أدخل اسم العميل بالعربية أو الإنكليزية.') ?? 'أدخل اسم العميل بالعربية أو الإنكليزية.'))));get('newCustomerName')?.focus();return;}
if(getCatalogCustomerByName(name)){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('يوجد عميل بهذا الاسم مسبقًا. استخدم تعديل معلومات عميل.'))??(window.MoshLanguage.uiCaption('يوجد عميل بهذا الاسم مسبقًا. استخدم تعديل معلومات عميل.',"There's an agent with that name already.")))):(window.MoshLanguage?.english('يوجد عميل بهذا الاسم مسبقًا. استخدم تعديل معلومات عميل.') ?? 'يوجد عميل بهذا الاسم مسبقًا. استخدم تعديل معلومات عميل.'))));get('newCustomerName')?.focus();get('newCustomerName')?.select();return;}
let customer;
const privacyToggle = get('newCustomerPrivate');
const privateCreation = !!privacyToggle?.checked;
if (privateCreation && !MoshApi.user?.canManageCustomerPrivacy) return;
const email=(get('newCustomerEmail')?.value||'').trim();if(email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('البريد الإلكتروني غير صحيح.'))??(window.MoshLanguage.uiCaption('البريد الإلكتروني غير صحيح.',"The email address is invalid.")))):(window.MoshLanguage?.english('البريد الإلكتروني غير صحيح.') ?? 'البريد الإلكتروني غير صحيح.'))));get('newCustomerEmail')?.focus();return;}
const address=(get('newCustomerAddress')?.value||'').trim();const billingAddress=(get('newCustomerBillingAddress')?.value||'').trim()||address;const deliveryAddress=(get('newCustomerDeliveryAddress')?.value||'').trim()||address;const secondaryContacts=collectSecondaryCustomerContacts();if(secondaryContacts===null)return;customer={id:nextCustomerId(),type:get('newCustomerType')?.value||'company',name,nameAr,nameEn,legalName:(get('newCustomerLegalName')?.value||'').trim()||name,industry:(get('newCustomerIndustry')?.value||'').trim(),contact:(get('newCustomerContact')?.value||'').trim(),jobTitle:(get('newCustomerJobTitle')?.value||'').trim(),phone:(get('newCustomerPhone')?.value||'').trim(),alternatePhone:(get('newCustomerAlternatePhone')?.value||'').trim(),whatsapp:(get('newCustomerWhatsapp')?.value||'').trim(),email,website:(get('newCustomerWebsite')?.value||'').trim(),country:(get('newCustomerCountry')?.value||'').trim(),city:(get('newCustomerCity')?.value||'').trim(),address,billingAddress,deliveryAddress,taxNumber:(get('newCustomerTaxNumber')?.value||'').trim(),commercialRegister:(get('newCustomerCommercialRegister')?.value||'').trim(),paymentTerms:get('newCustomerPaymentTerms')?.value||'',currency:get('newCustomerCurrency')?.value||'USD',salesperson:(get('newCustomerSalesperson')?.value||'').trim(),source:get('newCustomerSource')?.value||'',preferredContact:get('newCustomerPreferredContact')?.value||'واتساب',notes:(get('newCustomerNotes')?.value||'').trim(),secondaryContacts
};
const industryInput = get('newCustomerIndustry');
if (privateCreation) {
  // The hidden inputs still hold the draft. Keep name-only creation when
  // optional fields contain nothing beyond the initial form defaults.
  const optionalFields = privacyToggle.closest('.panel').querySelectorAll(
    '.field input[id]:not(#newCustomerName), .field select[id]:not(#newCustomerActive), .field textarea[id]'
  );
  const hasDetails = [...optionalFields].some(field => {
    const initial = field.tagName === 'SELECT'
      ? ([...field.options].find(option => option.defaultSelected) || field.options[0])?.value
      : field.defaultValue;
    return field.value !== initial;
  });
  if (!hasDetails && !secondaryContacts.length && !industryInput?.surveyIds?.length) {
    customer = {id:customer.id, name};
  }
  customer.customerPrivate = true;
  if (industryInput?.surveyIds?.length) customer.industryBranches = [...industryInput.surveyIds];
} else {
  customer.active = get('newCustomerActive')?.value !== '0';
  customer.createdAt = new Date().toISOString();
  customer.createdBy = currentUserDisplayName();
  window.MoshSurvey?.prepareCustomer(customer,industryInput);
}
const button = get('newCustomerSaveButton');
if (!button || button.disabled) return;
const ownerId = String(MoshApi.user?.id || '');
const signature = JSON.stringify([ownerId, {...customer, id:null, createdAt:null}]);
// Reuse the same request after a lost response so retrying cannot create a duplicate.
if (button.customerAttempt?.signature !== signature) {
  button.customerAttempt = {signature, customer};
}
const attempt = button.customerAttempt;
button.disabled = true;
button.setAttribute('aria-busy', 'true');
try {
  await MoshApi.flush().catch(() => {});
  if (!ownerId || String(MoshApi.user?.id || '') !== ownerId) {
    throw new Error('تغيّر حساب الدخول أثناء حفظ العميل.');
  }
  // Send only this customer, without unrelated edits from the shared state.
  const saved = await MoshApi.request('/customers', {
    method:'POST', showLoading:true,
    headers:{'Idempotency-Key':attempt.customer.id}, body:attempt.customer,
  });
  if (String(saved?.id || '') !== String(attempt.customer.id) ||
      (privateCreation && saved.customerPrivate !== true)) {
    throw new Error('تعذّر تأكيد حفظ العميل. حدّث قائمة العملاء قبل إعادة المحاولة.');
  }
  await MoshApi.flush().catch(() => {});
  MoshApi.acceptCreatedCustomer(saved, ownerId);
  delete button.customerAttempt;
  if (!button.isConnected) return;
  const marketingModal=document.getElementById('r39MarketingCustomerModal');
  if(marketingModal){marketingModal.remove();window.MoshMarketingCustomer25?.restoreSales?.();window.MoshMarketingV33?.openDashboard?.();}
  else salesList('customergroup');
} catch (error) {
  if (String(MoshApi.user?.id || '') === ownerId && button.isConnected) MoshApi.showError(error);
} finally {
  button.disabled = false;
  button.removeAttribute('aria-busy');
}
}
function renderSalesHome(){currentQuoteId=null;document.getElementById('crumb').innerHTML='<b style="cursor:pointer" onclick="renderSalesHome()"><span data-mosh-language-label="Sales"><span data-mosh-arabic-source>قسم المبيعات</span></span></b>';document.getElementById('salesDynamic').innerHTML=`
    <div class="panel">
      <div class="toolbar" style="padding:14px;margin:0">
        <div class="toolbar-left"><h2 style="margin:0"><span data-mosh-language-label="Sales"><span data-mosh-arabic-source>قسم المبيعات</span></span></h2></div>
      </div>
      <div class="empty"><span data-mosh-language-label="Select an option from the menus above."><span data-mosh-arabic-source>اختر من القوائم العلوية.</span></span></div>
    </div>`;}
function renderQuotationList(addHistory=true){workingQuote=null;if(addHistory&&currentQuoteId!==null)pushHistory({type:'quote',id:currentQuoteId});currentQuoteId=null;currentSalesMode='quotes';const allQuotes=state.quotations.filter(q=>q.status!=='order'&&q.status!=='cancel'),result=filterAndPageAppList('quotes',allQuotes,q=>[q.number,q.title,q.customer,q.salesperson,q.salesTeam,q.status,quoteTotals(q).total].join(' ')),quotes=result.items;document.getElementById('crumb').innerHTML='<b style="cursor:pointer" onclick="renderSalesHome()"><span data-mosh-language-label="Sales"><span data-mosh-arabic-source>قسم المبيعات</span></span></b> / '+taskViewMarkup('عروض الأسعار','Quotations');document.getElementById('salesDynamic').innerHTML=`<div class="toolbar"><div class="toolbar-left"><button class="btn primary" onclick="newQuote()"><span data-mosh-language-label="+ New"><span data-mosh-arabic-source>+ جديد</span></span></button><h2 style="margin:0"><span data-mosh-language-label="Quotations"><span data-mosh-arabic-source>عروض الأسعار</span></span></h2></div><div class="toolbar-right"><button class="btn"><span data-mosh-language-label="⚙ Filters"><span data-mosh-arabic-source>⚙ الفلاتر</span></span></button><button class="btn"><span data-mosh-language-label="Group by"><span data-mosh-arabic-source>تجميع حسب</span></span></button><button class="btn"><span data-mosh-language-label="☷ List"><span data-mosh-arabic-source>☷ قائمة</span></span></button><button class="btn"><span data-mosh-language-label="▦ Kanban"><span data-mosh-arabic-source>▦ كانبان</span></span></button></div></div><div class="panel"><table class="list-table"><thead><tr><th><span data-mosh-language-label="No."><span data-mosh-arabic-source>الرقم</span></span></th><th><span data-mosh-language-label="Address"><span data-mosh-arabic-source>العنوان</span></span></th><th><span data-mosh-language-label="Date created"><span data-mosh-arabic-source>تاريخ الإنشاء</span></span></th><th><span data-mosh-language-label="Customer"><span data-mosh-arabic-source>العميل</span></span></th><th><span data-mosh-language-label="Sales representative"><span data-mosh-arabic-source>مندوب المبيعات</span></span></th><th><span data-mosh-language-label="Sales team"><span data-mosh-arabic-source>فريق المبيعات</span></span></th><th><span data-mosh-language-label="Total"><span data-mosh-arabic-source>الإجمالي</span></span></th><th><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة</span></span></th></tr></thead><tbody>${quotes.map(q=>{let t=quoteTotals(q);return `<tr class="data" onclick="openQuote('${esc(q.id)}')"><td>${q.number}</td><td>${esc(q.title||'-')}</td><td>${esc(reportQuoteDate(q)||'—')}</td><td>${esc(q.customer)}</td><td>${esc(q.salesperson)}</td><td>${esc(q.salesTeam)}</td><td>${money(t.total)}</td><td><span class="status ${q.status}">${(window.MoshLanguage?window.MoshLanguage.uiHtml(((q.status==='draft')?(window.MoshLanguage.uiCaption('عرض سعر',"Quotation")):(((q.status==='sent')?(window.MoshLanguage.uiCaption('عرض سعر مرسل',"Quote sent")):(((q.status==='order')?(window.MoshLanguage.uiCaption('عرض سعر موافق',"Approved Quotation")):(window.MoshLanguage.uiCaption('عرض سعر ملغي',"Canceled Quotation")))))))):(q.status==='draft'?'عرض سعر':q.status==='sent'?'عرض سعر مرسل':q.status==='order'?'عرض سعر موافق':'عرض سعر ملغي'))}</span></td></tr>`}).join('')}</tbody></table>${result.total?'':'<div class="empty"><span data-mosh-language-label="No quotations match."><span data-mosh-arabic-source>لا يوجد عروض أسعار مطابقة.</span></span></div>'}${appListPagerHtml('quotes',result,{placeholder:'بحث بالرقم، العميل، المندوب...'})}</div>`}
function renderOrdersList(addHistory=true){workingQuote=null;currentSalesMode='orders';if(addHistory&&currentQuoteId!==null)pushHistory({type:'quote',id:currentQuoteId});currentQuoteId=null;const allOrders=state.quotations.filter(q=>q.status==='order'),result=filterAndPageAppList('orders',allOrders,q=>[q.number,q.title,q.customer,q.salesperson,q.salesTeam,q.invoiceCreated?'تمت الفوترة':'بانتظار الفوترة',quoteTotals(q).total].join(' ')),orders=result.items;document.getElementById('crumb').innerHTML='<b style="cursor:pointer" onclick="renderSalesHome()"><span data-mosh-language-label="Sales"><span data-mosh-arabic-source>قسم المبيعات</span></span></b> / '+taskViewMarkup('عرض سعر موافق','Approved Quotation');document.getElementById('salesDynamic').innerHTML=`<div class="toolbar"><div class="toolbar-left"><h2 style="margin:0"><span data-mosh-language-label="Approved Quotation"><span data-mosh-arabic-source>عرض سعر موافق</span></span></h2></div><div class="toolbar-right"><button class="btn"><span data-mosh-language-label="Filters"><span data-mosh-arabic-source>الفلاتر</span></span></button><button class="btn"><span data-mosh-language-label="Group by"><span data-mosh-arabic-source>تجميع حسب</span></span></button></div></div><div class="panel"><table class="list-table"><thead><tr><th><span data-mosh-language-label="No."><span data-mosh-arabic-source>الرقم</span></span></th><th><span data-mosh-language-label="Address"><span data-mosh-arabic-source>العنوان</span></span></th><th><span data-mosh-language-label="Customer"><span data-mosh-arabic-source>العميل</span></span></th><th><span data-mosh-language-label="Request date"><span data-mosh-arabic-source>تاريخ الطلب</span></span></th><th><span data-mosh-language-label="Sales representative"><span data-mosh-arabic-source>مندوب المبيعات</span></span></th><th><span data-mosh-language-label="Total"><span data-mosh-arabic-source>الإجمالي</span></span></th><th><span data-mosh-language-label="Invoice status"><span data-mosh-arabic-source>حالة الفاتورة</span></span></th></tr></thead><tbody>${orders.map(q=>{let t=quoteTotals(q);return `<tr class="data" onclick="openQuote('${esc(q.id)}')"><td>${q.number}</td><td>${esc(q.title||'-')}</td><td>${esc(q.customer)}</td><td>${esc(reportQuoteDate(q)||'—')}</td><td>${esc(q.salesperson)}</td><td>${money(t.total)}</td><td><span class="status ${q.invoiceCreated?'order':'draft'}">${(window.MoshLanguage?window.MoshLanguage.uiHtml(((q.invoiceCreated)?(window.MoshLanguage.uiCaption('تمت الفوترة',"Billed")):(window.MoshLanguage.uiCaption('بانتظار الفوترة',"Awaiting Billing")))):(q.invoiceCreated?'تمت الفوترة':'بانتظار الفوترة'))}</span></td></tr>`}).join('')}</tbody></table>${result.total?'':'<div class="empty"><span data-mosh-language-label="No approved quotations match."><span data-mosh-arabic-source>لا يوجد عروض سعر موافقة مطابقة.</span></span></div>'}${appListPagerHtml('orders',result,{placeholder:'بحث بالعميل، الرقم، المندوب...'})}</div>`}
function renderCancelledQuotesList(addHistory=true){workingQuote=null;currentSalesMode='cancelledquotes';if(addHistory&&currentQuoteId!==null)pushHistory({type:'quote',id:currentQuoteId});currentQuoteId=null;const allCancelled=state.quotations.filter(q=>q.status==='cancel'),result=filterAndPageAppList('cancelledquotes',allCancelled,q=>[q.number,q.title,q.customer,q.salesperson,q.salesTeam,quoteTotals(q).total].join(' ')),cancelled=result.items;document.getElementById('crumb').innerHTML='<b style="cursor:pointer" onclick="renderSalesHome()"><span data-mosh-language-label="Sales"><span data-mosh-arabic-source>قسم المبيعات</span></span></b> / عرض سعر ملغي';document.getElementById('salesDynamic').innerHTML=`<div class="toolbar"><div class="toolbar-left"><h2 style="margin:0"><span data-mosh-language-label="Canceled Quotation"><span data-mosh-arabic-source>عرض سعر ملغي</span></span></h2></div><div class="toolbar-right"><button class="btn"><span data-mosh-language-label="Filters"><span data-mosh-arabic-source>الفلاتر</span></span></button><button class="btn"><span data-mosh-language-label="Group by"><span data-mosh-arabic-source>تجميع حسب</span></span></button></div></div><div class="panel"><table class="list-table"><thead><tr><th><span data-mosh-language-label="No."><span data-mosh-arabic-source>الرقم</span></span></th><th><span data-mosh-language-label="Address"><span data-mosh-arabic-source>العنوان</span></span></th><th><span data-mosh-language-label="Date created"><span data-mosh-arabic-source>تاريخ الإنشاء</span></span></th><th><span data-mosh-language-label="Customer"><span data-mosh-arabic-source>العميل</span></span></th><th><span data-mosh-language-label="Sales representative"><span data-mosh-arabic-source>مندوب المبيعات</span></span></th><th><span data-mosh-language-label="Sales team"><span data-mosh-arabic-source>فريق المبيعات</span></span></th><th><span data-mosh-language-label="Total"><span data-mosh-arabic-source>الإجمالي</span></span></th><th><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة</span></span></th></tr></thead><tbody>${cancelled.map(q=>{let t=quoteTotals(q);return `<tr class="data" onclick="openQuote('${esc(q.id)}')"><td>${q.number}</td><td>${esc(q.title||'-')}</td><td>${esc(reportQuoteDate(q)||'—')}</td><td>${esc(q.customer)}</td><td>${esc(q.salesperson)}</td><td>${esc(q.salesTeam)}</td><td>${money(t.total)}</td><td><span class="status cancel"><span data-mosh-language-label="Cancelled"><span data-mosh-arabic-source>ملغي</span></span></span></td></tr>`}).join('')}</tbody></table>${result.total?'':'<div class="empty"><span data-mosh-language-label="No canceled quotations match."><span data-mosh-arabic-source>لا يوجد عروض سعر ملغية مطابقة.</span></span></div>'}${appListPagerHtml('cancelledquotes',result,{placeholder:'بحث بالعميل، الرقم، المندوب...'})}</div>`}
function newQuote(){pushAppUndo();const id='QUOTE/'+crypto.randomUUID(),nextNumber=(state.quotations||[]).reduce((max,q)=>Math.max(max,Number(String(q.number||'').match(/(\d+)$/)?.[1])||0),0)+1;state.quotations.push({id,number:'S'+String(nextNumber).padStart(5,'0'),title:'',status:'draft',customer:'',invoiceAddress:'',deliveryAddress:'',createdAt:new Date().toISOString(),template:(defaultQuoteTemplate()?.name||''),expiration:'',pricelist:'القائمة العامة',paymentTerms:'',salesperson:'محمد',salesTeam:'المبيعات',company:'Mosh Group',onlineSignature:false,onlinePayment:false,prepayment:0,deliveryDate:'',fiscalPosition:'',customerReference:'',sourceDocument:'',campaign:'',medium:'',source:'',lines:[],optional:[],notes:'',quoteBuilder:{headers:[],footers:[]},quoteFollowup:'',salesFollowup:'',followupNotes:[],chatter:[]
});unsavedNewQuoteId=id;openQuote(id);}
function openQuote(id,addHistory=true,preserveDraft=false){if(addHistory){if(currentSalesMode==='orders')pushHistory({type:'orders'});else pushHistory({type:'quotes'});}
currentQuoteId=id;const savedQ=state.quotations.find(x=>String(x.id)===String(id));if(!savedQ)return;if(!preserveDraft || !workingQuote || String(workingQuote.id)!==String(id)){workingQuote=JSON.parse(JSON.stringify(savedQ));setDirtyState(false);}
const q=workingQuote;if(!q.customerInfo)q.customerInfo=findCustomer(q.customer);if(!Array.isArray(q.followupNotes))q.followupNotes=[];document.getElementById('crumb').innerHTML=`<b style="cursor:pointer" onclick="renderSalesHome()"><span data-mosh-language-label="Sales"><span data-mosh-arabic-source>قسم المبيعات</span></span></b> / ${taskViewMarkup(q.status==='order'?'عرض سعر موافق':q.status==='cancel'?'عرض سعر ملغي':'عروض الأسعار')} / ${esc(q.number)}`;let totals=quoteTotals(q);const statusText=q.status==='draft'?'عرض سعر':q.status==='sent'?'عرض سعر مرسل':q.status==='order'?'عرض سعر موافق':'عرض سعر ملغي';document.getElementById('salesDynamic').innerHTML=`
 <div class="form-shell">
  <div class="form-main">
   <div class="form-card">
    <div class="actionbar">
      <button class="btn save-btn" onclick="saveQuoteForm()"><span data-mosh-language-label="Save"><span data-mosh-arabic-source>حفظ</span></span></button>

      ${q.status!=='cancel'?`<button class="btn red" onclick="cancelQuote()"><span data-mosh-language-label="Cancel"><span data-mosh-arabic-source>إلغاء الأمر</span></span></button>`:''}
      <button class="btn red" style="margin-inline-start:auto" onclick="deleteQuote()"><span data-mosh-language-label="Delete"><span data-mosh-arabic-source>حذف</span></span></button>
      
      <button class="btn" onclick="previewQuote()"><span data-mosh-language-label="Preview"><span data-mosh-arabic-source>معاينة</span></span></button>
      ${q.status==='order'&&currentSalesMode==='orders'&&!getSalesTaskForOrder(q.id)?`<button class="btn primary" onclick="openSalesTaskModal()"><span data-mosh-language-label="Create Sales Task"><span data-mosh-arabic-source>إنشاء مهمة مبيعات</span></span></button>`:''}
      
      
    </div>
    <div class="form-head">
      <div class="doc-title">
       <div><div class="muted">${(window.MoshLanguage?window.MoshLanguage.uiHtml(window.MoshLanguage.uiCaption(statusText)):(statusText))}</div><h2>${q.number}</h2></div>
       <div class="statebar">
        <button class="state ${q.status!=='order'&&q.status!=='cancel'?'active':''}" style="cursor:pointer;font-family:inherit" onclick="setDocumentStage('quote')"><span data-mosh-language-label="Quotation"><span data-mosh-arabic-source>عرض سعر</span></span></button>
        <button class="state ${q.status==='order'?'active':''}" style="cursor:pointer;font-family:inherit" onclick="setDocumentStage('order')"><span data-mosh-language-label="Approved"><span data-mosh-arabic-source>موافق</span></span></button>
        ${String(unsavedNewQuoteId)===String(q.id)?'':`<button class="state ${q.status==='cancel'?'active':''}" style="cursor:pointer;font-family:inherit" onclick="setDocumentStage('cancel')">${taskViewMarkup('ملغي','Canceled')}</button>`}
       </div>
       ${q.status==='order' && getOrderBillingStatus(q.id)?`<div style="margin-top:8px"><span class="task-badge ${getOrderBillingStatus(q.id)==='تمت الفوترة'?'done':'wait'}">${taskViewMarkup(getOrderBillingStatus(q.id))}</span></div>`:''}
      </div>
    </div>
    <div class="form-body">
      <div class="field-grid">
       <div class="field" style="grid-column:1 / -1"><label><span data-mosh-language-label="Quotation title"><span data-mosh-arabic-source>عنوان عرض السعر</span></span></label><input id="fQuoteTitle" value="${esc(q.title||'')}" onfocus="pushQuoteUndo()" oninput="updateWorkingField('title',this.value)"></div>
       <div class="field"><label><span data-mosh-language-label="Customer"><span data-mosh-arabic-source>العميل</span></span></label>
         <select id="fCustomer" onchange="handleCustomerChange(this.value)">
           <option value="" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Choose a customer&quot;]}">اختر العميل</option>
           ${customerOptions(q.customer)}
         </select>
       </div>
       <div class="field"><label>${(window.MoshLanguage?window.MoshLanguage.uiHtml(((q.status==='order')?(window.MoshLanguage.uiCaption('تاريخ التثبيت',"Confirmation date")):(window.MoshLanguage.uiCaption('تاريخ عرض السعر',"Quote date")))):(q.status==='order'?'تاريخ التثبيت':'تاريخ عرض السعر'))}</label><input id="fDocDate" class="mosh-date" type="text" placeholder="YYYY-MM-DD" value="${q.deliveryDate||''}" onfocus="pushQuoteUndo();this.type='date';this.showPicker&&this.showPicker()" onchange="updateWorkingField('deliveryDate',this.value)" onblur="if(!this.value)this.type='text'"></div>
       <div class="field" style="grid-column:1 / -1"><label><span data-mosh-language-label="Customer information"><span data-mosh-arabic-source>معلومات العميل</span></span></label><div id="fCustomerInfo" class="customer-info-box">${customerInfoMarkup(q.customerInfo || findCustomer(q.customer))}</div></div>
       <div class="field"><label><span data-mosh-language-label="Handover Date"><span data-mosh-arabic-source>تاريخ التسليم</span></span></label><input id="fExpiration" class="mosh-date" type="text" placeholder="YYYY-MM-DD" value="${q.expiration||''}" onfocus="pushQuoteUndo();this.type='date';this.showPicker&&this.showPicker()" onchange="updateWorkingField('expiration',this.value)" onblur="if(!this.value)this.type='text'"></div>
       <div class="field"><label><span data-mosh-language-label="Payment terms"><span data-mosh-arabic-source>شروط السداد</span></span></label><input id="fPaymentTerms" value="${esc(q.paymentTerms)}" onfocus="pushQuoteUndo()" oninput="updateWorkingField('paymentTerms',this.value)"></div>
       <div class="field"><label for="fQuoteCurrency"><span data-mosh-language-label="Quotation currency"><span data-mosh-arabic-source>عملة العرض</span></span></label>
        <select id="fQuoteCurrency" onfocus="pushQuoteUndo()" onchange="updateWorkingField('quoteBuilder',{...getQ().quoteBuilder,currency:this.value})">
         <option value="">غير محددة</option>
         ${['SYP','USD','AED','SAR','EUR'].map(code=>'<option value="'+code+'" '+((q.quoteBuilder?.currency??q.currency)===code?'selected':'')+'>'+code+'</option>').join('')}
        </select></div>
      </div>

      <div class="tabs">
       <button class="tab active" onclick="switchTab('orderLines',this)"><span data-mosh-language-label="Request items"><span data-mosh-arabic-source>بنود الطلب</span></span></button>
       <button class="tab" onclick="switchTab('optionalProducts',this)"><span data-mosh-language-label="Optional services"><span data-mosh-arabic-source>الخدمات الاختيارية</span></span></button>
       <button class="tab" onclick="switchTab('otherInfo',this)"><span data-mosh-language-label="Other information"><span data-mosh-arabic-source>معلومات أخرى</span></span></button>
       <button class="tab" onclick="switchTab('quoteBuilder',this)"><span data-mosh-language-label="Print design"><span data-mosh-arabic-source>المطبوعات</span></span></button>
      </div>

      <div id="orderLines" class="tabpage active">
       <table class="lines">
        <thead><tr><th><span data-mosh-language-label="Service"><span data-mosh-arabic-source>الخدمة</span></span></th><th><span data-mosh-language-label="Description"><span data-mosh-arabic-source>الوصف</span></span></th><th><span data-mosh-language-label="Quantity"><span data-mosh-arabic-source>الكمية</span></span></th><th><span data-mosh-language-label="Unit price"><span data-mosh-arabic-source>سعر الوحدة</span></span></th><th><span data-mosh-language-label="Discount %"><span data-mosh-arabic-source>خصم %</span></span></th><th><span data-mosh-language-label="Tax %"><span data-mosh-arabic-source>ضريبة %</span></span></th><th><span data-mosh-language-label="Cost"><span data-mosh-arabic-source>التكلفة</span></span></th><th><span data-mosh-language-label="Total"><span data-mosh-arabic-source>المجموع</span></span></th><th></th></tr></thead>
        <tbody id="lineRows">${renderLines(q)}</tbody>
       </table>
       <div class="line-actions">
        <button class="link-btn" onclick="addProductLine()"><span data-mosh-language-label="+ Add service"><span data-mosh-arabic-source>+ إضافة خدمة</span></span></button>
        
        <button class="link-btn" onclick="addNoteLine()"><span data-mosh-language-label="+ Add note"><span data-mosh-arabic-source>+ إضافة ملاحظة</span></span></button>
        <button type="button" class="link-btn" onclick="toggleQuoteServiceCatalog(this)" aria-controls="quoteServiceCatalog" aria-expanded="false" title="السعر يُحدد داخل عرض السعر ولا يؤخذ من بطاقة الخدمة" data-mosh-language-attributes="{&quot;title&quot;:[&quot;السعر يُحدد داخل عرض السعر ولا يؤخذ من بطاقة الخدمة&quot;,&quot;Set the price on the quotation. The service record does not set the price.&quot;]}"><span data-mosh-language-label="Service catalog"><span data-mosh-arabic-source>كتالوج الخدمات</span></span></button>
       </div>
       <div id="quoteServiceCatalog" class="panel" hidden></div>
       <div class="totals">
        <div class="totalbox">
         <div class="totalrow"><span><span data-mosh-language-label="Total before tax"><span data-mosh-arabic-source>الإجمالي قبل الضريبة</span></span></span><b id="subtotal">${money(totals.subtotal)}</b></div>
         <div class="totalrow"><span><span data-mosh-language-label="Taxes"><span data-mosh-arabic-source>الضرائب</span></span></span><b id="taxTotal">${money(totals.tax)}</b></div>
         <div class="totalrow big"><span><span data-mosh-language-label="Total"><span data-mosh-arabic-source>الإجمالي</span></span></span><b id="grandTotal">${money(totals.total)}</b></div>
         <div class="totalrow"><span><span data-mosh-language-label="Margin"><span data-mosh-arabic-source>الهامش</span></span></span><b id="marginTotal">${money(totals.margin)} (${totals.marginPct.toFixed(1)}%)</b></div>
        </div>
       </div>
       <div class="field" style="grid-template-columns:1fr;margin-top:18px"><label><span data-mosh-language-label="Notes and terms"><span data-mosh-arabic-source>ملاحظات وشروط</span></span></label><textarea id="fNotes" rows="4" onfocus="pushQuoteUndo()" oninput="updateWorkingField('notes',this.value)">${esc(q.notes)}</textarea></div>

      </div>

      <div id="optionalProducts" class="tabpage">
       <table class="lines"><thead><tr><th><span data-mosh-language-label="Optional service"><span data-mosh-arabic-source>الخدمة الاختيارية</span></span></th><th><span data-mosh-language-label="Quantity"><span data-mosh-arabic-source>الكمية</span></span></th><th><span data-mosh-language-label="Unit price"><span data-mosh-arabic-source>سعر الوحدة</span></span></th></tr></thead>
       <tbody>${q.optional.map((o,i)=>`<tr><td><input value="${esc(o.product)}" onchange="updOptional(${i},'product',this.value)"></td><td><input type="number" value="${o.qty}" onchange="updOptional(${i},'qty',this.value)"></td><td><input type="number" value="${o.price}" onchange="updOptional(${i},'price',this.value)"></td></tr>`).join('')}</tbody></table>
       <div class="line-actions"><button class="link-btn" onclick="addOptional()"><span data-mosh-language-label="+ Add optional service"><span data-mosh-arabic-source>+ إضافة خدمة اختياري</span></span></button></div>
      </div>

      <div id="otherInfo" class="tabpage">
       <div class="info-grid">
        <div class="info-box"><h4><span data-mosh-language-label="Sales"><span data-mosh-arabic-source>المبيعات</span></span></h4>
         <div class="field"><label><span data-mosh-language-label="Sales representative"><span data-mosh-arabic-source>مندوب المبيعات</span></span></label>
          <input id="fSalesperson" list="quoteSalespeopleList" value="${esc(q.salesperson)}" onfocus="pushQuoteUndo()" oninput="updateWorkingField('salesperson',this.value)">
          <datalist id="quoteSalespeopleList">${salespersonDatalistOptions()}</datalist>
         </div>
         <div class="field" style="margin-top:8px"><label><span data-mosh-language-label="Sales team"><span data-mosh-arabic-source>فريق المبيعات</span></span></label>
          <input id="fSalesTeam" list="quoteSalesTeamsList" value="${esc(q.salesTeam)}" onfocus="pushQuoteUndo()" oninput="updateWorkingField('salesTeam',this.value)">
          <datalist id="quoteSalesTeamsList">${salesTeamDatalistOptions()}</datalist>
         </div>
         <div class="field" style="margin-top:8px"><label><span data-mosh-language-label="Quotation template option"><span data-mosh-arabic-source>خيار قالب عرض السعر</span></span></label>
          <select id="fQuoteTemplate" onfocus="pushQuoteUndo()" onchange="applyQuoteTemplate(this.value)">
           ${quoteTemplateSelectOptions(q.template||'')}
          </select>
         </div>
         <div class="field" style="margin-top:8px"><label><span data-mosh-language-label="Company"><span data-mosh-arabic-source>الشركة</span></span></label><input id="fCompany" value="${esc(q.company)}" onfocus="pushQuoteUndo()" oninput="updateWorkingField('company',this.value)"></div>
         <div style="margin-top:10px"><label><input id="fSignature" type="checkbox" ${q.onlineSignature?'checked':''} onchange="pushQuoteUndo();updateWorkingField('onlineSignature',this.checked)"> <span data-mosh-language-label="Electronic signature"><span data-mosh-arabic-source>توقيع إلكتروني</span></span></label></div>
         <div style="margin-top:8px"><label><input id="fPayment" type="checkbox" ${q.onlinePayment?'checked':''} onchange="pushQuoteUndo();updateWorkingField('onlinePayment',this.checked)"> <span data-mosh-language-label="Electronic payment"><span data-mosh-arabic-source>دفع إلكتروني</span></span></label></div>
        </div>
       </div>
      </div>

      <div id="quoteBuilder" class="tabpage">
       <div class="builder-box">
        <button type="button" class="btn" onclick="MoshSalesStationery.openSettings('quote')"><span data-mosh-language-label="Print design"><span data-mosh-arabic-source>هوية المطبوعات</span></span></button>
        <p class="muted"><span data-mosh-language-label="The design is shared by all sales quotations."><span data-mosh-arabic-source>ينطبق هذا التصميم على كل عروض أسعار المبيعات.</span></span></p>
       </div>
      </div>
    </div>
   </div>
  </div>

  <div>
   <section class="notes-panel">
    <div class="notes-head"><span><span data-mosh-language-label="Notes"><span data-mosh-arabic-source>الملاحظات</span></span></span><button class="btn" onclick="addFollowupNote()"><span data-mosh-language-label="Log a note"><span data-mosh-arabic-source>تسجيل ملاحظة</span></span></button></div>
    <div class="notes-body">
     ${(q.followupNotes||[]).map((n,i)=>`<div class="followup-note">
       <div class="followup-note-head">
         <span><span data-mosh-language-label="Note"><span data-mosh-arabic-source>ملاحظة</span></span> ${i+1}</span>
         <button class="followup-note-delete" onclick="deleteFollowupNote(${i})" title="حذف" data-mosh-language-attributes="{&quot;title&quot;:[&quot;حذف&quot;,&quot;Delete&quot;]}">×</button>
       </div>
       <textarea placeholder="اكتب الملاحظة هنا..." onfocus="pushQuoteUndo()" oninput="updateFollowupNote(${i},this.value)" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;اكتب الملاحظة هنا...&quot;,&quot;Write a note…&quot;]}">${esc(n.text||'')}</textarea>
     </div>`).join('')}
    </div>
   </section>

   <section class="activities-panel" id="activitiesPanel">
    <div class="activity-head">
     <span><span data-mosh-language-label="Activities"><span data-mosh-arabic-source>النشاطات</span></span></span>
     <button class="activity-toggle" onclick="toggleActivities()"><span data-mosh-language-label="Open ▼"><span data-mosh-arabic-source>فتح ▼</span></span></button>
    </div>
    <div class="activity-body">
     <div class="chatter-tools"><button class="btn"><span data-mosh-language-label="Schedule activity"><span data-mosh-arabic-source>جدولة نشاط</span></span></button></div>
     ${(q.chatter||[]).slice().reverse().map(m=>`<div class="message"><div class="meta">${esc(m.who)} • ${esc(m.time)}</div>${esc(m.text)}</div>`).join('')}
    </div>
   </section>
  </div>
 </div>`;refreshSaveButtons();}
function renderLines(q){return q.lines.map((l,i)=>{if(l.type==='section')return `<tr><td colspan="8"><input style="font-weight:800;color:var(--gold2)" value="${esc(l.description)}" onchange="updateLine(${i},'description',this.value)"></td><td><button class="btn" onclick="delLine(${i})">×</button></td></tr>`;if(l.type==='note')return `<tr><td colspan="8"><input style="font-style:italic" value="${esc(l.description)}" onchange="updateLine(${i},'description',this.value)"></td><td><button class="btn" onclick="delLine(${i})">×</button></td></tr>`;const sub=Number(l.qty||0)*Number(l.price||0)*(1-Number(l.discount||0)/100)*(1+Number(l.tax||0)/100);return `<tr>
   <td><input value="${esc(l.product)}" onchange="updateLine(${i},'product',this.value)"></td>
   <td><input value="${esc(l.description)}" onchange="updateLine(${i},'description',this.value)"></td>
   <td><input type="number" value="${l.qty===''?'':l.qty}" onchange="updateLine(${i},'qty',this.value)"></td>
   <td><input type="number" value="${l.price}" onchange="updateLine(${i},'price',this.value)"></td>
   <td><input type="number" value="${l.discount}" onchange="updateLine(${i},'discount',this.value)"></td>
   <td><input type="number" value="${l.tax}" onchange="updateLine(${i},'tax',this.value)"></td>
   <td><input type="number" value="${l.cost}" onchange="updateLine(${i},'cost',this.value)"></td>
   <td>${money(sub)}</td><td><button class="btn" onclick="delLine(${i})">×</button></td>
  </tr>`;}).join('');}
function switchTab(id,btn){document.querySelectorAll('.tabpage').forEach(p=>p.classList.remove('active'));document.getElementById(id).classList.add('active');document.querySelectorAll('.tab').forEach(t=>t.classList.remove('active'));btn.classList.add('active')}
function toggleQuoteServiceCatalog(button) {
  const quote = getQ();
  const panel = document.getElementById('quoteServiceCatalog');
  if (!quote || !panel) return;

  const expanded = panel.hidden;
  panel.hidden = !expanded;
  button.setAttribute('aria-expanded', String(expanded));
  if (!expanded) return;

  if (!(state.services || []).some(service => service.active !== false)) {
    panel.innerHTML = `<div class="empty" role="status">${taskViewMarkup('لا توجد خدمات نشطة في الكتالوج.', 'There are no active services in the catalog.')}</div>`;
    return;
  }

  panel.innerHTML = `<form>
    <div class="field">
      <label for="quoteCatalogService">${taskViewMarkup('الخدمة', 'Service')}</label>
      <select id="quoteCatalogService" required>${contractServiceOptions('')}</select>
    </div>
    <p data-quote-catalog-error class="muted" role="alert" hidden></p>
    <div class="line-actions"><button class="btn primary" type="submit">${taskViewMarkup('أضف إلى عرض السعر', 'Add to Quotation')}</button></div>
  </form>`;
  const form = panel.querySelector('form');
  const select = form.querySelector('select');
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (getQ() !== quote) return;
    const service = findServiceByName(select.value);
    if (!service || service.active === false) {
      const error = form.querySelector('[data-quote-catalog-error]');
      error.innerHTML = taskViewMarkup('اختر خدمة نشطة من الكتالوج.', 'Choose an active service from the catalog.');
      error.hidden = false;
      return;
    }
    addProductLine(service);
  });
  select.focus();
}

function addProductLine(service = null) {
  const quote = getQ();
  if (!quote) return;
  pushQuoteUndo();
  setDirtyState(true);
  quote.lines.push({
    type:'product', product:service?.name || '', description:service?.serviceDescription || '',
    qty:service ? 1 : '', price:0, discount:0, tax:0, cost:0,
  });
  openQuote(quote.id, false, true);
}
function addSectionLine(){const q=getQ();q.lines.push({type:'section',description:'قسم جديد'});openQuote(q.id,false,true)}
function addNoteLine(){setDirtyState(true);const q=getQ();pushQuoteUndo();q.lines.push({type:'note',description:''});openQuote(q.id,false,true)}
function delLine(i){setDirtyState(true);const q=getQ();pushQuoteUndo();q.lines.splice(i,1);openQuote(q.id,false,true)}
function updateLine(i,k,v){setDirtyState(true);const q=getQ();pushQuoteUndo();q.lines[i][k]=['qty','price','discount','tax','cost'].includes(k)?(v===''?'':Number(v)):v;openQuote(q.id,false,true)
}
function addOptional(){setDirtyState(true);const q=getQ();pushQuoteUndo();q.optional.push({product:'',qty:'',price:0});openQuote(q.id,false,true)}
function updOptional(i,k,v){setDirtyState(true);const q=getQ();pushQuoteUndo();q.optional[i][k]=['qty','price'].includes(k)?(v===''?'':Number(v)):v}
function pushAppUndo(){const activeView=document.querySelector('.view.active');appUndoStack.push({state:JSON.parse(JSON.stringify(state)),workingQuote:workingQuote?JSON.parse(JSON.stringify(workingQuote)):null,currentQuoteId:currentQuoteId,unsavedNewQuoteId:unsavedNewQuoteId,currentSalesMode:currentSalesMode,activeView:activeView?activeView.id:'dashboardApp',crumb:document.getElementById('crumb')?document.getElementById('crumb').innerHTML:''
});if(appUndoStack.length>100)appUndoStack.shift();}
function pushQuoteUndo(){pushAppUndo();}
async function undoLastEdit(){if(!appUndoStack.length)return;const snap=appUndoStack[appUndoStack.length-1];appUndoStack.pop();setDirtyState(true);workingQuote=snap.workingQuote?JSON.parse(JSON.stringify(snap.workingQuote)):null;currentQuoteId=snap.currentQuoteId;unsavedNewQuoteId=snap.unsavedNewQuoteId;currentSalesMode=snap.currentSalesMode||'quotes';document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));const target=document.getElementById(snap.activeView)||document.getElementById('dashboardApp');if(target)target.classList.add('active');if(currentQuoteId!==null){const sales=document.getElementById('salesApp');if(sales){document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));sales.classList.add('active');}
openQuote(currentQuoteId,false,true);return;}
if(snap.activeView==='accountingApp'){renderInvoices();}else if(snap.activeView==='adminApp'){renderDepartmentTasks('الإدارة','adminAppTasks');}else if(snap.activeView==='tasksApp'){renderAllTasks();}else if(snap.activeView==='hrApp'){refreshProductiveView('hr');}else if(snap.activeView==='designApp'){refreshProductiveView('design');}else if(snap.activeView==='photoApp'){refreshProductiveView('photo');}else if(snap.activeView==='editingApp'){refreshProductiveView('editing');}else if(snap.activeView==='marketingApp'){refreshProductiveView('marketing');}else if(snap.activeView==='purchasesApp'){renderDepartmentTasks('المشتريات','purchasesAppTasks');}else if(snap.activeView==='promotionApp'){refreshProductiveView('promotion');}else if(snap.activeView==='logisticsApp'){renderDepartmentTasks('اللوجستيات','logisticsAppTasks');}else if(snap.activeView==='salesApp'){if(currentSalesMode==='orders')renderOrdersList(false);else if(currentSalesMode==='cancelledquotes')renderCancelledQuotesList(false);else if(currentSalesMode==='quotes')renderQuotationList(false);else renderSalesHome();}else if(snap.activeView==='dashboardApp'){goMainMenu();}else if(snap.crumb && document.getElementById('crumb')){document.getElementById('crumb').innerHTML=snap.crumb;}
}
function applyQuoteTemplate(templateName){if(!workingQuote)return;const template=(state.quoteTemplates||[]).find(t=>t.active!==false && t.name===templateName);updateWorkingField('template',templateName);if(!template)return;if(template.defaultNotes && !String(workingQuote.notes||'').trim()){workingQuote.notes=template.defaultNotes;const notes=document.getElementById('fNotes');if(notes)notes.value=template.defaultNotes;}
if(template.validityDays && !String(workingQuote.expiration||'').trim()){const days=Number(template.validityDays)||0;if(days>0){const base=workingQuote.deliveryDate?new Date(workingQuote.deliveryDate+'T12:00:00'):new Date();base.setDate(base.getDate()+days);const p=n=>String(n).padStart(2,'0');workingQuote.expiration=`${base.getFullYear()}-${p(base.getMonth()+1)}-${p(base.getDate())}`;const expiration=document.getElementById('fExpiration');if(expiration)expiration.value=workingQuote.expiration;}
}
markQuoteDirty();}
function updateWorkingField(key,value){const q=getQ();if(!q)return;q[key]=value;setDirtyState(true);}
function getQ(){return workingQuote}
function getSavedQ(){return state.quotations.find(x=>String(x.id)===String(currentQuoteId))}
function appendFollowupLog(q,text,target){if(!q)return;const key = target ||(q.status==='order' ? 'salesFollowup':'quoteFollowup');q[key]= q[key]|| '';q[key]+=(q[key]? '\n':'')+ '• ' + text;}
function syncQuoteFormToWorking(){const q=getQ();if(!q)return null;const map={title:'fQuoteTitle',customer:'fCustomer',expiration:'fExpiration',deliveryDate:'fDocDate',paymentTerms:'fPaymentTerms',notes:'fNotes',salesperson:'fSalesperson',salesTeam:'fSalesTeam',company:'fCompany'
};Object.entries(map).forEach(([k,id])=>{const el=document.getElementById(id);if(el)q[k]=el.value});q.customerInfo=findCustomer(q.customer);if(!q.paymentTerms && q.customerInfo && q.customerInfo.paymentTerms)q.paymentTerms=q.customerInfo.paymentTerms;const sig=document.getElementById('fSignature'),pay=document.getElementById('fPayment');if(sig)q.onlineSignature=sig.checked;if(pay)q.onlinePayment=pay.checked;return q;}
async function saveQuoteForm(){const q=syncQuoteFormToWorking();if(!q)return;const savedBefore=getSavedQ();if(!savedBefore)return;pushAppUndo();const oldStatus=savedBefore.status;const newStatus=q.status;q.chatter=q.chatter||[];if(oldStatus!==newStatus){if(newStatus==='cancel'){q.chatter.push({who:currentUserDisplayName(),text:'تم نقل عرض السعر إلى قائمة عرض سعر ملغي.',time:activityTimestamp()});appendFollowupLog(q,'تم إلغاء عرض السعر.','quoteFollowup');}else if(newStatus==='order'){if(!q.deliveryDate)q.deliveryDate=todayStr();q.chatter.push({who:currentUserDisplayName(),text:'تم اعتماد عرض السعر ونقله إلى قائمة عرض سعر موافق.',time:activityTimestamp()});appendFollowupLog(q,'تم اعتماد عرض السعر ونقله إلى قائمة عرض سعر موافق.','quoteFollowup');}else if(newStatus==='draft'){q.chatter.push({who:currentUserDisplayName(),text:'تم إعادة المستند إلى حالة عرض سعر.',time:activityTimestamp()});appendFollowupLog(q,'تم إعادة المستند إلى حالة عرض سعر.','quoteFollowup');}
}else{q.chatter.push({who:currentUserDisplayName(),text:'تم حفظ التعديلات.',time:activityTimestamp()});appendFollowupLog(q,'تم حفظ تعديلات على المستند.');}
const idx=state.quotations.findIndex(x=>String(x.id)===String(q.id));if(idx<0)return;state.quotations[idx]=JSON.parse(JSON.stringify(q));try{await save();}catch(_){return;}if(String(unsavedNewQuoteId)===String(q.id))unsavedNewQuoteId=null;setDirtyState(false);workingQuote=null;currentQuoteId=null;if(newStatus==='cancel')renderCancelledQuotesList(false);else if(newStatus==='order')renderOrdersList(false);else renderQuotationList(false);}
function handleCustomerChange(name){const q=getQ();if(q){pushQuoteUndo();setDirtyState(true);q.customer=name;q.customerInfo=findCustomer(name);if(q.customerInfo && q.customerInfo.paymentTerms)q.paymentTerms=q.customerInfo.paymentTerms;}
const info = findCustomer(name);const infoBox = document.getElementById('fCustomerInfo');const pay = document.getElementById('fPaymentTerms');if(infoBox)infoBox.innerHTML = customerInfoMarkup(info);if(pay)pay.value = info.paymentTerms || '';}
function openEmail(){const q=getSavedQ();document.getElementById('emailTo').value='';document.getElementById('emailSubject').value=`عرض سعر ${q.number} من MOSH GROUP`;document.getElementById('emailBody').value=`مرحباً،\nمرفق عرض السعر ${q.number} للاطلاع والموافقة.\nمع التحية`;document.getElementById('emailModal').classList.add('show')
}
function markSent() {
  const quote = getSavedQ();
  if (!quote) return;
  const control = document.querySelector('#emailModal .btn.primary');
  const ownerId = MoshApi.user?.id;
  return window.MoshActionGuard.run('quotation-email:' + quote.id, async () => {
    const body = {
      to: document.getElementById('emailTo').value,
      subject: document.getElementById('emailSubject').value,
      body: document.getElementById('emailBody').value,
    };
    try {
      await MoshApi.flush();
      if (MoshApi.user?.id !== ownerId) return;
      const result = await MoshApi.request('/quotations/' + encodeURIComponent(quote.id) + '/email', {
        method: 'POST', headers: {'Idempotency-Key': crypto.randomUUID()}, body,
      });
      if (MoshApi.user?.id !== ownerId) return;
      Object.assign(quote, result.quotation);
      await MoshApi.refresh();
      if (MoshApi.user?.id !== ownerId || getSavedQ()?.id !== quote.id) return;
      closeModal('emailModal');
      workingQuote = null;
      openQuote(quote.id, false);
    } catch (error) {
      if (MoshApi.user?.id === ownerId) MoshApi.showError(error);
    }
  }, control);
}
function setDocumentStage(stage){const q=getQ();if(!q)return;const nextStatus=
stage==='cancel' ? 'cancel':stage==='order' ? 'order':'draft';if(q.status===nextStatus)return;pushQuoteUndo();q.status=nextStatus;if(nextStatus==='order' && !q.deliveryDate){q.deliveryDate=todayStr();}
setDirtyState(true);openQuote(q.id,false,true);}
function confirmQuote(){setDocumentStage('order');}
function cancelQuote(){setDirtyState(false);const id=currentQuoteId;if(id!==null && unsavedNewQuoteId!==null && String(id)===String(unsavedNewQuoteId))pushAppUndo();if(id!==null && unsavedNewQuoteId!==null && String(id)===String(unsavedNewQuoteId)){state.quotations=state.quotations.filter(x=>String(x.id)!==String(id));unsavedNewQuoteId=null;}
workingQuote=null;currentQuoteId=null;renderQuotationList(false);}
function deleteQuote(){const id=currentQuoteId;pushAppUndo();if(id===null)return;const idx=state.quotations.findIndex(x=>String(x.id)===String(id));if(idx===-1)return;state.quotations.splice(idx,1);if(unsavedNewQuoteId!==null && String(unsavedNewQuoteId)===String(id))unsavedNewQuoteId=null;workingQuote=null;currentQuoteId=null;save();renderQuotationList(false);}
async function duplicateQuote(){pushAppUndo();const q=getSavedQ(),id='QUOTE/'+crypto.randomUUID(),nextNumber=(state.quotations||[]).reduce((max,x)=>Math.max(max,Number(String(x.number||'').match(/(\d+)$/)?.[1])||0),0)+1;const n=JSON.parse(JSON.stringify(q));n.id=id;n.number='S'+String(nextNumber).padStart(5,'0');n.status='draft';n.invoiceCreated=false;n.chatter=[{who:'النظام',text:'تم إنشاء نسخة من '+q.number,time:activityTimestamp()}];state.quotations.push(n);await save();workingQuote=null;openQuote(id,false)
}
const departmentTaskFilters={};const supportRequestFilters={purchase:{status:'open',assignee:'all'},logistics:{status:'open',assignee:'all'}};let supportRequestDraft={taskId:null,type:'purchase',files:[]};const productiveTaskViewModes={admin:'distribution',sales:'distribution',hr:'distribution',design:'distribution',marketing:'distribution',photo:'distribution',editing:'distribution',promotion:'distribution'};const productiveRunningFilters={admin:{employee:'all',status:'all'},sales:{employee:'all',status:'all'},hr:{employee:'all',status:'all'},design:{employee:'all',status:'all'},marketing:{employee:'all',status:'all'},photo:{employee:'all',status:'all'},editing:{employee:'all',status:'all'},promotion:{employee:'all',status:'all'}
};const hrStaffFilters={department:'all',status:'active',role:'all'};let hrStaffFormOpen=false;let hrStaffEditingId='';function normalizeStaffName(v){return String(v||'').trim()}
function getStaffProfileByName(name){const n=normalizeStaffName(name);return n?(state.staffProfiles||[]).find(p=>normalizeStaffName(p.name)===n)||null:null;}
function getStaffProfileById(id){const key=String(id||'');return key?(state.staffProfiles||[]).find(p=>String(p.id)===key)||null:null;}
function staffEmploymentStatus(profile){if(!profile)return 'inactive';if(['draft','active','inactive','resigned'].includes(profile.employmentStatus))return profile.employmentStatus;return profile.active===false?'inactive':'active';}
function isStaffAssignable(profile){return !!profile && staffEmploymentStatus(profile)==='active';}
function staffStatusLabel(profile){return{draft:'مسودة',active:'نشط',inactive:'غير نشط',resigned:'مستقيل'
}[staffEmploymentStatus(profile)]||'غير نشط';}
function getDepartmentStaff(department){return(state.staffProfiles||[])
.filter(p=>isStaffAssignable(p)&&p.department===department)
.slice()
.sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'ar'));}
function effectiveDepartmentManagers(purpose){
 const coverage=window.MoshApi?.departmentManagerCoverage;
 // Manual work assignments never change reporting lines, leave or HR approvals.
 if(purpose==='work'&&coverage?.workEffective)return coverage.workEffective;
 return coverage?.effective||state.departmentManagers||{};
}
function getDepartmentManager(department,purpose){
 if(!department)return null;
 const managerId=String(effectiveDepartmentManagers(purpose)[department]||'');
 const mapped=managerId?getStaffProfileById(managerId):null;
 // A render is a read, never an instruction to delete or invent assignments.
 if(mapped&&isStaffAssignable(mapped))return mapped;
 if(window.MoshApi)return null;
 return (state.staffProfiles||[]).find(p=>isStaffAssignable(p)&&p.department===department&&p.isManager)||null;
}
function getManagedDepartmentsForStaff(profileOrId){const profile=typeof profileOrId==='object'?profileOrId:getStaffProfileById(profileOrId);if(!profile)return[];const id=String(profile.id||'');return Object.entries(state.departmentManagers||{}).filter(([,managerId])=>String(managerId)===id).map(([department])=>department);}
function staffManagesDepartment(profileOrId,department,purpose){const profile=typeof profileOrId==='object'?profileOrId:getStaffProfileById(profileOrId);return !!profile&&!!department&&String(effectiveDepartmentManagers(purpose)[department]||'')===String(profile.id||'');}
function staffManagesAnyDepartment(profileOrId){return getManagedDepartmentsForStaff(profileOrId).length>0;}
function hrManagerDisplayName(manager, department){
 const names=window.MoshApi?.departmentManagerCoverage?.managerDisplayNames;
 if(manager && (department==='التسويق'||department==='النشر') && names?.[manager.id])return names[manager.id];
 return manager?.name||'';
}
function getStaffDirectManagerName(profile){
 if(!profile)return '';
 const id=String(profile.id||'');
 const supervisorName=manager=>manager&&String(manager.id)!==id&&
  manager.active!==false&&!manager.archivedAt&&isStaffAssignable(manager)?hrManagerDisplayName(manager,profile.department):'';
 const hierarchy=window.MoshApi?.reportingHierarchy;
 if(hierarchy?.enabled){
  if(id&&id===String(hierarchy.generalManagerId))return '';
  if(Object.hasOwn(hierarchy.reportsTo||{},id)){
   return supervisorName(getStaffProfileById(hierarchy.reportsTo[id]));
  }
  if(staffManagesAnyDepartment(profile))return '';
 }else{
  const legacy=normalizeStaffName(profile.directManager||profile.directManagerId);
  if(legacy){
   const byId=getStaffProfileById(legacy);
   if(byId)return supervisorName(byId);
   const named=(state.staffProfiles||[]).filter(person=>person.name===legacy);
   return named.length===1?supervisorName(named[0]):'';
  }
 }
 return supervisorName(getDepartmentManager(profile.department));
}
function refreshLegacyManagerFlags(){(state.staffProfiles||[]).forEach(p=>{p.isManager=isStaffAssignable(p)&&staffManagesAnyDepartment(p);});}
function getDirectManagerName(employeeName,department){return normalizeStaffName(getDepartmentManager(department,'work')?.name);}
function resetTaskReviewWorkflow(t){t.reviewManager='';t.returnedForRevision=false;if('approvalRoute' in t)delete t.approvalRoute;if('approvalIndex' in t)delete t.approvalIndex;if('reviewState' in t)delete t.reviewState;if('managerFinalPending' in t)delete t.managerFinalPending;}
function resetTaskApprovalWorkflow(t){resetTaskReviewWorkflow(t)}
function ensureTaskWorkTiming(t){if(!t)return null;if(!t.workTiming || typeof t.workTiming!=='object' || Array.isArray(t.workTiming)){t.workTiming={totalMs:0,activeStartedAt:0,activeWorker:'',receivedAt:0,finishedAt:0,sessions:[]};}
const w=t.workTiming&&typeof t.workTiming==='object'&&!Array.isArray(t.workTiming)?t.workTiming:t.work_timing;if(!Array.isArray(w.sessions))w.sessions=[];if(w.totalMs!=null&&w.totalMs!==''&&Number.isFinite(Number(w.totalMs))&&Number(w.totalMs)>=0)w.totalMs=Number(w.totalMs);if(w.activeStartedAt===undefined)w.activeStartedAt=0;w.activeWorker=String(w.activeWorker||'');if(w.receivedAt===undefined)w.receivedAt=0;if(w.finishedAt===undefined)w.finishedAt=0;if(!w.activity || typeof w.activity!=='object' || Array.isArray(w.activity))w.activity={};const a=w.activity;a.lastActivityAt=Number(a.lastActivityAt)||0;a.warningAt=Number(a.warningAt)||0;a.idleMs=Number(a.idleMs)||0;a.awayWorkMs=Number(a.awayWorkMs)||0;a.manualPauseCount=Number(a.manualPauseCount)||0;a.autoIdleCount=Number(a.autoIdleCount)||0;a.returnCount=Number(a.returnCount)||0;if(!Array.isArray(a.pauseLog))a.pauseLog=[];return w;}
function taskActualWorkMs(t,now=window.MoshApi?.serverNow?.()||Date.now()){return t?MoshWorkdayModel50.taskTiming(t,now).totalElapsedMs:0;}
function formatTaskWorkDuration(ms){if(ms==null||ms===''||!Number.isFinite(Number(ms))||Number(ms)<0)return '—';const total=Math.max(0,Math.floor(Number(ms)/1000));const h=Math.floor(total/3600);const m=Math.floor((total%3600)/60);const s=total%60;return[h,m,s].map(v=>String(v).padStart(2,'0')).join(':');}
function startTaskWorkSession(t,worker,now=Date.now()){const w=ensureTaskWorkTiming(t);if(!w||w.activeStartedAt)return false;w.activeStartedAt=Number(now);w.activeWorker=normalizeStaffName(worker||t.assignee||currentUserDisplayName());w.activity.lastActivityAt=Number(now);w.activity.warningAt=0;return true;}
function closeTaskWorkSession(t,reason='paused',now=Date.now()){const w=ensureTaskWorkTiming(t);if(!w||!w.activeStartedAt)return 0;const end=Number(now);const duration=MoshWorkdayModel50.elapsed(w.activeStartedAt,end,MoshWorkdayModel50.LIVE_LIMIT);if(!Number.isFinite(duration))return 0;const worker=w.activeWorker||normalizeStaffName(t.assignee||'');const workerProfile=getStaffProfileByName(worker);w.sessions.push({startAt:w.activeStartedAt,endAt:end,durationMs:duration,worker,workerId:workerProfile?.id||'',reason
});w.totalMs+=duration;w.activeStartedAt=0;w.activeWorker='';return duration;}
function taskEmployeeWorkTotals(t,now=window.MoshApi?.serverNow?.()||Date.now()){const w=t?.workTiming;if(!w||typeof w!=='object'||Array.isArray(w))return[];const totals=new Map();const resolveIdentity=(name,id)=>{const rawName=normalizeStaffName(name||'');let profile=null;if(id)profile=getStaffProfileById(String(id));if(!profile&&rawName)profile=getStaffProfileByName(rawName);const employeeId=profile?.id||id||'';const employeeName=normalizeStaffName(profile?.name||rawName||'')||'غير محدد';const key=profile?.id?`id:${String(profile.id)}`:`name:${employeeName.toLowerCase()}`;return{key,employeeId,employeeName};};const add=(name,id,ms)=>{const ident=resolveIdentity(name,id);const current=totals.get(ident.key)||{employeeId:ident.employeeId,employeeName:ident.employeeName,workedMs:0,sessionCount:0};if(!current.employeeId&&ident.employeeId)current.employeeId=ident.employeeId;if(current.employeeName==='غير محدد'&&ident.employeeName!=='غير محدد')current.employeeName=ident.employeeName;current.workedMs+=Math.max(0,Number(ms)||0);current.sessionCount+=1;totals.set(ident.key,current);};const sessions=Array.isArray(w.sessions)?w.sessions:[];sessions.forEach(session=>add(session.worker,session.workerId,session.durationMs));if(t.employeeState==='working'){const live=MoshWorkdayModel50.elapsed(w.activeStartedAt,now,MoshWorkdayModel50.LIVE_LIMIT);if(Number.isFinite(live)){const worker=w.activeWorker||normalizeStaffName(t.assignee||'');const profile=getStaffProfileByName(worker);add(worker,w.activeWorkerId||profile?.id||'',live);}}
return Array.from(totals.values()).sort((a,b)=>b.workedMs-a.workedMs);}
function taskEmployeeCostBasis(t,now=Date.now()){return taskEmployeeWorkTotals(t,now).map(row=>({employeeId:row.employeeId,employeeName:row.employeeName,workedMs:row.workedMs,workedHours:row.workedMs/3600000,sessionCount:row.sessionCount
}));}
function taskEmployeeTimeBreakdownHtml(t){const rows=taskEmployeeWorkTotals(t);if(!rows.length)return '';return rows.map(row=>`<span class="task-manager-chip">${esc(row.employeeName)} <b>${formatTaskWorkDuration(row.workedMs)}</b></span>`).join('');}
function taskWorkTimingSummaryHtml(t){return `<span class="task-manager-chip"><span data-mosh-language-label="Actual working time"><span data-mosh-arabic-source>وقت العمل الفعلي</span></span> <b data-task-work-time="${esc(t.id)}">${formatTaskWorkDuration(taskActualWorkMs(t))}</b></span>${taskEmployeeTimeBreakdownHtml(t)}`;}
function refreshVisibleTaskWorkTimers(){document.querySelectorAll('[data-task-work-time]').forEach(el=>{const id=el.getAttribute('data-task-work-time');const task=(state.salesTasks||[]).find(t=>String(t.id)===String(id));if(task)el.textContent=formatTaskWorkDuration(taskActualWorkMs(task));});document.querySelectorAll('[data-task-employee-time]').forEach(el=>{const taskId=el.getAttribute('data-task-employee-time');const employeeId=String(el.getAttribute('data-employee-id')||'');const employeeName=normalizeStaffName(el.getAttribute('data-employee-name')||'');const task=(state.salesTasks||[]).find(t=>String(t.id)===String(taskId));if(!task)return;const rows=taskEmployeeWorkTotals(task);const row=rows.find(r=>employeeId&&String(r.employeeId||'')===employeeId)
||rows.find(r=>normalizeStaffName(r.employeeName||'')===employeeName);if(row)el.textContent=formatTaskWorkDuration(row.workedMs);});}
// Keep historical counters, but never infer employee inactivity from this page.
function taskActivityStats(t){
 const a=t?.workTiming?.activity||{};
 return {idleMs:Number(a.idleMs)||0,awayWorkMs:Number(a.awayWorkMs)||0,
  manualPauseCount:Number(a.manualPauseCount)||0,autoIdleCount:Number(a.autoIdleCount)||0,returnCount:Number(a.returnCount)||0};
}
function workflowEmployeeLabel(t) {
  const intentStatus=window.MoshManagerApprovals28?.intentStatus?.(t);
  if(intentStatus)return intentStatus[0];
  if(t?.pendingManagerDistribution)return 'بانتظار التوزيع';
  if (window.MoshReceiptModel49 && (t?.returnedForRevision || ['new', 'received'].includes(t?.employeeState))) {
    return MoshReceiptModel49.label(t);
  }
  return taskWorkflowStateLabel(t);
}
function taskWorkflowStateLabel(t){if(!t)return '-';if(window.MoshTaskFollowUp?.opinion?.(t))return 'للاطلاع وإبداء الرأي';if(t.customerPackageId&&t.status==='completed')return 'منجزة';if(t.pricingStatus==='pending')return 'بانتظار اعتماد السعر';if(t.pricingStatus==='free'&&t.status==='awaiting_invoice')return 'مجانية — بانتظار الأرشفة';if(t.pendingManagerDistribution)return 'بانتظار التوزيع';if(t.status==='awaiting_invoice')return 'بانتظار الفوترة';if(t.status==='invoiced'||t.status==='archived_invoiced')return 'تمت الفوترة';if(t.status==='archived_no_invoice')return 'غير بحاجة للفوترة';if(t.department==='المهمات'&&!t.assignee)return t.employeeState==='finished'?'بانتظار المتابعة':'ضمن المهمات';if(!t.assignee)return 'مهمة جديدة — بانتظار توزيع المدير';if(t.employeeState==='received')return 'تم استلام المهمة';if(t.employeeState==='working')return t.returnedForRevision?'جارٍ العمل — تعديل':'جارٍ العمل';if(t.employeeState==='paused')return t.returnedForRevision?'متوقفة مؤقتاً — للتعديل':'إيقاف مؤقت';if(t.employeeState==='submitted'){return t.assignmentMode==='manager_self'
? 'منتهية — بانتظار قرار المدير'
:'منتهية — عند المدير للمراجعة';}
if(t.employeeState==='finished')return 'منتهية';return 'بانتظار استلام المهمة';}
function workflowStatusClass(t){if(t?.customerPackageId&&t.status==='completed')return 'done';if(!t||!t.assignee)return 'new';if(t.employeeState==='received')return 'new';if(t.employeeState==='working')return t.returnedForRevision?'returned':'working';if(t.employeeState==='paused')return t.returnedForRevision?'returned':'review';if(t.employeeState==='submitted')return 'review';if(t.employeeState==='finished')return 'done';return 'new';}
function r37AssignableProfile(employeeName,department,field=null){
 const invalid=message=>{const el=typeof field==='string'?document.getElementById(field):field;if(el&&window.MoshValidation09)MoshValidation09.report([[el,message]]);else window.MoshUI19?.toast(message);return null;};
 const name=normalizeStaffName(employeeName);
 if(!name)return invalid('اختر الموظف المنفذ.');
 const profile=getStaffProfileByName(name);
 if(!profile||!profile.id){return invalid('اختر موظفاً مسجلاً في الموارد البشرية وله معرّف صحيح.');}
 if(!isStaffAssignable(profile)){return invalid('لا يمكن إسناد المهمة إلى موظف غير نشط.');}
 const manager=getDepartmentManager(department,'work');
 if(profile.department!==department&&String(manager?.id||'')!==String(profile.id)){
  return invalid('الموظف المختار ليس ضمن قسم '+departmentDisplayName(department)+'.');
 }
 return profile;
}
function assignTaskWorkflow(t,profile){
 const name=normalizeStaffName(profile.name),old=t.assignee||'';
 if(old&&(old!==name||String(t.assigneeId||'')!==String(profile.id)))closeTaskWorkSession(t,'reassigned');
 t.assignee=name;t.assigneeId=String(profile.id);t.assignmentMode='manager_assigned';t.employeeState='new';resetTaskReviewWorkflow(t);
 t.history=t.history||[];t.history.push({text:old&&old!==name?`تم تغيير منفذ المهمة من ${old} إلى ${name}.`:`وزّع مدير القسم المهمة على ${name}.`,time:activityTimestamp(),by:currentUserDisplayName()});
}
function managerTakeTaskSelf(id,containerId,department){const t=(state.salesTasks||[]).find(x=>String(x.id)===String(id));if(!t||t.status!=='in_progress')return;const manager=getDepartmentManager(t.department,'work');if(!manager){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('حدد مدير القسم أولاً من الموارد البشرية.'))??(window.MoshLanguage.uiCaption('حدد مدير القسم أولاً من الموارد البشرية.',"The Department Manager identified first human resources.")))):(window.MoshLanguage?.english('حدد مدير القسم أولاً من الموارد البشرية.') ?? 'حدد مدير القسم أولاً من الموارد البشرية.'))));return;}
pushAppUndo();closeTaskWorkSession(t,'reassigned_to_manager');t.assignee=normalizeStaffName(manager.name);t.assigneeId=String(manager.id);t.assignmentMode='manager_self';t.employeeState='new';resetTaskReviewWorkflow(t);t.history=t.history||[];t.history.push({text:`اختار مدير القسم ${manager.name} تنفيذ المهمة بنفسه.`,time:activityTimestamp(),by:currentUserDisplayName()
});save();openDepartmentTaskDetails(t.id,containerId,department);}
function employeeReceiveTask(id,containerId,department){
 if(!window.MoshTaskInbox49)return Promise.resolve(false);
 return window.MoshTaskInbox49.perform('receive',id).then(ok=>{
  if(ok&&containerId&&document.getElementById(containerId)&&!document.getElementById('emp47TaskOverlay')?.classList.contains('show'))openDepartmentTaskDetails(id,containerId,department);
  return ok;
 });
}
function employeeStartTask(id,containerId,department){
 if(!window.MoshTaskInbox49)return Promise.resolve(false);
 return window.MoshTaskInbox49.perform('start',id).then(ok=>{
  if(ok&&containerId&&document.getElementById(containerId)&&!document.getElementById('emp47TaskOverlay')?.classList.contains('show'))openDepartmentTaskDetails(id,containerId,department);
  return ok;
 });
}
function employeePauseTask(id,containerId,department){
 if(!window.MoshTaskInbox49)return Promise.resolve(false);
 return window.MoshTaskInbox49.perform('pause',id).then(ok=>{
  if(ok&&containerId&&document.getElementById(containerId)&&!document.getElementById('emp47TaskOverlay')?.classList.contains('show'))openDepartmentTaskDetails(id,containerId,department);
  return ok;
 });
}
function employeeSubmitTask(id,containerId,department){
 if(!window.MoshTaskInbox49)return Promise.resolve(false);
 const wasInOverlay=document.getElementById('emp47TaskOverlay')?.classList.contains('show');
 return window.MoshTaskInbox49.perform('finish',id).then(ok=>{
  if(ok&&!wasInOverlay&&containerId&&document.getElementById(containerId)){
   const saved=(state.salesTasks||[]).find(task=>String(task.id)===String(id));
   if(saved?.department===department&&saved.status==='in_progress')openDepartmentTaskDetails(id,containerId,department);
   else if(!refreshProductiveDepartmentAfterAction(containerId,department))renderDepartmentTasks(department,containerId);
  }
  return ok;
 });
}
function managerReturnTask(id,containerId,department){
 return window.MoshTaskInbox49?.requestReturn(id,containerId,department)||false;
}
function managerAssignTask(id,containerId,department){
const t=(state.salesTasks||[]).find(x=>String(x.id)===String(id));
if(!t||t.status!=='in_progress'||t.department!==department||socialAssignmentLocked(t))return;
const selectedId=document.getElementById('managerAssignee_'+id)?.value;
if(!selectedId){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('اختر الموظف أو مدير القسم الذي سيعمل على المهمة.'))??(window.MoshLanguage.uiCaption('اختر الموظف أو مدير القسم الذي سيعمل على المهمة.',"Choose the staff member or the department manager who will work on the mission.")))):(window.MoshLanguage?.english('اختر الموظف أو مدير القسم الذي سيعمل على المهمة.') ?? 'اختر الموظف أو مدير القسم الذي سيعمل على المهمة.'))));return;}
const profile=taskEditorAssignees(department).find(person=>String(person.id)===selectedId);
if(!profile){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('الاسم المختار غير موجود ضمن موظفي القسم. أضفه أولاً من قسم الموارد البشرية.'))??(window.MoshLanguage.uiCaption('الاسم المختار غير موجود ضمن موظفي القسم. أضفه أولاً من قسم الموارد البشرية.',"The selected name is not within the staff of the Section.")))):(window.MoshLanguage?.english('الاسم المختار غير موجود ضمن موظفي القسم. أضفه أولاً من قسم الموارد البشرية.') ?? 'الاسم المختار غير موجود ضمن موظفي القسم. أضفه أولاً من قسم الموارد البشرية.'))));return;}
const selected=normalizeStaffName(profile.name);
const isDepartmentManager=String(getDepartmentManager(department,'work')?.id||'')===selectedId
 &&String(window.MoshApi?.user?.employeeId||'')===selectedId;
pushAppUndo();if(isDepartmentManager){const old=t.assignee||'';if(old&&(old!==selected||String(t.assigneeId||'')!==String(profile.id)))closeTaskWorkSession(t,'reassigned_to_manager');t.assignee=selected;t.assigneeId=String(profile.id);t.assignmentMode='manager_self';t.employeeState='new';resetTaskReviewWorkflow(t);t.history=t.history||[];t.history.push({text:old&&old!==selected
?`تم تغيير منفذ المهمة من ${old} إلى مدير القسم ${selected}.`
:`تم توزيع المهمة على مدير القسم ${selected} للتنفيذ.`,time:activityTimestamp(),by:currentUserDisplayName()
});}else{assignTaskWorkflow(t,profile);}
save();const productiveKey=getProductiveContext(containerId,department);if(productiveKey&&productiveTaskViewModes[productiveKey]==='distribution'){openProductiveRunningTasksPage(productiveKey);}else{openDepartmentTaskDetails(t.id,containerId,department);}
}
function refreshManagerTransferTarget(id){const dep=document.getElementById('managerTransferDept_'+id)?.value||'';const wrap=document.getElementById('managerTransferAdminWrap_'+id),sel=document.getElementById('managerTransferAdmin_'+id);if(!wrap)return;wrap.style.display=dep==='الإدارة'?'grid':'none';if(dep==='الإدارة'&&sel){const people=taskEditorAssignees('الإدارة');sel.innerHTML='<option value="" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;— Select the administrative supervisor —&quot;]}">— اختر المسؤول الإداري —</option>'+people.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}${p.jobTitle?` · ${esc(p.jobTitle)}`:''}</option>`).join('');}}
async function managerTransferTask(id,containerId,oldDepartment){const t=(state.salesTasks||[]).find(x=>String(x.id)===String(id));
if(!t||t.status!=='in_progress'||t.department!==oldDepartment||taskDepartmentLocked(t))return false;
const next=document.getElementById('managerTransferDept_'+id)?.value||'';
if(!salesTaskDepartments.includes(next)||next===t.department){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('اختر قسم مختلف للتحويل.'))??(window.MoshLanguage.uiCaption('اختر قسم مختلف للتحويل.',"Choose a different section for conversion.")))):(window.MoshLanguage?.english('اختر قسم مختلف للتحويل.') ?? 'اختر قسم مختلف للتحويل.'))));return;}
const adminId=next==='الإدارة'?document.getElementById('managerTransferAdmin_'+id)?.value:'';
const admins=adminId?taskEditorAssignees('الإدارة'):[];
const namedAdmins=admins.filter(profile=>normalizeStaffName(profile.name)===adminId);
const adminProfile=admins.find(profile=>String(profile.id)===adminId)||(namedAdmins.length===1?namedAdmins[0]:null);
const adminTarget=normalizeStaffName(adminProfile?.name);
if(next==='الإدارة'&&!adminTarget){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('اختر المدير أو المسؤول الإداري الذي ستوجّه إليه المهمة.'))??(window.MoshLanguage.uiCaption('اختر المدير أو المسؤول الإداري الذي ستوجّه إليه المهمة.',"Choose the director or administrator to whom the task will be directed.")))):(window.MoshLanguage?.english('اختر المدير أو المسؤول الإداري الذي ستوجّه إليه المهمة.') ?? 'اختر المدير أو المسؤول الإداري الذي ستوجّه إليه المهمة.'))));return;}
const ownerId=MoshApi.user?.id;
pushAppUndo();const prev=t.department;closeTaskWorkSession(t,'transferred');t.department=next;t.assignee=adminTarget;t.assigneeId=String(adminProfile?.id||'');t.assignmentMode=next==='الإدارة'?'direct':'manager';t.employeeState='new';resetTaskReviewWorkflow(t);t.history=t.history||[];const newManager=next==='الإدارة'?null:getDepartmentManager(next,'work');t.history.push({text:`نُقلت نفس المهمة بكامل بياناتها ومرفقاتها من ${prev} إلى ${next}${next==='الإدارة'?` وتوجيهها مباشرة إلى ${adminTarget}`:newManager?` وأصبحت بعهدة مدير القسم ${newManager.name}`:''}.`,time:activityTimestamp(),by:currentUserDisplayName()
});
try{
 await save();
}catch(error){
 if(MoshApi.user?.id===ownerId)window.MoshUI19?.toast?.(error.message||'تعذر حفظ ترحيل المهمة.');
 return false;
}
if(MoshApi.user?.id!==ownerId)return false;
const transferred=(state.salesTasks||[]).find(task=>String(task.id)===String(id));
if(transferred&&transferred.department!==next)return false;
window.MoshUI19?.toast?.('تم ترحيل المهمة إلى '+departmentDisplayName(next)+'.');
if(containerId==='allTasksContainer'){
 activeTaskViewContext={source:'all',containerId:'allTasksContainer',department:''};
 if(transferred)openTaskDetails(t.id);else renderAllTasks();
}else if(!refreshProductiveDepartmentAfterAction(containerId,oldDepartment)){
 renderDepartmentTasks(oldDepartment,containerId);
}
return true;
}
let pendingManagerFinishAction=null;function showManagerFinishMessage(title,text,meta='',canConfirm=false){const modal=document.getElementById('managerFinishConfirmModal');const titleEl=document.getElementById('managerFinishConfirmTitle');const textEl=document.getElementById('managerFinishConfirmText');const metaEl=document.getElementById('managerFinishConfirmMeta');const action=document.getElementById('managerFinishConfirmAction');const icon=document.getElementById('managerFinishConfirmIcon');if(!modal)return;if(titleEl)(window.MoshLanguage?window.MoshLanguage.writeUiText(titleEl,((title)||(window.MoshLanguage.uiCaption('اعتماد وإنهاء للفوترة',"Approve and Mark Ready for Billing"))),"textContent"):(titleEl.textContent=title||'اعتماد وإنهاء للفوترة'));if(textEl)textEl.textContent=text||'';if(metaEl){metaEl.textContent=meta||'';metaEl.style.display=meta?'block':'none';}
if(action)action.style.display=canConfirm?'inline-flex':'none';if(icon)icon.textContent=canConfirm||title==='تم الاعتماد والإرسال للمتابعة'?'✓':'!';modal.classList.add('show');modal.setAttribute('aria-hidden','false');}
function closeManagerFinishConfirm(){const modal=document.getElementById('managerFinishConfirmModal');modal?.classList.remove('show');modal?.setAttribute('aria-hidden','true');pendingManagerFinishAction=null;}
function managerFinishAndInvoice(id,containerId,department,changeDecision=false){const t=(state.salesTasks||[]).find(x=>String(x.id)===String(id));if(!t){showManagerFinishMessage('تعذر تنفيذ الإجراء','لم أجد المهمة المطلوبة. أعد فتح المهمة وحاول مرة ثانية.');return false;}
if(window.MoshTaskFollowUp?.blocksCompletion?.(t)||window.MoshSocialSubtask?.pending?.(t))return false;
if(t.status!=='in_progress'){showManagerFinishMessage('المهمة ليست قيد التنفيذ',`الحالة الحالية للمهمة هي: ${t.status||'غير محددة'}. لا يمكن إرسالها للفوترة مرة ثانية.`);return false;}
const subs=approvalSubTasks(t);const isPackage=isLegacyAccountingPackage(t,subs);const incomplete=subs.filter(st=>!isPackageSubTaskDone(st));if(incomplete.length){showManagerFinishMessage('المهام الفرعية غير مكتملة',`لا يمكن الإنهاء قبل اكتمال كل المهام الفرعية. المتبقي حالياً ${incomplete.length} من أصل ${subs.length}.`,incomplete.slice(0,5).map(st=>st.title||'خدمة فرعية').join(' · ')
);return false;}
if(isPackage){showManagerFinishMessage('إغلاق الباقة من المحاسبة','بعد اكتمال الخدمات ترجع المهمة الرئيسية إلى «المهمات»، وتبقى الباقة في «قائمة الباقات» بالمحاسبة. المحاسبة وحدها ترسلها إلى مهام بانتظار الفوترة.',`${MoshTaskUI.title(t)}`,false
);return false;}
if(t.canApproveForPublishing===true){
 pendingManagerFinishAction=null;
 window.MoshManagerApprovals28?.choosePublishing?.(t,containerId,changeDecision);
 return false;
}
pendingManagerFinishAction={id:String(t.id),containerId:String(containerId||''),department:String(department||t.department||'')
};
if(window.MoshPersonalTask?.isPersonal(t)){
 const title='اعتماد وإنهاء المهمة';
 const confirmButton=document.getElementById('managerFinishConfirmAction');
 if(confirmButton)window.MoshLanguage?window.MoshLanguage.setText(confirmButton,title,'Approve and Complete Task'):confirmButton.textContent=title;
 showManagerFinishMessage(title,'ستظهر المهمة كمعتمدة في سجل مهام الموظف المنجزة.',MoshTaskUI.title(t),true);
 return false;
}
if(taskNeedsPricing(t)){
 const title='اعتماد وإرسال للتسعير';
 const confirmButton=document.getElementById('managerFinishConfirmAction');
 if(confirmButton)window.MoshLanguage?window.MoshLanguage.setText(confirmButton,title,'Approve and send for pricing'):confirmButton.textContent=title;
 showManagerFinishMessage(title,'سينتهي التنفيذ وتنتقل المهمة إلى المدير التنفيذي لاعتماد السعر.',MoshTaskUI.title(t),true);
 return false;
}
const followUp=taskFinishesToFollowUp(t);
const confirmButton=document.getElementById('managerFinishConfirmAction');if(confirmButton)(window.MoshLanguage?window.MoshLanguage.writeUiText(confirmButton,((followUp)?(window.MoshLanguage.uiCaption('اعتماد وإرسال للمتابعة',"Approve and send for follow-up")):(window.MoshLanguage.uiCaption('اعتماد وتحويل للمحاسبة',"Approve and Send to Accounting"))),"textContent"):(confirmButton.textContent=followUp?'اعتماد وإرسال للمتابعة':'اعتماد وتحويل للمحاسبة'));
showManagerFinishMessage(followUp?'اعتماد وإرسال للمتابعة':'اعتماد وإنهاء للفوترة',followUp?'سيتم إنهاء المهمة في القسم الحالي وإرسالها إلى «المهمات» للمتابعة.':'سيتم تحويل المهمة إلى المحاسبة بانتظار الفوترة.',`${MoshTaskUI.title(t)} · ${t.customer||'بدون عميل'}`,true);return false;}
// Customer package items are ordinary tasks even when they have several subtasks.
function approvalSubTasks(t){
 if(t.parentTaskId)return [];
 const subs=getSubTasks(t.id);
 // Distribution roles are reviewed separately against their actual members.
 return t.customerPackageId?subs.filter(st=>!st.sharedDistributionChild&&!st.sharedTeamContainer
  &&!st.deletedAt&&!['cancelled','canceled'].includes(st.status)):subs;
}
function isLegacyAccountingPackage(t,subs){
 return !t.parentTaskId&&!t.customerPackageId&&(subs??getSubTasks(t.id)).length>=2;
}
function taskNeedsPricing(t){
 return !!t&&(!t.pricingStatus||t.pricingStatus==='open')&&t.employeeState!=='finished'&&!t.parentTaskId&&!t.customerPackageId&&
   !t.sharedDistributionChild&&!t.sharedTeamContainer&&!t.sharedRootTaskId&&!window.MoshPersonalTask?.isPersonal(t);
}
function taskFinishesToFollowUp(t){return !window.MoshPersonalTask?.isPersonal(t)&&!['المهمات','المحاسبة'].includes(t.department)&&!t.parentTaskId&&!t.sharedDistributionRoot&&!isLegacyAccountingPackage(t);}
async function confirmManagerFinishAndInvoice(){
 const pending=pendingManagerFinishAction;if(!pending)return;
 const t=(state.salesTasks||[]).find(x=>String(x.id)===String(pending.id));
 if(!t||t.status!=='in_progress'){closeManagerFinishConfirm();return;}
 closeManagerFinishConfirm();
 const followUp=taskFinishesToFollowUp(t),pricing=taskNeedsPricing(t);
 if(!await saveTaskCompletion(t))return;
 if(!followUp&&document.getElementById('accountingApp')?.classList.contains('active')){renderBillingTasks();renderAccountingPackages();}
 const {containerId,department}=pending;
 if(containerId==='allTasksContainer')renderAllTasks();
 else if(!refreshProductiveDepartmentAfterAction(containerId,department)&&containerId&&document.getElementById(containerId))renderDepartmentTasks(department,containerId);
 const saved=(state.salesTasks||[]).find(row=>String(row.id)===String(pending.id));
 if(saved?.pricingStatus==='pending'||(!saved&&pricing))
   showManagerFinishMessage('تم الاعتماد والإرسال للتسعير','المهمة بانتظار اعتماد السعر من المدير التنفيذي.',MoshTaskUI.title(t));
 else if(followUp)showManagerFinishMessage('تم الاعتماد والإرسال للمتابعة','انتقلت المهمة إلى قسم «المهمات» للمتابعة.',MoshTaskUI.title(t));
}
async function saveTaskCompletion(t,withoutPublishingVersion){
 const personal=window.MoshPersonalTask?.isPersonal(t),followUp=taskFinishesToFollowUp(t);
 const closedAt=activityTimestamp(),closedBy=currentUserDisplayName();
 const text=personal?'تم اعتماد المهمة وإنهاؤها.':followUp||window.taskNeedsPricing?.(t)?'تم اعتماد انتهاء التنفيذ في القسم.':'تم إنهاء المهمة وتحويلها إلى المحاسبة بانتظار الفوترة.';
 try{
  const saved=await MoshApi.commitTask(t.id,fresh=>{
   // A stale finish button cannot approve a publication candidate via the old path.
   if(window.MoshTaskFollowUp?.blocksCompletion?.(fresh)||window.MoshSocialSubtask?.pending?.(fresh))
    throw new Error('المهمة بانتظار المراجعة. أكمل مسار الاعتماد من تفاصيلها.');
   if((fresh.canApproveForPublishing===true||t.canApproveForPublishing===true||withoutPublishingVersion!==undefined)
     &&(fresh.canApproveForPublishing!==true||fresh._version!==withoutPublishingVersion||fresh.employeeState!=='submitted'))
     throw new Error('تغيّرت المهمة. أعد فتحها وحدّد قرار النشر.');
   if(fresh.status!=='in_progress'||fresh.department!==t.department||fresh.assigneeId!==t.assigneeId||fresh.origin!==t.origin||(!['submitted','finished'].includes(fresh.employeeState)&&!window.MoshSharedDistribution32?.canApproveLinkedRoot(fresh)))throw new Error('تغيّرت حالة المهمة. حدّث القائمة.');
   const history=[...(fresh.history||[]),{text,time:closedAt,by:closedBy}];
   if(personal)return {status:'completed',employeeState:'finished',history};
   return {status:'awaiting_invoice',employeeState:'finished',closedFromDepartment:fresh.department,
    department:'المحاسبة',closedAt,closedBy,reviewManager:'',returnedForRevision:false,history};
  },{latest:true});
  window.MoshUI19?.toast?.(personal?text:saved.pricingStatus==='pending'?'تم إنهاء التنفيذ وإرسال المهمة للمدير التنفيذي لاعتماد السعر.':saved.department==='المهمات'?'تم إنهاء المهمة وإرسالها إلى المهمات للمتابعة.':'تم تحويل المهمة إلى المحاسبة بانتظار الفوترة.');
  return true;
 }catch(error){window.MoshUI19?.toast?.(error.message||'تعذر حفظ إنهاء المهمة.');return false;}
}
function setDepartmentTaskFilter(department,containerId,filter){departmentTaskFilters[containerId]=filter||'all';renderDepartmentTasks(department,containerId);}
function departmentTaskBucket(t){if(t.employeeState==='submitted')return 'review';if(['received','working','paused'].includes(t.employeeState))return 'working';return 'new';}
function refreshStandaloneAssignmentUI(){const department=document.getElementById('standaloneTaskDepartment')?.value||'';const modeEl=document.getElementById('standaloneTaskAssignmentMode');const modeField=document.getElementById('standaloneAssignmentModeField');const field=document.getElementById('standaloneAssigneeField');const input=document.getElementById('standaloneTaskAssignee');const list=document.getElementById('standaloneStaffList');const administration=department==='الإدارة';
const socialField=document.getElementById('standaloneSocialField');
const socialChoice=document.getElementById('standaloneSocialTask');
const packageDraft=window.MoshCustomerPackageTasks?.draft;
window.MoshTaskPricing?.syncCreation();
if(socialField)socialField.hidden=department!=='التسويق'||!!packageDraft;
if(socialChoice&&(department!=='التسويق'||packageDraft))socialChoice.checked=false;
const socialIntake=department==='التسويق'&&(!!packageDraft||socialChoice?.checked===true);
if(socialIntake&&modeEl)modeEl.value='direct';
const chooseAssignees=!socialIntake&&canChooseTaskAssignees();
const mode=modeEl?.value||'direct';if(modeField)modeField.style.display='grid';if(field){field.hidden=!chooseAssignees;field.style.display=chooseAssignees&&mode==='direct'?'grid':'none';}window.MoshSharedDistribution32?.createDistributionUI(department,mode);
const modes=document.getElementById('createDistributionModes');
if(modes)modes.style.display=socialIntake?'none':'';
const choices=document.getElementById('createDistributionChoices');
if(socialIntake&&choices){
 const hint='تصل المهمة إلى مدير التسويق لتوزيعها على الفريق.';
 if(window.MoshLanguage)window.MoshLanguage.setText(choices,hint,'The marketing manager assigns the task to the team.');
 else choices.textContent=hint;
}
if(input){input.disabled=!chooseAssignees;if(mode!=='direct'||!chooseAssignees)input.value='';}if(field){const label=field.querySelector('label');if(label){const source=administration?'المسؤول الإداري':'الموظف المنفذ';if(window.MoshLanguage)window.MoshLanguage.setText(label,source,administration?'Administrative supervisor':'Assignee');else (window.MoshLanguage?window.MoshLanguage.writeUiText(label,window.MoshLanguage.uiCaption(source),"textContent"):(label.textContent=source));}}if(input)(window.MoshLanguage?window.MoshLanguage.writeUiAttribute(input,"placeholder",((administration)?(window.MoshLanguage.uiCaption('اختر المدير أو المسؤول الإداري',"Select a manager or administrative officer")):(window.MoshLanguage.uiCaption('اختر موظف من القسم',"Choose an employee from the department")))):(input.placeholder=administration?'اختر المدير أو المسؤول الإداري':'اختر موظف من القسم'));if(input){const previous=input.value;const key=Object.keys(PRODUCTIVE_DEPARTMENTS).find(k=>PRODUCTIVE_DEPARTMENTS[k].department===department);const people=chooseAssignees?(key?getProductiveAssignablePeople(key):getDepartmentStaff(department)):[];input.innerHTML='<option value="" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;No assignee&quot;]}">بدون منفّذ</option>'+people.map(p=>`<option value="${esc(p.name)}">${esc(p.name)}</option>`).join('');if([...input.options].some(option=>option.value===previous))input.value=previous;}}
function refreshSubTaskAssignmentUI(){const department=document.getElementById('subTaskDepartment')?.value||'';const modeEl=document.getElementById('subTaskAssignmentMode');const chooseAssignees=canChooseTaskAssignees();const mode=chooseAssignees?(modeEl?.value||'manager'):'manager';if(modeEl){modeEl.value=mode;modeEl.disabled=!chooseAssignees;modeEl.closest('.field').hidden=!chooseAssignees;}const field=document.getElementById('subTaskAssigneeField');const input=document.getElementById('subTaskAssignee');const list=document.getElementById('subTaskStaffList');if(field)field.style.display=mode==='direct'?'grid':'none';if(mode!=='direct'&&input)input.value='';if(list)list.innerHTML=chooseAssignees?getDepartmentStaff(department).map(p=>`<option value="${esc(p.name)}"></option>`).join(''):'';}
function normalizeStaffNumber(value){
 const text=String(value??'').trim().replace(/[٠-٩۰-۹]/g,digit=>String(digit.charCodeAt(0)-(digit.charCodeAt(0)<0x6f0?0x660:0x6f0)));
 const digits=text.match(/^(?:EMP[-/])?([0-9]+)$/i)?.[1].replace(/^0+/,'')||'';
 return digits.length<=12?digits:'';
}
function nextStaffIdentity(){
 let maxId=0,maxNumber=0;
 const registered=new Set();
 for(const p of state.staffProfiles||[]){
  maxId=Math.max(maxId,Number(String(p.id||'').match(/^EMP\/(\d{1,12})$/i)?.[1]||0));
  maxNumber=Math.max(maxNumber,Number(normalizeStaffNumber(p.employeeNo)));
  registered.add(normalizeStaffNumber(p.zktecoEnrollmentNumber));
 }
 let number=Math.max(maxId,maxNumber)+1;
 while(registered.has(String(number)))number++;
 return {id:'EMP/'+String(maxId+1).padStart(5,'0'),employeeNo:String(number)};
}
function staffEmployeeNumberControl(profile){
 if(!profile?.id||profile.archivedAt||!window.MoshR29?.isHr()||!window.MoshAuth37?.canModule('hr','edit'))return '';
 const label=profile.employeeNoChangedAt?'تم استخدام تعديل الرقم لمرة واحدة':'تعديل الرقم لمرة واحدة';
 const caption=window.MoshLanguage?.markup(label)??esc(label);
 if(profile.employeeNoChangedAt)return '<small class="muted" data-employee-number-locked>'+caption+'</small>';
 return '<button type="button" class="btn" data-r29="employee-number" data-id="'+esc(profile.id)+'">'+caption+'</button>';
}
function staffProfilePunchMode(profile){
 const mode=profile?.attendanceMode??(profile?.zktecoExempt?'daily':'fingerprint');
 return ['fingerprint','field'].includes(mode)?mode:'';
}
function syncStaffEnrollmentNumber(){
 const field=document.getElementById('staffZktecoEnrollmentNumber');
 if(!field?.hasAttribute('data-employee-enrollment'))return;
 const exempt=document.getElementById('staffZktecoExempt')?.value==='1';
 const employeeNo=document.getElementById('staffEmployeeNo')?.value;
 field.value=exempt?'':normalizeStaffNumber(employeeNo);
}
function getStaffOpenTasks(profile){if(!profile)return[];const name=normalizeStaffName(profile.name);return(state.salesTasks||[]).filter(t=>
t.status==='in_progress' &&
normalizeStaffName(t.assignee)===name
);}
function getStaffTaskStats(profile){const tasks=getStaffOpenTasks(profile);return{total:tasks.length,new:tasks.filter(t=>(t.employeeState||'new')==='new').length,working:tasks.filter(t=>['received','working','paused'].includes(t.employeeState)).length,review:tasks.filter(t=>t.employeeState==='submitted').length
};}
function syncStaffHierarchyForDepartment(department){if(!department)return;const manager=getDepartmentManager(department);const managerName=normalizeStaffName(manager?.name);(state.staffProfiles||[]).forEach(p=>{if(p.department!==department)return;if(manager&&String(p.id)===String(manager.id))p.directManager='';else p.directManager=managerName||'';});(state.salesTasks||[]).forEach(t=>{if(t.department===department &&
t.status==='in_progress' &&
t.employeeState==='submitted' &&
t.assignmentMode!=='manager_self'
){t.reviewManager=managerName||'';}
});refreshLegacyManagerFlags();}
function syncAllStaffHierarchy(){const departments=new Set([...Object.keys(state.departmentManagers||{}),...(state.staffProfiles||[]).map(p=>p.department).filter(Boolean)
]);departments.forEach(syncStaffHierarchyForDepartment);refreshLegacyManagerFlags();}
function departmentManagerCandidates(){return(state.staffProfiles||[])
.filter(isStaffAssignable)
.slice()
.sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'ar'));}
function assignDepartmentManagerFromHR(department){const select=document.getElementById('hrDeptManager_'+department);if(!select)return;const selectedId=String(select.value||'');const selected=getStaffProfileById(selectedId);if(selected&&!isStaffAssignable(selected)){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('لا يمكن تعيين موظف غير نشط أو مستقيل كمدير قسم.'))??(window.MoshLanguage.uiCaption('لا يمكن تعيين موظف غير نشط أو مستقيل كمدير قسم.',"An inactive or resignable staff member cannot be appointed as a department manager.")))):(window.MoshLanguage?.english('لا يمكن تعيين موظف غير نشط أو مستقيل كمدير قسم.') ?? 'لا يمكن تعيين موظف غير نشط أو مستقيل كمدير قسم.'))));return;}
const current=getDepartmentManager(department);if(String(current?.id||'')===String(selected?.id||'')){alert((window.MoshLanguage?window.MoshLanguage.uiPlain(((selected)?(((window.MoshLanguage?.english('هذا الموظف هو مدير القسم حالياً.'))??(window.MoshLanguage.uiCaption('هذا الموظف هو مدير القسم حالياً.',"This staff member is currently the department manager.")))):(((window.MoshLanguage?.english('القسم بدون مدير حالياً.'))??(window.MoshLanguage.uiCaption('القسم بدون مدير حالياً.',"The department is without a manager at the moment.")))))):(selected?(window.MoshLanguage?.english('هذا الموظف هو مدير القسم حالياً.') ?? 'هذا الموظف هو مدير القسم حالياً.'):(window.MoshLanguage?.english('القسم بدون مدير حالياً.') ?? 'القسم بدون مدير حالياً.'))));return;}
let message='';if(selected){message=`تعيين ${selected.name} مديراً لقسم ${departmentDisplayName(department)}؟`;if(current)message+=`\n\nسيتم استبدال المدير الحالي ${current.name} في هذا القسم فقط.`;const already=getManagedDepartmentsForStaff(selected)
.filter(d=>d!==department)
.map(departmentDisplayName);if(already.length){message+=`\n\n${selected.name} يدير أيضاً: ${already.join('، ')} وسيبقى مديراً عليها.`;}
}else{message=`إلغاء مدير قسم ${departmentDisplayName(department)}؟`;}
if(!confirm(message))return;pushAppUndo();state.departmentManagers=state.departmentManagers||{};if(selected){state.departmentManagers[department]=String(selected.id);selected.updatedAt=activityTimestamp();selected.updatedBy=currentUserDisplayName();}else{delete state.departmentManagers[department];}
syncStaffHierarchyForDepartment(department);save();renderStaffWorkflowConfig();}
function staffProfileDepartments(){
 return [...new Set([...salesTaskDepartments,'الخدمات الإدارية','المستودعات العامة',PRODUCTIVE_DEPARTMENTS.platform.department])];
}
function staffProfileDepartmentKey(department){
 if(department==='قسم اللوجستيات')return 'اللوجستيات';
 if(department==='قسم الخدمات الإدارية')return 'الخدمات الإدارية';
 return department;
}
function staffProfileDepartmentDisplayName(department){
 const key=staffProfileDepartmentKey(department);
 return key==='اللوجستيات'?'قسم اللوجستيات':departmentDisplayName(key);
}
function staffProfileDepartmentOptions(department){
 const selected=staffProfileDepartmentKey(department)||salesTaskDepartments[0];
 const departments=staffProfileDepartments();
 if(!departments.includes(selected))departments.unshift(selected);
 return departments.map(value=>{
  const label=staffProfileDepartmentDisplayName(value);
  const translated=window.MoshLanguage?.translatedAttributes('label',label,null)??'';
  return '<option value="'+esc(value)+'" '+hrSelected(selected,value)+translated+'>'+esc(label)+'</option>';
 }).join('');
}
function managerAssignmentDepartments(){
 return [...new Set([...salesTaskDepartments,PRODUCTIVE_DEPARTMENTS.platform.department])].filter(department=>department!=='الإدارة');
}
function hrDepartmentManagersHtml(){const candidates=departmentManagerCandidates(),coverage=window.MoshApi?.departmentManagerCoverage;return `<div class="panel hr-manager-panel">
  <div class="hr-manager-panel-head">
   <div>
    <h3><span data-mosh-language-label="Manage Department Managers"><span data-mosh-arabic-source>إدارة مدراء الأقسام</span></span></h3>
    <div class="muted">
     <span data-mosh-language-label="A manager can lead more than one department. The deputy leads the department only during the current manager’s approved leave."><span data-mosh-arabic-source>يمكن تعيين مدير لأكثر من قسم. يتولى البديل إدارة القسم فقط خلال إجازة المدير الحالي المعتمدة.</span></span>
    </div>
   </div>
   ${coverage?.workDelegation?.admin ? '<button type="button" class="btn" data-work-delegations-admin><span data-mosh-language-label="Work delegation"><span data-mosh-arabic-source>تفويض إدارة العمل</span></span></button>' : ''}
   ${window.MoshDirectWorkSettings?.allowed() ? '<button type="button" class="btn" data-direct-work-settings aria-haspopup="dialog"><span data-mosh-language-label="Side tasks by department"><span data-mosh-arabic-source>المهام الجانبية حسب القسم</span></span></button>' : ''}
  </div>

  <div class="hr-manager-table-wrap">
   <table class="list-table hr-manager-table">
    <thead>
     <tr><th><span data-mosh-language-label="Department"><span data-mosh-arabic-source>القسم</span></span></th><th><span data-mosh-language-label="Current Manager"><span data-mosh-arabic-source>المدير الحالي</span></span></th><th><span data-mosh-language-label="Manager Cover During Leave"><span data-mosh-arabic-source>بديل المدير أثناء الإجازة</span></span></th><th><span data-mosh-language-label="Select manager"><span data-mosh-arabic-source>اختيار المدير</span></span></th><th></th></tr>
    </thead>
    <tbody>
     ${managerAssignmentDepartments().map(department=>{const manager=getStaffProfileById(state.departmentManagers?.[department]);const backupId=String(coverage?.backups?.[department]||'');return `<tr>
       <td><b>${esc(departmentDisplayName(department))}</b></td>
       <td>
        <span class="hr-manager-current ${manager?'set':''}">
         ${(window.MoshLanguage?window.MoshLanguage.uiHtml(((manager)?(esc(hrManagerDisplayName(manager,department))):(window.MoshLanguage.uiCaption('غير محدد',"Not Set")))):(manager?esc(hrManagerDisplayName(manager,department)):'غير محدد'))}
        </span>
       </td>
       <td>
        <select data-hr-backup-department="${esc(department)}" aria-label="بديل المدير أثناء الإجازة لقسم ${esc(departmentDisplayName(department))}">
         <option value="" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;No substitute&quot;]}">بدون بديل</option>
         ${candidates.filter(p=>String(p.id)!==String(manager?.id||'')).map(p=>`<option value="${esc(p.id)}" ${backupId===String(p.id)?'selected':''}>${esc(hrManagerDisplayName(p,department))} · ${esc(departmentDisplayName(p.department||''))}</option>`).join('')}
        </select>
        ${coverage?.acting?.[department]===backupId&&backupId?'<small class="hr-manager-current set"><span data-mosh-language-label="Currently leads Administration"><span data-mosh-arabic-source>يتولى الإدارة حالياً</span></span></small>':''}
       </td>
       <td>
        <select id="hrDeptManager_${department}" data-hr-manager-department="${esc(department)}" aria-label="مدير قسم ${esc(departmentDisplayName(department))}">
         <option value="" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;No manager&quot;]}">بدون مدير</option>
         ${candidates.map(p=>`<option value="${esc(p.id)}" ${String(manager?.id||'')===String(p.id)?'selected':''}>${esc(hrManagerDisplayName(p,department))} · ${esc(departmentDisplayName(p.department||''))}${p.jobTitle?` · ${esc(p.jobTitle)}`:''}</option>`).join('')}
        </select>
       </td>
       <td><button type="button" class="btn" onclick="assignDepartmentManagerFromHR('${department}')"><span data-mosh-language-label="Assign Manager"><span data-mosh-arabic-source>تعيين المدير</span></span></button> <button type="button" class="btn" onclick="assignDepartmentManagerBackupFromHR('${department}')"><span data-mosh-language-label="Save Leave Cover"><span data-mosh-arabic-source>حفظ بديل الإجازة</span></span></button></td>
      </tr>`;}).join('')}
    </tbody>
   </table>
  </div>
 </div>`;}
function setHrStaffFilter(type,value){if(type==='department')hrStaffFilters.department=value||'all';if(type==='status')hrStaffFilters.status=value||'active';if(type==='role')hrStaffFilters.role=value||'all';resetAppListPage('hr_staff');renderStaffWorkflowConfig();}
function openStaffEmployeeForm(id=''){hrStaffFormOpen=true;hrStaffEditingId=String(id||'');renderStaffWorkflowConfig();setTimeout(()=>{document.getElementById('staffName')?.focus();refreshStaffManagerPreview();toggleStaffStatusFields(false);},0);}
function closeStaffEmployeeForm(){hrStaffFormOpen=false;hrStaffEditingId='';renderStaffWorkflowConfig();}
function refreshStaffManagerPreview(){const dept=document.getElementById('staffDepartment')?.value||'';const box=document.getElementById('staffManagerPreview');if(!box)return;
const editing=getStaffProfileById(hrStaffEditingId);
const manager=getStaffDirectManagerName(editing?.department===dept?editing:{id:editing?.id,department:dept});const managed=editing?getManagedDepartmentsForStaff(editing):[];box.innerHTML=`
  ${manager
?`المدير المباشر: <b>${esc(manager)}</b>`
:'<b><span data-mosh-language-label="A direct manager is not assigned yet."><span data-mosh-arabic-source>المدير المباشر غير محدد حالياً.</span></span></b>'}
  ${managed.length
?`<div style="margin-top:5px"><span data-mosh-language-label="Currently manages:"><span data-mosh-arabic-source>يدير حالياً:</span></span> <b>${managed.map(departmentDisplayName).map(esc).join('، ')}</b></div>`
:''}`;}
function toggleStaffStatusFields(setDefault=true){const status=document.getElementById('staffEmploymentStatus')?.value||'active';const block=document.getElementById('staffResignationFields');if(block)block.style.display=status==='resigned'?'grid':'none';if(status==='resigned'&&setDefault){const date=document.getElementById('staffResignationDate');if(date&&!date.value){const d=new Date();const p=n=>String(n).padStart(2,'0');date.value=`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`;}
}
}
function openStaffWorkflowConfig(){const tasks=document.getElementById('hrAppContent');const staff=document.getElementById('hrStaffConfigContent');if(tasks)tasks.style.display='none';if(staff)staff.style.display='block';document.querySelectorAll('.dropdown').forEach(d=>d.classList.remove('show'));document.getElementById('crumb').innerHTML='<b><span data-mosh-language-label="Human Resources"><span data-mosh-arabic-source>قسم الموارد البشرية</span></span></b> / إدارة الموظفين';hrStaffFormOpen=false;hrStaffEditingId='';renderStaffWorkflowConfig();}
function hrStaffStatusTabsHtml(all){const counts={active:all.filter(p=>staffEmploymentStatus(p)==='active').length,inactive:all.filter(p=>staffEmploymentStatus(p)==='inactive').length,resigned:all.filter(p=>staffEmploymentStatus(p)==='resigned').length,all:all.length
};const activeTab=hrStaffFilters.status||'active';return `<div class="hr-status-tabs">
  <button type="button" class="${activeTab==='active'?'active':''}" onclick="setHrStaffFilter('status','active')"><span data-mosh-language-label="Active"><span data-mosh-arabic-source>النشطون</span></span> <span>${counts.active}</span></button>
  <button type="button" class="${activeTab==='inactive'?'active':''}" onclick="setHrStaffFilter('status','inactive')"><span data-mosh-language-label="Inactive"><span data-mosh-arabic-source>غير النشطين</span></span> <span>${counts.inactive}</span></button>
  <button type="button" class="${activeTab==='resigned'?'active':''}" onclick="setHrStaffFilter('status','resigned')"><span data-mosh-language-label="Resigned"><span data-mosh-arabic-source>المستقيلون</span></span> <span>${counts.resigned}</span></button>
  <button type="button" class="${activeTab==='all'?'active':''}" onclick="setHrStaffFilter('status','all')"><span data-mosh-language-label="All"><span data-mosh-arabic-source>الكل</span></span> <span>${counts.all}</span></button>
 </div>`;}
function staffDocumentCategoryOptions(selected=''){const categories=['شهادة علمية','شهادة خبرة','سيرة ذاتية CV','هوية / جواز سفر','عقد عمل','مستند إداري','أخرى'];return categories.map(v=>`<option value="${esc(v)}" ${v===selected?'selected':''}>${esc(v)}</option>`).join('');}
async function addStaffDocuments(profileId,files){const profile=getStaffProfileById(profileId);const arr=Array.from(files||[]);if(!profile||!arr.length)return;const category=document.getElementById('staffDocumentCategory')?.value||'أخرى';const expiryDate=document.getElementById('staffDocumentExpiry')?.value||'';profile.documents=Array.isArray(profile.documents)?profile.documents:[];pushAppUndo();let added=0;const failed=[];for(let i=0;i<arr.length;i++){const file=arr[i];const key='staffdoc_'+profile.id+'_'+Date.now()+'_'+i+'_'+Math.random().toString(36).slice(2);try{await storeAttachmentRecord({key,scope:'staff_document',staffId:String(profile.id),name:file.name||'مستند',type:file.type||'application/octet-stream',size:file.size||0,blob:file,createdAt:new Date().toISOString()
});profile.documents.push({id:'DOC/'+Date.now()+'/'+i+'/'+Math.random().toString(36).slice(2,7),key,category,name:file.name||'مستند',type:file.type||'application/octet-stream',size:file.size||0,expiryDate,uploadedAt:activityTimestamp(),uploadedBy:currentUserDisplayName()
});added++;}catch(e){console.error('MOSH HR document upload failed',e);failed.push(file.name||'مستند');}
}
if(added){save();hrStaffFormOpen=true;hrStaffEditingId=String(profile.id);renderStaffWorkflowConfig();}
if(failed.length){alert((window.MoshLanguage?window.MoshLanguage.uiPlain(window.MoshLanguage.uiTemplate(["تعذر رفع: ",""],"Could not upload: [MOSH0]",[(failed.join('، '))])):('تعذر رفع: '+failed.join('، '))));}
}
async function removeAttachmentRecord(key){return MoshApi.removeFile(key);}
async function deleteStaffDocument(profileId,documentId){const profile=getStaffProfileById(profileId);if(!profile)return;const doc=(profile.documents||[]).find(d=>String(d.id)===String(documentId));if(!doc)return;if(!confirm((window.MoshLanguage?window.MoshLanguage.uiPlain(window.MoshLanguage.uiTemplate(["حذف المستند «","» من ملف الموظف؟"],"Delete “[MOSH0]” from the employee record?",[(doc.name)])):(`حذف المستند «${doc.name}» من ملف الموظف؟`))))return;pushAppUndo();profile.documents=(profile.documents||[]).filter(d=>String(d.id)!==String(documentId));save();await removeAttachmentRecord(doc.key);hrStaffFormOpen=true;hrStaffEditingId=String(profile.id);renderStaffWorkflowConfig();}
async function openStaffDocument(key,name='',download=false){if(!download)return MoshPreview.open(key);try{const rec=await getAttachmentRecord(key);if(!rec||!rec.blob){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('الملف غير متاح.'))??(window.MoshLanguage.uiCaption('الملف غير متاح.',"The file's not available.")))):(window.MoshLanguage?.english('الملف غير متاح.') ?? 'الملف غير متاح.'))));return;}
const url=URL.createObjectURL(rec.blob);const a=document.createElement('a');a.href=url;a.download=name||rec.name||'document';
document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}catch(e){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('تعذر فتح المستند.'))??(window.MoshLanguage.uiCaption('تعذر فتح المستند.',"The document could not be opened.")))):(window.MoshLanguage?.english('تعذر فتح المستند.') ?? 'تعذر فتح المستند.'))));}
}
function staffDocumentsHtml(profile){if(!profile){return `<div class="hr-document-empty"><span data-mosh-language-label="Save the employee record first. You can then upload certificates, contracts, and other documents."><span data-mosh-arabic-source>احفظ ملف الموظف أولاً، وبعدها يمكنك رفع الشهادات والعقود وباقي المستندات.</span></span></div>`;}
const docs=Array.isArray(profile.documents)?profile.documents:[];return `<div class="hr-documents-section">
  <div class="hr-documents-head">
   <div>
    <b><span data-mosh-language-label="Employee documents"><span data-mosh-arabic-source>وثائق الموظف</span></span></b>
    <div class="muted"><span data-mosh-language-label="Certificates, résumé, ID or passport, contract, and other administrative documents."><span data-mosh-arabic-source>شهادات، CV، هوية أو جواز، عقد، وأي مستند إداري آخر.</span></span></div>
   </div>
   <span class="hr-doc-count">${docs.length} <span data-mosh-language-label="File"><span data-mosh-arabic-source>ملف</span></span></span>
  </div>

  <div class="hr-document-upload">
   <div>
    <label><span data-mosh-language-label="Document type"><span data-mosh-arabic-source>نوع المستند</span></span></label>
    <select id="staffDocumentCategory">${staffDocumentCategoryOptions()}</select>
   </div>
   <div>
    <label><span data-mosh-language-label="Expiration date (optional)"><span data-mosh-arabic-source>تاريخ انتهاء (اختياري)</span></span></label>
    <input id="staffDocumentExpiry" type="date">
   </div>
   <div class="hr-document-upload-button">
    <label><span data-mosh-language-label="Upload files"><span data-mosh-arabic-source>رفع ملف / ملفات</span></span></label>
    <button type="button" class="btn" onclick="document.getElementById('staffDocumentInput').click()"><span data-mosh-language-label="+ Add document"><span data-mosh-arabic-source>+ إضافة مستند</span></span></button>
    <input id="staffDocumentInput" type="file" multiple hidden onchange="addStaffDocuments('${profile.id}',this.files);this.value=''">
   </div>
  </div>

  ${docs.length?`<div class="hr-document-list">
   ${docs.slice().reverse().map(doc=>`<div class="hr-document-row">
    <div class="hr-document-icon">📄</div>
    <div class="hr-document-main">
     <b>${esc(doc.name||'مستند')}</b>
     <div class="muted">${esc(doc.category||'أخرى')} · ${formatAttachmentSize(doc.size||0)} · ${esc(doc.uploadedAt||'')}</div>
     ${doc.expiryDate?`<div class="hr-doc-expiry"><span data-mosh-language-label="Expires:"><span data-mosh-arabic-source>انتهاء:</span></span> ${esc(doc.expiryDate)}</div>`:''}
    </div>
    <div class="hr-document-actions">
     <button type="button" class="btn" onclick="openStaffDocument('${esc(doc.key)}','${esc(doc.name||'')}',false)"><span data-mosh-language-label="Open"><span data-mosh-arabic-source>فتح</span></span></button>
     <button type="button" class="btn" onclick="openStaffDocument('${esc(doc.key)}','${esc(doc.name||'')}',true)"><span data-mosh-language-label="Download"><span data-mosh-arabic-source>تحميل</span></span></button>
     <button type="button" class="btn hr-staff-delete" onclick="deleteStaffDocument('${profile.id}','${doc.id}')"><span data-mosh-language-label="Delete"><span data-mosh-arabic-source>حذف</span></span></button>
    </div>
   </div>`).join('')}
  </div>`:'<div class="hr-document-empty"><span data-mosh-language-label="This employee has no uploaded documents yet."><span data-mosh-arabic-source>لا يوجد مستندات مرفوعة لهذا الموظف بعد.</span></span></div>'}
 </div>`;}
function renderStaffWorkflowConfig(){const box=document.getElementById('staffWorkflowConfig');if(!box)return;syncAllStaffHierarchy();const all=(state.staffProfiles||[]).slice();const department=hrStaffFilters.department||'all';const status=hrStaffFilters.status||'active';const role=hrStaffFilters.role||'all';const filtered=all.filter(p=>{const manages=staffManagesAnyDepartment(p);const pStatus=staffEmploymentStatus(p);if(department!=='all'&&p.department!==department)return false;if(status!=='all'&&pStatus!==status)return false;if(role==='manager'&&!manages)return false;if(role==='employee'&&manages)return false;return true;});const result=filterAndPageAppList('hr_staff',filtered,p=>[p.employeeNo,p.name,p.jobTitle,p.department,p.phone,p.email,staffStatusLabel(p),getManagedDepartmentsForStaff(p).map(departmentDisplayName).join(' '),getStaffDirectManagerName(p),p.employmentType,...(p.documents||[]).map(d=>`${d.category||''} ${d.name||''}`)
].join(' '));const activeCount=all.filter(p=>staffEmploymentStatus(p)==='active').length;const inactiveCount=all.filter(p=>staffEmploymentStatus(p)==='inactive').length;const resignedCount=all.filter(p=>staffEmploymentStatus(p)==='resigned').length;const uniqueManagers=all.filter(p=>isStaffAssignable(p)&&staffManagesAnyDepartment(p)).length;const staffedDepartments=[...new Set(all.filter(isStaffAssignable).map(p=>p.department).filter(Boolean))];const unmanaged=staffedDepartments.filter(d=>!getDepartmentManager(d));const editing=getStaffProfileById(hrStaffEditingId);const newIdentity=nextStaffIdentity();const editingStatus=editing?staffEmploymentStatus(editing):'active';const form=hrStaffFormOpen?`
  <div class="panel hr-employee-form">
   <div class="toolbar" style="padding:0;margin-bottom:10px">
    <div>
     <h3 style="margin:0">${(window.MoshLanguage?window.MoshLanguage.uiHtml(((editing)?(window.MoshLanguage.uiCaption('تعديل ملف الموظف',"Edit employee record")):(window.MoshLanguage.uiCaption('إضافة موظف جديد',"Add a new employee")))):(editing?'تعديل ملف الموظف':'إضافة موظف جديد'))}</h3>
     <div class="muted" style="margin-top:4px">${editing?esc(editing.employeeNo||editing.id):esc(newIdentity.employeeNo)}</div>
    </div>
    <button type="button" class="btn" onclick="closeStaffEmployeeForm()"><span data-mosh-language-label="Close"><span data-mosh-arabic-source>إغلاق</span></span></button>
   </div>

   <div class="hr-form-section-title"><span data-mosh-language-label="Employee information"><span data-mosh-arabic-source>معلومات الموظف</span></span></div>
   <div class="field-grid">
    <div class="field"><label for="staffEmployeeNo"><span data-mosh-language-label="Employee No."><span data-mosh-arabic-source>رقم الموظف</span></span></label><input id="staffEmployeeNo" value="${esc(editing?.employeeNo||editing?.id||newIdentity.employeeNo)}" maxlength="100" ${editing?'readonly':`inputmode="numeric" data-suggested-employee-no="${esc(newIdentity.employeeNo)}"`}>${staffEmployeeNumberControl(editing)}</div>
    <div class="field"><label><span data-mosh-language-label="Employee name *"><span data-mosh-arabic-source>اسم الموظف *</span></span></label><input id="staffName" value="${esc(editing?.name||'')}" autocomplete="off" placeholder="الاسم الكامل" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;الاسم الكامل&quot;,&quot;Full Name&quot;]}"></div>
    <div class="field"><label><span data-mosh-language-label="Primary department *"><span data-mosh-arabic-source>القسم الأساسي *</span></span></label><select id="staffDepartment" onchange="refreshStaffManagerPreview()">${staffProfileDepartmentOptions(editing?.department)}</select></div>
    <div class="field"><label><span data-mosh-language-label="Job Title"><span data-mosh-arabic-source>المسمى الوظيفي</span></span></label><input id="staffJobTitle" value="${esc(editing?.jobTitle||'')}" placeholder="مثال: مصمم غرافيك" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;مثال: مصمم غرافيك&quot;,&quot;Example: Graphic Designer&quot;]}"></div>
    <div class="field"><label><span data-mosh-language-label="Employment Type"><span data-mosh-arabic-source>نوع التوظيف</span></span></label><select id="staffEmploymentType">${['دوام كامل','دوام جزئي','متعاون'].map(v=>`<option value="${v}" ${(editing?.employmentType||'دوام كامل')===v?'selected':''}>${v}</option>`).join('')}</select></div>
    <div class="field"><label><span data-mosh-language-label="First day"><span data-mosh-arabic-source>تاريخ المباشرة</span></span></label><input id="staffHireDate" type="date" value="${esc(editing?.hireDate||'')}"></div>
    <div class="field">
     <label><span data-mosh-language-label="Employee status *"><span data-mosh-arabic-source>حالة الموظف *</span></span></label>
     <select id="staffEmploymentStatus" onchange="toggleStaffStatusFields()">
      <option value="active" ${editingStatus==='active'?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Active&quot;]}">نشط</option>
      <option value="inactive" ${editingStatus==='inactive'?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Inactive&quot;]}">غير نشط</option>
      <option value="resigned" ${editingStatus==='resigned'?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Resigned&quot;]}">مستقيل</option>
     </select>
    </div>
   </div>

   <div id="staffResignationFields" class="field-grid hr-resignation-fields" style="display:${editingStatus==='resigned'?'grid':'none'}">
    <div class="field">
     <label><span data-mosh-language-label="Resignation date *"><span data-mosh-arabic-source>تاريخ الاستقالة *</span></span></label>
     <input id="staffResignationDate" type="date" value="${esc(editing?.resignationDate||'')}">
    </div>
    <div class="field">
     <label><span data-mosh-language-label="Resignation reason *"><span data-mosh-arabic-source>سبب الاستقالة *</span></span></label>
     <input id="staffResignationReason" value="${esc(editing?.resignationReason||'')}" placeholder="سبب الاستقالة" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;سبب الاستقالة&quot;,&quot;Reason for Resignation&quot;]}">
    </div>
   </div>

   <div class="hr-form-section-title" style="margin-top:12px"><span data-mosh-language-label="Administration and communication"><span data-mosh-arabic-source>الإدارة والتواصل</span></span></div>
   <div class="field-grid">
    <div class="field"><label><span data-mosh-language-label="Organization structure"><span data-mosh-arabic-source>الهيكل الإداري</span></span></label><div id="staffManagerPreview" class="hr-manager-preview"></div></div>
    <div class="field"><label><span data-mosh-language-label="Phone number"><span data-mosh-arabic-source>رقم الهاتف</span></span></label><input id="staffPhone" value="${esc(editing?.phone||'')}" placeholder="+963 ..."></div>
    <div class="field"><label><span data-mosh-language-label="Email"><span data-mosh-arabic-source>البريد الإلكتروني</span></span></label><input id="staffEmail" type="email" value="${esc(editing?.email||'')}" placeholder="name@company.com"></div>
   </div>

   <div class="hr-form-section-title" style="margin-top:12px"><span data-mosh-language-label="Biometric attendance — ZKTeco"><span data-mosh-arabic-source>الحضور بالبصمة — ZKTeco</span></span></div>
   <div class="field-grid">
    <div class="field"><label><span data-mosh-language-label="Biometric terminal enrollment number"><span data-mosh-arabic-source>رقم التسجيل في جهاز البصمة</span></span></label><input id="staffZktecoEnrollmentNumber" value="${esc(editing?(editing.zktecoEnrollmentNumber||''):newIdentity.employeeNo)}" ${!editing||editing.zktecoSameAsEmployeeNo?'readonly data-employee-enrollment':''} inputmode="numeric" autocomplete="off" placeholder="مثال: 82" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;مثال: 82&quot;,&quot;Example: 82&quot;]}"></div>
    <div class="field"><label><span data-mosh-language-label="Exempt from biometric attendance"><span data-mosh-arabic-source>استثناء من البصمة</span></span></label><select id="staffZktecoExempt"><option value="0" ${editing?.zktecoExempt?'':'selected'} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;No&quot;]}">لا</option><option value="1" ${editing?.zktecoExempt?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Yes&quot;]}">نعم</option></select></div>
   </div>
   <div class="hr-form-note"><span data-mosh-language-label="Use the enrollment number to link this employee to the terminal ID. MOSH does not store fingerprint images or templates."><span data-mosh-arabic-source>يُستخدم رقم التسجيل لربط هذا الموظف بمعرّف الجهاز. لا تُحفظ صور أو قوالب البصمة داخل MOSH.</span></span></div>

   <div class="field" style="grid-template-columns:1fr;margin-top:10px">
    <label><span data-mosh-language-label="HR notes"><span data-mosh-arabic-source>ملاحظات الموارد البشرية</span></span></label>
    <textarea id="staffNotes" rows="3" placeholder="ملاحظات داخلية اختيارية" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;ملاحظات داخلية اختيارية&quot;,&quot;Optional internal notes&quot;]}">${esc(editing?.notes||'')}</textarea>
   </div>

   ${staffDocumentsHtml(editing)}

   <div class="workflow-actions" style="margin-top:12px">
    <button type="button" class="btn primary" onclick="saveStaffProfile('${editing?.id||''}')">${(window.MoshLanguage?window.MoshLanguage.uiHtml(((editing)?(window.MoshLanguage.uiCaption('حفظ ملف الموظف',"Save employee record")):(window.MoshLanguage.uiCaption('إضافة الموظف',"Add employee")))):(editing?'حفظ ملف الموظف':'إضافة الموظف'))}</button>
    <button type="button" class="btn" onclick="closeStaffEmployeeForm()"><span data-mosh-language-label="Cancel"><span data-mosh-arabic-source>إلغاء</span></span></button>
   </div>

   <div class="hr-form-note">
    <span data-mosh-language-label="Inactive or resigned employees are omitted from assignment and manager selection. Their records, documents, and history are retained."><span data-mosh-arabic-source>الموظف غير النشط أو المستقيل لا يظهر في قوائم توزيع المهام أو تعيين مدراء الأقسام، لكن ملفه ووثائقه وسجله تبقى محفوظة.</span></span>
   </div>
  </div>`:'';box.innerHTML=`
  <div class="hr-staff-head">
   <div>
    <h2><span data-mosh-language-label="Employees"><span data-mosh-arabic-source>الموظفون</span></span></h2>
    <div class="muted"><span data-mosh-language-label="Employee records, employment status, documents, and organization structure."><span data-mosh-arabic-source>ملفات الموظفين، الحالات الوظيفية، الوثائق، والهيكل الإداري.</span></span></div>
   </div>
   <div style="display:flex;gap:8px;flex-wrap:wrap">${window.MoshZktecoAdmin?.canOpen() ? '<button type="button" class="btn" onclick="window.MoshZktecoAdmin?.open()">ZKTeco</button>' : ''}<button type="button" class="btn primary" onclick="openStaffEmployeeForm()"><span data-mosh-language-label="+ Add Employee"><span data-mosh-arabic-source>+ إضافة موظف</span></span></button></div>
  </div>

  ${hrStaffStatusTabsHtml(all)}

  <div class="hr-staff-summary">
   <div class="hr-staff-summary-card"><div class="label"><span data-mosh-language-label="Active"><span data-mosh-arabic-source>نشط</span></span></div><div class="value">${activeCount}</div></div>
   <div class="hr-staff-summary-card"><div class="label"><span data-mosh-language-label="Inactive"><span data-mosh-arabic-source>غير نشط</span></span></div><div class="value">${inactiveCount}</div></div>
   <div class="hr-staff-summary-card"><div class="label"><span data-mosh-language-label="Resigned"><span data-mosh-arabic-source>مستقيل</span></span></div><div class="value">${resignedCount}</div></div>
   <div class="hr-staff-summary-card"><div class="label"><span data-mosh-language-label="Active department managers"><span data-mosh-arabic-source>مدراء أقسام نشطون</span></span></div><div class="value">${uniqueManagers}</div></div>
  </div>

  ${unmanaged.length?`<div class="hr-unmanaged-note"><span data-mosh-language-label="Departments with active employees and no manager:"><span data-mosh-arabic-source>أقسام فيها موظفون نشطون بدون مدير:</span></span> ${unmanaged.map(departmentDisplayName).map(esc).join(' · ')}</div>`:''}

  ${hrDepartmentManagersHtml()}
  ${form}

  <div class="panel">
   <div class="hr-staff-filterbar">
    <div>
     <label><span data-mosh-language-label="Original department"><span data-mosh-arabic-source>القسم الأساسي</span></span></label>
     <select onchange="setHrStaffFilter('department',this.value)">
      <option value="all" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;All Departments&quot;]}">كل الأقسام</option>
      ${salesTaskDepartments.map(d=>`<option value="${d}" ${department===d?'selected':''}${window.MoshLanguage?.translatedAttributes("label",departmentDisplayName(d),null)??""}>${departmentDisplayName(d)}</option>`).join('')}
     </select>
    </div>
    <div>
     <label><span data-mosh-language-label="Administrative role"><span data-mosh-arabic-source>الدور الإداري</span></span></label>
     <select onchange="setHrStaffFilter('role',this.value)">
      <option value="all" ${role==='all'?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;All&quot;]}">الكل</option>
      <option value="manager" ${role==='manager'?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Manages Departments&quot;]}">يدير قسم / أقسام</option>
      <option value="employee" ${role==='employee'?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Manages No Departments&quot;]}">لا يدير أقساماً</option>
     </select>
    </div>
   </div>

   <div class="hr-staff-table-wrap">
    ${result.total?`<table class="list-table hr-staff-table">
     <thead>
      <tr>
       <th><span data-mosh-language-label="Employee No."><span data-mosh-arabic-source>رقم الموظف</span></span></th>
       <th><span data-mosh-language-label="Employee"><span data-mosh-arabic-source>الموظف</span></span></th>
       <th><span data-mosh-language-label="Original department"><span data-mosh-arabic-source>القسم الأساسي</span></span></th>
       <th><span data-mosh-language-label="Manages"><span data-mosh-arabic-source>يدير</span></span></th>
       <th><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة</span></span></th>
       <th><span data-mosh-language-label="Documents"><span data-mosh-arabic-source>الوثائق</span></span></th>
       <th><span data-mosh-language-label="Ongoing Tasks"><span data-mosh-arabic-source>المهام الجارية</span></span></th>
       <th><span data-mosh-language-label="Actions"><span data-mosh-arabic-source>إجراءات</span></span></th>
      </tr>
     </thead>
     <tbody>
      ${result.items.map(p=>{const stats=getStaffTaskStats(p);const managed=getManagedDepartmentsForStaff(p);const pStatus=staffEmploymentStatus(p);const docs=(p.documents||[]).length;return `<tr>
        <td>${esc(p.employeeNo||p.id||'-')}</td>
        <td>
         <div class="employee-name">${esc(p.name||'-')}${managed.length?`<span class="hr-manager-badge"><span data-mosh-language-label="Manager"><span data-mosh-arabic-source>مدير</span></span> ${managed.length>1?managed.length+' أقسام':'قسم'}</span>`:''}</div>
         <div class="employee-sub">${esc(p.jobTitle||'بدون مسمى وظيفي')}${p.phone?` · ${esc(p.phone)}`:''}</div>
        </td>
        <td>${esc(departmentDisplayName(p.department||''))}<div class="employee-sub">${esc(p.employmentType||'دوام كامل')}</div></td>
        <td>${managed.length?managed.map(d=>`<span class="hr-manager-badge">${esc(departmentDisplayName(d))}</span>`).join(' '):'<span class="muted">—</span>'}</td>
        <td>
         <span class="hr-status ${pStatus}">${esc(staffStatusLabel(p))}</span>
         ${pStatus==='resigned'&&p.resignationDate?`<div class="employee-sub">${esc(p.resignationDate)}</div>`:''}
        </td>
        <td><b>${docs}</b><div class="employee-sub"><span data-mosh-language-label="Document"><span data-mosh-arabic-source>مستند</span></span></div></td>
        <td><b>${stats.total}</b><div class="employee-sub"><span data-mosh-language-label="New"><span data-mosh-arabic-source>جديد</span></span> ${stats.new} <span data-mosh-language-label="Work"><span data-mosh-arabic-source>· عمل</span></span> ${stats.working} <span data-mosh-language-label="· Review"><span data-mosh-arabic-source>· مراجعة</span></span> ${stats.review}</div></td>
        <td>
         <div class="hr-staff-actions">
          <button type="button" class="btn" onclick="openStaffEmployeeForm('${p.id}')"><span data-mosh-language-label="Open Profile"><span data-mosh-arabic-source>فتح الملف</span></span></button>
          <button type="button" class="btn" onclick="previewEmployeeTasks('${p.id}')"><span data-mosh-language-label="Tasks"><span data-mosh-arabic-source>المهام</span></span></button>
          <button type="button" class="btn hr-staff-delete" onclick="deleteStaffProfile('${p.id}')"><span data-mosh-language-label="Delete"><span data-mosh-arabic-source>حذف</span></span></button>
         </div>
        </td>
       </tr>`;}).join('')}
     </tbody>
    </table>`:'<div class="empty"><span data-mosh-language-label="There are no employees in this list."><span data-mosh-arabic-source>لا يوجد موظفون ضمن هذه القائمة.</span></span></div>'}
   </div>

   ${appListPagerHtml('hr_staff',result,{placeholder:'بحث بالاسم، المسمى، رقم الموظف أو الوثائق...'})}
  </div>

  <div id="employeeTaskPreview"></div>`;if(hrStaffFormOpen){setTimeout(()=>{refreshStaffManagerPreview();toggleStaffStatusFields(false);},0);}
}
function saveStaffProfile(editId=''){const existing=getStaffProfileById(editId);const name=normalizeStaffName(document.getElementById('staffName')?.value);const department=document.getElementById('staffDepartment')?.value||'';const jobTitle=String(document.getElementById('staffJobTitle')?.value||'').trim();const employmentType=document.getElementById('staffEmploymentType')?.value||'دوام كامل';const hireDate=document.getElementById('staffHireDate')?.value||'';const employmentStatus=document.getElementById('staffEmploymentStatus')?.value||'active';const phone=String(document.getElementById('staffPhone')?.value||'').trim();const email=String(document.getElementById('staffEmail')?.value||'').trim();const notes=String(document.getElementById('staffNotes')?.value||'').trim();const zktecoEnrollmentNumber=String(document.getElementById('staffZktecoEnrollmentNumber')?.value||'').trim();const zktecoExempt=document.getElementById('staffZktecoExempt')?.value==='1';const resignationDate=document.getElementById('staffResignationDate')?.value||'';const resignationReason=String(document.getElementById('staffResignationReason')?.value||'').trim();if(!name){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('اسم الموظف إجباري.'))??(window.MoshLanguage.uiCaption('اسم الموظف إجباري.',"The employee's name is mandatory.")))):(window.MoshLanguage?.english('اسم الموظف إجباري.') ?? 'اسم الموظف إجباري.'))));document.getElementById('staffName')?.focus();return;}
if(!department&&employmentStatus!=='draft'){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('اختر القسم الأساسي.'))??(window.MoshLanguage.uiCaption('اختر القسم الأساسي.',"Choose the core section.")))):(window.MoshLanguage?.english('اختر القسم الأساسي.') ?? 'اختر القسم الأساسي.'))));return;}
if(!['draft','active','inactive','resigned'].includes(employmentStatus)){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('حالة الموظف غير صحيحة.'))??(window.MoshLanguage.uiCaption('حالة الموظف غير صحيحة.',"The staff member &apos; s situation is not correct.")))):(window.MoshLanguage?.english('حالة الموظف غير صحيحة.') ?? 'حالة الموظف غير صحيحة.'))));return;}
if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('البريد الإلكتروني غير صحيح.'))??(window.MoshLanguage.uiCaption('البريد الإلكتروني غير صحيح.',"The email address is invalid.")))):(window.MoshLanguage?.english('البريد الإلكتروني غير صحيح.') ?? 'البريد الإلكتروني غير صحيح.'))));document.getElementById('staffEmail')?.focus();return;}
if(employmentStatus==='resigned'){if(!resignationDate){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('حدد تاريخ الاستقالة.'))??(window.MoshLanguage.uiCaption('حدد تاريخ الاستقالة.',"Set the date of resignation.")))):(window.MoshLanguage?.english('حدد تاريخ الاستقالة.') ?? 'حدد تاريخ الاستقالة.'))));return;}
if(!resignationReason){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('اكتب سبب الاستقالة.'))??(window.MoshLanguage.uiCaption('اكتب سبب الاستقالة.',"Write the reason for the resignation.")))):(window.MoshLanguage?.english('اكتب سبب الاستقالة.') ?? 'اكتب سبب الاستقالة.'))));return;}
}
const duplicate=(state.staffProfiles||[]).find(p=>normalizeStaffName(p.name)===name&&String(p.id)!==String(editId)
);if(duplicate){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('يوجد موظف آخر بنفس الاسم.'))??(window.MoshLanguage.uiCaption('يوجد موظف آخر بنفس الاسم.',"There's another employee by the same name.")))):(window.MoshLanguage?.english('يوجد موظف آخر بنفس الاسم.') ?? 'يوجد موظف آخر بنفس الاسم.'))));return;}
const previousStatus=existing?staffEmploymentStatus(existing):'';const managedBefore=existing?getManagedDepartmentsForStaff(existing):[];const openTasks=existing?getStaffOpenTasks(existing):[];if(existing &&
previousStatus==='active' &&
employmentStatus!=='active' &&
(managedBefore.length||openTasks.length)
){let message=`تحويل ${existing.name} إلى «${employmentStatus==='resigned'?'مستقيل':'غير نشط'}»؟`;if(managedBefore.length){message+=`\n\nسيتم إلغاء إدارته للأقسام: ${managedBefore.map(departmentDisplayName).join('، ')}.`;}
if(openTasks.length){message+=`\n\nلديه ${openTasks.length} مهمة جارية. ستبقى محفوظة باسمه، لكنه لن يظهر في أي توزيع جديد.`;}
if(!confirm(message))return;}
const oldName=normalizeStaffName(existing?.name);const oldDepartment=existing?.department||'';pushAppUndo();let savedProfile=existing;if(existing){Object.assign(existing,{name,department,jobTitle,employmentType,hireDate,employmentStatus,active:employmentStatus==='active',phone,email,notes,zktecoEnrollmentNumber,zktecoExempt,resignationDate:employmentStatus==='resigned'?resignationDate:(existing.resignationDate||''),resignationReason:employmentStatus==='resigned'?resignationReason:(existing.resignationReason||''),updatedAt:activityTimestamp(),updatedBy:currentUserDisplayName()
});}else{const identity=nextStaffIdentity();const numberField=document.getElementById('staffEmployeeNo');const typed=numberField?.value.trim()||'';const employeeNo=typed===numberField?.dataset.suggestedEmployeeNo?'':(normalizeStaffNumber(typed)||typed);savedProfile={id:identity.id,employeeNo,name,department,jobTitle,employmentType,hireDate,employmentStatus,active:employmentStatus==='active',phone,email,notes,zktecoEnrollmentNumber:'',zktecoExempt,resignationDate:employmentStatus==='resigned'?resignationDate:'',resignationReason:employmentStatus==='resigned'?resignationReason:'',directManager:'',isManager:false,documents:[],statusHistory:[],resignationHistory:[],leaveRecords:[],attendanceRecords:[],delayRecords:[],disciplinaryRecords:[],rewardRecords:[],evaluationRecords:[],payrollRecords:[],createdAt:activityTimestamp(),createdBy:currentUserDisplayName()
};state.staffProfiles.push(savedProfile);}
const attendanceMode=document.getElementById('staffAttendanceMode')?.value;
if(attendanceMode){savedProfile.attendanceMode=attendanceMode;savedProfile.workdayHours=Number(document.getElementById('staffWorkdayHours').value)||null;}
savedProfile.statusHistory=Array.isArray(savedProfile.statusHistory)?savedProfile.statusHistory:[];savedProfile.resignationHistory=Array.isArray(savedProfile.resignationHistory)?savedProfile.resignationHistory:[];if(previousStatus!==employmentStatus){savedProfile.statusHistory.push({from:previousStatus||'new',to:employmentStatus,time:activityTimestamp(),by:currentUserDisplayName()
});}
if(employmentStatus==='resigned' &&
(previousStatus!=='resigned' ||
savedProfile.resignationHistory.length===0
)
){savedProfile.resignationHistory.push({date:resignationDate,reason:resignationReason,time:activityTimestamp(),by:currentUserDisplayName()
});}
if(oldName&&oldName!==name){(state.salesTasks||[]).forEach(t=>{if(normalizeStaffName(t.assignee)===oldName)t.assignee=name;if(normalizeStaffName(t.reviewManager)===oldName)t.reviewManager=name;});(state.staffProfiles||[]).forEach(p=>{if(normalizeStaffName(p.directManager)===oldName)p.directManager=name;});}
if(employmentStatus!=='active'){Object.entries(state.departmentManagers||{}).forEach(([dept,managerId])=>{if(String(managerId)===String(savedProfile.id)){delete state.departmentManagers[dept];}
});}
if(oldDepartment&&oldDepartment!==department){syncStaffHierarchyForDepartment(oldDepartment);}
syncStaffHierarchyForDepartment(department);getManagedDepartmentsForStaff(savedProfile).forEach(syncStaffHierarchyForDepartment);refreshLegacyManagerFlags();save();hrStaffFormOpen=true;hrStaffEditingId=String(savedProfile.id);resetAppListPage('hr_staff');renderStaffWorkflowConfig();return true;}
function deleteStaffProfile(id){if(window.MoshEmployees09)return window.MoshEmployees09.archive(id);window.MoshUI19?.toast('تعذر تحميل الأرشفة. حدّث الصفحة وأعد المحاولة.');return false;}
function previewEmployeeTasks(id){const p=getStaffProfileById(id);const box=document.getElementById('employeeTaskPreview');if(!p||!box)return;const tasks=(state.salesTasks||[]).filter(t=>normalizeStaffName(t.assignee)===normalizeStaffName(p.name)
);const newer=tasks.filter(t=>t.status==='in_progress'&&(t.employeeState||'new')==='new');const working=tasks.filter(t=>t.status==='in_progress'&&['received','working','paused'].includes(t.employeeState));const review=tasks.filter(t=>t.status==='in_progress'&&t.employeeState==='submitted');const finished=tasks.filter(t=>t.status!=='in_progress'||t.employeeState==='finished');const managed=getManagedDepartmentsForStaff(p);const list=arr=>arr.length
?arr.map(t=>`<div class="message" style="cursor:pointer" onclick="openAppWith('tasks',()=>openTaskDetailsFromAll(${MoshTaskUI.arg(t.id)}))">
    <b class="mt54-task-name">${esc(t.title)}</b>
    <div class="muted">${MoshTaskUI.clientHtml(t)} · ${esc(departmentDisplayName(t.department||''))}</div>
   </div>`).join('')
:'<div class="muted"><span data-mosh-language-label="None."><span data-mosh-arabic-source>لا يوجد.</span></span></div>';box.innerHTML=`
  <div class="panel" style="margin-top:12px">
   <div class="toolbar" style="padding:0;margin-bottom:8px">
    <div>
     <b>${esc(p.name)} — ${esc(p.employeeNo||p.id)}</b>
     <div class="muted">
      ${esc(staffStatusLabel(p))} · ${esc(p.jobTitle||'بدون مسمى وظيفي')} · ${esc(departmentDisplayName(p.department||''))}
      ${managed.length?` · يدير: ${managed.map(departmentDisplayName).map(esc).join('، ')}`:''}
     </div>
    </div>
    <button type="button" class="btn" onclick="document.getElementById('employeeTaskPreview').innerHTML=''"><span data-mosh-language-label="Close"><span data-mosh-arabic-source>إغلاق</span></span></button>
   </div>

   <div class="employee-buckets" style="grid-template-columns:repeat(4,minmax(0,1fr))">
    <div class="employee-bucket"><h4><span data-mosh-language-label="New ("><span data-mosh-arabic-source>جديدة (</span></span>${newer.length})</h4>${list(newer)}</div>
    <div class="employee-bucket"><h4><span data-mosh-language-label="In progress ("><span data-mosh-arabic-source>قيد العمل (</span></span>${working.length})</h4>${list(working)}</div>
    <div class="employee-bucket"><h4><span data-mosh-language-label="With manager ("><span data-mosh-arabic-source>عند المدير (</span></span>${review.length})</h4>${list(review)}</div>
    <div class="employee-bucket"><h4><span data-mosh-language-label="Completed ("><span data-mosh-arabic-source>منتهية (</span></span>${finished.length})</h4>${list(finished)}</div>
   </div>
  </div>`;}
const salesTaskDepartments=['تكنولوجيا المعلومات','التصميم','التصوير','المونتاج','التسويق','النشر','المشتريات','الترويج','اللوجستيات','المبيعات','الموارد البشرية','الإدارة','المحاسبة'];function departmentDisplayName(name){if(name==='MOSH MEDIA')return 'منصة موش';if(name==='اللوجستيات'||name==='قسم اللوجستيات')return 'قسم الخدمات الإدارية';return name ?(String(name).startsWith('قسم ')?String(name):'قسم '+String(name)):'-';}
const ATTACHMENTS_DB_NAME='mosh_erp_task_attachments_v1';const ATTACHMENTS_STORE='attachments';let standalonePendingAttachments=[];let standaloneMediaRecorder=null;let standaloneVoiceChunks=[];let standaloneVoiceStream=null;let standaloneVoiceTimerInterval=null;let standaloneVoiceStartedAt=0;let standaloneVoiceMode=null;let standaloneSaveBusy=false;let standaloneTaskSourceOrderId=null;function openAttachmentsDB(){throw new Error("المرفقات محفوظة على الخادم.");}
async function storeAttachmentRecord(record){return MoshApi.upload(record);}
async function getAttachmentRecord(key){return MoshApi.file(key);}
const TASK_INLINE_IMAGE_MIMES=new Set(['image/jpeg','image/png','image/webp','image/gif','image/bmp']);const TASK_INLINE_VIDEO_MIMES=new Set(['video/mp4','video/webm','video/quicktime']);function attachmentKind(type=''){const mime=String(type||'').toLowerCase().split(';')[0].trim();if(TASK_INLINE_IMAGE_MIMES.has(mime))return 'image';if(TASK_INLINE_VIDEO_MIMES.has(mime))return 'video';if(mime.startsWith('audio/'))return 'audio';return 'file';}
function attachmentIcon(type=''){const kind=attachmentKind(type);return kind==='image'?'📷':kind==='video'?'🎥':kind==='audio'?'🎙️':'📎';}
function formatAttachmentSize(bytes){const n=Number(bytes)||0;if(n<1024)return n+' B';if(n<1024*1024)return(n/1024).toFixed(1)+' KB';return(n/(1024*1024)).toFixed(1)+' MB';}
// R36: no application-level size cap for task attachments. Valid byte counts only.
const TASK_ATTACHMENT_MAX_BYTES=Number.MAX_SAFE_INTEGER;
const TASK_ATTACHMENT_EXTENSIONS=new Set(['jpg','jpeg','png','webp','gif','heic','heif','bmp','tif','tiff','mp4','mov','m4v','webm','avi','mkv','mpeg','mpg','3gp','mp3','wav','m4a','aac','ogg','flac','pdf','txt','csv','rtf','doc','docx','xls','xlsx','ppt','pptx','zip','rar','7z','psd','ai','eps','indd','dwg','dxf']);
function taskAttachmentExtension(name=''){const value=String(name||'').trim();const i=value.lastIndexOf('.');return i>=0?value.slice(i+1).toLowerCase():'';}
function validateTaskAttachmentFile(file){if(!file||!file.name)return 'الملف غير صالح.';if((Number(file.size)||0)<=0)return 'الملف فارغ.';if(!Number.isSafeInteger(Number(file.size))||Number(file.size)>TASK_ATTACHMENT_MAX_BYTES)return 'حجم الملف غير قابل للمعالجة بأمان.';const ext=taskAttachmentExtension(file.name);if(!TASK_ATTACHMENT_EXTENSIONS.has(ext))return 'نوع الملف غير مدعوم كمرفق.';return '';}
function addStandaloneAttachments(files){const arr=Array.from(files||[]);const rejected=[];let added=0;arr.forEach(file=>{const issue=validateTaskAttachmentFile(file);if(issue){rejected.push((file.name||'مرفق')+': '+issue);return;}const type=file.type||'application/octet-stream';const isAudio=type.startsWith('audio/');standalonePendingAttachments.push({tempId:'tmp_'+Date.now()+'_'+Math.random().toString(36).slice(2),name:isAudio ?('تسجيل صوتي - '+(file.name||'voice')):(file.name||'مرفق'),type,size:file.size||0,blob:file
});added++;});const input=document.getElementById('standaloneAttachmentInput');if(input)input.value='';if(added)setDirtyState(true);renderStandaloneAttachments();if(rejected.length)alert((window.MoshLanguage?window.MoshLanguage.uiPlain(window.MoshLanguage.uiTemplate(["تعذر إضافة بعض المرفقات:\n",""],"Could not add some attachments: [MOSH0]",[(rejected.join('\n'))])):('تعذر إضافة بعض المرفقات:\n'+rejected.join('\n'))));}
function removeStandaloneAttachment(tempId){standalonePendingAttachments=standalonePendingAttachments.filter(a=>a.tempId!==tempId);setDirtyState(true);renderStandaloneAttachments();}
function renderStandaloneAttachments(){const box=document.getElementById('standaloneAttachmentsList');if(!box)return;if(!standalonePendingAttachments.length){box.innerHTML='<div class="muted"><span data-mosh-language-label="No attachments."><span data-mosh-arabic-source>لا يوجد مرفقات.</span></span></div>';return;}
box.innerHTML=standalonePendingAttachments.map(a=>{const isAudio=(a.type||'').startsWith('audio/');const audioPreview=isAudio && a.blob
? `<audio controls preload="metadata" src="${URL.createObjectURL(a.blob)}" style="width:min(320px,100%);margin-top:7px"></audio>`
:'';return `<div class="task-attachment-item">
   <div class="file-info" style="align-items:flex-start">
    <span>${attachmentIcon(a.type)}</span>
    <div style="min-width:0">
     <div class="file-name">${esc(a.name)}</div>
     <div class="muted">${formatAttachmentSize(a.size)}</div>
     ${audioPreview}
    </div>
   </div>
   <button type="button" class="btn" onclick="removeStandaloneAttachment('${a.tempId}')"><span data-mosh-language-label="Delete"><span data-mosh-arabic-source>حذف</span></span></button>
  </div>`;}).join('');}
function formatVoiceTimer(ms){const total=Math.max(0,Math.floor(ms/1000));const mm=String(Math.floor(total/60)).padStart(2,'0');const ss=String(total%60).padStart(2,'0');return mm+':'+ss;}
function updateVoiceButtonUI(recording){const btn=document.getElementById('standaloneVoiceBtn');const svg=document.getElementById('standaloneVoiceSvg');const timer=document.getElementById('standaloneVoiceTimer');if(!btn)return;if(recording){btn.classList.add('voice-recording');(window.MoshLanguage?window.MoshLanguage.writeUiAttribute(btn,"title",window.MoshLanguage.uiCaption('إيقاف التسجيل',"Stop recording")):(btn.title='إيقاف التسجيل'));(window.MoshLanguage?window.MoshLanguage.writeUiAttribute(btn,'aria-label',window.MoshLanguage.uiCaption('إيقاف التسجيل',"Stop recording")):(btn.setAttribute('aria-label','إيقاف التسجيل')));if(svg){svg.innerHTML='<rect x="7" y="7" width="10" height="10" rx="2"></rect>';}
if(timer){timer.classList.add('show');timer.textContent='00:00';}
}else{btn.classList.remove('voice-recording');(window.MoshLanguage?window.MoshLanguage.writeUiAttribute(btn,"title",window.MoshLanguage.uiCaption('تسجيل صوت',"Record Audio")):(btn.title='تسجيل صوت'));(window.MoshLanguage?window.MoshLanguage.writeUiAttribute(btn,'aria-label',window.MoshLanguage.uiCaption('تسجيل صوت',"Record Audio")):(btn.setAttribute('aria-label','تسجيل صوت')));if(svg){svg.innerHTML='<rect x="9" y="3.5" width="6" height="11" rx="3"></rect><path d="M6.5 11.5a5.5 5.5 0 0 0 11 0"></path><path d="M12 17v3.5"></path><path d="M9 20.5h6"></path>';}
if(timer){timer.classList.remove('show');timer.textContent='00:00';}
}
}
function stopVoiceTimer(){if(standaloneVoiceTimerInterval){clearInterval(standaloneVoiceTimerInterval);standaloneVoiceTimerInterval=null;}
}
function stopStandaloneVoiceStream(){stopVoiceTimer();if(standaloneVoiceStream){standaloneVoiceStream.getTracks().forEach(track=>{try{track.stop();}catch(e){}
});standaloneVoiceStream=null;}
updateVoiceButtonUI(false);}
function getVoiceMimeType(){const candidates=['audio/webm;codecs=opus','audio/webm','audio/mp4','audio/ogg;codecs=opus'
];if(typeof MediaRecorder==='undefined')return '';if(typeof MediaRecorder.isTypeSupported!=='function')return '';return candidates.find(t=>MediaRecorder.isTypeSupported(t))||'';}
function showMicRequirement(){const isFile=location.protocol==='file:';if(isFile){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('حتى يشتغل تسجيل المايكروفون مباشرة، افتح MOSH ERP من ملف START_MOSH.command المرفق، وليس بفتح ملف HTML مباشرة.'))??(window.MoshLanguage.uiCaption('حتى يشتغل تسجيل المايكروفون مباشرة، افتح MOSH ERP من ملف START_MOSH.command المرفق، وليس بفتح ملف HTML مباشرة.',"Until microphone registration works directly, open MOSH ERP from START_MOSH.command facility, not directly opening HTML file.")))):(window.MoshLanguage?.english('حتى يشتغل تسجيل المايكروفون مباشرة، افتح MOSH ERP من ملف START_MOSH.command المرفق، وليس بفتح ملف HTML مباشرة.') ?? 'حتى يشتغل تسجيل المايكروفون مباشرة، افتح MOSH ERP من ملف START_MOSH.command المرفق، وليس بفتح ملف HTML مباشرة.'))));}else{alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('المتصفح لم يسمح بالوصول للمايكروفون. فعّل صلاحية Microphone لهذا الموقع ثم جرّب مرة ثانية.'))??(window.MoshLanguage.uiCaption('المتصفح لم يسمح بالوصول للمايكروفون. فعّل صلاحية Microphone لهذا الموقع ثم جرّب مرة ثانية.',"The browser didn't allow access to the microphone.")))):(window.MoshLanguage?.english('المتصفح لم يسمح بالوصول للمايكروفون. فعّل صلاحية Microphone لهذا الموقع ثم جرّب مرة ثانية.') ?? 'المتصفح لم يسمح بالوصول للمايكروفون. فعّل صلاحية Microphone لهذا الموقع ثم جرّب مرة ثانية.'))));}
}
function addRecordedVoiceBlob(blob,mimeType){if(!blob || !blob.size){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('التسجيل طلع فارغ. جرّب مرة ثانية.'))??(window.MoshLanguage.uiCaption('التسجيل طلع فارغ. جرّب مرة ثانية.',"The recording is empty.")))):(window.MoshLanguage?.english('التسجيل طلع فارغ. جرّب مرة ثانية.') ?? 'التسجيل طلع فارغ. جرّب مرة ثانية.'))));return;}
const ext=mimeType.includes('mp4')?'m4a':mimeType.includes('ogg')?'ogg':'webm';standalonePendingAttachments.push({tempId:'voice_'+Date.now()+'_'+Math.random().toString(36).slice(2),name:'تسجيل صوتي '+new Date().toLocaleTimeString('ar',{hour:'2-digit',minute:'2-digit'})+'.'+ext,type:mimeType || 'audio/webm',size:blob.size,blob
});setDirtyState(true);renderStandaloneAttachments();}
async function toggleStandaloneVoiceRecording(){if(standaloneVoiceMode==='recording' && standaloneMediaRecorder){try{if(standaloneMediaRecorder.state==='recording'){standaloneMediaRecorder.stop();}
}catch(e){standaloneVoiceMode=null;standaloneMediaRecorder=null;standaloneVoiceChunks=[];stopStandaloneVoiceStream();}
return;}
if(!window.isSecureContext || !navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia!=='function'){showMicRequirement();return;}
if(typeof MediaRecorder==='undefined'){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('المتصفح الحالي لا يدعم التسجيل الصوتي المباشر. افتح النظام على أحدث Chrome أو Safari.'))??(window.MoshLanguage.uiCaption('المتصفح الحالي لا يدعم التسجيل الصوتي المباشر. افتح النظام على أحدث Chrome أو Safari.',"The current brow does not support direct audio recording.")))):(window.MoshLanguage?.english('المتصفح الحالي لا يدعم التسجيل الصوتي المباشر. افتح النظام على أحدث Chrome أو Safari.') ?? 'المتصفح الحالي لا يدعم التسجيل الصوتي المباشر. افتح النظام على أحدث Chrome أو Safari.'))));return;}
try{standaloneVoiceStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true
},video:false
});standaloneVoiceChunks=[];const mimeType=getVoiceMimeType();const options=mimeType?{mimeType}:{};const recorder=new MediaRecorder(standaloneVoiceStream,options);standaloneMediaRecorder=recorder;standaloneVoiceMode='recording';recorder.ondataavailable=e=>{if(e.data && e.data.size>0){standaloneVoiceChunks.push(e.data);}
};recorder.onerror=()=>{standaloneVoiceMode=null;standaloneMediaRecorder=null;standaloneVoiceChunks=[];stopStandaloneVoiceStream();alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('صار خطأ أثناء تسجيل الصوت. تأكد من صلاحية المايكروفون وجرّب مرة ثانية.'))??(window.MoshLanguage.uiCaption('صار خطأ أثناء تسجيل الصوت. تأكد من صلاحية المايكروفون وجرّب مرة ثانية.',"Make sure the microphone's up and try it again.")))):(window.MoshLanguage?.english('صار خطأ أثناء تسجيل الصوت. تأكد من صلاحية المايكروفون وجرّب مرة ثانية.') ?? 'صار خطأ أثناء تسجيل الصوت. تأكد من صلاحية المايكروفون وجرّب مرة ثانية.'))));};recorder.onstop=()=>{const finalMime=recorder.mimeType || mimeType || 'audio/webm';const blob=new Blob(standaloneVoiceChunks,{type:finalMime});standaloneVoiceMode=null;standaloneMediaRecorder=null;standaloneVoiceChunks=[];stopStandaloneVoiceStream();addRecordedVoiceBlob(blob,finalMime);};recorder.start(250);standaloneVoiceStartedAt=Date.now();updateVoiceButtonUI(true);standaloneVoiceTimerInterval=setInterval(()=>{const timer=document.getElementById('standaloneVoiceTimer');if(timer){timer.textContent=formatVoiceTimer(Date.now()-standaloneVoiceStartedAt);}
},250);}catch(err){standaloneVoiceMode=null;standaloneMediaRecorder=null;standaloneVoiceChunks=[];stopStandaloneVoiceStream();if(err &&(err.name==='NotAllowedError' || err.name==='PermissionDeniedError')){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('اضغط سماح للمايكروفون. إذا كنت رفضت الصلاحية سابقاً، فعّل Microphone من إعدادات الموقع ثم جرّب مرة ثانية.'))??(window.MoshLanguage.uiCaption('اضغط سماح للمايكروفون. إذا كنت رفضت الصلاحية سابقاً، فعّل Microphone من إعدادات الموقع ثم جرّب مرة ثانية.',"If you refuse prior authority, activate microphones from site preparation and try again.")))):(window.MoshLanguage?.english('اضغط سماح للمايكروفون. إذا كنت رفضت الصلاحية سابقاً، فعّل Microphone من إعدادات الموقع ثم جرّب مرة ثانية.') ?? 'اضغط سماح للمايكروفون. إذا كنت رفضت الصلاحية سابقاً، فعّل Microphone من إعدادات الموقع ثم جرّب مرة ثانية.'))));}else if(err && err.name==='NotFoundError'){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('ما لقيت مايكروفون على الجهاز.'))??(window.MoshLanguage.uiCaption('ما لقيت مايكروفون على الجهاز.',"I haven't met a microphone on the device.")))):(window.MoshLanguage?.english('ما لقيت مايكروفون على الجهاز.') ?? 'ما لقيت مايكروفون على الجهاز.'))));}else if(err && err.name==='NotReadableError'){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('المايكروفون مستخدم من برنامج آخر. سكّر البرنامج الذي يستخدمه وجرّب مرة ثانية.'))??(window.MoshLanguage.uiCaption('المايكروفون مستخدم من برنامج آخر. سكّر البرنامج الذي يستخدمه وجرّب مرة ثانية.',"The microphone is used from another program.")))):(window.MoshLanguage?.english('المايكروفون مستخدم من برنامج آخر. سكّر البرنامج الذي يستخدمه وجرّب مرة ثانية.') ?? 'المايكروفون مستخدم من برنامج آخر. سكّر البرنامج الذي يستخدمه وجرّب مرة ثانية.'))));}else{showMicRequirement();}
}
}
async function persistStandaloneAttachments(taskId){const metadata=[];const pending=standalonePendingAttachments.slice();for(let i=0;i<pending.length;i++){const a=pending[i];const key='task_'+taskId+'_'+Date.now()+'_'+i+'_'+Math.random().toString(36).slice(2);await storeAttachmentRecord({key,taskId:String(taskId),name:a.name,type:a.type,size:a.size,blob:a.blob,createdAt:new Date().toISOString()
});metadata.push({key,name:a.name,type:a.type,size:a.size});}
return metadata;}
function taskAttachmentsSection(task,prefix){const list=Array.isArray(task.attachments)?task.attachments:[];if(!list.length)return '';return `
  <div class="task-attachments-box">
   <div class="task-attachments-title"><span data-mosh-language-label="Task Attachments"><span data-mosh-arabic-source>مرفقات المهمة</span></span></div>
   <div id="${prefix}_${task.id}" class="task-attachment-preview">
    <div class="muted"><span data-mosh-language-label="Loading attachments…"><span data-mosh-arabic-source>جارٍ تحميل المرفقات...</span></span></div>
   </div>
  </div>`;}
async function hydrateTaskAttachments(taskId,containerId){const task=(state.salesTasks||[]).find(t=>String(t.id)===String(taskId));const box=document.getElementById(containerId);if(!task || !box)return;const list=Array.isArray(task.attachments)?task.attachments:[];if(!list.length){box.innerHTML='<div class="muted"><span data-mosh-language-label="No attachments."><span data-mosh-arabic-source>لا يوجد مرفقات.</span></span></div>';return;}
box.dataset.mpGroup='';box.innerHTML=list.map(f=>MoshPreview.actions(f)).join('');}
function taskIdentity(id) {
  const taskNo = 'TASK/' + String(id).padStart(5, '0');
  return {id, number:taskNo, taskNo};
}
function refreshTaskViewAfterCreate(task){if(task?.department==='المهمات'){return canOpenGeneralTaskList()&&goApp('tasks');}
const active=document.querySelector('.view.active');if(!active)return;if(active.id==='tasksApp'){if(canOpenGeneralTaskList())renderAllTasks();return;}
const productive=Object.entries(PRODUCTIVE_DEPARTMENTS)
.find(([,cfg])=>cfg.appId===active.id);if(productive && task.department===productive[1].department){refreshProductiveView(productive[0]);return;}
const departmentViews={adminApp:['الإدارة','adminAppTasks'],hrApp:['الموارد البشرية','hrAppTasks'],accountingApp:['المحاسبة','accountingDepartmentTasks'],purchasesApp:['المشتريات','purchasesAppTasks'],logisticsApp:['اللوجستيات','logisticsAppTasks']
};const info=departmentViews[active.id];if(info && task.department===info[0]){renderDepartmentTasks(info[0],info[1]);}
}
const taskCreateDropPanels = new WeakSet();
function bindTaskCreateDrop(panel,modal){
 const drop=window.MoshChatFileDrop;
 if(!drop || taskCreateDropPanels.has(panel))return;
 const input=modal.querySelector('#standaloneAttachmentInput');
 const picker=modal.querySelector('button[onclick*="standaloneAttachmentInput"]');
 if(!input || !picker)return;
 drop.bind(panel, files=>{
  const before=standalonePendingAttachments.length;
  addStandaloneAttachments(files);
  if(panel.dataset.createPanel==='chat' && standalonePendingAttachments.length>before)selectTaskCreatePanel('files');
 },()=>modal.classList.contains('show') && !panel.hidden && !standaloneSaveBusy &&
   !input.disabled && !picker.disabled && !picker.hidden && !picker.classList.contains('mosh-auth-hidden'));
 taskCreateDropPanels.add(panel);
}
function selectTaskCreatePanel(name){
 const modal=document.getElementById('standaloneTaskModal');
 for(const panel of modal.querySelectorAll('[data-create-panel]')){
  panel.hidden=panel.dataset.createPanel!==name;
  if(!panel.hidden && (name==='chat' || name==='files'))bindTaskCreateDrop(panel,modal);
 }
 for(const button of modal.querySelectorAll('[data-create-tab]'))button.setAttribute('aria-pressed',String(button.dataset.createTab===name));
}
const taskCreationDefaultOptions = new WeakMap();
function canChooseTaskAssignees(){
 return !Array.isArray(window.MoshApi?.user?.taskCreationDepartments);
}
function taskCreationDepartmentAllowed(department){
 const allowed=window.MoshApi?.user?.taskCreationDepartments;
 return !Array.isArray(allowed)||allowed.includes(department);
}
function allowedTaskCreationDepartments(departments){
 const allowed=window.MoshApi?.user?.taskCreationDepartments;
 return Array.isArray(allowed)?allowed.filter(department=>departments.includes(department)):departments;
}
function setTaskCreationDepartmentChoices(id,preferred){
 const field=document.getElementById(id);
 if(!field)return;
 if(!taskCreationDefaultOptions.has(field)){
  const defaults=id==='standaloneTaskDepartment'
   ?['المهمات',...staffProfileDepartments()].map(department=>{
    const label=staffProfileDepartmentDisplayName(department);
    const option=new Option(label,department);
    const english=window.MoshLanguage?.translation(label);
    return english?window.MoshLanguage.markUiOption(option,english):option;
   })
   :Array.from(field.options,option=>option.cloneNode(true));
  taskCreationDefaultOptions.set(field,defaults);
 }
 const defaults=taskCreationDefaultOptions.get(field);
 const values=allowedTaskCreationDepartments(defaults.map(option=>option.value));
 const current=Array.from(field.options,option=>option.value);
 if(values.length!==current.length||values.some((value,index)=>value!==current[index])){
  field.replaceChildren(...values.map(value=>defaults.find(option=>option.value===value).cloneNode(true)));
 }
 field.value=values.includes(preferred)?preferred:values[0]??'';
}
function validateTaskCreationDepartment(field){
 if(taskCreationDepartmentAllowed(field.value))return true;
 window.MoshValidation09?.report([[field,'اختر أحد الأقسام المسموح بإرسال المهام إليها.']]);
 return false;
}
function finishStandaloneTaskCreation(task, sourceOrderId, packageDraft) {
 window.MoshCustomerPackageTasks?.clear();
 setDirtyState(false);
 standalonePendingAttachments = [];
 stopStandaloneVoiceStream();
 standaloneTaskSourceOrderId = null;
 const customer = document.getElementById('standaloneTaskCustomer');
 if (customer) { customer.disabled = false; customer.title = ''; }
 const title = document.getElementById('standaloneTaskModalTitle');
 if (title) {
  if (window.MoshLanguage) window.MoshLanguage.setText(title, 'إنشاء مهمة جديدة');
  else title.textContent = 'إنشاء مهمة جديدة';
 }
 closeModal('standaloneTaskModal');
 window.MoshUI19?.toast('تم إرسال المهمة','Task sent');
 if (packageDraft) window.MoshCustomerPackages?.taskSaved(packageDraft.customerPackageId);
 else if (sourceOrderId !== null) { workingQuote = null; openQuote(sourceOrderId, false); }
 else if (task?.outcome !== 'task_created') refreshTaskViewAfterCreate(task);
}

document.addEventListener('mosh:permissions-applied',()=>{
 const field=document.getElementById('taskDepartment');
 if(field)setTaskCreationDepartmentChoices(field.id,field.value);
 const assignee=document.getElementById('taskAssignee');
 if(assignee){
  const chooseAssignees=canChooseTaskAssignees();
  assignee.closest('.field').hidden=!chooseAssignees;
  assignee.disabled=!chooseAssignees;
  if(!chooseAssignees)assignee.value='';
 }
});

function openStandaloneTaskModal(sourceOrderId=null,{fromPackage=false}={}){
if(standaloneSaveBusy)return false;
if(sourceOrderId===null&&!fromPackage&&!window.MoshAuth37?.can?.('createTasks'))return false;
window.MoshCustomerPackageTasks?.clear();selectTaskCreatePanel('details');document.getElementById('standaloneOpeningComment').value='';setDirtyState(false);standaloneTaskSourceOrderId=sourceOrderId!==null?sourceOrderId:null;standalonePendingAttachments=[];standaloneVoiceChunks=[];stopVoiceTimer();if(standaloneMediaRecorder && standaloneMediaRecorder.state==='recording'){standaloneMediaRecorder.onstop=null;try{standaloneMediaRecorder.stop();}catch(e){}
}
standaloneMediaRecorder=null;standaloneVoiceMode=null;standaloneVoiceChunks=[];stopStandaloneVoiceStream();const sourceOrder=standaloneTaskSourceOrderId!==null
?(state.quotations||[]).find(q=>String(q.id)===String(standaloneTaskSourceOrderId)&& q.status==='order')
:null;const titleEl=document.getElementById('standaloneTaskModalTitle');const createBtn=document.getElementById('standaloneTaskCreateBtn');const customerEl=document.getElementById('standaloneTaskCustomer');if(titleEl){const source=sourceOrder?'إنشاء مهمة مبيعات':'إنشاء مهمة جديدة';if(window.MoshLanguage)window.MoshLanguage.setText(titleEl,source,sourceOrder?'Create Sales Task':'Create Task');else (window.MoshLanguage?window.MoshLanguage.writeUiText(titleEl,window.MoshLanguage.uiCaption(source),"textContent"):(titleEl.textContent=source));}if(createBtn)window.MoshLanguage ? window.MoshLanguage.setText(createBtn,'إنشاء المهمة') : (createBtn.textContent='إنشاء المهمة');document.getElementById('standaloneTaskTitle').value='';const creatorEl=document.getElementById('standaloneTaskCreator');if(creatorEl)creatorEl.value=currentUserDisplayName();
renderStandaloneCustomerChoices(customerEl, sourceOrder);
window.MoshTaskPricing?.syncCreation(true);
window.MoshCustomerPackages?.refreshMode();
const socialChoice=document.getElementById('standaloneSocialTask');if(socialChoice)socialChoice.checked=false;
(window.MoshLanguage?window.MoshLanguage.writeUiAttribute(customerEl,"title",((sourceOrder)?(window.MoshLanguage.uiCaption('العميل مرتبط بأمر المبيعات الحالي',"The customer is linked to the current sales order")):(''))):(customerEl.title=sourceOrder?'العميل مرتبط بأمر المبيعات الحالي':''));setTaskCreationDepartmentChoices('standaloneTaskDepartment','المهمات');document.getElementById('standaloneTaskAssignmentMode').value='direct';document.getElementById('standaloneTaskAssignee').value='';refreshStandaloneAssignmentUI();document.getElementById('standaloneTaskDueDate').value='';document.getElementById('standaloneTaskDescription').value='';document.getElementById('standaloneTaskNotes').value='';renderStandaloneAttachments();const micNote=document.getElementById('micLocalNote');if(micNote)micNote.style.display=(location.protocol==='file:'?'block':'none');document.getElementById('standaloneTaskModal').classList.add('show');refreshSaveButtons();}
function cancelStandaloneTask(){if(standaloneSaveBusy)return;window.MoshCustomerPackageTasks?.clear();setDirtyState(false);if(standaloneMediaRecorder && standaloneMediaRecorder.state==='recording'){standaloneMediaRecorder.onstop=null;try{standaloneMediaRecorder.stop();}catch(e){}
}
standaloneMediaRecorder=null;standaloneVoiceChunks=[];standaloneVoiceMode=null;stopVoiceTimer();stopStandaloneVoiceStream();standalonePendingAttachments=[];standaloneTaskSourceOrderId=null;const customerEl=document.getElementById('standaloneTaskCustomer');if(customerEl){customerEl.disabled=false;customerEl.title='';}
const titleEl=document.getElementById('standaloneTaskModalTitle');if(titleEl)window.MoshLanguage ? window.MoshLanguage.setText(titleEl,'إنشاء مهمة جديدة') : (titleEl.textContent='إنشاء مهمة جديدة');closeModal('standaloneTaskModal');}
async function saveStandaloneTask(){
if(standaloneSaveBusy)return;
if(window.MoshDeadline34&&!window.MoshDeadline34.ready('standaloneTaskDueDate'))return;if(!Array.isArray(state.salesTasks))state.salesTasks=[];if(standaloneVoiceMode==='recording'){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('أوقف تسجيل الفويس أولاً، وبعدها أنشئ المهمة.'))??(window.MoshLanguage.uiCaption('أوقف تسجيل الفويس أولاً، وبعدها أنشئ المهمة.',"He stopped recording the Voice first, and then he set up the job.")))):(window.MoshLanguage?.english('أوقف تسجيل الفويس أولاً، وبعدها أنشئ المهمة.') ?? 'أوقف تسجيل الفويس أولاً، وبعدها أنشئ المهمة.'))));return;}
const titleEl=document.getElementById('standaloneTaskTitle');const title=titleEl ? titleEl.value.trim():'';if(!title){window.MoshValidation09?.report([[titleEl,'اكتب اسم المهمة أولاً.']]);return;}
const customerInput=document.getElementById('standaloneTaskCustomer');const sourceOrder=standaloneTaskSourceOrderId!==null
?(state.quotations||[]).find(q=>String(q.id)===String(standaloneTaskSourceOrderId)&& q.status==='order')
:null;if(standaloneTaskSourceOrderId!==null && !sourceOrder){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('تعذر العثور على أمر المبيعات المرتبط بهذه المهمة.'))??(window.MoshLanguage.uiCaption('تعذر العثور على أمر المبيعات المرتبط بهذه المهمة.',"No sales order linked to this task could be found.")))):(window.MoshLanguage?.english('تعذر العثور على أمر المبيعات المرتبط بهذه المهمة.') ?? 'تعذر العثور على أمر المبيعات المرتبط بهذه المهمة.'))));return;}
if(sourceOrder && getSalesTaskForOrder(sourceOrder.id)){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('يوجد بالفعل مهمة مبيعات مرتبطة بأمر المبيعات هذا.'))??(window.MoshLanguage.uiCaption('يوجد بالفعل مهمة مبيعات مرتبطة بأمر المبيعات هذا.',"There's already a sales assignment linked to this sales order.")))):(window.MoshLanguage?.english('يوجد بالفعل مهمة مبيعات مرتبطة بأمر المبيعات هذا.') ?? 'يوجد بالفعل مهمة مبيعات مرتبطة بأمر المبيعات هذا.'))));return;}
const packageDraft=window.MoshCustomerPackageTasks?.draft;
if(packageDraft && (sourceOrder || !window.MoshCustomerPackageTasks.isCurrent(packageDraft))){
  MoshApi.showError(new Error('تغيّرت صلاحية إنشاء مهام الباقة. أعد فتح الباقة.'));
  return;
}
const selectedCustomer=packageDraft?.customer ?? validateTaskCustomerInput(customerInput,sourceOrder);
if(!selectedCustomer)return;
const proposedPrice=!sourceOrder&&!packageDraft?window.MoshTaskPricing?.proposal():null;
if(proposedPrice===false)return;
const departmentField=document.getElementById('standaloneTaskDepartment');
if(!validateTaskCreationDepartment(departmentField))return;
const socialIntake=departmentField.value==='التسويق'&&(!!packageDraft||document.getElementById('standaloneSocialTask')?.checked===true);
const chooseAssignees=!socialIntake&&canChooseTaskAssignees();
const selectedMode=socialIntake?'manager':document.getElementById('standaloneTaskAssignmentMode')?.value||'direct';
if(!chooseAssignees&&selectedMode==='team'){MoshApi.showError(new Error('اختيار منفّذي المهمة متاح لمدير القسم.'));return;}
standaloneSaveBusy=true;
const department=departmentField.value;
const isCentralTasksDepartment=department==='المهمات';
const assigneeField=document.getElementById('standaloneTaskAssignee');
const directAssignee=chooseAssignees&&selectedMode==='direct'?normalizeStaffName(assigneeField?.value):'';
const assignmentMode=selectedMode==='direct'&&!directAssignee?'manager':selectedMode;
const sharedMode=['team','departments'].includes(assignmentMode);const selected=window.MoshSharedDistribution32?.creationSelection()||[];if(sharedMode&&selected.length<2){standaloneSaveBusy=false;alert((window.MoshLanguage?window.MoshLanguage.uiPlain(((assignmentMode==='team')?(((window.MoshLanguage?.english('اختر موظفين على الأقل.'))??(window.MoshLanguage.uiCaption('اختر موظفين على الأقل.',"Choose at least employees.")))):(((window.MoshLanguage?.english('اختر قسمين على الأقل.'))??(window.MoshLanguage.uiCaption('اختر قسمين على الأقل.',"Choose at least two departments.")))))):(assignmentMode==='team'?(window.MoshLanguage?.english('اختر موظفين على الأقل.') ?? 'اختر موظفين على الأقل.'):(window.MoshLanguage?.english('اختر قسمين على الأقل.') ?? 'اختر قسمين على الأقل.'))));return;}
const directProfile=assignmentMode==='direct'?r37AssignableProfile(directAssignee,department,assigneeField):null;if(assignmentMode==='direct'&&!directProfile){standaloneSaveBusy=false;return}
const createOwner = String(MoshApi.user?.id || '');
function assertCurrentDraft(){
  if(String(MoshApi.user?.id||'')!==createOwner || (packageDraft && !window.MoshCustomerPackageTasks.isCurrent(packageDraft))){
    throw new Error('تغير حساب الدخول أو الصلاحيات. أعد فتح نموذج المهمة.');
  }
}
let id;
try {id = await MoshApi.reserveTaskIds();assertCurrentDraft();}
catch(error) {standaloneSaveBusy=false;MoshApi.showError(error);return;}
const {taskNo} = taskIdentity(id);
let attachmentMetadata=[];try{attachmentMetadata=await persistStandaloneAttachments(id);}catch(err){standaloneSaveBusy=false;alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('تعذر حفظ المرفقات. جرّب مرة ثانية.'))??(window.MoshLanguage.uiCaption('تعذر حفظ المرفقات. جرّب مرة ثانية.',"Try again.")))):(window.MoshLanguage?.english('تعذر حفظ المرفقات. جرّب مرة ثانية.') ?? 'تعذر حفظ المرفقات. جرّب مرة ثانية.'))));return;}
const newTask={id,number:taskNo,taskNo,salesOrderId:sourceOrder?sourceOrder.id:null,salesOrderNo:sourceOrder?(sourceOrder.number||''):'',origin:sourceOrder?'عرض سعر موافق':'مهمة مباشرة',createdBy:currentUserDisplayName(),customer:selectedCustomer.name,customerId:selectedCustomer.id,title,description:document.getElementById('standaloneTaskDescription').value,department,assignee:assignmentMode==='direct'?directAssignee:'',assigneeId:assignmentMode==='direct'?String(directProfile.id):'',assignmentMode,employeeState:'new',reviewManager:assignmentMode==='direct'&&department!=='الإدارة'?getDirectManagerName(directAssignee,department):'',returnedForRevision:false,dueDate:document.getElementById('standaloneTaskDueDate').value,dueRule:window.MoshDeadline34?.ruleFor('standaloneTaskDueDate')||null,notes:document.getElementById('standaloneTaskNotes').value,attachments:attachmentMetadata,status:'in_progress',createdAt:activityTimestamp(),history:[{text:isCentralTasksDepartment
?(sourceOrder?'تم إنشاء مهمة المبيعات وربطها بأمر المبيعات '+(sourceOrder.number||''):'تم إنشاء مهمة جديدة')+' وإضافتها إلى قسم المهمات.'
:(sourceOrder?'تم إنشاء مهمة المبيعات وربطها بأمر المبيعات '+(sourceOrder.number||''):'تم إنشاء مهمة جديدة')+' وتحويلها إلى قسم '+department+(assignmentMode==='direct'?` وتعيينها مباشرة إلى ${directAssignee}`:' لتوزيعها من مدير القسم'),time:activityTimestamp(),by:currentUserDisplayName()
}]
};
// Persist this task through its dedicated resource endpoint. Using the legacy global save()
// here can make unrelated invalid records (for example finance data) block task creation.
let savedTask;
try{
  assertCurrentDraft();
  pushAppUndo();
  const payload={...newTask};
  if(proposedPrice)payload.pricing=proposedPrice;
  if(socialIntake)payload.socialMediaTask=true;
  if(packageDraft){
    payload.customerPackageId=packageDraft.customerPackageId;
    payload.packageItemType=packageDraft.packageItemType;
  }
  const openingComment=document.getElementById('standaloneOpeningComment')?.value.trim();
  if(openingComment)payload.workChat=[{id:crypto.randomUUID(),type:'text',text:openingComment,by:currentUserDisplayName(),time:activityTimestamp()}];
  delete payload.createdAt; delete payload.createdBy; delete payload.history;
  if(sharedMode){
    savedTask=await MoshSharedDistribution32.createDistributed(payload,assignmentMode,selected,createOwner,null,MoshSharedDistribution32.creationTeams());
  } else {
    savedTask=await MoshApi.request('/tasks',{method:'POST',headers:{'Idempotency-Key':(typeof moshRandomUUID==='function'?moshRandomUUID():(globalThis.crypto&&typeof globalThis.crypto.randomUUID==='function'?globalThis.crypto.randomUUID():String(Date.now())+'-'+Math.random()))},body:payload});
    if (savedTask?.outcome === 'task_created' && String(savedTask.id) === String(payload.id)) {
      if (String(MoshApi.user?.id || '') !== createOwner) throw new Error('تغيّر حساب الدخول أثناء إنشاء المهمة. افتح قائمة المهام بالحساب الصحيح.');
    } else savedTask = MoshApi.acceptCreatedTask(savedTask,createOwner);
  }
}catch(error){
  standaloneSaveBusy=false;
  if(typeof MoshApi?.showError==='function')MoshApi.showError(error);else alert((window.MoshLanguage?window.MoshLanguage.uiPlain(((error?.message)||(((window.MoshLanguage?.english('تعذر إنشاء المهمة.'))??(window.MoshLanguage.uiCaption('تعذر إنشاء المهمة.',"The mission could not be set up.")))))):(error?.message||(window.MoshLanguage?.english('تعذر إنشاء المهمة.') ?? 'تعذر إنشاء المهمة.'))));
  return;
}
standaloneSaveBusy=false;
if(packageDraft && !window.MoshCustomerPackageTasks.isCurrent(packageDraft))return;
finishStandaloneTaskCreation({...newTask,...savedTask},sourceOrder?sourceOrder.id:null,packageDraft);
}
let currentParentTaskId=null;
let subTaskEditor=null;
let subTaskSaving = false;
const socialSubTaskDepartment = 'التسويق';
function currentSubTaskEditor(editor) {
  return editor && editor === subTaskEditor && editor.session.owner === String(MoshApi.user?.id || '')
    && document.getElementById('subTaskModal').classList.contains('show');
}
function subTaskTeamHint(ar, en) {
  const hint = document.getElementById('subTaskKeyAccountHint');
  if (window.MoshLanguage) MoshLanguage.setText(hint, ar, en);
  else hint.textContent = ar;
}
async function loadSubTaskKeyAccounts() {
  const editor = subTaskEditor;
  if (!currentSubTaskEditor(editor) || !editor.social || editor.socialAssignment !== 'direct' || editor.loading || editor.loaded) return;
  const choices = document.getElementById('subTaskKeyAccount');
  const retry = document.getElementById('subTaskKeyAccountRetry');
  retry.hidden = true;
  editor.loading = true;
  subTaskTeamHint('جارٍ تحميل موظفي التسويق…', 'Loading Marketing staff…');
  try {
    const data = await Mosh34.request('/r34/social-subtasks/options', {cache:'no-store'}, editor.session);
    if (!currentSubTaskEditor(editor) || !MoshApi.user.canCreateSocialSubtask) return;
    const directory = data?.marketingEmployees ?? data?.keyAccounts;
    const staff = Array.isArray(directory) ? directory.filter(person => person?.id && person.name) : [];
    if (!staff.length) {
      const hint = window.MoshSocialSubtask?.rosterHint?.(data) ??
        ['تعذّر عرض قائمة موظفي التسويق. أعد المحاولة.', 'Could not display Marketing staff. Try again.'];
      subTaskTeamHint(...hint);
      retry.hidden = false;
      return;
    }
    choices.replaceChildren(...staff.map(employee => {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.value = employee.id;
      input.addEventListener('change', () => {
        window.MoshValidation09?.clear(choices);
        if (input.checked) editor.selected.push(employee);
        else editor.selected = editor.selected.filter(item => item.id !== employee.id);
      });
      const name = document.createElement('span');
      name.dataset.moshRecord = '';
      name.textContent = employee.name;
      label.append(input, name);
      return label;
    }));
    editor.loaded = true;
    subTaskTeamHint('اختر شخصاً أو أكثر. أول من يستلم المهمة يتولى تنفيذها.', 'Select one or more people. The first to accept takes the task.');
  } catch {
    if (!currentSubTaskEditor(editor)) return;
    subTaskTeamHint('تعذّر تحميل موظفي التسويق. أعد المحاولة.', 'Could not load Marketing staff. Try again.');
    retry.hidden = false;
  } finally {
    editor.loading = false;
  }
}
function selectSocialAssignment(mode) {
  const editor = subTaskEditor;
  if (!currentSubTaskEditor(editor) || !editor.social) return;
  if (mode !== editor.socialAssignment) setDirtyState(true);
  editor.socialAssignment = mode;
  for (const button of document.querySelectorAll('#subTaskSocialAssignment [data-social-assignment]')) {
    button.setAttribute('aria-pressed', String(button.dataset.socialAssignment === mode));
  }
  const direct = mode === 'direct';
  document.getElementById('subTaskSocialManagerHint').hidden = direct;
  document.getElementById('subTaskKeyAccountField').hidden = !direct;
  if (direct) void loadSubTaskKeyAccounts();
}
function selectSubTaskType(type) {
  const editor = subTaskEditor;
  if (!currentSubTaskEditor(editor)) return;
  const department = document.getElementById('subTaskDepartment');
  const social = type === 'social' && editor.canSelectType;
  if (editor.canSelectType) {
    if (!social && !Array.from(department.options).some(option => option.value === type)) return;
    document.getElementById('subTaskType').value = type;
    if (!social && type !== department.value) {
      department.value = type;
      document.getElementById('subTaskAssignee').value = '';
    }
  }
  if (editor.social !== undefined) setDirtyState(true);
  editor.social = social;
  document.getElementById('subTaskSocialAssignment').hidden = !social;
  department.closest('.field').hidden = editor.canSelectType;
  if (social) {
    document.getElementById('subTaskAssignmentMode').closest('.field').hidden = true;
    document.getElementById('subTaskAssigneeField').style.display = 'none';
    selectSocialAssignment(editor.socialAssignment);
  } else {
    document.getElementById('subTaskKeyAccountField').hidden = true;
    refreshSubTaskAssignmentUI();
  }
}
function openSubTaskModal(parentId) {
  if (subTaskSaving) return;
  const parent = (state.salesTasks || []).find(t => String(t.id) === String(parentId) && !t.parentTaskId);
  if (!parent) return;
  currentParentTaskId = parent.id;
  const canSelectType = MoshApi.user?.canCreateSocialSubtask === true && taskCreationDepartmentAllowed(socialSubTaskDepartment);
  subTaskEditor = {session:Mosh34.snapshot(), canSelectType, socialAssignment:'manager', selected:[]};
  setDirtyState(false);
  for (const id of ['subTaskTitle','subTaskAssignee','subTaskDueDate','subTaskDescription','subTaskNotes']) {
    const field = document.getElementById(id);
    field.value = '';
    window.MoshValidation09?.clear(field);
  }
  const choices = document.getElementById('subTaskKeyAccount');
  choices.replaceChildren();
  window.MoshValidation09?.clear(choices);
  document.getElementById('subTaskTypeField').hidden = !canSelectType;
  document.getElementById('subTaskAssignmentMode').value = 'direct';
  const department = document.getElementById('subTaskDepartment');
  setTaskCreationDepartmentChoices(department.id, parent.department || 'التصميم');
  const defaultSocial = canSelectType && (parent.socialMediaTask || parent.customerPackageId || parent.socialFlow);
  const group = document.getElementById('subTaskOtherDepartments');
  group.replaceChildren();
  if (canSelectType) {
    // Keep the existing department field in sync for staff lookup and validation.
    const listed = new Set(Array.from(department.options, option => option.value));
    for (const name of staffProfileDepartments()) {
      if (listed.has(name) || !taskCreationDepartmentAllowed(name)) continue;
      department.append(new Option(staffProfileDepartmentDisplayName(name), name));
    }
    for (const option of department.options) {
      const copy = option.cloneNode(true);
      const english = window.MoshLanguage?.translation(option.textContent);
      group.append(english ? MoshLanguage.markUiOption(copy,english) : copy);
    }
    group.hidden = !department.options.length;
    if (!defaultSocial && parent.department) {
      const selected = Array.from(department.options).find(option => option.value === parent.department);
      if (selected) department.value = selected.value;
    }
  }
  document.getElementById('subTaskModal').classList.add('show');
  selectSubTaskType(defaultSocial || (canSelectType && !department.value) ? 'social' : department.value);
  refreshSaveButtons();
}
function cancelSubTask() {
  setDirtyState(false);
  currentParentTaskId = subTaskEditor = null;
  document.getElementById('subTaskKeyAccount').replaceChildren();
  closeModal('subTaskModal');
}
for (const event of ['mosh:logout-complete','mosh:session-expired']) {
  document.addEventListener(event, () => { if (subTaskEditor) cancelSubTask(); });
}
async function saveSubTask() {
  const editor = subTaskEditor;
  if (subTaskSaving || !currentSubTaskEditor(editor) || (window.MoshDeadline34 && !MoshDeadline34.ready('subTaskDueDate'))) return;
  const parent = state.salesTasks.find(task => String(task.id) === String(currentParentTaskId) && !task.parentTaskId);
  if (!parent) return;
  const titleField = document.getElementById('subTaskTitle');
  const title = titleField.value.trim();
  if (!title) {
    window.MoshValidation09?.report([[titleField,'اكتب اسم المهمة أولاً.']]);
    return;
  }
  const departmentField = document.getElementById('subTaskDepartment');
  const social = editor.social;
  const department = social ? socialSubTaskDepartment : departmentField.value;
  if (social) {
    if (!MoshApi.user.canCreateSocialSubtask || !taskCreationDepartmentAllowed(department)) {
      MoshApi.showError(new Error('تغيّرت صلاحيات إنشاء المهمة. أعد فتح النافذة.'));
      return;
    }
    if (editor.socialAssignment === 'direct' && !editor.selected.length) {
      const choices = document.getElementById('subTaskKeyAccount');
      if (editor.loaded) {
        window.MoshValidation09?.report([[choices,'اختر موظفاً واحداً على الأقل من قسم التسويق.']]);
      } else choices.focus();
      return;
    }
  } else if (!validateTaskCreationDepartment(departmentField)) return;
  const assignmentMode = social ? editor.socialAssignment : canChooseTaskAssignees() ? document.getElementById('subTaskAssignmentMode').value : 'manager';
  const direct = assignmentMode === 'direct';
  const keyAccounts = social && direct ? editor.selected : [];
  const assigneeField = document.getElementById('subTaskAssignee');
  const assignee = social ? keyAccounts[0]?.name : normalizeStaffName(assigneeField?.value);
  if (direct && !assignee) {
    window.MoshValidation09?.report([[assigneeField,'اختر الموظف المنفذ أو أرسل المهمة لمدير القسم.']]);
    return;
  }
  const profile = social ? keyAccounts[0] : direct ? r37AssignableProfile(assignee, department, assigneeField) : null;
  if (direct && !profile) return;
  const now = activityTimestamp(), by = currentUserDisplayName();
  const parentNumber = parent.taskNo || parent.number;
  const draft = {
    parentTaskId:parent.id, parentTaskNo:parentNumber, parentTaskTitle:parent.title,
    salesOrderId:parent.salesOrderId || null, salesOrderNo:parent.salesOrderNo || '',
    origin:parent.origin || (parent.salesOrderId ? 'أمر مبيعات' : 'مهمة مباشرة'),
    createdBy:by, customer:parent.customer || '', title,
    description:document.getElementById('subTaskDescription').value,
    ...(social ? {socialKeyAccountIds:keyAccounts.map(employee => String(employee.id))} : {}),
    department, assignee:direct ? assignee : '', assigneeId:direct ? String(profile.id) : '',
    assignmentMode, employeeState:'new', reviewManager:direct ? getDirectManagerName(assignee, department) : '',
    returnedForRevision:false, dueDate:document.getElementById('subTaskDueDate').value,
    dueRule:window.MoshDeadline34?.ruleFor('subTaskDueDate') || null,
    notes:document.getElementById('subTaskNotes').value, status:'in_progress', createdAt:now,
    history:[{text:'تم إنشاء مهمة فرعية ضمن ' + parentNumber + ' وتحويلها إلى قسم ' + department, time:now, by}]
  };
  subTaskSaving = true;
  try {
    const pending = editor.pendingSocialCreate;
    const identity = pending?.identity || taskIdentity(await MoshApi.reserveTaskIds());
    if (!currentSubTaskEditor(editor) || !state.salesTasks.includes(parent)) return;
    const entry = {text:'تمت إضافة مهمة فرعية: ' + title + ' (' + identity.taskNo + ')', time:now, by};
    if (social || pending) {
      // Only the child and its parent's history belong to this transaction. Never flush other editors.
      const signature = JSON.stringify({...draft, createdAt:undefined, history:undefined});
      if (pending && signature !== pending.signature) {
        throw new Error('نتيجة الحفظ السابق غير مؤكدة. حدّث المهام وتحقق منها قبل تعديل الطلب.');
      }
      const {options} = editor.pendingSocialCreate ??= {identity, signature, options:{
        method:'POST', headers:{'Idempotency-Key':'social-subtask-' + identity.id},
        body:{operations:[
          {resource:'tasks', action:'update', id:parent.id, version:parent._version, data:{history:[...(parent.history || []),entry]}},
          {resource:'tasks', action:'create', id:identity.id, data:{...draft, ...identity}}
        ]}
      }};
      const send = () => Mosh34.request('/transactions', options, editor.session);
      let result;
      try {
        result = await send();
      } catch (error) {
        if (!error.network || !currentSubTaskEditor(editor)) throw error;
        result = await send();
      }
      const changes = Array.isArray(result?.changes) ? result.changes.filter(change =>
        change.resource === 'tasks' && [String(parent.id),String(identity.id)].includes(String(change.id))) : [];
      const receipt = changes.find(change => String(change.id) === String(identity.id));
      const hidden = receipt?.data === null && receipt.outcome === 'task_created';
      if (!result?.transactionId || !receipt || changes.some(change =>
        !(hidden && change === receipt) && (String(change.data?.id) !== String(change.id) || !Number.isInteger(change.data?._version)))) {
        throw new Error('تعذّر تأكيد إنشاء المهمة الفرعية. حدّث قائمة المهام للتحقق.');
      }
      // A receipt can contain just the id if the new department is outside the creator's read scope.
      MoshApi.acceptServerChanges(changes.filter(change => {
        const current = state.salesTasks.find(task => String(task.id) === String(change.id));
        return !current || current._version <= change.data?._version;
      }), editor.session.owner);
      if (!MoshApi.transactions.includes(result.transactionId)) MoshApi.transactions.push(result.transactionId);
      editor.pendingSocialCreate = null;
    } else {
      pushAppUndo();
      state.salesTasks.push({...draft, ...identity});
      parent.history ||= [];
      parent.history.push(entry);
      await save();
    }
    if (!currentSubTaskEditor(editor)) return;
    cancelSubTask();
    if (window.isTaskBoardDetail?.()) activeTaskViewContext.familyIds?.add(String(identity.id));
    openTaskDetails(parent.id);
  } catch (error) {
    if (error.status && error.status < 500 && ![408,429].includes(error.status)) editor.pendingSocialCreate = null;
    if (currentSubTaskEditor(editor)) MoshApi.showError(error);
  } finally {
    subTaskSaving = false;
  }
}
function getSubTasks(parentId){return(state.salesTasks||[]).filter(t=>String(t.parentTaskId)===String(parentId));}
function isPackageSubTaskDone(task){if(!task||!task.parentTaskId)return false;return task.status==='completed'
|| task.status==='awaiting_invoice'
|| task.status==='invoiced'
|| task.employeeState==='finished';}
function normalizeLegacyPackageSubTasks(){let changed=false;(state.salesTasks||[]).forEach(task=>{if(!task.parentTaskId)return;if(task.status==='awaiting_invoice'){task.status='completed';task.employeeState='finished';if(task.closedFromDepartment){task.department=task.closedFromDepartment;}
task.reviewManager='';task.returnedForRevision=false;task.history=Array.isArray(task.history)?task.history:[];if(!task.history.some(h=>String(h.text||'').includes('تصحيح حالة الخدمة الفرعية ضمن الباقة'))){task.history.push({text:'تم تصحيح حالة الخدمة الفرعية ضمن الباقة إلى «منتهية» بدل إرسالها منفردة إلى الفوترة.',time:activityTimestamp(),by:'النظام'
});}
changed=true;}
});if(changed)save();return changed;}
function getSubTaskProgress(parentId,subs=getSubTasks(parentId)){return{total:subs.length,done:subs.filter(isPackageSubTaskDone).length
};}
function getSalesTaskForOrder(orderId){return(state.salesTasks||[]).find(t=>!t.parentTaskId && String(t.salesOrderId)===String(orderId));}
function openSalesTaskModal(){const q=getSavedQ();if(!q || q.status!=='order' || currentSalesMode!=='orders')return;if(getSalesTaskForOrder(q.id))return;openStandaloneTaskModal(q.id);}
function cancelSalesTaskModal(){setDirtyState(false);closeModal('salesTaskModal');}
let salesTaskSaving = false;
async function saveSalesTask() {
  if (salesTaskSaving || (window.MoshDeadline34 && !MoshDeadline34.ready('taskDueDate'))) return;
  const q = getSavedQ();
  const title = document.getElementById('taskTitle').value.trim();
  if (!q || q.status !== 'order' || !title || getSalesTaskForOrder(q.id)) return;
  const customer = orderTaskCustomer(q);
  if (!customer) {
    MoshApi.showError(new Error('حدّد العميل في أمر المبيعات أولاً.'));
    return;
  }
  const departmentField = document.getElementById('taskDepartment');
  if (!validateTaskCreationDepartment(departmentField)) return;
  const department = departmentField.value;
  const now = activityTimestamp(), by = currentUserDisplayName();
  const draft = {
    salesOrderId:q.id, salesOrderNo:q.number, origin:'أمر مبيعات',
    createdBy:by, customer:customer.name, customerId:customer.id, title, department,
    description:document.getElementById('taskDescription').value,
    assignee:canChooseTaskAssignees()?document.getElementById('taskAssignee').value:'',
    ...(!canChooseTaskAssignees()?{assigneeId:'',assignmentMode:'manager'}:{}),
    dueDate:document.getElementById('taskDueDate').value,
    dueRule:window.MoshDeadline34?.ruleFor('taskDueDate') || null,
    notes:document.getElementById('taskNotes').value, status:'in_progress', createdAt:now,
    history:[{text:'تم إنشاء مهمة المبيعات وتحويلها إلى قسم ' + department,time:now,by}]
  };
  salesTaskSaving = true;
  try {
    const identity = taskIdentity(await MoshApi.reserveTaskIds());
    if (getSavedQ()?.id !== q.id || getSalesTaskForOrder(q.id)) return;
    pushAppUndo();
    state.salesTasks.push({...draft, ...identity});
    await save();
    setDirtyState(false);
    closeModal('salesTaskModal');
    workingQuote = null;
    openQuote(q.id, false);
  } catch (error) {
    MoshApi.showError(error);
  } finally {
    salesTaskSaving = false;
  }
}
function taskViewMarkup(source,translated){return window.MoshLanguage?.markup(source,translated)??esc(source);}
function taskViewDepartmentEnglish(source){const department=String(source??'');return Object.values(PRODUCTIVE_DEPARTMENTS).some(config=>config.label===department||config.department===department)?window.MoshLanguage?.translation(department)??department:department;}
function taskViewDepartmentMarkup(source){const translated=taskViewDepartmentEnglish(source);return translated===source?esc(source):taskViewMarkup(source,translated);}
function taskViewAssigneeOptionAttributes(person){return person.isManager?window.MoshLanguage?.translatedAttributes('label',person.name+' — مدير القسم',null,person.name+' — '+(window.MoshLanguage?.translation('مدير القسم')??'Department Manager'))??'':'';}
function productiveTaskStateKey(t){if(!t)return 'new';
 if(t.followUpWaiting)return 'review';
 if(window.MoshTaskFollowUp?.opinion?.(t))return 'opinion';
 if(window.MoshTaskFollowUp?.category(t)==='returned')return 'revision';
 if(t.employeeState==='finished')return 'finished';if(t.employeeState==='submitted')return 'review';if(t.returnedForRevision)return 'revision';if(['received','working','paused'].includes(t.employeeState))return 'working';return 'new';}
function productiveTaskStateLabel(t){
  const intentStatus=window.MoshManagerApprovals28?.intentStatus?.(t);
  if(intentStatus)return intentStatus[0];
 const followLabel=window.MoshTaskFollowUp?.label(t);
 if(followLabel)return followLabel;
 if(t?.pendingManagerDistribution)return 'بانتظار التوزيع';if(t?.employeeState==='received')return 'تم استلام المهمة';if(t?.employeeState==='paused')return t.returnedForRevision?'متوقفة مؤقتاً — للتعديل':'إيقاف مؤقت';const key=productiveTaskStateKey(t);return{new:'بانتظار الاستلام',working:'جارٍ العمل',revision:'للتعديل',review:'بانتظار مراجعة المدير',finished:'منتهية'
}[key]||'بانتظار الاستلام';}
function getProductiveConfig(key){return PRODUCTIVE_DEPARTMENTS[key]||null;}
function getProductiveAssignablePeople(key){const cfg=getProductiveConfig(key);if(!cfg)return[];const manager=getDepartmentManager(cfg.department,'work');const people=[];if(manager&&isStaffAssignable(manager)){people.push({name:normalizeStaffName(manager.name),isManager:true,profile:manager});}
getDepartmentStaff(cfg.department)
.filter(p=>!manager||String(p.id)!==String(manager.id))
.forEach(p=>{const name=normalizeStaffName(p.name);if(name&&!people.some(x=>x.name===name))people.push({name,isManager:false,profile:p});});return people;}
function getProductiveTeamPeople(key){const cfg=getProductiveConfig(key);if(!cfg)return[];const people=getProductiveAssignablePeople(key).map(x=>({...x}));(state.salesTasks||[])
.filter(t=>t.department===cfg.department&&t.status==='in_progress'&&normalizeStaffName(t.assignee))
.forEach(t=>{const name=normalizeStaffName(t.assignee);if(!people.some(x=>x.name===name)){const profile=getStaffProfileByName(name);const manager=getDepartmentManager(cfg.department,'work');people.push({name,isManager:!!(profile&&manager&&String(profile.id)===String(manager.id)),profile,historical:true
});}
});return people;}
function departmentAssigneeOptions(department,selected='',legacyName=''){
 const managerId=String(getDepartmentManager(department,'work')?.id||'');
 const profiles=taskEditorAssignees(department);
 let selectedId=String(selected||'');
 if(!selectedId&&legacyName){
  const matches=profiles.filter(profile=>normalizeStaffName(profile.name)===normalizeStaffName(legacyName));
  if(matches.length===1)selectedId=String(matches[0].id);
 }
 const placeholder='<option value="" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Choose an assignee&quot;]}">اختر المنفذ</option>';
 return placeholder+profiles.map(profile=>{
  const id=String(profile.id),name=normalizeStaffName(profile.name),isManager=id===managerId;
  if(isManager&&id===String(window.MoshApi?.user?.employeeId||'')){
   const label='إسناد لنفسي — '+name;
   const attrs=window.MoshLanguage?.translatedAttributes('label',label,null,'Assign to myself — '+name)??'';
   return `<option value="${esc(id)}"${id===selectedId?' selected':''}${attrs}>${esc(label)}</option>`;
  }
  return `<option value="${esc(id)}"${id===selectedId?' selected':''}${taskViewAssigneeOptionAttributes({name,isManager})}>${esc(name)}${isManager?' — مدير القسم':''}</option>`;
 }).join('');
}
function productiveAssigneeOptions(key,selected=''){
 return departmentAssigneeOptions(getProductiveConfig(key)?.department,selected);
}
function productiveTeamReportHtml(key,tasks,people=getProductiveTeamPeople(key)){const cfg=getProductiveConfig(key);if(!cfg)return '';if(!people.length){return `<div class="panel" style="margin-bottom:12px"><div class="empty"><span data-mosh-language-label="No team"><span data-mosh-arabic-source>لا يوجد فريق</span></span> ${taskViewDepartmentMarkup(cfg.label)} <span data-mosh-language-label="not set up yet. Add employees and a department manager in Human Resources."><span data-mosh-arabic-source>معرف بعد. أضف الموظفين ومدير القسم من الموارد البشرية.</span></span></div></div>`;}
return `<div class="design-team-report">
  ${people.map(p=>{const own=tasks.filter(t=>p.value?productiveEmployeeMatches(t,p.value):normalizeStaffName(t.assignee)===p.name);const working=own.filter(t=>['working','revision'].includes(productiveTaskStateKey(t))).length;const review=own.filter(t=>productiveTaskStateKey(t)==='review').length;const fresh=own.filter(t=>productiveTaskStateKey(t)==='new').length;const inactive=p.profile&&!isStaffAssignable(p.profile);return `<div class="design-team-card">
    <div class="name">${esc(p.name)} ${p.isManager?'<span class="manager-tag"><span data-mosh-language-label="Department Manager"><span data-mosh-arabic-source>مدير القسم</span></span></span>':''}${inactive?'<span class="manager-tag" style="opacity:.55"><span data-mosh-language-label="Unavailable for assignment"><span data-mosh-arabic-source>غير متاح للتوزيع</span></span></span>':''}</div>
    <div class="load">
     <span><span data-mosh-language-label="Remaining"><span data-mosh-arabic-source>المتبقي</span></span> <b>${own.length}</b></span>
     <span><span data-mosh-language-label="New"><span data-mosh-arabic-source>جديد </span></span><b>${fresh}</b></span>
     <span><span data-mosh-language-label="In progress"><span data-mosh-arabic-source>قيد العمل</span></span> <b>${working}</b></span>
     <span><span data-mosh-language-label="Review"><span data-mosh-arabic-source>مراجعة</span></span> <b>${review}</b></span>
    </div>
   </div>`;}).join('')}
 </div>`;}
function setProductiveTopTab(key,mode){const cfg=getProductiveConfig(key);if(!cfg)return;const distribution=document.getElementById(key+'DistributionTab');const running=document.getElementById(key+'RunningTab');distribution?.classList.toggle('active',mode==='distribution');running?.classList.toggle('active',mode==='running');const needCount=(state.salesTasks||[]).filter(t=>
needsDepartmentDistribution(t,key)
).length;const badge=document.getElementById(key+'DistributionBadge');if(badge)badge.textContent=needCount?String(needCount):'';}
function openProductiveDistributionPage(key){const cfg=getProductiveConfig(key);if(!cfg)return;if(key==='hr'){['hrProContent','hrStaffConfigContent','hrStandaloneContent'].forEach(id=>{const el=document.getElementById(id);if(el)el.style.display='none'});document.querySelectorAll('#hrProNav button').forEach(b=>b.classList.remove('active'));}
productiveTaskViewModes[key]='distribution';const content=document.getElementById(cfg.contentId);if(content)content.style.display='block';document.querySelectorAll('.dropdown').forEach(d=>d.classList.remove('show'));setProductiveTopTab(key,'distribution');document.getElementById('crumb').innerHTML=`<b><span data-mosh-language-label="Department"><span data-mosh-arabic-source>قسم</span></span> ${esc(cfg.label)}</b> / القائمة الرئيسية لقسم ${esc(cfg.label)}`;renderProductiveDistributionBoard(key);}
function openProductiveRunningTasksPage(key){const cfg=getProductiveConfig(key);if(!cfg)return;if(key==='hr'){['hrProContent','hrStaffConfigContent','hrStandaloneContent'].forEach(id=>{const el=document.getElementById(id);if(el)el.style.display='none'});document.querySelectorAll('#hrProNav button').forEach(b=>b.classList.remove('active'));}
productiveTaskViewModes[key]='running';const content=document.getElementById(cfg.contentId);if(content)content.style.display='block';document.querySelectorAll('.dropdown').forEach(d=>d.classList.remove('show'));setProductiveTopTab(key,'running');document.getElementById('crumb').innerHTML=`<b><span data-mosh-language-label="Department"><span data-mosh-arabic-source>قسم</span></span> ${taskViewDepartmentMarkup(cfg.label)}</b> / ${taskViewMarkup("مهام جارية")}`;renderProductiveRunningTasks(key);}
function refreshProductiveView(key){const cfg=getProductiveConfig(key);if(cfg&&document.getElementById(cfg.appId)?.dataset.taskView==='assign')return window.MoshDepartmentDashboard.openAssignment(key);if(productiveTaskViewModes[key]==='running')openProductiveRunningTasksPage(key);else openProductiveDistributionPage(key);}
function isAssignedToDistributingManager(task,key){
 const auth=window.MoshAuth37, actor=window.MoshApi?.user;
 const manager=getDepartmentManager(task.department,'work');
 if(!actor?.employeeId||String(manager?.id||'')!==String(actor.employeeId)||!auth?.canModule(key,'assign','work'))return false;
 if(['submitted','finished'].includes(task.employeeState))return false;
 return task.assigneeId?String(task.assigneeId)===String(actor.employeeId)
  : !!task.assignee&&normalizeStaffName(task.assignee)===normalizeStaffName(manager.name);
}
function needsSocialDistribution(task){
 const stage=task?.socialFlow?.stage||task?.legacySocialStage;
 return stage==='distribution'||stage==='production_assignment'||
   (stage==='production'&&!task.assigneeId&&!task.socialFlow?.pendingProductionIds?.length);
}
function socialAssignmentLocked(task){
 return !!(task?.socialFlow||task?.legacySocialStage);
}
function canDistributeDepartmentTask(task,key){
 if(task?.followUpWaiting||task?.assignmentMode==='follow_up')return false;
 if(socialAssignmentLocked(task)||task?.archivedAt||task?.origin==='personal-task')return false;
 const department=getProductiveConfig(key)?.department;
 return !!department&&task?.department===department&&task.status==='in_progress'&&!task.deletedAt
  &&!task.sharedDistributionRoot&&!task.sharedTeamContainer
  &&!['submitted','finished'].includes(task.employeeState)&&!!window.MoshAuth37?.canModule(key,'assign','work')
  &&((!task.assigneeId&&!normalizeStaffName(task.assignee))||isAssignedToDistributingManager(task,key)
   ||(task.pendingManagerDistribution===true&&!!productiveTaskManager(key)));
}
// A manager may reassign their own work later, but an explicit choice is no longer pending.
function needsDepartmentDistribution(task,key){
 if(task?.status!=='in_progress'||task.department!==getProductiveConfig(key)?.department)return false;
 if(needsSocialDistribution(task))return !task.deletedAt&&!task.archivedAt&&!!window.MoshSocialSubtask?.entry(task);
 return canDistributeDepartmentTask(task,key)
  &&(task.pendingManagerDistribution===true||(!task.assigneeId&&!normalizeStaffName(task.assignee)));
}
function canShareDepartmentTask(task,key){
 if(task?.socialFlow||!canDistributeDepartmentTask(task,key))return false;
 return task.sharedDistributionChild?task.sharedNodeType==='department':!task.parentTaskId;
}
const departmentAssignmentsPending=new Set();
async function saveDepartmentTaskAssignment(key,task,selected){
 if(!canDistributeDepartmentTask(task,key)||departmentAssignmentsPending.has(String(task.id)))return false;
 if(!selected){
  alert(window.MoshLanguage?.uiPlain(window.MoshLanguage.uiCaption('اختر المنفذ أولاً.','Select the assignee first.'))??'اختر المنفذ أولاً.');
  return false;
 }
 const department=task.department,taskId=String(task.id),assigneeId=String(selected);
 const previous=String(task.assigneeId||''),wasPending=!!task.pendingManagerDistribution;
 const managerId=String(getDepartmentManager(department,'work')?.id||'');
 const self=managerId===assigneeId&&managerId===String(window.MoshApi?.user?.employeeId||'');
 if(assigneeId===managerId&&!self){
  MoshApi.showError(new Error('يختار مدير القسم بنفسه إذا أراد تنفيذ المهمة. اختر موظفاً آخر.'));
  return false;
 }
 const resolve=()=>taskEditorAssignees(department).find(profile=>String(profile.id)===assigneeId);
 if(!resolve()){
  MoshApi.showError(new Error('اختر موظفاً متاحاً من القسم نفسه.'));
  return false;
 }
 if(previous===assigneeId&&!wasPending)return true;
 departmentAssignmentsPending.add(taskId);
 try{
  const saved=await MoshApi.commitTask(taskId,fresh=>{
   const profile=resolve();
   if(!profile||fresh.department!==department||!canDistributeDepartmentTask(fresh,key)
     ||String(fresh.assigneeId||'')!==previous||!!fresh.pendingManagerDistribution!==wasPending
     ||String(getDepartmentManager(department,'work')?.id||'')!==managerId){
    throw new Error('تغيّر توزيع المهمة. حدّث القائمة قبل إعادة المحاولة.');
   }
   const assignee=normalizeStaffName(profile.name);
   return {
    assignee,assigneeId,assignmentMode:self?'manager_self':'manager_assigned',
    employeeState:'new',reviewManager:'',returnedForRevision:false,
    history:[...(fresh.history||[]),{
     text:self?'اختار مدير القسم تنفيذ المهمة بنفسه.':'وزّع مدير القسم المهمة على '+assignee+'.',time:activityTimestamp(),by:currentUserDisplayName()
    }]
   };
  });
  if(String(saved.assigneeId||'')!==assigneeId||saved.department!==department||saved.pendingManagerDistribution
     ||(self&&saved.assignmentMode!=='manager_self'))throw new Error('تعذّر تأكيد توزيع المهمة.');
  window.MoshUI19?.toast?.('تم التوزيع على '+saved.assignee,'Assigned to '+saved.assignee);
  return true;
 }catch(error){
  MoshApi.showError(error);
  return false;
 }finally{
  departmentAssignmentsPending.delete(taskId);
 }
}
async function assignProductiveTaskFromBoard(key,taskId){
 const cfg=getProductiveConfig(key),box=cfg&&document.getElementById(cfg.workspaceId);
 const table=box?.querySelector('.design-distribution-table');
 const task=(state.salesTasks||[]).find(row=>String(row.id)===String(taskId));
 const selected=normalizeStaffName(document.getElementById(key+'Assign_'+taskId)?.value);
 if(await saveDepartmentTaskAssignment(key,task,selected)&&table?.isConnected){
  renderProductiveDistributionBoard(key);
 }
}
function renderProductiveDistributionBoard(key){const cfg=getProductiveConfig(key);if(!cfg)return;const box=document.getElementById(cfg.workspaceId);if(!box)return;setProductiveTopTab(key,'distribution');const all=(state.salesTasks||[]).filter(t=>t.department===cfg.department&&t.status==='in_progress');
const needs=all.filter(t=>needsDepartmentDistribution(t,key));
const assigned=all.filter(t=>!t.pendingManagerDistribution&&!needsSocialDistribution(t)&&normalizeStaffName(t.assignee));const working=assigned.filter(t=>['working','revision'].includes(productiveTaskStateKey(t))).length;const review=assigned.filter(t=>productiveTaskStateKey(t)==='review').length;const pageKey=`prod_${key}_distribution`;const result=filterAndPageAppList(pageKey,needs,t=>[t.taskNo,t.number,t.title,t.customer,t.dueDate,t.origin
].join(' '));const manager=getDepartmentManager(cfg.department,'work');box.innerHTML=`
  <div class="design-board-head">
   <div>
    <h2>${taskViewMarkup("توزيع مهام قسم "+cfg.label,"Assign Tasks · "+taskViewDepartmentEnglish(cfg.label))}</h2>
    <div class="muted"><span data-mosh-language-label="Choose yourself or a member of this department to carry out each task."><span data-mosh-arabic-source>اختر نفسك أو أحد موظفي القسم لتنفيذ كل مهمة.</span></span></div>
   </div>
   <div class="task-manager-chip"><span data-mosh-language-label="Department Manager"><span data-mosh-arabic-source>مدير القسم</span></span> <b>${manager?.name?esc(manager.name):taskViewMarkup("غير محدد")}</b></div>
  </div>

  <details class="r38-task-insights"><summary aria-label="فتح ملخص المهام وتوزيعها" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;فتح ملخص المهام وتوزيعها&quot;,&quot;Open task summary and assignment&quot;]}"><span data-mosh-language-label="Task summary and assignment"><span data-mosh-arabic-source>ملخص المهام وتوزيعها</span></span> <span class="r38-chevron" aria-hidden="true">⌄</span></summary><div class="r38-insights-body"><div class="design-report-grid">
   <div class="design-report-card attention"><div class="label"><span data-mosh-language-label="Needs assignment"><span data-mosh-arabic-source>بحاجة توزيع</span></span></div><div class="value">${needs.length}</div></div>
   <div class="design-report-card"><div class="label"><span data-mosh-language-label="Assigned active tasks"><span data-mosh-arabic-source>مهام جارية موزعة</span></span></div><div class="value">${assigned.length}</div></div>
   <div class="design-report-card"><div class="label"><span data-mosh-language-label="In progress or being revised"><span data-mosh-arabic-source>قيد العمل / التعديل</span></span></div><div class="value">${working}</div></div>
   <div class="design-report-card"><div class="label"><span data-mosh-language-label="Awaiting Manager Review"><span data-mosh-arabic-source>بانتظار مراجعة المدير</span></span></div><div class="value">${review}</div></div>
  </div>

  ${productiveTeamReportHtml(key,assigned)}</div></details>

  <div class="panel design-distribution-table">
   <div class="toolbar" style="padding:0 0 10px;margin:0">
    <div class="toolbar-left"><h3 style="margin:0"><span data-mosh-language-label="Tasks needing assignment"><span data-mosh-arabic-source>مهام بحاجة توزيع</span></span></h3><span class="muted">${needs.length} <span data-mosh-language-label="Task"><span data-mosh-arabic-source>مهمة</span></span></span></div>
   </div>

   ${result.total?`<table class="list-table">
    <thead><tr><th class="mt54-reference" hidden aria-hidden="true"><span data-mosh-language-label="Task No."><span data-mosh-arabic-source>رقم المهمة</span></span></th><th><span data-mosh-language-label="Task"><span data-mosh-arabic-source>المهمة</span></span></th><th><span data-mosh-language-label="Customer"><span data-mosh-arabic-source>العميل</span></span></th><th><span data-mosh-language-label="Due Date"><span data-mosh-arabic-source>الموعد</span></span></th><th><span data-mosh-language-label="Assign to"><span data-mosh-arabic-source>توزيع على</span></span></th><th></th></tr></thead>
    <tbody>
     ${result.items.map(t=>`<tr>
      <td class="mt54-reference" hidden aria-hidden="true">${esc(t.taskNo||t.number)}</td>
      <td class="mt54-task-name">${window.MoshAuth37?.canModule?.(key,'details','work')
       ? `<button type="button" class="mt54-task-name r35-ui-navigation" onclick="openProductiveTaskDetails('${key}',${MoshTaskUI.arg(t.id)},'distribution')">${MoshTaskUI.titleHtml?.(t)??esc(t.title||'-')}</button>`
       : MoshTaskUI.titleHtml?.(t)??esc(t.title||'-')}</td>
      <td class="mt54-client-name">${esc(t.customer||'-')}</td>
      <td>${esc(t.dueDate||'-')}</td>
      ${needsSocialDistribution(t)?`<td colspan="2"><div class="social-distribution-actions">${window.MoshTaskFollowUp?.buttons(t)||''}${window.MoshSocialSubtask.button(t,'btn primary')}</div></td>`:`
      <td><select id="${key}Assign_${t.id}" aria-label="تحديد منفذ ${esc(t.title||t.taskNo||'')}">${productiveAssigneeOptions(key)}</select></td>
      <td><button type="button" class="btn primary" onclick="assignProductiveTaskFromBoard('${key}',${MoshTaskUI.arg(t.id)})">${taskViewMarkup("توزيع")}</button>
       ${departmentAssignmentButtons(key,t)}
       ${window.MoshTaskFollowUp?.buttons(t)||''}
      </td>`}
     </tr>`).join('')}
    </tbody>
   </table>`:`<div class="empty"><span data-mosh-language-label="There are no tasks right now"><span data-mosh-arabic-source>ممتاز — لا يوجد حالياً مهام</span></span> ${taskViewDepartmentMarkup(cfg.label)} <span data-mosh-language-label="Needs assignment."><span data-mosh-arabic-source>بحاجة توزيع.</span></span></div>`}

   ${appListPagerHtml(pageKey,result,{placeholder:'بحث ضمن المهام التي بحاجة توزيع...'})}
  </div>`;}
function productiveTaskCustomer(task){return String(task.customer??'').trim();}
function productiveCustomerOptions(tasks,selected){
 return taskCustomerOptions(tasks.map(productiveTaskCustomer),selected);
}
function taskCustomerOptions(names,selected){
 const customers=[...new Set([...names,selected].filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar'));
 return '<option value="" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;All customers&quot;]}">كل العملاء</option>'+customers.map(customer=>'<option value="'+esc(customer)+'"'+(selected===customer?' selected':'')+'>'+esc(customer)+'</option>').join('');
}
function taskCustomerHeading(customer){
 if(!customer)return '';
 return '<div class="customer-task-card-client" role="heading" aria-level="3"><strong dir="auto" data-mosh-record>'+esc(customer)+'</strong></div>';
}
function taskCustomerTools(key,names,selected,placeholder){
 const query=getAppListState(key).search||'';
 return `<div class="task-customer-tools">
  <label><span>${taskViewMarkup('العميل','Customer')}</span>
   <select data-task-customer-filter>${taskCustomerOptions(names,selected)}</select>
  </label>
  <input type="search" class="app-list-search" value="${esc(query)}" placeholder="${esc(placeholder)}"${window.MoshLanguage?.translatedAttributes('placeholder',placeholder)??''} oninput="queueAppListSearch('${esc(key)}',this.value)">
 </div>${taskCustomerHeading(selected)}`;
}
function bindTaskCustomerFilter(box,key){
 const field=box.querySelector('[data-task-customer-filter]');
 field.addEventListener('change',()=>{
  clearTimeout(appListSearchTimers[key]);
  Object.assign(getAppListState(key),{customer:field.value,page:1});
  refreshPagedAppView(key);
 });
}
function sharedDepartmentLabel(t){
 if(!t.sharedDistributionChild||t.sharedNodeType!=='department')return '';
 const rootId=t.sharedRootTaskId||t.parentTaskId;
 const departments=(state.salesTasks||[]).filter(unit=>unit.sharedDistributionChild&&unit.sharedNodeType==='department'&&String(unit.parentTaskId)===String(rootId))
  .map(unit=>unit.sharedDepartment||unit.department).filter(Boolean);
 const participating=Array.isArray(t.participatingDepartments)&&t.participatingDepartments.length?t.participatingDepartments:departments;
 return `<small class="muted"><span data-mosh-language-label="Shared assignment ·"><span data-mosh-arabic-source>توزيع مشترك ·</span></span> ${taskViewMarkup([...new Set(participating)].join("، "),[...new Set(participating)].map(taskViewDepartmentEnglish).join(", "))}</small>`;
}
function departmentAssignmentButtons(key,t){
 if(!window.MoshSharedDistribution32||!canShareDepartmentTask(t,key))return '';
 const id=MoshTaskUI.arg(t.id);
 const team=`<button type="button" class="btn" onclick="event.stopPropagation();MoshSharedDistribution32.openTeam(${id})">${taskViewMarkup("أكثر من موظف")}</button>`;
 return t.sharedDistributionChild||productiveTaskHasAssignment(t)?team:team+` <button type="button" class="btn" onclick="event.stopPropagation();MoshSharedDistribution32.openDepartments(${id})">${taskViewMarkup("أكثر من قسم")}</button>`;
}
function productiveCustomerTaskCard(customer,tasks,taskAction,start=0){
 if(!customer||!tasks.length)return '';
 return `<section class="customer-task-card panel" aria-label="مهام العميل" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;مهام العميل&quot;,&quot;Customer tasks&quot;]}">
  ${taskCustomerHeading(customer)}
  <div class="customer-task-card-details">
   ${tasks.map((task,index)=>{
    const description=String(task.caption??'').trim()||String(task.description??'').trim();
    const status=productiveTaskHasAssignment(task)?productiveTaskStateLabel(task):'بانتظار التوزيع';
    return `<details class="customer-task-entry"${task.teamMembers?` data-team-distribution="${esc(task.id)}"`:''}${index===0?' open':''}>
     <summary>${MoshTaskUI.numberText?.(task)?'':(start+index+1)+'. '}${MoshTaskUI.titleHtml?.(task)??esc(MoshTaskUI.title(task))}${productiveParentLine(task)}</summary>
     ${sharedDepartmentLabel(task)}
     <p class="muted">${task.teamMembers?taskViewMarkup('تم التوزيع','Assigned to Team'):taskViewMarkup(status)}${task.dueDate?" · "+taskViewMarkup("التسليم")+" "+esc(task.dueDate):""}</p>
     ${description?`<p class="customer-task-description" dir="auto">${esc(description)}</p>`:''}
     ${taskAction(task)}
    </details>`;
   }).join('')}
  </div>
 </section>`;
}
function productiveTaskManager(key){
 const cfg=getProductiveConfig(key),auth=window.MoshAuth37,user=window.MoshApi?.user;
 if(!cfg||!user?.employeeId||user.active===false||user.mustChange||!auth?.canModule?.(key,'view','work')
  ||!auth.canModule(key,'running','work')||!['department','all'].includes(auth.taskScope?.())
  ||(key==='marketing'&&user.marketingTasksOnly))return null;
 return String(getDepartmentManager(cfg.department,'work')?.id||'')===String(user.employeeId)?user:null;
}
function productiveRunningTaskKind(key,manager=productiveTaskManager(key)){
 const kind=document.getElementById(getProductiveConfig(key)?.appId)?.dataset?.departmentTaskKind;
 return manager&&kind==='personal'?'personal':'main';
}
function productiveRunningPage(key,kind){return 'prod_'+key+(kind==='personal'?'_personal':'_running');}
function getProductiveRunningFilters(key,kind){
 const scope=kind==='personal'?key+':personal':key;
 const user=window.MoshApi?.user,owner=JSON.stringify([user?.id,user?.employeeId]);
 const filters=productiveRunningFilters[scope];
 if(filters?.owner===owner)return filters;
 if(filters?.owner){
  const page=productiveRunningPage(key,kind);
  clearTimeout(appListSearchTimers[page]);
  delete appListStates[page];
 }
 return productiveRunningFilters[scope]={owner,employee:'all',status:'all'};
}
function setProductiveRunningFilter(key,type,value){
 const kind=productiveRunningTaskKind(key),filters=getProductiveRunningFilters(key,kind);
 if(type==='employee'||type==='status')filters[type]=value||'all';
 else if(type==='customer')filters.customer=value;
 else if(type==='subtasksOnly')filters.subtasksOnly=value===true;
 else return;
 resetAppListPage(productiveRunningPage(key,kind));
 renderProductiveRunningTasks(key);
}
function canViewUnassignedMarketingTasks(){
 const auth=window.MoshAuth37,u=window.MoshApi?.user;
 if(!u||!auth?.canModule?.('marketing','view','work'))return false;
 const manager=getDepartmentManager('التسويق','work');
 return !!(u.isRoot||auth.isRoot?.()||auth.canModule?.('marketing','approve','work')||auth.canModule?.('marketing','assign','work')||(manager&&String(u.employeeId||'')===String(manager.id)));
}
function canViewUnassignedProductionTasks(key,department){
 if(!['design','photo','editing'].includes(key))return false;
 const actor=window.MoshApi?.user,auth=window.MoshAuth37;
 if(!actor||!auth?.canModule(key,'assign','work'))return false;
 const manager=getDepartmentManager(department,'work');
 return actor.isRoot||!!(actor.employeeId&&String(actor.employeeId)===String(manager?.id||''));
}

function productiveTaskHasAssignment(task) {
 return !task.pendingManagerDistribution && Boolean(task.teamMembers?.length || task.assigneeId || normalizeStaffName(task.assignee));
}

function productiveDepartmentTeams(tasks) {
 const byParent = new Map();
 for (const task of tasks) {
  if (!task.sharedDistributionChild || task.sharedNodeType !== 'member' || !task.parentTaskId
   || !task.sharedRootTaskId || !productiveTaskHasAssignment(task) || task.deletedAt || task.status === 'cancelled') continue;
  const parent = String(task.parentTaskId);
  if (!byParent.has(parent)) byParent.set(parent, []);
  byParent.get(parent).push(task);
 }
 const grouped = [];
 const replacedIds = new Set();
 for (const [parent, members] of byParent) {
  replacedIds.add(parent);
  for (const member of members) replacedIds.add(String(member.sharedRootTaskId));
  const active = members.filter(task => task.status === 'in_progress');
  if (!active.length) continue;
  const lead = members.find(task => task.sharedLead === true) || active[0];
  grouped.push({
   ...lead,
   title: lead.parentTaskTitle || lead.title,
   teamMembers: [lead, ...members.filter(task => task !== lead)],
  });
 }
 return {grouped, replacedIds};
}

function productiveTeamMemberButtons(key, team) {
 const canOpen = window.MoshAuth37?.canModule?.(key, 'details','work');
 return team.teamMembers.map(member => {
  const name = member.assignee || getStaffProfileById(member.assigneeId)?.name || '—';
  const assignee = canOpen
   ? `<button type="button" class="link-btn" data-team-member="${esc(member.id)}" onclick="event.stopPropagation();openProductiveTaskDetails('${key}',${MoshTaskUI.arg(member.id)},'running')">${esc(name)}</button>`
   : `<span>${esc(name)}</span>`;
  return `<div>${assignee} · <small class="muted">${taskViewMarkup(productiveTaskStateLabel(member))}</small></div>`;
 }).join('');
}

function productiveTaskMatchesState(task, status) {
 if (status === 'all') return true;
 if (status === 'unassigned') return !productiveTaskHasAssignment(task);
 return (task.teamMembers || [task]).some(member => (member.status === 'in_progress' || status === 'finished')
  && productiveTaskStateKey(member) === status);
}

function productiveIsSubtask(task){
 // A department allocation has a parent for tracking, but is the department's main task.
 return !!task.parentTaskId&&!(task.sharedDistributionChild&&task.sharedNodeType==='department');
}
function productiveWithParentTitles(tasks){
 // Resolve names only from this list, before applying the user's filters. For
 // cross-department work the child carries its own snapshot of the parent name.
 const titles=new Map();
 for(const task of tasks){
  const title=String(task.title||task.name||'').trim();
  if(task.id!=null&&title)titles.set(String(task.id),title);
 }
 return tasks.map(task=>{
  if(!productiveIsSubtask(task)||task.teamMembers)return task;
  const parentId=task.sharedDistributionChild&&task.sharedRootTaskId||task.parentTaskId;
  const title=titles.get(String(parentId));
  return title&&title!==task.parentTaskTitle?{...task,parentTaskTitle:title}:task;
 });
}
function productiveParentLine(task){
 if(!productiveIsSubtask(task)||task.teamMembers)return '';
 const name=String(task.parentTaskTitle||'').trim();
 return name?`<small class="task-parent-line">${taskViewMarkup('تابعة لـ','Subtask of')} <bdi data-mosh-record>${esc(name)}</bdi></small>`:'';
}
function productiveSubtaskToggle(active){
 return `<button type="button" class="btn r35-ui-navigation" data-subtasks-only aria-pressed="${active?'true':'false'}">
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
   <path d="M5 4v13a2 2 0 0 0 2 2h4M5 9h6M15 9h5M15 19h5"/>
  </svg>${taskViewMarkup('المهام الفرعية فقط','Subtasks only')}
  <span class="subtasks-check" aria-hidden="true">${active?'✓':''}</span>
 </button>`;
}
function productiveAssigneeIds(task){
 const flow=task.socialFlow;
 if(flow?.stage==='production'&&Array.isArray(flow.pendingProductionIds)&&flow.pendingProductionIds.length)
  return flow.pendingProductionIds.map(String);
 if(flow?.stage==='key_account'&&task.employeeState==='new'&&Array.isArray(flow.keyAccountIds)&&flow.keyAccountIds.length>1)
  return flow.keyAccountIds.map(String);
 const id=Object.hasOwn(task,'assigneeId')?task.assigneeId:task.employeeId;
 return id?[String(id)]:[];
}
function productiveManagerList(department,manager,personal){
 const managerId=String(manager.employeeId),people=new Map();
 // Only use department records already authorized by the server. A review or
 // distribution request for the manager is not an assignment to do the work.
 if(!personal)for(const profile of taskEditorAssignees(department)){
  const value=String(profile.id);
  people.set(value,{value,profile,name:normalizeStaffName(profile.name),isManager:value===managerId});
 }
 const tasks=[];
 // Waiting summaries never become editable task records or duplicate an active manager decision.
 const waiting=window.MoshTaskFollowUp?.waiting(department)||[];
 const source=(state.salesTasks||[]).concat(waiting.filter(row=>personal
    ? !row.departmentOnly&&String(row.assigneeId)===managerId
    : row.followUp?.stage==='review').map(row=>({...row,status:'in_progress',employeeState:'submitted'})));
 for(const task of source){
  if(task.department!==department||task.status!=='in_progress'||task.deletedAt||task.archivedAt||task.pendingManagerDistribution
    ||task.origin==='personal-task'||task.sharedDistributionRoot||task.sharedTeamContainer||task.sharedNodeType==='team')continue;
  if(task.followUpWaiting&&tasks.some(t=>String(t.id)===String(task.id)))continue;
  const ids=productiveAssigneeIds(task),stage=task.socialFlow?.stage||task.legacySocialStage;
  if(['distribution','production_assignment'].includes(stage))continue;
  if(personal){
   if(!ids.includes(managerId)||task.employeeState==='finished'||['production_review','production_approval','approval'].includes(stage))continue;
  }else if(!ids.length){
   const name=normalizeStaffName(task.assignee);
   if(!name||Object.hasOwn(task,'assigneeId'))continue;
   // Legacy name-only assignments stay visible without guessing an employee identity.
   const value='legacy:'+name;
   people.set(value,{value,name});
  }else for(const value of ids){
   if(people.has(value))continue;
   const profile=getStaffProfileById(value);
   const name=normalizeStaffName(profile?.name||(ids.length===1&&task.assignee)||value);
   people.set(value,{value,name,profile,isManager:value===managerId});
  }
  // Show shared recipients together while linking to the original task and conversation.
  const names=personal?manager.name:ids.map(id=>people.get(id).name).join('، ');
  tasks.push(names&&names!==task.assignee?{...task,assignee:names}:task);
 }
 // Distinguish staff with the same display name in the picker and workload report.
 const counts=new Map();
 for(const person of people.values())counts.set(person.name,(counts.get(person.name)||0)+1);
 for(const person of people.values()){
  if(counts.get(person.name)>1&&person.profile)person.name+=' · '+(person.profile.employeeNo||person.value);
 }
 return {tasks,people:Array.from(people.values())};
}
function productiveEmployeeMatches(task,value){
 const ids=productiveAssigneeIds(task);
 return ids.length?ids.includes(value):value==='legacy:'+normalizeStaffName(task.assignee);
}
function renderProductiveRunningTasks(key){
if(window.MoshPermissions38?.ownTasksOnly?.(key))return window.MoshPermissions38.renderMine(key);
const cfg=getProductiveConfig(key);if(!cfg)return;const box=document.getElementById(cfg.workspaceId);if(!box)return;setProductiveTopTab(key,'running');
const manager=productiveTaskManager(key);
const kind=productiveRunningTaskKind(key,manager),personal=kind==='personal';
const includeUnassigned=!manager&&((key==='marketing'&&canViewUnassignedMarketingTasks())||canViewUnassignedProductionTasks(key,cfg.department));
const list=manager?productiveManagerList(cfg.department,manager,personal):null;
const departmentTasks=list?[]:(state.salesTasks||[]).filter(t=>t.department===cfg.department);
const teams=!list&&window.MoshAuth37?.canModule(key,'assign','work')?productiveDepartmentTeams(departmentTasks):null;
const groupedIds=new Set(teams?.grouped.flatMap(team=>team.teamMembers.map(member=>String(member.id))));
const all=productiveWithParentTitles(list?list.tasks:departmentTasks.filter(t=>{
 if(t.status!=='in_progress'||t.deletedAt||t.archivedAt||groupedIds.has(String(t.id))||(!productiveTaskHasAssignment(t)&&teams?.replacedIds.has(String(t.id))))return false;
 return productiveTaskHasAssignment(t)||includeUnassigned;
}).concat(teams?.grouped || []));
const filters=getProductiveRunningFilters(key,kind),people=list?list.people:getProductiveTeamPeople(key);
const employee=people.some(person=>(person.value??person.name)===filters.employee)?filters.employee:'all';
const status=filters.status||'all',customer=filters.customer||'',subtasksOnly=!!filters.subtasksOnly;
const selected=all.filter(task=>(!customer||productiveTaskCustomer(task)===customer)
 && (!subtasksOnly||productiveIsSubtask(task))
 && (employee==='all'||(manager?productiveEmployeeMatches(task,employee):(task.teamMembers||[task]).some(member=>normalizeStaffName(member.assignee)===employee)))
 && productiveTaskMatchesState(task,status));
const pageKey=productiveRunningPage(key,kind);const result=filterAndPageAppList(pageKey,selected,t=>[t.taskNo,t.number,t.title,t.customer,t.assignee,t.dueDate,productiveTaskStateLabel(t),t.parentTaskTitle,
 ...(t.teamMembers||[]).flatMap(member=>[member.taskNo,member.number,member.assignee,productiveTaskStateLabel(member)])
].join(' '));const counts={all:all.length,new:all.filter(t=>productiveTaskHasAssignment(t)&&productiveTaskMatchesState(t,'new')).length,working:all.filter(t=>productiveTaskHasAssignment(t)&&productiveTaskMatchesState(t,'working')).length,revision:all.filter(t=>productiveTaskHasAssignment(t)&&productiveTaskMatchesState(t,'revision')).length,review:all.filter(t=>productiveTaskHasAssignment(t)&&productiveTaskMatchesState(t,'review')).length
};box.innerHTML=`
  <div class="design-board-head">
   <div>
    <h2>${personal?taskViewMarkup('المهام الموكلة إليك','Your assigned tasks')
      :taskViewMarkup('مهام قسم '+cfg.label,taskViewDepartmentEnglish(cfg.label)+' tasks')}</h2>
    <div class="muted">${personal?taskViewMarkup('هنا مهامك الرئيسية والفرعية في هذا القسم.','Your main tasks and subtasks in this department.')
      :manager?taskViewMarkup('تابع مهام الفريق أو اختر اسم موظف لعرض مهامه.','View all assigned tasks or filter by employee.')
      :taskViewMarkup(includeUnassigned?"تظهر المهام الموزعة وغير الموزعة للمخوّلين بالتوزيع، مع متابعة العمل حسب الحالة.":"تظهر المهام الموزعة حسب حالة المهمة وحمل كل موظف.")}</div>
   </div>
   ${!personal&&key==='marketing'&&window.MoshTaskInbox49?.canTrackMarketing?.()?'<button type="button" class="btn r35-ui-navigation" data-mr49-list="tracking"><span data-mosh-language-label="Track marketing tasks"><span data-mosh-arabic-source>متابعة مهام التسويق</span></span></button>':''}
  </div>

  ${personal?'':`<details class="r38-task-insights"><summary aria-label="فتح ملخص المهام وتوزيعها" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;فتح ملخص المهام وتوزيعها&quot;,&quot;Open task summary and assignment&quot;]}"><span data-mosh-language-label="Task summary and assignment"><span data-mosh-arabic-source>ملخص المهام وتوزيعها</span></span> <span class="r38-chevron" aria-hidden="true">⌄</span></summary><div class="r38-insights-body"><div class="design-report-grid">
   <div class="design-report-card"><div class="label">${taskViewMarkup(includeUnassigned?"إجمالي مهام القسم":"إجمالي المهام الموزعة")}</div><div class="value">${counts.all}</div></div>
   <div class="design-report-card"><div class="label"><span data-mosh-language-label="Awaiting Start"><span data-mosh-arabic-source>بانتظار البدء</span></span></div><div class="value">${counts.new}</div></div>
   <div class="design-report-card"><div class="label"><span data-mosh-language-label="In progress or being revised"><span data-mosh-arabic-source>قيد العمل / التعديل</span></span></div><div class="value">${counts.working+counts.revision}</div></div>
   <div class="design-report-card"><div class="label"><span data-mosh-language-label="Awaiting Manager Review"><span data-mosh-arabic-source>بانتظار مراجعة المدير</span></span></div><div class="value">${counts.review}</div></div>
  </div>

  ${productiveTeamReportHtml(key,all.flatMap(task=>task.teamMembers?.filter(member=>member.status==='in_progress')||task),people)}</div></details>`}

  <div class="panel">
   <div class="design-running-filter" data-manager-tasks>
    ${personal?'':`<div class="filter-field">
     <label for="productiveEmployeeFilter_${key}"><span data-mosh-language-label="Employee"><span data-mosh-arabic-source>الموظف</span></span></label>
     <select id="productiveEmployeeFilter_${key}" onchange="setProductiveRunningFilter('${key}','employee',this.value)">
      <option value="all"${window.MoshLanguage?.translatedAttributes("label","كل الفريق",null,"All staff")??""}>كل الفريق</option>
      ${people.map(p=>`<option value="${esc(p.value??p.name)}" ${employee===(p.value??p.name)?'selected':''}${taskViewAssigneeOptionAttributes(p)}>${esc(p.name)}${p.isManager?' — مدير القسم':''}</option>`).join('')}
     </select>
    </div>`}
    <div class="filter-field">
     <label for="productiveCustomerFilter_${key}"><span data-mosh-language-label="Customer"><span data-mosh-arabic-source>العميل</span></span></label>
     <select id="productiveCustomerFilter_${key}" onchange="setProductiveRunningFilter('${key}','customer',this.value)">
      ${productiveCustomerOptions(all,customer)}
     </select>
    </div>
    <div class="filter-field">
     <label for="productiveStatusFilter_${key}"><span data-mosh-language-label="Task status"><span data-mosh-arabic-source>حالة المهمة</span></span></label>
     <select id="productiveStatusFilter_${key}"${manager?' data-mosh-select-search="off"':''} onchange="setProductiveRunningFilter('${key}','status',this.value)">
      <option value="all"${window.MoshLanguage?.translatedAttributes("label","كل الحالات",null)??""} ${status==='all'?'selected':''}>كل الحالات</option>
      ${includeUnassigned?`<option value="unassigned"${window.MoshLanguage?.translatedAttributes("label","بانتظار التوزيع",null)??""} ${status==='unassigned'?'selected':''}>بانتظار التوزيع</option>`:''}
      <option value="new"${window.MoshLanguage?.translatedAttributes("label","بانتظار البدء",null)??""} ${status==='new'?'selected':''}>بانتظار البدء</option>
      <option value="working"${window.MoshLanguage?.translatedAttributes("label","قيد العمل",null)??""} ${status==='working'?'selected':''}>قيد العمل</option>
      <option value="revision"${window.MoshLanguage?.translatedAttributes("label","معادة للمتابعة",null,"Returned for follow-up")??""} ${status==='revision'?'selected':''}>معادة للمتابعة</option>
      ${manager||all.some(t=>productiveTaskMatchesState(t,'opinion'))?`<option value="opinion"${window.MoshLanguage?.translatedAttributes("label","إبداء الرأي",null,"Feedback requested")??""} ${status==='opinion'?'selected':''}>إبداء الرأي</option>`:''}
      ${personal?'':`<option value="finished"${window.MoshLanguage?.translatedAttributes("label","منتهية",null)??""} ${status==='finished'?'selected':''}>منتهية</option>`}
     </select>
    </div>
    ${productiveSubtaskToggle(subtasksOnly)}
   </div>

   ${customer&&!result.total?taskCustomerHeading(customer):''}
   ${customer&&result.total?productiveCustomerTaskCard(customer,result.items,task=>task.followUpWaiting?'':(personal?'':task.teamMembers?productiveTeamMemberButtons(key,task):departmentAssignmentButtons(key,task))+(window.MoshAuth37?.canModule?.(key,'details','work')?`<button type="button" class="btn" onclick="openProductiveTaskDetails('${key}',${MoshTaskUI.arg(task.id)},'running')">${taskViewMarkup("فتح التفاصيل")}</button>`:''),result.start):result.total?`<table class="list-table" data-task-sequence${manager?' data-manager-tasks':''}>
    <thead><tr><th scope="col"><span data-mosh-language-label="Order"><span data-mosh-arabic-source>تسلسل</span></span></th><th class="mt54-reference" hidden aria-hidden="true"><span data-mosh-language-label="Task No."><span data-mosh-arabic-source>رقم المهمة</span></span></th><th><span data-mosh-language-label="Task"><span data-mosh-arabic-source>المهمة</span></span></th><th><span data-mosh-language-label="Customer"><span data-mosh-arabic-source>العميل</span></span></th>${personal?'':`<th>${taskViewMarkup("الموظف","Employee")}</th>`}<th><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة</span></span></th><th><span data-mosh-language-label="Due Date"><span data-mosh-arabic-source>الموعد</span></span></th></tr></thead>
    <tbody>
     ${result.items.map((t,index)=>`<tr class="data"${t.teamMembers?` data-team-distribution="${esc(t.id)}"`:''}${!t.followUpWaiting&&window.MoshAuth37?.canModule?.(key,'details','work')?` onclick="openProductiveTaskDetails('${key}',${MoshTaskUI.arg(t.id)},'running')"`:''}>
      <td>${result.start+index+1}</td><td class="mt54-reference" hidden aria-hidden="true">${esc(t.taskNo||t.number)}</td>
      <td class="mt54-task-name">${MoshTaskUI.titleHtml?.(t)??esc(t.title||'-')}${t.teamMembers?'':sharedDepartmentLabel(t)||productiveParentLine(t)}</td>
      <td class="mt54-client-name">${esc(t.customer||'-')}</td>
      ${personal?'':`<td class="productive-assignee">${t.teamMembers?productiveTeamMemberButtons(key,t):(t.assignee?esc(t.assignee):productiveTaskHasAssignment(t)?'—':taskViewMarkup("غير موزعة"))} ${departmentAssignmentButtons(key,t)}</td>`}
      <td>${t.teamMembers?`<span class="workflow-status working">${taskViewMarkup('تم التوزيع','Assigned to Team')}</span>`:`<span class="workflow-status ${workflowStatusClass(t)}"><span class="design-state-dot ${productiveTaskStateKey(t)}"></span>${taskViewMarkup(!productiveTaskHasAssignment(t)?"بانتظار التوزيع":productiveTaskStateLabel(t))}</span>`}</td>
      <td>${esc(t.dueDate||'-')}</td>
     </tr>`).join('')}
    </tbody>
   </table>`:`<div class="empty">${personal&&!all.length?taskViewMarkup('لا توجد مهام موكلة إليك في هذا القسم حالياً.','You have no assigned tasks in this department right now.'):taskViewMarkup('لا توجد مهام مطابقة لهذه الفلاتر.','No tasks match these filters.')}</div>`}

   ${appListPagerHtml(pageKey,result,{placeholder:personal?'بحث بالمهمة أو العميل...':'بحث بالمهمة أو العميل أو الموظف...'})}
  </div>`;
 box.querySelector?.('[data-subtasks-only]')?.addEventListener('click',()=>{
  setProductiveRunningFilter(key,'subtasksOnly',!subtasksOnly);
  box.querySelector('[data-subtasks-only]')?.focus({preventScroll:true});
 });
}
function openProductiveTaskDetails(key,id,mode){const cfg=getProductiveConfig(key);if(!cfg)return;productiveTaskViewModes[key]=mode==='running'?'running':'distribution';activeTaskViewContext={source:'department',containerId:cfg.workspaceId,department:cfg.department,productiveKey:key,productiveMode:productiveTaskViewModes[key]
};openTaskDetails(id);}
function getProductiveContext(containerId,department=''){return Object.entries(PRODUCTIVE_DEPARTMENTS).find(([,cfg])=>
cfg.workspaceId===containerId &&(!department||cfg.department===department)
)?.[0]||'';}
function refreshProductiveDepartmentAfterAction(containerId,department){const key=getProductiveContext(containerId,department);if(!key)return false;refreshProductiveView(key);return true;}
function openDesignDistributionPage(){return openProductiveDistributionPage('design')}
function openDesignRunningTasksPage(){return openProductiveRunningTasksPage('design')}
function renderDesignDistributionBoard(){return renderProductiveDistributionBoard('design')}
function renderDesignRunningTasks(){return renderProductiveRunningTasks('design')}
function openDesignTaskDetails(id,mode){return openProductiveTaskDetails('design',id,mode||productiveTaskViewModes.design)}
function renderDepartmentTasks(department,containerId){const box=document.getElementById(containerId);if(!box)return;const activeTasks=(state.salesTasks||[]).filter(t=>t.department===department&&t.status==='in_progress');
 const search=box.querySelector('.app-list-search');
 const selection=search&&document.activeElement===search?[search.selectionStart,search.selectionEnd]:null;
 const key='dept|'+containerId+'|'+encodeURIComponent(department);
 const listState=getAppListState(key);
 const owner=MoshApi.user?.id;
 if(listState.owner!==owner)Object.assign(listState,{owner,page:1,customer:'',search:''});
 const customer=listState.customer||'';
 const scoped=customer?activeTasks.filter(t=>productiveTaskCustomer(t)===customer):activeTasks;
 const counts={all:scoped.length,new:scoped.filter(t=>departmentTaskBucket(t)==='new').length,working:scoped.filter(t=>departmentTaskBucket(t)==='working').length,review:scoped.filter(t=>departmentTaskBucket(t)==='review').length
};const filter=departmentTaskFilters[containerId]||'all';const filtered=filter==='all'?scoped:scoped.filter(t=>departmentTaskBucket(t)===filter);
 const result=filterAndPageAppList(key,filtered,t=>[t.taskNo,t.number,t.title,t.customer,t.assignee,t.parentTaskTitle,workflowEmployeeLabel(t),t.reviewManager
].join(' '));const manager=getDepartmentManager(department,'work');const kpi=(id,label,count)=>`<div class="workflow-kpi ${filter===id?'active':''}" onclick="setDepartmentTaskFilter('${department}','${containerId}','${id}')"><div class="muted">${taskViewMarkup(label)}</div><div class="n">${count}</div></div>`;box.innerHTML=`
  <div class="workflow-manager-strip">
   <div><b><span data-mosh-language-label="Manager"><span data-mosh-arabic-source>مدير</span></span> ${taskViewDepartmentMarkup(departmentDisplayName(department))} <span data-mosh-language-label="and dashboard owner:"><span data-mosh-arabic-source>والمسؤول عن اللوحة:</span></span></b> ${manager?`<span style="color:var(--gold);font-weight:900">${esc(manager.name)}</span>`:'<span class="muted"><span data-mosh-language-label="Human Resources has not set this yet"><span data-mosh-arabic-source>غير محدد بعد من الموارد البشرية</span></span></span>'}</div>
   <div class="muted"><span data-mosh-language-label="This person assigns the task, completes it, returns it for revision, transfers it, or closes it."><span data-mosh-arabic-source>هو المسؤول عن توزيع المهمة أو تنفيذها بنفسه أو إعادتها للتعديل أو ترحيلها أو إنهائها.</span></span></div>
  </div>

  <div class="workflow-kpis">
   ${kpi('all','كل المهام',counts.all)}
   ${kpi('new','مهمة جديدة',counts.new)}
   ${kpi('working','قيد العمل',counts.working)}
   ${kpi('review','للتعديل أو للترحيل',counts.review)}
  </div>

  <div class="panel">
   ${taskCustomerTools(key,activeTasks.map(productiveTaskCustomer),customer,'بحث ضمن مهام القسم...')}
   ${result.total?`<div class="task-customer-table"><table class="list-table">
    <thead>
     <tr><th class="mt54-reference" hidden aria-hidden="true"><span data-mosh-language-label="Task No."><span data-mosh-arabic-source>رقم المهمة</span></span></th><th><span data-mosh-language-label="Task title"><span data-mosh-arabic-source>عنوان المهمة</span></span></th>${customer?'':'<th>'+taskViewMarkup('العميل','Customer')+'</th>'}<th><span data-mosh-language-label="Responsible for"><span data-mosh-arabic-source>المسؤول عنها</span></span></th><th><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة</span></span></th><th><span data-mosh-language-label="Direct Manager"><span data-mosh-arabic-source>المدير المباشر</span></span></th></tr>
    </thead>
    <tbody>
     ${result.items.map(t=>`<tr class="data" onclick="openDepartmentTaskDetails(${MoshTaskUI.arg(t.id)},'${containerId}','${department}')">
      <td class="mt54-reference" hidden aria-hidden="true">${esc(t.taskNo||t.number)}</td>
      <td class="mt54-task-name">${MoshTaskUI.titleHtml?.(t)??esc(t.title)}${t.parentTaskId?` <span class="muted">— ${esc(t.parentTaskTitle||'-')}</span>`:''}</td>
      ${customer?'':`<td class="mt54-client-name">${esc(t.customer||'-')}</td>`}
      <td>${t.assignee||manager?.name?esc(t.assignee||manager.name):taskViewMarkup("مدير القسم")}</td>
      <td><span class="workflow-status ${workflowStatusClass(t)}">${taskViewMarkup(workflowEmployeeLabel(t))}</span></td>
      <td>${esc(getDirectManagerName(t.assignee,t.department)||t.reviewManager||'-')}</td>
     </tr>`).join('')}
    </tbody>
   </table></div>`:'<div class="empty"><span data-mosh-language-label="There are no tasks in this category."><span data-mosh-arabic-source>لا يوجد مهام ضمن هذا التصنيف.</span></span></div>'}
   ${appListPagerHtml(key,result,{search:false})}
  </div>`;
 bindTaskCustomerFilter(box,key);
 if(selection){
  const next=box.querySelector('.app-list-search');
  next.focus({preventScroll:true});
  next.setSelectionRange(...selection);
 }
}
function openDepartmentTaskDetails(id,containerId,department){const productiveKey=getProductiveContext(containerId,department);if(productiveKey){openProductiveTaskDetails(productiveKey,id,productiveTaskViewModes[productiveKey]);return;}
activeTaskViewContext={source:containerId==='allTasksContainer'?'all':'department',containerId:containerId||'allTasksContainer',department:department||''
};openTaskDetails(id);}
function updateManagerTaskMeta(id,containerId,department){const t=(state.salesTasks||[]).find(x=>String(x.id)===String(id));if(!t||t.status!=='in_progress')return;const due=document.getElementById('managerDueDate_'+id)?.value||'';if(window.MoshDeadline34&&!window.MoshDeadline34.ready('managerDueDate_'+id))return;const dueRule=window.MoshDeadline34?.ruleFor('managerDueDate_'+id,t)||null;if(due===t.dueDate&&JSON.stringify(dueRule)===JSON.stringify(t.dueRule||null))return;pushAppUndo();t.dueDate=due;t.dueRule=dueRule;t.history=t.history||[];t.history.push({text:'تم تعديل موعد المهمة.',time:activityTimestamp(),by:currentUserDisplayName()});save();}
function transferDepartmentTask(id,containerId,oldDepartment){return managerTransferTask(id,containerId,oldDepartment)}
function finishDepartmentTask(id,containerId,department){return managerFinishAndInvoice(id,containerId,department)}
let activeTaskViewContext={source:'all',containerId:'allTasksContainer',department:''};
let allTasksRequest;
// Linked records share the task detail renderer, never the department list or its navigation.
function syncGeneralTaskView(event) {
  const view = document.getElementById('tasksApp');
  const allowed = canOpenGeneralTaskList();
  if (!view) return false;
  const toolbar = view.querySelector(':scope > .toolbar');
  if (allowed) {
    if (toolbar && !view.classList.contains('auth38-task-only')) toolbar.style.removeProperty('display');
    return true;
  }
  const box = document.getElementById('allTasksContainer');
  const wasPersonal = view.classList.contains('auth38-task-only');
  if (wasPersonal) window.MoshPermissions38?.restore('tasks');
  const host = document.getElementById('auth38EmployeeTasksHost_tasks');
  if (host?.childElementCount) host.replaceChildren();
  if (toolbar) toolbar.style.setProperty('display','none','important');
  const wasList = box?.dataset.taskPageView === 'list';
  if (wasList || (!event && box)) {
    allTasksRequest?.abort();
    box.replaceChildren();
    box.removeAttribute('aria-busy');
    delete box.dataset.taskPageView;
    delete box.dataset.taskPageDetailId;
  }
  if (event && (wasList || wasPersonal) && view.classList.contains('active')) goApp('dashboard',null,false);
  return false;
}
document.addEventListener('mosh:permissions-applied', syncGeneralTaskView);
document.addEventListener('mosh:section-enter', event => {
  if (event.detail.app !== 'tasks') allTasksRequest?.abort();
});
function startAllTasksRequest() {
  allTasksRequest?.abort();
  allTasksRequest = new AbortController();
  return allTasksRequest.signal;
}
function allTasksActive(signal) {
  return !signal.aborted && document.getElementById('tasksApp')?.classList.contains('active');
}
function allTasksFeedback(box, message) {
  let feedback = box.querySelector('[data-task-page-feedback]');
  if (!feedback && message) {
    feedback = document.createElement('p');
    feedback.dataset.taskPageFeedback = '';
    feedback.setAttribute('role', 'status');
    box.prepend(feedback);
  }
  if (!message) feedback?.remove();
  else if (window.MoshLanguage) window.MoshLanguage.setText(feedback, message);
  else feedback.textContent = message;
}
// A shared assignment is a child for navigation and cancellation, but is not
// a billable package item. Keep the accounting getSubTasks filter separate.
function taskBoardChildren(parentId, family) {
  return family.filter(row => row.parentTaskId != null && String(row.parentTaskId) === String(parentId)
    && String(row.id) !== String(parentId) && !row.deletedAt && !['cancelled','canceled'].includes(row.status));
}
function isTaskBoardDetail() {
  return activeTaskViewContext?.source === 'all' && activeTaskViewContext.containerId === 'allTasksContainer'
    && canOpenGeneralTaskList() && MoshApi.user?.canTrackCompanyTasks !== true
    && document.getElementById('tasksApp')?.classList.contains('active');
}
function taskBoardWorkspace(id) {
  if (!isTaskBoardDetail()) return null;
  const box = document.getElementById('allTasksContainer');
  if (box?.dataset.taskPageView !== 'detail' || box.dataset.taskPageDetailId !== String(id)) return null;
  const detail = document.getElementById('subTaskDetailsWorkspace');
  const scope = detail?.nextElementSibling === box ? detail : box;
  return [...scope.querySelectorAll('.mw08-workspace')].find(row => row.dataset.taskId === String(id));
}
function taskBoardChildList(children) {
  return '<div class="task-board-children">'+children.map(child=>{
    const status = companyTaskStatusMarkup(child) || taskViewMarkup(workflowEmployeeLabel(child));
    const info = [child.sharedDepartment || child.department,child.assignee].filter(Boolean).map(esc).join(' · ');
    return `<div class="task-board-child">
      <div><div class="mt54-task-name">${MoshTaskUI.titleHtml(child)}</div>
       <div class="task-board-child-meta"><span data-mosh-record>${info}</span>${status}</div></div>
      <button type="button" class="btn r35-ui-navigation" data-board-child="${esc(child.id)}" data-board-parent="${esc(child.parentTaskId)}">
       ${taskViewMarkup('فتح المهمة','Open task')}</button>
    </div>`;
  }).join('')+'</div>';
}
function taskBoardChildrenPanel(task) {
  if (!isTaskBoardDetail()) return '';
  const ids = activeTaskViewContext.familyIds;
  const rows = taskBoardChildren(task.id,(state.salesTasks || []).filter(t=>!ids || ids.has(String(t.id))));
  if (task.parentTaskId && !rows.length) return '';
  const progress = getSubTaskProgress(task.id,rows);
  return `<section class="panel" data-board-children>
    <div class="toolbar"><h3>${taskViewMarkup('المهام الفرعية','Subtasks')} (${rows.length})</h3>
    ${task.parentTaskId ? '' : `<button type="button" class="btn primary" onclick="openSubTaskModal(${MoshTaskUI.arg(task.id)})">${taskViewMarkup('+ إضافة مهمة فرعية')}</button>`}</div>
    ${rows.length ? taskBoardChildList(rows) : `<div class="empty">${taskViewMarkup('لا توجد مهام فرعية حالياً.','No current subtasks.')}</div>`}
    ${progress.total ? `<div class="mw08-package-info">${taskViewMarkup('المهام الفرعية المكتملة','Completed subtasks')} <bdi dir="ltr">${progress.done} / ${progress.total}</bdi></div>` : ''}
  </section>`;
}
async function openTaskDetailsFromAll(id, context = {}, expectedParent = null) {
  const box = document.getElementById('allTasksContainer');
  if (!box || !document.getElementById('tasksApp')?.classList.contains('active')) return false;
  const priorView = box.dataset.taskPageView;
  if (priorView === 'list') box.replaceChildren();
  const signal = startAllTasksRequest();
  box.dataset.taskPageView = 'opening';
  box.setAttribute('aria-busy', 'true');
  allTasksFeedback(box, 'جارٍ تحميل تفاصيل المهمة…');
  try {
    const loaded = await MoshApi.hydrateTaskFamily(id, {signal, returnFamily:true});
    if (!allTasksActive(signal)) return false;
    if (!loaded) throw new Error('احفظ التعديلات المفتوحة ثم أعد فتح المهمة.');
    const familyIds = Array.isArray(loaded) ? new Set(loaded.map(t=>String(t.id))) : null;
    const selected = familyIds && loaded.find(t=>String(t.id)===String(id));
    if (expectedParent != null && (!isTaskBoardDetail() || !familyIds?.has(String(expectedParent))
        || !taskBoardChildren(expectedParent,loaded).includes(selected))) {
      throw new Error('تغيّر ارتباط المهمة الفرعية أو لم تعد متاحة. حدّث المهمة الرئيسية.');
    }
    activeTaskViewContext = {source:'all', containerId:'allTasksContainer', department:'', ...context, familyIds};
    box.dataset.taskPageView = 'detail';
    allTasksFeedback(box, '');
    const childView = context.boardPath && isTaskBoardDetail() && selected?.parentTaskId
      && familyIds.has(String(selected.parentTaskId));
    if ((childView ? openSubTaskDetails(id,selected.parentTaskId) : openTaskDetails(id)) === false) {
      box.dataset.taskPageView = priorView === 'detail' ? 'detail' : 'list';
      if (priorView !== 'detail') renderAllTasks();
      return false;
    }
    box.dataset.taskPageDetailId = String(id);
    if (context.boardPath) {
      const stage = childView ? document.getElementById('subTaskDetailsWorkspace') : box;
      if (stage) {
        stage.style.scrollMarginTop = ((document.querySelector('.topbar')?.offsetHeight || 0) + 12)+'px';
        stage.scrollIntoView({block:'start'});
      }
    }
    return true;
  } catch (error) {
    if (allTasksActive(signal)) {
      box.dataset.taskPageView = priorView === 'detail' ? 'detail' : 'list';
      if (!box.childElementCount || box.childElementCount === 1 && box.firstElementChild.hasAttribute('data-task-page-feedback')) {
        renderAllTasks();
        MoshApi.showError(error);
      } else allTasksFeedback(box, error.message || 'تعذّر تحميل تفاصيل المهمة.');
    }
    return false;
  } finally {
    if (!signal.aborted) box.removeAttribute('aria-busy');
  }
}
function fullTaskBackAction(){const ctx=activeTaskViewContext||{};if(ctx.returnTo==='adminTasks')return 'MoshR29.returnToAdminTasks()';if(ctx.source==='workproof'){return 'openWorkProofAdmin()';}
if(ctx.source==='accountingPackages'){return `openAppWith('accounting',()=>openAccountingSection('packages'))`;}
if(ctx.source==='department'&&ctx.productiveKey){return ctx.productiveMode==='running'
?`openProductiveRunningTasksPage('${String(ctx.productiveKey).replace(/'/g,"\\'")}')`
:`openProductiveDistributionPage('${String(ctx.productiveKey).replace(/'/g,"\\'")}')`;}
if(ctx.source==='department'&&ctx.containerId&&ctx.department){return `renderDepartmentTasks('${String(ctx.department).replace(/'/g,"\\'")}','${String(ctx.containerId).replace(/'/g,"\\'")}')`;}
return 'renderAllTasks()';}
function formatTaskChatTime(value){const raw=String(value||'').trim();const m=raw.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/);if(!m)return{time:'',date:raw};return{time:`${m[4]}:${m[5]}`,date:`${m[3]}/${m[2]}`};}
function taskChatSideMetaHtml(item){const stamp=formatTaskChatTime(item.time||'');return `<div class="task-chat-side-meta" title="${esc(item.by||'-')} · ${esc(item.time||'')}">
  <span class="who">${esc(item.by||'-')}</span>
  ${stamp.time?`<span class="clock">${esc(stamp.time)}</span>`:''}
  ${stamp.date?`<span class="date">${esc(stamp.date)}</span>`:''}
 </div>`;}
function taskChatItemHtml(item,me){const mine=normalizeStaffName(item.by)===normalizeStaffName(me);const isMedia=item.kind==='media'||!!item.attachmentKey;const sideMeta=taskChatSideMetaHtml(item);const withSides=(body)=>mine?`${sideMeta}${body}`:`${body}${sideMeta}`;if(!isMedia){return `<div class="task-chat-row ${mine?'mine':'other'}">
   <div class="task-chat-line">
    ${withSides(`<div class="task-chat-bubble">${esc(item.text||'')}</div>`)}
   </div>
  </div>`;}
const type=String(item.mediaType||'').toLowerCase();const kind=attachmentKind(type);const preview=(kind==='image'&&item.previewDataUrl)
?`<img class="task-chat-thumb" src="${esc(item.previewDataUrl)}" alt="${esc(item.name||'صورة')}" loading="eager" onclick="openTaskChatImage(this.src,this.alt)">`
:'<div class="task-chat-media-loading"><span data-mosh-language-label="Loading attachment…"><span data-mosh-arabic-source>جارٍ تحميل المرفق...</span></span></div>';const body=`<div class="task-chat-bubble task-chat-media-bubble">
   <div class="task-chat-media"
        data-task-chat-media-key="${esc(item.attachmentKey||'')}"
        data-task-chat-media-kind="${kind}"
        data-task-chat-media-name="${esc(item.name||'مرفق')}"
        data-task-chat-has-preview="${item.previewDataUrl?'1':'0'}">
    ${preview}
   </div>
   <div class="task-chat-file-name">${esc(item.name||'مرفق')}</div>
  </div>`;return `<div class="task-chat-row ${mine?'mine':'other'}">
  <div class="task-chat-line">${withSides(body)}</div>
 </div>`;}
function taskRunningChatHtml(t){const messages=Array.isArray(t.workChat)?t.workChat:[];const me=currentUserDisplayName();return `<div class="task-running-chat">
  <div class="task-running-thread" id="taskChatThread_${t.id}">
   ${messages.length
?messages.map(m=>taskChatItemHtml(m,me)).join('')
:'<div class="task-running-empty"><span data-mosh-language-label="Start the task conversation."><span data-mosh-arabic-source>ابدأ المحادثة على المهمة.</span></span></div>'}
  </div>

  <div class="task-chat-composer">
   <div class="task-chat-media-actions">
    <button type="button" class="attachment-icon-btn" title="إضافة مرفق" aria-label="إضافة مرفق" onclick="document.getElementById(${MoshTaskUI.arg('taskChatAttachment_'+t.id)}).click()" data-mosh-language-attributes="{&quot;title&quot;:[&quot;إضافة مرفق&quot;,&quot;Add Attachment&quot;],&quot;aria-label&quot;:[&quot;إضافة مرفق&quot;,&quot;Add Attachment&quot;]}">
     <svg viewBox="0 0 24 24" aria-hidden="true" class="attach-svg">
      <path d="M8.5 12.8l6.1-6.1a3.2 3.2 0 0 1 4.5 4.5l-7.8 7.8a5 5 0 0 1-7.1-7.1l8-8"></path>
     </svg>
    </button>
    <button type="button" class="attachment-icon-btn voice-icon-btn" id="taskChatVoiceBtn_${t.id}" title="تسجيل صوت" onclick="toggleTaskChatVoice(${MoshTaskUI.arg(t.id)})" data-mosh-language-attributes="{&quot;title&quot;:[&quot;تسجيل صوت&quot;,&quot;Record Audio&quot;]}">
     <svg viewBox="0 0 24 24" aria-hidden="true" class="attach-svg" id="taskChatVoiceSvg_${t.id}">
      <rect x="9" y="3.5" width="6" height="11" rx="3"></rect>
      <path d="M6.5 11.5a5.5 5.5 0 0 0 11 0"></path>
      <path d="M12 17v3.5"></path>
      <path d="M9 20.5h6"></path>
     </svg>
    </button>
    <input id="taskChatAttachment_${t.id}" type="file" multiple hidden onchange="addTaskChatMedia(${MoshTaskUI.arg(t.id)},this.files);this.value=''">
   </div>

   <textarea class="task-chat-input" id="taskChatInput_${t.id}" placeholder="اكتب رسالة..." onkeydown="taskChatKeydown(event,${MoshTaskUI.arg(t.id)})" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;اكتب رسالة...&quot;,&quot;Write a message…&quot;]}"></textarea>
   <button type="button" class="btn primary task-chat-send" onclick="sendTaskChatMessage(${MoshTaskUI.arg(t.id)})"><span data-mosh-language-label="Send"><span data-mosh-arabic-source>إرسال</span></span></button>
  </div>
 </div>`;}
function taskChatKeydown(event,taskId){if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();sendTaskChatMessage(taskId);}
}
function sendTaskChatMessage(taskId){const task=(state.salesTasks||[]).find(t=>String(t.id)===String(taskId));const input=document.getElementById('taskChatInput_'+taskId);if(!task||!input)return;const text=String(input.value||'').trim();if(!text)return;pushAppUndo();task.workChat=Array.isArray(task.workChat)?task.workChat:[];task.workChat.push({id:'MSG/'+Date.now()+'/'+Math.random().toString(36).slice(2,7),kind:'text',text,by:currentUserDisplayName(),time:activityTimestamp()
});save();refreshTaskChatView(taskId);}
function refreshTaskChatView(taskId){const task=(state.salesTasks||[]).find(t=>String(t.id)===String(taskId));if(!task)return;if(task.parentTaskId)openSubTaskDetails(task.id,task.parentTaskId);else openTaskDetails(task.id);}
function fileAsDataUrl(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||''));reader.onerror=()=>reject(reader.error||new Error('تعذر قراءة الصورة'));reader.readAsDataURL(file);});}
async function makeTaskImagePreview(file){if(!file||attachmentKind(file.type||'')!=='image')return '';try{const raw=await fileAsDataUrl(file);const img=await new Promise((resolve,reject)=>{const el=new Image();el.onload=()=>resolve(el);el.onerror=()=>reject(new Error('تعذر فتح الصورة'));el.src=raw;});const max=260;const iw=img.naturalWidth||img.width||1;const ih=img.naturalHeight||img.height||1;const scale=Math.min(1,max/Math.max(iw,ih));const w=Math.max(1,Math.round(iw*scale));const h=Math.max(1,Math.round(ih*scale));const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d');if(!ctx)return raw.length<900000?raw:'';ctx.drawImage(img,0,0,w,h);return canvas.toDataURL('image/jpeg',.56);}catch(e){try{if((file.size||0)<=700000)return await fileAsDataUrl(file);}catch(_e){}
return '';}
}
async function addTaskChatMedia(taskId,files){if(!window.MoshUpload31){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('لم يكتمل تحميل خدمة المرفقات. حدّث الصفحة.'))??(window.MoshLanguage.uiCaption('لم يكتمل تحميل خدمة المرفقات. حدّث الصفحة.',"The attachment service is not fully uploaded.")))):(window.MoshLanguage?.english('لم يكتمل تحميل خدمة المرفقات. حدّث الصفحة.') ?? 'لم يكتمل تحميل خدمة المرفقات. حدّث الصفحة.'))));return;}return window.MoshUpload31.addTaskFiles(taskId,files);}
let taskChatRecorder=null;let taskChatVoiceChunks=[];let taskChatVoiceStream=null;let taskChatVoiceTaskId=null;async function toggleTaskChatVoice(taskId){if(taskChatRecorder&&taskChatVoiceTaskId===taskId&&taskChatRecorder.state==='recording'){taskChatRecorder.stop();return;}
if(taskChatRecorder&&taskChatRecorder.state==='recording'){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('هناك تسجيل صوتي آخر قيد التشغيل.'))??(window.MoshLanguage.uiCaption('هناك تسجيل صوتي آخر قيد التشغيل.',"There's another audio recording on the run.")))):(window.MoshLanguage?.english('هناك تسجيل صوتي آخر قيد التشغيل.') ?? 'هناك تسجيل صوتي آخر قيد التشغيل.'))));return;}
if(!window.isSecureContext||!navigator.mediaDevices||typeof navigator.mediaDevices.getUserMedia!=='function'){showMicRequirement();return;}
try{taskChatVoiceStream=await navigator.mediaDevices.getUserMedia({audio:true,video:false});taskChatVoiceChunks=[];taskChatVoiceTaskId=taskId;const mime=getVoiceMimeType();taskChatRecorder=new MediaRecorder(taskChatVoiceStream,mime?{mimeType:mime}:{});taskChatRecorder.ondataavailable=e=>{if(e.data&&e.data.size)taskChatVoiceChunks.push(e.data);};taskChatRecorder.onstop=async()=>{const currentId=taskChatVoiceTaskId;const finalMime=taskChatRecorder.mimeType||mime||'audio/webm';const blob=new Blob(taskChatVoiceChunks,{type:finalMime});if(taskChatVoiceStream)taskChatVoiceStream.getTracks().forEach(tr=>tr.stop());taskChatVoiceStream=null;taskChatRecorder=null;taskChatVoiceChunks=[];taskChatVoiceTaskId=null;await saveTaskChatVoice(currentId,blob,finalMime);};taskChatRecorder.start(250);const btn=document.getElementById('taskChatVoiceBtn_'+taskId);if(btn)btn.classList.add('voice-recording');}catch(e){taskChatRecorder=null;taskChatVoiceChunks=[];taskChatVoiceTaskId=null;if(taskChatVoiceStream)taskChatVoiceStream.getTracks().forEach(tr=>tr.stop());taskChatVoiceStream=null;alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('تعذر تشغيل المايكروفون.'))??(window.MoshLanguage.uiCaption('تعذر تشغيل المايكروفون.',"You couldn't run the microphone.")))):(window.MoshLanguage?.english('تعذر تشغيل المايكروفون.') ?? 'تعذر تشغيل المايكروفون.'))));}
}
async function saveTaskChatVoice(taskId,blob,mimeType){if(!blob?.size)return;const ext=mimeType.includes('mp4')?'m4a':mimeType.includes('ogg')?'ogg':'webm';return addTaskChatMedia(taskId,[new File([blob],'تسجيل صوتي.'+ext,{type:mimeType})]);}
async function hydrateTaskChatMedia(){
 for(const box of document.querySelectorAll('[data-task-chat-media-key]')){
  if(box.dataset.hydrated==='1')continue;
  box.dataset.hydrated='1';
  box.innerHTML=MoshPreview.actions({key:box.dataset.taskChatMediaKey,name:box.dataset.taskChatMediaName});
 }
}
let taskImageObjectUrl = '';
let taskImageReturnFocus = null;
function ensureTaskImageLightbox(){
 let box = document.getElementById('taskImageLightbox');
 if(box)return box;
 box = document.createElement('dialog');
 box.id = 'taskImageLightbox';
 box.className = 'task-image-lightbox';
 box.innerHTML = '<div class="task-image-lightbox-surface"><button type="button" class="task-image-lightbox-close" aria-label="إغلاق" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;إغلاق&quot;,&quot;Close&quot;]}">×</button><img alt=""></div>';
 if(window.MoshLanguage)window.MoshLanguage.setAttribute(box,'aria-label','معاينة الصورة','Image preview');
 else box.setAttribute('aria-label','معاينة الصورة');
 box.querySelector('button').addEventListener('click',closeTaskChatImage);
 const surface = box.firstElementChild;
 surface.addEventListener('click',event=>{
  if(event.target===surface)closeTaskChatImage();
 });
 box.addEventListener('close',()=>{
  if(box.open)return;
  box.querySelector('img').removeAttribute('src');
  if(taskImageObjectUrl)URL.revokeObjectURL(taskImageObjectUrl);
  taskImageObjectUrl = '';
  if(taskImageReturnFocus?.isConnected)taskImageReturnFocus.focus({preventScroll:true});
  taskImageReturnFocus = null;
 });
 document.body.appendChild(box);
 return box;
}
function openTaskChatImage(source,name,trigger=document.activeElement){
 if(!source)return;
 const box = ensureTaskImageLightbox();
 const img = box.querySelector('img');
 if(taskImageObjectUrl)URL.revokeObjectURL(taskImageObjectUrl);
 taskImageObjectUrl = source instanceof Blob ? URL.createObjectURL(source) : '';
 img.src = taskImageObjectUrl || source;
 if(window.MoshLanguage)window.MoshLanguage.setAttribute(img,'alt',name||'صورة',name||'Image');
 else img.alt = name||'صورة';
 if(!box.open){
  taskImageReturnFocus = trigger;
  box.showModal();
 }
 box.querySelector('button').focus({preventScroll:true});
}
function closeTaskChatImage(){
 const box = document.getElementById('taskImageLightbox');
 if(box?.open)box.close();
}
for(const event of ['mosh:logout-complete','mosh:session-expired'])document.addEventListener(event,closeTaskChatImage);
async function confirmSubTaskCompletion(id,parentId,message){
 try{
  await MoshApi.commitTask(id,t=>{
   if(String(t.parentTaskId)!==String(parentId)||t.status!=='in_progress')throw new Error('تغيّرت حالة المهمة. حدّث القائمة.');
   if(window.MoshTaskFollowUp?.blocksCompletion?.(t)||window.MoshSocialSubtask?.pending?.(t))throw new Error('أكمل مسار المراجعة والاعتماد أولاً.');
   const time=activityTimestamp(),by=currentUserDisplayName();
   closeTaskWorkSession(t,'subtask_completed');
   return {status:'completed',employeeState:'finished',reviewManager:'',returnedForRevision:false,completedAt:time,completedBy:by,workTiming:t.workTiming,history:[...(t.history||[]),{text:message,time,by}]};
  });
 }catch(error){window.MoshUI19?.toast?.(error.status===403?'هذا الحساب غير مخوّل بإنهاء المهمة الفرعية.':error.message||'تعذّر تأكيد إنهاء المهمة الفرعية.');return false;}
 try{await MoshApi.hydrateTaskFamily(parentId);}catch{window.MoshUI19?.toast?.('تم حفظ الإنهاء، وتعذّر تحديث قائمة المهام.');}
 return true;
}
async function managerFinishPackageSubTask(id,parentId,containerId,department){
 const task=(state.salesTasks||[]).find(x=>String(x.id)===String(id));
 if(!task||!await confirmSubTaskCompletion(id,parentId,task.sharedDistributionChild?'اعتمد مدير القسم انتهاء دوره في المهمة المشتركة.':'اعتمد مدير القسم انتهاء الخدمة الفرعية.'))return false;
window.MoshUI19?.toast?.('تم اعتماد وإنهاء الخدمة الفرعية.');if(refreshProductiveDepartmentAfterAction(containerId,department)){return true;}
if(containerId&&document.getElementById(containerId)){renderDepartmentTasks(department,containerId);}
return true;}
function taskManagerStatusBannerHtml(t){
if(window.MoshTaskFollowUp?.opinion?.(t))return '<div class="time-status-banner">'+taskViewMarkup('للاطلاع وإبداء الرأي','Feedback requested')+'</div>';
if(t.pendingManagerDistribution||(!t.assigneeId&&!t.assignee&&t.assignmentMode==='manager'&&t.employeeState==='new'))
 return '<div class="time-status-banner">'+taskViewMarkup('بانتظار التوزيع','Awaiting assignment')+'</div>';
const labels={new:'بانتظار الاستلام',received:'تم استلام المهمة',working:'المهمة قيد العمل',paused:'المهمة متوقفة مؤقتاً',submitted:'بانتظار مراجعة المدير',finished:'منتهية'};const hints={new:'بانتظار الموظف لبدء دورة التنفيذ',received:'تم الاستلام ويمكن بدء احتساب الوقت',working:'الوقت الفعلي قيد الاحتساب الآن',paused:'يمكن المتابعة أو إنهاء المهمة',submitted:'تم إنهاء التنفيذ وإرسالها للمراجعة',finished:t.status==='in_progress'?'انتهى التنفيذ في القسم الحالي':'انتهت دورة التنفيذ'};const st=t.employeeState||'new';const icon=st==='working'?'▶':st==='paused'?'Ⅱ':st==='submitted'?'✓':'◷';return `<div class="time-status-banner"><div class="time-status-icon">${icon}</div><div><b>${taskViewMarkup(labels[st]||workflowEmployeeLabel(t))}</b><span>${taskViewMarkup(hints[st]||'متابعة حالة تنفيذ المهمة')}</span></div></div>`;}
function taskManagerEmployeeCardsHtml(t){const rows=taskEmployeeWorkTotals(t);if(!rows.length)return `<div class="empty" style="padding:14px"><span data-mosh-language-label="No time has been recorded for any employee yet."><span data-mosh-arabic-source>لم يبدأ تسجيل وقت لأي موظف بعد.</span></span></div>`;const assignee=normalizeStaffName(t.assignee||'');return `<div class="time-employee-grid">${rows.map(row=>{const name=normalizeStaffName(row.employeeName||'')||'غير محدد';const current=name===assignee;const active=current&&t.employeeState==='working';const stateText=active?'يعمل الآن':current&&t.employeeState==='paused'?'متوقف مؤقتاً':current&&t.employeeState==='submitted'?'بانتظار المراجعة':'سجل محفوظ';const initial=(name.trim().charAt(0)||'م').toUpperCase();return `<div class="time-employee-card ${current?'active':''}"><div class="time-employee-top"><div class="time-employee-name"><div class="time-employee-avatar">${esc(initial)}</div><b>${esc(name)}</b></div><span class="time-employee-state ${active?'active':''}">${(window.MoshLanguage?window.MoshLanguage.uiHtml(window.MoshLanguage.uiCaption(stateText)):(stateText))}</span></div><div class="time-employee-stats"><div class="time-employee-stat"><div class="label"><span data-mosh-language-label="Total employee time"><span data-mosh-arabic-source>إجمالي وقت الموظف</span></span></div><div class="value" data-task-employee-time="${esc(t.id)}" data-employee-id="${esc(row.employeeId||'')}" data-employee-name="${esc(name)}">${formatTaskWorkDuration(row.workedMs)}</div></div><div class="time-employee-stat"><div class="label"><span data-mosh-language-label="Work sessions"><span data-mosh-arabic-source>عدد جلسات العمل</span></span></div><div class="value">${row.sessionCount}</div></div></div></div>`;}).join('')}</div>`;}
function taskManagerControlsHtml(t,containerId){
if(window.MoshTaskFollowUp?.opinion?.(t))return '';
if(t.pendingManagerDistribution)t={...t,assignee:'',assigneeId:'',employeeState:'new'};
const socialPending=window.MoshSocialSubtask?.pending(t);
const reviewOnly=window.MoshTaskFollowUp?.blocksCompletion?.(t);
const department=t.department||'',manager=getDepartmentManager(department,'work');
const isManagerSelf=t.assignmentMode==='manager_self',waitingManager=t.employeeState==='submitted';
const employeeOptions=departmentAssigneeOptions(department,t.assigneeId,t.assignee);
let execution='';if(t.assignee&&(window.MoshReceiptModel49?MoshReceiptModel49.category(t)==='new':t.employeeState==='new')){execution=`<div class="task-manager-section">
   <div class="task-manager-section-title"><span data-mosh-language-label="Execution"><span data-mosh-arabic-source>التنفيذ</span></span></div>
   <div class="task-manager-row actions-only">
    <button type="button" class="btn primary" onclick="employeeReceiveTask(${esc(JSON.stringify(String(t.id)))},'${containerId}','${department}')">${taskViewMarkup(window.MoshTaskFollowUp?.receiptLabel?.(t)||'استلام المهمة',t.returnedForRevision?'Receive revision':'Receive task')}</button>
   </div>
  </div>`;}else if(t.assignee&&t.employeeState==='received'){execution=`<div class="task-manager-section">
   <div class="task-manager-section-title"><span data-mosh-language-label="Execution"><span data-mosh-arabic-source>التنفيذ</span></span></div>
   <div class="task-manager-row actions-only">
    <button type="button" class="btn primary" onclick="employeeStartTask(${esc(JSON.stringify(String(t.id)))},'${containerId}','${department}')"><span data-mosh-language-label="In progress"><span data-mosh-arabic-source>جارٍ العمل</span></span></button>
   </div>
  </div>`;}else if(t.assignee&&t.employeeState==='working'){execution=`<div class="task-manager-section">
   <div class="task-manager-section-title"><span data-mosh-language-label="Execution"><span data-mosh-arabic-source>التنفيذ</span></span></div>
   <div class="task-manager-row actions-only">
    <button type="button" class="btn" onclick="employeePauseTask(${esc(JSON.stringify(String(t.id)))},'${containerId}','${department}')"><span data-mosh-language-label="Pause"><span data-mosh-arabic-source>إيقاف مؤقت</span></span></button>
    ${reviewOnly?'':`<button type="button" class="btn primary" onclick="employeeSubmitTask(${esc(JSON.stringify(String(t.id)))},'${containerId}','${department}')">${window.MoshTaskInbox49?.needsMarketingApproval?.(t)?taskViewMarkup('إنهاء أو إرسال للنشر','Finish or send for publishing'):'<span data-mosh-language-label="Completed"><span data-mosh-arabic-source>منتهية</span></span>'}</button>`}
    ${t.returnedForRevision?'<span class="workflow-status returned"><span data-mosh-language-label="Returned for revision"><span data-mosh-arabic-source>مُعادة للتعديل</span></span></span>':''}
   </div>
  </div>`;}else if(t.assignee&&t.employeeState==='paused'){execution=`<div class="task-manager-section">
   <div class="task-manager-section-title"><span data-mosh-language-label="Execution"><span data-mosh-arabic-source>التنفيذ</span></span></div>
   <div class="task-manager-row actions-only">
    <button type="button" class="btn primary" onclick="employeeStartTask(${esc(JSON.stringify(String(t.id)))},'${containerId}','${department}')"><span data-mosh-language-label="In progress"><span data-mosh-arabic-source>جارٍ العمل</span></span></button>
    ${reviewOnly?'':`<button type="button" class="btn" onclick="employeeSubmitTask(${esc(JSON.stringify(String(t.id)))},'${containerId}','${department}')">${window.MoshTaskInbox49?.needsMarketingApproval?.(t)?taskViewMarkup('إنهاء أو إرسال للنشر','Finish or send for publishing'):'<span data-mosh-language-label="Completed"><span data-mosh-arabic-source>منتهية</span></span>'}</button>`}
    ${t.returnedForRevision?'<span class="workflow-status returned"><span data-mosh-language-label="Returned for revision"><span data-mosh-arabic-source>مُعادة للتعديل</span></span></span>':''}
   </div>
  </div>`;}else if(waitingManager){execution=`<div class="task-manager-section">
   <div class="task-manager-section-title"><span data-mosh-language-label="Manager review"><span data-mosh-arabic-source>مراجعة المدير</span></span></div>
   <div class="task-manager-row actions-only">
    ${!isManagerSelf?`<button type="button" class="btn" onclick="managerReturnTask(${esc(JSON.stringify(String(t.id)))},'${containerId}','${department}')"><span data-mosh-language-label="Return to Employee for Revision"><span data-mosh-arabic-source>إعادة للموظف للتعديل</span></span></button>`:''}
    <span class="workflow-status review">${(window.MoshLanguage?window.MoshLanguage.uiHtml(((isManagerSelf)?(window.MoshLanguage.uiCaption('جاهزة للترحيل أو الاعتماد',"Ready to post or approve")):(window.MoshLanguage.uiCaption('للتعديل أو للترحيل',"To Revise or Transfer")))):(isManagerSelf?'جاهزة للترحيل أو الاعتماد':'للتعديل أو للترحيل'))}</span>
   </div>
  </div>`;}
const isPackageParent=isLegacyAccountingPackage(t);const decision=`<div class="task-manager-section">
  <div class="task-manager-section-title">${(window.MoshLanguage?window.MoshLanguage.uiHtml(((department==='الإدارة')?(window.MoshLanguage.uiCaption('قرار المسؤول الإداري',"Administrative officer decision")):(window.MoshLanguage.uiCaption('قرار مدير القسم',"Department manager decision")))):(department==='الإدارة'?'قرار المسؤول الإداري':'قرار مدير القسم'))}</div>
  <div class="task-manager-row">
   ${window.MoshPersonalTask?.isPersonal(t)||taskDepartmentLocked(t)||t.handoffAvailable||t.followUpActions?.some(a=>['reroute','supplement'].includes(a))?'':`
   <div class="task-manager-field">
    <label><span data-mosh-language-label="Next department"><span data-mosh-arabic-source>القسم التالي</span></span></label>
    <select id="managerTransferDept_${t.id}" onchange="refreshManagerTransferTarget(${MoshTaskUI.arg(t.id)})">
     <option value="" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Choose a receiving department&quot;]}">اختر القسم المستلم</option>
     ${salesTaskDepartments
.filter(d=>d!==department)
.map(d=>`<option value="${d}"${window.MoshLanguage?.translatedAttributes("label",departmentDisplayName(d),null)??""}>${departmentDisplayName(d)}</option>`)
.join('')}
    </select>
   </div>
   <div class="task-manager-field" id="managerTransferAdminWrap_${t.id}" style="display:none">
    <label><span data-mosh-language-label="Administrative supervisor"><span data-mosh-arabic-source>المسؤول الإداري</span></span></label><select id="managerTransferAdmin_${t.id}"><option value="" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;— Select the administrative supervisor —&quot;]}">— اختر المسؤول الإداري —</option></select>
   </div>
   <button type="button" class="btn" onclick="managerTransferTask(${esc(JSON.stringify(String(t.id)))},'${containerId}','${department}')"><span data-mosh-language-label="Transfer to another department"><span data-mosh-arabic-source>ترحيل لقسم آخر</span></span></button>
`}
   ${t.employeeState==='finished'||t.followUpActions?.includes('manager_finish')?'':t.parentTaskId
?`<button type="button" id="managerFinishBtn_${t.id}" class="btn primary manager-finish-btn" onclick="return managerFinishPackageSubTask(${MoshTaskUI.arg(t.id)},${MoshTaskUI.arg(t.parentTaskId)},'${containerId}','${department}')"><span data-mosh-language-label="Approve and Complete Subservice"><span data-mosh-arabic-source>اعتماد وإنهاء الخدمة الفرعية</span></span></button>`
:isPackageParent
?`<span class="workflow-status review"><span data-mosh-language-label="Close packages and send them for billing from Accounting."><span data-mosh-arabic-source>إغلاق الباقة وإرسالها للفوترة يتم من المحاسبة</span></span></span>`
:`<button type="button" id="managerFinishBtn_${t.id}" class="btn primary manager-finish-btn" onclick="return managerFinishAndInvoice(${MoshTaskUI.arg(t.id)},'${containerId}','${department}')">${t.canApproveForPublishing===true?(window.MoshManagerApprovals28?.approvalCaption?.(t)??taskViewMarkup('تحديد قرار النشر','Choose publishing decision')):taskNeedsPricing(t)?taskViewMarkup('اعتماد وإرسال للتسعير','Approve and send for pricing'):window.MoshPersonalTask?.isPersonal(t)?(window.MoshLanguage?.markup('اعتماد وإنهاء المهمة','Approve and Complete Task')??'اعتماد وإنهاء المهمة'):(window.MoshLanguage?window.MoshLanguage.uiHtml(((taskFinishesToFollowUp(t))?(window.MoshLanguage.uiCaption('اعتماد وإرسال للمتابعة',"Approve and send for follow-up")):(window.MoshLanguage.uiCaption('اعتماد وإنهاء للفوترة',"Approve and Mark Ready for Billing")))):(taskFinishesToFollowUp(t)?'اعتماد وإرسال للمتابعة':'اعتماد وإنهاء للفوترة'))}</button>`}
  </div>
 </div>`;const activity=taskActivityStats(t);const employeeRows=taskEmployeeWorkTotals(t);return `<div class="task-manager-controls time-dashboard">
  <div class="time-head"><div><div class="time-head-title"><span data-mosh-language-label="Manage and execute task"><span data-mosh-arabic-source>إدارة وتنفيذ المهمة</span></span></div><div class="time-head-sub"><span data-mosh-language-label="Track time, assignments, and status in one place."><span data-mosh-arabic-source>متابعة الوقت، توزيع العمل، وحالة التنفيذ بشكل واضح</span></span></div></div>${taskManagerStatusBannerHtml(t)}</div>
  ${socialPending||window.MoshTaskFollowUp?.decision?.(t)?'':execution}
  <details class="r371-task-time-details">
   <summary><span data-mosh-language-label="Task calculations and time"><span data-mosh-arabic-source>حسابات ووقت المهمة</span></span> <span aria-hidden="true">⌄</span></summary>
   <div class="time-overview">
   <div class="time-meta-row"><span class="time-meta-pill">${taskViewMarkup(department==='الإدارة'?'المسؤول الإداري':'مدير القسم')} <b>${(department==='الإدارة'?t.assignee:manager?.name)?esc(department==='الإدارة'?t.assignee:manager.name):taskViewMarkup('غير محدد')}</b></span><span class="time-meta-pill"><span data-mosh-language-label="Current assignee"><span data-mosh-arabic-source>المسؤول الحالي</span></span> <b>${t.assignee?esc(t.assignee):taskViewMarkup('غير موزعة')}</b></span><span class="time-meta-pill"><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة </span></span><b>${taskViewMarkup(workflowEmployeeLabel(t))}</b></span></div>
   <div class="time-metrics">
    <div class="time-metric primary"><div class="label"><span data-mosh-language-label="Actual working time"><span data-mosh-arabic-source>وقت العمل الفعلي</span></span></div><div class="value" data-task-work-time="${esc(t.id)}">${formatTaskWorkDuration(taskActualWorkMs(t))}</div></div>
    <div class="time-metric warn"><div class="label"><span data-mosh-language-label="Idle time"><span data-mosh-arabic-source>وقت الخمول</span></span></div><div class="value">${formatTaskWorkDuration(activity.idleMs)}</div></div>
    <div class="time-metric"><div class="label"><span data-mosh-language-label="Work away from the computer"><span data-mosh-arabic-source>عمل خارج الكمبيوتر</span></span></div><div class="value">${formatTaskWorkDuration(activity.awayWorkMs)}</div></div>
    <div class="time-metric"><div class="label"><span data-mosh-language-label="Employees who worked on this"><span data-mosh-arabic-source>الموظفون الذين عملوا</span></span></div><div class="value">${employeeRows.length}</div></div>
    <div class="time-metric"><div class="label"><span data-mosh-language-label="Manual stops"><span data-mosh-arabic-source>مرات التوقف اليدوي</span></span></div><div class="value">${activity.manualPauseCount}</div></div>
    <div class="time-metric"><div class="label"><span data-mosh-language-label="Automatic idle time"><span data-mosh-arabic-source>الخمول التلقائي</span></span></div><div class="value">${activity.autoIdleCount}</div></div>
    <div class="time-metric"><div class="label"><span data-mosh-language-label="Returns for revision"><span data-mosh-arabic-source>مرات الرجوع</span></span></div><div class="value">${activity.returnCount}</div></div>
   </div>
  </div>
  <div class="time-employees"><div class="time-section-head"><div><b><span data-mosh-language-label="Task time by employee"><span data-mosh-arabic-source>توزيع وقت المهمة على الموظفين</span></span></b><div><span><span data-mosh-language-label="Each employee’s time is recorded separately within the same task."><span data-mosh-arabic-source>وقت كل موظف محفوظ بشكل مستقل داخل نفس المهمة</span></span></span></div></div></div>${taskManagerEmployeeCardsHtml(t)}</div>
  </details>
  ${socialAssignmentLocked(t)?'':`<div class="time-assignment-block"><div class="time-section-head"><div><b><span data-mosh-language-label="Assignment"><span data-mosh-arabic-source>توزيع المهمة</span></span></b><div><span><span data-mosh-language-label="Select the employee responsible for completing the task"><span data-mosh-arabic-source>حدد الموظف المسؤول الحالي عن التنفيذ</span></span></span></div></div></div><div class="task-manager-row" style="grid-template-columns:minmax(220px,1fr) auto"><div class="task-manager-field"><label><span data-mosh-language-label="Assignee"><span data-mosh-arabic-source>الموظف المنفذ</span></span></label><select id="managerAssignee_${t.id}">${employeeOptions}</select></div><button type="button" class="btn" onclick="managerAssignTask(${esc(JSON.stringify(String(t.id)))},'${containerId}','${department}')"><span data-mosh-language-label="Assignment"><span data-mosh-arabic-source>توزيع</span></span></button></div></div>`}
  ${socialPending||reviewOnly||window.MoshTaskFollowUp?.queueRoute?.(t)?'':decision}
 </div>`;}
function supportRequestTypeLabel(type){return type==='logistics'?'طلب لوجستي':'طلب شراء'}
function supportRequestDestination(type){return type==='logistics'?'اللوجستيات':'المشتريات'}
function supportRequestPriorityLabel(v){return{normal:'عادي',high:'مهم',urgent:'عاجل'}[v]||'عادي'}
function supportRequestStatusLabel(r){return{new:'طلب جديد',in_progress:'قيد التنفيذ',completed:r?.type==='purchase'?'تم الشراء / التأمين':'تم التنفيذ',cancelled:'ملغي / متعذر'}[r?.status]||'طلب جديد'}
function getSupportRequestById(id){return(state.supportRequests||[]).find(r=>String(r.id)===String(id))||null}
function getNextSupportRequestNumber(type){const p=type==='logistics'?'LOG':'PUR',nums=(state.supportRequests||[]).filter(r=>r.type===type).map(r=>Number(String(r.requestNo||'').match(/(\d+)$/)?.[1]||0)).filter(Number.isFinite);return p+'-'+String((nums.length?Math.max(...nums):0)+1).padStart(5,'0')}
function taskSupportRequests(taskId){return(state.supportRequests||[]).filter(r=>String(r.taskId)===String(taskId)).slice().sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||'')))}
function supportRequestSummary(r){return r?.type==='purchase'?(r.item||'طلب شراء'):(r.logisticsType||'طلب لوجستي')}
function refreshSupportRequestBadges(){const c={purchase:0,logistics:0};(state.supportRequests||[]).forEach(r=>{if(['new','in_progress'].includes(r.status))c[r.type]=(c[r.type]||0)+1});const p=document.getElementById('purchaseRequestsBadge'),l=document.getElementById('logisticsRequestsBadge');if(p)p.textContent=c.purchase?String(c.purchase):'';if(l)l.textContent=c.logistics?String(c.logistics):''}
function taskSupportRequestsHtml(t){const rs=taskSupportRequests(t.id);return `<div class="task-support-panel"><div class="task-support-head"><b><span data-mosh-language-label="Requests needed to complete the task"><span data-mosh-arabic-source>طلبات لإتمام المهمة</span></span></b><div class="task-support-actions"><button type="button" class="btn purchase" onclick="openSupportRequestModal(${MoshTaskUI.arg(t.id)},'purchase')"><span data-mosh-language-label="+ Purchase Request"><span data-mosh-arabic-source>+ طلب شراء</span></span></button><button type="button" class="btn logistics" onclick="openSupportRequestModal(${MoshTaskUI.arg(t.id)},'logistics')"><span data-mosh-language-label="+ Logistics Request"><span data-mosh-arabic-source>+ طلب لوجستي</span></span></button></div></div>${rs.length?`<div class="task-support-list">${rs.map(r=>`<div class="task-support-card"><div><div class="task-support-card-title"><span class="support-type-badge ${r.type}">${supportRequestTypeLabel(r.type)}</span><span>${esc(r.requestNo||'')}</span><span>${esc(supportRequestSummary(r))}</span></div><div class="muted"><span data-mosh-language-label="To"><span data-mosh-arabic-source>إلى</span></span> ${esc(r.destinationDepartment)} · ${esc(supportRequestPriorityLabel(r.priority))} · ${esc(r.neededDate||'بدون تاريخ')}${r.assignedTo?` · المسؤول: ${esc(r.assignedTo)}`:''}</div></div><div style="display:flex;align-items:center;gap:6px"><span class="support-status ${r.status}">${esc(supportRequestStatusLabel(r))}</span><button type="button" class="btn" onclick="openSupportRequestDetails('${r.id}',false)"><span data-mosh-language-label="Open"><span data-mosh-arabic-source>فتح</span></span></button></div></div>`).join('')}</div>`:'<div class="muted" style="font-size:8px"><span data-mosh-language-label="There are no purchase or logistics requests linked to this task right now."><span data-mosh-arabic-source>لا توجد طلبات شراء أو خدمات لوجستية مرتبطة بهذه المهمة حالياً.</span></span></div>'}</div>`}
function openSupportRequestModal(taskId,type){const task=(state.salesTasks||[]).find(t=>String(t.id)===String(taskId));if(!task)return;supportRequestDraft={taskId:String(taskId),type:type==='logistics'?'logistics':'purchase',files:[]};const isPurchase=supportRequestDraft.type==='purchase',modal=document.getElementById('supportRequestModal'),body=document.getElementById('supportRequestFormBody');(window.MoshLanguage?window.MoshLanguage.writeUiText(document.getElementById('supportRequestModalTitle'),((isPurchase)?(window.MoshLanguage.uiCaption('طلب شراء لإتمام المهمة',"Purchase request to complete the task")):(window.MoshLanguage.uiCaption('طلب لوجستي لإتمام المهمة',"Logistics request to complete the task"))),"textContent"):(document.getElementById('supportRequestModalTitle').textContent=isPurchase?'طلب شراء لإتمام المهمة':'طلب لوجستي لإتمام المهمة'));(window.MoshLanguage?window.MoshLanguage.writeUiText(document.getElementById('supportRequestTaskMeta'),window.MoshLanguage.uiTemplate([""," · من قسم ",""],"[MOSH0] · [MOSH1] Department",[(MoshTaskUI.title(task)),(departmentDisplayName(task.department)||task.department)]),"textContent"):(document.getElementById('supportRequestTaskMeta').textContent=`${MoshTaskUI.title(task)} · من قسم ${departmentDisplayName(task.department)||task.department}`));body.innerHTML=`<div class="support-request-source"><b><span data-mosh-language-label="The task stays in its current department."><span data-mosh-arabic-source>المهمة يبقى في قسمه الحالي.</span></span></b> <span data-mosh-language-label="Only this request is sent to the department"><span data-mosh-arabic-source>هذا الطلب فقط يُرسل إلى قسم</span></span> ${(window.MoshLanguage?window.MoshLanguage.uiHtml(((isPurchase)?(window.MoshLanguage.uiCaption('المشتريات',"Purchasing")):(window.MoshLanguage.uiCaption('اللوجستيات',"Logistics")))):(isPurchase?'المشتريات':'اللوجستيات'))} <span data-mosh-language-label="and remains linked to the task."><span data-mosh-arabic-source>ويبقى مرتبطاً بالمهمة.</span></span></div><div class="support-form-grid">${isPurchase?`<div class="field"><label><span data-mosh-language-label="Requested material or service *"><span data-mosh-arabic-source>المادة / الخدمة المطلوبة *</span></span></label><input id="supportReqItem" placeholder="مثال: طباعة بروشورات، هارد ديسك..." data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;مثال: طباعة بروشورات، هارد ديسك...&quot;,&quot;Example: Brochure printing, hard drive…&quot;]}"></div><div class="field"><label><span data-mosh-language-label="Quantity *"><span data-mosh-arabic-source>الكمية *</span></span></label><input id="supportReqQty" value="1"></div><div class="field full"><label><span data-mosh-language-label="Specifications and details *"><span data-mosh-arabic-source>المواصفات والتفاصيل *</span></span></label><textarea id="supportReqDetails" rows="4"></textarea></div><div class="field"><label><span data-mosh-language-label="Estimated budget"><span data-mosh-arabic-source>ميزانية تقديرية</span></span></label><input id="supportReqBudget" placeholder="اختياري" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;اختياري&quot;,&quot;Optional&quot;]}"></div>`:`<div class="field"><label><span data-mosh-language-label="Logistics request type *"><span data-mosh-arabic-source>نوع الطلب اللوجستي *</span></span></label><select id="supportReqLogisticsType"><option data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Driver only&quot;]}">سائق فقط</option><option data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Driver and vehicle&quot;]}">سائق + سيارة</option><option data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Loading or unloading worker&quot;]}">عامل تحميل / تنزيل</option><option data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Multiple loading or unloading workers&quot;]}">عدة عمال تحميل / تنزيل</option><option data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Car, van, or truck&quot;]}">سيارة / فان / شاحنة</option><option data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Courier or document or parcel delivery&quot;]}">مندوب / توصيل مستندات أو طرد</option><option data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Receipt or delivery&quot;]}">استلام / تسليم</option><option data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Transfer equipment or assets&quot;]}">نقل معدات أو عهدة</option><option data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Set up a venue or hall&quot;]}">تجهيز موقع / قاعة</option><option data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Special logistics task&quot;]}">مهمة لوجستية خاصة</option></select></div><div class="field"><label><span data-mosh-language-label="Location or site"><span data-mosh-arabic-source>الموقع / المكان</span></span></label><input id="supportReqLocation"></div><div class="field full"><label><span data-mosh-language-label="Request details *"><span data-mosh-arabic-source>تفاصيل الطلب *</span></span></label><textarea id="supportReqDetails" rows="4"></textarea></div>`}<div class="field"><label><span data-mosh-language-label="Due on"><span data-mosh-arabic-source>مطلوب بتاريخ</span></span></label><input id="supportReqNeededDate" type="date"></div>${!isPurchase?`<div class="field"><label><span data-mosh-language-label="Time required"><span data-mosh-arabic-source>الوقت المطلوب</span></span></label><input id="supportReqNeededTime" type="time"></div>`:''}<div class="field"><label><span data-mosh-language-label="Priority"><span data-mosh-arabic-source>الأولوية</span></span></label><select id="supportReqPriority"><option value="normal" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Normal&quot;]}">عادي</option><option value="high" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Important&quot;]}">مهم</option><option value="urgent" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Urgent&quot;]}">عاجل</option></select></div><div class="field full"><label><span data-mosh-language-label="Additional note"><span data-mosh-arabic-source>ملاحظة إضافية</span></span></label><input id="supportReqNote"></div><div class="field full"><label><span data-mosh-language-label="Attachments"><span data-mosh-arabic-source>مرفقات</span></span></label><button type="button" class="btn" onclick="document.getElementById('supportReqFiles').click()"><span data-mosh-language-label="Select an attachment"><span data-mosh-arabic-source>اختيار مرفق</span></span></button><input id="supportReqFiles" type="file" multiple hidden onchange="captureSupportRequestFiles(this.files)"><div id="supportReqFilesPreview" class="support-file-preview"></div></div></div>`;modal?.classList.add('show')}
function captureSupportRequestFiles(files){supportRequestDraft.files=Array.from(files||[]);const box=document.getElementById('supportReqFilesPreview');if(box)box.innerHTML=supportRequestDraft.files.map(f=>`<span class="support-file-chip">${esc(f.name)} · ${formatAttachmentSize(f.size||0)}</span>`).join('')}
function closeSupportRequestModal(){document.getElementById('supportRequestModal')?.classList.remove('show');supportRequestDraft={taskId:null,type:'purchase',files:[]}}
function createSupportRequest() {
  const draft = supportRequestDraft;
  if (!draft.taskId) return;
  const control = document.querySelector('#supportRequestModal .modal-actions .primary');
  return window.MoshActionGuard.run('task-support:' + draft.taskId + ':' + draft.type, () => persistTaskSupportRequest(draft), control);
}
async function persistTaskSupportRequest(draft) {
  const task=(state.salesTasks||[]).find(t=>String(t.id)===String(draft.taskId));if(!task)return;
  const type=draft.type==='logistics'?'logistics':'purchase',details=String(document.getElementById('supportReqDetails')?.value||'').trim(),priority=document.getElementById('supportReqPriority')?.value||'normal',neededDate=document.getElementById('supportReqNeededDate')?.value||'',note=String(document.getElementById('supportReqNote')?.value||'').trim();if(!details){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('اكتب تفاصيل الطلب.'))??(window.MoshLanguage.uiCaption('اكتب تفاصيل الطلب.',"Write down the order detail.")))):(window.MoshLanguage?.english('اكتب تفاصيل الطلب.') ?? 'اكتب تفاصيل الطلب.'))));return}let item='',quantity='',estimatedBudget='',logisticsType='',location='',neededTime='';if(type==='purchase'){item=String(document.getElementById('supportReqItem')?.value||'').trim();quantity=String(document.getElementById('supportReqQty')?.value||'').trim();estimatedBudget=String(document.getElementById('supportReqBudget')?.value||'').trim();if(!item){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('اكتب المادة أو الخدمة المطلوبة.'))??(window.MoshLanguage.uiCaption('اكتب المادة أو الخدمة المطلوبة.',"Write the stuff or the service required.")))):(window.MoshLanguage?.english('اكتب المادة أو الخدمة المطلوبة.') ?? 'اكتب المادة أو الخدمة المطلوبة.'))));return}if(!quantity){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('حدد الكمية.'))??(window.MoshLanguage.uiCaption('حدد الكمية.',"Determine the amount.")))):(window.MoshLanguage?.english('حدد الكمية.') ?? 'حدد الكمية.'))));return}}else{logisticsType=document.getElementById('supportReqLogisticsType')?.value||'أخرى';location=String(document.getElementById('supportReqLocation')?.value||'').trim();neededTime=document.getElementById('supportReqNeededTime')?.value||''}
  pushAppUndo();
  const request={id:'SUP/'+Date.now()+'/'+Math.random().toString(36).slice(2,8),requestNo:getNextSupportRequestNumber(type),type,taskId:String(task.id),taskNo:task.taskNo||task.number||'',taskTitle:task.title||'',customer:task.customer||'',sourceDepartment:task.department||'',destinationDepartment:supportRequestDestination(type),item,quantity,details,estimatedBudget,logisticsType,location,neededDate,neededTime,priority,note,status:'new',assignedTo:'',responseNote:'',supplier:'',actualCost:'',purchaseReference:'',attachments:[],history:[],createdAt:activityTimestamp(),createdBy:currentUserDisplayName()};
  state.supportRequests.push(request);
  const files = Array.from(draft.files || []);
  for(let i=0;i<files.length;i++){const f=files[i],key='support_'+Date.now()+'_'+i+'_'+Math.random().toString(36).slice(2);try{await storeAttachmentRecord({key,scope:'support_request',requestId:String(request.id),name:f.name||'مرفق',type:f.type||'application/octet-stream',size:f.size||0,blob:f,createdAt:new Date().toISOString()});request.attachments.push({key,name:f.name||'مرفق',type:f.type||'application/octet-stream',size:f.size||0})}catch(e){console.error(e)}}
  task.history=Array.isArray(task.history)?task.history:[];task.history.push({text:`تم إرسال ${supportRequestTypeLabel(type)} ${request.requestNo} إلى قسم ${request.destinationDepartment}.`,time:activityTimestamp(),by:currentUserDisplayName()});
  task.workChat=Array.isArray(task.workChat)?task.workChat:[];task.workChat.push({id:'SYS/'+Date.now(),kind:'text',text:`${type==='purchase'?'🛒':'🚚'} تم إرسال ${supportRequestTypeLabel(type)} ${request.requestNo}: ${supportRequestSummary(request)}`,by:currentUserDisplayName(),time:activityTimestamp(),system:true});
  try {
    await save();
  } catch {
    // MoshApi.save already reports the failure and restores rejected changes.
    return;
  }
  refreshSupportRequestBadges();
  if (supportRequestDraft === draft) {
    closeSupportRequestModal();
    openTaskDetails(task.id);
  }
}
function supportRequestAssigneeOptions(r){const dep=r.destinationDepartment,manager=getDepartmentManager(dep),people=[];if(manager&&isStaffAssignable(manager))people.push(manager);getDepartmentStaff(dep).forEach(p=>{if(!people.some(x=>String(x.id)===String(p.id)))people.push(p)});return['<option value="" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Unassigned&quot;]}">غير موزع</option>'].concat(people.map(p=>`<option value="${esc(p.name)}" ${normalizeStaffName(p.name)===normalizeStaffName(r.assignedTo)?'selected':''}>${esc(p.name)}${manager&&String(manager.id)===String(p.id)?' — مدير القسم':''}</option>`)).join('')}
async function openSupportRequestAttachment(key){return MoshPreview.open(key);}
function supportAttachmentsHtml(r){return r.attachments?.length?'<div class="support-attachments">'+r.attachments.map(x=>MoshPreview.actions(x)).join('')+'</div>':'';}
function openSupportRequestDetails(id,manage=false){const r=getSupportRequestById(id);if(!r)return;const isPurchase=r.type==='purchase',modal=document.getElementById('supportRequestDetailsModal'),body=document.getElementById('supportRequestDetailsBody');document.getElementById('supportRequestDetailsTitle').textContent=`${supportRequestTypeLabel(r.type)} ${r.requestNo||''}`;(window.MoshLanguage?window.MoshLanguage.writeUiText(document.getElementById('supportRequestDetailsMeta'),window.MoshLanguage.uiTemplate(["المهمة "," · من ",""],"Task [MOSH0] · From [MOSH1]",[(MoshTaskUI.relatedTitle(r)),(departmentDisplayName(r.sourceDepartment)||r.sourceDepartment)]),"textContent"):(document.getElementById('supportRequestDetailsMeta').textContent=`المهمة ${MoshTaskUI.relatedTitle(r)} · من ${departmentDisplayName(r.sourceDepartment)||r.sourceDepartment}`));body.innerHTML=`<div class="support-detail-grid"><div class="support-detail-item"><div class="label"><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة</span></span></div><div class="value"><span class="support-status ${r.status}">${esc(supportRequestStatusLabel(r))}</span></div></div><div class="support-detail-item"><div class="label"><span data-mosh-language-label="Priority"><span data-mosh-arabic-source>الأولوية</span></span></div><div class="value">${esc(supportRequestPriorityLabel(r.priority))}</div></div>${isPurchase?`<div class="support-detail-item"><div class="label"><span data-mosh-language-label="Material or service"><span data-mosh-arabic-source>المادة / الخدمة</span></span></div><div class="value">${esc(r.item||'-')}</div></div><div class="support-detail-item"><div class="label"><span data-mosh-language-label="Quantity"><span data-mosh-arabic-source>الكمية</span></span></div><div class="value">${esc(r.quantity||'-')}</div></div>`:`<div class="support-detail-item"><div class="label"><span data-mosh-language-label="Request Type"><span data-mosh-arabic-source>نوع الطلب</span></span></div><div class="value">${esc(r.logisticsType||'-')}</div></div><div class="support-detail-item"><div class="label"><span data-mosh-language-label="Location"><span data-mosh-arabic-source>الموقع</span></span></div><div class="value">${esc(r.location||'-')}</div></div>`}<div class="support-detail-item"><div class="label"><span data-mosh-language-label="Due on"><span data-mosh-arabic-source>مطلوب بتاريخ</span></span></div><div class="value">${esc(r.neededDate||'-')}${r.neededTime?` · ${esc(r.neededTime)}`:''}</div></div><div class="support-detail-item full"><div class="label"><span data-mosh-language-label="Details"><span data-mosh-arabic-source>التفاصيل</span></span></div><div class="value">${esc(r.details||'-')}</div></div><div class="support-detail-item full"><div class="label"><span data-mosh-language-label="Attachments"><span data-mosh-arabic-source>المرفقات</span></span></div><div class="value">${supportAttachmentsHtml(r)}</div></div>${r.responseNote?`<div class="support-detail-item full"><div class="label"><span data-mosh-language-label="Receiving department reply"><span data-mosh-arabic-source>رد القسم المستلم</span></span></div><div class="value">${esc(r.responseNote)}</div></div>`:''}</div><div style="margin-top:10px"><button type="button" class="btn" onclick="openSourceTaskFromSupport('${r.id}')"><span data-mosh-language-label="Open original task"><span data-mosh-arabic-source>فتح المهمة الأصلي</span></span></button></div>${manage?`<div class="support-manage-box"><h3 style="margin:0 0 8px"><span data-mosh-language-label="Fulfill request"><span data-mosh-arabic-source>تنفيذ الطلب</span></span></h3><div class="support-manage-grid"><div class="field"><label><span data-mosh-language-label="Person Responsible"><span data-mosh-arabic-source>المسؤول</span></span></label><select id="supportManageAssignee">${supportRequestAssigneeOptions(r)}</select></div><div class="field"><label><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة</span></span></label><select id="supportManageStatus"><option value="new" ${r.status==='new'?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;New Request&quot;]}">طلب جديد</option><option value="in_progress" ${r.status==='in_progress'?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;In Progress&quot;]}">قيد التنفيذ</option><option value="completed" ${r.status==='completed'?'selected':''}>${isPurchase?'تم الشراء / التأمين':'تم التنفيذ'}</option><option value="cancelled" ${r.status==='cancelled'?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Canceled / Failed&quot;]}">ملغي / متعذر</option></select></div>${isPurchase?`<div class="field"><label><span data-mosh-language-label="Supplier"><span data-mosh-arabic-source>المورد</span></span></label><input id="supportManageSupplier" value="${esc(r.supplier||'')}"></div><div class="field"><label><span data-mosh-language-label="Actual cost"><span data-mosh-arabic-source>التكلفة الفعلية</span></span></label><input id="supportManageActualCost" value="${esc(r.actualCost||'')}"></div><div class="field"><label><span data-mosh-language-label="Purchase or invoice reference"><span data-mosh-arabic-source>مرجع الشراء / الفاتورة</span></span></label><input id="supportManageReference" value="${esc(r.purchaseReference||'')}"></div>`:''}<div class="field full"><label><span data-mosh-language-label="Receiving department note"><span data-mosh-arabic-source>ملاحظة القسم المستلم</span></span></label><textarea id="supportManageNote" rows="3">${esc(r.responseNote||'')}</textarea></div></div><div class="modal-actions" style="padding:10px 0 0;margin:0"><button type="button" class="btn primary" onclick="saveSupportRequestManagement('${r.id}')"><span data-mosh-language-label="Save request update"><span data-mosh-arabic-source>حفظ تحديث الطلب</span></span></button></div></div>`:''}`;modal?.classList.add('show')}
function closeSupportRequestDetails(){document.getElementById('supportRequestDetailsModal')?.classList.remove('show')}
function saveSupportRequestManagement(id){const r=getSupportRequestById(id);if(!r)return;const oldStatus=r.status,oldAssignee=normalizeStaffName(r.assignedTo);r.status=document.getElementById('supportManageStatus')?.value||r.status;r.assignedTo=normalizeStaffName(document.getElementById('supportManageAssignee')?.value);r.responseNote=String(document.getElementById('supportManageNote')?.value||'').trim();if(r.type==='purchase'){r.supplier=String(document.getElementById('supportManageSupplier')?.value||'').trim();r.actualCost=String(document.getElementById('supportManageActualCost')?.value||'').trim();r.purchaseReference=String(document.getElementById('supportManageReference')?.value||'').trim()}r.updatedAt=activityTimestamp();r.updatedBy=currentUserDisplayName();const task=(state.salesTasks||[]).find(t=>String(t.id)===String(r.taskId));if(task&&(oldStatus!==r.status||oldAssignee!==r.assignedTo)){task.history=Array.isArray(task.history)?task.history:[];task.history.push({text:`تحديث ${supportRequestTypeLabel(r.type)} ${r.requestNo}: ${supportRequestStatusLabel(r)}${r.assignedTo?` — ${r.assignedTo}`:''}.`,time:activityTimestamp(),by:currentUserDisplayName()});task.workChat=Array.isArray(task.workChat)?task.workChat:[];task.workChat.push({id:'SYS/'+Date.now(),kind:'text',text:`${r.type==='purchase'?'🛒':'🚚'} ${r.requestNo}: ${supportRequestStatusLabel(r)}${r.responseNote?` — ${r.responseNote}`:''}`,by:currentUserDisplayName(),time:activityTimestamp(),system:true})}save();refreshSupportRequestBadges();openSupportRequestDetails(r.id,true);renderSupportRequestsPage(r.type)}
function openSourceTaskFromSupport(id){const r=getSupportRequestById(id);if(!r)return;closeSupportRequestDetails();return openAppWith('tasks',()=>openTaskDetailsFromAll(r.taskId));}
function supportRequestFilterStatus(type,value){supportRequestFilters[type].status=value||'open';resetAppListPage(type==='purchase'?'purchase_requests':'logistics_requests');renderSupportRequestsPage(type)}
function supportRequestFilterAssignee(type,value){supportRequestFilters[type].assignee=value||'all';resetAppListPage(type==='purchase'?'purchase_requests':'logistics_requests');renderSupportRequestsPage(type)}
function openSupportRequestsPage(type){const p=type==='purchase',app=document.getElementById(p?'purchasesAppContent':'logisticsAppContent'),req=document.getElementById(p?'purchasesRequestsContent':'logisticsRequestsContent');if(app)app.style.display='none';if(req)req.style.display='block';document.querySelectorAll('.dropdown').forEach(d=>d.classList.remove('show'));document.getElementById('crumb').innerHTML=`<b>${(window.MoshLanguage?window.MoshLanguage.uiHtml(((p)?(window.MoshLanguage.uiCaption('قسم المشتريات',"Purchasing")):(window.MoshLanguage.uiCaption('قسم اللوجستيات',"Logistics Department")))):(p?'قسم المشتريات':'قسم اللوجستيات'))}</b> / ${p?'طلبات الشراء':'الطلبات اللوجستية'}`;renderSupportRequestsPage(type)}
function renderSupportRequestsPage(type){const p=type==='purchase',box=document.getElementById(p?'purchasesRequestsWorkspace':'logisticsRequestsWorkspace');if(!box)return;const all=(state.supportRequests||[]).filter(r=>r.type===type).slice().sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||''))),f=supportRequestFilters[type]||{status:'open',assignee:'all'},filtered=all.filter(r=>{if(f.status==='open'&&!['new','in_progress'].includes(r.status))return false;if(!['open','all'].includes(f.status)&&r.status!==f.status)return false;if(f.assignee!=='all'&&normalizeStaffName(r.assignedTo)!==f.assignee)return false;return true}),key=p?'purchase_requests':'logistics_requests',result=filterAndPageAppList(key,filtered,r=>[r.requestNo,r.taskNo,r.taskTitle,r.customer,r.sourceDepartment,supportRequestSummary(r),r.assignedTo,r.status,r.neededDate].join(' ')),dep=p?'المشتريات':'اللوجستيات',manager=getDepartmentManager(dep),people=[];if(manager&&isStaffAssignable(manager))people.push(manager);getDepartmentStaff(dep).forEach(x=>{if(!people.some(y=>String(y.id)===String(x.id)))people.push(x)});const c={new:all.filter(r=>r.status==='new').length,progress:all.filter(r=>r.status==='in_progress').length,completed:all.filter(r=>r.status==='completed').length,cancelled:all.filter(r=>r.status==='cancelled').length};box.innerHTML=`<div class="support-inbox-head"><div><h2>${(window.MoshLanguage?window.MoshLanguage.uiHtml(((p)?(window.MoshLanguage.uiCaption('طلبات الشراء',"Purchase Requests")):(window.MoshLanguage.uiCaption('الطلبات اللوجستية',"Logistics Requests")))):(p?'طلبات الشراء':'الطلبات اللوجستية'))}</h2><div class="muted"><span data-mosh-language-label="Support requests from tasks. The original task stays in its department."><span data-mosh-arabic-source>طلبات مساندة من المهام. المهمة الأصلي لا ينتقل من قسمه.</span></span></div></div><span class="task-manager-chip"><span data-mosh-language-label="Department Manager"><span data-mosh-arabic-source>مدير القسم</span></span> <b>${manager?.name?esc(manager.name):taskViewMarkup("غير محدد")}</b></span></div><div class="support-summary-grid"><div class="support-summary-card"><div class="label"><span data-mosh-language-label="New requests"><span data-mosh-arabic-source>طلبات جديدة</span></span></div><div class="value">${c.new}</div></div><div class="support-summary-card"><div class="label"><span data-mosh-language-label="In Progress"><span data-mosh-arabic-source>قيد التنفيذ</span></span></div><div class="value">${c.progress}</div></div><div class="support-summary-card"><div class="label">${(window.MoshLanguage?window.MoshLanguage.uiHtml(((p)?(window.MoshLanguage.uiCaption('تم الشراء / التأمين',"Purchased or sourced")):(window.MoshLanguage.uiCaption('تم التنفيذ',"Completed")))):(p?'تم الشراء / التأمين':'تم التنفيذ'))}</div><div class="value">${c.completed}</div></div><div class="support-summary-card"><div class="label"><span data-mosh-language-label="Canceled or unavailable"><span data-mosh-arabic-source>ملغي / متعذر</span></span></div><div class="value">${c.cancelled}</div></div></div><div class="panel"><div class="support-inbox-filters"><div><label><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة</span></span></label><select onchange="supportRequestFilterStatus('${type}',this.value)"><option value="open" ${f.status==='open'?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Open Requests&quot;]}">الطلبات المفتوحة</option><option value="new" ${f.status==='new'?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;New Request&quot;]}">طلب جديد</option><option value="in_progress" ${f.status==='in_progress'?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;In Progress&quot;]}">قيد التنفيذ</option><option value="completed" ${f.status==='completed'?'selected':''}>${p?'تم الشراء / التأمين':'تم التنفيذ'}</option><option value="cancelled" ${f.status==='cancelled'?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Canceled / Failed&quot;]}">ملغي / متعذر</option><option value="all" ${f.status==='all'?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;All Requests&quot;]}">كل الطلبات</option></select></div><div><label><span data-mosh-language-label="Person Responsible"><span data-mosh-arabic-source>المسؤول</span></span></label><select onchange="supportRequestFilterAssignee('${type}',this.value)"><option value="all" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;All responsible employees&quot;]}">كل المسؤولين</option><option value="" ${f.assignee===''?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Unassigned&quot;]}">غير موزع</option>${people.map(x=>`<option value="${esc(x.name)}" ${f.assignee===normalizeStaffName(x.name)?'selected':''}>${esc(x.name)}</option>`).join('')}</select></div></div>${result.total?`<table class="list-table"><thead><tr><th><span data-mosh-language-label="Request number"><span data-mosh-arabic-source>رقم الطلب</span></span></th><th><span data-mosh-language-label="Task"><span data-mosh-arabic-source>المهمة</span></span></th><th><span data-mosh-language-label="Requesting department"><span data-mosh-arabic-source>القسم الطالب</span></span></th><th><span data-mosh-language-label="Request"><span data-mosh-arabic-source>الطلب</span></span></th><th><span data-mosh-language-label="Required"><span data-mosh-arabic-source>المطلوب</span></span></th><th><span data-mosh-language-label="Person Responsible"><span data-mosh-arabic-source>المسؤول</span></span></th><th><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة</span></span></th></tr></thead><tbody>${result.items.map(r=>`<tr class="data" onclick="openSupportRequestDetails('${r.id}',true)"><td><b>${esc(r.requestNo||'')}</b></td><td>${MoshTaskUI.nameHtml({title:MoshTaskUI.relatedTitle(r)})}</td><td>${esc(departmentDisplayName(r.sourceDepartment)||r.sourceDepartment||'-')}</td><td>${esc(supportRequestSummary(r))}<div class="muted">${esc(supportRequestPriorityLabel(r.priority))}</div></td><td>${esc(r.neededDate||'-')}</td><td>${esc(r.assignedTo||'غير موزع')}</td><td><span class="support-status ${r.status}">${esc(supportRequestStatusLabel(r))}</span></td></tr>`).join('')}</tbody></table>`:'<div class="empty"><span data-mosh-language-label="No requests match."><span data-mosh-arabic-source>لا يوجد طلبات مطابقة.</span></span></div>'}${appListPagerHtml(key,result,{placeholder:'بحث برقم الطلب، المهمة أو محتوى الطلب...'})}</div>`;refreshSupportRequestBadges()}
function taskWorkflowPanelHtml(t,containerId){if(!t||t.status!=='in_progress')return '';const isDepartment=activeTaskViewContext?.source==='department';return `<div class="panel" style="margin-top:16px">
  ${isDepartment?taskManagerControlsHtml(t,containerId):''}
  ${!isDepartment&&t.pricingStatus!=='pending'&&t.department==='المهمات'&&t.employeeState==='finished'&&!t.packageReady&&window.MoshAuth37?.canModule?.('tasks','approve')?`<button type="button" class="btn primary" onclick="finishAllTask(${MoshTaskUI.arg(t.id)})"><span data-mosh-language-label="Approve Follow-up and Send to Accounting"><span data-mosh-arabic-source>اعتماد المتابعة وإرسال للمحاسبة</span></span></button>`:''}
  ${isDepartment?taskSupportRequestsHtml(t):''}
  ${taskRunningChatHtml(t)}
 </div>`;}
async function renderAllTasks() {
  const box = document.getElementById('allTasksContainer');
  const view = document.getElementById('tasksApp');
  if (!box || !view?.classList.contains('active')) return false;
  if (document.getElementById('subTaskDetailsWorkspace')?.nextElementSibling === box) closeSubTaskWorkspace();
  if (!canOpenGeneralTaskList()) {
    goApp('dashboard',null,false);
    return false;
  }
  if (MoshApi.usesPersonalTasksBoard()) return false;
  if (view.classList.contains('auth38-task-only')) window.MoshPermissions38?.restore('tasks');
  const owner = MoshApi.user?.id;
  const company = MoshApi.user?.canTrackCompanyTasks === true;
  const packagesOnly = company && MoshApi.user?.completedPackageTasksOnly === true;
  const scopeLabel = document.getElementById('allTasksScopeLabel');
  const scopeText = packagesOnly ? 'مهام الباقات المنجزة' : 'جميع مهام الشركة';
  const scopeEnglish = packagesOnly ? 'Completed Package Tasks' : 'All Company Tasks';
  if (window.MoshLanguage) window.MoshLanguage.setText(scopeLabel, scopeText, scopeEnglish);
  else if (scopeLabel) scopeLabel.textContent = scopeText;
  const listState = getAppListState('alltasks');
  if (listState.owner !== owner || listState.company !== company || listState.packagesOnly !== packagesOnly) {
    Object.assign(listState, {owner, company, packagesOnly, page:1, pageSize:APP_LIST_DEFAULT_PAGE_SIZE, search:'', customer:'', customers:[]});
    box.replaceChildren();
  } else if (box.dataset.taskPageView !== 'list') box.replaceChildren();
  box.dataset.taskPageView = 'list';
  delete box.dataset.taskPageDetailId;
  const page = listState.page, pageSize = listState.pageSize;
  const search = String(listState.search || '').trim().slice(0, 200);
  const customer = listState.customer || '';
  // Keep the choices independent of the current text query and page.
  const includeCustomers = !search && page === 1;
  const signal = startAllTasksRequest();
  box.setAttribute('aria-busy', 'true');
  allTasksFeedback(box, 'جارٍ تحميل المهام…');
  try {
    const {data, meta} = await MoshApi.taskPage({page, perPage:pageSize, q:search, customer, includeCustomers, signal, company});
    if (!allTasksActive(signal) || !canOpenGeneralTaskList() || MoshApi.user?.id !== owner || (MoshApi.user?.canTrackCompanyTasks === true) !== company
      || (company && MoshApi.user?.completedPackageTasksOnly === true) !== packagesOnly
      || listState.page !== page || listState.pageSize !== pageSize || (listState.customer || '') !== customer
      || String(listState.search || '').trim().slice(0, 200) !== search) return false;
    if (!Array.isArray(data) || !Number.isInteger(meta?.total) || !Number.isInteger(meta?.lastPage)) {
      throw new Error('استجابة قائمة المهام غير مكتملة.');
    }
    if (includeCustomers) listState.customers = Array.isArray(meta.customers) ? meta.customers : [];
    if (page > meta.lastPage) {
      listState.page = meta.lastPage;
      return renderAllTasks();
    }
    const start = (page - 1) * pageSize;
    const result = {items:data, total:meta.total, rawTotal:meta.total, page, totalPages:meta.lastPage, start, end:start + data.length};
    const input = box.querySelector('.app-list-search');
    const hasSearchFocus = input && document.activeElement === input;
    const selection = hasSearchFocus ? [input.selectionStart, input.selectionEnd] : null;
    activeTaskViewContext = {source:'all', containerId:'allTasksContainer', department:''};
    paintAllTasks(box, result, company, packagesOnly);
    if (selection) {
      const freshInput = box.querySelector('.app-list-search');
      freshInput.focus({preventScroll:true});
      freshInput.setSelectionRange(...selection);
    }
    return true;
  } catch (error) {
    if (allTasksActive(signal) && canOpenGeneralTaskList() && MoshApi.user?.id === owner) {
      if (company && (error.status === 401 || error.status === 403)) box.replaceChildren();
      allTasksFeedback(box, error.message || 'تعذّر تحميل المهام.');
      if (!box.querySelector('[data-task-page-retry]')) {
        const retry = document.createElement('button');
        retry.type = 'button';
        retry.className = 'btn';
        retry.dataset.taskPageRetry = '';
        window.MoshLanguage ? window.MoshLanguage.setText(retry,'إعادة المحاولة') : (retry.textContent='إعادة المحاولة');
        retry.addEventListener('click', renderAllTasks);
        box.append(retry);
      }
    }
    return false;
  } finally {
    if (!signal.aborted) box.removeAttribute('aria-busy');
  }
}
function companyTaskStatusMarkup(task) {
  if (['cancelled', 'canceled'].includes(task.status)) {
    return `<span class="workflow-status new">${taskViewMarkup('ملغاة', 'Cancelled')}</span>`;
  }
  if (task.status === 'completed') {
    return `<span class="workflow-status done">${taskViewMarkup('منتهية', 'Completed')}</span>`;
  }
  if (['archived', 'archived_invoiced', 'archived_no_invoice'].includes(task.status)) {
    return `<span class="workflow-status done">${taskViewMarkup('مؤرشفة', 'Archived')}</span>`;
  }
  if (task.returnedForRevision && ['received', 'working', 'paused'].includes(task.employeeState)) {
    return `<span class="workflow-status ${workflowStatusClass(task)}">${taskViewMarkup(taskWorkflowStateLabel(task))}</span>`;
  }
  return '';
}
function paintAllTasks(box, result, company, packagesOnly) {
  const {customer, customers} = getAppListState('alltasks');
  const rows = result.items.map((task, index) => {
    const status = (company && companyTaskStatusMarkup(task)) || (task.status === 'awaiting_invoice'
      ? '<span class="workflow-status review"><span data-mosh-language-label="Awaiting Billing"><span data-mosh-arabic-source>بانتظار الفوترة</span></span></span>'
      : task.status === 'invoiced'
        ? '<span class="workflow-status done"><span data-mosh-language-label="Billed"><span data-mosh-arabic-source>تمت الفوترة</span></span></span>'
        : `<span class="workflow-status ${workflowStatusClass(task)}">${taskViewMarkup(workflowEmployeeLabel(task))}</span>`);
    const packageCell = packagesOnly ? `<td data-mosh-record>${esc([task.parentTaskTitle, task.parentTaskNo].filter(Boolean).join(' · ') || '—')}</td>` : '';
    return `<tr${!company ? ` class="data" onclick="openTaskDetailsFromAll(${MoshTaskUI.arg(task.id)})"` : ''}>
      <td>${result.start + index + 1}</td>
      <td class="mt54-reference" hidden aria-hidden="true">${esc(task.taskNo || task.number)}</td>
      <td class="mt54-task-name">${MoshTaskUI.titleHtml?.(task)??esc(task.title)}${company&&task.canManageTaskServices===true?window.MoshTaskServices?.companyButton(task)??"":""}</td>
      ${packageCell}
      ${customer ? '' : `<td class="mt54-client-name">${esc(task.customer || '-')}</td>`}
      <td>${taskViewMarkup(departmentDisplayName(task.department) || '-')}</td>
      <td>${esc(task.assignee || '-')}</td>
      <td>${status}</td>
    </tr>`;
  }).join('');
  let emptyMessage = taskViewMarkup('لا يوجد مهام مطابقة.', 'No tasks match.');
  if (company && !String(getAppListState('alltasks').search || '').trim()) {
    emptyMessage = packagesOnly
      ? taskViewMarkup('لا توجد مهام باقات منجزة للعرض.', 'There are no completed package tasks to display.')
      : taskViewMarkup('لا توجد مهام متاحة للعرض.', 'There are no tasks to display.');
  }
  const table = rows ? `<table class="list-table" data-task-sequence><thead><tr>
    <th scope="col"><span data-mosh-language-label="Order"><span data-mosh-arabic-source>تسلسل</span></span></th><th class="mt54-reference" hidden aria-hidden="true"><span data-mosh-language-label="Task No."><span data-mosh-arabic-source>رقم المهمة</span></span></th>
    <th><span data-mosh-language-label="Task title"><span data-mosh-arabic-source>عنوان المهمة</span></span></th>
    ${packagesOnly ? `<th scope="col">${taskViewMarkup('الباقة', 'Package')}</th>` : ''}
    ${customer ? '' : '<th>'+taskViewMarkup('العميل','Customer')+'</th>'}<th><span data-mosh-language-label="Current department"><span data-mosh-arabic-source>القسم الحالي</span></span></th><th><span data-mosh-language-label="Employee"><span data-mosh-arabic-source>الموظف</span></span></th><th><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة</span></span></th>
  </tr></thead><tbody>${rows}</tbody></table>` : `<div class="empty">${emptyMessage}</div>`;
  box.innerHTML = `<div class="panel">${taskCustomerTools('alltasks',customers,customer,'بحث بالمهمة، العميل، القسم، الموظف...')}<div class="task-customer-table">${table}</div>${appListPagerHtml('alltasks', result, {search:false})}</div>`;
  bindTaskCustomerFilter(box,'alltasks');
}
// Child editors can be mounted separately from their parent. Reuse the loaded
// family without requesting package prices or placing them in the task document.
function adminPublicationEdit(task) {
  return window.MoshApi?.user?.canCorrectTaskCustomer === true && task?.status === 'in_progress'
    && !task.customerPackageId && !task.socialFlow
    && (task.followUp?.stage === 'published' || !!window.MoshTaskFollowUp?.awaitingPublication?.(task));
}

function adminTaskEditScope(task) {
  if (window.MoshApi?.user?.canCorrectTaskCustomer !== true) return '';
  if (adminPublicationEdit(task)) return 'publication';
  const seen = new Set();
  while (task && !seen.has(task.id)) {
    if (task.customerPackageId) return 'package';
    if (['pending','approved','free'].includes(task.pricingStatus)) return task.pricingStatus;
    if (!task.parentTaskId) break;
    seen.add(task.id);
    task = state.salesTasks.find(row => String(row.id) === String(task.parentTaskId));
  }
  return '';
}

function confirmTaskEdit(scope, departmentChanged) {
  if (!scope) return true;
  const messages = {
    publication: ['أُرسلت المهمة للنشر. سيبقى سجل النشر والتمويل كما هو. هل تحفظ التعديلات؟',
      'This task was sent for publishing. Publishing and funding records will stay the same. Save changes?'],
    package: ['هذه المهمة ضمن باقة. إذا كانت الباقة مسعّرة فسيبقى سعرها كما هو. هل تحفظ التعديلات؟',
      'This task belongs to a package. Its price, if set, will stay the same. Save changes?'],
    pending: departmentChanged
      ? ['المهمة بانتظار التسعير. سيعيد نقلها إلى قسم آخر فتح التسعير. هل تتابع؟',
        'Pricing is pending. Moving to another department will reopen pricing. Continue?']
      : ['المهمة بانتظار التسعير. لن يتغيّر السعر المقترح. هل تحفظ التعديلات؟',
        'Pricing is pending. The proposed price will stay the same. Save changes?'],
    approved: ['المهمة مسعّرة. سيبقى السعر المعتمد كما هو. هل تحفظ التعديلات؟',
      'This task has an approved price. The price will stay the same. Save changes?'],
    free: ['ستبقى المهمة مجانية. هل تحفظ التعديلات؟','This task will remain free of charge. Save changes?']
  };
  const [ar,en] = messages[scope], language = window.MoshLanguage;
  return window.confirm(language ? language.uiPlain(language.uiCaption(ar,en)) : ar);
}

function canEditTaskAssignment(task) {
  const auth = window.MoshAuth37;
  const actor = window.MoshApi?.user;
  if (adminPublicationEdit(task)) return false;
  if (task.customerPackageId && task.department === 'المهمات' && task.employeeState === 'finished') return false;
  if (!actor || !auth || task.sharedDistributionRoot || socialAssignmentLocked(task)) return false;
  const module = auth.departmentApp(task.department) || (task.department === 'المهمات' ? 'tasks' : task.department);
  return staffManagesDepartment(actor.employeeId, task.department,'work')
    || (auth.canModule(module, 'edit','work') && auth.canModule(module, 'assign','work'));
}

function taskDepartmentLocked(task) {
  if (task.customerPackageId && task.department === 'المهمات' && task.employeeState === 'finished') return true;
  return !!(task.socialFlow || task.sharedDistributionRoot || task.sharedTeamContainer || task.sharedDistributionChild
    || window.MoshTaskFollowUp?.queueRoute?.(task) || window.MoshTaskFollowUp?.blocksCompletion?.(task));
}

function taskEditorAssignees(department) {
  if (!department) return [];
  const profiles = getDepartmentStaff(department);
  const manager = getDepartmentManager(department,'work');
  if (manager && !profiles.some(profile => String(profile.id) === String(manager.id))) profiles.unshift(manager);
  return profiles.filter(profile => profile.id && normalizeStaffName(profile.name) && profile.active!==false && !profile.archivedAt && !profile.deletedAt && isStaffAssignable(profile));
}

function taskEditorCurrentAssignee(task) {
  if (task.pendingManagerDistribution) return '';
  return task.assigneeId ? String(task.assigneeId) : (normalizeStaffName(task.assignee) ? 'existing-legacy-assignee' : '');
}

function taskEditorAssigneeMarkup(task, editable) {
  const id = esc('taskEditAssignee_' + task.id);
  return editable ? '<select id="' + id + '"></select>'
    : '<input id="' + id + '" value="' + esc(task.pendingManagerDistribution ? 'بانتظار التوزيع' : task.assignee || '') + '" readonly>';
}

function mountTaskEditorAssignees(task) {
  const field = document.getElementById('taskEditAssignee_' + task.id);
  const department = document.getElementById('taskEditDepartment_' + task.id);
  if (field?.tagName !== 'SELECT' || !department) return;
  const original = taskEditorCurrentAssignee(task);
  const populate = () => {
    // Changing departments hands the task to the receiving queue, even with the same manager.
    if (department.value !== task.department && department.value !== 'الإدارة') {
      const queued = new Option('بانتظار توزيع مدير القسم المستلم', '');
      window.MoshLanguage?.setAttribute(queued, 'label', queued.text, 'Awaiting assignment by the receiving manager');
      field.replaceChildren(queued);
      return;
    }
    const profiles = taskEditorAssignees(department.value);
    const empty = new Option('غير موزّعة', '');
    window.MoshLanguage?.setAttribute(empty, 'label', 'غير موزّعة', 'Unassigned');
    const options = profiles.map(profile => new Option(profile.name, String(profile.id)));
    if (department.value === task.department && original && !options.some(option => option.value === original)) {
      const current = new Option(task.assignee || getStaffProfileById(task.assigneeId)?.name || '—', original);
      current.disabled = true;
      options.unshift(current);
    }
    field.replaceChildren(empty, ...options);
    if (department.value === task.department) field.value = original;
  };
  populate();
  department.addEventListener('change', populate);
}

function readTaskEditorAssignment(task, department, field) {
  const current = {department: task.department, assignee: task.assignee || '', assigneeId: String(task.assigneeId || ''), changed: false};
  if (field?.tagName !== 'SELECT' || field.disabled || !canEditTaskAssignment(task)) return current;
  const nextDepartment = department.value;
  // A locked selector must never reset the assignee when saving unrelated fields.
  if (department.disabled && nextDepartment !== current.department) return current;
  if (nextDepartment !== current.department) {
    if (taskDepartmentLocked(task) || !nextDepartment) return null;
    if (nextDepartment !== 'الإدارة') return {department: nextDepartment, assignee: '', assigneeId: '', changed: true};
  }
  const selected = field.value;
  if (nextDepartment === current.department && selected === taskEditorCurrentAssignee(task)) return current;
  const profile = selected ? taskEditorAssignees(nextDepartment).find(person => String(person.id) === selected) : null;
  if (selected && !profile) {
    window.MoshValidation09?.report([[field, 'اختر موظفاً نشطاً من القسم المنفّذ.']]);
    return null;
  }
  const self = selected && nextDepartment === task.department && !taskEditorCurrentAssignee(task)
    && String(window.MoshApi?.user?.employeeId || '') === selected
    && String(getDepartmentManager(nextDepartment,'work')?.id || '') === selected;
  return {department: nextDepartment, assignee: profile ? normalizeStaffName(profile.name) : '',
    assigneeId: profile ? String(profile.id) : '', changed: true,
    assignmentMode: self ? 'manager_self' : profile ? 'manager_assigned' : 'manager'};
}

function openTaskDetails(id){setDirtyState(false);const t=(state.salesTasks||[]).find(x=>String(x.id)===String(id));if(!t)return;closeSubTaskWorkspace();const ctx=activeTaskViewContext||{source:'all',containerId:'allTasksContainer',department:''};const containerId=ctx.containerId||'allTasksContainer';const box=document.getElementById(containerId);if(!box)return;const backAction=fullTaskBackAction();const isWorkProofView=ctx.source==='workproof';const isDepartmentView=ctx.source==='department'||isWorkProofView;const assignmentEditable=!isDepartmentView&&canEditTaskAssignment(t);const departmentLocked=assignmentEditable&&!taskDepartmentLocked(t)?'':'disabled';const basicReadonly=isDepartmentView?'readonly':'';
const referenceReadonly=adminTaskEditScope(t)?'readonly':basicReadonly;
// Local redraws after discarding edits or finishing a subtask skip the page loader.
if (isTaskBoardDetail()) box.dataset.taskPageDetailId = String(id);
const subTaskProgress=isTaskBoardDetail()?null:getSubTaskProgress(t.id,approvalSubTasks(t));
box.innerHTML=`
  <div class="toolbar">
   <div class="toolbar-left">
    <button type="button" class="btn" onclick="${backAction}">${taskViewMarkup(ctx.returnTo==='adminTasks'?'رجوع لمهام الإدارة':ctx.source==='workproof'?'رجوع لمتابعة العمل':ctx.source==='accountingPackages'?'رجوع لقائمة الباقات':ctx.source==='department'?'رجوع لمهام القسم':'رجوع للمهمات')}</button>
    ${isWorkProofView?'':`<button type="button" class="btn save-btn" onclick="saveTaskChanges(${MoshTaskUI.arg(t.id)},'${containerId}','${ctx.source==='department'?'department':'all'}')">${taskViewMarkup('حفظ')}</button>`}
    ${isWorkProofView?'':`<button type="button" class="btn cancel-edit-btn" onclick="${backAction}">${taskViewMarkup("إلغاء الأمر")}</button>`}
    ${ctx.source==='all'?`<button type="button" class="btn delete-task-btn" onclick="deleteMainTask(${MoshTaskUI.arg(t.id)})">${taskViewMarkup("حذف المهمة")}</button>`:''}
    <h2 style="margin:0" class="mt54-task-name">${esc(t.title)}${t.parentTaskId?` <span class="muted">— ${esc(t.parentTaskTitle||'-')}</span>`:''}</h2>
   </div>
  </div>

  <div class="sales-task-card">

   <div class="field-grid">
    <div class="field"><label><span data-mosh-language-label="Task Name"><span data-mosh-arabic-source>اسم المهمة</span></span></label><input id="taskEditTitle_${t.id}" value="${esc(t.title||'')}" ${basicReadonly}></div>
    <div class="field mt54-reference" hidden aria-hidden="true"><label><span data-mosh-language-label="Task No."><span data-mosh-arabic-source>رقم المهمة</span></span></label><input id="taskEditTaskNo_${t.id}" value="${esc(t.taskNo||t.number||'')}" ${basicReadonly}></div>
    <div class="field">
     <label><span data-mosh-language-label="Customer"><span data-mosh-arabic-source>العميل</span></span></label>
     <input id="taskEditCustomer_${t.id}" list="taskCustomersList_${t.id}" autocomplete="off" value="${esc(t.customer||'')}" ${t.customerPackageId?'readonly':referenceReadonly}>
     <datalist id="taskCustomersList_${t.id}">${customersCatalog.map(c=>`<option value="${esc(MoshCustomerNames36.display(c))}" label="${esc(MoshCustomerNames36.display(c))}"></option>`).join('')}</datalist>
    </div>
    <div class="field"><label><span data-mosh-language-label="Sales Order Reference"><span data-mosh-arabic-source>مرجع أمر المبيعات</span></span></label><input id="taskEditSalesOrderNo_${t.id}" value="${esc(t.salesOrderNo||'')}" ${referenceReadonly}></div>
    ${window.MoshPersonalTask?.isPersonal(t)?`
    <div class="field"><label for="taskEditCreator_${esc(t.id)}"><span data-mosh-language-label="Task Creator"><span data-mosh-arabic-source>منشئ المهمة</span></span></label><input id="taskEditCreator_${esc(t.id)}" value="${esc(t.createdBy||'—')}" readonly></div>`:`
    <div class="field"><label><span data-mosh-language-label="Task origin"><span data-mosh-arabic-source>منشأ المهمة</span></span></label><input id="taskEditOrigin_${t.id}" value="${esc(t.origin||(t.salesOrderId?'أمر مبيعات':'مهمة مباشرة'))}" ${referenceReadonly}></div>
    <div class="field"><label><span data-mosh-language-label="Created by"><span data-mosh-arabic-source>أنشأها</span></span></label><input value="${esc(t.createdBy||'محمد')}" readonly></div>`}
    <div class="field">
     <label><span data-mosh-language-label="Current department"><span data-mosh-arabic-source>القسم الحالي</span></span></label>
     <select id="taskEditDepartment_${t.id}" ${departmentLocked}>
      ${t.department==='المهمات'?'<option value="المهمات" selected data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Tasks Department&quot;]}">قسم المهمات</option>':''}${salesTaskDepartments.map(d=>`<option value="${d}" ${d===t.department?'selected':''}${window.MoshLanguage?.translatedAttributes("label",departmentDisplayName(d),null)??""}>${departmentDisplayName(d)}</option>`).join('')}
     </select>
    </div>
    <div class="field"><label for="taskEditAssignee_${esc(t.id)}"><span data-mosh-language-label="Person Responsible"><span data-mosh-arabic-source>المسؤول</span></span></label>${taskEditorAssigneeMarkup(t, assignmentEditable)}</div>
    <div class="field"><label><span data-mosh-language-label="Due Date"><span data-mosh-arabic-source>الموعد</span></span></label><input id="taskEditDueDate_${t.id}" type="date" value="${esc(t.dueDate||'')}" ${basicReadonly}></div>
   </div>

   <div class="field" style="grid-template-columns:1fr;margin-top:12px">
    <label><span data-mosh-language-label="Full Task Details"><span data-mosh-arabic-source>تفاصيل المهمة بشكل كامل</span></span></label>
    <textarea id="taskEditDescription_${t.id}" rows="5" ${basicReadonly}>${esc(t.description||'')}</textarea>
   </div>

   <div class="field" style="grid-template-columns:1fr;margin-top:12px">
    <label><span data-mosh-language-label="Notes to read before starting"><span data-mosh-arabic-source>ملاحظات يجب الاطلاع عليها قبل تنفيذ المهمة</span></span></label>
    <textarea id="taskEditNotes_${t.id}" rows="4" ${basicReadonly}>${esc(t.notes||'')}</textarea>
   </div>

   ${!isWorkProofView?window.MoshTaskServices?.panelMarkup(t)??"":""}
    ${taskWorkflowPanelHtml(t,containerId)}

   ${isDepartmentView?'':taskAttachmentsSection(t,'taskAttachmentsAll')}

   ${isTaskBoardDetail()?taskBoardChildrenPanel(t):!t.parentTaskId?`
   <div class="panel" style="margin-top:16px">
    <div class="toolbar" style="padding:0 0 12px 0;margin:0">
     <div class="toolbar-left"><h3 style="margin:0"><span data-mosh-language-label="Subtasks"><span data-mosh-arabic-source>المهام الفرعية</span></span></h3></div>
     ${isWorkProofView?'':`<button type="button" class="btn primary" onclick="openSubTaskModal(${MoshTaskUI.arg(t.id)})">${taskViewMarkup("+ إضافة مهمة فرعية")}</button>`}
    </div>

    ${getSubTasks(t.id).length?`
     <table class="list-table">
      <thead><tr><th class="mt54-reference" hidden aria-hidden="true"><span data-mosh-language-label="Task No."><span data-mosh-arabic-source>رقم المهمة</span></span></th><th><span data-mosh-language-label="Task title"><span data-mosh-arabic-source>عنوان المهمة</span></span></th><th><span data-mosh-language-label="Department"><span data-mosh-arabic-source>القسم</span></span></th><th><span data-mosh-language-label="Person Responsible"><span data-mosh-arabic-source>المسؤول</span></span></th><th><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة</span></span></th></tr></thead>
      <tbody>
       ${getSubTasks(t.id).map(st=>`<tr class="data" onclick="openSubTaskDetails(${MoshTaskUI.arg(st.id)},${MoshTaskUI.arg(t.id)})">
        <td class="mt54-reference" hidden aria-hidden="true">${esc(st.taskNo||st.number)}</td>
        <td class="mt54-task-name">${MoshTaskUI.titleHtml?.(st)??esc(st.title)}${st.parentTaskTitle?` <span class="muted">— ${esc(st.parentTaskTitle)}</span>`:''}</td>
        <td>${esc(st.department||'-')}</td>
        <td>${esc(st.assignee||'-')}</td>
        <td>${taskViewMarkup(workflowEmployeeLabel(st))}</td>
       </tr>`).join('')}
      </tbody>
     </table>`:'<div class="empty"><span data-mosh-language-label="There are no subtasks yet."><span data-mosh-arabic-source>لا يوجد مهام فرعية حتى الآن.</span></span></div>'}
   </div>`:''}

   ${subTaskProgress?.total?`
    <div class="panel" style="margin-top:14px">
     <b>${t.customerPackageId?taskViewMarkup('تقدم المهام الفرعية','Subtask progress'):taskViewMarkup('تقدم الباقة:','Package progress:')}</b> ${subTaskProgress.done} <span data-mosh-language-label="From"><span data-mosh-arabic-source>من</span></span> ${subTaskProgress.total} ${t.customerPackageId?taskViewMarkup('مهام فرعية مكتملة','Completed subtasks'):taskViewMarkup('خدمات منتهية','Completed services')}
     <div class="muted" style="margin-top:6px">
      ${(window.MoshLanguage?window.MoshLanguage.uiHtml(((subTaskProgress.done<subTaskProgress.total)?(window.MoshLanguage.uiCaption('عند اكتمال المهام الفرعية، ترجع المهمة الرئيسية لمدير القسم ليقرر ترحيلها أو إنهاءها.',"When all subtasks are complete, the main task returns to the department manager to decide whether to forward or close it.")):(window.MoshLanguage.uiCaption('جميع المهام الفرعية مكتملة.',"All subtasks are complete.")))):(subTaskProgress.done<subTaskProgress.total
?'عند اكتمال المهام الفرعية، ترجع المهمة الرئيسية لمدير القسم ليقرر ترحيلها أو إنهاءها.'
:'جميع المهام الفرعية مكتملة.'))}
     </div>
    </div>`:''}

   <details class="task-activities">
    <summary><span data-mosh-language-label="Activities"><span data-mosh-arabic-source>النشاطات</span></span> <span class="task-activities-count">${(t.history||[]).length}</span></summary>
    <div class="task-activities-body">
     ${(t.history||[]).slice().reverse().map(h=>`<div class="message">
      <div class="meta">${esc(h.time)}${h.by?` · ${esc(h.by)}`:''}</div>
      ${MoshTaskUI.historyMarkup(h.text)}
     </div>`).join('')|| '<div class="muted" style="padding:10px"><span data-mosh-language-label="There is no activity."><span data-mosh-arabic-source>لا يوجد نشاطات.</span></span></div>'}
    </div>
   </details>

  </div>`;mountTaskEditorAssignees(t);refreshSaveButtons();if(!isDepartmentView && Array.isArray(t.attachments)&&t.attachments.length){hydrateTaskAttachments(t.id,'taskAttachmentsAll_'+t.id);}
if(isDepartmentView){setTimeout(async()=>{await hydrateTaskChatMedia();const thread=document.getElementById('taskChatThread_'+t.id);if(thread&&!thread.closest('[data-chat34-task]'))thread.scrollTop=thread.scrollHeight;},40);}
}
function openSubTaskDetails(id,parentId){const t=(state.salesTasks||[]).find(x=>String(x.id)===String(id) && String(x.parentTaskId)===String(parentId));const parent=(state.salesTasks||[]).find(x=>String(x.id)===String(parentId));const containerId=activeTaskViewContext?.containerId||'allTasksContainer';const parentView=document.getElementById(containerId);if(!t||!parent||!parentView)return;setDirtyState(false);
let box=document.getElementById('subTaskDetailsWorkspace');
if (window.isTaskBoardDetail?.()) parentView.dataset.taskPageDetailId = String(id);
const opening=box?.nextElementSibling!==parentView;
if(opening){
 closeSubTaskWorkspace();
 box=document.createElement('section');box.id='subTaskDetailsWorkspace';(window.MoshLanguage?window.MoshLanguage.writeUiAttribute(box,'aria-label',window.MoshLanguage.uiCaption('تفاصيل المهمة الفرعية',"Subtask details")):(box.setAttribute('aria-label','تفاصيل المهمة الفرعية')));
 parentView.before(box);parentView.classList.add('subtask-parent-view-hidden');
}
const assignmentEditable=activeTaskViewContext?.source!=='workproof'&&canEditTaskAssignment(t);
const referenceReadonly=adminTaskEditScope(t)?'readonly':'';
box.innerHTML=`
  <div class="toolbar">
   <div class="toolbar-left">
    <button type="button" class="btn" data-subtask-back onclick="${window.isTaskBoardDetail?.()?`openTaskDetailsFromAll(${MoshTaskUI.arg(parent.id)},{boardPath:true})`:`openTaskDetails(${MoshTaskUI.arg(parent.id)})`}"><span data-mosh-language-label="Back to parent task"><span data-mosh-arabic-source>رجوع للمهمة الرئيسية</span></span></button>
    <button class="btn save-btn" onclick="saveSubTaskChanges(${MoshTaskUI.arg(t.id)},${MoshTaskUI.arg(parent.id)})"><span data-mosh-language-label="Save"><span data-mosh-arabic-source>حفظ</span></span></button>
    <button class="btn cancel-edit-btn" onclick="cancelTaskChanges(${MoshTaskUI.arg(t.id)},'allTasksContainer','subtask',${MoshTaskUI.arg(parent.id)})"><span data-mosh-language-label="Cancel"><span data-mosh-arabic-source>إلغاء الأمر</span></span></button>
    <button type="button" class="btn delete-task-btn" onclick="deleteSubTask(${MoshTaskUI.arg(t.id)},${MoshTaskUI.arg(parent.id)})"><span data-mosh-language-label="Delete subtask"><span data-mosh-arabic-source>حذف المهمة الفرعية</span></span></button>
    <h2 style="margin:0" class="mt54-task-name">${esc(t.title)}</h2>
   </div>
  </div>

  <div class="sales-task-card">
   <div class="field-grid">
    <div class="field"><label><span data-mosh-language-label="Task Name"><span data-mosh-arabic-source>اسم المهمة</span></span></label><input id="taskEditTitle_${t.id}" value="${esc(t.title||'')}"></div>
    <div class="field mt54-reference" hidden aria-hidden="true"><label><span data-mosh-language-label="Task No."><span data-mosh-arabic-source>رقم المهمة</span></span></label><input id="taskEditTaskNo_${t.id}" value="${esc(t.taskNo||t.number||'')}"></div>
    <div class="field"><label><span data-mosh-language-label="Customer"><span data-mosh-arabic-source>العميل</span></span></label><input id="taskEditCustomer_${t.id}" ${referenceReadonly} list="taskCustomersList_${t.id}" autocomplete="off" value="${esc(t.customer||'')}"><datalist id="taskCustomersList_${t.id}">${customersCatalog.map(c=>`<option value="${esc(MoshCustomerNames36.display(c))}" label="${esc(MoshCustomerNames36.display(c))}"></option>`).join('')}</datalist></div>
    <div class="field"><label><span data-mosh-language-label="Sales Order Reference"><span data-mosh-arabic-source>مرجع أمر المبيعات</span></span></label><input id="taskEditSalesOrderNo_${t.id}" ${referenceReadonly} value="${esc(t.salesOrderNo||'')}"></div>
    <div class="field"><label><span data-mosh-language-label="Task origin"><span data-mosh-arabic-source>منشأ المهمة</span></span></label><input id="taskEditOrigin_${t.id}" ${referenceReadonly} value="${esc(t.origin||(t.salesOrderId?'أمر مبيعات':'مهمة مباشرة'))}"></div>
    <div class="field"><label><span data-mosh-language-label="Created by"><span data-mosh-arabic-source>أنشأها</span></span></label><input value="${esc(t.createdBy||'محمد')}" readonly></div>
    <div class="field"><label><span data-mosh-language-label="Current department"><span data-mosh-arabic-source>القسم الحالي</span></span></label>
      <select id="taskEditDepartment_${t.id}" ${assignmentEditable&&!taskDepartmentLocked(t)?'':'disabled'}>
       ${t.department==='المهمات'?'<option value="المهمات" selected data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Tasks Department&quot;]}">قسم المهمات</option>':''}${salesTaskDepartments.map(d=>`<option value="${d}" ${d===t.department?'selected':''}${window.MoshLanguage?.translatedAttributes("label",departmentDisplayName(d),null)??""}>${departmentDisplayName(d)}</option>`).join('')}
      </select>
    </div>
    <div class="field"><label for="taskEditAssignee_${esc(t.id)}"><span data-mosh-language-label="Person Responsible"><span data-mosh-arabic-source>المسؤول</span></span></label>${taskEditorAssigneeMarkup(t, assignmentEditable)}</div>
    <div class="field"><label><span data-mosh-language-label="Due Date"><span data-mosh-arabic-source>الموعد</span></span></label><input id="taskEditDueDate_${t.id}" type="date" value="${esc(t.dueDate||'')}"></div>
   </div>

   <div class="field" style="grid-template-columns:1fr;margin-top:12px"><label><span data-mosh-language-label="Full Task Details"><span data-mosh-arabic-source>تفاصيل المهمة بشكل كامل</span></span></label><textarea id="taskEditDescription_${t.id}" rows="5">${esc(t.description||'')}</textarea></div>
   <div class="field" style="grid-template-columns:1fr;margin-top:12px"><label><span data-mosh-language-label="Notes to read before starting"><span data-mosh-arabic-source>ملاحظات يجب الاطلاع عليها قبل تنفيذ المهمة</span></span></label><textarea id="taskEditNotes_${t.id}" rows="4">${esc(t.notes||'')}</textarea></div>

   ${t.status==='in_progress'&&!window.MoshSocialSubtask?.pending(t)&&!window.MoshTaskFollowUp?.blocksCompletion?.(t)?`<div style="margin-top:14px"><button class="btn primary" onclick="finishSubTask(${MoshTaskUI.arg(t.id)},${MoshTaskUI.arg(parent.id)})"><span data-mosh-language-label="Complete Subtask"><span data-mosh-arabic-source>إنهاء المهمة الفرعية</span></span></button></div>`:''}

   ${window.taskBoardChildrenPanel?.(t)??''}
   ${window.MoshTaskServices?.panelMarkup(t)??""}
    <details class="task-activities">
    <summary><span data-mosh-language-label="Activities"><span data-mosh-arabic-source>النشاطات</span></span> <span class="task-activities-count">${(t.history||[]).length}</span></summary>
    <div class="task-activities-body">
     ${(t.history||[]).slice().reverse().map(h=>`<div class="message"><div class="meta">${esc(h.time)}</div>${MoshTaskUI.historyMarkup(h.text)}</div>`).join('')|| '<div class="muted" style="padding:10px"><span data-mosh-language-label="There is no activity."><span data-mosh-arabic-source>لا يوجد نشاطات.</span></span></div>'}
    </div>
   </details>
  </div>`;mountTaskEditorAssignees(t);refreshSaveButtons();if(opening)box.scrollIntoView?.({block:'start'});}
function closeSubTaskWorkspace(){
 const box=document.getElementById('subTaskDetailsWorkspace');
 if(!box)return;
 box.nextElementSibling?.classList.remove('subtask-parent-view-hidden');
 box.remove();
}
function saveSubTaskChanges(id,parentId){const t=(state.salesTasks||[]).find(x=>String(x.id)===String(id) && String(x.parentTaskId)===String(parentId));if(!t)return;const title=document.getElementById('taskEditTitle_'+id);const taskNo=document.getElementById('taskEditTaskNo_'+id);const customer=document.getElementById('taskEditCustomer_'+id);const salesOrderNo=document.getElementById('taskEditSalesOrderNo_'+id);const origin=document.getElementById('taskEditOrigin_'+id);const department=document.getElementById('taskEditDepartment_'+id);const assignee=document.getElementById('taskEditAssignee_'+id);const dueDate=document.getElementById('taskEditDueDate_'+id);const description=document.getElementById('taskEditDescription_'+id);const notes=document.getElementById('taskEditNotes_'+id);if(!department)return;const oldDepartment=t.department;const assignment=readTaskEditorAssignment(t,department,assignee);if(!assignment)return;
const priceScope=adminTaskEditScope(t);
if(!confirmTaskEdit(priceScope,assignment.department!==t.department))return;
const {department:newDepartment,assignee:nextAssignee,assigneeId:nextAssigneeId,changed:staffChanged}=assignment;pushAppUndo();if(title)t.title=title.value.trim()|| t.title;if(taskNo&&!priceScope){t.taskNo=taskNo.value.trim()|| t.taskNo || t.number;t.number=t.taskNo;}
if(!priceScope&&customer&&(customer.value.trim()||t.customer||t.salesOrderId)){const catalogCustomer=getCatalogCustomerByName(customer.value);if(!catalogCustomer){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('العميل غير موجود ضمن قائمة العملاء. اختر عميل موجود من القائمة.'))??(window.MoshLanguage.uiCaption('العميل غير موجود ضمن قائمة العملاء. اختر عميل موجود من القائمة.',"This customer does not exist. Select an existing customer from the list.")))):(window.MoshLanguage?.english('العميل غير موجود ضمن قائمة العملاء. اختر عميل موجود من القائمة.') ?? 'العميل غير موجود ضمن قائمة العملاء. اختر عميل موجود من القائمة.'))));customer.focus();return;}
t.customer=catalogCustomer.name;}
if(!priceScope){
 if(salesOrderNo)t.salesOrderNo=salesOrderNo.value.trim();
 if(origin)t.origin=origin.value.trim();
}
if(staffChanged&&t.assignee)closeTaskWorkSession(t,'reassigned_from_subtask_editor');t.department=newDepartment;if(!priceScope||staffChanged){t.assignee=nextAssignee;t.assigneeId=nextAssigneeId;}if(staffChanged){t.employeeState='new';t.assignmentMode=assignment.assignmentMode||'manager';resetTaskReviewWorkflow(t);}t.dueDate=dueDate?dueDate.value:'';t.description=description?description.value:'';t.notes=notes?notes.value:'';t.history=t.history||[];if(oldDepartment!==newDepartment){t.history.push({text:`تم حفظ المهمة الفرعية وتحويلها من ${oldDepartment} إلى ${newDepartment}`,time:activityTimestamp(),by:currentUserDisplayName()
});}else{t.history.push({text:'تم حفظ تعديلات المهمة الفرعية.',time:activityTimestamp(),by:currentUserDisplayName()
});}
save();setDirtyState(false);openSubTaskDetails(id,parentId);}
async function finishSubTask(id,parentId){if(!await confirmSubTaskCompletion(id,parentId,'تم إنهاء المهمة الفرعية.'))return false;window.MoshUI19?.toast?.('تم إنهاء المهمة الفرعية.');openTaskDetails(parentId);}
let pendingTaskDelete=null;function deleteMainTask(id){const t=(state.salesTasks||[]).find(x=>String(x.id)===String(id)&& !x.parentTaskId);if(!t)return;const subs=getSubTasks(id);pendingTaskDelete={type:'main',id:String(id)};const text=document.getElementById('deleteTaskConfirmText');if(text){text.innerHTML=`هل أنت متأكد من حذف المهمة <b class="mt54-task-name">${esc(t.title)}</b>؟
   ${subs.length?`<div style="margin-top:8px"><span data-mosh-language-label="Also deleted:"><span data-mosh-arabic-source>سيتم أيضًا حذف</span></span> <b>${subs.length}</b> <span data-mosh-language-label="Linked subtask."><span data-mosh-arabic-source>مهمة فرعية مرتبطة بها.</span></span></div>`:''}`;}
const modal=document.getElementById('deleteTaskConfirmModal');if(modal)modal.classList.add('show');}
function deleteSubTask(id,parentId){const t=(state.salesTasks||[]).find(x=>String(x.id)===String(id)&& String(x.parentTaskId)===String(parentId));if(!t)return;pendingTaskDelete={type:'sub',id:String(id),parentId:String(parentId)};const text=document.getElementById('deleteTaskConfirmText');if(text){text.innerHTML=`هل أنت متأكد من حذف المهمة الفرعية <b class="mt54-task-name">${esc(t.title)}</b>؟`;}
const modal=document.getElementById('deleteTaskConfirmModal');if(modal)modal.classList.add('show');}
function closeDeleteTaskConfirm(){pendingTaskDelete=null;const modal=document.getElementById('deleteTaskConfirmModal');if(modal)modal.classList.remove('show');}
function confirmTaskDelete(){if(!pendingTaskDelete)return;const request={...pendingTaskDelete};const tasks=state.salesTasks||[];pushAppUndo();if(request.type==='main'){for(let i=tasks.length-1;i>=0;i--){const row=tasks[i];if(String(row.id)===request.id || String(row.parentTaskId)===request.id){tasks.splice(i,1);}
}
state.salesTasks=tasks;save();setDirtyState(false);closeDeleteTaskConfirm();renderAllTasks();return;}
if(request.type==='sub'){const parent=tasks.find(x=>String(x.id)===request.parentId && !x.parentTaskId);const idx=tasks.findIndex(x=>String(x.id)===request.id && String(x.parentTaskId)===request.parentId);if(idx!==-1){const removed=tasks[idx];tasks.splice(idx,1);if(parent){parent.history=parent.history||[];parent.history.push({text:`تم حذف المهمة الفرعية: ${removed.title} (${removed.taskNo||removed.number})`,time:activityTimestamp()
});}
}
state.salesTasks=tasks;save();setDirtyState(false);closeDeleteTaskConfirm();if(parent){openTaskDetails(parent.id);}else{renderAllTasks();}
}
}
window.deleteMainTask=deleteMainTask;window.deleteSubTask=deleteSubTask;window.confirmTaskDelete=confirmTaskDelete;window.closeDeleteTaskConfirm=closeDeleteTaskConfirm;function cancelTaskChanges(id,containerId,source,department){setDirtyState(false);if(source==='department'){renderDepartmentTasks(department||activeTaskViewContext?.department||'',containerId);}else if(source==='project'){openProjectDepartment(department);}else if(source==='subtask'){openTaskDetails(department);}else{renderAllTasks();}
}
function saveTaskChanges(id,containerId,source,parentId){if(window.MoshDeadline34&&!window.MoshDeadline34.ready('taskEditDueDate_'+id))return;const t=(state.salesTasks||[]).find(x=>x.id===id);if(!t)return;const department=document.getElementById('taskEditDepartment_'+id);const assignee=document.getElementById('taskEditAssignee_'+id);const dueDate=document.getElementById('taskEditDueDate_'+id);const notes=document.getElementById('taskEditNotes_'+id);if(!department)return;const oldDepartment=t.department;const assignment=readTaskEditorAssignment(t,department,assignee);if(!assignment)return;
const priceScope=adminTaskEditScope(t);
if(!confirmTaskEdit(priceScope,assignment.department!==t.department))return;
const {department:newDepartment,assignee:nextAssignee,assigneeId:nextAssigneeId,changed:staffChanged}=assignment;pushAppUndo();if(source==='all' || source==='subtask' || source==='department'){const title=document.getElementById('taskEditTitle_'+id);const taskNo=document.getElementById('taskEditTaskNo_'+id);const customer=document.getElementById('taskEditCustomer_'+id);const salesOrderNo=document.getElementById('taskEditSalesOrderNo_'+id);const origin=document.getElementById('taskEditOrigin_'+id);const description=document.getElementById('taskEditDescription_'+id);if(title){const oldTitle=t.title;t.title=title.value.trim()|| t.title;if(!t.parentTaskId && oldTitle!==t.title){(state.salesTasks||[]).forEach(st=>{if(String(st.parentTaskId)===String(t.id)){st.parentTaskTitle=t.title;}
});}
}
if(taskNo&&!priceScope){t.taskNo=taskNo.value.trim()|| t.taskNo || t.number;t.number=t.taskNo;}
if(!priceScope&&!t.customerPackageId&&customer&&(customer.value.trim()||t.customer||t.salesOrderId)){const catalogCustomer=getCatalogCustomerByName(customer.value);if(!catalogCustomer){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('العميل غير موجود ضمن قائمة العملاء. اختر عميل موجود من القائمة.'))??(window.MoshLanguage.uiCaption('العميل غير موجود ضمن قائمة العملاء. اختر عميل موجود من القائمة.',"This customer does not exist. Select an existing customer from the list.")))):(window.MoshLanguage?.english('العميل غير موجود ضمن قائمة العملاء. اختر عميل موجود من القائمة.') ?? 'العميل غير موجود ضمن قائمة العملاء. اختر عميل موجود من القائمة.'))));customer.focus();return;}
t.customer=catalogCustomer.name;}
if(!priceScope){
 if(salesOrderNo)t.salesOrderNo=salesOrderNo.value.trim();
 if(origin)t.origin=origin.value.trim();
}
if(description)t.description=description.value;}
const oldAssignee=t.assignee||'';if(oldAssignee&&staffChanged)closeTaskWorkSession(t,'reassigned_from_task_editor');if(!priceScope||staffChanged){t.assignee=nextAssignee;t.assigneeId=nextAssigneeId;}t.dueDate=dueDate?dueDate.value:'';t.dueRule=window.MoshDeadline34?.ruleFor('taskEditDueDate_'+id,t)||null;t.notes=notes?notes.value:'';t.department=newDepartment;if(staffChanged){t.employeeState='new';t.assignmentMode=assignment.assignmentMode||'manager';resetTaskReviewWorkflow(t);}
t.history=t.history||[];if(oldDepartment!==newDepartment){t.history.push({text:`تم حفظ المهمة وتحويلها من ${oldDepartment} إلى ${newDepartment}`,time:activityTimestamp()});}else{t.history.push({text:'تم حفظ تعديلات المهمة.',time:activityTimestamp(),by:currentUserDisplayName()});}
save();setDirtyState(false);if(source==='department'){activeTaskViewContext={source:'department',containerId,department:t.department};openTaskDetails(id);}else if(source==='project'){openProjectDepartment(newDepartment);}else if(source==='subtask'){openSubTaskDetails(id,parentId);}else{openTaskDetails(id);}
}
function transferAllTask(id){const t=state.salesTasks.find(x=>x.id===id);if(!t || t.status!=='in_progress')return;const sel=document.getElementById('allTaskDept_'+id);if(!sel)return;const next=sel.value;if(next===t.department)return;pushAppUndo();const prev=t.department;closeTaskWorkSession(t,'transferred');t.department=next;t.assignee='';t.assigneeId='';t.assignmentMode='manager';t.employeeState='new';resetTaskReviewWorkflow(t);t.history=t.history||[];t.history.push({text:`تم تحويل المهمة من ${prev} إلى ${next}`,time:activityTimestamp()});save();renderAllTasks();}
async function finishAllTask(id){
 const t=state.salesTasks.find(x=>String(x.id)===String(id));if(!t||t.status!=='in_progress'||t.parentTaskId)return;
 if(t.pricingStatus==='pending'||window.MoshTaskFollowUp?.blocksCompletion?.(t))return;
 if(t.canApproveForPublishing===true||taskNeedsPricing(t))return managerFinishAndInvoice(id,'allTasksContainer',t.department);
 if(isLegacyAccountingPackage(t)){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('هذه باقة. إنهاء الباقة وإرسالها للفوترة يتم من «قائمة الباقات» في قسم المحاسبة.'))??(window.MoshLanguage.uiCaption('هذه باقة. إنهاء الباقة وإرسالها للفوترة يتم من «قائمة الباقات» في قسم المحاسبة.',"This is a package. Complete the package and send it for billing from Packages in Accounting.")))):(window.MoshLanguage?.english('هذه باقة. إنهاء الباقة وإرسالها للفوترة يتم من «قائمة الباقات» في قسم المحاسبة.') ?? 'هذه باقة. إنهاء الباقة وإرسالها للفوترة يتم من «قائمة الباقات» في قسم المحاسبة.'))));return;}
 if(!confirm((window.MoshLanguage?window.MoshLanguage.uiPlain(((taskFinishesToFollowUp(t))?(((window.MoshLanguage?.english('إنهاء المهمة وإرسالها للمتابعة؟'))??(window.MoshLanguage.uiCaption('إنهاء المهمة وإرسالها للمتابعة؟',"End the mission and send it to follow up?")))):(((window.MoshLanguage?.english('اعتماد المتابعة وإرسال المهمة للمحاسبة؟'))??(window.MoshLanguage.uiCaption('اعتماد المتابعة وإرسال المهمة للمحاسبة؟',"Approval of follow-up and tasking of accounting?")))))):(taskFinishesToFollowUp(t)?(window.MoshLanguage?.english('إنهاء المهمة وإرسالها للمتابعة؟') ?? 'إنهاء المهمة وإرسالها للمتابعة؟'):(window.MoshLanguage?.english('اعتماد المتابعة وإرسال المهمة للمحاسبة؟') ?? 'اعتماد المتابعة وإرسال المهمة للمحاسبة؟')))))return;
 if(await saveTaskCompletion(t))renderAllTasks();
}
function renderSalesTasks(){const box=document.getElementById('salesTasksContainer');if(!box)return;const tasks=(state.salesTasks||[]).filter(t=>!t.parentTaskId&&!['archived_invoiced','archived_no_invoice'].includes(t.status));box.innerHTML=tasks.length?tasks.map(t=>`
  <div class="sales-task-card">
   <div class="task-head">
    <div>
      <b class="mt54-task-name">${MoshTaskUI.titleHtml?.(t)??esc(t.title)}</b>
      ${MoshTaskUI.clientHtml(t)}
      <div class="muted"><span data-mosh-language-label="Sales order reference:"><span data-mosh-arabic-source>مرجع أمر المبيعات:</span></span> ${esc(t.salesOrderNo||'-')}</div>
    </div>
    <span class="task-badge ${t.status==='invoiced'?'done':t.status==='awaiting_invoice'?'wait':''}">
     ${(window.MoshLanguage?window.MoshLanguage.uiHtml(((t.status==='invoiced')?(window.MoshLanguage.uiCaption('تمت الفوترة',"Billed")):(((t.status==='awaiting_invoice')?(window.MoshLanguage.uiCaption('بانتظار الفوترة',"Awaiting Billing")):(workflowEmployeeLabel(t)))))):(t.status==='invoiced'?'تمت الفوترة':t.status==='awaiting_invoice'?'بانتظار الفوترة':workflowEmployeeLabel(t)))}
    </span>
   </div>
   <div>${esc(t.description||'')}</div>
   <div class="task-meta">
    <div><span data-mosh-language-label="Current department:"><span data-mosh-arabic-source>القسم الحالي:</span></span> <b>${esc(t.department||'')}</b></div>
    <div><span data-mosh-language-label="Responsible person:"><span data-mosh-arabic-source>المسؤول:</span></span> <b>${esc(t.assignee||'-')}</b></div>
    <div><span data-mosh-language-label="Due:"><span data-mosh-arabic-source>الموعد:</span></span> <b>${esc(t.dueDate||'-')}</b></div>
   </div>
   ${t.notes?`<div class="muted" style="margin-bottom:10px"><span data-mosh-language-label="Notes:"><span data-mosh-arabic-source>ملاحظات:</span></span> ${esc(t.notes)}</div>`:''}
   ${t.status==='in_progress'&&t.pricingStatus!=='pending'&&!window.MoshTaskFollowUp?.blocksCompletion?.(t)&&!window.MoshSocialSubtask?.pending?.(t)?`<div class="sales-task-actions">
     <select id="taskDept_${t.id}">${salesTaskDepartments.map(d=>`<option value="${d}" ${d===t.department?'selected':''}${window.MoshLanguage?.translatedAttributes("label",departmentDisplayName(d),null)??""}>${departmentDisplayName(d)}</option>`).join('')}</select>
     <button class="btn" onclick="transferSalesTask(${MoshTaskUI.arg(t.id)})"><span data-mosh-language-label="Transfer to department"><span data-mosh-arabic-source>تحويل للقسم</span></span></button>
     <button class="btn primary" onclick="finishSalesTask(${MoshTaskUI.arg(t.id)})">${t.canApproveForPublishing===true?(window.MoshManagerApprovals28?.approvalCaption?.(t)??taskViewMarkup('تحديد قرار النشر','Choose publishing decision')):taskNeedsPricing(t)?taskViewMarkup('اعتماد وإرسال للتسعير','Approve and send for pricing'):(window.MoshLanguage?window.MoshLanguage.uiHtml(((taskFinishesToFollowUp(t))?(window.MoshLanguage.uiCaption('إنهاء وإرسال للمتابعة',"Finish and send for follow-up")):(window.MoshLanguage.uiCaption('إنهاء وإرسال للفوترة',"Finish and send for billing")))):(taskFinishesToFollowUp(t)?'إنهاء وإرسال للمتابعة':'إنهاء وإرسال للفوترة'))}</button>
   </div>`:''}
   <div style="margin-top:10px">${(t.history||[]).slice().reverse().map(h=>`<div class="message"><div class="meta">${esc(h.time)}</div>${MoshTaskUI.historyMarkup(h.text)}</div>`).join('')}</div>
  </div>`).join(''):'<div class="empty"><span data-mosh-language-label="There are no tasks yet."><span data-mosh-arabic-source>لا يوجد مهام حتى الآن.</span></span></div>';}
function transferSalesTask(id){const t=state.salesTasks.find(x=>x.id===id);if(!t || t.status!=='in_progress'||taskDepartmentLocked(t))return;const sel=document.getElementById('taskDept_'+id);if(!sel)return;const next=sel.value;if(next===t.department)return;pushAppUndo();const prev=t.department;closeTaskWorkSession(t,'transferred');t.department=next;t.assignee='';t.assigneeId='';t.assignmentMode='manager';t.employeeState='new';resetTaskReviewWorkflow(t);t.history=t.history||[];t.history.push({text:`تم تحويل المهمة من ${prev} إلى ${next}`,time:activityTimestamp()});save();renderSalesTasks();}
async function finishSalesTask(id){
 const t=state.salesTasks.find(x=>String(x.id)===String(id));if(!t||t.status!=='in_progress'||t.parentTaskId)return;
 if(t.pricingStatus==='pending'||window.MoshTaskFollowUp?.blocksCompletion?.(t))return;
 if(t.canApproveForPublishing===true||taskNeedsPricing(t))return managerFinishAndInvoice(id,'salesTasksContainer',t.department);
 if(isLegacyAccountingPackage(t)){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('هذه باقة. إنهاء الباقة وإرسالها للفوترة يتم من «قائمة الباقات» في قسم المحاسبة.'))??(window.MoshLanguage.uiCaption('هذه باقة. إنهاء الباقة وإرسالها للفوترة يتم من «قائمة الباقات» في قسم المحاسبة.',"This is a package. Complete the package and send it for billing from Packages in Accounting.")))):(window.MoshLanguage?.english('هذه باقة. إنهاء الباقة وإرسالها للفوترة يتم من «قائمة الباقات» في قسم المحاسبة.') ?? 'هذه باقة. إنهاء الباقة وإرسالها للفوترة يتم من «قائمة الباقات» في قسم المحاسبة.'))));return;}
 if(!confirm((window.MoshLanguage?window.MoshLanguage.uiPlain(((taskFinishesToFollowUp(t))?(((window.MoshLanguage?.english('إنهاء المهمة وإرسالها للمتابعة؟'))??(window.MoshLanguage.uiCaption('إنهاء المهمة وإرسالها للمتابعة؟',"End the mission and send it to follow up?")))):(((window.MoshLanguage?.english('إنهاء المهمة وإرسالها للفوترة؟'))??(window.MoshLanguage.uiCaption('إنهاء المهمة وإرسالها للفوترة؟',"Finish the mission and send it to the pass?")))))):(taskFinishesToFollowUp(t)?(window.MoshLanguage?.english('إنهاء المهمة وإرسالها للمتابعة؟') ?? 'إنهاء المهمة وإرسالها للمتابعة؟'):(window.MoshLanguage?.english('إنهاء المهمة وإرسالها للفوترة؟') ?? 'إنهاء المهمة وإرسالها للفوترة؟')))))return;
 if(await saveTaskCompletion(t))renderSalesTasks();
}
let pendingBillingFinalizeAction=null;let archiveTaskSection='tasks';function normalizeLegacyBillingArchiveTasks(){let changed=false;(state.salesTasks||[]).forEach(t=>{if(t.parentTaskId)return;if(t.status==='invoiced'){t.status='archived_invoiced';t.archiveBillingType='invoiced';t.archivedAt=t.archivedAt||t.invoicedAt||activityTimestamp();t.archivedBy=t.archivedBy||t.closedBy||'النظام';t.history=Array.isArray(t.history)?t.history:[];if(!t.history.some(h=>String(h.text||'').includes('نُقلت المهمة المفوترة إلى أرشيف المهام المنتهية'))){t.history.push({text:'نُقلت المهمة المفوترة إلى أرشيف المهام المنتهية المفوترة.',time:t.archivedAt,by:'النظام'});}
changed=true;}
});if(changed)save();return changed;}
function billingDecisionAllowed(t,mode){
 if(!t||t.status!=='awaiting_invoice'||['open','pending'].includes(t.pricingStatus))return false;
 if(t.pricingStatus==='free')return mode==='no_invoice';
 if(t.pricingStatus==='approved')return mode==='invoiced'&&!!t.approvedInvoiceId;
 return true;
}
function billingDecisionButtons(t){
 const button=(mode,title,english,cls)=>`<button type="button" class="btn ${cls}" onclick="event.stopPropagation();requestBillingFinalize(${MoshTaskUI.arg(t.id)},'${mode}')">${taskViewMarkup(title,english)}</button>`;
 let actions='';
 if(billingDecisionAllowed(t,'invoiced'))actions+=button('invoiced','تمت الفوترة','Billed','primary');
 if(billingDecisionAllowed(t,'no_invoice'))actions+=button('no_invoice','غير بحاجة للفوترة','Billing not required','billing-no-invoice');
 if(t.pricingStatus==='approved'&&!t.approvedInvoiceId&&window.MoshSalesTaskBilling?.available(true))
  actions+='<button type="button" class="btn primary r35-ui-navigation" onclick="event.stopPropagation();MoshSalesTaskBilling.open(true)">'+taskViewMarkup('فوترة المهام','Task billing')+'</button>';
 return actions;
}
function requestBillingFinalize(id,type){const t=(state.salesTasks||[]).find(x=>String(x.id)===String(id)&&!x.parentTaskId);if(!t||t.status!=='awaiting_invoice')return;const mode=type==='no_invoice'?'no_invoice':'invoiced';if(!billingDecisionAllowed(t,mode))return;pendingBillingFinalizeAction={id:String(t.id),type:mode};const modal=document.getElementById('billingFinalizeModal');const title=document.getElementById('billingFinalizeTitle');const text=document.getElementById('billingFinalizeText');const meta=document.getElementById('billingFinalizeMeta');const action=document.getElementById('billingFinalizeAction');if(title)(window.MoshLanguage?window.MoshLanguage.writeUiText(title,((mode==='invoiced')?(window.MoshLanguage.uiCaption('تأكيد اكتمال الفوترة',"Confirm billing is complete")):(window.MoshLanguage.uiCaption('تأكيد عدم الحاجة للفوترة',"Confirm no billing is required"))),"textContent"):(title.textContent=mode==='invoiced'?'تأكيد اكتمال الفوترة':'تأكيد عدم الحاجة للفوترة'));if(text)(window.MoshLanguage?window.MoshLanguage.writeUiText(text,((mode==='invoiced')?(window.MoshLanguage.uiCaption('بعد التأكيد ستخرج المهمة من «مهام بانتظار الفوترة» وتنتقل إلى الأرشيف ضمن «المهام المنتهية المفوترة».',"After confirmation, the task moves from “Awaiting Billing” to “Completed and Billed” in the archive.")):(window.MoshLanguage.uiCaption('بعد التأكيد ستخرج المهمة من «مهام بانتظار الفوترة» وتنتقل إلى الأرشيف ضمن «مهام غير بحاجة للفوترة».',"After confirmation, the task moves from “Awaiting Billing” to “No Billing Required” in the archive."))),"textContent"):(text.textContent=mode==='invoiced'
?'بعد التأكيد ستخرج المهمة من «مهام بانتظار الفوترة» وتنتقل إلى الأرشيف ضمن «المهام المنتهية المفوترة».'
:'بعد التأكيد ستخرج المهمة من «مهام بانتظار الفوترة» وتنتقل إلى الأرشيف ضمن «مهام غير بحاجة للفوترة».'));if(meta)meta.textContent=`${MoshTaskUI.title(t)} · ${t.customer||'بدون عميل'}`;if(action){(window.MoshLanguage?window.MoshLanguage.writeUiText(action,((mode==='invoiced')?(window.MoshLanguage.uiCaption('تأكيد تمت الفوترة',"Confirm as billed")):(window.MoshLanguage.uiCaption('تأكيد غير بحاجة للفوترة',"Confirm no billing required"))),"textContent"):(action.textContent=mode==='invoiced'?'تأكيد تمت الفوترة':'تأكيد غير بحاجة للفوترة'));action.classList.toggle('no-invoice',mode==='no_invoice');}
modal?.classList.add('show');modal?.setAttribute('aria-hidden','false');}
function closeBillingFinalizeModal(){document.getElementById('billingFinalizeModal')?.classList.remove('show');document.getElementById('billingFinalizeModal')?.setAttribute('aria-hidden','true');pendingBillingFinalizeAction=null;}
function confirmBillingFinalize(){const pending=pendingBillingFinalizeAction;if(!pending)return;const t=(state.salesTasks||[]).find(x=>String(x.id)===String(pending.id)&&!x.parentTaskId);if(!billingDecisionAllowed(t,pending.type)){closeBillingFinalizeModal();renderBillingTasks();return;}
pushAppUndo();const now=activityTimestamp();const invoiced=pending.type==='invoiced';t.status=invoiced?'archived_invoiced':'archived_no_invoice';t.archiveBillingType=invoiced?'invoiced':'no_invoice';t.archivedAt=now;t.archivedBy=currentUserDisplayName();t.finalizedAccountingAt=now;t.finalizedAccountingBy=currentUserDisplayName();if(invoiced&&t.approvedInvoiceId)t.finance21InvoiceId=t.approvedInvoiceId;if(invoiced)t.invoicedAt=now;else t.noInvoiceAt=now;t.history=Array.isArray(t.history)?t.history:[];t.history.push({text:invoiced
?'أكدت المحاسبة اكتمال الفوترة، وتم نقل المهمة إلى أرشيف «المهام المنتهية المفوترة».'
:'أكدت المحاسبة أن المهمة غير بحاجة للفوترة، وتم نقلها إلى أرشيف «مهام غير بحاجة للفوترة».',time:now,by:currentUserDisplayName()
});save();closeBillingFinalizeModal();closeBillingTaskPreview();renderBillingTasks();}
function markTaskInvoiced(id){requestBillingFinalize(id,'invoiced')}
function markTaskNoInvoice(id){requestBillingFinalize(id,'no_invoice')}
function taskPreviewStatusLabel(t){if(t.status==='awaiting_invoice')return 'بانتظار الفوترة';if(t.status==='archived_invoiced'||t.status==='invoiced')return 'تمت الفوترة';if(t.status==='archived_no_invoice')return 'غير بحاجة للفوترة';return workflowEmployeeLabel(t);}
function billingTaskPreviewSubtasksHtml(t){const subs=getSubTasks(t.id);if(!subs.length)return '<div class="billing-preview-empty"><span data-mosh-language-label="This task has no services or subtasks."><span data-mosh-arabic-source>لا يوجد خدمات أو مهام فرعية ضمن هذه المهمة.</span></span></div>';return `<div class="billing-preview-subtasks">
  ${subs.map((s,index)=>`<div class="billing-preview-subtask">
   <span class="billing-preview-subtask-index">${index+1}</span>
   <div>
    <b class="mt54-task-name">${esc(s.title||'خدمة فرعية')}</b>
    <span>${esc(departmentDisplayName(s.department)||s.department||'—')} · ${esc(s.assignee||'غير موزعة')}</span>
   </div>
   <span class="billing-preview-chip">${esc(accountingSubTaskStatusLabel(s))}</span>
  </div>`).join('')}
 </div>`;}
function openBillingTaskPreview(id){const t=(state.salesTasks||[]).find(x=>String(x.id)===String(id)&&!x.parentTaskId);if(!t)return;const body=document.getElementById('billingTaskPreviewBody');const title=document.getElementById('billingTaskPreviewTitle');const meta=document.getElementById('billingTaskPreviewMeta');if(title)title.textContent=`${MoshTaskUI.title(t)}`;if(meta)meta.textContent=`${t.customer||'بدون عميل'} · ${taskPreviewStatusLabel(t)}`;if(body){body.innerHTML=`
   <div class="billing-preview-grid">
    
    <div class="billing-preview-field"><span><span data-mosh-language-label="Customer"><span data-mosh-arabic-source>العميل</span></span></span><b>${esc(t.customer||'—')}</b></div>
    <div class="billing-preview-field"><span><span data-mosh-language-label="Sales Order Reference"><span data-mosh-arabic-source>مرجع أمر المبيعات</span></span></span><b>${esc(t.salesOrderNo||'—')}</b></div>
    <div class="billing-preview-field"><span><span data-mosh-language-label="Last Department"><span data-mosh-arabic-source>القسم الأخير</span></span></span><b>${esc(t.closedFromDepartment||t.department||'—')}</b></div>
    <div class="billing-preview-field"><span><span data-mosh-language-label="Person Responsible"><span data-mosh-arabic-source>المسؤول</span></span></span><b>${esc(t.assignee||'—')}</b></div>
    <div class="billing-preview-field"><span><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة</span></span></span><b>${esc(taskPreviewStatusLabel(t))}</b></div>
   </div>
   <div class="billing-preview-section"><h4><span data-mosh-language-label="Task Details"><span data-mosh-arabic-source>تفاصيل المهمة</span></span></h4><div class="billing-preview-text">${esc(t.description||'لا يوجد تفاصيل.')}</div></div>
   ${t.notes?`<div class="billing-preview-section"><h4><span data-mosh-language-label="Notes"><span data-mosh-arabic-source>ملاحظات</span></span></h4><div class="billing-preview-text">${esc(t.notes)}</div></div>`:''}
   <div class="billing-preview-section"><h4><span data-mosh-language-label="Services or subtasks"><span data-mosh-arabic-source>الخدمات / المهام الفرعية</span></span></h4>${billingTaskPreviewSubtasksHtml(t)}</div>
   <div class="billing-preview-section"><h4><span data-mosh-language-label="Recent activity"><span data-mosh-arabic-source>آخر النشاطات</span></span></h4><div class="billing-preview-history">
    ${(t.history||[]).slice().reverse().slice(0,12).map(h=>`<div><span>${esc(h.time||'')}</span><b>${MoshTaskUI.historyMarkup(h.text||'')}</b></div>`).join('')||'<div class="billing-preview-empty"><span data-mosh-language-label="There is no activity."><span data-mosh-arabic-source>لا يوجد نشاطات.</span></span></div>'}
   </div></div>
   ${t.status==='awaiting_invoice'?`<div class="billing-preview-actions">${billingDecisionButtons(t)}</div>`:''}
  `;}
document.getElementById('billingTaskPreviewModal')?.classList.add('show');}
function closeBillingTaskPreview(){document.getElementById('billingTaskPreviewModal')?.classList.remove('show');}
function renderBillingTasks(){const rows=document.getElementById('billingTaskRows'),empty=document.getElementById('billingTaskEmpty');if(!rows||!empty)return;normalizeLegacyBillingArchiveTasks();const allTasks=(state.salesTasks||[]).filter(t=>!t.parentTaskId&&t.status==='awaiting_invoice');const result=filterAndPageAppList('billingtasks',allTasks,t=>[t.taskNo,t.number,t.title,t.customer,t.salesOrderNo,t.closedFromDepartment,t.department,t.status
].join(' '));const tasks=result.items;rows.innerHTML=tasks.map(t=>`<tr class="data billing-task-row" onclick="openBillingTaskPreview(${MoshTaskUI.arg(t.id)})" title="اضغط لعرض تفاصيل المهمة">
  <td class="mt54-reference" hidden aria-hidden="true"><b>${esc(t.taskNo||t.number)}</b></td>
  <td class="mt54-task-name">${esc(t.title)}</td>
  <td class="mt54-client-name">${esc(t.customer||'—')}</td>
  <td>${esc(t.salesOrderNo||'-')}</td>
  <td>${esc(t.closedFromDepartment||t.department||'')}</td>
  <td><span class="status draft">${t.pricingStatus==='free'?taskViewMarkup('مجانية','Free'):t.approvedInvoiceId?taskViewMarkup('فاتورة معتمدة','Posted invoice'):taskViewMarkup('بانتظار الفوترة','Awaiting billing')}</span></td>
  <td><div class="billing-row-actions">${billingDecisionButtons(t)}</div></td>
 </tr>`).join('');empty.style.display=result.total?'none':'block';let host=document.getElementById('billingTasksPagerHost');if(!host){host=document.createElement('div');host.id='billingTasksPagerHost';rows.closest('.panel')?.appendChild(host)}
if(host)host.innerHTML=appListPagerHtml('billingtasks',result,{placeholder:'بحث في مهام بانتظار الفوترة...'});}
function getOrderBillingStatus(orderId){const tasks=(state.salesTasks||[]).filter(t=>!t.parentTaskId&&String(t.salesOrderId)===String(orderId));if(!tasks.length)return '';if(tasks.some(t=>t.status==='awaiting_invoice'))return 'بانتظار الفوترة';if(tasks.every(t=>['archived_invoiced','invoiced'].includes(t.status)))return 'تمت الفوترة';if(tasks.every(t=>t.status==='archived_no_invoice'))return 'غير بحاجة للفوترة';if(tasks.every(t=>['archived_invoiced','archived_no_invoice','invoiced'].includes(t.status)))return 'مغلقة محاسبيًا';return 'مهمة مبيعات قيد التنفيذ';}
function createInvoice(){pushAppUndo();const q=getSavedQ();if(!q||q.invoiceCreated)return;const t=quoteTotals(q);const id=state.invoices.length+1;state.invoices.push({id,number:'INV/'+String(id).padStart(5,'0'),customer:q.customer,source:q.number,total:t.total,status:'مسودة'});q.invoiceCreated=true;q.chatter.push({who:'النظام',text:'تم إنشاء فاتورة عميل مسودة من أمر المبيعات.',time:activityTimestamp()});appendFollowupLog(q,'تم إنشاء فاتورة عميل مسودة من أمر المبيعات.','salesFollowup');save();workingQuote=null;openQuote(q.id,false)
}
function renderInvoices(){renderDepartmentTasks('المحاسبة','accountingDepartmentTasks');renderBillingTasks();const rows=document.getElementById('invoiceRows'),empty=document.getElementById('invoiceEmpty'),allInvoices=state.invoices||[],result=filterAndPageAppList('invoices',allInvoices,i=>[i.number,i.customer,i.source,i.status,i.total].join(' ')),invoices=result.items;rows.innerHTML=invoices.map(i=>`<tr><td>${i.number}</td><td>${esc(i.customer)}</td><td>${i.source}</td><td>${money(i.total)}</td><td><span class="status draft">${i.status}</span></td></tr>`).join('');empty.style.display=result.total?'none':'block';let host=document.getElementById('invoicePagerHost');if(!host){host=document.createElement('div');host.id='invoicePagerHost';rows.closest('.panel')?.appendChild(host)}if(host)host.innerHTML=appListPagerHtml('invoices',result,{placeholder:'بحث بالفاتورة أو العميل...'});document.getElementById('invCount').innerText=allInvoices.length;document.getElementById('arTotal').innerText=money(allInvoices.reduce((a,b)=>a+b.total,0))}
let accountingPackageStatusFilter='all';function getAccountingPackageTasks(){return(state.salesTasks||[]).filter(task=>{if(!isLegacyAccountingPackage(task))return false;return task.status!=='awaiting_invoice'
&& task.status!=='invoiced'
&& task.status!=='completed'
&& task.status!=='archived_invoiced'
&& task.status!=='archived_no_invoice';});}
function accountingPackageStatusInfo(task){const subs=getSubTasks(task.id);const ready=subs.length>0&&subs.every(isPackageSubTaskDone);return ready
?{key:'ready',label:'جاهزة للإرسال للفوترة',css:'billing'}
:{key:'progress',label:'قيد التنفيذ',css:'progress'};}
function accountingSubTaskStatusLabel(task){if(isPackageSubTaskDone(task))return 'منتهية';if(task.status==='awaiting_invoice')return 'بانتظار الفوترة';if(task.status==='invoiced')return 'تمت الفوترة';if(task.employeeState==='submitted')return 'بانتظار المدير';if(task.employeeState==='received')return 'تم الاستلام';if(task.employeeState==='paused')return task.returnedForRevision?'متوقفة — للتعديل':'إيقاف مؤقت';if(task.employeeState==='working')return 'جارٍ العمل';if(task.assignee)return 'بانتظار الاستلام';return 'بحاجة للتوزيع';}
function accountingTogglePackageServices(id){const el=document.getElementById('accountingPackageServices_'+id);const btn=document.getElementById('accountingPackageToggle_'+id);if(!el)return;const open=el.classList.toggle('open');if(btn)(window.MoshLanguage?window.MoshLanguage.writeUiText(btn,((open)?(window.MoshLanguage.uiCaption('إخفاء الخدمات',"Hide services")):(window.MoshLanguage.uiCaption('عرض الخدمات',"View services"))),"textContent"):(btn.textContent=open?'إخفاء الخدمات':'عرض الخدمات'));}
function accountingOpenPackageTask(id){const task=(state.salesTasks||[]).find(t=>String(t.id)===String(id)&&!t.parentTaskId);if(!task){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('تعذر العثور على الباقة.'))??(window.MoshLanguage.uiCaption('تعذر العثور على الباقة.',"The package could not be found.")))):(window.MoshLanguage?.english('تعذر العثور على الباقة.') ?? 'تعذر العثور على الباقة.'))));return;}
return openAppWith('tasks',()=>openTaskDetailsFromAll(task.id,{source:'accountingPackages'}));}
function accountingSendPackageToBilling(id){const task=(state.salesTasks||[]).find(t=>String(t.id)===String(id)&&!t.parentTaskId&&!t.customerPackageId);if(!task){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('تعذر العثور على الباقة.'))??(window.MoshLanguage.uiCaption('تعذر العثور على الباقة.',"The package could not be found.")))):(window.MoshLanguage?.english('تعذر العثور على الباقة.') ?? 'تعذر العثور على الباقة.'))));return;}
if(task.status==='invoiced'){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('هذه الباقة تمت فوترتها مسبقاً.'))??(window.MoshLanguage.uiCaption('هذه الباقة تمت فوترتها مسبقاً.',"This bouquet has already been duplicated.")))):(window.MoshLanguage?.english('هذه الباقة تمت فوترتها مسبقاً.') ?? 'هذه الباقة تمت فوترتها مسبقاً.'))));return;}
if(task.status==='awaiting_invoice'){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('هذه الباقة موجودة أصلاً ضمن مهام بانتظار الفوترة.'))??(window.MoshLanguage.uiCaption('هذه الباقة موجودة أصلاً ضمن مهام بانتظار الفوترة.',"This bouquet is already on a computer waiting assignment.")))):(window.MoshLanguage?.english('هذه الباقة موجودة أصلاً ضمن مهام بانتظار الفوترة.') ?? 'هذه الباقة موجودة أصلاً ضمن مهام بانتظار الفوترة.'))));return;}
const subs=getSubTasks(task.id);if(!subs.length){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('هذه المهمة لا تحتوي خدمات فرعية، لذلك لا تُعامل كباقة.'))??(window.MoshLanguage.uiCaption('هذه المهمة لا تحتوي خدمات فرعية، لذلك لا تُعامل كباقة.',"This job doesn't have sub-services, so don't be treated like crap.")))):(window.MoshLanguage?.english('هذه المهمة لا تحتوي خدمات فرعية، لذلك لا تُعامل كباقة.') ?? 'هذه المهمة لا تحتوي خدمات فرعية، لذلك لا تُعامل كباقة.'))));return;}
const incomplete=subs.filter(st=>!isPackageSubTaskDone(st));if(incomplete.length){const names=incomplete.slice(0,5).map(st=>st.title||'خدمة فرعية').join('، ');alert((window.MoshLanguage?window.MoshLanguage.uiPlain(window.MoshLanguage.uiTemplate(["لا يمكن إنهاء الباقة وإرسالها للفوترة قبل اكتمال كل الخدمات الفرعية.\nالمتبقي: "," من ","",""],"Complete all services before sending the package for billing. Remaining: [MOSH0] of [MOSH1] [MOSH2]",[(incomplete.length),(subs.length),(names?`\n${names}`:'')])):(`لا يمكن إنهاء الباقة وإرسالها للفوترة قبل اكتمال كل الخدمات الفرعية.\nالمتبقي: ${incomplete.length} من ${subs.length}${names?`\n${names}`:''}`)));return;}
pendingPackageBillingId=String(task.id);showPackageBillingConfirm(task);}
let pendingPackageBillingId='';function showPackageBillingConfirm(task){const modal=document.getElementById('packageBillingConfirmModal');if(!modal)return;const title=document.getElementById('packageBillingConfirmTitle');const text=document.getElementById('packageBillingConfirmText');const meta=document.getElementById('packageBillingConfirmMeta');if(title)window.MoshLanguage ? window.MoshLanguage.setText(title,'إنهاء الباقة وإرسالها للفوترة') : (title.textContent='إنهاء الباقة وإرسالها للفوترة');if(text)window.MoshLanguage ? window.MoshLanguage.setText(text,'سيتم إنهاء الباقة الرئيسية وإرسالها إلى «مهام بانتظار الفوترة». الخدمات الفرعية تبقى محفوظة داخل الباقة كخدمات منتهية.') : (text.textContent='سيتم إنهاء الباقة الرئيسية وإرسالها إلى «مهام بانتظار الفوترة». الخدمات الفرعية تبقى محفوظة داخل الباقة كخدمات منتهية.');if(meta)(window.MoshLanguage?window.MoshLanguage.writeUiText(meta,window.MoshLanguage.uiTemplate([""," · "," خدمات"],"[MOSH0] · [MOSH1] services",[(MoshTaskUI.title(task)),(getSubTasks(task.id).length)]),"textContent"):(meta.textContent=`${MoshTaskUI.title(task)} · ${getSubTasks(task.id).length} خدمات`));modal.classList.add('show');modal.setAttribute('aria-hidden','false');}
function closePackageBillingConfirm(){const modal=document.getElementById('packageBillingConfirmModal');modal?.classList.remove('show');modal?.setAttribute('aria-hidden','true');pendingPackageBillingId='';}
function confirmPackageBillingSend(){const task=(state.salesTasks||[]).find(t=>String(t.id)===String(pendingPackageBillingId)&&!t.parentTaskId&&!t.customerPackageId);if(!task){closePackageBillingConfirm();return;}
normalizeLegacyPackageSubTasks();const subs=getSubTasks(task.id);const incomplete=subs.filter(st=>!isPackageSubTaskDone(st));if(incomplete.length){closePackageBillingConfirm();alert((window.MoshLanguage?window.MoshLanguage.uiPlain(window.MoshLanguage.uiTemplate(["لا يمكن إرسال الباقة للفوترة. ما زال هناك "," خدمة غير منتهية."],"The package can't be sent for billing. Unfinished services: [MOSH0].",[(incomplete.length)])):(`لا يمكن إرسال الباقة للفوترة. ما زال هناك ${incomplete.length} خدمة غير منتهية.`)));renderAccountingPackages();return;}
pushAppUndo();task.packageReady=false;task.status='awaiting_invoice';task.employeeState='finished';task.closedFromDepartment=task.closedFromDepartment||task.department||'المحاسبة';task.department='المحاسبة';task.closedAt=activityTimestamp();task.closedBy=currentUserDisplayName();task.reviewManager='';task.returnedForRevision=false;task.history=Array.isArray(task.history)?task.history:[];task.history.push({text:'تم إنهاء الباقة من قائمة الباقات في قسم المحاسبة وإرسال المهمة الرئيسية إلى مهام بانتظار الفوترة.',time:task.closedAt,by:currentUserDisplayName()
});save();closePackageBillingConfirm();if(typeof renderAccountingPackages==='function')renderAccountingPackages();if(typeof renderBillingTasks==='function')renderBillingTasks();openAccountingSection('billing');}
function accountingPackageCardHtml(task){const subs=getSubTasks(task.id);const done=subs.filter(isPackageSubTaskDone).length;const pct=subs.length?Math.round(done/subs.length*100):0;const status=accountingPackageStatusInfo(task);const departments=[...new Set(subs.map(s=>departmentDisplayName(s.department)||s.department).filter(Boolean))];return `<div class="accounting-package-card">
  <div class="accounting-package-card-head">
   <div class="accounting-package-main">
    <div class="accounting-package-topline">
     
     <span class="accounting-package-title">${esc(task.title||'باقة بدون اسم')}</span>
    </div>

    <div class="accounting-package-meta">
     <span><span data-mosh-language-label="👤 Customer:"><span data-mosh-arabic-source>👤 العميل:</span></span> ${esc(task.customer||'—')}</span>
     <span><span data-mosh-language-label="🧾 Sales order:"><span data-mosh-arabic-source>🧾 أمر المبيعات:</span></span> ${esc(task.salesOrderNo||'—')}</span>
     <span><span data-mosh-language-label="🧩 Subservices:"><span data-mosh-arabic-source>🧩 الخدمات الفرعية:</span></span> ${subs.length}</span>
     <span><span data-mosh-language-label="🏢 Departments:"><span data-mosh-arabic-source>🏢 الأقسام:</span></span> ${esc(departments.join('، ')||'—')}</span>
    </div>

    <div class="accounting-package-progress">
     <div class="accounting-package-progress-head">
      <span><span data-mosh-language-label="Package progress"><span data-mosh-arabic-source>تقدم الباقة</span></span></span>
      <b>${done} <span data-mosh-language-label="From"><span data-mosh-arabic-source>من</span></span> ${subs.length}</b>
      <span>(${pct}%)</span>
      ${pct===100?'<span class="accounting-package-complete-chip"><span data-mosh-language-label="All services are completed"><span data-mosh-arabic-source>كل الخدمات منتهية</span></span></span>':''}
     </div>
     <div class="accounting-package-progress-track">
      <div class="accounting-package-progress-bar" style="width:${pct}%"></div>
     </div>
    </div>
   </div>

   <div class="accounting-package-side">
    <span class="accounting-package-status ${status.css}">${status.label}</span>
   </div>
  </div>

  <div class="accounting-package-actions">
   <button type="button" class="btn" id="accountingPackageToggle_${task.id}" onclick="accountingTogglePackageServices(${MoshTaskUI.arg(task.id)})"><span data-mosh-language-label="View services"><span data-mosh-arabic-source>عرض الخدمات</span></span></button>
   <button type="button" class="btn" onclick="accountingOpenPackageTask(${MoshTaskUI.arg(task.id)})"><span data-mosh-language-label="Open package"><span data-mosh-arabic-source>فتح الباقة</span></span></button>
   ${task.status==='awaiting_invoice'
?`<button type="button" class="btn package-billing-done"><span data-mosh-language-label="Sent to Tasks awaiting billing"><span data-mosh-arabic-source>تم إرسالها لمهام بانتظار الفوترة</span></span></button>`
:task.status==='invoiced'
?`<button type="button" class="btn package-billing-done"><span data-mosh-language-label="Billed"><span data-mosh-arabic-source>تمت الفوترة</span></span></button>`
:`<button type="button" class="btn package-send-billing" onclick="accountingSendPackageToBilling(${MoshTaskUI.arg(task.id)})"><span data-mosh-language-label="Complete and Move to Awaiting Billing"><span data-mosh-arabic-source>إنهاء وإرسال لمهام بانتظار الفوترة</span></span></button>`}
  </div>

  <div class="accounting-package-services" id="accountingPackageServices_${task.id}">
   <div class="accounting-package-services-title"><b><span data-mosh-language-label="Services or subtasks in the package"><span data-mosh-arabic-source>الخدمات / المهام الفرعية داخل الباقة</span></span></b><span class="muted">${subs.length} <span data-mosh-language-label="Services"><span data-mosh-arabic-source>خدمات</span></span></span></div>
   ${subs.map((sub,index)=>`
    <div class="accounting-package-service">
     <div class="accounting-package-service-index">${index+1}</div>
     <div class="accounting-package-service-main">
      <b class="mt54-task-name">${esc(sub.title||'خدمة فرعية')}</b>
      <span>${esc(departmentDisplayName(sub.department)||sub.department||'—')} · ${esc(sub.assignee||'غير موزعة')}</span>
     </div>
     <span class="accounting-package-service-status ${isPackageSubTaskDone(sub)?'done':''}">${esc(accountingSubTaskStatusLabel(sub))}</span>
    </div>`).join('')}
  </div>
 </div>`;}
function renderAccountingPackages(){const box=document.getElementById('accountingPackagesWorkspace');if(!box)return;normalizeLegacyPackageSubTasks();const all=getAccountingPackageTasks();const counts={progress:all.filter(t=>accountingPackageStatusInfo(t).key==='progress').length,ready:all.filter(t=>accountingPackageStatusInfo(t).key==='ready').length,remainingServices:all.reduce((sum,t)=>{const subs=getSubTasks(t.id);return sum+subs.filter(st=>!isPackageSubTaskDone(st)).length;},0)
};if(!['all','progress','ready'].includes(accountingPackageStatusFilter)){accountingPackageStatusFilter='all';}
const filtered=accountingPackageStatusFilter==='all'
?all
:all.filter(t=>accountingPackageStatusInfo(t).key===accountingPackageStatusFilter);const result=filterAndPageAppList('accountingpackages',filtered,t=>{const subs=getSubTasks(t.id);return[t.taskNo,t.number,t.title,t.customer,t.salesOrderNo,t.status,...subs.flatMap(s=>[s.taskNo,s.title,s.department,s.assignee,s.status])
].join(' ');}
);box.innerHTML=`<div class="accounting-packages-page">
  <div class="accounting-packages-hero">
   <div class="accounting-packages-icon">🧩</div>
   <div class="accounting-packages-title">
    <h2><span data-mosh-language-label="Packages"><span data-mosh-arabic-source>قائمة الباقات</span></span></h2>
    <p><span data-mosh-language-label="This list shows packages before billing. Once services are complete, select Complete and send to move the entire parent task to Tasks awaiting billing."><span data-mosh-arabic-source>هذه قائمة الباقات قبل الفوترة فقط. بعد اكتمال الخدمات والضغط على «إنهاء وإرسال»، تنتقل المهمة الرئيسية بالكامل إلى «مهام بانتظار الفوترة» وتختفي من قائمة الباقات.</span></span></p>
   </div>
  </div>

  <div class="accounting-packages-kpis">
   <div class="accounting-packages-kpi"><div class="label"><span data-mosh-language-label="Packages in the list"><span data-mosh-arabic-source>الباقات الموجودة بالقائمة</span></span></div><div class="value">${all.length}</div><div class="sub"><span data-mosh-language-label="Packages awaiting billing submission"><span data-mosh-arabic-source>باقات لم تُرسل إلى الفوترة بعد</span></span></div></div>
   <div class="accounting-packages-kpi"><div class="label"><span data-mosh-language-label="Ready to send"><span data-mosh-arabic-source>جاهزة للإرسال</span></span></div><div class="value">${counts.ready}</div><div class="sub"><span data-mosh-language-label="All its subservices are complete and ready for billing."><span data-mosh-arabic-source>كل خدماتها الفرعية منتهية ويمكن تحويلها للفوترة</span></span></div></div>
   <div class="accounting-packages-kpi"><div class="label"><span data-mosh-language-label="In Progress"><span data-mosh-arabic-source>قيد التنفيذ</span></span></div><div class="value">${counts.progress}</div><div class="sub"><span data-mosh-language-label="Some services are still in progress"><span data-mosh-arabic-source>يوجد ضمنها خدمات لم تنتهِ بعد</span></span></div></div>
   <div class="accounting-packages-kpi"><div class="label"><span data-mosh-language-label="Subservices remaining"><span data-mosh-arabic-source>خدمات فرعية متبقية</span></span></div><div class="value">${counts.remainingServices}</div><div class="sub"><span data-mosh-language-label="Total unfinished services in current packages"><span data-mosh-arabic-source>إجمالي الخدمات غير المنتهية ضمن الباقات الحالية</span></span></div></div>
  </div>

  <div class="accounting-packages-toolbar">
   <select onchange="accountingPackageStatusFilter=this.value;renderAccountingPackages()">
    <option value="all" ${accountingPackageStatusFilter==='all'?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;All Current Packages&quot;]}">كل الباقات الحالية</option>
    <option value="ready" ${accountingPackageStatusFilter==='ready'?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Ready for Billing&quot;]}">جاهزة للإرسال للفوترة</option>
    <option value="progress" ${accountingPackageStatusFilter==='progress'?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;In Progress&quot;]}">قيد التنفيذ</option>
   </select>
   <span class="muted" style="margin-inline-start:auto;font-size:10px"><span data-mosh-language-label="Showing:"><span data-mosh-arabic-source>المعروض:</span></span> ${result.total} <span data-mosh-language-label="From"><span data-mosh-arabic-source>من</span></span> ${all.length}</span>
  </div>

  ${result.total
?`<div class="accounting-package-list">${result.items.map(accountingPackageCardHtml).join('')}</div>
     <div id="accountingPackagesPagerHost">${appListPagerHtml('accountingpackages',result,{placeholder:'بحث برقم الباقة، العميل، أمر المبيعات أو الخدمة الفرعية...'})}</div>`
:`<div class="accounting-package-empty">
      <div class="icon">🧩</div>
      <h3>${(window.MoshLanguage?window.MoshLanguage.uiHtml(((all.length)?(window.MoshLanguage.uiCaption('لا يوجد باقات مطابقة لهذه الحالة',"No packages match this status")):(window.MoshLanguage.uiCaption('لا يوجد باقات حتى الآن',"No packages yet")))):(all.length?'لا يوجد باقات مطابقة لهذه الحالة':'لا يوجد باقات حتى الآن'))}</h3>
      <p>${(window.MoshLanguage?window.MoshLanguage.uiHtml(((all.length)?(window.MoshLanguage.uiCaption('غيّر فلتر الحالة أو استخدم البحث لعرض الباقات الأخرى.',"Change the status filter or search to see other packages.")):(window.MoshLanguage.uiCaption('أي باقة لم تُرسل للفوترة بعد ستظهر هنا. الباقة التي يتم إنهاؤها تنتقل إلى «مهام بانتظار الفوترة» ولا تبقى في هذه القائمة.',"Packages awaiting billing appear here. When a package is completed, it moves to “Awaiting Billing.”")))):(all.length?'غيّر فلتر الحالة أو استخدم البحث لعرض الباقات الأخرى.':'أي باقة لم تُرسل للفوترة بعد ستظهر هنا. الباقة التي يتم إنهاؤها تنتقل إلى «مهام بانتظار الفوترة» ولا تبقى في هذه القائمة.'))}</p>
     </div>`}
 </div>`;}
const _v175RenderInvoices=renderInvoices;renderInvoices=function(){_v175RenderInvoices();if(document.getElementById('accountingPackagesContent')?.style.display==='block'){renderAccountingPackages();}
};async function saveQuotePdf(){
 const q=getSavedQ(),t=quoteTotals(q),account=window.MoshApi?.user?.id;
 // Only the legacy export path uses these libraries.
 const finish=window.MoshPages.beginLoading();
 try{
  await Promise.all(['vendor/html2canvas.min.js','vendor/jspdf.umd.min.js'].map(window.MoshPages.loadScript));
  if(!window.html2canvas||!window.jspdf)throw new Error('PDF tools unavailable');
 }catch(error){
  alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('تعذر تحميل أداة إنشاء PDF. تأكد أن الإنترنت متصل ثم جرّب مرة ثانية.'))??(window.MoshLanguage.uiCaption('تعذر تحميل أداة إنشاء PDF. تأكد أن الإنترنت متصل ثم جرّب مرة ثانية.',"Make sure the Internet's connected and then try again.")))):(window.MoshLanguage?.english('تعذر تحميل أداة إنشاء PDF. تأكد أن الإنترنت متصل ثم جرّب مرة ثانية.') ?? 'تعذر تحميل أداة إنشاء PDF. تأكد أن الإنترنت متصل ثم جرّب مرة ثانية.'))));return;}
 finally{finish();}
 if(account!==window.MoshApi?.user?.id)return;
 const holder=document.createElement('div');holder.style.position='fixed';holder.style.left='-99999px';holder.style.top='0';holder.style.width='794px';holder.style.background='#fff';holder.style.color='#222';holder.style.padding='42px';holder.style.fontFamily='Arial, sans-serif';holder.style.direction='rtl';holder.innerHTML=`
    <div style="display:flex;justify-content:space-between;gap:20px;align-items:flex-start">
      <div>
        <div style="font-size:30px;font-weight:900">MOSH GROUP</div>
        <div style="color:#666;margin-top:4px"><span data-mosh-language-label="Quotation"><span data-mosh-arabic-source>عرض سعر</span></span> ${q.number}</div>
      </div>
      <div style="text-align:right">
        <div style="font-weight:700">${esc(q.customer)}</div>
        <div style="color:#666">${esc(q.invoiceAddress||'')}</div>
      </div>
    </div>

    <div style="margin:28px 0 18px;border-top:1px solid #ddd;padding-top:18px;display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px">
      <div><b><span data-mosh-language-label="Expiration Date"><span data-mosh-arabic-source>تاريخ الانتهاء</span></span></b><br>${q.expiration||'-'}</div>
      <div><b><span data-mosh-language-label="Payment terms"><span data-mosh-arabic-source>شروط السداد</span></span></b><br>${esc(q.paymentTerms||'-')}</div>
      <div><b><span data-mosh-language-label="Handover Date"><span data-mosh-arabic-source>تاريخ التسليم</span></span></b><br>${q.deliveryDate||'-'}</div>
    </div>

    <table style="width:100%;border-collapse:collapse">
      <thead>
        <tr>
          <th style="border-bottom:1px solid #ccc;padding:10px;text-align:right"><span data-mosh-language-label="Service"><span data-mosh-arabic-source>الخدمة</span></span></th>
          <th style="border-bottom:1px solid #ccc;padding:10px;text-align:right"><span data-mosh-language-label="Description"><span data-mosh-arabic-source>الوصف</span></span></th>
          <th style="border-bottom:1px solid #ccc;padding:10px;text-align:right"><span data-mosh-language-label="Quantity"><span data-mosh-arabic-source>الكمية</span></span></th>
          <th style="border-bottom:1px solid #ccc;padding:10px;text-align:right"><span data-mosh-language-label="Unit price"><span data-mosh-arabic-source>سعر الوحدة</span></span></th>
          <th style="border-bottom:1px solid #ccc;padding:10px;text-align:right"><span data-mosh-language-label="Total"><span data-mosh-arabic-source>الإجمالي</span></span></th>
        </tr>
      </thead>
      <tbody>
        ${q.lines.filter(l=>l.type==='product').map(l=>`
          <tr>
            <td style="border-bottom:1px solid #eee;padding:10px">${esc(l.product)}</td>
            <td style="border-bottom:1px solid #eee;padding:10px">${esc(l.description)}</td>
            <td style="border-bottom:1px solid #eee;padding:10px">${l.qty}</td>
            <td style="border-bottom:1px solid #eee;padding:10px">${money(l.price)}</td>
            <td style="border-bottom:1px solid #eee;padding:10px">${money(l.qty*l.price*(1-l.discount/100)*(1+l.tax/100))}</td>
          </tr>`).join('')}
      </tbody>
    </table>

    <div style="margin-top:28px;text-align:left;font-size:22px;font-weight:800"><span data-mosh-language-label="Total:"><span data-mosh-arabic-source>الإجمالي:</span></span> ${money(t.total)}</div>
    <div style="margin-top:38px;line-height:1.8">${esc(q.notes||'').replace(/\n/g,'<br>')}</div>
  `;document.body.appendChild(holder);
html2canvas(holder,{scale:2,backgroundColor:'#ffffff'}).then(canvas=>{const imgData=canvas.toDataURL('image/jpeg',0.95);const{jsPDF}=window.jspdf;const pdf=new jsPDF('p','mm','a4');const pageW=210;const pageH=297;const margin=10;const imgW=pageW-margin*2;const imgH=canvas.height*imgW/canvas.width;let y=margin;let remaining=imgH;pdf.addImage(imgData,'JPEG',margin,y,imgW,imgH);remaining-=pageH-margin*2;while(remaining>0){pdf.addPage();y=margin-(imgH-remaining);pdf.addImage(imgData,'JPEG',margin,y,imgW,imgH);remaining-=pageH-margin*2;}
pdf.save(`${q.number}-${(q.customer||'quotation').replace(/[\\/:*?"<>|]/g,'-')}.pdf`);holder.remove();}).catch(err=>{holder.remove();alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('صار خطأ أثناء إنشاء PDF.'))??(window.MoshLanguage.uiCaption('صار خطأ أثناء إنشاء PDF.',"It became a mistake during the establishment of PDF.")))):(window.MoshLanguage?.english('صار خطأ أثناء إنشاء PDF.') ?? 'صار خطأ أثناء إنشاء PDF.'))));console.error(err);});}
function previewQuote(){const q=syncQuoteFormToWorking();if(!q)return;const t=quoteTotals(q),template=getQuoteTemplateOption(q.template),style=template?.style||'official',compact=style==='compact',detailed=style==='detailed';document.getElementById('previewContent').innerHTML=`<div class="preview-paper">
 <div style="display:flex;justify-content:space-between"><div><h1>MOSH GROUP</h1><div>${(window.MoshLanguage?window.MoshLanguage.uiHtml(((q.status==='order')?(window.MoshLanguage.uiCaption('عرض سعر موافق',"Approved Quotation")):(((q.status==='cancel')?(window.MoshLanguage.uiCaption('عرض سعر ملغي',"Canceled Quotation")):(window.MoshLanguage.uiCaption('عرض سعر',"Quotation")))))):(q.status==='order'?'عرض سعر موافق':q.status==='cancel'?'عرض سعر ملغي':'عرض سعر'))} ${q.number}</div><div style="color:#777;font-size:12px">${esc(template?.name||'')}</div></div><div><b>${esc(q.customer)}</b><br>${detailed?customerInfoMarkup(q.customerInfo||findCustomer(q.customer)):esc((q.customerInfo&&q.customerInfo.billingAddress)||'')}</div></div>
 <hr style="margin:25px 0;border:0;border-top:1px solid #ddd">
 ${compact?'':`<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:18px"><div><b><span data-mosh-language-label="Quotation date"><span data-mosh-arabic-source>تاريخ العرض</span></span></b><br>${esc(q.deliveryDate||'—')}</div><div><b><span data-mosh-language-label="Handover Date"><span data-mosh-arabic-source>تاريخ التسليم</span></span></b><br>${esc(q.expiration||'—')}</div><div><b><span data-mosh-language-label="Sales representative"><span data-mosh-arabic-source>المندوب</span></span></b><br>${esc(q.salesperson||'—')}</div></div>`}
 <table><thead><tr><th><span data-mosh-language-label="Service"><span data-mosh-arabic-source>الخدمة</span></span></th>${compact?'':'<th><span data-mosh-language-label="Description"><span data-mosh-arabic-source>الوصف</span></span></th>'}<th><span data-mosh-language-label="Quantity"><span data-mosh-arabic-source>الكمية</span></span></th><th><span data-mosh-language-label="Unit price"><span data-mosh-arabic-source>سعر الوحدة</span></span></th><th><span data-mosh-language-label="Total"><span data-mosh-arabic-source>الإجمالي</span></span></th></tr></thead><tbody>
 ${(()=>{let lastService='';return q.lines.map(l=>{const colspan=compact?4:5;if(l.type==='note')return `<tr><td colspan="${colspan}"><div style="background:#f6f1e4;padding:8px">${esc(l.description)}</div></td></tr>`;if(l.type==='section')return `<tr><td colspan="${colspan}" style="font-weight:700">${esc(l.description)}</td></tr>`;lastService=l.product||lastService;return `<tr><td>${esc(l.product)}</td>${compact?'':`<td>${esc(l.description)}</td>`}<td>${l.qty}</td><td>${money(l.price)}</td><td>${money(l.qty*l.price*(1-l.discount/100)*(1+l.tax/100))}</td></tr>`}).join('')})()}
 </tbody></table>
 <div style="margin-top:25px;text-align:left"><h2><span data-mosh-language-label="Total:"><span data-mosh-arabic-source>الإجمالي:</span></span> ${money(t.total)}</h2></div>
 ${q.notes?`<div style="margin-top:30px">${esc(q.notes).replace(/\n/g,'<br>')}</div>`:''}
 </div>`;document.getElementById('previewModal').classList.add('show')
}
async function savePreviewPdf(){const q=getQ();const preview=document.querySelector('#previewContent .preview-paper');if(!preview){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('افتح المعاينة أولاً.'))??(window.MoshLanguage.uiCaption('افتح المعاينة أولاً.',"Open the eyes first.")))):(window.MoshLanguage?.english('افتح المعاينة أولاً.') ?? 'افتح المعاينة أولاً.'))));return;}
try{const width = 900;const clone = preview.cloneNode(true);clone.style.width =(width-80)+ 'px';clone.style.minHeight = '0';clone.style.padding = '40px';clone.style.margin = '0';clone.style.background = '#ffffff';clone.style.color = '#222222';clone.style.fontFamily = 'Arial, sans-serif';clone.style.direction = 'rtl';const wrapper = document.createElement('div');wrapper.setAttribute('xmlns','http://www.w3.org/1999/xhtml');wrapper.style.width = width + 'px';wrapper.style.background = '#ffffff';wrapper.appendChild(clone);wrapper.style.position='fixed';wrapper.style.left='-99999px';wrapper.style.top='0';document.body.appendChild(wrapper);const height = Math.max(wrapper.scrollHeight + 20,700);const serialized = new XMLSerializer().serializeToString(wrapper);wrapper.remove();const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
        <foreignObject width="100%" height="100%">
          ${serialized}
        </foreignObject>
      </svg>`;const svgBlob = new Blob([svg],{type:'image/svg+xml;charset=utf-8'});const svgUrl = URL.createObjectURL(svgBlob);const img = new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=svgUrl;});const scale = 1.7;const canvas = document.createElement('canvas');canvas.width = Math.round(width*scale);canvas.height = Math.round(height*scale);const ctx = canvas.getContext('2d');ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.scale(scale,scale);ctx.drawImage(img,0,0,width,height);URL.revokeObjectURL(svgUrl);const jpegDataUrl = canvas.toDataURL('image/jpeg',0.92);const jpegBytes = dataUrlToUint8Array(jpegDataUrl);const pdfBlob = makePdfFromJpeg(jpegBytes,canvas.width,canvas.height);const url = URL.createObjectURL(pdfBlob);const a=document.createElement('a');a.href=url;const safeClient=(q.customer||'عرض-سعر').replace(/[\\/:*?"<>|]/g,'-');a.download=`${q.number}-${safeClient}.pdf`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);}catch(err){console.error(err);alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('تعذّر إنشاء ملف PDF في هذا المتصفح. جرّب إصداراً حديثاً من Chrome أو Safari.'))??(window.MoshLanguage.uiCaption('تعذّر إنشاء ملف PDF في هذا المتصفح. جرّب إصداراً حديثاً من Chrome أو Safari.',"It is not possible to create a PDF file in this browser.")))):(window.MoshLanguage?.english('تعذّر إنشاء ملف PDF في هذا المتصفح. جرّب إصداراً حديثاً من Chrome أو Safari.') ?? 'تعذّر إنشاء ملف PDF في هذا المتصفح. جرّب إصداراً حديثاً من Chrome أو Safari.'))));}
}
function dataUrlToUint8Array(dataUrl){const base64=dataUrl.split(',')[1];const binary=atob(base64);const bytes=new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);return bytes;}
function makePdfFromJpeg(jpegBytes,imgW,imgH){const encoder=new TextEncoder();const parts=[];const offsets=[0];let length=0;function pushText(txt){const b=encoder.encode(txt);parts.push(b);length+=b.length;}
function pushBytes(b){parts.push(b);length+=b.length;}
function obj(n,bodyStart,streamBytes=null,bodyEnd=''){offsets[n]=length;pushText(`${n} 0 obj\n${bodyStart}`);if(streamBytes){pushText(`\nstream\n`);pushBytes(streamBytes);pushText(`\nendstream`);}
pushText(`${bodyEnd}\nendobj\n`);}
const pageW=595.28,pageH=841.89;const margin=28;const maxW=pageW-margin*2,maxH=pageH-margin*2;const ratio=Math.min(maxW/imgW,maxH/imgH);const drawW=imgW*ratio,drawH=imgH*ratio;const x=(pageW-drawW)/2,y=(pageH-drawH)/2;pushText('%PDF-1.3\n%\xE2\xE3\xCF\xD3\n');obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>');obj(3,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>`);const content=`q\n${drawW.toFixed(2)} 0 0 ${drawH.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm\n/Im0 Do\nQ`;const contentBytes=encoder.encode(content);obj(4,`<< /Length ${contentBytes.length} >>`,contentBytes);offsets[5]=length;pushText(`5 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`);pushBytes(jpegBytes);pushText('\nendstream\nendobj\n');const xrefStart=length;pushText('xref\n0 6\n');pushText('0000000000 65535 f \n');for(let i=1;i<=5;i++){pushText(String(offsets[i]).padStart(10,'0')+' 00000 n \n');}
pushText(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`);return new Blob(parts,{type:'application/pdf'});}
function sendPreviewWhatsApp(){saveQuoteForm();const q=getQ();const t=quoteTotals(q);const msg =
`مرحباً،
مرفق لكم عرض السعر ${q.number} من MOSH GROUP.

العميل: ${q.customer || '-'}
الإجمالي: ${money(t.total)}

يرجى مراجعة عرض السعر والتواصل معنا لأي استفسار.`;const url='https://wa.me/?text='+encodeURIComponent(msg);window.open(url,'_blank');}
function closeModal(id){document.getElementById(id).classList.remove('show')}
function toggleActivities(){const panel=document.getElementById('activitiesPanel');if(!panel)return;panel.classList.toggle('open');const btn=panel.querySelector('.activity-toggle');if(btn)(window.MoshLanguage?window.MoshLanguage.writeUiText(btn,((panel.classList.contains('open'))?(window.MoshLanguage.uiCaption('طي ▲',"Collapse ▲")):(window.MoshLanguage.uiCaption('فتح ▼',"Open ▼"))),"textContent"):(btn.textContent=panel.classList.contains('open')?'طي ▲':'فتح ▼'));}
function addFollowupNote(){setDirtyState(true);const q=getQ();if(!q)return;pushQuoteUndo();q.followupNotes=q.followupNotes||[];document.querySelectorAll('.followup-note textarea').forEach((el,i)=>{if(q.followupNotes[i])q.followupNotes[i].text=el.value;});q.followupNotes.push({text:'',time:activityTimestamp(),by:currentUserDisplayName()});openQuote(q.id,false,true);setTimeout(()=>{const notes=document.querySelectorAll('.followup-note textarea');if(notes.length)notes[notes.length-1].focus();},0);}
function deleteFollowupNote(i){setDirtyState(true);const q=getQ();if(!q)return;pushQuoteUndo();q.followupNotes=q.followupNotes||[];q.followupNotes.splice(i,1);openQuote(q.id,false,true);}
function updateFollowupNote(i,value){setDirtyState(true);const q=getQ();if(!q)return;q.followupNotes=q.followupNotes||[];if(q.followupNotes[i])q.followupNotes[i].text=value;}
function quickNote(){pushAppUndo();const q=getQ(),el=document.getElementById('quickNoteInput');if(!el||!el.value.trim())return;q.chatter.push({who:currentUserDisplayName(),text:el.value.trim(),time:activityTimestamp()});save();openQuote(q.id,false)}
function toggleBuilder(type){pushAppUndo();const q=getQ();if(type==='header')q.quoteBuilder.headers.push('غلاف إضافي');else q.quoteBuilder.footers.push('تذييل إضافي');save();openQuote(q.id,false)}
if(document.getElementById('salesDynamic'))renderQuotationList();
document.addEventListener('input',function(e){const el=e.target;if(!el || !['INPUT','TEXTAREA','SELECT'].includes(el.tagName)||el.closest('[data-chat34-task]'))return;if(window.MoshR14Polish?.isEditorControl&&!window.MoshR14Polish.isEditorControl(el))return;if(el.closest('.modal')|| el.closest('.view'))setDirtyState(true);});document.addEventListener('change',function(e){const el=e.target;if(!el || !['INPUT','TEXTAREA','SELECT'].includes(el.tagName)||el.closest('[data-chat34-task]'))return;if(window.MoshR14Polish?.isEditorControl&&!window.MoshR14Polish.isEditorControl(el))return;if(el.closest('.modal')|| el.closest('.view'))setDirtyState(true);});document.addEventListener('focusin',function(e){const el=e.target;if(!el || !['INPUT','TEXTAREA','SELECT'].includes(el.tagName))return;if(el.dataset.undoCaptured==='1')return;if((el.getAttribute('onfocus')||'').includes('pushQuoteUndo')){el.dataset.undoCaptured='1';return;}
pushAppUndo();el.dataset.undoCaptured='1';});document.addEventListener('focusout',function(e){const el=e.target;if(el && el.dataset)delete el.dataset.undoCaptured;});state.hrSettings=state.hrSettings&&typeof state.hrSettings==='object'?state.hrSettings:{annualLeaveDays:14,sickLeaveDays:14,annualAccrualDaily:true,warningValidityDays:365,documentAlertDays:[60,30,7],performanceWeights:{timeliness:40,speed:30,quality:30}
};if(!Array.isArray(state.hrApprovals))state.hrApprovals=[];const HR_NATIONALITIES=['سوري','فلسطيني','مصري','لبناني','أردني','عراقي','سعودي','إماراتي','قطري','كويتي','بحريني','عماني','يمني','مغربي','جزائري','تونسي','ليبي','سوداني','أخرى'];const HR_WORK_MODES=['مكتبي','أونلاين / عن بُعد','فريلانس / مستقل','هجين'];const HR_CONTRACT_TYPES=['دائم','مؤقت','مشروع','مستقل / فريلانس','تدريب'];const HR_END_REASONS=['','استقالة','إنهاء عقد من الشركة','انتهاء مدة العقد','عدم اجتياز فترة التجربة','اتفاق متبادل','تقاعد','أخرى'];const HR_LEAVE_TYPES=['سنوية','مرضية','بدون راتب','طارئة','زواج','وفاة','أمومة / أبوة','مهمة عمل','أخرى'];const HR_DISCIPLINARY_LEVELS=[{value:'notice',label:'لفت نظر',rank:1},{value:'warning1',label:'إنذار أول',rank:2},{value:'warning2',label:'إنذار ثاني',rank:3},{value:'warning3',label:'إنذار ثالث',rank:4},{value:'termination_notice',label:'إخطار طرد / إنهاء خدمة',rank:5}
];function hrTodayIso(){const d=new Date(),p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`;}
function hrParseDate(value){if(!value)return null;const d=new Date(String(value).slice(0,10)+'T12:00:00');return Number.isNaN(d.getTime())?null:d;}
function hrIsoDate(date){if(!date||Number.isNaN(date.getTime()))return '';const p=n=>String(n).padStart(2,'0');return `${date.getFullYear()}-${p(date.getMonth()+1)}-${p(date.getDate())}`;}
function hrAddDays(value,days){const d=hrParseDate(value);if(!d)return '';d.setDate(d.getDate()+Number(days||0));return hrIsoDate(d);}
function hrDaysBetween(a,b,inclusive=false){const da=hrParseDate(a),db=hrParseDate(b);if(!da||!db)return 0;const days=Math.floor((db-da)/86400000);return Math.max(0,days+(inclusive?1:0));}
function hrRound(value,digits=2){const p=10**digits;return Math.round((Number(value)||0)*p)/p;}
function hrValue(id){return String(document.getElementById(id)?.value||'').trim()}
function hrChecked(id){return !!document.getElementById(id)?.checked}
function hrSelected(value,expected){return String(value||'')===String(expected)?'selected':''}
function hrCheckedAttr(value){return value?'checked':''}
function hrMonthKey(value){const d=hrParseDate(value);if(!d)return '';return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;}
function hrFormatHours(value){return hrRound(value,2).toFixed(2)}
function hrProfileInitial(profile){const name=String(profile?.name||'م').trim();return esc(name.charAt(0)||'م');}
function hrEnsureProfileSchema(p){if(!p)return p;const defaults={fatherName:'',motherName:'',nationalId:'',nationality:'سوري',birthDate:'',birthPlace:'',gender:'',maritalStatus:'',identifyingMarks:'',personalEmail:'',hasHealthCondition:false,healthDetails:'',emergencyPhone:'',emergencyContactName:'',emergencyRelation:'',address:'',city:'',country:'سوريا',company:'Mosh Group',branch:'دمشق',workMode:'مكتبي',contractType:'دائم',contractEndDate:'',probationMonths:3,probationEndDate:'',serviceEndReasonType:'',lastWorkDay:'',hasRelatives:false,relativesDetails:'',corporateEmail:'',extension:'',systemUsername:'',issuedAssets:'',educationDegree:'',educationUniversity:'',educationSpecialization:'',graduationYear:'',drivingLicenseType:'',drivingLicenseNumber:'',drivingLicenseExpiry:'',passportNumber:'',residenceNumber:'',plannedTimeCoefficient:8,auditTrail:[],offboarding:{assetsReturned:false,accountsClosed:false,filesHandedOver:false,leaveSettled:false,exitInterview:false,hrApproved:false,executiveApproved:false
}
};Object.entries(defaults).forEach(([key,val])=>{if(p[key]===undefined || p[key]===null){p[key]=Array.isArray(val)?[]:(typeof val==='object'&&val!==null?JSON.parse(JSON.stringify(val)):val);}
});['leaveRecords','attendanceRecords','delayRecords','disciplinaryRecords','rewardRecords','evaluationRecords','payrollRecords','documents','statusHistory','resignationHistory','auditTrail'].forEach(key=>{if(!Array.isArray(p[key]))p[key]=[];});if(p.hireDate && !p.probationEndDate && Number(p.probationMonths)>0){const d=hrParseDate(p.hireDate);if(d){d.setMonth(d.getMonth()+Number(p.probationMonths||0));p.probationEndDate=hrIsoDate(d);}
}
return p;}
(state.staffProfiles||[]).forEach(hrEnsureProfileSchema);function hrGetCurrentLeaveCycle(profile){const hire=hrParseDate(profile?.hireDate),today=hrParseDate(hrTodayIso());if(!hire||!today)return{start:'',end:'',elapsed:0};let start=new Date(today.getFullYear(),hire.getMonth(),hire.getDate(),12);if(start>today)start.setFullYear(start.getFullYear()-1);const end=new Date(start);end.setFullYear(end.getFullYear()+1);end.setDate(end.getDate()-1);return{start:hrIsoDate(start),end:hrIsoDate(end),elapsed:Math.min(365,hrDaysBetween(hrIsoDate(start),hrTodayIso(),true))};}
function hrLeaveDays(record){if(Number(record?.days)>0)return Number(record.days);return hrDaysBetween(record?.startDate,record?.endDate,true);}
function hrLeaveBalance(profile,type='annual'){if(type==='annual'&&window.MoshR29Model){const today=typeof hrLeaveToday==='function'?hrLeaveToday(window.MoshApi?.serverNow?.()):hrTodayIso();return MoshR29Model.leave(profile,Number(today.slice(0,4)),state.hrSettings||{},state.hrProRequests||[],today);}hrEnsureProfileSchema(profile);const cycle=hrGetCurrentLeaveCycle(profile);const records=(profile.leaveRecords||[]).filter(r=>{if(!r.startDate)return false;const d=hrParseDate(r.startDate),s=hrParseDate(cycle.start),e=hrParseDate(cycle.end);return d&&s&&e&&d>=s&&d<=e;});const annual=Number(state.hrSettings.annualLeaveDays||14);const sick=Number(state.hrSettings.sickLeaveDays||14);const entitlement=type==='sick'?sick:annual;const accrued=type==='annual'&&state.hrSettings.annualAccrualDaily!==false
?Math.min(entitlement,cycle.elapsed*(entitlement/365))
:entitlement;const matchType=type==='sick'?'مرضية':'سنوية';const relevant=records.filter(r=>r.type===matchType);const used=relevant.filter(r=>r.status==='approved').reduce((s,r)=>s+hrLeaveDays(r),0);const pending=relevant.filter(r=>r.status==='pending').reduce((s,r)=>s+hrLeaveDays(r),0);const available=Math.max(0,accrued-used-pending);return{entitlement:hrRound(entitlement),accrued:hrRound(accrued),used:hrRound(used),pending:hrRound(pending),available:hrRound(available),future:hrRound(Math.max(0,entitlement-accrued)),cycle
};}
function hrRefreshDisciplinary(profile){hrEnsureProfileSchema(profile);const today=hrParseDate(hrTodayIso());(profile.disciplinaryRecords||[]).forEach(r=>{if(!r.expiresAt && r.issueDate)r.expiresAt=hrAddDays(r.issueDate,Number(state.hrSettings.warningValidityDays||365));const exp=hrParseDate(r.expiresAt);if(r.status==='active'&&exp&&today&&exp<today)r.status='expired';});}
(state.staffProfiles||[]).forEach(hrRefreshDisciplinary);function hrDisciplinaryLabel(level){return HR_DISCIPLINARY_LEVELS.find(x=>x.value===level)?.label||level||'إجراء';}
function hrActiveWarnings(profile){hrRefreshDisciplinary(profile);return(profile.disciplinaryRecords||[]).filter(r=>r.status==='active');}
function hrApprovalTypeLabel(type){return{personal_change:'تعديل بيانات شخصية / وثائق',termination:'إنهاء خدمة',disciplinary:'إجراء وظيفي',leave_override:'تجاوز رصيد إجازة',reward:'مكافأة وظيفية'
}[type]||type||'طلب';}
function hrApprovalFlow(type,payload={}){if(type==='personal_change')return['مسؤول الموارد البشرية'];if(type==='termination')return['مسؤول الموارد البشرية','المدير التنفيذي / الإدارة العليا'];if(type==='leave_override')return['المدير المباشر','مسؤول الموارد البشرية'];if(type==='reward')return['مسؤول الموارد البشرية','المدير التنفيذي / الإدارة العليا'];if(type==='disciplinary'){const rank=HR_DISCIPLINARY_LEVELS.find(x=>x.value===payload.level)?.rank||1;return rank>=4
?['مسؤول الموارد البشرية','المدير التنفيذي / الإدارة العليا']
:['مسؤول الموارد البشرية'];}
return['مسؤول الموارد البشرية'];}
function hrCreateApproval(type,profile,sourceId,title,payload={}){const approval={id:'HRA/'+Date.now()+'/'+Math.random().toString(36).slice(2,7),type,employeeId:String(profile?.id||''),employeeName:profile?.name||'',sourceId:String(sourceId||''),title:title||hrApprovalTypeLabel(type),payload:payload||{},levels:hrApprovalFlow(type,payload),currentLevel:0,status:'pending',createdAt:activityTimestamp(),createdBy:currentUserDisplayName(),history:[{action:'created',by:currentUserDisplayName(),time:activityTimestamp(),note:'تم إنشاء الطلب.'}]
};state.hrApprovals.push(approval);return approval;}
function hrFindApproval(id){return(state.hrApprovals||[]).find(a=>String(a.id)===String(id))||null}
function hrApplyApprovalToSource(){ /* Applied by Laravel. */ }
function hrAdvanceApproval(id,decision){const a=hrFindApproval(id);if(!a||a.status!=='pending')return;const note=prompt((window.MoshLanguage?window.MoshLanguage.uiPlain(((decision==='approve')?(((window.MoshLanguage?.english('ملاحظة الاعتماد (اختياري):'))??(window.MoshLanguage.uiCaption('ملاحظة الاعتماد (اختياري):',"Accreditation note (optional):")))):(((window.MoshLanguage?.english('سبب الرفض (اختياري):'))??(window.MoshLanguage.uiCaption('سبب الرفض (اختياري):',"Reason for refusal (optional):")))))):(decision==='approve'?(window.MoshLanguage?.english('ملاحظة الاعتماد (اختياري):') ?? 'ملاحظة الاعتماد (اختياري):'):(window.MoshLanguage?.english('سبب الرفض (اختياري):') ?? 'سبب الرفض (اختياري):'))),'');if(note===null)return;if(decision==='reject'){a.status='rejected';a.completedAt=activityTimestamp();a.history.push({action:'rejected',by:currentUserDisplayName(),time:activityTimestamp(),note});hrApplyApprovalToSource(a,false);}else{a.history.push({action:'approved_level',level:a.levels[a.currentLevel]||'',by:currentUserDisplayName(),time:activityTimestamp(),note});if(a.currentLevel>=a.levels.length-1){a.status='approved';a.completedAt=activityTimestamp();hrApplyApprovalToSource(a,true);}else{a.currentLevel++;}
}
save();renderStaffWorkflowConfig();}
function hrBuildAlerts(all){const today=hrParseDate(hrTodayIso());if(!today)return[];const alerts=[];(all||[]).forEach(p=>{hrEnsureProfileSchema(p);hrRefreshDisciplinary(p);if(p.birthDate){const b=hrParseDate(p.birthDate);if(b&&b.getDate()===today.getDate()&&b.getMonth()===today.getMonth()){alerts.push({icon:'🎂',level:'warn',title:`عيد ميلاد ${p.name}`,englishTitle:p.name+"’s Birthday",text:'تنبيه للموارد البشرية والمدير المباشر اليوم.',employeeId:p.id});}
}
if(p.hireDate){const h=hrParseDate(p.hireDate);if(h&&h.getDate()===today.getDate()&&h.getMonth()===today.getMonth()){const years=today.getFullYear()-h.getFullYear();if(years>=1)alerts.push({icon:'🏅',level:'warn',title:`${p.name} أتم ${years} ${years===1?'سنة':'سنوات'} في الشركة`,englishTitle:p.name+" · "+years+(years===1?" year":" years")+" at MOSH",text:'مناسب لمراجعة الأداء أو العقد.',employeeId:p.id});}
}
if(window.MoshR29Model&&window.MoshR29?.isHr()){for(const event of MoshR29Model.probation(p,hrTodayIso()))alerts.push({icon:'⏳',level:'urgent',title:(event.stage==='end'?'انتهاء تجربة ':'قبل انتهاء التجربة بسبعة أيام: ')+p.name,englishTitle:(event.stage==='end'?'End of Probation: ':'Probation Ends in Seven Days: ')+p.name,text:'تاريخ التنبيه '+event.dueDate+' — نهاية التجربة '+event.endDate,englishText:'Alert date '+event.dueDate+' · Probation ends '+event.endDate,employeeId:p.id,r29Stage:event.stage});}
if(p.contractEndDate){const days=hrDaysBetween(hrTodayIso(),p.contractEndDate);const end=hrParseDate(p.contractEndDate);if(end&&end>=today&&days<=60)alerts.push({icon:'📄',level:days<=14?'urgent':'warn',title:`قرب انتهاء عقد ${p.name}`,englishTitle:'Contract Expiring: '+p.name,text:`تاريخ الانتهاء ${p.contractEndDate} — متبقي ${days} يوم.`,englishText:'Expires '+p.contractEndDate+' · '+days+(days===1?' day left':' days left'),employeeId:p.id});}
(p.documents||[]).forEach(doc=>{if(!doc.expiryDate)return;const exp=hrParseDate(doc.expiryDate);if(!exp||exp<today)return;const days=hrDaysBetween(hrTodayIso(),doc.expiryDate);if((state.hrSettings.documentAlertDays||[60,30,7]).some(limit=>days<=Number(limit))){alerts.push({icon:'🪪',level:days<=7?'urgent':'warn',title:`وثيقة ${p.name} قاربت على الانتهاء`,englishTitle:'Document Expiring: '+p.name,text:`${doc.category||doc.name||'وثيقة'} — ${doc.expiryDate} (${days} يوم).`,englishText:(doc.category||doc.name||'Document')+' — '+doc.expiryDate+' ('+days+(days===1?' day left)':' days left)'),employeeId:p.id});}
});(p.disciplinaryRecords||[]).forEach(r=>{if(r.status!=='active'||!r.expiresAt)return;const exp=hrParseDate(r.expiresAt);if(!exp||exp<today)return;const days=hrDaysBetween(hrTodayIso(),r.expiresAt);if(days<=30)alerts.push({icon:'⚠️',level:'warn',title:`إنذار ${p.name} يقترب من الانقضاء`,englishTitle:'Warning Expiring: '+p.name,text:`${hrDisciplinaryLabel(r.level)} ينتهي في ${r.expiresAt}.`,englishText:(window.MoshLanguage?.translation(hrDisciplinaryLabel(r.level))??hrDisciplinaryLabel(r.level))+' expires '+r.expiresAt+'.',employeeId:p.id});});});return alerts;}
function hrOverviewSummaryHtml(all){const alerts=hrBuildAlerts(all);const approvals=(state.hrApprovals||[]).filter(a=>a.status==='pending');const expiringDocs=alerts.filter(a=>a.icon==='🪪').length;const birthdays=alerts.filter(a=>a.icon==='🎂').length;const annualAvailable=(all||[]).filter(isStaffAssignable).reduce((s,p)=>s+hrLeaveBalance(p,'annual').available,0);return `
 <div class="hr-v170-overview">
  <div class="hr-v170-kpi"><div class="k"><span data-mosh-language-label="Pending approvals"><span data-mosh-arabic-source>موافقات معلقة</span></span></div><div class="v">${approvals.length}</div><div class="s"><span data-mosh-language-label="Leave over balance, bonuses, disciplinary actions, and more"><span data-mosh-arabic-source>إجازات تجاوز، مكافآت، عقوبات وغيرها</span></span></div></div>
  <div class="hr-v170-kpi"><div class="k"><span data-mosh-language-label="Current HR alerts"><span data-mosh-arabic-source>تنبيهات HR الآن</span></span></div><div class="v">${alerts.length}</div><div class="s"><span data-mosh-language-label="Birthdays, contracts, documents, probation, and warnings"><span data-mosh-arabic-source>ميلاد، عقود، وثائق، تجربة وإنذارات</span></span></div></div>
  <div class="hr-v170-kpi"><div class="k"><span data-mosh-language-label="Documents nearing expiration"><span data-mosh-arabic-source>وثائق قاربت على الانتهاء</span></span></div><div class="v">${expiringDocs}</div><div class="s"><span data-mosh-language-label="For 60, 30, or 7 days"><span data-mosh-arabic-source>وفق 60 / 30 / 7 أيام</span></span></div></div>
  <div class="hr-v170-kpi"><div class="k"><span data-mosh-language-label="Available annual leave for the team"><span data-mosh-arabic-source>رصيد سنوي متاح للفريق</span></span></div><div class="v">${hrRound(annualAvailable,1)}</div><div class="s">${(window.MoshLanguage?window.MoshLanguage.uiHtml(((birthdays)?(`وفيه ${birthdays} عيد ميلاد اليوم`):(window.MoshLanguage.uiCaption('الرصيد المكتسب والمتاح حالياً',"Accrued balance currently available")))):(birthdays?`وفيه ${birthdays} عيد ميلاد اليوم`:'الرصيد المكتسب والمتاح حالياً'))}</div></div>
 </div>
 <div class="hr-v170-dashboard-grid">
  <div id="hrAlertsPanel" class="hr-v170-card">
   <div class="hr-v170-card-head"><b><span data-mosh-language-label="Alerts and amounts due"><span data-mosh-arabic-source>التنبيهات والاستحقاقات</span></span></b><span class="muted">${alerts.length}</span></div>
   <div class="hr-v170-card-body">
    ${alerts.length?alerts.slice(0,12).map(a=>`
     <div class="hr-alert-item">
      <div class="hr-alert-icon">${a.icon}</div>
      <div class="hr-alert-main"><b>${esc(a.title)}</b><span>${esc(a.text)}</span></div>
      <span class="hr-alert-level ${a.level||''}">${(window.MoshLanguage?window.MoshLanguage.uiHtml(((a.level==='urgent')?(window.MoshLanguage.uiCaption('قريب جداً',"Coming up soon")):(window.MoshLanguage.uiCaption('تنبيه',"Alert")))):(a.level==='urgent'?'قريب جداً':'تنبيه'))}</span>
     </div>`).join(''):'<div class="empty" style="padding:16px"><span data-mosh-language-label="No alerts are due right now. Birthdays, work anniversaries, and upcoming contract, probation, document, and warning expirations appear here."><span data-mosh-arabic-source>لا يوجد تنبيهات مستحقة حالياً. هنا ستظهر أعياد الميلاد، ذكرى التوظيف، قرب انتهاء العقد أو فترة التجربة أو الوثائق أو الإنذارات.</span></span></div>'}
   </div>
  </div>
  <div id="hrApprovalsPanel" class="hr-v170-card">
   <div class="hr-v170-card-head"><b><span data-mosh-language-label="Pending approvals"><span data-mosh-arabic-source>الموافقات المعلقة</span></span></b><span class="muted">${approvals.length}</span></div>
   <div class="hr-v170-card-body">
    ${approvals.length?approvals.slice(0,10).map(a=>`
     <div class="hr-approval-row">
      <div class="hr-approval-top"><b>${esc(a.employeeName||'')} · ${esc(a.title||hrApprovalTypeLabel(a.type))}</b><span class="hr-approval-stage">${esc(a.levels?.[a.currentLevel]||'مراجعة')}</span></div>
      <div class="hr-approval-meta">${esc(hrApprovalTypeLabel(a.type))} <span data-mosh-language-label="· Established by"><span data-mosh-arabic-source>· أنشئ بواسطة</span></span> ${esc(a.createdBy||'')} · ${esc(a.createdAt||'')}</div>
      <div class="hr-approval-actions">
       <button type="button" class="btn" onclick="hrAdvanceApproval('${a.id}','approve')"><span data-mosh-language-label="Approve current level"><span data-mosh-arabic-source>اعتماد المستوى الحالي</span></span></button>
       <button type="button" class="btn hr-staff-delete" onclick="hrAdvanceApproval('${a.id}','reject')"><span data-mosh-language-label="Reject"><span data-mosh-arabic-source>رفض</span></span></button>
      </div>
     </div>`).join(''):'<div class="empty" style="padding:16px"><span data-mosh-language-label="There are no pending approvals right now. Leave over balance, bonuses, warnings, and terminations appear here when a decision is needed."><span data-mosh-arabic-source>لا يوجد طلبات موافقة معلقة حالياً. هنا ستظهر طلبات تجاوز رصيد الإجازة، المكافآت، الإنذارات، وإنهاء الخدمة عندما تحتاج مراجعة أو اعتماد.</span></span></div>'}
   </div>
  </div>
 </div>`;}
function hrToggleConditionalFields(){const health=document.getElementById('staffHasHealthCondition')?.value==='yes';const healthBox=document.getElementById('staffHealthDetailsWrap');if(healthBox)healthBox.style.display=health?'grid':'none';const relatives=document.getElementById('staffHasRelatives')?.value==='yes';const relativesBox=document.getElementById('staffRelativesDetailsWrap');if(relativesBox)relativesBox.style.display=relatives?'grid':'none';const status=document.getElementById('staffEmploymentStatus')?.value||'active';const endBox=document.getElementById('staffResignationFields');if(endBox)endBox.style.display=status==='resigned'?'grid':'none';}
const _hrV169ToggleStaffStatusFields=toggleStaffStatusFields;toggleStaffStatusFields=function(setDefault=true){_hrV169ToggleStaffStatusFields(setDefault);hrToggleConditionalFields();};function switchHrEmployeeTab(tab){document.querySelectorAll('.hr-profile-tab').forEach(el=>el.classList.toggle('active',el.dataset.tab===tab));document.querySelectorAll('.hr-profile-pane').forEach(el=>el.classList.toggle('active',el.dataset.pane===tab));}
staffDocumentCategoryOptions=function(selected=''){const categories=['صورة شخصية','الهوية الوطنية - وجه أول','الهوية الوطنية - وجه ثاني','سيرة ذاتية CV','الشهادة العلمية / شهادة التخرج','شهادة قيادة','جواز سفر','إقامة / تصريح عمل','عقد عمل','شهادة خبرة','مستند إداري','أخرى'];return categories.map(v=>`<option value="${esc(v)}" ${v===selected?'selected':''}>${esc(v)}</option>`).join('');};addStaffDocuments=async function(profileId,files){const profile=getStaffProfileById(profileId);const arr=Array.from(files||[]);if(!profile||!arr.length)return;hrEnsureProfileSchema(profile);const category=document.getElementById('staffDocumentCategory')?.value||'أخرى';const title=hrValue('staffDocumentTitle');const documentNumber=hrValue('staffDocumentNumber');const issueDate=hrValue('staffDocumentIssue');const expiryDate=hrValue('staffDocumentExpiry');profile.documents=Array.isArray(profile.documents)?profile.documents:[];pushAppUndo();let added=0;const failed=[];for(let i=0;i<arr.length;i++){const file=arr[i];const key='staffdoc_'+profile.id+'_'+Date.now()+'_'+i+'_'+Math.random().toString(36).slice(2);try{await storeAttachmentRecord({key,scope:'staff_document',staffId:String(profile.id),name:file.name||'مستند',type:file.type||'application/octet-stream',size:file.size||0,blob:file,createdAt:new Date().toISOString()
});profile.documents.push({id:'DOC/'+Date.now()+'/'+i+'/'+Math.random().toString(36).slice(2,7),key,category,title,documentNumber,issueDate,name:file.name||'مستند',type:file.type||'application/octet-stream',size:file.size||0,expiryDate,uploadedAt:activityTimestamp(),uploadedBy:currentUserDisplayName()
});profile.auditTrail.push({time:activityTimestamp(),by:currentUserDisplayName(),text:`تم رفع مستند: ${category}${title?' — '+title:''}.`});added++;}catch(e){console.error('MOSH HR document upload failed',e);failed.push(file.name||'مستند')}
}
if(added){save();hrStaffFormOpen=true;hrStaffEditingId=String(profile.id);renderStaffWorkflowConfig();setTimeout(()=>switchHrEmployeeTab('documents'),0)}
if(failed.length)alert((window.MoshLanguage?window.MoshLanguage.uiPlain(window.MoshLanguage.uiTemplate(["تعذر رفع: ",""],"Could not upload: [MOSH0]",[(failed.join('، '))])):('تعذر رفع: '+failed.join('، '))));};staffDocumentsHtml=function(profile){if(!profile)return `<div class="hr-document-empty"><span data-mosh-language-label="Save the employee record first. You can then upload ID, résumé, educational qualifications, and other documents."><span data-mosh-arabic-source>احفظ ملف الموظف أولاً، وبعدها يمكنك رفع الهوية، CV، الشهادة العلمية وباقي الوثائق.</span></span></div>`;hrEnsureProfileSchema(profile);const docs=Array.isArray(profile.documents)?profile.documents:[];return `<div class="hr-profile-section">
  <div class="hr-profile-section-title"><span data-mosh-language-label="Upload and manage documents"><span data-mosh-arabic-source>رفع وإدارة الوثائق</span></span></div>
  <div class="hr-doc-meta">
   <div class="field"><label><span data-mosh-language-label="Document type"><span data-mosh-arabic-source>نوع المستند</span></span></label><select id="staffDocumentCategory">${staffDocumentCategoryOptions()}</select></div>
   <div class="field"><label><span data-mosh-language-label="Title or description"><span data-mosh-arabic-source>عنوان / وصف</span></span></label><input id="staffDocumentTitle" placeholder="مثلاً: بكالوريوس إدارة أعمال" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;مثلاً: بكالوريوس إدارة أعمال&quot;,&quot;Example: Bachelor’s degree in Business Administration&quot;]}"></div>
   <div class="field"><label><span data-mosh-language-label="Document number"><span data-mosh-arabic-source>رقم الوثيقة</span></span></label><input id="staffDocumentNumber" placeholder="اختياري" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;اختياري&quot;,&quot;Optional&quot;]}"></div>
   <div class="field"><label><span data-mosh-language-label="Issue date"><span data-mosh-arabic-source>تاريخ الإصدار</span></span></label><input id="staffDocumentIssue" type="date"></div>
   <div class="field"><label><span data-mosh-language-label="Expiration Date"><span data-mosh-arabic-source>تاريخ الانتهاء</span></span></label><input id="staffDocumentExpiry" type="date"></div>
   <div class="field" style="align-self:end"><button type="button" class="btn" onclick="document.getElementById('staffDocumentInput').click()"><span data-mosh-language-label="+ Upload files"><span data-mosh-arabic-source>+ رفع ملف / ملفات</span></span></button><input id="staffDocumentInput" type="file" accept="image/*,.pdf,.doc,.docx" multiple hidden onchange="addStaffDocuments('${profile.id}',this.files);this.value=''"></div>
  </div>
  ${docs.length?`<div class="hr-document-list">${docs.slice().reverse().map(doc=>`<div class="hr-document-row">
   <div class="hr-document-icon">${String(doc.type||'').startsWith('image/')?'🖼️':'📄'}</div>
   <div class="hr-document-main">
    <b>${esc(doc.title||doc.name||'مستند')}</b>
    <div class="muted">${esc(doc.category||'أخرى')}${doc.documentNumber?` · رقم ${esc(doc.documentNumber)}`:''} · ${formatAttachmentSize(doc.size||0)}</div>
    <div class="muted">${doc.issueDate?`إصدار: ${esc(doc.issueDate)} · `:''}${(window.MoshLanguage?window.MoshLanguage.uiHtml(((doc.expiryDate)?(`انتهاء: ${esc(doc.expiryDate)}`):(window.MoshLanguage.uiCaption('بدون تاريخ انتهاء',"No expiry date")))):(doc.expiryDate?`انتهاء: ${esc(doc.expiryDate)}`:'بدون تاريخ انتهاء'))}</div>
   </div>
   <div class="hr-document-actions">
    <button type="button" class="btn" onclick="openStaffDocument('${esc(doc.key)}','${esc(doc.name||'')}',false)"><span data-mosh-language-label="Open"><span data-mosh-arabic-source>فتح</span></span></button>
    <button type="button" class="btn" onclick="openStaffDocument('${esc(doc.key)}','${esc(doc.name||'')}',true)"><span data-mosh-language-label="Download"><span data-mosh-arabic-source>تحميل</span></span></button>
    <button type="button" class="btn hr-staff-delete" onclick="deleteStaffDocument('${profile.id}','${doc.id}')"><span data-mosh-language-label="Delete"><span data-mosh-arabic-source>حذف</span></span></button>
   </div>
  </div>`).join('')}</div>`:'<div class="hr-document-empty"><span data-mosh-language-label="This employee has no uploaded documents yet."><span data-mosh-arabic-source>لا يوجد مستندات مرفوعة لهذا الموظف بعد.</span></span></div>'}
 </div>`;};function hrLeaveStatusLabel(status){return{approved:'معتمدة',pending:'بانتظار الموافقة',rejected:'مرفوضة',cancelled:'ملغاة'}[status]||status;}
function hrAddLeaveRecord(profileId){const p=getStaffProfileById(profileId);if(!p)return;hrEnsureProfileSchema(p);const type=hrValue('hrLeaveType')||'سنوية';const startDate=hrValue('hrLeaveStart'),endDate=hrValue('hrLeaveEnd');const note=hrValue('hrLeaveNote');if(!startDate||!endDate){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('حدد تاريخ بداية ونهاية الإجازة.'))??(window.MoshLanguage.uiCaption('حدد تاريخ بداية ونهاية الإجازة.',"Set the date of commencement and end of the leave.")))):(window.MoshLanguage?.english('حدد تاريخ بداية ونهاية الإجازة.') ?? 'حدد تاريخ بداية ونهاية الإجازة.'))));return}
if(hrParseDate(endDate)<hrParseDate(startDate)){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('تاريخ النهاية يجب أن يكون بعد البداية.'))??(window.MoshLanguage.uiCaption('تاريخ النهاية يجب أن يكون بعد البداية.',"The end date must be after the beginning.")))):(window.MoshLanguage?.english('تاريخ النهاية يجب أن يكون بعد البداية.') ?? 'تاريخ النهاية يجب أن يكون بعد البداية.'))));return}
const violation=hrLeaveDateViolation(startDate);if(violation){alert(violation);return false;}
const days=hrDaysBetween(startDate,endDate,true);const annual=hrLeaveBalance(p,'annual');const needsOverride=type==='سنوية'&&days>annual.available;const requestOverride=hrChecked('hrLeaveOverride');if(needsOverride&&!requestOverride){alert((window.MoshLanguage?window.MoshLanguage.uiPlain(window.MoshLanguage.uiTemplate(["الرصيد السنوي المتاح حتى اليوم "," يوم فقط. فعّل «طلب تجاوز رصيد» لإرسال الطلب عبر سلم الموافقات."],"Current annual leave balance: [MOSH0] days. Enable “Request beyond balance” to send it through the approval workflow.",[(annual.available)])):(`الرصيد السنوي المتاح حتى اليوم ${annual.available} يوم فقط. فعّل «طلب تجاوز رصيد» لإرسال الطلب عبر سلم الموافقات.`)));return;}
pushAppUndo();const rec={id:'LEAVE/'+Date.now()+'/'+Math.random().toString(36).slice(2,7),type,startDate,endDate,days,note,status:needsOverride?'pending':'approved',overrideRequested:needsOverride,createdAt:activityTimestamp(),createdBy:currentUserDisplayName()
};p.leaveRecords.push(rec);if(needsOverride){const approval=hrCreateApproval('leave_override',p,rec.id,`تجاوز رصيد إجازة — ${days} يوم`,{days,type,startDate,endDate});rec.approvalId=approval.id;}
p.auditTrail.push({time:activityTimestamp(),by:currentUserDisplayName(),text:`تم تسجيل طلب إجازة ${type} لمدة ${days} يوم.`});save();renderStaffWorkflowConfig();setTimeout(()=>switchHrEmployeeTab('leave'),0);}
function hrDeleteLeaveRecord(profileId,id){const p=getStaffProfileById(profileId);if(!p)return;if(!confirm(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('حذف سجل الإجازة؟'))??(window.MoshLanguage.uiCaption('حذف سجل الإجازة؟',"Delete the leave register?")))):(window.MoshLanguage?.english('حذف سجل الإجازة؟') ?? 'حذف سجل الإجازة؟')))))return;pushAppUndo();p.leaveRecords=(p.leaveRecords||[]).filter(r=>String(r.id)!==String(id));state.hrApprovals=(state.hrApprovals||[]).filter(a=>String(a.sourceId)!==String(id));save();renderStaffWorkflowConfig();setTimeout(()=>switchHrEmployeeTab('leave'),0);}
function hrLeavePaneHtml(profile){if(!profile)return '<div class="empty"><span data-mosh-language-label="Save the employee record first to enable leave."><span data-mosh-arabic-source>احفظ ملف الموظف أولاً لتفعيل الإجازات.</span></span></div>';const annual=hrLeaveBalance(profile,'annual'),sick=hrLeaveBalance(profile,'sick');const records=(profile.leaveRecords||[]).slice().reverse();return `
 <div class="hr-profile-section">
  <div class="hr-profile-section-title"><span data-mosh-language-label="Accrued leave balance"><span data-mosh-arabic-source>رصيد الإجازات التراكمي</span></span></div>
  <div class="hr-leave-accrual-note"><span data-mosh-language-label="Annual Leave"><span data-mosh-arabic-source>الإجازة السنوية</span></span> ${annual.entitlement} ÷ 12 = ${annual.monthly} <span data-mosh-language-label="Days per completed month"><span data-mosh-arabic-source>يوم لكل شهر مكتمل</span></span></div>
  <div class="hr-balance-row">
   <div class="hr-balance-box"><div class="k"><span data-mosh-language-label="Annual leave accrued"><span data-mosh-arabic-source>المكتسب السنوي</span></span></div><div class="v">${annual.accrued}</div></div>
   <div class="hr-balance-box"><div class="k"><span data-mosh-language-label="User"><span data-mosh-arabic-source>المستخدم</span></span></div><div class="v">${annual.used}</div></div>
   <div class="hr-balance-box"><div class="k"><span data-mosh-language-label="Awaiting Approval"><span data-mosh-arabic-source>قيد الموافقة</span></span></div><div class="v">${annual.pending}</div></div>
   <div class="hr-balance-box"><div class="k"><span data-mosh-language-label="Available now"><span data-mosh-arabic-source>المتاح الآن</span></span></div><div class="v">${annual.available}</div></div>
   <div class="hr-balance-box"><div class="k"><span data-mosh-language-label="Not yet accrued"><span data-mosh-arabic-source>غير المكتسب بعد</span></span></div><div class="v">${annual.future}</div></div>
  </div>
  <div class="muted"><span data-mosh-language-label="Current period:"><span data-mosh-arabic-source>الدورة الحالية:</span></span> ${esc(annual.cycle.start||'—')} → ${esc(annual.cycle.end||'—')} <span data-mosh-language-label="Annual sickness available:"><span data-mosh-arabic-source>· المرضية السنوية المتاحة:</span></span> ${sick.available} <span data-mosh-language-label="From"><span data-mosh-arabic-source>من</span></span> ${sick.entitlement}</div>
 </div>
 <div class="hr-subform">
  <b><span data-mosh-language-label="Add or request leave"><span data-mosh-arabic-source>إضافة / طلب إجازة</span></span></b>
  <div class="field-grid" style="margin-top:8px">
   <div class="field"><label><span data-mosh-language-label="Type"><span data-mosh-arabic-source>النوع</span></span></label><select id="hrLeaveType">${HR_LEAVE_TYPES.map(v=>`<option value="${v}">${v}</option>`).join('')}</select></div>
   <div class="field"><label><span data-mosh-language-label="From"><span data-mosh-arabic-source>من</span></span></label><input id="hrLeaveStart" type="date"></div>
   <div class="field"><label><span data-mosh-language-label="To"><span data-mosh-arabic-source>إلى</span></span></label><input id="hrLeaveEnd" type="date"></div>
   <div class="field"><label><span data-mosh-language-label="Note"><span data-mosh-arabic-source>ملاحظة</span></span></label><input id="hrLeaveNote" placeholder="اختياري" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;اختياري&quot;,&quot;Optional&quot;]}"></div>
  </div>
  <label class="hr-check" style="margin-top:8px"><input id="hrLeaveOverride" type="checkbox"> <span data-mosh-language-label="Request leave over the accrued balance if the duration exceeds the available balance."><span data-mosh-arabic-source>طلب تجاوز الرصيد المكتسب إذا كانت المدة أكبر من المتاح</span></span></label>
  <div style="margin-top:8px"><button type="button" class="btn" onclick="hrAddLeaveRecord('${profile.id}')"><span data-mosh-language-label="Log request"><span data-mosh-arabic-source>تسجيل الطلب</span></span></button></div>
 </div>
 <div class="hr-profile-section">
  <div class="hr-profile-section-title"><span data-mosh-language-label="Leave History"><span data-mosh-arabic-source>سجل الإجازات</span></span></div>
  ${records.length?`<div class="hr-data-table-wrap"><table class="hr-data-table"><thead><tr><th><span data-mosh-language-label="Type"><span data-mosh-arabic-source>النوع</span></span></th><th><span data-mosh-language-label="Period"><span data-mosh-arabic-source>الفترة</span></span></th><th><span data-mosh-language-label="Days"><span data-mosh-arabic-source>الأيام</span></span></th><th><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة</span></span></th><th></th></tr></thead><tbody>${records.map(r=>`<tr>
   <td>${esc(r.type)}</td><td>${esc(r.startDate)} → ${esc(r.endDate)}</td><td>${hrLeaveDays(r)}</td>
   <td><span class="hr-record-status ${r.status}">${esc(hrLeaveStatusLabel(r.status))}</span>${r.overrideRequested?'<div class="muted"><span data-mosh-language-label="Balance exceeded"><span data-mosh-arabic-source>تجاوز رصيد</span></span></div>':''}</td>
   <td><button type="button" class="btn hr-staff-delete" onclick="hrDeleteLeaveRecord('${profile.id}','${r.id}')"><span data-mosh-language-label="Delete"><span data-mosh-arabic-source>حذف</span></span></button></td>
  </tr>`).join('')}</tbody></table></div>`:'<div class="empty"><span data-mosh-language-label="There is no recorded leave."><span data-mosh-arabic-source>لا يوجد إجازات مسجلة.</span></span></div>'}
 </div>`;}
function hrCalculateAttendanceHours(start,end,breakMinutes){if(!start||!end)return 0;const a=start.split(':').map(Number),b=end.split(':').map(Number);if(a.length<2||b.length<2)return 0;let mins=(b[0]*60+b[1])-(a[0]*60+a[1]);if(mins<0)mins+=1440;mins=Math.max(0,mins-Number(breakMinutes||0));return mins/60;}
function hrAddAttendance(profileId){const p=getStaffProfileById(profileId);if(!p)return;hrEnsureProfileSchema(p);const date=hrValue('hrAttendanceDate'),start=hrValue('hrAttendanceStart'),end=hrValue('hrAttendanceEnd');const breakMinutes=Number(hrValue('hrAttendanceBreak')||0),note=hrValue('hrAttendanceNote');if(!date||!start||!end){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('أدخل التاريخ ووقت البداية والنهاية.'))??(window.MoshLanguage.uiCaption('أدخل التاريخ ووقت البداية والنهاية.',"Enter history, start time and end.")))):(window.MoshLanguage?.english('أدخل التاريخ ووقت البداية والنهاية.') ?? 'أدخل التاريخ ووقت البداية والنهاية.'))));return}
const hours=hrCalculateAttendanceHours(start,end,breakMinutes);pushAppUndo();p.attendanceRecords.push({id:'ATT/'+Date.now(),date,start,end,breakMinutes,hours:hrRound(hours,2),note,createdAt:activityTimestamp(),createdBy:currentUserDisplayName()});save();renderStaffWorkflowConfig();setTimeout(()=>switchHrEmployeeTab('attendance'),0);}
function hrDeleteAttendance(profileId,id){const p=getStaffProfileById(profileId);if(!p)return;pushAppUndo();p.attendanceRecords=(p.attendanceRecords||[]).filter(r=>String(r.id)!==String(id));save();renderStaffWorkflowConfig();setTimeout(()=>switchHrEmployeeTab('attendance'),0);}
function hrMonthlyAttendance(profile,monthKey=hrTodayIso().slice(0,7)){const records=(profile?.attendanceRecords||[]).filter(r=>String(r.date||'').startsWith(monthKey));const hours=records.reduce((s,r)=>s+Number(r.hours||hrCalculateAttendanceHours(r.start,r.end,r.breakMinutes)),0);return{records,hours:hrRound(hours,2)};}
function hrAttendancePaneHtml(profile){if(!profile)return '<div class="empty"><span data-mosh-language-label="Save the employee record first to enable attendance."><span data-mosh-arabic-source>احفظ ملف الموظف أولاً لتفعيل الحضور.</span></span></div>';const month=hrTodayIso().slice(0,7),summary=hrMonthlyAttendance(profile,month);const records=(profile.attendanceRecords||[]).slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))).slice(0,40);return `
 <div class="hr-mini-grid">
  <div class="hr-mini-stat"><div class="k"><span data-mosh-language-label="Actual work hours this month"><span data-mosh-arabic-source>ساعات العمل الفعلية هذا الشهر</span></span></div><div class="v">${hrFormatHours(summary.hours)}</div></div>
  <div class="hr-mini-stat"><div class="k"><span data-mosh-language-label="Recorded Days"><span data-mosh-arabic-source>أيام مسجلة</span></span></div><div class="v">${summary.records.length}</div></div>
  <div class="hr-mini-stat"><div class="k"><span data-mosh-language-label="Average hours per day"><span data-mosh-arabic-source>متوسط الساعات/يوم</span></span></div><div class="v">${summary.records.length?hrFormatHours(summary.hours/summary.records.length):'0.00'}</div></div>
  <div class="hr-mini-stat"><div class="k"><span data-mosh-language-label="Month"><span data-mosh-arabic-source>الشهر</span></span></div><div class="v" style="font-size:13px">${month}</div></div>
 </div>
 <div class="hr-subform">
  <b><span data-mosh-language-label="Log actual attendance"><span data-mosh-arabic-source>تسجيل دوام فعلي</span></span></b>
  <div class="field-grid" style="margin-top:8px">
   <div class="field"><label><span data-mosh-language-label="Date"><span data-mosh-arabic-source>التاريخ</span></span></label><input id="hrAttendanceDate" type="date" value="${hrTodayIso()}"></div>
   <div class="field"><label><span data-mosh-language-label="Start of workday"><span data-mosh-arabic-source>بداية العمل</span></span></label><input id="hrAttendanceStart" type="time" value="09:00"></div>
   <div class="field"><label><span data-mosh-language-label="End of workday"><span data-mosh-arabic-source>نهاية العمل</span></span></label><input id="hrAttendanceEnd" type="time" value="17:00"></div>
   <div class="field"><label><span data-mosh-language-label="Break in minutes"><span data-mosh-arabic-source>استراحة بالدقائق</span></span></label><input id="hrAttendanceBreak" type="number" min="0" value="0"></div>
   <div class="field"><label><span data-mosh-language-label="Note"><span data-mosh-arabic-source>ملاحظة</span></span></label><input id="hrAttendanceNote"></div>
  </div>
  <div style="margin-top:8px"><button type="button" class="btn" onclick="hrAddAttendance('${profile.id}')"><span data-mosh-language-label="Add attendance record"><span data-mosh-arabic-source>إضافة سجل الدوام</span></span></button></div>
 </div>
 ${records.length?`<div class="hr-data-table-wrap"><table class="hr-data-table"><thead><tr><th><span data-mosh-language-label="Date"><span data-mosh-arabic-source>التاريخ</span></span></th><th><span data-mosh-language-label="From"><span data-mosh-arabic-source>من</span></span></th><th><span data-mosh-language-label="To"><span data-mosh-arabic-source>إلى</span></span></th><th><span data-mosh-language-label="Hours"><span data-mosh-arabic-source>الساعات</span></span></th><th><span data-mosh-language-label="Note"><span data-mosh-arabic-source>ملاحظة</span></span></th><th></th></tr></thead><tbody>${records.map(r=>`<tr><td>${esc(r.date)}</td><td>${esc(r.start)}</td><td>${esc(r.end)}</td><td>${hrFormatHours(r.hours)}</td><td>${esc(r.note||'—')}</td><td><button class="btn hr-staff-delete" onclick="hrDeleteAttendance('${profile.id}','${r.id}')"><span data-mosh-language-label="Delete"><span data-mosh-arabic-source>حذف</span></span></button></td></tr>`).join('')}</tbody></table></div>`:'<div class="empty"><span data-mosh-language-label="There are no attendance records yet."><span data-mosh-arabic-source>لا يوجد سجلات حضور بعد.</span></span></div>'}`;}
function hrTaskCompletedDate(task){return String(task.closedAt||task.invoicedAt||task.completedAt||'').slice(0,10);}
function hrTaskHadRevision(task){return !!task.returnedForRevision ||(task.history||[]).some(h=>/تعديل|أعاد|revision/i.test(String(h.text||'')));}
function hrPerformanceMetrics(profile,monthKey=hrTodayIso().slice(0,7)){const name=normalizeStaffName(profile?.name);const completed=(state.salesTasks||[]).filter(t=>{if(normalizeStaffName(t.assignee)!==name)return false;const d=hrTaskCompletedDate(t);return d&&d.startsWith(monthKey)&&['awaiting_invoice','invoiced','completed'].includes(t.status);});const attendance=hrMonthlyAttendance(profile,monthKey);const actualHours=attendance.hours;const coefficient=Math.max(.1,Number(profile?.plannedTimeCoefficient||8));const speed=completed.length&&actualHours>0?Math.min(150,(completed.length/actualHours)*coefficient*100):0;const onTime=completed.filter(t=>{const done=hrParseDate(hrTaskCompletedDate(t)),due=hrParseDate(t.dueDate);return !due ||(done&&done<=due);}).length;const timeliness=completed.length?onTime/completed.length*100:0;const firstPass=completed.filter(t=>!hrTaskHadRevision(t)).length;const quality=completed.length?firstPass/completed.length*100:0;const w=state.hrSettings.performanceWeights||{timeliness:40,speed:30,quality:30};const score=(timeliness*(Number(w.timeliness||40)/100))+(Math.min(100,speed)*(Number(w.speed||30)/100))+(quality*(Number(w.quality||30)/100));return{completed:completed.length,actualHours,coefficient,speed:hrRound(speed,1),timeliness:hrRound(timeliness,1),quality:hrRound(quality,1),score:hrRound(score,1)};}
function hrLastMonths(count=6){const out=[],d=new Date();d.setDate(1);for(let i=count-1;i>=0;i--){const x=new Date(d.getFullYear(),d.getMonth()-i,1);out.push({key:`${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}`,label:x.toLocaleDateString('ar',{month:'short'}),englishLabel:x.toLocaleDateString('en-GB',{month:'short'})});}
return out;}
function hrSavePerformanceCoefficient(profileId){const p=getStaffProfileById(profileId);if(!p)return;const n=Number(hrValue('hrPlannedTimeCoefficient'));if(!(n>0)){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('أدخل معامل زمن مخطط أكبر من صفر.'))??(window.MoshLanguage.uiCaption('أدخل معامل زمن مخطط أكبر من صفر.',"I enter a time lab that's more than zero.")))):(window.MoshLanguage?.english('أدخل معامل زمن مخطط أكبر من صفر.') ?? 'أدخل معامل زمن مخطط أكبر من صفر.'))));return}
p.plannedTimeCoefficient=n;p.auditTrail.push({time:activityTimestamp(),by:currentUserDisplayName(),text:`تم تعديل معامل الزمن المخطط إلى ${n} ساعة معيارية لكل مهمة.`});save();renderStaffWorkflowConfig();setTimeout(()=>switchHrEmployeeTab('performance'),0);}
function hrPerformancePaneHtml(profile){if(!profile)return '<div class="empty"><span data-mosh-language-label="Save the employee record first to view performance."><span data-mosh-arabic-source>احفظ ملف الموظف أولاً لعرض الأداء.</span></span></div>';const current=hrPerformanceMetrics(profile);const months=hrLastMonths(6).map(m=>({...m,metrics:hrPerformanceMetrics(profile,m.key)}));return `
 <div class="hr-mini-grid">
  <div class="hr-mini-stat"><div class="k"><span data-mosh-language-label="Performance rate"><span data-mosh-arabic-source>معدل الأداء</span></span></div><div class="v">${current.score}%</div></div>
  <div class="hr-mini-stat"><div class="k"><span data-mosh-language-label="On-time completion"><span data-mosh-arabic-source>الالتزام بالمواعيد</span></span></div><div class="v">${current.timeliness}%</div></div>
  <div class="hr-mini-stat"><div class="k"><span data-mosh-language-label="First-pass completion quality"><span data-mosh-arabic-source>جودة الإنجاز من أول مرة</span></span></div><div class="v">${current.quality}%</div></div>
  <div class="hr-mini-stat"><div class="k"><span data-mosh-language-label="Completion speed"><span data-mosh-arabic-source>سرعة الإنجاز</span></span></div><div class="v">${current.speed}%</div></div>
 </div>
 <div class="hr-performance-formula">Speed = Completed Tasks / Actual Work Hours × Planned Time Coefficient × 100</div>
 <div class="muted"><span data-mosh-language-label="Composite rating: 40% on-time completion, 30% speed, and 30% quality. Adjust the planned time factor to suit each role."><span data-mosh-arabic-source>التقييم المركب: 40% التزام بالمواعيد + 30% سرعة + 30% جودة. معامل الزمن المخطط قابل للضبط حسب طبيعة الوظيفة.</span></span></div>
 <div class="hr-subform">
  <div class="field-grid">
   <div class="field"><label><span data-mosh-language-label="Planned time factor (standard hours per task)"><span data-mosh-arabic-source>معامل الزمن المخطط (ساعات معيارية/مهمة)</span></span></label><input id="hrPlannedTimeCoefficient" type="number" min="0.1" step="0.1" value="${esc(profile.plannedTimeCoefficient||8)}"></div>
   <div class="field" style="align-self:end"><button type="button" class="btn" onclick="hrSavePerformanceCoefficient('${profile.id}')"><span data-mosh-language-label="Save factor"><span data-mosh-arabic-source>حفظ المعامل</span></span></button></div>
  </div>
 </div>
 <div class="hr-profile-section-title"><span data-mosh-language-label="Performance trend — Last 6 months"><span data-mosh-arabic-source>اتجاه الأداء — آخر 6 أشهر</span></span></div>
 <div class="hr-chart">${months.map(m=>{const h=Math.max(3,Math.min(100,m.metrics.score));return `<div class="hr-chart-col"><div class="hr-chart-bar-wrap"><div class="hr-chart-bar" style="height:${h}%"></div></div><div class="hr-chart-score">${m.metrics.score}%</div><div class="hr-chart-label">${window.MoshLanguage?.markup(m.label,m.englishLabel) ?? esc(m.label)}</div></div>`;}).join('')}</div>
 <div class="muted" style="margin-top:8px"><span data-mosh-language-label="Current month:"><span data-mosh-arabic-source>الشهر الحالي:</span></span> ${current.completed} <span data-mosh-language-label="Functions completed"><span data-mosh-arabic-source>مهام منجزة ·</span></span> ${hrFormatHours(current.actualHours)} <span data-mosh-language-label="actual hours recorded."><span data-mosh-arabic-source>ساعة فعلية مسجلة.</span></span></div>`;}
function hrAddDisciplinary(profileId){const p=getStaffProfileById(profileId);if(!p)return;hrEnsureProfileSchema(p);const level=hrValue('hrDisciplinaryLevel'),reason=hrValue('hrDisciplinaryReason');const incidentDate=hrValue('hrDisciplinaryIncident'),issueDate=hrValue('hrDisciplinaryIssue')||hrTodayIso();const employeeResponse=hrValue('hrDisciplinaryEmployeeResponse');if(!level||!reason){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('اختر نوع الإجراء واكتب السبب.'))??(window.MoshLanguage.uiCaption('اختر نوع الإجراء واكتب السبب.',"Choose the type of procedure and write the reason.")))):(window.MoshLanguage?.english('اختر نوع الإجراء واكتب السبب.') ?? 'اختر نوع الإجراء واكتب السبب.'))));return}
const active=hrActiveWarnings(p);const rank=HR_DISCIPLINARY_LEVELS.find(x=>x.value===level)?.rank||1;if(rank>1&&active.length===0){if(!confirm(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('لا يوجد إنذار نشط سابق حالياً. هل تريد متابعة إنشاء هذا المستوى يدوياً؟'))??(window.MoshLanguage.uiCaption('لا يوجد إنذار نشط سابق حالياً. هل تريد متابعة إنشاء هذا المستوى يدوياً؟',"You want to follow up on this level manually?")))):(window.MoshLanguage?.english('لا يوجد إنذار نشط سابق حالياً. هل تريد متابعة إنشاء هذا المستوى يدوياً؟') ?? 'لا يوجد إنذار نشط سابق حالياً. هل تريد متابعة إنشاء هذا المستوى يدوياً؟')))))return;}
pushAppUndo();const rec={id:'DISC/'+Date.now()+'/'+Math.random().toString(36).slice(2,7),level,reason,incidentDate,issueDate,employeeResponse,expiresAt:hrAddDays(issueDate,Number(state.hrSettings.warningValidityDays||365)),status:'pending',createdAt:activityTimestamp(),createdBy:currentUserDisplayName()
};p.disciplinaryRecords.push(rec);const approval=hrCreateApproval('disciplinary',p,rec.id,`${hrDisciplinaryLabel(level)} — ${reason}`,{level});rec.approvalId=approval.id;p.auditTrail.push({time:activityTimestamp(),by:currentUserDisplayName(),text:`تم إنشاء طلب ${hrDisciplinaryLabel(level)}.`});save();renderStaffWorkflowConfig();setTimeout(()=>switchHrEmployeeTab('disciplinary'),0);}
function hrDeleteDisciplinary(profileId,id){const p=getStaffProfileById(profileId);if(!p)return;if(!confirm(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('حذف سجل الإجراء الوظيفي؟'))??(window.MoshLanguage.uiCaption('حذف سجل الإجراء الوظيفي؟',"Delete the job procedure record?")))):(window.MoshLanguage?.english('حذف سجل الإجراء الوظيفي؟') ?? 'حذف سجل الإجراء الوظيفي؟')))))return;pushAppUndo();p.disciplinaryRecords=(p.disciplinaryRecords||[]).filter(r=>String(r.id)!==String(id));state.hrApprovals=(state.hrApprovals||[]).filter(a=>String(a.sourceId)!==String(id));save();renderStaffWorkflowConfig();setTimeout(()=>switchHrEmployeeTab('disciplinary'),0);}
function hrDisciplinaryPaneHtml(profile){if(!profile)return '<div class="empty"><span data-mosh-language-label="Save the employee profile first."><span data-mosh-arabic-source>احفظ ملف الموظف أولاً.</span></span></div>';hrRefreshDisciplinary(profile);const records=(profile.disciplinaryRecords||[]).slice().reverse();const active=hrActiveWarnings(profile);return `
 <div class="hr-mini-grid">
  <div class="hr-mini-stat"><div class="k"><span data-mosh-language-label="Active warnings count toward escalation"><span data-mosh-arabic-source>إنذارات نشطة تدخل بالتراكم</span></span></div><div class="v">${active.length}</div></div>
  <div class="hr-mini-stat"><div class="k"><span data-mosh-language-label="Last active level"><span data-mosh-arabic-source>آخر مستوى نشط</span></span></div><div class="v" style="font-size:12px">${(window.MoshLanguage?window.MoshLanguage.uiHtml(((active.length)?(esc(hrDisciplinaryLabel(active[active.length-1].level))):(window.MoshLanguage.uiCaption('لا يوجد',"None")))):(active.length?esc(hrDisciplinaryLabel(active[active.length-1].level)):'لا يوجد'))}</div></div>
  <div class="hr-mini-stat"><div class="k"><span data-mosh-language-label="Validity period"><span data-mosh-arabic-source>مدة الصلاحية</span></span></div><div class="v">365</div><div class="k"><span data-mosh-language-label="Day"><span data-mosh-arabic-source>يوم</span></span></div></div>
  <div class="hr-mini-stat"><div class="k"><span data-mosh-language-label="Total records"><span data-mosh-arabic-source>إجمالي السجل</span></span></div><div class="v">${records.length}</div></div>
 </div>
 <div class="hr-subform">
  <b><span data-mosh-language-label="Create an employment action"><span data-mosh-arabic-source>إنشاء إجراء وظيفي</span></span></b>
  <div class="field-grid" style="margin-top:8px">
   <div class="field"><label><span data-mosh-language-label="Level"><span data-mosh-arabic-source>المستوى</span></span></label><select id="hrDisciplinaryLevel">${HR_DISCIPLINARY_LEVELS.map(x=>`<option value="${x.value}">${x.rank}. ${x.label}</option>`).join('')}</select></div>
   <div class="field"><label><span data-mosh-language-label="Incident date"><span data-mosh-arabic-source>تاريخ الواقعة</span></span></label><input id="hrDisciplinaryIncident" type="date" value="${hrTodayIso()}"></div>
   <div class="field"><label><span data-mosh-language-label="Issue date"><span data-mosh-arabic-source>تاريخ الإصدار</span></span></label><input id="hrDisciplinaryIssue" type="date" value="${hrTodayIso()}"></div>
   <div class="field"><label><span data-mosh-language-label="Reason *"><span data-mosh-arabic-source>السبب *</span></span></label><input id="hrDisciplinaryReason"></div>
   <div class="field"><label><span data-mosh-language-label="Employee reply"><span data-mosh-arabic-source>رد الموظف</span></span></label><input id="hrDisciplinaryEmployeeResponse"></div>
  </div>
  <div style="margin-top:8px"><button type="button" class="btn" onclick="hrAddDisciplinary('${profile.id}')"><span data-mosh-language-label="Send through the approval chain"><span data-mosh-arabic-source>إرسال عبر سلم الموافقات</span></span></button></div>
 </div>
 ${records.length?`<div class="hr-data-table-wrap"><table class="hr-data-table"><thead><tr><th><span data-mosh-language-label="Action"><span data-mosh-arabic-source>الإجراء</span></span></th><th><span data-mosh-language-label="Reason"><span data-mosh-arabic-source>السبب</span></span></th><th><span data-mosh-language-label="Release"><span data-mosh-arabic-source>الإصدار</span></span></th><th><span data-mosh-language-label="Expiration"><span data-mosh-arabic-source>الانتهاء</span></span></th><th><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة</span></span></th><th></th></tr></thead><tbody>${records.map(r=>`<tr>
  <td><b>${esc(hrDisciplinaryLabel(r.level))}</b></td><td>${esc(r.reason)}</td><td>${esc(r.issueDate||'')}</td><td>${esc(r.expiresAt||'')}</td>
  <td><span class="hr-record-status ${r.status}">${(window.MoshLanguage?window.MoshLanguage.uiHtml(((r.status==='active')?(window.MoshLanguage.uiCaption('نشط',"Active")):(((r.status==='expired')?(window.MoshLanguage.uiCaption('منتهي / أرشيف',"Expired / Archived")):(((r.status==='pending')?(window.MoshLanguage.uiCaption('بانتظار الموافقة',"Pending approval")):(window.MoshLanguage.uiCaption('مرفوض',"Rejected")))))))):(r.status==='active'?'نشط':r.status==='expired'?'منتهي / أرشيف':r.status==='pending'?'بانتظار الموافقة':'مرفوض'))}</span></td>
  <td><button class="btn hr-staff-delete" onclick="hrDeleteDisciplinary('${profile.id}','${r.id}')"><span data-mosh-language-label="Delete"><span data-mosh-arabic-source>حذف</span></span></button></td>
 </tr>`).join('')}</tbody></table></div>`:'<div class="empty"><span data-mosh-language-label="There are no penalties or warnings."><span data-mosh-arabic-source>لا يوجد عقوبات أو إنذارات.</span></span></div>'}`;}
function hrAddReward(profileId){const p=getStaffProfileById(profileId);if(!p)return;hrEnsureProfileSchema(p);const rewardType=hrValue('hrRewardType')||'مكافأة مالية',achievement=hrValue('hrRewardAchievement');const amount=hrValue('hrRewardAmount'),currency=hrValue('hrRewardCurrency')||'USD';if(!achievement){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('اكتب الإنجاز أو سبب المكافأة.'))??(window.MoshLanguage.uiCaption('اكتب الإنجاز أو سبب المكافأة.',"Write up the score or the reward.")))):(window.MoshLanguage?.english('اكتب الإنجاز أو سبب المكافأة.') ?? 'اكتب الإنجاز أو سبب المكافأة.'))));return}
pushAppUndo();const rec={id:'REWARD/'+Date.now()+'/'+Math.random().toString(36).slice(2,7),rewardType,achievement,amount,currency,status:'pending',paymentStatus:'pending',requestedAt:activityTimestamp(),requestedBy:currentUserDisplayName()
};p.rewardRecords.push(rec);const approval=hrCreateApproval('reward',p,rec.id,`${rewardType} — ${achievement}`,{amount,currency});rec.approvalId=approval.id;p.auditTrail.push({time:activityTimestamp(),by:currentUserDisplayName(),text:`تم إنشاء طلب مكافأة: ${achievement}.`});save();renderStaffWorkflowConfig();setTimeout(()=>switchHrEmployeeTab('rewards'),0);}
function hrMarkRewardPaid(profileId,id){const p=getStaffProfileById(profileId);if(!p)return;const r=(p.rewardRecords||[]).find(x=>String(x.id)===String(id));if(!r||r.status!=='approved')return;r.paymentStatus='paid';r.paidAt=activityTimestamp();r.paidBy=currentUserDisplayName();save();renderStaffWorkflowConfig();setTimeout(()=>switchHrEmployeeTab('rewards'),0);}
function hrRewardsPaneHtml(profile){if(!profile)return '<div class="empty"><span data-mosh-language-label="Save the employee profile first."><span data-mosh-arabic-source>احفظ ملف الموظف أولاً.</span></span></div>';const records=(profile.rewardRecords||[]).slice().reverse();return `
 <div class="hr-subform">
  <b><span data-mosh-language-label="Request an employment bonus"><span data-mosh-arabic-source>طلب مكافأة وظيفية</span></span></b>
  <div class="field-grid" style="margin-top:8px">
   <div class="field"><label><span data-mosh-language-label="Bonus type"><span data-mosh-arabic-source>نوع المكافأة</span></span></label><select id="hrRewardType"><option data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Financial bonus&quot;]}">مكافأة مالية</option><option data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Recognition bonus&quot;]}">مكافأة تقديرية</option><option data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Performance incentive&quot;]}">حافز أداء</option><option data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Other&quot;]}">أخرى</option></select></div>
   <div class="field"><label><span data-mosh-language-label="Value"><span data-mosh-arabic-source>القيمة</span></span></label><input id="hrRewardAmount" type="number" min="0" step="0.01"></div>
   <div class="field"><label><span data-mosh-language-label="Currency"><span data-mosh-arabic-source>العملة</span></span></label><select id="hrRewardCurrency"><option>USD</option><option>SYP</option><option>AED</option></select></div>
   <div class="field"><label><span data-mosh-language-label="Achievement or bonus reason *"><span data-mosh-arabic-source>الإنجاز / سبب المكافأة *</span></span></label><input id="hrRewardAchievement"></div>
  </div>
  <div style="margin-top:8px"><button type="button" class="btn" onclick="hrAddReward('${profile.id}')"><span data-mosh-language-label="Submit for review and approval"><span data-mosh-arabic-source>إرسال للمراجعة والاعتماد</span></span></button></div>
 </div>
 ${records.length?`<div class="hr-data-table-wrap"><table class="hr-data-table"><thead><tr><th><span data-mosh-language-label="Type"><span data-mosh-arabic-source>النوع</span></span></th><th><span data-mosh-language-label="Completion"><span data-mosh-arabic-source>الإنجاز</span></span></th><th><span data-mosh-language-label="Value"><span data-mosh-arabic-source>القيمة</span></span></th><th><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة</span></span></th><th><span data-mosh-language-label="Disbursement"><span data-mosh-arabic-source>الصرف</span></span></th></tr></thead><tbody>${records.map(r=>`<tr>
  <td>${esc(r.rewardType)}</td><td>${esc(r.achievement)}</td><td>${esc(r.amount||'—')} ${esc(r.currency||'')}</td>
  <td><span class="hr-record-status ${r.status}">${(window.MoshLanguage?window.MoshLanguage.uiHtml(((r.status==='approved')?(window.MoshLanguage.uiCaption('معتمدة',"Approved")):(((r.status==='pending')?(window.MoshLanguage.uiCaption('بانتظار الموافقة',"Pending approval")):(window.MoshLanguage.uiCaption('مرفوضة',"Rejected")))))):(r.status==='approved'?'معتمدة':r.status==='pending'?'بانتظار الموافقة':'مرفوضة'))}</span></td>
  <td>${r.paymentStatus==='paid'?'<span class="hr-record-status approved"><span data-mosh-language-label="Issued"><span data-mosh-arabic-source>مصروفة</span></span></span>':r.status==='approved'?`<button class="btn" onclick="hrMarkRewardPaid('${profile.id}','${r.id}')"><span data-mosh-language-label="Confirm Payment"><span data-mosh-arabic-source>تأكيد الصرف</span></span></button>`:'—'}</td>
 </tr>`).join('')}</tbody></table></div>`:'<div class="empty"><span data-mosh-language-label="There are no recorded bonuses."><span data-mosh-arabic-source>لا يوجد مكافآت مسجلة.</span></span></div>'}`;}
function hrTimelineItems(profile){if(!profile)return[];const items=[];if(profile.hireDate)items.push({date:profile.hireDate,title:'بدء العمل',text:`بدأ العمل في ${departmentDisplayName(profile.department||'')}`});(profile.statusHistory||[]).forEach(x=>items.push({date:String(x.time||'').slice(0,10),title:'تغيير الحالة الوظيفية',text:`${x.from||''} → ${x.to||''} · ${x.by||''}`}));(profile.leaveRecords||[]).forEach(x=>items.push({date:x.startDate,title:`إجازة ${x.type}`,text:`${x.startDate} → ${x.endDate} · ${hrLeaveStatusLabel(x.status)}`}));(profile.disciplinaryRecords||[]).forEach(x=>items.push({date:x.issueDate,title:hrDisciplinaryLabel(x.level),text:`${x.reason||''} · ${x.status||''}`}));(profile.rewardRecords||[]).forEach(x=>items.push({date:String(x.requestedAt||'').slice(0,10),title:'مكافأة وظيفية',text:`${x.achievement||''} · ${x.status||''}`}));(profile.documents||[]).forEach(x=>items.push({date:String(x.uploadedAt||'').slice(0,10),title:'رفع وثيقة',text:`${x.category||''} · ${x.title||x.name||''}`}));(profile.auditTrail||[]).forEach(x=>items.push({date:String(x.time||'').slice(0,10),title:'تعديل ملف الموظف',text:x.text||''}));return items.filter(x=>x.date).sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,80);}
function hrTimelinePaneHtml(profile){if(!profile)return '<div class="empty"><span data-mosh-language-label="Save the employee profile first."><span data-mosh-arabic-source>احفظ ملف الموظف أولاً.</span></span></div>';const items=hrTimelineItems(profile);return items.length?`<div class="hr-timeline">${items.map(x=>`<div class="hr-timeline-item"><b>${esc(x.title)}</b><span>${esc(x.date)} · ${esc(x.text||'')}</span></div>`).join('')}</div>`:'<div class="empty"><span data-mosh-language-label="There are no events in employment history yet."><span data-mosh-arabic-source>لا يوجد أحداث في السجل الوظيفي بعد.</span></span></div>';}
function hrOverviewPaneHtml(profile){if(!profile)return `<div class="hr-sensitive-note"><span data-mosh-language-label="Enter the basic details and save the employee record. Leave, attendance, performance, bonuses, warnings, and employment history then become available."><span data-mosh-arabic-source>أدخل البيانات الأساسية واحفظ الموظف أولاً. بعد الحفظ ستظهر الإجازات والحضور والأداء والمكافآت والإنذارات والسجل الوظيفي.</span></span></div>`;hrEnsureProfileSchema(profile);hrRefreshDisciplinary(profile);const annual=hrLeaveBalance(profile,'annual'),perf=hrPerformanceMetrics(profile);const attendance=hrMonthlyAttendance(profile);const managed=getManagedDepartmentsForStaff(profile);return `
 <div class="hr-mini-grid">
  <div class="hr-mini-stat"><div class="k"><span data-mosh-language-label="Original department"><span data-mosh-arabic-source>القسم الأساسي</span></span></div><div class="v" style="font-size:12px">${(window.MoshLanguage?.markup(staffProfileDepartmentDisplayName(profile.department))??esc(staffProfileDepartmentDisplayName(profile.department)))}</div></div>
  <div class="hr-mini-stat"><div class="k"><span data-mosh-language-label="Direct Manager"><span data-mosh-arabic-source>المدير المباشر</span></span></div><div class="v" style="font-size:12px">${esc(getStaffDirectManagerName(profile)||'غير محدد')}</div></div>
  <div class="hr-mini-stat"><div class="k"><span data-mosh-language-label="Available leave balance"><span data-mosh-arabic-source>رصيد إجازة متاح</span></span></div><div class="v">${annual.available}</div></div>
  <div class="hr-mini-stat"><div class="k"><span data-mosh-language-label="Current performance rate"><span data-mosh-arabic-source>معدل الأداء الحالي</span></span></div><div class="v">${perf.score}%</div></div>
  <div class="hr-mini-stat"><div class="k"><span data-mosh-language-label="Actual hours this month"><span data-mosh-arabic-source>ساعات الشهر الفعلية</span></span></div><div class="v">${hrFormatHours(attendance.hours)}</div></div>
  <div class="hr-mini-stat"><div class="k"><span data-mosh-language-label="Active warnings"><span data-mosh-arabic-source>إنذارات نشطة</span></span></div><div class="v">${hrActiveWarnings(profile).length}</div></div>
  <div class="hr-mini-stat"><div class="k"><span data-mosh-language-label="Approved bonuses"><span data-mosh-arabic-source>مكافآت معتمدة</span></span></div><div class="v">${(profile.rewardRecords||[]).filter(r=>r.status==='approved').length}</div></div>
  <div class="hr-mini-stat"><div class="k"><span data-mosh-language-label="Manages departments"><span data-mosh-arabic-source>يدير أقساماً</span></span></div><div class="v">${managed.length}</div></div>
 </div>
 <div class="hr-sensitive-note" style="margin-top:10px"><span data-mosh-language-label="Health information, identification, and official documents are sensitive HR records. Limit access through HR permissions when linking user accounts."><span data-mosh-arabic-source>البيانات الصحية، الهوية والمستندات الرسمية مصنفة كبيانات HR حساسة ويجب تقييدها بصلاحيات الموارد البشرية عند ربط حسابات المستخدمين الفعلية.</span></span></div>`;}
function hrRelativeEmployeeOptions(profile){
 const selected=String(profile.relativeEmployeeId||'');
 const employees=(state.staffProfiles||[]).filter(employee=>employee.id&&employee.name&&!employee.archivedAt&&!employee.deletedAt&&String(employee.id)!==String(profile.id||''));
 employees.sort((first,second)=>first.name.localeCompare(second.name,'ar'));
 const options=employees.map(employee=>{
  const label=[employee.name,departmentDisplayName(employee.department||''),employee.employeeNo].filter(Boolean).join(' · ');
  return `<option value="${esc(employee.id)}" ${selected===String(employee.id)?'selected':''}>${esc(label)}</option>`;
 });
 if(selected&&!employees.some(employee=>String(employee.id)===selected))options.unshift(`<option value="${esc(selected)}" selected data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Linked employee unavailable&quot;]}">الموظف المرتبط غير متاح</option>`);
 return `<option value="">${employees.length?'اختر الموظف':'لا يوجد موظفون للاختيار'}</option>${options.join('')}`;
}
function hrEmployeeFormHtml(editing,newIdentity,editingStatus){const caption=text=>window.MoshLanguage?.markup(text)??esc(text);const optionLabel=text=>window.MoshLanguage?.translatedAttributes("label",text,null)??"";if(editing)hrEnsureProfileSchema(editing);const p=editing||{};const identity=editing?.employeeNo||editing?.id||newIdentity.employeeNo;const name=editing?.name||'موظف جديد';const statusLabel=editing?staffStatusLabel(editing):'جديد';const statusClass=editingStatus||'active';const tabs=[['overview','نظرة عامة'],['personal','البيانات الشخصية'],['employment','البيانات الوظيفية'],['documents','الوثائق'],['leave','الإجازات'],['attendance','الحضور'],['performance','المهام والأداء'],['rewards','المكافآت'],['disciplinary','الإنذارات والعقوبات'],['timeline','السجل الوظيفي']
];return `<div class="hr-profile-shell">
  <div class="hr-profile-hero">
   <div class="hr-profile-avatar">${hrProfileInitial(editing)}</div>
   <div class="hr-profile-hero-main">
    <h3>${editing?.name?esc(name):caption("موظف جديد")}</h3>
    <div class="meta">${esc(identity)} · ${editing?.jobTitle?esc(editing.jobTitle):caption("بدون مسمى وظيفي")} · ${staffProfileDepartments().includes(staffProfileDepartmentKey(editing?.department))?caption(staffProfileDepartmentDisplayName(editing.department)):esc(staffProfileDepartmentDisplayName(editing?.department))}</div>
   </div>
   <span class="hr-status ${statusClass}">${caption(statusLabel)}</span>
   <button type="button" class="btn" onclick="closeStaffEmployeeForm()"><span data-mosh-language-label="Close"><span data-mosh-arabic-source>إغلاق</span></span></button>
  </div>
  <div class="hr-profile-tabs">${tabs.map(([key,label],i)=>`<button type="button" class="hr-profile-tab ${i===0?'active':''}" data-tab="${key}" onclick="switchHrEmployeeTab('${key}')">${caption(label)}</button>`).join('')}</div>

  <div class="hr-profile-pane active" data-pane="overview">${hrOverviewPaneHtml(editing)}</div>

  <div class="hr-profile-pane" data-pane="personal">
   <div class="hr-sensitive-note"><span data-mosh-language-label="National IDs, health details, and official documents are sensitive. HR permissions can restrict access when account management is enabled."><span data-mosh-arabic-source>الرقم الوطني، الحالة الصحية والوثائق الرسمية بيانات حساسة. الواجهة جاهزة لتقييدها بصلاحيات HR عند تفعيل نظام الحسابات الكامل.</span></span></div>
   <div class="hr-profile-section">
    <div class="hr-profile-section-title"><span data-mosh-language-label="Identity and personal details"><span data-mosh-arabic-source>الهوية والبيانات الشخصية</span></span></div>
    <div class="field-grid">
     <div class="field"><label for="staffEmployeeNo"><span data-mosh-language-label="Employee No."><span data-mosh-arabic-source>رقم الموظف</span></span></label><input id="staffEmployeeNo" value="${esc(identity)}" maxlength="100" ${editing?'readonly':`inputmode="numeric" data-suggested-employee-no="${esc(newIdentity.employeeNo)}"`}>${staffEmployeeNumberControl(editing)}</div>
     <div class="field"><label><span data-mosh-language-label="Employee full name *"><span data-mosh-arabic-source>اسم الموظف الكامل *</span></span></label><input id="staffName" value="${esc(p.name||'')}" autocomplete="off"></div>
     <div class="field"><label><span data-mosh-language-label="Father’s name"><span data-mosh-arabic-source>اسم الأب</span></span></label><input id="staffFatherName" value="${esc(p.fatherName||'')}"></div>
     <div class="field"><label><span data-mosh-language-label="Mother’s name"><span data-mosh-arabic-source>اسم الأم</span></span></label><input id="staffMotherName" value="${esc(p.motherName||'')}"></div>
     <div class="field"><label><span data-mosh-language-label="National ID number"><span data-mosh-arabic-source>الرقم الوطني / رقم الهوية</span></span></label><input id="staffNationalId" value="${esc(p.nationalId||'')}"></div>
     <div class="field"><label><span data-mosh-language-label="Nationality"><span data-mosh-arabic-source>الجنسية</span></span></label><select id="staffNationality">${HR_NATIONALITIES.map(v=>`<option value="${v}"${optionLabel(v)} ${hrSelected(p.nationality||'سوري',v)}>${v}</option>`).join('')}</select></div>
     <div class="field"><label><span data-mosh-language-label="Date of birth"><span data-mosh-arabic-source>تاريخ الميلاد</span></span></label><input id="staffBirthDate" type="date" value="${esc(p.birthDate||'')}"></div>
     <div class="field"><label><span data-mosh-language-label="Place of birth"><span data-mosh-arabic-source>مكان الميلاد</span></span></label><input id="staffBirthPlace" value="${esc(p.birthPlace||'')}"></div>
     <div class="field"><label><span data-mosh-language-label="Gender"><span data-mosh-arabic-source>الجنس</span></span></label><select id="staffGender"><option value="" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Not Set&quot;]}">غير محدد</option><option${optionLabel("ذكر")} ${hrSelected(p.gender,'ذكر')} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Male&quot;]}">ذكر</option><option${optionLabel("أنثى")} ${hrSelected(p.gender,'أنثى')} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Female&quot;]}">أنثى</option></select></div>
     <div class="field"><label><span data-mosh-language-label="Marital status"><span data-mosh-arabic-source>الحالة الاجتماعية</span></span></label><select id="staffMaritalStatus"><option value="" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Not Set&quot;]}">غير محدد</option>${['أعزب','متزوج','مطلق','أرمل'].map(v=>`<option value="${v}"${optionLabel(v)} ${hrSelected(p.maritalStatus,v)}>${v}</option>`).join('')}</select></div>
     <div class="field"><label><span data-mosh-language-label="Distinguishing features"><span data-mosh-arabic-source>العلامات المميزة</span></span></label><input id="staffIdentifyingMarks" value="${esc(p.identifyingMarks||'')}" placeholder="شامة بارزة، وشم..." data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;شامة بارزة، وشم...&quot;,&quot;Prominent mole, tattoo…&quot;]}"></div>
     <div class="field"><label><span data-mosh-language-label="Personal email"><span data-mosh-arabic-source>الإيميل الشخصي</span></span></label><input id="staffPersonalEmail" type="email" value="${esc(p.personalEmail||'')}"></div>
     <div class="field"><label><span data-mosh-language-label="Does a health condition affect this employee’s work?"><span data-mosh-arabic-source>هل يوجد وضع صحي يؤثر على العمل؟</span></span></label><select id="staffHasHealthCondition" onchange="hrToggleConditionalFields()"><option value="no"${optionLabel("لا")} ${!p.hasHealthCondition?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;No&quot;]}">لا</option><option value="yes"${optionLabel("نعم")} ${p.hasHealthCondition?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Yes&quot;]}">نعم</option></select></div>
    </div>
    <div id="staffHealthDetailsWrap" class="field-grid" style="display:${p.hasHealthCondition?'grid':'none'};margin-top:8px">
     <div class="field" style="grid-column:1/-1"><label><span data-mosh-language-label="Work-related health condition or accommodation"><span data-mosh-arabic-source>الحالة الصحية / الاحتياج المرتبط بالعمل</span></span></label><textarea id="staffHealthDetails" rows="3">${esc(p.healthDetails||'')}</textarea></div>
    </div>
   </div>
   <div class="hr-profile-section">
    <div class="hr-profile-section-title"><span data-mosh-language-label="Contact, address, and emergency details"><span data-mosh-arabic-source>التواصل والسكن والطوارئ</span></span></div>
    <div class="field-grid">
     <div class="field"><label><span data-mosh-language-label="Primary mobile number"><span data-mosh-arabic-source>رقم الموبايل الأساسي</span></span></label><input id="staffPhone" value="${esc(p.phone||'')}"></div>
     <div class="field"><label><span data-mosh-language-label="Backup or emergency phone"><span data-mosh-arabic-source>رقم هاتف احتياطي / طوارئ</span></span></label><input id="staffEmergencyPhone" value="${esc(p.emergencyPhone||'')}"></div>
     <div class="field"><label><span data-mosh-language-label="Emergency contact name"><span data-mosh-arabic-source>اسم شخص للطوارئ</span></span></label><input id="staffEmergencyContactName" value="${esc(p.emergencyContactName||'')}"></div>
     <div class="field"><label for="staffEmergencyRelation"><span data-mosh-language-label="Relationship to emergency contact"><span data-mosh-arabic-source>صلة القرابة بجهة الطوارئ</span></span></label><input id="staffEmergencyRelation" value="${esc(p.emergencyRelation||'')}"></div>
     <div style="grid-column:1/-1">
      <div class="field"><label for="staffHasRelatives"><span data-mosh-language-label="Relatives in the workplace"><span data-mosh-arabic-source>وجود أقارب في العمل</span></span></label><select id="staffHasRelatives" onchange="hrToggleConditionalFields()"><option value="no"${optionLabel("لا")} ${!p.hasRelatives?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;No&quot;]}">لا</option><option value="yes"${optionLabel("نعم")} ${p.hasRelatives?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Yes&quot;]}">نعم</option></select></div>
      <div id="staffRelativesDetailsWrap" class="field-grid" style="display:${p.hasRelatives?'grid':'none'};margin-top:8px">
       <div class="field"><label for="staffRelativeEmployeeId"><span data-mosh-language-label="Related employee"><span data-mosh-arabic-source>الموظف القريب</span></span></label><select id="staffRelativeEmployeeId" name="relativeEmployeeId">${hrRelativeEmployeeOptions(p)}</select></div>
       <div class="field"><label for="staffRelativeRelationship"><span data-mosh-language-label="Relationship"><span data-mosh-arabic-source>صلة القرابة</span></span></label><input id="staffRelativeRelationship" name="relativeRelationship" maxlength="120" placeholder="مثلاً أخ أو أخت" value="${esc(p.relativeRelationship||'')}" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;مثلاً أخ أو أخت&quot;,&quot;For example, brother or sister&quot;]}"></div>
       ${p.relativesDetails&&!p.relativeEmployeeId?`<div class="hr-sensitive-note" style="grid-column:1/-1"><b><span data-mosh-language-label="Previous relationship details"><span data-mosh-arabic-source>بيان القرابة السابق</span></span></b><div>${esc(p.relativesDetails)}</div></div>`:''}
      </div>
     </div>
     <div class="field"><label><span data-mosh-language-label="City or governorate"><span data-mosh-arabic-source>المدينة / المحافظة</span></span></label><input id="staffCity" value="${esc(p.city||'')}"></div>
     <div class="field"><label><span data-mosh-language-label="Country of residence"><span data-mosh-arabic-source>بلد الإقامة</span></span></label><input id="staffCountry" value="${esc(p.country||'سوريا')}"></div>
     <div class="field" style="grid-column:1/-1"><label><span data-mosh-language-label="Detailed home address"><span data-mosh-arabic-source>عنوان السكن التفصيلي</span></span></label><input id="staffAddress" value="${esc(p.address||'')}"></div>
    </div>
   </div>
  </div>

  <div class="hr-profile-pane" data-pane="employment">
   <div class="hr-profile-section">
    <div class="hr-profile-section-title"><span data-mosh-language-label="Employment and contracting"><span data-mosh-arabic-source>التوظيف والتعاقد</span></span></div>
    <div class="field-grid">
     <div class="field"><label><span data-mosh-language-label="Company"><span data-mosh-arabic-source>الشركة</span></span></label><input id="staffCompany" value="${esc(p.company||'Mosh Group')}"></div>
     <div class="field"><label><span data-mosh-language-label="Branch or workplace"><span data-mosh-arabic-source>الفرع / موقع العمل</span></span></label><input id="staffBranch" value="${esc(p.branch||'دمشق')}"></div>
     <div class="field"><label><span data-mosh-language-label="Primary department *"><span data-mosh-arabic-source>القسم الأساسي *</span></span></label><select id="staffDepartment" onchange="refreshStaffManagerPreview()">${staffProfileDepartmentOptions(p.department)}</select></div>
     <div class="field"><label><span data-mosh-language-label="Job Title"><span data-mosh-arabic-source>المسمى الوظيفي</span></span></label><input id="staffJobTitle" value="${esc(p.jobTitle||'')}"></div>
     <div class="field"><label><span data-mosh-language-label="Current employment type"><span data-mosh-arabic-source>نوع التوظيف الحالي</span></span></label><select id="staffEmploymentType">${['دوام كامل','دوام جزئي','متعاون'].map(v=>`<option value="${v}"${optionLabel(v)} ${(p.employmentType||'دوام كامل')===v?'selected':''}>${v}</option>`).join('')}</select></div>
     <div class="field"><label><span data-mosh-language-label="Work Arrangement"><span data-mosh-arabic-source>طبيعة العمل</span></span></label><select id="staffWorkMode">${HR_WORK_MODES.map(v=>`<option value="${v}"${optionLabel(v)} ${hrSelected(p.workMode||'مكتبي',v)}>${v}</option>`).join('')}</select></div>
     <div class="field"><label><span data-mosh-language-label="Contract Type"><span data-mosh-arabic-source>نوع العقد</span></span></label><select id="staffContractType">${HR_CONTRACT_TYPES.map(v=>`<option value="${v}"${optionLabel(v)} ${hrSelected(p.contractType||'دائم',v)}>${v}</option>`).join('')}</select></div>
     <div class="field"><label><span data-mosh-language-label="Work start date"><span data-mosh-arabic-source>تاريخ بدء العمل</span></span></label><input id="staffHireDate" type="date" value="${esc(p.hireDate||'')}"></div>
     <div class="field"><label><span data-mosh-language-label="Probation length (months)"><span data-mosh-arabic-source>مدة التجربة (شهر)</span></span></label><input id="staffProbationMonths" type="number" min="0" value="${esc(p.probationMonths??3)}"></div>
     <div class="field"><label><span data-mosh-language-label="End of probation"><span data-mosh-arabic-source>نهاية التجربة</span></span></label><input id="staffProbationEndDate" type="date" value="${esc(p.probationEndDate||'')}"></div>
     <div class="field"><label><span data-mosh-language-label="Contract expiration date"><span data-mosh-arabic-source>تاريخ انتهاء العقد</span></span></label><input id="staffContractEndDate" type="date" value="${esc(p.contractEndDate||'')}"></div>
     <div class="field"><label><span data-mosh-language-label="Employee status *"><span data-mosh-arabic-source>حالة الموظف *</span></span></label><select id="staffEmploymentStatus" onchange="toggleStaffStatusFields()"><option value="active"${optionLabel("نشط")} ${editingStatus==='active'?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Active&quot;]}">نشط</option><option value="inactive"${optionLabel("غير نشط")} ${editingStatus==='inactive'?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Inactive&quot;]}">غير نشط</option><option value="resigned"${optionLabel("مستقيل / منتهي الخدمة")} ${editingStatus==='resigned'?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Resigned / Employment Ended&quot;]}">مستقيل / منتهي الخدمة</option></select></div>
     <div class="field"><label><span data-mosh-language-label="Organization structure"><span data-mosh-arabic-source>الهيكل الإداري</span></span></label><div id="staffManagerPreview" class="hr-manager-preview"></div></div>
    </div>
   </div>

   <div id="staffResignationFields" class="hr-profile-section" style="display:${editingStatus==='resigned'?'block':'none'}">
    <div class="hr-profile-section-title"><span data-mosh-language-label="Employment termination or company departure"><span data-mosh-arabic-source>إنهاء الخدمة / الخروج من الشركة</span></span></div>
    <div class="field-grid">
     <div class="field"><label><span data-mosh-language-label="Employment end date or last day *"><span data-mosh-arabic-source>تاريخ انتهاء العمل / آخر يوم *</span></span></label><input id="staffResignationDate" type="date" value="${esc(p.resignationDate||p.lastWorkDay||'')}"></div>
     <div class="field"><label><span data-mosh-language-label="Termination reason *"><span data-mosh-arabic-source>سبب انتهاء الخدمة *</span></span></label><select id="staffServiceEndReasonType">${HR_END_REASONS.map(v=>`<option value="${v}" ${hrSelected(p.serviceEndReasonType||'',v)}>${v||'اختر السبب'}</option>`).join('')}</select></div>
     <div class="field"><label><span data-mosh-language-label="Reason details"><span data-mosh-arabic-source>تفاصيل السبب</span></span></label><input id="staffResignationReason" value="${esc(p.resignationReason||'')}"></div>
     <div class="field"><label><span data-mosh-language-label="Last working day"><span data-mosh-arabic-source>آخر يوم عمل</span></span></label><input id="staffLastWorkDay" type="date" value="${esc(p.lastWorkDay||p.resignationDate||'')}"></div>
    </div>
    <div class="hr-offboarding-grid" style="margin-top:8px">
     <label class="hr-check"><input id="offAssetsReturned" type="checkbox" ${hrCheckedAttr(p.offboarding?.assetsReturned)}> <span data-mosh-language-label="Return devices and equipment"><span data-mosh-arabic-source>إعادة الأجهزة والعهدة</span></span></label>
     <label class="hr-check"><input id="offAccountsClosed" type="checkbox" ${hrCheckedAttr(p.offboarding?.accountsClosed)}> <span data-mosh-language-label="Close accounts and permissions"><span data-mosh-arabic-source>إغلاق الحسابات والصلاحيات</span></span></label>
     <label class="hr-check"><input id="offFilesHandedOver" type="checkbox" ${hrCheckedAttr(p.offboarding?.filesHandedOver)}> <span data-mosh-language-label="Hand over files and responsibilities"><span data-mosh-arabic-source>تسليم الملفات والمسؤوليات</span></span></label>
     <label class="hr-check"><input id="offLeaveSettled" type="checkbox" ${hrCheckedAttr(p.offboarding?.leaveSettled)}> <span data-mosh-language-label="Settle leave and outstanding amounts"><span data-mosh-arabic-source>تسوية الإجازات والمستحقات</span></span></label>
     <label class="hr-check"><input id="offExitInterview" type="checkbox" ${hrCheckedAttr(p.offboarding?.exitInterview)}> <span data-mosh-language-label="Exit interview"><span data-mosh-arabic-source>مقابلة خروج</span></span></label>
     <label class="hr-check"><input id="offHrApproved" type="checkbox" ${hrCheckedAttr(p.offboarding?.hrApproved)}> <span data-mosh-language-label="HR approval"><span data-mosh-arabic-source>اعتماد HR</span></span></label>
     <label class="hr-check"><input id="offExecutiveApproved" type="checkbox" ${hrCheckedAttr(p.offboarding?.executiveApproved)}> <span data-mosh-language-label="Senior administration approval"><span data-mosh-arabic-source>اعتماد الإدارة العليا</span></span></label>
    </div>
   </div>

   <div class="hr-profile-section">
    <div class="hr-profile-section-title"><span data-mosh-language-label="Internal accounts and equipment"><span data-mosh-arabic-source>الحسابات والعهدة الداخلية</span></span></div>
    <div class="field-grid">
     <div class="field"><label><span data-mosh-language-label="Company email"><span data-mosh-arabic-source>إيميل الشركة</span></span></label><input id="staffEmail" type="email" value="${esc(p.email||p.corporateEmail||'')}"></div>
     <div class="field"><label><span data-mosh-language-label="Extension"><span data-mosh-arabic-source>التحويلة</span></span></label><input id="staffExtension" value="${esc(p.extension||'')}"></div>
     <div class="field"><label><span data-mosh-language-label="System username"><span data-mosh-arabic-source>اسم المستخدم بالنظام</span></span></label><input id="staffSystemUsername" value="${esc(p.systemUsername||'')}"></div>
     <div class="field"><label><span data-mosh-language-label="Issued devices or equipment"><span data-mosh-arabic-source>الأجهزة / العهدة المسلمة</span></span></label><input id="staffIssuedAssets" value="${esc(p.issuedAssets||'')}" placeholder="Laptop, Mobile, SIM, Access Card..."></div>
    </div>
   </div>

   <div class="hr-profile-section">
    <div class="hr-profile-section-title"><span data-mosh-language-label="Qualifications and driving license"><span data-mosh-arabic-source>المؤهل ورخصة القيادة</span></span></div>
    <div class="field-grid">
     <div class="field"><label><span data-mosh-language-label="Qualification or degree"><span data-mosh-arabic-source>الشهادة العلمية / الدرجة</span></span></label><input id="staffEducationDegree" value="${esc(p.educationDegree||'')}"></div>
     <div class="field"><label><span data-mosh-language-label="University or institute"><span data-mosh-arabic-source>الجامعة / المعهد</span></span></label><input id="staffEducationUniversity" value="${esc(p.educationUniversity||'')}"></div>
     <div class="field"><label><span data-mosh-language-label="Specialty"><span data-mosh-arabic-source>الاختصاص</span></span></label><input id="staffEducationSpecialization" value="${esc(p.educationSpecialization||'')}"></div>
     <div class="field"><label><span data-mosh-language-label="Graduation year"><span data-mosh-arabic-source>سنة التخرج</span></span></label><input id="staffGraduationYear" value="${esc(p.graduationYear||'')}"></div>
     <div class="field"><label><span data-mosh-language-label="Driving license type"><span data-mosh-arabic-source>نوع شهادة القيادة</span></span></label><select id="staffDrivingLicenseType"><option value="" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;None or unspecified&quot;]}">لا يوجد / غير محدد</option>${['خصوصي','عمومي','دراجة نارية','شاحنات / ثقيل','دولي','أخرى'].map(v=>`<option value="${v}" ${hrSelected(p.drivingLicenseType,v)}>${v}</option>`).join('')}</select></div>
     <div class="field"><label><span data-mosh-language-label="Driving license number"><span data-mosh-arabic-source>رقم شهادة القيادة</span></span></label><input id="staffDrivingLicenseNumber" value="${esc(p.drivingLicenseNumber||'')}"></div>
     <div class="field"><label><span data-mosh-language-label="Driving license expiry"><span data-mosh-arabic-source>انتهاء شهادة القيادة</span></span></label><input id="staffDrivingLicenseExpiry" type="date" value="${esc(p.drivingLicenseExpiry||'')}"></div>
    </div>
   </div>

      <div class="hr-profile-section">
    <div class="hr-profile-section-title"><span data-mosh-language-label="Biometric attendance — ZKTeco"><span data-mosh-arabic-source>الحضور بالبصمة — ZKTeco</span></span></div>

    <div class="field-grid">
     <div class="field">
      <label><span data-mosh-language-label="Biometric terminal enrollment number"><span data-mosh-arabic-source>رقم التسجيل في جهاز البصمة</span></span></label>
      <input
       id="staffZktecoEnrollmentNumber"
       value="${esc(editing?(p.zktecoEnrollmentNumber||''):newIdentity.employeeNo)}"
       ${!editing||p.zktecoSameAsEmployeeNo?'readonly data-employee-enrollment':''}
       inputmode="numeric"
       autocomplete="off"
       placeholder="مثال: 82" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;مثال: 82&quot;,&quot;Example: 82&quot;]}">
     </div>

     <div class="field">
      <label><span data-mosh-language-label="Exempt from biometric attendance"><span data-mosh-arabic-source>استثناء من البصمة</span></span></label>
      <select id="staffZktecoExempt">
       <option value="0" ${p.zktecoExempt?'':'selected'} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;No&quot;]}">لا</option>
       <option value="1" ${p.zktecoExempt?'selected':''} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Yes&quot;]}">نعم</option>
      </select>
     </div>
    </div>

    <div class="muted" style="margin-top:8px">
     <span data-mosh-language-label="The enrollment number links the employee to the attendance terminal. MOSH does not store fingerprint images or templates."><span data-mosh-arabic-source>يُستخدم رقم التسجيل لربط الموظف بجهاز الحضور.
     لا تحفظ MOSH صور أو قوالب البصمة.</span></span>
    </div>
   </div>

   <div class="field"><label><span data-mosh-language-label="HR notes"><span data-mosh-arabic-source>ملاحظات الموارد البشرية</span></span></label><textarea id="staffNotes" rows="3">${esc(p.notes||'')}</textarea></div>
  </div>

  <div class="hr-profile-pane" data-pane="documents">${staffDocumentsHtml(editing)}</div>
  <div class="hr-profile-pane" data-pane="leave">${hrLeavePaneHtml(editing)}</div>
  <div class="hr-profile-pane" data-pane="attendance">${hrAttendancePaneHtml(editing)}</div>
  <div class="hr-profile-pane" data-pane="performance">${hrPerformancePaneHtml(editing)}</div>
  <div class="hr-profile-pane" data-pane="rewards">${hrRewardsPaneHtml(editing)}</div>
  <div class="hr-profile-pane" data-pane="disciplinary">${hrDisciplinaryPaneHtml(editing)}</div>
  <div class="hr-profile-pane" data-pane="timeline">${hrTimelinePaneHtml(editing)}</div>

  <div class="hr-form-savebar">
   <button type="button" class="btn primary" onclick="saveStaffProfile('${editing?.id||''}')">${(window.MoshLanguage?window.MoshLanguage.uiHtml(((editing)?(window.MoshLanguage.uiCaption('حفظ ملف الموظف',"Save employee record")):(window.MoshLanguage.uiCaption('إضافة الموظف',"Add employee")))):(editing?'حفظ ملف الموظف':'إضافة الموظف'))}</button>
   <button type="button" class="btn" onclick="closeStaffEmployeeForm()"><span data-mosh-language-label="Cancel"><span data-mosh-arabic-source>إلغاء</span></span></button>
  </div>
 </div>`;}
const _hrV170OriginalRenderStaffWorkflowConfig=renderStaffWorkflowConfig;renderStaffWorkflowConfig=function(){const box=document.getElementById('staffWorkflowConfig');if(!box)return;_hrV170OriginalRenderStaffWorkflowConfig();const all=(state.staffProfiles||[]).slice();const head=box.querySelector('.hr-staff-head');if(head && !box.querySelector('.hr-v170-overview')){head.insertAdjacentHTML('afterend',hrOverviewSummaryHtml(all));}
if(hrStaffFormOpen){const oldForm=box.querySelector('.hr-employee-form');if(oldForm){const editing=getStaffProfileById(hrStaffEditingId);const newIdentity=nextStaffIdentity();const editingStatus=editing?staffEmploymentStatus(editing):'active';const wrap=document.createElement('div');wrap.innerHTML=hrEmployeeFormHtml(editing,newIdentity,editingStatus);oldForm.replaceWith(wrap.firstElementChild);setTimeout(()=>{refreshStaffManagerPreview();hrToggleConditionalFields()},0);}
}
};function hrProfileSnapshot(p){if(!p)return{};const keys=['name','fatherName','motherName','nationalId','nationality','birthDate','personalEmail','phone','emergencyPhone','address','department','jobTitle','employmentType','workMode','contractType','hireDate','contractEndDate','employmentStatus','resignationDate','serviceEndReasonType','email'];const o={};keys.forEach(k=>o[k]=p[k]);return o;}
function hrAuditChanges(profile,before){const after=hrProfileSnapshot(profile),changes=[];const labels={name:'الاسم',fatherName:'اسم الأب',motherName:'اسم الأم',nationalId:'الرقم الوطني',nationality:'الجنسية',birthDate:'تاريخ الميلاد',personalEmail:'الإيميل الشخصي',phone:'الموبايل',emergencyPhone:'هاتف الطوارئ',address:'العنوان',department:'القسم',jobTitle:'المسمى',employmentType:'نوع التوظيف',workMode:'طبيعة العمل',contractType:'نوع العقد',hireDate:'بدء العمل',contractEndDate:'انتهاء العقد',employmentStatus:'الحالة',resignationDate:'انتهاء الخدمة',serviceEndReasonType:'سبب انتهاء الخدمة',email:'إيميل الشركة'};Object.keys(after).forEach(k=>{if(String(before?.[k]??'')!==String(after[k]??''))changes.push(labels[k]||k)});if(changes.length)profile.auditTrail.push({time:activityTimestamp(),by:currentUserDisplayName(),text:`تم تعديل: ${changes.join('، ')}.`});}
const _hrV170OriginalSaveStaffProfile=saveStaffProfile;saveStaffProfile=function(editId=''){
 const original=getStaffProfileById(editId);
 const before=hrProfileSnapshot(original);
 const hasRelatives=hrValue('staffHasRelatives')==='yes';
 const relativeEmployeeId=hasRelatives?hrValue('staffRelativeEmployeeId'):'';
 const relativeRelationship=hasRelatives?hrValue('staffRelativeRelationship'):'';
 const sameRelative=original?.hasRelatives&&String(original.relativeEmployeeId||'')===relativeEmployeeId&&String(original.relativeRelationship||'')===relativeRelationship;
 if(hasRelatives&&!sameRelative&&(!relativeEmployeeId||!relativeRelationship)){
  const fields=[];
  if(!relativeEmployeeId)fields.push([document.getElementById('staffRelativeEmployeeId'),'اختر الموظف القريب.']);
  if(!relativeRelationship)fields.push([document.getElementById('staffRelativeRelationship'),'أدخل صلة القرابة.']);
  if(window.MoshValidation09)window.MoshValidation09.report(fields);
  else{switchHrEmployeeTab('personal');alert(fields[0][1]);fields[0][0]?.focus();}
  return false;
 }
 const extra={fatherName:hrValue('staffFatherName'),motherName:hrValue('staffMotherName'),nationalId:hrValue('staffNationalId'),nationality:hrValue('staffNationality')||'سوري',birthDate:hrValue('staffBirthDate'),birthPlace:hrValue('staffBirthPlace'),gender:hrValue('staffGender'),maritalStatus:hrValue('staffMaritalStatus'),identifyingMarks:hrValue('staffIdentifyingMarks'),personalEmail:hrValue('staffPersonalEmail'),hasHealthCondition:hrValue('staffHasHealthCondition')==='yes',healthDetails:hrValue('staffHealthDetails'),emergencyPhone:hrValue('staffEmergencyPhone'),emergencyContactName:hrValue('staffEmergencyContactName'),emergencyRelation:hrValue('staffEmergencyRelation'),address:hrValue('staffAddress'),city:hrValue('staffCity'),country:hrValue('staffCountry')||'سوريا',company:hrValue('staffCompany')||'Mosh Group',branch:hrValue('staffBranch')||'دمشق',workMode:hrValue('staffWorkMode')||'مكتبي',contractType:hrValue('staffContractType')||'دائم',probationMonths:Number(hrValue('staffProbationMonths')||0),probationEndDate:hrValue('staffProbationEndDate'),contractEndDate:hrValue('staffContractEndDate'),serviceEndReasonType:hrValue('staffServiceEndReasonType'),lastWorkDay:hrValue('staffLastWorkDay'),hasRelatives,relativeEmployeeId,relativeRelationship,corporateEmail:hrValue('staffEmail'),extension:hrValue('staffExtension'),systemUsername:hrValue('staffSystemUsername'),issuedAssets:hrValue('staffIssuedAssets'),educationDegree:hrValue('staffEducationDegree'),educationUniversity:hrValue('staffEducationUniversity'),educationSpecialization:hrValue('staffEducationSpecialization'),graduationYear:hrValue('staffGraduationYear'),drivingLicenseType:hrValue('staffDrivingLicenseType'),drivingLicenseNumber:hrValue('staffDrivingLicenseNumber'),drivingLicenseExpiry:hrValue('staffDrivingLicenseExpiry'),offboarding:{assetsReturned:hrChecked('offAssetsReturned'),accountsClosed:hrChecked('offAccountsClosed'),filesHandedOver:hrChecked('offFilesHandedOver'),leaveSettled:hrChecked('offLeaveSettled'),exitInterview:hrChecked('offExitInterview'),hrApproved:hrChecked('offHrApproved'),executiveApproved:hrChecked('offExecutiveApproved')
}
};if(extra.personalEmail&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(extra.personalEmail)){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('الإيميل الشخصي غير صحيح.'))??(window.MoshLanguage.uiCaption('الإيميل الشخصي غير صحيح.',"Personal e-mail's not right.")))):(window.MoshLanguage?.english('الإيميل الشخصي غير صحيح.') ?? 'الإيميل الشخصي غير صحيح.'))));document.getElementById('staffPersonalEmail')?.focus();return;}
const status=hrValue('staffEmploymentStatus');if(status==='resigned'&&!extra.serviceEndReasonType&&!hrValue('staffResignationReason')){alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('اختر سبب انتهاء الخدمة أو اكتب تفاصيل السبب.'))??(window.MoshLanguage.uiCaption('اختر سبب انتهاء الخدمة أو اكتب تفاصيل السبب.',"Choose the reason for separation or write the details of the reason.")))):(window.MoshLanguage?.english('اختر سبب انتهاء الخدمة أو اكتب تفاصيل السبب.') ?? 'اختر سبب انتهاء الخدمة أو اكتب تفاصيل السبب.'))));switchHrEmployeeTab('employment');return;}
if(_hrV170OriginalSaveStaffProfile(editId)!==true)return false;const saved=getStaffProfileById(hrStaffEditingId);if(!saved)return;hrEnsureProfileSchema(saved);Object.assign(saved,extra);if(extra.corporateEmail)saved.email=extra.corporateEmail;if(!saved.probationEndDate && saved.hireDate && Number(saved.probationMonths)>0){const d=hrParseDate(saved.hireDate);if(d){d.setMonth(d.getMonth()+Number(saved.probationMonths));saved.probationEndDate=hrIsoDate(d)}
}
hrAuditChanges(saved,before);save();renderStaffWorkflowConfig();};const _hrV170OpenStaffEmployeeForm=openStaffEmployeeForm;openStaffEmployeeForm=function(id=''){_hrV170OpenStaffEmployeeForm(id);setTimeout(()=>switchHrEmployeeTab('overview'),0);};function hrRequestTermination(profileId){const p=getStaffProfileById(profileId);if(!p)return;const lastWorkDay=prompt(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('آخر يوم عمل (YYYY-MM-DD):'))??(window.MoshLanguage.uiCaption('آخر يوم عمل (YYYY-MM-DD):',"Last working day (YYYYYYY-MM-DD):")))):(window.MoshLanguage?.english('آخر يوم عمل (YYYY-MM-DD):') ?? 'آخر يوم عمل (YYYY-MM-DD):'))),p.lastWorkDay||p.resignationDate||hrTodayIso());if(!lastWorkDay)return;const reason=prompt(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('سبب إنهاء الخدمة:'))??(window.MoshLanguage.uiCaption('سبب إنهاء الخدمة:',"Reason for termination:")))):(window.MoshLanguage?.english('سبب إنهاء الخدمة:') ?? 'سبب إنهاء الخدمة:'))),'إنهاء عقد من الشركة');if(!reason)return;pushAppUndo();hrCreateApproval('termination',p,'TERM/'+Date.now(),`طلب إنهاء خدمة — ${reason}`,{lastWorkDay,reason});p.auditTrail.push({time:activityTimestamp(),by:currentUserDisplayName(),text:'تم إنشاء طلب إنهاء خدمة عبر سلم الموافقات.'});save();renderStaffWorkflowConfig();}
const _hrV170SwitchHrEmployeeTab=switchHrEmployeeTab;switchHrEmployeeTab=function(tab){_hrV170SwitchHrEmployeeTab(tab);if(tab==='employment'&&hrStaffEditingId){const pane=document.querySelector('.hr-profile-pane[data-pane="employment"]');if(pane&&!pane.querySelector('.hr-request-termination')){pane.insertAdjacentHTML('beforeend',`<div class="hr-subform hr-request-termination"><b><span data-mosh-language-label="Termination approval chain"><span data-mosh-arabic-source>سلم موافقات إنهاء الخدمة</span></span></b><div class="muted" style="margin:5px 0 8px"><span data-mosh-language-label="Department manager or HR → HR lead → Executive director or senior administration."><span data-mosh-arabic-source>مدير القسم / HR → مسؤول HR → المدير التنفيذي / الإدارة العليا.</span></span></div><button type="button" class="btn" onclick="hrRequestTermination('${hrStaffEditingId}')"><span data-mosh-language-label="Create termination request"><span data-mosh-arabic-source>إنشاء طلب إنهاء خدمة</span></span></button></div>`);}
}
};save();let hrV171ActiveEmployeeTab='overview';function hrV171PlaceEmployeeForm({scroll=false}={}){const box=document.getElementById('staffWorkflowConfig');if(!box||!hrStaffFormOpen)return;const shell=box.querySelector('.hr-profile-shell');const head=box.querySelector('.hr-staff-head');if(shell&&head){head.insertAdjacentElement('afterend',shell);switchHrEmployeeTab(hrV171ActiveEmployeeTab||'overview');if(scroll)setTimeout(()=>shell.scrollIntoView({behavior:'smooth',block:'start'}),20);}
}
const _hrV171RenderStaffWorkflowConfig=renderStaffWorkflowConfig;renderStaffWorkflowConfig=function(){_hrV171RenderStaffWorkflowConfig();hrV171PlaceEmployeeForm();};openStaffEmployeeForm=function(id=''){const isEdit=!!String(id||'');hrStaffFormOpen=true;hrStaffEditingId=String(id||'');hrV171ActiveEmployeeTab=isEdit?'overview':'personal';renderStaffWorkflowConfig();setTimeout(()=>{hrV171PlaceEmployeeForm({scroll:true});refreshStaffManagerPreview();toggleStaffStatusFields(false);if(!isEdit)document.getElementById('staffName')?.focus();},30);};closeStaffEmployeeForm=function(){hrStaffFormOpen=false;hrStaffEditingId='';hrV171ActiveEmployeeTab='overview';renderStaffWorkflowConfig();};const _hrV171SwitchHrEmployeeTab=switchHrEmployeeTab;switchHrEmployeeTab=function(tab){hrV171ActiveEmployeeTab=tab||'overview';_hrV171SwitchHrEmployeeTab(tab);};let hrV172ManagersOpen=false;function hrV172ApplyHrLayout(){const box=document.getElementById('staffWorkflowConfig');if(!box)return;box.classList.toggle('hr-form-mode',!!hrStaffFormOpen);const panel=box.querySelector('.hr-manager-panel');if(panel){panel.classList.toggle('hr-managers-open',!!hrV172ManagersOpen);const head=panel.querySelector('.hr-manager-panel-head');if(head && !head.querySelector('.hr-manager-toggle')){const btn=document.createElement('button');btn.type='button';btn.className='hr-manager-toggle';(window.MoshLanguage?window.MoshLanguage.writeUiText(btn,((hrV172ManagersOpen)?(window.MoshLanguage.uiCaption('إخفاء الإعدادات',"Hide settings")):(window.MoshLanguage.uiCaption('إدارة المدراء',"Manage managers"))),"textContent"):(btn.textContent=hrV172ManagersOpen?'إخفاء الإعدادات':'إدارة المدراء'));btn.onclick=()=>{hrV172ManagersOpen=!hrV172ManagersOpen;panel.classList.toggle('hr-managers-open',hrV172ManagersOpen);(window.MoshLanguage?window.MoshLanguage.writeUiText(btn,((hrV172ManagersOpen)?(window.MoshLanguage.uiCaption('إخفاء الإعدادات',"Hide settings")):(window.MoshLanguage.uiCaption('إدارة المدراء',"Manage managers"))),"textContent"):(btn.textContent=hrV172ManagersOpen?'إخفاء الإعدادات':'إدارة المدراء'));};head.appendChild(btn);}
}
}
const _hrV172RenderStaffWorkflowConfig=renderStaffWorkflowConfig;renderStaffWorkflowConfig=function(){_hrV172RenderStaffWorkflowConfig();hrV172ApplyHrLayout();};const _hrV172OpenStaffWorkflowConfig=openStaffWorkflowConfig;openStaffWorkflowConfig=function(){_hrV172OpenStaffWorkflowConfig();hrV172ManagersOpen=false;hrV172ApplyHrLayout();};const _hrV172OpenStaffEmployeeForm=openStaffEmployeeForm;openStaffEmployeeForm=function(id=''){_hrV172OpenStaffEmployeeForm(id);setTimeout(hrV172ApplyHrLayout,20);};const _hrV172CloseStaffEmployeeForm=closeStaffEmployeeForm;closeStaffEmployeeForm=function(){_hrV172CloseStaffEmployeeForm();setTimeout(hrV172ApplyHrLayout,20);};function moshV172EnhanceTruncationTitles(){document.querySelectorAll('.nav-label,.employee-name,.employee-sub,.task-chat-file-name').forEach(el=>{if(!el.title && String(el.textContent||'').trim())el.title=String(el.textContent||'').trim();});}
setTimeout(moshV172EnhanceTruncationTitles,0);function hrPendingApprovalCount(){return(state.hrApprovals||[]).filter(a=>a.status==='pending').length;}
function hrCurrentAlertCount(){return hrBuildAlerts((state.staffProfiles||[]).slice()).length;}
function hrUpdateMenuCounts(){const approvalBtn=document.getElementById('hrApprovalsMenuBtn');const alertsBtn=document.getElementById('hrAlertsMenuBtn');const approvals=hrPendingApprovalCount();const alerts=hrCurrentAlertCount();if(approvalBtn){approvalBtn.innerHTML=`${taskViewMarkup('الموافقات المعلقة','Pending Approvals')} <span class="hr-menu-count">${approvals}</span>`;}
if(alertsBtn){alertsBtn.innerHTML=`${taskViewMarkup('تنبيهات HR والاستحقاقات','HR Alerts and Upcoming Due Dates')} <span class="hr-menu-count">${alerts}</span>`;}
}
function hrClearForcedPanels(){document.querySelectorAll('.hr-v170-card.hr-force-visible').forEach(el=>el.classList.remove('hr-force-visible'));document.querySelectorAll('.hr-v170-dashboard-grid.hr-force-visible').forEach(el=>el.classList.remove('hr-force-visible'));}
function hrOpenHrPanel(kind){openStaffWorkflowConfig();setTimeout(()=>{hrClearForcedPanels();hrUpdateMenuCounts();const id=kind==='approvals'?'hrApprovalsPanel':'hrAlertsPanel';const panel=document.getElementById(id);if(!panel)return;const grid=panel.closest('.hr-v170-dashboard-grid');if(grid)grid.classList.add('hr-force-visible');panel.classList.add('hr-force-visible');panel.scrollIntoView({behavior:'smooth',block:'start'});},80);}
const _hrV173RenderStaffWorkflowConfig=renderStaffWorkflowConfig;renderStaffWorkflowConfig=function(){_hrV173RenderStaffWorkflowConfig();hrUpdateMenuCounts();};setTimeout(hrUpdateMenuCounts,0);let hrStandaloneMode='';let hrStandaloneQuery='';let hrStandaloneFilter='all';function hrShowOnlyStandalone(){const task=document.getElementById('hrAppContent');const staff=document.getElementById('hrStaffConfigContent');const stand=document.getElementById('hrStandaloneContent');if(task)task.style.display='none';if(staff)staff.style.display='none';if(stand)stand.style.display='block';}
function hrHideStandalone(){const stand=document.getElementById('hrStandaloneContent');if(stand){stand.style.display='none';stand.innerHTML=''}
hrStandaloneMode='';}
function hrBackToStaff(){hrHideStandalone();openStaffWorkflowConfig();}
function hrInitial(name){const s=String(name||'م').trim();return esc(s.charAt(0)||'م');}
function hrApprovalKindIcon(type){return{personal_change:'✎',termination:'⛔',disciplinary:'⚠',leave_override:'☂',reward:'★'
}[type]||'✓';}
function hrApprovalTypeFilterOptions(){return[['all','كل الأنواع'],['leave_override','تجاوز رصيد إجازة'],['reward','مكافآت'],['disciplinary','إنذارات وعقوبات'],['termination','إنهاء خدمة'],['personal_change','بيانات ووثائق']
];}
function hrApprovalPayloadMarkup(a){
 const p=a?.payload||{};
 if(a.type==='leave_override'){
  const days=p.days||'—';
  const dates=(p.startDate?' · From '+p.startDate:'')+(p.endDate?' to '+p.endDate:'');
  return taskViewMarkup('المدة المطلوبة: '+days+' يوم'+(p.startDate?' · من '+p.startDate:'')+(p.endDate?' إلى '+p.endDate:''),'Requested duration: '+days+(Number(days)===1?' day':' days')+dates);
 }
 if(a.type==='reward')return taskViewMarkup('القيمة:','Amount:')+' '+esc((p.amount||'—')+' '+(p.currency||''));
 if(a.type==='disciplinary')return taskViewMarkup('المستوى المطلوب:','Requested level:')+' '+taskViewMarkup(hrDisciplinaryLabel(p.level));
 if(a.type==='termination')return taskViewMarkup('آخر يوم عمل:','Last working day:')+' '+esc(p.lastWorkDay||'—')+(p.reason?' · '+taskViewMarkup('السبب:','Reason:')+' '+esc(p.reason):'');
 return '';
}
function hrApprovalFlowHtml(a){const levels=Array.isArray(a.levels)?a.levels:[];if(!levels.length)return '';return `<div class="hr-approval-flow">${levels.map((level,index)=>{const cls=index<a.currentLevel?'done':index===a.currentLevel?'current':'';const mark=index<a.currentLevel?'✓':index===a.currentLevel?'●':'○';const step=`<span class="hr-flow-step ${cls}">${mark} ${taskViewMarkup(level)}</span>`;return index<levels.length-1?step+'<span class="hr-flow-arrow">←</span>':step;}).join('')}</div>`;}
function hrApprovalCardHtml(a){const detail=hrApprovalPayloadMarkup(a);return `<div class="hr-approval-card-v174">
  <div class="hr-approval-card-main">
   <div class="hr-employee-avatar-sm">${hrInitial(a.employeeName)}</div>
   <div class="hr-approval-card-content">
    <div class="hr-approval-card-title">
     <b>${esc(a.employeeName||'موظف')}</b>
     <span class="hr-approval-type-chip">${hrApprovalKindIcon(a.type)} ${taskViewMarkup(hrApprovalTypeLabel(a.type))}</span>
    </div>
    <div class="hr-approval-card-meta">
     <span>📌 ${esc(a.title||hrApprovalTypeLabel(a.type))}</span>
     <span><span data-mosh-language-label="👤 Requested by:"><span data-mosh-arabic-source>👤 مقدم الطلب:</span></span> ${esc(a.createdBy||'—')}</span>
     <span>🕒 ${esc(a.createdAt||'—')}</span>
    </div>
    ${detail?`<div class="hr-approval-detail-note">${detail}</div>`:''}
    ${hrApprovalFlowHtml(a)}
   </div>
   <div class="hr-approval-card-side">
    <div class="hr-current-stage"><span data-mosh-language-label="Awaiting"><span data-mosh-arabic-source>بانتظار</span></span><br><b>${taskViewMarkup(a.levels?.[a.currentLevel]||'المراجعة')}</b></div>
   </div>
  </div>
  <div class="hr-approval-card-actions">
   <button type="button" class="btn" onclick="hrAdvanceApproval('${a.id}','approve');hrRenderStandalonePage()"><span data-mosh-language-label="Approve current level"><span data-mosh-arabic-source>اعتماد المستوى الحالي</span></span></button>
   <button type="button" class="btn hr-staff-delete" onclick="hrAdvanceApproval('${a.id}','reject');hrRenderStandalonePage()"><span data-mosh-language-label="Reject request"><span data-mosh-arabic-source>رفض الطلب</span></span></button>
   <button type="button" class="btn" onclick="openStaffEmployeeForm('${a.employeeId}');hrHideStandalone()"><span data-mosh-language-label="Open employee record"><span data-mosh-arabic-source>فتح ملف الموظف</span></span></button>
  </div>
 </div>`;}
function hrApprovalsStandaloneHtml(){const approvals=(state.hrApprovals||[]).filter(a=>a.status==='pending');const q=normalizeStaffName(hrStandaloneQuery);const filtered=approvals.filter(a=>{if(hrStandaloneFilter!=='all'&&a.type!==hrStandaloneFilter)return false;if(!q)return true;return normalizeStaffName(`${a.employeeName||''} ${a.title||''} ${hrApprovalTypeLabel(a.type)} ${a.createdBy||''}`).includes(q);});const byType=(type)=>approvals.filter(a=>a.type===type).length;return `<div class="hr-standalone-page">
  <div class="hr-standalone-hero">
   <div class="hr-standalone-icon">✓</div>
   <div class="hr-standalone-title">
    <h2><span data-mosh-language-label="Pending approvals"><span data-mosh-arabic-source>الموافقات المعلقة</span></span></h2>
    <p><span data-mosh-language-label="Review and approve HR actions. Each request shows the employee, action type, current stage, approval workflow, and details needed to decide."><span data-mosh-arabic-source>مركز اعتماد إجراءات الموارد البشرية. كل طلب يظهر مع الموظف، نوع الإجراء، المرحلة الحالية، مسار الاعتماد، وتفاصيل تساعدك على اتخاذ القرار بدون الدخول بين شاشات أخرى.</span></span></p>
   </div>
   <div class="hr-standalone-actions">
    <button type="button" class="btn" onclick="hrBackToStaff()"><span data-mosh-language-label="Employee Profiles"><span data-mosh-arabic-source>ملفات الموظفين</span></span></button>
    <button type="button" class="btn" onclick="hrRenderStandalonePage()"><span data-mosh-language-label="Refresh"><span data-mosh-arabic-source>تحديث</span></span></button>
   </div>
  </div>

  <div class="hr-standalone-kpis">
   <div class="hr-standalone-kpi"><div class="label"><span data-mosh-language-label="Total awaiting approval"><span data-mosh-arabic-source>إجمالي بانتظار الاعتماد</span></span></div><div class="value">${approvals.length}</div><div class="sub"><span data-mosh-language-label="All requests awaiting a decision"><span data-mosh-arabic-source>كل الطلبات التي تحتاج قراراً حالياً</span></span></div></div>
   <div class="hr-standalone-kpi"><div class="label"><span data-mosh-language-label="Leave over balance"><span data-mosh-arabic-source>إجازات تجاوز الرصيد</span></span></div><div class="value">${byType('leave_override')}</div><div class="sub"><span data-mosh-language-label="Employee → Direct manager → HR"><span data-mosh-arabic-source>موظف → مدير مباشر → HR</span></span></div></div>
   <div class="hr-standalone-kpi"><div class="label"><span data-mosh-language-label="Employment actions"><span data-mosh-arabic-source>إجراءات وظيفية</span></span></div><div class="value">${byType('disciplinary')+byType('termination')}</div><div class="sub"><span data-mosh-language-label="Warnings and termination"><span data-mosh-arabic-source>إنذارات وإنهاء خدمة</span></span></div></div>
   <div class="hr-standalone-kpi"><div class="label"><span data-mosh-language-label="Bonuses"><span data-mosh-arabic-source>مكافآت</span></span></div><div class="value">${byType('reward')}</div><div class="sub"><span data-mosh-language-label="HR review, then senior administration"><span data-mosh-arabic-source>مراجعة HR ثم الإدارة العليا</span></span></div></div>
  </div>

  <div class="hr-workbar">
   <input class="search" value="${esc(hrStandaloneQuery)}" placeholder="بحث باسم الموظف أو نوع الطلب..." oninput="hrStandaloneQuery=this.value;hrRenderStandalonePage()" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;بحث باسم الموظف أو نوع الطلب...&quot;,&quot;Search by employee name or request type…&quot;]}">
   <select onchange="hrStandaloneFilter=this.value;hrRenderStandalonePage()">${hrApprovalTypeFilterOptions().map(([v,l])=>`<option value="${v}" ${v===hrStandaloneFilter?'selected':''}>${l}</option>`).join('')}</select>
   <span class="hr-workbar-note"><span data-mosh-language-label="Showing:"><span data-mosh-arabic-source>المعروض:</span></span> ${filtered.length} <span data-mosh-language-label="From"><span data-mosh-arabic-source>من</span></span> ${approvals.length}</span>
  </div>

  ${filtered.length
?`<div class="hr-standalone-section-label"><span data-mosh-language-label="Requests needing your decision"><span data-mosh-arabic-source>طلبات تحتاج قرارك</span></span></div><div class="hr-standalone-list">${filtered.map(hrApprovalCardHtml).join('')}</div>`
:`<div class="hr-empty-pro">
       <div class="icon">✓</div>
       <h3>${(window.MoshLanguage?window.MoshLanguage.uiHtml(((approvals.length)?(window.MoshLanguage.uiCaption('لا يوجد نتائج مطابقة للفلترة',"No results match the filters")):(window.MoshLanguage.uiCaption('لا يوجد موافقات معلقة الآن',"No pending approvals")))):(approvals.length?'لا يوجد نتائج مطابقة للفلترة':'لا يوجد موافقات معلقة الآن'))}</h3>
       <p>${(window.MoshLanguage?window.MoshLanguage.uiHtml(((approvals.length)?(window.MoshLanguage.uiCaption('غيّر البحث أو نوع الإجراء لتظهر الطلبات الأخرى.',"Change the search or action type to see other requests.")):(window.MoshLanguage.uiCaption('عندما يطلب موظف تجاوز رصيد إجازة، أو يرفع مدير طلب مكافأة أو إنذار أو إنهاء خدمة، سيظهر الطلب هنا مباشرة مع كامل مسار الموافقة.',"Requests to exceed an employee's leave balance appear here, along with managers' requests for rewards, warnings, or termination and their full approval history.")))):(approvals.length?'غيّر البحث أو نوع الإجراء لتظهر الطلبات الأخرى.':'عندما يطلب موظف تجاوز رصيد إجازة، أو يرفع مدير طلب مكافأة أو إنذار أو إنهاء خدمة، سيظهر الطلب هنا مباشرة مع كامل مسار الموافقة.'))}</p>
       <div class="examples"><span class="example"><span data-mosh-language-label="Leave balance exceeded"><span data-mosh-arabic-source>تجاوز رصيد إجازة</span></span></span><span class="example"><span data-mosh-language-label="Employment bonus"><span data-mosh-arabic-source>مكافأة وظيفية</span></span></span><span class="example"><span data-mosh-language-label="Third warning"><span data-mosh-arabic-source>إنذار ثالث</span></span></span><span class="example"><span data-mosh-language-label="End Employment"><span data-mosh-arabic-source>إنهاء خدمة</span></span></span></div>
      </div>`}
 </div>`;}
function hrAlertType(a){if(a.icon==='🎂')return 'birthday';if(a.icon==='🏅')return 'anniversary';if(a.icon==='⏳')return 'probation';if(a.icon==='📄')return 'contract';if(a.icon==='🪪')return 'document';if(a.icon==='⚠️')return 'warning';return 'other';}
function hrAlertTypeLabel(a){return{birthday:'عيد ميلاد',anniversary:'ذكرى التوظيف',probation:'فترة تجربة',contract:'عقد',document:'وثيقة',warning:'إنذار'
}[hrAlertType(a)]||'تنبيه HR';}
function hrAlertFilterOptions(){return[['all','كل التنبيهات'],['urgent','العاجلة والقريبة'],['birthday','أعياد الميلاد'],['anniversary','ذكرى التوظيف'],['probation','فترة التجربة'],['contract','العقود'],['document','الوثائق'],['warning','الإنذارات']
];}
function hrAlertDaysText(a){const match=String(a.text||'').match(/(?:متبقي\s+)?(\d+)\s+يوم|[(](\d+)\s+يوم[)]/);const days=Number(match?.[1]||match?.[2]);if(Number.isFinite(days)&&days>=0)return{n:days,label:days===0?'اليوم':'يوم متبقي'};if(hrAlertType(a)==='birthday')return{n:'اليوم',label:'عيد الميلاد'};if(hrAlertType(a)==='anniversary')return{n:'اليوم',label:'ذكرى سنوية'};return{n:'•',label:'استحقاق'};}
function hrAlertCardHtml(a){const employee=getStaffProfileById(a.employeeId);const due=hrAlertDaysText(a);const urgent=a.level==='urgent';const type=hrAlertType(a);return `<div class="hr-alert-card-v174 ${urgent?'urgent':(type==='birthday'||type==='anniversary')?'today':''}">
  <div class="hr-alert-card-main">
   <div class="hr-alert-icon-v174">${a.icon||'🔔'}</div>
   <div class="hr-alert-card-content">
    <div class="hr-alert-card-title">
     <b>${taskViewMarkup(a.title,a.englishTitle)}</b>
     <span class="hr-alert-type-chip">${taskViewMarkup(hrAlertTypeLabel(a))}</span>
    </div>
    <div class="hr-alert-card-meta">
     ${employee?`<span>👤 ${esc(employee.name||'')}</span>`:''}
     ${employee?.department?`<span>🏢 ${taskViewMarkup(departmentDisplayName(employee.department))}</span>`:''}
     <span>ℹ ${taskViewMarkup(a.text||'',a.englishText)}</span>
    </div>
   </div>
   <div class="hr-alert-when">
    <div class="hr-alert-days ${urgent?'urgent':''}">${typeof due.n==='number'?due.n:taskViewMarkup(due.n)}</div>
    <div class="hr-alert-days-label">${taskViewMarkup(due.label)}</div>
    <span class="hr-alert-severity ${urgent?'urgent':'warn'}">${(window.MoshLanguage?window.MoshLanguage.uiHtml(((urgent)?(window.MoshLanguage.uiCaption('يتطلب انتباه قريب',"Needs attention soon")):(window.MoshLanguage.uiCaption('تنبيه HR',"HR alert")))):(urgent?'يتطلب انتباه قريب':'تنبيه HR'))}</span>
   </div>
  </div>
  ${employee?`<div class="hr-approval-card-actions"><button type="button" class="btn" onclick="openStaffEmployeeForm('${employee.id}');hrHideStandalone()"><span data-mosh-language-label="Open Employee Profile"><span data-mosh-arabic-source>فتح ملف الموظف</span></span></button></div>`:''}
 </div>`;}
function hrAlertsStandaloneHtml(){const alerts=hrBuildAlerts((state.staffProfiles||[]).slice());const q=normalizeStaffName(hrStandaloneQuery);const filtered=alerts.filter(a=>{const type=hrAlertType(a);if(hrStandaloneFilter==='urgent'&&a.level!=='urgent')return false;if(!['all','urgent'].includes(hrStandaloneFilter)&&type!==hrStandaloneFilter)return false;if(!q)return true;const employee=getStaffProfileById(a.employeeId);return normalizeStaffName(`${a.title||''} ${a.text||''} ${employee?.name||''} ${hrAlertTypeLabel(a)}`).includes(q);});const urgent=alerts.filter(a=>a.level==='urgent').length;const birthdays=alerts.filter(a=>hrAlertType(a)==='birthday').length;const docs=alerts.filter(a=>hrAlertType(a)==='document').length;const contracts=alerts.filter(a=>['contract','probation'].includes(hrAlertType(a))).length;const urgentItems=filtered.filter(a=>a.level==='urgent');const normalItems=filtered.filter(a=>a.level!=='urgent');return `<div class="hr-standalone-page">
  <div class="hr-standalone-hero">
   <div class="hr-standalone-icon">🔔</div>
   <div class="hr-standalone-title">
    <h2><span data-mosh-language-label="HR alerts and amounts due"><span data-mosh-arabic-source>تنبيهات HR والاستحقاقات</span></span></h2>
    <p><span data-mosh-language-label="Monitor upcoming HR events: birthdays, work anniversaries, probation and contract end dates, and expiring documents and warnings."><span data-mosh-arabic-source>مركز المتابعة الاستباقية للموظفين. يعرض ما يحتاج انتباه الموارد البشرية الآن: أعياد الميلاد، ذكرى التوظيف، نهاية التجربة أو العقد، الوثائق التي قاربت على الانتهاء، والإنذارات التي ستنقضي صلاحيتها.</span></span></p>
   </div>
   <div class="hr-standalone-actions">
    <button type="button" class="btn" onclick="hrBackToStaff()"><span data-mosh-language-label="Employee Profiles"><span data-mosh-arabic-source>ملفات الموظفين</span></span></button>
    <button type="button" class="btn" onclick="hrRenderStandalonePage()"><span data-mosh-language-label="Refresh"><span data-mosh-arabic-source>تحديث</span></span></button>
   </div>
  </div>

  <div class="hr-standalone-kpis">
   <div class="hr-standalone-kpi"><div class="label"><span data-mosh-language-label="Total current alerts"><span data-mosh-arabic-source>إجمالي التنبيهات الحالية</span></span></div><div class="value">${alerts.length}</div><div class="sub"><span data-mosh-language-label="Under the currently active alert rules"><span data-mosh-arabic-source>ضمن قواعد التنبيه المفعلة حالياً</span></span></div></div>
   <div class="hr-standalone-kpi"><div class="label"><span data-mosh-language-label="Due very soon"><span data-mosh-arabic-source>قريب جداً / عاجل</span></span></div><div class="value">${urgent}</div><div class="sub"><span data-mosh-language-label="Alerts requiring attention soon"><span data-mosh-arabic-source>تنبيهات تحتاج متابعة قريبة</span></span></div></div>
   <div class="hr-standalone-kpi"><div class="label"><span data-mosh-language-label="Documents nearing expiration"><span data-mosh-arabic-source>وثائق قاربت على الانتهاء</span></span></div><div class="value">${docs}</div><div class="sub"><span data-mosh-language-label="60, 30, or 7 days depending on urgency"><span data-mosh-arabic-source>60 / 30 / 7 أيام حسب القرب</span></span></div></div>
   <div class="hr-standalone-kpi"><div class="label"><span data-mosh-language-label="Contracts and probation"><span data-mosh-arabic-source>عقود وتجربة</span></span></div><div class="value">${contracts}</div><div class="sub">${(window.MoshLanguage?window.MoshLanguage.uiHtml(((birthdays)?(`واليوم ${birthdays} عيد ميلاد`):(window.MoshLanguage.uiCaption('متابعة التعاقد وفترة التجربة',"Contract and probation follow-up")))):(birthdays?`واليوم ${birthdays} عيد ميلاد`:'متابعة التعاقد وفترة التجربة'))}</div></div>
  </div>

  <div class="hr-workbar">
   <input class="search" value="${esc(hrStandaloneQuery)}" placeholder="بحث باسم الموظف أو نوع التنبيه..." oninput="hrStandaloneQuery=this.value;hrRenderStandalonePage()" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;بحث باسم الموظف أو نوع التنبيه...&quot;,&quot;Search by employee name or alert type…&quot;]}">
   <select onchange="hrStandaloneFilter=this.value;hrRenderStandalonePage()">${hrAlertFilterOptions().map(([v,l])=>`<option value="${v}" ${v===hrStandaloneFilter?'selected':''}>${l}</option>`).join('')}</select>
   <span class="hr-workbar-note"><span data-mosh-language-label="Showing:"><span data-mosh-arabic-source>المعروض:</span></span> ${filtered.length} <span data-mosh-language-label="From"><span data-mosh-arabic-source>من</span></span> ${alerts.length}</span>
  </div>

  ${filtered.length
?`${urgentItems.length?`<div class="hr-standalone-section-label"><span data-mosh-language-label="Needs attention soon"><span data-mosh-arabic-source>بحاجة لانتباه قريب</span></span></div><div class="hr-standalone-list">${urgentItems.map(hrAlertCardHtml).join('')}</div>`:''}
      ${normalItems.length?`<div class="hr-standalone-section-label"><span data-mosh-language-label="Alerts and amounts due"><span data-mosh-arabic-source>تنبيهات واستحقاقات</span></span></div><div class="hr-standalone-list">${normalItems.map(hrAlertCardHtml).join('')}</div>`:''}`
:`<div class="hr-empty-pro">
      <div class="icon">🔔</div>
      <h3>${(window.MoshLanguage?window.MoshLanguage.uiHtml(((alerts.length)?(window.MoshLanguage.uiCaption('لا يوجد نتائج مطابقة للفلترة',"No results match the filters")):(window.MoshLanguage.uiCaption('لا يوجد تنبيهات مستحقة حالياً',"No alerts are due right now")))):(alerts.length?'لا يوجد نتائج مطابقة للفلترة':'لا يوجد تنبيهات مستحقة حالياً'))}</h3>
      <p>${(window.MoshLanguage?window.MoshLanguage.uiHtml(((alerts.length)?(window.MoshLanguage.uiCaption('غيّر البحث أو نوع التنبيه لعرض باقي الاستحقاقات.',"Change the search or alert type to see other upcoming items.")):(window.MoshLanguage.uiCaption('هذا يعني أن النظام لا يرى حالياً عيد ميلاد أو ذكرى توظيف أو عقداً/تجربة/وثيقة/إنذاراً ضمن نافذة التنبيه. عندما يقترب أي استحقاق سيظهر هنا تلقائياً.',"Upcoming birthdays, hiring anniversaries, contracts, probation periods, documents, and warnings will appear automatically within their alert window.")))):(alerts.length?'غيّر البحث أو نوع التنبيه لعرض باقي الاستحقاقات.':'هذا يعني أن النظام لا يرى حالياً عيد ميلاد أو ذكرى توظيف أو عقداً/تجربة/وثيقة/إنذاراً ضمن نافذة التنبيه. عندما يقترب أي استحقاق سيظهر هنا تلقائياً.'))}</p>
      <div class="examples"><span class="example"><span data-mosh-language-label="Birthday"><span data-mosh-arabic-source>عيد ميلاد</span></span></span><span class="example"><span data-mosh-language-label="Work anniversary"><span data-mosh-arabic-source>ذكرى توظيف</span></span></span><span class="example"><span data-mosh-language-label="Contract expiration"><span data-mosh-arabic-source>انتهاء عقد</span></span></span><span class="example"><span data-mosh-language-label="Document expiration"><span data-mosh-arabic-source>انتهاء وثيقة</span></span></span><span class="example"><span data-mosh-language-label="Warning expiry"><span data-mosh-arabic-source>انقضاء إنذار</span></span></span></div>
     </div>`}
 </div>`;}
function hrRenderStandalonePage(){const box=document.getElementById('hrStandaloneContent');if(!box)return;box.innerHTML=hrStandaloneMode==='approvals'
?hrApprovalsStandaloneHtml()
:hrAlertsStandaloneHtml();hrUpdateMenuCounts();}
hrOpenHrPanel=function(kind){hrStandaloneMode=kind==='approvals'?'approvals':'alerts';hrStandaloneQuery='';hrStandaloneFilter='all';hrShowOnlyStandalone();hrRenderStandalonePage();document.getElementById('hrStandaloneContent')?.scrollIntoView({behavior:'smooth',block:'start'});};const _hrV174OpenStaffWorkflowConfig=openStaffWorkflowConfig;openStaffWorkflowConfig=function(){hrHideStandalone();return _hrV174OpenStaffWorkflowConfig();};const _hrV174OpenDepartmentTasksPage=openDepartmentTasksPage;openDepartmentTasksPage=function(app,title,containerId){if(app==='hrApp')hrHideStandalone();return _hrV174OpenDepartmentTasksPage(app,title,containerId);};let moshAiCurrentTaskId=null;let moshAiBooted=false;function moshAiNorm(v){return String(v||'').trim().replace(/\s+/g,' ').toLowerCase();}
function moshAiGetProfile(){const name=moshAiNorm(currentUserDisplayName());return(state.staffProfiles||[]).find(p=>moshAiNorm(p.name)===name)||null;}
function moshAiManagedDepartments(profile){if(!profile||!profile.id)return[];return Object.entries(state.departmentManagers||{})
.filter(([,managerId])=>String(managerId)===String(profile.id))
.map(([department])=>department);}
function moshAiCanSeeAllTasks(){return hasPermission('viewAllTasks')|| currentUser.roleId==='app_programmer';}
function moshAiVisibleTasks(){const all=(state.salesTasks||[]).filter(t=>!t.parentTaskId);if(moshAiCanSeeAllTasks())return all;const profile=moshAiGetProfile();const userName=moshAiNorm(profile?.name||currentUserDisplayName());const managed=moshAiManagedDepartments(profile);return all.filter(t=>{const assigned=moshAiNorm(t.assignee)===userName;const created=moshAiNorm(t.createdBy)===userName;const managerScope=managed.includes(t.department);return assigned||created||managerScope;});}
function moshAiGetCurrentTask(){if(moshAiCurrentTaskId!==null){const found=(state.salesTasks||[]).find(t=>String(t.id)===String(moshAiCurrentTaskId));if(found)return found;}
const edit=document.querySelector('[id^="taskEditTitle_"]');if(edit){const id=String(edit.id).replace('taskEditTitle_','');const found=(state.salesTasks||[]).find(t=>String(t.id)===id);if(found)return found;}
return null;}
function moshAiActiveViewName(){const currentTask=moshAiGetCurrentTask();if(currentTask)return `${MoshTaskUI.title(currentTask)}`;const active=document.querySelector('.view.active');if(!active)return moshAiCaption('النظام','System');const map={dashboardApp:'اللوحة الرئيسية',tasksApp:'المهمات',adminApp:'قسم الإدارة',hrApp:'الموارد البشرية',salesApp:'قسم المبيعات',marketingApp:'قسم التسويق',socialApp:'قسم النشر',designApp:'قسم التصميم',photoApp:'قسم التصوير',editingApp:'قسم المونتاج',promotionApp:'قسم الترويج',logisticsApp:'قسم اللوجستيات',purchasesApp:'قسم المشتريات',accountingApp:'قسم المحاسبة',platformApp:'منصة MOSH GROUP',instructionsApp:'تعليمات العمل بموش',archiveApp:'الأرشيف العام'
};return moshAiCaption(map[active.id]||'النظام');}
function moshAiRefreshContext(){const chip=document.getElementById('moshAiContextChip');const userLine=document.getElementById('moshAiUserLine');if(chip)moshAiWrite(chip,moshAiActiveViewName());if(userLine){const profile=moshAiGetProfile();const managed=moshAiManagedDepartments(profile);const role=getCurrentRole();const scope=moshAiCanSeeAllTasks()
? moshAiCaption('رؤية إدارية كاملة','Full administrative access')
:managed.length
? moshAiTemplate(['مدير ',''],'Manager of [MOSH0]',[moshAiDepartments(managed)])
:profile?.department
? moshAiDepartment(profile.department)
:role?.name||moshAiCaption('حساب موظف','Employee account');moshAiWrite(userLine,moshAiTemplate(['',' · ',''],'[MOSH0] · [MOSH1]',[currentUserDisplayName(),scope]));}
}
function moshAiOpen(){const panel=document.getElementById('moshAiPanel');if(!panel)return;panel.classList.add('open');moshAiRefreshContext();if(!moshAiBooted){moshAiBooted=true;moshAiAddAssistant(moshAiWelcomeText());}
setTimeout(()=>document.getElementById('moshAiInput')?.focus(),80);}
function moshAiClose(){document.getElementById('moshAiPanel')?.classList.remove('open');}
function moshAiToggle(){const panel=document.getElementById('moshAiPanel');if(!panel)return;panel.classList.contains('open')?moshAiClose():moshAiOpen();}
function moshAiEscapeText(value){return String(value??'').replace(/[&<>]/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[ch]));}
function moshAiCaption(arabic,english){return window.MoshLanguage?.uiCaption(arabic,english)??arabic;}
function moshAiTemplate(parts,english,values){
  if(window.MoshLanguage)return window.MoshLanguage.uiTemplate(parts,english,values);
  return parts.map((part,index)=>part+(values[index]??'')).join('');
}
function moshAiHtml(caption){
  const language=window.MoshLanguage;
  return language&&language.sourceUi(caption)!==caption?language.uiHtml(caption):moshAiEscapeText(caption);
}
function moshAiWrite(element,caption){
  if(window.MoshLanguage)window.MoshLanguage.writeUiText(element,caption);
  else element.textContent=caption;
}
function moshAiDepartment(department){
  const display=departmentDisplayName(department);
  const key=String(department??'').replace(/^قسم /,'');
  return salesTaskDepartments.includes(key)||['MOSH MEDIA','الخدمات الإدارية'].includes(key)?moshAiCaption(display):display;
}
function moshAiDepartments(departments){
  const language=window.MoshLanguage;
  const labels=departments.map(moshAiDepartment);
  if(!language)return labels.join('، ');
  const arabic=labels.map(language.sourceUi).join('، ');
  const english=labels.map(label=>label?.english??label).join(', ');
  return moshAiCaption(arabic,english);
}
function moshAiAddMessage(text,type='assistant',html=false){const box=document.getElementById('moshAiMessages');if(!box)return;const row=document.createElement('div');row.className=`mosh-ai-message ${type}`;const bubble=document.createElement('div');bubble.className='mosh-ai-bubble';if(html)bubble.innerHTML=text;else moshAiWrite(bubble,text);row.appendChild(bubble);box.appendChild(row);box.scrollTop=box.scrollHeight;}
function moshAiAddAssistant(text,html=false){moshAiAddMessage(text,'assistant',html)}
function moshAiAddUser(text){moshAiAddMessage(text,'user',false)}
function moshAiWelcomeText(){const tasks=moshAiVisibleTasks();const open=tasks.filter(t=>t.status==='in_progress').length;const profile=moshAiGetProfile();const managed=moshAiManagedDepartments(profile);let scope;
  if(moshAiCanSeeAllTasks())scope=moshAiCaption('يمكنني الاطلاع على سياق العمل المتاح لحسابك على مستوى النظام.','I can see the work available to your account across the system.');
  else if(managed.length)scope=moshAiTemplate(['يمكنني الاطلاع على مهامك ومهام الأقسام التي تديرها: ','.'],'I can see your tasks and those in the departments you manage: [MOSH0].',[moshAiDepartments(managed)]);
  else scope=moshAiCaption('يمكنني الاطلاع على المهام المرتبطة بحسابك فقط.','I can see the tasks associated with your account.');
  return moshAiTemplate(['أهلاً ',' 👋\nأنا سكرتيرك التنفيذي داخل MOSH ERP.\n','\nلديك حالياً ',' مهمة مفتوحة ضمن نطاقك.\n\nجرّب أن تسألني: «ما مهامي اليوم؟» أو «رتّب أولوياتي».'],'Hello [MOSH0] 👋\nI’m your executive assistant in MOSH ERP.\n[MOSH1]\nYou have [MOSH2] open tasks in your scope.\n\nTry “What are my tasks today?” or “Prioritize my tasks”.',[currentUserDisplayName(),scope,open]);
}
function moshAiTodayIso(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
function moshAiDateValue(v){if(!v)return null;const d=new Date(String(v).slice(0,10)+'T12:00:00');return Number.isNaN(d.getTime())?null:d;}
function moshAiIsOverdue(t){if(!t.dueDate || !['in_progress'].includes(t.status))return false;const due=moshAiDateValue(t.dueDate);if(!due)return false;const today=moshAiDateValue(moshAiTodayIso());return due<today;}
function moshAiTaskStateLabel(t){if(t.status==='awaiting_invoice')return 'بانتظار الفوترة';if(t.status==='invoiced')return 'تمت الفوترة';if(t.employeeState==='submitted')return 'بانتظار مراجعة المدير';if(t.employeeState==='received')return 'تم استلام المهمة';if(t.employeeState==='paused')return t.returnedForRevision?'متوقفة مؤقتاً — للتعديل':'إيقاف مؤقت';if(t.employeeState==='working')return 'جارٍ العمل';if(t.assignee)return 'بانتظار الاستلام';return 'بحاجة للتوزيع';}
function moshAiTaskLine(t){
  const due=t.dueDate?` · ${moshAiEscapeText(t.dueDate)}`:'';
  const dept=t.department?` · ${moshAiHtml(moshAiDepartment(t.department))}`:'';
  return `• ${moshAiEscapeText(MoshTaskUI.title(t))}${dept}${due} — ${moshAiHtml(moshAiCaption(moshAiTaskStateLabel(t)))}`;
}
function moshAiDailySummary(){const tasks=moshAiVisibleTasks();const open=tasks.filter(t=>t.status==='in_progress');const overdue=open.filter(moshAiIsOverdue);const review=open.filter(t=>t.employeeState==='submitted');const revision=open.filter(t=>t.employeeState==='revision');const unassigned=open.filter(t=>!String(t.assignee||'').trim());const support=(state.supportRequests||[]).filter(r=>['new','in_progress'].includes(r.status));const candidates=[...overdue,...revision,...review,...unassigned,...open]
.filter((t,i,a)=>a.findIndex(x=>String(x.id)===String(t.id))===i)
.slice(0,5);return `<b><span data-mosh-language-label="Current executive summary"><span data-mosh-arabic-source>ملخصك التنفيذي الآن</span></span></b>
<br>• ${moshAiHtml(moshAiCaption("المهام المفتوحة ضمن صلاحياتك:","Open tasks in your scope:"))} <b>${open.length}</b>
<br>• ${moshAiHtml(moshAiCaption("المتأخرة:","Overdue:"))} <b>${overdue.length}</b>
<br>• ${moshAiHtml(moshAiCaption("بانتظار مراجعة مدير:","Awaiting manager review:"))} <b>${review.length}</b>
<br>• ${moshAiHtml(moshAiCaption("مُعادة للتعديل:","Returned for revision:"))} <b>${revision.length}</b>
<br>• ${moshAiHtml(moshAiCaption("غير موزعة:","Unassigned:"))} <b>${unassigned.length}</b>
${moshAiCanSeeAllTasks()?`<br>• ${moshAiHtml(moshAiCaption("طلبات شراء/لوجستيات المفتوحة بالنظام:","Open purchase and logistics requests:"))} <b>${support.length}</b>`:''}
${candidates.length?`<br><br><b><span data-mosh-language-label="Suggested tasks to start with:"><span data-mosh-arabic-source>أقترح البدء بهذه المهام:</span></span></b><br>${candidates.map(moshAiTaskLine).join('<br>')}`:`<br><br>${moshAiHtml(moshAiCaption("لا توجد مهام مفتوحة حالياً ضمن نطاق صلاحياتك.","There are no open tasks in your scope."))}`}`;}
function moshAiPrioritySummary(){const tasks=moshAiVisibleTasks().filter(t=>t.status==='in_progress');const today=moshAiDateValue(moshAiTodayIso());const score=t=>{let s=0;if(moshAiIsOverdue(t))s+=100;if(t.employeeState==='revision')s+=70;if(t.employeeState==='submitted')s+=55;if(!String(t.assignee||'').trim())s+=45;const due=moshAiDateValue(t.dueDate);if(due&&today){const days=Math.round((due-today)/86400000);if(days>=0&&days<=2)s+=35-days*5;}
if(t.priority==='urgent')s+=50;if(t.priority==='high')s+=25;return s;};const sorted=tasks.slice().sort((a,b)=>score(b)-score(a)).slice(0,6);if(!sorted.length)return moshAiHtml(moshAiCaption("لا توجد مهام مفتوحة حالياً ضمن نطاق صلاحياتك.","There are no open tasks in your scope."));return `<b><span data-mosh-language-label="Suggested priority order"><span data-mosh-arabic-source>ترتيب الأولويات المقترح</span></span></b><br>${sorted.map((t,i)=>`${i+1}. ${moshAiTaskLine(t)}`).join('<br>')}`;}
function moshAiOverdueSummary(){const overdue=moshAiVisibleTasks().filter(moshAiIsOverdue)
.sort((a,b)=>String(a.dueDate||'').localeCompare(String(b.dueDate||'')));if(!overdue.length)return moshAiHtml(moshAiCaption("لا توجد لديك مهام متأخرة ضمن نطاق صلاحياتك حالياً.","There are no overdue tasks in your scope."));return `<b><span data-mosh-language-label="Overdue tasks ("><span data-mosh-arabic-source>المهام المتأخرة (</span></span>${overdue.length})</b><br>${overdue.slice(0,10).map(moshAiTaskLine).join('<br>')}`;}
function moshAiBillingSummary(){const tasks=moshAiVisibleTasks().filter(t=>t.status==='awaiting_invoice');if(!tasks.length)return moshAiHtml(moshAiCaption("لا توجد مهام بانتظار الفوترة ضمن نطاق صلاحياتك حالياً.","There are no tasks awaiting billing in your scope."));return `<b><span data-mosh-language-label="Awaiting billing ("><span data-mosh-arabic-source>بانتظار الفوترة (</span></span>${tasks.length})</b><br>${tasks.slice(0,10).map(moshAiTaskLine).join('<br>')}`;}
function moshAiTaskSummary(){const t=moshAiGetCurrentTask();if(!t)return moshAiHtml(moshAiCaption("لا توجد مهمة مفتوحة حالياً. افتح مهمة ثم اطلب «لخّص المهمة الحالية».","Open a task, then ask “Summarize the current task”."));const chat=Array.isArray(t.workChat)?t.workChat:[];const hist=Array.isArray(t.history)?t.history:[];const sub=(state.salesTasks||[]).filter(x=>String(x.parentTaskId)===String(t.id));const requests=(state.supportRequests||[]).filter(r=>String(r.taskId)===String(t.id));const lastChat=chat.slice(-2).map(x=>x.text||'').filter(Boolean);return `<b>${moshAiEscapeText(MoshTaskUI.title(t))}</b>
<br>${moshAiHtml(moshAiCaption("العميل:","Customer:"))} ${moshAiEscapeText(t.customer||'—')}
<br>${moshAiHtml(moshAiCaption("القسم:","Department:"))} ${moshAiHtml(moshAiDepartment(t.department)||t.department||'—')}
<br>${moshAiHtml(moshAiCaption("المسؤول:","Assignee:"))} ${t.assignee?moshAiEscapeText(t.assignee):moshAiHtml(moshAiCaption('غير موزع','Unassigned'))}
<br>${moshAiHtml(moshAiCaption("الحالة:","Status:"))} ${moshAiHtml(moshAiCaption(moshAiTaskStateLabel(t)))}
<br>${moshAiHtml(moshAiCaption("الموعد:","Due date:"))} ${t.dueDate?moshAiEscapeText(t.dueDate):moshAiHtml(moshAiCaption('غير محدد','Unspecified'))}
${t.description?`<br><br><b><span data-mosh-language-label="Required:"><span data-mosh-arabic-source>المطلوب:</span></span></b> ${moshAiEscapeText(t.description)}`:''}
<br><br>${moshAiHtml(moshAiCaption("مهام فرعية:","Subtasks:"))} <b>${sub.length}</b> · ${moshAiHtml(moshAiCaption("طلبات مساندة:","Support requests:"))} <b>${requests.length}</b> · ${moshAiHtml(moshAiCaption("أحداث بالسجل:","History entries:"))} <b>${hist.length}</b>
${lastChat.length?`<br><br><b><span data-mosh-language-label="Latest conversation update:"><span data-mosh-arabic-source>آخر ما ورد في المحادثة:</span></span></b><br>${lastChat.map(x=>'• '+moshAiEscapeText(x)).join('<br>')}`:''}
<div class="mosh-ai-action-row">
 <button class="mosh-ai-inline-action" onclick="moshAiOpenTaskFromAssistant('${String(t.id)}')"><span data-mosh-language-label="Open Task"><span data-mosh-arabic-source>فتح المهمة</span></span></button>
 <button class="mosh-ai-inline-action" onclick="moshAiPurchaseForCurrent()"><span data-mosh-language-label="Purchase request"><span data-mosh-arabic-source>طلب شراء</span></span></button>
 <button class="mosh-ai-inline-action" onclick="moshAiLogisticsForCurrent()"><span data-mosh-language-label="Logistics request"><span data-mosh-arabic-source>طلب لوجستي</span></span></button>
</div>`;}
function moshAiTeamSummary(){const profile=moshAiGetProfile();let departments=moshAiManagedDepartments(profile);if(moshAiCanSeeAllTasks()){departments=[...new Set((state.salesTasks||[]).map(t=>t.department).filter(Boolean))];}
if(!departments.length)return moshAiHtml(moshAiCaption("لا يرتبط حسابك الحالي بفريق إداري مباشر وفق إعدادات مديري الأقسام. يمكنني عرض حالة مهامك الشخصية بدلاً من ذلك.","Your account does not directly manage a team. I can show the status of your own tasks."));const tasks=moshAiVisibleTasks().filter(t=>t.status==='in_progress'&&departments.includes(t.department));const byPerson=Object.create(null);tasks.forEach(t=>{const assignee=String(t.assignee||'').trim();const who=assignee||'غير موزع';byPerson[who]=byPerson[who]||{caption:assignee||moshAiCaption('غير موزع','Unassigned'),total:0,working:0,review:0,revision:0};byPerson[who].total++;if(t.employeeState==='working')byPerson[who].working++;if(t.employeeState==='submitted')byPerson[who].review++;if(t.employeeState==='revision')byPerson[who].revision++;});const rows=Object.entries(byPerson).sort((a,b)=>b[1].total-a[1].total).slice(0,10);if(!rows.length)return moshAiHtml(moshAiCaption("لا توجد مهام جارية للفريق ضمن نطاق صلاحياتك حالياً.","There are no active team tasks in your scope."));return `<b><span data-mosh-language-label="Team status"><span data-mosh-arabic-source>وضع الفريق</span></span></b><br>${rows.map(([,s])=>`• ${moshAiHtml(s.caption)}: <b>${s.total}</b> ${moshAiHtml(moshAiCaption("مهمة","tasks"))} · ${moshAiHtml(moshAiCaption("عمل","Working"))} ${s.working} · ${moshAiHtml(moshAiCaption("مراجعة","Review"))} ${s.review} · ${moshAiHtml(moshAiCaption("تعديل","Revision"))} ${s.revision}`).join('<br>')}`;}
function moshAiOpenTaskFromAssistant(id){return openAppWith('tasks',async()=>{if(!await openTaskDetailsFromAll(id))return false;moshAiCurrentTaskId=String(id);moshAiRefreshContext();return true;});}
function moshAiPurchaseForCurrent(){const t=moshAiGetCurrentTask();if(!t){moshAiAddAssistant(moshAiCaption("افتح مهمة أولاً لربط طلب الشراء بها.","Open a task to link the purchase request to it."));return}
openSupportRequestModal(t.id,'purchase');}
function moshAiLogisticsForCurrent(){const t=moshAiGetCurrentTask();if(!t){moshAiAddAssistant(moshAiCaption("افتح مهمة أولاً لربط الطلب اللوجستي بها.","Open a task to link the logistics request to it."));return}
openSupportRequestModal(t.id,'logistics');}
function moshAiGenerateLocalReply(prompt){const q=moshAiNorm(prompt);if(/(شو عندي|اليوم|daily|today|ملخص يومي)/.test(q))return{text:moshAiDailySummary(),html:true};if(/(اولويات|أولويات|رتب|priorit)/.test(q))return{text:moshAiPrioritySummary(),html:true};if(/(متأخر|متاخر|overdue)/.test(q))return{text:moshAiOverdueSummary(),html:true};if(/(لخص|ملخص المهمة|summar|المهمة الحالية)/.test(q))return{text:moshAiTaskSummary(),html:true};if(/(فريق|ضغط|team|مين عليه)/.test(q))return{text:moshAiTeamSummary(),html:true};if(/(فوتر|فوترة|محاسب|invoice)/.test(q))return{text:moshAiBillingSummary(),html:true};if(/(انشئ|أنشئ|اعمل|افتح).*(مهمة جديدة|تاسك جديد|تاسك|مهمة)/.test(q)||/^(open|create) (a )?(new )?task[.!]?$/.test(q)){if(!window.MoshAuth37?.can?.('createTasks'))return{text:moshAiCaption("لا تملك صلاحية إنشاء مهمة.","You do not have permission to create a task."),html:false};setTimeout(()=>openStandaloneTaskModal(),180);return{text:moshAiCaption("تم فتح نموذج إنشاء مهمة جديدة. أدخل التفاصيل للمتابعة ضمن سير العمل المعتمد.","The new task form is open. Enter the task details to continue."),html:false};}
if(/(طلب شراء|شراء|purchase request)/.test(q)){const t=moshAiGetCurrentTask();if(!t)return{text:moshAiCaption("افتح المهمة المطلوبة أولاً، ثم اطلب «إنشاء طلب شراء» لربطه بها.","Open the task, then ask “Create a purchase request” to link it."),html:false};setTimeout(()=>moshAiPurchaseForCurrent(),180);return{text:moshAiTemplate(['سأفتح طلب شراء مرتبطاً بالمهمة ',' مع إبقاء المهمة في قسمها الحالي.'],'Opening a purchase request linked to [MOSH0]. The task will stay in its current department.',[MoshTaskUI.title(t)]),html:false};}
if(/(لوجست|سائق|سيارة|توصيل|logistics request)/.test(q)){const t=moshAiGetCurrentTask();if(!t)return{text:moshAiCaption("افتح المهمة أولاً لتحديد المهمة التي سيُربط بها الطلب اللوجستي.","Open the task you want to link to the logistics request."),html:false};setTimeout(()=>moshAiLogisticsForCurrent(),180);return{text:moshAiTemplate(['سأفتح طلباً لوجستياً مرتبطاً بالمهمة ','.'],'Opening a logistics request linked to [MOSH0].',[MoshTaskUI.title(t)]),html:false};}
return{text:moshAiCaption(`أعمل حالياً ضمن نسخة العرض المحلية، ويمكنني التعامل مع بيانات MOSH وسير العمل في التطبيق. تتطلب المحادثة المفتوحة بالذكاء الاصطناعي خادماً خلفياً آمناً.\n\nجرّب: «ما مهامي اليوم؟»، «رتّب أولوياتي»، «ما المهام المتأخرة؟»، «لخّص المهمة الحالية»، «ما حالة الفريق؟»، أو «افتح مهمة جديدة».`,`This local preview can work with MOSH data and workflows. Open-ended AI conversations require a secure back-end service.\n\nTry “What are my tasks today?”, “Prioritize my tasks”, “Which tasks are overdue?”, “Summarize the current task”, “What is the team status?”, or “Open a new task”.`),html:false
};}
function moshAiAsk(text){moshAiOpen();const input=document.getElementById('moshAiInput');if(input)input.value=text;moshAiSend(moshAiCaption(text));}
function moshAiSend(quickPrompt){const input=document.getElementById('moshAiInput');const text=String(input?.value||'').trim();if(!text)return;moshAiAddUser(quickPrompt??text);input.value='';const typing=document.createElement('div');typing.className='mosh-ai-message assistant';typing.id='moshAiTyping';typing.innerHTML='<div class="mosh-ai-bubble" style="color:#777"><span data-mosh-language-label="Reviewing your details…"><span data-mosh-arabic-source>جارٍ مراجعة بياناتك…</span></span></div>';document.getElementById('moshAiMessages')?.appendChild(typing);const reply=moshAiGenerateLocalReply(text);setTimeout(()=>{document.getElementById('moshAiTyping')?.remove();moshAiAddAssistant(reply.text,!!reply.html);},260);}
function moshAiInputKey(event){if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();moshAiSend();}
}
const _moshAiOriginalGoApp=goApp;goApp=function(app,link,addHistory=true){moshAiCurrentTaskId=null;const result=_moshAiOriginalGoApp(app,link,addHistory);moshAiRefreshContext();return result;};const _moshAiOriginalOpenTaskDetails=openTaskDetails;openTaskDetails=function(id){moshAiCurrentTaskId=String(id);const result=_moshAiOriginalOpenTaskDetails(id);moshAiRefreshContext();return result;};applySystemSettings();applyCurrentUserUI();initSidebarState();normalizeLegacyPackageSubTasks();normalizeLegacyBillingArchiveTasks();goMainMenu();setInterval(refreshVisibleTaskWorkTimers,1000);
