// Regression tests for Sales pagination and the shared settings controller.
// Run with node --test tests/sales_stationery.cjs. No DOM, server or client files.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const load = (name, context) => vm.runInNewContext(
  fs.readFileSync(path.join(__dirname, '..', 'js', name), 'utf8'), context, {filename:name}
);
const windowForPlan = {};
load('sales-stationery-render.js', {window:windowForPlan});
const renderer = windowForPlan.MoshSalesStationeryRender;
const metrics = {measureText:s=>({width:Array.from(s).length*9})};
const plan = (kind,record,sample=false) => renderer.plan(kind,record,metrics,sample);
const labels = ops => Array.from(ops.filter(op=>op.type==='text'),op=>op.v);
const text = pages => Array.from(pages,p=>labels(p.body)).flat();
const contract = {
  customer:'عميل تجريبي',contractNumber:'MSC/001',createdAt:'2026-12-29',startDate:'2027-01-01',
  endDate:'2027-02-12',currency:'USD',moshSignatory:'Signer-A',clientSignatory:'Signer-B'
};

test('A single contract uses the first header and final footer, and applies contract tax only once',()=>{
  const pages=plan('contract',{...contract,taxRate:15,
    lines:[{service:'تصميم',description:'Item',qty:2,price:1250,discount:50,tax:10}]});
  assert.equal(pages.length,1);
  const [p]=pages;
  assert.equal(p.key,'first');
  assert.equal(p.footerKey,'last');
  assert.ok(labels(p.frame).includes('MSC/001'));
  assert.ok(labels(p.frame).includes('29/12/2026'));
  assert.ok(!labels(p.frame).some(s=>s.includes('الصفحة')));
  const values=labels(p.body);
  for(const value of ['01/01/2027','12/02/2027','2,500','375','2,875','Signer-A','Signer-B'])
    assert.ok(values.includes(value),value);
  assert.equal(values.filter(s=>s==='2,875').length,1);
});

test('A long service, many rows and long clauses paginate without losing text, roles or signatures',()=>{
  const marks = (prefix,n) => Array.from({length:n},(_,i)=>prefix+String(i+1).padStart(3,'0'));
  const rows=marks('ROW',70), description=marks('DESC',83), terms=marks('TERM',79);
  const pages=plan('contract',{...contract,
    lines:rows.map((id,i)=>({service:id,description:i===0?description.join('\n'):'رسم',qty:1,price:7})),
    scopeText:terms.join('\n'),additionalTerms:'LastClause'});
  assert.ok(pages.length>3);
  const values=text(pages);
  for (const expected of [rows,description,terms]) {
    const prefix=expected[0].slice(0,-3);
    assert.deepEqual(values.filter(s=>s.startsWith(prefix)),expected);
  }
  assert.ok(values.includes('490'));
  assert.ok(values.includes('LastClause'));
  assert.equal(values.filter(s=>s==='الطرف الأول').length,1);
  assert.equal(values.filter(s=>s==='توقيع الطرفين').length,1);
  for (const [i,p] of pages.entries()) {
    const last=i===pages.length-1;
    const role=i===0?'first':last?'last':'middle';
    assert.equal(p.key,role);
    assert.equal(p.footerKey,role);
    const frame=labels(p.frame),body=labels(p.body);
    assert.ok(frame.includes('الصفحة '+(i+1)+' من '+pages.length));
    assert.equal(frame.includes('رقم العقد'),i===0);
    assert.equal(body.includes('Signer-A'),last);
    assert.equal(body.includes('Signer-B'),last);
    if (body.some(s=>/^(DESC|ROW)/.test(s))) assert.ok(body.includes('سعر الوحدة'));
    for (const op of p.body)
      assert.ok(op.y>=184 && op.y+(op.h||0)<=1176,'Body overlaps header/footer on page '+(i+1));
  }
});

test('The Sales department cell prints only the selected quotation contact',()=>{
  const quote={number:'Q-401',salesperson:'AssignedRep',createdBy:'Preparer'};
  for (const quotationContactName of [undefined,'','SelectedContact']) {
    const body=plan('quote',{...quote,quoteBuilder:{quotationContactName}})[0].body;
    const header=body.find(op=>op.type==='text' && op.v==='قسم المبيعات');
    assert.ok(header);
    const values=labels(body);
    assert.ok(!values.includes(quote.salesperson) && !values.includes(quote.createdBy));
    if (quotationContactName) {
      const below=body.find(op=>op.type==='text' && op.x===header.x && op.y>header.y);
      assert.equal(below?.v,quotationContactName);
    } else assert.ok(!values.includes('SelectedContact'));
  }
});

test('Quotation discounts precede tax, optional services and internal notes never affect the total',()=>{
  const pages=plan('quote',{number:'Q-400',customer:contract.customer,quoteBuilder:{currency:'SYP'},
    deliveryDate:'2027-01-01',expiration:'2027-02-01',notes:'CustomerNotes',
    followupNotes:[{text:'Private'}],lines:[
      {type:'section',description:'Section'},
      {type:'product',product:'A',qty:2,price:1000,discount:25,tax:8,cost:99999},
      {type:'note',description:'IncludedNote'},
      {type:'product',product:'B',qty:1,price:350}
    ],optional:[{product:'Optional',qty:3,price:4000}],
    paymentTerms:Array(65).fill('Installment').join('\n')});
  assert.ok(pages.length>1);
  assert.ok(pages.every(p=>p.key==='quote' && p.footerKey==='quote'));
  const values=text(pages);
  for (const v of ['Section','IncludedNote','CustomerNotes','1,620','1,850','120','1,970','Optional','12,000'])
    assert.ok(values.includes(v),v);
  assert.ok(values.some(s=>s.includes('بالليرة السورية الجديدة')));
  assert.doesNotMatch(values.join(' '),/Private|99,999|13,970/);
  assert.throws(()=>plan('quote',{lines:[{qty:1,price:'oops'}]}),/الكميات|الأسعار/);
});

// Exercise the production controller. Supply only the API, permissions and the
// modal boundary. Use its real sample/record selection with the drawing plan.
function fixture() {
  const document=Object.assign(new EventTarget(),{documentElement:{lang:'ar'}});
  const requests=[],errors=[],dialogs=[];
  const server={_version:0,styles:null,canEdit:true};
  const permissions={sales:true,own:false,customize:false};
  const api={
    user:{id:'actor1',active:true},showError:e=>errors.push(e),
    async request(url,options) {
      assert.equal(url,'/ui/sales-stationery');
      const method=options.method||'GET';
      requests.push({method,body:structuredClone(options.body)});
      if(method==='PUT'){
        if(options.body._version!==server._version)throw Object.assign(Error('conflict'),{status:409});
        server.styles=structuredClone(options.body.styles);
        server._version++;
      } else assert.equal(method,'GET');
      return structuredClone(server);
    }
  };
  const window={
    MoshApi:api,
    MoshAuth37:{can:key=>key==='systemCustomization'&&permissions.customize,
      canModule:(area,action)=>area==='sales'&&action==='view'&&permissions.sales},
    MoshPermissions38:{ownTasksOnly:()=>permissions.own},
    MoshSalesStationeryRender:{...renderer,render:(kind,data,styles,sample)=>plan(kind,data,sample)},
    MoshSalesStationeryUI:{open(opts){
      const dialog={opts,closed:false,close(){this.closed=true;opts.onClose();return true;}};
      dialogs.push(dialog);
      return dialog;
    }}
  };
  load('sales-stationery.js',{window,document});
  return {controller:window.MoshSalesStationery,document,api,requests,errors,server,permissions,dialogs,window};
}

test('Settings round-trip separate profiles, advance the version and surface concurrent edits',async()=>{
  const {controller,server,requests}=fixture();
  const {opts}=await controller.openSettings();
  assert.equal(opts.canEdit,true);
  const sample=await opts.render('contract',opts.styles);
  assert.ok(sample.length>=3);
  assert.ok(sample.every(p=>labels(p.frame).some(s=>s.includes('غير معتمد'))));
  const profiles=opts.styles;
  profiles.last.memo='Final';
  assert.equal(profiles.first.memo,'');
  await opts.save(profiles);
  profiles.middle.memo='Middle';
  await opts.save(profiles);
  assert.deepEqual(requests.map(r=>r.body?._version),[undefined,0,1]);
  const reopened=(await controller.openSettings('quote')).opts;
  assert.equal(reopened.styles.last.memo,'Final');
  assert.equal(reopened.styles.middle.memo,'Middle');
  assert.equal(reopened.styles.quote.memo,'');
  server.styles.last.memo='Other editor';
  server._version++;
  await assert.rejects(reopened.save(reopened.styles),{status:409});
  assert.equal(server.styles.last.memo,'Other editor');
  assert.equal(requests.length,5);
});

test('Previews snapshot unsaved customer data, never save settings and expire on account changes',async()=>{
  const {controller,requests,api,document}=fixture();
  const quote={number:'Q1',notes:'CurrentDraft',customer:'Original'};
  const preview=await controller.previewQuote(quote);
  quote.notes='LaterChange';
  const {opts}=preview;
  assert.equal(opts.canEdit,false);
  const pages=await opts.render('quote',opts.styles);
  assert.ok(text(pages).includes('CurrentDraft'));
  assert.ok(!text(pages).includes('LaterChange'));
  await assert.rejects(opts.save(opts.styles));
  const next=await controller.previewContract(contract);
  assert.equal(preview.closed,true);
  assert.ok(text(await next.opts.render('contract',next.opts.styles)).includes('Signer-B'));
  api.user={id:'actor2',active:true};
  document.dispatchEvent(new Event('mosh:refreshed'));
  assert.equal(next.closed,true);
  await assert.rejects(next.opts.render('contract',next.opts.styles));
  await assert.rejects(next.opts.download([],'contract'),/حسابك/);
  assert.ok(requests.every(r=>r.method==='GET'));
});

test('Server read-only access, own-task scope and revoked permissions block writes',async()=>{
  const {controller,permissions,server,requests,errors,document}=fixture();
  server.canEdit=false;
  const viewer=await controller.openSettings();
  assert.equal(viewer.opts.canEdit,false);
  await assert.rejects(viewer.opts.save(viewer.opts.styles));
  permissions.own=true;
  document.dispatchEvent(new Event('mosh:permissions-applied'));
  assert.equal(viewer.closed,true);
  await controller.openSettings();
  assert.equal(errors.length,1);
  assert.equal(requests.length,1);
  permissions.own=false;
  permissions.sales=false;
  permissions.customize=true;
  server.canEdit=true;
  const editor=await controller.openSettings();
  assert.equal(editor.opts.canEdit,true);
  document.dispatchEvent(new Event('mosh:session-expired'));
  assert.equal(editor.closed,true);
  await assert.rejects(editor.opts.save(editor.opts.styles));
  assert.deepEqual(requests.map(r=>r.method),['GET','GET']);
});

test('A late settings response after sign-out cannot open a dialog',async()=>{
  const {controller,api,document,dialogs,errors}=fixture();
  let finish;
  api.request=()=>new Promise(resolve=>{finish=resolve;});
  const pending=controller.openSettings();
  document.dispatchEvent(new Event('mosh:logout-complete'));
  finish({canEdit:true,styles:null,_version:0});
  await pending;
  assert.equal(dialogs.length,0);
  assert.equal(errors.length,0);
});

test('The registered sales settings menu and live document actions use the same controller',async()=>{
  const root=path.join(__dirname,'..');
  const read=file=>fs.readFileSync(path.join(root,file),'utf8');
  const scripts=JSON.parse(read('api-map.json')).scripts.map(s=>s.split('?')[0]);
  const modules=['js/sales-stationery-render.js','js/sales-stationery-ui.js','js/sales-stationery.js'];
  assert.deepEqual(scripts.filter(s=>modules.includes(s)),modules);
  assert.match(read('index.html'),/href="css\/sales-stationery\.css\?v=/);
  const assets={};
  vm.runInNewContext(read('pages/sales-stationery/art.js'),{window:assets});
  for(const name of ['header','footer','page','simple','short']){
    const image=assets.MoshSalesArtwork[name];
    assert.match(image,/^data:image\/png;base64,iVBOR/);
    assert.ok(Buffer.from(image.split(',')[1],'base64').length>0);
  }
  const source=read('js/19-mosh-v15-runtime.js');
  const finance=read('js/24-mosh-finance22-js.js');
  const core=read('js/02-mosh-core-runtime-14.js');
  const boxes={salesDynamic:{style:{}},salesApp:{classList:{contains:()=>true}},crumb:{},fNotes:{value:'Current draft'}};
  const q={notes:'Initial',customer:'QA'}, saved={notes:'Previous'}, f=fixture();
  const ctx={window:{MoshSalesStationery:f.controller},document:{getElementById:id=>boxes[id],querySelectorAll:()=>[]},
    tabState:()=>{},salesActive:()=>{},salesBuild:()=>{},Q:id=>boxes[id],E:String,
    getQ:()=>q,getSavedQ:()=>saved,findCustomer:()=>({}),workingServiceContract:contract,validateQuoteDiscounts:()=>true};
  const section=(src,start,end)=>{
    const a=src.indexOf(start), b=src.indexOf(end,a+start.length);
    assert.ok(a>=0&&b>a,start);return src.slice(a,b);
  };
  vm.runInNewContext(section(source,'const salesCaption=','const input=')+
    section(source,'function salesOpen(type)','api.sales=')+
    section(core,'function syncQuoteFormToWorking()','async function saveQuoteForm()')+
    section(core,'function previewQuote()','async function sendPreviewWhatsApp()')+
    section(finance,'window.openServiceContractPreview=function()','const configPre23='),ctx);
  ctx.window.salesList('settings15');
  assert.match(boxes.salesDynamic.innerHTML,/هوية المطبوعات.*data-m15="sales" data-value="stationery"/);
  const settings=await ctx.window.salesList('stationery');
  assert.equal(settings.opts.editor,true);
  for(const action of ['previewQuote','saveQuotePdf','openServiceContractPreview','printServiceContractPdf']){
    const {opts}=await (ctx.window[action]||ctx[action])();
    assert.equal(opts.editor,false);
    const quote=action.includes('Quote');
    assert.equal(opts.doc,quote?'quote':'contract');
    const pages=await opts.render(opts.doc,opts.styles);
    assert.ok(text(pages).includes(quote?'Current draft':'Signer-A'));
  }
  assert.equal(saved.notes,'Previous');
  assert.ok(f.requests.every(req=>req.method==='GET'));
});

test('A very long quote keeps A4 resolution and only draws pages on demand',async()=>{
  let draws=0;
  const ctx={measureText:metrics.measureText,scale(){},drawImage(){},fillText(){},save(){},restore(){},translate(){},fillRect(){},strokeRect(){}};
  const window={MoshPages:{loadScript:async src=>{
    assert.match(src,/^pages\/sales-stationery\/art\.js\?v=/);
    vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..',src.split('?')[0]),'utf8'),{window});
  }}};
  const document={createElement:()=>({getContext:()=>{draws++;return ctx;}})};
  class Image{set src(value){this.onload();}}
  load('sales-stationery-render.js',{window,document,Image});
  const r=window.MoshSalesStationeryRender;
  const pages=await r.render('quote',{lines:Array.from({length:1200},()=>({type:'product',product:'Task',qty:1,price:5}))},r.defaults());
  assert.ok(pages.length>50);
  assert.equal(draws,1);
  assert.equal(pages.at(-1).width,1680);
  assert.equal(pages[0].height,2376);
  assert.equal(draws,3);
});


test('Payment instructions apply only to priced quotations',()=>{
  const lines=[{type:'product',service:'A',product:'A',qty:1,price:40}];
  const note='الدفع حصراً بالليرة السورية الجديدة';
  assert.ok(text(plan('quote',{lines})).includes(note));
  assert.ok(!text(plan('contract',{...contract,lines})).includes(note));
  assert.ok(!text(plan('quote',{lines:[{...lines[0],price:0}]})).includes(note));
});

test('Viewing and editing a design do not grant Sales print access',async()=>{
  const {controller}=fixture();
  const {opts}=await controller.previewContract(contract);
  assert.equal(opts.canPrint,false);
  await assert.rejects(opts.print([]),/طباعة/);
  await assert.rejects(opts.download([],'contract'),/طباعة/);
});

test('A draft or unavailable approval state always stays internal, even with full Sales print access',async()=>{
  const {controller,window}=fixture();
  window.MoshAuth37.canModule=()=>true;
  for(const status of ['missing','draft','pending','returned']){
    if(status!=='missing')window.MoshQuoteReview={canRelease:q=>q.salesReview?.state==='approved'};
    const {opts}=await controller.previewQuote({number:'Q1',salesReview:{state:status}});
    assert.equal(opts.internalOnly,true);
    assert.equal(opts.canPrint,false);
    assert.match(opts.notice,/معاينة داخلية/);
    window.MoshQuoteReview={canRelease:()=>true};
    await assert.rejects(opts.print([]),/معاينة داخلية/);
    await assert.rejects(opts.download([],'quote'),/معاينة داخلية/);
  }
});

test('Assigned staff preview without settings access and cannot release an older version on a late change',async()=>{
  const {controller,window,api,permissions,errors}=fixture();
  permissions.own=true;
  api.user.salesCustomerRevision='portfolio';
  api.user.salesCustomerActions=['details'];
  window.MoshQuoteReview={canRelease:q=>q.salesReview?.state==='approved'};
  assert.equal(await controller.openSettings('quote'),undefined);
  assert.equal(errors.length,1);
  const quote={id:'Q',_version:1,salesReview:{state:'approved'}};
  const {opts}=await controller.previewQuote(quote);
  assert.equal(opts.canPrint,true);
  api.user.moduleOverrides={sales:{print:false}};
  await assert.rejects(opts.download([],'quote'),/طباعة/);
  delete api.user.moduleOverrides;
  window.MoshQuoteReview.canRelease=()=>false;
  await assert.rejects(opts.print([]),/معاينة داخلية/);
  await assert.rejects(opts.download([],'quote'),/معاينة داخلية/);
});

test('A denied server check after preparing the PDF never releases a file',async()=>{
  const {controller,window}=fixture();
  window.MoshAuth37.canModule=()=>true;
  const checks=[];
  window.MoshQuoteReview={canRelease:()=>true,authorizeOutput:async q=>{
    checks.push([q.id,q._version]);
    return false;
  }};
  window.jspdf={jsPDF:class{output(){assert.fail('an obsolete quotation must not be downloaded');}}};
  const {opts}=await controller.previewQuote({id:'Q4',_version:3});
  assert.equal(opts.canPrint,true);
  await assert.rejects(opts.download([],'quote'),/معاينة داخلية/);
  assert.deepEqual(checks,[['Q4',3]]);
});
