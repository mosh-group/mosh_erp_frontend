// Exercise the real dashboard and workdesk client against an in-memory fixture.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup,origin} = require('./manager_distribution.cjs');

async function run(browser,width,next,billable) {
  const page = await browser.newPage({offline:true,serviceWorkers:'block',timezoneId:'Asia/Damascus',viewport:{width,height:720}});
  try {
    page.setDefaultTimeout(7500);
    const errors=[], sent=[], closed=[];
    let now=Date.parse('2026-12-23T12:15:00+03:00'), failOnce=next==='direct_end';
    const presence={id:'id:D',employeeId:'D',name:'موظف التصميم',mode:'active',noWork:false,pausedTaskId:'',
      startedAt:now-60000,updatedAt:now-60000,_version:1};
    page.on('pageerror',err=>errors.push(err.message));
    await page.clock.setFixedTime(new Date(now));
    await page.addInitScript(()=>Object.defineProperty(navigator,'onLine',{get:()=>true}));
    await setup(page,boot=>{
      boot.directWorkEnabled=true;
      const {state,user}=boot;
      Object.assign(user,{employeeId:'D',name:presence.name,roleId:'role_employee',taskScope:'mine'});
      state.workEvidence[presence.id]=presence;
      state.salesTasks.splice(0);
    });
    await page.route('**/api/r19/notifications*',route=>route.fulfill({json:{success:true,data:{
      items:[],directWorkEnabled:!sent.length
    }}}));
    await page.route('**/api/workday*',route=>{
      const activities=closed.slice();
      if(presence.directWork)activities.push({id:'run',kind:'direct',startAt:presence.directWorkAt,open:true,endAt:now});
      return route.fulfill({json:{success:true,data:{serverNow:now,workday:{employeeId:'D',date:'2026-12-23',
        timeZone:'Asia/Damascus',asOf:now,live:true,activities,attendance:[],issues:[]}}}});
    });
    await page.route('**/api/transactions',route=>{
      const {operations}=route.request().postDataJSON();
      sent.push(operations);
      const [{resource,id,data}]=operations;
      const {directWorkDetails,...patch}=data;
      if(directWorkDetails&&failOnce){
        failOnce=false;
        return route.fulfill({status:422,json:{success:false,message:'تعذّر الحفظ التجريبي'}});
      }
      if(directWorkDetails)closed.push({id:'run',kind:'direct',startAt:presence.directWorkAt,endAt:now,open:false,...directWorkDetails});
      Object.assign(presence,patch,{directWorkAt:patch.directWork?now:0,updatedAt:now,_version:presence._version+1});
      if(patch.mode==='off')presence.endedAt=now;
      if(patch.mode==='break')presence.breakAt=now;
      if(patch.noWork)presence.noWorkAt=now;
      return route.fulfill({json:{success:true,data:{transactionId:'trial-'+sent.length,changes:[{resource,id,data:presence}]}}});
    });
    await page.goto(origin);
    await page.waitForFunction(()=>window.MoshWorkdesk50&&!document.getElementById('moshEntry36'));
    const status=kind=>page.locator('#wd50Status[data-kind="'+kind+'"]').waitFor();
    const action=async kind=>{
      if(kind!=='direct_end')await page.locator('#wdTodayChange').click();
      const button=page.locator('#wdTodayActions [data-wd50-day="'+kind+'"]');
      if(kind==='direct_start')assert.equal((await button.innerText()).trim(),'أُنجز مهمة جانبية');
      if(kind==='work_end')assert.equal((await button.innerText()).trim(),'انتهيت من العمل اليوم');
      await button.click();
    };
    await status('ready');
    const waiting='بانتظار بدء مهمة',hint='ابدأ مهمة أو حدّد حالتك';
    assert.equal(await page.locator('#wdTodayState').innerText(),waiting);
    assert.equal(await page.locator('#wd50StatusNote').innerText(),hint);
    if(width===1440){
      await page.evaluate(()=>MoshMini18.show());
      assert.equal(await page.locator('#mini18Status').innerText(),waiting);
      assert.equal(await page.locator('#mini18TaskTitle').innerText(),hint);
      await page.locator('[data-mini18="compact"]').click();
      assert.equal(await page.locator('#mini18CompactTask').innerText(),waiting);
      await page.evaluate(()=>MoshMini18.hide());
    }
    await action('direct_start');
    await status('direct');
    assert.equal(await page.locator('#wdTodayState').innerText(),'أُنجز مهمة جانبية');
    assert.equal(sent.length,1);
    assert.equal(sent[0][0].data.directWork,true);
    // Disabling new starts must not strand someone in an open assignment.
    await page.evaluate(()=>{
      MoshApi.setDirectWorkEnabled(false);
    });
    now+=7*60000;
    await page.clock.setFixedTime(new Date(now));
    const dialog=page.locator('#wdDirectEnd[open]');
    await action(next);
    await dialog.locator('footer [data-r19-close]').click();
    await dialog.waitFor({state:'hidden'});
    await status('direct');
    assert.equal(sent.length,1);
    await action(next);
    const desc='ضبط المقاسات <b>خاص</b>';
    await dialog.locator('[name=description]').fill('  '+desc+' ');
    await dialog.locator('[name=assignedBy]').fill(' وليد ');
    const submit=dialog.locator('[type=submit]');
    assert.equal(await dialog.locator('input:checked').count(),0);
    await submit.click();
    assert.equal(sent.length,1,'must choose an opinion');
    await dialog.locator('input[value=yes]').check();
    assert.equal(await dialog.locator('[name=customerName]').count(),0);
    if(!billable)await dialog.locator('input[value=no]').check();
    assert.match(await dialog.locator('#wdDirectHint').innerText(),billable?/مدير قسمك/:/دون طلب فوترة/);
    assert.equal(await dialog.evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
    if(failOnce){
      await submit.click();
      await dialog.locator('[role=alert]:visible').waitFor();
      assert.equal(await dialog.locator('[name=description]').inputValue(),'  '+desc+' ');
      assert.equal(presence.directWork,true);
    }
    await submit.evaluate(b=>{b.click(); b.click();});
    await dialog.waitFor({state:'hidden'});
    await status(({direct_end:'ready',work_end:'off',break:'break',no_work:'no_work'})[next]);
    if(next==='direct_end')assert.equal(await page.locator('#wdTodayState').innerText(),waiting);
    if(next==='work_end')assert.equal(await page.locator('#wdTodayState').innerText(),'انتهيت من العمل اليوم');
    assert.equal(sent.length,next==='direct_end'?3:2);
    assert.equal(sent.at(-1).length,1);
    assert.equal(closed.length,1);
    assert.deepEqual(sent.at(-1)[0].data.directWorkDetails,{description:desc,assignedBy:'وليد',billable});
    assert.equal(presence.directWork,false);
    assert.ok(await page.locator('#wdTodayActions [data-wd50-day=direct_start]').evaluate(el=>el.hidden));
    await page.locator('[data-wd-today=log]').click();
    const row=page.locator('#wd50LogRows tr[data-kind=direct]');
    await row.waitFor();
    assert.ok((await row.innerText()).includes(desc));
    assert.match(await row.innerText(),billable?/طلبت مراجعة الفوترة/:/لم أطلب فوترة/);
    assert.match(await row.innerText(),/00:07:00/);
    assert.deepEqual(errors,[]);
  } finally {await page.close();}
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    for(const test of [[1440,'direct_end',true],[390,'break',false],[320,'work_end',true],[1280,'no_work',false]]){
      await run(browser,...test);
      console.log('PASS direct assignment',...test);
    }
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
