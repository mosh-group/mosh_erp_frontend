(function(){
 'use strict';

 const location = {latitude:33.5, longitude:36.3, timeZone:'Asia/Damascus'};
 const alerts = window.MoshAlerts19;
 const preview = window.MoshPreview19;
 const adhan = window.adhan;
 if (!alerts || !preview || !adhan) return;

 const prayers = {
   fajr:['الفجر','Fajr'], dhuhr:['الظهر','Dhuhr'], asr:['العصر','Asr'],
   maghrib:['المغرب','Maghrib'], isha:['العشاء','Isha']
 };
 const dateFormatter = new Intl.DateTimeFormat('en-CA',{timeZone:location.timeZone,year:'numeric',month:'2-digit',day:'2-digit'});
 const timeFormat = {timeZone:location.timeZone,hour:'numeric',minute:'2-digit'};
 const timeFormatters = ['ar-SY-u-nu-latn','en-US'].map(locale=>new Intl.DateTimeFormat(locale,{...timeFormat,hour12:true}));
 const dialFormatter = new Intl.DateTimeFormat('en-GB',{...timeFormat,hourCycle:'h23'});
 const time = () => window.MoshApi?.serverNow?.() ?? Date.now();
 const reminderLead = 5 * 60_000;
 const deliveryWindow = 55_000;
 const dialogId = 'moshPrayerSchedule';
 const mosqueIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2 21h20M3 21V9l2-3 2 3v12M17 21V9l2-3 2 3v12M7 14c0-2.5 3.3-4.2 5-6 1.7 1.8 5 3.5 5 6v7M10 21v-3a2 2 0 0 1 4 0v3M12 8V5c-1.7 0-2.6-1.6-2-3 0 1.3 1.2 2.5 2.7 2"/></svg>';
 const coordinates = new adhan.Coordinates(location.latitude,location.longitude);
 const parameters = adhan.CalculationMethod.MuslimWorldLeague();

 const skyline = `<svg class="mosh-prayer-sky" viewBox="0 0 96 68" fill="none" aria-hidden="true">
   <g class="prayer-night" fill="currentColor">
     <path d="M37 5a8 8 0 1 0 10 11A9 9 0 0 1 37 5Z"/>
     <path d="m51 5 .8 2.8 2.7.7-2.7.8L51 12l-.8-2.7-2.7-.8 2.7-.7Z"/>
     <circle cx="19" cy="14" r=".9"/><circle cx="80" cy="11" r=".8"/><circle cx="27" cy="28" r=".85"/><circle cx="54" cy="20" r=".7"/>
   </g>
   <g class="prayer-day" stroke="currentColor" stroke-linecap="round">
     <circle cx="39" cy="14" r="6" fill="currentColor"/>
     <path d="M39 3v2m0 18v2M28 14h2m18 0h2m-3-8-2 2M31 6l2 2m0 12-2 2m14-2 2 2"/>
   </g>
   <path opacity=".24" fill="currentColor" d="M3 62v-6h4v-5h2v-8l2-5 2 5v8h2v5h12v-8h41v-4q5-2 7-6 2 4 7 6v6h2v-17l2-6 2 6v17h2v5h4v6Z"/>
   <path opacity=".5" stroke="currentColor" d="M2 62h92M9 33v1m74-13v2m-9 5v1m-45-9v1M5 39h2m67-23h2"/>
   <g stroke="currentColor" stroke-width="1.15" stroke-linejoin="round" stroke-linecap="round" fill="var(--sky-base)">
     <path d="M62 61V31l-2-3h10l-2 3v30M62 28V18l3-7 3 7v10M65 11V7M61 18h8m-7 5h6M65 34v5"/>
     <path d="M19 61V40l-1.6-2.5h8.2L24 40v21m-5-23.5V30l2.5-6 2.5 6v7.5M21.5 24v-3M18 30h7m-3.5 13v5"/>
     <path d="M28 62V49h31v13M31 49c-2-10 9-11 13-19 4 8 15 9 12 19M44 30v-4m-2-1q.5 3 4 1M14 62v-6h14m31 0h16v6M13 56q2-6 8-7 6 1 8 7m29 0q1-6 8-9 7 3 9 9"/>
     <path d="M33 59v-4q2-4 4 0v4m4 3v-6q3-6 6 0v6m4-3v-4q2-4 4 0v4M9 62h72"/>
   </g>
 </svg>`;

 let dateKey = '', today = [], all = [], reminders = [];
 let timer, presentationTimer, session = '', localReceipts = [];

 function signedIn() {
   const user = window.MoshApi?.user;
   if (!user?.id || user.active === false || user.mustChange || document.documentElement.classList.contains('mosh-booting')) return '';
   return String(user.id);
 }

 function caption(source, english) {
   return window.MoshLanguage?.markup(source,english) ?? preview.esc(source);
 }

 function timesFor(year, month, day, offset) {
   const date = new Date(year,month-1,day+offset,12);
   return new adhan.PrayerTimes(coordinates,date,parameters);
 }

 function scheduleFor(times, nextFajr) {
   const starts = [times.fajr,times.dhuhr,times.asr,times.maghrib,times.isha];
   // Use sunrise for Fajr and the midpoint between Maghrib and next Fajr for Isha.
   const midpoint = (Number(times.maghrib)+Number(nextFajr))/2;
   const nightMidpoint = Math.floor(midpoint/60_000)*60_000;
   const ends = [times.sunrise,times.asr,times.maghrib,times.isha,nightMidpoint];
   return Object.entries(prayers).map(([key,name], index)=>({
     key,name,start:Number(starts[index]),end:Number(ends[index])
   }));
 }

 function updateSchedule(now) {
   const date = dateFormatter.formatToParts(now);
   const year = Number(date.find(part=>part.type==='year').value);
   const month = Number(date.find(part=>part.type==='month').value);
   const day = Number(date.find(part=>part.type==='day').value);
   const key = [year,month,day].join('-');
   if (key===dateKey) return;
   dateKey=key;
   const previous=timesFor(year,month,day,-1);
   const current=timesFor(year,month,day,0);
   const next=timesFor(year,month,day,1);
   const following=timesFor(year,month,day,2);
   today=scheduleFor(current,next.fajr);
   all=[...scheduleFor(previous,current.fajr),...today,...scheduleFor(next,following.fajr)];
   reminders=all.flatMap(prayer=>[
     {prayer,kind:'start',at:prayer.start},
     {prayer,kind:'ending',at:prayer.end-reminderLead}
   ]).filter(item=>Number.isFinite(item.at)).sort((a,b)=>a.at-b.at);
 }

 function timeLabel(value) {
   const [ar,en] = timeFormatters.map(formatter=>formatter.format(value));
   return '<time class="mosh-prayer-time" datetime="'+new Date(value).toISOString()+'">'+caption(ar,en)+'</time>';
 }

 function renderScheduleRows(dialog) {
   const body=dialog.querySelector('tbody');
   if (body.dataset.date === dateKey) return;
   body.dataset.date=dateKey;
   body.innerHTML=today.map(prayer=>
     '<tr data-prayer-start="'+prayer.start+'"><th scope="row"><div class="mosh-prayer-row-name">'+caption(...prayer.name)+
     '<span class="mosh-prayer-tag" data-prayer-tag="current" hidden>'+caption('الآن','Now')+'</span>'+
     '<span class="mosh-prayer-tag" data-prayer-tag="next" hidden>'+caption('القادمة','Next')+'</span>'+
     '</div></th><td>'+timeLabel(prayer.start)+'</td><td>'+timeLabel(prayer.end)+'</td></tr>'
   ).join('');
 }

 function openSchedule() {
   if (!signedIn()) return;
   updateSchedule(time());
   const title=window.MoshLanguage?.uiCaption('مواقيت الصلاة · دمشق','Prayer Times · Damascus') ?? 'مواقيت الصلاة · دمشق';
   const table='<table class="mosh-prayer-table"><thead><tr><th scope="col">'+caption('الصلاة','Prayer')+'</th><th scope="col">'+caption('دخول الوقت','Starts')+'</th><th scope="col">'+caption('نهاية الوقت','Ends')+'</th></tr></thead><tbody></tbody></table>';
   preview.dialog(dialogId,title,'<div class="mosh-prayer-summary"></div>'+table);
   updatePresentation();
 }

 function countdownText(milliseconds) {
   const remaining=Math.max(0,Math.ceil(milliseconds/1000));
   const hours=String(Math.floor(remaining/3600)).padStart(2,'0');
   const minutes=String(Math.floor(remaining/60)%60).padStart(2,'0');
   const seconds=String(remaining%60).padStart(2,'0');
   return hours+':'+minutes+':'+seconds;
 }

 function prayerDial(value) {
   const parts=dialFormatter.formatToParts(value);
   const hour=Number(parts.find(part=>part.type==='hour').value);
   const minute=Number(parts.find(part=>part.type==='minute').value);
   const positions=Array.from({length:12},(_,index)=>{
     const number=index+1;
     const angle=number*Math.PI/6;
     const x=50+Math.sin(angle)*39;
     const y=50-Math.cos(angle)*39;
     return '<span class="mosh-prayer-dial-number" style="left:'+x.toFixed(1)+'%;top:'+y.toFixed(1)+'%">'+number+'</span>';
   }).join('');
   return '<span class="mosh-prayer-dial" aria-hidden="true" style="--hour-angle:'+((hour%12)*30+minute/2)+'deg;--minute-angle:'+minute*6+'deg">'+
     positions+'<span class="mosh-prayer-hand hour"></span><span class="mosh-prayer-hand minute"></span></span>';
 }

 function renderPrayerStatus(element, prayer, previous, now, showDial=false) {
   const tomorrow=prayer.start>today[today.length-1].start;
   const key=prayer.start+':'+tomorrow;
   if (element.dataset.prayerStatus!==key) {
     element.dataset.prayerStatus=key;
     element.dataset.prayerPhase='next';
     const [ar,en]=prayer.name;
     const title=caption('باقي على صلاة '+ar,'Time until '+en);
     const when=tomorrow?caption('موعدها غداً','Tomorrow'):caption('موعدها','Prayer time');
     const countdown='<span class="mosh-prayer-copy"><span class="mosh-prayer-heading">'+title+'</span>'+
       '<span class="mosh-prayer-countdown"><bdi dir="ltr"></bdi></span></span>';
     const appointment='<span class="mosh-prayer-when">'+when+' '+timeLabel(prayer.start)+'</span>';
     if (showDial) {
       element.innerHTML='<span class="mosh-prayer-icon">'+mosqueIcon+'</span>'+
         '<span class="mosh-prayer-copy">'+countdown+appointment+'</span>'+prayerDial(prayer.start);
     } else {
       element.innerHTML=skyline+'<span class="mosh-prayer-info">'+countdown+appointment+
         '<svg class="prayer-chevron" aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="m10 3-5 5 5 5"/></svg>'+
         '<span aria-hidden="true" class="prayer-track"></span></span>';
     }
     element.hidden=false;
   }
   const counter=element.querySelector('.mosh-prayer-countdown bdi');
   const value=countdownText(prayer.start-now);
   if (counter.textContent!==value) counter.textContent=value;
   if (!showDial) {
     // Keep one interval between successive calls, even across sunrise and midnight.
     const progress=100*(now-previous.start)/(prayer.start-previous.start);
     const track=element.querySelector('.prayer-track');
     const value=Number(progress.toFixed(1))+'%';
     if (track.style.getPropertyValue('--elapsed')!==value) track.style.setProperty('--elapsed',value);
     const sky=now>=today[0].end && now<today[3].start?'day':'night';
     if (element.dataset.sky!==sky) element.dataset.sky=sky;
   }
 }

 function updatePresentation() {
   clearTimeout(presentationTimer);
   if (!signedIn() || document.visibilityState==='hidden') return;
   const button=document.getElementById('moshPrayerClock');
   const dashboardVisible=button?.closest('.view')?.classList.contains('active');
   const dialog=document.getElementById(dialogId);
   if (!dashboardVisible && !dialog?.open) return;
   const now=time();
   updateSchedule(now);
   const nextIndex=all.findIndex(prayer=>prayer.start>now);
   if (nextIndex<1) return;
   const next=all[nextIndex], previous=all[nextIndex-1];
   if (dashboardVisible) renderPrayerStatus(button,next,previous,now);
   if (dialog?.open) {
     const active=now<previous.end?previous:null;
     renderPrayerStatus(dialog.querySelector('.mosh-prayer-summary'),next,previous,now,true);
     renderScheduleRows(dialog);
     for (const row of dialog.querySelectorAll('tbody tr')) {
       const start=Number(row.dataset.prayerStart);
       const status=start===active?.start?'current':start===next?.start?'next':'';
       if ((row.dataset.prayerPhase || '')===status) continue;
       row.dataset.prayerPhase=status;
       row.querySelector('[data-prayer-tag="current"]').hidden=status!=='current';
       row.querySelector('[data-prayer-tag="next"]').hidden=status!=='next';
     }
   }
   presentationTimer=setTimeout(updatePresentation,1025-now%1000);
 }

 function deliver(reminder, owner) {
   const id=reminder.prayer.key+'-'+reminder.kind+'-'+reminder.at;
   const storageKey='mosh.prayer-reminders.v1.'+encodeURIComponent(owner);
   const send=()=>{
     if (signedIn()!==owner || time()>=reminder.at+deliveryWindow) return;
     let saved = localReceipts;
     try {
       const entries=JSON.parse(localStorage.getItem(storageKey) || '[]');
       if (Array.isArray(entries)) saved=entries;
     } catch (_) { /* Keep in-tab receipts if storage is unavailable. */ }
     if (saved.includes(id) || localReceipts.includes(id)) return;
     const [ar,en]=reminder.prayer.name;
     const variant=reminder.prayer.key+':'+reminder.kind;
     const delivered=reminder.kind==='start'
       ? alerts.notifyLocalReminder(id,'دخل وقت صلاة '+ar+'.','It is time for '+en+' prayer.',variant)
       : alerts.notifyLocalReminder(id,'بقيت خمس دقائق على نهاية وقت صلاة '+ar+'.','Five minutes left for '+en+' prayer.',variant);
     if (!delivered) return;
     localReceipts=[...saved,id].slice(-30);
     try { localStorage.setItem(storageKey,JSON.stringify(localReceipts)); } catch (_) {}
   };
   if (navigator.locks?.request) {
     void navigator.locks.request(storageKey,send).catch(send);
   } else send();
 }

 function tick() {
   clearTimeout(timer);
   const owner=signedIn();
   if (!owner) { timer=setTimeout(tick,15_000); return; }
   if (session!==owner) { session=owner; localReceipts=[]; }
   const now=time();
   updateSchedule(now);
   updatePresentation();
   for (const event of reminders) {
     if (now>=event.at && now<event.at+deliveryWindow) deliver(event,owner);
   }
   const nextReminder=reminders.find(event=>event.at>now);
   const nextEnd=all.find(prayer=>prayer.end>now);
   const nextUpdate=Math.min(now+45_000,nextReminder?.at ?? Infinity,nextEnd?.end ?? Infinity);
   timer=setTimeout(tick,Math.max(200,nextUpdate-now));
 }

 document.addEventListener('click',event=>{
   if (event.target.closest('#moshPrayerClock')) openSchedule();
 });
 document.addEventListener('mosh:desktop-prayer-open',openSchedule);
 for (const event of ['mosh:ui-ready','mosh:page-mounted','mosh:section-enter','visibilitychange']) document.addEventListener(event,tick);
 window.addEventListener('focus',tick);
 document.addEventListener('close',event=>{
   if (event.target.id===dialogId) updatePresentation();
 },true);
 for (const event of ['mosh:logout-complete','mosh:session-expired']) {
   document.addEventListener(event,()=>{
     preview.close(dialogId,true);
     const button=document.getElementById('moshPrayerClock');
     if (button) {
       button.hidden=true;
       delete button.dataset.prayerStatus;
     }
     clearTimeout(presentationTimer);
     session='';
     localReceipts=[];
   });
 }
 tick();
})();
