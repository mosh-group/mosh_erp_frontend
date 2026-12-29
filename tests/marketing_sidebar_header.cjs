const assert = require('node:assert/strict');
const navigation = require('./department_sidebar_header.cjs');

async function checkMarketing() {
  const nav = navigation('marketing');
  nav.permissions.delete('dashboard');
  nav.link.click();
  assert.deepEqual(nav.calls, ['marketing', 'running/marketing']);
  nav.refresh();
  assert.deepEqual(nav.buttons, [nav.native], 'Retain only the native header controls');
  nav.running.onclick();
  assert.equal(nav.calls.at(-1), 'running/marketing');
  assert.equal(nav.view.dataset.departmentTaskKind ?? 'main', 'main');
  nav.permissions.add('dashboard');
  nav.window.goApp = async () => true;
  await nav.window.MoshSidebar09.openLinkedSection('marketing');
  assert.equal(nav.calls.at(-1), 'dashboard/marketing');

  // A slow section load must not reopen a department after the user leaves.
  const before = nav.calls.length;
  const opening = nav.window.MoshSidebar09.openLinkedSection('marketing');
  nav.view.classList.contains = () => false;
  await opening;
  assert.equal(nav.calls.length, before);
  console.log('PASS: marketing task access and asynchronous department navigation.');
}
checkMarketing().catch(error => { console.error(error); process.exitCode = 1; });
