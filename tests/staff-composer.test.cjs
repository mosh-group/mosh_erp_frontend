'use strict';
const { test }=require('node:test');
const assert=require('node:assert/strict');
const { readFileSync }=require('node:fs');
const vm=require('node:vm');
const { File }=require('node:buffer');
const traySource=readFileSync(require.resolve('../js/communication-attachments.js'),'utf8');
const dropSource=readFileSync(require.resolve('../js/chat-file-drop.js'),'utf8');
const source=readFileSync(require.resolve('../js/staff-composer.js'),'utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve));

// Only the event and form APIs used by the composer. No camera, microphone, storage or HTTP.
function setup({mobile=false,submit,record}={}) {
 class Field {
  constructor(){
   this.value='';this.selectionStart=this.selectionEnd=0;
   this.children=[];this.elements=new Map();this.events={};this.style={};this.dataset={};
   this.classList={add(){},remove(){}};
  }
  addEventListener(type,listener){this.events[type]=listener;}
  removeEventListener(type,listener){if(this.events[type]===listener)delete this.events[type];}
  querySelector(selector){
   if(!this.elements.has(selector))this.elements.set(selector,new Field());
   return this.elements.get(selector);
  }
  querySelectorAll(){return [...this.elements.values()];}
  setRangeText(text,start,end){
   this.value=this.value.slice(0,start)+text+this.value.slice(end);
   this.selectionStart=this.selectionEnd=start+text.length;
  }
  append(el){this.children.push(el);}
  replaceChildren(){this.children=[];}
  setAttribute(){}
  focus(){}
  remove(){}
 }
 const sent=[],errors=[],released=[],recorders=[];
 class Recorder {
  constructor(){this.state='inactive';this.mimeType='audio/webm;codecs=opus';recorders.push(this);}
  static isTypeSupported(type){return type==='audio/webm;codecs=opus';}
  start(){this.state='recording';}
  pause(){this.state='paused';}
  resume(){this.state='recording';}
  stop(){
   this.state='inactive';
   this.ondataavailable({data:new Blob(['demo-audio'])});
   this.onstop();
  }
 }
 const window=new Field(),document=new Field(),host=new Field(),root=new Field();
 window.matchMedia=()=>({matches:mobile});
 window.MediaRecorder=Recorder;
 document.documentElement={lang:'ar'};
 document.createElement=()=>new Field();
 host.firstElementChild=root;
 const navigator={mediaDevices:{getUserMedia:record}};
 const URL={createObjectURL:file=>'blob:'+file.name,revokeObjectURL:value=>released.push(value)};
 vm.runInNewContext(dropSource,{window,document});
 const initialDocumentEvents={...document.events};
 vm.runInNewContext(traySource,{window,document,URL,crypto:require('node:crypto').webcrypto});
 vm.runInNewContext(source,{window,document,navigator,File,URL,MediaRecorder:Recorder,setInterval,clearInterval});
 const composer=window.MoshStaffComposer.mount(host,{
  error:message=>errors.push(message),
  submit:async payload=>{sent.push(payload);return submit?.(payload);}
 });
 const entry=root.querySelector('[data-scc-entry]');
 const click=(scc,index=0)=>root.events.click({target:{closest:()=>({dataset:{scc,index}})}});
 const key=options=>root.events.keydown({key:'Enter',target:entry,preventDefault(){},stopPropagation(){},...options});
 return {composer,root,host,document,initialDocumentEvents,window,entry,sent,errors,released,recorders,click,key};
}

test('staff chat sends an explicit reply once and preserves it plus files and text after a failed request',async()=>{
 let fail=true;
 const c=setup({submit:async()=>{if(fail)throw new Error('try again');}});
 c.composer.reply({id:'msg-2',sender_name:'Demo',body:'<img>'});
 c.composer.insert('تأكيد');
 c.composer.stage([new File(['test'],'photo.jpg',{type:'image/jpeg'})]);
 c.click('send');c.click('send');
 assert.ok(c.composer.busy());
 await tick();
 assert.equal(c.sent.length,1);
 assert.deepEqual(c.errors,['try again']);
 assert.ok(c.composer.hasDraft());assert.deepEqual(c.released,[]);
 fail=false;c.click('send');await tick();
 assert.equal(c.sent[1].replyTo,'msg-2');assert.equal(c.sent[1].body,'تأكيد');
 assert.equal(c.sent[1].files[0],c.sent[0].files[0]);
 assert.deepEqual(c.released,['blob:photo.jpg']);assert.equal(c.composer.hasDraft(),false);
});

test('keyboard shortcuts respect mobile, IME, Shift+Enter and explicit desktop Enter',async()=>{
 const c=setup(),phone=setup({mobile:true});
 for(const s of [c,phone]){
  s.composer.insert('سلام');s.key({isComposing:true});s.key({shiftKey:true});s.key({repeat:true});s.key({defaultPrevented:true});
  assert.equal(s.sent.length,0);s.key();
 }
 assert.equal(c.sent.length,1);assert.equal(phone.sent.length,0);
 phone.click('send');assert.equal(phone.sent.length,1);
 await tick();
 assert.equal(phone.entry.value,'');
});

test('staff chat holds the same send for Enter and click until a slow request settles',async()=>{
 let finish;
 const c=setup({submit:()=>new Promise(resolve=>{finish=resolve;})});
 c.composer.insert('تأكيد');
 c.key();c.click('send');c.key();
 assert.equal(c.sent.length,1);
 assert.equal(c.composer.busy(),true);
 assert.equal(c.entry.disabled,true);
 finish(false);await tick();
 assert.equal(c.entry.value,'تأكيد');
 assert.equal(c.entry.disabled,false);
 c.click('send');c.key();
 assert.equal(c.sent.length,2);
 finish(true);await tick();
 assert.equal(c.entry.value,'');
 assert.equal(c.composer.busy(),false);
});

test('files are staged, deduplicated and validated without uploading on drop or paste',async()=>{
 const c=setup(),image=new File(['1'],'test.png',{type:'image/png'});
 c.host.events.drop({type:'drop',dataTransfer:{types:['Files'],files:[image]},preventDefault(){}});
 c.entry.events.paste({clipboardData:{files:[image]},preventDefault(){}});
 assert.equal(c.root.querySelector('[data-scc-dirty]').value,'1');
 c.composer.stage([new File([],'test.txt'),new File(['bad'],'unsafe.exe'),{name:'big.pdf',size:25*1024*1024+1}]);
 assert.equal(c.errors.length,4);
 assert.equal(c.sent.length,0);
 c.root.querySelector('.scc-stage').events.click({target:{closest:()=>({dataset:{ca:'remove',index:0}})}});assert.deepEqual(c.released,['blob:test.png']);
 assert.equal(c.root.querySelector('[data-scc-dirty]').value,'');
 c.composer.stage(Array.from({length:21},(_,n)=>new File(['a'],n+'.pdf')));
 assert.equal(c.errors.length,5);
 c.click('send');await tick();
 assert.equal(c.sent[0].files.length,20);
});

test('same-name documents with identical size and timestamp remain independent in the composer',async()=>{
 const c=setup({mobile:true});
 const a=new File(['ABCD'],'same.txt',{lastModified:1});
 const b=new File(['WXYZ'],'same.txt',{lastModified:1});
 c.composer.stage([a,b]);
 assert.deepEqual(c.errors,[]);
 assert.equal(c.sent.length,0);
 c.click('send');await tick();
 assert.equal(c.sent[0].files.length,2);
 assert.equal(c.sent[0].files[0],a);
 assert.equal(c.sent[0].files[1],b);
});

test('voice notes can pause, resume, be reviewed and discarded before a separate send',async()=>{
 let stopped=0;
 const c=setup({record:async()=>({getTracks:()=>[{stop(){stopped++;}}]})});
 c.click('mic');await tick();
 c.click('pause');assert.equal(c.recorders[0].state,'paused');
 c.click('resume');assert.equal(c.recorders[0].state,'recording');
 c.click('discard');assert.equal(stopped,1);assert.equal(c.composer.hasDraft(),false);
 c.click('mic');await tick();c.click('stop');
 assert.equal(stopped,2);assert.ok(c.composer.hasDraft());assert.equal(c.sent.length,0);
 c.click('send');await tick();
 assert.match(c.sent[0].files[0].name,/^voice-\d+\.webm$/);
 assert.equal(c.sent[0].files[0].size,10);
 assert.equal(c.composer.hasDraft(),false);
});

test('late microphone grants cannot record after chat teardown',async()=>{
 let grant,stopped=false;
 const c=setup({record:()=>new Promise(resolve=>grant=resolve)});
 c.click('mic');c.composer.destroy();
 grant({getTracks:()=>[{stop(){stopped=true;}}]});await tick();
 assert.ok(stopped);assert.equal(c.recorders.length,0);
 assert.deepEqual(c.document.events,c.initialDocumentEvents);assert.deepEqual(c.window.events,{});assert.deepEqual(c.host.events,{});
 c.composer.insert('stale');c.click('send');assert.equal(c.sent.length,0);
});

test('microphone refusal restores the composer and permits text',async()=>{
 const c=setup({record:async()=>{throw Error('permission denied');}});
 c.click('mic');await tick();
 assert.equal(c.errors.length,1);assert.equal(c.composer.hasDraft(),false);
 c.composer.insert('🙂');c.key();await tick();assert.equal(c.sent[0].body,'🙂');
});
