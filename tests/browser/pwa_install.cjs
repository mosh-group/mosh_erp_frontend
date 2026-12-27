// Offline, synthetic accounts. No OS installation or production access.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup, origin} = require('./manager_distribution.cjs');
const manifest = require('../../api-map.json');

async function check(browser, role, width, ua, standalone = false) {
  const page = await browser.newPage({offline:true, serviceWorkers:'block', userAgent:ua, viewport:{width,height:800}});
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await setup(page, ({user,state}) => {
    user.isRoot = role === 'admin';
    user.roleId = 'role_' + role;
    if (role === 'employee') {
      user.taskScope = 'mine';
      state.departmentManagers = {};
    }
  });
  await page.addInitScript(installed => {
    if (installed) Object.defineProperty(navigator, 'standalone', {value:true});
    window.calls = [];
    window.offer = outcome => {
      const event = new Event('beforeinstallprompt', {cancelable:true});
      event.prompt = async () => {
        window.calls.push({outcome, active:navigator.userActivation.isActive});
        if (outcome === 'error') throw Error('Expired');
        return {outcome};
      };
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
  }, standalone);
  await page.goto(origin);
  const more = page.locator('#topMoreBtn');
  const button = page.locator('#topPreferences #moshInstall');
  const help = page.locator('#moshInstallHelp');
  await more.waitFor();
  await more.click();
  await page.locator('#topAccount').waitFor();
  assert.equal(await page.locator('#moshInstall').count(), 1);
  assert.equal(await button.isVisible(), !standalone);
  if (ua?.includes('Android')) {
    await button.click();
    await help.waitFor();
    assert.match(await help.innerText(), /كروم/);
    assert.match(await help.innerText(), /الشاشة الرئيسية/);
    await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
    await help.waitFor({state:'hidden'});
    await more.click();
    assert.equal(await button.isVisible(), false);
  } else if (!standalone) {
    assert.equal((await button.textContent()).trim(), 'تثبيت التطبيق');
    if (process.env.MOSH_PWA_PREVIEW) await page.locator('#topAccount').screenshot({path:process.env.MOSH_PWA_PREVIEW+'/'+role+'.png'});
    if (role === 'manager') {
      assert.equal(await page.evaluate(() => offer('dismissed')), true);
      await button.click();
      assert.deepEqual(await page.evaluate(() => calls), [{outcome:'dismissed', active:true}]);
      assert.equal(await help.isVisible(), false);
      await more.click();
    }
    await button.click();
    await help.waitFor();
    assert.equal(await page.locator('#topAccount').isVisible(),false);
    assert.match(await help.innerText(), role==='employee' ? /الشاشة الرئيسية/ : role==='admin' ? /Dock/ : /شريط العنوان/);
    const bounds = await help.boundingBox();
    assert.ok(bounds.x>=0 && bounds.x+bounds.width <= width+1);
    if (process.env.MOSH_PWA_PREVIEW) await help.screenshot({path:process.env.MOSH_PWA_PREVIEW+'/'+role+'-help.png'});
    await page.keyboard.press('Escape');
    await help.waitFor({state:'hidden'});
    await more.click();
    assert.equal(await page.evaluate(() => offer('error')), true);
    await button.click();
    await help.waitFor();
    assert.equal(await page.evaluate(() => offer('accepted')), true);
    await page.locator('#moshInstallNow').click();
    await help.waitFor({state:'hidden'});
    assert.deepEqual(await page.evaluate(() => calls.slice(-2)), [{outcome:'error', active:true}, {outcome:'accepted', active:true}]);
    await more.click();
    assert.equal(await button.isVisible(), false);
  }
  assert.deepEqual(errors, []);
  await page.close();
}

(async () => {
  assert.equal(manifest.display, 'standalone');
  assert.equal(new URL(manifest.id, origin).href, new URL(manifest.start_url, origin).href);
  for (const size of [192,512]) {
    const icon = manifest.icons.find(i => i.sizes === size+'x'+size && i.type === 'image/png');
    const png = Buffer.from(icon.src.split(',')[1],'base64');
    assert.equal(png.readUInt32BE(16),size);
    assert.equal(png.readUInt32BE(20),size);
  }
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome', headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    await check(browser, 'manager', 1360);
    await check(browser, 'employee', 360, 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1');
    await check(browser, 'admin', 1280, 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15');
    await check(browser, 'employee', 320, 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/135.0.0.0 Mobile Safari/537.36');
    await check(browser, 'employee', 390, undefined, true);
    console.log('PASS install in More, all roles, mobile, manual help, retry, standalone and icon dimensions.');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
