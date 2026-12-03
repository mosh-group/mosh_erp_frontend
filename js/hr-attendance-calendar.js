(() => {
  'use strict';

  const api = window.MoshApi;
  const months = /^\d{4}-(0[1-9]|1[0-2])$/;
  const labels = {
    ar: {
      title: 'الدوام الشهري', month: 'الشهر', refresh: 'تحديث الدوام', employee: 'الموظف',
      caption: 'حالة الدوام لكل موظف خلال الشهر', key: 'رموز الدوام',
      loading: 'جارٍ تحميل الدوام الشهري…', empty: 'لا يوجد موظفون لعرض الدوام.',
      error: 'تعذّر تحميل الدوام. اضغط على «تحديث الدوام» للمحاولة مجدداً.',
      denied: 'عرض الدوام الشهري متاح للموارد البشرية فقط.',
      checkIn: 'الدخول', checkOut: 'الخروج', profile: 'فتح سجل الدوام',
      statuses: {
        present: ['✓', 'حاضر'], leave: ['إ', 'إجازة معتمدة'], sick: ['م', 'إجازة مرضية'],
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
      statuses: {
        present: ['✓', 'Present'], leave: ['L', 'Approved leave'], sick: ['S', 'Sick leave'],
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

  function dataCell(entry, day, dateLabel, text) {
    const kind = Object.hasOwn(text.statuses, entry?.status) ? entry.status : 'unscheduled';
    const [symbol, label] = text.statuses[kind];
    const detail = [dateLabel, label];
    if (entry?.inTime) detail.push(text.checkIn + ' ' + entry.inTime);
    if (entry?.outTime) detail.push(text.checkOut + ' ' + entry.outTime);

    const cell = create('td', 'hr-attendance-day');
    cell.dataset.date = day.date;
    cell.dataset.status = kind;
    cell.title = detail.join(' · ');
    const badge = create('span', 'hr-attendance-symbol', symbol);
    badge.setAttribute('aria-hidden', 'true');
    const screenReaderText = create('span', 'hr-attendance-sr-only', detail.join(' · '));
    cell.append(badge, screenReaderText);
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
        row.append(dataCell(employeeDays[index], day, dateLabels[index], text));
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
      state?.request?.abort();
      state?.host.replaceChildren();
      state = null;
    });
  }
  document.addEventListener('mosh:interface-language', () => {
    if (!state) return;
    localize(state);
    render(state);
  });

  window.MoshHrAttendanceCalendar = {mount};
  mount();
})();