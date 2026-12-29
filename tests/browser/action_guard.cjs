// Exercise the shared guard using native Chrome form activation and the application's real transport.
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require('playwright');
const script = name => path.resolve(__dirname, '../../js', name);

async function exercise(page) {
  await page.setContent(`<form id="request"><input id="reason" required><button id="submitRequest">Save</button></form>
    <button id="other">Independent action</button><button id="later">Action with preparation</button>
    <button id="readAction">Read details</button>`);
  await page.addScriptTag({path:script('action-guard.js')});
  await page.addScriptTag({path:script('api-client.js')});
  await page.evaluate(() => {
    window.API_BASE_URL = 'https://fixture.invalid/api';
    window.writes = [];
    window.fetch = url => new Promise(resolve => writes.push({url, finish(status = 200) {
      resolve(new Response(JSON.stringify({success:status === 200, data:{}}), {status}));
    }}));
    window.write = name => MoshApi.request('/' + name, {method:'POST', body:{}}).catch(() => {});
    request.onsubmit = event => { event.preventDefault(); write('form'); };
    other.onclick = () => write('independent');
    readAction.onclick = () => MoshApi.request('/details');
    later.onclick = () => MoshActionGuard.run('prepared', async () => {
      await new Promise(resolve => { window.finishPreparation = resolve; });
      await write('prepared');
    }, later);
  });
  const count = suffix => page.evaluate(suffix => writes.filter(op => op.url.endsWith('/' + suffix)).length, suffix);
  const settle = (name, status = 200) => page.evaluate(([name, status]) =>
    writes.filter(op => op.url.endsWith('/' + name)).at(-1).finish(status), [name, status]);
  const unlocked = selector => page.waitForFunction(selector =>
    !document.querySelector(selector).hasAttribute('data-mosh-action-pending'), selector);

  await page.click('#submitRequest');
  assert.equal(await count('form'), 0, 'native validation should allow correction before sending');
  await page.fill('#reason', 'supplies');
  await page.press('#reason', 'Enter');
  await page.evaluate(() => { submitRequest.click(); request.requestSubmit(); });
  await page.press('#reason', 'Enter');
  assert.equal(await count('form'), 1);
  assert.equal(await page.getAttribute('#submitRequest', 'aria-busy'), 'true');
  await page.evaluate(() => { other.click(); other.click(); });
  assert.equal(await count('independent'), 1, 'another control has its own lock');
  await settle('form', 503);
  await unlocked('#request');
  assert.equal(await page.getAttribute('#submitRequest', 'aria-busy'), null);
  await page.click('#submitRequest');
  assert.equal(await count('form'), 2, 'failure permits a retry');
  await settle('form');
  await unlocked('#request');
  await settle('independent');
  await page.evaluate(() => { readAction.click(); readAction.click(); });
  assert.equal(await count('details'), 1);
  await settle('details');
  await unlocked('#readAction');

  // An auxiliary write from a submitter click must preserve its native default form submission.
  await page.evaluate(() => { submitRequest.onclick = () => { write('click-write'); }; submitRequest.click(); });
  assert.equal(await count('click-write'), 1);
  assert.equal(await count('form'), 3);
  await settle('click-write');
  await page.evaluate(() => { request.requestSubmit(); submitRequest.click(); });
  assert.equal(await count('form'), 3, 'the form remains locked until both writes settle');
  await settle('form');
  await unlocked('#request');

  await page.evaluate(() => { later.click(); later.click(); finishPreparation(); });
  assert.equal(await count('prepared'), 1);
  await page.evaluate(() => later.click());
  assert.equal(await count('prepared'), 1);
  await settle('prepared');
  await unlocked('#later');
  await page.evaluate(() => { later.click(); finishPreparation(); });
  assert.equal(await count('prepared'), 2);
  await settle('prepared');
  await unlocked('#later');
}

(async () => {
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true});
  try { await exercise(await browser.newPage({offline:true})); console.log('PASS native submit, concurrent actions, retry and preparation'); }
  finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
