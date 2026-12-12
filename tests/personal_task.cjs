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
  const snippet = '`' + source.slice(start, end) + '`';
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

test('a linked account creates and opens only a task owned by that account', async () => {
  const user = {id: 'ACCOUNT', employeeId: 'EMPLOYEE', active: true, personalTaskCreate: true};
  const row = {id: '101', assigneeId: user.employeeId, creatorId: user.id, origin: 'personal-task'};
  const calls = [];
  let submit, after;
  const window = {
    MoshApi: {user},
    MoshTaskInbox49: {openTask: id => calls.push(['open', id])},
    Mosh34: {
      field: () => '', area: () => '',
      form: (_id, _title, _html, save, done) => {submit = save; after = done;},
      commit: async (_pending, route, payload, method) => {
        calls.push([route, payload.title, payload.description, method, Object.keys(payload).length]);
        return {...row};
      },
      accept: (resource, saved) => calls.push(['accept', resource, saved.id]),
    },
  };
  vm.runInNewContext(read('mosh-personal-task.js'), {window, document: {getElementById: () => null}});
  const personal = window.MoshPersonalTask;
  assert.equal(personal.open(), true);
  assert.equal(personal.owns({...row, creatorId: 'OTHER'}), false);
  assert.equal(personal.owns({...row, assigneeId: 'OTHER'}), false);
  assert.equal(personal.owns({...row, origin: 'ordinary'}), false);
  await assert.rejects(submit(new Map([['title', '  ']])), /عنوان/);
  const saved = await submit(new Map([['title', ' Follow up '], ['description', ' Notes ']]));
  after(saved);
  assert.deepEqual(calls, [
    ['/task-views/mine', 'Follow up', 'Notes', 'POST', 2],
    ['accept', 'tasks', row.id], ['open', row.id],
  ]);
  user.personalTaskCreate = false;
  assert.equal(personal.open(), false);
  assert.equal(personal.owns(row), true);
  await assert.rejects(submit(new Map([['title', 'Follow up']])), /صلاحية/);
  user.employeeId = '';
  assert.equal(personal.open(), false);
});

test('only an eligible account can explicitly create a personal publishing task', async () => {
  const user = {id: 'ACCOUNT', employeeId: 'EMPLOYEE', personalTaskCreate: true, personalTaskCompleted: false};
  let submit, selectionCount = 0;
  const accepted = [];
  const window = {
    MoshApi: {user},
    Mosh34: {
      field: () => '', area: () => '',
      select: (_caption, name, options) => {
        assert.equal(name, 'personalTaskKind');
        assert.deepEqual(Array.from(options, ([value]) => value), ['', 'publishing']);
        selectionCount++;
        return '';
      },
      form: (_id, _title, _html, save) => {submit = save;},
      commit: async (_pending, _route, fields) => {
        assert.equal(fields.personalTaskKind, 'publishing');
        return {id: '12', assigneeId: user.employeeId, creatorId: user.id, origin: 'personal-task', ...fields};
      },
      accept: (_resource, saved) => accepted.push(saved),
    },
  };
  vm.runInNewContext(read('mosh-personal-task.js'), {window, document: {getElementById: () => null}});
  const personal = window.MoshPersonalTask;
  assert.equal(personal.completedAvailable(), false);
  assert.equal(personal.open(), true);
  assert.equal(selectionCount, 0);
  const fields = new Map([['title', 'اختبار'], ['personalTaskKind', 'publishing']]);
  await assert.rejects(submit(fields), /خيار مهمة النشر/);
  user.canPublishPersonalTask = true;
  user.personalTaskCompleted = true;
  assert.equal(personal.completedAvailable(), true);
  assert.equal(personal.open(), true);
  assert.equal(selectionCount, 1);
  await submit(fields);
  assert.equal(accepted.length, 1);
  assert.equal(personal.isPublishing(accepted[0]), true);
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
