// Run with Node and Playwright. All API responses are isolated fixtures.
// The real HTML, CSS, boot loader and application scripts run in Chromium.
const assert = require('node:assert/strict');
const {fixtureSignIn} = require('./fixture_signin.cjs');
const fs = require('node:fs');
const path = require('node:path');

let playwright;
try {
  playwright = require('playwright');
} catch {
  playwright = require(path.resolve(path.dirname(process.execPath), '../node_modules/playwright'));
}

const root = path.resolve(__dirname, '../..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'api-map.json'), 'utf8'));
const state = {salesOrders: []};
function setState(key, value) {
  const keys = key.split('.');
  let target = state;
  for (const name of keys.slice(0, -1)) target = target[name] ||= {};
  target[keys.at(-1)] = value;
}
for (const resource of Object.values(manifest.resources)) {
  setState(resource.statePath, resource.mode === 'map' ? {} : []);
}
for (const key of Object.values(manifest.settings)) setState(key, {});
const user = {
  id: 'TEST-ADMIN', name: 'اختبار الإدارة', username: 'test-admin',
  isRoot: true, active: true, roleId: 'role_programmer', taskScope: 'all',
  canAccessPublishingCalendar: true, taskCreationDepartments: ['sales'],
  department: 'الإدارة', landing: 'dashboard', _version: 1
};
state.staffProfiles = [{
  id: 'TEST-EMP', name: 'موظف اختبار', department: 'الإدارة',
  active: true, employmentStatus: 'active', _version: 1
}];
state.salesTasks = [{
  id: 'TEST-TASK', taskNo: 'TEST/001', title: 'مهمة اختبار التنقل',
  department: 'الإدارة', status: 'in_progress', employeeState: 'new',
  customer: 'عميل اختبار', assignee: '', _version: 1, workChat: [], history: []
}];
const boot = {
  state, user, users: [user], roles: [], security: {sessionMinutes: 480},
  resources: manifest.resources, settingPaths: manifest.settings,
  settings: {}, csrfToken: 'test-token', revision: 1
};
state.salesTasks.push({
  ...state.salesTasks[0], id: 'TEST-HR-TASK', taskNo: 'TEST/002',
  title: 'HR assignment fixture',
  department: '\u0627\u0644\u0645\u0648\u0627\u0631\u062f \u0627\u0644\u0628\u0634\u0631\u064a\u0629'
});

async function checkSidebar(page) {
  const rail = page.locator('#appSidebar');
  const pin = page.locator('#sidebarPin');
  const brand = page.locator('#brandStage .mosh-group-brand');
  const waitWidth = width => page.waitForFunction(expected =>
    document.querySelector('#appSidebar').getBoundingClientRect().width === expected, width, {timeout: 4000});
  await rail.locator('#r19CircularNavigation').waitFor({state: 'visible'});
  await waitWidth(72);
  const initial = await brand.boundingBox();
  const main = page.locator('#appShell > .main');
  const width = (await main.boundingBox()).width;
  assert.equal(await rail.locator('#c09Nav button[aria-label] svg:visible').count(), 3);
  assert.equal(await rail.locator('.nav-label:visible').count(), 0);
  await rail.hover({position: {x: 40, y: 80}});
  await waitWidth(260);
  assert.equal((await main.boundingBox()).width, width, 'Hover should overlay the workspace');
  assert.equal(await rail.locator('#c09Nav .nav-label:visible').count(), 3);
  await pin.click();
  await page.mouse.move(450, 350);
  await page.waitForFunction(w => document.querySelector('#appShell > .main').getBoundingClientRect().width < w - 180, width);
  assert.equal(await pin.getAttribute('aria-pressed'), 'true');
  assert.deepEqual(await brand.boundingBox(), initial, 'Pinning should not move the brand');
  await pin.click();
  await waitWidth(72);
  assert.equal(await pin.getAttribute('aria-pressed'), 'false');
  console.log('PASS: centered brand, communication icons, hover and pin.');
}

async function checkToolbar(page) {
  const groups = page.locator('.top-actions > .top-action-group[role="group"]');
  const more = groups.locator('#topMoreBtn[popovertarget="topAccount"]');
  const menu = page.locator('.top-actions > #topAccount[popover]');
  const undo = menu.locator('[onclick*="undoLastEdit"]');
  const expected = [
    ['.new-task', '[data-o18="new"][data-value="purchase"]', '[data-o18="new"][data-value="logistics"]'],
    ['[onclick*="openEmployeeAnnouncements"]', '#r34ApprovalsTop', '#c09Shortcut', '#topMoreBtn']
  ];
  await Promise.all(['#c09Shortcut', '#r34ApprovalsTop', '#o18QuickNew button'].map(selector =>
    groups.locator(selector).first().waitFor({state: 'visible', timeout: 5000})
  ));
  assert.equal(await groups.count(), expected.length);
  const anchors = expected.map(selectors => selectors[0]).join(', ');
  assert.equal(await groups.filter({has: page.locator(anchors)}).count(), expected.length, 'Actions need distinct groups');
  for (const selectors of expected) {
    const group = groups.filter({has: page.locator(selectors[0])});
    for (const selector of selectors) {
      assert.equal(await group.locator(selector).count(), 1, 'Missing or repeated toolbar action ' + selector);
    }
  }
  assert.equal(await menu.count(), 1);
  assert.equal(await menu.isVisible(), false, 'More starts closed');

  // The account renderer rebuilds the bar on identity changes or missing controls.
  const chat = await groups.locator('#c09Shortcut').elementHandle();
  const mini = menu.locator('#auth37UserBar #moshMiniToggle18');
  await mini.evaluate(button => {
    button.remove();
    document.dispatchEvent(new CustomEvent('mosh:page-mounted', {detail: {app:'marketing'}}));
  });
  await mini.waitFor({state: 'attached', timeout: 5000});
  assert.ok(await chat.evaluate(button => button === document.querySelector('#topActivity #c09Shortcut')),
    'Keep the original chat shortcut and its listeners on remount');
  await chat.focus();
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'topMoreBtn');
  await page.keyboard.press('Enter');
  await menu.waitFor();
  assert.equal(await more.getAttribute('aria-expanded'), 'true');
  for (const id of ['moshRefreshPage', 'systemSettingsBtn', 'moshLanguageSwitch', 'moshMiniToggle18', 'auth37LogoutBtn']) {
    assert.equal(await menu.locator('#' + id).isVisible(), true, 'Missing action in More: ' + id);
  }
  assert.equal(await page.locator('#personalRemindersBtn,#moshClosePage,#r19EnableDesktop').count(), 0, 'No duplicate shortcuts in the toolbar');
  assert.ok(await page.locator('.topbar #backBtn').isVisible(), 'Keep the previous page arrow');
  assert.equal(await undo.count(), 1);
  assert.equal(await undo.isVisible(), false, 'No undo action before an edit');
  await mini.focus();
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'auth37LogoutBtn');
  await page.keyboard.press('ArrowUp');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'moshMiniToggle18');
  await page.keyboard.press('Escape');
  await menu.waitFor({state: 'hidden'});
  assert.equal(await more.getAttribute('aria-expanded'), 'false');
  await groups.locator('[onclick*="openEmployeeAnnouncements"]').click();
  await page.locator('#r19Alerts [data-r19-alert-action="desktop"]').waitFor({state:'visible', timeout:5000});
  await page.keyboard.press('Escape');
  await page.locator('#r19Alerts').waitFor({state:'hidden', timeout:5000});
  await page.evaluate(() => pushAppUndo());
  await more.click();
  await undo.waitFor({state: 'visible', timeout: 5000});
  await page.keyboard.press('Escape');
  await page.evaluate(() => { appUndoStack.pop(); });

  const controls = groups.locator(expected.flat().join(', '));
  for (const width of [1800, 1440, 1280, 768, 390, 320]) {
    await page.setViewportSize({width, height: 900});
    await groups.locator('.new-task').click({trial: true});
    const boxes = await controls.evaluateAll(buttons => buttons.map(button => {
      const {left, right, top, bottom} = button.getBoundingClientRect();
      return {id: button.id || button.title || button.dataset.value, left, right, top, bottom};
    }));
    for (const box of boxes) {
      assert.ok(box.right > box.left && box.bottom > box.top && box.left >= -1 && box.right <= width + 1,
        'Clipped or hidden action at ' + width + 'px: ' + JSON.stringify(box));
    }
    if (width >= 1280) {
      const centers = boxes.map(box => (box.top + box.bottom) / 2);
      assert.ok(Math.max(...centers) - Math.min(...centers) < 6, 'Desktop toolbar should fit one row at ' + width);
    } else {
      assert.equal(await groups.locator('#o18QuickNew button[title]:not([title=""])').count(), 2,
        'Compact request actions need descriptive titles');
    }
    await more.click();
    await menu.waitFor();
    const bounds = await menu.boundingBox();
    assert.ok(bounds.x >= -1 && bounds.x + bounds.width <= width + 1 &&
      bounds.y >= -1 && bounds.y + bounds.height <= 901, 'More clipped at ' + width + 'px');
    assert.equal(await undo.isVisible(), false, 'Hide undo again once history is empty');
    // Permission checks hide settings with an inline display rule.
    assert.ok(await menu.locator('#systemSettingsBtn').evaluate(button => {
      const previous = button.style.display;
      button.style.display = 'none';
      const hidden = !button.getClientRects().length;
      button.style.display = previous;
      return hidden;
    }), 'Toolbar styling must respect hidden settings');
    await page.keyboard.press('Escape');
    await menu.waitFor({state: 'hidden'});
  }
  await more.click();
  await menu.locator('#moshLanguageSwitch').click();
  await menu.waitFor({state: 'hidden'});
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
  assert.equal(await menu.locator('#systemSettingsBtn').getAttribute('title'), 'System settings');
  assert.equal(await groups.locator('[data-value="purchase"]').getAttribute('aria-label'), 'Purchase request');
  if (await page.locator('#marketingApp.active').count()) {
    await page.locator('#backBtn').click();
    await page.locator('#salesApp.active').waitFor({timeout:5000});
  }
  console.log('PASS: desktop and mobile toolbar, notification preferences, settings visibility, language and back navigation.');
}

async function main() {
  const browser = await playwright.chromium.launch({
    channel: process.env.MOSH_TEST_BROWSER || 'chrome', headless: true, timeout: 20000,
    args: ['--disable-background-networking', '--disable-component-update', '--disable-domain-reliability', '--disable-sync', '--no-first-run', '--host-resolver-rules=MAP * ~NOTFOUND'],
    env: {...process.env, TEMP: process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Temp') : process.env.TEMP}
  });
  try {
    // No network access: every application read is fulfilled from local files or
    // synthetic fixtures. DNS and background networking are disabled as well.
    const page = await browser.newPage({viewport: {width: 1440, height: 1000}, offline: true, serviceWorkers: 'block'});
    const errors = [];
    const writes = [];
    const reads = [];
    let testPreparation = false;
    page.on('pageerror', error => errors.push(error.message));
    await fixtureSignIn(page, () => boot);
    await page.context().route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (request.method() === 'GET') {
        reads.push(url.pathname + (url.pathname === '/api/bootstrap' ? url.search : ''));
        if (testPreparation && url.pathname === '/pages/marketing.html' &&
            reads.filter(path => path === url.pathname).length === 1) {
          return route.fulfill({contentType:'text/html', body:'<p>Invalid template</p>'});
        }
      }
      if (url.pathname.startsWith('/api/')) {
        if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method())) writes.push(url.pathname);
        let data = {items: [], employees: [], totals: {}, capabilities: {}};
        if (url.pathname === '/api/bootstrap') {
          data = testPreparation ? {
            ...boot, loadedResources:Object.keys(manifest.resources),
            state:url.searchParams.get('section') === 'dashboard' ? {...state, salesTasks:[]} : state
          } : boot;
        }
        if (url.pathname === '/api/r24/admin/overview') {
          // Keep a dashboard read in flight while switching to a task page.
          await new Promise(resolve => setTimeout(resolve, 250));
        }
        await route.fulfill({
          json: {success: true, data},
          headers: {
            'Access-Control-Allow-Origin': 'http://localhost:5500',
            'Access-Control-Allow-Credentials': 'true',
            'Access-Control-Allow-Headers': 'Content-Type, X-CSRF-TOKEN, Idempotency-Key, X-Mosh-Account',
            'Access-Control-Allow-Methods': 'GET, HEAD, POST, PATCH, DELETE, OPTIONS'
          }
        }).catch(() => {});
        return;
      }
      if (url.hostname !== 'localhost') return route.abort();
      const file = path.resolve(root, '.' + decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
      if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) return route.fulfill({status: 404, body: ''});
      const types = {'.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.html': 'text/html', '.svg': 'image/svg+xml'};
      await route.fulfill({body: fs.readFileSync(file), contentType: types[path.extname(file)] || 'application/octet-stream'});
    });
    await page.goto('http://localhost:5500');
    await page.waitForFunction(() => document.querySelector('#appShell') && !document.getElementById('moshEntry36'), null, {timeout: 60000});
    assert.equal(reads.includes('/api/bootstrap'), false, 'Skip preparation when offline');
    assert.equal(reads.includes('/pages/sales.html'), false);
    console.log('Loaded real application with offline fixtures.');
    const section = app => page.locator('#appSidebar .nav a[href="?section=' + app + '"]');
    const assertFlat = async () => {
      assert.equal(await page.locator('#appSidebar .nav :is(details, .ui09-tree-arrow, .ui09-tree-children, a[aria-expanded], a[aria-controls])').count(), 0);
    };
    const assertTaskControls = async app => {
      const root = page.locator('#' + app + 'App');
      assert.equal(await root.locator('[data-department-action="subtasks"],[data-mode="subtasks"]').count(), 0, app);
      assert.equal((await root.getAttribute('data-department-task-kind')) ?? 'main', 'main', app);
    };
    const dashboard = section('admin');
    const running = page.locator('#r24AdminRoot .r24-tabs [data-department-action="running"]');
    const assignment = page.locator('#adminApp [data-department-assignment-entry]');
    await assertFlat();
    await checkSidebar(page);
    await dashboard.click();
    await page.locator('#r24AdminRoot').waitFor({state: 'visible'});
    // Reproduce the previous routing path: the radio changes but R24 still
    // hides the legacy workspace. This requires the real computed CSS.
    await page.evaluate(() => {
      window.openProductiveRunningTasksPage('admin');
      document.getElementById('adminTabRunning').checked = true;
    });
    assert.equal(await page.locator('#adminProductiveWorkspace').isVisible(), false);
    assert.equal(await page.locator('#r24AdminRoot').isVisible(), true);
    const writesBefore = writes.length;

    for (let attempt = 0; attempt < 2; attempt++) {
      await running.click();
      await page.locator('#adminProductiveWorkspace').waitFor({state: 'visible'});
      assert.equal(await page.locator('#r24AdminRoot').isVisible(), false);
      assert.equal(await page.locator('#adminTabRunning').isChecked(), true);
      await assertTaskControls('admin');
      await page.waitForTimeout(350);
      assert.equal(await page.locator('#adminProductiveWorkspace').isVisible(), true);

      await dashboard.click();
      await assignment.click();
      await page.locator('#adminProductiveWorkspace').waitFor({state: 'visible'});
      assert.equal(await page.locator('#adminTabDistribution').isChecked(), true);
      assert.equal(await page.locator('#adminProductiveWorkspace .db9').count(), 0);
      assert.match(await page.locator('#adminProductiveWorkspace').innerText(), /مهمة اختبار التنقل/);
      await page.evaluate(() => document.dispatchEvent(new CustomEvent('mosh:refreshed')));
      await page.waitForTimeout(350);
      assert.equal(await page.locator('#r24AdminRoot').isVisible(), false);
      assert.equal(await page.locator('#adminProductiveWorkspace').isVisible(), true);
      assert.equal(await page.locator('#adminProductiveWorkspace .db9').count(), 0);

      await dashboard.click();
      await page.locator('#r24AdminRoot').waitFor({state: 'visible'});
      assert.equal(await page.locator('#adminProductiveWorkspace').isVisible(), false);
    }
    const denied = await page.evaluate(() => {
      const auth = window.MoshAuth37;
      const previous = auth.canModule;
      auth.canModule = (app, action) => action === 'assign' ? false : previous(app, action);
      try { return window.MoshAdministration24.openTasks('assign'); }
      finally { auth.canModule = previous; }
    });
    assert.equal(denied, false);
    assert.equal(await page.locator('#r24AdminRoot').isVisible(), true);
    console.log('Admin navigation passed. Checking HR header.');

    await assertFlat();
    await section('hr').click();
    const hrMenu = page.locator('#m15Tabs_hr');
    const hrDashboard = hrMenu.locator('button[data-mode="distribution"]');
    const hrAssignment = page.locator('#hrApp [data-department-assignment-entry]');
    const hrRunning = hrMenu.locator('button[data-mode="running"]');
    for (let attempt = 0; attempt < 2; attempt++) {
      await hrDashboard.click();
      await page.locator('#hrProContent .h13-metrics').waitFor({state: 'visible'});
      assert.equal(await page.locator('#hrAppTasks').isVisible(), false);

      await hrAssignment.click();
      await page.locator('#hrAppTasks').waitFor({state: 'visible'});
      assert.equal(await page.locator('#hrProContent').isVisible(), false);
      assert.equal(await page.locator('#hrAppTasks .design-board-head h2').innerText(), '\u062a\u0648\u0632\u064a\u0639 \u0645\u0647\u0627\u0645 \u0642\u0633\u0645 \u0627\u0644\u0645\u0648\u0627\u0631\u062f \u0627\u0644\u0628\u0634\u0631\u064a\u0629');
      assert.equal(await page.locator('#hrAppTasks .db9').count(), 0);
      assert.match(await page.locator('#hrAppTasks').innerText(), /HR assignment fixture/);
      assert.equal(await page.locator('#hrApp').getAttribute('data-task-view'), 'assign');
      await page.evaluate(() => window.renderProductiveDistributionBoard('hr'));
      assert.equal(await page.locator('#hrAppTasks .db9').count(), 0);
      assert.match(await page.locator('#hrAppTasks').innerText(), /HR assignment fixture/);

      await hrRunning.click();
      await page.locator('#hrAppTasks').waitFor({state: 'visible'});
      assert.equal(await page.locator('#hrAppTasks .db9').count(), 0);
      assert.equal(await page.locator('#hrApp').getAttribute('data-task-view'), null);

      await hrDashboard.click();
      await page.locator('#hrProContent .h13-metrics').waitFor({state: 'visible'});
      assert.equal(await page.locator('#hrAppTasks').isVisible(), false);
      assert.equal(await page.locator('#hrApp').getAttribute('data-task-view'), null);
    }
    const search = page.locator('#appSidebar .mp-sidebar-search input');
    await page.locator('#sidebarPin').click();
    await search.fill('المبيعات');
    assert.equal(await section('sales').isVisible(), true);
    assert.equal(await section('hr').isVisible(), false);
    await search.fill('');
    for (const app of ['hr', 'marketing', 'sales']) {
      await section(app).click();
      const bar = page.locator('#m15Tabs_' + app);
      await bar.locator('.pv-menu-trigger').click();
      await page.locator('.pv-menu-floating:visible .pv-menu-group').first().waitFor();
      await page.keyboard.press('Escape');
      await bar.locator('[data-mode="running"]').click();
      await assertTaskControls(app);
      if (app === 'sales') {
        const filter = page.locator('#salesApp [data-subtasks-only]:visible');
        for (const expected of ['true','false']) {
          await filter.click();
          assert.equal(await filter.getAttribute('aria-pressed'),expected);
          assert.equal(await bar.locator('[data-mode="running"]').getAttribute('aria-current'),'page');
          await assertTaskControls(app);
        }
      }
      await assertFlat();
    }
    // The header now takes this capability from the server, independently of the role.
    const billing = page.locator('#m15Tabs_sales [data-department-action="billing"]');
    assert.equal(await billing.isVisible(), false);
    const simulateBillingGrant = enabled => page.evaluate(granted => {
      MoshApi.user.canBillSalesTasks = granted;
      document.dispatchEvent(new Event('mosh:permissions-applied'));
    }, enabled);
    await simulateBillingGrant(true);
    await billing.waitFor({state:'visible', timeout:5000});
    await simulateBillingGrant(false);
    await billing.waitFor({state:'hidden', timeout:5000});
    await section('social').click();
    const menu = page.locator('#ui09SocialMenu');
    await page.locator('#m15Tabs_social [data-department-action="social-menu"]').click();
    await menu.locator('summary').click();
    await page.locator('#moshPublishingCalendar').waitFor({state: 'visible'});
    await page.locator('#m15Tabs_social [data-mode="running"]').click();
    await assertTaskControls('social');
    assert.equal(await page.locator('#moshPublishingCalendar').isVisible(), false);
    await assertFlat();
    assert.equal(writes.length, writesBefore, 'Navigation must not write business data');
    assert.deepEqual(errors, [], 'Application runtime errors');
    console.log('PASS: flat sidebar, search, department headers, tasks, calendar and permission denial without data writes.');

    // Keep DNS and external networking disabled. Only report an online connection
    // to the app so startup preparation runs against the same isolated fixtures.
    testPreparation = true;
    reads.length = 0;
    await page.addInitScript(() => Object.defineProperty(navigator, 'onLine', {value:true}));
    const templates = ['sales','marketing'].map(app => page.waitForResponse(
      response => new URL(response.url()).pathname === '/pages/' + app + '.html'
    ));
    await Promise.all([page.goto('http://localhost:5500'), ...templates]);
    await page.waitForFunction(() => performance.getEntriesByName('mosh36-app-ready').length);
    assert.equal(await page.evaluate(() => MoshPages.pending('admin') && !window.MoshAdministration24), true);
    assert.equal(await page.evaluate(() => state.salesTasks.length), 0);
    assert.equal(reads.filter(path => path === '/api/bootstrap').length, 1);
    await section('sales').click();
    await page.locator('#salesApp.active').waitFor();
    assert.equal(await page.evaluate(() => state.salesTasks.some(task => task.id === 'TEST-HR-TASK')), true);
    assert.equal(await page.evaluate(() => MoshApi.sectionPending('hr')), false);
    assert.equal(reads.filter(path => path === '/pages/sales.html').length, 1);
    assert.equal(reads.includes('/api/bootstrap?section=sales'), false);
    await section('marketing').click();
    await page.locator('#marketingApp.active').waitFor();
    assert.equal(reads.filter(path => path === '/pages/marketing.html').length, 2, 'Retry an invalid template');
    await checkToolbar(page);
    assert.equal(writes.length, writesBefore);
    assert.deepEqual(errors, []);
    console.log('PASS: dashboard isolation, first navigation, template reuse and failed prefetch recovery.');
  } finally {
    await browser.close();
  }
}
module.exports = {checkToolbar};
if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
