(function () {
  'use strict';
  const E = v => typeof esc === 'function' ? esc(v == null ? '' : String(v)) : String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const api = () => window.MoshApi;
  const can = permission => window.MoshAuth37?.can(permission) === true;
  const canReadStatus = () => ['zktecoStatus', 'zktecoDeviceDetails', 'zktecoSyncActivity', 'zktecoUnmapped', 'zktecoRetry', 'zktecoErrors', 'zktecoReconciliation'].some(can);
  const canOpen = () => canReadStatus() || can('zktecoMappings') || can('zktecoMappingActions') || can('zktecoRawAudit');
  let root = null, employees = [], filter = 'unmapped', page = 1, generation = 0;
  let data = { status: null, mappings: [], events: [], eventsError: null, pagination: { currentPage: 1, lastPage: 1, total: 0, from: 0, to: 0 } };

  const fmt = v => { if (!v) return '—'; const d = new Date(v); return Number.isNaN(d.getTime()) ? E(v) : d.toLocaleString((window.MoshLanguage?.locale('ar-SY') ?? 'ar-SY')) };
  const employeeById = id => employees.find(x => String(x.id) === String(id));
  const labelEmployee = id => { if (!id) return '—'; const p = employeeById(id); return p ? `${p.name || p.employeeNo || p.id} (${p.employeeNo || p.id})` : id };
  const mappingFor = (enroll, deviceId) => data.mappings.find(m => m?.active && String(m.enrollment_number ?? '') === String(enroll ?? '') && (!deviceId || String(m.device_id ?? '') === String(deviceId))) || null;
  const effectiveEmployee = e => e?.employee_id ? { employeeId: e.employee_id, historical: false } : (mappingFor(e?.enrollment_number, e?.device_id) ? { employeeId: mappingFor(e.enrollment_number, e.device_id).employee_id, historical: true } : null);

  function ensure() {
    if (root) return root;
    root = document.createElement('div'); root.id = 'moshZktecoAdmin';
    root.innerHTML = '<div class="zk-backdrop"></div><section class="zk-modal"><header><div><h2><span data-mosh-language-label="ZKTeco — Fingerprint Attendance"><span data-mosh-arabic-source>ZKTeco — الحضور بالبصمة</span></span></h2><div class="muted"><span data-mosh-language-label="Manage device mappings, unmapped events, and integration status."><span data-mosh-arabic-source>إدارة الربط، الأحداث غير المربوطة، وحالة التكامل.</span></span></div></div><button class="btn" data-close><span data-mosh-language-label="Close"><span data-mosh-arabic-source>إغلاق</span></span></button></header><div class="zk-body"></div></section>';
    const s = document.createElement('style'); s.textContent = `
 #moshZktecoAdmin{position:fixed;inset:0;z-index:100000;display:none}#moshZktecoAdmin.show{display:block}.zk-backdrop{position:absolute;inset:0;background:rgba(0,0,0,.62)}
 .zk-modal{position:absolute;inset:4vh 4vw;background:var(--panel,#171717);border:1px solid var(--line,#444);border-radius:16px;overflow:auto;color:var(--text,#eee);padding:18px}
 .zk-modal header{display:flex;justify-content:space-between;gap:16px;align-items:flex-start;position:sticky;top:-18px;background:var(--panel,#171717);padding:18px 0 12px;z-index:2}.zk-modal h2{margin:0 0 5px}
 .zk-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;margin:12px 0}.zk-card,.zk-section{border:1px solid var(--line,#444);border-radius:12px;padding:12px;background:var(--panel2,#202020)}
 .zk-card b{display:block;font-size:22px;margin-top:5px}.zk-section{margin-top:12px}.zk-table{width:100%;border-collapse:collapse}.zk-table th,.zk-table td{padding:8px;border-bottom:1px solid var(--line,#444);text-align:right;vertical-align:top}
 .zk-actions{display:flex;gap:8px;flex-wrap:wrap;align-items:end}.zk-actions .field{min-width:190px}.zk-badge{display:inline-block;padding:3px 7px;border-radius:999px;border:1px solid var(--line,#555);font-size:12px}
 .zk-ready{color:#8fd9a8;font-size:12px;margin-top:5px}.zk-unmapped{color:#e6c46c;font-size:12px;margin-top:5px}.zk-error{white-space:pre-wrap;color:#ffb3b3}.zk-pager{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:12px}.zk-pager-actions{display:flex;gap:8px}
 .zk-enrollment-link{border:0;background:transparent;color:inherit;cursor:pointer;text-decoration:underline;text-underline-offset:3px;padding:0;font:inherit}.zk-modal button:disabled{opacity:.45;cursor:not-allowed}`;
    document.head.appendChild(s); document.body.appendChild(root);
    root.querySelector('[data-close]').onclick = close; root.querySelector('.zk-backdrop').onclick = close; return root;
  }
  function close() {
    generation++;
    root?.classList.remove('show');
    root?.querySelector('.zk-body')?.replaceChildren();
    employees = [];
    data = { status: null, mappings: [], events: [], pagination: { currentPage: 1, lastPage: 1, total: 0, from: 0, to: 0 } };
    filter = 'unmapped';
    page = 1;
  }
  async function request(path, options) { return api().request('/zkteco' + path, options) }
  async function loadEmployees() {
    try {
      const list = await api().listAll('employees');
      return Array.isArray(list) ? list.sort((a, b) => String(a.name || a.employeeNo || a.id || '').localeCompare(String(b.name || b.employeeNo || b.id || ''), 'ar')) : [];
    } catch (error) {
      console.error('Unable to load MOSH employees for ZKTeco:', error);
      return [];
    }
  }
  function parseEvents(r) {
    const p = r?.data && !Array.isArray(r.data) ? r.data : null;
    if (p) { data.events = Array.isArray(p.data) ? p.data : []; data.pagination = { currentPage: +p.current_page || page, lastPage: +p.last_page || 1, total: +p.total || 0, from: +p.from || 0, to: +p.to || 0 }; page = data.pagination.currentPage; return }
    data.events = Array.isArray(r?.data) ? r.data : Array.isArray(r) ? r : []; data.pagination = { currentPage: 1, lastPage: 1, total: data.events.length, from: data.events.length ? 1 : 0, to: data.events.length }; page = 1;
  }
  async function load() {
    if (!root?.classList.contains('show') || !canOpen()) return;
    const ticket = ++generation;
    const owner = api()?.user?.id;
    const body = root.querySelector('.zk-body');
    body.innerHTML = '<div class="muted"><span data-mosh-language-label="Loading ZKTeco data..."><span data-mosh-arabic-source>جارٍ تحميل بيانات ZKTeco...</span></span></div>';
    const filters = availableEventFilters();
    if (filters.length && !filters.some(([value]) => value === filter)) { filter = filters[0][0]; page = 1; }
    const [directory, status, mappings, events] = await Promise.all([
      can('zktecoMappings') || can('zktecoMappingActions') || filters.length ? loadEmployees() : [],
      canReadStatus() ? request('/status', { cache: 'no-store' }).catch(__error => ({ __error })) : null,
      can('zktecoMappings') ? request('/mappings', { cache: 'no-store' }).catch(__error => ({ __error })) : [],
      filters.length ? request(`/events?status=${encodeURIComponent(filter)}&perPage=50&page=${encodeURIComponent(page)}`, { envelope: true, cache: 'no-store' }).catch(__error => ({ __error })) : null
    ]);
    if (ticket !== generation || owner !== api()?.user?.id || !canOpen()) return;
    employees = directory;
    data.status = status;
    data.mappings = Array.isArray(mappings) ? mappings : [];
    data.mappingsError = mappings?.__error ?? null;
    data.eventsError = events?.__error ?? null;
    parseEvents(data.eventsError ? null : events);
    render();
  }
  const device = () => data.status?.devices?.[0] || data.status?.deviceDetails?.[0] || null;
  const label = (arabic, english) => window.MoshLanguage?.markup(arabic, english) ?? E(arabic);
  const optionLabel = (arabic, english) => window.MoshLanguage?.translatedAttributes('label', arabic, null, english) ?? '';
  const eventFilters = [['unmapped', 'غير مربوطة', 'Unmapped'], ['error', 'أخطاء', 'Errors'], ['pending', 'معلّقة', 'Pending'], ['processed', 'معالجة', 'Processed']];
  const eventPermissions = { unmapped: 'zktecoUnmapped', error: 'zktecoErrors', pending: 'zktecoRetry' };
  const availableEventFilters = () => eventFilters.filter(([status]) => can('zktecoRawAudit') || (eventPermissions[status] && can(eventPermissions[status])));
  const eventStatus = status => { const entry = eventFilters.find(([value]) => value === status); return entry ? label(entry[1], entry[2]) : E(status) };
  const deviceStatus = status => status === 'online' ? label('متصل', 'Online') : status === 'offline' ? label('غير متصل', 'Offline') : status && status !== 'unknown' ? E(status) : label('غير معروف', 'Unknown');
  const employeeOptionLabel = p => {
    const department = p.department && window.MoshLanguage?.english(p.department);
    const name = p.name || p.employeeNo || p.id, number = p.employeeNo || p.id;
    return department ? optionLabel('', name + ' — ' + number + ' — ' + department) : '';
  };
  const filterOptions = () => availableEventFilters().map(([value, arabic, english]) => '<option value="' + value + '"' + (filter === value ? ' selected' : '') + optionLabel(arabic, english) + '>' + E(arabic) + '</option>').join('');
  function employeeOptions() { return '<option value="" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Select employee...&quot;]}">اختر الموظف...</option>' + employees.map(p => `<option value="${E(p.id)}"${employeeOptionLabel(p)}>${E(p.name || p.employeeNo || p.id)} — ${E(p.employeeNo || p.id)}${p.department ? ' — ' + E(p.department) : ''}</option>`).join('') }
  function eventEmployee(e) { const x = effectiveEmployee(e); if (!x) return '<span>—</span><div class="zk-unmapped"><span data-mosh-language-label="No Current Mapping"><span data-mosh-arabic-source>لا يوجد ربط حالي</span></span></div>'; const l = E(labelEmployee(x.employeeId)); return !e.employee_id && x.historical ? `${l}<div class="zk-ready"><span data-mosh-language-label="Mapping Is Available"><span data-mosh-arabic-source>الربط متوفر الآن</span></span></div>` : l }
  function replayCell(e) { if (!can('zktecoMappingActions') || !['unmapped', 'error'].includes(e.processing_status)) return ''; if (!effectiveEmployee(e)) return '<button class="btn" disabled><span data-mosh-language-label="Reprocess"><span data-mosh-arabic-source>إعادة معالجة</span></span></button><div class="zk-unmapped"><span data-mosh-language-label="Map the employee first"><span data-mosh-arabic-source>اربط الموظف أولاً</span></span></div>'; return `<button class="btn" data-replay="${E(e.id)}"><span data-mosh-language-label="Reprocess"><span data-mosh-arabic-source>إعادة معالجة</span></span></button><div class="zk-ready"><span data-mosh-language-label="Ready to Reprocess"><span data-mosh-arabic-source>جاهز لإعادة المعالجة</span></span></div>` }
  function pager() { const p = data.pagination; if (!p.total) return ''; return `<div class="zk-pager"><div class="muted">${E(p.from)}–${E(p.to)} <span data-mosh-language-label="From"><span data-mosh-arabic-source>من</span></span> ${E(p.total)} <span data-mosh-language-label="Page"><span data-mosh-arabic-source>· الصفحة</span></span> ${E(p.currentPage)} <span data-mosh-language-label="From"><span data-mosh-arabic-source>من</span></span> ${E(p.lastPage)}</div><div class="zk-pager-actions"><button class="btn" id="zkPrev" ${p.currentPage <= 1 ? 'disabled' : ''}><span data-mosh-language-label="Previous"><span data-mosh-arabic-source>السابق</span></span></button><button class="btn" id="zkNext" ${p.currentPage >= p.lastPage ? 'disabled' : ''}><span data-mosh-language-label="Next"><span data-mosh-arabic-source>التالي</span></span></button></div></div>` }

  function render() {
    const body = ensure().querySelector('.zk-body'), d = device(), se = data.status?.__error;
    const canMap = can('zktecoMappingActions'), canViewMappings = can('zktecoMappings');
    body.innerHTML = `
 ${!canReadStatus() ? '' : se ? `<div class="zk-error"><span data-mosh-language-label="Could not load the device status:"><span data-mosh-arabic-source>تعذر تحميل الحالة:</span></span> ${E(se.message)}</div>` : `<div class="zk-grid"><div class="zk-card"><span data-mosh-language-label="Device Status"><span data-mosh-arabic-source>حالة الجهاز</span></span><b>${deviceStatus(d?.status)}</b><span class="muted"><span data-mosh-language-label="Last appearance:"><span data-mosh-arabic-source>آخر ظهور:</span></span> ${fmt(d?.last_seen_at)}</span></div><div class="zk-card"><span data-mosh-language-label="Unmapped"><span data-mosh-arabic-source>غير مربوط</span></span><b>${E(data.status?.unmappedCount ?? '—')}</b></div>${can('zktecoRetry') ? `<div class="zk-card"><span data-mosh-language-label="Pending"><span data-mosh-arabic-source>معلّق</span></span><b>${E(data.status?.pendingCount ?? '—')}</b></div>` : ''}${can('zktecoErrors') ? `<div class="zk-card"><span data-mosh-language-label="Errors"><span data-mosh-arabic-source>أخطاء</span></span><b>${E(data.status?.errorCount ?? '—')}</b></div>` : ''}</div>`}
 ${canViewMappings || canMap ? `<div class="zk-section"><h3>${label('أرقام البصمات المرتبطة','Employee Fingerprint Mappings')}</h3>${canMap ? `<div class="zk-actions"><div class="field"><label><span data-mosh-language-label="Employee"><span data-mosh-arabic-source>الموظف</span></span></label><select id="zkEmployee">${employeeOptions()}</select></div><div class="field"><label><span data-mosh-language-label="Enrollment Number"><span data-mosh-arabic-source>رقم التسجيل</span></span></label><input id="zkEnrollment" inputmode="numeric" autocomplete="off" placeholder="82"></div><button class="btn primary" id="zkMap"><span data-mosh-language-label="Save Mapping"><span data-mosh-arabic-source>حفظ الربط</span></span></button></div>` : ''}
 ${data.mappingsError ? `<div class="zk-error">${E(data.mappingsError.message)}</div>` : canViewMappings ? `<div style="overflow:auto;margin-top:10px"><table class="zk-table"><thead><tr><th><span data-mosh-language-label="Device"><span data-mosh-arabic-source>الجهاز</span></span></th><th><span data-mosh-language-label="Enrollment Number"><span data-mosh-arabic-source>رقم التسجيل</span></span></th><th><span data-mosh-language-label="Employee"><span data-mosh-arabic-source>الموظف</span></span></th><th><span data-mosh-language-label="Active"><span data-mosh-arabic-source>نشط</span></span></th></tr></thead><tbody>${data.mappings.length ? data.mappings.map(m => `<tr><td>${E(m.device_id)}</td><td>${E(m.enrollment_number)}</td><td>${E(labelEmployee(m.employee_id))}</td><td>${(window.MoshLanguage?window.MoshLanguage.uiHtml(((m.active)?(window.MoshLanguage.uiCaption('نعم',"Yes")):(window.MoshLanguage.uiCaption('لا',"No")))):(m.active ? 'نعم' : 'لا'))}</td></tr>`).join('') : '<tr><td colspan="4" class="muted"><span data-mosh-language-label="There are no mappings."><span data-mosh-arabic-source>لا توجد روابط.</span></span></td></tr>'}</tbody></table></div>` : ''}</div>` : ''}
 ${availableEventFilters().length ? `<div class="zk-section"><div class="zk-actions"><h3 style="margin:0 auto 0 0"><span data-mosh-language-label="Device Events"><span data-mosh-arabic-source>أحداث الجهاز</span></span></h3><select id="zkFilter">${filterOptions()}</select><button class="btn" id="zkRefresh"><span data-mosh-language-label="Refresh"><span data-mosh-arabic-source>تحديث</span></span></button></div>
 ${data.eventsError ? `<div class="zk-error">${E(data.eventsError.message)}</div>` : ''}
 <div style="overflow:auto;margin-top:10px"><table class="zk-table"><thead><tr><th><span data-mosh-language-label="Time"><span data-mosh-arabic-source>الوقت</span></span></th><th><span data-mosh-language-label="Enrollment"><span data-mosh-arabic-source>التسجيل</span></span></th><th><span data-mosh-language-label="Employee"><span data-mosh-arabic-source>الموظف</span></span></th><th><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة</span></span></th><th><span data-mosh-language-label="Source"><span data-mosh-arabic-source>المصدر</span></span></th><th></th></tr></thead><tbody>${data.events.length ? data.events.map(e => `<tr><td>${fmt(e.device_time)}</td><td>${canMap ? `<button class="zk-enrollment-link" data-enrollment="${E(e.enrollment_number)}">${E(e.enrollment_number)}</button>` : E(e.enrollment_number)}</td><td>${eventEmployee(e)}</td><td><span class="zk-badge">${eventStatus(e.processing_status)}</span>${e.ignore_reason ? `<div class="muted">${e.ignore_reason === 'repeat_within_60_seconds' ? label('تكرار خلال 60 ثانية', 'Repeated within 60 seconds') : E(e.ignore_reason)}</div>` : ''}</td><td>${E(e.source)}</td><td>${replayCell(e)}</td></tr>`).join('') : '<tr><td colspan="6" class="muted"><span data-mosh-language-label="No events match this filter."><span data-mosh-arabic-source>لا توجد أحداث ضمن هذا الفلتر.</span></span></td></tr>'}</tbody></table></div>${pager()}</div>` : ''}`;

    body.querySelector('#zkRefresh')?.addEventListener('click', load);
    body.querySelector('#zkFilter')?.addEventListener('change', e => { filter = e.target.value; page = 1; load() });
    body.querySelector('#zkMap')?.addEventListener('click', map);
    body.querySelector('#zkPrev')?.addEventListener('click', () => { if (page > 1) { page--; load() } });
    body.querySelector('#zkNext')?.addEventListener('click', () => { if (page < data.pagination.lastPage) { page++; load() } });
    body.querySelectorAll('[data-replay]').forEach(b => b.addEventListener('click', () => replay(b.dataset.replay)));
    body.querySelectorAll('[data-enrollment]').forEach(b => b.addEventListener('click', () => { const i = document.getElementById('zkEnrollment'); if (i) { i.value = b.dataset.enrollment || ''; i.focus(); i.scrollIntoView({ block: 'center', behavior: 'smooth' }) } }));
  }

  async function map() {
    if (!can('zktecoMappingActions')) return;
    const employeeId = document.getElementById('zkEmployee')?.value, enrollmentNumber = String(document.getElementById('zkEnrollment')?.value || '').trim(), deviceId = device()?.id || 'zkteco-primary';
    if (!employeeId || !enrollmentNumber) { alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('اختر الموظف وأدخل رقم التسجيل.'))??(window.MoshLanguage.uiCaption('اختر الموظف وأدخل رقم التسجيل.',"Select an employee and enter their enrollment number.")))):(window.MoshLanguage?.english('اختر الموظف وأدخل رقم التسجيل.') ?? 'اختر الموظف وأدخل رقم التسجيل.')))); return }
    try { await request('/mappings', { method: 'POST', body: { deviceId, employeeId, enrollmentNumber } }); await api().refresh().catch(() => { }); if (typeof toast === 'function') toast('تم حفظ ربط ZKTeco.'); page = 1; await load() } catch (e) { api().showError(e) }
  }

  async function replay(id) {
    if (!can('zktecoMappingActions')) return;
    const event = data.events.find(e => String(e.id) === String(id)); if (!event) return;
    const x = effectiveEmployee(event); if (!x) { alert(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('يجب ربط رقم التسجيل بموظف قبل إعادة معالجة الحدث.'))??(window.MoshLanguage.uiCaption('يجب ربط رقم التسجيل بموظف قبل إعادة معالجة الحدث.',"Link the enrollment number to an employee before reprocessing the event.")))):(window.MoshLanguage?.english('يجب ربط رقم التسجيل بموظف قبل إعادة معالجة الحدث.') ?? 'يجب ربط رقم التسجيل بموظف قبل إعادة معالجة الحدث.')))); return }
    if (!confirm((window.MoshLanguage?window.MoshLanguage.uiPlain(window.MoshLanguage.uiTemplate(["إعادة معالجة الحدث للموظف ","؟"],"Reprocess the event for [MOSH0]?",[(labelEmployee(x.employeeId))])):(`إعادة معالجة الحدث للموظف ${labelEmployee(x.employeeId)}؟`)))) return;
    try { await request('/events/' + encodeURIComponent(id) + '/replay', { method: 'POST', body: {} }); if (typeof toast === 'function') toast('تمت إعادة معالجة الحدث.'); await api().refresh().catch(() => { }); await load() } catch (e) { api().showError(e) }
  }

  async function open() {
    if (!canOpen()) return false;
    ensure().classList.add('show');
    await load();
    return true;
  }
  window.MoshZktecoAdmin = { open, close, refresh: load, canOpen };

  function installEmployeeButton() {
    const hrApp = document.getElementById('hrApp');
    const existing = document.getElementById('moshZktecoAdminButton');
    if (!canOpen()) { existing?.remove(); if (root?.classList.contains('show')) close(); return; }
    if (!hrApp || existing) return;
    const head = [...hrApp.querySelectorAll('.h13-page-head')].find(h => h.querySelector('h2')?.textContent.trim() === 'الموظفون'); if (!head) return;
    const actions = head.querySelector('.mv-page-actions') || head;
    const b = document.createElement('button'); b.id = 'moshZktecoAdminButton'; b.type = 'button'; b.className = 'h13-btn'; b.textContent = 'ZKTeco'; b.onclick = e => { e.preventDefault(); e.stopPropagation(); open() }; actions.append(b);
  }
  const hrApp = document.getElementById('hrApp');
  if (hrApp) new MutationObserver(installEmployeeButton).observe(hrApp, { childList: true, subtree: true });
  for (const event of ['mosh:ui-ready', 'mosh:permissions-applied', 'mosh:refreshed']) document.addEventListener(event, installEmployeeButton);
  for (const event of ['mosh:logout-complete', 'mosh:session-expired']) document.addEventListener(event, () => { close(); document.getElementById('moshZktecoAdminButton')?.remove(); });
  installEmployeeButton();
})();