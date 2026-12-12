'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const script = fs.readFileSync(path.join(__dirname, '../js/mosh-publishing-calendar.js'), 'utf8');
const xlsx = fs.readFileSync(path.join(__dirname, '../js/mosh-xlsx.js'), 'utf8');
const settle = () => new Promise(resolve => setImmediate(resolve));

async function sheetXml(blob) {
  assert.equal(blob.type, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  const zip = Buffer.from(await blob.arrayBuffer());
  assert.equal(zip.readUInt32LE(0), 0x04034b50);
  let offset = 0;
  while (zip.readUInt32LE(offset) === 0x04034b50) {
    const size = zip.readUInt32LE(offset + 18);
    const nameSize = zip.readUInt16LE(offset + 26);
    const name = zip.toString('utf8', offset + 30, offset + 30 + nameSize);
    const data = offset + 30 + nameSize + zip.readUInt16LE(offset + 28);
    if (name === 'xl/worksheets/sheet1.xml') {
      assert.equal(zip.readUInt16LE(offset + 8), 0);
      return zip.toString('utf8', data, data + size);
    }
    offset = data + size;
  }
  assert.fail('Workbook should include its worksheet');
}

class Node {
  constructor(tagName) {
    this.tagName = tagName;
    this.children = [];
    this.dataset = {};
    this.attrs = {};
    this.listeners = {};
    this.value = '';
    this.className = '';
    const classes = () => this.className.split(/\s+/).filter(Boolean);
    this.classList = {
      contains: name => classes().includes(name),
      add: name => { this.className = [...new Set([...classes(), name])].join(' '); },
      remove: name => { this.className = classes().filter(value => value !== name).join(' '); },
      toggle: (name, force = !this.classList.contains(name)) => {
        this.classList[force ? 'add' : 'remove'](name);
        return force;
      },
    };
  }
  append(...nodes) {
    for (const node of nodes) {
      node.remove();
      node.parent = this;
      this.children.push(node);
    }
  }
  replaceChildren(...nodes) {
    this.children.forEach(child => { child.parent = null; });
    this.children = [];
    this.append(...nodes);
  }
  remove() {
    if (!this.parent) return;
    this.parent.children = this.parent.children.filter(child => child !== this);
    this.parent = null;
  }
  setAttribute(name, value) { this.attrs[name] = value; }
  addEventListener(name, fn) { (this.listeners[name] ||= []).push(fn); }
  fire(name, detail) {
    const event = {detail, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }};
    this.listeners[name]?.forEach(fn => fn(event));
    return event;
  }
  click() { if (!this.disabled) this.fire('click'); }
  focus() {}
  get isConnected() { return this.tagName === 'body' || this.parent?.isConnected === true; }
  get valueAsNumber() { return this.value === '' ? NaN : Number(this.value); }
  checkValidity() {
    if (this.required && !this.value && this.value !== 0) return false;
    return this.type !== 'number' || (Number.isInteger(this.valueAsNumber)
      && this.valueAsNumber >= Number(this.min) && this.valueAsNumber <= Number(this.max));
  }
  reportValidity() { return this.children.flatMap(n => n.children).every(n => n.checkValidity()); }
  contains(node) { return this === node || this.children.some(child => child.contains(node)); }
  querySelectorAll(selector) {
    const queries = selector.split(',');
    const matches = node => queries.some(query => query.startsWith('.')
      ? node.className?.split(' ').includes(query.slice(1)) : node.tagName === query);
    return this.children.flatMap(node => [...(matches(node) ? [node] : []), ...node.querySelectorAll(selector)]);
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0]; }
}

function fixture(initiallyAllowed = true, deferNavigation = false) {
  const body = new Node('body'), entryHost = new Node('div'), social = new Node('main');
  const workspace = new Node('div'), sidebarLink = new Node('a'), events = new Node('window');
  const gets = [], blobs = [], names = [], navigation = [], runningTasks = [];
  social.id = 'socialApp';
  social.append(workspace);
  body.append(entryHost, social, sidebarLink);
  const document = new Node('document');
  document.body = body;
  document.getElementById = id => (function find(node) {
    return node.id === id ? node : node.children.map(find).find(Boolean);
  })(body);
  document.querySelector = selector => {
    if (selector === '#employeeSpaceV11 .es11-header-tools') return entryHost;
    if (selector === '#appSidebar .nav a[href="?section=social"]') return sidebarLink;
    return body.querySelector(selector);
  };
  document.createElement = tag => {
    const node = new Node(tag);
    if (tag === 'a') node.click = () => names.push(node.download);
    return node;
  };
  const api = {
    user: {id: 'U1', canAccessPublishingCalendar: initiallyAllowed},
    serverNow: () => Date.parse('2026-11-30T21:15:00Z'),
    request: (url, options) => url === '/publishing-calendar/saved-periods'
      ? Promise.resolve({tables: []})
      : new Promise((resolve, reject) => gets.push({url, options, resolve, reject})),
  };
  let nextId = 0;
  let canDiscard = true;
  let enterDeferred;
  let checkMonth;
  const context = {
    MoshApi: api, document, AbortController, Blob, TextEncoder,
    addEventListener: events.addEventListener.bind(events),
    goApp(app, link) {
      navigation.push({app, link});
      const enter = () => {
        document.fire('mosh:section-enter', {app});
        social.classList.toggle('active', app === 'social');
        return true;
      };
      if (!deferNavigation) return enter();
      return new Promise(resolve => { enterDeferred = () => resolve(enter()); });
    },
    openProductiveRunningTasksPage: app => runningTasks.push(app),
    URL: {createObjectURL: blob => (blobs.push(blob), 'blob:calendar'), revokeObjectURL() {}},
    setInterval(callback) { checkMonth = callback; },
    crypto: {randomUUID: () => 'request-' + ++nextId}, setTimeout() {}, confirm: () => canDiscard,
  };
  context.window = context;
  vm.runInNewContext(xlsx, context);
  vm.runInNewContext(script, context);
  const page = () => document.getElementById('moshPublishingCalendar');
  return {
    document, api, gets, blobs, names, page, social, workspace, navigation, runningTasks,
    goApp: app => context.goApp(app),
    completeNavigation: () => enterDeferred(),
    checkMonth: () => checkMonth(),
    confirmDiscard: value => { canDiscard = value; },
    beforeUnload: () => events.fire('beforeunload'),
    sidebarHost: () => { const host = new Node('nav'); body.append(host); return host; },
    mountSidebar: host => context.MoshPublishingCalendar.mountSidebar(host),
    entry: () => document.getElementById('moshPublishingCalendarEntry'),
    button: caption => page().querySelectorAll('button').find(node => node.textContent === caption),
    grid: () => page().querySelector('.mosh-pubcal-grid'),
    date: () => page().querySelector('.mosh-pubcal-filters'),
  };
}

const client = {id: 'C1', name: 'Test Client'};
const calendar = (overrides = {}) => ({
  client, year: 2026, month: 12, daysInMonth: 31, version: 3, postsTarget: 1, reelsTarget: 2, rows: [],
  ...overrides,
});

test('the Social Media sidebar lists saved tables and opens the selected client and period', async () => {
  const f = fixture(false);
  const host = f.sidebarHost();
  f.mountSidebar(host);
  assert.equal(host.children.length, 0);

  f.api.user = {id: 'U1', canAccessPublishingCalendar: true};
  f.document.fire('mosh:permissions-applied');
  f.mountSidebar(host);
  const menu = host.querySelector('details');
  const summary = menu.querySelector('summary');
  assert.equal(summary.textContent, 'باقات زباين شهر 12');
  f.goApp('social');
  assert.equal(f.page(), undefined, 'department navigation keeps the calendar closed');
  assert.equal(f.gets.length, 0);
  summary.click();
  assert.equal(menu.open, true);
  assert.equal(f.page().parent, f.social);
  const defaultClients = f.gets[0];
  assert.equal(defaultClients.url, '/publishing-calendar/clients');
  menu.fire('toggle');
  assert.equal(f.gets[1].url, '/publishing-calendar/tables');
  f.gets[1].resolve({tables:[
    {clientId:'C1', name:'First Client', year:2026, month:12},
    {clientId:'C2', name:'Second Client', year:2006, month:2},
  ]});
  await settle();
  const links = menu.querySelectorAll('.mosh-pubcal-table-link');
  assert.deepEqual(links.map(link => link.children.map(node => node.textContent)), [
    ['First Client', '12/2026'], ['Second Client', '02/2006'],
  ]);
  host.replaceChildren();
  f.mountSidebar(host);
  assert.equal(host.querySelector('details'), menu, 'native tree rebuild preserves the expanded menu');
  links[1].click();
  assert.equal(defaultClients.options.signal.aborted, true);
  assert.equal(f.navigation.length, 1, 'opening a table in Social Media stays in the department');
  assert.equal(f.page().parent, f.social);
  assert.equal(f.page().querySelector('h2').textContent, 'باقات زباين شهر 2');
  assert.equal(summary.textContent, 'باقات زباين شهر 12');
  assert.equal(f.page().tagName, 'section');
  assert.equal(f.document.querySelector('dialog'), undefined);
  assert.ok(f.social.classList.contains('mosh-pubcal-active'));
  assert.equal(f.gets[2].url, '/publishing-calendar/clients');
  f.gets[2].resolve({clients:[client, {id:'C2', name:'Second Client'}]});
  await settle();
  assert.equal(f.gets[3].url, '/publishing-calendar/2006/2/C2');
  f.gets[3].resolve(calendar({client:{id:'C2', name:'Second Client'}, year:2006, month:2, daysInMonth:28}));
  await settle();
  assert.equal(f.grid().querySelector('tbody').children.length, 28);
  f.button('رجوع للمهام').click();
  assert.equal(f.page(), undefined);
  summary.click();
  assert.equal(f.page().parent, f.social, 'the expanded menu can reopen the calendar after returning to tasks');
  f.api.user = {id:'other', canAccessPublishingCalendar:false};
  f.document.fire('mosh:permissions-applied');
  assert.equal(host.children.length, 0);
  assert.equal(f.page(), undefined);
  assert.equal(f.social.classList.contains('mosh-pubcal-active'), false);
});

test('the package sidebar follows the Damascus month while the dashboard add shortcut stays labeled', () => {
  const f = fixture();
  const host = f.sidebarHost();
  f.api.serverNow = () => Date.parse('2026-12-31T20:59:59Z');
  f.mountSidebar(host);
  const summary = host.querySelector('summary');
  const entry = f.entry();
  summary.click();
  assert.equal(summary.textContent, 'باقات زباين شهر 12');
  assert.equal(entry.textContent, 'إضافة باقة');
  assert.equal(f.page().querySelector('h2').textContent, 'باقات زباين شهر 12');

  f.api.serverNow = () => Date.parse('2026-12-31T21:00:00Z');
  f.checkMonth();
  assert.equal(host.querySelector('summary'), summary);
  assert.equal(summary.textContent, 'باقات زباين شهر 1');
  assert.equal(entry.textContent, 'إضافة باقة');
  assert.equal(f.page().querySelector('h2').textContent, 'باقات زباين شهر 12');
  f.button('رجوع للمهام').click();
  summary.click();
  assert.equal(f.page().querySelector('h2').textContent, 'باقات زباين شهر 1');
  assert.equal(f.date().querySelector('input').value, 2027);
});

test('the separate daily promotion report starts blank, saves and exports its own month', async () => {
  const f = fixture();
  const host = f.sidebarHost();
  f.mountSidebar(host);
  f.goApp('social');
  const report = host.querySelector('.mosh-pubcal-report-link');
  const packages = host.querySelector('summary');
  assert.equal(report.textContent, 'تقرير ترويج يومي شهر 12');
  assert.equal(report.parent.children[0].tagName, 'details');
  report.click();
  const url = '/publishing-calendar/promotion-reports/2026/12';
  assert.equal(f.gets[0].url, url);
  f.gets[0].resolve({year: 2026, month: 12, version: 0, link: '', balance: '', rows: []});
  await settle();
  assert.equal(f.page().querySelector('h2').textContent, 'تقرير ترويج يومي شهر 12');
  assert.equal(f.grid().querySelector('tbody').children.length, 11);
  assert.equal(f.grid().querySelector('textarea'), undefined);
  f.button('تعديل').click();
  const firstRow = f.grid().querySelector('tbody').children[0];
  const date = firstRow.querySelector('input');
  const page = firstRow.querySelector('textarea');
  date.value = '2026-12-09';
  date.fire('input');
  page.value = '=Example';
  page.fire('input');
  f.button('إضافة سطر').click();
  assert.equal(f.grid().querySelector('tbody').children.length, 12);
  f.confirmDiscard(false);
  packages.click();
  assert.equal(f.page().querySelector('h2').textContent, 'تقرير ترويج يومي شهر 12');
  f.button('حفظ الجدول').click();
  const save = f.gets[1];
  assert.equal(save.url, url);
  assert.equal(save.options.method, 'PUT');
  assert.equal(save.options.body.version, 0);
  assert.equal(save.options.body.rows[0].page, '=Example');
  assert.equal(save.options.body.rows[0].date, '2026-12-09');
  assert.equal(save.options.body.rows.length, 12);
  save.resolve({year: 2026, month: 12, ...save.options.body, version: 1});
  await settle();
  f.button('تصدير Excel').click();
  assert.equal(f.names[0], 'promotion-report-2026-12.xlsx');
  const promotionExport = await sheetXml(f.blobs[0]);
  assert.match(promotionExport, /t="inlineStr"><is><t xml:space="preserve">=Example<\/t>/);
  assert.match(promotionExport, /rightToLeft="1"/);
  const month = f.date().querySelector('select');
  month.value = '2';
  month.fire('change');
  assert.equal(f.gets[2].url, '/publishing-calendar/promotion-reports/2026/2');
});

test('daily publishing reproduces the sheet order and saves its own metadata and dropdown values', async () => {
  const f = fixture();
  const host = f.sidebarHost();
  f.mountSidebar(host);
  f.goApp('social');
  const [promotion, publication] = host.querySelectorAll('.mosh-pubcal-report-link');
  assert.equal(promotion.textContent, 'تقرير ترويج يومي شهر 12');
  assert.equal(publication.textContent, 'ملف النشر اليومي شهر 12');
  publication.click();
  const url = '/publishing-calendar/daily-publication/2026/12';
  assert.equal(f.gets[0].url, url);
  f.gets[0].resolve({year: 2026, month: 12, version: 0, rows: []});
  await settle();
  const header = f.grid().querySelector('thead');
  const labels = row => row.querySelectorAll('th').map(cell => cell.textContent);
  assert.equal(f.grid().dir, 'rtl');
  assert.equal(header.children.length, 5);
  assert.deepEqual(header.children.slice(0, 4).map(row => row.children.map(cell => cell.colSpan)),
    [[1, 2, 2, 2], [1, 2, 2, 2], [7], [1, 1, 1, 2, 1, 1]]);
  assert.deepEqual(labels(header.children[0]), ['MOSH', 'اعلان ممول', 'Social Media | Publish daily']);
  assert.deepEqual(labels(header.children[1]), ['شهر', 'تاريخ النشر']);
  assert.deepEqual(labels(header.children[2]), ['النشر اليوم']);
  assert.deepEqual(labels(header.children[3]), ['اسماء مدراء', 'Page', 'STORIES']);
  const columns = ['م', 'التاريخ', 'الصفحة', 'نوع المنشور (1)', 'نوع المنشور (2)', 'استوري', 'ملاحظات النشر'];
  assert.deepEqual(labels(header.children[4]), columns);
  const body = f.grid().querySelector('tbody');
  assert.equal(body.children.length, 18);
  f.button('تعديل').click();
  const row = f.grid().querySelector('tbody').children[0];
  const [day, firstType, secondType] = row.querySelectorAll('select');
  assert.equal(day.children.at(-1).value, '31');
  assert.deepEqual(firstType.children.map(option => option.value), ['', 'Post', 'Reel', 'Post&Motion', 'Motion']);
  assert.deepEqual(secondType.children.map(option => option.value), firstType.children.map(option => option.value));
  const [publishDate, managerCount] = f.grid().querySelector('thead').querySelectorAll('input');
  for (const [field, value, event] of [
    [publishDate, '2026-12-07', 'input'], [managerCount, '2', 'input'],
    [day, '7', 'change'], [firstType, 'Post&Motion', 'change'], [secondType, 'Reel', 'change'],
  ]) {
    field.value = value;
    field.fire(event);
  }
  f.button('حفظ الجدول').click();
  const save = f.gets[1];
  assert.equal(save.url, url);
  assert.equal(save.options.body.publishDate, '2026-12-07');
  assert.equal(save.options.body.managerCount, 2);
  assert.equal(save.options.body.rows[0].day, '7');
  assert.equal(save.options.body.rows[0].postType1, 'Post&Motion');
  assert.equal(save.options.body.rows[0].postType2, 'Reel');
  save.resolve({year: 2026, month: 12, ...save.options.body, version: 1});
  await settle();
  f.button('تصدير Excel').click();
  assert.equal(f.names[0], 'daily-publication-2026-12.xlsx');
  const publicationExport = await sheetXml(f.blobs[0]);
  assert.match(publicationExport, /<mergeCell ref="A3:G3"\/>/);
  assert.match(publicationExport, /<c r="G5"[^>]*><is><t xml:space="preserve">ملاحظات النشر<\/t>/);
  assert.match(publicationExport, /<c r="B6"[^>]*><v>7<\/v>/);
  promotion.click();
  assert.equal(f.gets[2].url, '/publishing-calendar/promotion-reports/2026/12');
});

test('customer promotion uses the shared catalog and saves the workbook layout per customer and month', async () => {
  const f = fixture();
  const host = f.sidebarHost();
  f.mountSidebar(host);
  f.goApp('social');
  const links = host.querySelectorAll('.mosh-pubcal-report-link');
  assert.equal(links[2].textContent, 'ملف ترويج الزبائن شهر 12');
  links[2].click();
  assert.equal(f.gets[0].url, '/publishing-calendar/clients');
  const second = {id: 'C2', name: 'Second Client'};
  f.gets[0].resolve({clients: [client, second]});
  await settle();
  const base = '/publishing-calendar/client-promotion';
  assert.equal(f.gets[1].url, base + '/2026/12/C1');
  f.gets[1].resolve({year: 2026, month: 12, client, version: 0, rows: []});
  await settle();
  const sheet = f.grid();
  assert.equal(sheet.dir, 'rtl');
  const header = sheet.querySelector('thead');
  assert.deepEqual(header.children.slice(0, 4).map(row => row.children.map(cell => cell.colSpan)),
    [[4, 2], [1, 2, 2, 1], [1, 5], [6]]);
  assert.equal(header.children[3].children[0].textContent, client.name);
  assert.deepEqual(header.children[4].children.map(cell => cell.textContent),
    ['م', 'التاريخ', 'الصفحة', 'نوع المنشور (1)', 'نوع المنشور (2)', 'قيمة السحب']);
  assert.equal(sheet.querySelector('tbody').children.length, 11);

  f.button('تعديل').click();
  const [publishDate, note] = f.grid().querySelector('thead').querySelectorAll('input');
  const row = f.grid().querySelector('tbody').children[0];
  const [date, withdrawal] = row.querySelectorAll('input');
  const [firstType, secondType] = row.querySelectorAll('select');
  assert.deepEqual(firstType.children.map(option => option.value), ['', 'Post', 'Reel', 'Post&Motion', 'Motion']);
  for (const [field, value, event] of [
    [publishDate, '2026-12-10', 'input'], [note, 'Monthly package', 'input'], [date, '2026-12-10', 'input'],
    [firstType, 'Post', 'change'], [secondType, 'Reel', 'change'], [withdrawal, '20 USD', 'input'],
  ]) {
    field.value = value;
    field.fire(event);
  }
  f.button('حفظ الجدول').click();
  const save = f.gets[2];
  assert.equal(save.url, base + '/2026/12/C1');
  assert.equal(save.options.body.packageNote, 'Monthly package');
  assert.equal(save.options.body.rows[0].withdrawal, '20 USD');
  assert.equal(save.options.body.rows[0].postType2, 'Reel');
  save.resolve({year: 2026, month: 12, client, ...save.options.body, version: 1});
  await settle();
  f.button('تصدير Excel').click();
  assert.equal(f.names[0], 'client-promotion-2026-12-Test Client.xlsx');
  const clientExport = await sheetXml(f.blobs[0]);
  assert.match(clientExport, /<mergeCell ref="B3:F3"\/>/);
  assert.match(clientExport, /<c r="B3"[^>]*><is><t xml:space="preserve">Monthly package<\/t>/);

  const customer = f.date().querySelectorAll('select')[1];
  customer.value = second.id;
  customer.fire('change');
  assert.equal(f.gets[3].url, base + '/2026/12/C2');
  f.gets[3].resolve({year: 2026, month: 12, client: second, version: 0, rows: []});
  await settle();
  assert.equal(f.grid().querySelector('thead').children[3].children[0].textContent, second.name);
});

test('unauthorized account never mounts the control, and switching accounts scrubs pending calendar data', async () => {
  const f = fixture(false);
  assert.equal(f.entry(), undefined);
  f.api.user = {id: 'U2', canAccessPublishingCalendar: true};
  f.document.fire('mosh:permissions-applied');
  f.entry().click();
  assert.equal(f.gets[0].url, '/publishing-calendar/clients');
  f.api.user = {id: 'U3', canAccessPublishingCalendar: false};
  f.document.fire('mosh:permissions-applied');
  assert.equal(f.gets[0].options.signal.aborted, true);
  f.gets[0].resolve({clients: [client]});
  await settle();
  assert.equal(f.entry(), undefined);
  assert.equal(f.page(), undefined);
  assert.equal(f.gets.length, 1);
});

test('switching accounts while Social Media opens prevents the inline calendar from loading', async () => {
  const f = fixture(true, true);
  f.entry().click();
  assert.equal(f.gets.length, 0);
  f.api.user = {id: 'U2', canAccessPublishingCalendar: false};
  f.document.fire('mosh:permissions-applied');
  f.completeNavigation();
  await settle();
  assert.equal(f.page(), undefined);
  assert.equal(f.gets.length, 0);
  assert.ok(f.social.classList.contains('active'));
});

test('the inline calendar preserves a draft when navigation is cancelled and returns to Social Media tasks', async () => {
  const f = fixture();
  f.entry().click();
  f.gets[0].resolve({clients: [client]});
  await settle();
  f.gets[1].resolve(calendar());
  await settle();
  f.button('تعديل').click();
  const draft = f.grid().querySelector('textarea');
  draft.value = 'Draft text';
  draft.fire('input');
  assert.ok(f.beforeUnload().defaultPrevented);

  f.confirmDiscard(false);
  assert.equal(f.goApp('dashboard'), false);
  assert.equal(f.navigation.length, 1);
  assert.equal(f.grid().querySelector('textarea').value, 'Draft text');
  f.button('رجوع للمهام').click();
  assert.deepEqual(f.runningTasks, []);

  f.confirmDiscard(true);
  f.button('رجوع للمهام').click();
  assert.deepEqual(f.runningTasks, ['social']);
  assert.equal(f.page(), undefined);
  assert.equal(f.social.classList.contains('mosh-pubcal-active'), false);
  assert.ok(f.social.contains(f.workspace));
  assert.equal(f.beforeUnload().defaultPrevented, false);
});

test('empty authorized calendar shows all days, including leap month and year 1, before the first client is created', async () => {
  const f = fixture();
  f.entry().click();
  f.gets[0].resolve({clients: []});
  await settle();
  assert.equal(f.grid().querySelector('tbody').children.length, 31);
  assert.equal(f.grid().querySelector('tbody').children[0].children[1].textContent, '2026-12-01');
  assert.equal(f.grid().querySelector('textarea'), undefined);
  assert.ok(f.page().querySelector('.mosh-pubcal-add').open);
  f.date().querySelector('input').value = '2000';
  f.date().querySelector('input').fire('change');
  f.date().querySelector('select').value = '2';
  f.date().querySelector('select').fire('change');
  assert.equal(f.grid().querySelector('tbody').children.length, 29);
  f.date().querySelector('input').value = '1';
  f.date().querySelector('input').fire('change');
  assert.equal(f.grid().querySelector('tbody').children.length, 28);
  assert.equal(f.grid().querySelector('tbody').children[0].children[1].textContent, '0001-02-01');
  assert.equal(f.gets.length, 1);
  const form = f.page().querySelector('form');
  form.querySelector('input').value = client.name;
  form.fire('submit');
  assert.equal(f.gets[1].options.method, 'POST');
  assert.equal(f.gets[1].options.body.name, client.name);
  f.gets[1].resolve(client);
  await settle();
  assert.equal(f.gets[2].url, '/publishing-calendar/1/2/C1');
  f.gets[2].resolve(calendar({year: 1, month: 2, daysInMonth: 28, version: 0}));
  await settle();
  assert.equal(f.grid().querySelector('tbody').children.length, 28);
});

test('editing saves the selected calendar version, updates counts, and exports a typed Excel workbook', async () => {
  const f = fixture();
  f.entry().click();
  f.gets[0].resolve({clients: [client]});
  await settle();
  f.gets[1].resolve(calendar());
  await settle();
  assert.equal(f.grid().querySelector('textarea'), undefined);
  f.button('تعديل').click();
  const first = f.grid().querySelector('tbody').children[0];
  const [firstPost, notes] = first.querySelectorAll('textarea');
  const postPublished = first.querySelectorAll('input')[0];
  assert.equal(firstPost.disabled, false);
  firstPost.value = '=1+1';
  firstPost.fire('input');
  notes.value = 'هذا "منشور"\nجديد';
  notes.fire('input');
  postPublished.checked = true;
  postPublished.fire('input');
  assert.equal(f.page().querySelectorAll('output')[1].value, '0');
  f.button('تصدير Excel').click();
  const xml = await sheetXml(f.blobs[0]);
  assert.match(xml, /<c r="C6"[^>]* t="inlineStr"><is><t xml:space="preserve">=1\+1<\/t>/);
  assert.match(xml, /هذا &quot;منشور&quot;\nجديد/);
  assert.match(xml, /<c r="A36"[^>]*><v>31<\/v>/);
  assert.doesNotMatch(xml, /<f(?:\s|>)/);
  assert.equal(f.names[0], 'publishing-2026-12-Test Client.xlsx');
  f.button('حفظ الجدول').click();
  const firstWrite = f.gets[2];
  assert.equal(firstWrite.options.body.version, 3);
  assert.equal(firstWrite.options.body.rows[0].postPublished, true);
  assert.equal(firstWrite.options.body.rows.length, 31);
  firstWrite.reject(new Error('Network failed'));
  await settle();
  f.button('حفظ الجدول').click();
  assert.equal(f.gets[3].options.body.requestId, firstWrite.options.body.requestId);
  f.gets[3].resolve(calendar({rows: firstWrite.options.body.rows, version: 4}));
  await settle();
  assert.equal(f.grid().querySelector('tbody').children[0].children[2].textContent, '=1+1');
  assert.equal(f.grid().querySelector('textarea'), undefined);
  assert.equal(f.button('حفظ الجدول').hidden, true);
});
