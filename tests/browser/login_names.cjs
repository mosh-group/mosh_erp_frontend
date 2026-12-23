// Real entry form, isolated browser storage and a synthetic authenticated server.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup,origin} = require('./manager_distribution.cjs');

async function exercise(browser) {
  const page = await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:390,height:770}});
  const errors = [], attempts = [];
  let bootstraps = 0;
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    if (new URL(request.url()).pathname === '/api/bootstrap') bootstraps++;
  });
  let user;
  await setup(page, boot => { user = boot.user; }, {signIn:false});
  const secret = 'Synthetic-password-for-the-local-check';
  await page.route('**/api/auth/login', async route => {
    const request = route.request();
    assert.equal(request.method(),'POST');
    const body = request.postDataJSON();
    assert.deepEqual(Object.keys(body).sort(),['password','username']);
    attempts.push(body.username);
    if (body.password !== secret) return route.fulfill({status:401,json:{success:false,message:'Invalid'}});
    return route.fulfill({json:{success:true,data:{user,csrfToken:'fixture-token'}}});
  });
  const username = page.locator('#entry36Username'), password = page.locator('#entry36Password');
  const remember = page.locator('#entry36Remember'), choices = page.locator('#entry36Suggestions button');
  const submit = page.locator('#entry36Submit');
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('mosh_login_usernames') || '[]'));
  async function open() {
    const previous = bootstraps;
    await page.goto(origin);
    await page.locator('#entry36Submit:enabled').waitFor();
    assert.equal(bootstraps,previous);
    assert.equal(await username.inputValue(),'');
    assert.equal(await password.inputValue(),'');
    assert.equal(await remember.isChecked(),false);
    assert.equal(await choices.count(),0);
    await username.focus();
  }
  async function reloadWorkspace() {
    const before=attempts.length;
    await page.reload();
    await page.waitForFunction(()=>window.MoshWorkdesk50 && !document.getElementById('moshEntry36'));
    assert.equal(attempts.length,before,'refresh must not replay login');
  }
  async function login() {
    await password.focus();
    await password.fill(secret);
    await submit.click();
    await page.waitForFunction(()=>window.MoshWorkdesk50 && !document.getElementById('moshEntry36'));
    assert.equal(await page.evaluate(text => [localStorage,sessionStorage].some(store=>
      Object.values(store).some(value=>value.includes(text))),secret),false);
  }
  await open();
  await username.fill('ahmad.design');
  await remember.check();
  await password.focus();await password.fill('incorrect');await submit.click();
  await page.locator('#entry36Status[role=alert]').waitFor();
  assert.deepEqual(await saved(),[]);
  assert.equal(await password.inputValue(),'');
  await login();
  await reloadWorkspace();
  assert.deepEqual(await saved(),['ahmad.design']);
  await open();
  await page.reload();
  await page.locator('#entry36Submit:enabled').waitFor();
  await username.focus();
  await username.fill('A');
  assert.deepEqual(await choices.allTextContents(),['ahmad.design']);
  await username.fill('ah');
  if(process.env.MOSH_LOGIN_PREVIEW)await page.screenshot({path:process.env.MOSH_LOGIN_PREVIEW});
  await choices.first().click();
  assert.equal(await username.inputValue(),'ahmad.design');
  assert.equal(await password.inputValue(),'');
  assert.equal(await remember.isChecked(),true);
  await submit.click();
  assert.deepEqual(attempts,['ahmad.design','ahmad.design']);
  await remember.uncheck();
  await login();
  await reloadWorkspace();
  assert.deepEqual(await saved(),[]);
  await page.route('**/api/auth/session?idle=1',route=>route.fulfill({json:{
    success:true,data:{authenticated:false,accountId:null,frozen:false,idleSeconds:0}
  }}));
  await page.evaluate(()=>{
    Object.defineProperty(navigator,'onLine',{get:()=>true});
    window.dispatchEvent(new Event('focus'));
  });
  await page.locator('#entry36Retry:visible').waitFor();
  assert.equal(await page.locator('#appShell').isVisible(),false);
  assert.equal(await page.evaluate(()=>window.MoshApi.user),null);
  await page.locator('#entry36Retry').click();
  await page.locator('#entry36Submit:enabled').waitFor();
  assert.equal(await password.inputValue(),'');
  await open();
  await username.fill('ah');
  assert.equal(await choices.count(),0);
  await page.evaluate(()=>localStorage.setItem('mosh_login_usernames',JSON.stringify(['a.one','a.two','other'])));
  await username.fill('a');
  assert.deepEqual(await choices.allTextContents(),['a.one','a.two']);
  await page.keyboard.press('ArrowDown');await page.keyboard.press('ArrowDown');await page.keyboard.press('Enter');
  assert.equal(await username.inputValue(),'a.two');
  assert.equal(await password.inputValue(),'');
  assert.equal(await choices.count(),0);
  await login();
  await page.route('**/api/auth/status',route=>route.fulfill({json:{success:true,data:{
    authenticated:true,accountId:'another-user',setupRequired:false,csrfToken:'fixture-token'
  }}}));
  const before=bootstraps;
  await page.reload();
  await page.locator('#entry36Submit:enabled').waitFor();
  assert.equal(bootstraps,before,'a different account cannot resume');
  assert.deepEqual(errors,[]);
  console.log('PASS manual login, failed password, opted-in suggestions, removal, keyboard selection and no stored password');
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try { await exercise(browser); } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
