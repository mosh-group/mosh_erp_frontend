// Real notification module with isolated clock, DOM and authenticated inbox; no HTTP/database.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../js/r19-notifications.js'),'utf8');
const notice=(id,extra={})=>({id,type:'hr',title:'عنوان '+id,body:'رسالة '+id,source:'الموارد البشرية',recipientIds:['EMP-A'],createdAt:'2026-11-22T10:00:00Z',...extra});
async function fixture(initial=[],options={}){
 let clock=options.now??1000000,serial=0,current=initial,handler=null;const timers=new Map(),nodes=[],events=new Map(),calls=[],storage=options.storage||new Map();
 const audio={created:0,notes:[]}, native={items:[],focuses:0,permissionRequests:0}, preferences=new Map();
 const bridge={accounts:[],items:[],views:[],open:null};
 class FakeNotification {
  static permission=options.desktopPermission;
  static async requestPermission(){
   native.permissionRequests++;
   return this.permission=options.permissionResult??this.permission;
  }
  constructor(title,settings){
   if(options.failDesktop)throw Error('Desktop notification unavailable');
   this.title=title;this.settings=settings;this.closed=false;
   native.items.push(this);
  }
  close(){this.closed=true;this.onclose?.();}
 }
 class FakeAudioContext {
  constructor(){audio.created++;this.state='suspended';this.currentTime=0;this.destination={};}
  async resume(){this.state='running';}
  createGain(){return{connect(){},gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}}};}
  createOscillator(){
   const frequency={value:0,setValueAtTime(value){this.value=value;}};
   return{frequency,connect(){},start(at){audio.notes.push({at,frequency:frequency.value});},stop(){}};
  }
 }
 const account={id:'USER-A',employeeId:'EMP-A',active:true},document={
  visibilityState:options.hidden?'hidden':'visible',focused:options.focused!==false,
  get hidden(){return this.visibilityState==='hidden';},hasFocus(){return this.focused;},
 };
 function node(tag='div'){
  const attrs={},listeners=new Map();return{tagName:tag.toUpperCase(),dataset:{},children:[],hidden:false,isConnected:true,classList:{contains:()=>false},
   setAttribute(k,v){attrs[k]=v;},getAttribute:k=>attrs[k]??null,hasAttribute:k=>k in attrs,
   appendChild(el){el.parentElement=this;this.children.push(el);nodes.push(el);return el;},remove(){this.isConnected=false;},
   addEventListener(k,fn){listeners.set(k,fn);},fire(k,event={}){listeners.get(k)?.(event);},
   querySelector(selector){if(selector==='.r19-popup-close')return this.closeButton??=node('button');return null;},
   closest:()=>null,showPopover(){this.popoverShown=true;},hidePopover(){this.popoverShown=false;}};
 }
 Object.assign(document,{body:node('body'),documentElement:{lang:options.language||'ar',classList:{contains:()=>!!options.booting}},createElement:node,getElementById:id=>nodes.find(n=>n.isConnected&&n.id===id)||null,querySelectorAll:()=>[],
  addEventListener(k,fn){if(!events.has(k))events.set(k,[]);events.get(k).push(fn);},dispatchEvent(e){for(const fn of events.get(e.type)||[])fn(e);}});
 const api={user:account,auth:{users:[account]},request:async(route,opts)=>{calls.push({route,opts});if(handler)return handler(route,opts);return{items:JSON.parse(JSON.stringify(current)),_version:1};}};
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const P={user:()=>api.user,role:()=> 'employee',esc,get:(key,fallback)=>key.startsWith('alerts19.options.')
  ?{sound:!options.muted,...(options.desktop===undefined?{}:{desktop:options.desktop}),...preferences.get(key)}:fallback,
  set(key,value){preferences.set(key,value);},close(){},dialog(){},toast(){},emit(){}};
 const window={MoshApi:api,MoshPreview19:P,isSecureContext:options.secure!==false,addEventListener(){},focus(){native.focuses++;}};
 if(options.bridge){
  window.MoshDesktopAlerts={
   setAccount:id=>bridge.accounts.push(id),
   show:item=>{bridge.items.push({...item});return options.bridgeAccept!==false;},
   onOpen:callback=>{bridge.open=callback;},
  };
  window.MoshCommunication09={open:kind=>bridge.views.push(kind)};
  document.addEventListener('mosh:desktop-prayer-open',()=>bridge.views.push('prayer'));
 }
 if(options.desktopPermission!==undefined)window.Notification=FakeNotification;
 if(options.audio)window.AudioContext=FakeAudioContext;
 const context=vm.createContext({window,document,Notification:window.Notification,isSecureContext:window.isSecureContext,MoshApi:api,state:{salesTasks:[],hrAnnouncements:[]},console,Date:class extends Date{static now(){return clock;}},Event,Intl,Map,Set,Uint8Array,
  localStorage:{getItem:k=>{if(options.noStorage)throw Error('blocked');return storage.get(k)||null;},setItem:(k,v)=>{if(options.noStorage)throw Error('blocked');storage.set(k,v);}},
  requestAnimationFrame:()=>1,MutationObserver:class{observe(){}},setInterval:()=>1,setTimeout:(fn,ms)=>{const id=++serial;timers.set(id,{fn,at:clock+ms});return id;},clearTimeout:id=>timers.delete(id)});
 vm.runInContext(source,context);const alerts=window.MoshAlerts19;await alerts.refresh();
 const f={alerts,api,audio,native,bridge,document,storage,calls,context,get popup(){return document.getElementById('r19IncomingPopup');},get timers(){return timers;},setItems(v){current=v;},setRequest(fn){handler=fn;},emit(type){document.dispatchEvent({type});},
  async refresh(){return alerts.refresh(true);},advance(ms){const end=clock+ms;while(true){const next=[...timers].filter(([,t])=>t.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!next)break;clock=next[1].at;timers.delete(next[0]);next[1].fn();}clock=end;},
  async soundTick(){await new Promise(setImmediate);this.advance(1000);await new Promise(setImmediate);},
  async gesture(isTrusted=true){document.dispatchEvent({type:'keydown',key:'Enter',isTrusted,repeat:false});await this.soundTick();},
  async toggleDesktop(){
   const button=node('button');button.setAttribute('data-r19-alert-action','desktop');button.dataset.r19AlertAction='desktop';
   document.dispatchEvent({type:'click',isTrusted:true,target:{closest:()=>button},preventDefault(){},stopImmediatePropagation(){}});
   await this.soundTick();
  },
  close(){this.popup.closeButton.fire('click',{preventDefault(){},stopPropagation(){}});},switchTo(id){api.user={id:'USER-'+id,employeeId:'EMP-'+id,active:true};alerts.mount();},
  openPopup(id=this.popup.dataset.noticeId){const parent=this.popup,button=node('button');button.dataset.r19AlertOpen=id;button.setAttribute('data-r19-alert-open',id);button.closest=selector=>selector==='.r19-incoming-popup'?parent:null;const event={type:'click',target:{closest:()=>button},preventDefault(){},stopImmediatePropagation(){}};document.dispatchEvent(event);}};
 return f;
}
test('an unread notification appears for exactly five seconds without acknowledgement',async()=>{const f=await fixture([notice('one')]);assert.equal(f.popup.dataset.noticeId,'one');assert.equal(f.popup.popoverShown,true);assert.equal(f.popup.getAttribute('role'),'status');f.advance(4999);assert.ok(f.popup);f.advance(1);assert.equal(f.popup,null);assert.equal(f.alerts.unread(),1);assert.equal(f.calls.some(c=>c.route.includes('/acknowledge')),false);});
test('all inbox types use the same popup, including administrative and purchase notices',async()=>{for(const type of ['task','hr','announcement','r24-alert','r24-admin-reply','r24-decision','r24-purchase-approval']){const f=await fixture([notice(type,{type})]);assert.equal(f.popup.dataset.noticeId,type);}});
const popupRows=f=>[...f.popup.innerHTML.matchAll(/data-r19-alert-open="([^"]+)"/g)].map(match=>match[1]);
test('one list shows a whole arrival batch newest first without replay or acknowledgement',async()=>{
 const items=['first','second','third'].map((id,i)=>notice(id,{createdAt:'2026-12-22T13:00:0'+i+'Z'}));
 const f=await fixture([...items,items[0],notice('other',{recipientIds:['EMP-B']}),notice('read',{readAt:'yes'})]);
 assert.deepEqual(popupRows(f),['third','second','first']);
 assert.match(f.popup.innerHTML,/r19-popup-count">3</);
 assert.match(f.popup.innerHTML,/عرض كل الإشعارات/);
 f.advance(3000);await f.refresh();f.advance(1999);
 assert.ok(f.popup);f.advance(1);assert.equal(f.popup,null);
 await f.refresh();assert.equal(f.popup,null);
 assert.ok(f.calls.every(c=>c.route==='/r19/notifications'));
});
test('a later arrival joins the open card, hover pauses expiry and dismissal covers the batch',async()=>{
 const f=await fixture([notice('one')]),card=f.popup;
 f.advance(4999);
 f.setItems([notice('two'),notice('one')]);await f.refresh();f.advance(1);
 assert.equal(f.popup,card);
 assert.deepEqual(popupRows(f),['two','one']);
 card.fire('pointerenter',{pointerType:'mouse'});f.advance(15000);assert.equal(f.popup,card);
 card.fire('pointerleave');f.advance(5000);assert.equal(f.popup,null);
 assert.equal(f.alerts.unread(),2);
});
test('new arrivals appear even after the prior card has expired',async()=>{const f=await fixture();assert.equal(f.popup,null);f.setItems([notice('new')]);await f.refresh();assert.equal(f.popup.dataset.noticeId,'new');});
test('repeated polling never restarts a timer or duplicates an alert',async()=>{const f=await fixture([notice('same')]);f.advance(3000);await f.refresh();f.advance(2000);assert.equal(f.popup,null);await f.refresh();assert.equal(f.popup,null);});
test('a temporary omission and later reappearance do not replay a presented notice',async()=>{const f=await fixture([notice('same')]);f.advance(5000);f.setItems([]);await f.refresh();f.setItems([notice('same')]);await f.refresh();assert.equal(f.popup,null);});
test('reloads remember presentation IDs without storing private title or body',async()=>{const storage=new Map();const first=await fixture([notice('seen')],{storage});assert.ok(first.popup);const second=await fixture([notice('seen'),notice('unseen')],{storage});assert.equal(second.popup.dataset.noticeId,'unseen');for(const raw of storage.values()){assert.equal(raw.includes('عنوان'),false);assert.equal(raw.includes('رسالة'),false);}});
test('read notices, inherited source receipts and other recipients never produce cards',async()=>{const f=await fixture([notice('read',{readAt:'2026-11-22'}),notice('other',{recipientIds:['EMP-B']})]);assert.equal(f.popup,null);f.context.state.hrAnnouncements=[{id:'a',readBy:['EMP-A']}];f.setItems([notice('announcement',{type:'announcement',sourceId:'a'})]);await f.refresh();assert.equal(f.popup,null);});
test('account switching clears cards and queued text immediately and separates history',async()=>{const f=await fixture([notice('same'),notice('queued')]);f.setItems([notice('same',{recipientIds:['EMP-B']})]);f.switchTo('B');assert.equal(f.popup,null);await f.refresh();assert.equal(f.popup.dataset.noticeId,'same');f.advance(5000);assert.equal(f.popup,null);assert.equal(f.storage.size,2);});
test('logout and session expiration clear every card and timer',async()=>{for(const event of ['mosh:logout-complete','mosh:session-expired']){const f=await fixture([notice('one'),notice('two')]);f.api.user=null;f.emit(event);assert.equal(f.popup,null);f.advance(10000);assert.equal(f.popup,null);assert.equal(f.timers.size,0);}});
test('an old response cannot reappear after the same account logs out and back in',async()=>{const f=await fixture();let release;f.setRequest(()=>new Promise(resolve=>release=resolve));const old=f.refresh();f.emit('mosh:logout-complete');f.setRequest(null);f.setItems([notice('current')]);f.alerts.mount();await f.refresh();release({items:[notice('stale')],_version:1});await old;assert.equal(f.popup.dataset.noticeId,'current');assert.equal(f.alerts.rows().some(n=>n.id==='stale'),false);});
test('read and withdrawn items disappear from the visible list on refresh',async()=>{
 const f=await fixture([notice('one'),notice('two'),notice('three')]);
 f.setItems([notice('two'),notice('three',{readAt:'now'})]);await f.refresh();
 assert.deepEqual(popupRows(f),['two']);
 assert.doesNotMatch(f.popup.innerHTML,/r19-popup-count/);
 f.setItems([]);await f.refresh();assert.equal(f.popup,null);
});
test('a hidden tab waits before presenting each queued notification',async()=>{const f=await fixture([notice('one')],{hidden:true});assert.equal(f.popup,null);f.document.visibilityState='visible';f.emit('visibilitychange');assert.equal(f.popup.dataset.noticeId,'one');});
test('closing a batch leaves all notices unread without showing the next card',async()=>{
 const storage=new Map(),items=[notice('one'),notice('two')],f=await fixture(items,{storage});
 f.close();assert.equal(f.popup,null);assert.equal(f.alerts.unread(),2);
 await f.refresh();assert.equal(f.popup,null);
 const reload=await fixture(items,{storage});assert.equal(reload.popup,null);
 for(const raw of storage.values())assert.doesNotMatch(raw,/عنوان|رسالة/);
});
test('opening the native notification details does not mark it read',async()=>{const f=await fixture([notice('one')]);f.openPopup();assert.equal(f.popup,null);assert.equal(f.alerts.unread(),1);assert.equal(f.calls.some(c=>c.route.includes('/acknowledge')),false);});
test('server errors preserve displayed notifications without manufacturing new ones',async()=>{const f=await fixture([notice('one')]);f.setRequest(()=>{throw Error('offline');});assert.equal(await f.refresh(),false);assert.equal(f.popup.dataset.noticeId,'one');f.advance(5000);assert.equal(f.popup,null);});
test('title, message, source and IDs are escaped before presentation',async()=>{const f=await fixture([notice('unsafe"id',{title:'<img src=x onerror=alert(1)>',body:'<script>bad()</script>',source:'<b>name</b>'})]);assert.equal(f.popup.innerHTML.includes('<img'),false);assert.equal(f.popup.innerHTML.includes('<script>'),false);assert.ok(f.popup.innerHTML.includes('&lt;script&gt;'));assert.ok(f.popup.innerHTML.includes('unsafe&quot;id'));});
test('blocked local storage still prevents duplicate cards within a session',async()=>{const f=await fixture([notice('one')],{noStorage:true});f.advance(5000);await f.refresh();assert.equal(f.popup,null);});
test('the real exit guard cannot mistake popup dismissal for closing a dirty form',async()=>{const f=await fixture([notice('one')]);const close=f.popup.innerHTML.match(/<button[^>]*class="r19-popup-close"[^>]*>(.*?)<\/button>/s)[1];const guard=fs.readFileSync(path.join(__dirname,'../js/61-mosh-r14-system-polish.js'),'utf8');const context=vm.createContext({text:el=>el.textContent.replace(/\s+/g,' ').trim()});vm.runInContext(guard.slice(guard.indexOf('function exitCandidate('),guard.indexOf('function performEscape(')),context);assert.equal(context.exitCandidate({hasAttribute:()=>false,closest:()=>null,textContent:close.replace(/<[^>]+>/g,'')}),false);});
test('a batch skips items presented by another tab while this tab was hidden',async()=>{
 const storage=new Map(),f=await fixture([notice('one'),notice('two')],{storage,hidden:true});
 await fixture([notice('two')],{storage});
 f.document.visibilityState='visible';f.emit('visibilitychange');
 assert.deepEqual(popupRows(f),['one']);
 f.advance(5000);assert.equal(f.popup,null);
});
test('a modal popover fallback remains usable in browsers without the popover method',async()=>{const f=await fixture();const create=f.document.createElement;f.document.createElement=tag=>{const el=create(tag);delete el.showPopover;delete el.hidePopover;return el;};f.setItems([notice('one')]);assert.equal(await f.refresh(),true);assert.ok(f.popup);f.advance(5000);assert.equal(f.popup,null);});
test('notices wait until the login boot screen has finished before starting five seconds',async()=>{const opts={booting:true},f=await fixture([notice('one')],opts);assert.equal(f.popup,null);opts.booting=false;f.alerts.mount();assert.ok(f.popup);f.advance(4999);assert.ok(f.popup);f.advance(1);assert.equal(f.popup,null);});

test('marketing handoffs localize the action and preserve the escaped task name',async()=>{
 const f=await fixture([],{language:'en'});
 const translated=(source,english)=>english||source;
 f.context.window.MoshLanguage={markup:translated,uiCaption:translated,uiPlain:value=>value};
 f.setItems([notice('review',{type:'task',taskEvent:'assignment',taskId:'T1',
  title:'مهمة بانتظار موافقتك: إعلان <صيف>',
  body:'راجع العمل وأرسله لمدير القسم المنفّذ للاعتماد النهائي أو اطلب تعديلاً من المنفّذ.'})]);
 assert.equal(await f.refresh(),true);
 assert.match(f.popup.innerHTML,/Delivered to Marketing: إعلان &lt;صيف&gt;/);
 assert.match(f.popup.innerHTML,/Continue with the task or request changes/);
 assert.doesNotMatch(f.popup.innerHTML,/final approval|production manager/);
});

test('old and current handoffs tell the recipient they can continue directly',async()=>{
 for(const body of [
  'راجع العمل وأرسله لمدير القسم المنفّذ للاعتماد النهائي أو اطلب تعديلاً من المنفّذ.',
  'راجع العمل واعتمده أو اطلب تعديلاً من المنفّذ.',
  'وصلك العمل من القسم المنفّذ. يمكنك متابعته أو طلب تعديل.'
 ]){
  const f=await fixture([notice('review',{type:'task',taskEvent:'assignment',taskId:'T1',title:'مطلوب مراجعتك: إعلان',body})]);
  assert.match(f.popup.innerHTML,/متابعته أو طلب تعديل/);
  assert.match(f.popup.innerHTML,/تم تسليم العمل إليك/);
  assert.doesNotMatch(f.popup.innerHTML,/الاعتماد النهائي|مدير القسم المنفّذ/);
 }
});

test('both versions of the delivery alert explain direct publishing and voluntary feedback',async()=>{
 for (const body of [
  'اعتمد مدير القسم المنفّذ العمل وسلّمه إليك. أكمل المهمة ثم أرسلها لمدير التسويق لاعتماد النشر.',
  'سلّمك مدير القسم المنفّذ العمل. يمكنك إرساله للنشر مباشرة أو طلب رأي مديرك.'
 ]){
  const f=await fixture([notice('delivery',{type:'task',taskEvent:'assignment',taskId:'T1',title:'تم التسليم للتسويق: إعلان',body})]);
  assert.match(f.popup.innerHTML,/للنشر مباشرة أو طلب رأي مديرك/);
  assert.doesNotMatch(f.popup.innerHTML,/لاعتماد النشر/);
 }
});

test('publisher confirmation and revisions retain the same task link, exact spend and escaped employee text',async()=>{
 for(const [heading,body,englishHeading,englishBody] of [
  ['تم النشر:','مبلغ التمويل: 0.00 USD. أكّد الإنهاء لإغلاق المهمة.','Published:','Amount spent: 0.00 USD. Confirm completion to close the task.'],
  ['إرجاع من النشر:','سبب الإرجاع: فيديو <غير صالح>','Returned by Publishing:','Reason for return: فيديو <غير صالح>']
 ]){
  const f=await fixture([],{language:'en',desktopPermission:'granted',focused:false});
  const translated=(source,english)=>english||source;
  f.context.window.MoshLanguage={markup:translated,uiCaption:translated,uiPlain:value=>value};
  const refreshes=[];
  f.context.window.MoshTaskInbox49={requestRefresh:ids=>refreshes.push(...ids)};
  f.setItems([notice('workflow',{type:'task',taskEvent:'assignment',taskId:'T1',title:heading+' إعلان <صيف>',body})]);
  await f.refresh();await f.soundTick();
  assert.deepEqual(refreshes,['T1']);
  assert.ok(f.popup.innerHTML.includes(englishHeading+' إعلان &lt;صيف&gt;'));
  assert.ok(f.popup.innerHTML.includes(englishBody.replace('<','&lt;').replace('>','&gt;')));
  assert.equal(f.native.items[0].settings.body,englishBody);
 }
});

test('historical assignment notices use the current Marketing wording in app and desktop alerts',async()=>{
 const messages=['اختر موظفي السوشال ميديا لتوزيع المهمة عليهم.','اختر موظفي الكي أكاونت من التسويق لتوزيع المهمة عليهم.'];
 for(const body of messages)for(const language of ['ar','en']){
  const f=await fixture([],{language,desktopPermission:'granted',focused:false});
  const translated=(source,english)=>english||source;
  if(language==='en')f.context.window.MoshLanguage={markup:translated,uiCaption:translated,uiPlain:value=>value};
  f.setItems([notice('assignment',{type:'task',taskEvent:'assignment',body})]);
  await f.refresh();await f.soundTick();
  const expected=language==='ar'?'اختر موظفاً أو أكثر من قسم التسويق لاستلام المهمة.':'Choose one or more Marketing employees for this task.';
  assert.ok(f.popup.innerHTML.includes(expected));
  assert.equal(f.native.items[0].settings.body,expected);
 }
});

test('new assignment notices trigger one dashboard refresh only for the current recipient',async()=>{
 const f=await fixture(),batches=[];
 f.context.window.MoshTaskInbox49={requestRefresh:ids=>batches.push(Array.from(ids).sort())};
 const assignment={type:'task',taskEvent:'assignment'};
 f.setItems([notice('one',{...assignment,taskId:'T1'}),notice('two',{...assignment,taskId:'T2'}),
  notice('other',{...assignment,taskId:'other',recipientIds:['EMP-B']}),
  notice('reminder',{type:'task',taskEvent:'deadline',taskId:'later'})]);
 await f.refresh();
 await f.refresh();
 assert.deepEqual(batches,[['T1','T2']]);
});

const longPrimary=notice('long-1',{type:'long-primary',source:'متابعة وقت المهام',taskId:'T1',
 title:'تجاوزت مهمة أساسية ٨ ساعات متواصلة',body:'نور تعمل على مهمة <تصميم> منذ 22/11/2026.',
 details:{employeeName:'نور',taskTitle:'<تصميم>',side:false,startAt:Date.parse('2026-11-22T00:00:00Z')}});
function reminderDialog(f){
 const attach=id=>f.document.body.appendChild(Object.assign(f.document.createElement('div'),{id}));
 const dialog=attach('r19Alerts'),body=attach('r19AlertBody');
 dialog.classList={remove(){},toggle(){}};
 f.context.window.MoshPreview19.dialog=()=>{dialog.open=true;};
 return body;
}
test('a long primary reminder belongs to the addressed manager and is acknowledged separately from the task',async()=>{
 const f=await fixture([longPrimary,{...longPrimary,id:'other',recipientIds:['EMP-B']}]);
 assert.deepEqual(popupRows(f),['long-1']);
 assert.match(f.popup.innerHTML,/نور تعمل على مهمة &lt;تصميم&gt;/);
 const body=reminderDialog(f);
 f.openPopup();
 assert.match(body.innerHTML,/وقت المهمة/);
 assert.match(body.innerHTML,/تسجيل الاطلاع لا يوقف العدّاد/);
 assert.doesNotMatch(body.innerHTML,/استلام المهمة وبدء/);
 assert.equal(f.alerts.unread(),1);
 const readAt='2026-11-22T11:00:00Z';
 f.setRequest(()=>({readAt,inbox:{_version:2,items:[{...longPrimary,readAt}]}}));
 assert.equal(await f.alerts.acknowledge('long-1'),true);
 assert.equal(f.alerts.unread(),0);
 assert.deepEqual(f.calls.filter(c=>c.opts.method==='POST').map(c=>c.route),['/r19/notifications/long-1/acknowledge']);
});
test('the task filter includes timer reminders without grouping them under a customer',async()=>{
 const f=await fixture([longPrimary,notice('admin')]),body=reminderDialog(f);
 const rows=f.document.body.appendChild(Object.assign(f.document.createElement('div'),{id:'r19AlertRows'}));
 f.document.body.appendChild(Object.assign(f.document.createElement('div'),{id:'r19AlertPage'}));
 body.querySelector=()=>f.document.createElement('button');
 f.context.window.MoshTaskUI={customerGroupingKey:()=>()=>assert.fail('private timer grouped under a customer')};
 f.alerts.open();
 assert.match(rows.innerHTML,/عنوان admin/);
 f.document.dispatchEvent({type:'change',target:{id:'r19AlertType',value:'task'}});
 assert.match(rows.innerHTML,/data-r19-alert-open="long-1"/);
 assert.doesNotMatch(rows.innerHTML,/عنوان admin/);
});
test('long primary reminders can open an accessible uncached task and respect local access checks',async()=>{
 const f=await fixture([longPrimary]),body=reminderDialog(f),opened=[];
 const {window,state}=f.context;
 const task={id:'T1',title:'تصميم',department:'التصميم',assigneeId:'EMP-X'};
 f.api.user.workPermissions={design:{assign:true}};
 f.api.hydrateTaskFamily=async id=>{if(id==='T1')state.salesTasks=[task];};
 f.context.openAppWith=(app,enter)=>enter();
 window.openProductiveTaskDetails=(app,id)=>opened.push([app,id]);
 f.openPopup();
 assert.match(body.innerHTML,/data-r19-alert-task="T1"/);
 const button=f.document.createElement('button');
 button.setAttribute('data-r19-alert-task','T1');button.dataset.r19AlertTask='T1';
 f.document.dispatchEvent({type:'click',target:{closest:()=>button},preventDefault(){},stopImmediatePropagation(){}});
 await new Promise(setImmediate);
 assert.deepEqual(opened,[['design','T1']]);
 assert.equal(f.alerts.unread(),1);
 f.api.user.workPermissions.design.assign=false;
 f.alerts.open('long-1');
 assert.doesNotMatch(body.innerHTML,/data-r19-alert-task/);
});
test('a side task reminder translates in-app and on desktop without a task link or private details',async()=>{
 const f=await fixture([],{language:'en',desktopPermission:'granted',focused:false});
 const translated=(source,english)=>english||source;
 f.context.window.MoshLanguage={markup:translated,uiCaption:translated,uiPlain:value=>value,locale:()=>'en-GB'};
 f.setItems([{...longPrimary,taskId:'',body:'تجاوزت مهمة جانبية للموظفة نور ٨ ساعات.',
  details:{...longPrimary.details,side:true,taskTitle:''}}]);
 await f.refresh();await f.soundTick();
 assert.match(f.popup.innerHTML,/Task time tracking/);
 assert.match(f.popup.innerHTML,/primary task ran for over 8 hours/);
 assert.match(f.native.items[0].settings.body,/نور.*side task.*22 Nov 2026.*03:00/);
 const body=reminderDialog(f);
 f.openPopup();
 assert.match(body.innerHTML,/does not stop the timer/);
 assert.doesNotMatch(body.innerHTML,/data-r19-alert-task|تصميم/);
});

const distribution=notice('queue',{type:'task',taskEvent:'distribution',source:'المونتاج',taskId:'P1',
 title:'مهمة بانتظار التوزيع: تجهيز الريل',body:'القسم: المونتاج · افتح توزيع المهام لاختيار المنفّذ.'});
function installDistribution(f){
 const {window}=f.context,opened=[],pager={search:'unrelated',pageSize:10,page:3};
 window.MoshAuth37={departmentApp:name=>name==='المونتاج'?'editing':'admin',canModule:()=>true,can:()=>false};
 window.getProductiveConfig=key=>({department:key==='editing'?'المونتاج':'الإدارة'});
 window.getAppListState=()=>pager;
 window.needsDepartmentDistribution=(task,app)=>task.department===window.getProductiveConfig(app).department&&!task.assigneeId;
 window.MoshDepartmentDashboard={openAssignment:app=>opened.push(app)};
 window.MoshAdministration24={openTasks:mode=>opened.push('admin:'+mode)};
 f.context.openAppWith=async(app,enter)=>{
  const department=window.getProductiveConfig(app).department;
  f.context.state.salesTasks=[{id:'P0',department,assigneeId:'someone'},
   ...Array.from({length:10},(_,i)=>({id:'other-'+i,department})),{id:'P1',department}];
  return enter();
 };
 return {opened,pager};
}

test('a department assignment inside a mixed list keeps its own action and task number',async()=>{
 const f=await fixture(),{opened}=installDistribution(f);
 f.setItems([notice('newer',{createdAt:'2026-12-22T10:00:00Z'}),
  {...distribution,customer:'زبون <تجريبي>',taskNumber:'TASK/00119'}]);
 await f.refresh();
 assert.deepEqual(popupRows(f),['newer','queue']);
 assert.match(f.popup.innerHTML,/زبون &lt;تجريبي&gt;/);
 assert.match(f.popup.innerHTML,/TASK\/00119/);
 assert.match(f.popup.innerHTML,/فتح توزيع القسم/);
 f.openPopup('queue');await new Promise(setImmediate);
 assert.deepEqual(opened,['editing']);
 assert.equal(f.popup,null);assert.equal(f.alerts.unread(),2);
});

test('a distribution notice chimes once and opens the source department queue outside the personal inbox',async()=>{
 const f=await fixture([],{audio:true}),{opened,pager}=installDistribution(f);
 let personalRefreshes=0;
 f.context.window.MoshTaskInbox49={requestRefresh:()=>personalRefreshes++};
 await f.gesture();
 f.setItems([distribution]);await f.refresh();await f.soundTick();
 assert.match(f.popup.innerHTML,/مهمة بانتظار التوزيع: تجهيز الريل/);
 assert.match(f.popup.innerHTML,/القسم: المونتاج/);
 assert.match(f.popup.innerHTML,/فتح توزيع القسم/);
 const notes=f.audio.notes.length;
 assert.ok(notes>0);
 assert.equal(f.context.state.salesTasks.length,0);
 f.openPopup();await new Promise(setImmediate);
 assert.deepEqual(opened,['editing']);
 assert.deepEqual(pager,{page:2,pageSize:10,search:''});
 await f.refresh();await f.soundTick();
 assert.equal(f.audio.notes.length,notes);
 assert.equal(f.popup,null);
 assert.equal(f.alerts.unread(),1);
 assert.equal(personalRefreshes,0);
 assert.ok(f.calls.every(call=>call.route==='/r19/notifications'));
});

test('dashboard keeps acknowledged queues and packages actionable until removal or permission loss',async()=>{
 const f=await fixture(),opened=[];
 installDistribution(f);
 f.api.user.customerPackagePermissions={view:true,link:true};
 f.context.window.MoshCustomerPackages={available:()=>true,show:id=>opened.push(id)};
 const pkg=notice('pack',{type:'customer-package-distribution',sourceId:'PKG-A',readAt:'now',
   details:{number:'PKG-000001',name:'<test>',pendingCount:3}});
 f.setItems([{...distribution,readAt:'now'},pkg,{...pkg,id:'other',recipientIds:['EMP-B']}]);
 await f.refresh();
 assert.equal(f.alerts.unread(),0);
 assert.equal(f.alerts.pendingAssignments().length,2);
 await f.alerts.openIncoming('pack');
 assert.deepEqual(opened,['PKG-A']);
 f.api.user.customerPackagePermissions.link=false;
 assert.equal(f.alerts.pendingAssignments().length,1);
 f.context.window.MoshAuth37.canModule=(app,action)=>action!=='assign';
 assert.equal(f.alerts.pendingAssignments().length,0);
 f.api.user.customerPackagePermissions.link=true;
 f.context.appIsDirty=true;
 let resume;
 f.context.window.MoshR14Polish={requestUnsavedExit:fn=>{resume=fn;}};
 f.alerts.openIncoming('pack');
 f.setItems([]);await f.refresh();
 assert.equal(resume(),false);
 assert.deepEqual(opened,['PKG-A']);
 assert.equal(f.alerts.pendingAssignments().length,0);
});

test('manager queue counts task ids once, remaining package items and separate social approvals',()=>{
 const inbox=fs.readFileSync(path.join(__dirname,'../js/54-mosh-task-inbox.js'),'utf8');
 const context=vm.createContext({window:{MoshSocialSubtask:{entry:t=>t.manager,stage:t=>[t.socialFlow.stage]}},allowed:t=>!t.hidden});
 const render=vm.runInContext(inbox.slice(inbox.indexOf('const list='),inbox.indexOf('const $='))+
   inbox.slice(inbox.indexOf('const mark='),inbox.indexOf(';',inbox.indexOf('const mark='))+1)+
   inbox.slice(inbox.indexOf('function distributionHtml('),inbox.indexOf('function revealTask('))+'distributionHtml',context);
 const pkg=notice('pack',{type:'customer-package-distribution',details:{number:'PKG-000001',name:'<test>',pendingCount:3}});
 const task={id:'A',manager:true,title:'<title>',socialFlow:{stage:'distribution'}};
 const html=render([task,{...task,id:'B',socialFlow:{stage:'approval'}}],
   [pkg,distribution,distribution,{...distribution,id:'queue-2',taskId:'P2'}]);
 assert.match(html,/مهام بانتظار التوزيع \(6\)/);
 assert.match(html,/بانتظار اعتماد النشر \(1\)/);
 assert.match(html,/المونتاج \(2\)/);
 assert.match(html,/data-r19-alert-open="pack"/);
 assert.equal((html.match(/data-social-open=/g)||[]).length,2);
 assert.doesNotMatch(html,/<test>|<title>/);
 assert.equal(render([{...task,manager:false},{...task,hidden:true},{...task,socialFlow:{stage:'production'}}],[]),'');
 const pending=render(['production_assignment','production_review','requester_review','production_approval'].map(
   stage=>({...task,id:stage,socialFlow:{stage}})),[]);
 assert.match(pending,/مهام بانتظار التوزيع \(1\)/);
 assert.match(pending,/بانتظار مراجعة التنفيذ \(3\)/);
 assert.doesNotMatch(pending,/اعتماد النشر/);
 assert.equal((pending.match(/data-social-open=/g)||[]).length,4);
});

test('distribution routing respects assignment permission, account changes and unsaved work',async()=>{
 const f=await fixture(),{opened}=installDistribution(f);
 f.setItems([distribution]);await f.refresh();
 let continueNavigation;
 f.context.appIsDirty=true;
 f.context.window.MoshR14Polish={requestUnsavedExit:fn=>{continueNavigation=fn;}};
 f.openPopup();
 assert.deepEqual(opened,[]);
 assert.equal(typeof continueNavigation,'function');
 f.context.window.MoshAuth37.canModule=(app,action)=>action!=='assign';
 assert.equal(await continueNavigation(),false);
 f.context.window.MoshAuth37.canModule=()=>true;
 f.switchTo('B');
 assert.equal(await continueNavigation(),false);
 assert.deepEqual(opened,[]);
});

test('clicking an admin distribution notification on the desktop opens the administration assignment view',async()=>{
 const f=await fixture([],{desktopPermission:'granted',focused:false}),{opened}=installDistribution(f);
 f.setItems([{...distribution,source:'الإدارة',body:'القسم: الإدارة · افتح توزيع المهام لاختيار المنفّذ.'}]);
 await f.refresh();await f.soundTick();
 assert.equal(f.native.items.length,1);
 f.native.items[0].onclick();await new Promise(setImmediate);
 assert.deepEqual(opened,['admin:assign']);
 assert.equal(f.alerts.unread(),1);
});

test('a new inbox arrival waits for the first trusted gesture to play its sound',async()=>{
 const f=await fixture([],{audio:true});
 f.setItems([notice('arrived')]);await f.refresh();
 assert.equal(f.popup.dataset.noticeId,'arrived');
 await f.gesture(false);
 assert.equal(f.audio.created,0);
 assert.equal(f.audio.notes.length,0);
 await f.gesture();
 assert.equal(f.audio.created,1);
 assert.ok(f.audio.notes.length>0);
 const played=f.audio.notes.length;
 await f.refresh();await f.soundTick();
 assert.equal(f.audio.notes.length,played);
});

test('the inbox sound is not replayed after a temporary omission or reload',async()=>{
 const storage=new Map(), first=await fixture([notice('one')],{audio:true,storage});
 await first.gesture();
 const played=first.audio.notes.length;
 assert.ok(played>0);
 first.setItems([]);await first.refresh();
 first.setItems([notice('one')]);await first.refresh();await first.soundTick();
 assert.equal(first.audio.notes.length,played);
 const next=await fixture([notice('one')],{audio:true,storage});
 await next.gesture();
 assert.equal(next.audio.notes.length,0);
 next.setItems([notice('one'),notice('new')]);await next.refresh();await next.soundTick();
 assert.ok(next.audio.notes.length>0);
});

test('standalone notification sound receipts stay specific to their account',async()=>{
 const storage=new Map(), first=await fixture([],{audio:true,storage});
 await first.gesture();
 first.alerts.queueSound(['communication:chat:message-a','communication:mail:message-b']);
 await first.soundTick();
 const played=first.audio.notes.length;
 assert.ok(played>0);
 const next=await fixture([],{audio:true,storage});
 await next.gesture();
 next.alerts.queueSound(['communication:chat:message-a','communication:mail:message-b']);
 await next.soundTick();
 assert.equal(next.audio.notes.length,0);
 next.switchTo('B');await next.refresh();await next.gesture();
 next.alerts.queueSound(['communication:chat:message-a']);await next.soundTick();
 assert.equal(next.audio.notes.length,played);
});

test('sound preference mutes both inbox and independent events',async()=>{
 const f=await fixture([notice('muted')],{audio:true,muted:true});
 await f.gesture();
 f.alerts.queueSound(['communication:mail:muted']);await f.soundTick();
 assert.ok(f.popup);
 assert.equal(f.audio.notes.length,0);
});

test('a local prayer reminder reuses the notification sound without duplicate audio',async()=>{
 const f=await fixture([],{audio:true});
 await f.gesture();
 assert.equal(f.alerts.notifyLocalReminder('dhuhr-start-1','دخل وقت صلاة الظهر.','It is time for Dhuhr prayer.'),true);
 await f.soundTick();
 const played=f.audio.notes.length;
 assert.ok(played>0);
 f.alerts.notifyLocalReminder('dhuhr-start-1','دخل وقت صلاة الظهر.','It is time for Dhuhr prayer.');
 await f.soundTick();
 assert.equal(f.audio.notes.length,played);
});

const quietLead = f => f.alerts.notifyLocalReminder('dhuhr-before-15-1','أذان الظهر بعد 15 دقيقة',
 'Dhuhr starts in 15 minutes','dhuhr:before-15',{silent:true});

test('a quiet prayer reminder still shows a toast and never queues app audio even when delivery fails',async()=>{
 for(const options of [{},{desktopPermission:'denied'},{desktopPermission:'granted',failDesktop:true},{bridge:true,bridgeAccept:false}]){
  const f=await fixture([],{audio:true,...options});
  const toasts=[];
  f.context.window.MoshPreview19.toast=ar=>toasts.push(ar);
  assert.equal(f.alerts.soundEnabled(),true);
  assert.equal(quietLead(f),true);
  await f.gesture();
  assert.deepEqual(toasts,['أذان الظهر بعد 15 دقيقة']);
  assert.deepEqual(f.audio.notes,[]);
 }
 const muted=await fixture([],{muted:true});
 assert.equal(muted.alerts.soundEnabled(),false);
});

test('a quiet prayer reminder suppresses worker and browser chimes only for that reminder',async()=>{
 const f=await fixture([],{audio:true,desktopPermission:'granted'});
 const worker=[];
 f.context.window.MoshPushNotifications={showLocal:async entry=>{worker.push(entry.silent);return false;}};
 quietLead(f);
 await f.soundTick();
 f.alerts.notifyLocalReminder('dhuhr-start-2','دخل وقت صلاة الظهر.','Dhuhr starts.','dhuhr:start');
 await f.gesture();
 assert.deepEqual(worker,[true,false]);
 assert.deepEqual(f.native.items.map(item=>item.settings.silent),[true,false]);
 assert.deepEqual(f.audio.notes,[]);
});

test('the updated bridge receives exact prayer leads with per-reminder mute',async()=>{
 const f=await fixture([],{bridge:true,hidden:true,audio:true,desktopPermission:'granted'});
 f.context.window.MoshDesktopAlerts.supportsPrayerLeads=true;
 quietLead(f);
 f.alerts.notifyLocalReminder('asr-before-5-2','العصر','Asr','asr:before-5');
 await f.gesture();
 assert.deepEqual(f.bridge.items.map(item=>[item.kind,item.variant,item.sound]),[
  ['prayer','dhuhr:before-15',false],['prayer','asr:before-5',true],
 ]);
 assert.deepEqual(f.audio.notes,[]);
 assert.deepEqual(f.native.items,[]);
});

test('older bridges preserve coinciding end reminders and use browser alerts or generic notices for other leads',async()=>{
 const f=await fixture([],{bridge:true,desktopPermission:'granted',language:'en'});
 for(const key of ['asr','maghrib','isha']){
  f.alerts.notifyLocalReminder(key+'-before-5-2',key,key,key+':before-5',{silent:true});
 }
 assert.deepEqual(f.bridge.items.map(item=>[item.variant,item.sound]),[
  ['dhuhr:ending',false],['asr:ending',false],['maghrib:ending',false],
 ]);
 quietLead(f);
 assert.equal(f.bridge.items.length,3);
 assert.equal(f.native.items.length,1);
 assert.equal(f.native.items[0].settings.silent,true);
 assert.match(f.native.items[0].title,/Dhuhr starts in 15 minutes/);
 f.native.items[0].onclick();
 assert.deepEqual(f.bridge.views,['prayer']);
 for(const options of [{desktopPermission:'denied'},{desktopPermission:'granted',failDesktop:true}]){
  const old=await fixture([],{bridge:true,...options});
  quietLead(old);
  assert.deepEqual(old.bridge.items,[{id:'prayer:dhuhr-before-15-1',kind:'notice',accountId:'USER-A',language:'ar',sound:false}]);
  old.bridge.open(old.bridge.items[0]);
  assert.deepEqual(old.bridge.views,['prayer']);
  assert.equal(old.native.permissionRequests,0);
 }
});

test('logging out drops undelivered audio before the next account interacts',async()=>{
 const f=await fixture([],{audio:true});
 f.alerts.queueSound(['communication:chat:old-account']);
 f.api.user=null;f.emit('mosh:logout-complete');
 f.switchTo('B');await f.refresh();await f.gesture();
 assert.equal(f.audio.notes.length,0);
 f.alerts.queueSound(['communication:chat:new-account']);await f.soundTick();
 assert.ok(f.audio.notes.length>0);
});

test('native banners deliver each newly arrived unread notice with its body and sound preference',async()=>{
 const old=notice('old'), f=await fixture([old],{audio:true,desktopPermission:'granted',focused:false});
 assert.equal(f.native.items.length,0,'The first snapshot is a baseline');
 await f.gesture();
 const notesBeforeArrival=f.audio.notes.length;
 const arrivals=[notice('assignment',{type:'task'}),notice('announcement',{type:'announcement'})];
 f.setItems([old,...arrivals,notice('read',{readAt:'2026-11-22'}),notice('other',{recipientIds:['EMP-B']})]);
 await f.refresh();await f.soundTick();
 assert.deepEqual(f.native.items.map(n=>n.settings.body).sort(),arrivals.map(n=>n.body).sort());
 for(const popup of f.native.items){
  assert.equal(popup.settings.requireInteraction,true);
  assert.equal(popup.settings.silent,false);
  assert.ok(popup.title.includes('MOSH'));
 }
 assert.equal(f.native.permissionRequests,0);
 assert.equal(f.audio.notes.length,notesBeforeArrival,'A native notification already owns the sound');
 await f.refresh();await f.soundTick();
 assert.equal(f.native.items.length,2);
});

test('a focused browser shows task and deadline cards with app sound without a Windows duplicate',async()=>{
 for(const taskEvent of ['assignment','deadline']){
  const f=await fixture([],{audio:true,desktopPermission:'granted'});
  let workerCalls=0;
  f.context.window.MoshPushNotifications={showLocal(){workerCalls++;return Promise.resolve(true);}};
  await f.gesture();
  f.setItems([notice(taskEvent,{type:'task',taskEvent})]);
  await f.refresh();
  await new Promise(setImmediate);
  assert.match(f.popup.className,/\bis-task\b/);
  assert.equal(f.popup.popoverShown,true);
  assert.equal(workerCalls,0);
  assert.equal(f.native.items.length,0);
  assert.ok(f.audio.notes.length>0);
 }
});

test('a background refresh requests notification updates and presents native banners only there',async()=>{
 const f=await fixture([],{desktopPermission:'granted'});
 f.document.visibilityState='hidden';
 f.setItems([notice('background',{type:'task'})]);
 f.advance(16000);
 f.alerts.mount();await f.soundTick();
 assert.ok(f.calls.some(({route})=>route.includes('?background=1')));
 assert.equal(f.native.items.length,1);
 assert.equal(f.popup,null,'In-app popup waits until the tab is visible');
});

test('muted accounts receive quiet native banners and denied or unavailable native delivery falls back to app sound',async()=>{
 const muted=await fixture([],{audio:true,muted:true,desktopPermission:'granted'});
 await muted.alerts.notifyIncoming([{id:'communication:mail:m1',title:'New email',body:'Open mail'}]);
 await muted.gesture();
 assert.equal(muted.native.items.length,1);
 assert.equal(muted.native.items[0].settings.silent,true);
 assert.equal(muted.audio.notes.length,0);

 for(const options of [{desktopPermission:'denied'},{desktopPermission:'default'},{desktopPermission:'granted',failDesktop:true}]){
  const f=await fixture([],{audio:true,...options});
  await f.alerts.notifyIncoming([{id:'communication:chat:c1',title:'New chat',body:'Open chat'}]);
  await f.gesture();
  assert.equal(f.native.items.length,0);
  assert.equal(f.native.permissionRequests,0,'Arrival must not request browser permission');
  assert.ok(f.audio.notes.length>0);
 }
});

test('the settings button requests permission on demand and can turn desktop delivery off again',async()=>{
 const f=await fixture([],{desktopPermission:'default',permissionResult:'granted'});
 assert.equal(f.native.permissionRequests,0);
 await f.toggleDesktop();
 assert.equal(f.native.permissionRequests,1);
 await f.alerts.notifyIncoming([{id:'communication:mail:enabled',title:'New email'}]);await f.soundTick();
 assert.equal(f.native.items.length,1);
 await f.toggleDesktop();
 await f.alerts.notifyIncoming([{id:'communication:mail:disabled',title:'New email'}]);await f.soundTick();
 assert.equal(f.native.items.length,1);
 assert.equal(f.native.permissionRequests,1);
});

test('desktop notification receipts prevent replay across tabs and close on logout before an old click can open anything',async()=>{
 const storage=new Map(), options={desktopPermission:'granted',storage};
 const first=await fixture([],options), second=await fixture([],options);
 let opened=0;
 const entry={id:'communication:chat:shared',title:'New chat',body:'Open chat',onClick:()=>opened++};
 await first.alerts.notifyIncoming([entry]);await first.soundTick();
 await second.alerts.notifyIncoming([entry]);await second.soundTick();
 assert.equal(first.native.items.length,1);
 assert.equal(second.native.items.length,0);
 const popup=first.native.items[0], oldClick=popup.onclick;
 assert.equal(typeof oldClick,'function');
 first.api.user=null;first.emit('mosh:logout-complete');
 assert.equal(popup.closed,true);
 first.switchTo('A');await first.refresh();
 oldClick();
 assert.equal(opened,0);
 first.switchTo('B');await first.refresh();
 await first.alerts.notifyIncoming([entry]);await first.soundTick();
 assert.equal(first.native.items.length,2,'The other account has separate receipts');
 first.native.items[1].onclick();
 assert.equal(opened,1);
});

test('integrated desktop receives task, message and prayer notices without browser permission or duplicate audio',async()=>{
 const f=await fixture([],{bridge:true,audio:true,secure:false,desktop:false,desktopPermission:'denied',hidden:true,language:'en'});
 await f.gesture();
 assert.deepEqual(f.bridge.accounts,['USER-A']);
 assert.equal(f.alerts.desktopEnabled(),true);
 f.storage.set('mosh-notification-sounds-v1:USER-A%3AEMP-A','["inbox:assigned"]');
 f.setItems([notice('assigned',{type:'task',taskEvent:'assignment'})]);
 await f.refresh();
 assert.ok(f.calls.some(call=>call.route==='/r19/notifications?background=1'));
 const chat={id:'communication:chat:one',title:'Private browser title',body:'Private browser content'};
 f.alerts.notifyIncoming([chat]);
 f.alerts.notifyIncoming([chat]);
 assert.equal(f.alerts.notifyLocalReminder('asr-ending-500','بقيت خمس دقائق.','Five minutes left.','asr:ending'),true);
 await f.soundTick();
 assert.deepEqual(f.bridge.items,[
  {id:'inbox:assigned',kind:'task',variant:'assignment',accountId:'USER-A',language:'en',sound:true},
  {id:'communication:chat:one',kind:'chat',accountId:'USER-A',language:'en',sound:true},
  {id:'prayer:asr-ending-500',kind:'prayer',variant:'asr:ending',accountId:'USER-A',language:'en',sound:true},
 ]);
 assert.deepEqual(f.audio.notes,[]);
 assert.deepEqual(f.native.items,[]);
 assert.equal(f.native.permissionRequests,0);
});

test('integrated desktop honors muting, opens authorized pages and clears the ended account',async()=>{
 const f=await fixture([],{bridge:true,muted:true});
 f.alerts.notifyIncoming([{id:'communication:mail:one',title:'New email'}]);
 assert.equal(f.bridge.items[0].sound,false);
 f.bridge.open({id:'communication:mail:one',kind:'mail'});
 f.bridge.open({id:'prayer:fajr-ending-500',kind:'prayer'});
 f.bridge.open({id:'inbox:one',kind:'chat'});
 assert.deepEqual(f.bridge.views,['mail','prayer']);

 f.emit('mosh:session-expired');
 f.alerts.mount();
 assert.deepEqual(f.bridge.accounts,['USER-A','']);
 f.alerts.notifyIncoming([{id:'communication:mail:expired',title:'Expired session'}]);
 f.bridge.open({id:'communication:mail:one',kind:'mail'});
 assert.equal(f.bridge.items.length,1);
 assert.deepEqual(f.bridge.views,['mail','prayer']);
 f.switchTo('B');
 assert.deepEqual(f.bridge.accounts,['USER-A','','USER-B']);
});

test('MOSH Desktop delivers through its centered bridge even while focused',async()=>{
 const f=await fixture([],{bridge:true,desktopPermission:'granted'});
 f.setItems([notice('focused-assignment',{type:'task',taskEvent:'assignment'})]);
 await f.refresh();
 assert.equal(f.bridge.items[0].id,'inbox:focused-assignment');
 assert.equal(f.native.items.length,0);
});

test('the prayer schedule sends its desktop reminder five minutes before the prayer window ends',async()=>{
 const at=Date.UTC(2026,11,7,9,55), f=await fixture([],{bridge:true,hidden:true,now:at-1000});
 f.context.navigator={};
 f.context.window.adhan={
  Coordinates:class{},CalculationMethod:{MuslimWorldLeague:()=>({})},
  PrayerTimes:class{
   constructor(_coordinates,date){
    const start=hour=>new Date(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate(),hour));
    Object.assign(this,{fajr:start(3),sunrise:start(4),dhuhr:start(9),asr:start(10),maghrib:start(14),isha:start(16)});
   }
  },
 };
 const prayerSource=fs.readFileSync(path.join(__dirname,'../js/mosh-prayer-times.js'),'utf8');
 vm.runInContext(prayerSource,f.context);
 f.advance(999);
 assert.deepEqual(f.bridge.items,[]);
 f.advance(1);
 assert.deepEqual(f.bridge.items,[{id:'prayer:dhuhr-ending-'+at,kind:'prayer',variant:'dhuhr:ending',language:'ar',accountId:'USER-A',sound:true}]);
});
