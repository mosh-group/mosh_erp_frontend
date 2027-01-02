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
    const files=[{key:'clip',name:'voice.webm',voice:true},{key:'map',name:'خريطة.pdf'}];
    const vehicle={name:car,reading:1234,version:2,disabled:false};
    const d={inside:true,specialty:'driver',version:2,job:{...job,vehicle:car},vehicles:[vehicle]};
    const stamp=seconds=>new Date(Date.now()-seconds*1000).toISOString();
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
        if(body.action==='vehicle'){vehicle.disabled=body.disabled;vehicle.reason=body.reason;vehicle.version++;}
        if(body.action==='start'){Object.assign(d.job,{startReading:body.reading,startedAt:stamp(0)});d.version++;}
        if(body.action==='pause'){
          const pausedAt=stamp(30);
          Object.assign(d.job,{startedAt:new Date(Date.parse(pausedAt)-90000).toISOString(),pausedAt,pausedSeconds:10,pauseReason:body.reason});
          d.version++;
        }
        if(body.action==='resume'){Object.assign(d.job,{pausedAt:null,pausedSeconds:40});d.version++;}
        if(body.action==='finish'){d.job=null;d.version++;}
        if(body.action==='presence'){d.inside=body.inside;d.version++;}
        return ok({saved:true});
      }
      if(url.pathname.endsWith('history'))return ok({entries:[
        {...job,assignedAt:stamp(600),startedAt:stamp(550),endedAt:stamp(10),confirmedAt:stamp(5),seconds:510,
          waitSeconds:50,pausedSeconds:30,totalSeconds:590,confirmationWaitSeconds:5,notes:'تحتاج صيانة',flags:['maintenance'],
          pauses:[{pausedAt:stamp(60),resumedAt:stamp(30),seconds:30,reason:'انتظار قطعة'}]},
        {kind:'downtime',vehicle:car,reason:'صيانة',disabledAt:stamp(120),restoredAt:stamp(15),seconds:105}
      ]});
      if(url.searchParams.get('mode')==='settings')return ok({version:1,workers,vehicles:d.vehicles});
      if(url.searchParams.get('mode')==='assignment'){
        const id=url.searchParams.get('id');
        if(id==='no-drivers')return ok({version:1,id,workers:[],vehicles:[],title:'طلب لوجستي',due:'2027-01-02'});
        const vehicles=[vehicle,{name:'disabled',disabled:true},{name:'away',away:true},{name:'reserved',reserved:true}];
        if(!id)return ok({version:0,id:'',workers,vehicles,title:'',details:'',files:[]});
        return ok({version:2,id:job.id,workers,vehicles,title:job.title,details:job.details,destination:job.destination,
          requestNo:job.requestNo,creatorName:job.creatorName,taskNo:'TASK/123',files,time:job.time});
      }
      return ok(d);
    });
    await page.goto(origin);
    await page.waitForFunction(()=>window.OperationsDispatch && window.MoshApi?.user && !document.getElementById('moshEntry36'));
    await page.setViewportSize({width:360,height:780});
    const panel=page.locator('.od-dialog[open]').last();
    const submit=()=>panel.locator('button[type=submit]:visible').click();
    const close=()=>panel.locator('header [data-od=close]').click();
    const checkCaptions=async title=>{
      assert.equal(await panel.getAttribute('aria-label'),title);
      assert.equal(await panel.locator('header strong').innerText(),title);
      assert.doesNotMatch(await panel.textContent(),/\[object Object\]/);
    };
    const checkWidth=async()=>{
      const overflow=await panel.evaluate(el=>el.scrollWidth-el.clientWidth);
      assert(overflow<2,'dialog overflow '+overflow);
    };
    await page.evaluate(()=>OperationsDispatch.open('no-drivers'));
    await checkCaptions('تجهيز الطلب وتكليف موظف');
    assert.match(await panel.innerText(),/لا يوجد موظفون متاحون حالياً/);
    assert.equal(await panel.locator('[name=due]').inputValue(),'2027-01-02');
    assert(await panel.locator('button[type=submit]').isDisabled());
    await close();
    await page.evaluate(()=>document.getElementById('moshLanguageSwitch').click());
    await page.evaluate(()=>OperationsDispatch.open('no-drivers'));
    await checkCaptions('Prepare and assign');
    assert.equal(await panel.locator('[data-od-worker]').innerText(),'Driver');
    assert.equal(await panel.locator('button[type=submit]').innerText(),'Assign and send');
    assert.equal(await panel.locator('h4').innerText(),'طلب لوجستي');
    await close();
    await page.evaluate(()=>document.getElementById('moshLanguageSwitch').click());
    await page.evaluate(()=>OperationsDispatch.settings());
    await checkCaptions('إدارة السيارات');
    await checkWidth();
    await panel.locator('[data-od=car-log]').click();
    await checkCaptions('سجل الحركة');
    await panel.locator('details').first().waitFor();
    assert.match(await panel.textContent(),/تحتاج صيانة/);
    assert.match(await panel.textContent(),/انتظار قطعة/);
    assert.match(await panel.textContent(),/00:08:30/);
    assert.match(await panel.textContent(),/00:00:05/);
    assert.match(await panel.textContent(),/توقّف السيارة عن الخدمة/);
    await close();
    await panel.locator('[name=vehicles]').fill(car+'\n'+'سيارة ثانية');
    await submit();
    await panel.locator('[name=vehicles]').waitFor();
    assert.deepEqual(writes.at(-1).vehicles,[car,'سيارة ثانية']);
    assert.equal(writes.at(-1).workers,undefined);
    await panel.locator('[data-od=vehicle]').click();
    await panel.locator('[name=reason]').fill('صيانة عاجلة');
    await submit();
    await panel.locator('button[data-od=vehicle]').waitFor();
    assert.equal(writes.at(-1).disabled,true);
    assert.equal(writes.at(-1).version,2);
    await panel.locator('[data-od=vehicle]').click();
    await submit();
    await panel.locator('button[data-od=vehicle]').waitFor();
    assert.equal(writes.at(-1).disabled,false);
    assert.equal(writes.at(-1).version,3);
    await close();
    await page.evaluate(()=>OperationsDispatch.open('request1'));
    await checkWidth();
    await checkCaptions('تجهيز الطلب وتكليف موظف');
    assert.equal(await panel.locator('[name=specialty]').count(),3);
    assert.equal(await panel.locator('button[type=submit]').innerText(),'تكليف وإرسال');
    assert.equal(await panel.locator('[name=workerId] option').count(),4);
    assert(await panel.locator('[value=B]').evaluate(option=>option.disabled));
    assert(await panel.locator('[value=M]').evaluate(option=>option.disabled));
    assert.equal(await panel.locator('[name=vehicle] option').count(),2);
    await panel.locator('label:has([name=specialty][value=services])').click();
    assert(await panel.locator('[name=vehicle]').isHidden());
    await panel.locator('label:has([name=specialty][value=driver])').click();
    assert(await panel.locator('[name=vehicle]').evaluate(v=>v.required));
    await panel.locator('[name=workerId]').selectOption('D');
    await panel.locator('[name=vehicle]').selectOption(car);
    assert.equal(await panel.locator('[data-or-media]').count(),0);
    await panel.locator('[name=shareVoice]').check();
    assert.equal(await panel.locator('[data-or=voice-play]').count(),1);
    assert.equal(await panel.locator('[data-or=file]').count(),0);
    await panel.locator('[name=shareFiles]').check();
    assert.match(await panel.innerText(),/خريطة/);
    await panel.locator('[name=shareVoice]').uncheck();
    assert.equal(await panel.locator('[data-or=voice-play]').count(),0);
    await checkWidth();
    await submit();
    await panel.waitFor({state:'detached'});
    assert.equal(writes.at(-1).destination,'كتاكيت');
    assert.equal(writes.at(-1).vehicle,car);
    assert.equal(writes.at(-1).shareVoice,false);
    assert.equal(writes.at(-1).shareFiles,true);
    assert.equal(writes.at(-1).id,job.id);
    d.job.files=[files[1]];
    await page.locator('#opsWorkerDesk [data-od=desk]').click();
    await panel.locator('[name=reading]').waitFor();
    await checkWidth();
    await checkCaptions('لوحة التنفيذ');
    assert.equal(await panel.locator('[name=vehicle]').count(),0);
    assert.equal(await panel.locator('[data-or=voice-play]').count(),0);
    assert.match(await panel.innerText(),/خريطة/);
    assert.match(await panel.innerText(),/موش 123/);
    await panel.locator('[name=reading]').fill('1234');
    await submit();
    await panel.locator('[name=flags][value=extra]').check();
    await panel.locator('[name=flags][value=fuel]').check();
    assert.equal(await panel.locator('[data-od=show-pause]').count(),0);
    await panel.locator('[name=reading]').fill('1240');
    await panel.locator('[name=extraBy]').fill('المدير');
    await panel.locator('[name=extraRoute]').fill('المطار');
    await checkWidth();
    await submit();
    await panel.locator('[data-od-form=presence]').waitFor();
    assert.deepEqual(writes.at(-1).flags,['fuel','extra']);
    assert.equal(writes.at(-1).extraBy,'المدير');
    await close();
    // New direct assignments share neither files nor audio without an opt-in.
    await page.evaluate(()=>OperationsDispatch.open());
    const shareVoice=panel.locator('[name=shareVoice]'), shareFiles=panel.locator('[name=shareFiles]');
    const picker=panel.locator('input[type=file]'), recorder=panel.locator('[data-or=voice-start]');
    assert(!await shareVoice.isChecked() && !await shareFiles.isChecked());
    assert.equal(await picker.count()+await recorder.count(),0);
    await panel.locator('label:has([value=services])').click();
    await panel.locator('[name=workerId]').selectOption('D');
    await panel.locator('[name=details]').fill('تجهيز القاعة حسب المخطط');
    await shareVoice.check();
    assert(await recorder.isVisible());
    await shareVoice.uncheck();
    assert.equal(await recorder.count(),0);
    await shareFiles.check();
    const pdf={name:'room.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\n%%EOF')};
    await picker.setInputFiles(pdf);
    await checkWidth();
    await submit();
    await panel.waitFor({state:'detached'});
    assert.equal(writes.at(-1).shareFiles,true);
    assert.equal(writes.at(-1).shareVoice,false);
    assert.equal(writes.at(-1).voice,undefined);
    assert.equal(writes.at(-1).files.length,1);
    assert.equal(writes.at(-1).files[0].name,pdf.name);
    assert(writes.at(-1).files[0].content.endsWith(pdf.buffer.toString('base64')));
    await page.evaluate(()=>OperationsDispatch.open());
    await checkCaptions('طلب لوجستي جديد');
    await shareFiles.check();
    await picker.setInputFiles(pdf);
    await shareFiles.uncheck();
    assert.equal(await picker.count(),0);
    await panel.locator('label:has([value=maintenance])').click();
    assert(await panel.locator('[name=vehicle]').isDisabled());
    await panel.locator('[name=workerId]').selectOption('D');
    await panel.locator('[name=details]').fill('صيانة المكيّف');
    await submit();
    await panel.waitFor({state:'detached'});
    assert.equal(writes.at(-1).specialty,'maintenance');
    assert.equal(writes.at(-1).workerId,'D');
    assert.equal(writes.at(-1).version,0);
    assert.equal(writes.at(-1).id,undefined);
    assert.equal(writes.at(-1).vehicle,undefined);
    assert.equal(writes.at(-1).shareFiles,false);
    assert.equal(writes.at(-1).shareVoice,false);
    assert(!writes.at(-1).files?.length && !writes.at(-1).voice);
    d.job={...job,specialty:'maintenance',id:'direct',title:'صيانة المكيّف'};
    await page.evaluate(()=>OperationsDispatch.desk());
    assert.equal(await panel.locator('[name=reading]').count(),0);
    await submit();
    await panel.locator('[data-od=show-pause]').click();
    assert(await panel.locator('[name=reason]').evaluate(v=>!v.checkValidity()));
    await panel.locator('[data-od=cancel-pause]').click();
    await panel.locator('[data-od=show-pause]').click();
    await panel.locator('[name=reason]').fill('انتظار قطعة');
    await submit();
    await panel.locator('[data-od-form=resume]').waitFor();
    assert.match(await panel.innerText(),/انتظار قطعة/);
    assert.match(await panel.innerText(),/00:01:20/);
    await submit();
    await panel.locator('[data-od-form=finish]').waitFor();
    assert.equal(await panel.locator('[name=flags]').count(),0);
    await submit();
    await panel.locator('[data-od-form=presence]').waitFor();
    await submit();
    await panel.locator('[data-in=false]').waitFor();
    assert.deepEqual(writes.map(w=>w.action),['config','vehicle','vehicle','assign','start','finish','assign','assign','start','pause','resume','finish','presence']);
    assert(writes.every(w=>w.requestId));
    await page.evaluate(()=>document.dispatchEvent(new CustomEvent('mosh:session-expired')));
    await page.locator('.od-dialog[open], #opsWorkerDesk .od-panel').waitFor({state:'detached'});
    assert.deepEqual(errors,[]);
    console.log('Fleet status, assignment, media consent, departure, return, shift, maintenance pause/resume and history passed.');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
