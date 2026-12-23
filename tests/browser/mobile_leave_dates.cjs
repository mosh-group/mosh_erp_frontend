// Exercise the real leave form against the existing offline API fixture.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {origin, setup} = require('./manager_distribution.cjs');

async function check(browser, mobile, viewport) {
  const page = await browser.newPage({offline:true, serviceWorkers:'block', viewport,
    isMobile:mobile, hasTouch:mobile});
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.clock.setFixedTime(new Date('2026-12-23T12:00:00Z'));
    await setup(page, boot => {
      const employee = boot.state.staffProfiles.find(p => p.id === boot.user.employeeId);
      Object.assign(employee, {hireDate:'2020-01-01', annualLeaveDays:14});
    });
    await page.goto(origin);
    await page.waitForFunction(() => window.MoshHR14 && !document.getElementById('moshEntry36'));
    await page.evaluate(() => hrProOpenRequestForm('annual_leave', 'self'));
    const form = page.locator('#hrProModalRoot');
    const start = form.locator('.m14-date').filter({has:page.locator('#hrReqStart')}).locator('.m14-date-text');
    const end = form.locator('.m14-date').filter({has:page.locator('#hrReqEnd')}).locator('.m14-date-text');
    await start.waitFor();
    assert.equal(await start.getAttribute('inputmode'), 'numeric');
    await start.fill('');
    await start.pressSequentially('23');
    assert.equal(await start.inputValue(), mobile ? '23/' : '23');
    if (mobile) {
      await start.pressSequentially('12');
      assert.equal(await start.inputValue(), '23/12/');
      await start.pressSequentially('2026');
      assert.equal(await start.inputValue(), '23/12/2026');
    } else {
      await start.pressSequentially('/12/2026');
    }
    await end.focus();
    assert.equal(await form.locator('#hrReqStart').inputValue(), '2026-12-23');
    assert.equal(await start.getAttribute('aria-invalid'), null);
    await end.pressSequentially(mobile ? '24122026' : '24/12/2026');
    await end.press('Tab');
    assert.equal(await form.locator('#hrReqEnd').inputValue(), '2026-12-24');
    assert.equal(await form.locator('#hrReqLeaveDays bdi').textContent(), '2');

    if (mobile) {
      // Deleting an automatic slash must not reinsert it and trap the cursor.
      await start.fill('');
      await start.pressSequentially('23');
      await start.press('Backspace');
      assert.equal(await start.inputValue(), '23');
      await start.press('Backspace');
      assert.equal(await start.inputValue(), '2');
      await start.pressSequentially('4122026');
      await start.press('Tab');
      assert.equal(await form.locator('#hrReqStart').inputValue(), '2026-12-24');

      // Pasted numbers, explicit separators and Arabic digits keep the same date.
      for (const text of ['25122026', '٢٥١٢٢٠٢٦', '۲۵۱۲۲۰۲۶', '25/12/2026', '1/1/2027', '2027-01-01']) {
        await start.fill(text);
        await start.press('Tab');
        assert.equal(await start.getAttribute('aria-invalid'), null, text);
        assert.equal(await form.locator('#hrReqStart').inputValue(), text.includes('2027') ? '2027-01-01' : '2026-12-25');
      }
      await start.fill('');
      await start.pressSequentially('25/12/2026');
      assert.equal(await start.inputValue(), '25/12/2026');
      await start.press('Tab');
      assert.equal(await form.locator('#hrReqStart').inputValue(), '2026-12-25');
      await start.fill('31/12/2026');
      await start.evaluate(input => input.setSelectionRange(0, 2));
      await start.pressSequentially('26');
      await start.press('Tab');
      assert.equal(await form.locator('#hrReqStart').inputValue(), '2026-12-26');

      // Date validity and the existing minimum date still apply.
      for (const text of ['31112026', '22122026']) {
        await start.fill(text);
        await start.press('Tab');
        assert.equal(await start.getAttribute('aria-invalid'), 'true', text);
      }
      await start.fill('');
      await start.pressSequentially('27122026');
      await start.press('Tab');
      assert.equal(await form.locator('#hrReqStart').inputValue(), '2026-12-27');
      assert.equal(await start.getAttribute('aria-invalid'), null);

      // A date outside a leave request retains its existing input behavior.
      await page.evaluate(() => hrProOpenRequestForm('secondment', 'self'));
      const other = page.locator('#hrProModalRoot .m14-date-text').first();
      await other.waitFor();
      await other.fill('');
      await other.pressSequentially('23');
      assert.equal(await other.inputValue(), '23');
    }
    assert.deepEqual(errors, []);
    console.log(`PASS: leave dates ${mobile ? 'mobile' : 'desktop'} ${viewport.width}x${viewport.height}`);
  } finally {
    await page.close();
  }
}

(async () => {
  const browser = await chromium.launch({headless:true, channel:process.env.MOSH_TEST_BROWSER || 'chrome'});
  try {
    await check(browser, true, {width:375, height:812});
    await check(browser, true, {width:844, height:390});
    await check(browser, false, {width:1440, height:960});
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
