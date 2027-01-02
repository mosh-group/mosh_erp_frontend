// Exercise the native recorder and audio decoder with synthetic silence, never a device.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {setup,origin}=require('./manager_distribution.cjs');

async function run(browser){
  const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:390,height:820}});
  page.setDefaultTimeout(6500);
  const errors=[],sent=[],downloads=[];
  page.on('pageerror',e=>errors.push(e.message));
  await setup(page,boot=>{boot.operationsRequests={enabled:true};});
  await page.addInitScript(()=>{
    const mic=window.testMic={tracks:[],plays:0};
    document.addEventListener('playing',e=>{
      if(e.target.matches('#operationsRequestDialog audio'))mic.plays++;
    },true);
    navigator.mediaDevices.getUserMedia=async()=>{
      if(mic.deny)throw new DOMException('Denied','NotAllowedError');
      const ctx=mic.context ||= new AudioContext();
      await ctx.resume();
      const sink=ctx.createMediaStreamDestination();
      const source=ctx.createConstantSource();
      source.offset.value=0;
      source.connect(sink);
      source.start();
      mic.tracks.push(...sink.stream.getTracks());
      if(mic.delay)await new Promise(resolve=>{mic.grant=resolve;});
      return sink.stream;
    };
  });
  const task={id:'single',taskNo:'TASK/00374',title:'تصوير'};
  const data={userId:'fixture-manager',today:'2027-01-03',task,canPurchase:true,approvals:[],items:[]};
  await page.route('**/api/operations/**',route=>{
    const req=route.request(),path=new URL(req.url()).pathname;
    const ok=data=>route.fulfill({json:{success:true,data}});
    if(path.endsWith('/people'))return ok({items:[{id:'W',name:'وليد',department:'التصميم'}]});
    if(path.endsWith('/requests/incoming/files/clip')){
      downloads.push(req.headers()['x-mosh-account']);
      return route.fulfill({contentType:'audio/webm',body:Buffer.from(sent[0].voice.content.split(',')[1],'base64')});
    }
    if(path.endsWith('/dispatch') && req.method()==='GET')return ok({
      id:'',version:0,workers:[{id:'W',name:'وليد',inside:true}],vehicles:[],files:[]
    });
    if(req.method()==='GET')return ok(data);
    sent.push(req.postDataJSON());
    return ok({id:String(sent.length)});
  });
  await page.goto(origin);
  await page.waitForFunction(()=>window.OperationsRequests&&!document.getElementById('moshEntry36'));
  const modal=page.locator('#operationsRequestDialog');
  const act=name=>modal.locator('[data-or="'+name+'"]');
  const open=type=>page.evaluate(t=>OperationsRequests.create(t,'single'),type);
  const send=modal.locator('button[type=submit]');
  const released=()=>page.waitForFunction(()=>testMic.tracks.length&&testMic.tracks.every(t=>t.readyState==='ended'));
  const record=async()=>{
    await act('voice-start').click();
    await act('voice-stop').waitFor();
    assert(await send.isDisabled());
    // Let the encoder produce multiple Opus frames before stopping.
    const start=await page.evaluate(()=>testMic.context.currentTime);
    await page.waitForFunction(t=>testMic.context.currentTime>t+0.5,start);
    await act('voice-stop').click();
    await act('voice-play').waitFor();
    await released();
  };
  await open('logistics');
  await page.evaluate(()=>{testMic.deny=true;});
  await act('voice-start').click();
  await modal.locator('.or-error-main:not(:empty)').waitFor();
  await page.evaluate(()=>{testMic.deny=false;});
  await record();
  await act('voice-play').click();
  await page.waitForFunction(()=>testMic.plays===1);
  await act('voice-delete').click();
  await act('voice-start').waitFor();
  assert.equal(await act('voice-play').count(),0);
  if(await send.isEnabled())await send.click();
  assert.equal(sent.length,0);

  for(const type of ['logistics','purchase','employee']){
    if(type!=='logistics')await open(type);
    if(type==='employee'){
      await modal.locator('[name=department]').selectOption('التصميم');
      await modal.locator('[name=recipientId]').selectOption('W');
      await modal.locator('[name=details]').fill('أرسل الرابط');
    }
    await record();
    if(type==='purchase')await modal.locator('[name=attachments]').setInputFiles({
      name:'brief.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4')
    });
    assert(await modal.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await send.click();
    await modal.waitFor({state:'detached'});
    const payload=sent.at(-1);
    assert.equal(payload.type,type);
    assert.equal(payload.taskId,task.id);
    assert.equal(payload.details||'',type==='employee'?'أرسل الرابط':'');
    assert.equal(payload.voice.name,'voice.webm');
    assert.match(payload.voice.content,/^data:audio\/webm;base64,GkXf/);
    if(type==='employee')assert.equal(payload.recipientId,'W');
    if(type==='purchase')assert.equal(payload.files[0].name,'brief.pdf');
  }
  data.items.push({id:'incoming',_version:1,requestNo:'REQ-9',type:'employee',title:'تسجيل صوتي',
    creatorId:'W',creatorName:'وليد',ownerId:data.userId,status:'active',taskId:task.id,
    files:[{key:'clip',name:'voice.webm',voice:true,mime:'audio/webm'}]});
  // Finish the previous create's shared home refresh before injecting an incoming notification.
  await page.evaluate(()=>OperationsRequests.refresh());
  await page.evaluate(()=>OperationsRequests.open('incoming'));
  await act('voice-play').waitFor();
  assert.deepEqual(downloads,[]);
  await act('voice-play').click();
  await page.waitForFunction(()=>testMic.plays===2);
  assert.deepEqual(downloads,[data.userId]);
  await act('close').first().click();

  await open('picker');
  await modal.locator('[data-or=choose][data-or-id=logistics]').click();
  await act('voice-start').click();
  await act('voice-stop').waitFor();
  await act('back').click();
  await released();
  await page.evaluate(()=>{testMic.delay=true;});
  await modal.locator('[data-or=choose][data-or-id=purchase]').click();
  await act('voice-start').click();
  await page.waitForFunction(()=>!!testMic.grant);
  await act('close').first().click();
  await page.evaluate(()=>testMic.grant());
  await released();
  assert.equal(sent.length,3);

  // A coordinator may also send a voice-only assignment. Deselecting the
  // recording closes the microphone and restores the availability checks.
  await page.evaluate(()=>{testMic.delay=false;OperationsDispatch.open();});
  const direct=page.locator('.od-dialog[open]'),voice=direct.locator('[name=shareVoice]');
  const assign=direct.locator('button[type=submit]');
  await voice.check();
  assert(await assign.isDisabled()); // no vehicles
  await direct.locator('label:has([value=services])').click();
  await direct.locator('[name=workerId]').selectOption('W');
  await direct.locator('[data-or=voice-start]').click();
  await direct.locator('[data-or=voice-stop]').waitFor();
  assert(await assign.isDisabled());
  await voice.uncheck();
  await released();
  assert(await assign.isEnabled());
  await voice.check();
  await direct.locator('[data-or=voice-start]').click();
  await direct.locator('[data-or=voice-stop]').waitFor();
  const start=await page.evaluate(()=>testMic.context.currentTime);
  await page.waitForFunction(t=>testMic.context.currentTime>t+0.5,start);
  await direct.locator('[data-or=voice-stop]').click();
  await direct.locator('[data-or=voice-play]').waitFor();
  await released();
  assert(await direct.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await assign.click();
  await direct.waitFor({state:'detached'});
  assert.equal(sent.length,4);
  assert.equal(sent.at(-1).shareVoice,true);
  assert.equal(sent.at(-1).details,'');
  assert.equal(sent.at(-1).voice.name,'voice.webm');
  assert.deepEqual(errors,[]);
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true,
    args:['--mute-audio','--disable-background-networking','--disable-component-update','--disable-sync']});
  try{
    await run(browser);
    console.log('PASS: three voice request types, denial, deletion, retry, preview, recipient playback and microphone cleanup.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
