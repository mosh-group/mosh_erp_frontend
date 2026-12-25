const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {File}=require('node:buffer');
function conversation(commit,capabilities={canPost:true,canAttach:true}){
 const handlers={},calls=[],accepted=[],uploads=[],record={id:'T/8',status:'in_progress',workChat:[],history:[]};
 const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const U={E,B:()=>'',owner:()=> 'OWNER',uid:()=> 'test-file',snapshot:()=> 'OWNER',guard(){},$:()=>null,$$:()=>[],empty:v=>v,note:v=>v,stamp:v=>v,size:v=>v,busy(){},request:async()=>({task:record,...capabilities}),accept:(resource,data)=>accepted.push([resource,data]),commit:async(d,url,payload,method)=>{calls.push({url,payload,method});return commit?commit(d,payload):record;}};
 const window={Mosh34:U,MoshApi:{flush:async()=>{}},MoshUpload31:{async upload(file){uploads.push(file);return file.key;}},addEventListener(){}};
 const context={state:{salesTasks:[record]},document:{body:{},addEventListener(type,fn){(handlers[type]??=[]).push(fn);},getElementById:()=>null},MutationObserver:class{observe(){}},requestAnimationFrame(){},window,Blob,URL};
 vm.createContext(context);vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/r34-chat.js'),'utf8'),context);
 const api=context.window.MoshChat34;
 return {api,record,calls,accepted,uploads,
  async loadPermissions(){await api.refresh(record.id);accepted.length=0;},
  write(text,field='[data-text34]'){
   const target={value:text,closest:()=>({dataset:{chat34Task:record.id}}),matches:selector=>selector.split(',').includes(field)};
   for(const fn of handlers.input||[])fn({target});
  },
  async click(action){
   const button={dataset:{task:record.id,chat34:action}};
   const event={target:{closest:selector=>selector==='[data-chat34]'?button:null},preventDefault(){}};
   for(const fn of handlers.click||[])await fn(event);
  },
 };
}
test('chat rejection keeps the draft and never presents a saved message',async()=>{
 const c=conversation(async()=>{throw Error('رفض الخادم');});await c.loadPermissions();c.write('بيان العمل');await c.api.send(c.record.id);
 assert.match(c.api.html(c.record),/بيان العمل/);assert.match(c.api.html(c.record),/رفض الخادم/);assert.equal(c.accepted.length,0);assert.equal(c.api.inspect(c.record.id).busy,false);
});
test('successful send uses the original task endpoint and clears only the confirmed draft',async()=>{
 const c=conversation();await c.loadPermissions();c.write('بيان العمل');await c.api.send(c.record.id);
 assert.equal(c.calls.length,1);assert.equal(c.calls[0].url,'/r34/chat/send');assert.equal(c.calls[0].method,'POST');assert.equal(c.calls[0].payload.taskId,'T/8');assert.equal(c.calls[0].payload.text,'بيان العمل');assert.equal(c.accepted[0][1],c.record);
 assert.doesNotMatch(c.api.html(c.record),/>بيان العمل<\/textarea>/);
});
test('repeated clicks during an outstanding request do not duplicate the send',async()=>{
 let finish;const c=conversation(()=>new Promise(resolve=>finish=resolve));await c.loadPermissions();c.write('مرة واحدة');const first=c.api.send(c.record.id);await Promise.resolve();await Promise.resolve();await c.api.send(c.record.id);assert.equal(c.calls.length,1);finish(c.record);await first;
});
test('archived conversations stay read only and keep edit/delete audit text escaped',()=>{
 const c=conversation();c.record.status='archived_invoiced';c.record.workChat=[{id:'M',byId:'OWNER',text:'<script>unsafe</script>',revisions:[{text:'النص السابق',replacedBy:'المعدل',replacedAt:'2026-11-09'}],deletedAt:'2026-11-09',deletedBy:'الحاذف'}];
 const html=c.api.html(c.record);assert.doesNotMatch(html,/data-chat34="send"|data-chat34="delete"|<script>/);assert.match(html,/<s>النص السابق<\/s>/);assert.match(html,/الحاذف/);assert.match(html,/&lt;script&gt;/);
});
test('task chat keeps each sender separate from the timestamp in active and read-only views',()=>{
 const c=conversation();
 c.record.workChat=[
  {id:'1',byId:'OWNER',by:'Rami <QA>',text:'تم التعديل'},
  {id:'2',byId:'OTHER',author:'رنا',text:'شكراً'},
 ];
 for(const html of [c.api.html(c.record),c.api.readOnlyHtml(c.record.workChat)]){
  assert.match(html,/task-chat-row mine [^>]*>.*?<bdi>Rami &lt;QA&gt;<\/bdi> · /);
  assert.match(html,/task-chat-row other [^>]*>.*?<bdi>رنا<\/bdi> · /);
 }
});
test('chat shows the permitted composer actions from the task response',async()=>{
 const member=conversation();
 assert.doesNotMatch(member.api.html(member.record),/data-chat34="choose"|data-chat34="link"|data-chat34="send"/);
 await member.loadPermissions();
 assert.match(member.api.html(member.record),/data-chat34="choose"/);
 assert.match(member.api.html(member.record),/data-chat34="link"/);

 const textOnly=conversation(undefined,{canPost:true,canAttach:false});await textOnly.loadPermissions();
 assert.match(textOnly.api.html(textOnly.record),/data-chat34="link"/);
 assert.doesNotMatch(textOnly.api.html(textOnly.record),/data-chat34="choose"|data-file34/);
 await assert.rejects(textOnly.api.stage(textOnly.record.id,[new File(['a report'],'report.pdf')]));
 assert.equal(textOnly.api.inspect(textOnly.record.id).files,0);

 const viewer=conversation(undefined,{canPost:false,canAttach:false});await viewer.loadPermissions();
 assert.doesNotMatch(viewer.api.html(viewer.record),/data-chat34="choose"|data-chat34="link"|data-chat34="send"/);
 viewer.write('لا يوجد إذن بالإرسال');await viewer.api.send(viewer.record.id);
 assert.equal(viewer.calls.length,0);
});
test('link entry rejects invalid schemes and sends a link without a message',async()=>{
 const c=conversation();await c.loadPermissions();
 await c.click('link');assert.match(c.api.html(c.record),/data-link34/);
 c.write('javascript:alert(1)','[data-link34]');await c.api.send(c.record.id);
 assert.equal(c.calls.length,0);

 const link='https://example.com/design?view=1&lang=ar';
 c.write(link,'[data-link34]');await c.api.send(c.record.id);
 assert.equal(c.calls.length,1);
 assert.equal(c.calls[0].url,'/r34/chat/send');
 assert.deepEqual(Array.from(c.calls[0].payload.links),[link]);
 assert.doesNotMatch(c.api.html(c.record),/example\.com\/design/);
});
test('an authorized task member can upload a file and send it with a link',async()=>{
 const c=conversation();await c.loadPermissions();
 await c.api.stage(c.record.id,[new File(['a report'],'report.pdf',{type:'application/pdf'})]);
 await c.click('link');
 const link='https://example.com/report';
 c.write(link,'[data-link34]');
 await c.api.send(c.record.id);
 assert.equal(c.uploads.length,1);
 assert.equal(c.uploads[0].name,'report.pdf');
 assert.equal(c.calls.length,1);
 assert.deepEqual(Array.from(c.calls[0].payload.files),[c.uploads[0].key]);
 assert.deepEqual(Array.from(c.calls[0].payload.links),[link]);
 assert.equal(c.api.inspect(c.record.id).files,0);
});
test('saved HTTP links render safely and deleted links are inert',()=>{
 const c=conversation();
 c.record.workChat=[
  {id:'HTTPS',kind:'link',url:'https://example.com/design?view=1&lang=ar'},
  {id:'HTTP',kind:'link',url:'http://example.com/reference'},
  {id:'UNSAFE',kind:'link',url:'javascript:alert(1)'},
  {id:'DELETED',kind:'link',url:'https://example.com/deleted',deletedAt:'2026-12-07'},
 ];
 const html=c.api.html(c.record);
 assert.match(html,/href="https:\/\/example\.com\/design\?view=1&amp;lang=ar"/);
 assert.match(html,/href="http:\/\/example\.com\/reference"/);
 assert.match(html,/rel="[^"]*noopener[^"]*"/);
 assert.doesNotMatch(html,/href="javascript:|href="https:\/\/example\.com\/deleted"/);
});

function receipts(unreadMessages=[],messagesTab=true,atEnd=false) {
 const timers=new Set(), events={}, calls=[], handlers={};
 const dividers=[];
 let observer, covered=false, focus=true, account='viewer';
 const rect=()=>({left:0,top:0,right:180,bottom:60,height:60});
 const row=(id,mine)=>({
  dataset:{message34:id,receiptRevision:'1'},classList:{contains:()=>mine},
  contains:node=>node!=null,getBoundingClientRect:rect,
 });
 const incoming=row('incoming',false),outgoing=row('outgoing',true);
 incoming.before=divider=>dividers.push(divider);
 const thread={scrollHeight:300,scrollTop:atEnd?200:10,clientHeight:100,getBoundingClientRect:rect};
 incoming.closest=()=>thread;
 const content=parent=>({isConnected:true,closest:()=>parent,getBoundingClientRect:rect});
 const nodes=[content(incoming),content(outgoing)];
 const btn={dataset:{},closest:()=>outgoing,setAttribute(){}};
 const root={isConnected:true,querySelector:()=>messagesTab,addEventListener:(type,fn)=>handlers[type]=fn};
 let recipients=[], dialog='';
 const U={owner:()=>account,snapshot:()=>({owner:account}),E:s=>String(s).replaceAll('<','&lt;'),stamp:String,
  $$:selector=>selector==='[data-receipt34]'?[btn]:selector==='.other[data-receipt-revision]'?[incoming]:nodes,dialog:(_id,_title,body)=>dialog=body,
  request:async(path,options)=>{calls.push([path,options.body]);return {unreadMessages,receipts:[{id:'outgoing',revision:1,recipients}]};}};
 const document={createElement:()=>({getBoundingClientRect:()=>({top:-140})}),visibilityState:'visible',hasFocus:()=>focus,elementFromPoint:()=>covered?null:{},getElementById:()=>null,addEventListener:(type,fn)=>events[type]=fn};
 const context={document,window:{Mosh34:U,IntersectionObserver:true,addEventListener:(type,fn)=>events[type]=fn},
  innerWidth:300,innerHeight:200,setTimeout:fn=>{timers.add(fn);return fn;},clearTimeout:fn=>timers.delete(fn),
  IntersectionObserver:class {constructor(fn){observer=fn;}observe(){}disconnect(){}},
 };
 vm.createContext(context);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/r34-chat-receipts.js'),'utf8'),context);
 const api=context.window.MoshChatReceipts;
 const message={id:'incoming',receiptTracked:true,revision:1,byId:'other'};
 api.bind(root,{id:'T',workChat:[message,{...message,byId:'viewer',id:'outgoing'},{...message,deletedAt:'yesterday',id:'deleted'},
  {...message,system:true,id:'system'},{...message,receiptTracked:false,id:'old'}]});
 return {calls,document,events,btn,handlers,dividers,thread,
  intersect:(index,visible=true)=>observer([{target:nodes[index],isIntersecting:visible}]),
  tick:async()=>{for(const fn of [...timers]){timers.delete(fn);await fn();}},
  focus:value=>{focus=value;events.focus();},cover:value=>{covered=value;events.close();},
  switch:()=>{account='another';events['mosh:logout-complete']();},
  info:async people=>{recipients=people;await handlers.click({target:{closest:()=>btn}});return dialog;},
 };
}

test('unread boundary appears once for the current incoming revision in the messages view only',async()=>{
 const unread=[{id:'incoming',revision:1}];
 const c=receipts(unread);
 c.intersect(0);await c.tick();await c.info([]);
 assert.equal(c.dividers.length,1);
 assert.equal(c.dividers[0].className,'r34-unread-divider');
 for(const other of [receipts(unread,false),receipts([{id:'incoming',revision:0}]),receipts([{id:'outgoing',revision:1}])]){
  other.intersect(0);await other.tick();
  assert.equal(other.dividers.length,0);
 }
});

test('a delayed unread divider cannot navigate a reader away from the end',async()=>{
 const c=receipts([{id:'incoming',revision:1}],true,true);
 c.intersect(0);await c.tick();
 assert.equal(c.dividers.length,1);
 assert.equal(c.thread.scrollTop,200);
});

test('task data confirms delivery only. Hidden, covered and background messages wait for visibility',async()=>{
 const c=receipts();
 await c.tick();
 assert.equal(c.calls.length,1);
 assert.equal(c.calls[0][0],'/r34/chat/deliveries');
 assert.deepEqual(JSON.parse(JSON.stringify(c.calls[0][1].messages)),[{taskId:'T',id:'incoming',revision:1}]);
 c.intersect(0);c.focus(false);await c.tick();
 c.focus(true);c.cover(true);await c.tick();
 c.cover(false);c.document.visibilityState='hidden';await c.tick();
 assert.equal(c.calls.length,1);
 c.document.visibilityState='visible';c.events.visibilitychange();await c.tick();
 c.intersect(0);await c.tick();
 assert.equal(c.calls.length,2);
 assert.equal(c.calls[1][0],'/r34/chat/receipts');
 assert.deepEqual(JSON.parse(JSON.stringify(c.calls[1][1].read)),[{id:'incoming',revision:1}]);
});

test('message checks require everyone and recipient names are escaped in message info',async()=>{
 const c=receipts();
 const read={name:'<QA>',deliveredAt:'10:01',readAt:'10:02'};
 const delivered={name:'B',deliveredAt:'10:01',readAt:null};
 const html=await c.info([read,{name:'B',deliveredAt:null,readAt:null}]);
 assert.match(html,/&lt;QA>/);
 assert.doesNotMatch(html,/<QA>/);
 assert.equal(c.btn.dataset.receipt34,'sent');
 await c.info([read,delivered]);
 assert.equal(c.btn.dataset.receipt34,'delivered');
 await c.info([read,{...delivered,readAt:'10:05'}]);
 assert.equal(c.btn.dataset.receipt34,'read');
});

test('leaving a chat or logging out before visibility settles cannot send a read',async()=>{
 const c=receipts();
 c.intersect(0);c.intersect(0,false);await c.tick();
 assert.equal(c.calls.length,1);
 c.intersect(0);c.switch();await c.tick();
 assert.equal(c.calls.length,1);
});
// Visible height is zero while the task's Details or Attachments panel is selected.
function scrollFixture(length=8){
 let mount,resize,scroll,top=0,height=0,prefix=0,owner='me';
 const events={},button={hidden:true,textContent:'آخر الرسائل ↓'};
 const record={id:'T',status:'in_progress',workChat:[]},rows=[];
 function add(id,incoming=true){
  const i=rows.length;
  rows.push({
   dataset:{message34:id},hasAttribute:key=>key==='data-incoming34'&&incoming,
   getBoundingClientRect:()=>({top:i*50+prefix-top,bottom:i*50+prefix-top+50}),
  });
 }
 for(let i=0;i<length;i++){add(String(i));record.workChat.push({id:String(i),byId:'other'});}
 const thread={
  get clientHeight(){return height;},
  get scrollHeight(){return height?rows.length*50+prefix:0;},
  get scrollTop(){return top;},
  set scrollTop(value){top=Math.max(0,Math.min(value,this.scrollHeight-height));},
  getBoundingClientRect:()=>({top:0,bottom:height}),
  addEventListener(type,fn){if(type==='scroll')scroll=fn;},
  removeEventListener(){scroll=null;},
  append(nodes){for(const n of nodes)add(n.id,n.incoming);},
  querySelector(){return null;},
 };
 const root={isConnected:true,dataset:{chat34Task:record.id},getClientRects:()=>height?[{}]:[]};
 const U={E:String,stamp:String,B:()=>'',owner:()=>owner,snapshot:()=>owner,busy(){},request:async()=>({}),
  $:q=>q==='.task-running-thread'?thread:q.includes('data-view')?true:q.includes('latest')?button:null,
  $$:q=>q==='[data-chat34-task]'?(root.isConnected?[root]:[]):q==='[data-message34]'?rows.slice():[],
 };
 const document={
  body:{},addEventListener(name,fn){(events[name]??=[]).push(fn);},
  createElement(tag){
   assert.equal(tag,'template');
   return {set innerHTML(markup){
    this.content=Array.from(markup.matchAll(/data-message34="([^"]+)"([^>]*)>/g),m=>({id:m[1],incoming:m[2].includes('data-incoming34')}));
    this.content.children=this.content.map(n=>({dataset:{message34:n.id},hasAttribute:()=>n.incoming,
     getBoundingClientRect:()=>rows.find(r=>r.dataset.message34===n.id).getBoundingClientRect()}));
   }};
  },
 };
 const context={document,state:{salesTasks:[record]},window:{Mosh34:U,addEventListener(){}},
  MutationObserver:class{constructor(fn){mount=fn;}observe(){}},
  ResizeObserver:class{constructor(fn){resize=fn;}observe(){}disconnect(){resize=null;}},
  requestAnimationFrame:fn=>fn(),
 };
 vm.createContext(context);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/r34-chat.js'),'utf8'),context);
 mount();
 const api=context.window.MoshChat34;
 const dispatch=name=>events[name].forEach(fn=>fn({}));
 return {thread,button,rows,
  show(value=100){height=value;resize();},
  scroll(value){thread.scrollTop=value;scroll();},
  insertAbove(px){prefix+=px;api.layout(root);},
  latest(){api.layout(root,true);},
  incoming(...messages){record.workChat.push(...messages);dispatch('mosh:tasks-refreshed');},
  switchAccount(){owner='next';},
  close(){root.isConnected=false;mount();return !scroll&&!resize;},
 };
}

test('task chat waits for a visible viewport, stays at the end through late layout and cleans up',()=>{
 const f=scrollFixture();
 assert.equal(f.thread.scrollTop,0);
 f.show();assert.equal(f.thread.scrollTop,300);
 f.insertAbove(31);assert.equal(f.thread.scrollTop,331);
 f.show(0);f.show(90);assert.equal(f.thread.scrollTop,341);
 assert.equal(f.button.hidden,true);
 assert.equal(f.close(),true);
});

test('task chat preserves the visible row when the divider arrives or tabs are hidden',()=>{
 const f=scrollFixture();
 f.show();f.scroll(85);f.insertAbove(23);
 assert.equal(f.thread.scrollTop,108);
 assert.equal(f.rows[1].getBoundingClientRect().top,-35);
 f.show(0);f.insertAbove(14);f.show();
 assert.equal(f.thread.scrollTop,122);
 assert.equal(f.button.hidden,false);
 f.latest();assert.equal(f.thread.scrollTop,337);
 assert.equal(f.button.hidden,true);
});

test('sync counts only new incoming messages, does not duplicate rows and respects account changes',()=>{
 const f=scrollFixture();
 f.show();f.scroll(115);
 f.incoming({id:'8',byId:'other'},{id:'9',byId:'me'},{id:'10',system:true,byId:'other'},
  {id:'11',byId:'other',deletedAt:'yesterday'},{id:'12',byId:'other'});
 f.incoming();
 assert.equal(f.rows.length,13);
 assert.equal(f.button.hidden,false);
 // The permissions UI classifies the word جديد as a create action.
 assert.equal(f.button.textContent,'رسائل واردة (2) ↓');
 assert.equal(f.thread.scrollTop,115);
 f.scroll(355);assert.match(f.button.textContent,/\(1\)/);
 f.scroll(550);assert.equal(f.button.hidden,true);
 f.incoming({id:'13',byId:'other'});
 assert.equal(f.thread.scrollTop,600);
 assert.equal(f.button.hidden,true);
 f.switchAccount();f.incoming({id:'14',byId:'other'});
 assert.equal(f.rows.length,14);
});

test('empty and short threads never show a spurious jump control',()=>{
 for(const size of [0,1]){
  const f=scrollFixture(size);f.show();
  f.incoming({id:'added',byId:'other'});
  assert.equal(f.rows.length,size+1);assert.equal(f.button.hidden,true);
  assert.equal(f.thread.scrollTop,0);
 }
});
