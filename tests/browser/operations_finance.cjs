// Native dialogs against the real shell, with an offline, non-financial fixture.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {setup,origin}=require('./manager_distribution.cjs');

async function exercise(browser){
  const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1440,height:950}});
  page.setDefaultTimeout(9000);
  const accounts=['low','high','alternate'].map(id=>({id,name:id,department:'الإدارة'}));
  const levels=[
    {limit:'2000000',inclusive:false,accounts:[accounts[0]]},
    {limit:null,inclusive:true,accounts:accounts.slice(1)}
  ];
  const policy={_version:1,currency:'SYP',levels};
  const row={id:'abc',title:'كاميرا',requestNo:'REQ-123',details:'للمعرض',stage:'قيد التنفيذ',version:2,
    canSubmit:true,record:{status:'',quotes:[]},policy};
  const posted=[],errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await setup(page);
  await page.route('**/api/operations/finance/**',route=>{
    const request=route.request(),ok=data=>route.fulfill({json:{success:true,data}});
    const path=new URL(request.url()).pathname.split('/').pop();
    if(request.method()==='POST'){
      posted.push(path==='submit'?request.postData():request.postDataJSON());
      return ok({});
    }
    if(path==='settings')return ok({levels:[],accounts,_version:0});
    if(path==='inbox')return ok({pending:[row],accounting:[],canAccount:false});
    return ok(row);
  });
  try{
    await page.goto(origin);
    await page.waitForFunction(()=>window.MoshOps18&&!document.getElementById('moshEntry36'));
    if(!await page.evaluate(()=>!!window.OperationsFinance)){
      await page.addScriptTag({url:origin+'/js/operations-finance.js'});
      await page.addStyleTag({url:origin+'/css/operations-finance.css'});
    }
    const dialog=page.locator('#operations-finance');
    const click=key=>dialog.locator('[data-of="'+key+'"]').first().click();
    const input=key=>dialog.locator('[name="'+key+'"]');
    const checkWidth=async()=>assert.ok(await dialog.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    await page.evaluate(()=>OperationsFinance.settings());
    await click('add-level');
    await input('currency').selectOption('SYP');
    await input('limit').first().fill('2000000');
    await input('account').nth(0).selectOption('low');
    await input('account').nth(1).selectOption('high');
    await dialog.locator('[data-of=add-account]').last().click();
    await input('account').nth(2).selectOption('alternate');
    await dialog.locator('[type=submit]').click();
    await dialog.waitFor({state:'detached'});
    assert.deepEqual(posted[0].levels[1].accounts,['high','alternate']);
    await page.evaluate(()=>OperationsFinance.open('abc'));
    await click('add-offer');
    await input('supplier').first().fill('A');
    await input('supplier').last().fill('B');
    await input('amount').first().fill('٢٠٠٠٠٠٠');
    await input('amount').last().fill('7000000');
    assert.equal(await input('approverId').locator('option[value=low]').count(),0);
    await input('amount').first().fill('١٥٠٠٠٠٠');
    assert.equal(await input('approverId').inputValue(),'low');
    await input('recommendation').last().check();
    await input('reason').fill('الجودة');
    await page.setViewportSize({width:365,height:750});
    await checkWidth();
    await dialog.locator('[type=submit]').click();
    await dialog.waitFor({state:'detached'});
    assert.match(posted[1],/name="approverId"\s+low/);
    assert.match(posted[1],/name="quotes\[0\]\[amount\]"\s+1500000/);
    assert.match(posted[1],/name="recommendation"\s+1/);
    row.canSubmit=false;row.canDecide=true;
    row.record={status:'pending',tier:0,currency:'SYP',reason:'<b>test</b>',recommendation:1,
      quotes:[{supplier:'A',amount:'1500000'},{supplier:'B',amount:'7000000'}]};
    await page.evaluate(()=>OperationsFinance.inbox());
    await click('request');
    await input('chosen').first().waitFor();
    await checkWidth();
    assert.ok((await dialog.innerText()).includes('<b>test</b>'));
    assert.equal(await dialog.locator('[name=chosen]:checked').count(),0);
    await click('approve');
    assert.equal(posted.length,2);
    await input('chosen').first().check();
    assert.equal(await input('approverId').count(),0);
    await input('chosen').last().check();
    await input('approverId').selectOption('high');
    await click('approve');
    await dialog.locator('[data-of=request]').waitFor();
    assert.equal(posted[2].chosen,1);
    assert.equal(posted[2].approverId,'high');
    await page.evaluate(()=>document.dispatchEvent(new CustomEvent('mosh:session-expired')));
    assert.equal(await dialog.count(),0);
    assert.deepEqual(errors,[]);
  } finally {await page.close()}
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {await exercise(browser);console.log('PASS: financial policy, least offer, recommendation, escalation, responsive dialog and session cleanup.')}
  finally {await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
