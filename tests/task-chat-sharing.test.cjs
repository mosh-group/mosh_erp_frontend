const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../js/r34-chat.js'),'utf8');

function fixture(){
 const events={},calls=[],doc={body:{},addEventListener(type,handler){(events[type]??=[]).push(handler);}};
 const parent={id:'emp47TaskDialog'},overlay={};
 const record={id:'T/12',status:'in_progress',workChat:[
  {id:'one',attachmentKey:'a',kind:'media',name:'image.png',mediaType:'image/png',size:12},
  {id:'two',kind:'media',fileKey:'b',name:'voice.webm'},
  {id:'three',attachmentKey:'c',name:'revoked.jpg',deletedAt:'2025-01-01'},
  {id:'four',attachmentKey:'d',name:'unsupported.exe'},
  {id:'five',text:'Unrelated text'},
  {id:'six',attachmentKey:'a',name:'image.png',mime:'image/png',size:12},
 ],attachments:[{key:'b',type:'audio/webm',size:7},{key:'task-only',name:'private.png'}]};
 let owner='owner',opened=record.id,chat;
 const U={
  E:v=>String(v??'').replaceAll('<','&lt;'),owner:()=>owner,stamp:String,size:String,busy(){},
  snapshot:()=>owner,guard:s=>assert.equal(s,owner),request:async()=>({task:record,canPost:false}),accept(){},
  $:(q,r)=>r.nodes[q]||null,$$:(q,r)=>q==='[data-chat34-task]'?[chat]:q==='[data-chat34="share-file"]'?r.toggles:[],
 };
 const window={
  Mosh34:U,addEventListener(){},MoshEmployeeTaskOverlay47:{current:()=>({id:opened})},
  MoshStaffShare:{isShareable:f=>/\.(png|jpg|webm)$/.test(f.name)},
  MoshSharePanel:{open:(parent,files,valid,complete)=>calls.push({parent,files,valid,complete})},
 };
 const context={state:{salesTasks:[record]},document:doc,window,MutationObserver:class{observe(){}disconnect(){}}};
 vm.runInNewContext(source,context);
 const api=window.MoshChat34;
 function render(){
  const root={nodes:{},dataset:{chat34Task:record.id},isConnected:true,visible:true,
   closest:q=>q.includes('dialog')?parent:q==='#emp47TaskOverlay'?overlay:null,
   getClientRects:()=>root.visible?[{}]:[],contains:()=>false,
   replaceWith(next){root.isConnected=false;chat=next;},querySelector:()=>null};
  function button(action,message=''){
   return {dataset:{task:record.id,chat34:action,message},closest:q=>q==='[data-chat34]'?this:root,
    setAttribute(k,v){this[k]=v;}};
  }
  root.toggles=['one','two','six'].map(id=>button('share-file',id));
  root.select=button('select-files');root.cancel=button('cancel-files');root.share=button('share-whatsapp');
  root.count={textContent:'0'};
  root.nodes['[data-chat34="select-files"]']=root.select;
  root.tools=root.nodes['.r34-share-tools']={nodes:{'[data-share34-count]':root.count,'[data-chat34="share-whatsapp"]':root.share}};
  return root;
 }
 chat=render();
 doc.createElement=()=>({content:{firstElementChild:render()}});
 async function emit(event,value={}){for(const handler of events[event]||[])await handler(value);}
 const click=b=>emit('click',{target:{closest:q=>q==='[data-chat34]'?b:null},preventDefault(){}});
 async function open(){
  await click(chat.select);await click(chat.toggles[0]);await click(chat.toggles[1]);await click(chat.share);
  return calls.at(-1);
 }
 return {api,record,parent,open,calls,click,emit,get chat(){return chat;},switchUser:()=>owner='next',switchTask:()=>opened='other'};
}

test('only supported, undeleted conversation files get selection controls',()=>{
 const {api,record}=fixture();
 const html=api.html(record);
 assert.match(html,/تحديد ملفات/);
 assert.match(html,/مشاركة عبر واتساب/);
 assert.equal(html.match(/تحديد ملفات/g).length,1);
 assert.doesNotMatch(html,/>تحديد</);
 assert.match(html,/class="r34-tick"/);
 assert.deepEqual([...html.matchAll(/data-chat34="share-file" data-message="([^"]+)"/g)].map(m=>m[1]),['one','two','six']);
 assert.doesNotMatch(html,/private\.png/);
 assert.doesNotMatch(api.readOnlyHtml(record.workChat),/data-chat34="share-file"/);
});

test('select images and voice messages across refresh, review only after click and cancel everything',async()=>{
 const c=fixture(),first=c.chat;
 await c.click(first.select);
 assert.equal(first.share.disabled,true);
 await c.click(first.toggles[0]);
 assert.equal(first.toggles[0]['aria-pressed'],'true');
 await c.api.refresh(c.record.id);
 const next=c.chat;
 assert.notEqual(first,next);
 assert.equal(next.toggles[0]['aria-pressed'],'true');
 await c.click(next.toggles[1]);
 assert.equal(next.count.textContent,'2');
 assert.equal(c.calls.length,0);
 await c.click(next.share);
 const review=c.calls[0];
 assert.equal(review.parent,c.parent);
 assert.equal(review.valid(),true);
 assert.deepEqual(JSON.parse(JSON.stringify(review.files)),[
  {key:'a',name:'image.png',mime:'image/png',size:12},{key:'b',name:'voice.webm',mime:'audio/webm',size:7},
 ]);
 await c.click(next.cancel);
 assert.equal(review.valid(),false);
 assert.equal(next.tools.hidden,true);
 assert.equal(next.count.textContent,'0');
 assert.equal(next.toggles[0].hidden,true);
});

test('native completion clears the current selection without clearing a later selection',async()=>{
 const c=fixture(),review=await c.open();
 await c.click(c.chat.toggles[0]);
 review.complete();
 assert.equal(c.chat.count.textContent,'1');
 await c.click(c.chat.share);
 c.calls.at(-1).complete();
 assert.equal(c.chat.tools.hidden,true);
 assert.equal(c.chat.count.textContent,'0');
});

test('same storage key is shared once and a changed selection invalidates an open review',async()=>{
 const c=fixture(),review=await c.open();
 await c.click(c.chat.toggles[2]);
 assert.equal(review.valid(),false);
 assert.equal(c.chat.toggles[0]['aria-pressed'],'false');
 await c.click(c.chat.share);
 assert.equal(c.calls[1].files.length,2);
 await c.click(c.chat.toggles[2]);
 assert.equal(c.chat.count.textContent,'1');
});

test('reviews stop when the task, chat, account, session or attachment changes',async()=>{
 for(const change of [c=>c.switchUser(),c=>c.switchTask(),c=>c.chat.visible=false,c=>c.chat.isConnected=false,
  c=>c.record.workChat[0].deletedAt='2026-01-01',c=>c.record.workChat[0].attachmentKey='replacement',
  c=>c.emit('mosh:logout-complete'),c=>c.emit('mosh:session-expired')]){
  const c=fixture(),review=await c.open();
  assert.equal(review.valid(),true);
  await change(c);
  assert.equal(review.valid(),false);
 }
});
