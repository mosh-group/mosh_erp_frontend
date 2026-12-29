// Exercise the real chat composers and request IDs against an offline fixture.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {fixture} = require('./chat_file_drop.cjs');

async function exerciseTask(browser) {
  const page = await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1366,height:900}});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    const {sends} = await fixture(page);
    await page.evaluate(() => MoshEmployeeTaskOverlay47.open('drop'));
    const composer = page.locator('#emp47TaskStage .r34-chat');
    const entry = composer.locator('[data-text34]');
    const send = composer.locator('[data-chat34=send]');
    await entry.waitFor();
    // The task board and its overlay can both render the same task.
    await page.evaluate(() => {
      const panel = document.createElement('div');
      panel.id = 'other-task-view';
      panel.innerHTML = MoshChat34.html(state.salesTasks.find(task => task.id === 'drop'));
      document.body.prepend(panel);
    });
    const other = page.locator('#other-task-view [data-text34]');
    const requests = [];
    let release;
    const delayed = new Promise(resolve => { release = resolve; });
    await page.route('**/api/r34/chat/send', async route => {
      requests.push(route.request().postDataJSON());
      if (requests.length > 1) return route.fallback();
      await delayed;
      return route.fulfill({status:503,json:{success:false,message:'Temporary failure'}});
    });
    await entry.fill('رسالة واحدة');
    assert.equal(await other.inputValue(), 'رسالة واحدة');
    const enter = (field, options = {}) => field.dispatchEvent('keydown', {key:'Enter',bubbles:true,cancelable:true,...options});
    await enter(entry, {repeat:true});
    await enter(entry, {isComposing:true});
    await enter(entry, {shiftKey:true});
    assert.equal(await page.evaluate(() => MoshChat34.inspect('drop').busy), false);
    await Promise.all([page.waitForRequest('**/api/r34/chat/send'),enter(entry)]);
    assert.equal(await send.isDisabled(), true);
    assert.equal(await other.isDisabled(), true);
    await enter(other);
    await send.dispatchEvent('click');
    await page.evaluate(() => MoshChat34.send('drop'));
    assert.equal(requests.length, 1);
    release();
    await page.waitForFunction(() => !MoshChat34.inspect('drop').busy && MoshChat34.inspect('drop').pending);
    assert.equal(await entry.inputValue(), 'رسالة واحدة');
    assert.equal(await send.isEnabled(), true);
    await send.click();
    await page.waitForFunction(() => !MoshChat34.inspect('drop').busy && !MoshChat34.inspect('drop').pending);
    assert.deepEqual(requests[1], requests[0], 'an uncertain write retries the original request ID');
    assert.equal(await entry.inputValue(), '');
    assert.equal(await other.inputValue(), '');
    await enter(other);
    assert.equal(sends.length, 1);
    await entry.fill('رسالة واحدة');
    await enter(entry);
    await page.waitForFunction(() => !MoshChat34.inspect('drop').busy);
    assert.equal(sends.length, 2, 'deliberately retyping the same message is a new send');
    assert.notEqual(sends[0].requestId, sends[1].requestId);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
}

async function exerciseStaff(browser) {
  const page = await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1366,height:900}});
  try {
    const {sends} = await fixture(page);
    await page.evaluate(() => MoshCommunication09.open('chat'));
    await page.locator('[data-sc=thread]').first().click();
    const entry = page.locator('[data-scc-entry]'), send = page.locator('[data-scc=send]');
    const requests = [];
    let release;
    const delayed = new Promise(resolve => { release = resolve; });
    await page.route('**/api/communication/messages', async route => {
      if (route.request().method() !== 'POST') return route.fallback();
      requests.push(route.request().postDataJSON());
      if (requests.length > 1) return route.fallback();
      await delayed;
      return route.fulfill({status:503,json:{success:false,message:'Temporary failure'}});
    });
    await entry.fill('تأكيد الاستلام');
    await Promise.all([page.waitForRequest(request => request.url().endsWith('/communication/messages') &&
      request.method() === 'POST'),entry.press('Enter')]);
    assert.equal(await send.isDisabled(), true);
    await send.dispatchEvent('click');
    await entry.dispatchEvent('keydown', {key:'Enter',bubbles:true,cancelable:true});
    assert.equal(requests.length, 1);
    release();
    await page.waitForFunction(() => !document.querySelector('[data-scc=send]').disabled);
    assert.equal(await entry.inputValue(), 'تأكيد الاستلام');
    await send.click();
    await page.waitForFunction(() => document.querySelector('[data-scc-entry]').value === '');
    assert.deepEqual(requests[1],requests[0]);
    assert.equal(sends.length,1);
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
    args:['--disable-background-networking','--disable-sync']});
  try {
    await exerciseTask(browser);
    await exerciseStaff(browser);
    console.log('Task and staff chat hold repeated sends and retry uncertain writes with the original ID.');
  } finally { await browser.close(); }
})().catch(error => {console.error(error);process.exitCode = 1;});
