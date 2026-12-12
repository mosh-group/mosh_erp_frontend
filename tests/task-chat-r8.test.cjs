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
