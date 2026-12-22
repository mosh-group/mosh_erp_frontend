// Exercise the actual update watcher without HTTP, a browser or database writes.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../js/ui-auto-update.js'),'utf8');
const initial={resources:{},settings:{},scripts:['app.js?v=1']};
function fixture(options={}){
 let now=10000,map=initial,html='old',fail=false,invalid=false,calls=0,busy=false,parsing=!!options.parsing;const reloads=[],requests=[],intervals=[],events={},storage=new Map(Object.entries(options.storage||{}));
 const controls=[],files=[],panels=[];
 const element=()=>({hidden:false,isConnected:true,dataset:{},style:{},getClientRects(){return this.hidden?[]:[{}];},setAttribute(){},remove(){this.removed=true;}});
 const asset=(tagName,url)=>({tagName,getAttribute:()=>url});const assetList=version=>[asset('LINK','style.css?v='+version),asset('SCRIPT','js/api-client.js?v=1'),asset('SCRIPT','js/api-boot.js?v=1')];
 const document={visibilityState:'visible',body:{dataset:{},appendChild:el=>controls.push(el)},addEventListener(name,fn){(events[name]??=[]).push(fn);},createElement:element,querySelectorAll(selector){if(selector.startsWith('link['))return parsing?assetList('1').slice(0,-1):assetList('1');if(selector.startsWith('input[type='))return files;return panels;}};
 const location={href:options.url||'http://localhost:5500/#tasks',replace:url=>reloads.push(url)};
 const context=vm.createContext({window:{MoshApi:{user:{id:'ahmad'},isSaving:()=>busy},addEventListener(){}},document,location,history:{state:null,replaceState:(state,title,url)=>location.href=url},navigator:{onLine:true},URL,AbortController,
  sessionStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},Date:{now:()=>now},Math,
  setTimeout:()=>1,clearTimeout(){},setInterval:(fn,ms)=>{intervals.push({fn,ms});return intervals.length;},appIsDirty:false,
  DOMParser:class{parseFromString(text){return{querySelector:()=>invalid?null:{},querySelectorAll:()=>assetList(text==='new'?'2':'1')};}},
  fetch:async(url,config)=>{calls++;requests.push({url,config});if(fail)throw Error('offline');return{ok:true,text:async()=>html,json:async()=>map};}});
 vm.runInContext(source,context);const updates=context.window.MoshUiUpdates;
 return{context,updates,document,location,storage,reloads,requests,files,panels,controls,start(){parsing=false;updates.setManifest(initial);updates.ready();now+=3000;},setMap(v){map=v;},newHtml(){html='new';},setInvalid(){invalid=true;},setFail(){fail=true;},setBusy(v){busy=v;},tick(){now+=3000;intervals.find(x=>x.ms===2000).fn();},emit(type,target){for(const fn of events[type]||[])fn({type,target});},element,get calls(){return calls;}};
}
test('unchanged revisions keep the current page and use uncached same-origin reads',async()=>{const f=fixture();f.start();await f.updates.check();assert.equal(f.reloads.length,0);assert.equal(f.calls,2);for(const r of f.requests){assert.equal(r.config.cache,'no-store');assert.equal(r.config.credentials,'same-origin');assert.equal(new URL(r.url).origin,'http://localhost:5500');}});
test('a new script revision reloads once and preserves the page hash',async()=>{const f=fixture();f.start();f.setMap({...initial,scripts:['app.js?v=2']});await f.updates.check();await f.updates.check();f.tick();assert.equal(f.reloads.length,1);const url=new URL(f.reloads[0]);assert.equal(url.hash,'#tasks');assert.ok(url.searchParams.get('mosh_update'));const resume=JSON.parse(f.storage.get('mosh-ui-update-resume'));assert.equal(resume.id,'ahmad');assert.equal(resume.nonce,url.searchParams.get('mosh_update'));assert.equal(Object.keys(resume).length,4);});
test('an updated stylesheet or entry script also triggers a new version',async()=>{const f=fixture();f.start();f.newHtml();await f.updates.check();assert.equal(f.reloads.length,1);});
test('unsaved changes postpone updating until the draft is safely cleared',async()=>{const f=fixture();f.start();f.context.appIsDirty=true;f.newHtml();await f.updates.check();assert.equal(f.reloads.length,0);assert.equal(f.controls[0].id,'moshUiUpdateNotice');f.context.appIsDirty=false;f.tick();assert.equal(f.reloads.length,1);});
test('active saves, open dialogs and selected files each block automatic reload',async()=>{for(const mode of ['save','dialog','file']){const f=fixture();f.start();f.newHtml();if(mode==='save')f.setBusy(true);if(mode==='dialog')f.panels.push(f.element());if(mode==='file')f.files.push({files:[{name:'draft.jpg'}]});await f.updates.check();assert.equal(f.reloads.length,0,mode);f.setBusy(false);f.panels.length=0;f.files.length=0;f.tick();assert.equal(f.reloads.length,1,mode);}});
test('typed inline form values remain protected even without the legacy dirty flag',async()=>{const f=fixture();f.start();const input=Object.assign(f.element(),{value:'',defaultValue:'',type:'text',matches:()=>true,closest:()=>({})});f.emit('focusin',input);input.value='نص غير محفوظ';f.emit('input',input);f.newHtml();await f.updates.check();f.tick();assert.equal(f.reloads.length,0);input.value='';f.tick();assert.equal(f.reloads.length,1);});
test('offline, malformed and failed update checks cannot interrupt the user',async()=>{for(const mode of ['offline','invalid-html','invalid-manifest','failed','hidden']){const f=fixture();f.start();f.newHtml();if(mode==='offline')f.context.navigator.onLine=false;if(mode==='invalid-html')f.setInvalid();if(mode==='invalid-manifest')f.setMap({});if(mode==='failed')f.setFail();if(mode==='hidden')f.document.visibilityState='hidden';await f.updates.check();f.tick();assert.equal(f.reloads.length,0,mode);}});
test('only a fresh one-time matching reload token can request session continuation',()=>{const item={id:'ahmad',at:9000,path:'/',nonce:'token'};for(const mode of ['valid','expired','wrong-token','wrong-path']){const data={...item};if(mode==='expired')data.at=-200000;if(mode==='wrong-path')data.path='/else';const f=fixture({url:'http://localhost:5500/?mosh_update='+(mode==='wrong-token'?'other':'token')+'#tasks',storage:{'mosh-ui-update-resume':JSON.stringify(data)}});assert.equal(f.updates.resume?.id,mode==='valid'?'ahmad':undefined);assert.equal(f.storage.has('mosh-ui-update-resume'),false);if(mode==='valid')assert.equal(new URL(f.location.href).searchParams.has('mosh_update'),false);}});
test('logging out cancels a deferred update and drops the continuation marker',async()=>{const f=fixture();f.start();f.context.appIsDirty=true;f.newHtml();await f.updates.check();f.emit('mosh:logout-complete');f.context.appIsDirty=false;f.tick();assert.equal(f.reloads.length,0);assert.equal(f.storage.has('mosh-ui-update-resume'),false);});

test('the baseline includes entry scripts parsed after the watcher, avoiding reload loops',async()=>{const f=fixture({parsing:true});f.start();await f.updates.check();f.tick();assert.equal(f.reloads.length,0);});

test('browser-injected scripts and styles do not count as a new release',async()=>{
 const f=fixture();
 const query=f.document.querySelectorAll;
 f.document.querySelectorAll=selector=>{
  const nodes=query(selector);
  if(selector.startsWith('link[')){
   nodes.unshift({tagName:'SCRIPT',getAttribute:()=> 'chrome-extension://example/content.js?v=1'});
   nodes.push({tagName:'LINK',getAttribute:()=> 'https://cdn.example.org/theme.css?v=2'});
   nodes.push({tagName:'SCRIPT',getAttribute:()=> '/injected.js'});
   nodes.push({tagName:'SCRIPT',getAttribute:()=> 'http://['});
  }
  return nodes;
 };
 f.start();await f.updates.check();f.tick();
 assert.equal(f.reloads.length,0);
 assert.equal(f.controls.length,0);
 f.newHtml();await f.updates.check();
 assert.equal(f.reloads.length,1);
});

test('manifest key order is irrelevant but script execution order matters',async()=>{
 const f=fixture();f.start();
 f.updates.setManifest({scripts:['a','b'],settings:{},resources:{x:{path:'one',mode:'map'}}});
 f.setMap({resources:{x:{mode:'map',path:'one'}},settings:{},scripts:['a','b']});
 await f.updates.check();
 assert.equal(f.reloads.length,0);
 f.setMap({resources:{x:{mode:'map',path:'one'}},settings:{},scripts:['b','a']});
 await f.updates.check();
 assert.equal(f.reloads.length,1);
});

test('a stale response after automatic navigation cannot keep reloading the dashboard',async()=>{
 const first=fixture();first.start();first.newHtml();await first.updates.check();
 assert.equal(first.reloads.length,1);
 for(const storage of [Object.fromEntries(first.storage),{}]){
  const next=fixture({url:first.reloads[0],storage});
  next.start();next.newHtml();
  for(let i=0;i<50;i++){await next.updates.check();next.tick();}
  assert.equal(next.reloads.length,0);
  assert.equal(next.controls.length,0);
  // A new release that stays available can still update the tab safely.
  next.setMap({...initial,scripts:['app.js?v=3']});await next.updates.check();
  assert.equal(next.reloads.length,0);
  next.setBusy(true);await next.updates.check();next.tick();
  assert.equal(next.reloads.length,0);
  next.setBusy(false);next.tick();
  assert.equal(next.reloads.length,1);
 }
});

test('after a reload alternating revisions are ignored and a stable later release is applied',async()=>{
 const f=fixture({url:'http://localhost:5500/?mosh_update=prior#tasks'});
 const later={...initial,scripts:['app.js?v=3']};
 f.start();
 for(let i=0;i<8;i++){
  f.setMap(i%2?later:initial);
  await f.updates.check();f.tick();
  assert.equal(f.reloads.length,0);
 }
 await f.updates.check();
 assert.equal(f.reloads.length,1);
});
