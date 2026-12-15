const assert = require('node:assert/strict');
const navigation = require('./department_sidebar_header.cjs');

const hr = navigation('hr');
hr.link.click();
hr.link.click();
assert.deepEqual(hr.calls, ['hr', 'home', 'hr', 'home']);
hr.refresh();
const subtasks = hr.find('subtasks');
subtasks.onclick();
assert.equal(hr.calls.at(-1), 'running/hr');
assert.equal(hr.view.dataset.departmentTaskKind, 'subtask');

hr.permissions.delete('running');
const before = hr.calls.length;
subtasks.onclick();
assert.equal(hr.calls.length, before, 'Existing actions recheck permissions before navigating');
hr.refresh();
assert.deepEqual(hr.buttons, [hr.native]);
hr.permissions.delete('dashboard');
hr.permissions.add('running');
hr.link.click();
assert.equal(hr.calls.at(-1), 'running/hr');
assert.equal(hr.view.dataset.departmentTaskKind, 'main');
console.log('PASS: HR opens Home directly and respects restricted task access.');
