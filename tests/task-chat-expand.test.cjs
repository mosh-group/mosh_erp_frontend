'use strict';
// Standalone, offline browser regression checks. Run with Playwright + Chromium.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
let chromium;
try { ({ chromium } = require('playwright')); } catch (err) {
  if (err.code !== 'MODULE_NOT_FOUND') throw err;
}

const sample = `<style>
.task-running-thread {width:280px;height:148px;overflow:auto}
.mt3-full-chat .task-running-thread {width:min(96vw,600px);height:440px}
</style>
<div id="emp47TaskOverlay" class="show"><div role="dialog"><section class="mw08-workspace">
<section class="r34-chat" data-chat34-task="A">
<div class="r34-chat-toolbar"><button data-chat34="refresh">Refresh</button></div>
<div class="task-running-thread">${Array.from({length:70}, (_,i) =>
  '<article data-message34="'+i+'">' + 'Test message 123 '.repeat(9) + '</article>').join('')}</div>
<textarea data-text34></textarea><input type="file" data-file34>
</section></section></div></div>`;

const browserPath = process.env.CHROMIUM_PATH || process.env.MOSH_CHROME;
const unavailable = !chromium ? 'Playwright not installed' :
  !browserPath && !fs.existsSync(chromium.executablePath()) && 'Set CHROMIUM_PATH or install Playwright Chromium';
test('expand and restore the existing task chat', { skip: unavailable }, async t => {
  const browser = await chromium.launch({executablePath:browserPath});
  t.after(() => browser.close());
  for (const width of [1240,390]) {
    await t.test('width ' + width, async () => {
      const page = await browser.newPage({viewport:{width,height:800}});
      await page.setContent(sample);
      await page.addScriptTag({path:path.join(__dirname,'../js/task-chat-expand.js')});
      await page.evaluate(() => {
        const root = document.querySelector('.mw08-workspace');
        window.originalChat = root.querySelector('.r34-chat').outerHTML;
        const task = {id:'A', taskNo:'241', title:'<em>اسم المهمة</em>'};
        for (let i=0;i<3;i++) MoshTaskExpand.mount(root, task);
        document.addEventListener('keydown', e => { if (e.key === 'Escape') window.closedTask = true; });
      });
      const button = page.locator('.mt3-expand');
      const feed = page.locator('.task-running-thread');
      assert.equal(await button.count(), 1);
      await page.locator('textarea').fill('رسالة لم ترسل');
      await page.locator('[data-file34]').setInputFiles({name:'draft.txt',mimeType:'text/plain',buffer:Buffer.from('draft')});
      const first = () => feed.evaluate(f => [...f.children].find(r =>
        r.getBoundingClientRect().bottom > f.getBoundingClientRect().top).dataset.message34);
      const top = await feed.evaluate(f => f.scrollTop=790);
      const before = await first();
      await button.click();
      assert.equal(await first(),before);
      await page.locator('[data-chat34=refresh]').focus();
      await page.keyboard.press('Shift+Tab');
      assert(await page.locator('[data-file34]').evaluate(el=>el===document.activeElement));
      await page.keyboard.press('Tab');
      assert(await page.locator('[data-chat34=refresh]').evaluate(el=>el===document.activeElement));
      assert.equal(await button.getAttribute('aria-expanded'),'true');
      assert.equal(await page.locator('.mt3-chat-title strong').innerText(),'<em>اسم المهمة</em>');
      assert.match(await page.locator('.mt3-chat-title small').innerText(),/241/);
      await page.keyboard.press('Escape');
      assert.equal(await feed.evaluate(f=>f.scrollTop),top);
      assert.equal(await page.evaluate(()=>!!window.closedTask),false);
      assert.equal(await button.getAttribute('aria-expanded'),'false');
      assert.equal(await page.locator('textarea').inputValue(),'رسالة لم ترسل');
      assert.equal(await page.locator('[data-file34]').evaluate(e=>e.files[0]?.name),'draft.txt');
      await feed.evaluate(f=>f.scrollTop=f.scrollHeight);
      await button.click();
      assert(await feed.evaluate(f=>f.scrollHeight-f.scrollTop===f.clientHeight));
      await page.evaluate(() => {
        const section=document.querySelector('.r34-chat');
        section.outerHTML=window.originalChat;
      });
      assert.equal(await button.getAttribute('aria-expanded'),'true');
      await button.click();
      assert.equal(await page.locator('.mt3-full').count(),0);
      await page.keyboard.press('Escape');
      assert.equal(await page.evaluate(()=>window.closedTask),true);
      await page.close();
    });
  }
});

test('R34 resize, redraw, permission changes and attachment preview', {skip:unavailable}, async t => {
  const browser = await chromium.launch({executablePath:browserPath});
  t.after(() => browser.close());
  const page = await browser.newPage({viewport:{width:1240,height:800}});
  page.setDefaultTimeout(3500);
  await page.setContent(sample);
  await page.evaluate(() => {
    const root = document.querySelector('.mw08-workspace');
    root.classList.add('mt3');
    root.replaceChildren();
    const task = {
      id:'241',title:'إعلان الإطلاق',status:'in_progress',
      workChat:Array.from({length:75},(_,i)=>({id:'m'+i,byId:'other',by:'المدير',text:'تجهيز التصميم '.repeat(13)}))
    };
    window.state = {salesTasks:[task]};
    window.canPost = true;
    window.Mosh34 = {
      E: value=>String(value??''),owner:()=> 'me',uid:()=> 'upload',snapshot:()=> 'me',guard(){},
      $:(q,p=document)=>p.querySelector(q),$$:(q,p=document)=>Array.from(p.querySelectorAll(q)),
      stamp:String,size:String,busy(){},accept(){},
      request:async()=>({task,canPost:window.canPost,canAttach:window.canPost})
    };
  });
  for (const script of ['r34-chat.js','task-chat-expand.js']) {
    await page.addScriptTag({path:path.join(__dirname,'../js',script)});
  }
  await page.evaluate(() => {
    document.querySelector('.mw08-workspace').innerHTML=MoshChat34.html(state.salesTasks[0]);
  });
  const field=page.locator('[data-text34]'), button=page.locator('.mt3-expand');
  await field.waitFor();
  await page.evaluate(()=>MoshTaskExpand.mount(document.querySelector('.mw08-workspace'),state.salesTasks[0]));
  await field.fill('قيد الكتابة');
  await page.locator('[data-file34]').setInputFiles({name:'test.txt',mimeType:'text/plain',buffer:Buffer.from('attachment')});
  const frame=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
  const feed=page.locator('.task-running-thread');
  const current=()=>feed.evaluate(f=>[...f.children].find(row=>row.getBoundingClientRect().bottom>f.getBoundingClientRect().top)?.dataset.message34);
  await feed.evaluate(f=>f.scrollTop=1400);
  await frame();
  const before=await current();
  await button.click();
  await frame();
  assert.equal(await current(),before);
  assert.match(await page.locator('.mt3-chat-title small').innerText(), /241/);
  await page.evaluate(()=>{const d=document.createElement('dialog');document.body.append(d);d.showModal();});
  await page.keyboard.press('Escape');
  assert.equal(await button.getAttribute('aria-expanded'),'true');
  await page.keyboard.press('Escape');
  await frame();
  assert.equal(await current(),before);
  assert.equal(await field.inputValue(),'قيد الكتابة');
  assert.equal(await page.evaluate(()=>MoshChat34.inspect('241').files),1);
  await button.click();
  await page.evaluate(async()=>{window.canPost=false;await MoshChat34.refresh('241');});
  await frame();
  assert.equal(await button.getAttribute('aria-expanded'),'true');
  assert.equal(await field.count(),0);
  assert.equal(await page.locator('[data-chat34="send"],[data-file34]').count(),0);
  await page.evaluate(()=>{document.documentElement.lang='en';document.dispatchEvent(new Event('mosh:interface-language'));});
  assert.equal(await button.getAttribute('aria-label'),'Restore chat');
  await page.evaluate(()=>document.dispatchEvent(new Event('mosh:session-expired')));
  assert.equal(await page.locator('.mt3-full').count(),0);
});
