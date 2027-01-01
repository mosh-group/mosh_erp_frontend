'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=name=>fs.readFileSync(path.join(__dirname,'../js',name),'utf8');
const core=source('02-mosh-core-runtime-14.js'),finance=source('24-mosh-finance22-js.js');
function part(script,start,end){
  const i=script.indexOf(start),j=script.indexOf(end,i);
  assert.ok(i>=0&&j>i,start);
  return script.slice(i,j);
}
const product=(price,qty=1,tax=0)=>({product:'تصميم',type:'product',qty,price,tax,discount:0});
function fixture(q){
  const errors=[],ctx=vm.createContext({
    window:{},document:{documentElement:{lang:'ar'},getElementById:()=>null},A:v=>v,
    alert:v=>errors.push(v),confirm:()=>true,getQ:()=>q,pushQuoteUndo(){},setDirtyState(){},openQuote(){},
    precision:c=>c==='JOD'?3:2
  });
  vm.runInContext([
    part(core,'function money(','const MENU_FIRST_DEPARTMENT_APPS'),
    part(core,'function quoteDiscountControls(','function switchTab('),
    part(core,'function addProductLine(','function addOptional('),
    part(finance,'function quoteInvoiceLines(','function invoiceEditor('),
    source('sales-stationery-render.js')
  ].join('\n'),ctx);
  const text=()=>Array.from(ctx.window.MoshSalesStationeryRender.plan('quote',q,
    {measureText:s=>({width:s.length*8})})).flatMap(p=>Array.from(p.body,op=>op.v).filter(Boolean));
  return {ctx,errors,text};
}

test('one flat discount per service, before VAT, appears as money in the official output',()=>{
  const q={discountMode:'line',lines:[{...product(100,3,5),discountAmount:10,discount:80},
    {type:'note',description:'Note'},product(50)],optional:[product(150)]};
  const {ctx,text}=fixture(q);
  const t=ctx.quoteTotals(q);
  assert.equal(t.gross,350);
  assert.equal(t.discount,10);
  assert.equal(t.subtotal,340);
  assert.equal(t.tax,14.5);
  assert.equal(t.total,354.5);
  assert.equal(ctx.validateQuoteDiscounts(q),true);
  assert.equal(q.lines[0].discount,3.3333);
  const labels=text();
  for(const name of ['إجمالي الحسم','10','354.5','14.5','150'])assert.ok(labels.includes(name),name);
  assert.ok(!labels.includes('حسم %'));
});

test('a total discount is allocated proportionally before each service tax and survives a changed price',()=>{
  const q={discountMode:'total',discountTotal:60,lines:[product(100,1,20),{type:'section'},product(200,1,5)]};
  const {ctx,text}=fixture(q);
  const t=ctx.quoteTotals(q);
  assert.equal(t.rows[0].discount,20);
  assert.equal(t.rows[2].discount,40);
  assert.equal(t.tax,24);
  assert.equal(t.total,264);
  assert.ok(text().includes('حسم العرض'));
  assert.ok(text().includes('264'));
  ctx.updateLine(2,'price','100');
  assert.equal(q.lines[0].discount,30);
  assert.equal(q.lines[2].discount,30);
  assert.equal(ctx.quoteTotals(q).total,157.5);
});

test('cent allocation preserves the exact discount and rounds half up even with fractional quantities',()=>{
  const q={discountMode:'total',discountTotal:0.01,lines:[product(0.01,0.5),product(0.01),product(0.01)]};
  const {ctx}=fixture(q);
  const t=ctx.quoteTotals(q);
  assert.deepEqual(Array.from(t.rows,r=>r.discount),[0,0.01,0]);
  assert.equal(t.total,0.02);
  q.lines=[product(0.01),product(0.01)];
  assert.deepEqual(Array.from(ctx.quoteTotals(q).rows,r=>r.discount),[0.01,0]);
  q.discountTotal=0.02;
  assert.equal(ctx.quoteTotals(q).total,0);
  q.lines=[product(0)];q.discountTotal=0;
  assert.ok(ctx.validateQuoteDiscounts(q));
  assert.equal(q.lines[0].discount,0);
});

test('invalid, excessive and mixed discounts are rejected rather than being silently capped',()=>{
  for(const quote of [
    {discountMode:'line',lines:[{...product(10),discountAmount:10.01}]},
    {discountMode:'total',discountTotal:0.01,lines:[]},
    {discountMode:'total',discountTotal:-1,lines:[product(10)]},
    {discountMode:'line',discountTotal:5,lines:[product(10)]},
    {discountMode:'total',discountTotal:5,lines:[{...product(10),discountAmount:1}]},
    {discountMode:'total',discountTotal:0.001,lines:[product(10)]},
    {discountMode:'line',lines:[product(1,0)]},
    {discountMode:'line',lines:[product(1,1,101)]},
    {discountMode:'line',lines:[product(1,1.12345)]},
    {discountMode:'line',lines:[product(0.123)]},
  ]){
    const {ctx,errors}=fixture(quote);
    assert.equal(ctx.validateQuoteDiscounts(quote),false);
    assert.equal(errors.length,1);
    assert.throws(()=>ctx.quoteInvoiceLines(quote));
  }
});

test('legacy percentages survive viewing, then switch to amounts only after confirmation',()=>{
  const q={lines:[{...product(100,2),discount:12.5}]};
  const {ctx,text}=fixture(q);
  const before=JSON.stringify(q);
  assert.equal(ctx.quoteTotals(q).total,175);
  assert.ok(ctx.validateQuoteDiscounts(q));
  assert.ok(text().includes('حسم %'));
  assert.equal(JSON.stringify(q),before);
  ctx.confirm=()=>false;
  const select={value:'total'};ctx.changeQuoteDiscountMode(select);
  assert.equal(select.value,'legacy');
  assert.equal(JSON.stringify(q),before);
  ctx.confirm=()=>true;
  ctx.changeQuoteDiscountMode({value:'total'});ctx.updateQuoteDiscountTotal(12.5);
  assert.equal(ctx.quoteTotals(q).total,187.5);
  ctx.changeQuoteDiscountMode({value:'line'});
  assert.equal(q.discountTotal,0);
  assert.equal(ctx.quoteTotals(q).total,200);
});

test('invoice rows retain quantity when possible and exact net if a rounded percent loses money',()=>{
  const q={discountMode:'line',lines:[{...product(100000,2),discountAmount:0.01},product(10,3)]};
  const {ctx}=fixture(q);
  const [big,ordinary]=ctx.quoteInvoiceLines(q);
  assert.equal(big.qty,1);
  assert.equal(big.price,'199999.99');
  assert.equal(big.description,'[الكمية 2 × 100000، الحسم 0.01]');
  assert.equal(big.discount,0);
  assert.equal(ordinary.qty,3);
  assert.equal(ordinary.price,10);
  assert.equal(q.lines[0].qty,2);
});
