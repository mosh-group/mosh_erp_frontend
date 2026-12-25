// Isolated communication transport tests: real functions, mocked API, no HTTP/browser/database.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const code=fs.readFileSync(require('node:path').join(__dirname,'../js/ui09-communication.js'),'utf8');
function setup(){let identity='A';const calls=[],uploads=[];const api={upload:async file=>{uploads.push({owner:identity,file});return file.key;},request:async(path,options)=>{calls.push({owner:identity,path,options});return {id:'message-1'};}};const context=vm.createContext({owner:()=>identity,generation:0,api:()=>api,request:(path,options)=>api.request(path,options),enc:encodeURIComponent,crypto:crypto.webcrypto,Map,Error});const start=code.indexOf('function communicationOwner(')>=0?code.indexOf('function communicationOwner('):code.indexOf('async function upload(');vm.runInContext(code.slice(start,code.indexOf('function busy(',start)),context);return {context,api,calls,uploads,switchTo:id=>identity=id};}
const holder=()=>({uploads:new Map(),existing:[],pending:null});
const file=name=>({name,size:10,lastModified:1});
test('account change during attachment upload blocks later uploads and message send',async()=>{const s=setup(),h=holder();let release;s.api.upload=async f=>{s.uploads.push(f);if(s.uploads.length===1)await new Promise(r=>release=r);};const work=(async()=>{const keys=await s.context.upload({files:[file('one.txt'),file('two.txt')]},h);return s.context.send(h,{kind:'mail',body:'private',attachmentKeys:keys});})();s.switchTo('B');release();await assert.rejects(work,/الحساب|الجلسة/);assert.equal(s.uploads.length,1);assert.equal(s.calls.length,0);});
test('empty attachment selection still binds a message to its original account',async()=>{const s=setup(),h=holder();await s.context.upload({files:[]},h);s.switchTo('B');await assert.rejects(s.context.send(h,{kind:'mail',body:'private'}),/الحساب|الجلسة/);assert.equal(s.calls.length,0);});
test('same-account logout invalidates earlier pending work',async()=>{const s=setup(),h=holder();await s.context.upload({files:[]},h);s.context.generation++;await assert.rejects(s.context.send(h,{kind:'chat',body:'private'}),/الحساب|الجلسة/);assert.equal(s.calls.length,0);});
test('uncertain retry reuses the same request id and does not allow changed content',async()=>{const s=setup(),h=holder(),body={kind:'mail',body:'test'};s.api.request=async(p,o)=>{s.calls.push(o);throw Object.assign(new Error('temporary'),{status:503});};await assert.rejects(s.context.send(h,body));const id=h.pending.requestId;await assert.rejects(s.context.send(h,{...body,body:'changed'}));assert.equal(s.calls.length,1);await assert.rejects(s.context.send(h,body));assert.equal(s.calls[1].body.requestId,id);s.api.request=async()=>({id:'sent'});await s.context.send(h,body);assert.equal(h.pending,null);});
test('definitive validation rejection allows a corrected message',async()=>{const s=setup(),h=holder();s.api.request=async()=>{throw Object.assign(new Error('invalid'),{status:422});};await assert.rejects(s.context.send(h,{kind:'mail',body:''}));assert.equal(h.pending,null);s.api.request=async()=>({id:'sent'});assert.equal((await s.context.send(h,{kind:'mail',body:'corrected'})).id,'sent');});
test('completed uploads are reused on retry in the same session',async()=>{const s=setup(),h=holder(),input={files:[file('a.txt')]};const first=await s.context.upload(input,h),second=await s.context.upload(input,h);assert.equal(first[0],second[0]);assert.equal(s.uploads.length,1);});
test('stale compose and draft actions cannot start under a different account',async()=>{const s=setup(),h={...holder(),owner:'A',generation:0};s.switchTo('B');await assert.rejects(s.context.communicationRequest(h,'/drafts',{method:'POST',body:{body:'private'}}),/الحساب|الجلسة/);assert.equal(s.calls.length,0);});
test('conflict recovery never reads attachment metadata as the next account',async()=>{const s=setup(),h=holder();let release;s.api.upload=async()=>{await new Promise(r=>release=r);throw Object.assign(new Error('conflict'),{status:409});};const work=s.context.upload({files:[file('a.txt')]},h);s.switchTo('B');release();await assert.rejects(work,/الحساب|الجلسة/);assert.equal(s.calls.length,0);});
test('late send result is not accepted by a new session',async()=>{const s=setup(),h=holder();let release;s.api.request=async()=>new Promise(r=>release=r);const work=s.context.send(h,{kind:'mail',body:'private'});s.switchTo('B');release({id:'sent'});await assert.rejects(work,/الحساب|الجلسة/);assert.ok(h.pending,'Original uncertain request remains bound to the original session');});

test('same name, size and time never reuse another selection, including a replacement',async()=>{
 const s=setup(),h=holder(),a=file('report.txt'),b=file('report.txt'),replacement=file('report.txt');
 const first=await s.context.upload({files:[a,b]},h);
 const next=await s.context.upload({files:[a,replacement]},h);
 assert.equal(first[0],next[0]);
 assert.equal(new Set([...first,...next]).size,3);
 assert.equal(s.uploads.length,3);
 assert.equal(s.uploads[2].file.blob,replacement);
});
test('progress and retries belong to the failed attachment and never trigger a send',async()=>{
 const s=setup(),h=holder(),a=file('report.txt'),b=file('report.txt'),calls=[],events=[];
 s.api.upload=async item=>{
  calls.push(item);
  item.onProgress({phase:'uploading',percent:50});
  if(calls.length===2)throw Object.assign(new Error('offline'),{status:500});
  return item.key;
 };
 const input={files:[a,b],progress:(f,p)=>events.push([f===a?'a':'b',p.phase,p.percent])};
 await assert.rejects(s.context.upload(input,h),{attachmentFailed:true});
 assert.deepEqual(events,[['a','uploading',50],['a','stored',100],['b','uploading',50],['b','failed',undefined]]);
 await s.context.upload({...input,files:[b]},h);
 const keys=await s.context.upload(input,h);
 assert.equal(calls.length,3);
 assert.equal(calls[1].key,calls[2].key);
 assert.deepEqual(Array.from(keys),[calls[0].key,calls[1].key]);
 assert.equal(s.calls.length,0);
});
test('a conflict or a receipt for the wrong key cannot be treated as a completed upload',async()=>{
 const s=setup(),h=holder(),input={files:[file('same.txt')]};
 s.api.upload=async()=>{throw Object.assign(new Error('conflict'),{status:409});};
 await assert.rejects(s.context.upload(input,h),{attachmentFailed:true});
 assert.equal(s.calls.length,0);
 s.api.upload=async()=> 'unrelated-key';
 await assert.rejects(s.context.upload(input,h),{attachmentFailed:true});
 assert.equal(h.uploads.get(input.files[0]).done,false);
});

function setupCounts({hidden=false,native=false,desktop=false}={}){
 let response,identity='A',clock=1000;
 const sounds=[],toasts=[],inboxRefreshes=[],notifications=[],requests=[],opened=[];
 const alerts={queueSound:keys=>sounds.push(Array.from(keys)),push:()=>inboxRefreshes.push(true),desktopEnabled:()=>desktop};
 if(native)alerts.notifyIncoming=entries=>notifications.push(...entries);
 const context=vm.createContext({
  owner:()=>identity,generation:0,document:{hidden},all:()=>[],api:()=>({isSaving:()=>true}),
  request:async path=>{requests.push(path);return response;},
  ui:()=>({toast:message=>toasts.push(message)}),
  window:{MoshAlerts19:alerts},Date:{now:()=>clock},open:kind=>opened.push(kind),
 });
 const start=code.indexOf('let lastCounts=');
 vm.runInContext(code.slice(start,code.indexOf('function install(',start)),context);
 return {context,sounds,toasts,inboxRefreshes,notifications,requests,opened,switchTo:id=>{identity=id;context.generation++;},
  poll:next=>{response=next;return context.counts();},advance:ms=>{clock+=ms;},setDesktop:enabled=>{desktop=enabled;}};
}
const messageMarker=(id,minute)=>({id,at:`2026-12-07T09:${minute}:00Z`});

test('dashboard refreshes once per assignment batch, version change or handoff even during a save',async()=>{
 const {context,poll}=setupCounts();
 const updates=[];
 context.state={salesTasks:[{id:'one',_version:1}]};
 context.document.getElementById=id=>id==='dashboardApp'?{classList:{contains:()=>true}}:null;
 context.window.MoshTaskInbox49={requestRefresh:()=>updates.push(true)};
 const first={id:'one',version:1},second={id:'two',version:1},third={id:'three',version:1};
 const send=assignedTasks=>poll({chat:0,mail:0,assignedTasks});
 await send([first]);
 assert.equal(updates.length,0);
 await send([first,second,third]);
 await send([third,first,second]);
 assert.equal(updates.length,1);
 await send([first,second,{...third,version:2}]);
 assert.equal(updates.length,2);
 await send([first,second]);
 assert.equal(updates.length,3);
});

test('new chat and mail reach the central sound queue once even when unread counts are unchanged',async()=>{
 const {poll,sounds,toasts,inboxRefreshes}=setupCounts();
 const old={chat:messageMarker('chat-old','01'),mail:messageMarker('mail-old','01')};
 const latest={chat:messageMarker('chat-new','02'),mail:messageMarker('mail-new','02')};
 await poll({chat:3,mail:2,latestIncoming:old,notificationVersion:1});
 assert.deepEqual(sounds,[]);
 assert.deepEqual(toasts,[]);
 await poll({chat:3,mail:2,latestIncoming:latest,notificationVersion:2});
 assert.deepEqual(sounds,[['communication:chat:chat-new','communication:mail:mail-new']]);
 assert.equal(toasts.length,1);
 assert.match(toasts[0],/دردشة/);
 assert.match(toasts[0],/بريد/);
 assert.equal(inboxRefreshes.length,2);
 await poll({chat:3,mail:2,latestIncoming:latest,notificationVersion:2});
 await poll({chat:4,mail:3,latestIncoming:old,notificationVersion:2});
 await poll({chat:3,mail:2,latestIncoming:latest,notificationVersion:2});
 assert.equal(sounds.length,1);
 assert.equal(toasts.length,1);
});

test('an inbox version change and another account’s initial message list do not queue communication sounds',async()=>{
 const {poll,sounds,inboxRefreshes,switchTo}=setupCounts();
 const initial={chat:messageMarker('chat-existing','01')};
 await poll({chat:1,mail:0,latestIncoming:initial,notificationVersion:1});
 await poll({chat:1,mail:0,latestIncoming:initial,notificationVersion:2});
 assert.equal(inboxRefreshes.length,2);
 switchTo('B');
 await poll({chat:2,mail:0,latestIncoming:{chat:messageMarker('chat-other','02')},notificationVersion:3});
 assert.deepEqual(sounds,[]);
});

test('hidden chat and mail use the desktop dispatcher with one alert per new message and the matching click destination',async()=>{
 const {poll,advance,requests,notifications,opened,toasts,sounds}=setupCounts({hidden:true,native:true,desktop:true});
 const first={chat:1,mail:1,latestIncoming:{chat:messageMarker('chat-old','01'),mail:messageMarker('mail-old','01')}};
 const next={chat:1,mail:1,latestIncoming:{chat:messageMarker('chat-new','02'),mail:messageMarker('mail-new','02')}};
 await poll(first);
 assert.deepEqual(requests,['/counts?background=1']);
 assert.deepEqual(notifications,[]);

 advance(15000);
 await poll(next);
 assert.deepEqual(notifications.map(({id})=>id),['communication:chat:chat-new','communication:mail:mail-new']);
 assert.match(notifications[0].title,/دردشة/);
 assert.match(notifications[1].title,/بريد/);
 for(const entry of notifications){
  assert.ok(entry.body);
  entry.onClick();
 }
 assert.deepEqual(opened,['chat','mail']);
 assert.deepEqual(toasts,[]);
 assert.deepEqual(sounds,[]);

 advance(15000);
 await poll(next);
 assert.equal(notifications.length,2);
});

test('hidden communication polling respects desktop permission and the background interval',async()=>{
 const {poll,advance,requests,setDesktop}=setupCounts({hidden:true,native:true});
 const counts={chat:0,mail:0};
 await poll(counts);
 assert.deepEqual(requests,[]);

 setDesktop(true);
 await poll(counts);
 advance(14999);
 await poll(counts);
 assert.deepEqual(requests,['/counts?background=1']);
 advance(1);
 await poll(counts);
 assert.deepEqual(requests,['/counts?background=1','/counts?background=1']);
});
