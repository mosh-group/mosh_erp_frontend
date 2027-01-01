// Real sales navigation functions with isolated DOM fixtures; no browser/network.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = name => fs.readFileSync(path.join(__dirname, '../js', name), 'utf8');

// Use the real personal-task guards. Both delayed startup checks and the
// storage listener used to reopen My Tasks on top of a Sales document.
{
  const user={id:'rep',employeeId:'E',roleId:'role_employee',active:true};
  const section={id:'salesApp',dataset:{},classList:{contains:key=>key==='active'}};
  const timers=[];
  let allowed=true, redirects=0;
  const document=Object.assign(new EventTarget(),{readyState:'loading',
    getElementById:id=>id==='salesApp'?section:null,querySelector:()=>section});
  const context={document,MoshApi:{user},setTimeout:fn=>timers.push(fn),
    MoshAuth37:{current:()=>user,taskScope:()=>'mine',departmentApp:()=>'sales',
      salesCustomerRoute:type=>allowed&&type==='quotes'},
    openProductiveRunningTasksPage:()=>redirects++,
    addEventListener:(...args)=>document.addEventListener(...args)};
  context.window=context;
  for(const name of ['44-mosh-v38-my-tasks-enforcement-js.js','47-mosh-v44-task-assignment-account-fix.js',
    '48-mosh-v45-employee-tasks-unified-marker.js'])vm.runInNewContext(read(name),context);
  const guards=context.MoshPermissions38;
  assert.equal(guards.selectSalesPage('quotes'),true);
  assert.equal(guards.ownTasksOnly('sales'),true);
  assert.equal(guards.canTask({assigneeId:'other'}),false);
  document.dispatchEvent(new Event('mosh:tasks-refreshed'));
  document.dispatchEvent(new Event('storage'));
  assert.equal(timers.length,7);
  for(const run of timers)run();
  assert.equal(guards.salesCustomerPageOpen(),true);
  assert.equal(redirects,0);
  allowed=false;
  assert.equal(guards.salesCustomerPageOpen(),false);
  assert.equal(guards.selectSalesPage('quotes'),false);
  timers.at(-1)();
  assert.equal(redirects,1);
  allowed=true;
  document.dispatchEvent(new Event('mosh:section-enter'));
  assert.equal(guards.salesCustomerPageOpen(),false);
}

{
  const admin=require('./department_sidebar_header.cjs')('admin');
  const opened=[];
  admin.window.MoshApi={user:{id:'manager',active:true,canManageCustomerAssignments:true}};
  admin.window.MoshCustomerContacts={open:(...args)=>opened.push(args)};
  admin.refresh();
  const button=admin.find('customerAssignments');
  button.onclick();
  assert.deepEqual(opened,[['',null,true]]);
  admin.window.MoshApi.user.canManageCustomerAssignments=false;
  button.onclick();
  admin.refresh();
  assert.equal(opened.length,1);
  assert.equal(admin.find('customerAssignments'),undefined);
}
function between(source, start, end) {
  const first = source.indexOf(start), last = source.indexOf(end, first + start.length);
  assert.ok(first >= 0 && last > first, start);
  return source.slice(first, last);
}
class Element {
  constructor(tag, cls = '', text = '') { this.tagName = tag.toUpperCase(); this.className = cls; this.text = text; this.children = []; this.dataset = {}; this.attrs = {}; this.events = {}; this.hidden = false; this.isConnected = true; }
  get classList() { return {contains: name => this.className.split(' ').includes(name)}; }
  get textContent() { return this.text + this.children.map(n => n.textContent).join(''); }
  set textContent(value) { this.text = value; this.children = []; }
  append(...nodes) { for (const n of nodes) { n.parentElement = this; this.children.push(n); } }
  replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
  cloneNode(deep) { const n = new Element(this.tagName, this.className, this.text); if (deep) n.append(...this.children.map(c => c.cloneNode(true))); return n; }
  remove() { this.parentElement.children = this.parentElement.children.filter(n => n !== this); }
  matches(selector) { if (selector === 'details[open]') return this.tagName === 'DETAILS' && this.open; if (selector.startsWith('.')) return this.classList.contains(selector.slice(1)); if (selector.startsWith('#')) return this.id === selector.slice(1); return this.tagName.toLowerCase() === selector; }
  querySelectorAll(selector) { const tokens = selector.split(','); const result = []; for (const n of this.children) { if (tokens.some(t => n.matches(t))) result.push(n); result.push(...n.querySelectorAll(selector)); } return result; }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  closest(selector) { return this.matches(selector) ? this : this.parentElement?.closest(selector); }
  setAttribute(key, value) { this.attrs[key] = String(value); }
  getAttribute(key) { return this.attrs[key] || null; }
  removeAttribute(key) { delete this.attrs[key]; }
  addEventListener(key, action) { this.events[key] = action; }
  click() { this.onclick?.({preventDefault() {}}); }
  set open(value) { const changed = !!value !== this._open; this._open = !!value; if (changed) this.events.toggle?.(); }
  get open() { return !!this._open; }
  focus() {}
  contains(node) { return node === this || this.children.some(n => n.contains(node)); }
  getBoundingClientRect() { return {}; }
}
const make = (tag, cls, text) => new Element(tag, cls, text);
// Billing remains a separate permission when Sales uses the standard task form.
const salesUser = {taskCreationDepartments: null, canBillSalesTasks: true};
const billingWindow = {MoshApi: {user: salesUser}, MoshAuth37: {canModule: () => true}};
vm.runInNewContext(read('r34-sales-task-billing.js'), {window: billingWindow});
assert.equal(billingWindow.MoshSalesTaskBilling.available(), true);
salesUser.canBillSalesTasks = false;
assert.equal(billingWindow.MoshSalesTaskBilling.available(), false);
salesUser.canBillSalesTasks = true;
billingWindow.MoshAuth37.canModule = (module, action) => action !== 'create';
assert.equal(billingWindow.MoshSalesTaskBilling.available(), false);

const sales = require('./department_sidebar_header.cjs')('sales');
let available = true, billingClicks = 0;
sales.window.MoshSalesTaskBilling = {available: () => available, open: () => billingClicks++};
sales.link.click();
assert.deepEqual(sales.calls, ['sales', 'dashboard/sales']);
sales.refresh();
const billing = sales.find('billing');
billing.onclick();
available = false;
billing.onclick();
assert.equal(billingClicks, 1, 'Recheck sales billing access');
sales.refresh();
assert.equal(sales.find('billing'), undefined);

const quote = make('button', '', 'عروض الأسعار'), count = make('span', 'm15-count', '2'); quote.append(count);
const customer = make('button', '', 'العملاء'), settings = make('button', '', 'إعدادات المبيعات');
const sources = [quote, customer, settings];
for (const source of sources) source.isConnected = true;
let quoteClicks = 0;
quote.onclick = () => quoteClicks++;
const groupRows = [{name: 'العروض والعقود', rows: [quote]}, {name: 'العملاء والخدمات', rows: [customer]}, {name: 'الإعدادات', rows: [settings]}];
// Execute the header popup code: Sales opens on click and the same click closes it.
const panel = make('div'), sub = make('div'); panel.hidden = sub.hidden = true;
const trigger = make('button');
const popup = {
  make, panel, sub, console, innerWidth: 1000, names: {sales: 'المبيعات'}, owner: () => 'test-user', active: () => 'sales',
  groups: () => groupRows, allowed: node => !!node && !node.hidden && !node.disabled, $: (s, n) => n.querySelector(s), $$: (s, n) => n.querySelectorAll(s),
  position: el => { el.hidden = false; }, schedule() {}, message() {}, matchMedia: () => ({matches: true}),
  window: {MoshAuth37: {canModule: () => true}}
};
const popupContext = vm.createContext(popup);
vm.runInContext(`let trigger=null,parentRow=null,app='',session='';`, popupContext);
const navigation = read('r35-navigation.js');
vm.runInContext(between(navigation, 'function label(', 'function sources('), popupContext);
vm.runInContext(between(navigation, 'function closeSubmenu(', 'function position('), popupContext);
vm.runInContext(between(navigation, 'function showGroup(', 'function install(section)'), popupContext);
popupContext.open('sales', trigger);
const popupGroups = panel.querySelectorAll('.pv-menu-group');
assert.equal(popupGroups.length, 3);
assert.ok(popupGroups.every(n => !n.onpointerenter), 'Sales does not reopen menus on hover');
popupGroups[0].click(); assert.equal(sub.hidden, false); assert.equal(popupGroups[0].attrs['aria-expanded'], 'true');
popupGroups[0].click(); assert.equal(sub.hidden, true); assert.equal(popupGroups[0].attrs['aria-expanded'], 'false');
popupGroups[0].click(); popupGroups[1].click();
assert.equal(popupGroups[0].attrs['aria-expanded'], 'false'); assert.equal(popupGroups[1].attrs['aria-expanded'], 'true');
sub.querySelector('.pv-menu-leaf').click(); assert.equal(panel.hidden, true); assert.equal(sub.hidden, true);
popupContext.open('sales', trigger);
panel.querySelector('.pv-menu-group').click();
assert.equal(sub.querySelector('.r35-menu-count').textContent, '2');
sub.querySelector('.pv-menu-leaf').click();
assert.equal(quoteClicks, 1);
console.log('PASS: sales header actions, billing access, counts and menu switching.');
