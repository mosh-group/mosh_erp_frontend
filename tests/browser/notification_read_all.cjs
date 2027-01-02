// Exercise the real strip, bell and notification center against an offline inbox.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup,origin} = require('./manager_distribution.cjs');

const endpoint = '/api/r19/notifications';
const notice = (i,fields={}) => ({
  id:'N19-'+i.toString(16).padStart(64,'0'), recipientIds:['M'], type:'announcement',
  title:'إشعار '+i, body:'للتذكير', source:'الإدارة', sourceId:String(i),
  createdAt:new Date(Date.UTC(2026,1,1,12,i)).toISOString(), ...fields
});
const task = {type:'task',taskId:'queue',taskEvent:'update',customer:'شركة النجمة',taskNumber:'TASK/42'};
const readAt = '2026-02-02T12:00:00Z';
const button = '[data-r19-alert-action="ack-all"]';

async function readable(control) {
  await control.waitFor();
  assert.ok(await control.evaluate(el => {
    const box = el.getBoundingClientRect();
    return box.left >= -1 && box.right <= innerWidth+1 && el.scrollWidth <= el.clientWidth+1;
  }), 'Read action should fit on screen without clipping');
}

(async () => {
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
    args:['--disable-background-networking','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND']});
  try {
    const page = await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1440,height:900}});
    page.setDefaultTimeout(10000);
    const errors = [], requests = [];
    page.on('pageerror',e=>errors.push(e.message));
    const {writes} = await setup(page, ({user}) => { user.globalOverrides={notifications:true}; });
    const announcements = Array.from({length:11},(_,i)=>notice(i+1));
    const grouped = [notice(12,task),notice(13,task)];
    const items = [...announcements,...grouped,notice(14,{...task,readAt})];
    const late = notice(15);
    const inbox = () => ({items,unread:items.filter(n=>!n.readAt).length,_version:1+requests.length});
    const gate = Promise.withResolvers();
    await page.route(url=>url.pathname===endpoint || url.pathname.startsWith(endpoint+'/'),async route=>{
      const req = route.request(), path = new URL(req.url()).pathname;
      const ok = data=>route.fulfill({json:{success:true,data}});
      if (req.method()==='GET' && path===endpoint) return ok(inbox());
      assert.equal(path,endpoint+'/acknowledge-all');
      assert.equal(req.method(),'POST');
      const body = req.postDataJSON();
      assert.ok(body.requestId && body.ids.length);
      requests.push(body);
      if (requests.length===1) await gate.promise;
      if (requests.length===2) items.push(late);
      if (requests.length===3) return route.fulfill({status:422,json:{success:false,message:'تعذّر الحفظ'}});
      for (const item of items) if (body.ids.includes(item.id)) item.readAt=readAt;
      return ok({inbox:inbox()});
    });
    const strip = page.locator('#moshNoticeStrip52 '+button);
    const bell = page.locator('.top-actions [data-r19-bell]');
    const center = page.locator('#r19Alerts');
    const mark = center.locator(button);
    const search = center.locator('#r19AlertSearch');
    const type = center.locator('#r19AlertType');
    const waitCount = n => page.waitForFunction(n=>window.MoshAlerts19?.unread()===n,n);
    const ids = rows=>rows.map(n=>n.id).sort();
    await page.goto(origin);
    await waitCount(13);
    await readable(strip);
    const list = page.locator('#moshNoticeStrip52 .r19-notice-list');
    const displayed = list.locator('button[data-r19-alert-open]');
    const toggle = page.locator('#moshNoticeStrip52 .r19-notice-toggle');
    await readable(toggle);
    assert.equal(await toggle.getAttribute('aria-expanded'),'false');
    assert.equal(await toggle.getAttribute('aria-controls'),await list.getAttribute('id'));
    assert.equal(await list.isVisible(),false);
    assert.match(await toggle.innerText(),/13/);
    await toggle.click();
    await list.waitFor();
    assert.equal(await toggle.getAttribute('aria-expanded'),'true');
    await toggle.press('Space');
    await list.waitFor({state:'hidden'});
    assert.equal(await toggle.getAttribute('aria-expanded'),'false');
    assert.equal(requests.length,0);
    await toggle.press('Enter');
    await list.waitFor();
    assert.deepEqual((await displayed.evaluateAll(nodes=>nodes.map(n=>n.dataset.r19AlertOpen))).sort(),ids([...announcements,...grouped]));
    assert.ok(await list.evaluate(el=>el.scrollHeight>el.clientHeight && el.scrollWidth<=el.clientWidth+1));
    await displayed.last().scrollIntoViewIfNeeded();
    assert.ok(await list.evaluate(el=>el.scrollTop>0));
    await list.evaluate(el=>el.scrollTop=0);
    await bell.click();
    await readable(mark);
    assert.match(await mark.innerText(),/تحديد الكل كمقروء/);
    await type.selectOption('task');
    assert.match(await mark.innerText(),/تحديد النتائج كمقروءة/);
    await page.keyboard.press('Escape');
    await center.waitFor({state:'hidden'});
    await page.locator('#moshNoticeStrip52 [data-r19-alert-action="all"]').click();
    assert.equal(await type.inputValue(),'all','View all resets any previous type filter');
    await center.locator('[data-r19-alert-tab="unread"]').click();
    await search.fill('النجمة');
    assert.match(await mark.innerText(),/تحديد النتائج كمقروءة/);
    assert.equal(await center.locator('.r19-alert-client-task .is-unread').count(),2);
    const posted = page.waitForRequest(r=>r.url().endsWith('/acknowledge-all'));
    await mark.evaluate(el=>{el.click();el.click();});
    await posted;
    gate.resolve();
    await waitCount(11);
    await mark.waitFor({state:'hidden'});
    assert.equal(requests.length,1);
    assert.equal(await displayed.count(),11);
    assert.equal(await toggle.getAttribute('aria-expanded'),'true','An inbox update preserves the open list');
    assert.deepEqual(requests[0].ids.sort(),ids(grouped));
    await search.clear();
    await center.locator('[data-r19-alert-action="next"]').click();
    assert.equal(await center.locator('.r19-alert-row.is-unread').count(),1);
    await page.setViewportSize({width:390,height:780});
    await readable(mark);
    await mark.click();
    await waitCount(1);
    assert.equal(await displayed.count(),1);
    assert.deepEqual(requests[1].ids.sort(),ids(announcements),'All pages, excluding the new arrival');
    await center.locator('[data-r19-alert-open="'+late.id+'"]').first().waitFor();
    await center.locator('[data-r19-alert-tab="archive"]').click();
    assert.equal(await mark.isVisible(),false);
    assert.equal(await center.locator('[data-r19-alert-tab="archive"] b').innerText(),'14');
    await page.keyboard.press('Escape');
    await center.waitFor({state:'hidden'});
    assert.equal(await bell.locator('.r19-bell-count').innerText(),'1');
    const closePopup = page.locator('#r19IncomingPopup .r19-popup-close');
    if (await closePopup.isVisible()) await closePopup.click();
    await readable(toggle);
    await toggle.click();
    assert.equal(await list.isVisible(),false);
    assert.equal(await bell.locator('.r19-bell-count').innerText(),'1');
    await readable(strip);
    const failed = page.waitForResponse(r=>r.url().endsWith('/acknowledge-all') && r.status()===422);
    await strip.click();
    await failed;
    await page.locator('#moshNoticeStrip52 '+button+':enabled').waitFor();
    assert.equal(await displayed.count(),1,'An unsuccessful save must keep the notification on the dashboard');
    assert.equal(await bell.locator('.r19-bell-count').innerText(),'1');
    await strip.click();
    await waitCount(0);
    await strip.waitFor({state:'hidden'});
    assert.equal(await displayed.count(),0);
    assert.equal(await toggle.count(),0);
    assert.deepEqual(requests[2].ids,[late.id]);
    assert.deepEqual(requests[3],requests[2],'Retry the same receipt without duplicating it');
    await page.reload();
    await page.waitForFunction(()=>window.MoshAlerts19?.rows().length===15);
    assert.equal(await page.evaluate(()=>MoshAlerts19.unread()),0);
    assert.equal(await bell.locator('.r19-bell-count').isVisible(),false);
    assert.equal(await strip.isVisible(),false);
    assert.equal(requests.length,4);
    assert.deepEqual(writes,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS: grouped, filtered and multi-page acknowledgments, double click, late arrival, mobile, archive and reload');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
