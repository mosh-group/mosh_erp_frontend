// Manager board against a disposable request queue. No API traffic leaves the browser.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {setup,origin}=require('./manager_distribution.cjs');

(async()=>{
  const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try{
    const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1280,height:980}});
    page.setDefaultTimeout(6500);
    const errors=[],writes=[];
    page.on('pageerror',error=>errors.push(error.message));
    const manager='fixture-manager',today='2027-01-02',vehicle={name:'كيا ريو · 45821',version:4,reading:1220,disabled:false};
    const workers=[{id:'d',name:'وليد عباس',inside:true},{id:'b',name:'محمد',inside:true,busy:true},
      {id:'s',name:'خالد',inside:false}];
    const base={type:'logistics',status:'active',creatorName:'تقى',department:'التسويق',creatorId:'T',
      ownerName:'مدير القسم',ownerId:manager,updatedToday:true,canAct:true,_version:3};
    const back={...base,id:'trip',requestNo:'REQ-00042',title:'توصيل المصوّر إلى كتاكيت',taskNo:'TASK/00374',
      workerId:'d',workerName:'وليد عباس',stage:'بانتظار تأكيد التنفيذ',pendingConfirmation:true,due:'2027-01-01',
      dispatch:{specialty:'driver',vehicle:vehicle.name,destination:'كتاكيت',endedAt:new Date().toISOString(),
        seconds:1920,flags:['fuel','maintenance'],notes:'فحص المحرّك قبل المشوار القادم'}};
    const incoming={...base,id:'new',requestNo:'REQ-00043',title:'تجهيز قاعة التدريب',details:'مطلوب ترتيب الكراسي قبل الاجتماع.',
      ownerId:'',ownerName:'',stage:'طلب جديد',status:'new',canAct:false,canTake:true,neededDate:'2027-01-03'};
    const paused={...base,id:'repair',requestNo:'REQ-00039',title:'صيانة مكيّف غرفة الاجتماعات',
      creatorName:'أحمد',department:'المبيعات',workerId:'b',workerName:'محمد',due:today,stage:'معلّق',
      dispatch:{specialty:'maintenance',startedAt:new Date(Date.now()-600000).toISOString(),
        pausedAt:new Date(Date.now()-120000).toISOString(),pauseReason:'بانتظار قطعة من المشتريات'}};
    const data={userId:manager,today,manager:{logistics:true},member:{logistics:true},owners:{logistics:[]},
      approvals:[],items:[incoming,back,paused],logisticsOverview:{workers,vehicles:[vehicle]}};
    await setup(page,boot=>{boot.operationsRequests={enabled:true};});
    await page.route('**/api/operations/**',async route=>{
      const req=route.request(),url=new URL(req.url()),ok=data=>route.fulfill({json:{success:true,data}});
      if(req.method()==='GET'){
        if(url.pathname.endsWith('/dispatch')){
          const id=url.searchParams.get('id');
          return ok({workers,vehicles:[vehicle],version:id?3:0,...(id?incoming:{id:''})});
        }
        return ok(data);
      }
      const body=req.postDataJSON();
      writes.push(body);
      if(body.action==='vehicle'){
        vehicle.disabled=body.disabled;
        vehicle.reason=body.reason;
        vehicle.version++;
        return ok({saved:true});
      }
      assert.equal(body.version,back._version++);
      if(body.action==='followup')back.followups={[body.flag]:{id:'fuel',requestNo:'REQ-00045',type:body.target}};
      if(body.action==='done')Object.assign(back,{pendingConfirmation:false,canAct:false,status:'done',stage:'تم التنفيذ'});
      return ok({id:back.id});
    });
    await page.goto(origin);
    await page.waitForFunction(()=>window.OperationsDispatch&&window.OperationsRequests&&!document.getElementById('moshEntry36'));
    await page.evaluate(async()=>{
      const slot=document.createElement('div');
      slot.id='board-test';
      slot.style='position:fixed;inset:0;background:#090a0b;z-index:2147483000;overflow:auto;padding:10px';
      document.body.append(slot);
      await OperationsRequests.board('logistics',slot);
    });
    const board=page.locator('#board-test');
    const trip=board.locator('[data-or-row=trip]');
    const modal=page.locator('dialog.od-dialog[open]').last();
    const btn=(el,action)=>el.locator('[data-or="'+action+'"]');
    assert.equal(await board.locator('.or-column').count(),2);
    await trip.locator('[data-or=confirm]').waitFor();
    assert.equal(await trip.getAttribute('data-rank'),'3');
    assert.equal(await btn(trip,'done').count(),0);
    assert.equal(await btn(trip,'assign').count(),0);
    assert.equal(await board.locator('[data-or-row=repair]').getAttribute('data-rank'),'1');
    assert.match(await board.locator('[data-or-row=repair]').innerText(),/بانتظار قطعة من المشتريات/);
    assert.ok(await board.locator('[data-or-timer]').count());
    await btn(board,'direct').click();
    await modal.locator('textarea[name=details]').waitFor();
    assert.equal(await modal.locator('textarea[name=details]').inputValue(),'');
    await modal.locator('[data-od=close]').first().click();
    await btn(board.locator('[data-or-row=new]'),'assign').click();
    assert.equal(await modal.locator('textarea[name=details]').inputValue(),incoming.details);
    await modal.locator('[data-od=close]').first().click();
    await trip.locator('.or-flag').first().locator('summary').click();
    await trip.locator('[data-target=purchase][data-or-id=fuel]').click();
    await trip.locator('[data-or-id=fuel][data-or=detail]').waitFor();
    assert.equal(writes.at(-1).target,'purchase');
    assert.equal(writes.at(-1).flag,'fuel');
    assert.equal(await trip.locator('[data-or=followup][data-or-id=fuel]').count(),0);
    await btn(trip,'vehicle').click();
    await modal.locator('[name=reason]').fill('فحص المحرّك');
    await modal.locator('button[type=submit]').click();
    await btn(trip,'vehicle').waitFor({state:'detached'});
    assert.equal(writes.at(-1).id,'trip');
    assert.equal(writes.at(-1).disabled,true);
    const fleet=board.locator('[data-or-group=fleet]');
    await fleet.locator('summary').click();
    assert.match(await fleet.innerText(),/فحص المحرّك/);
    await page.setViewportSize({width:375,height:812});
    assert(await board.evaluate(el=>el.scrollWidth-el.clientWidth<2));
    await btn(trip,'confirm').click();
    await trip.waitFor({state:'detached'});
    assert.equal(writes.at(-1).action,'done');
    assert.equal(await fleet.getAttribute('open'),'');
    assert.match(await fleet.innerText(),/إعادة للخدمة/);
    await btn(fleet,'vehicle').click();
    await modal.locator('button[type=submit]').click();
    await fleet.getByText('إيقاف السيارة عن الخدمة').waitFor();
    assert.equal(writes.at(-1).disabled,false);
    await btn(board,'history').click();
    await page.locator('#operationsRequestDialog [data-or-id=trip]').waitFor();
    assert.deepEqual(errors,[]);
    console.log('PASS: two lanes, assignments, pauses, gated closing, followups, fleet, compact viewport and history.');
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
