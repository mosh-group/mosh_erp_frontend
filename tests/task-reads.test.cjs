const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const transport = fs.readFileSync(path.join(__dirname, '../js/api-client.js'), 'utf8');
const taskSpec = {tasks: {statePath:'salesTasks', mode:'array'}};
const task = (id, version = 1, parentTaskId = null) => ({
  id, _version:version, parentTaskId, title:id, status:'in_progress'
});

function fixture(tasks = []) {
  let section = 'dashboard';
  const globals = {
    URLSearchParams, AbortController, setTimeout, clearTimeout,
    state: {salesTasks: tasks, customers: [], services: []},
    document: Object.assign(new EventTarget(), {
      querySelector: () => ({id: section + 'App'})
    }),
    CustomEvent,
    addEventListener() {},
    lastSavedStateRaw: '',
    customersCatalog: [],
    servicesCatalog: []
  };
  globals.window = globals;
  vm.runInNewContext(transport, globals);
  const api = globals.MoshApi;
  api.resources = taskSpec;
  api.user = {id:'U1', taskScope:'all', roleId:'R'};
  api.initialize();
  return {api, globals, navigate: value => {section = value;}};
}

function bootstrap(api, tasks = [], included = true) {
  return {
    user: api.user,
    roles: api.auth.roles,
    users: [api.user],
    state: {salesTasks: tasks, customers: [], services: []},
    loadedResources: included ? ['tasks'] : [],
    resources: taskSpec,
    settingPaths: {},
    settings: {}
  };
}

function workspace() {
  const f = fixture([task('personal')]);
  const {api, globals} = f;
  const departments = ['admin','hr','sales','marketing'];
  const allowed = new Set(departments);
  globals.MoshSidebar09 = {departments};
  globals.MoshAuth37 = {canModule: (app, action) => action === 'view' && allowed.has(app)};
  const reads = [];
  api.request = async (url, options) => {
    reads.push({url, options});
    return bootstrap(api, [task(reads.length === 1 ? 'prepared' : 'live')]);
  };
  return {...f, departments, allowed, reads};
}

test('one prepared read keeps the personal dashboard isolated and covers first department visits', async () => {
  const {api, globals, departments, reads} = workspace();
  await api.prepareDepartments(departments);
  assert.equal(reads[0].url, '/bootstrap');
  assert.equal(reads[0].options.cache, 'no-store');
  assert.equal(reads[0].options.priority, 'low');
  assert.equal(globals.state.salesTasks[0].id, 'personal');
  assert.equal(api.hasTaskFamily('unread'), false);
  for (const app of departments) await api.ensureSection(app);
  assert.equal(reads.length, 1);
  assert.equal(globals.state.salesTasks[0].id, 'prepared');
  assert.equal(api.sectionPending('dashboard'), true);
  assert.equal(api.sectionPending('tasks'), true);
  await api.refresh({section:'sales'});
  assert.equal(reads[1].url, '/bootstrap?section=sales');
  assert.equal(globals.state.salesTasks[0].id, 'live');
  await api.save();
  assert.equal(reads.length, 2);
});

test('older snapshots request revalidation and unvisited departments expire', async () => {
  const {api, globals, departments, reads} = workspace();
  await api.prepareDepartments(departments);
  globals.Date = {now: () => Date.now() + 6000};
  assert.equal((await api.ensureSection('sales')).revalidate, true);
  assert.equal(api.sectionPending('hr'), false);
  globals.Date = {now: () => Date.now() + 31000};
  assert.equal(api.sectionPending('sales'), false);
  assert.equal(api.sectionPending('hr'), true);
  await api.ensureSection('hr');
  assert.equal(reads[1].url, '/bootstrap?section=hr');
});

test('restricted permissions only prepare the preferred permitted department', async () => {
  const {api, departments, allowed, reads} = workspace();
  allowed.delete('admin');
  await api.prepareDepartments(departments);
  await api.prepareDepartments(['admin']);
  await api.prepareDepartments(['tasks']);
  assert.equal(reads.length, 0);
  await api.prepareDepartments(['sales', 'hr']);
  await api.ensureSection('sales');
  assert.equal(api.sectionPending('hr'), true);
  assert.deepEqual(reads.map(r => r.url), ['/bootstrap?section=sales']);
});

test('rapid switching joins the same preparation and only the active navigation applies it', async () => {
  const {api, globals, departments} = workspace();
  let release, requests = 0;
  api.request = () => new Promise(resolve => { requests++; release = resolve; });
  const preparing = api.prepareDepartments(departments);
  const old = api.ensureSection('sales');
  await new Promise(setImmediate);
  api.cancelSectionLoad('hr');
  const latest = api.ensureSection('hr');
  release(bootstrap(api, [task('current')]));
  await assert.rejects(old, {name:'AbortError'});
  await Promise.all([preparing, latest]);
  assert.equal(requests, 1);
  assert.equal(globals.state.salesTasks[0].id, 'current');
});

test('an unfinished bulk download cannot hold up normal navigation', async () => {
  const {api, globals, departments} = workspace();
  let cancelled = false;
  api.request = (url, {signal}) => url === '/bootstrap'
    ? new Promise((_, reject) => signal.addEventListener('abort', () => {cancelled = true; reject(signal.reason);}))
    : Promise.resolve(bootstrap(api, [task('scoped')]));
  await Promise.all([api.prepareDepartments(departments), api.ensureSection('hr')]);
  assert.equal(cancelled, true);
  assert.equal(globals.state.salesTasks[0].id, 'scoped');
});

test('failed or incomplete preparation falls back to the normal department read', async () => {
  for (const result of [null, {loadedResources:[]}, {roles:null}, {resources:null}]) {
    const {api, globals, departments} = workspace();
    api.request = async url => {
      if (url === '/bootstrap?section=hr') return bootstrap(api, [task('fresh')]);
      if (!result) throw new Error('offline');
      return {...bootstrap(api, [task('invalid')]), ...result};
    };
    await api.prepareDepartments(departments);
    await api.ensureSection('hr');
    assert.equal(globals.state.salesTasks[0].id, 'fresh');
    assert.equal(api.sectionPending('sales'), true);
  }
});

test('discard preparation on identity, permission, save, logout, manual refresh or expiry', async () => {
  for (const reason of ['owner','permissions','saved','logout-complete','refresh','expired']) {
    const {api, globals, departments, reads} = workspace();
    await api.prepareDepartments(departments);
    if (reason === 'owner') api.user = {...api.user, id:'other'};
    else if (reason === 'permissions') api.user.moduleOverrides = {sales:{view:false}};
    else if (reason === 'expired') globals.Date = {now: () => Date.now() + 60000};
    else if (reason === 'refresh') await api.refresh({section:'hr'});
    else globals.document.dispatchEvent(new CustomEvent('mosh:' + reason));
    await api.ensureSection('hr');
    assert.equal(reads[1]?.url, '/bootstrap?section=hr', reason);
    assert.equal(globals.state.salesTasks[0].id, 'live', reason);
    assert.equal(api.sectionPending('sales'), true, reason);
  }
});

test('a session ending during preparation cannot restore the departed account', async () => {
  const {api, globals, departments} = workspace();
  let release;
  api.request = () => new Promise(resolve => {release = resolve;});
  const pending = api.prepareDepartments(departments);
  globals.document.dispatchEvent(new CustomEvent('mosh:session-expired'));
  release(bootstrap(api, [task('obsolete')]));
  await pending;
  await assert.rejects(api.ensureSection('hr'), {reason:'account_changed'});
  assert.equal(globals.state.salesTasks[0].id, 'personal');
});

test('do not replace local drafts or mark other departments ready after an incomplete merge', async () => {
  const {api, globals, departments} = workspace();
  await api.prepareDepartments(departments);
  globals.state.salesTasks[0].title = 'My draft';
  await api.ensureSection('admin');
  assert.equal(globals.state.salesTasks[0].title, 'My draft');
  assert.equal(api.sectionPending('hr'), true);
});

test('dashboard, all tasks, and employee-only tasks request the expected bootstrap modes', async () => {
  const {api} = fixture();
  const requested = [];
  api.request = async url => {
    requested.push(url);
    return bootstrap(api);
  };
  await api.bootstrap();
  await api.bootstrap({section:'tasks'});
  api.user.taskScope = 'inherit';
  api.auth.roles = [{id:'R', scope:'department_limited'}];
  await api.bootstrap({section:'tasks'});
  await api.bootstrap({section:'marketing'});
  assert.deepEqual(requested, [
    '/bootstrap?section=dashboard&tasks=mine',
    '/bootstrap?section=tasks&tasks=omit',
    '/bootstrap?section=tasks&tasks=mine',
    '/bootstrap?section=marketing'
  ]);
});

test('Marketing employees request only their own tasks even with legacy non-personal scope', async () => {
  const {api, reads} = workspace();
  api.user.marketingTasksOnly = true;
  await api.prepareDepartments(['marketing']);
  assert.equal(reads.length, 0);
  await api.ensureSection('marketing');
  assert.deepEqual(reads.map(read => read.url), ['/bootstrap?section=marketing&tasks=mine']);
  assert.equal(api.sectionPending('marketing'), false);
  assert.equal(api.sectionPending('sales'), true);
});

test('HR Marketing staff use the personal feed while managers and delegates keep the department feed', async () => {
  for (const [scope, coverage, personal] of [
    ['inherit',null,true],
    ['mine',{workEffective:{'التسويق':'M'}},true],
    ['mine',{workEffective:{'التسويق':'E1'}},false],
    ['mine',{workActing:{'التسويق':'E1'}},false],
    ['department',null,false]
  ]) {
    const {api, reads} = workspace();
    Object.assign(api.user,{employeeId:'E1',taskScope:scope,marketingTasksOnly:false,marketingEmployeePermissions:{view:true}});
    api.auth.roles = [{id:'R',scope:'department_limited'}];
    api.departmentManagerCoverage = coverage;
    api.request = async url => {
      reads.push(url);
      return {...bootstrap(api,[task('mine')]),departmentManagerCoverage:coverage};
    };
    await api.prepareDepartments(['marketing']);
    if (personal) assert.deepEqual(reads,[]);
    await api.ensureSection('marketing');
    assert.deepEqual(reads,['/bootstrap?section=marketing'+(personal?'&tasks=mine':'')]);
    assert.equal(api.sectionPending('marketing'),false);
  }
});

test('a change to assigned-only Marketing invalidates the department snapshot and rereads the personal feed', async () => {
  const {api, globals, reads} = workspace();
  await api.prepareDepartments(['marketing']);
  const restricted = {...api.user,marketingTasksOnly:true};
  api.user = restricted;
  await api.ensureSection('marketing');
  assert.deepEqual(reads.map(read => read.url), ['/bootstrap?section=marketing','/bootstrap?section=marketing&tasks=mine']);
  assert.equal(globals.state.salesTasks[0].id, 'live');
  const requests = [];
  api.request = async url => {
    requests.push(url);
    return {...bootstrap(api, [task(url.includes('tasks=mine') ? 'stale' : 'department')]),user:{...restricted,marketingTasksOnly:false}};
  };
  await api.refresh({section:'marketing'});
  assert.deepEqual(requests, ['/bootstrap?section=marketing&tasks=mine','/bootstrap?section=marketing']);
  assert.equal(globals.state.salesTasks[0].id, 'department');
});

test('leaving a department cancels only its navigation read and ignores late data', async () => {
  const {api, globals} = fixture([task('initial')]);
  const replies = [];
  api.request = (url, {signal}) => new Promise(resolve => replies.push({url, signal, resolve}));
  const first = api.ensureSection('sales');
  await new Promise(setImmediate);
  api.cancelSectionLoad('sales');
  assert.equal(api.ensureSection('sales'), first);
  assert.equal(replies[0].signal.aborted, false);
  api.cancelSectionLoad('marketing');
  assert.equal(replies[0].signal.aborted, true);
  const second = api.ensureSection('marketing');
  // Simulate a response that has already arrived when the network read is cancelled.
  replies[0].resolve(bootstrap(api, [task('obsolete')]));
  await assert.rejects(first, {name:'AbortError'});
  await new Promise(setImmediate);
  assert.equal(globals.state.salesTasks[0].id, 'initial');
  assert.equal(api.sectionPending('sales'), true);
  assert.equal(replies[1].url, '/bootstrap?section=marketing');
  replies[1].resolve(bootstrap(api, [task('latest')]));
  await second;
  assert.equal(globals.state.salesTasks[0].id, 'latest');
});

test('a joined manual refresh survives navigation and obsolete queued reads never start', async () => {
  const {api} = fixture();
  const requested = [];
  let release;
  api.request = (url, {signal}) => {
    requested.push({url, signal});
    return new Promise(resolve => { release = () => resolve(bootstrap(api)); });
  };
  const read = api.ensureSection('hr');
  await new Promise(setImmediate);
  assert.equal(api.refresh({section:'hr'}), read);
  api.cancelSectionLoad('sales');
  const queued = api.ensureSection('sales');
  api.cancelSectionLoad('design');
  assert.equal(requested[0].signal.aborted, false);
  release();
  await read;
  await assert.rejects(queued, {name:'AbortError'});
  assert.equal(requested.length, 1);
  assert.equal(api.sectionPending('hr'), false);
});

test('switching sections waits for a pending save without interrupting or repeating its write', async () => {
  const {api} = fixture();
  let release;
  const saving = new Promise(resolve => { release = resolve; });
  let saved = false;
  api.flush = async () => { await saving; saved = true; };
  const paths = [];
  api.request = async path => {
    assert.equal(saved, true);
    paths.push(path);
    return bootstrap(api);
  };
  const first = api.ensureSection('sales');
  await new Promise(setImmediate);
  api.cancelSectionLoad('design');
  const second = api.ensureSection('design');
  await new Promise(setImmediate);
  assert.deepEqual(paths, []);
  release();
  await assert.rejects(first, {name:'AbortError'});
  await second;
  assert.deepEqual(paths, ['/bootstrap?section=design']);
});

test('workdesk resolves one profile per list and switches employees on the next read', () => {
  const source = fs.readFileSync(path.join(__dirname, '../js/56-mosh-workdesk.js'), 'utf8');
  const start = source.indexOf('const user=');
  const end = source.indexOf('function find(id)', start);
  assert.ok(start >= 0 && end > start);
  let employee = {id:'E1', name:'First', employeeNo:'101'};
  let lookups = 0;
  const context = {
    window: {
      MoshAuth37: {current: () => employee && {employeeId:employee.id}},
      MoshEmployeeTasks41: {profile: () => { lookups++; return employee; }}
    },
    state: {salesTasks: [
      {id:1, assigneeId:'E1'}, {id:2, assignee:'First'}, {id:3, assignedToId:'101'},
      {id:4, assigneeId:'E2', assignee:'First'}, {id:5, assigneeId:'E1', closed:true}
    ]},
    arr: rows => rows, txt: value => String(value ?? '').trim(),
    R: {category: task => task.closed ? 'closed' : 'active'}
  };
  vm.runInNewContext(source.slice(start, end), context);
  const ids = () => Array.from(context.rows(), row => row.id);
  assert.deepEqual(ids(), [1,2,3]);
  assert.equal(lookups, 1);
  employee = {id:'E2', name:'Second'};
  assert.deepEqual(ids(), [4]);
  assert.equal(lookups, 2);
  employee = null;
  assert.deepEqual(ids(), []);
});

test('switching scopes updates task baselines and marks legacy sections for reloading', async () => {
  const {api, globals} = fixture([task('older')]);
  const shared = task('shared');
  const mine = task('mine');
  api.request = async url => {
    if (url === '/bootstrap?section=marketing') return bootstrap(api, [mine, shared]);
    if (url === '/bootstrap?section=dashboard&tasks=mine') return bootstrap(api, [mine]);
    assert.fail('Unexpected request: ' + url);
  };
  await api.refresh({section:'marketing'});
  assert.equal(api.sectionPending('marketing'), false);
  await api.refresh({section:'dashboard'});
  assert.equal(api.sectionPending('marketing'), true);
  assert.deepEqual(Array.from(globals.state.salesTasks, row => row.id), ['mine']);
  await api.save();
});

test('a bounded general tasks bootstrap drops the old full task cache without producing deletes', async () => {
  const {api, globals} = fixture();
  const mine = task('mine');
  globals.MoshEmployeeTasks41 = {isMine: row => row.id === mine.id};
  api.request = async url => {
    if (url === '/bootstrap?section=marketing') return bootstrap(api, [mine, task('other')]);
    if (url === '/bootstrap?section=tasks&tasks=omit') return bootstrap(api, [], false);
    assert.fail('Unexpected request: ' + url);
  };
  await api.refresh({section:'marketing'});
  await api.refresh({section:'tasks'});
  assert.deepEqual(Array.from(globals.state.salesTasks, row => row.id), ['mine']);
  assert.equal(api.sectionPending('marketing'), true);
  await api.save();
});

test('task number allocation uses one server request and validates the complete reserved range', async () => {
  const {api} = fixture();
  api.request = async (url, options) => {
    assert.equal(url, '/task-views/reserve');
    assert.equal(options.method, 'POST');
    assert.equal(options.body.count, 3);
    return {first:91, last:93};
  };
  assert.equal(await api.reserveTaskIds(3), 91);
  api.request = async () => ({first:94, last:95});
  await assert.rejects(api.reserveTaskIds(3), /تعذّر تخصيص/);
});

test('the general task page requires current authorization before and after loading', async () => {
  const {api} = fixture();
  api.user.canTrackCompanyTasks = true;
  let requests = 0;
  api.request = async () => {
    requests++;
    api.user.canOpenTasksSection = false;
    return {data:[task('private')]};
  };
  await assert.rejects(api.taskPage({company:true}), /لا تملك صلاحية/);
  api.user.canOpenTasksSection = true;
  await assert.rejects(api.taskPage({company:false}), /لا تملك صلاحية/);
  assert.equal(requests, 0);
  await assert.rejects(api.taskPage({company:true}), /تغيّرت/);
  assert.equal(requests, 1);
});

test('a page request forwards search and page size without storing its rows as editable tasks', async () => {
  const {api, globals} = fixture();
  api.user.canOpenTasksSection = true;
  api.request = async (url, options) => {
    const query = new URL(url, 'http://localhost').searchParams;
    assert.equal(query.get('view'), 'main');
    assert.equal(query.get('page'), '2');
    assert.equal(query.get('perPage'), '10');
    assert.equal(query.get('q'), 'إعلان جديد');
    assert.equal(options.envelope, true);
    return {data: [task('new')], meta: {lastPage: 2}};
  };
  const page = await api.taskPage({page:2, perPage:10, q:'إعلان جديد'});
  assert.equal(page.data[0].id, 'new');
  assert.equal(globals.state.salesTasks.length, 0);
});

test('ordinary and company task pages send an exact customer separately from free text and reset cleanly', async () => {
  const {api} = fixture();
  api.user.canOpenTasksSection = true;
  const customer = 'رضا & شركاه + فرع ٢';
  api.request = async url => new URL(url, 'http://localhost');
  for (const company of [false, true]) {
    api.user.canTrackCompanyTasks = company;
    const params = {company, page:1, perPage:10};
    const first = await api.taskPage({...params, customer, includeCustomers:true});
    assert.equal(first.pathname, company ? '/task-views/company' : '/tasks');
    assert.equal(first.searchParams.get('customer'), customer);
    assert.equal(first.searchParams.get('includeCustomers'), '1');
    const next = await api.taskPage({...params, page:2, customer, q:'تصميم'});
    assert.equal(next.searchParams.get('customer'), customer);
    assert.equal(next.searchParams.get('q'), 'تصميم');
    assert.equal(next.searchParams.has('includeCustomers'), false);
    assert.equal((await api.taskPage({...params, customer:''})).searchParams.has('customer'), false);
  }
});

test('customer options deduplicate names, preserve an empty selection and render names as text', () => {
  const source = fs.readFileSync(path.join(__dirname, '../js/02-mosh-core-runtime-14.js'), 'utf8');
  const scope = {esc: s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')};
  vm.runInNewContext(source.slice(source.indexOf('function productiveTaskCustomer('), source.indexOf('function taskCustomerTools(')), scope);
  const name = 'مطاعم <الياسمين>';
  const options = scope.productiveCustomerOptions([{customer:name},{customer:' '+name+' '},{customer:''},{}],name);
  assert.equal(options.match(/<option /g).length,2);
  assert.match(options,/ selected>مطاعم &lt;الياسمين&gt;/);
  assert.match(scope.productiveCustomerOptions([],name),/ selected>/);
  const heading = scope.taskCustomerHeading(name);
  assert.match(heading,/role="heading"/);
  assert.match(heading,/data-mosh-record>مطاعم &lt;الياسمين&gt;/);
  assert.equal(scope.taskCustomerHeading(''),'');
});

test('dashboard customer filters keep similar names and legacy tasks separate across every status', () => {
  const source = fs.readFileSync(path.join(__dirname, '../js/54-mosh-task-inbox.js'), 'utf8');
  const scope = {text: v => String(v ?? '').trim()};
  vm.runInNewContext(source.slice(source.indexOf('function byCustomer('), source.indexOf('function renderArrival(')), scope);
  const customer = 'الياسمين';
  const rows = [{customer}, {customer:customer+' الشامي'}, {}];
  const groups = {new:rows,active:rows,review:rows};
  const filtered = scope.byCustomer(groups,customer);
  for (const key of Object.keys(groups)) assert.deepEqual(filtered[key],[rows[0]]);
  assert.equal(scope.byCustomer(groups,''),groups);
  assert.equal(groups.new.length,3);
});

test('opening a task hydrates its family into editable baseline without creating records on save', async () => {
  const {api, globals} = fixture();
  const root = task('TASK/1');
  const child = task('child', 2, root.id);
  assert.equal(api.hasTaskFamily(root.id), false);
  api.request = async url => {
    assert.equal(url, '/task-views/family/TASK%2F1');
    return [root, child];
  };
  assert.equal(await api.hydrateTaskFamily(root.id), true);
  assert.equal(api.hasTaskFamily(root.id), true);
  assert.deepEqual(Array.from(globals.state.salesTasks, row => row.id), [root.id, child.id]);
  await api.save();
});

test('a delayed task family never overwrites a local draft', async () => {
  const {api, globals} = fixture([task('root')]);
  let reply;
  api.request = () => new Promise(resolve => {reply = resolve;});
  const loading = api.hydrateTaskFamily('root');
  globals.state.salesTasks[0].title = 'Unsaved draft';
  reply([{...task('root', 2), title:'Other editor'}]);
  assert.equal(await loading, false);
  assert.equal(globals.state.salesTasks[0].title, 'Unsaved draft');
});

test('dashboard polling does not replace task state after navigating to another section', async () => {
  const {api, globals, navigate} = fixture([task('original')]);
  let reply;
  api.request = url => {
    assert.equal(url, '/task-views/mine');
    return new Promise(resolve => {reply = resolve;});
  };
  const loading = api.refreshDashboardTasks();
  navigate('marketing');
  reply([task('updated')]);
  assert.equal(await loading, false);
  assert.equal(globals.state.salesTasks[0].id, 'original');
});

test('concurrent dashboard signals join one read and identical responses do not redraw tasks', async () => {
  const {api, globals} = fixture([task('A')]);
  let requests = 0, renders = 0;
  globals.document.addEventListener('mosh:tasks-refreshed', () => renders++);
  api.request = async (url, options) => {
    assert.equal(url, '/task-views/mine');
    assert.equal(options.cache, 'no-store');
    requests++;
    return [task('A'), task('B')];
  };
  const first = api.refreshDashboardTasks();
  assert.equal(api.refreshDashboardTasks(), first);
  assert.equal(await first, true);
  assert.equal(await api.refreshDashboardTasks(), true);
  assert.equal(requests, 2);
  assert.equal(renders, 1);
  assert.deepEqual(Array.from(globals.state.salesTasks, row => row.id), ['A', 'B']);
});

test('an assignment read cannot replace a task draft or survive a fresh session for the same account', async () => {
  for (const reason of ['edited','signed back in']) {
    const {api, globals} = fixture([task('original')]);
    let reply;
    api.request = () => new Promise(resolve => {reply = resolve;});
    const loading = api.refreshDashboardTasks();
    if (reason === 'edited') globals.state.salesTasks[0].title = 'My draft';
    else {
      globals.document.dispatchEvent(new CustomEvent('mosh:logout-complete'));
      globals.document.dispatchEvent(new CustomEvent('mosh:login-complete'));
    }
    reply([task('stale')]);
    assert.equal(await loading, false, reason);
    assert.equal(globals.state.salesTasks[0].title, reason === 'edited' ? 'My draft' : 'original');
  }
});

test('multi-department distribution reserves all children once and preserves their hierarchy', async () => {
  const source = fs.readFileSync(path.join(__dirname, '../js/37-mosh-v32-systematic-shared-distribution-js.js'), 'utf8');
  const distribute = source.slice(source.indexOf('async function createDistributed('), source.indexOf('window.MoshSharedDistribution32='));
  const departments = {marketing:['E1','E2'], social:['E3','E4']};
  const ids = [];
  let operations;
  const globals = {
    crypto: require('node:crypto').webcrypto,
    staffFor: department => departments[department].map(id => ({id, name:id})),
    makeRoot: root => {root.sharedDistributionRoot = true;},
    taskIdentity: id => ({id, taskNo:'TASK/' + id}),
    refreshMarketingTaskList() {},
    MoshApi: {
      user: {id:'owner'},
      reserveTaskIds: async count => {ids.push(count);return 20;},
      request: async (url, options) => {
        assert.equal(url, '/transactions');
        operations = options.body.operations;
        return {transactionId:'test-distribution', changes:operations.map(op => ({...op}))};
      },
      acceptCreatedTask() {}
    }
  };
  globals.window = globals;
  const core = fs.readFileSync(path.join(__dirname, '../js/02-mosh-core-runtime-14.js'), 'utf8');
  const permissions = core.slice(core.indexOf('function canChooseTaskAssignees('), core.indexOf('function allowedTaskCreationDepartments('));
  const validate = source.slice(source.indexOf('function assertTaskCreationDepartments('), source.indexOf('function displayDepartment('));
  vm.runInNewContext(permissions + validate + distribute, globals);
  const campaign = {id:19, department:'marketing', title:'Campaign'};
  await assert.rejects(globals.createDistributed(campaign,'departments',Object.keys(departments),'owner',null,departments), /العميل/);
  assert.deepEqual(ids, []);
  const root = await globals.createDistributed(
    {...campaign, customer:'Acme', customerId:'C', pricing:{amount:'15.00',currency:'USD'}},
    'departments',
    Object.keys(departments),
    'owner',
    null,
    departments
  );
  assert.deepEqual(ids, [6]);
  assert.equal(root.id, 19);
  assert.equal(operations[0].data.pricing.amount, '15.00');
  assert.ok(operations.slice(1).every(op => !('pricing' in op.data)));
  assert.ok(operations.every(op => op.data.customer === 'Acme' && op.data.customerId === 'C'));
  assert.deepEqual(Array.from(operations, op => op.id), [19,20,21,22,23,24,25]);
  assert.deepEqual(Array.from(operations, op => op.data.parentTaskId), [undefined,19,20,20,19,23,23]);
  assert.deepEqual(Array.from(operations.slice(2,4), op => op.data.assigneeId), ['E1','E2']);
  assert.deepEqual(Array.from(operations.slice(5), op => op.data.assigneeId), ['E3','E4']);

  const linked = {id:29, department:'marketing', title:'Reel', customerId:'C',
    customerPackageId:'P1', packageItemType:'reel'};
  await globals.createDistributed(linked, 'departments', Object.keys(departments), 'owner', null, departments);
  assert.equal(operations[0].data.customerPackageId, 'P1');
  assert.equal(operations[0].data.packageItemType, 'reel');
  for (const {data} of operations.slice(1)) {
    assert.equal(data.customerId, 'C');
    assert.equal(Object.hasOwn(data, 'customerPackageId'), false);
    assert.equal(Object.hasOwn(data, 'packageItemType'), false);
  }
  globals.MoshApi.reserveTaskIds = async () => { globals.MoshApi.user.id = 'other'; return 40; };
  globals.MoshApi.request = () => assert.fail('Changed accounts must not post a distribution');
  await assert.rejects(globals.createDistributed(linked, 'team', departments.marketing, 'owner'), /حساب الدخول/);
});

test('polling updates approval summaries without adding a second editable task', async () => {
  const {api,globals}=fixture([task('A')]);
  globals.MoshTaskFollowUp={};
  let summaries=[{id:'B',followUpWaiting:true,assigneeId:'worker',followUp:{stage:'review'}}];
  api.request=async (url,options)=>{
    assert.equal(url,'/task-views/mine?withWaiting=1');
    assert.equal(options.cache,'no-store');
    return {tasks:[task('A')],followUpWaiting:summaries};
  };
  assert.ok(await api.refreshDashboardTasks());
  assert.equal(globals.state.salesTasks.length,1);
  assert.equal(globals.state.followUpWaiting[0].id,'B');
  summaries=[];
  assert.ok(await api.refreshDashboardTasks());
  assert.equal(globals.state.followUpWaiting.length,0);
  assert.equal(globals.state.salesTasks[0].id,'A');
});

test('a fresh task projection drops revoked follow-up actions and stale handoff metadata', () => {
  const {api,globals}=fixture([{...task('A'),followUp:{stage:'returned'},
    followUpActions:['reroute'],followUpDestinations:['design'],followUpEmployees:[{id:'D',name:'D',department:'design'}]}]);
  globals.state.salesTasks[0].followUpEmployees.push({id:'extra',name:'X',department:'design'});
  api.acceptServerChanges([{resource:'tasks',id:'A',data:task('A',2)}],'U1');
  for(const field of ['followUp','followUpActions','followUpDestinations','followUpEmployees']){
    assert.equal(Object.hasOwn(globals.state.salesTasks[0],field),false);
  }
});

test('a reopened task drops pricing locks, invoice links and old transfer or publication grants', () => {
  const fields = {pricingStatus:'pending',approvedInvoiceId:'INV:8',adminTransferDestinations:['التسويق'],canApproveForPublishing:true};
  const {api, globals} = fixture([{...task('A'), ...fields}]);
  // No grant can survive an authoritative response by appearing as a new local edit.
  globals.state.salesTasks[0].adminTransferDestinations.push('التصميم');
  api.acceptServerChanges([{resource:'tasks',id:'A',data:task('A',2)}], 'U1');
  for(const field of Object.keys(fields)) assert.equal(Object.hasOwn(globals.state.salesTasks[0], field), false);
});
