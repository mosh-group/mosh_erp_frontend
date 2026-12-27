// Real mouse and touch drags against the isolated personal-board fixture.
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {fixture,origin,now,timeZone}=require('./work_board.cjs');
const endpoint=origin+'/api/task-views/received-order';

async function exercise(browser,mobile){
  const page=await browser.newPage({offline:true,serviceWorkers:'block',locale:'ar-SY',timezoneId:timeZone,
    viewport:mobile?{width:390,height:915}:{width:1512,height:1120},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'});
  page.setDefaultTimeout(7000);
  const errors=[],posts=[],writes=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('dialog',d=>{errors.push(d.message());return d.dismiss()});
  page.on('request',r=>{
    if(r.method()!=='GET'&&/^\/api\/(transactions|tasks|work-presence|workday)(?:\/|$)/.test(new URL(r.url()).pathname))writes.push(r.url());
  });
  let saved={taskIds:[],version:0},rejectNext=false;
  const compact='.wb-ready .wb-card',expanded='.received-list .received-task',all='#mr49ListRows .mr49-list-item[data-ready-id]';
  const press=selector=>mobile?page.locator(selector).tap():page.locator(selector).click();
  const ids=selector=>page.locator(selector).evaluateAll(rows=>rows.map(el=>el.dataset.readyId||el.dataset.id));
  const cdp=await page.context().newCDPSession(page);
  const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const move=p=>mobile?touch('touchMove',p):page.mouse.move(p.x,p.y);

  async function drag(selector,from,to,fail=false){
    const list=page.locator(selector),row=list.nth(from),prior=await ids(selector);
    const handle=row.locator(mobile?'.grab':selector===compact?'.wb-open':selector===expanded?'.rx-subject':'.mr49-task-copy');
    await list.first().evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    const a=await handle.evaluate(el=>{
      const r=el.getBoundingClientRect(),x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2);
      return {x,y,visible:el.contains(document.elementFromPoint(x,y))};
    });
    assert.ok(a.visible,'visible source in '+selector);
    const y=await list.nth(to).evaluate((el,forward)=>{
      const r=el.getBoundingClientRect();
      return Math.round(r.top+r.height*(forward ? .65 : .35));
    },from<to);
    const before=posts.length;
    rejectNext=fail;
    const response=page.waitForResponse(r=>r.url().startsWith(endpoint)&&r.request().method()==='POST');
    if(mobile)await touch('touchStart',{x:a.x,y:a.y});
    else{await page.mouse.move(a.x,a.y);await page.mouse.down()}
    await move({x:a.x,y:a.y+Math.sign(y-a.y)*15});
    await move({x:a.x,y});
    if(mobile)await touch('touchEnd');else await page.mouse.up();
    const result=await response;
    assert.equal(result.status(),fail?422:200);
    await result.finished();
    if(!fail)await page.waitForFunction(({selector,wanted})=>{
      const el=document.querySelector(selector);
      return (el?.dataset.readyId||el?.dataset.id)===wanted;
    },{selector,wanted:saved.taskIds.find(id=>prior.includes(id))});
    assert.equal(posts.length,before+1);
    assert.equal(await page.locator('#emp47TaskStage:visible').count(),0);
  }
  try{
    await page.clock.setFixedTime(new Date(now));
    await page.addInitScript(()=>Object.defineProperty(navigator,'onLine',{get:()=>true}));
    const transactions=await fixture(page);
    await page.route(endpoint+'*',route=>{
      const req=route.request(),ok=()=>route.fulfill({json:{success:true,data:saved}});
      if(req.method()==='GET')return ok();
      const data=req.postDataJSON();
      if(req.method()!=='POST'||!req.headers()['x-csrf-token']||!req.headers()['x-mosh-account'])errors.push('unbound order write');
      posts.push(data);
      if(rejectNext)return route.fulfill({status:422,json:{success:false,message:'تعذر حفظ الترتيب'}});
      saved={taskIds:data.taskIds,version:saved.version+1};
      return ok();
    });
    const initial=page.waitForResponse(r=>r.url().startsWith(endpoint)&&r.request().method()==='GET',{timeout:30000});
    await page.goto(origin,{timeout:30000});
    await (await initial).finished();
    await page.locator(compact).first().waitFor();
    const start=await ids(compact),clock=page.locator('#workBoard [data-wb-clock="471"]');
    assert.equal(start.length,17);
    assert.deepEqual(start.slice(0,4),['470','472','476','475']);
    const before=await clock.innerText();
    const first=['472','470',...start.slice(2)];
    await drag(compact,1,0);
    assert.deepEqual(posts[0],{taskIds:first,version:0});
    assert.deepEqual(await ids(compact),first);
    await press('.wb-ready [data-wb=expand]');
    assert.equal(await page.locator('[data-inbox-sort]').inputValue(),'priority');
    assert.deepEqual(await ids(expanded),first);
    assert.ok(await page.locator('.received-list').evaluate(el=>getComputedStyle(el).scrollbarWidth==='none'&&el.scrollHeight>el.clientHeight));
    const second=['476','472','470',...start.slice(3)];
    await drag(expanded,2,0);
    assert.deepEqual(posts[1],{taskIds:second,version:1});
    assert.deepEqual(await ids(expanded),second);
    await page.locator('[data-inbox-client]').selectOption('استوديو نور');
    assert.deepEqual(await ids(expanded),['472','470']);
    const third=['476','470','472',...start.slice(3)];
    await drag(expanded,0,1);
    assert.deepEqual(posts[2],{taskIds:third,version:2},'a filtered drag preserves the hidden tasks');
    assert.deepEqual(await ids(expanded),['470','472']);
    await page.locator('[data-inbox-client]').selectOption('');
    await page.locator('[data-inbox-sort]').selectOption('soon');
    assert.deepEqual(await ids(expanded),start,'deadline sorting is a temporary view');
    await page.locator('[data-inbox-sort]').selectOption('priority');
    assert.deepEqual(await ids(expanded),third);
    await press('.received-screen [data-wb=back]');
    assert.deepEqual(await ids(compact),third);
    await press('#workBoard [data-wb=all]');
    await page.locator('[data-mr49-tab=all].active').waitFor();
    const subset=await ids(all);
    assert.ok(subset.length>=2);
    assert.deepEqual(subset,third.slice(0,subset.length));
    await drag(all,1,0);
    const fourth=['470','476','472',...start.slice(3)];
    assert.deepEqual(posts[3],{taskIds:fourth,version:3});
    await press('[data-mr49-tab=active]');
    assert.deepEqual(await ids(all),fourth);
    await drag(all,0,1);
    assert.deepEqual(posts[4],{taskIds:third,version:4});
    await page.keyboard.press('Escape');
    await page.locator('#mr49ListDialog[open]').waitFor({state:'detached'});
    assert.deepEqual(await ids(compact),third);
    await drag(compact,0,1,true);
    await page.locator('#workBoard [data-wb-note]').waitFor();
    assert.deepEqual(await ids(compact),third,'rejected order rolls back');
    assert.equal(await clock.innerText(),before);
    await page.reload({timeout:30000});
    await page.waitForFunction(selector=>document.querySelector(selector)?.dataset.id==='476',compact);
    assert.deepEqual(await ids(compact),third,'saved personal priorities survive a reload');
    assert.equal(posts.length,6);
    // Pull the final task to the top through a hidden overflow edge. The
    // release must use the destination after scrolling, not the old viewport.
    const scroller=page.locator('.wb-ready .wb-items');
    await scroller.evaluate(el=>{el.scrollIntoView({block:'center',behavior:'instant'});el.scrollTop=el.scrollHeight});
    const point=await page.locator(compact).last().locator(mobile?'.grab':'.wb-open').evaluate(el=>{
      const r=el.getBoundingClientRect(),box=el.closest('.wb-items').getBoundingClientRect();
      return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2),edge:Math.ceil(box.top)+9};
    });
    const {x,y,edge}=point;
    rejectNext=false;
    if(mobile)await touch('touchStart',{x,y});else{await page.mouse.move(x,y);await page.mouse.down()}
    await move({x,y:edge});
    await page.waitForFunction(()=>document.querySelector('.wb-ready .wb-items').scrollTop<1,null,{timeout:15000});
    const lastWrite=page.waitForResponse(r=>r.url().startsWith(endpoint)&&r.request().method()==='POST');
    if(mobile)await touch('touchEnd');else await page.mouse.up();
    assert.equal((await lastWrite).status(),200);
    const promoted=[third.at(-1),...third.slice(0,-1)];
    assert.deepEqual(posts[6],{taskIds:promoted,version:5});
    assert.deepEqual(await ids(compact),promoted);
    assert.deepEqual(transactions,[]);
    assert.deepEqual(writes,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS received task priorities',mobile?'touch':'mouse');
  }finally{await page.close()}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-sync',
    '--disable-component-update','--host-resolver-rules=MAP * ~NOTFOUND']});
  try{for(const mobile of [false,true])await exercise(browser,mobile)}finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
