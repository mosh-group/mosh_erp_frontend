// Exercise the dashboard and local prayer alarm settings in isolated browser contexts.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const {setup, origin} = require('./manager_distribution.cjs');
const release=process.env.MOSH_TEST_FRONTEND_RELEASE;

async function check(browser, width) {
  const mobile = width < 600;
  const page = await browser.newPage({offline:true, serviceWorkers:'block', isMobile:mobile, hasTouch:mobile,
    viewport:{width, height:mobile ? 844 : 900}, timezoneId:'America/New_York'});
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    const {writes} = await setup(page);
    if (release) {
      // Keep the synthetic sign-in and API. Use the release manifest and audio as shipped.
      await page.route(url=>url.origin===origin && (url.pathname==='/api-map.json' ||
        /^\/vendor\/prayer-[a-zA-Z0-9-]+\.txt$/.test(url.pathname)), route=>
        route.fulfill({path:path.join(release, new URL(route.request().url()).pathname)}));
    }
    // Observe the actual media element, including audio created outside the document.
    await page.addInitScript(() => {
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        if (this instanceof HTMLAudioElement) {
          window.previewAudio = this;
          window.plays=(window.plays||0)+1;
        }
        return play.call(this);
      };
    });
    const dialog = page.locator('#moshPrayerSchedule');
    const prayer = name => dialog.locator('[data-alarm-prayer="'+name+'"]');
    const lead = minutes => dialog.locator('[data-lead="'+minutes+'"]');
    const sound = event => dialog.locator('select[data-alarm-sound="'+event+'"]');
    const pressed = minutes => lead(minutes).getAttribute('aria-pressed');
    const checkAudio = async file => {
      if (release) {
        const original=fs.readFileSync(path.resolve(__dirname,'../../vendor/prayer',file));
        const actual=await page.evaluate(()=>window.previewAudio.currentSrc);
        assert.ok(actual==='data:audio/mpeg;base64,'+original.toString('base64'),file+' matches source');
        return;
      }
      const url = new URL(await page.evaluate(() => window.previewAudio.currentSrc));
      assert.equal(url.origin + url.pathname, origin + '/vendor/prayer/' + file);
    };
    const preview = async (event, file) => {
      await dialog.locator('[data-alarm-preview="'+event+'"]').click();
      await page.waitForFunction(() => window.previewAudio?.currentTime > 0 && !window.previewAudio.paused);
      await checkAudio(file);
      await page.locator('[data-alarm-stop]').click();
      await page.waitForFunction(() => window.previewAudio.paused);
    };
    const open = async () => {
      await page.waitForFunction(() => window.MoshApi?.user && !document.getElementById('moshEntry36'));
      await page.locator('#moshPrayerClock').click();
      await dialog.waitFor();
      await prayer('dhuhr').click();
    };
    const fits = async () => assert.ok(await dialog.evaluate(el => {
      const box = el.getBoundingClientRect();
      return box.left >= -1 && box.right <= innerWidth + 1 &&
        [el, el.querySelector('.r19-dialog-body'), el.querySelector('table')].every(n => n.scrollWidth <= n.clientWidth + 1);
    }), 'prayer settings fit at '+width+'px');

    await page.goto(origin);
    await open();
    assert.equal(await dialog.locator('[data-alarm-prayer]').count(), 5);
    for (const minutes of [15, 5]) {
      assert.equal(await pressed(minutes), 'false');
      await lead(minutes).click();
      assert.equal(await pressed(minutes), 'true');
    }
    for (const event of ['before-15', 'before-5', 'start', 'ending']) {
      assert.equal(await sound(event).inputValue(), 'chime');
    }
    await sound('before-15').selectOption('adhan');
    await sound('before-5').selectOption('silent');
    await sound('start').selectOption('full');
    await sound('ending').selectOption('silent');
    await dialog.locator('[data-alarm-minutes]').fill('٦١');
    await dialog.locator('[data-alarm-add]').click();
    assert.equal(await sound('before-61').count(),0);
    await dialog.locator('[data-alarm-minutes]').fill('٧');
    await dialog.locator('[data-alarm-add]').click();
    assert.equal(await sound('before-7').inputValue(), 'chime');
    for (const event of ['before-15', 'before-7', 'before-5', 'start', 'ending']) {
      assert.deepEqual(await sound(event).locator('option').evaluateAll(nodes => nodes.map(n => n.value).sort()),
        ['adhan', 'chime', 'full', 'silent', 'voice']);
    }
    await fits();

    await preview('before-15', 'makkah.mp3');
    for (const [event, file] of [
      ['before-15', 'voice/before-15-dhuhr.mp3'],
      ['start', 'voice/dhuhr.mp3'],
      ['before-7', 'voice/before.mp3']
    ]) {
      const previous = await sound(event).inputValue();
      await sound(event).selectOption('voice');
      await preview(event, file);
      await sound(event).selectOption(previous);
    }
    await lead(10).click();
    await sound('before-10').selectOption('voice');
    await prayer('fajr').click();
    for (const minutes of [15, 5]) assert.equal(await pressed(minutes), 'false');
    for (const event of ['start', 'ending']) assert.equal(await sound(event).inputValue(), 'chime');
    assert.equal(await sound('before-7').count(), 0);

    await dialog.locator('[data-r19-close]').click();
    await dialog.waitFor({state:'hidden'});
    await page.reload();
    await open();
    await fits();
    for (const minutes of [15, 5]) assert.equal(await pressed(minutes), 'true');
    assert.equal(await sound('before-15').inputValue(), 'adhan');
    assert.equal(await sound('before-5').inputValue(), 'silent');
    assert.equal(await sound('before-7').inputValue(), 'chime');
    assert.equal(await sound('before-10').inputValue(), 'voice');
    assert.equal(await sound('start').inputValue(), 'full');
    assert.equal(await sound('ending').inputValue(), 'silent');
    const start = Number(await prayer('dhuhr').locator('xpath=ancestor::tr').getAttribute('data-prayer-start'));
    const at = minutes => page.evaluate(ms=>{
      window.MoshApi.serverNow=()=>ms;
      window.dispatchEvent(new Event('focus'));
    },start-minutes*60000);
    await at(15);
    await page.waitForFunction(()=>window.previewAudio?.currentTime>0 && !window.previewAudio.paused);
    await checkAudio('makkah.mp3');
    await page.locator('[data-alarm-stop]').click();
    await at(15);
    await at(10);
    await page.waitForFunction(()=>window.previewAudio?.currentTime>0 && !window.previewAudio.paused);
    await checkAudio('voice/before-10-dhuhr.mp3');
    assert.ok(await page.evaluate(() => document.querySelector('#r19Toast').getBoundingClientRect().bottom
      <= document.querySelector('[data-alarm-stop]').getBoundingClientRect().top), 'stop button clears the prayer message');
    await page.locator('[data-alarm-stop]').click();
    await at(10);
    await at(5);
    await page.waitForFunction(()=>document.getElementById('r19Toast')?.textContent.includes('5 دقائق'));
    assert.equal(await page.evaluate(()=>window.plays),2);
    await at(0);
    await page.waitForFunction(()=>window.previewAudio?.currentTime>0 && window.previewAudio.duration>170);
    await checkAudio('makkah-full.mp3');
    await dialog.locator('[data-r19-close]').click();
    await page.locator('[data-alarm-stop]').click();
    assert.ok(await page.evaluate(()=>window.previewAudio.paused));
    await open();
    await lead(15).click();
    assert.equal(await pressed(15), 'false');
    assert.equal(await pressed(5), 'true');
    assert.deepEqual(writes, []);
    assert.deepEqual(errors, []);
    console.log('PASS prayer alarms', width);
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({channel:'chrome', headless:true, args:['--mute-audio',
    '--disable-background-networking','--disable-sync','--disable-component-update','--host-resolver-rules=MAP * ~NOTFOUND']});
  try { for (const width of [1440, 390]) await check(browser, width); } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
