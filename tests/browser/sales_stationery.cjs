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
  'Access-Control-Allow-Methods':'GET, PUT, POST, OPTIONS',
  'Access-Control-Allow-Headers':'Content-Type, X-CSRF-TOKEN, Idempotency-Key, X-Mosh-Account'
};

function documents(state) {
  state.operations18.approvers=[];
  const customer = state.customers[0].name;
  state.staffProfiles.push(
    {id:'E-contact',name:'QA-QUOTE-CONTACT',department:'المبيعات',active:true,employmentStatus:'active'},
    {id:'E-designer',name:'QA-DESIGNER',department:'التصميم',active:true,employmentStatus:'active'},
    {id:'E-former',name:'QA-FORMER-SALES',department:'المبيعات',active:false,employmentStatus:'inactive'}
  );
  state.quotations = [{
    id:'quote1', number:'S00084', title:'عرض اختبار', customer, customerId:state.customers[0].id,
    salesperson:'QA-SALES-REP', createdBy:'QA-PREPARER', status:'draft', _version:1, salesReview:{state:'approved'},
    currency:'USD', createdAt:'2026-12-29T10:00:00Z', deliveryDate:'',
    expiration:'2027-01-16', notes:'QAPRICING', followupNotes:[{text:'QA-INTERNAL-ONLY'}],
    lines:[
      {type:'product', product:'طباعة', description:'QAPRODUCT', qty:4, price:50, discount:10, tax:0, cost:25},
      {type:'section',description:'قسم إضافي'}
    ],
    optional:[], quoteBuilder:{headers:[],footers:[]}, chatter:[]
  },{
    // Historical confirmed orders may have no review record or optional fields.
    id:'older',number:'S00323',status:'order',customer,_version:4,
    lines:[{type:'product',product:'old',price:15,qty:3,discount:0,tax:0}]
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
    f.boot.user.moduleOverrides.sales.reports=true;
    documents(f.boot.state);
    const puts=[], requests=[],approvalChecks=[];
    let nextNumber=324;
    await page.route('**/api/sales/document-number',route=>{
      if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
      return route.fulfill({headers,json:{success:true,data:{number:'S'+String(nextNumber++).padStart(5,'0')}}});
    });
    await page.route('**/api/sales/quotation-review',route=>{
      const request=route.request();
      if(request.method()==='OPTIONS')return route.fulfill({status:204,headers});
      const body=request.postDataJSON();
      approvalChecks.push(body);
      const quotation=f.boot.state.quotations.find(q=>q.id===body.id);
      return route.fulfill({headers,json:{success:true,data:{quotation}}});
    });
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
        if (String(text).includes('QA') || text==='معاينة داخلية فقط' || text==='قسم المبيعات' || text==='مندوب المبيعات') window.fixtureMarkers.push(String(text));
        return draw.call(this,text,...args);
      };
    });
    const dialog=page.locator('#salesStationeryDialog[open]');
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
    async function previewQuote() {
      await resetMarkers();
      await page.locator('#salesDynamic button[onclick="previewQuote()"]').click();
      await ready('preview');
      return markers();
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
    const retiredSalesReports=['reports15','salesreport','customerreport','salespeople','productsreport'];
    const sales=page.locator('#salesApp');
    assert.equal(await sales.locator('[onclick*="openDeptExecReportStep3"],[data-m15="sales-exec"]').count(),0);
    for (const route of retiredSalesReports) {
      assert.equal(await sales.locator(`[data-m15="sales"][data-value="${route}"],[onclick="salesList('${route}')"]`).count(),0,route);
      await page.evaluate(type=>window.salesList(type),route);
      assert.equal(await sales.locator('#salesDynamic').getByRole('heading',{name:'قسم المبيعات',exact:true}).isVisible(),true,route);
    }
    await page.locator('#m15Tabs_sales .pv-menu-trigger').click();
    const groups=page.locator('.pv-menu-group:visible');
    assert.equal(await groups.filter({hasText:'التقارير'}).count(),0);
    await groups.filter({hasText:'الإعدادات'}).click();
    const settingsMenu=page.locator('.pv-menu-leaf:visible');
    assert.equal(await settingsMenu.filter({hasText:'تقارير المبيعات'}).count(),0);
    await settingsMenu.filter({hasText:'إعدادات المبيعات'}).click();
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
    await ss('back').click();
    await dialog.waitFor({state:'detached'});

    await page.evaluate(()=>{currentSalesMode='orders';openQuote('older',false);});
    await page.locator('#salesDynamic button[onclick="previewQuote()"]').click();
    await ready('preview');
    assert.equal(await ss('download').isVisible(),true);
    await verifyPDF('MOSH-Quote-S00323.pdf',1);
    await close();
    await menu('العروض والعقود','عروض الأسعار');
    await page.locator('#salesDynamic tr.data').filter({hasText:'S00084'}).click();
    const contact=page.locator('select#fQuotationContactName');
    assert.equal(await contact.inputValue(),'');
    assert.equal(await contact.getByRole('option',{name:'QA-DESIGNER',exact:true}).count(),0);
    assert.equal(await contact.getByRole('option',{name:'QA-FORMER-SALES',exact:true}).count(),0);
    const legacy=await previewQuote();
    assert.match(legacy,/قسم المبيعات/);
    assert.doesNotMatch(legacy,/QA-PREPARER|QA-SALES-REP|QA-QUOTE-CONTACT/);
    assert.doesNotMatch(await markers(),/معاينة داخلية فقط/);
    await verifyPDF('MOSH-Quote-S00084.pdf',1);
    assert.deepEqual(approvalChecks,[{id:'older',version:4,action:'authorize-output'},
      {id:'quote1',version:1,action:'authorize-output'}]);
    await close();
    await contact.selectOption({label:'QA-QUOTE-CONTACT'});
    await page.locator('#fNotes').fill('QADRAFT');
    const quote=await previewQuote();
    for (const label of ['QAQUOTE','QAPRODUCT','QADRAFT','قسم المبيعات','QA-QUOTE-CONTACT']) assert.ok(quote.includes(label),'Missing quotation label '+label);
    assert.doesNotMatch(quote,/QA-PREPARER|QA-SALES-REP|QA-INTERNAL-ONLY|QAFIRST|QAMIDDLE|QALAST|QACONTACT|QAPRICING/);
    assert.match(quote,/معاينة داخلية فقط/);
    assert.equal(await ss('print').isVisible(),false);
    assert.equal(await ss('download').isVisible(),false);
    assert.equal(approvalChecks.length,2);
    await page.emulateMedia({media:'print'});
    assert.equal(await ss('viewer').isVisible(),false);
    await page.emulateMedia({media:'screen'});
    await close();
    assert.equal(await page.locator('#fNotes').inputValue(),'QADRAFT');
    assert.equal(await page.evaluate(()=>state.quotations.find(q=>q.id==='quote1').notes),'QAPRICING');
    assert.equal(await page.evaluate(()=>state.quotations.find(q=>q.id==='quote1').salesperson),'QA-SALES-REP');
    const orderLines=page.locator('#orderLines');
    const rows=orderLines.locator('#lineRows tr');
    const columns=await orderLines.locator('thead th').allInnerTexts();
    assert.deepEqual(columns,['الخدمة','الوصف','الكمية','سعر الوحدة','حسم سابق %','ضريبة %','المجموع','']);
    await orderLines.getByRole('button',{name:'+ إضافة خدمة يدوياً',exact:true}).click();
    const service=rows.last();
    assert.equal(await rows.first().locator('td').count(),columns.length);
    assert.equal(await service.locator('td').count(),columns.length);
    for (const [index,value] of [[0,'تصميم'],[2,'2'],[3,'20'],[5,'5']]) {
      const input=service.locator('td').nth(index).locator('input');
      await input.fill(value);
      await input.press('Tab');
    }
    assert.equal(await service.locator('td').nth(6).innerText(),'42.00');
    assert.equal(await orderLines.locator('#grandTotal').innerText(),'222.00');
    await orderLines.getByRole('button',{name:'+ إضافة ملاحظة',exact:true}).click();
    for (const row of [rows.nth(1),rows.last()]) {
      assert.deepEqual(await row.locator('td').evaluateAll(cells=>cells.map(cell=>cell.colSpan)),[columns.length-1,1]);
    }
    const dates={};
    for (const [id,key] of [['fDocDate','deliveryDate'],['fExpiration','expiration']]) {
      const input=page.locator('#'+id);
      const wrapper=page.locator('.m14-date').filter({has:input});
      const icon=wrapper.getByRole('button');
      const before=await input.inputValue();
      await icon.click();
      await page.locator('#'+id+':open').waitFor({state:'attached'});
      await page.keyboard.press('Escape');
      assert.equal(await input.inputValue(),before);
      await icon.click();
      await page.locator('#'+id+':open').waitFor({state:'attached'});
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      const selected=await input.inputValue();
      assert.match(selected,/^\d{4}-\d{2}-\d{2}$/);
      assert.notEqual(selected,before);
      assert.equal(await wrapper.locator('.m14-date-text').inputValue(),selected.split('-').reverse().join(' / '));
      dates[key]=selected;
    }
    let update;
    await page.route('**/api/transactions',route=>{
      if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
      const {operations}=route.request().postDataJSON();
      const changes=operations.map(({resource,id,data})=>{
        assert.equal(resource,'quotations');
        const previous=f.boot.state.quotations.find(q=>q.id===id);
        if (id==='quote1') update=data;
        const record={...previous,...data,id,_version:(previous?._version||0)+1,salesReview:{state:'draft'}};
        if (previous) Object.assign(previous,record);
        else f.boot.state.quotations.push(record);
        return {resource,id,data:record};
      });
      return route.fulfill({headers,json:{success:true,data:{changes}}});
    });
    await page.locator('#salesDynamic button[onclick="saveQuoteForm()"]').click();
    await page.locator('#salesDynamic tr.data').filter({hasText:'S00084'}).click();
    assert.equal(update.deliveryDate,dates.deliveryDate);
    assert.equal(update.expiration,dates.expiration);
    assert.equal(update.lines[0].cost,25);
    assert.equal(await orderLines.locator('#marginTotal').innerText(),'120.00 (54.5%)');
    assert.equal(await page.locator('#fDocDate').inputValue(),dates.deliveryDate);
    assert.equal(await page.locator('#fExpiration').inputValue(),dates.expiration);
    assert.equal(update.quoteBuilder.quotationContactName,'QA-QUOTE-CONTACT');
    assert.equal(await contact.locator('option:checked').innerText(),'QA-QUOTE-CONTACT');
    assert.equal(await page.evaluate(()=>getQ().createdBy),'QA-PREPARER');
    await contact.selectOption('');
    await page.locator('#salesDynamic button[onclick="saveQuoteForm()"]').click();
    await page.locator('#salesDynamic tr.data').filter({hasText:'S00084'}).click();
    assert.equal(update.quoteBuilder.quotationContactName||'','');
    assert.equal(await contact.inputValue(),'');
    const cleared=await previewQuote();
    assert.match(cleared,/قسم المبيعات/);
    assert.doesNotMatch(cleared,/QA-QUOTE-CONTACT|QA-PREPARER|QA-SALES-REP/);
    await close();
    await page.evaluate(()=>duplicateQuote());
    assert.equal(await page.evaluate(()=>getQ().createdBy),f.boot.user.name);
    assert.equal(await page.evaluate(()=>state.quotations.find(q=>q.id==='quote1').createdBy),'QA-PREPARER');
    await menu('العروض والعقود','عروض الأسعار');
    await page.locator('#salesDynamic button[onclick="newQuote()"]').click();
    assert.equal(await contact.inputValue(),'');
    assert.equal(await page.evaluate(()=>getQ().createdBy),f.boot.user.name);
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
