// UUID fallback for authenticated HTTP intranets; random IDs are not access credentials.
if(globalThis.crypto && typeof globalThis.crypto.randomUUID!=='function' && typeof globalThis.crypto.getRandomValues==='function'){
 globalThis.crypto.randomUUID=function(){const b=new Uint8Array(16);globalThis.crypto.getRandomValues(b);b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;const h=Array.from(b,x=>x.toString(16).padStart(2,'0'));return h.slice(0,4).join('')+'-'+h.slice(4,6).join('')+'-'+h.slice(6,8).join('')+'-'+h.slice(8,10).join('')+'-'+h.slice(10).join('');};
}
/* Laravel transport for the existing Vanilla interface. No business records are kept in browser storage. */
(function () {
  'use strict';
  const copy = value => JSON.parse(JSON.stringify(value));
  const get = (object, path) => path.split('.').reduce((value, key) => value?.[key], object);
  const set = (object, path, value) => {
    const keys = path.split('.'); let target = object;
    for (const key of keys.slice(0, -1)) target = target[key] ??= {};
    target[keys.at(-1)] = value;
  };
  const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  let csrf = '', baseline = null, wanted = null, scheduled = false, pending = null, ready = false;
  let taskPending = null, workdeskUncertain = null, requestWrites = 0;
  let retainedDraftOwner = '';
  const pendingFileRemovals = new Set();
  const api = window.MoshApi = {initialState: {}, auth: {version: 2, users: [], roles: [], security: {minLength: 8}, audit: []}, resources: {}, settingPaths: {}, settings: {}, transactions: [], status: null, retryUntil: 0};
  const publicAuthPath = path => ['/auth/status', '/auth/login', '/auth/setup'].includes(path.split('?')[0]);
  const accountId = () => String(api.user?.id ?? api.status?.accountId ?? '');
  // The server projects this for the signed-in employee's own department.
  // Missing support on an older server must never expose a start action.
  api.directWorkEnabled = false;
  api.setDirectWorkEnabled = value => {
    const enabled = value === true;
    if (api.directWorkEnabled === enabled) return;
    api.directWorkEnabled = enabled;
    discardPreparedDepartments();
    document.dispatchEvent(new CustomEvent('mosh:direct-work-setting', {detail:{directWorkEnabled:enabled}}));
  };
  let preparedDepartments = null;
  function discardPreparedDepartments() {
    const entry = preparedDepartments;
    if (!entry) return;
    preparedDepartments = null;
    clearTimeout(entry.timer);
    entry.controller.abort();
  }
  for (const event of ['mosh:session-expired', 'mosh:logout-complete', 'mosh:saved']) {
    document.addEventListener?.(event, discardPreparedDepartments);
  }
  let sessionBlocked = false;
  document.addEventListener?.('mosh:session-expired', () => { sessionBlocked = true; });
  // Compare with the scope that populated this workspace. Profile edits can
  // replace api.user independently of the records and editors already open.
  let salesCustomerRevision, staleSalesCustomers = null;
  api.checkSalesCustomerRevision = function (revision) {
    if (!ready || !api.user?.id || sessionBlocked || revision === undefined ||
        salesCustomerRevision === undefined || revision === salesCustomerRevision) return;
    if (!staleSalesCustomers) {
      staleSalesCustomers = Object.assign(new Error('تغيّر العملاء الموكّلون إليك.'), {reason:'sales_customers_changed'});
      discardPreparedDepartments();
      document.dispatchEvent(new CustomEvent('mosh:sales-customers-changed'));
    }
    throw staleSalesCustomers;
  };
  function accountChanged(blockSession = true) {
    if (blockSession && !sessionBlocked) {
      sessionBlocked = true;
      document.dispatchEvent(new CustomEvent('mosh:session-expired', {detail: {reason:'account_changed'}}));
    }
    return Object.assign(new Error('تغيّر الحساب المسجّل دخوله في هذا المتصفح.'), {status:409, reason:'account_changed'});
  }
  function assertRequestAccount(expected) {
    if (expected && expected !== accountId()) throw accountChanged(false);
    if (sessionBlocked) throw accountChanged();
    if (staleSalesCustomers) throw staleSalesCustomers;
  }
  const retryDeadline = response => {
    const value = response.headers.get('Retry-After');
    if (!value) return 0;
    const seconds = Number(value);
    if (Number.isFinite(seconds)) return Date.now() + Math.max(0, seconds) * 1000;
    const date = Date.parse(value);
    return Number.isFinite(date) ? Math.max(Date.now(), date) : 0;
  };
  api.request = async function (path, options = {}, retryLogin = true) {
    const headers = new Headers(options.headers || {});
    const translateError = text => (window.MoshLanguage?.englishError?.(text) ?? window.MoshLanguage?.english(text)) ?? text;
    headers.set('Accept', 'application/json');
    const method = options.method || 'GET';
    const accountBound = !publicAuthPath(path) && path.split('?')[0] !== '/auth/session';
    const expectedAccount = accountBound ? accountId() : '';
    if (accountBound) assertRequestAccount(expectedAccount);
    if (expectedAccount) headers.set('X-Mosh-Account', encodeURIComponent(expectedAccount));
    if (method !== 'GET' && method !== 'HEAD') headers.set('X-CSRF-TOKEN', csrf);
    let body = options.body;
    if (typeof Blob !== 'undefined' && body instanceof Blob) {
      headers.set('Content-Type', 'application/octet-stream');
    } else if (body !== undefined && !(body instanceof FormData)) {
      headers.set('Content-Type', 'application/json');
      body = JSON.stringify(body);
    }
    // Bound both receiving headers and reading the response body, including existing callers' abort signals.
    const controller=new AbortController(),external=options.signal;
    const timeout=Number(options.timeoutMs)>0?Number(options.timeoutMs):(body instanceof FormData||path==='/bootstrap'?60000:30000);
    const abort=()=>controller.abort();
    if(external?.aborted)abort();else external?.addEventListener('abort',abort,{once:true});
    const deadline=setTimeout(abort,timeout),write=method!=='GET'&&method!=='HEAD';
    // Receipts and private inbox markers never change the prepared task records.
    const passive = path === '/auth/activity' || path === '/r34/chat/receipts' || path === '/r34/chat/deliveries'
      || path === '/task-views/client-waiting' || path === '/task-views/received-order';
    const affectsTasks = write && !passive;
    if(affectsTasks){
      discardPreparedDepartments();
      requestWrites++;
    }
    const requestOptions={...options};delete requestOptions.timeoutMs;delete requestOptions.showLoading;
    const finishLoading = options.showLoading && !controller.signal.aborted ? window.MoshPages?.beginLoading?.() : null;
    const releaseControl = passive ? null : window.MoshActionGuard?.begin();
    try {
    let response;
    try { response = await fetch(window.API_BASE_URL.replace(/\/$/, '') + path, {...requestOptions, signal:controller.signal, method, headers, body, credentials: 'include'}); }
    catch (cause) { if(cause?.name==='AbortError')throw Object.assign(new Error(translateError(write?'انتهت مهلة انتظار رد الخادم. تعذر تأكيد الحفظ؛ تحقق من العملية قبل المحاولة مجدداً.':'انتهت مهلة الاتصال؛ أعد المحاولة.')),{name:'AbortError',network:true,aborted:true}); throw Object.assign(new Error(translateError('تعذر الاتصال بالخادم. تحقق من الاتصال ثم أعد المحاولة.')), {network: true}); }
    const serverDate=Date.parse(response.headers.get('Date')||'');
    if(Number.isFinite(serverDate)) { api.serverOffset=serverDate-Date.now(); api.serverClockConfirmed=true; }
    if (options.binary && response.ok) {
      const blob = await response.blob();
      if (accountBound) assertRequestAccount(expectedAccount);
      return blob;
    }
    let result; try { result = await response.json(); } catch (cause) {
      if(cause?.name==='AbortError')throw Object.assign(new Error(translateError(write?'انتهت مهلة انتظار رد الخادم. تعذر تأكيد الحفظ؛ تحقق من العملية قبل المحاولة مجدداً.':'انتهت مهلة الاتصال؛ أعد المحاولة.')),{name:'AbortError',network:true,aborted:true});
      if(response.ok)throw Object.assign(new Error(translateError('لم يكتمل استلام رد الخادم. أعد المحاولة.')),{network:true});
      result = {};
    }
    if (accountBound) assertRequestAccount(expectedAccount);
    if (!response.ok || result.success === false) {
      if (response.status === 409 && result.reason === 'account_changed') throw accountChanged();
      const details = Object.values(result.errors || {}).flat().join('\n');
      const retryAt = response.status === 429 ? retryDeadline(response) : 0;
      if (retryAt) api.retryUntil = Math.max(api.retryUntil, retryAt);
      const message = response.status === 429 && result.message === 'Too Many Attempts.'
        ? 'تجاوزت حدّ الطلبات المسموح به.'
        : result.message || 'تعذر إتمام الطلب.';
      const error = Object.assign(new Error(details ? details.split('\n').map(translateError).join('\n') : translateError(message)), {status: response.status, errors: result.errors, retryAt, retryAfter: retryAt ? Math.max(0, Math.ceil((retryAt - Date.now()) / 1000)) : 0});
      if(error.errors&&method!=='GET'&&method!=='HEAD')document.dispatchEvent(new CustomEvent('mosh:validation-error',{detail:error}));
      if (response.status === 429 && error.retryAfter) error.message += window.MoshLanguage?.locale() === 'en-GB' ? '\nRetry in ' + error.retryAfter + ' seconds.' : '\nأعد المحاولة بعد ' + error.retryAfter + ' ثانية.';
      if (response.status === 401 && !publicAuthPath(path)) {
        const reason = result.reason === 'frozen' ? 'frozen' : 'expired';
        document.dispatchEvent(new CustomEvent('mosh:session-expired', {detail: {reason}}));
      }
      if (response.status === 419 && path === '/auth/login' && method === 'POST' && retryLogin) {
        const status = await api.request('/auth/status', {cache:'no-store', signal:controller.signal});
        if (status?.csrfToken) return await api.request(path, {...options, signal:controller.signal}, false);
      }
      if (response.status === 419) {
        error.message = translateError('انتهت صلاحية الجلسة. حدّث الصفحة وسجّل الدخول من جديد.');
        document.dispatchEvent(new CustomEvent('mosh:session-expired'));
      }
      throw error;
    }
    if (path === '/auth/login' && result.data?.user?.id) {
      sessionBlocked = false;
      api.status = {...api.status, authenticated:true, accountId:result.data.user.id};
    }
    if (result.data?.csrfToken) csrf = result.data.csrfToken;
    return options.envelope ? result : result.data;
    } finally {
      clearTimeout(deadline);
      external?.removeEventListener('abort',abort);
      if(affectsTasks)requestWrites--;
      releaseControl?.();
      finishLoading?.();
    }
  };
  api.serverNow = () => Date.now() + (Number(api.serverOffset)||0);
  api.showError = error => {
    if (error === staleSalesCustomers) return;
    console.error('MOSH API:', error);
    const source = error?.message || String(error);
    const message = (window.MoshLanguage?.englishError?.(source) ?? window.MoshLanguage?.english(source)) ?? source;
    if (typeof window.toast === 'function') window.toast(message, true); else window.alert(message);
  };
  // Visited sections stay available for background refresh. Unvisited ones
  // covered by the startup read can only use it for a short time.
  const readySections = new Map();
  const preparationLifetime = 30000;
  const sectionRequests = new Map();
  let refreshTail = Promise.resolve();
  let taskDataset = 'omit';
  const hydratedTaskIds = new Set();
  api.hasTaskFamily = id => taskDataset === 'all' || hydratedTaskIds.has(String(id));
  const activeSection = () => document.querySelector('.view.active')?.id.replace(/App$/, '') || 'dashboard';
  api.personalTaskScope = function (account = api.user, roles = api.auth.roles, coverage = api.departmentManagerCoverage) {
    if (!account || account.isRoot || Object.values(coverage?.workActing||coverage?.acting||{}).some(id=>String(id)===String(account.employeeId))) return false;
    const role = roles.find(row => row.id === account.roleId);
    const scope = account.taskScope === 'inherit' || !account.taskScope
      ? role?.taskScope || (role?.scope === 'department_limited' ? 'mine' : 'all')
      : account.taskScope;
    return scope === 'mine';
  };
  api.usesPersonalTasksBoard = () => api.user?.canTrackCompanyTasks !== true && api.personalTaskScope();
  function bootstrapTaskMode(section, account = api.user, roles, coverage = api.departmentManagerCoverage) {
    if (section === 'dashboard') return 'mine';
    if (section === 'marketing') {
      if (account?.marketingTasksOnly === true) return 'mine';
      const manager = (coverage?.workEffective || coverage?.effective)?.['التسويق'];
      if (account?.marketingEmployeePermissions?.view === true && String(manager || '') !== String(account.employeeId)
        && api.personalTaskScope(account, roles, coverage)) return 'mine';
    }
    if (section === 'tasks') return api.personalTaskScope(account, roles, coverage) ? 'mine' : 'omit';
    if (section === 'instructions') return 'omit';
    return 'all';
  }

  async function readBootstrap(section, options, taskMode = bootstrapTaskMode(section)) {
    const expected = accountId();
    const query = new URLSearchParams(section === null ? {} : {section});
    if (taskMode !== 'all') query.set('tasks', taskMode);
    const data = await api.request(section === null ? '/bootstrap' : '/bootstrap?' + query,
      {timeoutMs:60000, ...options, cache:'no-store'});
    assertRequestAccount(expected);
    if (expected && String(data?.user?.id ?? '') !== expected) throw accountChanged();
    // A section refresh can arrive before the next session check. Never merge
    // a partial response from another scope into the existing workspace.
    api.checkSalesCustomerRevision(data.user?.salesCustomerRevision);
    data.state.departmentManagers = Object.assign({}, data.state.departmentManagers || {});
    if (data.settings?.['department-managers']) data.settings['department-managers'].value = Object.assign({}, data.settings['department-managers'].value || {});
    return data;
  }
  api.setReportingHierarchy = function (value) {
    if (!value) {
      api.reportingHierarchy = null;
      return;
    }
    if ((api.reportingHierarchy?._version ?? 0) > (value._version ?? 0)) return;
    const {enabled, generalManagerId, reportsTo, _version} = value;
    api.reportingHierarchy = {enabled, generalManagerId, reportsTo, _version};
  };
  function applyBootstrapAccount(data) {
    if (api.user?.id !== data.user?.id) api.reportingHierarchy = null;
    if (api.user?.id !== data.user?.id || data.user?.salesCustomerRevision !== undefined) {
      salesCustomerRevision = data.user?.salesCustomerRevision;
    }
    api.setReportingHierarchy(data.reportingHierarchy);
    api.departmentManagerCoverage=data.departmentManagerCoverage||null;
    api.resources = data.resources; api.settingPaths = data.settingPaths; api.settings = data.settings;
    api.auth = {version: 2, users: data.users, roles: data.roles, security: data.security, audit: api.auth.audit || []};
    api.user = data.user;
    api.operationsRequests = data.operationsRequests || null;
    api.setDirectWorkEnabled(data.directWorkEnabled);
  }
  api.bootstrap = async function ({section = 'dashboard', ...options} = {}) {
    discardPreparedDepartments();
    const data = await readBootstrap(section, options);
    api.initialState = data.state;
    applyBootstrapAccount(data);
    taskDataset = bootstrapTaskMode(section);
    hydratedTaskIds.clear();
    readySections.clear();
    readySections.set(section, Infinity);
    return data;
  };
  api.initialize = function () {
    baseline = copy(state); ready = true; wanted = null; retainedDraftOwner = '';
    customersCatalog = state.customers; servicesCatalog = state.services;
    lastSavedStateRaw = JSON.stringify(state);
  };
  function rows(snapshot, spec) {
    const value = get(snapshot, spec.statePath);
    return spec.mode === 'map' ? Object.entries(value || {}).map(([id, row]) => ({...row, id})) : (Array.isArray(value) ? value : []);
  }
  // Server projections are viewer-specific. Never submit them with an ordinary edit.
  const taskProjections = ['handoffAvailable','managerRoutingAvailable','pendingManagerDistribution','followUpActions','followUpDestinations','followUpEmployees','followUp',
    'followUpFromDepartment','adminTransferDestinations','canApproveForPublishing','pricingStatus','approvedInvoiceId'];
  // Only a side task start may submit these. Later changes come from the server.
  const directAssignmentFields = ['directWorkAssignedBy','directWorkBillable'];
  function transportRow(resource, row) {
    const value = copy(row);
    if (resource === 'quotations') {
      delete value.customerInfo;
      delete value.salesReview;
    }
    if (resource === 'tasks') {
      for (const field of taskProjections) delete value[field];
    }
    if (resource === 'work-presence') {
      delete value.breakSlots; delete value.directWorkFirstAt; delete value.directWorkElapsedMs;
      for (const field of directAssignmentFields) delete value[field];
    }
    if (resource === 'employees') delete value.leaveAccrualCycle;
    if (resource === 'hr-requests') {
      delete value.employeeResultReady; delete value.employeeResultSeen;
      delete value.employeeResultAt; delete value.employeeResultStatus;
      delete value.employeeResultBy; delete value.employeeResultNote;
      delete value.employeeResultSeenAt;
      delete value.pendingApprovalStage;
    }
    return value;
  }
  function operations(before, after) {
    const ops = [];
    for (const [resource, spec] of Object.entries(api.resources)) {
      const old = new Map(rows(before, spec).map(row => [String(row.id), transportRow(resource, row)]));
      const current = rows(after, spec).map(row => transportRow(resource, row));
      for (const row of current) {
        if (row.id === undefined || row.id === null || row.id === '') throw new Error('سجل بلا معرّف: ' + resource);
        const previous = old.get(String(row.id)); old.delete(String(row.id));
        if (!previous) {
          // Automatic journals are derived from invoices and payments on the server.
          if (resource === 'journal-entries' && !row.manual) continue;
          ops.push({resource, action: 'create', id: row.id, data: row});
        } else {
          const data = {};
          for (const key of new Set([...Object.keys(previous), ...Object.keys(row)])) {
            if (['_version','updatedAt','updatedBy','createdAt','createdBy'].includes(key)) continue;
            if(resource==='employees'&&!Object.prototype.hasOwnProperty.call(row,key))continue; // Omission in a partial employee projection is not an instruction to erase a field.
            if (!equal(previous[key], row[key])) data[key] = row[key] === undefined ? null : row[key];
          }
          if (Object.keys(data).length) ops.push({resource, action: 'update', id: row.id, version: previous._version, data});
        }
      }
      if(resource==='employees'&&old.size){const error=new Error('توقّف الحفظ لحماية بيانات الموظفين: اختفت سجلات من نسخة الواجهة. لم يُرسل أي حذف. حدّث البيانات أو استخدم إيقاف النشاط بدلاً من حذف الملف.');error.code='EMPLOYEE_DATA_GUARD';throw error;}
      for (const row of old.values()) ops.push({resource, action: 'delete', id: row.id, version: row._version});
    }
    for (const [key, path] of Object.entries(api.settingPaths)) {
      const a = get(before, path), b = get(after, path);
      if (!equal(a, b)) ops.push({resource: 'settings/' + key, action: 'update', id: key, version: api.settings[key]?._version, data: b || {}});
    }
    return ops;
  }
  function mergeChange(snapshot, change, submitted) {
    if (change.resource.startsWith('settings/')) {
      const key = change.resource.slice(9), path = api.settingPaths[key];
      if(key==='department-managers')change={...change,data:{...change.data,value:Object.assign({},change.data.value||{})}};
      api.settings[key] = copy(change.data);
      if (path && (!submitted || equal(get(snapshot, path), get(submitted, path)))) set(snapshot, path, copy(change.data.value));
      return;
    }
    const spec = api.resources[change.resource]; if (!spec) return;
    const id = String(change.id), target = get(snapshot, spec.statePath);
    const existing = spec.mode === 'map' ? target?.[id] : target?.find(row => String(row.id) === id);
    const sent = submitted && rows(submitted, spec).find(row => String(row.id) === id);
    if (change.data === null) {
      if (spec.mode === 'map') delete target[id]; else if (existing) target.splice(target.indexOf(existing), 1);
      return;
    }
    let value = copy(change.data);
    if (existing && change.resource === 'customers' && (existing.customerPrivate || value.customerPrivate)) {
      if (Number(existing._version) > Number(value._version)) return;
      if (value.customerPrivate) {
        // A redacted receipt can replace a previously public card, even mid-edit.
        // Remove vanished fields from the original object so references cannot retain them.
        for (const key of Object.keys(existing)) {
          if (!Object.hasOwn(value, key)) delete existing[key];
        }
        Object.assign(existing, value);
        return;
      }
    }
    if (existing && sent) {
      // Retain an edit entered while an earlier request was in flight.
      for (const key of Object.keys(existing)) {
        if (key === '_version' || (change.resource === 'tasks' && taskProjections.includes(key))) continue;
        if (change.resource === 'work-presence' && directAssignmentFields.includes(key)) continue;
        if (!equal(existing[key], sent[key])) value[key] = existing[key];
      }
    }
    if (spec.mode === 'map') target[id] = value;
    else if (existing) {
      // Revoke an old grant when it is absent from the new server projection.
      if (change.resource === 'tasks') {
        // A new decision, reassignment or revision ends the previous submission.
        if (!Object.hasOwn(value,'marketingApprovalIntent')) delete existing.marketingApprovalIntent;
        const sentToManager = (existing.adminTransferDestinations?.length || existing.canApproveForPublishing) &&
          value.department && value.department !== existing.department;
        const fields = sentToManager ? [...taskProjections,'approvalRoute','approvalIndex','reviewState','managerFinalPending'] : taskProjections;
        if (existing.customerPackageId && existing.employeeState === 'finished' && value.employeeState === 'new'
          && value.status === 'in_progress' && value.customerPackageId === existing.customerPackageId) {
          for (const key of ['completedAt','completedBy','closedAt','closedBy','closedFromDepartment','keyAccountFlow',
            'approvalRoute','approvalIndex','reviewState','managerFinalPending']) {
            if (!Object.hasOwn(value,key)) delete existing[key];
          }
        }
        for (const field of fields) {
          if (!Object.hasOwn(value,field)) delete existing[field];
        }
      }
      Object.assign(existing, value);
    }
    else target.push(value);
  }
  function restoreRejectedOperations(ops) {
    const rejectedRows = new Map();
    for (const {resource, id} of ops) {
      if (resource.startsWith('settings/')) {
        const path = api.settingPaths[resource.slice(9)];
        if (path) set(state, path, copy(get(baseline, path) ?? {}));
        continue;
      }
      if (!rejectedRows.has(resource)) rejectedRows.set(resource, new Set());
      rejectedRows.get(resource).add(String(id));
    }
    for (const [resource, rejected] of rejectedRows) {
      const spec = api.resources[resource];
      if (!spec) continue;
      const path = spec.statePath;
      const current = get(state, path);
      const confirmed = get(baseline, path);
      if (spec.mode === 'map') {
        const entries = new Map(Object.entries(current || {}));
        for (const id of rejected) {
          if (confirmed && Object.hasOwn(confirmed, id)) entries.set(id, copy(confirmed[id]));
          else entries.delete(id);
        }
        set(state, path, Object.fromEntries(entries));
        continue;
      }
      const originals = new Map((confirmed || []).filter(row => rejected.has(String(row.id))).map(row => [String(row.id), row]));
      const restored = [];
      for (const row of current || []) {
        const id = String(row.id);
        if (!rejected.has(id)) restored.push(row);
        else if (originals.has(id)) { restored.push(copy(originals.get(id))); originals.delete(id); }
      }
      for (const row of originals.values()) restored.push(copy(row));
      set(state, path, restored);
    }
  }
  function hasUnsavedOperations() {
    try { return operations(baseline, state).length > 0; }
    catch (_) { return true; }
  }
  function preserveQueuedDrafts(ops, error) {
    restoreRejectedOperations(ops);
    error.rejectedBatchRestored = true;
    if (!hasUnsavedOperations()) { retainedDraftOwner = ""; return; }
    retainedDraftOwner = String(api.user?.id || "");
    if (typeof setDirtyState === 'function') setDirtyState(true);
    const english = window.MoshLanguage?.locale?.() === 'en-GB';
    error.message += '\n' + (english
      ? 'Other pending edits are still in this tab. Review them and choose Save again.'
      : 'بقيت التعديلات الأخرى في هالتبويب. راجعها واضغط حفظ مرة ثانية.');
  }
  async function drain() {
    while (wanted) {
      const sent = wanted; wanted = null;
      let ops;
      try{ops=operations(baseline,sent);}catch(error){wanted=null;state=copy(baseline);customersCatalog=state.customers;servicesCatalog=state.services;lastSavedStateRaw=JSON.stringify(state);document.dispatchEvent(new CustomEvent('mosh:save-failed',{detail:error}));api.showError(error);throw error;}
      if(!ops.length){retainedDraftOwner = '';continue;}
      const key = crypto.randomUUID();
      const owner = String(api.user.id);
      document.documentElement.dataset.moshSaving = '1';
      let result;
      try {
        // Keep the same key for a lost-response retry, preventing duplicate financial effects.
        try { result = await api.request('/transactions', {method:'POST', headers:{'Idempotency-Key':key}, body:{operations:ops}}); }
        catch (error) { if (!error.network) throw error; result = await api.request('/transactions', {method:'POST', headers:{'Idempotency-Key':key}, body:{operations:ops}}); }
        baseline = copy(sent);
        for (const change of result.changes) {
          mergeChange(baseline, change);
          mergeChange(state, change, sent);
          if (wanted) mergeChange(wanted, change, sent);
        }
        if (retainedDraftOwner && !wanted && !hasUnsavedOperations()) retainedDraftOwner = '';
        api.transactions.push(result.transactionId);
        for (const key of pendingFileRemovals) {
          try {await api.request('/files/'+encodeURIComponent(key),{method:'DELETE'});pendingFileRemovals.delete(key);}
          catch (error) {if([403,404].includes(error.status))pendingFileRemovals.delete(key);else if(error.status!==409)console.warn(error.message);}
        }
        lastSavedStateRaw = JSON.stringify(state);
        document.dispatchEvent(new CustomEvent('mosh:saved', {detail:result}));
        // A committed mutation stays successful even if this non-authoritative refresh fails.
        if (ops.some(op => ['invoices','financial-documents','cash-accounts','payments','journal-entries'].includes(op.resource))) {
          try {
            const journal = await api.listAll('journal-entries');
            baseline.finance22.journal = copy(journal); state.finance22.journal = copy(journal);
            if (wanted) wanted.finance22.journal = copy(journal);
          } catch (refreshError) {
            console.warn('Saved successfully; journal refresh will be retried on the next refresh.', refreshError);
            document.dispatchEvent(new CustomEvent('mosh:refresh-failed', {detail:refreshError}));
          }
        }
      } catch (error) {
        wanted = null;
        if (error.status === 409 && String(api.user?.id) === owner) {
          preserveQueuedDrafts(ops, error);
        } else { state = copy(baseline); retainedDraftOwner = ''; }
        customersCatalog = state.customers; servicesCatalog = state.services;
        lastSavedStateRaw = JSON.stringify(baseline);
        document.dispatchEvent(new CustomEvent('mosh:save-failed', {detail:error}));
        api.showError(error); throw error;
      } finally { delete document.documentElement.dataset.moshSaving; }
    }
  }
  api.save = function () {
    if (staleSalesCustomers) return Promise.reject(staleSalesCustomers);
    // A status action commits first; don't send an older task version concurrently.
    if (taskPending) return taskPending.catch(() => {}).then(() => api.save());
    if (!ready || !api.user) return Promise.resolve();
    if(workdeskUncertain){const e=new Error('تحقق من حفظ عملية لوحة عملي السابقة قبل الحفظ.');api.showError(e);return Promise.reject(e);}
    wanted = copy(state);
    lastSavedStateRaw = JSON.stringify(state);
    if (!pending) {
      pending = Promise.resolve().then(drain).finally(() => { pending = null; });
      // Legacy event handlers may not await; the failure is still shown and the cache is rolled back.
      pending.catch(() => {});
    }
    const ownerId=String(api.user.id);
    return pending.then(() => {
      if(String(api.user?.id||'')===ownerId)document.dispatchEvent(new CustomEvent('mosh:save-confirmed',{detail:{ownerId}}));
    });
  };
  api.hasRetainedDraft = () => !!retainedDraftOwner && String(api.user?.id) === retainedDraftOwner;
  api.isSaving = () => !!(pending || taskPending || requestWrites);
  api.flush = async () => { while (pending || taskPending) await Promise.all([pending, taskPending].filter(Boolean)); };
  // Narrow, server-confirmed task actions. Existing unrelated records/drafts stay intact.
  api.commitTask = function (id, buildPatch, {latest = false, confirmDepartmentTransfer = false} = {}) {
    const predecessor = taskPending || Promise.resolve();
    const saving = pending || Promise.resolve();
    const run = predecessor.catch(() => {}).then(() => saving).then(async () => {
      if (!ready || !api.user) throw new Error('سجّل الدخول أولاً.');
      if(workdeskUncertain)throw new Error('تحقق من حفظ عملية لوحة عملي السابقة أولاً.');
      const original = baseline.salesTasks?.find(row => String(row.id) === String(id));
      const current = state.salesTasks?.find(row => String(row.id) === String(id));
      if (!original || !current) throw new Error('المهمة لم تعد متاحة لهذا الحساب.');
      if (typeof buildPatch !== 'function') throw new Error('إجراء المهمة غير صالح.');
      const taskOwner=String(api.user.id);
      const before = copy(state);
      const source = latest ? await api.request('/tasks/'+encodeURIComponent(id), {cache:'no-store'}) : current;
      if(String(api.user?.id)!==taskOwner)throw new Error('تغيّر حساب الدخول أثناء الحفظ.');
      if(latest && (String(source?.id)!==String(id)||!Number.isInteger(source._version)))throw new Error('تعذّر التحقق من نسخة المهمة الحالية.');
      const data = buildPatch(copy(source));
      if (!data) return current;
      const version=latest?source._version:original._version;
      const transfer=confirmDepartmentTransfer&&typeof data.department==='string'&&data.department!==source.department;
      const path=transfer?'/transactions':'/tasks/'+encodeURIComponent(id);
      const body=transfer?{operations:[{resource:'tasks',action:'update',id:String(id),version,data}]}:{...data,_version:version};
      const options={method:transfer?'POST':'PATCH',headers:{'Idempotency-Key':crypto.randomUUID()},body};
      let receipt;
      try { receipt = await api.request(path, options); }
      catch (error) {
        // Retrying uses exactly the same key and payload, never repeats the business event.
        if (!error.network) throw error;
        if(String(api.user?.id||'')!==taskOwner)throw new Error('تغيّر حساب الدخول أثناء الحفظ.');
        receipt = await api.request(path, options);
      }
      if(String(api.user?.id||'')!==taskOwner) throw new Error('تغيّر حساب الدخول أثناء الحفظ.');
      if(transfer&&(!receipt?.transactionId||!Array.isArray(receipt.changes))){
        throw new Error('لم يؤكد الخادم نقل المهمة. حدّث القائمة للتحقق.');
      }
      const saved=transfer?receipt.changes.find(change=>change.resource==='tasks'&&String(change.id)===String(id))?.data:receipt;
      // A confirmed transfer can move the task outside the actor's current read scope.
      const movedToOtherDepartment=transfer&&!saved;
      const movedToFollowUp=saved?.outcome==='follow_up';
      if(!movedToOtherDepartment&&(!saved||String(saved.id)!==String(id)||(!movedToFollowUp&&!Number.isFinite(Number(saved._version)))))throw new Error('لم يؤكد الخادم حفظ المهمة. حدّثها للتحقق.');
      const change = {resource:'tasks',id:String(id),data:movedToFollowUp||movedToOtherDepartment?null:saved};
      mergeChange(baseline, change);
      mergeChange(state, change, before);
      if (wanted) mergeChange(wanted, change, before);
      lastSavedStateRaw = JSON.stringify(state);
      document.dispatchEvent(new CustomEvent('mosh:saved',{detail:{changes:[change],taskAction:true}}));
      if(movedToOtherDepartment)return {id:String(id),department:data.department,assigneeId:data.assigneeId};
      return movedToFollowUp?{id:String(id),department:'المهمات',status:'in_progress',employeeState:'finished',
        ...(saved.pricingStatus==='pending'?{pricingStatus:'pending'}:{})}:saved;
    });
    taskPending = run;
    run.finally(() => { if (taskPending === run) taskPending = null; }).catch(() => {});
    return run;
  };
  // R9: a dedicated POST /tasks must update BOTH projections. Updating only
  // state makes a newly created task invisible to the guarded receipt/save path.
  // Accept only a confirmed server document; never flush unrelated editor drafts.
  // Server-first customer creation: update both projections without refreshing away unsaved editors.
  // Only install the accepted version of this document. Keep unrelated drafts intact.
  api.acceptQuotationReview = function(saved, ownerId, version) {
    assertRequestAccount(ownerId);
    const previous = baseline?.quotations?.find(q => q.id === saved?.id);
    if (!previous || previous._version !== version || saved._version !== version+1)
      throw new Error('تغيّر العرض. حدّث قائمة عروض الأسعار.');
    const change = {resource:'quotations', id:saved.id, data:saved};
    mergeChange(state, change, baseline);
    if (wanted) mergeChange(wanted, change, baseline);
    mergeChange(baseline, change);
    discardPreparedDepartments();
  };
  api.acceptCreatedCustomer = function(saved, ownerId) {
    if (!ready || !api.user || String(api.user.id) !== String(ownerId))
      throw new Error('تغيّر حساب الدخول أثناء حفظ العميل.');
    if (!saved || !saved.id || !Number.isInteger(Number(saved._version)) || Number(saved._version) < 1)
      throw new Error('العميل حُفظ لكن الرد غير مكتمل؛ حدّث قائمة العملاء قبل إعادة المحاولة.');
    const change = {resource:'customers', id:String(saved.id), data:copy(saved)};
    // Replaying a confirmed response must never create a second customer locally.
    const existing = baseline?.customers?.find(c=>String(c.id)===String(saved.id));
    if (existing && Number(existing._version) >= Number(saved._version)) return copy(existing);
    mergeChange(baseline,change);
    mergeChange(state,change);
    if(wanted) mergeChange(wanted,change);
    customersCatalog=state.customers;
    lastSavedStateRaw=JSON.stringify(state);
    document.dispatchEvent(new CustomEvent('mosh:customer-created',{detail:{id:String(saved.id)}}));
    return saved;
  };
  // Project only a confirmed contact update onto an existing record of the
  // same version. Never merge the internal sales opinion or private fields.
  api.acceptCustomerContacts = function(saved,ownerId,expectedVersion) {
    if (!ready || !api.user || String(api.user.id)!==String(ownerId)) return;
    const find = snapshot => snapshot?.customers?.find(c=>String(c.id)===String(saved.customerId));
    const prior = find(baseline);
    if (!prior) return;
    const shared = ['id','name','_version','active','marketingProfile','customerPrivate','archiveHistory','createdAt','createdBy','updatedAt','updatedBy'];
    const fields = ['contact','jobTitle','phone','alternatePhone','whatsapp','email','preferredContact','secondaryContacts'];
    for (const snapshot of [state,wanted,baseline]) {
      const current = find(snapshot);
      if (!current || Number(current._version)>Number(expectedVersion)) continue;
      // Conceal contact data even when this tab is showing an older profile.
      // Never advance an unrelated stale marketing draft to the new version.
      if (saved.customerPrivate) {
        for (const k of Object.keys(current)) if (!shared.includes(k)) delete current[k];
        current.customerPrivate=true;
      }
      if (Number(current._version)!==Number(expectedVersion)) continue;
      if (saved.customerPrivate && typeof saved.name==='string' && current.name===prior.name) current.name=saved.name;
      if (!saved.customerPrivate && !current.customerPrivate) {
        for (const k of fields) {
          if (Object.hasOwn(saved,k) && equal(current[k],prior[k])) current[k]=copy(saved[k]);
        }
      }
      current._version=saved._version;
    }
    customersCatalog=state.customers;
    lastSavedStateRaw=JSON.stringify(state);
  };
  // Serialize with other narrow writes so shared saves cannot restore an older customer.
  api.updateCustomer = function (id, data, version, idempotencyKey, ownerId) {
    const predecessor = taskPending || Promise.resolve();
    const saving = pending || Promise.resolve();
    const payload = copy(data);
    const assertOwner = () => {
      if (!ready || !ownerId || String(api.user?.id || '') !== String(ownerId)) {
        throw new Error('تغيّر حساب الدخول أثناء حفظ العميل.');
      }
    };
    const run = predecessor.catch(() => {}).then(() => saving.catch(() => {})).then(async () => {
      assertOwner();
      if (!Number.isInteger(Number(version)) || Number(version) < 1) {
        throw new Error('تعذّر تحديد نسخة العميل. حدّث قائمة العملاء ثم افتح التعديل من جديد.');
      }
      const before = copy(state);
      // One customer operation retains atomic server-side rename propagation and undo.
      const result = await api.request('/transactions', {
        method:'POST', showLoading:true, headers:{'Idempotency-Key':idempotencyKey},
        body:{operations:[{resource:'customers', action:'update', id:String(id), version:Number(version), data:payload}]},
      });
      assertOwner();
      const saved = Array.isArray(result?.changes)
        ? result.changes.find(change => change.resource === 'customers' && String(change.id) === String(id))?.data : null;
      if (!result?.transactionId || !saved || String(saved.id) !== String(id) ||
          !Number.isInteger(Number(saved._version)) || Number(saved._version) <= Number(version)) {
        throw new Error('تعذّر تأكيد تعديل العميل. حدّث قائمة العملاء قبل إعادة المحاولة.');
      }
      for (const change of result.changes) {
        const spec = api.resources[change.resource];
        const prior = spec && rows(baseline, spec).find(row => String(row.id) === String(change.id));
        // A replayed receipt must not overwrite a newer refresh.
        if (change.data && prior && Number(prior._version) > Number(change.data._version)) continue;
        mergeChange(baseline, change);
        mergeChange(state, change, before);
        if (wanted) mergeChange(wanted, change, before);
      }
      customersCatalog = state.customers;
      lastSavedStateRaw = JSON.stringify(state);
      if (!api.transactions.includes(result.transactionId)) api.transactions.push(result.transactionId);
      document.dispatchEvent(new CustomEvent('mosh:saved', {detail:result}));
      return copy(saved);
    }).catch(error => {
      if (String(api.user?.id || '') === String(ownerId)) {
        document.dispatchEvent(new CustomEvent('mosh:save-failed', {detail:error}));
      }
      throw error;
    });
    taskPending = run;
    run.finally(() => { if (taskPending === run) taskPending = null; }).catch(() => {});
    return run;
  };
  api.createService = async function (service, idempotencyKey) {
    const owner = String(api.user?.id || '');
    const assertOwner = () => {
      if (!ready || !owner || String(api.user?.id || '') !== owner) {
        throw new Error(window.MoshLanguage?.locale() === 'en-GB'
          ? 'Sign in to the same account to save the service.'
          : 'سجّل الدخول بالحساب نفسه لحفظ الخدمة.');
      }
    };
    assertOwner();
    // Wait for already-sent edits to settle without sending any other drafts.
    await api.flush().catch(() => {});
    assertOwner();
    const result = await api.request('/transactions', {
      method:'POST', showLoading:true, headers:{'Idempotency-Key':idempotencyKey},
      body:{operations:[{resource:'services', action:'create', id:service.id, data:service}]},
    });
    const change = Array.isArray(result?.changes)
      ? result.changes.find(item => item.resource === 'services' && String(item.id) === String(service.id)) : null;
    const saved = change?.data;
    if (!saved || String(saved.id) !== String(service.id) || !Number.isInteger(Number(saved._version)) || Number(saved._version) < 1) {
      throw new Error(window.MoshLanguage?.locale() === 'en-GB'
        ? 'The service save could not be confirmed. Refresh the services list before trying again.'
        : 'تعذّر تأكيد حفظ الخدمة. حدّث قائمة الخدمات قبل إعادة المحاولة.');
    }
    await api.flush().catch(() => {});
    assertOwner();
    const prior = baseline.services?.find(row => String(row.id) === String(saved.id));
    if (prior && Number(prior._version) >= Number(saved._version)) return copy(prior);
    const before = copy(baseline);
    mergeChange(baseline, change);
    mergeChange(state, change, before);
    if (wanted) mergeChange(wanted, change, before);
    servicesCatalog = state.services;
    lastSavedStateRaw = JSON.stringify(state);
    if (result.transactionId && !api.transactions.includes(result.transactionId)) api.transactions.push(result.transactionId);
    document.dispatchEvent(new CustomEvent('mosh:saved', {detail:result}));
    return copy(saved);
  };
  api.acceptCreatedTask = function (saved, ownerId) {
    if (!ready || !api.user || String(api.user.id) !== String(ownerId)) {
      throw new Error('تغيّر حساب الدخول أثناء إنشاء المهمة. افتح قائمة المهام بالحساب الصحيح.');
    }
    if (!saved || typeof saved !== 'object' || Array.isArray(saved) ||
        saved.id == null || String(saved.id).trim() === '' ||
        !Number.isInteger(Number(saved._version)) || Number(saved._version) < 1) {
      throw new Error('رد إنشاء المهمة غير مكتمل. حدّث قائمة المهام قبل محاولة إنشائها مجدداً.');
    }
    const prior = baseline.salesTasks?.find(row => String(row.id) === String(saved.id));
    // A parallel refresh may already have a later server version. Do not regress it.
    if (prior && Number(prior._version) >= Number(saved._version)) return copy(prior);
    const before = copy(baseline), change = {resource:'tasks', id:String(saved.id), data:copy(saved)};
    mergeChange(baseline, change);
    mergeChange(state, change, before);
    if (wanted) mergeChange(wanted, change, before);
    lastSavedStateRaw = JSON.stringify(state);
    document.dispatchEvent(new CustomEvent('mosh:saved', {detail:{changes:[change],taskCreated:true}}));
    return copy(saved);
  };
  // Workdesk R2: one confirmed transaction for task pause/start + work presence.
  // No optimistic mutation, no complete-state write, no writes to elapsed totals.
  api.workdeskUncertain = () => !!workdeskUncertain;
  function workdeskApply(result, before) {
    if (!result || !Array.isArray(result.changes)) throw Object.assign(new Error('رد الحفظ غير مكتمل. تحقّق من العملية قبل المتابعة.'), {network:true});
    for (const change of result.changes) {
      mergeChange(baseline,change); mergeChange(state,change,before);
      if(wanted)mergeChange(wanted,change,before);
    }
    lastSavedStateRaw=JSON.stringify(state);
    document.dispatchEvent(new CustomEvent('mosh:saved',{detail:{...result,workdeskAction:true}}));
    return result;
  }
  async function sendWorkdesk(command) {
    let result;
    const options={method:'POST',headers:{'Idempotency-Key':command.key},body:{operations:command.operations}};
    try { result=await api.request('/transactions',options); }
    catch(error){if(!error.network&&!(error.status>=500))throw error;result=await api.request('/transactions',options);}
    // A malformed successful response is ambiguous too; never pretend a rollback.
    if(!result || !Array.isArray(result.changes) || command.operations.some(op=>!result.changes.some(ch=>
      ch.resource===op.resource&&String(ch.id)===String(op.id)
      && ((ch.data&&Number.isFinite(Number(ch.data._version)))
        ||(op.resource==='tasks'&&op.data?.employeeState==='submitted'&&ch.data===null&&ch.outcome==='follow_up'))
    ))) {
      throw Object.assign(new Error('الخادم لم يُرجع كل السجلات المؤكدة للعملية. يجب التحقق قبل أي تغيير جديد.'),{network:true});
    }
    workdeskUncertain=null;
    return workdeskApply(result,command.before);
  }
  api.commitWorkdesk = function(build) {
    const predecessor=taskPending||Promise.resolve(),saving=pending||Promise.resolve();
    const run=predecessor.catch(()=>{}).then(()=>saving).then(async()=>{
      if(!ready||!api.user)throw new Error('سجّل الدخول أولاً.');
      if(workdeskUncertain)throw new Error('نتيجة العملية السابقة غير مؤكدة. اضغط «التحقق من الحفظ» أولاً.');
      const before=copy(state),operations=build(copy(state));
      if(!Array.isArray(operations))throw new Error('عملية غير صالحة.');
      if(!operations.length)return {changes:[]};
      const guarded=['status','employeeState','assignee','assigneeId','workChat','returnedForRevision','marketingApprovalIntent'];
      for(const op of operations){
        if(!['tasks','work-presence'].includes(op.resource))throw new Error('مورد غير صالح للوحة العمل.');
        const spec=api.resources[op.resource];if(!spec)throw new Error('الخادم لا يدعم مورد '+op.resource);
        const old=rows(baseline,spec).find(r=>String(r.id)===String(op.id));
        const cur=rows(state,spec).find(r=>String(r.id)===String(op.id));
        if(op.action==='update'){
          if(!old||!cur)throw new Error('السجل غير متاح. حدّث البيانات.');
          const fields=op.resource==='tasks'?guarded:['mode','noWork','directWork','directWorkAt','directWorkTitle',...directAssignmentFields,'pausedTaskId','breakSlots'];
          if(fields.some(k=>!equal(old[k],cur[k])))throw new Error('توجد تعديلات غير محفوظة على المهمة أو حالة العمل. احفظها أو ألغها أولاً.');
          op.version=old._version;
        }else if(op.action==='create'){
          if(old)throw new Error('سجل العمل موجود؛ حدّث البيانات.');
        }else throw new Error('إجراء غير مسموح.');
      }
      const command={key:crypto.randomUUID(),operations:copy(operations),before};
      document.documentElement.dataset.moshSaving='1';
      try{return await sendWorkdesk(command);}
      catch(error){if(error.network||error.status>=500)workdeskUncertain=command;throw error;}
      finally{delete document.documentElement.dataset.moshSaving;}
    });
    taskPending=run;run.finally(()=>{if(taskPending===run)taskPending=null;}).catch(()=>{});return run;
  };
  api.resolveWorkdesk = function(){
    if(!workdeskUncertain)return Promise.resolve(null);
    const predecessor=taskPending||Promise.resolve();
    const run=predecessor.catch(()=>{}).then(async()=>{
      const command=workdeskUncertain;if(!command)return null;
      try{return await sendWorkdesk(command);}
      catch(error){if(error.status>=400&&error.status<500)workdeskUncertain=null;throw error;}
    });
    taskPending=run;run.finally(()=>{if(taskPending===run)taskPending=null;}).catch(()=>{});return run;
  };
  api.isSaving = () => !!(pending || taskPending || requestWrites);
  api.discardUncommitted = function(){
    if(!ready||pending||taskPending||requestWrites||workdeskUncertain)return false;
    wanted=null;state=copy(baseline);api.initialize();
    if(typeof setDirtyState==='function')setDirtyState(false);
    document.dispatchEvent(new CustomEvent('mosh:local-discarded'));return true;
  };
  let mineRequest = null;
  for (const event of ['mosh:logout-complete', 'mosh:session-expired', 'mosh:login-complete']) {
    document.addEventListener?.(event, () => { mineRequest = null; });
  }
  function canRefreshMine() {
    return ready && api.user?.id && !api.user.mustChange && !sessionBlocked && !workdeskUncertain
      && !api.hasRetainedDraft() && !api.isSaving() && !sectionRequests.size && activeSection() === 'dashboard';
  }
  api.refreshDashboardTasks = function () {
    if (!canRefreshMine()) return Promise.resolve(false);
    const owner = String(api.user.id);
    if (mineRequest?.owner === owner) return mineRequest.promise;
    const before = copy(baseline.salesTasks);
    if (!equal(before, state.salesTasks)) return Promise.resolve(false);
    const request = {owner, promise: null};
    mineRequest = request;
    const endpoint = window.MoshTaskFollowUp ? '/task-views/mine?withWaiting=1' : '/task-views/mine';
    request.promise = api.request(endpoint, {cache: 'no-store'}).then(result => {
      const tasks = Array.isArray(result) ? result : result?.tasks;
      const waiting = Array.isArray(result?.followUpWaiting) ? result.followUpWaiting : [];
      if (!Array.isArray(tasks)) throw new Error('استجابة مهامي غير صالحة.');
      if (mineRequest !== request || !canRefreshMine() || String(api.user.id) !== owner
        || !equal(before, baseline.salesTasks) || !equal(before, state.salesTasks)) return false;
      if (taskDataset === 'mine' && equal(before, tasks) && equal(baseline.followUpWaiting || [], waiting)) return true;
      state.followUpWaiting = copy(waiting);
      baseline.followUpWaiting = copy(waiting);
      state.salesTasks = copy(tasks);
      baseline.salesTasks = copy(tasks);
      taskDataset = 'mine';
      hydratedTaskIds.clear();
      lastSavedStateRaw = JSON.stringify(baseline);
      document.dispatchEvent(new CustomEvent('mosh:tasks-refreshed'));
      return true;
    }).finally(() => {
      if (mineRequest === request) mineRequest = null;
    });
    return request.promise;
  };
  api.taskPage = async function ({page, perPage, q, signal, company = false, customer, includeCustomers = false}) {
    const owner = api.user?.id;
    const allowed = () => owner && owner === api.user?.id && api.user.canOpenTasksSection === true
      && company === (api.user.canTrackCompanyTasks === true);
    if (!allowed()) throw new Error('لا تملك صلاحية عرض قائمة المهمات العامة.');
    const query = new URLSearchParams(company ? {page, perPage} : {view:'main', page, perPage});
    if (q) query.set('q', q);
    if (customer) query.set('customer', customer);
    if (includeCustomers) query.set('includeCustomers', '1');
    const path = company ? '/task-views/company' : '/tasks';
    const pageData = await api.request(path + '?' + query, {envelope:true, cache:'no-store', signal, showLoading:true});
    if (!allowed()) throw new Error('تغيّرت صلاحيات قائمة المهمات.');
    return pageData;
  };
  api.reserveTaskIds = async function (count = 1) {
    const owner = String(api.user?.id || '');
    const allocation = await api.request('/task-views/reserve', {method:'POST', body:{count}});
    if (!owner || String(api.user?.id || '') !== owner) throw new Error('تغير حساب الدخول. أعد فتح نموذج المهمة.');
    const first = Number(allocation?.first), last = Number(allocation?.last);
    if (!Number.isSafeInteger(first) || first < 1 || !Number.isSafeInteger(last) || last - first + 1 !== count) {
      throw new Error('تعذّر تخصيص أرقام المهام.');
    }
    return first;
  };
  api.taskMatchesBaseline = task => !!task && ready && equal(task,
    baseline.salesTasks.find(row => String(row.id) === String(task.id)));
  api.readTaskFamily = async function (id, {signal} = {}) {
    const key = String(id);
    const tasks = await api.request('/task-views/family/' + encodeURIComponent(key), {cache:'no-store', signal});
    if (!Array.isArray(tasks) || !tasks.some(task => String(task?.id) === key)
      || tasks.some(task => !task?.id || !Number.isSafeInteger(Number(task._version)) || Number(task._version) < 1)) {
      throw new Error('استجابة تفاصيل المهمة غير مكتملة.');
    }
    return tasks;
  };
  api.hydrateTaskFamily = async function (id, {signal, returnFamily = false} = {}) {
    if (!api.user || !ready || api.isSaving()) return false;
    const owner = String(api.user.id);
    const access = accountAccess(api.user, api.auth.roles);
    const versions = new Map(baseline.salesTasks.map(task => [String(task.id), task._version]));
    const tasks = await api.readTaskFamily(id, {signal});
    if (signal?.aborted || String(api.user?.id) !== owner || api.isSaving()
      || !equal(access, accountAccess(api.user, api.auth.roles))) return false;
    const originals = new Map(baseline.salesTasks.map(task => [String(task.id), task]));
    const current = new Map(state.salesTasks.map(task => [String(task.id), task]));
    for (const task of tasks) {
      const taskId = String(task.id);
      const original = originals.get(taskId);
      if (!equal(current.get(taskId), original) || original?._version !== versions.get(taskId)
        || original && Number(original._version) > Number(task._version)) return false;
    }
    for (const task of tasks) {
      const change = {resource:'tasks', id:task.id, data:task};
      mergeChange(baseline, change);
      mergeChange(state, change);
      hydratedTaskIds.add(String(task.id));
    }
    lastSavedStateRaw = JSON.stringify(state);
    return returnFamily ? tasks : true;
  };
  // R6: read a committed task's server-owned timing, never overwrite unsaved form edits.
  api.refreshTaskDetails = async function(id) {
    if (!ready || !api.user || pending || taskPending) return false;
    const original=baseline.salesTasks?.find(t=>String(t.id)===String(id));
    const current=state.salesTasks?.find(t=>String(t.id)===String(id));
    const guarded=['_version','status','employeeState','assignee','assigneeId'];
    if(!original||!current||guarded.some(k=>!equal(original[k],current[k])))return false;
    const before=copy(current),who=String(api.user.id);
    const saved=await api.request('/tasks/'+encodeURIComponent(id));
    if(!saved||String(saved.id)!==String(id)||!Number.isFinite(Number(saved._version))||guarded.some(k=>!equal(saved[k],original[k])))throw new Error('تغيّرت المهمة أو كانت استجابة التفاصيل ناقصة. حدّث البيانات قبل متابعة التنفيذ.');
    if(String(api.user?.id)!==who||pending||taskPending||!equal(before,state.salesTasks?.find(t=>String(t.id)===String(id))))return false;
    // Aliases may differ by API serializer. Replace only the timing projection at
    // the SAME confirmed version; title/client/other edited fields stay untouched.
    for(const target of [original,current]){
      delete target.workTiming;delete target.work_timing;
      if(Object.prototype.hasOwnProperty.call(saved,'workTiming'))target.workTiming=copy(saved.workTiming);
      if(Object.prototype.hasOwnProperty.call(saved,'work_timing'))target.work_timing=copy(saved.work_timing);
    }
    lastSavedStateRaw=JSON.stringify(state);
    document.dispatchEvent(new CustomEvent('mosh:tasks-refreshed'));
    return saved;
  };
  // R4: a recipient read receipt is a narrow, server-confirmed action.
  // It does not use the all-record save, write employee files, or grant HR editing rights.
  let noticePending = null;
  api.refreshAnnouncements = async function () {
    if (!ready || !api.user || pending || taskPending || noticePending) return false;
    const who = String(api.user.id), before = copy(state.hrAnnouncements || []);
    if (!equal(before, baseline.hrAnnouncements || [])) return false;
    const next = await api.listAll('announcements', {scope:'mine'});
    if (!Array.isArray(next)) throw new Error('استجابة سجل التنبيهات غير صالحة.');
    if (String(api.user?.id || '') !== who || pending || taskPending || noticePending || !equal(before, state.hrAnnouncements || [])) return false;
    state.hrAnnouncements = copy(next); baseline.hrAnnouncements = copy(next);
    lastSavedStateRaw = JSON.stringify(state);
    document.dispatchEvent(new CustomEvent('mosh:announcements-refreshed'));
    return true;
  };
  api.acknowledgeAnnouncement = function (id, employeeId) {
    if (noticePending) return noticePending;
    const who = String(api.user?.id || '');
    const run = (async () => {
      await api.flush();
      if (!ready || !who || String(api.user?.id || '') !== who) throw new Error('سجّل الدخول أولاً.');
      if (!employeeId || String(api.user.employeeId || '') !== String(employeeId)) throw new Error('لا يمكن تأكيد الاطلاع بدون ربط الحساب بموظف صحيح.');
      const original = baseline.hrAnnouncements?.find(x => String(x.id) === String(id));
      if (!original || !Number.isFinite(Number(original._version))) throw new Error('حدّث سجل التنبيهات قبل تأكيد الاطلاع.');
      const receipt = row => Array.isArray(row?.readBy) && row.readBy.map(String).includes(String(employeeId)) || !!row?.readAtBy?.[employeeId];
      if (receipt(original)) return copy(original);
      const before = copy(state);
      const options = {method:'PATCH', headers:{'Idempotency-Key':crypto.randomUUID()}, body:{_version:original._version, readBy:[...new Set([...(original.readBy || []).map(String), String(employeeId)])]}};
      const valid = row => row && String(row.id) === String(id) && Number.isFinite(Number(row._version)) && receipt(row);
      const apply = saved => {
        if (String(api.user?.id || '') !== who || String(api.user?.employeeId || '') !== String(employeeId)) throw new Error('تغيّر الحساب أو الموظف المرتبط أثناء الحفظ؛ افتح السجل بالحساب الحالي.');
        const change = {resource:'announcements', id:String(id), data:saved};
        mergeChange(baseline, change); mergeChange(state, change, before);
        if (wanted) mergeChange(wanted, change, before);
        lastSavedStateRaw = JSON.stringify(state);
        document.dispatchEvent(new CustomEvent('mosh:announcement-read', {detail:{id:String(id)}}));
        return saved;
      };
      let saved;
      try {
        try { saved = await api.request('/announcements/' + encodeURIComponent(id), options); }
        catch (error) { if (!error.network) throw error; saved = await api.request('/announcements/' + encodeURIComponent(id), options); }
      } catch (error) {
        // A lost response may have committed. Verify, but never manufacture a receipt.
        if (error.network || error.status === 409) {
          try {
            const current = await api.request('/announcements/' + encodeURIComponent(id));
            if (valid(current)) return apply(current);
          } catch (_) {}
        }
        throw error;
      }
      if (!valid(saved)) throw new Error('لم يؤكد الخادم تسجيل الاطلاع. حدّث السجل وتحقق قبل إعادة المحاولة.');
      return apply(saved);
    })();
    noticePending = run;
    run.finally(() => { if (noticePending === run) noticePending = null; }).catch(() => {});
    return run;
  };
  api.listAll = async function (resource, params = {}) {
    const rows = []; let page = 1, last = 1;
    do { const q = new URLSearchParams({...params, page, perPage:100}); const response = await api.request('/' + resource + '?' + q, {envelope:true}); rows.push(...response.data);last = response.meta.lastPage; page++; } while (page <= last);
    return rows;
  };
  // Confirmed server projections update both baselines, without flushing another editor.
  api.acceptServerChanges = function (changes, ownerId) {
    if (!ready || !api.user || String(api.user.id) !== String(ownerId)) throw new Error('تغيّر حساب الدخول؛ حدّث البيانات.');
    for (const change of changes) {
      if (change.resource === 'settings/department-managers') change.data.value = Object.assign({}, change.data.value || {});
      mergeChange(baseline, change); mergeChange(state, change);
      if (wanted) mergeChange(wanted, change);
    }
    lastSavedStateRaw = JSON.stringify(state);
    document.dispatchEvent(new CustomEvent('mosh:saved', {detail:{changes, serverConfirmed:true}}));
    return changes;
  };
  function accountAccess(user, roles, coverage = api.departmentManagerCoverage) {
    const fields = ['id','roleId','department','employeeId','isRoot','active','mustChange','taskScope','moduleOverrides','globalOverrides',
      'marketingTasksOnly','canTrackMarketingCustomers','canUseCustomerContacts','canManageCustomerPrivacy','canViewPrivateCustomerDetails','marketingEmployeePermissions','canReceiveSocialTasks','canExecuteMarketingAssignment','workPermissions',
      'canCreateGeneralTask','generalTaskDefault','canOpenTasksSection','canCorrectTaskCustomer','canTrackCompanyTasks','completedPackageTasksOnly','canSetTaskPrice','canApproveTaskPricing',
      'canBillApprovedTasks','canBillSalesTasks','canManageSalesBoards','taskPricingNeedsExecutive',
      'canManagePublishingCards','canUsePublishingCards','canViewPublishingCards'];
    const assigned = map => Object.keys(map||{}).filter(department=>String(map[department])===String(user?.employeeId)).sort();
    const acting=assigned(coverage?.acting);
    return [fields.map(field => user?.[field]), roles.find(role => role.id === user?.roleId),
      assigned(coverage?.effective), acting, acting.length?coverage.actions:null,
      assigned(coverage?.workEffective), assigned(coverage?.workActing)];
  }

  // One short-lived, read-only snapshot. Never install full department tasks
  // on the personal dashboard, or put business data into browser storage.
  api.prepareDepartments = async function (sections) {
    if (!ready || !api.user?.id || api.user.mustChange || sessionBlocked || !sections.length ||
        activeSection() !== 'dashboard' || preparedDepartments || sectionRequests.size ||
        api.isSaving() || workdeskUncertain || api.hasRetainedDraft()) return;
    // The existing unscoped bootstrap returns all server-authorized resources.
    // For restricted accounts request only their preferred permitted department.
    const departments = window.MoshSidebar09?.departments;
    if (!departments?.length || !sections.every(app => departments.includes(app))) return;
    const allDepartments = departments.every(app => sections.includes(app));
    const targets = allDepartments ? [...departments] : [sections[0]];
    const canOpen = section => bootstrapTaskMode(section) === 'all' && window.MoshAuth37?.canModule(section, 'view');
    if (!targets.every(canOpen)) return;
    const controller = new AbortController();
    const entry = {
      targets, controller, owner:accountId(), saved:lastSavedStateRaw,
      access:JSON.stringify(accountAccess(api.user, api.auth.roles)),
      expires:Date.now() + preparationLifetime
    };
    preparedDepartments = entry;
    entry.timer = setTimeout(discardPreparedDepartments, preparationLifetime);
    entry.read = readBootstrap(allDepartments ? null : targets[0],
      {priority:'low', signal:controller.signal, timeoutMs:5000}).catch(() => null);
    const data = await entry.read;
    if (!data && preparedDepartments === entry) discardPreparedDepartments();
  };

  async function takePreparedDepartments(section, signal) {
    const entry = preparedDepartments;
    if (!entry) return null;
    if (!signal || !entry.targets.includes(section)) {
      discardPreparedDepartments();
      return null;
    }
    // Let an almost-complete read finish, but never queue a user click behind
    // a slow bulk download. On timeout, fall back to the usual scoped request.
    let timer;
    const deadline = new Promise(resolve => { timer = setTimeout(() => resolve(null), 150); });
    const data = await Promise.race([entry.read, deadline]);
    clearTimeout(timer);
    signal.throwIfAborted();
    if (preparedDepartments !== entry) return null;
    discardPreparedDepartments();
    if (!data || !Array.isArray(data.roles) || !Array.isArray(data.loadedResources) ||
        !data.resources || !data.settings || !data.settingPaths ||
        Date.now() >= entry.expires || entry.owner !== accountId() ||
        entry.saved !== lastSavedStateRaw || api.isSaving() || api.hasRetainedDraft() ||
        entry.access !== JSON.stringify(accountAccess(api.user, api.auth.roles)) ||
        entry.access !== JSON.stringify(accountAccess(data.user, data.roles, data.departmentManagerCoverage || null)) ||
        !entry.targets.every(app => window.MoshAuth37?.canModule(app, 'view'))) return null;
    const loaded = new Set(data.loadedResources);
    if (!loaded.has('tasks') || !Array.isArray(data.state.salesTasks) ||
        !data.loadedResources.every(key => data.resources[key]?.statePath &&
          get(data.state, data.resources[key].statePath) !== undefined) ||
        (entry.targets.length > 1 && !Object.keys(api.resources).every(key => loaded.has(key)))) return null;
    return {data, targets:entry.targets, expires:entry.expires};
  }

  async function refreshSection(section, signal) {
    const owner = accountId();
    signal?.throwIfAborted();
    await api.flush();
    signal?.throwIfAborted();
    if (workdeskUncertain) {
      await api.resolveWorkdesk();
      signal?.throwIfAborted();
    }
    const prepared = await takePreparedDepartments(section, signal);
    signal?.throwIfAborted();
    assertRequestAccount(owner);
    const before = copy(baseline);
    const access = accountAccess(api.user, api.auth.roles);
    const priorWork = api.user?.workPermissions;
    let taskMode = bootstrapTaskMode(section);
    let next = prepared?.data ?? await readBootstrap(section, {signal}, taskMode);
    signal?.throwIfAborted();
    const updatedTaskMode = bootstrapTaskMode(section, next.user, next.roles, next.departmentManagerCoverage||null);
    if (updatedTaskMode !== taskMode) {
      taskMode = updatedTaskMode;
      next = await readBootstrap(section, {signal}, taskMode);
      signal?.throwIfAborted();
    }
    if (!equal(access, accountAccess(next.user, next.roles, next.departmentManagerCoverage||null)) || !Array.isArray(next.loadedResources)) {
      state = copy(next.state);
      taskDataset = taskMode;
      hydratedTaskIds.clear();
      readySections.clear();
      applyBootstrapAccount(next);
      api.initialize();
    } else {
      const resourcePaths = next.loadedResources.map(resource => next.resources[resource].statePath);
      const settingPaths = Object.values(next.settingPaths);
      const applied = new Set();
      for (const path of [...resourcePaths, ...settingPaths]) {
        if (!equal(get(before, path), get(baseline, path)) || !equal(get(state, path), get(baseline, path))) continue;
        const value = get(next.state, path);
        if (value === undefined) continue;
        applied.add(path);
        set(state, path, copy(value));
        set(baseline, path, copy(value));
        if (wanted) set(wanted, path, copy(value));
      }
      if (applied.has('salesTasks')) {
        // A summary is read-only. Never mix it into the editable task collection.
        const waiting = next.state.followUpWaiting || [];
        state.followUpWaiting = copy(waiting);
        baseline.followUpWaiting = copy(waiting);
        if (wanted) wanted.followUpWaiting = copy(waiting);
        taskDataset = taskMode;
        hydratedTaskIds.clear();
        if (prepared && resourcePaths.every(path => applied.has(path))) {
          for (const app of prepared.targets) readySections.set(app, prepared.expires);
        }
      } else if (taskMode === 'omit' && taskDataset === 'all' && !api.isSaving()
        && equal(before.salesTasks, baseline.salesTasks) && equal(baseline.salesTasks, state.salesTasks)) {
        const assigned = window.MoshEmployeeTasks41?.filterMine?.(baseline.salesTasks)
          ?? baseline.salesTasks.filter(task => window.MoshEmployeeTasks41?.isMine?.(task));
        const mine = new Set(assigned);
        const retained = baseline.salesTasks.filter(task => hydratedTaskIds.has(String(task.id)) || mine.has(task));
        state.salesTasks = copy(retained);
        baseline.salesTasks = copy(retained);
        taskDataset = 'omit';
      }
      const priorSettings = api.settings;
      for (const [key, path] of Object.entries(next.settingPaths)) {
        if (!applied.has(path)) next.settings[key] = priorSettings[key];
      }
      applyBootstrapAccount(next);
      customersCatalog = state.customers;
      servicesCatalog = state.services;
      lastSavedStateRaw = JSON.stringify(baseline);
    }
    readySections.set(section, Infinity);
    document.dispatchEvent(new CustomEvent('mosh:refreshed', {detail: {section}}));
    const permissions = api.user?.workPermissions;
    if (owner && !equal(priorWork,permissions)) {
      const changed = [...new Set([...Object.keys(priorWork||{}),...Object.keys(permissions||{})])]
        .filter(app => !equal(priorWork?.[app],permissions?.[app]));
      if (changed.length) document.dispatchEvent(new CustomEvent('mosh:work-manager-changed',{detail:{section,changed}}));
    }
    // Do not immediately repeat a just-finished read. Older snapshots are
    // revalidated by the normal section-enter listener after the page opens.
    return prepared && Date.now() - (prepared.expires - preparationLifetime) >= 5000
      ? {...next, revalidate:true} : next;
  }

  function requestSection(section, navigationOnly) {
    const shared = sectionRequests.get(section);
    if (shared) {
      // A manual refresh or a post-save read must finish even if the user leaves.
      if (!navigationOnly) shared.controller = null;
      return shared.promise;
    }
    const controller = navigationOnly ? new AbortController() : null;
    const request = {controller};
    request.promise = refreshTail.then(() => refreshSection(section, controller?.signal)).finally(() => {
      if (sectionRequests.get(section) === request) sectionRequests.delete(section);
    });
    sectionRequests.set(section, request);
    refreshTail = request.promise.catch(() => {});
    return request.promise;
  }

  // The role change may arrive while a section is loading with the old grants.
  // Read once more after that request, never install a prepared employee snapshot.
  api.refreshWorkManagers = async function () {
    const owner=accountId();
    if (!owner || !ready || sessionBlocked) return;
    discardPreparedDepartments();
    const pending = sectionRequests.get(activeSection());
    if (pending) await pending.promise.catch(() => {});
    assertRequestAccount(owner);
    return api.refresh();
  };

  api.cancelSectionLoad = function (nextSection) {
    if (preparedDepartments && !preparedDepartments.targets.includes(nextSection)) discardPreparedDepartments();
    for (const [section, request] of sectionRequests) {
      if (section === nextSection || !request.controller) continue;
      sectionRequests.delete(section);
      request.controller.abort();
    }
  };

  api.refresh = function ({section = activeSection(), showLoading = false} = {}) {
    discardPreparedDepartments();
    const request = requestSection(section, false);
    const finishLoading = showLoading ? window.MoshPages?.beginLoading?.() : null;
    if (finishLoading) void request.then(finishLoading, finishLoading);
    return request;
  };

  api.sectionPending = section => !(readySections.get(section) > Date.now())
    || (bootstrapTaskMode(section) === 'all' && taskDataset !== 'all')
    || (bootstrapTaskMode(section) === 'omit' && taskDataset === 'all')
    || (bootstrapTaskMode(section) === 'mine' && taskDataset !== 'mine');
  api.ensureSection = section => api.sectionPending(section) ? requestSection(section, true) : Promise.resolve();
  api.saveAccounts = async function (desired) {
    const previous = copy(api.auth);
    for (const kind of ['roles','users']) {
      const old = new Map(previous[kind].map(row => [row.id, row]));
      for (const row of desired[kind]) {
        const prior = old.get(row.id);old.delete(row.id);
        if (equal(prior, row)) continue;
        const omitted = new Set(['_version','createdAt','createdBy','updatedAt','updatedBy','isRoot','protected']);
        if (kind === 'users') ['globalOverrides','moduleOverrides','password','canCreateGeneralTask','generalTaskDefault'].forEach(key => omitted.add(key));
        let saved;
        if (!prior) {
          const payload = Object.fromEntries(Object.entries(row).filter(([key]) => !omitted.has(key)));
          if (kind === 'users' && row.password) payload.password = row.password;
          saved = await api.request('/' + kind, {method:'POST', body:payload});
        } else {
          const payload = {_version: prior._version};
          for (const [key, value] of Object.entries(row)) if (!omitted.has(key) && !equal(prior[key], value)) payload[key] = value;
          saved = prior;
          if (Object.keys(payload).length > 1) saved = await api.request('/' + kind + '/' + encodeURIComponent(row.id), {method:'PATCH', body:payload});
        }
        if (kind === 'users' && prior && row.password) {
          saved = await api.request('/users/' + encodeURIComponent(row.id) + '/password', {method:'POST', body:{password:row.password,password_confirmation:row.password,_version:saved._version}});
        }
        if (kind === 'users' && (!equal(prior?.globalOverrides || {},row.globalOverrides || {}) || !equal(prior?.moduleOverrides || {},row.moduleOverrides || {}))) {
          saved = await api.request('/users/' + encodeURIComponent(saved.id) + '/permissions', {method:'PUT', body:{_version:saved._version,globalOverrides:row.globalOverrides||{},moduleOverrides:row.moduleOverrides||{}}});
        }
        Object.assign(row,saved); delete row.password;
      }
      for (const row of old.values()) await api.request('/' + kind + '/' + encodeURIComponent(row.id), {method:'DELETE', body:{_version:row._version}});
    }
    if (!equal(previous.security,desired.security)) {
      const security = {};
      for (const [key, value] of Object.entries(desired.security)) if (!equal(previous.security[key], value)) security[key] = value;
      desired.security = await api.request('/auth/security', {method:'PATCH',body:security});
    }
    api.auth = copy(desired);
    if (api.user) api.user = api.auth.users.find(user => user.id === api.user.id) || api.user;
    return api.auth;
  };
  api.upload = async function (record) {
    const form = new FormData();form.append('file',record.blob,record.name || 'attachment');form.append('key',record.key);form.append('kind',record.kind || 'file');
    const result = await api.request('/files',{method:'POST',body:form});return result.key;
  };
  api.file = async function (key) {
    const path='/files/'+encodeURIComponent(key); const meta=await api.request(path);const blob=await api.request(path+'/content',{binary:true});return {...meta,blob};
  };
  api.removeFile = async key => {
    if (!key) return;
    // Existing editors remove a binary before saving its attachment-list change.
    // Defer that delete until the record update has actually committed.
    const referenced = value => value && typeof value==='object' && Object.entries(value).some(([field,v]) => (['key','storageKey','fileKey','attachmentKey'].includes(field)&&v===key)||referenced(v));
    if (referenced(baseline)) {pendingFileRemovals.add(key);return;}
    try {await api.request('/files/'+encodeURIComponent(key),{method:'DELETE'});}
    catch (error) {if(error.status===409)pendingFileRemovals.add(key);else throw error;}
  };
  api.undo = async function () {
    await api.flush();const id=api.transactions.at(-1);if (!id) return;
    const response=await api.request('/transactions/'+encodeURIComponent(id)+'/undo',{method:'POST',headers:{'Idempotency-Key':crypto.randomUUID()},body:{}});
    for(const change of response.changes){mergeChange(state,change);mergeChange(baseline,change);}api.transactions.pop();
    document.dispatchEvent(new CustomEvent('mosh:refreshed'));
  };
  // These commands can queue work or await preparation before their first HTTP request.
  if (window.MoshActionGuard) {
    for (const name of ['save', 'commitTask', 'commitWorkdesk', 'resolveWorkdesk', 'updateCustomer',
      'createService', 'reserveTaskIds', 'acknowledgeAnnouncement', 'saveAccounts', 'undo', 'refresh', 'ensureSection']) {
      const command = api[name];
      api[name] = (...args) => window.MoshActionGuard.observe(command(...args));
    }
  }
  window.addEventListener('beforeunload',event=>{if(pending || taskPending || workdeskUncertain || api.hasRetainedDraft()){event.preventDefault();event.returnValue='';}});
})();
// Convert append-only audit entries to the original archive renderer's input shape.
MoshApi.archiveEntry = function (entry) {
  const area=entry.changedAreas?.[0]||entry.resource||'systemSettings';
  return {...entry,timestamp:entry.at,userName:entry.user,username:entry.user,
    beforeState:{[area]:entry.before&&Object.keys(entry.before).length?[entry.before]:[]},
    afterState:{[area]:entry.after&&Object.keys(entry.after).length?[entry.after]:[]}};
};
