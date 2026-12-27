// Independent client-waiting markers in the real personal board, against an offline API.
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
const {fixture,origin,now,timeZone}=require('./work_board.cjs');
const output=process.argv[2],endpoint=origin+'/api/task-views/client-waiting';

async function exercise(browser,department,mobile){
  const eligible=department!=='التصميم',width=mobile?390:1512,height=mobile?915:1120;
  const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width,height},locale:'ar-SY',
    timezoneId:timeZone,colorScheme:'dark',reducedMotion:'reduce',isMobile:mobile,hasTouch:mobile});
  page.setDefaultTimeout(10000);
  const errors=[],writes=[],posts=[],marked=new Set(['470','476']);
  let reads=0,failNext=false,failRead=false;
  page.on('pageerror',error=>errors.push(error.message));
  page.on('dialog',dialog=>{errors.push(dialog.message());return dialog.dismiss()});
  page.on('request',req=>{
    const p=new URL(req.url()).pathname;
    if(req.method()!=='GET'&&/^\/api\/(transactions|tasks|work-presence|workday)(?:\/|$)/.test(p))writes.push(p);
  });
  const board=page.locator('#workBoard'),compact=board.locator('.wb-ready'),expanded=board.locator('.received-screen');
  const mark=(scope,id)=>scope.locator('[data-wb=client-wait][data-id="'+id+'"]');
  const filter=(scope,id)=>scope.locator('[data-wb=client-filter][data-id="'+id+'"]');
  const press=locator=>mobile?locator.tap():locator.click();
  const ids=scope=>scope.locator('[data-wb=client-wait]').evaluateAll(nodes=>nodes.map(n=>n.dataset.id));
  const waitMark=(scope,id,value)=>scope.locator('[data-wb=client-wait][data-id="'+id+'"][aria-pressed="'+value+'"]:enabled').waitFor();
  const expand=async()=>{
    await press(compact.locator('[data-wb=expand]'));
    await expanded.locator('[data-inbox-search]').waitFor();
  };
  const shot=async(scope,suffix)=>{
    if(!output)return;
    await scope.evaluate(el=>window.scrollBy({top:el.getBoundingClientRect().top-180,behavior:'instant'}));
    await scope.screenshot({path:path.join(output,'client-waiting-'+width+'-'+suffix+'.png')});
  };
  const checkWidth=async scope=>{
    for(const w of mobile?[320,360,width]:[900,1080,1280,width]){
      await page.setViewportSize({width:w,height});
      const overflow=await scope.evaluate(el=>[el,...el.querySelectorAll('.wb-card,.received-task,.received-list,[data-wb=client-wait],[data-wb=client-filter]')]
        .filter(e=>e.offsetWidth&&e.scrollWidth>e.clientWidth+2).map(e=>[e.className,e.scrollWidth,e.clientWidth]));
      assert.deepEqual(overflow,[],'overflow at '+w+'px');
    }
  };
  try{
    await page.clock.setFixedTime(new Date(now));
    await page.addInitScript(()=>Object.defineProperty(navigator,'onLine',{get:()=>true}));
    const transactions=await fixture(page,({user,state})=>{
      user.department=department;
      // Access to a module alone must never enable this personal tool.
      Object.assign(user.moduleOverrides,{marketing:user.moduleOverrides.design,sales:user.moduleOverrides.design});
      state.staffProfiles.find(p=>p.id===user.employeeId).department=department;
      state.departmentManagers={[department]:'M'};
      for(const task of state.salesTasks)task.department=department;
      state.salesTasks.find(t=>t.id==='470').title='بوست الافتتاح والكابشن';
      state.salesTasks.find(t=>t.id==='472').title='جدولة ريل الحفل';
      state.salesTasks.find(t=>t.id==='476').title='منشور قائمة الشتاء';
    });
    await page.route(endpoint+'*',route=>{
      const req=route.request(),ok=data=>route.fulfill({json:{success:true,data}});
      if(req.method()==='GET'){
        reads++;
        if(failRead)return route.fulfill({status:503,json:{success:false,message:'Unavailable'}});
        return ok({taskIds:[...marked]});
      }
      const data=req.postDataJSON();
      posts.push(data);
      if(req.method()!=='POST'||!req.headers()['x-csrf-token']||!req.headers()['x-mosh-account'])errors.push('unbound marker request');
      if(failNext){
        failNext=false;
        return route.fulfill({status:422,json:{success:false,message:'تعذّر حفظ العلامة التجريبية'}});
      }
      if(data.waiting)marked.add(data.taskId);else marked.delete(data.taskId);
      return ok({taskId:data.taskId,waiting:data.waiting});
    });
    await page.goto(origin);
    await compact.locator('.wb-card').first().waitFor();
    if(!eligible){
      assert.equal(await board.locator('[data-wb=client-filter],[data-wb=client-wait]').count(),0);
      await expand();
      assert.equal(await board.locator('[data-wb=client-filter],[data-wb=client-wait]').count(),0);
      assert.equal(reads,0);
      assert.deepEqual(posts,[]);
    }else{
      await waitMark(compact,'470',true);
      assert.equal(await compact.locator('[data-wait-count]').innerText(),'2');
      assert.deepEqual(await ids(compact),['470','472','476','475','480','486','492','481','487','482','488','483','489','484','490','485','491']);
      assert.equal(await board.locator(':is(.wb-new,.wb-returned,.wb-work) [data-wb=client-wait]').count(),0);
      const clock=board.locator('[data-wb-clock="471"]'),before=await clock.innerText();
      await checkWidth(compact);
      if(output)await page.getByText('عندك 3 مهام بانتظار الاستلام.',{exact:true}).waitFor({state:'hidden'});
      await shot(compact,'compact');
      await press(filter(compact,'waiting'));
      assert.deepEqual(await ids(compact),['470','476']);
      const quick=compact.locator('[data-wb-search]');
      await quick.fill('نور');
      assert.deepEqual(await ids(compact),['470']);
      await quick.fill('');
      await expand();
      await waitMark(expanded,'476',true);
      assert.deepEqual(await ids(expanded),['470','476']);
      await checkWidth(expanded);
      await shot(expanded,'filtered');
      await expanded.locator('[data-inbox-client]').selectOption('استوديو نور');
      assert.deepEqual(await ids(expanded),['470']);
      await expanded.locator('[data-inbox-search]').fill('00472');
      assert.deepEqual(await ids(expanded),[]);
      await press(expanded.locator('[data-wb=clear]'));
      assert.equal((await ids(expanded)).length,17);
      assert.equal(await filter(expanded,'all').getAttribute('aria-pressed'),'true');
      await shot(expanded,'list');

      // A failed mark leaves the old state and count in place and can be retried.
      failNext=true;
      const rejected=page.waitForResponse(r=>r.url().startsWith(endpoint)&&r.status()===422);
      await press(mark(expanded,'472'));
      await rejected;
      await waitMark(expanded,'472',false);
      assert.equal(await expanded.locator('[data-wait-count]').innerText(),'2');
      await press(mark(expanded,'472'));
      await waitMark(expanded,'472',true);
      assert.equal(await expanded.locator('[data-wait-count]').innerText(),'3');
      assert.equal(await page.locator('#emp47TaskStage:visible').count(),0);
      await press(expanded.locator('[data-wb=back]'));
      await waitMark(compact,'472',true);
      await press(mark(compact,'470'));
      await waitMark(compact,'470',false);
      assert.equal(await compact.locator('[data-wait-count]').innerText(),'2');
      assert.equal(await clock.innerText(),before);
      assert.equal(await page.locator('#emp47TaskStage:visible').count(),0);
      assert.deepEqual(posts,[
        {taskId:'472',waiting:true,version:1},{taskId:'472',waiting:true,version:1},{taskId:'470',waiting:false,version:1}
      ]);

      const initialReads=reads;
      await page.reload();
      await waitMark(compact,'472',true);
      await waitMark(compact,'470',false);
      assert.ok(reads>initialReads);
      await press(filter(compact,'waiting'));
      assert.deepEqual(await ids(compact),['472','476']);
      // Removing the last label from a filtered view must leave a way back.
      await press(mark(compact,'472'));
      await mark(compact,'472').waitFor({state:'detached'});
      await press(mark(compact,'476'));
      await mark(compact,'476').waitFor({state:'detached'});
      assert.equal(await compact.locator('[data-wait-count]').innerText(),'0');
      await press(filter(compact,'all'));
      await waitMark(compact,'472',false);
      // A failed read must not turn existing marks into unmarked buttons.
      failRead=true;
      await page.evaluate(()=>document.dispatchEvent(new Event('mosh:tasks-refreshed')));
      const retry=compact.locator('[data-wb=client-retry]');
      await retry.waitFor();
      marked.add('470');failRead=false;
      await press(retry);
      await waitMark(compact,'470',true);
      await retry.waitFor({state:'detached'});

      // A shared task may already be startable when this employee has no receipt yet.
      await page.evaluate(department=>{
        const t=state.salesTasks.find(task=>task.id==='472');
        Object.assign(t,{_version:2,customerPackageId:'package',assigneeId:'M',assignee:'مدير الاختبار',
          socialFlow:{stage:'production',productionDepartment:department,keyAccountId:'C',
            productionIds:['M','D'],pendingProductionIds:['M','D'],
            productionTimers:{M:{state:'working',activeStartedAt:Date.now()-30000}}}});
        document.dispatchEvent(new Event('mosh:tasks-refreshed'));
      },department);
      await compact.locator('.wb-card[data-id="472"][data-rev="2"]').waitFor();
      assert.equal(await mark(compact,'472').count(),0);
      await expand();
      await expanded.locator('.received-task[data-id="472"]').waitFor();
      assert.equal(await mark(expanded,'472').count(),0);
      await page.evaluate(()=>{
        const t=state.salesTasks.find(task=>task.id==='472');
        t.socialFlow.productionTimers.D={state:'paused',totalMs:5001};
        t._version++;
        document.dispatchEvent(new Event('mosh:tasks-refreshed'));
      });
      await waitMark(expanded,'472',false);
    }
    assert.deepEqual(transactions,[]);
    assert.deepEqual(writes,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS client waiting',department,width);
  }finally{await page.close()}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-sync',
    '--disable-component-update','--host-resolver-rules=MAP * ~NOTFOUND']});
  try{
    await exercise(browser,'التسويق',false);
    await exercise(browser,'المبيعات',true);
    await exercise(browser,'التصميم',false);
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
