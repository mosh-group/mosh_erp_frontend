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
 const presets = [30,15,10,5];
 const settingsKey = owner => 'mosh.prayer-leads.v1.'+encodeURIComponent(owner);
 const validLead = minutes => Number.isInteger(minutes) && minutes>=1 && minutes<=60;
 const modes = {
   chime:['رنّة قصيرة','Chime'],voice:['تذكير صوتي','Arabic voice'],
   adhan:['تكبيرات مكة','Makkah takbirs'],full:['أذان مكة كامل','Full Makkah adhan'],silent:['صامت','Silent']
 };
 let preferences = {}, selected = '', player, playback;

 function signedIn() {
   const user = window.MoshApi?.user;
   if (!user?.id || user.active === false || user.mustChange || document.documentElement.classList.contains('mosh-booting')) return '';
   return String(user.id);
 }

 function caption(source, english) {
   return window.MoshLanguage?.markup(source,english) ?? preview.esc(source);
 }

 function readPreferences(owner) {
   try {
     const data=JSON.parse(localStorage.getItem(settingsKey(owner)));
     if (data && typeof data==='object' && !Array.isArray(data)) return data;
   } catch (_) { /* Existing reminders also work when local storage is unavailable. */ }
   return {};
 }

 function leads(key) {
   const values=Array.isArray(preferences[key]) ? preferences[key].filter(validLead) : [];
   return [...new Set(values)].sort((a,b)=>b-a);
 }

 function soundFor(variant) {
   const value=preferences.sounds?.[variant];
   return typeof value==='string' && Object.hasOwn(modes,value) ? value : 'chime';
 }

 function loadOwner(owner) {
   if (session===owner) return;
   stopAudio();
   if (session && panel()?.open) preview.close(dialogId,true);
   session=owner;
   localReceipts=[];
   selected='';
   preferences=owner ? readPreferences(owner) : {};
   buildReminders();
 }

 function buildReminders() {
   // A reminder before Asr, Maghrib or Isha may coincide with the previous prayer's ending alert.
   const events=new Map();
   for (const prayer of all) {
     const at=prayer.end-reminderLead;
     events.set(at,{prayer,at,kind:'ending'});
     events.set(prayer.start,{prayer,at:prayer.start,kind:'start'});
   }
   for (const prayer of all) {
     for (const minutes of leads(prayer.key)) {
       const at=prayer.start-minutes*60_000;
       const prior=events.get(at);
       events.set(at,{prayer,at,kind:'before-'+minutes,minutes,ending:prior?.kind==='ending'?prior.prayer:null});
     }
   }
   reminders=[...events.values()].filter(item=>Number.isFinite(item.at)).sort((a,b)=>a.at-b.at);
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
   buildReminders();
 }

 function timeLabel(value) {
   const [ar,en] = timeFormatters.map(formatter=>formatter.format(value));
   return '<time class="mosh-prayer-time" datetime="'+new Date(value).toISOString()+'">'+caption(ar,en)+'</time>';
 }

 const bell='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 9a6 6 0 1 0-12 0c0 5-3 6-3 8h18c0-2-3-3-3-8M10 21h4M12 2v1"/></svg>';
 const playIcon='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 3 21 12 6 21Z"/></svg>';
 const lang=(ar,en)=>document.documentElement.lang==='en'?en:ar;
 const panel=()=>document.getElementById(dialogId);

 function stopAudio() {
   if (!playback) return;
   playback.request?.abort();
   playback.observer?.disconnect();
   playback.button.remove();
   playback=null;
   if (!player) return;
   player.pause();
   player.removeAttribute('src');
   player.load();
 }

 function recording(sound,key,kind) {
   if (sound==='full') return 'vendor/prayer/makkah-full.mp3';
   if (sound==='adhan') return 'vendor/prayer/makkah.mp3';
   if (sound!=='voice' || !Object.hasOwn(prayers,key)) return '';
   // Custom offsets use a general announcement so the spoken time can never be wrong.
   const clip=kind==='start' ? key : kind==='ending' ? 'ending' :
     presets.some(n=>kind==='before-'+n) ? kind+'-'+key : 'before';
   return 'vendor/prayer/voice/'+clip+'.mp3';
 }

 function bundledPath(file) {
   const path=window.MoshApi?.prayerAssets?.[file];
   return typeof path==='string' && /^vendor\/prayer-[a-zA-Z0-9-]+\.txt$/.test(path) ? path : '';
 }

 async function playAudio(sound,key,kind,receipt='') {
   stopAudio();
   const owner=signedIn();
   if (!owner || sound==='silent') return;
   if (sound==='chime') { alerts.queueSound(['prayer-preview:'+Date.now()]); return; }
   const file=recording(sound,key,kind);
   if (!file) return;
   const current=playback={};
   const button=current.button=document.createElement('button');
   button.type='button';
   button.className='prayer-stop';
   button.dataset.alarmStop='';
   button.innerHTML='■ '+caption('إيقاف الصوت','Stop audio');
   button.onclick=stopAudio;
   // Keep the stop control accessible even if a dialog is opened or closed mid-playback.
   const mount=()=>{
     const host=Array.from(document.querySelectorAll('dialog[open]')).sort((a,b)=>(a._r19OpenedOrder||0)-(b._r19OpenedOrder||0)).pop() || document.body;
     if (button.parentElement!==host) host.appendChild(button);
   };
   mount();
   current.observer=new MutationObserver(mount);
   current.observer.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
   const failure=()=>{
     if (playback!==current) return;
     stopAudio();
     if (owner!==signedIn()) return;
     if (receipt) alerts.queueSound(['prayer-fallback:'+receipt]);
     else setStatus('تعذّر تشغيل الصوت. تأكّد من السماح بتشغيل الصوت بالموقع.','Audio unavailable. Allow sound for this site.');
   };
   try {
     let source=file;
     const path=bundledPath(file);
     if (path) {
       current.request=new AbortController();
       const response=await fetch(path,{signal:current.request.signal,credentials:'omit'});
       if (!response.ok) throw new Error('Missing prayer recording');
       source=await response.text();
       if (playback!==current) return;
       if (owner!==signedIn() || !alerts.soundEnabled()) return stopAudio();
       if (!source.startsWith('data:audio/mpeg;base64,')) throw new Error('Invalid prayer recording');
     }
     player ||= new Audio();
     player.onended=()=>{ if (playback===current) stopAudio(); };
     player.onerror=failure;
     player.src=source;
     await player.play();
   } catch (_) { failure(); }
 }

 function setStatus(ar,en) {
   const box=panel()?.querySelector('[data-alarm-status]');
   if (box) box.innerHTML=caption(ar,en);
 }

 function alarmRow(prayer,kind,label,at) {
   const value=soundFor(prayer.key+':'+kind);
   const options=Object.entries(modes).map(([mode,name])=>
     '<option value="'+mode+'"'+(value===mode?' selected':'')+'>'+lang(...name)+'</option>').join('');
   const canPreview=value!=='silent';
   return '<div class="pr-alarm-row"><label for="pr-'+kind+'">'+caption(...label)+timeLabel(at)+'</label>'+
     '<select id="pr-'+kind+'" data-mosh-select-search="off" data-alarm-sound="'+kind+'">'+options+'</select>'+
     '<button type="button" data-alarm-preview="'+kind+'" aria-label="'+lang('تجربة الصوت','Preview sound')+' · '+lang(...label)+'"'+(canPreview?'':' disabled')+'>'+playIcon+'</button></div>';
 }

 function refreshEditor() {
   const dialog=panel();
   if (!dialog?.open) return;
   const editor=dialog.querySelector('[data-alarm-editor]');
   if (!editor) return;
   for (const b of dialog.querySelectorAll('[data-alarm-prayer]')) {
     const key=b.dataset.alarmPrayer;
     const count=leads(key).length;
     b.setAttribute('aria-expanded',String(key===selected));
     b.querySelector('small').textContent=count||'';
     b.classList.toggle('configured',!!count || ['start','ending'].some(kind=>soundFor(key+':'+kind)!=='chime'));
   }
   const prayer=today.find(p=>p.key===selected);
   editor.hidden=!prayer;
   if (!prayer) { editor.replaceChildren(); return; }
   const active=leads(selected);
   const choices=[...new Set([...presets,...active])].sort((a,b)=>b-a);
   const [ar,en]=prayer.name;
   const customVoice=active.some(n=>!presets.includes(n) && soundFor(selected+':before-'+n)==='voice');
   const rows=active.map(minutes=>alarmRow(prayer,'before-'+minutes,
     ['قبل '+minutes+' د',minutes+' min before'],prayer.start-minutes*60_000));
   rows.push(alarmRow(prayer,'start',['وقت الأذان','At prayer time'],prayer.start));
   const next=today.find(p=>p.start===prayer.end);
   const merged=next && leads(next.key).includes(5);
   if (!merged) rows.push(alarmRow(prayer,'ending',['قبل النهاية بـ٥ د','5 min before end'],prayer.end-reminderLead));
   editor.innerHTML='<header><strong>'+caption('منبّهات '+ar,en+' reminders')+'</strong>'+
     '<button type="button" data-alarm-done>'+caption('تم','Done')+'</button></header>'+
     '<div class="pr-lead-title">'+caption('نبّهني قبل الأذان','Remind me before prayer')+'</div>'+
     '<div class="pr-presets">'+choices.map(n=>'<button type="button" data-lead="'+n+'" aria-pressed="'+active.includes(n)+'">'+
     caption(n+' د',n+' min')+'</button>').join('')+
     '<form><input type="text" inputmode="numeric" data-alarm-minutes maxlength="2" autocomplete="off" placeholder="'+lang('دقائق','Min')+'" aria-label="'+lang('من دقيقة إلى ٦٠ دقيقة','1 to 60 minutes')+'">'+
     '<button type="submit" data-alarm-add aria-label="'+lang('إضافة منبّه','Add reminder')+'">+</button></form></div>'+
     '<div class="pr-alarm-list">'+rows.join('')+'</div>'+
     (merged?'<small>'+caption('تنبيه نهاية الوقت مدمج مع منبّه '+next.name[0]+' قبل الأذان بخمس دقائق.','The ending reminder uses the 5-minute '+next.name[1]+' reminder.')+'</small>':'')+
     (customVoice?'<small>'+caption('للمدد المخصّصة تسمع «اقترب موعد الأذان» وتظهر الدقائق في الإشعار.','Custom intervals play a general Arabic reminder. The notification shows the minutes.')+'</small>':'')+
     '<div data-alarm-status role="status">'+caption('تُحفظ اختياراتك تلقائياً على هذا الجهاز.','Changes are saved on this device.')+'</div>'+
     '<a class="pr-credit" href="'+(bundledPath('vendor/prayer/SOURCES.txt') || 'vendor/prayer/SOURCES.txt')+'" target="_blank" rel="noopener">'+caption('مصادر التسجيلات','Recording credits')+'</a>';
   editor.querySelector('form').onsubmit=event=>{
     event.preventDefault();
     const input=editor.querySelector('input');
     const n=Number(input.value.trim().replace(/[٠-٩]/g,d=>d.charCodeAt(0)-1632).replace(/[۰-۹]/g,d=>d.charCodeAt(0)-1776));
     if (!validLead(n)) return setStatus('أدخل من دقيقة إلى ٦٠ دقيقة.','Enter 1 to 60 minutes.');
     if (leads(selected).includes(n)) return setStatus('هذا المنبّه موجود.','This reminder is already set.');
     toggleLead(n);
   };
 }

 function saveSettings(change,focus) {
   if (!session || signedIn()!==session || !selected) return;
   const data=readPreferences(session);
   if (!data.sounds || typeof data.sounds!=='object' || Array.isArray(data.sounds)) data.sounds={};
   change(data);
   try { localStorage.setItem(settingsKey(session),JSON.stringify(data)); }
   catch (_) {
     refreshEditor();
     setStatus('تعذّر حفظ المنبّهات على هذا الجهاز.','Unable to save reminders on this device.');
     return;
   }
   preferences=data;
   buildReminders();
   refreshEditor();
   panel().querySelector(focus)?.focus({preventScroll:true});
   tick();
 }

 function toggleLead(n) {
   if (!validLead(n)) return;
   const active=leads(selected);
   saveSettings(data=>{
     data[selected]=active.includes(n) ? active.filter(v=>v!==n) : [...active,n];
     delete data.sounds[selected+':before-'+n];
   },'[data-lead="'+n+'"]');
 }

 function editAlarms(key) {
   stopAudio();
   const previous=selected;
   selected=key;
   refreshEditor();
   const dialog=panel();
   const control=key?dialog.querySelector('[data-alarm-editor]'):dialog.querySelector('[data-alarm-prayer="'+previous+'"]');
   control?.focus({preventScroll:true});
   control?.scrollIntoView({block:'nearest'});
 }

 function renderScheduleRows(dialog) {
   const body=dialog.querySelector('tbody');
   if (body.dataset.date === dateKey) return;
   body.dataset.date=dateKey;
   body.innerHTML=today.map(prayer=>
     '<tr data-prayer-start="'+prayer.start+'"><th scope="row"><div class="mosh-prayer-row-name">'+caption(...prayer.name)+
     '<span class="mosh-prayer-tag" data-prayer-tag="current" hidden>'+caption('الآن','Now')+'</span>'+
     '<span class="mosh-prayer-tag" data-prayer-tag="next" hidden>'+caption('القادمة','Next')+'</span>'+
     '</div></th><td>'+timeLabel(prayer.start)+'</td><td>'+timeLabel(prayer.end)+'</td>'+
     '<td><button type="button" data-alarm-prayer="'+prayer.key+'" aria-controls="prayerEditor" aria-label="'+
     lang('منبّهات '+prayer.name[0],prayer.name[1]+' reminders')+'">'+bell+'<small></small></button></td></tr>'
   ).join('');
   refreshEditor();
 }

 function openSchedule() {
   if (!signedIn()) return;
   loadOwner(signedIn());
   selected='';
   updateSchedule(time());
   const title=window.MoshLanguage?.uiCaption('مواقيت الصلاة · دمشق','Prayer Times · Damascus') ?? 'مواقيت الصلاة · دمشق';
   const table='<table class="mosh-prayer-table"><thead><tr><th scope="col">'+caption('الصلاة','Prayer')+'</th><th scope="col">'+caption('دخول الوقت','Starts')+'</th><th scope="col">'+caption('نهاية الوقت','Ends')+'</th><th scope="col">'+caption('منبّه','Alert')+'</th></tr></thead><tbody></tbody></table>';
   const dialog=preview.dialog(dialogId,title,'<div class="mosh-prayer-summary"></div>'+table+
     '<section id="prayerEditor" data-alarm-editor hidden tabindex="-1"></section>'+
     '<div class="pr-hint">'+caption('اضغط على الجرس لضبط منبّهات يومية أثناء فتح موش.','Select a bell for daily reminders while MOSH is open.')+'</div>');
   dialog.onclick=event=>{
     const b=event.target.closest('button');
     if (!b || !session || signedIn()!==session) return;
     const d=b.dataset;
     if (d.alarmPrayer) editAlarms(selected===d.alarmPrayer?'':d.alarmPrayer);
     else if ('alarmDone' in d) editAlarms('');
     else if (d.lead) toggleLead(Number(d.lead));
     else if (d.alarmPreview) {
       if (!alerts.soundEnabled()) return setStatus('فعّل الصوت من مركز الإشعارات لتجربة المنبّه.','Enable sound in Notifications to preview.');
       playAudio(soundFor(selected+':'+d.alarmPreview),selected,d.alarmPreview);
     }
   };
   dialog.onchange=event=>{
     const kind=event.target.dataset.alarmSound;
     if (!kind || !Object.hasOwn(modes,event.target.value)) return;
     stopAudio();
     saveSettings(data=>{ data.sounds[selected+':'+kind]=event.target.value; },'[data-alarm-sound="'+kind+'"]');
   };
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
   const id=(reminder.ending ? reminder.ending.key+'-ending' : reminder.prayer.key+'-'+reminder.kind)+'-'+reminder.at;
   const storageKey='mosh.prayer-reminders.v1.'+encodeURIComponent(owner);
   const send=()=>{
     if (signedIn()!==owner || !reminders.includes(reminder) || time()>=reminder.at+deliveryWindow) return;
     let saved = localReceipts;
     try {
       const entries=JSON.parse(localStorage.getItem(storageKey) || '[]');
       if (Array.isArray(entries)) saved=entries;
     } catch (_) { /* Keep in-tab receipts if storage is unavailable. */ }
     if (saved.includes(id) || localReceipts.includes(id)) return;
     const [ar,en]=reminder.prayer.name;
     const variant=reminder.prayer.key+':'+reminder.kind;
     const {minutes,ending}=reminder;
     let message;
     if (minutes) {
       const duration=minutes===1?'دقيقة':minutes===2?'دقيقتين':minutes+(minutes<=10?' دقائق':' دقيقة');
       message=['أذان '+ar+' بعد '+duration+'.',en+' starts in '+minutes+(minutes===1?' minute.':' minutes.')];
       if (ending) {
         message[0]+=' بقيت خمس دقائق على نهاية وقت صلاة '+ending.name[0]+'.';
         message[1]+=' Five minutes left for '+ending.name[1]+' prayer.';
       }
     } else message=reminder.kind==='start'
       ? ['حان الآن موعد صلاة '+ar+'.','It is time for '+en+' prayer.']
       : ['بقيت خمس دقائق على نهاية وقت صلاة '+ar+'.','Five minutes left for '+en+' prayer.'];
     const sound=soundFor(variant);
     // A hidden tab without desktop notifications cannot present a silent alert.
     if (sound==='silent' && document.visibilityState==='hidden' && !alerts.desktopEnabled?.()) return;
     const delivered=alerts.notifyLocalReminder(id,...message,variant,{silent:sound!=='chime'});
     if (!delivered) return;
     localReceipts=[...saved,id].slice(-320);
     try { localStorage.setItem(storageKey,JSON.stringify(localReceipts)); } catch (_) {}
     if (sound!=='chime' && sound!=='silent' && alerts.soundEnabled?.()) {
       playAudio(sound,reminder.prayer.key,reminder.kind,id);
     }
   };
   if (navigator.locks?.request) {
     void navigator.locks.request(storageKey,send).catch(send);
   } else send();
 }

 function tick() {
   clearTimeout(timer);
   const owner=signedIn();
   loadOwner(owner);
   if (!owner) { timer=setTimeout(tick,15_000); return; }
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
 window.addEventListener('pagehide',stopAudio);
 document.addEventListener('mosh:r19-change',()=>{
   if (playback && !alerts.soundEnabled()) stopAudio();
 });
 document.addEventListener('mosh:interface-language',()=>{
   const dialog=panel();
   if (!dialog?.open) return;
   delete dialog.querySelector('tbody').dataset.date;
   updatePresentation();
 });
 window.addEventListener('storage',event=>{
   if (!session || (event.key!==null && event.key!==settingsKey(session))) return;
   preferences=readPreferences(session);
   buildReminders();
   refreshEditor();
   tick();
 });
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
     loadOwner('');
   });
 }
 tick();
})();
