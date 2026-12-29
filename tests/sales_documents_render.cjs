// Exercise the A4 plans at the same normalized document boundary as the editor.
// Run with node --test tests/sales_documents_render.cjs.
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'..','js','sales-stationery-render.js'),'utf8');
const metrics={measureText:v=>({width:Array.from(v).length*8})};
const labels=ops=>Array.from(ops.filter(op=>op.type==='text'),op=>op.v);
const all=pages=>Array.from(pages,p=>labels([...p.frame,...p.body])).flat();
const record={
  number:'Q-2026-042',contractNumber:'C-2027-018',currency:'SYP',contractTitle:'عقد إنتاج محتوى إعلاني',
  customerInfo:{phone:'private-phone',email:'private-email',city:'private-city'},notes:'private-note',
  paymentTerms:'hidden-payment',customer:'ShortName',scopeText:'hidden-scope',
  lines:[['Plan',1,6000],['Photography',12,1000],['Design',8,1500],['Video',4,6000]]
    .map(([service,qty,price])=>({service,product:service,qty,price,description:'service-description'}))
};
function plan(kind,options={},d=record,sample=false){
  const window={MoshSalesDocument:{resolve(type,original){
    assert.equal(type,kind);assert.equal(original,d);
    return {project:'Winter',client:'LegalName',showDescription:true,issued:'2026-12-29',
      stages:[],terms:[],...options};
  }}};
  vm.runInNewContext(source,{window});
  const pages=window.MoshSalesStationeryRender.plan(kind,d,metrics,sample);
  for(const p of pages)for(const op of p.body){
    assert.ok(op.y>=184&&op.y+(op.h||0)<=1176,JSON.stringify(op));
  }
  return pages;
}

test('Quote keeps issue, validity and delivery distinct and prints only visible customer fields and terms',()=>{
  const pages=plan('quote',{expires:'2027-01-04',start:'2027-01-05',end:'2027-02-04',
    intro:'Introduction',contact:'Marketing',job:'Director',email:'work@example.test',
    terms:['Payment','Round','Media','Approval'].map(title=>({title,body:title+'Text'}))});
  assert.equal(pages.length,1);
  const frame=labels(pages[0].frame),body=labels(pages[0].body);
  for(const value of ['Winter','عرض سعر','29/12/2026','العرض صالح حتى','04/01/2027'])assert.ok(frame.includes(value),value);
  for(const value of ['LegalName','Introduction','05/01/2027','04/02/2027','work@example.test',
    'PaymentText','RoundText','MediaText','ApprovalText','54,000','ليرة سورية جديدة'])assert.ok(body.includes(value),value);
  assert.doesNotMatch(all(pages).join(' '),/private|hidden|ShortName/);
  const hidden=all(plan('quote',{showDescription:false}));
  assert.doesNotMatch(hidden.join(' '),/service-description|صالح حتى|private|hidden|example.test|Director/);
  assert.ok(hidden.includes('54,000'));
});

test('Contract shows the approved reference, milestones, follow-up names and signatures once',()=>{
  const pages=plan('contract',{start:'2027-01-05',end:'2027-02-04',quoteRef:record.number,
    intro:'Introduction',address:'Address',reg:'CR123',tax:'TX987',showContacts:true,studioContact:'Staff',contact:'Client',
    stages:['Plan','Draft','Final'].map((title,i)=>({title,date:'2027-01-1'+i,body:title+'Delivery'})),
    terms:['Payment','Round','Media'].map(title=>({title,body:title+'Text'}))},
    {...record,moshSignatory:'FirstSigner',clientSignatory:'SecondSigner'});
  assert.deepEqual(Array.from(pages,p=>p.key),['first','last']);
  const values=all(pages);
  for(const s of ['CR123','TX987','Address','Q-2026-042','10/01/2027','PlanDelivery','FinalDelivery',
    'Staff','Client','PaymentText','RoundText','MediaText','54,000','توقيع الطرفين']){
    assert.equal(values.filter(t=>t===s).length,1,s);
  }
  assert.doesNotMatch(values.join(' '),/hidden|private|الدفع حصراً/);
  const last=labels(pages.at(-1).body);
  for(const s of ['FirstSigner','SecondSigner'])assert.ok(last.includes(s));
});

test('Page breaks preserve long milestones, clauses, financial totals and headings',()=>{
  const marks=prefix=>Array.from({length:115},(_,i)=>prefix+i);
  for(const kind of ['quote','contract']){
    const rows=marks('Service'),stages=marks('Milestone'),terms=marks('Clause');
    const pages=plan(kind,{stages:[{title:'Stage',body:stages.join('\n')}],
      terms:[{title:'Condition',body:terms.join('\n')}]},
      {...record,lines:[{service:'Main',product:'Main',qty:5,price:40,description:rows.join('\n')}]});
    const values=all(pages);
    for(const group of [rows,terms,...(kind==='contract'?[stages]:[])]){
      const wanted=new Set(group);
      assert.deepEqual(values.filter(s=>wanted.has(s)),group);
    }
    assert.equal(values.filter(t=>t==='200').length,2);
    for(const p of pages){
      const body=labels(p.body);
      if(body.some(s=>/^Service/.test(s)))assert.ok(body.includes('سعر الوحدة'));
      if(body.some(s=>/^Milestone/.test(s)))assert.ok(body.includes('مواعيد التسليم'));
      if(body.includes('إجمالي العرض')||body.includes('قيمة العقد'))assert.ok(body.includes('Service114'));
    }
  }
});

test('A contact is independent of the legal signatory and hidden representatives never fill the signature block',()=>{
  const data={...record,moshRepresentative:'HiddenStaff',customerRepresentative:'HiddenContact',
    customerRepresentativeTitle:'HiddenTitle',clientSignatoryTitle:'NoSignerTitle',autoRenew:true,renewalPeriod:'HiddenRenewal'};
  const opts={contact:'ContactPerson',job:'Marketing',showContacts:true};
  const values=all(plan('contract',opts,data));
  assert.doesNotMatch(values.join(' '),/Hidden|NoSignerTitle/);
  assert.equal(values.filter(s=>s==='ContactPerson').length,1);
  assert.ok(values.includes('Marketing'));
  const signed=all(plan('contract',opts,{...data,clientSignatory:'Signer',clientSignatoryTitle:'Director'}));
  assert.ok(signed.includes('Signer')&&signed.includes('Director'));
  assert.doesNotMatch(signed.join(' '),/Hidden/);
});

test('The design editor illustrates all three contract roles without padding a live contract',()=>{
  const data={terms:[{title:'Payment',body:'Pay'},{title:'Revision',body:'One round'}]};
  const pages=plan('contract',data,record,true);
  assert.deepEqual(Array.from(pages,p=>p.key),['first','middle','last']);
  assert.ok(pages.every(p=>labels(p.frame).some(s=>s.includes('غير معتمد'))));
  assert.ok(plan('contract',data).length<pages.length);
  assert.equal(plan('quote',data,record,true).length,1);
});
