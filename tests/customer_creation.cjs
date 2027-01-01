// Exercise the real form handler and response merge with a synthetic server.
// No production requests, customer data or browser storage.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {webcrypto} = require('node:crypto');
const core = fs.readFileSync(path.join(__dirname, '../js/02-mosh-core-runtime-14.js'), 'utf8');
const client = fs.readFileSync(path.join(__dirname, '../js/api-client.js'), 'utf8');
function section(source, start, end) {
  const a = source.indexOf(start), b = source.indexOf(end, a);
  assert.ok(a >= 0 && b > a);
  return source.slice(a, b);
}
function fixture({permission = true, marketing = false, request, flush} = {}) {
  const requests = [], errors = [], destinations = [], events = [];
  const button = {disabled:false, isConnected:true, setAttribute() {}, removeAttribute() {}};
  const input = value => ({value, focus() {}, select() {}});
  const fields = {newCustomerSaveButton:button, newCustomerName:input('Synthetic customer'), newCustomerEmail:input('')};
  if (marketing) fields.r39MarketingCustomerModal = {remove() {destinations.push('close');}};
  const context = vm.createContext({
    crypto:webcrypto, CustomEvent, ready:true,
    state:{customers:[], settings:{unrelatedDraft:'keep'}},
    baseline:{customers:[], settings:{unrelatedDraft:'original'}}, wanted:{customers:[]},
    customersCatalog:[], lastSavedStateRaw:'',
    copy:value => JSON.parse(JSON.stringify(value)),
    get:(obj, key) => obj[key], set:(obj, key, value) => {obj[key] = value;},
    document:{getElementById:id => fields[id] || null, dispatchEvent:event => events.push(event)},
    hasPermission:() => permission, alert:message => errors.push(message),
    getCatalogCustomerByName:() => null, collectSecondaryCustomerContacts:() => [],
    currentUserDisplayName:() => 'Synthetic employee', salesList:name => destinations.push(name),
    save:() => {throw new Error('Must not save unrelated shared state');},
    pushAppUndo:() => {throw new Error('Must not modify shared state before confirmation');},
    MoshMarketingCustomer25:{restoreSales:() => destinations.push('restore')},
    MoshMarketingV33:{openDashboard:() => destinations.push('dashboard')},
  });
  const api = {
    user:{id:'employee-a'}, resources:{customers:{statePath:'customers'}},
    flush:async () => flush?.(context), showError:error => errors.push(error.message),
    request:async (url, options) => {
      requests.push(JSON.parse(JSON.stringify({url, ...options})));
      return request ? request(url, options, context) : {...options.body, _version:1};
    },
  };
  Object.assign(context, {window:context, api, MoshApi:api});
  vm.runInContext(section(client, '  const taskProjections =', '  function transportRow('), context);
  vm.runInContext(section(client, '  function mergeChange(', '  function restoreRejectedOperations('), context);
  vm.runInContext(section(client, '  api.acceptCreatedCustomer =', '  api.createService ='), context);
  vm.runInContext(section(core, 'function nextCustomerId(', 'function renderNewCustomerForm('), context);
  vm.runInContext(section(core, 'async function saveNewCustomer(', 'function renderSalesHome('), context);
  return {context, api, button, fields, requests, errors, destinations, events, save:() => context.saveNewCustomer()};
}
test('creating a customer from Administration returns to assignment of the confirmed customer', async () => {
  const f = fixture({marketing:true});
  f.fields.r39MarketingCustomerModal.returnToAssignments = id => f.destinations.push(id);
  await f.save();
  assert.equal(f.requests.length, 1);
  assert.deepEqual(f.destinations, [f.context.state.customers[0].id]);
  assert.deepEqual(f.errors, []);
});
test('only the new customer is posted and confirmed in state, baseline and pending snapshot', async () => {
  const f = fixture();
  await f.save();
  assert.equal(f.requests.length, 1);
  const req = f.requests[0];
  assert.equal(req.url, '/customers');
  assert.equal(req.method, 'POST');
  assert.equal(req.body.name, 'Synthetic customer');
  assert.equal(Object.hasOwn(req.body,'salesperson'), false);
  assert.equal(req.headers['Idempotency-Key'], req.body.id);
  assert.equal(req.body.settings, undefined);
  for (const snapshot of [f.context.state, f.context.baseline, f.context.wanted]) {
    assert.equal(snapshot.customers.length, 1);
    assert.equal(snapshot.customers[0]._version, 1);
  }
  assert.equal(f.context.state.settings.unrelatedDraft, 'keep');
  assert.equal(f.context.baseline.settings.unrelatedDraft, 'original');
  assert.deepEqual(f.destinations, ['customergroup']);
  assert.deepEqual(f.errors, []);
});
test('a hidden customer keeps entered profile fields and secondary contacts in the create request', async () => {
  const f = fixture({request:(_, {body}) => ({id:body.id,name:body.name,customerPrivate:true,_version:1})});
  f.api.user.canManageCustomerPrivacy = true;
  f.fields.newCustomerPhone = {value:'555-12345',defaultValue:''};
  f.fields.newCustomerIndustry = {value:'Private industry',defaultValue:'',surveyIds:['branch-a']};
  f.fields.newCustomerBillingAddress = {value:'Billing address',defaultValue:''};
  f.fields.newCustomerPrivate = {checked:true,closest:() => ({querySelectorAll:() => [f.fields.newCustomerPhone]})};
  f.context.collectSecondaryCustomerContacts = () => [{name:'Second contact',phone:'444'}];
  f.context.MoshSurvey = {prepareCustomer() { throw new Error('Public marketing profile must not be generated'); }};
  await f.save();
  assert.deepEqual(f.errors,[]);
  assert.equal(f.requests.length,1);
  const submitted = f.requests[0].body;
  assert.equal(submitted.customerPrivate,true);
  assert.equal(submitted.phone,'555-12345');
  assert.equal(submitted.billingAddress,'Billing address');
  assert.deepEqual(submitted.industryBranches,['branch-a']);
  assert.deepEqual(submitted.secondaryContacts,[{name:'Second contact',phone:'444'}]);
  assert.equal(submitted.active,undefined);
  for (const snapshot of [f.context.state,f.context.baseline,f.context.wanted]) {
    assert.equal(snapshot.customers[0].phone,undefined);
    assert.equal(snapshot.customers[0].billingAddress,undefined);
  }
});
test('denied permission or invalid email never sends a request', async () => {
  const denied = fixture({permission:false});
  await denied.save();
  assert.equal(denied.requests.length, 0);
  const invalid = fixture();
  invalid.fields.newCustomerEmail.value = 'invalid';
  await invalid.save();
  assert.equal(invalid.requests.length, 0);
});
test('server permission denial preserves the draft without adding a local customer', async () => {
  const f = fixture({request:async () => {throw Object.assign(new Error('Forbidden'), {status:403});}});
  await f.save();
  assert.equal(f.context.state.customers.length, 0);
  assert.equal(f.context.baseline.customers.length, 0);
  assert.equal(f.fields.newCustomerName.value, 'Synthetic customer');
  assert.equal(f.button.disabled, false);
  assert.deepEqual(f.errors, ['Forbidden']);
  assert.deepEqual(f.destinations, []);
});
test('double click sends only one request and waits for confirmation', async () => {
  let release;
  const wait = new Promise(resolve => {release = resolve;});
  const f = fixture({request:async (url, options) => {await wait; return {...options.body, _version:1};}});
  const first = f.save();
  await f.save();
  assert.equal(f.button.disabled, true);
  assert.equal(f.context.state.customers.length, 0);
  release();
  await first;
  assert.equal(f.requests.length, 1);
  assert.equal(f.context.state.customers.length, 1);
});
test('lost response retries the identical customer and idempotency key', async () => {
  let calls = 0;
  const f = fixture({request:async (url, options) => {
    if (++calls === 1) throw Object.assign(new Error('Lost response'), {network:true});
    return {...options.body, _version:1};
  }});
  await f.save();
  await f.save();
  assert.deepEqual(f.requests[0], f.requests[1]);
  assert.equal(f.context.state.customers.length, 1);
});
test('editing a rejected draft creates a fresh request key', async () => {
  const f = fixture({request:async () => {throw Object.assign(new Error('Invalid'), {status:422});}});
  await f.save();
  f.fields.newCustomerName.value = 'Corrected synthetic customer';
  await f.save();
  assert.notEqual(f.requests[0].headers['Idempotency-Key'], f.requests[1].headers['Idempotency-Key']);
});
test('account changes before sending or before confirmation cannot cross account state', async () => {
  const before = fixture({flush:context => {context.api.user = {id:'employee-b'};}});
  await before.save();
  assert.equal(before.requests.length, 0);
  const after = fixture({request:async (url, options, context) => {
    context.api.user = {id:'employee-b'};
    return {...options.body, _version:1};
  }});
  await after.save();
  assert.equal(after.context.state.customers.length, 0);
  assert.deepEqual(after.destinations, []);
});
test('incomplete confirmation preserves the form and retry key', async () => {
  const f = fixture({request:async () => null});
  await f.save();
  await f.save();
  assert.equal(f.context.state.customers.length, 0);
  assert.deepEqual(f.destinations, []);
  assert.equal(f.requests[0].headers['Idempotency-Key'], f.requests[1].headers['Idempotency-Key']);
});
test('marketing creation still closes the modal and restores its dashboard', async () => {
  const f = fixture({marketing:true});
  await f.save();
  assert.deepEqual(f.destinations, ['close', 'restore', 'dashboard']);
});
test('leaving the form during a request does not redirect the new screen', async () => {
  const f = fixture({request:async (url, options) => {
    f.button.isConnected = false;
    return {...options.body, _version:1};
  }});
  await f.save();
  assert.equal(f.context.state.customers.length, 1);
  assert.deepEqual(f.destinations, []);
});
