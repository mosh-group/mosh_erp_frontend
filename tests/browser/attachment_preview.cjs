const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const {setup,origin}=require('./manager_distribution.cjs');
const {execFileSync}=require('node:child_process');
const word=execFileSync('python3',['-c',`
import io,zipfile,sys
buf=io.BytesIO()
with zipfile.ZipFile(buf,'w',zipfile.ZIP_DEFLATED) as z:
 z.writestr('word/document.xml','<root><p><t>Hello document</t></p></root>')
 z.writestr('ppt/slides/slide1.xml','<root><p><t>Hello slides</t></p></root>')
 z.writestr('xl/workbook.xml','<root xmlns:r="urn:id"><sheet name="sample" r:id="one"/></root>')
 z.writestr('xl/_rels/workbook.xml.rels','<root><Relationship Id="one" Target="worksheets/sheet1.xml"/></root>')
 z.writestr('xl/worksheets/sheet1.xml','<root><row r="1"><c r="B1"><v>123</v></c></row></root>')
sys.stdout.buffer.write(buf.getvalue())`]);
const files={
 photo:['image/png','photo.png',Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2Xr8AAAAASUVORK5CYII=','base64')],
 doc:['application/octet-stream','test.docx',word],
 zip:['application/zip','test.zip',word],
 text:['text/plain','notes.txt',Buffer.from('<b>literal</b>')],
 slides:['application/octet-stream','test.pptx',word],
 sheet:['application/octet-stream','test.xlsx',word],
 sound:['audio/wav','test.wav',execFileSync('python3',['-c',"import io,wave,sys; b=io.BytesIO(); w=wave.open(b,'wb'); w.setparams((1,1,8000,0,'NONE','NONE')); w.writeframes(bytes(8000)); w.close(); sys.stdout.buffer.write(b.getvalue())"])],
 unknown:['application/octet-stream','test.bin',word]
};
(async()=>{
 const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true,args:['--disable-background-networking','--disable-sync']});
 try{
  const page=await browser.newPage({acceptDownloads:true,serviceWorkers:'block'});
  page.setDefaultTimeout(7500);
  const errors=[],requests=[];
  page.on('pageerror',err=>errors.push(err.message));
  await setup(page);
  await page.route('**/api/files/**',route=>{
   const url=new URL(route.request().url()),key=url.pathname.split('/')[3];
   requests.push(url.href);
   const [mime,name,body]=files[key];
   if(url.pathname.endsWith('/content'))return route.fulfill({body,contentType:mime,headers:url.searchParams.has('download')?{'Content-Disposition':'attachment; filename="'+name+'"'}:{}});
   return route.fulfill({json:{success:true,data:{key,mime,name,size:body.length}}});
  });
  await page.goto(origin);
  await page.waitForFunction(()=>window.MoshTaskWorkspace08&&!document.getElementById('moshEntry36'));
  await page.evaluate(keys=>{
   const host=document.createElement('dialog');
   host.id='testFiles';host.className='mw08-task-files';
   host.innerHTML=keys.map(key=>MoshChat34.attachmentHtml({key,name:key})).join('')+MoshPreview.actions({key:'text',name:'notes'});
   document.body.append(host);host.showModal();
  },Object.keys(files));
  assert.equal(requests.length,0);
  await page.click('#testFiles [data-file34-link="photo"][data-file34-view="1"]');
  const dialog=page.locator('dialog.mosh-preview[open]');
  await dialog.locator('.mp-tools button').first().waitFor();
  await dialog.locator('.mp-tools button').last().click();
  assert.match(await dialog.innerText(),/125%/);
  await page.keyboard.press('ArrowLeft');
  await dialog.getByText('Hello document').waitFor();
  const [download]=await Promise.all([page.waitForEvent('download'),dialog.locator('footer a').click()]);
  assert.deepEqual(fs.readFileSync(await download.path()),word);
  assert.equal(download.suggestedFilename(),'test.docx');
  await page.setViewportSize({width:375,height:720});
  await page.keyboard.press('ArrowLeft');
  await dialog.getByText('word/document.xml').waitFor();
  assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth));
  await page.keyboard.press('Escape');
  await page.click('#testFiles [data-mp-open]');
  await dialog.getByText('<b>literal</b>').waitFor();
  await dialog.locator('header button').last().click();
  await page.click('#testFiles [data-file34-link="unknown"][data-file34-view="1"]');
  await dialog.locator('footer a[href]').waitFor();
  assert.equal(requests.some(r=>r.includes('/unknown/content')),false);
  await page.keyboard.press('Escape');await page.click('#testFiles [data-file34-link=slides][data-file34-view="1"]');
  await dialog.getByText('Hello slides').waitFor();
  await page.keyboard.press('ArrowLeft');
  await dialog.getByText('123',{exact:true}).waitFor();
  await page.keyboard.press('ArrowLeft');
  await page.waitForFunction(()=>document.querySelector('.mosh-preview audio')?.duration===1);
  await dialog.locator('select').selectOption('1.5');
  assert.equal(await dialog.locator('audio').evaluate(x=>x.playbackRate),1.5);
  assert.ok(requests.some(r=>r.endsWith('sound/content?preview=1')));
  await page.evaluate(()=>document.dispatchEvent(new Event('mosh:logout-complete')));
  await dialog.waitFor({state:'detached'});
  assert.deepEqual(errors,[]);
  console.log('Attachment previews OK');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
