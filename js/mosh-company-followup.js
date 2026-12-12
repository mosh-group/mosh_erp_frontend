(function () {
  'use strict';

  const endpoint = '/company-followup';
  const sectionId = 'moshCompanyFollowupApp';
  const entryId = 'moshCompanyFollowupEntry';
  const pageSize = 25;
  const labels = {
    companies: 'متابعة الشركات',
    tasks: 'متابعة المهام',
    total: 'إجمالي المهام',
    bundles: 'باقات العملاء',
  };
  const sheetLabels = {tasks: 'Task followup', total: 'Task total', bundles: 'Client Bundles'};
  const monthNames = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  const ui = () => window.Mosh34;
  const workbook = () => window.MoshCompanyFollowupWorkbook;
  const account = () => window.MoshApi?.user;
  const allowed = () => account()?.canAccessCompanyFollowup === true;
  const esc = value => ui().E(value);
  const report = kind => kind === 'total' || kind === 'bundles';
  const monthly = kind => kind === 'companies' || kind === 'bundles';
  const companyKeys = new Set(['client', 'bundleTarget', 'reelTarget', 'postTarget']);
  const sharedColumns = new Set(['Client', 'باقة العميل', 'ريلات العميل', 'بوستات', 'Extra Count']);
  const filled = value => String(value ?? '').trim() !== '';
  const periodMonth = view => monthly(view.kind) ? view.month : 0;
  const path = view => endpoint + '/' + view.year + '/' + periodMonth(view);
  const button = (text, action, attrs = '') => '<button type="button" class="btn r35-ui-navigation" data-cf="' +
    action + '" ' + attrs + '>' + esc(text) + '</button>';
  let current = null;

  function dateNow() {
    const now = new Date(window.MoshApi?.serverNow?.() ?? Date.now());
    const parts = new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Damascus', year: 'numeric', month: 'numeric'}).formatToParts(now);
    return {year: Number(parts.find(part => part.type === 'year').value), month: Number(parts.find(part => part.type === 'month').value)};
  }

  function isCurrent(view) {
    if (view !== current || !view.node.classList.contains('active') || !allowed()) return false;
    try { ui().guard(view.session); return true; } catch (_) { return false; }
  }

  function setStatus(view, text, failure = false) {
    view.status.textContent = text;
    view.status.classList.toggle('is-error', failure);
  }

  function canLeave(view) {
    if (view.busy && view.busy !== 'load') return false;
    return !view.dirty || window.confirm('في تعديلات غير محفوظة. تتركها وتتابع؟');
  }

  function reset() {
    const view = current;
    current = null;
    view?.node.remove();
  }

  function syncEntry() {
    if (current && !isCurrent(current)) reset();
    const existing = document.getElementById(entryId);
    if (!allowed()) { existing?.remove(); return; }
    if (existing || !ui() || !workbook()) return;
    const host = document.querySelector('#employeeSpaceV11 .es11-header-tools');
    if (!host) return;
    const entry = document.createElement('button');
    entry.type = 'button';
    entry.id = entryId;
    entry.className = 'es11-button r35-ui-navigation';
    entry.textContent = 'متابعة الشركات';
    entry.onclick = open;
    host.append(entry);
  }

  function open() {
    if (!allowed() || !ui() || !workbook()) return false;
    if (current && isCurrent(current)) return true;
    reset();
    const dashboard = document.getElementById('dashboardApp');
    if (!dashboard?.parentElement) return false;
    const node = document.createElement('section');
    node.id = sectionId;
    node.className = 'view active cf-page';
    node.dir = 'rtl';
    node.setAttribute('aria-labelledby', 'company-followup-heading');
    node.innerHTML = '<header class="cf-header"><h1 id="company-followup-heading" tabindex="-1">متابعة الشركات</h1>' +
      button('رجوع للوحة الرئيسية', 'back') + '</header><nav class="cf-tabs" aria-label="تبويبات متابعة الشركات"></nav>' +
      '<div data-cf-controls></div><p data-cf-status role="status"></p><div data-cf-table></div>' +
      '<input data-cf-file type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden>';
    document.querySelectorAll('.view.active').forEach(section => section.classList.remove('active'));
    dashboard.after(node);
    const breadcrumb = document.getElementById('crumb');
    if (breadcrumb) breadcrumb.textContent = 'متابعة الشركات';
    const view = current = {
      ...dateNow(), node, session: ui().snapshot(), status: node.querySelector('[data-cf-status]'),
      kind: 'tasks', page: 1, query: '', filters: {}, editing: false, dirty: false, periods: [], epoch: 0,
      holder: {},
    };
    node.addEventListener('click', event => click(view, event));
    node.addEventListener('input', event => input(view, event.target));
    node.addEventListener('change', event => change(view, event.target));
    node.querySelector('h1').focus();
    window.scrollTo(0, 0);
    void load(view);
    void loadPeriods(view);
    return true;
  }

  async function load(view) {
    const epoch = ++view.epoch;
    view.busy = 'load';
    view.record = null;
    view.draft = [];
    view.holder = {};
    view.editing = view.dirty = false;
    view.query = '';
    view.filters = {};
    view.page = 1;
    setStatus(view, 'جارٍ تحميل الجدول…');
    render(view);
    try {
      const record = await ui().request(path(view), {cache: 'no-store'}, view.session);
      if (!isCurrent(view) || epoch !== view.epoch) return;
      view.record = record;
      setStatus(view, '');
    } catch (error) {
      if (isCurrent(view) && epoch === view.epoch) setStatus(view, error.message, true);
    } finally {
      if (isCurrent(view) && epoch === view.epoch) { view.busy = ''; render(view); }
    }
  }

  async function loadPeriods(view) {
    try {
      const result = await ui().request(endpoint + '/periods', {cache: 'no-store'}, view.session);
      if (!isCurrent(view)) return;
      view.periods = result.items;
      renderSavedPeriods(view);
    } catch (_) {
      if (isCurrent(view) && !view.status.textContent) setStatus(view, 'تعذّر تحميل قائمة الجداول المحفوظة.', true);
    }
  }

  function choose(view, kind, month = view.month, year = view.year) {
    if (view.kind === kind && view.year === year && view.month === month) return;
    if (!canLeave(view)) { renderControls(view); return; }
    view.kind = kind;
    view.month = month;
    view.year = year;
    void load(view);
  }

  function renderSavedPeriods(view) {
    const select = view.node.querySelector('[data-cf-period]');
    if (!select) return;
    select.innerHTML = '<option value="">اختاري جدولاً</option>' + view.periods.map(item => {
      const label = item.month ? monthNames[item.month - 1] + ' ' + item.year : labels.tasks + ' ' + item.year;
      const value = item.year + '/' + item.month;
      return '<option value="' + esc(value) + '"' +
        (item.year === view.year && item.month === periodMonth(view) ? ' selected' : '') + '>' + esc(label) + '</option>';
    }).join('');
  }

  function renderControls(view) {
    const tabs = view.node.querySelector('.cf-tabs');
    const writeBusy = view.busy && view.busy !== 'load' ? 'disabled' : '';
    const select = (kind, title) => button(title, kind, 'aria-pressed="' + (view.kind === kind) + '" ' + writeBusy);
    tabs.innerHTML = ['total', 'tasks', 'bundles'].map(kind => select(kind, labels[kind] + ' · ' + sheetLabels[kind])).join('') +
      monthNames.map((name, i) => button(name, 'month', 'data-month="' + (i + 1) +
        '" aria-pressed="' + (view.kind === 'companies' && view.month === i + 1) + '" ' + writeBusy)).join('');

    const disabled = view.busy || !view.record ? 'disabled' : '';
    const year = '<label>السنة <input type="number" min="1" max="9999" step="1" data-cf-year value="' + view.year + '" ' + writeBusy + '></label>';
    const saved = '<label>الجداول المحفوظة <select data-cf-period ' + writeBusy + '></select></label>';
    const source = report(view.kind)
      ? button(view.kind === 'total' ? 'فتح جدول متابعة المهام' : 'فتح جدول نوفمبر', 'source', writeBusy)
      : view.editing
        ? button('حفظ الجدول', 'save', disabled) + button('إلغاء التعديل', 'cancel', disabled) + button('إضافة سطر', 'add', disabled)
        : button('تعديل', 'edit', disabled) + button('حذف الجدول', 'delete', view.busy || !view.record?.version || view.record?.deleted ? 'disabled' : '');
    const transfer = '<div class="cf-actions">' + source + (report(view.kind) ? '' : button('استيراد Excel', 'import', disabled)) +
      button('تصدير Excel', 'export', disabled) + button('تحديث', 'refresh', writeBusy) + '</div>';
    view.node.querySelector('[data-cf-controls]').innerHTML = '<div class="cf-controls"><h2>' +
      esc(labels[view.kind] + (monthly(view.kind) ? ' · ' + monthNames[view.month - 1] : '')) + '</h2>' + transfer + '</div>' +
      '<div class="cf-controls cf-fields">' + year + saved +
      '<label>بحث في الجدول <input type="search" data-cf-search value="' + esc(view.query) + '" ' + disabled + '></label>' +
      '<div class="cf-controls cf-filters" data-cf-filters></div></div>';
    renderSavedPeriods(view);
  }

  function filterColumns(view, columns) {
    const choices = [
      ['client', 'العميل', ['Client', 'Client Name']],
      ['employee', 'الموظف', ['EMP Name']],
      ['section', 'القسم', ['Section']],
    ];
    return choices.flatMap(([key, label, headers]) => {
      if (view.kind === 'total' && key === 'client') return [];
      const index = columns.findIndex(column => headers.includes(column));
      return index < 0 ? [] : [{key, label, index}];
    });
  }

  function renderFilters(view, columns, entries) {
    const host = view.node.querySelector('[data-cf-filters]');
    host.innerHTML = columns.map(({key, label}) => {
      const options = [...new Set(entries.map(row => row.filters[key]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ar'));
      if (!options.includes(view.filters[key])) delete view.filters[key];
      return options.length ? '<label>' + esc(label) + '<select data-cf-filter="' + key + '"><option value="">الكل</option>' +
        options.map(option => '<option value="' + esc(option) + '"' + (view.filters[key] === option ? ' selected' : '') + '>' +
          esc(option) + '</option>').join('') + '</select></label>' : '';
    }).join('');
  }

  function editorCell(view, field, value, index, column) {
    const attrs = ' data-cf-cell data-row="' + index + '" data-column="' + column +
      '" aria-label="' + esc(field.label) + '" ';
    if (field.type === 'select' && field.options?.length) {
      const variants = new Set([value, ...field.options].filter(Boolean));
      return '<select' + attrs + '><option value=""></option>' + Array.from(variants, option =>
        '<option value="' + esc(option) + '"' + (option === value ? ' selected' : '') + '>' + esc(option) + '</option>').join('') + '</select>';
    }
    if (field.key === 'notes') return '<textarea rows="1" maxlength="3000"' + attrs + '>' + esc(value) + '</textarea>';
    const dateTime = field.type === 'date' && value ? Date.parse(value + 'T00:00:00Z') : NaN;
    const validDate = !value || (Number.isFinite(dateTime) && new Date(dateTime).toISOString().slice(0, 10) === value);
    const type = field.type === 'number' ? 'number' : field.type === 'date' && validDate ? 'date' : 'text';
    const suggestions = view.suggestions?.get(field.key);
    const list = suggestions?.length ? ' list="company-followup-' + esc(field.key) + '"' : '';
    return '<input type="' + type + '"' + attrs + 'value="' + esc(value) + '"' +
      (type === 'number' ? ' min="0" step="1"' : ' maxlength="3000"') + list + '>';
  }

  function reportCharts(kind, entries) {
    if (!entries.length || !report(kind)) return '';
    if (kind === 'total') {
      const sections = new Map();
      for (const {cells: [section, employee, count]} of entries) {
        if (!sections.has(section)) sections.set(section, []);
        sections.get(section).push([employee, Number(count)]);
      }
      const charts = Array.from(sections, ([section, counts]) => {
        const max = Math.max(1, ...counts.map(([, count]) => count));
        return '<figure class="cf-chart"><figcaption>' + esc(section) + '</figcaption>' +
          counts.map(([employee, count]) => '<div class="cf-bar"><span>' + esc(employee || 'بدون موظف محدد') +
            '</span><progress aria-label="' + esc(employee || 'عدد المهام') + '" max="' + max + '" value="' +
            count + '"></progress><b>' + count + '</b></div>').join('') + '</figure>';
      }).join('');
      return '<div class="cf-charts">' + charts + '</div>';
    }

    const cards = entries.map(({cells}) => {
      const percent = Math.max(0, Math.min(100, Number.parseFloat(cells[8]) || 0));
      return '<figure class="cf-chart cf-bundle-chart"><figcaption><bdi>' + esc(cells[1]) +
        '</bdi></figcaption><div class="cf-donut" style="--cf-percent:' + percent + '%" aria-label="الإنجاز الإجمالي">' +
        '<b>' + esc(cells[8]) + '</b></div><dl><div><dt>ريلز</dt><dd>' + esc(cells[6]) +
        '</dd></div><div><dt>بوستات</dt><dd>' + esc(cells[7]) + '</dd></div></dl></figure>';
    }).join('');
    return '<div class="cf-charts">' + cards + '</div>';
  }

  function renderTable(view) {
    const host = view.node.querySelector('[data-cf-table]');
    if (!view.record) { host.innerHTML = ''; return; }
    const spec = workbook();
    const fields = view.editing ? spec.inputColumns(view.kind, view.month) : [];
    const raw = view.editing ? view.draft : view.record.rows;
    const columns = view.editing ? fields.map(field => field.label) : spec.columns(view.kind, view.month);
    const rows = view.editing ? raw : spec.rows(view.kind, raw, {month: view.month, year: view.year});
    const filters = filterColumns(view, columns);
    const grouped = view.kind === 'companies';
    const groupColumns = grouped ? spec.inputColumns(view.kind, view.month)
      .flatMap((column, i) => companyKeys.has(column.key) ? [i] : []) : [];
    let anchor = null;
    const entries = rows.map((cells, index) => {
      if (grouped && (!anchor || groupColumns.some(col => filled(raw[index]?.[col])))) anchor = {cells};
      const values = filters.map(({key, index: col}) =>
        [key, String((grouped && key === 'client' ? anchor.cells : cells)[col] ?? '').trim()]);
      return {cells, index, anchor, filters: Object.fromEntries(values)};
    });
    renderFilters(view, filters, entries);
    const q = view.query.trim().toLocaleLowerCase('ar');
    const selections = Object.entries(view.filters).filter(([, value]) => value);
    const filtered = entries.filter(row => selections.every(([key, value]) => row.filters[key] === value)
      && (!q || [...Object.values(row.filters), ...row.cells].join(' ').toLocaleLowerCase('ar').includes(q)));
    const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
    view.page = Math.min(pages, Math.max(1, view.page));
    const shown = filtered.slice((view.page - 1) * pageSize, view.page * pageSize);
    if (view.editing) {
      view.suggestions = new Map(fields.flatMap((field, col) => {
        if (!['client', 'employee', 'section'].includes(field.key)) return [];
        return [[field.key, [...new Set([...(field.options ?? []), ...raw.map(row => row[col]).filter(Boolean)])].slice(0, 150)]];
      }));
    }
    const headings = columns.map(label => '<th scope="col">' + esc(label) + '</th>').join('') +
      (view.editing ? '<th scope="col">إجراء</th>' : '');
    const rowsHtml = shown.map(({cells, index, anchor}, position) => {
      let groupSize = 1;
      const firstInGroup = grouped && shown[position - 1]?.anchor !== anchor;
      if (firstInGroup) {
        while (shown[position + groupSize]?.anchor === anchor) groupSize++;
      }
      const values = columns.map((label, col) => {
        if (view.editing) return '<td>' + editorCell(view, fields[col], cells[col] ?? '', index, col) + '</td>';
        const shared = grouped && (sharedColumns.has(label) || label.startsWith('الباقي من '));
        if (shared && !firstInGroup) return '';
        return '<td' + (shared ? ' rowspan="' + groupSize + '" class="cf-company-cell"' : '') + '><bdi data-mosh-record>' +
          esc((shared ? anchor.cells : cells)[col] ?? '') + '</bdi></td>';
      }).join('');
      const attrs = 'data-row="' + index + '"';
      return '<tr>' + values + (view.editing ? '<td><div class="cf-row-actions">' +
        (grouped ? button('إضافة سطر هنا', 'insert', attrs) : '') +
        button('حذف السطر', 'remove', attrs) + '</div></td>' : '') + '</tr>';
    }).join('');
    const choices = view.editing ? Array.from(view.suggestions, ([key, values]) =>
      '<datalist id="company-followup-' + esc(key) + '">' + values.map(value => '<option value="' + esc(value) + '"></option>').join('') + '</datalist>'
    ).join('') : '';
    host.innerHTML = choices + reportCharts(view.kind, shown) +
      '<div class="cf-table-scroll" tabindex="0" role="region" aria-label="جدول ' + esc(labels[view.kind]) +
      '"><table><thead><tr>' + headings + '</tr></thead><tbody>' + (rowsHtml || '<tr><td class="cf-empty" colspan="' +
      (columns.length + Number(view.editing)) + '">' + (view.query || selections.length ? 'ما في نتائج مطابقة.' : 'ما في بيانات محفوظة.') +
      '</td></tr>') + '</tbody></table></div>' +
      '<footer class="cf-pagination"><span>' + filtered.length + ' سجلّ · صفحة ' + view.page + ' من ' + pages + '</span>' +
      button('السابق', 'previous', view.page === 1 ? 'disabled' : '') + button('التالي', 'next', view.page === pages ? 'disabled' : '') + '</footer>';
  }

  function render(view) { renderControls(view); renderTable(view); }

  function input(view, control) {
    if (!isCurrent(view)) return;
    if (control.matches('[data-cf-search]')) {
      view.query = control.value;
      view.page = 1;
      renderTable(view);
    }
    if (control.matches('[data-cf-cell]') && view.editing && !view.busy) {
      view.draft[Number(control.dataset.row)][Number(control.dataset.column)] = control.value;
      view.dirty = true;
    }
  }

  function change(view, control) {
    if (!isCurrent(view)) return;
    if (control.matches('[data-cf-year]')) {
      const year = Number(control.value);
      if (!Number.isInteger(year) || year < 1 || year > 9999) {
        control.value = view.year;
        setStatus(view, 'اختاري سنة صالحة.', true);
      } else choose(view, view.kind, view.month, year);
    } else if (control.matches('[data-cf-period]') && control.value) {
      const [year, month] = control.value.split('/').map(Number);
      choose(view, month ? 'companies' : 'tasks', month || view.month, year);
    } else if (control.matches('[data-cf-file]')) {
      const file = control.files?.[0];
      control.value = '';
      if (file) void importRows(view, file);
    } else if (control.matches('[data-cf-filter]')) {
      view.filters[control.dataset.cfFilter] = control.value;
      view.page = 1;
      renderTable(view);
    } else if (control.matches('[data-cf-cell]')) input(view, control);
  }

  async function importRows(view, file) {
    if (view.busy || !view.record || report(view.kind)) return;
    const hasRows = (view.editing ? view.draft : view.record.rows).some(row => row.some(value => String(value ?? '').trim()));
    if (hasRows && !window.confirm('الاستيراد رح يستبدل أسطر الجدول الحالي في مسودة التعديل. متابعة؟')) return;
    view.busy = 'import';
    setStatus(view, 'جارٍ قراءة ملف Excel…');
    renderControls(view);
    try {
      const rows = await workbook().importFile(file, view.kind, view.month);
      if (!isCurrent(view)) return;
      view.draft = rows;
      view.editing = view.dirty = true;
      view.page = 1;
      view.query = '';
      view.filters = {};
      setStatus(view, 'تم تحميل ' + rows.length + ' سطر. راجعي الجدول واضغطي «حفظ الجدول».');
    } catch (error) {
      if (isCurrent(view)) setStatus(view, error.message || 'تعذّر قراءة ملف Excel.', true);
    } finally {
      if (isCurrent(view)) { view.busy = ''; render(view); }
    }
  }

  async function write(view, method) {
    if (view.busy || !view.record || report(view.kind)) return;
    if (method === 'DELETE' && !window.confirm('حذف الجدول المحفوظ لهالفترة وكل أسطره؟')) return;
    const body = {version: view.record.version};
    if (method === 'PUT') {
      body.rows = view.draft.map(row => row.map(value => String(value ?? '').trim()))
        .filter(row => row.some(Boolean));
    }
    view.busy = 'write';
    setStatus(view, method === 'DELETE' ? 'جارٍ حذف الجدول…' : 'جارٍ حفظ الجدول…');
    renderControls(view);
    try {
      view.record = await ui().commit(view.holder, path(view), body, method, view.session);
      if (!isCurrent(view)) return;
      view.editing = view.dirty = false;
      view.draft = [];
      setStatus(view, method === 'DELETE' ? 'تم حذف الجدول.' : 'تم حفظ الجدول.');
      void loadPeriods(view);
    } catch (error) {
      if (isCurrent(view)) setStatus(view, error.message || 'تعذّر حفظ التعديل.', true);
    } finally {
      if (isCurrent(view)) { view.busy = ''; render(view); }
    }
  }

  async function download(view) {
    try {
      const rows = view.editing ? view.draft : view.record.rows;
      const blob = await workbook().exportFile(view.kind, rows, {year: view.year, month: view.month});
      if (!isCurrent(view)) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = labels[view.kind] + '-' + view.year + (monthly(view.kind) ? '-' + String(view.month).padStart(2, '0') : '') + '.xlsx';
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (error) {
      if (isCurrent(view)) setStatus(view, error.message || 'تعذّر تصدير الجدول.', true);
    }
  }

  function click(view, event) {
    const control = event.target.closest('[data-cf]');
    if (!control || control.disabled || !isCurrent(view)) return;
    const action = control.dataset.cf;
    if (action === 'back') { window.goApp?.('dashboard'); return; }
    if (action === 'month') { choose(view, 'companies', Number(control.dataset.month)); return; }
    if (action === 'tasks' || action === 'total') { choose(view, action); return; }
    if (action === 'bundles') { choose(view, action, 11); return; }
    if (action === 'source') { choose(view, view.kind === 'total' ? 'tasks' : 'companies', view.month); return; }
    if (action === 'refresh') { if (canLeave(view)) void load(view); return; }
    if (action === 'next' || action === 'previous') {
      view.page += action === 'next' ? 1 : -1;
      renderTable(view);
      return;
    }
    if (view.busy || !view.record) return;
    if (action === 'edit') {
      view.draft = view.record.rows.map(row => [...row]);
      view.editing = true;
      render(view);
    } else if (action === 'cancel' && canLeave(view)) {
      view.editing = view.dirty = false;
      view.draft = [];
      setStatus(view, '');
      render(view);
    } else if ((action === 'add' || action === 'insert') && view.editing) {
      const index = action === 'insert' ? Number(control.dataset.row) + 1 : view.draft.length;
      view.draft.splice(index, 0, Array(workbook().inputColumns(view.kind, view.month).length).fill(''));
      view.dirty = true;
      view.query = '';
      view.filters = {};
      view.page = Math.floor(index / pageSize) + 1;
      render(view);
      view.node.querySelector('[data-cf-cell][data-row="' + index + '"]')?.focus();
    } else if (action === 'remove' && view.editing) {
      const index = Number(control.dataset.row);
      const [removed] = view.draft.splice(index, 1);
      const next = view.draft[index];
      if (view.kind === 'companies' && next) {
        const identity = workbook().inputColumns(view.kind, view.month)
          .flatMap((field, col) => companyKeys.has(field.key) ? [col] : []);
        if (!identity.some(col => filled(next[col]))) identity.forEach(col => { next[col] = removed[col] ?? ''; });
      }
      view.dirty = true;
      renderTable(view);
    } else if (action === 'save' && view.editing) {
      const invalid = view.node.querySelector('[data-cf-cell]:invalid');
      if (invalid) invalid.reportValidity(); else void write(view, 'PUT');
    } else if (action === 'delete' && !view.editing) {
      void write(view, 'DELETE');
    } else if (action === 'import') {
      view.node.querySelector('[data-cf-file]').click();
    } else if (action === 'export') {
      void download(view);
    }
  }

  for (const action of ['goApp', 'goMainMenu']) {
    const navigate = window[action];
    if (typeof navigate !== 'function') continue;
    window[action] = function (...args) {
      const view = current;
      if (view && !canLeave(view)) return false;
      const result = navigate.apply(this, args);
      const cleanup = value => {
        if (view && view === current && !view.node.classList.contains('active')) reset();
        return value;
      };
      return result?.then ? result.then(cleanup) : cleanup(result);
    };
  }
  for (const event of ['mosh:ui-ready', 'mosh:page-mounted', 'mosh:permissions-applied', 'mosh:refreshed', 'mosh:section-enter']) {
    document.addEventListener(event, syncEntry);
  }
  for (const event of ['mosh:logout-complete', 'mosh:session-expired']) {
    document.addEventListener(event, () => { reset(); document.getElementById(entryId)?.remove(); });
  }
  window.addEventListener('beforeunload', event => {
    if (current?.dirty) { event.preventDefault(); event.returnValue = ''; }
  });
  syncEntry();
})();
