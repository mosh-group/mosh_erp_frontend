// Real local HTTP service worker and manifest; no production API or user account.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../..'),os=require('node:os');
const shell=`<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="manifest" href="/manifest.webmanifest"><link rel="stylesheet" href="/css/pwa-install.css"><script defer src="/js/pwa-install.js"></script><title>MOSH ERP</title><div class="mosh-install-bar"><button data-mosh-install>تثبيت التطبيق</button></div></html>`;
const server=http.createServer((req,res)=>{
 const p=new URL(req.url,'http://localhost').pathname;
 if(p==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(shell);}
 const file=path.resolve(root,'.'+p);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.statusCode=404;return res.end();}
 res.setHeader('Content-Type',({'.webmanifest':'application/manifest+json','.js':'text/javascript','.css':'text/css','.png':'image/png'})[path.extname(file)]||'application/octet-stream');
 res.setHeader('Cache-Control','no-store');res.end(fs.readFileSync(file));
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin=`http://127.0.0.1:${server.address().port}`;
 const contexts=[],profiles=[];
 async function newContext(options){
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'mosh-pwa-test-'));profiles.push(profile);
  const context=await chromium.launchPersistentContext(profile,{channel:'chrome',headless:true,...options});contexts.push(context);return context;
 }
 try{
  for(const width of [1440,390]){
   const context=await newContext({viewport:{width,height:900}}),page=await context.newPage(),errors=[];
   page.on('pageerror',error=>errors.push(error.message));
   await page.goto(origin);await page.locator('[data-mosh-install]').waitFor();
   const cdp=await context.newCDPSession(page);const result=await cdp.send('Page.getAppManifest');
   assert.deepEqual(result.errors,[]);assert.equal(JSON.parse(result.data).display,'standalone');
   await page.evaluate(()=>navigator.serviceWorker.ready);
   await page.reload();await page.waitForFunction(()=>navigator.serviceWorker.controller);
   const installability=await cdp.send('Page.getInstallabilityErrors');assert.deepEqual(installability.installabilityErrors,[]);
   // A real OS install is a user decision. Test the gesture with a one-use prompt fixture.
   await page.evaluate(()=>{window.calls=0;const event=new Event('beforeinstallprompt',{cancelable:true});event.prompt=async()=>{window.calls++;};event.userChoice=Promise.resolve({outcome:'dismissed'});window.dispatchEvent(event);});
   await page.locator('[data-mosh-install]').click();assert.equal(await page.evaluate(()=>calls),1);
   await page.locator('[data-mosh-install]').click();await page.locator('#moshInstallHelp').waitFor({state:'visible'});
   assert.equal(await page.evaluate(()=>calls),1);await page.keyboard.press('Escape');
   await page.evaluate(()=>{window.dispatchEvent(new Event('appinstalled'));});
   assert.equal(await page.locator('[data-mosh-install]').isVisible(),false);
   assert.deepEqual(await page.evaluate(()=>caches.keys()),[]);
   await context.setOffline(true);await page.reload({waitUntil:'domcontentloaded'});
   assert.match(await page.locator('body').innerText(),/لا يوجد اتصال/);
   await context.setOffline(false);await page.getByRole('button',{name:'إعادة المحاولة · Retry'}).click();await page.locator('[data-mosh-install]').waitFor();
   assert.deepEqual(errors,[]);console.log(JSON.stringify({width,manifest:'valid',installability:'passed',prompt:'one use',offline:'public fallback',caches:'empty'}));
   await context.close();
  }
  const context=await newContext({viewport:{width:390,height:844},userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'});
  const page=await context.newPage();await page.goto(origin);await page.locator('[data-mosh-install]').click();
  assert.match(await page.locator('#moshInstallHelp').innerText(),/قائمة المشاركة/);
  assert.ok(await page.locator('#moshInstallHelp').evaluate(el=>el.getBoundingClientRect().right<=innerWidth));
  await context.close();
  console.log('iOS guidance passed (real iOS installation requires a physical device).');
 }finally{
  for(const context of contexts)await context.close();
  await new Promise(resolve=>server.close(resolve));
  for(const profile of profiles){const target=fs.realpathSync(profile);if(path.dirname(target)===fs.realpathSync(os.tmpdir())&&path.basename(target).startsWith('mosh-pwa-test-'))fs.rmSync(target,{recursive:true,force:true});}
 }
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
