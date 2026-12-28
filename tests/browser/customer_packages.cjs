// Run with Node and Playwright. Chromium is offline, including for all writes.
const assert = require('node:assert/strict');
const {fixtureSignIn} = require('./fixture_signin.cjs');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');

const root = path.resolve(__dirname, '../..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'api-map.json'), 'utf8'));
const origin = 'http://localhost:5500';
const customer = {id: 'CUST/00100', name: 'شركة الأفق', _version: 1};
const packageId = '01JHQ85D1E8N5V4QXJHN8XAWQV';
const pkgPath = '/api/customer-packages';
const user = {
  id: 'TEST-OWNER', name: 'مدير الفريق', username: 'test-owner',
  active: true, isRoot: true, roleId: 'role_programmer', taskScope: 'all',
  department: 'الإدارة', landing: 'dashboard', _version: 1,
  customerPackagePermissions: {view: true, create: true, link: true}
};

function bootstrap() {
  const state = {salesOrders: []};
  function set(key, value) {
    const keys = key.split('.');
    let target = state;
    for (const name of keys.slice(0, -1)) target = target[name] ||= {};
    target[keys.at(-1)] = value;
  }
  for (const resource of Object.values(manifest.resources)) {
    set(resource.statePath, resource.mode === 'map' ? {} : []);
  }
  for (const key of Object.values(manifest.settings)) set(key, {});
  state.customers = [customer];
  return {
    state, user, users: [user], roles: [], security: {sessionMinutes: 480},
    resources: manifest.resources, settingPaths: manifest.settings,
    loadedResources: Object.keys(manifest.resources), settings: {}, csrfToken: 'test-token', revision: 1
  };
}

async function fixtures(page) {
  const boot = bootstrap();
  const writes = [];
  let createOnly = false;
  let pkg, archived;
  const price = ({serviceFee, adFee}) => {
    Object.assign(pkg, {version:(pkg.version || 0) + 1, serviceFee, adFee,
      customerTotal:(Number(serviceFee) + Number(adFee)).toFixed(2),
      adMargin:(Number(adFee) - Number(pkg.budget)).toFixed(2), billingStatus:'pending'});
  };
  await fixtureSignIn(page, () => boot);
  await page.context().route('**/*', async route => {
    const request = route.request();
    const {hostname, pathname} = new URL(request.url());
    if (pathname.startsWith('/api/')) {
      const method = request.method();
      const body = method === 'POST' ? request.postDataJSON() : null;
      if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) writes.push({method, pathname, body});
      let data = {items: [], employees: [], totals: {}, capabilities: {}};
      if (pathname === '/api/bootstrap') data = boot;
      else if (pathname === pkgPath && method === 'POST') {
        pkg = {
          ...body, id: packageId, number: 'PKG-000001', customer: customer.name,
          createdBy: user.name, createdAt: '2026-12-16T08:30:00Z', tasks: [],
          counts: {post: {created: 0, done: 0}, story: {created: 0, done: 0}, reel: {created: 0, done: 0}}
        };
        if (body.serviceFee) price(body);
        data = createOnly ? {id: packageId} : pkg;
      } else if (pathname === pkgPath + '/' + packageId + '/pricing' && method === 'POST') {
        price(body);
        data = pkg;
      } else if (pathname === pkgPath + '/' + packageId + '/invoice-draft' && method === 'POST') {
        const invoice = {id:'inv-01', number:'INV-001', status:'draft'};
        Object.assign(pkg, {billingStatus:'draft', version:pkg.version + 1, invoice});
        data = {invoice, created:true};
      } else if (pathname === pkgPath + '/' + packageId + '/archive' && method === 'POST') {
        archived = {...pkg, archive:{...pkg.archivePreview, at:'2026-12-17T10:00:00Z', by:user.name, reason:body.reason}};
        delete archived.archivePreview;
        pkg = undefined;
        data = {id:packageId, archived:true};
      } else if (pathname === pkgPath) {
        const row = new URL(request.url()).searchParams.has('archived') ? archived : pkg;
        data = {items: row ? [{...row, tasks: undefined}] : []};
      } else if (pathname === pkgPath + '/' + packageId) data = pkg || archived;
      else if (pathname === '/api/r34/cancelled-tasks') data = {canRestore:true,items:[
        {id:'201',title:'Archived reel', canRestore:false, cancellation:{packageId,reason:'Test reason'},
          history:[{text:'Archived work'}],workChat:[{id:'m1',text:'Saved chat'}],attachments:[{name:'file.txt',key:'test/file'}]},
        {id:'202',title:'Unrelated task',cancellation:{reason:'Other'}}
      ]};
      else if (pathname === '/api/task-views/reserve') {
        const nextId = 201 + boot.state.salesTasks.length;
        data = {first: nextId, last: nextId};
      } else if (pathname === '/api/tasks' && method === 'POST') {
        data = {...body, _version: 1, createdBy: user.name};
        boot.state.salesTasks.push(data);
        if (body.customerPackageId === packageId && body.packageItemType === 'reel') {
          pkg.tasks.push({...data, done: false, canOpen: true});
          pkg.counts.reel.created++;
        }
      } else if (pathname === '/api/task-views/family/201') data = boot.state.salesTasks;
      return route.fulfill({
        json: {success: true, data},
        headers: {
          'Access-Control-Allow-Origin': origin,
          'Access-Control-Allow-Credentials': 'true',
          'Access-Control-Allow-Headers': 'Content-Type, X-CSRF-TOKEN, Idempotency-Key, X-Mosh-Account',
          'Access-Control-Allow-Methods': 'GET, HEAD, POST, PATCH, DELETE, OPTIONS'
        }
      });
    }
    if (hostname !== 'localhost') return route.abort();
    const file = path.resolve(root, '.' + decodeURIComponent(pathname === '/' ? '/index.html' : pathname));
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      return route.fulfill({status: 404, body: ''});
    }
    const types = {'.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
      '.html': 'text/html', '.svg': 'image/svg+xml', '.woff2': 'font/woff2'};
    return route.fulfill({body: fs.readFileSync(file), contentType: types[path.extname(file)] || 'application/octet-stream'});
  });
  return {
    writes,
    funding(budget, spentAmount, remainingAmount) { Object.assign(pkg, {budget, spentAmount, remainingAmount}); },
    restrictToCreation(active = true) { createOnly = active; },
    readyForBilling() {
      pkg.counts.reel = {created:1, done:1};
      pkg.billingStatus = 'ready';
    },
    allowArchive(extra = {}) { pkg.archivePreview = {roots:1, branches:2, review:1, key:'f'.repeat(64), ...extra}; },
    finishReel() {
      Object.assign(pkg.tasks[0], {status: 'completed', done: true, employeeState: 'finished'});
      pkg.counts.reel.done = 1;
    }
  };
}

async function checkPricing(page, fixtures) {
  const {writes} = fixtures;
  fixtures.restrictToCreation(false);
  const access = grants => page.evaluate(grants => {
    MoshApi.user.customerPackagePermissions = {view:true, ...grants};
    document.dispatchEvent(new CustomEvent('mosh:permissions-applied'));
  }, grants);
  await access({create:true, pricing:true, price:true});
  const dialog = page.locator('#customerPackagesDialog');
  const detail = dialog.locator('[data-cp=detail]');
  const nav = page.locator('#customerPackagesNav');
  await nav.click();
  await dialog.locator('[data-cp=compose]').click();
  const form = dialog.locator('#customerPackageForm');
  await form.locator('select[name=customerId]').selectOption(customer.id);
  await form.locator('[name=name]').fill('باقة ممولة');
  await form.locator('[name=reel]').fill('1');
  await form.locator('[name=budget]').fill('1000');
  await form.locator('[name=serviceFee]').fill('500');
  const count = writes.length;
  const submit = form.locator('[type=submit]');
  await submit.click();
  assert.equal(writes.length, count, 'Prices must be supplied together');
  await form.locator('[name=adFee]').fill('999.99');
  await submit.click();
  assert.equal(writes.length, count, 'The customer ad fee must cover the net budget');
  await form.locator('[name=adFee]').fill('1300');
  const preview = dialog.locator('#cpPricePreview bdi');
  assert.deepEqual(await preview.allTextContents(), ['1,800.00 USD', '300.00 USD']);
  await checkLayout(page, 'package-pricing');
  await submit.click();
  const billing = dialog.locator('#cpBilling');
  await billing.waitFor();
  assert.equal(writes.length, count + 1);
  assert.equal(writes.at(-1).body.budget, '1000.00');
  assert.equal(writes.at(-1).body.serviceFee, '500.00');
  assert.equal(writes.at(-1).body.adFee, '1300.00');
  assert.equal(writes.at(-1).body.customerTotal, undefined, 'Totals are calculated on the server');
  assert.equal(writes.at(-1).body.adMargin, undefined);
  assert.equal(await billing.locator('[data-cp=invoice]').count(), 0);
  assert.match(await billing.innerText(), /1,800.00 USD/);
  await billing.locator('[data-cp=price]').click();
  const edit = dialog.locator('#cpPriceForm');
  await edit.locator('[name=serviceFee]').fill('500.99');
  await edit.locator('[name=adFee]').fill('1300.01');
  assert.deepEqual(await preview.allTextContents(), ['1,801.00 USD', '300.01 USD']);
  await edit.locator('[type=submit]').click();
  await billing.waitFor();
  assert.equal(writes.at(-1).pathname, pkgPath+'/'+packageId+'/pricing');
  assert.equal(writes.at(-1).body.version, 1);
  assert.equal(writes.at(-1).body.adFee, '1300.01');
  assert.match(await billing.innerText(), /1,801.00 USD/);

  // Even if the fixture keeps stale sales data, a revoked account must never see its prices.
  await access({});
  await dialog.waitFor({state:'hidden'});
  await nav.click();
  await detail.click();
  await dialog.locator('.cp-overview').waitFor();
  assert.equal(await billing.count(), 0);
  assert.doesNotMatch(await dialog.innerText(), /1,801|300\.01|سعر الخدمة/);
  await access({pricing:true, bill:true});
  await page.evaluate(() => MoshCustomerPackages.openBilling());
  assert.equal(await dialog.locator('#cpStage').inputValue(), 'ready');
  assert.equal(await detail.count(), 0, 'Incomplete packages cannot enter the invoice queue');
  fixtures.readyForBilling();
  await dialog.locator('[data-cp=refresh]').click();
  await detail.click();
  const invoice = billing.locator('[data-cp=invoice]');
  await invoice.waitFor();
  assert.equal(await billing.locator('[data-cp=price]').count(), 0, 'Accounting cannot alter prices');
  await checkLayout(page, 'package-ready');
  await invoice.click();
  await billing.getByText('INV-001').waitFor();
  assert.equal(writes.length, count + 3);
  assert.equal(writes.at(-1).pathname, pkgPath+'/'+packageId+'/invoice-draft');
  assert.deepEqual(Object.keys(writes.at(-1).body).sort(), ['requestId','version']);
  assert.equal(writes.at(-1).body.version, 2);
  assert.equal(await invoice.count(), 0, 'A draft cannot be created twice');
  await page.keyboard.press('Escape');
}

// The task editor uses a fixed overlay, while the package editor is a native dialog.
// Compare the rendered result, including the global appearance rules and desktop zoom.
async function editorStyle(shell, heading, field, submit) {
  const result = await shell.evaluate((el, selectors) => {
    // Measure final values after a breakpoint or theme change.
    for (const effect of el.getAnimations({subtree: true})) {
      if (effect instanceof CSSTransition) effect.finish();
    }
    const style = node => {
      const {backgroundColor, backgroundImage, borderColor, borderRadius, color, font, height} = getComputedStyle(node);
      return {backgroundColor, backgroundImage, borderColor, borderRadius, color, font, height};
    };
    const {left, right, top, bottom, width} = el.getBoundingClientRect();
    const {backgroundColor, borderRadius} = style(el);
    const overflow = Math.max(-left, right - innerWidth, -top, bottom - innerHeight,
      el.scrollWidth - el.clientWidth, ...Array.from(el.querySelectorAll('.r25-task-scroll-area, form'),
        body => body.scrollWidth - body.clientWidth));
    return {width, overflow, backgroundColor, borderRadius, controls: selectors.map(s => style(el.querySelector(s)))};
  }, [heading, field, submit]);
  assert.ok(result.overflow <= 1, 'Editor must fit the viewport without horizontal scrolling');
  return result;
}

async function checkEditors(page, mode, form) {
  const task = page.locator('#standaloneTaskModal > .modalbox');
  const packages = page.locator('#customerPackagesDialog');
  const service = form.locator('.cp-mode [data-cp=service]');
  const title = task.locator('#standaloneTaskTitle');
  await title.fill('تصميم كيس شيبس');
  await task.locator('#standaloneTaskCustomer').selectOption(customer.name);
  for (const [width, height, theme] of [[1440, 960, 'dark'], [768, 520, 'dark'], [390, 844, 'dark'],
    [320, 568, 'dark'], [1440, 960, 'light']]) {
    await page.setViewportSize({width, height});
    await page.evaluate(value => window.MoshTheme21.apply(value), theme);
    const before = await editorStyle(task, '#standaloneTaskModalTitle', '#standaloneTaskTitle', '#standaloneTaskCreateBtn');
    assert.equal(before.backgroundColor, theme === 'dark' ? 'rgb(16, 17, 18)' : 'rgb(255, 254, 250)');
    assert.ok(before.width > 0);
    await mode.click();
    await form.waitFor();
    assert.equal(await task.locator('#standaloneTaskCreateBtn').isVisible(), false);
    assert.equal(await service.getAttribute('aria-pressed'), 'false');
    assert.equal(await form.locator('.cp-mode [data-cp=compose]').getAttribute('aria-pressed'), 'true');
    assert.equal(await form.locator('#cpCustomer').inputValue(), customer.id);
    assert.deepEqual(await editorStyle(packages, '#cpHeading', 'input[name=name]', 'button[type=submit]'),
      before, 'Matching editor widths, surfaces, headings, fields and actions at ' + width + 'px in ' + theme);
    if (width === 768) await page.keyboard.press('Escape');
    else if (width === 320) await form.getByRole('button', {name:'رجوع للمهمة'}).click();
    else await service.click();
    await mode.waitFor();
    assert.equal(await title.inputValue(), 'تصميم كيس شيبس');
    assert.equal(await task.locator('#standaloneTaskCustomer').inputValue(), customer.name);
    assert.equal(await page.locator('#r14UnsavedDialog[open]').count(), 0);
  }
  await page.evaluate(() => window.MoshTheme21.apply('dark'));
}

async function checkLayout(page, view, dialog = page.locator('#customerPackagesDialog')) {
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({width, height: width > 400 ? 960 : 844});
    await dialog.waitFor();
    const overflow = await dialog.evaluate(element => {
      const rect = element.getBoundingClientRect();
      return Math.max(-rect.left, rect.right - innerWidth, element.scrollWidth - element.clientWidth);
    });
    assert.ok(overflow <= 1, view + ' exceeds its available width at ' + width + 'px by ' + overflow + 'px');
    if (process.env.MOSH_TEST_SCREENSHOTS) {
      await page.screenshot({path: path.join(process.env.MOSH_TEST_SCREENSHOTS, view + '-' + width + '.png')});
    }
  }
  await page.setViewportSize({width: 1440, height: 960});
}

async function checkArchiveRecords(page, host, inline) {
  const records = host.locator('[data-cp=records]');
  await records.click();
  const cancelled = host.locator('[data-cancelled-archive]');
  await cancelled.getByText('Archived reel').waitFor();
  assert.equal(await page.locator('dialog[open]').count(), inline ? 0 : 1, 'No additional window for records');
  assert.equal(await cancelled.getByText('Unrelated task').count(),0);
  assert.equal(await cancelled.locator('[data-r34=cancelled-restore]').count(),0);
  await checkLayout(page, inline ? 'package-inline-records' : 'package-records', host);
  if (inline) {
    const search = cancelled.getByRole('searchbox');
    await search.fill('Archived');
    await page.locator('#archiveApp button[onclick*="refreshCurrentArchiveSection"]').click();
    await cancelled.getByText('Archived reel').waitFor();
    assert.equal(await search.inputValue(), 'Archived');
  }
  await cancelled.locator('[data-r34=cancelled-details]').click();
  const savedDetail = cancelled.locator('.ca-detail');
  await savedDetail.getByText('Saved chat').waitFor();
  assert.match(await savedDetail.innerText(), /file\.txt/);
  assert.match(await savedDetail.innerText(), /Archived work/);
  await savedDetail.locator('[data-r34=cancelled-back]').click();
  await cancelled.locator('[data-r34=cancelled-package-back]').click();
  await records.waitFor();
  assert.equal(await cancelled.count(), 0);
}

async function main() {
  const browser = await chromium.launch({
    channel: process.env.MOSH_TEST_BROWSER || 'chrome', headless: true,
    args: ['--disable-background-networking', '--disable-component-update', '--disable-domain-reliability',
      '--disable-sync', '--no-first-run', '--host-resolver-rules=MAP * ~NOTFOUND']
  });
  const errors = [];
  const confirmations = [];
  const page = await browser.newPage({viewport: {width: 1440, height: 960}, offline: true, serviceWorkers: 'block'});
  try {
    page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', async alert => {
      const expected = confirmations.shift();
      if (alert.type() !== 'confirm' || !expected || !alert.message().includes(expected.text)) {
        errors.push(alert.message());
        return alert.dismiss();
      }
      return expected.accept ? alert.accept() : alert.dismiss();
    });
    const mock = await fixtures(page);
    const {writes, funding, finishReel, restrictToCreation, allowArchive} = mock;
    await page.goto(origin);
    await page.waitForFunction(() => document.querySelector('#appShell') && !document.getElementById('moshEntry36'));
    page.setDefaultTimeout(6000);
    const newTask = page.locator('.top-actions .new-task');
    const mode = page.locator('#customerPackageMode [data-cp="compose"]');
    const form = page.locator('#customerPackageForm');
    const dialog = page.locator('#customerPackagesDialog');
    const nav = page.locator('#customerPackagesNav');
    const reel = dialog.locator('[data-cp="start"][data-kind="reel"]');
    const packageName = 'باقة إدارة صفحات التواصل';
    await newTask.click();
    await mode.waitFor();
    const taskCustomer = page.locator('#standaloneTaskCustomer');
    assert.equal(await taskCustomer.inputValue(), '');
    assert.equal(await taskCustomer.locator('option[value=""]').isDisabled(), true);
    await page.locator('#standaloneTaskTitle').fill('مهمة تحتاج عميلاً');
    await page.locator('#standaloneTaskModal [data-create-tab=chat]').click();
    await page.locator('#standaloneTaskCreateBtn').click();
    await page.locator('#standaloneTaskCustomer[aria-invalid=true]').waitFor();
    assert.equal(await taskCustomer.isVisible(), true);
    assert.equal(writes.length, 0, 'Missing customer cannot reserve an ID or post a task');
    await taskCustomer.selectOption(customer.name);
    assert.equal(await taskCustomer.getAttribute('aria-invalid'), null);
    const closeButton = page.locator('#standaloneTaskModal .r25-task-header button');
    await closeButton.click({trial: true});
    if (process.env.MOSH_TEST_SCREENSHOTS) {
      await page.screenshot({path: path.join(process.env.MOSH_TEST_SCREENSHOTS, 'package-mode-1440.png')});
    }
    await checkEditors(page, mode, form);
    await mode.click();
    await form.locator('input[name=name]').fill(packageName);
    await form.locator('.cp-mode [data-cp=compose]').click();
    confirmations.push({text:'بيانات الباقة', accept:false}, {text:'بيانات الباقة', accept:true});
    await form.locator('.cp-mode [data-cp=service]').click();
    assert.equal(await form.locator('input[name=name]').inputValue(), packageName);
    await page.keyboard.press('Escape');
    await mode.waitFor();
    assert.equal(confirmations.length, 0);
    assert.equal(await page.locator('#standaloneTaskTitle').inputValue(), 'تصميم كيس شيبس');
    assert.equal(writes.length, 0, 'Back to custom service leaves no persisted package');
    await closeButton.click();
    await page.locator('#r14UnsavedDialog [data-r14=discard]').click();
    await newTask.click();
    await mode.click();
    await form.locator('select[name=customerId]').selectOption(customer.id);
    await form.locator('input[name=name]').fill(packageName);
    await form.locator('input[name=budget]').fill('250.50');
    await form.locator('button[type=submit]').click();
    await form.locator('[role="alert"]').waitFor();
    assert.equal(writes.length, 0, 'At least one deliverable is required before submission');
    await form.locator('input[name=reel]').fill('1');
    await form.locator('input[name=post]').fill('8');
    await form.locator('input[name=post]').blur();
    assert.equal(await form.locator('[role="alert"]').isVisible(), false);
    await checkLayout(page, 'package-create');
    await form.locator('button[type=submit]').click();
    await reel.waitFor();
    assert.equal(writes.length, 1, 'Creating a package must not create tasks or invoices');
    assert.equal(writes[0].pathname, pkgPath);
    const payload = writes[0].body;
    assert.equal(payload.customerId, customer.id);
    assert.equal(payload.name, packageName);
    assert.equal(Number(payload.budget), 250.5);
    assert.equal(payload.targets.reel, 1);
    assert.equal(payload.targets.post, 8);
    assert.equal(payload.targets.story, 0);
    assert.ok(payload.requestId, 'Submission includes a retry identifier');
    assert.ok((await dialog.innerText()).includes(customer.name));
    const balance = dialog.locator('.cp-balance');
    assert.match(await balance.textContent(), /صافي ميزانية التمويل/);
    assert.deepEqual(await balance.locator('bdi').allTextContents(), ['٢٥٠٫٥ USD'], 'Old response shows only the total');
    await page.keyboard.press('Escape');
    await dialog.waitFor({state: 'hidden'});
    funding('1000.00', '300.00', '700.00');
    await nav.click();
    const detail = dialog.locator('[data-cp="detail"][data-id="' + packageId + '"]');
    await detail.waitFor();
    assert.ok((await dialog.innerText()).includes(packageName));
    assert.match(await balance.textContent(), /باقي ٧٠٠ USD من أصل ١٬٠٠٠ USD/);
    assert.match(await balance.textContent(), /مصروف التمويل ٣٠٠ USD/);
    await checkLayout(page, 'package-list');
    await detail.click();
    await reel.waitFor();
    assert.deepEqual(await balance.locator('bdi').allTextContents(), ['٧٠٠ USD', '١٬٠٠٠ USD', '٣٠٠ USD']);
    await checkLayout(page, 'package-balance');
    funding('1000.00', '1000.01', '-0.01');
    await dialog.locator('[data-cp=refresh]').click();
    await dialog.locator('.cp-over-budget').waitFor();
    assert.match(await balance.textContent(), /تجاوز الميزانية بـ ٠٫٠١ USD/);
    assert.match(await balance.textContent(), /مصروف التمويل ١٬٠٠٠٫٠١ USD/);
    await page.keyboard.press('Escape');
    await page.locator('#topMoreBtn').click();
    await page.locator('#topAccount #moshLanguageSwitch').click();
    await page.evaluate(() => window.MoshTheme21.apply('light'));
    await nav.click();
    await detail.waitFor();
    assert.match(await balance.textContent(), /Over budget by 0\.01 USD/);
    await checkLayout(page, 'package-over-budget');
    funding('250.50', '250.50', '0.00');
    await detail.click();
    await reel.waitFor();
    assert.match(await balance.textContent(), /Remaining 0 USD of 250\.5 USD/);
    assert.equal(await dialog.locator('.cp-over-budget').count(), 0);
    await page.keyboard.press('Escape');
    await page.locator('#topMoreBtn').click();
    await page.locator('#topAccount #moshLanguageSwitch').click();
    await page.evaluate(() => window.MoshTheme21.apply('dark'));
    await nav.click();
    await detail.waitFor();
    await dialog.locator('[data-cp=compose]').click();
    await form.waitFor();
    assert.equal(await form.locator('.cp-mode').count(), 0, 'Sidebar creation has no task draft to return to');
    await form.locator('[data-cp=back]').click();
    await detail.waitFor();
    await dialog.locator('#cpSearch').fill('other customer');
    await detail.waitFor({state: 'hidden'});
    await dialog.locator('#cpSearch').fill(customer.name);
    await dialog.locator('#cpStage').selectOption('done');
    await detail.waitFor({state: 'hidden'});
    await dialog.locator('#cpStage').selectOption('new');
    await detail.click();
    await reel.click();
    await page.locator('#customerPackageContext').waitFor();
    assert.equal(await mode.isVisible(), false, 'A linked task cannot create another package');
    assert.equal(await page.locator('#standaloneTaskCustomer').isDisabled(), true);
    assert.equal(await page.locator('#standaloneTaskCustomer').inputValue(), customer.name);
    const title = await page.locator('#standaloneTaskTitle').inputValue();
    assert.match(title, /ريل/);
    assert.equal(await page.locator('#standaloneTaskDepartment').inputValue(), 'التسويق');
    assert.equal(await page.locator('#createDistributionModes').isVisible(), false);
    assert.equal(await page.locator('#standaloneAssigneeField').isVisible(), false);
    assert.match(await page.locator('#createDistributionChoices').innerText(), /مدير التسويق/);
    await page.locator('#standaloneTaskCreateBtn').click();
    await dialog.getByText(title, {exact: false}).first().waitFor();
    assert.equal(await dialog.locator('.cp-progress [role=progressbar]').getAttribute('aria-valuenow'), '0',
      'Opening the first task does not complete it');
    assert.equal(await dialog.locator('[data-cp="start"][data-kind="reel"]:visible:enabled').count(), 0,
      'Do not exceed the requested number of reels');
    assert.deepEqual(writes.map(item => item.pathname), [pkgPath, '/api/task-views/reserve', '/api/tasks']);
    const saved = writes[2].body;
    assert.equal(saved.customerId, customer.id);
    assert.equal(saved.customerPackageId, packageId);
    assert.equal(saved.packageItemType, 'reel');
    assert.equal(saved.assignmentMode, 'manager');
    assert.equal(saved.assigneeId, '');
    await checkLayout(page, 'package-detail');
    await dialog.locator('[data-cp="task"][data-id="201"]').click();
    await page.locator('#allTasksContainer .customer-package-link').click();
    await dialog.getByText(title, {exact: false}).first().waitFor();
    finishReel();
    await dialog.locator('[data-cp=refresh]').click();
    await dialog.locator('[role=progressbar][aria-valuenow="11"]').waitFor();
    assert.equal(await dialog.locator('[data-cp=task]').count(), 1);
    assert.equal(await dialog.locator('[data-cp=start][data-kind=post]').count(), 1);
    if (process.env.MOSH_TEST_SCREENSHOTS) {
      await page.screenshot({path: path.join(process.env.MOSH_TEST_SCREENSHOTS, 'package-progress-1440.png')});
    }
    await page.keyboard.press('Escape');
    await dialog.waitFor({state: 'hidden'});
    await newTask.click();
    await mode.waitFor();
    assert.equal(await page.locator('#customerPackageContext').isVisible(), false);
    assert.equal(await page.locator('#standaloneTaskCustomer').isDisabled(), false);
    await page.evaluate(() => cancelStandaloneTask());

    const changePermissions = view => page.evaluate(view => {
      MoshApi.user.customerPackagePermissions = {view, create: false, link: false};
      document.dispatchEvent(new CustomEvent('mosh:permissions-applied'));
    }, view);
    await changePermissions(true);
    await nav.click();
    await detail.waitFor();
    assert.equal(await dialog.locator('[data-cp="compose"]:visible').count(), 0);
    await detail.click();
    await dialog.getByText(title, {exact: false}).first().waitFor();
    assert.equal(await dialog.locator('[data-cp="start"]:visible').count(), 0);
    await changePermissions(false);
    await dialog.waitFor({state: 'hidden'});
    await nav.waitFor({state: 'hidden'});
    await newTask.click();
    await page.locator('#standaloneTaskTitle').waitFor();
    assert.equal(await mode.isVisible(), false);
    assert.equal(writes.length, 3);
    await page.locator('#standaloneTaskTitle').fill('تصميم كيس شيبس');
    await page.locator('#standaloneTaskDepartment').selectOption('التصميم');
    assert.equal(await page.locator('#createDistributionModes').isVisible(), true);
    assert.equal(await page.locator('#createDistributionChoices').innerText(), '');
    await page.locator('#standaloneTaskCreateBtn').click();
    assert.equal(await taskCustomer.getAttribute('aria-invalid'), 'true');
    assert.equal(writes.length, 3);
    await taskCustomer.selectOption(customer.name);
    await page.locator('#standaloneTaskCreateBtn').click();
    await page.locator('#standaloneTaskModal').waitFor({state: 'hidden'});
    const ordinary = writes.at(-1);
    assert.equal(ordinary.pathname, '/api/tasks');
    assert.equal(ordinary.body.title, 'تصميم كيس شيبس');
    assert.equal(ordinary.body.customer, customer.name);
    assert.equal(ordinary.body.customerId, customer.id);
    assert.equal(ordinary.body.customerPackageId, undefined);
    assert.equal(ordinary.body.packageItemType, undefined);
    await page.evaluate(permissions => {
      MoshApi.user.customerPackagePermissions = permissions;
      document.dispatchEvent(new CustomEvent('mosh:permissions-applied'));
    }, user.customerPackagePermissions);
    await nav.click();
    await dialog.locator('#cpStage').selectOption('');
    await detail.click();
    await dialog.locator('.cp-overview').waitFor();
    assert.equal(await dialog.locator('[data-cp=archive]').count(),0, 'No archive action for other users');
    allowArchive({blockedReason:'لا يمكن أرشفة باقة مرتبطة بفاتورة صادرة.'});
    await dialog.locator('[data-cp=refresh]').click();
    await dialog.locator('[role=alert]').filter({hasText:'فاتورة صادرة'}).waitFor();
    assert.equal(await dialog.locator('[data-cp=archive]').count(),0);
    allowArchive();
    await dialog.locator('[data-cp=refresh]').click();
    const beforeArchive = writes.length;
    const remove = dialog.locator('[data-cp=archive]');
    await remove.click();
    assert.deepEqual(await dialog.locator('.cp-card dd').allTextContents(),['1','2','1']);
    await checkLayout(page, 'package-archive-confirmation');
    assert.equal(await dialog.locator('#cpConfirmPricing').count(), 0);
    assert.equal(await dialog.locator('#cpArchiveReason').evaluate(n=>n.required), false);
    await dialog.locator('[data-cp=keep]').click();
    assert.equal(writes.length,beforeArchive);
    allowArchive({pricingWarning:'هذه الباقة مسعّرة.',reasonRequired:true});
    await dialog.locator('[data-cp=refresh]').click();
    await remove.click();
    assert.match(await dialog.innerText(), /هذه الباقة مسعّرة/);
    await dialog.locator('#cpArchiveReason').fill('  أ   ');
    await dialog.locator('[data-cp=confirm-archive]').click();
    await dialog.locator('[role=alert]').filter({hasText:'سبب الأرشفة'}).waitFor();
    assert.equal(writes.length,beforeArchive);
    await dialog.locator('#cpArchiveReason').fill('Test reason');
    await dialog.locator('[data-cp=confirm-archive]').click();
    await dialog.locator('[role=alert]').filter({hasText:'تنبيه التسعير'}).waitFor();
    assert.equal(writes.length,beforeArchive);
    await dialog.locator('#cpConfirmPricing').check();
    await dialog.locator('[data-cp=confirm-archive]').click();
    await dialog.locator('.cp-success').waitFor();
    assert.equal(writes.length, beforeArchive + 1);
    assert.equal(writes.at(-1).pathname,pkgPath+'/'+packageId+'/archive');
    assert.equal(writes.at(-1).body.previewKey,'f'.repeat(64));
    assert.equal(writes.at(-1).body.reason,'Test reason');
    assert.equal(writes.at(-1).body.confirmPricing,true);
    assert.equal(await detail.count(),0);
    await dialog.locator('[data-cp=archives]').click();
    await detail.click();
    await dialog.locator('[data-cp=records]').waitFor();
    assert.equal(await dialog.locator('[data-cp=start], [data-cp=archive]').count(),0);
    await checkLayout(page,'package-archived');
    await checkArchiveRecords(page, dialog, false);
    await page.keyboard.press('Escape');
    await dialog.waitFor({state:'hidden'});

    await page.evaluate(() => goApp('archive'));
    await page.locator('#r34PackageArchive').click();
    const archive = page.locator('#archiveApp #customerPackagesArchive');
    const packageSearch = archive.getByRole('searchbox');
    const archivedPackage = archive.locator('[data-cp=detail]');
    await archivedPackage.waitFor();
    assert.equal(await dialog.isVisible(), false);
    await packageSearch.fill('nonexistent');
    assert.equal(await archivedPackage.count(), 0);
    await packageSearch.fill('PKG-000001');
    assert.equal(await archivedPackage.locator('.cp-badge').innerText(), 'المهام 3');
    assert.ok((await archivedPackage.innerText()).includes(user.name));
    await page.mouse.move(600, 300);
    await checkLayout(page, 'package-inline-archive', archive);
    // A package dialog opened on top must not share the archive filter.
    await nav.click();
    await dialog.locator('#cpSearch').fill('independent');
    await dialog.locator('[data-cp=close]').click();
    await dialog.waitFor({state:'hidden'});
    assert.equal(await packageSearch.inputValue(), 'PKG-000001');
    await archivedPackage.click();
    await archive.locator('[data-cp=records]').waitFor();
    await checkLayout(page, 'package-inline-detail', archive);
    await checkArchiveRecords(page, archive, true);
    await archive.locator('[data-cp=back]').click();
    await archivedPackage.waitFor();
    assert.equal(await packageSearch.inputValue(), 'PKG-000001');
    await changePermissions(false);
    assert.equal(await archive.count(), 0, 'Revoked access must clear the package archive');
    await page.locator('#r34PackageArchive').waitFor({state:'hidden'});
    assert.equal(writes.length, beforeArchive + 1);
    await page.evaluate(() => goApp('dashboard'));
    // Permission to create from New Task must not grant access to existing packages.
    restrictToCreation();
    await page.evaluate(() => {
      MoshApi.user.customerPackagePermissions = {view: false, create: true, link: false};
      document.dispatchEvent(new CustomEvent('mosh:permissions-applied'));
    });
    await newTask.click();
    await mode.click();
    await form.locator('select[name=customerId]').selectOption(customer.id);
    await form.locator('input[name=name]').fill('Create only');
    assert.equal(await form.locator('[name=serviceFee], [name=adFee]').count(), 0);
    await form.locator('input[name=budget]').fill('25');
    await form.locator('input[name=story]').fill('1');
    await form.locator('button[type=submit]').click();
    await dialog.waitFor({state:'hidden'});
    await page.locator('#r19Toast').filter({hasText:/تم إنشاء الباقة|Package created/}).waitFor();
    assert.equal(writes.at(-1).pathname, pkgPath);
    assert.equal(await nav.isVisible(), false);
    assert.equal(await page.locator('#standaloneTaskModal').isVisible(), false);
    await checkPricing(page, mock);
    assert.deepEqual(errors, []);
    console.log('PASS customer packages, linked task creation, normal draft reset, layout and permissions.');
  } catch (error) {
    if (errors.length) console.error(errors);
    if (process.env.MOSH_TEST_SCREENSHOTS) {
      await page.screenshot({path: path.join(process.env.MOSH_TEST_SCREENSHOTS, 'package-error.png')});
    }
    throw error;
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
