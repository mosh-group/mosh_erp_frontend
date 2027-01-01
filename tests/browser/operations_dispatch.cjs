// Exercise real forms and transport in the offline app on a narrow phone.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup, origin} = require('./manager_distribution.cjs');

(async()=>{
  const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try{
    const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1440,height:950}});
    page.setDefaultTimeout(9000);
    const errors=[], writes=[];
    page.on('pageerror',error=>errors.push(error.message));
    const car='موش 123';
    const workers=[
      {id:'D',name:'يوسف',specialty:'driver',inside:true,busy:false},
      {id:'B',name:'خلدون',specialty:'driver',inside:true,busy:true,startedAt:new Date().toISOString()},
      {id:'M',name:'هادي',specialty:'maintenance',inside:false,busy:false}
    ];
    const job={id:'request1',requestNo:'REQ-101',creatorName:'تقى',assignedByName:'علي',workerName:'يوسف',
      specialty:'driver',title:'توصيل المصور',destination:'كتاكيت',details:'مع المعدات',time:'11:00',startedAt:null};
    const d={inside:true,specialty:'driver',version:2,job,vehicles:[{name:car,reading:1234}]};
    await setup(page,boot=>{boot.operationsRequests={enabled:true,worker:true};});
    await page.route('**/api/operations/requests**',route=>route.fulfill({
      json:{success:true,data:{userId:'fixture-manager',items:[],approvals:[],worker:true}}
    }));
    await page.route('**/api/operations/dispatch**',route=>{
      const req=route.request(), url=new URL(req.url());
      const ok=data=>route.fulfill({json:{success:true,data}});
      if(req.method()==='POST'){
        const body=req.postDataJSON();
        writes.push(body);
        if(body.action==='start'){d.job={...job,vehicle:car,startReading:1234,startedAt:new Date().toISOString()};d.version++;}
        if(body.action==='finish'){d.job=null;d.version++;}
        if(body.action==='presence'){d.inside=body.inside;d.version++;}
        return ok({saved:true});
      }
      if(url.pathname.endsWith('history'))return ok({entries:[]});
      if(url.searchParams.get('mode')==='settings')return ok({version:1,workers,vehicles:d.vehicles});
      if(url.searchParams.get('mode')==='assignment')return ok({version:2,id:job.id,workers,title:job.title,destination:job.destination});
      return ok(d);
    });
    await page.goto(origin);
    await page.waitForFunction(()=>window.OperationsDispatch && window.MoshApi?.user && !document.getElementById('moshEntry36'));
    await page.setViewportSize({width:360,height:780});
    const panel=page.locator('.od-dialog[open]').last();
    const submit=()=>panel.locator('button[type=submit]').click();
    const checkWidth=async()=>{
      const overflow=await panel.evaluate(el=>el.scrollWidth-el.clientWidth);
      assert(overflow<2,'dialog overflow '+overflow);
    };
    await page.evaluate(()=>OperationsDispatch.settings());
    await checkWidth();
    await panel.locator('[data-od=car-log]').click();
    await panel.locator('[data-od=close]').click();
    await panel.locator('[name=vehicles]').fill(car+'\n'+'سيارة ثانية');
    await submit();
    await panel.locator('[name=vehicles]').waitFor();
    assert.deepEqual(writes.at(-1).vehicles,[car,'سيارة ثانية']);
    assert.equal(writes.at(-1).workers.length,3);
    await panel.locator('[data-od=close]').click();
    await page.evaluate(()=>OperationsDispatch.open('request1'));
    await checkWidth();
    assert.equal(await panel.locator('[name=workerId]').count(),2);
    assert(await panel.locator('[value=B]').isDisabled());
    await panel.locator('[name=specialty]').selectOption('maintenance');
    assert(await panel.locator('button[type=submit]').isDisabled());
    await panel.locator('[name=specialty]').selectOption('driver');
    await panel.locator('[name=workerId][value=D]').check();
    await submit();
    await panel.waitFor({state:'detached'});
    assert.equal(writes.at(-1).destination,'كتاكيت');
    await page.locator('#opsWorkerDesk [data-od=desk]').click();
    await checkWidth();
    await panel.locator('[name=vehicle]').selectOption(car);
    await panel.locator('[name=reading]').fill('1234');
    await submit();
    await panel.locator('[name=flags][value=extra]').check();
    await panel.locator('[name=flags][value=fuel]').check();
    await panel.locator('[name=reading]').fill('1240');
    await panel.locator('[name=extraBy]').fill('المدير');
    await panel.locator('[name=extraRoute]').fill('المطار');
    await checkWidth();
    await submit();
    await panel.locator('[data-od-form=presence]').waitFor();
    assert.deepEqual(writes.at(-1).flags,['fuel','extra']);
    assert.equal(writes.at(-1).extraBy,'المدير');
    await submit();
    await panel.locator('[data-in=false]').waitFor();
    assert.deepEqual(writes.map(w=>w.action),['config','assign','start','finish','presence']);
    assert(writes.every(w=>w.requestId));
    await page.evaluate(()=>document.dispatchEvent(new CustomEvent('mosh:session-expired')));
    await page.locator('.od-dialog[open], #opsWorkerDesk .od-panel').waitFor({state:'detached'});
    assert.deepEqual(errors,[]);
    console.log('Dispatch settings, assignment, departure, return notes and shift close passed.');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
