/* Ordinary tasks stay on a single record. Only the server grants a handoff action. */
(() => {
  'use strict';
  const dialogId = 'taskFollowUpDialog';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  })[ch]);
  const markup = (ar, en) => window.MoshLanguage?.markup(ar, en) ?? esc(ar);
  const ui = () => window.Mosh34;
  const names = {
    return_sender: ['إعادة للمرسل', 'Return to sender'],
    publish_return: ['إرجاع للتعديل في التسويق', 'Return to Marketing for revision'],
    request_review: ['إرسال للمراجعة', 'Send for review'],
    request_changes: ['طلب تعديل', 'Request changes'],
    approve_review: ['موافقة وإرسال للاعتماد النهائي', 'Accept and request final approval'],
    deliver: ['اعتماد نهائي وتسليم', 'Approve and deliver'],
    reroute: ['تحويل لقسم آخر', 'Send to another department']
  };
  const success = {
    return_sender: ['أُعيدت المهمة للمرسل للمتابعة.', 'Returned to the sender for follow-up.'],
    publish_return: ['أُعيدت المهمة إلى موظف التسويق للتعديل.', 'Returned to Marketing for revision.'],
    request_review: ['أُرسلت المهمة للمراجعة.', 'Sent for review.'],
    request_changes: ['أُعيدت المهمة للمنفّذ للتعديل.', 'Returned to the assignee for changes.'],
    approve_review: ['أُرسلت لمدير القسم للاعتماد النهائي.', 'Sent to the department manager for final approval.'],
    deliver: ['تمّ التسليم للمرسل للمتابعة.', 'Delivered to the sender for follow-up.'],
    reroute: ['أُرسلت المهمة للقسم للتوزيع.', 'Sent to the department for assignment.']
  };
  const find = id => (state.salesTasks || []).find(t => String(t.id) === String(id));
  const requiresReview = t => !t?.pendingManagerDistribution &&
    (t?.followUp?.stage === 'changes' || (t?.followUp?.requiresReview === true && !!(t.assigneeId || t.assignee)));
  // Older submissions can still be handed to their requester, never closed by generic manager approval.
  const decision = t => (['review','final'].includes(t?.followUp?.stage) ||
    (t?.employeeState === 'submitted' && requiresReview(t))) && !t.followUpWaiting;
  const blocksCompletion = t => requiresReview(t) || decision(t);
  const missingInfo = t => t?.socialFlow?.stage === 'key_account' && t.socialFlow.returnedForInfo === true;
  const actions = t => !t?.followUpWaiting && Array.isArray(t?.followUpActions)
    ? t.followUpActions.filter(a => Object.hasOwn(names, a)) : [];
  const deliveredRevision = (t,command) => command === 'request_changes' && t.followUp?.stage === 'delivered';
  const commandTitle = (t,command) => deliveredRevision(t,command)
    ? ['طلب تعديل من القسم المنفّذ','Request changes from the production department'] : names[command];
  // Incoming work may have no recorded sender. Only the server decides which options exist.
  const queueRoute = t => actions(t).includes('reroute') && (t.pendingManagerDistribution ||
    (!t.assigneeId && !t.assignee && (!t.employeeState || t.employeeState === 'new')));

  // Category is a view concern. Do not change the receipt state or start a timer on review.
  function category(t) {
    if (t?.followUpWaiting) return 'review';
    if (!t || t.pendingManagerDistribution || t.deletedAt || t.archivedAt ||
        (t.status && !['new','in_progress'].includes(t.status))) return '';
    if (decision(t)) return 'returned';
    if (['submitted','approved','finished','working'].includes(t.employeeState)) return '';
    if ((!t.employeeState || t.employeeState === 'new') &&
        (missingInfo(t) || t.followUp?.repeat || ['returned','changes','delivered'].includes(t.followUp?.stage))) return 'returned';
    if (t.returnedForRevision && t.employeeState !== 'received' && !window.MoshReceiptModel49?.receipt?.(t)) return 'returned';
    return '';
  }
  function label(t) {
    const f = t?.followUp;
    if (t?.followUpWaiting) return f?.stage === 'final' ? 'بانتظار الاعتماد النهائي' :
      'بانتظار موافقة ' + (f?.senderName || 'المرسل');
    if (category(t) !== 'returned') return '';
    if (missingInfo(t)) return 'معادة للمتابعة · معلومات ناقصة';
    if (requiresReview(t) && t.employeeState === 'submitted') return 'بانتظار الإرسال إلى طالب التنفيذ';
    return ({
      returned:'مطلوب متابعة الطلب', review:'مطلوب منك مراجعة العمل', changes:'تعديل مطلوب',
      final:'مطلوب الاعتماد النهائي والتسليم', delivered:'تم التسليم لك للمتابعة'
    })[f?.stage] || 'معادة للمتابعة';
  }
  function summary(t) {
    const f = t?.followUp;
    if (t?.socialFlow?.handoffNote && (missingInfo(t) ||
        (t.socialFlow.senderId && ['production_assignment','distribution'].includes(t.socialFlow.stage)))) {
      return '<div class="task-follow-note" data-mosh-record><span dir="auto">'+esc(t.socialFlow.handoffNote)+'</span></div>';
    }
    // Keep the requested changes visible after the worker accepts or starts this round.
    if (t?.followUpWaiting || (category(t) !== 'returned' &&
        !(f?.stage === 'changes' && ['received','working','paused'].includes(t.employeeState)))) return '';
    const note = f?.note || (t.returnedForRevision && window.MoshReceiptModel49?.reason?.(t));
    if (!note && !f?.actorName) return '';
    return '<div class="task-follow-note" data-mosh-record>' +
      (f?.actorName ? '<strong>' + esc(f.actorName) + '</strong>' : '') +
      (note ? '<span dir="auto">' + esc(note) + '</span>' : '') + '</div>';
  }
  function waiting(department = '') {
    const user = window.MoshApi?.user;
    if (!user?.employeeId || typeof state === 'undefined' || !Array.isArray(state.followUpWaiting)) return [];
    return state.followUpWaiting.filter(t => t.followUpWaiting && (department
      ? t.department === department
      : !t.departmentOnly && String(t.assigneeId) === String(user.employeeId)));
  }
  function buttons(t) {
    return actions(t).map(command => '<button type="button" class="btn r35-ui-navigation task-follow-button' +
      (['approve_review','deliver','request_review'].includes(command) ? ' primary' : '') +
      '" data-follow-command="' + command + '" data-follow-task="' + esc(t.id) +
      '" data-follow-version="' + esc(t._version) + '">' + markup(...commandTitle(t,command)) + '</button>').join('');
  }
  function recipient(t, command) {
    const f = t.followUp || {};
    if (command === 'request_changes') return esc(f.workerName);
    if (command === 'approve_review') return markup('مدير القسم', 'Department manager') + ' · ' + esc(f.productionDepartment);
    return esc(f.senderName || t.followUpSenderName || '');
  }
  function formHtml(t, command) {
    const to = recipient(t,command);
    const route = command === 'reroute';
    const publishing = command === 'publish_return';
    const afterDelivery = deliveredRevision(t,command);
    const guidance = command === 'request_review' && requiresReview(t)
      ? markup('يراجع طالب التنفيذ العمل أولاً، ثم يعود لمدير القسم المنفّذ للاعتماد النهائي.',
          'The requester reviews the work first. The production manager then gives final approval.')
      : command === 'request_changes' && t.followUp?.stage === 'final'
      ? markup('تعود المهمة إلى المنفّذ. بعد التعديل يراجع طالب التنفيذ العمل مجدداً قبل اعتمادك النهائي.',
          'The employee makes the changes. The requester reviews the work again before your final approval.')
      : afterDelivery
      ? markup('تعود المهمة إلى المنفّذ السابق، أو إلى مدير القسم لإعادة توزيعها إذا لم يعد المنفّذ متاحاً. تراجع التعديل مجدداً قبل الاعتماد النهائي.',
          'The previous employee receives your request. If unavailable, their manager reassigns it. You review the changes again before final approval.')
      : '';
    const noteLabel = publishing ? markup('سبب الإرجاع (إلزامي)','Reason for return (required)')
      : ['return_sender','request_changes'].includes(command)
      ? markup('ما التعديل المطلوب؟', 'What needs to change?')
      : markup('ملاحظة للمستلم (اختياري)', 'Note for recipient (optional)');
    const destinations = (t.followUpDestinations || []).map(dept =>
      '<option value="' + esc(dept) + '">' + esc(dept) + '</option>').join('');
    return '<form data-follow-form><h3 data-mosh-record>' + (window.MoshTaskUI?.titleHtml?.(t)??esc(t.title)) + '</h3>' +
      (publishing ? '<label>' + markup('موظف التسويق المستلم','Marketing recipient') +
        '<select name="employeeId" required disabled data-mosh-select-search="off"></select></label>' +
        '<small role="status" data-return-status>' + markup('جارٍ تحميل الموظفين…','Loading employees…') + '</small>' +
        '<small>' + markup('تعود نفس المهمة مع سبب الإرجاع إلى الموظف المختار، وتحتاج لاعتماد مدير التسويق مجدداً قبل النشر.',
          'The selected employee receives this task and your reason. Marketing manager approval is required again before publishing.') + '</small>'
        : route ? '<label>' + markup('القسم المستلم','Receiving department') +
        '<select name="department" required><option value="">' + markup('اختر القسم','Choose a department') +
        '</option>' + destinations + '</select></label><small>' +
        markup('ستصل المهمة لمدير القسم المختار للتوزيع، وتُحفظ الملاحظة في محادثة المهمة.',
          'The receiving manager will assign the task. Your note will appear in the task chat.') + '</small>'
        : to ? '<p>' + (afterDelivery ? markup('المنفّذ السابق','Previous assignee') : markup('إلى','To')) +
          ' <b data-mosh-record>' + to + '</b></p>' : '') +
      (guidance ? '<small>'+guidance+'</small>' : '') +
      '<label>' + noteLabel + '<textarea name="note" dir="auto" rows="3" ' +
      (publishing ? 'required maxlength="1000"' : 'maxlength="2000"') + '></textarea></label>' +
      (afterDelivery
        ? '<small>'+markup('اكتب التعديل هنا، أو اترك الحقل فارغاً لاستخدام آخر تعليق نصّي كتبته بعد التسليم.',
            'Describe the changes here or leave this blank to use your last text comment after delivery.')+'</small>'
        : ['return_sender','request_changes'].includes(command)
        ? '<small>' + markup('إذا كتبت المطلوب في المحادثة، يمكنك ترك هذا الحقل فارغاً.',
            'You can leave this blank if you already explained it in the conversation.') + '</small>' : '') +
      '<footer class="r34-actions"><button type="submit" class="r34-btn primary">' +
      markup(...commandTitle(t,command)) + '</button><button type="button" class="r34-btn" data-follow-cancel>' +
      markup('إلغاء','Cancel') + '</button></footer></form>';
  }
  async function loadMarketing(v,form) {
    const submit = form.querySelector('[type=submit]');
    const select = form.elements.employeeId;
    const status = form.querySelector('[data-return-status]');
    submit.disabled = true;
    try {
      const options = await ui().request('/r34/tasks/'+encodeURIComponent(v.id)+'/publish-return-options',
        {cache:'no-store'},v.session);
      if (!v.dialog.open || !form.isConnected) return;
      const current = find(v.id);
      if (String(options?.id) !== v.id || options.version !== v.version || current?._version !== v.version ||
          !actions(current).includes(v.command) || !Array.isArray(options.marketingEmployees)) {
        throw new Error('تغيّرت المهمة. حدّث القائمة وافتح المهمة مجدداً.');
      }
      const employees = options.marketingEmployees;
      if (!employees.length) {
        status.innerHTML = markup('لا يوجد موظف تسويق متاح لاستلام المهمة حالياً.','No Marketing employee is available to receive this task.');
        return;
      }
      const hasSender = employees.some(p=>p.id === options.senderId);
      select.innerHTML = '<option value="">' + markup('اختر موظف التسويق','Select a Marketing employee') + '</option>' +
        employees.map(p=>'<option data-mosh-record value="'+esc(p.id)+'">'+esc(p.name)+'</option>').join('');
      select.value = hasSender ? options.senderId : '';
      status.innerHTML = hasSender ? '' : markup('المرسل الأصلي غير متاح. اختر موظفاً آخر من التسويق.',
        'The original requester is unavailable. Select another Marketing employee.');
      status.hidden = hasSender;
      select.disabled = submit.disabled = false;
    } catch (error) {
      if (!v.dialog.open || !form.isConnected) return;
      status.hidden = true;
      ui().error(v.dialog,error);
      if ([403,404,409].includes(error.status)) window.MoshTaskInbox49?.requestRefresh?.();
    }
  }
  function repaint(v) {
    window.MoshWorkdesk50?.render?.(true);
    window.MoshTaskWorkspace08?.schedule?.();
    window.dispatchEvent(new Event('mosh-follow-up-changed'));
    if (typeof PRODUCTIVE_DEPARTMENTS === 'undefined') return;
    const cfg = Object.values(PRODUCTIVE_DEPARTMENTS).find(c => c.department === v.department);
    const root = cfg && document.querySelector('#'+cfg.appId+'.active #'+cfg.workspaceId);
    if (root?.querySelector('.design-distribution-table')) window.renderProductiveDistributionBoard?.(cfg.app);
    else if (root?.querySelector('.design-running-filter')) window.renderProductiveRunningTasks?.(cfg.app);
  }
  async function finish(v, result) {
    ui().guard(v.session);
    const current = find(v.id);
    if (current && current._version === v.version) {
      window.MoshApi.acceptServerChanges([{resource:'tasks', id:v.id, data:result.task}],v.session.owner);
    }
    ui().busy(v.dialog,false);
    ui().close(dialogId);
    const overlay = window.MoshEmployeeTaskOverlay47;
    if (String(overlay?.current()?.id) === v.id) overlay.close();
    else if (v.workspace?.isConnected) v.workspace.querySelector('.mw08-chrome > button:last-child')?.click();
    repaint(v);
    window.MoshUI19?.toast?.(...(v.afterDelivery
      ? ['أُرسل طلب التعديل إلى القسم المنفّذ.','Revision requested from the production department.'] : success[v.command]));
    void window.MoshAlerts19?.refresh?.(true);
    try {
      await window.MoshApi.refresh();
      ui().guard(v.session);
      repaint(v);
    } catch {
      if (String(window.MoshApi.user?.id) === v.session.owner) window.MoshTaskInbox49?.requestRefresh?.();
    }
  }
  function open(t,command,workspace) {
    if (!ui() || document.getElementById(dialogId)?.open || !actions(t).includes(command)) return;
    const v = {id:String(t.id),version:t._version,command,department:t.department,workspace,afterDelivery:deliveredRevision(t,command),
      session:ui().snapshot(),request:{},busy:false};
    const title = commandTitle(t,command);
    v.dialog = ui().dialog(dialogId,window.MoshLanguage?.uiCaption(...title) ?? title[0],
      formHtml(t,command),true);
    const form = v.dialog.querySelector('[data-follow-form]');
    form.querySelector('[data-follow-cancel]').onclick = () => ui().close(dialogId);
    if (command === 'publish_return') {
      const note = form.elements.note;
      note.oninput = () => note.setCustomValidity(/[^\s\p{C}]/u.test(note.value) ? '' :
        (window.MoshLanguage?.uiPlain('اكتب سبب الإرجاع.') || 'اكتب سبب الإرجاع.'));
      void loadMarketing(v,form);
    }
    form.onsubmit = async event => {
      event.preventDefault();
      if (v.busy || !form.reportValidity()) return;
      const input = {version:v.version,command,note:form.elements.note.value.trim()};
      if (command === 'reroute') input.department = form.elements.department.value;
      if (command === 'publish_return') {
        if (form.elements.employeeId.disabled || !input.note) return;
        input.employeeId = form.elements.employeeId.value;
      }
      v.busy = true;
      ui().busy(v.dialog,true);
      try {
        await window.MoshApi.flush();
        ui().guard(v.session);
        const current = find(v.id);
        if (current?._version !== v.version || !actions(current).includes(command)
            || (command === 'reroute' && !current.followUpDestinations?.includes(input.department))) {
          throw new Error('تغيّرت المهمة. حدّث القائمة وافتح المهمة مجدداً.');
        }
        const path = '/r34/tasks/'+encodeURIComponent(v.id)+'/follow-up';
        const result = await ui().commit(v.request,path,input,'POST',v.session);
        if (String(result?.id) !== v.id || (result.task !== null &&
            (String(result.task?.id) !== v.id || !Number.isInteger(result.task?._version)))) {
          throw new Error('تعذّر تأكيد حالة المهمة. حدّث القائمة.');
        }
        await finish(v,result);
      } catch (error) {
        if (v.dialog.open) ui().error(v.dialog,error);
        if ([403,404,409].includes(error.status)) window.MoshTaskInbox49?.requestRefresh?.();
      } finally {
        v.busy = false;
        if (v.dialog.open) ui().busy(v.dialog,false);
      }
    };
  }
  document.addEventListener('click', event => {
    const b = event.target.closest?.('[data-follow-command]');
    if (!b || b.disabled) return;
    event.preventDefault();
    event.stopPropagation();
    const t = find(b.dataset.followTask);
    if (!t || String(t._version) !== b.dataset.followVersion) {
      window.MoshUI19?.toast?.('تغيّرت المهمة. حدّث القائمة وافتح المهمة مجدداً.');
      return;
    }
    open(t,b.dataset.followCommand,b.closest('.mw08-workspace'));
  },true);
  window.MoshTaskFollowUp = {category,summary,label,waiting,buttons,decision,requiresReview,blocksCompletion,actions,queueRoute};
})();
