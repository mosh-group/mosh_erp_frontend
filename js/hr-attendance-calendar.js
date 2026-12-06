(() => {
  'use strict';

  const api = window.MoshApi;
  const months = /^\d{4}-(0[1-9]|1[0-2])$/;
  const detailDialogId = 'r19HrAttendanceDayDetails';
  const labels = {
    ar: {
      title: 'الدوام الشهري', month: 'الشهر', refresh: 'تحديث الدوام', employee: 'الموظف',
      caption: 'حالة الدوام لكل موظف خلال الشهر', key: 'رموز الدوام',
      loading: 'جارٍ تحميل الدوام الشهري…', empty: 'لا يوجد موظفون لعرض الدوام.',
      error: 'تعذّر تحميل الدوام. اضغط على «تحديث الدوام» للمحاولة مجدداً.',
      denied: 'عرض الدوام الشهري متاح للموارد البشرية فقط.',
      checkIn: 'الدخول', checkOut: 'الخروج', profile: 'فتح سجل الدوام',
      details: 'تفاصيل الدوام', schedule: 'جدول الدوام', worked: 'مدة العمل',
      delay: 'مدة التأخير', source: 'طريقة التسجيل', leaveDays: 'عدد أيام الإجازة', leavePeriod: 'فترة الإجازة',
      close: 'إغلاق', hour: 'س', minute: 'د',
      sources: {zkteco: 'جهاز البصمة', self_r29: 'البصمة الميدانية', hr: 'سجل الموارد البشرية'},
      statuses: {
        present: ['✓', 'بصمة الدخول مسجّلة'], left: ['↗', 'بصمة الخروج مسجّلة'],
        leave: ['إ', 'إجازة معتمدة'], sick: ['م', 'إجازة مرضية'],
        absent: ['غ', 'غائب'], off: ['—', 'يوم راحة'], waiting: ['…', 'بانتظار البصمة'],
        future: ['·', 'يوم قادم'], unscheduled: ['○', 'بدون جدول'], review: ['!', 'بحاجة للمراجعة']
      }
    },
    en: {
      title: 'Monthly attendance', month: 'Month', refresh: 'Refresh attendance', employee: 'Employee',
      caption: 'Daily attendance by employee', key: 'Attendance key',
      loading: 'Loading monthly attendance…', empty: 'No employees to show.',
      error: 'Could not load attendance. Select Refresh attendance to try again.',
      denied: 'Monthly attendance is only available to Human Resources.',
      checkIn: 'Check-in', checkOut: 'Check-out', profile: 'Open attendance history',
      details: 'Attendance Details', schedule: 'Schedule', worked: 'Time Worked',
      delay: 'Late By', source: 'Attendance Source', leaveDays: 'Leave Days', leavePeriod: 'Leave Period',
      close: 'Close', hour: 'h', minute: 'min',
      sources: {zkteco: 'Fingerprint terminal', self_r29: 'Field attendance', hr: 'HR attendance record'},
      statuses: {
        present: ['✓', 'Check-in recorded'], left: ['↗', 'Check-out recorded'],
        leave: ['L', 'Approved leave'], sick: ['S', 'Sick leave'],
        absent: ['A', 'Absent'], off: ['—', 'Day off'], waiting: ['…', 'Awaiting punch'],
        future: ['·', 'Future day'], unscheduled: ['○', 'No schedule'], review: ['!', 'Needs review']
      }
    }
  };

  let state;
  let selectedMonth;
  let monthOwner;
  let frame;
  const language = () => document.documentElement.lang.startsWith('en') ? 'en' : 'ar';
  const locale = () => language() === 'en' ? 'en-GB' : 'ar-SY';
  const words = () => labels[language()];

  function create(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function currentMonth() {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Damascus',
      year: 'numeric',
      month: '2-digit'
    }).formatToParts(api.serverNow?.() || Date.now());
    const year = parts.find(part => part.type === 'year').value;
    const month = parts.find(part => part.type === 'month').value;
    return year + '-' + month;
  }

  function localize(current) {
    const text = words();
    current.host.dir = language() === 'en' ? 'ltr' : 'rtl';
    current.title.textContent = text.title;
    current.monthLabel.textContent = text.month;
    current.monthInput.lang = locale();
    current.refresh.textContent = text.refresh;
    current.legend.setAttribute('aria-label', text.key);
    current.legend.replaceChildren(...Object.entries(text.statuses).map(([status, [symbol, label]]) => {
      const item = create('span', 'hr-attendance-key');
      const badge = create('span', 'hr-attendance-symbol', symbol);
      badge.dataset.status = status;
      badge.setAttribute('aria-hidden', 'true');
      item.append(badge, create('span', '', label));
      return item;
    }));
  }

  function weekdayFormatter(width) {
    return new Intl.DateTimeFormat(locale(), {weekday: width, timeZone: 'UTC'});
  }

  function dayStatus(entry, text) {
    const kind = Object.hasOwn(text.statuses, entry?.status) ? entry.status : 'unscheduled';
    if (kind !== 'present') return kind;
    const checkedOut = Object.hasOwn(entry, 'attendanceState')
      ? entry.attendanceState === 'checked_out' : Boolean(entry.outTime);
    return checkedOut ? 'left' : kind;
  }

  function formatDate(date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) return '';
    const parsed = new Date(date + 'T00:00:00Z');
    return Number.isNaN(parsed.getTime()) ? '' : new Intl.DateTimeFormat(locale(), {
      dateStyle: 'medium', timeZone: 'UTC'
    }).format(parsed);
  }

  function formatPunch(time, punchDate, workDate) {
    if (!time) return '—';
    const differentDate = punchDate && punchDate !== workDate ? formatDate(punchDate) : '';
    return differentDate ? time + ' · ' + differentDate : time;
  }

  function formatAmount(amount) {
    return new Intl.NumberFormat(locale(), {maximumFractionDigits: 2}).format(amount);
  }

  function formatDuration(minutes, text) {
    if (!Number.isFinite(minutes) || minutes < 0) return '—';
    const fullHours = Math.floor(minutes / 60);
    const remaining = Math.floor(minutes % 60);
    const hoursText = fullHours ? formatAmount(fullHours) + ' ' + text.hour : '';
    const minutesText = remaining || !fullHours ? formatAmount(remaining) + ' ' + text.minute : '';
    return [hoursText, minutesText].filter(Boolean).join(' ');
  }

  function renderDetails(current, dialog) {
    const {entry, employee, date} = current.details;
    const text = words();
    const kind = dayStatus(entry, text);
    const [symbol, status] = text.statuses[kind];
    const title = dialog.querySelector('.r19-dialog-head h2');
    const headerClose = dialog.querySelector('[data-r19-close]');
    title.textContent = text.details;
    headerClose?.setAttribute('aria-label', text.close);
    dialog.dir = language() === 'en' ? 'ltr' : 'rtl';

    const header = create('div', 'hr-attendance-detail-heading');
    const identity = create('div');
    identity.append(create('bdi', 'hr-attendance-detail-name', employee.name), create('small', '', formatDate(date)));
    if (employee.department) {
      const department = window.MoshLanguage?.english(employee.department) ?? employee.department;
      identity.append(create('small', '', department));
    }
    const statusBadge = create('bdi', 'hr-attendance-detail-status', symbol + ' ' + status);
    statusBadge.dataset.status = kind;
    header.append(identity, statusBadge);

    const fields = create('dl', 'hr-attendance-detail-fields');
    const add = (key, label, value) => {
      const field = create('div');
      const item = create('dd');
      item.dataset.attendanceDetail = key;
      item.append(create('bdi', '', value));
      field.append(create('dt', '', label), item);
      fields.append(field);
    };
    if (entry.inTime || entry.outTime || ['present', 'left', 'review'].includes(kind)) {
      add('inTime', text.checkIn, formatPunch(entry.inTime, entry.inDate, date));
      add('outTime', text.checkOut, formatPunch(entry.outTime, entry.outDate, date));
      add('workedMinutes', text.worked, formatDuration(entry.workedMinutes, text));
      add('delayMinutes', text.delay, formatDuration(entry.delayMinutes, text));
    }
    if (entry.scheduledStart && entry.scheduledEnd) {
      add('schedule', text.schedule, entry.scheduledStart + ' – ' + entry.scheduledEnd);
    }
    if (Object.hasOwn(text.sources, entry.source)) add('source', text.source, text.sources[entry.source]);
    if (Number.isFinite(entry.leaveDays) && entry.leaveDays > 0) {
      add('leaveDays', text.leaveDays, formatAmount(entry.leaveDays));
    }
    const leaveDates = [...new Set([entry.leaveStart, entry.leaveEnd].map(formatDate).filter(Boolean))];
    if (leaveDates.length) add('leavePeriod', text.leavePeriod, leaveDates.join(' – '));

    const footer = create('footer', 'r19-dialog-actions');
    const close = create('button', '', text.close);
    close.type = 'button';
    close.dataset.hrAttendanceDetailsClose = '';
    close.addEventListener('click', () => window.MoshUI19?.close(detailDialogId));
    footer.append(close);
    dialog.querySelector('.r19-dialog-body').replaceChildren(header, fields, footer);
  }

  function closeDetails(current) {
    if (!current?.details) return;
    const dialog = document.getElementById(detailDialogId);
    current.details = null;
    if (dialog?.open) window.MoshUI19?.close(detailDialogId, true);
    dialog?.querySelector('.r19-dialog-body')?.replaceChildren();
  }

  function openDetails(employee, entry, date) {
    const current = state;
    if (!current || current.owner !== String(api?.user?.id ?? '') || !window.MoshUI19) return;
    const dialog = window.MoshUI19.dialog(detailDialogId, words().details, '');
    current.details = {employee, entry, date};
    renderDetails(current, dialog);
    dialog.addEventListener('close', () => {
      const restoreFocus = current === state && current.details;
      closeDetails(current);
      if (restoreFocus) {
        current.content.querySelector(
          'tr[data-employee-id="' + CSS.escape(String(employee.id)) + '"] td[data-date="' + CSS.escape(date) + '"] [data-hr-attendance-details]'
        )?.focus();
      }
    }, {once: true});
  }

  function dataCell(employee, entry, day, dateLabel, text) {
    const kind = dayStatus(entry, text);
    const [symbol, label] = text.statuses[kind];
    const detail = [dateLabel, label];
    if (entry?.inTime) detail.push(text.checkIn + ' ' + entry.inTime);
    if (entry?.outTime) detail.push(text.checkOut + ' ' + entry.outTime);
    const hasLeaveCount = Number.isFinite(entry?.leaveDays) && entry.leaveDays > 0;
    if (hasLeaveCount) detail.push(text.leaveDays + ' ' + formatAmount(entry.leaveDays));

    const cell = create('td', 'hr-attendance-day');
    cell.dataset.date = day.date;
    cell.dataset.status = kind;
    cell.title = detail.join(' · ');
    const badge = create('span', 'hr-attendance-symbol', symbol);
    badge.setAttribute('aria-hidden', 'true');
    const interactive = entry && (entry.inTime || entry.outTime || hasLeaveCount
      || ['present', 'left', 'review', 'leave', 'sick'].includes(kind));
    if (interactive) {
      const button = create('button', 'hr-attendance-day-button');
      button.type = 'button';
      button.dataset.hrAttendanceDetails = '';
      button.setAttribute('aria-haspopup', 'dialog');
      button.setAttribute('aria-label', [employee.name, ...detail, text.details].join(' · '));
      button.append(badge);
      if (hasLeaveCount) {
        const count = create('span', 'hr-attendance-leave-count', formatAmount(entry.leaveDays));
        count.setAttribute('aria-hidden', 'true');
        button.append(count);
      }
      button.addEventListener('click', () => openDetails(employee, entry, day.date));
      cell.append(button);
    } else {
      cell.append(badge, create('span', 'hr-attendance-sr-only', detail.join(' · ')));
    }
    return cell;
  }

  function employeeCell(employee, text) {
    const cell = create('th', 'hr-attendance-employee');
    cell.scope = 'row';
    const name = create('bdi', '', employee.name);
    const openProfile = window.MoshHR13?.openAttendanceProfile;
    if (typeof openProfile === 'function') {
      const open = create('button', 'hr-attendance-open');
      open.type = 'button';
      open.title = text.profile;
      open.setAttribute('aria-label', employee.name + ' · ' + text.profile);
      open.append(name);
      open.addEventListener('click', () => openProfile(employee.id));
      cell.append(open);
    } else {
      cell.append(name);
    }
    if (employee.department) {
      const department = window.MoshLanguage?.english(employee.department) ?? employee.department;
      cell.append(create('small', 'hr-attendance-department', department));
    }
    return cell;
  }

  function attendanceTable(data, text) {
    const days = data.days.map(day => ({...day, utcDate: new Date(day.date + 'T00:00:00Z')}));
    const shortWeekday = weekdayFormatter('short');
    const fullWeekday = weekdayFormatter('long');
    const fullDate = new Intl.DateTimeFormat(locale(), {dateStyle: 'full', timeZone: 'UTC'});

    const scroll = create('div', 'hr-attendance-scroll');
    scroll.tabIndex = 0;
    scroll.setAttribute('role', 'region');
    scroll.setAttribute('aria-label', text.caption);
    const table = create('table', 'hr-attendance-grid');
    table.append(create('caption', 'hr-attendance-sr-only', text.caption));

    const weekdays = table.createTHead().insertRow();
    weekdays.className = 'hr-attendance-weekdays';
    const dates = table.tHead.insertRow();
    const employeeHeading = create('th', 'hr-attendance-employee', text.employee);
    employeeHeading.rowSpan = 2;
    employeeHeading.scope = 'col';
    weekdays.append(employeeHeading);
    const dateLabels = [];
    for (const day of days) {
      const weekday = create('td', '', shortWeekday.format(day.utcDate));
      weekday.title = fullWeekday.format(day.utcDate);
      weekdays.append(weekday);

      const date = create('th', '', day.day);
      const dateLabel = fullDate.format(day.utcDate);
      dateLabels.push(dateLabel);
      date.scope = 'col';
      date.dataset.date = day.date;
      date.setAttribute('aria-label', dateLabel);
      dates.append(date);
    }

    const body = table.createTBody();
    for (const employee of data.employees) {
      const row = body.insertRow();
      row.dataset.employeeId = employee.id;
      row.append(employeeCell(employee, text));
      const employeeDays = employee.days || [];
      days.forEach((day, index) => {
        row.append(dataCell(employee, employeeDays[index], day, dateLabels[index], text));
      });
    }
    scroll.append(table);
    return scroll;
  }

  function render(current) {
    const text = words();
    const message = current.result === 'loading' ? text.loading :
      current.result === 'denied' ? text.denied :
      current.result === 'error' ? text.error :
      current.data.employees.length ? '' : text.empty;
    current.refresh.disabled = current.result === 'loading';
    current.host.setAttribute('aria-busy', String(current.result === 'loading'));
    current.message.textContent = message;
    current.message.hidden = !message;
    current.content.replaceChildren(...(message ? [] : [attendanceTable(current.data, text)]));
  }

  async function refresh(current) {
    closeDetails(current);
    current.request?.abort();
    const request = new AbortController();
    current.request = request;
    current.result = 'loading';
    current.data = null;
    render(current);
    try {
      const data = await api.request('/r19/hr/attendance-calendar?month=' + encodeURIComponent(current.monthInput.value), {
        signal: request.signal, cache: 'no-store', showLoading: true
      });
      if (state !== current || current.request !== request || String(api?.user?.id ?? '') !== current.owner) return;
      if (!Array.isArray(data?.days) || !Array.isArray(data?.employees)) throw new Error('Invalid attendance response');
      current.data = data;
      current.result = 'ready';
      render(current);
    } catch (error) {
      if (state !== current || current.request !== request || request.signal.aborted || String(api?.user?.id ?? '') !== current.owner) return;
      current.result = error?.status === 403 ? 'denied' : 'error';
      render(current);
    }
  }

  function mount() {
    const owner = String(api?.user?.id ?? '');
    if (monthOwner !== owner) {
      monthOwner = owner;
      selectedMonth = null;
    }
    const host = owner && document.querySelector('#hrApp.active [data-hr-attendance-calendar]');
    if (state?.host === host && state.owner === owner) return;
    closeDetails(state);
    state?.request?.abort();
    state?.host.replaceChildren();
    state = null;
    if (!host || !api) return;

    const toolbar = create('div', 'hr-attendance-toolbar');
    const title = create('h2', 'hr-attendance-title');
    const controls = create('div', 'hr-attendance-controls');
    const month = create('label', 'hr-attendance-month');
    const monthLabel = create('span');
    const monthInput = create('input');
    monthInput.type = 'month';
    monthInput.dataset.attendanceMonth = '';
    monthInput.value = selectedMonth || currentMonth();
    const refreshButton = create('button', 'hr-attendance-refresh');
    refreshButton.type = 'button';
    month.append(monthLabel, monthInput);
    controls.append(month, refreshButton);
    toolbar.append(title, controls);
    const legend = create('div', 'hr-attendance-legend');
    legend.setAttribute('role', 'group');
    const message = create('p', 'hr-attendance-message');
    message.setAttribute('role', 'status');
    const content = create('div', 'hr-attendance-content');
    host.replaceChildren(toolbar, legend, message, content);

    const current = {host, owner, title, monthLabel, monthInput, legend, message, content, refresh: refreshButton};
    state = current;
    localize(current);
    monthInput.addEventListener('change', () => {
      if (!months.test(monthInput.value)) {
        monthInput.value = selectedMonth || currentMonth();
        return;
      }
      selectedMonth = monthInput.value;
      void refresh(current);
    });
    refreshButton.addEventListener('click', () => void refresh(current));
    void refresh(current);
  }

  function scheduleMount() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = null;
      mount();
    });
  }

  const app = document.getElementById('hrApp');
  if (app) {
    new MutationObserver(scheduleMount).observe(app, {
      attributes: true, attributeFilter: ['class'], childList: true, subtree: true
    });
  }
  for (const event of ['mosh:section-enter', 'mosh:page-mounted', 'mosh:ui-ready', 'mosh:permissions-applied', 'mosh:refreshed']) {
    document.addEventListener(event, scheduleMount);
  }
  for (const event of ['mosh:logout-complete', 'mosh:session-expired']) {
    document.addEventListener(event, () => {
      selectedMonth = null;
      monthOwner = null;
      closeDetails(state);
      state?.request?.abort();
      state?.host.replaceChildren();
      state = null;
    });
  }
  document.addEventListener('mosh:interface-language', () => {
    if (!state) return;
    localize(state);
    render(state);
    const dialog = document.getElementById(detailDialogId);
    if (dialog?.open && state.details) {
      renderDetails(state, dialog);
      dialog.querySelector('[data-r19-close]')?.focus();
    }
  });

  window.MoshHrAttendanceCalendar = {mount};
  mount();
})();
