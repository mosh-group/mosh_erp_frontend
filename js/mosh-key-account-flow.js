(function () {
  'use strict';

  const path = '/r34/key-account/tasks';
  const dialogId = 'moshKeyAccountTasks';
  const account = () => window.MoshApi?.user;
  const available = () => account()?.canUseKeyAccountFlow === true;
  const ui = () => window.Mosh34;
  const markup = (ar, en) => window.MoshLanguage?.markup(ar, en) ?? ui().E(ar);
  const plain = (ar, en) => window.MoshLanguage?.uiPlain(window.MoshLanguage.uiCaption(ar, en)) ?? ar;
  const title = ['متابعة موافقات العملاء', 'Client Approval Tracking'];
  const cmdLabels = {
    route: ['تحويل المهمة', 'Transfer Task'],
    send: ['تسجيل الإرسال للعميل', 'Log Sent to Client'],
    approve: ['تسجيل موافقة العميل وطلب اعتماد المدير', 'Log client approval and request manager approval'],
  };
  const stages = {
    pending: ['بانتظار موافقة العميل', 'Awaiting Client Approval'],
    approved: ['وافق العميل · حُوّلت لفراس', 'Client Approved · Sent to Firas'],
    tracking: ['تم التحويل', 'Transferred'],
  };
  const targetEn = {design: 'Design Department', photo: 'Photography', publishing: 'Firas · Publishing'};
  let view;

  function button(task, className = '') {
    if (!available() || !ui()) return '';
    if (task?.socialFlow?.needsExecution || task?.followUp?.requiresReview || window.MoshTaskFollowUp?.awaitingPublication?.(task)
      || ['changes','review','final','published'].includes(task?.followUp?.stage)) return '';
    if (task && (task.origin === 'personal-task' || task.parentTaskId || task.sharedDistributionRoot
      || task.sharedTeamContainer || String(task.assigneeId) !== String(account().employeeId)
      || !['new', 'in_progress'].includes(task.status))) return '';
    if (task?.socialFlow && (task.socialFlow.stage !== 'key_account' || task.socialFlow.keyAccountIds?.length !== 1)) return '';
    const social = !!task?.socialFlow || !!task?.socialMediaTask || (task?.department === 'التسويق' && !!task.customerPackageId) || task?.legacySocialStage === 'key_account';
    if (social && (task.employeeState === 'submitted' || task.keyAccountFlow?.status === 'approved')) return '';
    const label = social || task?.handoffAvailable || task?.followUpActions?.includes('reroute') ? ['موافقة العميل', 'Client Approval']
      : task ? ['تحويل وموافقة العميل', 'Transfer and Client Approval'] : title;
    return '<button type="button" class="r35-ui-navigation ' + ui().E(className) + '" data-key-account-open="' +
      ui().E(task?.id) + '">' + markup(...label) + '</button>';
  }

  function active(current) {
    if (current !== view || !current.dialog.open || !available()) return false;
    try { ui().guard(current.session); return true; } catch (_) { return false; }
  }

  function open(taskId = '', pendingOnly = false) {
    if (!available() || !ui()) return false;
    if (view?.dialog.open) return true;
    const current = {
      session: ui().snapshot(), pendingOnly, taskId:String(taskId), request: {}, busy: false, items: null,
      dialog: ui().dialog(dialogId, window.MoshLanguage?.uiCaption(...title) ?? title[0],
        '<div role="status" data-key-account-feedback></div><div data-key-account-content></div>'),
    };
    view = current;
    current.dialog.onclick = event => {
      const control = event.target.closest('button');
      if (!control || current.busy || !active(current)) return;
      if (control.hasAttribute('data-key-account-refresh')) void load(current);
      if (control.hasAttribute('data-key-account-pending')) {
        current.taskId = '';
        current.pendingOnly = control.dataset.keyAccountPending === 'yes';
        render(current);
      }
      if (control.hasAttribute('data-key-account-command')) {
        const row = control.closest('[data-key-account-task]');
        void perform(current, row, control.dataset.keyAccountCommand);
      }
    };
    void load(current);
    return true;
  }

  async function load(current, message = '') {
    if (!active(current)) return;
    current.busy = true;
    render(current);
    ui().busy(current.dialog, true);
    try {
      const result = await ui().request(path, {}, current.session);
      if (!active(current)) return;
      current.items = result.items;
      current.pendingCount = result.pendingCount;
      current.destinations = result.destinations;
      current.dialog.querySelector('[data-key-account-feedback]').textContent = message;
      current.dialog.querySelector('[data-r34-error]')?.remove();
    } catch (error) {
      if (active(current)) ui().error(current.dialog, error);
    } finally {
      if (active(current)) {
        current.busy = false;
        ui().busy(current.dialog, false);
        render(current);
      }
    }
  }

  function rowHtml(row, destinations) {
    const E = ui().E;
    const transfer = typeof state !== 'undefined' && state.salesTasks?.some(t=>t.id===row.id && t.handoffAvailable);
    const allowed = (row.actions ?? []).filter(a=>!transfer || a !== 'route');
    const status = row.socialReview && row.flowStatus === 'approved'
      ? ['سُجّلت موافقة العميل', 'Client approval recorded'] : stages[row.flowStatus];
    const commandLabel = command => cmdLabels[command];
    const action = (command, primary = false) => allowed.includes(command)
      ? '<button type="button" class="r34-btn r35-ui-navigation' + (primary ? ' primary' : '') +
        '" data-key-account-command="' + command + '">' + markup(...commandLabel(command)) + '</button>' : '';
    const options = Object.entries(destinations ?? {}).map(([key, label]) =>
      '<option value="' + E(key) + '">' + E(plain(label, targetEn[key])) + '</option>'
    ).join('');
    const dates = [row.sentAt && [row.sentAt, 'تاريخ تسجيل الإرسال', 'Sent on'],
      row.approvedAt && [row.approvedAt, 'تاريخ تسجيل الموافقة', 'Approved on']].filter(Boolean)
      .map(([date, ar, en]) => '<div>' + markup(ar, en) + ' · ' + E(ui().stamp(date)) + '</div>').join('');

    return '<article class="key-account-client-task" data-key-account-task="' + E(row.id) + '"><h4 data-mosh-record>' +
      E(row.title || row.id) + '</h4><div class="r34-muted">' + markup('رقم المهمة', 'Task Number') +
      ' <bdi dir="ltr">' + E(row.number || row.id) + '</bdi></div><div>' + [row.department, row.assignee].filter(Boolean).map(E).join(' · ') +
      '</div>' + (status ? '<div><b>' + markup(...status) + '</b></div>' : '') + dates +
      '<div class="r34-actions key-account-task-actions">' + (allowed.includes('route')
        ? '<label>' + markup('جهة التحويل', 'Destination') + ' <select data-key-account-destination><option value="">' +
          E(plain('اختر الجهة', 'Choose Destination')) + '</option>' + options + '</select></label>' + action('route') : '') +
      action('send') + action('approve', true) + '</div></article>';
  }

  function clientGroups(current, rows) {
    const keyOf = window.MoshTaskUI.customerGroupingKey(current.items);
    const groups = new Map();
    for (const row of rows) {
      const key = keyOf(row);
      if (!groups.has(key)) groups.set(key, {customer: '', tasks: []});
      const group = groups.get(key);
      group.customer ||= String(row.customer ?? '').trim();
      group.tasks.push(row);
    }
    return Array.from(groups.values());
  }

  function clientCard(group, destinations) {
    const heading = group.customer ? '<bdi data-mosh-record>' + ui().E(group.customer) + '</bdi>'
      : markup('بدون عميل محدد', 'No client assigned');
    return '<section class="r34-card key-account-client-card"><h3>' + heading + '</h3>' +
      group.tasks.map(row => rowHtml(row, destinations)).join('') + '</section>';
  }

  function render(current) {
    const container = current.dialog.querySelector('[data-key-account-content]');
    const label = current.items === null ? '' : ' (' + Number(current.pendingCount) + ')';
    const toolbar = '<div class="r34-actions"><button type="button" class="r34-btn r35-ui-navigation" data-key-account-pending="no" aria-pressed="' +
      (!current.pendingOnly && !current.taskId) + '">' + markup('كل المهام', 'All Tasks') +
      '</button><button type="button" class="r34-btn r35-ui-navigation" data-key-account-pending="yes" aria-pressed="' +
      current.pendingOnly + '">' + markup('بانتظار موافقة العميل', 'Awaiting Client Approval') + label +
      '</button><button type="button" class="r34-btn r35-ui-navigation" data-key-account-refresh>' + markup('تحديث', 'Refresh') + '</button></div>';
    if (current.items === null) {
      container.innerHTML = toolbar + (current.busy ? '<p role="status">' + markup('جارٍ تحميل المهام…', 'Loading tasks…') + '</p>' : '');
      return;
    }
    const rows = current.items.filter(row => (!current.taskId || row.id === current.taskId)
      && (!current.pendingOnly || row.flowStatus === 'pending'));
    const groups = clientGroups(current, rows);
    current.dialog.classList.toggle('key-account-client-layout', groups.length > 1);
    container.innerHTML = toolbar + (rows.some(row => row.actions?.includes('send'))
      ? '<p>' + markup('بعد التواصل مع العميل خارج MOSH، سجّل الإرسال هنا. مهام السوشال ميديا تحتاج اعتماد المدير قبل النشر.',
        'Contact the client outside MOSH, then log the send here. Social media tasks require manager approval before publishing.') + '</p>' : '') +
      (groups.length ? '<div class="key-account-client-grid">' + groups.map(group => clientCard(group, current.destinations)).join('') + '</div>'
        : ui().empty(window.MoshLanguage?.uiCaption('ما في مهام ضمن هالعرض.', 'No tasks in this view.') ?? 'ما في مهام ضمن هالعرض.'));
  }

  async function perform(current, row, command) {
    const task = current.items.find(item => item.id === row?.dataset.keyAccountTask);
    if (!task?.actions?.includes(command)) return;
    const input = {command, version: task.version};
    if (command === 'route') {
      const select = row.querySelector('[data-key-account-destination]');
      if (!select.value) {
        select.focus();
        ui().error(current.dialog, new Error('اختاري جهة التحويل أولاً.'));
        return;
      }
      input.destination = select.value;
    }

    current.busy = true;
    let updated = null;
    ui().busy(current.dialog, true);
    try {
      updated = await ui().commit(current.request, path + '/' + encodeURIComponent(task.id), input, 'POST', current.session);
      if (!active(current)) return;
      current.items = current.items.map(item => item.id === updated.id ? updated : item);
      current.pendingCount = current.items.filter(item => item.flowStatus === 'pending').length;
      const saved = command === 'send' ? ['تم تسجيل الإرسال للعميل.', 'Sending to client logged.']
        : command === 'approve' ? ['سُجّلت موافقة العميل وأُرسلت المهمة للمدير لاعتماد النشر.', 'Client approval recorded. Sent for manager approval.']
          : ['تم تحويل المهمة.', 'Task transferred.'];
      current.dialog.querySelector('[data-key-account-feedback]').innerHTML = markup(...saved);
      current.dialog.querySelector('[data-r34-error]')?.remove();
      void window.MoshTaskInbox49?.refreshTasks?.(true);
      void window.MoshAlerts19?.refresh?.(true);
    } catch (error) {
      if (active(current)) ui().error(current.dialog, error);
    } finally {
      if (active(current)) {
        current.busy = false;
        ui().busy(current.dialog, false);
        if (updated) render(current);
      }
    }
  }

  document.addEventListener('click', event => {
    const control = event.target.closest?.('[data-key-account-open]');
    if (!control) return;
    event.preventDefault();
    open(control.dataset.keyAccountOpen);
  });

  window.MoshKeyAccountFlow = {available, button, open};
})();
