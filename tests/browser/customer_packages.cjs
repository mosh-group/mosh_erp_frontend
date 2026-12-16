// Run with Node and Playwright. Chromium is offline, including for all writes.
const assert = require('node:assert/strict');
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
  let pkg;
  await page.context().route('**/*', async route => {
    const request = route.request();
    const {hostname, pathname} = new URL(request.url());
    if (pathname.startsWith('/api/')) {
      const method = request.method();
      const body = method === 'POST' ? request.postDataJSON() : null;
      if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) writes.push({method, pathname, body});
      let data = {items: [], employees: [], totals: {}, capabilities: {}};
      if (pathname === '/api/auth/status' || pathname === '/api/auth/session') {
        data = {authenticated: true, accountId: user.id, setupRequired: false, csrfToken: boot.csrfToken};
      } else if (pathname === '/api/bootstrap') data = boot;
      else if (pathname === pkgPath && method === 'POST') {
        pkg = {
          ...body, id: packageId, number: 'PKG-000001', customer: customer.name,
          createdBy: user.name, createdAt: '2026-12-16T08:30:00Z', tasks: [],
          counts: {post: {created: 0, done: 0}, story: {created: 0, done: 0}, reel: {created: 0, done: 0}}
        };
        data = pkg;
      } else if (pathname === pkgPath) data = {items: pkg ? [{...pkg, tasks: undefined}] : []};
      else if (pathname === pkgPath + '/' + packageId) data = pkg;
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
    finishReel() {
      Object.assign(pkg.tasks[0], {status: 'completed', done: true, employeeState: 'finished'});
      pkg.counts.reel.done = 1;
    }
  };
}

async function checkLayout(page, view) {
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({width, height: width > 400 ? 960 : 844});
    const dialog = page.locator('#customerPackagesDialog');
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

async function main() {
  const browser = await chromium.launch({
    channel: process.env.MOSH_TEST_BROWSER || 'chrome', headless: true,
    args: ['--disable-background-networking', '--disable-component-update', '--disable-domain-reliability',
      '--disable-sync', '--no-first-run', '--host-resolver-rules=MAP * ~NOTFOUND']
  });
  const errors = [];
  const page = await browser.newPage({viewport: {width: 1440, height: 960}, offline: true, serviceWorkers: 'block'});
  try {
    page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', async alert => {errors.push(alert.message()); await alert.dismiss();});
    const {writes, finishReel} = await fixtures(page);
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
    const closeButton = page.locator('#standaloneTaskModal .r25-task-header button');
    await closeButton.click({trial: true});
    if (process.env.MOSH_TEST_SCREENSHOTS) {
      await page.screenshot({path: path.join(process.env.MOSH_TEST_SCREENSHOTS, 'package-mode-1440.png')});
    }
    await mode.click();
    await form.waitFor();
    await page.keyboard.press('Escape');
    await dialog.waitFor({state: 'hidden'});
    await mode.waitFor();
    assert.equal(writes.length, 0, 'Back to custom service leaves no persisted package');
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
    await page.keyboard.press('Escape');
    await dialog.waitFor({state: 'hidden'});
    await nav.click();
    const detail = dialog.locator('[data-cp="detail"][data-id="' + packageId + '"]');
    await detail.waitFor();
    assert.ok((await dialog.innerText()).includes(packageName));
    await checkLayout(page, 'package-list');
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
    await page.locator('#standaloneTaskCreateBtn').click();
    await page.locator('#standaloneTaskModal').waitFor({state: 'hidden'});
    const ordinary = writes.at(-1);
    assert.equal(ordinary.pathname, '/api/tasks');
    assert.equal(ordinary.body.title, 'تصميم كيس شيبس');
    assert.equal(ordinary.body.customerPackageId, undefined);
    assert.equal(ordinary.body.packageItemType, undefined);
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
