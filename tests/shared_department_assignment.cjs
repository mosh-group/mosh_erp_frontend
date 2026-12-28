const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = file => fs.readFileSync(path.join(__dirname, '../js', file), 'utf8');
const core = read('02-mosh-core-runtime-14.js');
function between(start, end) {
  const a = core.indexOf(start), b = core.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, start);
  return core.slice(a, b);
}
const runtime = between('function getDepartmentStaff(', 'function getManagedDepartmentsForStaff(')
  + between('function taskEditorAssignees(', 'function taskEditorCurrentAssignee(')
  + between('function isAssignedToDistributingManager(', 'const departmentAssignmentsPending')
  + read('37-mosh-v32-systematic-shared-distribution-js.js');

const photo = 'التصوير', design = 'التصميم';
function board(overrides = {}) {
  const task = {id: 20, _version: 5, department: photo, status: 'in_progress', ...overrides};
  const state = {
    salesTasks: [task],
    departmentManagers: {[photo]: 'M', [design]: 'M'},
    staffProfiles: [
      {id: 'M', name: 'مدير', department: design},
      {id: 'D', name: 'نور', department: design},
      {id: 'A', name: 'نور', department: photo},
      {id: 'B', name: 'سامي', department: photo},
      {id: 'C', name: 'سمر', department: photo, archivedAt: '2025-01-01'}
    ]
  };
  const reservations = [], transactions = [];
  const api = {
    user: {id: 'owner', employeeId: 'M'},
    reserveTaskIds: async count => { reservations.push(count); return 30; },
    request: async (url, options) => {
      assert.equal(url, '/transactions');
      transactions.push(options.body.operations);
      return {transactionId: 'saved', changes: options.body.operations};
    },
    acceptCreatedTask() {}
  };
  const departments = {photo: {department: photo}, design: {department: design}};
  let tick, saves = 0;
  const context = {
    state, MoshApi: api, MoshAuth37: {canModule: () => true},
    PRODUCTIVE_DEPARTMENTS: departments, getProductiveConfig: key => departments[key],
    taskCreationDepartmentAllowed: () => true,
    isStaffAssignable: person => person.active !== false,
    getStaffProfileById: id => state.staffProfiles.find(person => person.id === id),
    normalizeStaffName: name => String(name || '').trim(),
    productiveTaskHasAssignment: task => !!task.assigneeId,
    taskIdentity: id => ({id, taskNo: 'T-' + id}),
    document: {readyState: 'loading', addEventListener() {}},
    MutationObserver: class {observe() {}}, setTimeout() {},
    setInterval(fn, delay) { if (delay === 4000) tick = fn; },
    save() { saves++; }
  };
  context.window = context;
  vm.runInNewContext(runtime, context);
  const save = (ids, mode = 'team', teams) => context.MoshSharedDistribution32.createDistributed(
    {department: photo, status: 'in_progress'}, mode, ids, 'owner', task, teams
  );
  return {save, task, state, api, reservations, transactions, sync() { tick(); return saves; }};
}

function sharedBoard() {
  const b = board({sharedDistributionRoot: true, sharedReady: true, sharedReadyAt: 'previous'});
  b.api.hasTaskFamily = () => true;
  const unit = {id: 21, parentTaskId: '20', sharedDistributionChild: true, sharedNodeType: 'department',
    sharedTeamContainer: true, status: 'shared_container'};
  const member = {id: 22, parentTaskId: 21, sharedDistributionChild: true, sharedNodeType: 'member', status: 'completed'};
  b.state.salesTasks.push(unit, member);
  return {...b, unit, member};
}

test('periodic sync never writes cancelled shared tasks or teams under a read-only root', () => {
  for (const frozen of [{status: 'cancelled'}, {status: 'canceled'}, {archivedAt: 'then'}, {deletedAt: 'then'}]) {
    const {task, unit, member, state, sync} = sharedBoard();
    Object.assign(task, frozen);
    const before = structuredClone(state.salesTasks);
    assert.equal(sync(), 0);
    assert.deepEqual(state.salesTasks, before);
    Object.assign(unit, frozen);
    Object.assign(member, frozen);
    const cancelled = structuredClone(state.salesTasks);
    assert.equal(sync(), 0);
    assert.equal(sync(), 0);
    assert.deepEqual(state.salesTasks, cancelled);
  }
});

test('only active parts of loaded shared tasks contribute to periodic completion', () => {
  const {task, unit, member, state, api, sync} = sharedBoard();
  task.sharedReady = false;
  const inactive = [
    {...unit, id: 23, status: 'cancelled'},
    {...member, id: 24, parentTaskId: 23},
    {...member, id: 25, status: 'canceled'},
    {...member, id: 26, status: 'new', deletedAt: 'then'}
  ];
  const before = structuredClone(inactive);
  state.salesTasks.push(...inactive);
  api.hasTaskFamily = () => false;
  assert.equal(sync(), 0);
  api.hasTaskFamily = () => true;
  assert.equal(sync(), 1);
  assert.equal(unit.status, 'completed');
  assert.equal(task.sharedReady, true);
  assert.equal(sync(), 1);
  assert.deepEqual(inactive, before);
  member.status = 'cancelled';
  assert.equal(sync(), 2);
  assert.equal(unit.status, 'shared_container');
  assert.equal(task.sharedReady, false);
});

test('a manager of two departments can work with their current team only, including themselves', async () => {
  const {save, reservations, transactions} = board({assigneeId: 'M'});
  for (const ids of [['A', 'D'], ['A', 'C'], ['A', 'A', 'B']]) {
    await assert.rejects(save(ids), /الموظفين/);
  }
  assert.deepEqual(reservations, []);
  await save(['M', 'A']);
  assert.deepEqual(reservations, [3]);
  const [root, unit, ...members] = transactions[0];
  assert.equal(root.action, 'update');
  assert.equal(root.data.sharedDistributionMode, 'team');
  assert.equal(unit.data.sharedDepartment, photo);
  assert.deepEqual(members.map(op => op.data.assigneeId), ['M', 'A']);
  for (const {data} of members) {
    assert.equal(data.department, photo);
    assert.equal(data.sharedDepartment, photo);
    assert.equal(data.parentTaskId, unit.id);
  }
});

test('an explicit department split always queues each part for its own manager', async () => {
  const {save, transactions} = board();
  await save([photo, design], 'departments', {[photo]: ['A', 'B'], [design]: ['D', 'M']});
  const [, ...parts] = transactions[0];
  assert.deepEqual(parts.map(op => op.data.department), [photo, design]);
  for (const {data} of parts) {
    assert.equal(data.sharedDepartment, data.department);
    assert.equal(data.assignmentMode, 'manager');
    assert.equal(data.assigneeId, '');
    assert.equal(data.assignee, '');
  }
});

test('a department part keeps its ID and department, even when manager coverage changes', async () => {
  const {save, task, api, reservations, transactions} = board({
    sharedDistributionChild: true, sharedNodeType: 'department', sharedDepartment: photo,
    sharedRootTaskId: 10, parentTaskId: 10
  });
  api.departmentManagerCoverage = {effective: {[photo]: 'B', [design]: 'M'}};
  await assert.rejects(save(['M', 'A']), /الموظفين/);
  task.sharedDepartment = design;
  await assert.rejects(save(['A', 'B']), /قسم المهمة/);
  task.sharedDepartment = photo;
  await save(['A', 'B']);
  assert.deepEqual(reservations, [2]);
  const [unit, ...members] = transactions[0];
  assert.equal(unit.action, 'update');
  assert.equal(unit.id, task.id);
  assert.equal(unit.data.sharedTeamContainer, true);
  for (const {data} of members) {
    assert.equal(data.department, photo);
    assert.equal(data.parentTaskId, task.id);
    assert.equal(data.sharedRootTaskId, 10);
  }
});

test('moving an employee during ID reservation stops the transaction', async () => {
  const {save, state, api, transactions} = board();
  api.reserveTaskIds = async () => {
    state.staffProfiles.find(person => person.id === 'A').department = design;
    return 30;
  };
  await assert.rejects(save(['A', 'B']), /الموظفين/);
  assert.deepEqual(transactions, []);
});
