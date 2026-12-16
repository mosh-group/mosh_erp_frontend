// Run with Node and Playwright. No live API, real credentials or desktop clipboard.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../..');
const origin = 'http://localhost:5500';
const endpoint = '/api/system-changes';
const id = '01JHQ85D1E8N5V4QXJHN8XAWQV';
let png;
const headers = {
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Credentials': 'true',
  'Access-Control-Allow-Headers': 'Content-Type, X-CSRF-TOKEN, X-Mosh-Account',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS'
};

function bootstrap(isRoot) {
  const {resources, settings:settingPaths} = JSON.parse(fs.readFileSync(path.join(root,'api-map.json')));
  const state = {salesOrders:[]};
  const set = (key, value) => {
    const keys = key.split('.');
    let target = state;
    for (const prop of keys.slice(0,-1)) target = target[prop] ||= {};
    target[keys.at(-1)] = value;
  };
  Object.values(resources).forEach(resource => set(resource.statePath, resource.mode === 'map' ? {} : []));
  Object.values(settingPaths).forEach(key => set(key,{}));
  const user = {id:'TEST',name:'اختبار',username:'test',active:true,isRoot,roleId:isRoot?'app_programmer':'role_admin',
    department:'الإدارة', taskScope:'all',landing:'dashboard',_version:1};
  return {state, user, users:[user], roles:[], security:{sessionMinutes:480}, resources, settingPaths,
    loadedResources:Object.keys(resources), settings:{}, csrfToken:'test-token', revision:1};
}

async function setup(page,isRoot) {
  const boot = bootstrap(isRoot);
  const items = [], posts = [], reads = [];
  await page.context().route('**/*',async route => {
    const req = route.request();
    const {hostname,pathname} = new URL(req.url());
    if (!pathname.startsWith('/api/')) {
      if (hostname !== 'localhost') return route.abort();
      const file = path.resolve(root,'.'+decodeURIComponent(pathname === '/' ? '/index.html' : pathname));
      if (!file.startsWith(root+path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return route.fulfill({status:404});
      return route.fulfill({path:file});
    }
    const ok = data => route.fulfill({headers,json:{success:true,data}});
    if (req.method() === 'OPTIONS') return ok({});
    if (pathname === '/api/auth/status' || pathname === '/api/auth/session') {
      return ok({authenticated:true,accountId:boot.user.id,setupRequired:false,csrfToken:boot.csrfToken});
    }
    if (pathname === '/api/bootstrap') return ok(boot);
    if (!pathname.startsWith(endpoint)) return ok({items:[],employees:[],totals:{},capabilities:{}});
    assert.equal(req.headers()['x-mosh-account'],boot.user.id);
    reads.push(pathname);
    if (pathname.endsWith('/images/'+id)) return route.fulfill({headers,contentType:'image/png',body:png});
    if (req.method() === 'GET') return ok({items});
    assert.equal(req.headers()['x-csrf-token'],boot.csrfToken);
    if (req.method() === 'PATCH') {
      assert.equal(pathname, endpoint+'/'+id);
      items[0].status = req.postDataJSON().status;
    } else {
      const data = await new Request(req.url(), {method:'POST',headers:req.headers(),body:req.postDataBuffer()}).formData();
      const files = data.getAll('images[]');
      for (const file of files) assert.deepEqual(Buffer.from(await file.arrayBuffer()),png);
      posts.push({path:pathname, text:data.get('text'), count:files.length, key:data.get('requestId')});
      if (posts.length === 1) return route.fulfill({headers,status:503,json:{success:false,message:'انقطع الاتصال'}});
      const msg = {id,createdAt:'2026-12-17T09:00:00Z',author:'الأدمن',text:data.get('text'),images:files.map(() => ({id}))};
      if (pathname === endpoint) items.unshift({...msg,id:items.length?'01JHQ85D1E8N5V4QXJHN8XAWQW':id,status:'pending',replies:[]});
      else {
        assert.equal(pathname,endpoint+'/'+items[0].id+'/replies');
        items[0].replies.push(msg);
      }
    }
    return ok({item:items[0]});
  });
  await page.goto(origin);
  await page.waitForFunction(() => window.MoshApi?.user?.id && !document.getElementById('moshEntry36'));
  return {posts,reads};
}

async function paste(page,count) {
  return page.locator('#scText').evaluate((input,[base64,count]) => {
    const clipboardData = new DataTransfer();
    const data = Uint8Array.from(atob(base64),c => c.charCodeAt(0));
    for (let i=0;i<count;i++) clipboardData.items.add(new File([data],'clip'+i+'.png',{type:'image/png'}));
    return !input.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData}));
  }, [png.toString('base64'),count]);
}

async function capture(page,name) {
  if (process.env.MOSH_TEST_SCREENSHOTS) await page.screenshot({path:path.join(process.env.MOSH_TEST_SCREENSHOTS,'sc-'+name+'.png')});
}

async function main() {
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
    args:['--disable-background-networking','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND']});
  const options = {offline:true,serviceWorkers:'block', viewport:{width:1440,height:960}};
  const page = await browser.newPage(options);
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(6000);
  try {
    const {posts,reads} = await setup(page,true);
    const nav = page.locator('#systemChangesNav');
    await nav.waitFor();
    png = await page.screenshot({clip:{x:1060,y:76,width:380,height:280}});
    await nav.click();
    await page.waitForSelector('.sc-empty');
    await capture(page,'empty');
    const input = page.locator('#scText');
    const send = page.locator('#scSend');
    assert.equal(await send.isDisabled(),true);
    assert.ok(await paste(page,2));
    assert.equal(await page.locator('#scFiles img').count(),2);
    await page.locator('#scFiles img').first().click();
    await page.waitForSelector('#systemChangesPreview[open]');
    await page.keyboard.press('Escape');
    await page.locator('[data-sc=remove]').first().click();
    assert.equal(await page.locator('#scFiles img').count(),1);
    const text = 'تكبير أيقونات القائمة الجانبية على الموبايل';
    await input.fill(text);
    await input.press('Enter');
    await page.waitForSelector('#scError:visible');
    assert.equal(await input.inputValue(),text);
    assert.equal(await page.locator('#scFiles img').count(),1);
    await send.click();
    await page.waitForSelector('#scFeed article img');
    assert.deepEqual(posts[0],posts[1]);
    assert.ok(posts[0].key);
    assert.equal(posts[0].count,1);
    assert.ok(reads.includes(endpoint+'/'+id+'/images/'+id));
    assert.equal(await page.locator('#scFeed article p').innerText(),text);
    assert.equal(await send.isDisabled(),true);
    await page.locator('#scFeed article select').selectOption('in_progress');
    await page.waitForSelector('#scFeed [data-status=in_progress]');
    await page.locator('[data-sc=reply]').click();
    await input.fill('خلّينا نجرّب القياس الجديد على شاشة صغيرة كمان.');
    await input.press('Shift+Enter');
    await input.press('Enter');
    await page.waitForSelector('#scFeed .sc-reply p');
    assert.equal(posts[2].count,0);
    await paste(page,1);
    for (const width of [1440,390,320]) {
      await page.setViewportSize({width,height:width===1440?960:650});
      await capture(page,String(width));
      const overflow = await page.locator('#systemChangesDialog').evaluate(el => {
        const {left,right,top,bottom}=el.getBoundingClientRect();
        return Math.max(-left,right-innerWidth,-top,bottom-innerHeight,el.scrollWidth-el.clientWidth,
          ...Array.from(el.querySelectorAll('#scFeed, .sc-row, article'),node=>node.scrollWidth-node.clientWidth));
      });
      assert.ok(overflow<=1,'Overflow at '+width+'px by '+overflow);
    }
    await page.locator('[data-sc=remove]').click();
    await page.locator('#scFeed article select').selectOption('done');
    await page.waitForSelector('#scFeed [data-status=done]');
    await page.locator('#scFilters [data-key=open]').click();
    assert.equal(await page.locator('#scFeed article').count(),0);
    await page.locator('#scFilters [data-key=done]').click();
    await page.waitForSelector('#scFeed article img');
    await page.keyboard.press('Escape');
    await page.setViewportSize(options.viewport);
    await nav.click();
    await page.waitForSelector('#scFeed [data-status=done] img');
    await page.locator('#scFilters [data-key=done]').click();
    await paste(page,1);
    await send.click();
    await page.waitForSelector('#scFeed [data-status=pending] img');
    assert.equal(posts[3].count,1);
    assert.equal(posts[3].text,'');
    assert.equal(await page.locator('#scFeed article').count(),2);
    await page.locator('[data-status=pending] [data-sc=reply]').click();
    await input.fill('<b>تعليق</b>');
    await send.click();
    await page.waitForSelector('#scFeed [data-status=pending] .sc-reply p');
    assert.equal(await page.locator('#scFeed [data-status=pending] .sc-reply p').innerText(),'<b>تعليق</b>');
    await input.fill('محلي');
    await paste(page,1);
    await page.evaluate(()=>document.dispatchEvent(new CustomEvent('mosh:session-expired')));
    assert.equal(await page.locator('#systemChangesDialog img,#scText').count(),0);
    assert.deepEqual(errors,[]);
    const ordinary = await browser.newPage(options);
    const blocked = await setup(ordinary,false);
    assert.ok(await ordinary.locator('#systemChangesNav').isHidden());
    await ordinary.locator('#systemChangesNav').evaluate(el=>el.click());
    assert.equal(await ordinary.locator('#systemChangesDialog[open]').count(),0);
    assert.equal(blocked.reads.length,0);
    console.log('PASS private changes, paste, preview, removal, retry, replies, status, filters, screen sizes and account isolation.');
  } catch (error) {
    await capture(page,'error');
    if (errors.length) console.error(errors);
    throw error;
  } finally { await browser.close(); }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
