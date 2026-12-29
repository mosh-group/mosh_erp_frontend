'use strict';
const fs=require('node:fs');
const vm=require('node:vm');
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');

function load(){
  const customer={id:'c1',name:'Customer A',legalName:'Client Company',contact:'Client coordinator',
    phone:'000-test',jobTitle:'Project manager',email:'client@example.invalid',commercialRegister:'Reg-1',
    taxNumber:'Tax-1',address:'Address 1',notes:'Internal',privateDetails:{phone:'Private'}};
  const state={customers:[customer,{id:'c2',name:'Customer B',legalName:'Company B',contact:'Another client'}]};
  const window={}, context={window,state};
  for (const f of ['sales-document','sales-stationery-render']) {
    vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/'+f+'.js'),'utf8'),context);
  }
  const q={number:'QA-1',customer:'Customer A',title:'Client title',createdAt:'2026-12-29T22:30:00Z',
    expiration:'2027-02-14',paymentTerms:'At delivery',notes:'Public note',salesperson:'Seller',
    lines:[{type:'product',qty:4,price:100,discount:25,tax:10,description:'Description',product:'QA service',cost:71}]};
  const c={customer:'Customer A',contractTitle:'Agreement',customerRepresentative:'Follow-up person',
    clientSignatory:'Signer',startDate:'2027-01-01',endDate:'2027-01-31',paymentDueDays:0,scopeText:'Scope'};
  const print=(kind,d)=>window.MoshSalesStationeryRender.plan(kind,d,{measureText:s=>({width:s.length*8})})
    .flatMap(p=>[...p.body,...p.frame]).map(x=>x.v).join(' ');
  return {customer,q,c,model:window.MoshSalesDocument,print};
}

test('Saved wording, hidden terms and dates are independent per customer and do not change charges',()=>{
  const {q,model,print}=load();
  const other=structuredClone(q);
  const o=model.options('quote',q);
  o.expires='2027-01-10';o.visible.expires=true;
  o.start='2027-01-15';o.visible.start=true;
  o.terms[0].enabled=false;
  o.terms[1].enabled=true;o.terms[1].body='Two reviews';
  o.terms.push({enabled:true,key:'custom',title:'License',body:'Approved terms'});
  o.stages.push({enabled:true,date:'2027-01-20',title:'First delivery',body:'Images'});
  o.visible.phone=true;
  model.validate('quote',q,o);
  q.salesPrint=JSON.parse(JSON.stringify(model.snapshot('quote',q,o)));
  const result=print('quote',q);
  for(const label of ['Two reviews','Approved terms','000-test','10/01/2027','14/02/2027','20/01/2027','330'])
    assert.ok(result.includes(label),label);
  assert.doesNotMatch(result,/At delivery|Internal|Private/);
  assert.match(print('quote',other),/At delivery/);
  assert.doesNotMatch(print('quote',other),/Two reviews|000-test/);
  assert.deepEqual(q.lines,other.lines);
  assert.doesNotMatch(JSON.stringify(q.salesPrint),/Internal|privateDetails|"Description"|cost/);
});

test('Customer privacy overrides a historical public snapshot. Switching clients clears their identity',()=>{
  const {model,c,customer,print}=load();
  const o=model.options('contract',c);
  assert.equal(o.contact,'Follow-up person');
  o.visible.phone=true;c.salesPrint=model.snapshot('contract',c,o);
  const output=print('contract',c);
  assert.match(output,/Follow-up person/); assert.match(output,/Signer/);
  customer.customerPrivate=true;
  assert.doesNotMatch(print('contract',c),/Follow-up person|000-test|Reg-1|Tax-1|Address 1|Client Company/);
  model.switchCustomer(c,'Customer B');c.customer='Customer B';
  assert.equal(c.customerId,'c2');assert.equal(c.clientSignatory,'');
  assert.equal(model.options('contract',c).client,'Company B');
  assert.doesNotMatch(JSON.stringify(c.salesPrint),/Client Company/);
});

test('Base form edits stay live after saving other options and template dates survive initial client selection',()=>{
  const {q,model}=load();
  q.salesPrint={version:1,expires:'2027-01-12',visible:{expires:true}};
  q.customer='';model.switchCustomer(q,'Customer A');q.customer='Customer A';
  assert.equal(model.resolve('quote',q).expires,'2027-01-12');
  const o=model.options('quote',q);o.terms[0].body='Override';
  q.salesPrint=model.snapshot('quote',q,o);
  q.notes='Changed note';q.paymentTerms='New wording';model.formChanged(q,'paymentTerms');
  const visible=model.resolve('quote',q).terms.map(t=>t.body).join(' ');
  assert.match(visible,/Changed note/);assert.match(visible,/New wording/);
  assert.doesNotMatch(visible,/Override/);
});

test('Date validation uses the issue day in Damascus and ignores disabled stages',()=>{
  const {q,c,model}=load();
  assert.equal(model.resolve('quote',q).issued,'2026-12-30');
  q.deliveryDate='2027-01-07';
  const o=model.options('quote',q);o.expires='2027-01-04';o.visible.expires=true;
  assert.throws(()=>model.validate('quote',q,o),/الصلاحية|صلاحية/);
  const opts=model.options('contract',c);
  opts.stages=[{date:'2027-01-19',enabled:true,title:'First'},{date:'2027-01-18',enabled:true,title:'Second'}];
  assert.throws(()=>model.validate('contract',c,opts),/ترتيب/);
  opts.stages[1].enabled=false;model.validate('contract',c,opts);
  opts.terms[1].enabled=true;assert.throws(()=>model.validate('contract',c,opts),/بند/);
});

test('Payment preset follows the actual total including tax, excludes extras, and divides odd cents exactly',()=>{
  const {q,c,model}=load();
  q.optional=[{product:'Optional',qty:1,price:600}];
  const o=model.options('quote',q);
  o.terms[0].preset='approve';
  q.salesPrint=model.snapshot('quote',q,o);
  const payment=()=>model.options('quote',q).terms[0].body;
  assert.match(payment(),/165.*اعتماد العرض.*165/);
  q.lines[0]={type:'product',qty:1,price:100.01};
  assert.match(payment(),/50\.01.*50 /);
  const opts=model.options('quote',q);
  delete opts.terms[0].preset;opts.terms[0].body='Custom payment';
  q.salesPrint=model.snapshot('quote',q,opts);
  q.lines[0].price=2;assert.equal(payment(),'Custom payment');
  c.currency='SYP';c.taxRate=10;c.lines=[{qty:4,price:100}];
  c.salesPrint={version:1,terms:[{key:'payment',preset:'half',enabled:true}]};
  assert.match(model.options('contract',c).terms[0].body,/220 ليرة سورية جديدة/);
});
