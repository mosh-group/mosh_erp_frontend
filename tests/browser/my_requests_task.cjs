// Open the current task from My requests, with no live services or account data.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup, origin} = require('./manager_distribution.cjs');

async function run(browser) {
  const page = await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1366,height:900}});
  page.setDefaultTimeout(8000);
  const errors = [], writes = [], lookups = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', req => {
    const path = new URL(req.url()).pathname;
    if (req.method()!=='GET' && /^\/api\/(operations|tasks|task-views|transactions)\b/.test(path)) writes.push(path);
  });
  const {tasks} = await setup(page, boot => {boot.operationsRequests={enabled:true};});
  const me = 'fixture-manager';
  const request = (id,title,taskId,received=false) => ({
    id,title,requestNo:'REQ-'+id,_version:1,type:'employee',status:'active',
    creatorId:received?'other':me,ownerId:received?me:'other',creatorName:received?'سارة':'مدير الاختبار',
    ...(taskId ? {taskId,taskNo:'TASK-'+taskId,taskTitle:'عنوان قديم في الطلب'} : {})
  });
  const items = [
    request('1','طباعة الكتيّب','print'), request('2','طلب مستقل'),
    request('3','تصوير المعرض','film',true), request('4','توصيل الأوراق','blocked',true)
  ];
  const descriptions = {print:'اطبع خمس نسخ من التصميم الأخير',film:'صوّر المدخل بعد تركيب اللوحة'};
  const ok = (route,data) => route.fulfill({json:{success:true,data}});
  await page.route('**/api/operations/requests*', route => ok(route,{userId:me,items}));
  await page.route('**/api/tasks/*', route => {
    const id = new URL(route.request().url()).pathname.split('/').pop();
    lookups.push(id);
    if (!descriptions[id]) return route.fulfill({status:403,json:{success:false,message:'المهمة غير متاحة لهذا الحساب'}});
    // The shortcut must fetch the linked child rather than its parent or its whole project.
    const child = {...tasks[1],id,parentTaskId:tasks[0].id,taskNo:'TASK-'+id,title:'مهمة محدّثة '+id,
      description:descriptions[id],attachments:[{key:'brief',name:'brief.pdf',mime:'application/pdf',size:512}]};
    return ok(route,child);
  });

  await page.goto(origin);
  await page.waitForFunction(() => window.OperationsRequests && !document.getElementById('moshEntry36'));
  await page.evaluate(() => OperationsRequests.mine());
  const dialog = page.locator('#operationsRequestDialog');
  const search = dialog.locator('[name=search]');
  const openTask = dialog.locator('[data-or=task]:visible');
  const openRequest = dialog.locator('[data-or=detail]:visible');
  const tab = key => dialog.locator('[data-or=tab][data-or-id='+key+']');
  const back = dialog.locator('[data-or=back]');
  const taskBack = page.locator('[data-or=task-back]:visible');

  async function checkList(key,query) {
    await search.waitFor();
    assert.equal(await tab(key).getAttribute('aria-pressed'),'true');
    assert.equal(await search.inputValue(),query);
    assert.equal(await openRequest.count(),1);
    assert.ok((await openRequest.innerText()).includes(query));
    assert.equal(await openTask.count(),1,'Only the matching linked task should be available');
  }

  await search.fill('طلب مستقل');
  assert.equal(await openTask.count(),0,'An unlinked request has no shortcut');
  await openRequest.click();
  await dialog.getByText('طلب مستقل',{exact:true}).waitFor();
  assert.equal(await openTask.count(),0);
  await back.click();

  for (const [key,query,id] of [['sent','طباعة','print'],['in','تصوير','film']]) {
    if (key==='in') {
      await page.setViewportSize({width:390,height:820});
      await tab(key).click();
    }
    await search.fill(query);
    await checkList(key,query);
    await openTask.click();
    await page.getByText(descriptions[id]).waitFor();
    assert.equal(lookups.at(-1),id);
    const linked=page.locator('#operationsLinkedTaskDialog');
    await linked.getByText('مهمة محدّثة '+id).waitFor();
    await linked.locator('summary').filter({hasText:'المرفقات'}).click();
    await linked.locator('[data-file34-link=brief][data-file34-view="1"]').waitFor();
    await linked.locator('summary').filter({hasText:'المحادثة'}).click();
    await linked.getByText('محادثة محفوظة').waitFor();
    assert.equal(await linked.locator('input, textarea, [contenteditable=true]').count(),0);
    if (key==='sent') await page.keyboard.press('Escape');
    else await taskBack.click();
    await taskBack.waitFor({state:'hidden'});
    await checkList(key,query);

    await openRequest.click();
    await back.waitFor();
    await openTask.click();
    await page.getByText(descriptions[id]).waitFor();
    await taskBack.click();
    await back.click();
    await checkList(key,query);
  }

  await search.fill('توصيل');
  await openTask.click();
  await page.getByText('المهمة غير متاحة لهذا الحساب.').waitFor();
  assert.equal(lookups.at(-1),'blocked');
  await taskBack.click();
  await checkList('in','توصيل');
  assert.deepEqual(writes,[],'Looking up the task must not modify requests or tasks');
  assert.deepEqual(errors,[]);
}

(async () => {
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    await run(browser);
    console.log('PASS My requests linked tasks, current brief, return navigation, filters and unavailable tasks');
  } finally {await browser.close();}
})().catch(error => {console.error(error);process.exitCode=1;});
