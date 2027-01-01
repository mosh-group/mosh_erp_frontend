// Real customer editor, narrow transport and response merge; synthetic data only.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {webcrypto} = require('node:crypto');
const core = fs.readFileSync(path.join(__dirname, '../js/02-mosh-core-runtime-14.js'), 'utf8');
const client = fs.readFileSync(path.join(__dirname, '../js/api-client.js'), 'utf8');
const copy = value => JSON.parse(JSON.stringify(value));
function section(source, start, end) {
  const a = source.indexOf(start), b = source.indexOf(end, a);
  assert.ok(a >= 0 && b > a);
  return source.slice(a, b);
}
function fixture({permission = true, request} = {}) {
  const requests = [], errors = [], events = [], destinations = [];
  const button = {disabled:false, isConnected:true, customerEditVersion:3, setAttribute() {}, removeAttribute() {}};
  const input = value => ({value, focus() {}, select() {}});
  const fields = {newCustomerSaveButton:button, newCustomerName:input('Original customer'), newCustomerNameEn:input('English name'), newCustomerEmail:input('')};
  const initial = {customers:[{id:'CUST/synthetic', _version:3, name:'Original customer', nameEn:'', salesperson:'Historic name'}],
    salesTasks:[{id:'task-1', _version:2, customer:'Original customer', notes:'Original task notes'}], settings:{unrelated:'original'}};
  const context = vm.createContext({
    crypto:webcrypto, CustomEvent, ready:true, taskPending:null, pending:null, wanted:null,
    state:copy(initial), baseline:copy(initial), customersCatalog:[], lastSavedStateRaw:'', copy,
    get:(obj, key) => obj[key], set:(obj, key, value) => {obj[key] = value;},
    equal:(a,b) => JSON.stringify(a) === JSON.stringify(b), rows:(snapshot,spec) => snapshot[spec.statePath] || [],
    document:{getElementById:id => fields[id] || null, dispatchEvent:event => events.push(event)},
    hasPermission:() => permission, alert:message => errors.push(message),
    normalizeCustomerName:value => String(value).trim().toLowerCase(), collectSecondaryCustomerContacts:() => [],
    salesList:destination => destinations.push(destination),
    save:() => {throw new Error('Unrelated shared state must not be sent');},
    pushAppUndo:() => {throw new Error('No optimistic state mutation');},
  });
  context.state.settings.unrelated = 'keep this draft';
  const receipt = (options, extra=[]) => ({transactionId:'transaction-1', changes:[{
    resource:'customers', id:'CUST/synthetic', data:{...initial.customers[0], ...options.body.operations[0].data, _version:4},
  }, ...extra]});
  const api = {
    user:{id:'employee-a'}, transactions:[], resources:{customers:{statePath:'customers'}, tasks:{statePath:'salesTasks'}},
    showError:error => errors.push(error.message),
    request:async (url, options) => {
      requests.push(copy({url, ...options}));
      return request ? request(url, options, context, receipt) : receipt(options);
    },
  };
  Object.assign(context, {window:context, api, MoshApi:api});
  vm.runInContext(section(client, '  const taskProjections =', '  function transportRow('), context);
  vm.runInContext(section(client, '  function mergeChange(', '  function restoreRejectedOperations('), context);
  vm.runInContext(section(client, '  api.updateCustomer =', '  api.createService ='), context);
  vm.runInContext(section(core, 'async function saveEditedCustomer(', 'async function deleteCustomerConfig('), context);
  return {context, api, button, fields, requests, errors, events, destinations, save:() => context.saveEditedCustomer('CUST/synthetic')};
}
test('a confirmed Administration edit returns to assignment without entering Sales', async () => {
  const f = fixture();
  f.button.closest = () => ({returnToAssignments:id => f.destinations.push(id)});
  await f.save();
  assert.equal(f.requests.length, 1);
  assert.deepEqual(f.destinations, ['CUST/synthetic']);
  assert.deepEqual(f.errors, []);
});
test('a hidden customer receipt clears old details and prevents an older public receipt from restoring them', () => {
  const {context} = fixture();
  const row = context.state.customers[0];
  row.email = 'private@example.test';
  const submitted = copy(context.state);
  row.email = 'unsent@example.test';
  const hidden = {id:row.id, name:'Public alias', customerPrivate:true, _version:4};
  context.mergeChange(context.state, {resource:'customers', id:row.id, data:hidden}, submitted);
  context.mergeChange(context.state, {resource:'customers', id:row.id, data:submitted.customers[0]});
  assert.deepEqual(copy(row), hidden);
  assert.equal(context.state.customers[0], row);
});
test('English-name edit sends exactly one versioned customer operation without unrelated drafts', async () => {
  const f = fixture();
  await f.save();
  assert.equal(f.requests.length, 1);
  const request = f.requests[0];
  assert.equal(request.url, '/transactions');
  assert.equal(request.body.operations.length, 1);
  const operation = request.body.operations[0];
  assert.equal(operation.resource, 'customers');
  assert.equal(operation.action, 'update');
  assert.equal(operation.version, 3);
  assert.equal(operation.data.nameEn, 'English name');
  assert.equal(Object.hasOwn(operation.data,'salesperson'), false);
  assert.equal(f.context.state.customers[0].salesperson, 'Historic name');
  assert.equal(operation.data.settings, undefined);
  assert.equal(f.context.state.settings.unrelated, 'keep this draft');
  assert.equal(f.context.baseline.settings.unrelated, 'original');
  assert.equal(f.context.state.customers[0]._version, 4);
  assert.equal(f.context.baseline.customers[0].nameEn, 'English name');
  assert.deepEqual(f.api.transactions, ['transaction-1']);
  assert.deepEqual(f.destinations, ['editcustomer']);
  assert.deepEqual(f.errors, []);
  assert.equal(f.context.taskPending, null);
});
test('server-derived rename updates related tasks while retaining newer task edits', async () => {
  const f = fixture({request:async (url, options, context, receipt) => {
    context.state.salesTasks[0].notes = 'Typed while saving';
    return receipt(options, [{resource:'tasks', id:'task-1', data:{id:'task-1', _version:3, customer:'Renamed customer', notes:'Original task notes'}}]);
  }});
  f.fields.newCustomerName.value = 'Renamed customer';
  await f.save();
  assert.equal(f.context.state.salesTasks[0].customer, 'Renamed customer');
  assert.equal(f.context.state.salesTasks[0].notes, 'Typed while saving');
  assert.equal(f.context.baseline.salesTasks[0].notes, 'Original task notes');
});
test('permission denial and stale-version rejection keep the form and existing records intact', async () => {
  for (const status of [403,409,422]) {
    const f = fixture({request:async () => {throw Object.assign(new Error('Rejected '+status), {status});}});
    const before = copy(f.context.state);
    await f.save();
    assert.deepEqual(copy(f.context.state), before);
    assert.equal(f.fields.newCustomerNameEn.value, 'English name');
    assert.equal(f.button.disabled, false);
    assert.deepEqual(f.destinations, []);
    assert.deepEqual(f.errors, ['Rejected '+status]);
    assert.equal(f.api.transactions.length, 0);
  }
});
test('unchanged retry after a lost response sends identical key, data and version', async () => {
  let calls = 0;
  const f = fixture({request:async (url, options, context, receipt) => {
    if (++calls === 1) throw Object.assign(new Error('Lost response'), {network:true});
    return receipt(options);
  }});
  await f.save();
  await f.save();
  assert.deepEqual(f.requests[0], f.requests[1]);
  assert.equal(f.context.state.customers.length, 1);
  assert.equal(f.context.state.customers[0]._version, 4);
});
test('double click does not start a second request or mutate before confirmation', async () => {
  let release;
  const wait = new Promise(resolve => {release = resolve;});
  const f = fixture({request:async (url, options, context, receipt) => {await wait; return receipt(options);}});
  const first = f.save();
  await f.save();
  assert.equal(f.button.disabled, true);
  assert.equal(f.context.state.customers[0]._version, 3);
  release();
  await first;
  assert.equal(f.requests.length, 1);
});
test('an earlier shared save settles before the customer write starts', async () => {
  let release;
  const f = fixture();
  f.context.pending = new Promise(resolve => {release = resolve;});
  const saving = f.save();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(f.requests.length, 0);
  release();
  await saving;
  assert.equal(f.requests.length, 1);
});
test('account changes before sending or confirming cannot write into another account', async () => {
  const before = fixture();
  const saving = before.save();
  before.api.user = {id:'employee-b'};
  await saving;
  assert.equal(before.requests.length, 0);
  const after = fixture({request:async (url, options, context, receipt) => {
    context.api.user = {id:'employee-b'};
    return receipt(options);
  }});
  await after.save();
  assert.equal(after.context.state.customers[0]._version, 3);
  assert.deepEqual(after.destinations, []);
});
test('invalid confirmation never closes the editor or changes state', async () => {
  for (const response of [null, {changes:[]}, {transactionId:'bad', changes:[{resource:'customers',id:'CUST/synthetic',data:{id:'CUST/synthetic',_version:3}}]}]) {
    const f = fixture({request:async () => response});
    await f.save();
    assert.equal(f.context.state.customers[0]._version, 3);
    assert.deepEqual(f.destinations, []);
    assert.equal(f.errors.length, 1);
  }
});
test('a late receipt cannot overwrite a newer customer version', async () => {
  const f = fixture({request:async (url, options, context, receipt) => {
    for (const snapshot of [context.state, context.baseline]) Object.assign(snapshot.customers[0], {_version:5, nameEn:'Newer server name'});
    return receipt(options);
  }});
  await f.save();
  assert.equal(f.context.state.customers[0]._version, 5);
  assert.equal(f.context.state.customers[0].nameEn, 'Newer server name');
});
test('existing permission and form validation still prevent invalid requests', async () => {
  const denied = fixture({permission:false});
  await denied.save();
  assert.equal(denied.requests.length, 0);
  const invalid = fixture();
  invalid.fields.newCustomerEmail.value = 'invalid';
  await invalid.save();
  assert.equal(invalid.requests.length, 0);
});
