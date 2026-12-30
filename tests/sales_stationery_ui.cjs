// Exercise the actual modal with controlled page renders, no ERP data or network.
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const script = fs.readFileSync(path.join(__dirname,'../js/sales-stationery-ui.js'),'utf8');
const tick = () => new Promise(r=>setImmediate(r));

class Element extends EventTarget {
  constructor(tag) {
    super();
    this.tag = tag;
    this.children = [];
    this.dataset = {};
    this.classList = {toggle(){}};
  }
  append(child) { this.children.push(child); }
  setAttribute(k,v) { this[k]=v; }
  replaceChildren(...children) { this.children=children; }
  showModal() { this.open=true; }
  close() { this.open=false;this.dispatchEvent(new Event('close')); }
  remove() {}
}

function fixture() {
  const document = new EventTarget(),window = new EventTarget();
  document.body = new Element('body');
  document.documentElement = {lang:'ar'};
  document.createElement = tag=>new Element(tag);
  window.confirm = ()=>false;
  vm.runInNewContext(script,{window,document,setTimeout,clearTimeout});
  const profile={head:'brand',sheet:'brand',foot:'brand',inset:'0',memo:'',contact:''};
  const defaults=Object.fromEntries(['quote','first','middle','last'].map(k=>[k,{...profile,memo:k}]));
  const calls=[],saved=[],downloads=[];
  const canvases=(doc,count)=>
    Array.from({length:count},(_,i)=>Object.assign(new Element('canvas'),{doc,index:i}));
  function open(overrides={}) {
    const handle=window.MoshSalesStationeryUI.open({
      styles:defaults,defaults,doc:'contract',editor:true,canEdit:true,
      render:async (doc,styles)=>{calls.push({doc,styles});return canvases(doc,doc==='contract'?5:1);},
      save:async styles=>{saved.push(styles);},
      download:async (pages,doc)=>downloads.push({pages,doc}),
      ...overrides
    });
    const fields={};
    function visit(node) {
      if(node.dataset.ss)fields[node.dataset.ss]=node;
      node.children.forEach(visit);
    }
    visit(handle.dialog);
    return {handle,fields};
  }
  return {document,open,defaults,calls,saved,downloads,canvases};
}
function change(el,v) {el.value=v;el.dispatchEvent(new Event('change'));}

test('First, all middle and last profiles do not leak to quote. Navigation reuses the rendered document.', async()=>{
  const f=fixture();
  const {handle,fields:b}=f.open();
  await tick();
  assert.equal(b.first['aria-pressed'],'true');
  b.middle.onclick();
  assert.equal(b.memo.value,'middle');
  b.next.onclick();b.next.onclick();
  assert.equal(b.middle['aria-pressed'],'true');
  assert.equal(b.paper.children[0].index,3);
  assert.equal(f.calls.length,1);
  change(b.sheet,'plain');
  await tick();
  assert.equal(b.paper.children[0].index,3);
  b.last.onclick();
  assert.equal(b.memo.value,'last');
  change(b.head,'none');await tick();
  b.copy.onclick();await tick();
  assert.equal(f.calls.at(-1).styles.middle.head,'none');
  assert.equal(f.calls.at(-1).styles.first.memo,'first');
  b.undo.onclick();await tick();
  b.quote.onclick();await tick();
  assert.equal(b.roles.hidden,true);
  assert.equal(b.next.disabled,true);
  assert.equal(b.head.value,'brand');
  assert.equal(handle.close(),false);
  b.save.onclick();await tick();
  assert.equal(f.saved.length,1);
  assert.equal(f.saved[0].middle.sheet,'plain');
  assert.equal(f.saved[0].first.sheet,'brand');
  assert.equal(f.saved[0].last.head,'none');
  assert.equal(f.defaults.middle.sheet,'brand');
  assert.equal(b.save.disabled,true);
  assert.equal(handle.close(),true);
});

test('Out-of-order renders are discarded. Required custom uploads and pending changes are guarded.',async()=>{
  const f=fixture();
  let resolve;
  const stale=new Promise(r=>{resolve=r;});
  const {handle,fields:b}=f.open({render:async doc=>doc==='contract'?stale:f.canvases(doc,1)});
  b.quote.onclick();await tick();
  resolve(f.canvases('contract',3));await tick();
  assert.equal(b.paper.children[0].doc,'quote');
  change(b.head,'custom');await tick();
  b.save.onclick();await tick();
  assert.equal(f.saved.length,0);
  assert.equal(b.status.hidden,false);
  assert.equal(handle.isDirty(),true);
  b.reset.onclick();await tick();
  assert.equal(handle.isDirty(),false);
  change(b.foot,'none');await tick();
  f.document.dispatchEvent(new Event('mosh:session-expired'));
  assert.equal(handle.dialog.open,false);
});

test('Preview has no designer, displays notices outside the paper, downloads all pages and returns to editing.',async()=>{
  const f=fixture();
  let edited=0,closed=0;
  const {fields:b}=f.open({editor:false,title:'<user text>',notice:'Internal',onEdit:()=>edited++,onClose:()=>closed++});
  await tick();
  assert.equal(b.tools,undefined);
  assert.equal(b.title.textContent,'<user text>');
  assert.equal(b.notice.textContent,'Internal');
  b.next.onclick();b.download.onclick();await tick();
  assert.equal(f.downloads[0].pages.length,5);
  assert.equal(f.downloads[0].doc,'contract');
  assert.equal(f.calls.length,1);
  b.back.onclick();
  assert.equal(edited,1);assert.equal(closed,1);
});

test('Read-only editor does not persist. Failed saves retain the draft and restore controls.',async()=>{
  const f=fixture();
  const viewer=f.open({canEdit:false});
  await tick();
  assert.equal(viewer.fields.tools.disabled,true);
  assert.equal(viewer.fields.save.hidden,true);
  viewer.fields.save.onclick();
  assert.equal(f.saved.length,0);
  viewer.handle.close();
  const {fields:b,handle}=f.open({save:async()=>{throw Error('Conflict');}});
  await tick();
  change(b.inset,'0.044');await tick();
  b.save.onclick();await tick();
  assert.equal(handle.isDirty(),true);
  assert.equal(b.status.textContent,'Conflict');
  assert.equal(b.save.disabled,false);
  assert.equal(handle.close(true),true);
});

test('The system hotkeys and unsaved-exit capture handlers leave the stationery dialog in charge of its own draft.',()=>{
  const polish=fs.readFileSync(path.join(__dirname,'../js/61-mosh-r14-system-polish.js'),'utf8').replace(/\r\n/g,'\n');
  const start=polish.indexOf("document.addEventListener('click',e=>{\n if(e.target.closest?.('#r14UnsavedDialog");
  const end=polish.indexOf('/* Task-chat microphone fallback',start);
  assert.ok(start>=0 && end>start);
  const events={};
  const dialogSelector=selectors=>selectors.split(',').some(s=>['#salesStationeryDialog','#salesStationeryDialog[open]'].includes(s));
  const fail=()=>assert.fail('Outer draft was touched.');
  vm.runInNewContext(polish.slice(start,end),{
    document:{addEventListener:(name,fn)=>{events[name]=fn;}},q:dialogSelector,
    dirty:fail,activeSurface:fail,bypassExit:false
  });
  const target={closest:dialogSelector,matches:()=>false};
  events.click({target});
  for (const key of ['Escape','Enter']) events.keydown({key,target,preventDefault:fail});
});

test('Direct printing passes all preview pages to the printer without saving or changing pages',async()=>{
  const f=fixture();
  let printed;
  const {fields:b}=f.open({editor:false,print:pages=>{printed=pages;}});
  await tick();
  b.next.onclick();
  b.print.onclick();
  await tick();
  assert.equal(printed.length,5);
  assert.equal(printed[1],b.paper.children[0]);
  assert.equal(f.saved.length,0);
  assert.equal(f.downloads.length,0);
  assert.equal(b.back.disabled,false);
});

test('Preview-only users have no contract print or download command',async()=>{
  const f=fixture();
  const {fields:b}=f.open({editor:false,canPrint:false,print:async()=>{}});
  await tick();
  assert.equal(b.print.hidden,true);
  assert.equal(b.download.hidden,true);
  assert.equal(b.back.disabled,false);
});

test('Quotation export appears after the preview renders and explains a missing PDF permission',async()=>{
  const f=fixture();
  for (const canPrint of [true,false]) {
    const {fields:b,handle}=f.open({editor:false,doc:'quote',canPrint});
    assert.equal(b.download.hidden,true);
    await tick();
    assert.equal(b.download.hidden,false);
    assert.equal(b.download.disabled,!canPrint);
    assert.equal(b.download.textContent,'تصدير PDF');
    if (!canPrint) {
      assert.equal(b.download['aria-describedby'],b.notice.id);
      assert.match(b.notice.textContent,/طباعة \/ PDF/);
    }
    b.download.onclick();
    await tick();
    handle.close();
  }
  assert.equal(f.downloads.length,1);
  assert.equal(f.downloads[0].doc,'quote');
});
