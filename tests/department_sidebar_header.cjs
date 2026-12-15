// Exercise the real department handlers without a browser or API.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../js/ui09-interface.js'), 'utf8');
const routes = source.slice(source.indexOf('const departmentIds='), source.indexOf('async function lifecycle('));

function navigation(app) {
  const calls = [], permissions = new Set(['view', 'dashboard', 'running']);
  const view = {id: app + 'App', dataset: {}, classList: {contains: name => name === 'active'}};
  const link = {
    getAttribute: name => ({onclick: "goApp('" + app + "',this)", href: '?section=' + app})[name],
    click() { this.onclick({preventDefault() {}}); }
  };
  const native = {dataset: {mode: 'distribution'}};
  const buttons = [native];
  const find = key => buttons.find(button => button.dataset.departmentAction === key);
  const bar = {append: button => buttons.push(button)};
  const window = {
    goApp: (key, target) => {assert.equal(target, link); calls.push(key);},
    MoshHR13: {go: page => calls.push(page)},
    MoshDepartmentDashboard: {openDashboard: key => calls.push('dashboard/' + key)},
    openProductiveRunningTasksPage: key => calls.push('running/' + key)
  };
  const context = vm.createContext({
    window, document: {getElementById: id => id === view.id && view},
    auth: () => ({canModule: (key, action) => key === app && permissions.has(action)}),
    navigateSafely: fn => fn(), resetAppListPage() {},
    make: () => ({dataset: {}, remove() {buttons.splice(buttons.indexOf(this), 1);}}),
    all: selector => selector.startsWith('#appSidebar .nav a') ? [link] : [],
    $: selector => {
      if (selector === '.view.active' || selector === '#' + view.id) return view;
      if (selector === '#m15Tabs_' + app) return bar;
      const key = selector.match(/data-department-action="([^"]+)"/);
      return key && find(key[1]);
    }
  });
  vm.runInContext(routes, context);
  context.sidebar();
  context.sidebar();
  return {link, window, view, permissions, calls, buttons, native, find, refresh: context.departmentHeaderActions};
}

module.exports = navigation;
if (require.main === module) {
  for (const app of ['design', 'photo', 'editing', 'promotion', 'it', 'logistics', 'purchases', 'accounting', 'platform']) {
    const nav = navigation(app);
    nav.link.click();
    nav.window.MoshSidebar09.openLinkedSection(app);
    assert.deepEqual(nav.calls, [app, 'dashboard/' + app, app, 'dashboard/' + app]);
    nav.refresh();
    nav.refresh();
    assert.deepEqual(nav.buttons, [nav.native, nav.find('subtasks')]);
    nav.find('subtasks').onclick();
    assert.equal(nav.view.dataset.departmentTaskKind, 'subtask');
    assert.equal(nav.calls.at(-1), 'running/' + app);
    nav.permissions.clear();
    nav.refresh();
    assert.deepEqual(nav.buttons, [nav.native]);
    const before = nav.calls.length;
    nav.link.click();
    assert.equal(nav.window.MoshSidebar09.openLinkedSection(app), false);
    assert.equal(nav.calls.length, before);
  }
  console.log('PASS: direct navigation, deep links, header actions and permission changes.');
}
