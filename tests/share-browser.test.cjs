'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
let chromium;
try{({chromium}=require('playwright'));}catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e;}
const executablePath=process.env.CHROMIUM_PATH||process.env.MOSH_CHROME;
const skip=!chromium?'Playwright not installed':!executablePath&&!fs.existsSync(chromium.executablePath())&&'Chromium unavailable';
const source=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');

test('installed app consumes a local PDF once and can retry a later offline launch',{skip},async t=>{
 const scripts=new Map(['mosh-push-sw.js','js/mosh-share-receiver.js'].map(f=>['/erp/'+f,source(f)]));
 const manifest=JSON.parse(source('api-map.json'));
 assert.match(source('index.html'),/<link rel="manifest" href="api-map.json">/);
 assert.equal(manifest.display,'standalone');
 assert.ok(manifest.icons.some(icon=>icon.sizes==='any'&&icon.src.startsWith('data:image/svg+xml,')));
 const posts=[];
 const server=http.createServer((req,res)=>{
  res.setHeader('Cache-Control','no-store');
  if(req.method==='POST'){posts.push(req.url);res.writeHead(405);res.end();return;}
  if(scripts.has(req.url)){
   res.setHeader('Content-Type','application/javascript');
   res.end(scripts.get(req.url));return;
  }
  if(req.url.split('?')[0]!=='/erp/index.html'){res.writeHead(404);res.end();return;}
  res.setHeader('Content-Type','text/html;charset=utf-8');
  res.end('<script src="./js/mosh-share-receiver.js"></script><form><input type="file" name="files"><button>Share</button></form>');
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>server.close());
 const base='http://127.0.0.1:'+server.address().port+'/erp/';
 const manifestUrl=base+'api-map.json';
 assert.equal(new URL(manifest.scope,manifestUrl).href,base);
 assert.equal(new URL(manifest.share_target.action,manifestUrl).href,base+'share-target');
 assert(manifest.share_target.params.files[0].accept.includes('application/pdf'));
 const browser=await chromium.launch({executablePath,args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND,EXCLUDE 127.0.0.1']});
 t.after(()=>browser.close());
 const page=await browser.newPage();
 page.setDefaultTimeout(10000);
 await page.goto(base+'index.html');
 await page.waitForFunction(async()=>(await navigator.serviceWorker.getRegistration())?.active?.state==='activated');
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 assert.equal(await page.evaluate(()=>navigator.serviceWorker.controller?.scriptURL),base+'mosh-push-sw.js');
 await page.evaluate(({url,target})=>{
  const form=document.querySelector('form');
  form.action=new URL(target.action,url);form.enctype=target.enctype;form.method=target.method;
 },{url:manifestUrl,target:manifest.share_target});
 const bytes='%PDF-1.7\nTest\n%%EOF';
 await page.setInputFiles('input',{name:'example.pdf',mimeType:'application/pdf',buffer:Buffer.from(bytes)});
 await Promise.all([page.waitForEvent('load'),page.click('button')]);
 assert.deepEqual(posts,[]);
 assert.equal(page.url(),base+'index.html');
 assert.deepEqual(await page.evaluate(async()=>{
  window.MoshApi={user:{id:'synthetic'}};
  const payload=await window.MoshShareReceiver.take();
  if(!payload?.files)return payload;
  return [payload.files[0].name,await payload.files[0].text(),await window.MoshShareReceiver.take()];
 }),['example.pdf',bytes,null]);

 await page.context().setOffline(true);
 const retryUrl=base+'index.html?section=social#entry';
 const unavailable=await page.goto(retryUrl);
 assert.equal(unavailable.status(),503);
 assert.equal(unavailable.headers()['cache-control'],'no-store');
 assert.equal(await page.locator('form').count(),0);
 const retry=page.getByRole('button',{name:'إعادة المحاولة'});
 await retry.waitFor();
 await page.context().setOffline(false);
 await Promise.all([page.waitForEvent('load'),retry.click()]);
 assert.equal(page.url(),retryUrl);
 await page.locator('form').waitFor();
});
