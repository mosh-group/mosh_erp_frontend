// Offline R24 report test with isolated API responses and a temporary browser profile.
const assert = require('node:assert/strict');
const path = require('node:path');
let playwright;
try { playwright = require('playwright'); }
catch { playwright = require(path.resolve(path.dirname(process.execPath), '../node_modules/playwright')); }

async function main() {
  const browser = await playwright.chromium.launch({
    channel: process.env.MOSH_TEST_BROWSER || 'chrome', headless: true,
    args: ['--disable-background-networking', '--disable-component-update', '--disable-sync',
      '--no-first-run', '--host-resolver-rules=MAP * ~NOTFOUND']
  });
  try {
    const page = await browser.newPage({offline: true});
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setContent('<main id="adminApp" class="active"></main>');
    await page.addStyleTag({path: path.resolve(__dirname, '../../css/r24-admin.css')});
    await page.evaluate(() => {
      window.open = () => ({
        document: {write: html => {window.printed = html;}, close() {}}, focus() {}, print() {}
      });
      window.MoshApi = {
        user: {id: 'root', isRoot: true},
        async request(url, options) {
          if (url === '/r24/admin/overview') return {totals: {}};
          if (url === '/r24/admin/presets') {
            if (options?.method === 'POST') window.preset = {...options.body, id: '1'};
            return {items: window.preset ? {1: window.preset} : {}};
          }
          if (url.startsWith('/r24/admin/reports?')) {
            window.filters = Object.fromEntries(new URLSearchParams(url.split('?')[1]));
            return {type: window.filters.type, count: 1, columns: ['الموظف', 'المهمة', 'المدة المتواصلة'],
              rows: [['أحمد', 'تقرير <تجريبي>', '08:10:30']]};
          }
          throw new Error(url);
        }
      };
    });
    await page.addScriptTag({path: path.resolve(__dirname, '../../js/mosh-language.js')});
    await page.addScriptTag({path: path.resolve(__dirname, '../../js/r24-admin.js')});
    await page.click('[data-r24="tools"]');
    await page.click('[data-r24="go"][data-view="reports"]');
    const type = page.locator('[data-r24-submit="report"] select[name="type"]');
    const hint = page.locator('#r24PrimaryPeriodHint');
    assert.equal(await type.inputValue(), 'tasks');
    assert.equal(await hint.isVisible(), false);
    await type.selectOption('long-primary');
    assert.equal(await hint.isVisible(), true);
    assert.match(await hint.innerText(), /تاريخ تجاوز/);
    await page.fill('[name="employeeId"]', 'EMP/7');
    await page.fill('[name="from"]', '2026-09-29');
    await page.click('[data-r24="preset-form"]');
    await page.fill('[data-r24-submit="preset"] [name="name"]', 'مهام طويلة');
    await page.click('[data-r24-submit="preset"] [type="submit"]');
    await type.selectOption('tasks');
    assert.equal(await hint.isVisible(), false);
    await page.click('[data-r24="preset-load"]');
    assert.equal(await type.inputValue(), 'long-primary');
    assert.equal(await hint.isVisible(), true);
    await page.click('[data-r24-submit="report"] [type="submit"]');
    await page.waitForSelector('[data-r24="report-csv"]');
    assert.deepEqual(await page.evaluate(() => window.filters),
      {type: 'long-primary', employeeId: 'EMP/7', from: '2026-09-29'});
    assert.match(await page.locator('tbody').innerText(), /تقرير <تجريبي>/);
    const [download] = await Promise.all([
      page.waitForEvent('download'), page.click('[data-r24="report-csv"]')
    ]);
    let csv = '';
    for await (const chunk of await download.createReadStream()) csv += chunk;
    assert.match(csv, /08:10:30/);
    await page.click('[data-r24="report-print"]');
    const html = await page.evaluate(() => window.printed);
    assert.match(html, /<h1>[^<]*٨ ساعات متواصلة/);
    assert.match(html, /08:10:30/);
    assert.deepEqual(errors, []);
    console.log('R24 long primary report filters, preset, CSV and print passed');
  } finally {
    await browser.close();
  }
}

main().catch(error => {console.error(error); process.exitCode = 1;});
