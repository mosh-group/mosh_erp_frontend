// Exercise the real department handlers without a browser or API.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../js/ui09-interface.js'), 'utf8');
const makeControl = source.slice(source.indexOf('const make='), source.indexOf('const auth='));
const routes = source.slice(source.indexOf('const departmentIds='), source.indexOf('async function lifecycle('));
const dashboard = fs.readFileSync(path.join(__dirname, '../js/13-mosh-department-dashboards-v9-js.js'), 'utf8');
const mainRoute = dashboard.slice(dashboard.indexOf('function openMainDepartmentTasks('), dashboard.indexOf('async function refreshRunningDepartmentTasks('));

function navigation(app) {
  const calls = [], permissions = new Set(['view', 'dashboard', 'running']);
  const view = {id: app + 'App', dataset: {}, classList: {contains: name => name === 'active' || (app === 'admin' && name === 'r24-admin-mode')}};
  const link = {
    getAttribute: name => ({onclick: "goApp('" + app + "',this)", href: '?section=' + app})[name],
    click() { this.onclick({preventDefault() {}}); }
  };
  const native = {dataset: {mode: 'distribution'}};
  const buttons = [native];
  function button() {
    const classes = new Set(), attrs = new Map();
    return {
      dataset:{}, append(){}, addEventListener(){},
      set innerHTML(value) { assert.fail('Personal names must be rendered as text'); },
      classList:{add:key=>classes.add(key),remove:key=>classes.delete(key),contains:key=>classes.has(key)},
      setAttribute:(key,value)=>attrs.set(key,value), removeAttribute:key=>attrs.delete(key), getAttribute:key=>attrs.get(key),
      remove() {buttons.splice(buttons.indexOf(this), 1);}
    };
  }
  const running = button();
  running.dataset.mode = 'running';
  running.textContent = 'مهام القسم';
  const find = key => buttons.find(button => button.dataset.departmentAction === key);
  const bar = {append: button => buttons.push(button)};
  const window = {
    goApp: (key, target) => {assert.equal(target, link); calls.push(key);},
    MoshHR13: {go: page => calls.push(page)},
    MoshDepartmentDashboard: {openDashboard: key => calls.push('dashboard/' + key)},
    openProductiveRunningTasksPage: key => {
      calls.push('running/' + key);
      // The native running route activates its own tab first, before UI09 decorates it.
      find('personal')?.classList.remove('active');
      find('personal')?.removeAttribute('aria-current');
      running.classList.add('active');
      running.setAttribute('aria-current','page');
    }
  };
  const context = vm.createContext({
    window, document: {getElementById: id => id === view.id && view, createElement:button},
    auth: () => ({canModule: (key, action) => key === app && permissions.has(action)}),
    navigateSafely: fn => fn(), resetAppListPage() {},
    cfg:key=>({appId:key+'App'}),
    all: selector => selector.startsWith('#appSidebar .nav a') ? [link] : [],
    $: selector => {
      if (selector === '.view.active' || selector === '#' + view.id) return view;
      if (selector === '#m15Tabs_' + app || (app === 'admin' && selector === '#r24AdminRoot .r24-tabs')) return bar;
      if (selector === '#ui09SocialMenu') return buttons.find(button => button.id === 'ui09SocialMenu');
      if (selector === '[data-department-running-label]') return running;
      if (selector === '[data-mode="running"].active' && running.classList.contains('active')) return running;
      const key = selector.match(/data-department-action="([^"]+)"/);
      return key && find(key[1]);
    }
  });
  vm.runInContext(makeControl+routes, context);
  vm.runInContext(mainRoute, context);
  running.onclick = () => context.openMainDepartmentTasks(app);
  context.sidebar();
  context.sidebar();
  return {link, window, view, permissions, calls, buttons, native, running, find, refresh: context.departmentHeaderActions};
}

module.exports = navigation;
if (require.main === module) {
  for (const app of navigation('sales').window.MoshSidebar09.departments) {
    const nav = navigation(app);
    nav.refresh();
    nav.refresh();
    assert.equal(nav.find('subtasks'),undefined,app);
    assert.equal(nav.find('personal'),undefined,app);
    assert.equal(nav.buttons.some(b=>b.dataset.mode==='subtasks'),false,app);
    if (app === 'admin') assert.ok(nav.find('running'));
    if (app === 'social') assert.ok(nav.find('social-menu'));
  }
  for (const app of ['sales', 'design', 'photo', 'editing', 'promotion', 'it', 'logistics', 'purchases', 'accounting', 'platform']) {
    const nav = navigation(app);
    nav.link.click();
    nav.window.MoshSidebar09.openLinkedSection(app);
    assert.deepEqual(nav.calls, [app, 'dashboard/' + app, app, 'dashboard/' + app]);
    nav.refresh();
    nav.refresh();
    assert.deepEqual(nav.buttons, [nav.native], 'No extra task tab for ' + app);
    nav.running.onclick();
    assert.equal(nav.view.dataset.departmentTaskKind ?? 'main', 'main');
    assert.equal(nav.calls.at(-1), 'running/' + app);
    nav.permissions.clear();
    nav.refresh();
    assert.deepEqual(nav.buttons, [nav.native]);
    const before = nav.calls.length;
    nav.link.click();
    assert.equal(nav.window.MoshSidebar09.openLinkedSection(app), false);
    assert.equal(nav.calls.length, before);
  }
  for (const app of ['design','editing','sales']) {
    const nav = navigation(app);
    let manager = null, name = 'نور <اسم> & علي';
    nav.window.MoshPermissions38 = {
      ownTasksOnly:key=>key===app&&name!==null&&!manager,
      personalTabName:key=>key===app?name:null
    };
    nav.window.productiveTaskManager = key=>key===app?manager:null;
    nav.refresh();
    assert.deepEqual(nav.buttons,[nav.native]);
    assert.equal(nav.running.textContent,'المهام الخاصة بـ نور <اسم> & علي');
    nav.link.click();
    assert.deepEqual(nav.calls,[app,'running/'+app]);
    function checkSelection() {
      const tab = nav.find('personal');
      tab.onclick();
      nav.refresh();
      assert.equal(nav.view.dataset.departmentTaskKind,'personal');
      assert.equal(nav.calls.at(-1),'running/'+app);
      assert.equal(tab.getAttribute('aria-current'),'page');
      assert.equal(tab.classList.contains('active'),true);
      assert.equal(nav.running.classList.contains('active'),false);
      nav.running.onclick();
      nav.refresh();
      assert.equal(nav.view.dataset.departmentTaskKind,'main');
      assert.equal(nav.running.getAttribute('aria-current'),'page');
      assert.equal(tab.classList.contains('active'),false);
    }
    name='وليد';
    manager={id:'manager',employeeId:'E1',name};
    nav.refresh();
    assert.equal(nav.running.textContent,'مهام القسم');
    const tab = nav.find('personal');
    assert.equal(tab.dataset.mode,'personal');
    assert.equal(tab.textContent,'المهام الخاصة بـ وليد');
    assert.deepEqual(nav.buttons,[nav.native,tab]);
    checkSelection();
    name='نور';
    nav.refresh();
    assert.equal(tab.textContent,'المهام الخاصة بـ نور');
    assert.deepEqual(nav.buttons,[nav.native,tab], 'No duplicate manager tab after refresh');
    manager=null;
    name='';
    nav.refresh();
    assert.equal(nav.running.textContent,'مهامي');
    assert.deepEqual(nav.buttons,[nav.native]);
    const before = nav.calls.length;
    tab.onclick();
    assert.equal(nav.calls.length,before);
    name=null;
    nav.refresh();
    assert.equal(nav.running.textContent,'مهام القسم');
    assert.deepEqual(nav.buttons,[nav.native]);
    tab.onclick();
    assert.equal(nav.calls.length,before,'A detached personal tab cannot open for an ordinary account');
  }
  console.log('PASS: direct navigation, deep links, header actions and permission changes.');
}
