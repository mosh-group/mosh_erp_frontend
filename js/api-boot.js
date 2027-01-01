/* R36: paint an isolated, lightweight login before loading any department scripts.
 * Authentication, CSRF, bootstrap and permissions remain server-authoritative.
 * No app data is read until the session has been authenticated. */
(async function(){'use strict';
 // This device can suggest names that opted in after a successful sign-in.
 // Neither the suggestions nor a previous browser session choose an account.
 const namesKey='mosh_login_usernames',oldNameKey='mosh_erp_remember_username_v40';
 function savedNames(){
  try{
   const list=JSON.parse(localStorage.getItem(namesKey)||'[]');
   const names=Array.isArray(list)?list:[];
   const previous=localStorage.getItem(oldNameKey);
   if(previous)names.push(previous);
   return [...new Set(names.filter(value=>typeof value==='string'&&value.length<=80&&value.trim()))];
  }catch(_){return [];}
 }
 function saveName(name,checked){
  try{
   const names=savedNames().filter(value=>value.toLowerCase()!==name.toLowerCase());
   if(checked)names.unshift(name);
   if(names.length)localStorage.setItem(namesKey,JSON.stringify(names));
   else localStorage.removeItem(namesKey);
   localStorage.removeItem(oldNameKey);
  }catch(_){/* Storage may be disabled on a shared browser. */}
 }
 function attachNames({username,password,checkbox,suggestion}){
  if(!username||!checkbox||!suggestion)return;
  let selected='';
  function close(){suggestion.hidden=true;suggestion.replaceChildren();}
  function reset(){close();checkbox.checked=false;selected='';}
  function choose(name,focus=true){
   username.value=name;password.value='';selected=name.toLowerCase();
   checkbox.checked=true;close();if(focus)password.focus();
  }
  username.addEventListener('input',()=>{
   const prefix=username.value.trim().toLowerCase();
   close();
   if(selected&&selected!==prefix){reset();password.value='';}
   if(!prefix||username.readOnly)return;
   for(const name of savedNames()){
    const key=name.toLowerCase();
    if(!key.startsWith(prefix))continue;
    if(key===prefix){selected=key;checkbox.checked=true;}
    const button=document.createElement('button');
    button.type='button';button.dir='auto';button.translate=false;button.textContent=name;
    button.addEventListener('mousedown',event=>event.preventDefault());
    button.addEventListener('click',()=>choose(name));
    suggestion.append(button);
   }
   suggestion.hidden=!suggestion.childElementCount;
  });
  username.addEventListener('keydown',event=>{
   if(event.key==='Escape')close();
   if(event.key==='ArrowDown'&&!suggestion.hidden){
    event.preventDefault();suggestion.firstElementChild?.focus();
   }
  });
  suggestion.addEventListener('keydown',event=>{
   if(event.key==='Escape'){username.focus();close();}
   if(event.key==='ArrowDown'||event.key==='ArrowUp'){
    event.preventDefault();
    (event.key==='ArrowDown'?event.target.nextElementSibling:event.target.previousElementSibling||username)?.focus();
   }
  });
  const leave=event=>{
   if(event.relatedTarget!==username&&!suggestion.contains(event.relatedTarget))close();
  };
  username.addEventListener('blur',leave);
  suggestion.addEventListener('focusout',leave);
  return {save:saveName,reset,choose};
 }
 window.MoshLoginNames={attach:attachNames};
 const api=window.MoshApi,entry=document.getElementById('moshEntry36'),form=document.getElementById('entry36Form'),submit=document.getElementById('entry36Submit'),status=document.getElementById('entry36Status'),retry=document.getElementById('entry36Retry');
 document.getElementById('entry36Version')?.remove();
 const credentials=form?[form.elements.username,form.elements.password]:[];
 const remember=document.getElementById('entry36Remember');
 const loginNames=attachNames({username:credentials[0],password:credentials[1],checkbox:remember,suggestion:document.getElementById('entry36Suggestions')});
 // Only an open workspace can offer a shortcut. Never persist a password,
 // a substitute credential, or a quick-login flag in browser storage.
 const quick=document.getElementById('entry36Quick');
 let channel=null,offered=null,sharing=null;
 try{if(quick&&loginNames&&window.BroadcastChannel){
  channel=new BroadcastChannel('mosh-entry-live-v1');
  document.getElementById('entry36QuickLabel').hidden=false;
 }}catch(_){/* A restricted browser can still use normal login. */}
 function clearOffer(){
  if(!offered)return;
  offered=null;
  const pass=credentials[1];
  pass.placeholder='';pass.required=true;pass.readOnly=false;
  passwordToggle.hidden=false;quick.checked=false;
  say('أدخل كلمة المرور للمتابعة.',false,'Enter your password to continue.');
 }
 function stopSharing(){sharing=null;clearOffer();}
 function share(id,name){
  if(channel)sharing={id:String(id),name};
 }
 if(channel){
  channel.onmessage=({data})=>{
   if(data?.type==='stop'){stopSharing();return;}
   if(data?.type==='ask'&&sharing&&String(api.user?.id)===sharing.id&&accountChosen&&sharing.id===chosenAccountId&&data.id===sharing.id)
    channel.postMessage({type:'active',nonce:data.nonce,...sharing});
  };
  for(const event of ['mosh:logout-complete','mosh:session-expired'])
   document.addEventListener(event,()=>{stopSharing();channel.postMessage({type:'stop'});});
  credentials[0].addEventListener('input',()=>{clearOffer();quick.checked=false;});
  credentials[1].addEventListener('focus',clearOffer);
  credentials[1].addEventListener('input',clearOffer);
  quick.addEventListener('change',()=>{if(quick.checked)remember.checked=true;else clearOffer();});
  remember.addEventListener('change',()=>{if(!remember.checked){clearOffer();quick.checked=false;}});
 }
 function liveName(id){
  if(!channel||!id||!savedNames().length)return Promise.resolve('');
  return new Promise(resolve=>{
   const nonce=crypto.randomUUID();
   function finish(name){
    clearTimeout(timer);channel.removeEventListener('message',receive);resolve(name);
   }
   function receive({data}){
    if(data?.type==='active'&&data.nonce===nonce&&data.id===id&&savedNames().includes(data.name))finish(data.name);
   }
   const timer=setTimeout(()=>finish(''),400);
   channel.addEventListener('message',receive);
   try{channel.postMessage({type:'ask',id,nonce});}catch(_){finish('');}
  });
 }
 async function presentLogin(id){
  if(!loginNames)return;
  const live=await liveName(id);
  if(credentials[1].value||credentials[0].value)return;
  const name=live||savedNames()[0];
  if(!name)return;
  loginNames.choose(name,false);
  if(!live){credentials[0].readOnly=false;return;}
  if(document.activeElement===credentials[1])credentials[1].blur();
  offered={id,name};quick.checked=true;
  credentials[1].required=false;credentials[1].placeholder='••••••••';
  passwordToggle.hidden=true;
  say('جلسة نشطة لهذا الحساب. اضغط دخول للمتابعة.',false,'Active session for this account. Press Sign in to continue.');
 }
 const passwordToggle=document.getElementById('entry36TogglePassword');
 function showPassword(visible){
  if(!passwordToggle||!form)return;
  form.elements.password.type=visible?'text':'password';
  const ar=visible?'إخفاء كلمة المرور':'إظهار كلمة المرور';
  const en=visible?'Hide password':'Show password';
  if(window.MoshLanguage?.setAttribute)window.MoshLanguage.setAttribute(passwordToggle,'aria-label',ar,en);
  else passwordToggle.setAttribute('aria-label',ar);
 }
 passwordToggle?.addEventListener('click',()=>{
  if(!running)showPassword(form.elements.password.type==='password');
 });
 let credentialRejected=false;
 function clearCredentials(){
  clearOffer();if(quick)quick.checked=false;
  showPassword(false);
  loginNames?.reset();
  for(const input of credentials){input.value='';input.readOnly=true;}
 }
 clearCredentials();
 for(const input of credentials){
  input.addEventListener('focus',()=>{input.readOnly=false;});
  input.addEventListener('input',()=>{
   if(input.readOnly)input.value='';
   if(credentialRejected){credentialRejected=false;say('أدخل بيانات الحساب الذي تريد استخدامه للمتابعة.');}
  });
 }
 window.addEventListener('pageshow',event=>{
  if(!event.persisted)return;
  if(modulesStarted){location.reload();return;}
  if(!form?.isConnected||form.hidden)return;
  if(credentials.includes(document.activeElement))document.activeElement.blur();
  clearCredentials();
 });
 window.addEventListener('pagehide',event=>{
  if(event.persisted&&modulesStarted)document.documentElement.style.visibility='hidden';
 });
 let running=false,modulesStarted=false,sessionReady=false,accountChosen=false;
 let reloadingSalesCustomers=false;
 let chosenAccountId='';
 // A tab hint is never a credential. Only the server can confirm a live session.
 const reloadKey='mosh_workspace_account';
 function clearTabAccount(){
  chosenAccountId='';accountChosen=false;tabAccount='';
  try{sessionStorage.removeItem(reloadKey);}catch(_){}
 }
 function reloadAccount(){
  try{
   if(performance.getEntriesByType('navigation')[0]?.type==='reload')
    return sessionStorage.getItem(reloadKey)||'';
  }catch(_){}
  return '';
 }
 let tabAccount=reloadAccount();
 if(!tabAccount)clearTabAccount();
 for(const event of ['mosh:logout-complete','mosh:session-expired'])
  document.addEventListener(event,clearTabAccount);
 let loginRetryAt=0,loginRetryTimer=0;
 const styles=[...document.querySelectorAll('link[data-r36-deferred-style],template[data-r36-deferred-style]')]
  .map(node=>node.content?node.content.querySelector('link[data-r36-deferred-style]'):node);
 const stylesheetState=new WeakMap();
 for(const link of styles){stylesheetState.set(link,link.sheet?'ready':'loading');link.addEventListener('load',()=>stylesheetState.set(link,'ready'),{once:true});link.addEventListener('error',()=>stylesheetState.set(link,'error'),{once:true});}
 // Prepare public workspace assets while credentials are entered.
 form?.addEventListener('focusin',()=>{
  window.MoshEntryStyles36?.activate();
  window.MoshLanguage?.loadWorkspaceTranslations?.().catch(()=>{});
 },{once:true});
 async function loadStyles(){
  window.MoshEntryStyles36?.activate();
  await Promise.all(styles.map(link=>new Promise((resolve,reject)=>{link.media='all';if(link.sheet||stylesheetState.get(link)==='ready')return resolve();if(stylesheetState.get(link)==='error')return reject(new Error('تعذر تحميل تنسيق الواجهة.'));const timer=setTimeout(()=>reject(new Error('تأخر تحميل تنسيق الواجهة.')),20000);link.addEventListener('load',()=>{clearTimeout(timer);resolve();},{once:true});link.addEventListener('error',()=>{clearTimeout(timer);reject(new Error('تعذر تحميل تنسيق الواجهة.'));},{once:true});})));
 }

 function showEntryPhase(phase){
  if(entry?.getAttribute('data-phase')==='boot-failed')return;
  entry?.setAttribute('data-phase',phase);
  if(form)form.hidden=phase!=='signin';
 }
 function say(text,error=false,english){
  if(!status)return;
  status.setAttribute('role',error?'alert':'status');
  status.setAttribute('data-tone',error?'error':'neutral');
  if(window.MoshLanguage)window.MoshLanguage.setText(status,text,english);
  else status.textContent=text;
 }
 window.MoshBoot9?.waitForLogin?.();
 async function request(path,options={}){const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),20000);try{return await api.request(path,{...options,signal:ac.signal});}finally{clearTimeout(timer);}}

 function showWelcome(accountId) {
  const dialog=document.getElementById('moshWelcome');
  if(!accountId||!dialog)return Promise.resolve();
  const welcomeForm=document.getElementById('moshWelcomeForm');
  const button=document.getElementById('moshWelcomeContinue');
  const message=document.getElementById('moshWelcomeError');
  const signIn=document.getElementById('moshWelcomeSignIn');

  message.hidden=true;button.hidden=false;button.disabled=false;signIn.hidden=true;
  dialog.oncancel=event=>event.preventDefault();
  signIn.onclick=()=>location.reload();
  window.MoshBoot9?.waitForLogin?.();
  dialog.showModal();
  document.getElementById('moshWelcomeHeading').focus();

  return new Promise(resolve=>{
   welcomeForm.onsubmit=async event=>{
    event.preventDefault();
    if(button.disabled||button.hidden)return;
    button.disabled=true;message.hidden=true;
    try {
     const receipt=await request('/auth/welcome',{method:'POST',body:{accountId}});
     if(receipt?.accountId!==accountId||!receipt.welcomeAcknowledgedAt)throw new Error('تعذّر تأكيد الاطلاع. أعد المحاولة.');
     if(api.status?.welcomeAccountId===accountId)api.status.welcomeAccountId=null;
     welcomeForm.onsubmit=null;
     dialog.close();
     resolve();
    } catch(error) {
     const text=error?.message||'تعذّر الاتصال. أعد المحاولة.';
     if(window.MoshLanguage)window.MoshLanguage.setText(message,text);else message.textContent=text;
     message.hidden=false;
     if([401,409,419].includes(error?.status)){
      button.hidden=true;signIn.hidden=false;signIn.focus();
     } else button.focus();
    } finally {button.disabled=false;}
   };
  });
 }
 window.MoshWelcome={show:showWelcome};

 async function startWorkspace() {
  showEntryPhase('workspace');
  await showWelcome(api.status.welcomeAccountId);
  await loadApplication();
 }

 async function loadApplication(){
  if(modulesStarted)return;modulesStarted=true;window.MoshBoot9?.loading?.();if(retry)retry.hidden=true;say('تم التحقق بنجاح. جارٍ تجهيز واجهة العمل لك…');performance.mark('mosh36-startup-attempt');
  const manifestAbort=new AbortController(),manifestTimeout=setTimeout(()=>manifestAbort.abort(),20000);let manifest;
  // Always start from the current release manifest, including after a deferred UI update.
  try{const response=await fetch('api-map.json?mosh_boot='+Date.now(),{cache:'no-store',signal:manifestAbort.signal});if(!response.ok)throw new Error('تعذر تحميل قائمة ملفات التطبيق.');manifest=await response.json();}
  catch(error){throw new Error(error.name==='AbortError'?'تأخر تحميل قائمة ملفات التطبيق. أعد المحاولة.':error.message);}
  finally{clearTimeout(manifestTimeout);}
  if(!manifest.resources||!manifest.settings||!Array.isArray(manifest.scripts)||!manifest.scripts.length)throw new Error('قائمة ملفات التطبيق غير مكتملة.');
  window.MoshUiUpdates?.setManifest(manifest);
  window.MoshPages.configure(manifest);
  api.resources=manifest.resources;api.settingPaths=manifest.settings;
  api.prayerAssets=manifest.prayerAssets || null;
  function set(path,value){const keys=path.split('.');let node=api.initialState;for(const key of keys.slice(0,-1))node=node[key]??={};node[keys.at(-1)]=value;}
  for(const spec of Object.values(api.resources))set(spec.statePath,spec.mode==='map'?{}:[]);
  for(const path of Object.values(api.settingPaths))set(path,{});api.initialState.salesOrders=[];
  async function loadData(){
   if(!api.status.authenticated)return;
   // Data is loaded before modules execute. A failed read can be retried safely
   // after checking the session, without replaying the login POST.
   const ac=new AbortController(),timeout=setTimeout(()=>ac.abort(),60000);
   const slow=setTimeout(()=>say('جارٍ تحميل أحدث البيانات… الاتصال يستغرق وقتاً أطول.'),10000);
   try{await api.bootstrap({section:'dashboard',signal:ac.signal});}
   catch(error){modulesStarted=false;if(error.name==='AbortError')error.message='تأخر تحميل بيانات مساحة العمل. اضغط إعادة المحاولة.';throw error;}
   finally{clearTimeout(timeout);clearTimeout(slow);}
  }
  const scripts=manifest.scripts;
  const initial=Promise.all([loadStyles(), loadData(), window.MoshPages.load('dashboard'), window.MoshLanguage?.loadWorkspaceTranslations?.()]);
  // Start the first scripts while data loads. Execute in manifest order only after setup.
  const hints=[];
  if(document.head){
   for(const src of scripts.slice(0,8)){
    const hint=document.createElement('link');
    hint.rel='preload';hint.as='script';hint.href=src;hint.fetchPriority='low';
    document.head.append(hint);hints.push(hint);
   }
  }
  try{await initial;}finally{hints.forEach(hint=>hint.remove());}
  let loaded=0;
  let scriptFailure=false;
  await Promise.all(scripts.map(source=>new Promise((resolve,reject)=>{
   const script=document.createElement('script');script.src=source;script.async=false;let settled=false;
   const finish=error=>{if(settled)return;settled=true;clearTimeout(timer);script.onload=script.onerror=null;if(error){scriptFailure=true;reject(error);return;}loaded++;if(!scriptFailure){const percent=Math.round(loaded/scripts.length*100);say('جارٍ تحميل مساحة العمل… '+percent+'٪',false,'Preparing workspace… '+percent+'%');}resolve();};
   const timer=setTimeout(()=>finish(new Error('تأخر تحميل أحد ملفات الواجهة. اضغط إعادة المحاولة.')),60000);
   script.onload=()=>finish();script.onerror=()=>finish(Object.assign(new Error('تعذر تحميل '+source),{interfaceEnglish:'Could not load '+source}));document.body.append(script);
  }))); 
  window.MoshPages.installNavigation();
  document.addEventListener('mosh:sales-customers-changed',reloadSalesCustomers,{once:true});
  api.initialize();document.dispatchEvent(new CustomEvent('mosh:r19-ready'));
  if(document.readyState==='loading')await new Promise(resolve=>document.addEventListener('DOMContentLoaded',resolve,{once:true}));
  await new Promise(resolve=>setTimeout(resolve,0));if(!window.MoshAuth37||!window.MoshWorkdesk50)throw new Error('لم يكتمل تحميل واجهة التطبيق.');
  document.addEventListener('mosh:session-expired',endSession,{once:true});
  const linkedSection=window.MoshPages.linkedSection();
  const owner=api.user?.id;
  // On mobile, leave department pages and their data to the existing on-demand loader.
  // Keep the desktop preparation path unchanged.
  const prepare=owner&&!window.matchMedia?.('(max-width:767px)')?.matches&&(!linkedSection||linkedSection==='dashboard')
    ? window.MoshPages.prepareDepartments?.(window.MoshSidebar09?.departments)
        .catch(error=>console.warn('MOSH department preparation skipped:',error.name))
    : null;
  if(api.user){if(typeof renderDashboard==='function')renderDashboard();window.MoshEmployeeView11?.refresh?.();window.MoshTaskInbox49?.renderHome?.();window.MoshWorkdesk50.render(true);window.MoshHomeNotices52?.render?.();}
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  if(prepare)await prepare;
  if(reloadingSalesCustomers||(owner&&api.user?.id!==owner))return;
  if(api.user&&!api.user.mustChange&&linkedSection&&linkedSection!=='dashboard'){
   try{await window.MoshSidebar09.openLinkedSection(linkedSection);}catch(error){api.showError(error);}
   if(reloadingSalesCustomers||api.user?.id!==owner)return;
  }
  if(entry)entry.remove();window.MoshBoot9?.finish();performance.mark('mosh36-app-ready');window.MoshUiUpdates?.ready();
  const refreshButton=document.getElementById('moshRefreshPage');
  let refreshing=null,replaying=false;
  const announcePageRefresh=()=>document.dispatchEvent(new Event('mosh:page-refreshed'));
  const visible=node=>node&&node.getClientRects().length>0;
  function repaintActivePage(refreshTaskDetail=false){
   if(typeof appIsDirty!=='undefined'&&appIsDirty)return;
   if(Array.from(document.querySelectorAll('dialog[open],.modal.show,.mw08-workspace')).some(visible))return;
   const view=document.querySelector('.view.active');
   if(!view)return;
   const app=view.id.replace(/App$/,'');
   if(app==='tasks'){
    if(window.MoshAuth37?.canOpenTasksSection?.()===true&&api.usesPersonalTasksBoard()) {
     document.getElementById('allTasksContainer')?.replaceChildren();
     window.MoshPermissions38?.renderMine('tasks');
     return;
    }
    const taskPage = document.getElementById('allTasksContainer')?.dataset;
    if(taskPage?.taskPageView === 'detail' && refreshTaskDetail) {
     openTaskDetailsFromAll(taskPage.taskPageDetailId, activeTaskViewContext);
    } else if (taskPage?.taskPageView !== 'opening' && taskPage?.taskPageView !== 'detail') renderAllTasks();
    return;
   }
   if(app==='archive'){refreshCurrentArchiveSection();return;}
   if(app==='employeePortal'){renderEmployeePortal();return;}
   if(app==='hr'&&visible(view.querySelector('.h13-metrics'))){window.MoshHR13.go('home');return;}
   if(app==='accounting'&&visible(view.querySelector('#f21Page'))){window.MoshFinance21.render();return;}
   const workspace=document.getElementById(getProductiveConfig(app)?.workspaceId);
   if(visible(workspace?.querySelector('.design-running-filter'))){
    renderProductiveRunningTasks(app);
    return;
   }
   if(visible(workspace?.querySelector('.design-distribution-table'))||visible(workspace?.querySelector('.db9'))){
    renderProductiveDistributionBoard(app);
   }
  }
  function refreshPage(showLoading=true){
   if(!api.user)return Promise.resolve(false);
   if(typeof appIsDirty!=='undefined'&&appIsDirty){
    api.showError(new Error('احفظ تعديلاتك قبل تحديث الصفحة.'));
    return Promise.resolve(false);
   }
   if(refreshing)return refreshing;
   refreshButton.disabled=true;
   refreshButton.setAttribute('aria-busy','true');
   refreshing=api.refresh({showLoading}).then(()=>true).catch(error=>{api.showError(error);return false;}).finally(()=>{
    refreshing=null;
    refreshButton.disabled=false;
    refreshButton.removeAttribute('aria-busy');
   });
   return refreshing;
  }
  function refreshVisiblePage(){return refreshPage(false).then(ok=>{if(ok)repaintActivePage();});}
  let queuedSectionRefresh=false;
  document.addEventListener('mosh:section-enter',async event=>{
   if(event.detail.app==='tasks'&&window.MoshAuth37?.canOpenTasksSection?.()!==true)return;
   if(window.MoshPages.hasFreshEntry(event.detail.app))return;
   if(refreshing){
    if(queuedSectionRefresh)return;
    queuedSectionRefresh=true;
    await refreshing;
    queuedSectionRefresh=false;
   }
   if(event.detail.app === 'tasks') {
     const trackedCompany = api.user?.canTrackCompanyTasks === true;
     const trackedPackages = api.user?.completedPackageTasksOnly === true;
     if(await refreshPage() && document.getElementById('tasksApp')?.classList.contains('active')
       && (api.usesPersonalTasksBoard() || trackedCompany !== (api.user?.canTrackCompanyTasks === true)
         || trackedPackages !== (api.user?.completedPackageTasksOnly === true))) {
      repaintActivePage();
    }
   } else await refreshVisiblePage();
  });
  refreshButton.addEventListener('click',async ()=>{
   const view=document.querySelector('.view.active');
   if(!await refreshPage())return;
   announcePageRefresh();
   if(view?.id==='tasksApp'&&view.classList.contains('active')){
    repaintActivePage(true);
    return;
   }
   const localRefresh=Array.from(view?.querySelectorAll('button')||[]).find(button=>
    !button.disabled&&visible(button)&&button.textContent.trim()==='تحديث');
   if(view?.classList.contains('active')&&localRefresh){
    replaying=true;
    try{localRefresh.click();}finally{replaying=false;}
   }else repaintActivePage(true);
  });
  document.addEventListener('click',async event=>{
   const button=event.target.closest?.('button');
   if(!button||button===refreshButton||replaying||!api.user||button.textContent.trim()!=='تحديث')return;
   event.preventDefault();event.stopImmediatePropagation();
   if(!await refreshPage()||!button.isConnected)return;
   replaying=true;
   try{button.click();}finally{replaying=false;}
   announcePageRefresh();
  },true);
  document.addEventListener('mosh:refreshed',()=>{try{if(typeof renderDashboard==='function')renderDashboard();}catch(_){}});
  if(api.user)watchSession();
  else document.addEventListener('mosh:login-complete',watchSession,{once:true});
 }
 function lockWorkspace(){
  window.MoshBoot9?.waitForLogin?.();
  document.documentElement.classList.add('mosh-booting');
  const shell=document.getElementById('appShell');
  shell?.setAttribute('inert','');
  shell?.style?.setProperty('display','none','important');
  for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
  if(entry&&form&&retry){
   showEntryPhase('failed');
   retry.hidden=false;
   document.body.append(entry);
  }
 }
 function reloadSalesCustomers(){
  // Keep the authenticated tab, but drop the entire old projection (including
  // open quotes, dialogs and undo history). Never flush an editor on revocation.
  reloadingSalesCustomers=true;
  try{sessionStorage.setItem(reloadKey,String(api.user.id));}catch(_){}
  lockWorkspace();
  // Leave the retry button available if the browser interrupts navigation.
  say('تغيّر العملاء الموكّلون إليك. جارٍ تحديث مساحة العمل…',false,'Your assigned customers changed. Refreshing your workspace…');
  location.reload();
 }
 function endSession(event){
  const frozen=event.detail?.reason==='frozen';
  const changed=event.detail?.reason==='account_changed';
  api.user=null;
  lockWorkspace();
  if(entry&&form&&retry){
   const label='العودة لتسجيل الدخول';
   if(window.MoshLanguage)window.MoshLanguage.setText(retry,label,'Back to sign in');
   else retry.textContent=label;
   if(changed)say('تغيّر الحساب المسجّل دخوله في هذا المتصفح.',true,'The signed-in account changed in this browser.');
   else say(frozen?'تم تجميد حسابك. تواصل مع الموارد البشرية.':'انتهت جلسة الدخول. أعد تسجيل الدخول.',true);
   retry.focus();
  }
  if(!entry||!form||!retry)location.reload();
 }
 function watchSession(){
  if(!api.user)return;
  try{sessionStorage.setItem(reloadKey,String(api.user.id));}catch(_){}
  const lifetime=new AbortController();
  const options={signal:lifetime.signal};
  const maxIdle=4*60*60*1000;
  let timer,checking=false,deadline=Date.now()+maxIdle,lastSignal=0,reporting=false;
  function stop(){clearTimeout(timer);lifetime.abort();}
  function updateDeadline(response,startedAt){
   if(Number.isFinite(response?.idleSeconds)){
    deadline=startedAt+Math.min(maxIdle,Math.max(0,response.idleSeconds)*1000);
   }
  }
  function lockIfExpired(){
   if(Date.now()<deadline||lifetime.signal.aborted)return false;
   document.dispatchEvent(new CustomEvent('mosh:session-expired',{detail:{reason:'expired'}}));
   return true;
  }
  // Only deliberate interactions in a visible workspace renew the server's
  // idle deadline. Polling, timers, and programmatic clicks never count.
  async function activity(event){
   if(!event.isTrusted||document.visibilityState!=='visible'||navigator.onLine===false||!api.user||reporting||lifetime.signal.aborted)return;
   if(Date.now()>=deadline){void check();return;}
   if(Date.now()-lastSignal<15000)return;
   const account=api.user.id,at=Date.now();
   lastSignal=at;reporting=true;
   try{
    const result=await api.request('/auth/activity',{...options,method:'POST',timeoutMs:4500});
    if(!lifetime.signal.aborted&&api.user?.id===account)updateDeadline(result,at);
   }catch(_){lockIfExpired();}
   finally{reporting=false;}
  }
  const gestures=['pointerdown','keydown','input','wheel','touchstart'];
  for(const name of gestures){
   document.addEventListener(name,activity,{...options,capture:true,passive:true});
  }
  // Input in a same-origin iframe does not bubble to the parent. Only a
  // live, authorized board frame can supply activity, never its polling.
  const watched=new WeakSet();
  function watchBoards(frame){
   if(frame?.id!=='salesBoardsWorkspace'||!window.MoshSalesBoards?.ownsFrame(frame.contentWindow))return;
   const child=frame.contentDocument;
   if(!child||watched.has(child))return;
   watched.add(child);
   const relay=event=>{
    if(!lifetime.signal.aborted&&frame.contentDocument===child&&window.MoshSalesBoards?.ownsFrame(frame.contentWindow))
     return activity(event);
   };
   // Bound to the child document so closing a frame releases its listeners.
   for(const name of gestures)child.addEventListener(name,relay,{capture:true,passive:true});
  }
  document.addEventListener('load',event=>watchBoards(event.target),{...options,capture:true});
  watchBoards(document.getElementById('salesBoardsWorkspace'));
  function schedule(){
   if(!lifetime.signal.aborted&&api.user)timer=setTimeout(check,2000);
  }
  async function check(){
   const account=api.user;
   if(lifetime.signal.aborted||!account||checking)return;
   clearTimeout(timer);
   if(navigator.onLine===false){if(!lockIfExpired())schedule();return;}
   checking=true;
   try{
    const at=Date.now();
    const status=await api.request('/auth/session?idle=1',{...options,cache:'no-store',timeoutMs:4500});
    if(lifetime.signal.aborted||api.user?.id!==account.id)return;
    const changed=status?.authenticated===true&&status.accountId&&String(status.accountId)!==String(account.id);
    if(status?.authenticated===false||changed){
     document.dispatchEvent(new CustomEvent('mosh:session-expired',{detail:{reason:changed?'account_changed':status.frozen?'frozen':'expired'}}));
    }else if(status?.authenticated===true){
     updateDeadline(status,at);
     if(!lockIfExpired()&&String(status.accountId)===String(account.id)){
      api.checkSalesCustomerRevision(status.salesCustomerRevision);
     }
    }
   }catch(_){
    lockIfExpired();
   }finally{
    checking=false;
    schedule();
   }
  }
  document.addEventListener('mosh:session-expired',stop,options);
  document.addEventListener('mosh:logout-complete',stop,options);
  document.addEventListener('mosh:sales-customers-changed',stop,options);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')void check();},options);
  window.addEventListener('focus',check,options);
  window.addEventListener('online',check,options);
  schedule();
 }
 function failed(error){
  window.MoshBoot9?.waitForLogin?.();
  showEntryPhase(sessionReady&&!accountChosen&&!api?.status?.setupRequired?'signin':'failed');
  say(error?.message||'تعذر الاتصال. أعد المحاولة.',true,error?.interfaceEnglish);
  if(retry)retry.hidden=false;
  if(submit)submit.disabled=!sessionReady;
 }
 function updateLoginRetry(){
  clearTimeout(loginRetryTimer);
  const seconds=Math.ceil((loginRetryAt-Date.now())/1000);
  if(seconds<=0){
   loginRetryAt=0;
   if(submit)submit.disabled=running||!sessionReady;
   say('انتهت مهلة الانتظار. يمكنك تسجيل الدخول الآن.');
   return;
  }
  if(submit)submit.disabled=true;
  if(retry)retry.hidden=true;
  say('تم إيقاف محاولات الدخول مؤقتاً. يمكنك المحاولة بعد '+seconds+' ثانية.',false,'Sign-in attempts are paused. Try again in '+seconds+(seconds===1?' second.':' seconds.'));
  loginRetryTimer=setTimeout(updateLoginRetry,Math.min(1000,loginRetryAt-Date.now()));
 }
 async function checkSession(){if(running)return;running=true;sessionReady=false;showEntryPhase('checking');if(submit)submit.disabled=true;if(retry)retry.hidden=true;say('جارٍ التحقق من الجلسة…');
  try{
   if(!api)throw new Error('تعذر تحميل الاتصال بالتطبيق.');
   const verified=await request('/auth/status');
   if(verified.authenticated&&!verified.accountId){
    const current=await request('/auth/session');
    verified.authenticated=!!(current?.authenticated&&current.accountId);
    verified.accountId=verified.authenticated?current.accountId:null;
    if(verified.welcomeAccountId!==verified.accountId)verified.welcomeAccountId=null;
   }
   api.status=verified;sessionReady=true;
   const accountId=String(verified.accountId??'');
   const expected=chosenAccountId||String(window.MoshUiUpdates?.resume?.id??'')||miniPanelAccount()||tabAccount;
   accountChosen=!!(verified.authenticated&&accountId&&expected===accountId);
   if(accountChosen){chosenAccountId=accountId;await startWorkspace();}
   else if(verified.setupRequired)await startWorkspace();
   else{clearTabAccount();api.user=null;api.status={...verified,authenticated:false,accountId:null,welcomeAccountId:null};showEntryPhase('signin');window.MoshBoot9?.waitForLogin?.();say('أدخل بيانات الحساب الذي تريد استخدامه للمتابعة.');
    await presentLogin(verified.authenticated?accountId:'');
    submit.disabled=false;performance.mark('mosh36-login-visible');}
  }catch(error){failed(error);}finally{running=false;}
 }
 function miniPanelAccount(){
  try{
   // The work panel can only inherit the live workspace that opened it.
   if(window.name==='MOSH_MINI_R18'&&new URLSearchParams(location.search).get('moshMini')==='1'
      &&window.opener?.MoshMini18?.ownsPopup?.(window))return String(window.opener.MoshApi?.user?.id??'');
  }catch(_){}
  return '';
 }
 if(form)form.addEventListener('submit',async event=>{event.preventDefault();if(running||loginRetryAt>Date.now()||!sessionReady||modulesStarted)return;for(const input of credentials)if(!input.value)input.readOnly=false;if(!form.reportValidity())return;running=true;credentialRejected=false;submit.disabled=true;if(retry)retry.hidden=true;say('جارٍ تسجيل الدخول…');
  showPassword(false);
  const username=form.elements.username.value.trim(),password=form.elements.password.value,rememberName=!!remember?.checked;
  form.elements.password.value='';
  try{
   if(offered){
    const target=offered;
    const verified=await request('/auth/status',{cache:'no-store'});
    const live=await liveName(target.id);
    if(offered!==target||!quick.checked||!rememberName||target.name!==username||live!==username||
       !verified.authenticated||String(verified.accountId)!==target.id){
     clearOffer();credentials[1].focus();return;
    }
    api.status=verified;accountChosen=true;chosenAccountId=target.id;
    share(target.id,username);clearCredentials();
    await startWorkspace();return;
   }
   const {user}=await request('/auth/login',{method:'POST',body:{username,password}});
   if(!user?.id)throw new Error('تعذّر تأكيد الحساب بعد تسجيل الدخول.');
   loginNames?.save(username,rememberName);
   channel?.postMessage({type:'stop'});
   if(rememberName&&quick?.checked)share(user.id,username);
   clearCredentials();accountChosen=true;chosenAccountId=String(user.id);
   api.status={...api.status,authenticated:true,accountId:user.id,welcomeAccountId:user.welcomeAcknowledgedAt?null:user.id};
   await startWorkspace();
  }
  catch(error){
   if(offered)clearOffer();
   if(error.status===429&&!accountChosen){
    loginRetryAt=error.retryAt>Date.now()?error.retryAt:Date.now()+60000;
    updateLoginRetry();
   }else if(!accountChosen&&(error.status===401||error.status===422)){
    credentialRejected=true;
    const passwordInput=form.elements.password;
    passwordInput.value='';
    say('اسم المستخدم أو كلمة المرور غير صحيحة. تأكّد من البيانات وحاول مرة ثانية.',true,'The username or password is incorrect. Check your details and try again.');
    passwordInput.focus();
   }else failed(error);
  }
  finally{running=false;if(!modulesStarted)submit.disabled=!sessionReady||loginRetryAt>Date.now();}
 });
 if(retry)retry.addEventListener('click',()=>{if(modulesStarted){location.reload();return;}void checkSession();});
 await checkSession();
})();
