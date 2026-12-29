const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(__dirname, '../js', file), 'utf8');

test('personal task details show the saved creator and leave the origin out of the editor', () => {
  const source = read('02-mosh-core-runtime-14.js').replace(/\r\n/g, '\n');
  const details = source.indexOf('function openTaskDetails(');
  const start = source.indexOf('${window.MoshPersonalTask?.isPersonal(t)?', details);
  const end = source.indexOf('    <div class="field">\n     <label><span data-mosh-language-label="Current department">', start);
  assert.ok(start > details && end > start);
  const helpers = source.slice(source.indexOf('function adminPublicationEdit('), source.indexOf('function confirmTaskEdit('));
  const reference = source.slice(details, start).match(/const referenceReadonly=[^;]+;/)?.[0];
  assert.ok(reference);
  const snippet = helpers + '\n' + reference + '\n`' + source.slice(start, end) + '`';
  const window = {};
  vm.runInNewContext(read('mosh-personal-task.js'), {window});
  const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;');
  const render = task => vm.runInNewContext(snippet, {window, esc, basicReadonly: '', t: {id: '12', ...task}});
  const personal = render({origin: 'personal-task', createdBy: 'محمد & زملاؤه'});
  assert.match(personal, /منشئ المهمة/);
  assert.match(personal, /value="محمد &amp; زملاؤه" readonly/);
  assert.doesNotMatch(personal, /personal-task|taskEditOrigin_|أنشأها/);
  const ordinary = render({origin: 'أمر مبيعات', createdBy: 'أحمد'});
  assert.match(ordinary, /taskEditOrigin_12" value="أمر مبيعات"/);
  assert.match(ordinary, /value="أحمد" readonly/);
});

test('legacy grants cannot create work but original owners retain access to old tasks', () => {
  const user = {id: 'ACCOUNT', employeeId: 'EMPLOYEE', active: true, personalTaskCreate: true,
    canPublishPersonalTask: true, personalTaskCompleted: false};
  const row = {id: '101', assigneeId: user.employeeId, creatorId: user.id, origin: 'personal-task'};
  const window = {MoshApi: {user}, MoshAuth37: {can: () => true}};
  vm.runInNewContext(read('mosh-personal-task.js'), {window});
  const personal = window.MoshPersonalTask;
  assert.equal(personal.open, undefined);
  assert.equal(personal.available, undefined);
  assert.equal(personal.owns(row), true);
  assert.equal(personal.owns({...row, creatorId: 'OTHER'}), false);
  assert.equal(personal.owns({...row, assigneeId: 'OTHER'}), false);
  assert.equal(personal.owns({...row, origin: 'ordinary'}), false);
  assert.equal(personal.isPublishing(row), false);
  assert.equal(personal.isPublishing({...row, personalTaskKind: 'publishing'}), true);
  assert.equal(personal.completedAvailable(), false);
  user.personalTaskCompleted = true;
  assert.equal(personal.completedAvailable(), true);
  user.employeeId = '';
  assert.equal(personal.owns(row), false);
  assert.equal(personal.completedAvailable(), false);
});

test('manager approval completes personal work and preserves the ordinary billing command', async () => {
  const source = read('02-mosh-core-runtime-14.js');
  const start = source.indexOf('async function saveTaskCompletion(');
  const end = source.indexOf('function setDepartmentTaskFilter(', start);
  const props = {id: '37', department: 'التسويق', status: 'in_progress', employeeState: 'submitted', assigneeId: 'EMPLOYEE'};
  const window = {MoshPersonalTask: {isPersonal: row => row.origin === 'personal-task'}};
  let task, saved;
  const MoshApi = {commitTask: async (_id, patch) => {saved = patch(task); return saved;}};
  const ctx = {window, MoshApi, taskFinishesToFollowUp: () => false,
    activityTimestamp: () => '2026-12-09', currentUserDisplayName: () => 'Manager'};
  vm.runInNewContext(source.slice(start, end), ctx);
  task = {...props, origin: 'personal-task'};
  assert.equal(await ctx.saveTaskCompletion(task), true);
  assert.equal(saved.status, 'completed');
  assert.equal(saved.employeeState, 'finished');
  assert.equal(saved.department, undefined);
  assert.equal(saved.closedAt, undefined);
  task = {...props, origin: 'ordinary'};
  assert.equal(await ctx.saveTaskCompletion(task), true);
  assert.equal(saved.status, 'awaiting_invoice');
  assert.equal(saved.department, 'المحاسبة');
});
