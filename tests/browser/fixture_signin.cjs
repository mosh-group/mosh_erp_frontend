// Exercise the real sign-in form on each fresh navigation in the offline UI fixtures.
const assert = require('node:assert/strict');
const origin = 'http://localhost:5500';
const password = 'Synthetic-login-for-UI-tests!';
const headers = {
  'Access-Control-Allow-Origin':origin, 'Access-Control-Allow-Credentials':'true',
  'Access-Control-Allow-Headers':'Content-Type, X-CSRF-TOKEN, X-Mosh-Account',
  'Access-Control-Allow-Methods':'GET, POST, OPTIONS'
};

async function fixtureSignIn(page, getBoot, {signIn = true} = {}) {
  await page.route(url => url.hostname === 'localhost' && /^\/api\/auth\/(status|session|login|activity)$/.test(url.pathname), async route => {
    const req = route.request(), {pathname} = new URL(req.url());
    const {user,csrfToken} = getBoot();
    const ok = data => route.fulfill({headers,json:{success:true,data}});
    if (req.method() === 'OPTIONS') return ok({});
    if (pathname === '/api/auth/status') {
      return ok({authenticated:true, accountId:user.id, setupRequired:false, csrfToken});
    }
    if (pathname === '/api/auth/session') return ok({authenticated:true,accountId:user.id,idleSeconds:14400});
    assert.equal(req.method(),'POST');
    assert.equal(req.headers()['x-csrf-token'],csrfToken);
    if (pathname === '/api/auth/activity') {
      assert.equal(req.headers()['x-mosh-account'],encodeURIComponent(user.id));
      return ok({idleSeconds:14400});
    }
    assert.deepEqual(req.postDataJSON(),{username:user.username,password});
    return ok({user:{welcomeAcknowledgedAt:'2026-01-01',...user},csrfToken});
  });
  if (!signIn) return;
  page.on('domcontentloaded', async () => {
    const url = new URL(page.url());
    if (url.origin !== origin || await page.evaluate(() => !!window.MoshUiUpdates?.resume)) return;
    const form = page.locator('#entry36Form');
    // A reload can restore the signed-in workspace without showing the form.
    await page.waitForFunction(() => !!document.querySelector('#entry36Form #entry36Submit:enabled') ||
      (!!window.MoshApi?.user?.id && !document.getElementById('moshEntry36')));
    if (!await form.count()) return;
    for (const [name,value] of [['username',getBoot().user.username],['password',password]]) {
      const field = form.locator('input[name="'+name+'"]');
      await field.focus();
      await field.fill(value);
    }
    await form.locator('#entry36Submit').click();
  });
}

module.exports = {fixtureSignIn};
