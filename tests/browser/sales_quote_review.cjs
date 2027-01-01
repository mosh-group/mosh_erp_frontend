// Real Sales screens, synthetic role changes and an offline versioned API.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {setup,origin}=require('./manager_distribution.cjs');

async function exercise(browser){
  const events=[],errors=[],note='يرجى تصحيح سعر الخدمة';
  let quote;
  async function visit(manager,work){
    const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1366,height:840}});
    page.setDefaultTimeout(5800);
    page.on('pageerror',err=>errors.push(err.message));
    page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())});
    page.on('dialog',dialog=>dialog.type()==='prompt'?dialog.accept(note):dialog.accept());
    await setup(page,({state,user})=>{
      Object.assign(user,{department:'المبيعات',canReviewSalesQuotes:manager,
        employeeId:manager?'M':'A',roleId:manager?'role_manager':'role_employee',
        taskScope:manager?'department':'mine',id:manager?'fixture-manager':'fixture-rep',
        name:manager?'مدير المبيعات':'موظف المبيعات'});
      if(!manager)Object.assign(user,{salesCustomerRevision:'scope',salesCustomerActions:['list','details','create','edit']});
      user.moduleOverrides.sales=manager?{...user.moduleOverrides.editing}:{view:true,running:true};
      state.departmentManagers={'المبيعات':'M'};
      state.staffProfiles[0].department=state.staffProfiles[1].department='المبيعات';
      state.operations18.approvers=[];
      state.customers=[{id:'one',name:'عميل أول'}];
      state.salesTasks=[];
      state.quotations=quote?[structuredClone(quote)]:[];
    });
    const reply=(route,data)=>route.fulfill({json:{success:true,data}});
    await page.route('**/api/sales/document-number',route=>reply(route,{number:'S00470'}));
    await page.route('**/api/transactions',route=>{
      const {operations}=route.request().postDataJSON();
      assert.equal(operations.length,1);
      const [{resource,id,data,version}]=operations;
      assert.equal(resource,'quotations');
      assert.equal(Object.hasOwn(data,'salesReview'),false);
      if(quote){
        assert.equal(id,quote.id);
        assert.equal(version,quote._version);
      }
      quote={...quote,...data,id,_version:(quote?._version||0)+1,salesReview:quote?.salesReview||{state:'draft'}};
      events.push('save');
      return reply(route,{transactionId:'transaction'+events.length,changes:[{id,resource,data:quote}]});
    });
    await page.route('**/api/sales/quotation-review',route=>{
      const payload=route.request().postDataJSON();
      const {id,version,action}=payload;
      assert.equal(route.request().method(),'POST');
      assert.equal(id,quote.id);
      assert.equal(version,quote._version);
      if(action==='return')assert.equal(payload.note,note);
      assert.equal(manager,action!=='submit');
      const state={submit:'pending',approve:'approved',return:'returned'}[action];
      assert.ok(state);
      quote={...quote,_version:version+1,salesReview:{state,note:payload.note||'',by:manager?'مدير المبيعات':'موظف المبيعات'}};
      events.push(action);
      return reply(route,{quotation:quote});
    });
    await page.route('**/api/quotations/**',route=>{
      assert.equal(route.request().method(),'PATCH');
      assert.equal(quote.salesReview.state,'approved');
      assert.deepEqual(route.request().postDataJSON(),{_version:quote._version,status:'order'});
      quote={...quote,status:'order',_version:quote._version+1};
      events.push('order');
      return reply(route,quote);
    });
    const area=page.locator('#salesDynamic');
    const control=key=>area.locator('[data-qr-action="'+key+'"]');
    const field=key=>area.locator('[data-quote-field="'+key+'"]');
    try{
      const notice=quote && ['returned','pending'].includes(quote.salesReview.state) && events.filter(key=>key==='submit').length===1;
      await page.goto(origin+'/?section='+(notice?'dashboard':'sales'));
      await page.locator(notice?'#dashboardApp.active':'#salesApp.active').waitFor();
      await page.waitForFunction(()=>window.MoshAuth37?.current());
      if(notice){
        assert.ok(await page.evaluate(id=>window.MoshQuoteReview.openNotice(id),quote.id));
        await area.locator('.qr-strip').waitFor();
      }else await page.evaluate(()=>salesList('quotes'));
      if(quote&&!notice){
        const key=quote.salesReview.state;
        await area.locator('[data-qr-filter="'+key+'"]').click();
        await area.locator('tr.data').filter({hasText:'S00470'}).click();
      }
      await work({area,control,field,page});
      assert.deepEqual(errors,[]);
    }catch(error){
      console.error({manager,events,errors,status:quote?.salesReview?.state,visible:(await area.innerText()).slice(0,320)});
      throw error;
    }finally{await page.close()}
  }
  await visit(false,async({area,control,field})=>{
    await area.locator('[onclick="newQuote()"]').click();
    await area.locator('#fCustomer').selectOption({value:'عميل أول'});
    await area.locator('#fQuoteCurrency').selectOption('USD');
    await area.locator('[onclick="addProductLine()"]').click();
    await field('product').fill('تصميم');
    await field('price').fill('100');
    assert.equal(await control('approve').count(),0);
    await control('submit').click();
    await area.locator('.qr-pending').waitFor();
    assert.equal(await control('order').count(),0);
    assert.ok(await field('price').isDisabled());
    assert.ok(await area.locator('[onclick="previewQuote()"]').isEnabled());
  });
  await visit(true,async({control,area})=>{
    assert.equal(await area.locator('[onclick="deleteQuote()"]').count(),0);
    await control('return').click();
    await area.locator('.qr-returned').waitFor();
    assert.ok((await area.locator('.qr-summary').innerText()).includes(note));
  });
  await visit(false,async({control,field,area})=>{
    assert.ok((await area.locator('.qr-summary').innerText()).includes(note));
    await field('price').fill('110');
    await control('submit').click();
    await area.locator('.qr-pending').waitFor();
    assert.equal(quote.lines[0].price,110);
  });
  await visit(true,async({control,area,field,page})=>{
    await field('price').fill('120');
    await control('approve').click();
    await area.locator('.qr-approved').waitFor();
    assert.equal(quote.lines[0].price,120);
    assert.equal(quote.status,'draft');
    assert.ok(await control('order').isEnabled());
    // Local edits to a released document cannot reuse the previous approval.
    await field('price').fill('135');
    await area.locator('.qr-draft').waitFor();
    assert.ok(await control('order').isDisabled());
    assert.equal(await page.evaluate(()=>MoshQuoteReview.canRelease(getQ())),false);
    assert.equal(quote.lines[0].price,120);
  });
  await visit(false,async({control,area,field,page})=>{
    assert.equal(await field('price').inputValue(),'120');
    assert.ok(await page.evaluate(()=>MoshQuoteReview.canRelease(getQ())));
    await control('order').click();
    await area.locator('tr.data').filter({hasText:'S00470'}).waitFor();
    assert.equal(quote.status,'order');
  });
  assert.deepEqual(events.filter(key=>key!=='save'),['submit','return','submit','approve','order']);
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND']});
  try{await exercise(browser);console.log('PASS quotation submit, lock, return, resubmit, manager edit + approval, customer confirmation')}
  finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
