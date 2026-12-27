// Offline routes only. Exercise the independent customer page and the same form inside MOSH.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const {setup, origin} = require('./manager_distribution.cjs');

const root = path.resolve(__dirname, '../..');
const formPath = '/pages/marketing-survey.html';
const apiPath = '/api/public/marketing-survey';
const token = '4b'.repeat(32);
const secret = 'معلومات داخلية لا تظهر للعميل';
const malicious = '<img src=x onerror="window.intrusion=true">';
const survey = {
  customerName:'شركة إشبيلية',
  internalNote:secret,
  questions:[
    {id:'q1', question:'ما نطاق الخدمات التي تقدمونها؟', group:'النشاط والسوق', required:true, internalNote:secret, answer:secret},
    {id:'q2', question:'متى يمكن التواصل مع فريق {اسم العميل}؟', group:'النشاط والسوق', required:false},
    {id:'q3', question:'ما أهدافكم؟', group:'أهداف التسويق', required:false},
    {id:'q4', question:'ما المدن التي تخدمونها؟', group:'النشاط والسوق', required:false}
  ]
};
const failures = [];

async function pageFor(browser, width) {
  const page = await browser.newPage({offline:true, serviceWorkers:'block', viewport:{width, height:840}});
  page.setDefaultTimeout(5000);
  page.on('pageerror', error=>failures.push(error.message));
  return page;
}

async function screenshot(page,name) {
  if (process.env.MOSH_SURVEY_SCREENSHOTS) {
    await page.screenshot({path:path.join(process.env.MOSH_SURVEY_SCREENSHOTS,name+'.png')});
  }
}

async function fixture(browser, width, {hash=token, config='http://localhost:8000', load=[], submit=[], content=survey} = {}) {
  const page = await pageFor(browser,width);
  await page.context().addCookies([{url:config,name:'session',value:'must-never-be-sent'}]);
  const calls = [];
  await page.route('**/*', async route=>{
    const req = route.request(), u = new URL(req.url());
    const headers = {'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'POST'};
    if (u.origin===origin && [formPath,'/js/marketing-survey-public.js','/css/marketing-survey-public.css','/css/mosh-group.css'].includes(u.pathname)) {
      return route.fulfill({path:path.join(root,u.pathname)});
    }
    if (u.origin===origin && u.pathname==='/config.js') {
      return route.fulfill({contentType:'text/javascript',body:`window.API_BASE_URL='${config}/api/';`});
    }
    if (u.origin!==config || ![apiPath,apiPath+'/submit'].includes(u.pathname)) {
      failures.push('unexpected route: '+u.pathname);
      return route.abort();
    }
    if (req.method()==='OPTIONS') return route.fulfill({headers,status:204});
    const sending = u.pathname.endsWith('/submit');
    calls.push({headers:await req.allHeaders(), url:req.url(), body:req.postDataJSON(), method:req.method()});
    const status = (sending ? submit : load).shift() || 200;
    if (status===-1) return route.abort();
    if (status!==200) return route.fulfill({status,headers,json:{success:false,message:secret}});
    return route.fulfill({headers,json:{success:true,data:sending ? {submitted:true} : content}});
  });
  await page.goto(origin+formPath+'#'+hash);
  assert.equal(page.url(),origin+formPath);
  return {page,calls};
}

async function happyPath(browser, width, config) {
  const {page,calls}=await fixture(browser,width,{config});
  const inputs=page.locator('textarea');
  await inputs.first().waitFor();
  assert.equal(await inputs.count(),4);
  assert.equal(await inputs.first().inputValue(),'');
  assert.equal(await inputs.first().getAttribute('maxlength'),'3000');
  assert.deepEqual(await page.locator('.msv-block h2').allTextContents(),['النشاط والسوق','أهداف التسويق','النشاط والسوق']);
  assert.match(await page.locator('label').nth(1).innerText(),/شركة إشبيلية/);
  const content=await page.content();
  assert(!content.includes(secret) && !content.includes(token));
  assert.deepEqual(calls[0].body,{token});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await screenshot(page,'customer-'+width);
  await page.locator('.msv-toggle').click();
  assert.equal(await inputs.first().getAttribute('aria-invalid'),'true');
  await inputs.first().fill('   \u200b\u200f ');
  await page.locator('.msv-actions .msv-gold').click();
  assert.match(await page.locator('.msv-hint').first().innerText(),/المطلوب/);
  await inputs.first().fill('   تصميم وتنفيذ   ');
  await inputs.nth(1).fill(malicious);
  await inputs.nth(3).fill('دمشق');
  assert.equal(await page.locator('progress').getAttribute('value'),'3');
  await page.locator('.msv-toggle').click();
  await page.locator('.msv-mode').waitFor();
  assert.equal(await page.locator('.msv-answer').nth(1).textContent(),malicious);
  assert.equal(await page.locator('.msv-answer img').count(),0);
  assert.equal(await page.locator('.msv-empty').count(),1);
  assert.equal(calls.length,1);
  await page.locator('.msv-revise').last().click();
  assert.equal(await inputs.last().inputValue(),'دمشق');
  assert(await inputs.last().evaluate(n=>n===document.activeElement));
  await inputs.last().fill('دمشق وحلب');
  await page.locator('.msv-actions .msv-gold').click();
  await page.locator('.msv-actions .msv-gold').evaluate(b=>{b.click();b.click();});
  await page.getByText('شكراً لوقتكم').waitFor();
  assert.equal(calls.length,2);
  assert.deepEqual(calls[1].body,{token,answers:[
    {id:'q1',answer:'تصميم وتنفيذ'},{id:'q2',answer:malicious},{id:'q4',answer:'دمشق وحلب'}
  ]});
  for (const [i,call] of calls.entries()) {
    assert.equal(call.method,'POST');
    assert.equal(call.url,config+apiPath+(i?'/submit':''));
    assert(!call.headers.cookie && !call.headers.authorization && !call.headers.referer);
  }
  assert.deepEqual(await page.evaluate(()=>[localStorage.length,sessionStorage.length,!!window.intrusion]),[0,0,false]);
  assert.equal(await inputs.count(),0);
  await page.close();
}

async function retry(browser) {
  const content={customerName:malicious,questions:[{id:'x',question:malicious,group:malicious,required:false}]};
  const {page,calls}=await fixture(browser,390,{load:[429,-1],submit:[422,429,500,-1],content});
  await page.getByText('إعادة المحاولة',{exact:true}).click();
  await page.getByText('إعادة المحاولة',{exact:true}).click();
  await page.locator('textarea').waitFor();
  assert.equal(await page.locator('img').count(),0);
  await page.locator('.msv-toggle').click();
  await page.getByText(/سؤال واحد على الأقل/).waitFor();
  await page.locator('textarea').fill('س'.repeat(3001));
  assert.equal((await page.locator('textarea').inputValue()).length,3000);
  await page.locator('.msv-toggle').click();
  for(let i=0;i<4;i++) {
    await page.locator('.msv-actions .msv-gold').click();
    await page.locator('.msv-error').waitFor();
    assert(!(await page.content()).includes(secret));
    assert.equal((await page.locator('.msv-answer').textContent()).length,3000);
  }
  await page.getByText('إعادة الإرسال').click();
  await page.getByText('شكراً لوقتكم').waitFor();
  assert.equal(calls.length,8);
  await page.close();
}

async function invalid(browser) {
  for(const opts of [{hash:''},{hash:'abc'},{load:[410]},{submit:[410]}]) {
    const {page,calls}=await fixture(browser,320,opts);
    if(opts.submit) {
      await page.locator('textarea').first().fill('الجواب');
      await page.locator('.msv-toggle').click();
      await page.getByText('إرسال الإجابات',{exact:true}).click();
    }
    await page.getByText('رابط الاستبيان غير متاح').waitFor();
    assert.equal(await page.locator('textarea,button').count(),0);
    assert.equal(calls.length,opts.submit?2:opts.load?1:0);
    assert(!(await page.content()).includes(secret));
    await page.close();
  }
}

async function preview(browser, width) {
  const page=await pageFor(browser,width);
  await setup(page);
  const sent=[];
  page.on('request',r=>{if(r.url().includes(apiPath))sent.push(r.url());});
  await page.goto(origin);
  await page.locator('#topMoreBtn').waitFor();
  // These styles and the script are the same three public assets used in the application.
  if(!await page.evaluate(()=>!!window.MoshSurveyPublic)) {
    await page.addStyleTag({url:'/css/marketing-survey-public.css'});
    await page.addScriptTag({url:'/js/marketing-survey-public.js'});
  }
  const open=()=>page.evaluate(s=>{window.MoshSurveyPublic.preview(s);},survey);
  await open();
  const dialog=page.locator('dialog.msv-preview[open]');
  await dialog.waitFor();
  assert(!(await dialog.innerText()).includes(secret));
  assert(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1));
  await screenshot(page,'preview-'+width);
  await dialog.locator('textarea').first().fill('معاينة');
  await dialog.locator('.msv-toggle').click();
  await dialog.getByText('إرسال تجريبي',{exact:true}).click();
  await dialog.getByText('لم تُرسل أي إجابة.').waitFor();
  await dialog.getByText('إغلاق المعاينة').click();
  await dialog.waitFor({state:'detached'});
  await open();
  assert.equal(await dialog.locator('textarea').first().inputValue(),'');
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'detached'});
  assert.equal(sent.length,0);
  await page.close();
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true});
  try {
    await happyPath(browser,1360,'http://localhost:8000');
    await happyPath(browser,360,'https://api.moshgroup.net');
    await retry(browser);
    await invalid(browser);
    await preview(browser,1360);
    await preview(browser,360);
    assert.deepEqual(failures,[]);
    console.log('PASS customer survey, review and edit, transient failures, single send, privacy and offline preview.');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
