/* MOSH Workdesk R2. Central employee controls; confirmed existing /transactions.
   Historical accounting consumes optional workday data from GET /dashboard.
   No inferred attendance, browser business persistence, or optimistic counters. */
(function(){
'use strict';
const M=window.MoshWorkdayModel50,R=window.MoshReceiptModel49,A=window.MoshApi;
if(!M||!R||!A)return;
const $=id=>document.getElementById(id),arr=v=>Array.isArray(v)?v:[],txt=v=>String(v==null?'':v).trim();
const esc=v=>txt(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={play:'<path d="m8 5 11 7-11 7Z"/>',pause:'<path d="M8 5v14M16 5v14"/>',stop:'<rect x="5" y="5" width="14" height="14" rx="2"/>',cup:'<path d="M4 8h12v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4ZM16 9h2a3 3 0 0 1 0 6h-2M8 2v3M12 2v3"/>',bag:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V3h8v4M9 13h6"/>',check:'<path d="m4 12 5 5L20 6"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>'};
Object.assign(icons,{
 refresh:'<path d="M20 5v6h-6M4 19v-6h6M20 11a8 8 0 0 0-14-4M4 13a8 8 0 0 0 14 4"/>',
 history:'<path d="M3 4v6h6M3 10a9 9 0 1 1 1 7M12 7v5l3 2"/>',
 swap:'<path d="M3 7h18l-4-4M21 17H3l4 4"/>',
 list:'<path d="m3 6 2 2 4-4M12 6h9M3 13h18M3 19h18"/>',
 timer:'<path d="M10 2h4M12 9v4l3-2M18 7l2-2"/><circle cx="12" cy="14" r="8"/>',
 laptop:'<rect x="4" y="3" width="16" height="12" rx="2"/><path d="m4 15-2 5h20l-2-5"/>',
 hourglass:'<path d="M5 2h14M5 22h14M7 2v4l5 6-5 6v4M17 2v4l-5 6 5 6v4"/>',
 done:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>'
});
const labels=(source,translated)=>window.MoshLanguage?.markup(source,translated)??esc(source);
const attr=(node,name,source,translated)=>window.MoshLanguage ? window.MoshLanguage.setAttribute(node,name,source,translated) : node.setAttribute(name,source);
const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[k]+'</svg>';
const depMap={'الإدارة':'admin','الموارد البشرية':'hr','المبيعات':'sales','التسويق':'marketing','النشر':'social','قسم النشر':'social','السوشال ميديا':'social','السوشل ميديا':'social','قسم السوشال ميديا':'social','التصميم':'design','التصوير':'photo','المونتاج':'editing','الترويج':'promotion','اللوجستيات':'logistics','المشتريات':'purchases','المحاسبة':'accounting','المستودعات العامة':'warehouses','المستودعات':'warehouses','MOSH MEDIA':'platform'};
let daySnapshot=null,dayVerifiedAt=0,infoUntil=0;
// null identifies a legacy workday response. A confirmed empty board is [].
// Retain the last confirmed order during the post-transaction report read.
let confirmedSlots=null,breakSupported=false;
const heldSlots=r=>r?.mode==='break'?arr(r.breakSlots):[];
const heldSide=r=>heldSlots(r).includes('@direct');
let selected='',ownerKey='',busy=false,lastError='',info='',mounted=false,renderQueued=false,taskSig='',pickSig='',reportRequest=0,reportData=null,reportLoaded=false,reportBusy=false,reportError='',revision=0,reportTimer=0,lastReportAt=0,observed=[],lastPresence=null,reportDate='',pickerOpen=false,lastReportSig='';
const user=()=>window.MoshAuth37?.current?.()||null;
const profile=()=>window.MoshEmployeeTasks41?.profile?.()||null;
const now=()=>A.serverNow?A.serverNow():Date.now();
const zone=()=>reportData?.timeZone||daySnapshot?.timeZone||window.MOSH_COMPANY_TIME_ZONE||'Asia/Damascus';
const today=()=>M.dateKey(now(),zone());
function employee(){const p=profile(),u=user();return p?{id:String(p.id),name:p.name,employeeNo:p.employeeNo}:u?.employeeId?{id:String(u.employeeId),name:u.name||u.username}:null;}
function matchesEmployee(t,e){
 if(!t||!e||t.pendingManagerDistribution||window.MoshTaskFollowUp?.opinion?.(t))return false;
 if(window.MoshSocialSubtask?.shared(t))return window.MoshSocialSubtask.queued(t);
 const assignedId=txt(t.assigneeId||t.assignedEmployeeId||t.assignedToId);
 if(assignedId)return assignedId===e.id||assignedId===txt(e.employeeNo);
 return txt(t.assignee)===txt(e.name);
}
function own(t){return !!user()&&matchesEmployee(t,employee());}
const taskApp=t=>depMap[txt(t?.sharedDepartment||t?.department)]||window.MoshAuth37?.departmentApp?.()||'';
function allowed(t){
 if(t?.followUp?.stage==='review'||t?.socialFlow?.stage==='requester_review')
  return own(t)&&!!window.MoshTaskFollowUp?.canTimeReview?.(t);
 if(t?.followUpWaiting||window.MoshTaskFollowUp?.decision?.(t))return false;
 const app=taskApp(t);return own(t)&&(window.MoshPersonalTask?.owns(t)||window.MoshSocialSubtask?.marketingAssignment?.(t,'status')||!!app&&['view','details','status'].every(a=>window.MoshAuth37?.canModule?.(app,a)));
}
function rows(){
 const e=user()&&employee();
 return e?arr(state.salesTasks).filter(t=>matchesEmployee(t,e)&&['new','active','review'].includes(R.category(t))):[];
}
const myShare=t=>window.MoshSocialSubtask?.myShare?.(t);
const workState=t=>myShare(t)?.state??t?.employeeState;
function timingFor(t,at){
 const share=myShare(t);
 return M.taskTiming(share?{employeeState:share.state,workTiming:share.timing}:t,at);
}
function running(tasks=rows()){
 const live=tasks.filter(t=>t.status==='in_progress'&&workState(t)==='working');
 if(confirmedSlots){
  const rank=t=>{const i=confirmedSlots.indexOf(String(t.id));return i<0?3:i;};
  live.sort((a,b)=>rank(a)-rank(b));
 }
 return live;
}
function slotsFor(live,record){
 const ids=live.map(t=>String(t.id));
 if(record?.directWork)ids.push('@direct');
 return [...new Set([...(confirmedSlots||[]).filter(id=>ids.includes(id)),...ids])];
}
function slotTotals(account,id,record){
 if(!account)return null;
 id=String(id);
 // Each side assignment reuses the same slot identifier. A new assignment
 // must not inherit the time of another one finished earlier in the day.
 const since=M.epoch(record?.directWorkFirstAt||record?.directWorkAt);
 const matches=row=>id==='@direct'?row.kind==='direct'&&(!Number.isFinite(since)||row.start>=since)
  :row.kind==='task'&&String(row.taskId)===id;
 const elapsed=items=>items.reduce((ms,row)=>ms+(matches(row)?row.end-row.start:0),0);
 return {focus:elapsed(account.segments),back:elapsed(account.background)};
}
function boardState(){
 resetOwner();
 const records=rows(),record=presence().record,at=now();
 const slots=slotsFor(running(records),record);
 const day=daySnapshot?.date===today()?daySnapshot:null;
 const account=day&&confirmedSlots?report():null;
 const breakSlots=heldSlots(record).filter(id=>id==='@direct'||records.some(t=>String(t.id)===id&&workState(t)==='paused'));
 return {supported:confirmedSlots!==null,slots,breakSlots,presence:record,now:at,rows:records,
  timingFor:t=>timingFor(t,at),workState,day,account,canStart,
  slotMs:id=>slotTotals(account,id,record),error:lastError};
}
function primaryMs(s,account,record){
 if(!confirmedSlots||!['direct','task'].includes(s.kind))return null;
 if(!daySnapshot||s.timerIssue)return NaN;
 const id=s.kind==='direct'?'@direct':s.task.id;
 return slotTotals(account,id,record).focus;
}
function publishBoard(){document.dispatchEvent(new CustomEvent('mosh:board-render'));}
function find(id){return arr(state.salesTasks).find(t=>String(t.id)===String(id));}
function presence(snapshot=state){
 const e=employee();if(!e)return {id:'',record:null};
 const map=snapshot.workEvidence||{},id='id:'+e.id;
 if(map[id])return {id,record:map[id]};
 const entries=Object.entries(map).filter(([k,r])=>String(r?.employeeId||'')===e.id||k==='name:'+txt(e.name).toLowerCase());
 return entries.length===1?{id:entries[0][0],record:entries[0][1]}:{id,record:null};
}
function presenceActivity(r){
 if(r?.mode==='break')return {kind:'break',start:M.epoch(r.breakAt)};
 if(r?.mode==='active'&&r.directWork)return {kind:'direct',start:M.epoch(r.directWorkAt)};
 if(r?.mode==='active'&&r.noWork)return {kind:'no_work',start:M.epoch(r.noWorkAt)};
 return {kind:'none',start:NaN};
}
function observePresence(){
 const e=employee(),p=presence(),r=p.record;if(!e)return;
 const current=r?{...presenceActivity(r),version:r._version,id:p.id}:null;
 if(lastPresence&&current&&lastPresence.version!==current.version&&
    (lastPresence.kind!==current.kind||lastPresence.start!==current.start)){
  const end=M.epoch(r.updatedAt),start=lastPresence.start;
  if(lastPresence.kind!=='none'&&Number.isFinite(start)&&Number.isFinite(end)&&end>=start)observed.push({id:'observed:'+lastPresence.id+':'+lastPresence.version,kind:lastPresence.kind,startAt:start,endAt:end});
 }
 lastPresence=current;
}
function checkedStatus(s){
 if(!['task','direct','break','no_work'].includes(s.kind))return s;
 if(s.kind==='task'){
  const time=timingFor(s.task,now());
  return {...s,since:time.startAt,elapsedMs:time.totalElapsedMs,timerHistory:time.valid&&s.task?.workTiming?.historyIncomplete?'المعروض هو وقت التنفيذ المسجّل. توجد فترة قديمة ناقصة محفوظة للمراجعة؛ لم نُخمّن مدتها.':'',timerIssue:time.valid?'':'توقيت المهمة بحاجة إلى مراجعة: '+time.issues.join(' ')+' البصمة لا تمنع تنفيذ المهمة؛ يلزم توقيت محفوظ من الخادم.'};
 }
 const a=M.epoch(s.since),n=now(),elapsed=M.elapsed(a,n,M.LIVE_LIMIT);
 if(Number.isFinite(elapsed))return {...s,since:a,elapsedMs:elapsed,timerIssue:''};
 const what=s.kind==='direct'?'المهمة الجانبية':s.kind==='break'?'الاستراحة':'حالة عدم وجود عمل';
 const reason=!Number.isFinite(a)?'وقت البداية غير موجود أو غير صالح':a>n+2000?'وقت البداية لاحق لوقت الخادم':'جلسة مفتوحة لأكثر من ٢٤ ساعة وتحتاج مراجعة';
 return {...s,since:NaN,elapsedMs:NaN,timerIssue:'توقيت '+what+' بحاجة إلى مراجعة: '+reason+'. حدّث البيانات؛ لن نعرض وقتاً مخمّناً أو نصفر السجل.'};
}
const readyLabel=['بانتظار بدء مهمة','Waiting to start a task'];
const readyHint=['ابدأ مهمة أو حدّد حالتك','Start a task or update your status'];
function currentStatus(t=running()[0]){
 const r=presence().record,at=now();
 if(r?.mode==='break')return {kind:'break',label:'أنا باستراحة',since:M.epoch(r.breakAt),note:'المهمة متوقفة مؤقتاً؛ استئناف المهمة ينهي الاستراحة.'};
 if(r?.mode==='active'&&r.directWork&&(!confirmedSlots||!t||confirmedSlots[0]==='@direct'))return {kind:'direct',label:'أُنجز مهمة جانبية',since:M.epoch(r.directWorkAt),note:M.hasDirectAssignment(r)?'عند الإنهاء سجّل ما أنجزته.':'عند الإنهاء سجّل ما أنجزته ومن كلّفك به.'};
 if(r?.mode==='active'&&r.noWork)return {kind:'no_work',label:'لا يوجد عمل لدي',since:M.epoch(r.noWorkAt),note:'مدة مستقلة مسجلة، وليست وقت تنفيذ مهمة.'};
 if(t)return {kind:'task',label:'أنا أُنجز',since:timingFor(t,at).startAt,task:t,note:[t.customer,'إجمالي التنفيذ — الجلسات السابقة والحالية'].filter(Boolean).join(' · ')};
 if(daySnapshot?.date===today()){
  const d=report(),last=d.segments.at(-1);
  if(d.wasteKnown&&last?.kind==='waste'&&last.end>=at-2000&&(d.live||r?.mode==='active')){
   return {kind:r?.mode==='active'?'ready':'off',label:r?.mode==='active'?readyLabel[0]:r?.endedAt?'انتهيت من العمل اليوم':'لا يوجد نشاط مسجّل',since:last.start,note:'تُحتسب هذه الفترة وقتاً مهدوراً لعدم تسجيل نشاط أثناء الدوام.'};
  }
 }
 if(!r||r.mode==='off')return {kind:'off',label:r?.endedAt?'انتهيت من العمل اليوم':'لم أبدأ العمل بعد',since:NaN,note:'البصمة لتسجيل الحضور. يبدأ وقت التنفيذ عند بدء المهمة.'};
 return {kind:'ready',label:readyLabel[0],since:NaN,note:readyHint[0]};
}
function resetOwner(){const k=String(user()?.id||'');if(k===ownerKey)return;$('wd50LogDialog')?.close();showPicker(false);if($('wd50Search'))$('wd50Search').value='';dayPrompt=null;ownerKey=k;selected='';observed=[];lastPresence=null;reportData=null;daySnapshot=null;confirmedSlots=null;breakSupported=false;dayVerifiedAt=0;reportLoaded=false;reportError='';lastError='';info='';reportDate='';reportRequest++;reportBusy=false;lastReportAt=0;taskSig='';pickSig='';}
// Day controls reflect the confirmed state. Only perform() writes a transition.
let dayPrompt=null;
const dayConfirmed=Symbol('confirmed end of workday');
function dayHeader(){
 return '<section class="wd06-day" aria-labelledby="wd06DayTitle"><div class="wd-today-head">'+
  '<h3 id="wd06DayTitle">'+icon('bag')+labels('عملي اليوم','My work today')+'</h3>'+
  '<div id="wdTodayMain">'+
    '<div id="wd50Status"><div class="wd-now" role="status" aria-live="polite"><div id="wdTodayState"></div>'+
    '<strong id="wd50StatusLabel"></strong><div id="wd50StatusNote"></div></div>'+
    '<div id="wdTodayTime"><div>'+icon('timer')+'<span id="wdTimeTitle"></span></div><bdi id="wd50StatusTimer" dir="ltr" role="timer"></bdi></div></div>'+
    '<div id="wdTodayActions" role="group">'+
    '<button id="wdTodayChange" type="button" popovertarget="wdTodayMenu" aria-expanded="false" aria-controls="wdTodayMenu">'+labels('تغيير حالتي','Change status')+
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>'+
    '<div id="wdTodayMenu" popover="auto">'+['work_start','direct_start','direct_end','break','no_work','work_end'].map(k=>'<button type="button" data-wd50-day="'+k+'" hidden></button>').join('')+
    '<button type="button" data-wd-today="resume" hidden></button></div></div></div>'+
  '<div class="wd-day-tools" role="group"><button type="button" data-wd-today="log" aria-haspopup="dialog">'+icon('history')+labels('سجل اليوم','Today’s log')+'</button>'+
   '<button type="button" data-wd50-refresh>'+icon('refresh')+'</button></div></div>'+
  '<div id="wdTodayPrompt" hidden></div>';
}
function installDayMenu(menu,toggle){
 if(!menu.showPopover){menu.removeAttribute('popover');return;}
 // A top-layer menu stays clear of the dashboard's scrolling and clipping containers.
 const hide=()=>menu.hidePopover();
 menu.addEventListener('beforetoggle',event=>{
  const opening=event.newState==='open';
  toggle.setAttribute('aria-expanded',String(opening));
  if(!opening)return;
  const rect=toggle.getBoundingClientRect(),width=Math.min(222,innerWidth-16);
  const left=rect.left+rect.width/2-(getComputedStyle(toggle).direction==='rtl'?width:0);
  const above=rect.top,below=innerHeight-rect.bottom,flip=below<220&&above>below;
  Object.assign(menu.style,{
   width:width+'px',left:Math.max(8,Math.min(left,innerWidth-width-8))+'px',
   top:flip?'auto':rect.bottom+6+'px',bottom:flip?innerHeight-rect.top+6+'px':'auto',
   maxHeight:Math.max(0,(flip?above:below)-14)+'px'
  });
 });
 menu.addEventListener('toggle',event=>{
  if(event.newState!=='open')return;
  const events=new AbortController(),signal=events.signal;
  menu.addEventListener('beforetoggle',()=>events.abort(),{once:true,signal});
  document.addEventListener('scroll',ev=>{if(ev.target!==menu)hide();},{capture:true,signal});
  window.addEventListener('resize',hide,{signal});
  for(const name of ['mosh:section-enter','mosh:logout-complete','mosh:session-expired'])document.addEventListener(name,hide,{signal});
 });
 $('wdTodayActions').addEventListener('keydown',event=>{
  if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return;
  if(!menu.matches(':popover-open')){
   if(event.target!==toggle)return;
   menu.showPopover();
  }
  const buttons=[...menu.querySelectorAll('button:enabled:not([hidden])')];
  if(!buttons.length)return;
  event.preventDefault();
  const index=buttons.indexOf(document.activeElement);
  const next=event.key==='Home'?0:event.key==='End'?buttons.length-1:
   event.key==='ArrowDown'?index+1:(index<0?buttons.length:index)-1;
  buttons[(next+buttons.length)%buttons.length].focus();
 });
}
function canStart(t){
 if(myShare(t))return own(t)&&workState(t)!=='working';
 if(window.MoshTaskFollowUp?.canTimeReview?.(t)&&workState(t)==='new')return own(t);
 return !!t&&t.status==='in_progress'&&['received','paused'].includes(workState(t))&&R.category(t)==='active'&&
  t.keyAccountFlow?.status!=='pending'&&allowed(t)&&(!window.MoshSocialSubtask?.handoffOnly?.(t)||!!window.MoshTaskFollowUp?.canTimeReview?.(t));
}
function breakTask(r){
 if(r?.mode!=='break'||!r.pausedTaskId)return null;
 const t=find(r.pausedTaskId);
 return canStart(t)&&workState(t)==='paused'&&!R.label(t).includes('بانتظار البدء')?t:null;
}
function dayContext(){
 const r=presence().record;
 return JSON.stringify([user()?.id,employee()?.id,r?.mode,r?.noWork,r?.directWork,r?.directWorkAt,r?.pausedTaskId,r?._version,running().map(t=>[t.id,t._version])]);
}
function dayButtons(kind,resume,ended){
 const work=(ar,en)=>['work_start','laptop',ar,en];
 const rest=['break','cup','بدء الاستراحة','Start break'];
 const direct=['direct_start','bag','أُنجز مهمة جانبية','Start a side task'];
 const wait=['no_work','hourglass','لا يوجد عمل لدي','I have no work'];
 const end=['work_end','done','انتهيت من العمل اليوم','I’m done for today'];
 switch(kind){
  case 'task':
  case 'ready':return [direct,rest,wait,end];
  case 'direct':return [['direct_end','stop','إنهاء المهمة الجانبية','End side task'],rest,wait,end];
  case 'break':return resume?
   [['resume','play','استئناف مهمتي','Resume my task'],work('إنهاء الاستراحة فقط','End break only'),direct,end]:
   [work('إنهاء الاستراحة','End break'),direct,wait,end];
  case 'no_work':return [work('إنهاء الانتظار','End waiting'),direct,rest,end];
  default:return [ended?work('العودة إلى العمل','Return to work'):work('بدء يوم العمل','Start workday')];
 }
}
function renderDay(s,r,e,account){
 const root=$('wd50Status'),actions=$('wdTodayActions'),paused=breakTask(r);
 const menu=$('wdTodayMenu'),toggle=$('wdTodayChange');
 const endAt=M.epoch(r?.endedAt),ended=s.kind==='off'&&Number.isFinite(endAt)&&M.dateKey(endAt,zone())===today();
 const uncovered=['ready','off'].includes(s.kind)&&Number.isFinite(s.since);
 const blocked=busy||A.workdeskUncertain()||!e;
 const holding=heldSlots(r).length>0;
 const layout=JSON.stringify([s.kind,!!paused,ended,A.directWorkEnabled===true,!!r?.directWork,confirmedSlots!==null,holding]);
 if(actions.dataset.layout!==layout){
  if(!actions.dataset.layout)installDayMenu(menu,toggle);
  menu.hidePopover?.();
  actions.dataset.layout=layout;
  for(const b of actions.querySelectorAll('[data-wd50-day],[data-wd-today]'))b.hidden=true;
  // Keep the immediate start or resume action in reach. Each command has a single button.
  dayButtons(r?.directWork?'direct':s.kind,paused,ended).forEach(([key,symbol,ar,en])=>{
   // With the board installed, the only entry in this workspace is + Side task.
   if(key==='direct_start'&&(confirmedSlots!==null||A.directWorkEnabled!==true))return;
   if(holding&&key==='no_work')return;
   const b=actions.querySelector('[data-wd50-day="'+key+'"],[data-wd-today="'+key+'"]');
   b.innerHTML=icon(symbol)+labels(ar,en);
   const primary=key==='resume'||key==='direct_end'||(key==='work_start'&&!paused);
   b.className=primary?'wd-primary':key==='work_end'?'wd-end':'';
   b.hidden=false;
   if(primary)toggle.before(b);else menu.appendChild(b);
  });
  toggle.hidden=s.kind==='off'||!menu.showPopover;
  root.dataset.kind=s.kind;
  actions.dataset.kind=s.kind;
 }
 if(blocked)menu.hidePopover?.();
 for(const b of actions.querySelectorAll('button'))b.disabled=blocked||b.hidden;
 let stateText,title=['',''],note=[],durationTitle,value=M.duration(s.elapsedMs);
 if(s.kind==='task'){
  stateText=['أنا أُنجز','I’m working on a task'];
  durationTitle=myShare(s.task)?['وقت حصتي','My time']:['وقت التنفيذ','Task time'];
 }else if(s.kind==='break'){
  stateText=['أنا باستراحة','I’m on a break'];
  if(paused){
   title=[paused.title||'مهمة',paused.title||'Task'];
   const timing=timingFor(paused,now());
   if(timing.valid){
    const time=M.duration(timing.totalElapsedMs);
    note=['توقّف عدّاد المهمة عند \u2066'+time+'\u2069','Task timer paused at '+time];
   }else note=['توقيت المهمة غير متاح','Task time unavailable'];
  }
  durationTitle=['مدة الاستراحة','Break time'];
 }else if(s.kind==='direct'){
  stateText=['أُنجز مهمة جانبية','Working on a side task'];
  durationTitle=['مدة المهمة الجانبية','Side task time'];
 }else if(s.kind==='no_work'){
  stateText=['لا يوجد عمل لدي','I have no work'];
  durationTitle=['مدة الانتظار','Waiting time'];
 }else if(s.kind==='ready'){
  stateText=readyLabel;
  note=readyHint;
 }else if(ended){
  stateText=['انتهيت من العمل اليوم','I’m done for today'];
  note=['بصمة الخروج تُسجّل بشكل منفصل.','Clock out separately.'];
  durationTitle=['وقت الإنهاء','End time'];value=clock(endAt).slice(0,5);
 }else{
  stateText=['لم أبدأ العمل بعد','I haven’t started work yet'];
  note=['بصمة الحضور تُسجّل بشكل منفصل.','Clock in separately.'];
 }
 const focused=primaryMs(s,account,r);
 if(focused!==null){
  durationTitle=['الوقت الأساسي اليوم','Primary time today'];
  value=M.duration(focused);
 }
 if(uncovered){
  note=s.kind==='ready'?[readyHint[0]+'. تُحتسب هذه الفترة وقتاً مهدوراً.',readyHint[1]+'. This period counts as idle time.']:[s.note];
  durationTitle=['وقت غير مسجّل','Unlogged time'];value=M.duration(M.elapsed(s.since,now()));
 }
 updateText('wdTodayState',...stateText);updateText('wd50StatusLabel',...title);$('wd50StatusLabel').hidden=!title[0];
 updateText('wd50StatusNote',...(note.length?note:['']));$('wd50StatusNote').hidden=!note.length;
 $('wdTodayTime').hidden=!durationTitle;
 if(durationTitle)updateText('wdTimeTitle',...durationTitle);
 updateText('wd50StatusTimer',value);
 attr($('wd50StatusTimer'),'aria-label',...(s.timerIssue?['الوقت غير متاح — بحاجة إلى مراجعة','Time unavailable — review needed']:durationTitle||['مدة الحالة الحالية','Current duration']));
 if(dayPrompt&&(blocked||dayPrompt.context!==dayContext()))dayPrompt=null;
 $('wdTodayMain').hidden=!!dayPrompt;$('wdTodayPrompt').hidden=!dayPrompt;
 if(!dayPrompt&&$('wdTodayPrompt').firstChild)$('wdTodayPrompt').replaceChildren();
}
function openDayPrompt(kind,trigger){
 const active=running()[0],box=$('wdTodayPrompt');
 const button=(key,ar,en,style='')=>'<button type="button" class="'+style+'" data-wd-today="'+key+'">'+labels(ar,en)+'</button>';
 dayPrompt={kind,trigger,context:dayContext()};
 const end=kind==='end';
 const question=end?labels('هل انتهيت من العمل اليوم؟','End the workday?'):labels('بدء انتظار مهمة جديدة؟','Start waiting for a task?');
 const note=end?labels('ستتوقّف المهام النشطة مؤقتاً من دون تسليمها. بصمة الخروج تُسجّل بشكل منفصل.','Active tasks will pause without being submitted. Clock out separately.'):
  running().length>1?labels('ستتوقّف جميع المهام النشطة مؤقتاً ويبدأ عدّاد الانتظار.','All active tasks will pause and the waiting timer will start.'):
  active?labels('سيتوقّف توقيت «'+active.title+'» ويبدأ عدّاد الانتظار.','The timer for “'+active.title+'” will pause and waiting time will start.'):
  labels('ستنتهي الاستراحة ويبدأ عدّاد الانتظار.','Your break will end and waiting time will start.');
 box.innerHTML='<div role="status"><strong>'+question+'</strong><p>'+note+'</p></div><div class="wd-confirm-actions">'+
  button('cancel','إلغاء','Cancel')+(end?button('confirm','تأكيد إنهاء اليوم','Confirm end of workday','wd-danger'):button('confirm','بدء الانتظار','Start waiting','wd-primary'))+'</div>';
 $('wdTodayMain').hidden=true;box.hidden=false;
 box.querySelector('[data-wd-today="cancel"]').focus({preventScroll:true});
}
function closeDayPrompt(){
 const previous=dayPrompt;dayPrompt=null;
 $('wdTodayPrompt').hidden=true;$('wdTodayPrompt').replaceChildren();$('wdTodayMain').hidden=false;
 if(previous?.trigger?.isConnected)previous.trigger.focus({preventScroll:true});
 else $('wdTodayActions').querySelector('button:not([hidden])')?.focus({preventScroll:true});
}
function dayAction(b){
 const key=b.dataset.wdToday||b.dataset.wd50Day;
 const menu=$('wdTodayMenu');
 const trigger=menu?.hasAttribute('popover')&&menu.contains(b)?$('wdTodayChange'):b;
 menu?.hidePopover?.();
 if(key==='log')return showLog();
 if(key==='cancel')return closeDayPrompt();
 if(b.disabled||busy||A.workdeskUncertain()||!employee())return;
 if(dayPrompt&&dayPrompt.context!==dayContext()){closeDayPrompt();render();return;}
 if(key==='work_end'&&!presence().record?.directWork&&!heldSide(presence().record))return openDayPrompt('end',trigger);
 if(key==='no_work'&&(running().length||presence().record?.mode==='break'))return openDayPrompt('wait',trigger);
 if(key==='confirm'&&dayPrompt){
  const kind=dayPrompt.kind;closeDayPrompt();
  if(kind==='end')return perform('work_end',null,dayConfirmed);
  if(kind==='wait')return perform('no_work');
 }else if(key==='resume'){
  const t=breakTask(presence().record);
  if(dayPrompt)closeDayPrompt();
  if(canStart(t))return taskAction('start',t.id);
  render(true);
 }else if(b.dataset.wd50Day)return perform(key);
}
function mount(){
 const card=$('workProofBar');if(!card||!user())return false;
 if(card.querySelector('#wd50Panel'))return true;
 // Keep original binding nodes (hidden) so older attendance/HR renderers remain intact.
 const bindings=$('es11OriginalBindings'),oldActions=document.querySelector('#employeeSpaceV11 .es11-header-tools .es11-work-actions');
 if(oldActions&&bindings){oldActions.hidden=true;bindings.appendChild(oldActions);}
 card.classList.add('wd50-card');
 card.innerHTML='<div id="wd50Panel" dir="rtl">'+dayHeader()+
  '<details id="wd06TimeDisclosure" hidden><summary>'+icon('clock')+'<span id="wd06TimeWarningLabel"><span data-mosh-language-label="Status duration unavailable"><span data-mosh-arabic-source>مدة الحالة غير متاحة</span></span></span><span class="wd06-warning-toggle"><span data-mosh-language-label="Details"><span data-mosh-arabic-source>التفاصيل</span></span></span></summary><div id="wd50TimeWarning" class="wd50-time-warning" role="status" hidden></div></details></section><div id="wd50Notice" class="wd50-notice" role="status" hidden></div><div id="wd50Error" class="wd50-error" role="alert" hidden></div><button id="wd50Resolve" class="wd50-resolve" type="button" data-wd50-resolve hidden><span data-mosh-language-label="Verify Previous Save"><span data-mosh-arabic-source>التحقق من الحفظ السابق</span></span></button>' +
  '<section id="wdRunningTask" hidden tabindex="-1"><div id="wdRunningInfo"></div><div id="wdRunningTime"></div><div class="wd50-task-actions"></div><div class="wd-running-note"></div></section>'+
  '<section class="wd06-current" aria-label="المهمة المحدّدة" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;المهمة المحدّدة&quot;,&quot;Selected task&quot;]}">'+
  '<div class="wd50-picker"><button type="button" id="wd50PickerToggle" aria-expanded="false" aria-controls="wd50PickerList" data-wd50-picker>'+icon('swap')+'<span id="wd50PickerCaption">'+labels('تغيير المهمة','Switch task')+'</span></button>'+
  '<div id="wd50PickerList" hidden><input id="wd50Search" type="search" autocomplete="off" aria-label="بحث في مهامي" placeholder="ابحث باسم المهمة أو العميل…" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;بحث في مهامي&quot;,&quot;Search My Tasks&quot;],&quot;placeholder&quot;:[&quot;ابحث باسم المهمة أو العميل…&quot;,&quot;Search by task name or customer…&quot;]}"><div id="wd50PickerResults"></div></div></div><div id="wd50Task" class="wd50-task" tabindex="-1"></div></section>'+
  '<div class="wd50-summary"><div class="wd50-summary-title"><b><span data-mosh-language-label="Today&#39;s Work Summary"><span data-mosh-arabic-source>ملخص وقت العمل اليوم</span></span></b><small id="wd50ReportState"><span data-mosh-language-label="Loading log…"><span data-mosh-arabic-source>جارٍ تحميل السجل…</span></span></small></div><div class="wd50-metrics">'+[['task','تنفيذ المهام'],['direct','مهمة جانبية'],['break','استراحة'],['no_work','لا يوجد عمل'],['waste','وقت مهدور غير مسجّل']].map(([k,t])=>'<div class="wd50-metric" data-kind="'+k+'"><span>'+labels(t,k==='direct'?'Side task':undefined)+'</span><bdi dir="ltr" id="wd50Total_'+k+'">—</bdi></div>').join('')+'</div><div id="wd50Review" class="wd50-review" hidden></div><button type="button" class="wd50-log-btn" data-wd50-log>'+icon('clock')+'<span data-mosh-language-label="Today&#39;s Log and Time Details ←"><span data-mosh-arabic-source>سجل اليوم وتفاصيل الوقت ←</span></span></button><small class="wd50-rule"><span data-mosh-language-label="Breaks and time with no work are separate from unlogged time. Each minute is counted once."><span data-mosh-arabic-source>الاستراحة وعدم وجود عمل منفصلان عن الوقت غير المسجّل. لا تُحتسب الدقيقة مرتين.</span></span></small></div></div>';
 const refresh=card.querySelector('[data-wd50-refresh]');
 attr($('wdTodayActions'),'aria-label','التحكّم بيوم العمل','Workday controls');
 attr(card.querySelector('.wd-day-tools'),'aria-label','السجل والتحديث','History and refresh');
 for(const name of ['title','aria-label'])attr(refresh,name,'تحديث لوحة العمل والمهام','Refresh work and tasks');
 $('wd50Search').addEventListener('input',()=>renderPicker(true));
 compactLayout();mounted=true;taskSig='';render(true);return true;
}

function compactLayout(){
 const grid=document.querySelector('#employeeSpaceV11 .es11-main-grid');
 if(!grid)return;grid.classList.add('wd51-grid');
 const panel=$('wd50Panel'),summary=panel?.querySelector('.wd50-summary');
 if(summary){summary.id='wd51TimeSummary';summary.classList.add('wd51-time-summary');grid.appendChild(summary);}
 // Reparent existing task nodes so selection, filters and task dialogs keep their bindings.
 const current=panel?.querySelector('.wd06-current'),inbox=grid.querySelector('.es11-card.es11-task');
 if(panel&&current&&inbox){
  let body=panel.querySelector('.wd07-body');
  if(!body){body=document.createElement('div');body.className='wd07-body';current.before(body);}
  if($('wdRunningTask').parentElement!==body)body.prepend($('wdRunningTask'));
  if(current.parentElement!==body)body.appendChild(current);
  if(inbox.parentElement!==body)body.appendChild(inbox);
 }
 const attendance=grid.querySelector('.es11-attendance'),bindings=$('es11OriginalBindings');
 if(attendance&&!attendance.querySelector('#wd51PresenceTotal')&&bindings){
  const old=document.createElement('div');old.hidden=true;old.id='wd51LegacyAttendance';
  while(attendance.firstChild)old.appendChild(attendance.firstChild);bindings.appendChild(old);
  attendance.classList.add('wd51-attendance');
  attendance.innerHTML='<div class="wd51-attendance-state"><span class="wd51-punch-dot"></span><div><b id="wd51AttendanceText"><span data-mosh-language-label="Awaiting Attendance Record"><span data-mosh-arabic-source>بانتظار سجل الحضور</span></span></b><small id="wd51AttendanceHelper"><span data-mosh-language-label="From the Fingerprint Terminal"><span data-mosh-arabic-source>من البصمة</span></span></small></div></div><div class="wd51-punch"><bdi id="wd51PunchIn" dir="ltr">—</bdi><span><span data-mosh-language-label="Clock-in"><span data-mosh-arabic-source>بداية الحضور</span></span></span></div><div class="wd51-punch"><bdi id="wd51PresenceTotal" dir="ltr">—</bdi><span><span data-mosh-language-label="Time on Site So Far"><span data-mosh-arabic-source>إجمالي الحضور حتى الآن</span></span></span></div><button class="wd51-attendance-link" type="button" data-wd51-attendance><span data-mosh-language-label="Attendance Log"><span data-mosh-arabic-source>سجل الدوام</span></span> '+icon('clock')+'</button>';
 }
}
function renderAttendance(d){
 if(!$('wd51PresenceTotal'))return;
 const has=d.presenceMs>0,live=has&&d.live&&d.windows.at(-1)?.end>=now()-2000;
 updateText('wd51PunchIn',has?clock(d.windows[0].start).slice(0,5):'—');
 updateText('wd51PresenceTotal',has?M.duration(d.presenceMs):'—');
 updateText('wd51AttendanceText',d.issues.some(x=>/بصمة|حضور/.test(x))?'سجل الحضور بحاجة إلى مراجعة':live?'داخل الدوام':has?'انتهى الحضور':'لم تُسجّل بصمة');
 updateText('wd51AttendanceHelper','الوجود في الشركة · لا يساوي وقت تنفيذ المهام');
 const card=document.querySelector('.wd51-attendance');if(card)card.dataset.live=String(live);
}
window.addEventListener('click',e=>{if(e.target.closest?.('[data-wd51-attendance]')){e.preventDefault();e.stopImmediatePropagation();window.MoshEmployeeView11?.showAttendance?.();}},true);

function showPicker(open){
 const list=$('wd50PickerList'),toggle=$('wd50PickerToggle');
 pickerOpen=!!(open&&list&&toggle);
 if(!list||!toggle)return;
 list.hidden=!pickerOpen;
 toggle.setAttribute('aria-expanded',String(pickerOpen));
 updateText('wd50PickerCaption',...(pickerOpen?['إغلاق القائمة','Close list']:['تغيير المهمة','Switch task']));
 if(pickerOpen){
  $('wd50Search').value='';
  renderPicker(true);
  $('wd50Search').focus();
 }
}
function select(id){
 const t=find(id);if(!t||!own(t))return false;
 selected=String(id);showPicker(false);taskSig='';render(true);
 window.MoshTaskInbox49?.revealTask?.(selected);
 return true;
}
const taskLabel=t=>window.MoshTaskFollowUp?.label?.(t)||R.label(t);
const taskTitleHtml=t=>window.MoshTaskUI?.titleHtml?.(t)??esc(t.title||'مهمة');
function renderPicker(force=false){
 const target=$('wd50PickerResults');if(!target||!pickerOpen)return;
 const query=txt($('wd50Search')?.value).toLowerCase();const all=rows().filter(t=>R.category(t)!=='review');const matches=all.filter(t=>[t.title,t.customer,t.taskNo,t.number,window.MoshTaskUI?.numberText?.(t)].some(v=>txt(v).toLowerCase().includes(query)));
 const sig=JSON.stringify([selected,query,matches.map(t=>[t.id,t.taskNo,t.number,t.title,t.customer,t._version,t.employeeState])]);if(!force&&sig===pickSig)return;pickSig=sig;
 target.innerHTML=matches.slice(0,25).map(t=>'<button type="button" data-wd50-pick="'+esc(t.id)+'" class="'+(String(t.id)===selected?'selected':'')+'"><b>'+taskTitleHtml(t)+'</b><small>'+esc([t.customer,taskLabel(t)].filter(Boolean).join(' · '))+'</small></button>').join('')||'<p class="wd50-empty"><span data-mosh-language-label="No matching tasks."><span data-mosh-arabic-source>لا توجد مهام مطابقة.</span></span></p>';
 if(matches.length>25)target.insertAdjacentHTML('beforeend','<small><span data-mosh-language-label="The first 25 results came from"><span data-mosh-arabic-source>ظهرت أول 25 نتيجة من</span></span> '+matches.length+'<span data-mosh-language-label="Write a part of the name to narrow the search."><span data-mosh-arabic-source>؛ اكتب جزءاً من الاسم لتضييق البحث.</span></span></small>');
}
function actionButtons(t){
 if(t.followUpWaiting||R.category(t)==='opinion')return '';
 const followUp=window.MoshTaskFollowUp;
 const reviewing=followUp?.canTimeReview?.(t)&&allowed(t);
 const followActions=busy||A.workdeskUncertain()?'':followUp?.buttons?.(t)||'';
 if(followUp?.decision?.(t)&&!reviewing)return followActions;
 const social=window.MoshSocialSubtask;
 const transfer=followActions+(followActions&&!t.handoffAvailable?'':social?.button(t,'wd50-task-btn primary')||'');
 if((social?.handoffOnly(t)&&!reviewing)||(transfer&&!allowed(t)))return transfer;
 if(t.keyAccountFlow?.status==='pending')return window.MoshKeyAccountFlow?.button(t,'wd50-task-btn')||'<p class="wd50-empty">'+labels('بانتظار موافقة العميل')+'</p>';
 if(!allowed(t))return '<p class="wd50-empty"><span data-mosh-language-label="View only. This account cannot perform the task."><span data-mosh-arabic-source>للاطلاع فقط. لا يملك هذا الحساب صلاحية تنفيذ المهمة.</span></span></p>';
 if(t.status!=='in_progress')return '<p class="wd50-empty"><span data-mosh-language-label="This task is currently unavailable."><span data-mosh-arabic-source>المهمة ليست متاحة للتنفيذ حالياً.</span></span></p>';
 const cat=R.category(t),st=t.employeeState,off=busy||A.workdeskUncertain();
 const b=(k,label,style='')=>'<button type="button" class="wd50-task-btn '+style+'" data-wd50-action="'+k+'" data-task-id="'+esc(t.id)+'" '+(off?'disabled':'')+'>'+icon(k==='receive'?'check':k==='pause'?'pause':k==='finish'?'check':'play')+labels(label,label==='استلام التعديل'?'Receive revision':label==='إنهاء أو إرسال للنشر'?'Finish or send for publishing':undefined)+'</button>';
 if(reviewing&&st!=='working')return b('start',st==='paused'?'استئناف التنفيذ':'بدء التنفيذ','primary')+transfer;
 if(cat==='new')return b('receive',followUp?.receiptLabel?.(t)||'استلام المهمة',transfer?'':'primary')+transfer;
 if(cat==='review')return '<p class="wd50-empty"><span data-mosh-language-label="Awaiting manager review. Work on the task is paused."><span data-mosh-arabic-source>بانتظار مراجعة المدير؛ التنفيذ متوقف.</span></span></p>';
 if(cat!=='active')return '<p class="wd50-empty"><span data-mosh-language-label="This task is complete."><span data-mosh-arabic-source>المهمة منتهية.</span></span></p>';
 const reviewOnly=reviewing||social?.pending(t)||followUp?.requiresReview?.(t);
 const finishLabel=window.MoshTaskInbox49?.needsMarketingApproval?.(t)?'إنهاء أو إرسال للنشر':'إنهاء المهمة';
 if(st==='working')return (!M.taskTiming(t,now()).valid?b('repair_timer','استئناف التوقيت من الآن','primary'):'')+b('pause','إيقاف مؤقت')+
  (reviewOnly?transfer:followActions+b('finish',finishLabel,!followActions&&M.taskTiming(t,now()).valid?'primary':''));
 return b('start',R.label(t).includes('بانتظار البدء')?'بدء المهمة':'استئناف المهمة',transfer?'':'primary')+
  (reviewOnly?transfer:followActions+(st==='paused'&&!R.label(t).includes('بانتظار البدء')?b('finish',finishLabel):''));
}
function taskNotice(t){
 const followUpNote=window.MoshTaskFollowUp?.summary?.(t);
 return (window.MoshTaskUI?.packageRevisionHtml?.(t)||'')+
  (followUpNote?'<div class="wd50-return">'+followUpNote+'</div>':t.socialFlow?.revisionNote?'<div class="wd50-return"><b>'+labels('التعديل المطلوب','Requested changes')+'</b><p dir="auto" data-mosh-record>'+esc(t.socialFlow.revisionNote)+'</p></div>':
   t.returnedForRevision?'<div class="wd50-return"><b>'+labels('↩ مُعادة من المدير','↩ Returned by manager')+'</b><p>'+esc(R.reason(t)||'راجع ملاحظات المدير.')+'</p></div>':'');
}
// Selecting or filtering other work must never move the live clock onto that row.
function renderRunningTask(t){
 const live=$('wdRunningTask'),time=$('wdTodayTime');
 const holder=t?$('wdRunningTime'):$('wd50Status');
 if(time.parentElement!==holder)holder.append(time);
 live.hidden=!t;
 live.dataset.taskId=t?String(t.id):'';
 const number=window.MoshTaskUI?.numberText?.(t)||t?.taskNo||t?.number;
 $('wdRunningInfo').innerHTML=t?
  '<div class="wd-running-label">'+icon('timer')+labels('المهمة الحالية','Current task')+
  (number?'<bdi dir="ltr">'+esc(number)+'</bdi>':'')+'</div>'+
  '<div class="wd-running-name"><button type="button" data-wd50-details="'+esc(t.id)+'" data-mosh-record>'+esc(t.title||'مهمة')+'</button>'+
  (t.customer?'<span data-mosh-record>'+esc(t.customer)+'</span>':'')+'</div>':'';
 live.querySelector('.wd50-task-actions').innerHTML=t?actionButtons(t):'';
 live.querySelector('.wd-running-note').innerHTML=t?taskNotice(t):'';
}
function canReceive(t){
 return !!t&&t.status==='in_progress'&&R.category(t)==='new'&&allowed(t)&&!t.socialFlow&&!t.followUp&&
  !t.returnedForRevision&&t.keyAccountFlow?.status!=='pending'&&!t.followUpActions?.length;
}
function renderTask(force=false,live=currentStatus().task){
 let t=find(selected);if(!t||!own(t)){selected=String(live?.id||presence().record?.pausedTaskId||'');t=find(selected);if(t&&!own(t)){t=null;selected='';}}
 if(t&&t.id===live?.id)t=null;
 const step=window.MoshSocialSubtask?.stage(t);
 const sig=JSON.stringify([selected,live?.id,live?._version,live?.taskNo,live?.number,live?.title,live?.customer,live?.employeeState,live?.returnedForRevision,live?.socialFlow,live?.followUp,live?.followUpActions,live&&allowed(live),t?.taskNo,t?.number,t?.title,t?.customer,t?.status,t?.work_timing,t?.workTiming,t?._version,t?.employeeState,t?.returnedForRevision,t?.workChat?.at(-1)?.id,t?.workTiming?.activeStartedAt,t?.followUp,t?.followUpActions,busy,A.workdeskUncertain(),t&&allowed(t)]);
 if(!force&&sig===taskSig)return;taskSig=sig;
 renderRunningTask(live);
 $('wd50Task').dataset.empty=String(!t);
 $('wd50Task').dataset.taskId=t?String(t.id):'';
 $('wd50Task').innerHTML=t?
  '<div class="wd50-task-head"><div><button type="button" class="wd51-task-title" data-mr49-open="'+esc(t.id)+'"><b>'+taskTitleHtml(t)+'</b></button>'+
  '<div class="wd51-row-info"><small class="wd53-task-client">'+(t.customer?esc(t.customer):labels('لم يُحدَّد عميل','No customer specified'))+'</small>'+
  '<span class="wd50-task-state">'+(step?labels(...step)+(t.employeeState==='new'?'':' · '+labels(R.label(t))):labels(taskLabel(t)))+'</span></div></div>'+
  '<button type="button" class="wd50-details" data-wd50-details="'+esc(t.id)+'">'+labels('التفاصيل ←','Details →')+'</button></div>'+
  taskNotice(t)+
  '<div class="wd50-task-actions">'+actionButtons(t)+'</div>':'';
 window.MoshTaskInbox49?.renderHome?.();
}
function updateText(id,value,translated){const e=$(id);if(!e)return;if(window.MoshLanguage)window.MoshLanguage.setText(e,value,translated);else if(e.textContent!==String(value))e.textContent=value;}
function render(force=false){
 resetOwner();if(!user())return;if(!$('wd50Panel')){mount();return;}
 observePresence();const s=checkedStatus(currentStatus()),r=presence().record,e=employee(),account=report();
 renderDay(s,r,e,account);
 $('wd50TimeWarning').hidden=!(s.timerIssue||s.timerHistory);updateText('wd50TimeWarning',s.timerIssue||s.timerHistory||'');
 $('wd06TimeDisclosure').hidden=!(s.timerIssue||s.timerHistory);
 updateText('wd06TimeWarningLabel',s.timerIssue?'مدة الحالة غير متاحة':'سجل التوقيت بحاجة إلى مراجعة');
 const savedBusy=busy?'جارٍ حفظ التغييرات…':Date.now()<infoUntil?info:'';
 const note=!e?'الحساب غير مرتبط بملف موظف. يلزم ربطه لتسجيل وقت العمل.':savedBusy;
 $('wd50Notice').hidden=!note;updateText('wd50Notice',note);$('wd50Error').hidden=!lastError;updateText('wd50Error',lastError);$('wd50Resolve').hidden=!A.workdeskUncertain();$('wd50Resolve').disabled=busy;
 $('wd50PickerToggle').disabled=busy;renderTask(force,s.task||null);renderPicker();renderTotals(account);
 publishBoard();
}
function activitiesForPreview(){
 const e=employee(),n=now(),items=M.taskIntervals(arr(state.salesTasks),e,n).concat(observed),r=presence().record;
 for(const t of running()){
  const share=myShare(t);
  if(share)items.push({id:'share:'+t.id,kind:'task',taskId:String(t.id),taskTitle:t.title,taskNo:t.taskNo||t.number,customer:t.customer,startAt:share.timing.activeStartedAt,endAt:n,open:true});
 }
 const {kind,start}=presenceActivity(r);
 if(kind!=='none')items.push({id:'current-presence',kind,startAt:start,endAt:n,open:true});
 return items;
}
function report(forDate=today()){
 const source=forDate===today()?daySnapshot:reportData;
 const full=source&&source.date===forDate,asOf=full?M.epoch(source.asOf):NaN;
 // R5: an active state with no corresponding server interval is not certified waste.
 // Keep known history, but mark uncovered gaps for review until the sources agree.
 let inconsistent=false;const reportIssues=full?arr(source.issues).slice():[];
 if(full&&forDate===today()&&source.live===true&&(source.complete===true||arr(source.coverage).length)&&Number.isFinite(asOf)&&Array.isArray(source.workSlots)){
  const record=presence().record,live=slotsFor(running(),record);
  const active=items=>arr(items).filter(row=>row.open===true&&!row.cancelled&&!row.voided&&!row.supersededBy&&
   M.epoch(row.startAt)<=asOf+2000).map(row=>row.kind==='direct'?'@direct':row.kind==='task'?String(row.taskId):row.kind);
  const primary=active(source.activities),background=active(source.backgroundActivities);
  const status=presenceActivity(record).kind,expected=live[0]||(status==='none'?'':status);
  // Only an explicitly declared parallel session is allowed to overlap.
  // With stale task data, do not turn uncovered intervals into certified waste.
  inconsistent=live.length!==source.workSlots.length||live.some(id=>!source.workSlots.includes(id))||
   (expected?primary.length!==1||primary[0]!==expected:primary.length!==0)||
   background.length!==Math.max(0,live.length-1)||live.slice(1).some(id=>!background.includes(id));
  if(inconsistent)reportIssues.push('تغيّرت المهام النشطة. حدّث لوحة العمل للتأكد من سجل اليوم.');
 }else if(full&&forDate===today()&&source.live===true&&source.complete===true&&Number.isFinite(asOf)){
  const p=presence().record,liveTasks=running();
  const activity=presenceActivity(p);
  const kind=activity.kind==='none'?(liveTasks.length?'task':''):activity.kind;
  if(kind){
   const matching=arr(source.activities).filter(a=>!a.cancelled&&!a.voided&&!a.supersededBy&&(a.kind==='nowork'?'no_work':a.kind)===kind&&(kind!=='task'||String(a.taskId)===String(liveTasks[0]?.id))&&Number.isFinite(M.epoch(a.startAt??a.start))&&M.epoch(a.startAt??a.start)<=asOf+2000&&(a.open===true||M.epoch(a.endAt??a.end)>=asOf-2000));
   inconsistent=matching.length!==1||(kind==='task'&&liveTasks.length!==1);
   if(inconsistent)reportIssues.push('الحالة النشطة لا تطابق سجل الفترات من الخادم؛ الوقت غير المغطّى بحاجة إلى مراجعة وليس وقتاً مهدوراً معتمداً.');
  }
 }
 const confirmed=full&&!inconsistent;
 // A presence change from another screen can arrive before the new report.
 // Never advance a flexible shift that the employee has already ended.
 const shifts=confirmed?arr(source.workdayWindows):[];
 const staleShift=shifts.some(w=>w.open===true)&&
  (reportError||!['active','break'].includes(presence().record?.mode));
 return M.dailyAccount({
  date:forDate,asOf,live:confirmed&&source.live===true,now:full&&Number.isFinite(asOf)&&source.live!==true?Math.min(now(),asOf):now(),
  timeZone:source?.timeZone||zone(),attendance:full?source.attendance:arr(profile()?.attendanceRecords),
  activities:full?source.activities:activitiesForPreview(),backgroundActivities:full?source.backgroundActivities:[],
  workdayWindows:staleShift?[]:shifts,coverage:confirmed?source.coverage:[],
  complete:confirmed&&source.complete===true,issues:reportIssues
 });
}
function renderTotals(account){
 if(!$('wd50Panel'))return;
 const d=account||report(),full=daySnapshot?.date===today(),has=d.presenceMs>0;
 const showDirect=A.directWorkEnabled===true||presence().record?.directWork||d.totals.direct>0;
 $('wd50Total_direct').parentElement.hidden=!showDirect;
 if(!full&&!reportLoaded){
  for(const k of ['task','direct','break','no_work','waste'])updateText('wd50Total_'+k,'—');
  updateText('wd50ReportState','جارٍ قراءة سجل اليوم…');$('wd50Review').hidden=true;renderAttendance(d);return;
 }
 for(const k of ['task','direct','break','no_work'])updateText('wd50Total_'+k,M.duration(d.totals[k]));
 const waste=full&&d.wasteKnown;
 updateText('wd50Total_waste',waste?M.duration(d.totals.waste):!has&&!d.issues.length?'بانتظار بدء العمل':'بحاجة إلى مراجعة');
 $('wd50Total_waste').dir=waste?'ltr':'auto';
 $('wd50Total_waste').style.fontSize=waste?'':'16px';
 updateText('wd50ReportState',full?(daySnapshot.historyPartial?'الوقت المسجّل · السجل القديم جزئي':'الوقت المسجّل من الخادم'):'عرض جزئي · لم يتأكد سجل اليوم');
 let warning=reportError||d.issues[0]||'';
 if(!warning&&!has&&!waste)warning='يتطلب حساب الوقت المهدور بصمة حضور أو بدء العمل من اللوحة.';
 else if(!warning&&!waste)warning='الأنشطة المسجّلة ظاهرة. الفترات غير المعروفة ضمن الحضور تحتاج مراجعة ولا تُنسب للموظف كوقت مهدور.';
 $('wd50Review').hidden=!warning;updateText('wd50Review',warning);
 renderAttendance(d);if($('wd50LogDialog')?.open)renderLog();
}
async function loadReport(date=today(),manual=false){
 if(!user()||!employee())return false;
 if(reportBusy&&!manual)return false;
 const token=++reportRequest,rev=revision,identity=String(user().id),current=date===today();reportBusy=true;
 try{
  // Omit date for today's request: the server, not the browser timezone,
  // decides which calendar day is today.
  const value=await A.request('/workday'+(current?'':'?date='+encodeURIComponent(date)));
  if(token!==reportRequest||rev!==revision||String(user()?.id)!==identity)return false;
  const stamp=M.epoch(value?.serverNow);
  if(Number.isFinite(stamp)){A.serverOffset=stamp-Date.now();A.serverClockConfirmed=true;}
  if(value?.timeZone)window.MOSH_COMPANY_TIME_ZONE=value.timeZone;
  const w=value?.workday;
  if(w&&String(w.employeeId)===employee().id&&w.date===(current?M.dateKey(now(),w.timeZone):date)&&Array.isArray(w.activities)&&Array.isArray(w.attendance)&&Number.isFinite(M.epoch(w.asOf))){
   reportData=w;if(w.date===today()){
    daySnapshot=w;dayVerifiedAt=now();
    confirmedSlots=Array.isArray(w.workSlots)?w.workSlots.map(String):null;
    breakSupported=confirmedSlots!==null&&w.breakSupported===true;
   }reportError='';
  }else{reportData=null;if(current){daySnapshot=null;dayVerifiedAt=0;}reportError='لم يُرجع الخادم سجل الموظف اليومي. تحقق من ربط الحساب بملف الموظف واكتمال تحديث R8.';}
  reportLoaded=true;lastReportAt=Date.now();return !!reportData;
 }catch(error){if(token===reportRequest){reportLoaded=true;reportError='تعذر تحديث سجل اليوم من الخادم. المعروض من الفترات المعروفة ليس تقريراً مكتملاً.';}return false;}
 finally{if(token===reportRequest){reportBusy=false;renderTotals();publishBoard();}}
}
function ensureLog(){
 let d=$('wd50LogDialog');if(d)return d;
 d=document.createElement('dialog');d.id='wd50LogDialog';d.className='wd50-log-dialog';d.dir='rtl';
 d.innerHTML='<header><div><small><span data-mosh-language-label="Your Personal Log · Server Data"><span data-mosh-arabic-source>سجلك الشخصي · من بيانات الخادم</span></span></small><h3><span data-mosh-language-label="Daily Log"><span data-mosh-arabic-source>سجل يومي</span></span></h3></div><button type="button" data-wd50-log-close aria-label="إغلاق" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;إغلاق&quot;,&quot;Close&quot;]}">×</button></header><div class="wd50-log-body"><div class="wd50-log-filter"><label><span data-mosh-language-label="Today"><span data-mosh-arabic-source>اليوم </span></span><input id="wd50LogDate" type="date"></label><button type="button" data-wd50-log-refresh><span data-mosh-language-label="Refresh Log"><span data-mosh-arabic-source>تحديث السجل</span></span></button><span id="wd50LogTotal"></span></div><p id="wd50LogNote"></p><div id="wd50LogMetrics" class="wd50-log-metrics"></div><h4><span data-mosh-language-label="Time by Task"><span data-mosh-arabic-source>الوقت حسب المهمة</span></span></h4><div id="wd50LogTasks"></div><h4><span data-mosh-language-label="Daily Timeline"><span data-mosh-arabic-source>تسلسل اليوم</span></span></h4><div class="wd50-table-wrap"><table><thead><tr><th><span data-mosh-language-label="From"><span data-mosh-arabic-source>من</span></span></th><th><span data-mosh-language-label="To"><span data-mosh-arabic-source>إلى</span></span></th><th><span data-mosh-language-label="Activity"><span data-mosh-arabic-source>النشاط</span></span></th><th><span data-mosh-language-label="Duration"><span data-mosh-arabic-source>المدة</span></span></th></tr></thead><tbody id="wd50LogRows"></tbody></table></div><small class="wd50-rule"><span data-mosh-language-label="Activities count toward the day in the company&#39;s time zone, with or without a clock-in. Idle time is calculated within attendance hours or, without a clock-in, within recorded work periods. Incomplete records are flagged for review. Attendance records are preserved."><span data-mosh-arabic-source>الأنشطة محسوبة ضمن اليوم بتوقيت الشركة، سواء وُجدت بصمة أم لا. يُحسب المهدور أثناء الحضور أو ضمن فترات العمل المسجّلة عند غياب البصمة. تظهر الفترات الناقصة للمراجعة، وتبقى سجلات الحضور كما هي.</span></span></small></div><footer><button type="button" data-wd50-log-close><span data-mosh-language-label="Close"><span data-mosh-arabic-source>إغلاق</span></span></button></footer>';
 document.body.appendChild(d);$('wd50LogDate').addEventListener('change',()=>{reportDate=$('wd50LogDate').value;if(!/^\d{4}-\d{2}-\d{2}$/.test(reportDate)||reportDate>today()){reportDate=today();$('wd50LogDate').value=reportDate;}lastReportSig='';renderLog();loadReport(reportDate,true);});return d;
}
function showLog(){const d=ensureLog();reportDate=today();$('wd50LogDate').value=reportDate;$('wd50LogDate').max=today();lastReportSig='';if(!d.open)d.showModal();renderLog();loadReport(reportDate,true);}
function clock(ts){try{return new Intl.DateTimeFormat('en-GB',{timeZone:zone(),hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date(ts));}catch(_){return '—';}}
// A historical label is plain text, even after the task has left this inbox.
const logNumber=t=>t.taskNo?'<bdi data-mosh-record dir="ltr">'+esc(t.taskNo)+'</bdi>':'';
const logCustomer=t=>t.customer?'<bdi data-mosh-record dir="auto">'+esc(t.customer)+'</bdi>':'';
const logTitle=t=>t.title?'<b data-mosh-record dir="auto">'+esc(t.title)+'</b>':labels('تنفيذ مهمة','Task work');
function logTasks(tasks){
 if(!tasks.length)return '<p class="wd50-empty">'+labels('لا توجد فترات تنفيذ مسجّلة قابلة للحساب في هذا اليوم.','No logged work periods can be calculated for this day.')+'</p>';
 return '<table><thead><tr><th scope="col">'+labels('المهمة','Task')+'</th><th scope="col">'+labels('العميل','Client')+
  '</th><th scope="col">'+labels('رقم المهمة','Task number')+'</th><th scope="col">'+labels('المدة','Duration')+'</th></tr></thead><tbody>'+
  tasks.map(t=>'<tr class="wd50-log-task"><td>'+logTitle(t)+'</td><td>'+(logCustomer(t)||'—')+'</td><td>'+(logNumber(t)||'—')+
   '</td><td><bdi dir="ltr">'+M.duration(t.durationMs)+'</bdi></td></tr>').join('')+'</tbody></table>';
}
function activityName(s){
 if(s.kind==='task'){
  const detail=[logCustomer(s),logNumber(s)].filter(Boolean).join(' · ');
  return '<div class="wd50-log-label">'+logTitle(s)+(detail?'<small>'+detail+'</small>':'')+'</div>';
 }
 if(s.kind!=='direct')return labels(M.labels[s.kind]);
 return '<div class="wd-direct-log"><b>'+labels('مهمة جانبية','Side task')+'</b>'+
  (s.directWorkTitle&&s.directWorkTitle!==s.description?'<span data-mosh-record dir="auto">'+esc(s.directWorkTitle)+'</span>':'')+
  (s.description?'<span data-mosh-record dir="auto">'+esc(s.description)+'</span>':'')+
  (s.assignedBy?'<small>'+labels('بتكليف من','Assigned by')+' <bdi data-mosh-record>'+esc(s.assignedBy)+'</bdi></small>':'')+
  (typeof s.billable==='boolean'?'<small>'+(s.billable?
   labels('طلبت مراجعة الفوترة','Billing review requested'):
   labels('لم أطلب فوترة','No billing requested'))+'</small>':'')+'</div>';
}
function renderLog(){
 if(!$('wd50LogDialog')?.open)return;
 const date=reportDate||today(),d=report(date),source=date===today()?daySnapshot:reportData,full=source?.date===date;
 const sig=JSON.stringify([date,full,d.totals,d.wasteKnown,d.presenceMs,d.issues,d.segments,d.background,reportBusy,reportError]);if(sig===lastReportSig)return;lastReportSig=sig;
 const activity=M.duration(d.activityMs),attendance=d.presenceMs?M.duration(d.presenceMs):null;
 updateText('wd50LogTotal','الأنشطة المسجّلة: '+activity+' · الحضور: '+(attendance||'غير مسجّل'),'Logged Activity: '+activity+' · Attendance: '+(attendance||'Unrecorded'));
 let note=reportBusy?'جارٍ قراءة سجل اليوم…':reportError||d.issues.join(' · ')||
  (!full?'لم يتأكد اكتمال سجل هذا اليوم.':source.historyPartial?'المعروض هو الوقت المسجّل المعروف. الفترات القديمة الناقصة لم تُخمّن.':'الأوقات محفوظة على الخادم.');
 const toEnglish=value=>window.MoshLanguage?.translation(value)??value;
 const baseEnglish=d.issues.length&&!reportBusy&&!reportError?d.issues.map(toEnglish).join(' · '):toEnglish(note);
 const noPunch=d.wasteKnown?['حُسب الوقت المهدور ضمن فترات العمل المسجّلة في موش.','Idle time is based on work periods recorded in MOSH.']
  :['يتطلب حساب الوقت المهدور بصمة حضور أو بدء العمل من اللوحة.','Idle time requires a clock-in or starting work from the dashboard.'];
 if(!d.presenceMs)note+=' '+noPunch[0];
 updateText('wd50LogNote',note,baseEnglish+(d.presenceMs?'':' '+noPunch[1]));$('wd50LogNote').className=full&&!d.issues.length?'wd50-log-valid':'wd50-log-warning';
 const unavailable=!d.presenceMs&&!d.issues.length?labels('غير متاح','Unavailable'):labels('بحاجة إلى مراجعة');
 $('wd50LogMetrics').innerHTML=Object.entries(d.totals).filter(([k,v])=>!['review','direct'].includes(k)||v>0).map(([k,v])=>'<div><span>'+labels(M.labels[k],k==='direct'?'Side task':undefined)+'</span><bdi dir="auto">'+(k==='waste'&&(!full||!d.wasteKnown)?unavailable:M.duration(v))+'</bdi></div>').join('');
 $('wd50LogTasks').innerHTML=logTasks(d.byTask);
 $('wd50LogRows').innerHTML=d.segments.map(s=>'<tr data-kind="'+s.kind+'"><td dir="ltr">'+clock(s.start)+'</td><td dir="ltr">'+clock(s.end)+'</td><td>'+activityName(s)+'</td><td dir="ltr">'+M.duration(s.end-s.start)+'</td></tr>').join('')||'<tr><td colspan="4"><span data-mosh-language-label="No periods logged for this day."><span data-mosh-arabic-source>لا توجد فترات مسجّلة لهذا اليوم.</span></span></td></tr>';
 if(d.background.length){
  const summary=labels('عمل بالخلفية · خارج مجموع الإنجاز','Background work · excluded from primary time');
  $('wd50LogRows').insertAdjacentHTML('beforeend','<tr><th colspan="4">'+summary+'</th></tr>'+
   d.background.map(s=>'<tr data-kind="background"><td dir="ltr">'+clock(s.start)+'</td><td dir="ltr">'+clock(s.end)+'</td><td>'+activityName(s)+'</td><td dir="ltr">'+M.duration(s.end-s.start)+'</td></tr>').join(''));
 }
}
// One closing form for the dashboard, task details and Mini. Cancelling leaves the server clock running.
const directDialogId='wdDirectEnd';
const directNext={
 direct_end:['حفظ وإنهاء المهمة الجانبية','Save and end side task'],
 work_start:['حفظ وإنهاء المهمة الجانبية','Save and end side task'],
 work_end:['حفظ وإنهاء يوم العمل','Save and end workday'],
 break:['حفظ وبدء الاستراحة','Save and start break'],
 no_work:['حفظ وبدء الانتظار','Save and start waiting'],
 start:['حفظ وبدء المهمة','Save and start task'],
 repair_timer:['حفظ واستئناف التوقيت','Save and resume timer'],
 start_share:['حفظ وبدء حصتي','Save and start my part'],
 resume_share:['حفظ واستئناف حصتي','Save and resume my part']
};
function directContext(){
 const {id,record}=presence();
 return JSON.stringify([user()?.id,employee()?.id,id,record?.directWork,record?.directWorkAt,record?._version]);
}
// Reuse the same controls to finish older assignments that have no saved answers.
function directFields(opening=false){
 const prefix=opening?'wbDirect':'wdDirect';
 return '<label class="wb-title-field">'+labels('من كلّفك بالعمل؟','Who assigned it?')+
  '<input name="assignedBy" type="text" required maxlength="160" dir="auto" list="'+prefix+'Names"></label>'+
  '<datalist id="'+prefix+'Names" data-mosh-record></datalist>'+
  '<fieldset><legend>'+labels('هل تحتاج المهمة إلى فوترة؟','Should this task be billed?')+'</legend>'+
   '<label><input type="radio" name="billable" value="yes" required>'+labels('نعم','Yes')+'</label>'+
   '<label><input type="radio" name="billable" value="no" required>'+labels('لا','No')+'</label></fieldset>'+
  '<small id="'+prefix+'Hint" data-direct-hint role="status" hidden></small>';
}
function setupDirectFields(form){
 const {assignedBy,billable}=form.elements;
 const hint=form.querySelector('[data-direct-hint]');
 form.onchange=event=>{
  if(event.target.name!=='billable')return;
  for(const option of billable)window.MoshValidation09?.clear(option);
  hint.hidden=false;
  hint.innerHTML=billable.value==='yes'?
   labels('عند الإنهاء يُرسل طلب الفوترة لمراجعة مدير قسمك.','When you finish, the billing request goes to your department manager for review.'):
   labels('تُحفظ المهمة الجانبية في سجل اليوم دون طلب فوترة.','This work will be logged without requesting billing.');
 };
 attr(assignedBy,'placeholder','اسم الشخص الذي كلّفك','Assigner’s name');
 // Only use names already available to this employee. Do not fetch a staff directory.
 const names=new Set(arr(state.staffProfiles).filter(p=>p?.active!==false&&!p?.archivedAt).map(p=>txt(p?.name)).filter(Boolean));
 const suggestions=form.querySelector('datalist');
 for(const name of names)suggestions.append(new Option(name,name));
}
function closeDirectWork(kind,id){
 const context=directContext(),ui=window.MoshUI19,record=presence().record,held=heldSide(record);
 const assigned=M.hasDirectAssignment(record);
 const title='إنهاء المهمة الجانبية';
 const dialog=ui.dialog(directDialogId,window.MoshLanguage?.uiCaption(title,'End side task')||title,
  '<form autocomplete="off">'+
   '<div class="wd-direct-time">'+icon('timer')+(held?labels('وقت العمل قبل الاستراحة','Time worked before the break'):labels('يستمر العدّاد حتى الحفظ','The timer runs until you save'))+'<bdi dir="ltr" role="timer"></bdi></div>'+
   '<label>'+labels('ما العمل الذي أنجزته؟','What did you work on?')+
    '<textarea name="description" dir="auto" required maxlength="1000" rows="3"></textarea></label>'+
   (assigned?'':directFields())+
   (kind==='work_end'?'<small>'+labels('بصمة الخروج تُسجّل بشكل منفصل.','Clock out separately.')+'</small>':'')+
   '<div role="alert" hidden></div><footer><button type="submit" class="primary">'+labels(...directNext[kind])+'</button>'+
   '<button type="button" data-r19-close="'+directDialogId+'">'+labels('إلغاء','Cancel')+'</button></footer></form>');
 const form=dialog.querySelector('form'),alert=form.querySelector('[role=alert]'),timer=form.querySelector('[role=timer]');
 const {description,assignedBy,billable}=form.elements;
 if(confirmedSlots||assigned)description.value=txt(record?.directWorkTitle);
 if(!assigned)setupDirectFields(form);
 const tick=()=>{
  const r=presence().record;
  timer.textContent=M.duration((r?.directWorkElapsedMs||0)+(held?0:M.elapsed(r?.directWorkAt,now(),M.LIVE_LIMIT)));
 };
 tick();
 const interval=setInterval(tick,1000);
 description.focus();
 return new Promise(resolve=>{
  let saved=false;
  dialog.onclose=()=>{
   clearInterval(interval);
   dialog.onclose=null;
   dialog.replaceChildren();
   resolve(saved);
  };
  form.onsubmit=async event=>{
   event.preventDefault();
   if(busy||dialog.getAttribute('aria-busy')==='true')return;
   const missing=[description,assignedBy].find(input=>input&&!input.value.trim());
   if(missing){
    alert.hidden=false;
    alert.innerHTML=missing===description?labels('اكتب ما أنجزته.','Enter the work you completed.'):
     labels('اكتب اسم من كلّفك بالعمل.','Enter the assigner’s name.');
    missing.focus();
    return;
   }
   if(context!==directContext()){
    alert.hidden=false;
    alert.innerHTML=labels('تغيّرت حالة العمل. أغلق النافذة وحدّث سجل اليوم.','Your work status changed. Close this form and refresh your day.');
    return;
   }
   const details={description:description.value.trim()};
   if(!assigned){
    if(!billable.value)return;
    details.assignedBy=assignedBy.value.trim();
    details.billable=billable.value==='yes';
   }
   dialog.setAttribute('aria-busy','true');
   for(const node of form.elements)node.disabled=true;
   try{
    saved=await saveWork(kind,id,dayConfirmed,details);
    if(saved||A.workdeskUncertain()||context!==directContext()){
     ui.close(directDialogId,true);
    }else{
     alert.hidden=false;
     alert.textContent=lastError||'لم تُحفظ المهمة الجانبية. تحقّق من حالة العمل وحاول مجدداً.';
    }
   }finally{
    dialog.removeAttribute('aria-busy');
    for(const node of form.elements)node.disabled=false;
   }
  };
 });
}
for(const name of ['mosh:logout-complete','mosh:session-expired'])document.addEventListener(name,()=>{
 if($(directDialogId)?.open)window.MoshUI19.close(directDialogId,true);
});
async function taskAction(kind,id){return perform(kind,id);}
async function boardAction(kind,id,options={}){
 resetOwner();
 if(!confirmedSlots||!['start','pause','promote','reorder','direct_start','direct_end','break','no_work','receive','repair_timer','work_start','work_end'].includes(kind))return false;
 if(kind==='direct_start'||kind==='direct_end')id=null;
 return perform(kind,id,undefined,options);
}
async function perform(kind,id,confirmation,options={}){
 if(busy||$(directDialogId)?.open)return false;
 resetOwner();
 if(id&&R.category(find(id))==='opinion')return false;
 if(kind==='direct_start'&&A.directWorkEnabled!==true)return false;
 const begins=['start','start_share','resume_share','repair_timer','direct_start'].includes(kind);
 // A details window may be used before the dashboard has fetched its first day.
 if(begins&&!confirmedSlots&&(!reportLoaded||!daySnapshot&&running().length+Number(!!presence().record?.directWork)>1)&&employee()){
  const owner=ownerKey;
  await loadReport(today(),true);
  if(owner!==String(user()?.id||'')||busy||$(directDialogId)?.open)return false;
  if(!daySnapshot&&!confirmedSlots&&running().length+Number(!!presence().record?.directWork)>1){
   lastError='تعذّر التحقق من ترتيب المهام النشطة. حدّث لوحة العمل قبل بدء مهمة أخرى.';
   render();
   return false;
  }
 }
 const record=presence().record;
 if(heldSlots(record).length&&(begins||kind==='no_work')){
  lastError='اضغط «إنهاء الاستراحة» أولاً لاستئناف المهام المتوقفة.';render();return false;
 }
 if(kind==='break'&&record?.mode==='active'&&!breakSupported&&employee()){
  // An early tap in the mini window must not close side work or lose the order.
  if(!reportLoaded||!daySnapshot){
   const owner=ownerKey;
   await loadReport(today(),true);
   if(owner!==String(user()?.id||'')||busy||record?._version!==presence().record?._version)return false;
   if(!daySnapshot){lastError='تعذّر التحقق من مهامك. حدّث اللوحة قبل بدء الاستراحة.';render();return false;}
  }
 }
 const pausing=kind==='break'&&breakSupported;
 const resuming=kind==='work_start'&&record?.mode==='break'&&Array.isArray(record.breakSlots);
 if(pausing||resuming)return saveWork(kind,null,confirmation,null,{breakCommand:pausing?'pause':'resume',version:record?._version});
 if(!A.workdeskUncertain()&&((heldSide(record)&&kind==='work_end')||
    (record?.directWork&&Object.hasOwn(directNext,kind)&&
    (!confirmedSlots||['direct_end','work_end','break','no_work'].includes(kind)))))return closeDirectWork(kind,id);
 if(confirmedSlots&&kind==='direct_start'){
  if(presence().record?.directWork)return false;
  if(options.title==null||options.assignedBy==null||typeof options.billable!=='boolean'){
   if(document.dispatchEvent(new CustomEvent('mosh:board-side-request',{cancelable:true}))){
    lastError='تعذّر فتح نموذج المهمة الجانبية. حدّث لوحة العمل وأعد المحاولة.';render();
   }
   return false;
  }
 }
 if(!confirmedSlots&&kind==='direct_start'&&running().length&&!confirm(document.documentElement.lang==='en'
   ?'Pause your current task and start a side task?':'إيقاف المهمة الحالية مؤقتاً وبدء مهمة جانبية؟'))return false;
 return saveWork(kind,id,confirmation,null,options);
}
async function saveWork(kind,id,confirmation,directWorkDetails,options={}){
 if(busy)return false;resetOwner();const e=employee();if(!user()||!e){lastError='اربط الحساب بملف الموظف أولاً، دون تغيير صلاحياته.';render();return false;}
 if(A.workdeskUncertain()){lastError='نتيجة الحفظ السابق غير مؤكدة. اضغط «التحقق من الحفظ».';render();return false;}
 const parallel=confirmedSlots!==null,reorder=kind==='promote'||kind==='reorder';
 const breakCommand=options.breakCommand,previousSlots=heldSlots(presence().record);
 const target=reorder?null:find(id),sourceDepartment=target?.department,isFinish=kind==='finish'||kind==='submit',others=running().filter(t=>String(t.id)!==String(id));
 const reviewing=!!window.MoshTaskFollowUp?.canTimeReview?.(target);
 if(reviewing&&(!['start','pause','repair_timer'].includes(kind)||!allowed(target)))return false;
 if(target&&(target.followUpWaiting||(!reviewing&&window.MoshTaskFollowUp?.decision?.(target))||(isFinish&&window.MoshTaskFollowUp?.requiresReview?.(target))))return false;
 const share=myShare(target);
 if(['start_share','pause_share','resume_share'].includes(kind)){
  if(share?.command!==kind)return false;
  kind=kind==='pause_share'?'pause':'start';
 }
 const clock=share&&['start','pause'].includes(kind);
 if(clock&&(!own(target)||(kind==='pause')!==(share.state==='working')))return false;
 if(!clock&&!reviewing&&window.MoshSocialSubtask?.pending(target)&&(isFinish||window.MoshSocialSubtask.handoffOnly(target))){
  void window.MoshSocialSubtask.open(id);
  return false;
 }
 if(kind==='repair_timer'&&!confirm(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('استئناف التوقيت من لحظة تأكيد الخادم؟ سيُحفظ الوقت المعروف كما هو، وتبقى الفترة القديمة المفقودة للمراجعة دون تخمين.'))??(window.MoshLanguage.uiCaption('استئناف التوقيت من لحظة تأكيد الخادم؟ سيُحفظ الوقت المعروف كما هو، وتبقى الفترة القديمة المفقودة للمراجعة دون تخمين.',"Resume timing from when the server confirms? Known time will be saved as recorded and the earlier missing period will remain available for review.")))):(window.MoshLanguage?.english('استئناف التوقيت من لحظة تأكيد الخادم؟ سيُحفظ الوقت المعروف كما هو، وتبقى الفترة القديمة المفقودة للمراجعة دون تخمين.') ?? 'استئناف التوقيت من لحظة تأكيد الخادم؟ سيُحفظ الوقت المعروف كما هو، وتبقى الفترة القديمة المفقودة للمراجعة دون تخمين.')))))return false;
 if(!parallel&&(kind==='start'||kind==='repair_timer')&&others.length&&!confirm((window.MoshLanguage?window.MoshLanguage.uiPlain(window.MoshLanguage.uiTemplate(["إيقاف «","» مؤقتاً والبدء بـ«","»؟"],"Pause “[MOSH0]” and start “[MOSH1]”?",[(others.map(t=>t.title||'مهمة').join('، ')),(target?.title||'المهمة المحددة')])):('إيقاف «'+others.map(t=>t.title||'مهمة').join('، ')+'» مؤقتاً والبدء بـ«'+(target?.title||'المهمة المحددة')+'»؟'))))return false;
 let intent;
 if(isFinish&&window.MoshTaskInbox49?.needsMarketingApproval?.(target)){
  if(!allowed(target))return false;
  intent=await window.MoshTaskInbox49.chooseMarketingIntent(target);
  if(!intent||busy||A.workdeskUncertain())return false;
 }else if(isFinish&&!confirm(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('تأكيد إنهاء تنفيذ المهمة؟ يوم العمل يبقى مفتوحاً.'))??(window.MoshLanguage.uiCaption('تأكيد إنهاء تنفيذ المهمة؟ يوم العمل يبقى مفتوحاً.',"Finish this task? The workday will stay open.")))):(window.MoshLanguage?.english('تأكيد إنهاء تنفيذ المهمة؟ يوم العمل يبقى مفتوحاً.') ?? 'تأكيد إنهاء تنفيذ المهمة؟ يوم العمل يبقى مفتوحاً.')))))return false;
 if(kind==='work_end'&&confirmation!==dayConfirmed&&!confirm(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('إنهاء العمل؟ ستتوقف المهام النشطة مؤقتاً دون إرسالها للمراجعة، ولا يتم تسجيل بصمة خروج.'))??(window.MoshLanguage.uiCaption('إنهاء العمل؟ ستتوقف المهام النشطة مؤقتاً دون إرسالها للمراجعة، ولا يتم تسجيل بصمة خروج.',"End work? Active tasks will pause without being sent for review. No clock-out is recorded.")))):(window.MoshLanguage?.english('إنهاء العمل؟ ستتوقف المهام النشطة مؤقتاً دون إرسالها للمراجعة، ولا يتم تسجيل بصمة خروج.') ?? 'إنهاء العمل؟ ستتوقف المهام النشطة مؤقتاً دون إرسالها للمراجعة، ولا يتم تسجيل بصمة خروج.')))))return false;
 busy=true;lastError='';info='';taskSig='';window.MoshTaskWorkspace08?.schedule();render(true);window.MoshEmployeeTaskWorkflow48?.render?.(true);
 try{
  // A team share has a distinct endpoint and an independent execution clock.
  const pauseAll=!breakCommand&&(['break','work_end','no_work'].includes(kind)||(!parallel&&['direct_start','start','repair_timer'].includes(kind)));
  const pauseShares=pauseAll?others.filter(myShare):[];
  for(const other of pauseShares)await window.MoshSocialSubtask.changeShare(other,'pause_share');
  let shareOrder,requestedOrder,billingRequested=false;
  const result=await A.commitWorkdesk(snapshot=>{
   const p=presence(snapshot),personal=arr(snapshot.salesTasks).filter(own),ownTasks=personal.filter(t=>!myShare(t));
   const workSlots=parallel?slotsFor(running(personal),p.record):undefined;
   if(breakCommand){
    if(!p.record||p.record._version!==options.version)throw new Error('تغيّرت حالة العمل. حدّث اللوحة.');
    const data=breakCommand==='pause'?{breakCommand,breakSlots:workSlots}:{breakCommand};
    return [{resource:'work-presence',id:p.id,action:'update',data}];
   }
   if(id&&['start','pause','repair_timer'].includes(kind)){
    const fresh=ownTasks.find(t=>String(t.id)===String(id));
    if(reviewing!==!!window.MoshTaskFollowUp?.canTimeReview?.(fresh)||(reviewing&&fresh?._version!==target._version))
     throw new Error('تغيّرت المهمة. حدّث القائمة قبل متابعة التنفيذ.');
   }
   if(isFinish&&window.MoshTaskFollowUp?.requiresReview?.(ownTasks.find(t=>String(t.id)===String(id))))
    throw new Error('أرسل العمل لطالب التنفيذ للمراجعة أولاً.');
   const context={kind,taskId:id,tasks:ownTasks,presence:p.record,presenceId:p.id,employee:e,actor:user()?.name||user()?.username,receiptModel:R,canTask:allowed,directWorkDetails,workSlots,slots:options.slots,directWorkTitle:options.title,
    directWorkAssignedBy:options.assignedBy,directWorkBillable:options.billable};
   if(directWorkDetails)billingRequested=M.hasDirectAssignment(p.record)?p.record.directWorkBillable:directWorkDetails.billable;
   if(clock){
    if(kind==='pause')return [];
    if(parallel){
     // The share endpoint opens the workday and records the requested order
     // in the same write, including when dropping into the middle slot.
     shareOrder={slots:M.slotOrder(workSlots,'start',id,options.slots),version:p.record?._version};
     return [];
    }
    return running(ownTasks).flatMap(t=>M.plan({...context,kind:'pause',taskId:t.id}))
     .concat(M.plan({...context,kind:'work_start'}));
   }
   const operations=M.plan(context);
   requestedOrder=operations.find(op=>op.resource==='work-presence')?.data.workOrder;
   if(pauseShares.length&&['break','no_work','direct_start'].includes(kind)){
    const change=operations.find(op=>op.resource==='work-presence');
    if(change)change.data.pausedTaskId=String(pauseShares[0].id);
   }
   if(isFinish){
    const t=ownTasks.find(t=>String(t.id)===String(id)),op=operations.find(op=>op.resource==='tasks'&&op.id===String(id));
    if(intent){
     if(!op?.data||op.data.employeeState!=='submitted')throw new Error('تغيّرت المهمة. حدّث قائمة المهام وأعد الإرسال.');
     op.data.marketingApprovalIntent=intent(t);
    }
    if(t&&op&&t.socialFlow?.stage!=='publishing'&&typeof getDirectManagerName==='function')op.data.reviewManager=getDirectManagerName(t.assignee,t.department)||'';
   }
   return operations;
  });
  if(clock)await window.MoshSocialSubtask.changeShare(target,share.command,shareOrder);
  else if((kind==='start'||kind==='repair_timer')&&!M.taskTiming(find(id),now()).valid){
   await A.refreshTaskDetails(id);
   const check=M.taskTiming(find(id),now());
   if(!check.valid)throw new Error('حُفظت حالة المهمة، لكن الخادم لم يُرجع توقيت تنفيذ صالحاً حتى بعد إعادة قراءة التفاصيل. '+check.issues.join(' ')+' لا علاقة لذلك ببصمة الدخول.');
  }
  if(parallel){
   // The server has now committed and validated this exact order. Keep it
   // while the report reloads, even if the subsequent read loses connection.
   const active=slotsFor(running(),presence().record);
   confirmedSlots=breakCommand==='resume'?previousSlots.filter(key=>active.includes(key)):
     shareOrder?.slots||requestedOrder||active;
  }
  revision++;reportData=null;daySnapshot=null;dayVerifiedAt=0;observePresence();
  const change=isFinish?result.changes.find(row=>row.resource==='tasks'&&String(row.id)===String(id)):null;
  const movedToFollowUp=change?.outcome==='follow_up';
  if(id&&!reorder)selected=movedToFollowUp?'':String(id);
  if(selected&&id&&!reorder)window.MoshTaskInbox49?.revealTask?.(selected);
  const finishFeedback=isFinish?window.MoshTaskInbox49?.finishMessage?.(change?.data??change):'';
  if(isFinish&&(movedToFollowUp||(change?.data&&(change.data.department!==sourceDepartment||change.data.status!=='in_progress')))){
   const overlay=window.MoshEmployeeTaskOverlay47;
   if(String(overlay?.current?.()?.id||'')===String(id))overlay.close();
  }
  if(finishFeedback)window.MoshUI19?.toast?.(finishFeedback);
  info=finishFeedback||({direct_start:'بدأ توقيت المهمة الجانبية.',direct_end:'حُفظت المهمة الجانبية في سجل اليوم.',repair_timer:'حُفظ توقيت التنفيذ على الخادم. أي فترة قديمة ناقصة بقيت للمراجعة.',receive:'تم استلام المهمة؛ لم يبدأ مؤقّت التنفيذ.',start:'بدأ مؤقّت المهمة وحُفظت حالة العمل.',pause:'المهمة متوقفة. يُحسب الوقت المهدور أثناء الدوام عند غياب أي نشاط أو حالة مسجّلة.',work_start:'بدأ العمل؛ اختر مهمة وابدأها ليُسجّل وقت التنفيذ.',break:'بدأت الاستراحة وتوقف مؤقّت المهمة.',no_work:'سُجّلت حالة «لا يوجد عمل لدي»، وتوقّف مؤقّت المهمة.',work_end:'سُجّل انتهاء العمل. تُسجّل بصمة الخروج بصورة مستقلة.'})[kind]||'تم الحفظ.';
  if(breakCommand==='pause')info='بدأت الاستراحة. توقّفت عدّادات العمل مؤقتاً.';
  if(breakCommand==='resume')info=previousSlots.length>(confirmedSlots?.length||0)?
   'انتهت الاستراحة. استؤنفت المهام التي ما زالت متاحة لك فقط.':
   previousSlots.length?'انتهت الاستراحة وعادت مهامك بنفس الترتيب.':'انتهت الاستراحة.';
  if(parallel&&kind==='pause'&&confirmedSlots.length)info='توقّفت هذه المهمة مؤقتاً واستمر توقيت المهام الأخرى.';
  if(billingRequested)info+=' أُرسل طلب الفوترة لمراجعة مدير القسم.';
  infoUntil=Date.now()+5000;
  document.dispatchEvent(new CustomEvent('mosh:workdesk-transition',{detail:{kind,taskId:id||null}}));
  channel?.postMessage({type:'changed'});
  if(parallel)await loadReport(today(),true);else setTimeout(()=>loadReport(today(),true),80);
  return true;
 }catch(error){
  lastError=A.workdeskUncertain()?'لم نتأكد من نتيجة الحفظ. قد تكون العملية نُفّذت؛ لا نكررها بمفتاح جديد. اضغط «التحقق من الحفظ».':error.status===409?'تغيّرت البيانات بجلسة أخرى. حدّث حالة العمل ثم أعد المحاولة.':error.message||'تعذر الحفظ؛ لم تؤكد الواجهة تغيير الحالة.';return false;
 }finally{busy=false;taskSig='';window.MoshTaskWorkspace08?.schedule();render(true);window.MoshTaskInbox49?.renderHome?.();window.MoshTaskInbox49?.renderList?.();window.MoshEmployeeTaskWorkflow48?.render?.(true);}
}
async function refresh(){if(busy)return;busy=true;lastError='';render();try{if(A.workdeskUncertain())await A.resolveWorkdesk();await A.refresh();revision++;observePresence();await loadReport(today(),true);info='تم تحديث لوحة العمل والمهام.';infoUntil=Date.now()+4000;}catch(e){lastError=e.message;}finally{busy=false;taskSig='';render(true);}}
async function resolve(){if(busy)return;busy=true;render();try{await A.resolveWorkdesk();lastError='';revision++;observePresence();info='تأكد حفظ العملية السابقة. تم تحديث حالتك.';infoUntil=Date.now()+4000;await loadReport(today(),true);}catch(e){lastError=e.message;}finally{busy=false;taskSig='';render(true);window.MoshEmployeeTaskWorkflow48?.render?.(true);}}
let remoteRefreshNeeded=false;
function hasUnsavedEditor(){try{return typeof appIsDirty!=='undefined'&&!!appIsDirty;}catch(_){return document.body.dataset.r14Dirty==='1';}}
function refreshFromSibling(){
 if(!remoteRefreshNeeded||busy||A.isSaving?.()||document.hidden||hasUnsavedEditor())return;
 remoteRefreshNeeded=false;refresh();
}
let channel=null;try{channel=new BroadcastChannel('mosh-workdesk-r2');channel.onmessage=()=>{remoteRefreshNeeded=true;refreshFromSibling();};}catch(_){}
document.addEventListener('visibilitychange',refreshFromSibling);
window.addEventListener('focus',refreshFromSibling);
setInterval(refreshFromSibling,1500);
function install(){
 if(!window.MoshTaskInbox49)return;
 const inbox=window.MoshTaskInbox49;
 if(!inbox.__workdesk50){
  const oldBusy=inbox.isBusy,oldError=inbox.error,oldActions=inbox.actionHtml;
  inbox.perform=taskAction;inbox.isBusy=id=>busy||A.workdeskUncertain()||oldBusy(id);inbox.error=id=>lastError||oldError(id);
  inbox.actionHtml=t=>(lastError?'<div class="mr49-error" role="alert">'+esc(lastError)+'</div>':'')+(busy?'<p role="status"><span data-mosh-language-label="Saving changes…"><span data-mosh-arabic-source>جارٍ حفظ التغييرات…</span></span></p>':A.workdeskUncertain()?'<p class="mr49-error"><span data-mosh-language-label="Check the previous save on My Work before continuing."><span data-mosh-arabic-source>تحقّق من الحفظ السابق من لوحة عملي قبل المتابعة.</span></span></p>':((t.employeeState==='working'&&allowed(t)&&!M.taskTiming(t,now()).valid)?'<button type="button" class="emp48-btn primary" data-wd50-action="repair_timer" data-task-id="'+esc(t.id)+'">استئناف التوقيت من الآن</button>':'')+oldActions(t));
  inbox.__workdesk50=true;
 }
 // Original header buttons and any direct calls route to the same transaction now.
 window.workProofStart=()=>perform('work_start');window.workProofBreak=()=>perform('break');window.workProofNoWork=()=>perform('no_work');window.workProofEnd=()=>perform('work_end');
 mount();
}
// Narrow capture: only our own data-marked controls. Server + model both enforce access.
window.addEventListener('focusin',ev=>{
 if(pickerOpen&&!ev.target.closest?.('.wd50-picker'))showPicker(false);
},true);
window.addEventListener('click',ev=>{
 const b=ev.target.closest?.('[data-wd-today],[data-wd50-day],[data-wd50-action],[data-wd50-pick],[data-wd50-picker],[data-wd50-details],[data-wd50-log],[data-wd50-log-close],[data-wd50-log-refresh],[data-wd50-refresh],[data-wd50-resolve],[data-wd50-select]');
 if(pickerOpen&&!ev.target.closest?.('.wd50-picker'))showPicker(false);
 if(!b||b.disabled)return;
 ev.preventDefault();ev.stopImmediatePropagation();
 if(b.hasAttribute('data-wd50-day')||b.hasAttribute('data-wd-today'))dayAction(b);
 else if(b.hasAttribute('data-wd50-action'))taskAction(b.dataset.wd50Action,b.dataset.taskId);
 else if(b.hasAttribute('data-wd50-pick')||b.hasAttribute('data-wd50-select')){
  if($('wd50Panel')?.classList.contains('wb-enabled')){
   $('mr49ListDialog')?.close();
   window.MoshTaskInbox49?.openTask?.(b.dataset.wd50Pick||b.dataset.wd50Select);
   return;
  }
  if(select(b.dataset.wd50Pick||b.dataset.wd50Select)){
   $('mr49ListDialog')?.close();
   const target=$('wdRunningTask').dataset.taskId===selected?$('wdRunningTask'):$('wd50Task');
   target.focus({preventScroll:true});
   target.scrollIntoView({block:'nearest'});
  }
 }
 else if(b.hasAttribute('data-wd50-picker'))showPicker(!pickerOpen);
 else if(b.hasAttribute('data-wd50-details'))window.MoshTaskInbox49?.openTask?.(b.dataset.wd50Details);
 else if(b.hasAttribute('data-wd50-log'))showLog();
 else if(b.hasAttribute('data-wd50-log-close')){$('wd50LogDialog')?.close();loadReport(today(),true);}
 else if(b.hasAttribute('data-wd50-log-refresh'))loadReport(reportDate||today(),true);
 else if(b.hasAttribute('data-wd50-refresh'))refresh();
 else if(b.hasAttribute('data-wd50-resolve'))resolve();
},true);
// Close the local interaction before the shell handles its global Escape shortcut.
window.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||e.defaultPrevented||document.querySelector('dialog[open],.modal.show'))return;
 if($('wdTodayChange')?.getAttribute('aria-expanded')==='true'){
  e.preventDefault();e.stopPropagation();$('wdTodayMenu').hidePopover();
  $('wdTodayChange').focus({preventScroll:true});
 }else if(pickerOpen&&e.target.closest?.('.wd50-picker')){
  e.preventDefault();e.stopPropagation();showPicker(false);
  const toggle=$('wd50PickerToggle');
  const fallback=$('wd51HomeTabs')?.querySelector('[aria-pressed="true"]');
  (toggle?.getClientRects().length?toggle:fallback)?.focus({preventScroll:true});
 }else if(dayPrompt&&$('wdTodayPrompt')?.contains(e.target)){
  e.preventDefault();e.stopPropagation();closeDayPrompt();
 }
},true);
document.addEventListener('mosh:saved',ev=>{if(arr(ev.detail?.changes).some(c=>['tasks','work-presence'].includes(c.resource)||(c.resource==='employees'&&c.data?.attendanceRecords))){daySnapshot=null;dayVerifiedAt=0;reportLoaded=false;}});
['mosh:saved','mosh:refreshed','mosh:tasks-refreshed','mosh:direct-work-setting'].forEach(type=>document.addEventListener(type,()=>{resetOwner();observePresence();taskSig='';render(true);}));
window.addEventListener('mosh-follow-up-changed',()=>render(true));
document.addEventListener('visibilitychange',()=>{if(!document.hidden){render();if(Date.now()-lastReportAt>60000)refresh();}});
function reminderContext(){
 resetOwner();const at=now(),s=currentStatus(),e=employee(),u=user();
 return {userId:String(u?.id||''),employeeId:String(e?.id||''),date:today(),timeZone:zone(),now:at,
  online:navigator.onLine!==false,clockConfirmed:A.serverClockConfirmed===true,busy:busy||!!A.isSaving?.(),
  uncertain:A.workdeskUncertain(),error:lastError,currentKind:s.kind,snapshot:daySnapshot,
  verifiedAt:dayVerifiedAt,account:daySnapshot?report(today()):null};
}
function openPicker(){
 if(typeof goApp==='function')goApp('dashboard');mount();
 if($('wd50Panel')?.classList.contains('wb-enabled'))return window.MoshTaskInbox49?.showList?.('all');
 showPicker(true);$('wd50PickerToggle')?.scrollIntoView({block:'center',behavior:'smooth'});
}
/* R18: read-only projection for Mini; all writes still go through perform(). */
function miniSnapshot(){
 resetOwner();
 const ownRows=rows(),active=running(ownRows)[0]??null;
 const u=user(),e=employee(),at=now(),status=checkedStatus(currentStatus(active));
 const current=active||find(selected)||find(presence().record?.pausedTaskId);
 const picked=current&&own(current)?current:null;
 const day=report();
 return {
  userId:String(u?.id||''),employee:e?{...e}:null,now:at,timeZone:zone(),
  kind:status.kind,label:status.label,note:status.note,elapsedMs:status.elapsedMs,
  holding:heldSlots(presence().record).length>0,hasBoard:confirmedSlots!==null,
  ready:status.kind==='ready'?{label:readyLabel,hint:readyHint}:null,
  primaryMs:primaryMs(status,day,presence().record),
  selectedId:picked?String(picked.id):'',activeId:status.task?String(status.task.id):'',
  busy:busy||!!A.isSaving?.(),uncertain:A.workdeskUncertain(),error:lastError,
  info:Date.now()<infoUntil?info:'',clockConfirmed:A.serverClockConfirmed===true,
  reportLoaded,reportError,reportComplete:daySnapshot?.complete===true,
  totals:{...day.totals},directActive:!!presence().record?.directWork,directTitle:txt(presence().record?.directWorkTitle),
  directAssignedBy:txt(presence().record?.directWorkAssignedBy),
  tasks:ownRows.filter(t=>window.MoshTaskFollowUp?.canTimeReview?.(t)||
    (!window.MoshTaskFollowUp?.decision?.(t)&&t.socialFlow?.stage!=='requester_review')).map(t=>{
   const timing=timingFor(t,at),share=myShare(t),reviewing=window.MoshTaskFollowUp?.canTimeReview?.(t);
   return {
    id:String(t.id),title:txt(t.title)||'مهمة',customer:txt(t.customer),
    category:share||reviewing?'active':R.category(t),label:taskLabel(t),employeeState:share?.state==='new'?'received':workState(t),
    status:t.status,allowed:allowed(t),totalMs:timing.totalElapsedMs,
    timingValid:timing.valid,timingIssues:timing.issues,
    incomplete:!!t.workTiming?.historyIncomplete,returned:!!t.returnedForRevision,
    receiptLabel:window.MoshTaskFollowUp?.receiptLabel?.(t)||'استلام المهمة',
    returnReason:R.reason(t)||''
  };})
 };
}
window.MoshWorkdesk50={version:'workdesk-r8',selectedTaskId:()=>selected,miniSnapshot,perform,taskAction,boardState,boardAction,directFields,setupDirectFields,select,showLog,report,loadReport,refresh,render,employee,allowed,canReceive,reminderContext,openPicker,isBusy:()=>busy};
install();setTimeout(install,400);
setInterval(()=>{window.MoshSocialSubtask?.refreshClocks?.();if(!$('wd50Panel')&&user())install();if(user()&&$('dashboardApp')?.classList.contains('active')){render();if(!reportLoaded&&!reportBusy&&!busy)loadReport(today());}},1000);
setInterval(()=>{if(!busy&&!reportBusy&&user()&&!document.hidden&&!$('wd50LogDialog')?.open)loadReport(today());},60000);
})();
