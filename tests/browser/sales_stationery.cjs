// Real ERP menus, editor, quote/contract forms and PDF download. Local files
// and a synthetic Sales account only, with no application server or network.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {fixture} = require('./sales_boards.cjs');

const origin = 'http://localhost:5500';
const headers = {
  'Access-Control-Allow-Origin':origin,
  'Access-Control-Allow-Credentials':'true',
  'Access-Control-Allow-Methods':'GET, PUT, OPTIONS',
  'Access-Control-Allow-Headers':'Content-Type, X-CSRF-TOKEN, Idempotency-Key, X-Mosh-Account'
};

function documents(state) {
  const customer = state.customers[0].name;
  Object.assign(state.customers[0],{contact:'QAPERSON',phone:'QAPHONE',jobTitle:'QAJOB',commercialRegister:'QAREG'});
  state.quotations = [{
    id:'quote1', number:'S00084', title:'عرض اختبار', customer, status:'draft', _version:1,
    currency:'USD', createdAt:'2026-12-29T10:00:00Z', deliveryDate:'2027-01-10',
    expiration:'2027-01-16', notes:'QAPRICING', followupNotes:[{text:'QA-INTERNAL-ONLY'}],
    lines:[{type:'product', product:'طباعة', description:'QAPRODUCT', qty:4, price:50, discount:10, tax:0, cost:25}],
    optional:[], quoteBuilder:{headers:[],footers:[]}, chatter:[]
  }];
  state.serviceContracts = [{
    id:'contract1', contractNumber:'MSC/00428', contractTitle:'عقد اختبار', status:'draft',
    startDate:'2027-01-01', endDate:'2027-02-28', billingCycle:'شهري', paymentDueDays:7,
    customer, taxRate:0, currency:'USD', scopeText:'QASCOPE', clientSignatory:'QASIGNER',
    lines:Array.from({length:74},(_,i)=>({
      service:'تصميم',description:'QAITEM'+String(i+1).padStart(3,'0'),qty:1,price:20
    })), _version:1
  }];
}

async function verify(browser) {
  const context=await browser.newContext({offline:true,serviceWorkers:'block',locale:'ar-SY',
    viewport:{width:1490,height:950},acceptDownloads:true});
  try {
    const page=await context.newPage();
    page.setDefaultTimeout(15000);
    const f=await fixture(page,'sales');
    // This synthetic Sales manager is exercising the print workflow.
    f.boot.user.moduleOverrides.sales.print=true;
    documents(f.boot.state);
    const puts=[], requests=[];
    let saved={_version:0,canEdit:true,styles:null};
    await page.route(url=>url.hostname==='localhost' && url.pathname==='/api/ui/sales-stationery',route=>{
      const request=route.request();
      if (request.method()==='OPTIONS') return route.fulfill({status:204,headers});
      requests.push(request.headers()['x-mosh-account']);
      if (request.method()==='PUT') {
        const body=request.postDataJSON();
        puts.push({body,csrf:request.headers()['x-csrf-token']});
        saved={styles:body.styles,_version:saved._version+1,canEdit:true};
      } else if (request.method()!=='GET') return route.fulfill({status:405,headers});
      return route.fulfill({headers,json:{success:true,data:saved}});
    });
    // Log only the fixture's unique labels. This verifies rendering is based
    // on the actual unsaved form data, not a screenshot of the settings sample.
    await page.addInitScript(()=>{
      const draw=CanvasRenderingContext2D.prototype.fillText;
      window.fixtureMarkers=[];
      CanvasRenderingContext2D.prototype.fillText=function(text,...args) {
        if (String(text).includes('QA')) window.fixtureMarkers.push(String(text));
        return draw.call(this,text,...args);
      };
    });
    const dialog=page.locator('#salesStationeryDialog[open]');
    const sd=name=>dialog.locator('[data-sd="'+name+'"]');
    const tab=name=>dialog.locator('[data-sd-tab="'+name+'"]');
    const ss=name=>dialog.locator('[data-ss="'+name+'"]');
    async function ready(mode) {
      await dialog.locator('[data-ss="viewer"][aria-busy="false"] [data-ss="stage"] canvas').waitFor();
      assert.equal(await dialog.getAttribute('data-mode'),mode);
    }
    async function menu(group,item) {
      await page.locator('#m15Tabs_sales .pv-menu-trigger').click();
      await page.locator('.pv-menu-group:visible').filter({hasText:group}).click();
      await page.locator('.pv-menu-leaf:visible').filter({hasText:item}).click();
    }
    async function markers() { return page.evaluate(()=>window.fixtureMarkers.join(' ')); }
    async function resetMarkers() { await page.evaluate(()=>{window.fixtureMarkers=[];}); }
    async function close() {
      await ss('close').click();
      await dialog.waitFor({state:'detached'});
    }
    async function verifyPDF(filename,count) {
      const readyDownload=page.waitForEvent('download',{timeout:30000});
      const problem=ss('status').filter({hasText:/./}).and(dialog.locator('.ss-error')).waitFor({timeout:30000})
        .then(async()=>{throw Error('Export failed: '+await ss('status').innerText());});
      const download=await Promise.race([readyDownload,problem,ss('download').click().then(()=>readyDownload)])
        .catch(async e=>{
          console.error('Synthetic export diagnostic',await dialog.evaluate(d=>({
            label:d.querySelector('[data-ss=status]')?.textContent,
            ready:!!window.jspdf?.jsPDF,
            pages:d.querySelector('[data-ss=count]')?.textContent
          })).catch(()=>null),f.failed,f.errors);
          throw e;
        });
      assert.equal(download.suggestedFilename(),filename);
      const pdf=fs.readFileSync(await download.path()).toString('latin1');
      assert.ok(pdf.startsWith('%PDF-'));
      assert.equal((pdf.match(/\/Type\s*\/Page\b/g)||[]).length,count,'PDF matches preview');
    }
    await page.goto(origin,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>document.querySelector('#appShell')&&!document.getElementById('moshEntry36'),null,{timeout:30000});
    await page.locator('#appSidebar .nav a[href="?section=sales"]').click();
    await page.locator('#salesApp.active').waitFor();
    await menu('التقارير والإعدادات','إعدادات المبيعات');
    const settings=page.locator('#salesDynamic button[data-m15="sales"][data-value="stationery"]');
    await settings.click();
    await ready('editor');
    assert.ok(requests.length,'Read the shared settings');
    await ss('contract').click();
    for (const key of ['first','middle','last']) {
      await ss(key).click();
      assert.equal(await ss(key).getAttribute('aria-pressed'),'true');
      await ss('memo').fill('QA'+key.toUpperCase());
      await ready('editor');
    }
    await ss('foot').selectOption('custom');
    await ss('contact').fill('QACONTACT');
    await ready('editor');
    await ss('copy').click();
    await ss('undo').click();
    await ss('first').click();
    assert.equal(await ss('memo').inputValue(),'QAFIRST');
    assert.notEqual(await ss('foot').inputValue(),'custom');
    await ss('quote').click();
    await ready('editor');
    assert.equal(await ss('roles').isVisible(),false);
    await ss('memo').fill('QAQUOTE');
    await ss('save').click();
    await ss('status').filter({hasText:'تم حفظ'}).waitFor();
    assert.equal(puts.length,1);
    assert.equal(puts[0].body._version,0);
    assert.equal(puts[0].csrf,f.boot.csrfToken);
    assert.equal(saved.styles.last.contact,'QACONTACT');
    for (const key of ['quote','first','middle','last']) assert.equal(saved.styles[key].memo,'QA'+key.toUpperCase());
    await close();

    await settings.click();
    await ready('editor');
    await ss('contract').click();
    await ss('middle').click();
    assert.equal(await ss('memo').inputValue(),'QAMIDDLE');
    await close();

    await menu('العروض والعقود','عقود البيع');
    await page.locator('#salesDynamic tr.data').filter({hasText:'MSC/00428'}).click();
    await resetMarkers();
    await page.locator('#salesDynamic button[onclick="openServiceContractPreview()"]').click();
    await ready('preview');
    const contract=await markers();
    for (const label of ['QAFIRST','QAMIDDLE','QALAST','QACONTACT','QAITEM001','QAITEM074','QASCOPE','QASIGNER'])
      assert.ok(contract.includes(label),'Missing contract label '+label);
    assert.equal((contract.match(/QAITEM\d+/g)||[]).length,74);
    assert.ok(!contract.includes('QAQUOTE'));
    await ss('next').click();
    assert.equal(await ss('prev').isEnabled(),true);
    const pageCount=contract.match(/QAFIRST|QAMIDDLE|QALAST/g).length;
    await verifyPDF('MOSH-Contract-MSC-00428.pdf',pageCount);
    assert.ok(contract.includes('QAPERSON') && !contract.includes('QAPHONE'));
    await ss('customize').click();
    await sd('terms.0.preset').selectOption('half');
    assert.match(await sd('terms.0.body').inputValue(),/740/);
    await sd('terms.1.enabled').check();
    await sd('terms.1.preset').selectOption('two');
    await tab('stages').click();
    await sd('addStage').click();
    await sd('stages.0.title').fill('QASTAGE');
    await sd('stages.0.date').fill('2027-01-16');
    await ready('preview');
    assert.ok((await markers()).includes('QASTAGE'));
    await ss('apply').click();
    await ss('apply').waitFor({state:'hidden'});
    assert.equal(await page.evaluate(()=>workingServiceContract.salesPrint.stages[0].title),'QASTAGE');
    assert.equal(await page.evaluate(()=>state.serviceContracts[0].salesPrint),undefined);
    await ss('back').click();
    await dialog.waitFor({state:'detached'});

    await menu('العروض والعقود','عروض الأسعار');
    await page.locator('#salesDynamic tr.data').filter({hasText:'S00084'}).click();
    await page.locator('#fNotes').fill('QADRAFT');
    await resetMarkers();
    await page.locator('#salesDynamic button[onclick="previewQuote()"]').click();
    await ready('preview');
    const quote=await markers();
    for (const label of ['QAQUOTE','QAPRODUCT','QADRAFT']) assert.ok(quote.includes(label),'Missing quotation label '+label);
    assert.doesNotMatch(quote,/QA-INTERNAL-ONLY|QAFIRST|QAMIDDLE|QALAST|QACONTACT|QAPRICING/);
    assert.ok(quote.includes('QAPERSON') && !quote.includes('QAPHONE'));
    await verifyPDF('MOSH-Quote-S00084.pdf',1);
    await ss('customize').click();
    await sd('showIntro').check();
    await sd('intro').fill('QACUSTOM');
    await tab('client').click();
    await sd('visible.phone').check();
    await tab('terms').click();
    await sd('terms.2.enabled').uncheck();
    await sd('addTerm').click();
    await sd('terms.5.title').fill('QAEXTRA');
    await resetMarkers();
    await sd('terms.5.body').fill('QAEXTRABODY');
    await ready('preview');
    const changed=await markers();
    assert.match(changed,/QAEXTRABODY/);
    assert.match(changed,/QACUSTOM/);
    assert.match(changed,/QAPHONE/);
    assert.doesNotMatch(changed,/QADRAFT|QASTAGE|QA-INTERNAL/);
    await ss('apply').click();
    await ss('apply').waitFor({state:'hidden'});
    await close();
    await resetMarkers();
    await page.locator('#salesDynamic button[onclick="previewQuote()"]').click();
    await ready('preview');
    assert.match(await markers(),/QAEXTRABODY/);
    assert.doesNotMatch(await markers(),/QADRAFT/);
    await page.setViewportSize({width:390,height:844});
    await ss('customize').click();
    await tab('client').click();
    assert.equal(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1 && d.querySelector('[data-ss=documentTools]').clientHeight>100),true);
    await ss('customize').click();
    await close();
    assert.equal(await page.locator('#fNotes').inputValue(),'QADRAFT');
    assert.equal(await page.evaluate(()=>state.quotations.find(q=>q.id==='quote1').notes),'QAPRICING');
    assert.equal(puts.length,1,'Preview and download do not write settings');
    assert.ok(requests.every(actor=>actor===f.boot.user.id));
    assert.deepEqual(f.failed.filter(s=>s.includes('sales-stationery')),[]);
    assert.deepEqual(f.errors,[]);
    console.log('PASS Sales settings, independent contract layouts, save, real previews and both PDFs.');
  } finally { await context.close(); }
}

module.exports={verify};
if (require.main===module) (async()=>{
  const {chromium}=require(process.env.CI?'playwright-core':'playwright');
  const browser=await chromium.launch({
    ...(process.env.MOSH_BROWSER_PATH?{executablePath:process.env.MOSH_BROWSER_PATH}:{channel:process.env.MOSH_TEST_BROWSER||'chrome'}),
    headless:true,args:['--disable-background-networking','--disable-component-update','--disable-sync','--no-first-run','--host-resolver-rules=MAP * ~NOTFOUND']
  });
  try { await verify(browser); } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
