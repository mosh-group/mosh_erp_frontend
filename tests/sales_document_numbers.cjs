const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const source=name=>fs.readFileSync(path.join(__dirname,'../js',name),'utf8');
const core=source('02-mosh-core-runtime-14.js');
const extract=(start,end)=>{
  const i=core.indexOf(start),j=core.indexOf(end,i);
  assert.ok(i>=0&&j>i,start);
  return core.slice(i,j);
};
const copy=value=>JSON.parse(JSON.stringify(value));
function fixture(){
  const customers=[{id:'one',name:'First',contact:'A'},{id:'two',name:'Second',contact:'B'}];
  const fields={salesDynamic:{firstElementChild:{}}},requests=[],messages=[],writes=[],opened=[];
  const sourceQuote={id:'Q1',number:'S00002',customer:'First',customerId:'one',_version:3,status:'order'};
  const api={
    user:{id:'rep'},
    async request(url,options){
      requests.push(copy({url,...options}));
      return this.reserve(options.body.kind);
    },
    reserve:kind=>({number:kind==='contract'?'MSC/00068':'S00094'}),
    showError:error=>messages.push(error.message)
  };
  const ctx=vm.createContext({
    MoshApi:api,state:{customers,quotations:[sourceQuote],serviceContracts:[]},customersCatalog:customers,
    document:{addEventListener(){},querySelector:()=>null,getElementById:id=>fields[id]},
    crypto:{randomUUID:()=>String(requests.length)},addEventListener(){},alert:text=>messages.push(text),
    currentQuoteId:'Q1',workingQuote:{...sourceQuote,title:'do not lose'},unsavedNewQuoteId:null,
    defaultQuoteTemplate:()=>null,activityTimestamp:()=>'',currentUserDisplayName:()=>'Tester',setDirtyState(){},
    pushAppUndo(){},pushQuoteUndo(){},renderServiceContractForm(){},renderQuotationList(){},esc:String,
    openQuote:id=>{ctx.currentQuoteId=id;opened.push(id);},openServiceContract:id=>opened.push(id),
    save:async()=>{writes.push(copy(ctx.state));await api.commit?.()}
  });
  ctx.window=ctx;
  vm.runInContext([
    source('action-guard.js'),source('r36-customer-names.js'),
    extract('function findCustomer(name)','function customerInfoMarkup('),
    extract('function customerOptions(','function taskCustomerChoices('),
    extract('let workingServiceContract=null','function contractStatusLabel('),
    extract('function newServiceContract()', 'function openServiceContract('),
    extract('function handleServiceContractCustomer(', 'function addContractLine('),
    extract('function validateServiceContract(', 'function contractDocumentClause('),
    extract('function newQuote()', 'function openQuote('),
    extract('function getQ()', 'function openEmail('),
    extract('function duplicateQuote()', 'const departmentTaskFilters={}')
  ].join('\n'),ctx);
  return {ctx,api,fields,requests,messages,writes,opened,contract:()=>vm.runInContext('workingServiceContract',ctx)};
}

for(const action of ['newQuote','duplicateQuote','newServiceContract']){
  test(action+' reserves once for concurrent clicks without sending a customer',async()=>{
    const f=fixture();
    let release;
    f.api.reserve=()=>new Promise(resolve=>{release=resolve});
    const first=f.ctx[action]();
    const second=f.ctx[action]();
    const kind=action==='newServiceContract'?'contract':'quotation';
    assert.deepEqual(f.requests,[{url:'/sales/document-number',method:'POST',body:{kind}}]);
    assert.equal(f.writes.length,0);
    assert.equal(f.ctx.workingQuote.title,'do not lose');
    const number=kind==='contract'?'MSC/01092':'S01657';
    release({number});
    await Promise.all([first,second]);
    if(action==='newQuote'){
      assert.equal(f.ctx.workingQuote.number,number);
      assert.equal(f.ctx.state.quotations.length,1);
    }else if(action==='newServiceContract'){
      assert.equal(f.contract().contractNumber,number);
      assert.equal(f.contract().id,number);
      assert.equal(f.ctx.state.serviceContracts.length,0);
    }else{
      assert.equal(f.writes.length,1);
      assert.equal(f.writes[0].quotations[1].number,number);
      assert.equal(f.writes[0].quotations[1]._version,undefined);
      assert.equal(f.ctx.state.quotations[0].number,'S00002');
    }
  });
  test(action+' leaves the original screen and records intact after a reservation failure or a late response',async()=>{
    for(const mode of ['unavailable','malformed','logout','navigation']){
      const f=fixture();
      f.api.reserve=kind=>{
        if(mode==='unavailable')throw new Error('Offline');
        if(mode==='malformed')return {number:'<invalid>'};
        if(mode==='logout')f.api.user=null;
        if(mode==='navigation')f.fields.salesDynamic.firstElementChild={};
        return {number:kind==='contract'?'MSC/00100':'S00100'};
      };
      await f.ctx[action]();
      assert.equal(f.messages.length,['logout','navigation'].includes(mode)?0:1);
      assert.equal(f.ctx.workingQuote.title,'do not lose');
      assert.equal(f.contract(),null);
      assert.equal(f.ctx.state.quotations.length,1);
      assert.deepEqual(f.writes,[]);
      assert.deepEqual(f.opened,[]);
    }
  });
}

test('contract save confirms only after success and retries the same number and customer after rejection',async()=>{
  const f=fixture();
  await f.ctx.newServiceContract();
  f.ctx.handleServiceContractCustomer('First','one');
  f.ctx.handleServiceContractCustomer('Second','two');
  assert.equal(f.contract().customerId,'two');
  assert.equal(f.contract().customerRepresentative,'B');
  let reject;
  f.api.commit=()=>new Promise((_,fail)=>{reject=fail});
  const pending=f.ctx.saveServiceContract();
  f.ctx.saveServiceContract();
  assert.equal(f.writes.length,1);
  assert.deepEqual(f.messages,[]);
  reject(new Error('Rejected'));
  await pending;
  assert.deepEqual(f.messages,[]);
  assert.equal(f.ctx.state.serviceContracts.length,0);
  assert.equal(f.contract().customerId,'two');
  f.api.commit=null;
  await f.ctx.saveServiceContract();
  assert.deepEqual(f.opened,['MSC/00068']);
  assert.equal(f.messages.length,1);
  assert.equal(f.requests.length,1);
  assert.equal(f.writes[1].serviceContracts[0].customerId,'two');
});

test('changing a quote customer replaces the old link and a failed save keeps the draft for retry',async()=>{
  const f=fixture();
  await f.ctx.newQuote();
  f.ctx.handleCustomerChange('First','one');
  f.ctx.handleCustomerChange('Second','two');
  assert.equal(f.ctx.workingQuote.customerId,'two');
  f.fields.fCustomer={value:'First',selectedOptions:[{dataset:{customerId:'one'}}]};
  f.api.commit=async()=>{throw new Error('Rejected')};
  await f.ctx.saveQuoteForm();
  assert.equal(f.ctx.state.quotations.length,1);
  assert.equal(f.ctx.workingQuote.number,'S00094');
  assert.equal(f.ctx.workingQuote.customerId,'one');
  f.api.commit=null;
  await f.ctx.saveQuoteForm();
  assert.equal(f.requests.length,1);
  assert.equal(f.ctx.state.quotations[1].customerId,'one');
  assert.equal(f.ctx.state.quotations[1].chatter.length,1);
});

test('a failed duplicate cannot replace the original or create a local record',async()=>{
  const f=fixture();
  f.api.commit=async()=>{throw new Error('Rejected')};
  await f.ctx.duplicateQuote();
  assert.equal(f.ctx.state.quotations.length,1);
  assert.equal(f.ctx.workingQuote.title,'do not lose');
  assert.deepEqual(f.opened,[]);
});

test('no account, missing selection and repeated saves cannot create unintended records',async()=>{
  const f=fixture();
  f.api.user=null;
  await f.ctx.newQuote();
  await f.ctx.newServiceContract();
  assert.equal(f.messages.length,2);
  assert.deepEqual(f.requests,[]);
  f.api.user={id:'rep'};
  await f.ctx.newQuote();
  await f.ctx.saveQuoteForm();
  assert.equal(f.writes.length,0);
  f.ctx.handleCustomerChange('Second','two');
  await Promise.all([f.ctx.saveQuoteForm(),f.ctx.saveQuoteForm()]);
  assert.equal(f.writes.length,1);
  assert.equal(f.requests.length,1);
});
