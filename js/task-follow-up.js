/* Ordinary tasks stay on a single record. Only the server grants a handoff action. */
(() => {
  'use strict';
  const dialogId = 'taskFollowUpDialog';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  })[ch]);
  const markup = (ar, en) => window.MoshLanguage?.markup(ar, en) ?? esc(ar);
  const plain = (ar, en) => window.MoshLanguage?.uiPlain(window.MoshLanguage.uiCaption(ar, en)) ?? ar;
  const ui = () => window.Mosh34;
  const names = {
    handoff: ['تحويل المهمة','Transfer task'],
    manager_publish: ['اعتماد وإرسال للنشر','Approve and send for publishing'],
    manager_finish: ['إنهاء دون نشر','Finish without publishing'],
    return_sender: ['إعادة للمرسل', 'Return to sender'],
    request_info: ['طلب استكمال المعلومات', 'Request missing information'],
    publish: ['تم النشر', 'Published'],
    confirm_published: ['تم الإنهاء والنشر', 'Confirm completion and publishing'],
    publish_return: ['إرجاع للتعديل في التسويق', 'Return to Marketing for revision'],
    request_review: ['تسليم لطالب التنفيذ', 'Deliver to requester'],
    request_changes: ['طلب تعديل', 'Request changes'],
    deliver: ['اعتماد نهائي وتسليم', 'Approve and deliver'],
    supplement: ['تحويل لقسم آخر','Send to another department'],
    reroute: ['تحويل لقسم آخر', 'Send to another department']
  };
  const success = {
    handoff: ['تم تحويل المهمة.','Task transferred.'],
    manager_publish: ['أُرسلت المهمة لقسم النشر للتوزيع.','Sent to Publishing for assignment.'],
    manager_finish: ['أُرسلت المهمة للمدير التنفيذي لاعتماد السعر.','Sent for executive pricing approval.'],
    return_sender: ['أُعيدت المهمة للمرسل للمتابعة.', 'Returned to the sender for follow-up.'],
    request_info: ['أُعيدت المهمة لطالب التنفيذ لاستكمال المعلومات.', 'Returned to the requester for missing information.'],
    publish: ['سُجّل النشر ومبلغ التمويل. عادت المهمة لموظف التسويق لتأكيد الإنهاء.', 'Publication and spend recorded. Marketing can now confirm completion.'],
    confirm_published: ['تم تأكيد النشر وإنهاء المهمة.', 'Publication confirmed and task completed.'],
    publish_return: ['أُعيدت المهمة إلى موظف التسويق للتعديل.', 'Returned to Marketing for revision.'],
    request_review: ['تم تسليم العمل لطالب التنفيذ.', 'Work delivered to the requester.'],
    request_changes: ['أُعيدت المهمة للمنفّذ للتعديل.', 'Returned to the assignee for changes.'],
    deliver: ['تمّ التسليم للمرسل للمتابعة.', 'Delivered to the sender for follow-up.'],
    supplement: ['أُرسلت المهمة للاستكمال وبقيت المراجعة محفوظة.','Sent for additional work. Your review is still pending.'],
    reroute: ['أُرسلت المهمة للقسم للتوزيع.', 'Sent to the department for assignment.']
  };
  const find = id => (state.salesTasks || []).find(t => String(t.id) === String(id));
  const opinion = t => t?.status === 'in_progress' && !t.archivedAt && !t.deletedAt &&
    (t.socialFlow?.stage === 'opinion' || t.followUp?.stage === 'opinion');
  const selfAssignment = t => {
    const route = t?.socialFlow || t?.followUp;
    return !!t?.assigneeId && !t.returnedForRevision && route?.assignedById === t.assigneeId &&
      route?.handoffFrom?.id === t.assigneeId;
  };
  const revision = t => !selfAssignment(t) && (t?.returnedForRevision || t?.followUp?.stage === 'changes' ||
    (t?.socialFlow?.stage === 'production' && !!t.socialFlow.revisionNote));
  const receiptLabel = t => revision(t) ? 'استلام التعديل' : 'استلام المهمة';
  // Both direct assignments and earlier approved ones use the publication controls.
  const awaitingPublication = t => !t?.pendingManagerDistribution && (t?.followUpActions?.includes('publish') ||
    (t?.department === 'النشر' && !!t.assigneeId && t.followUp?.stage === 'routed' &&
      (t.followUp.publishingDirect === true || t.followUp.publishingApproved === true)));
  const requiresReview = t => !t?.pendingManagerDistribution &&
    (awaitingPublication(t) || t?.followUp?.stage === 'changes' || (t?.followUp?.requiresReview === true && !!(t.assigneeId || t.assignee)));
  // Older submissions can still be handed to their requester, never closed by generic manager approval.
  const decision = t => opinion(t) || (['review','final','published'].includes(t?.followUp?.stage) ||
    (t?.employeeState === 'submitted' && requiresReview(t))) && !t.followUpWaiting;
  const blocksCompletion = t => requiresReview(t) || decision(t);
  // The original requester may work on a returned file before deciding. This
  // never grants a receipt, a normal submission or a manager approval.
  function canTimeReview(t) {
    if (t?.followUp?.stage !== 'review' && t?.socialFlow?.stage !== 'requester_review') return false;
    const actor = window.MoshApi?.user, id = String(actor?.employeeId || '');
    if (!id || actor.active === false || actor.mustChange || String(t.assigneeId) !== id ||
        t.status !== 'in_progress' || t.pendingManagerDistribution || t.followUpWaiting ||
        t.archivedAt || t.deletedAt || t.keyAccountFlow?.status === 'pending' ||
        !['new','working','paused'].includes(t.employeeState)) return false;
    if (t.socialFlow) {
      return t.socialFlow.stage === 'requester_review' && actor.canExecuteMarketingAssignment === true &&
        !!window.MoshSocialSubtask?.marketingAssignment?.(t);
    }
    return t.followUp.senderId === id && t.department === t.followUp.senderDepartment &&
      actions(t).includes('request_changes');
  }
  const missingInfo = t => (t?.socialFlow?.stage === 'key_account' && t.socialFlow.returnedForInfo === true) ||
    (t?.followUp?.stage === 'returned' && t.followUp.returnedForInfo === true);
  const actions = t => {
    if (!t || t.followUpWaiting) return [];
    const list = (Array.isArray(t.followUpActions) ? t.followUpActions : []).filter(a=>Object.hasOwn(names,a));
    return t.handoffAvailable ? ['handoff',...list.filter(a=>!['reroute','supplement','manager_publish'].includes(a))] : list;
  };
  const deliveredRevision = (t,command) => command === 'request_changes' && t.followUp?.stage === 'delivered';
  const commandTitle = (t,command) => command === 'handoff' && opinion(t)
    ? ['إبداء الرأي أو تحويل المهمة','Give feedback or transfer']
    : command === 'handoff' && t.socialFlow?.publishingQueue
    ? ['توزيع للنشر','Assign publisher'] : deliveredRevision(t,command)
    ? ['طلب تعديل من القسم المنفّذ','Request changes from the production department']
    : command === 'reroute' && !queueRoute(t) ? ['تحويل المهمة','Transfer task'] : names[command];
  // Incoming work may have no recorded sender. Only the server decides which options exist.
  const transfer = command => command === 'reroute' || command === 'supplement';
  const queueRoute = t => actions(t).includes('reroute') && (t.pendingManagerDistribution ||
    (!t.assigneeId && !t.assignee && (!t.employeeState || t.employeeState === 'new')));

  // Both workflows use the same selector. Resolve employee choices against
  // this task's server-issued roster, never a global staff list or display name.
  function transferMenu(employees, departments, marketingTeam = false) {
    const people = new Map();
    for (const person of Array.isArray(employees) ? employees : []) {
      if (![person?.id,person?.department,person?.name].every(v => typeof v === 'string' && v.trim())) continue;
      if (person.department === 'النشر') continue;
      people.set('employee:'+JSON.stringify([person.department,person.id]),person);
    }
    const option = (value,title) => '<option data-mosh-record value="'+esc(value)+'">'+esc(title)+'</option>';
    const depts = departments.map(name => option(name,name)).join('');
    if (!people.size) return {people,html:depts};
    const group = (ar,en,content) => content ? '<optgroup label="'+
      esc(plain(ar,en))+'">'+content+'</optgroup>' : '';
    let team = '', direct = '';
    for (const [key,p] of people) {
      if (marketingTeam && p.department === 'التسويق') team += option(key,p.name);
      else direct += option(key,p.name+' — '+p.department);
    }
    return {people,html:group('موظفو التسويق','Marketing team',team) +
      group('الموظفون المكلّفون بهذه المهمة','Assigned employees',direct) +
      group('الأقسام · للتوزيع من المدير','Departments · manager assignment',depts)};
  }

  // Opening a review never starts the timer or changes the receipt state.
  function category(t) {
    if (t?.followUpWaiting) return 'review';
    if (!t || t.pendingManagerDistribution || t.deletedAt || t.archivedAt ||
        (t.status && !['new','in_progress'].includes(t.status))) return '';
    if (opinion(t)) return 'opinion';
    // The publication notice is a new, confirmation-only item in Marketing.
    if (t.followUp?.stage === 'published' || (t.employeeState === 'new' && selfAssignment(t))) return 'new';
    if (decision(t)) return 'returned';
    if (['submitted','approved','finished','working'].includes(t.employeeState)) return '';
    if ((!t.employeeState || t.employeeState === 'new') &&
        (revision(t) || missingInfo(t) || t.followUp?.repeat || ['returned','delivered'].includes(t.followUp?.stage))) return 'returned';
    if (t.returnedForRevision && t.employeeState !== 'received' && !window.MoshReceiptModel49?.receipt?.(t)) return 'returned';
    return '';
  }
  function label(t) {
    if (opinion(t)) return 'للاطلاع وإبداء الرأي';
    const f = t?.followUp;
    if (t?.followUpWaiting) return f?.stage === 'final' ? 'بانتظار الاعتماد النهائي' :
      plain('تم التسليم إلى','Delivered to') + ' ' + (f?.senderName || plain('طالب التنفيذ','the requester'));
    if (f?.stage === 'published') return 'تم النشر · بانتظار تأكيد الإنهاء';
    if (category(t) !== 'returned') return '';
    if (missingInfo(t)) return 'معادة للمتابعة · معلومات ناقصة';
    if (awaitingPublication(t)) return 'بانتظار تأكيد النشر';
    if (requiresReview(t) && t.employeeState === 'submitted') return 'بانتظار الإرسال إلى طالب التنفيذ';
    return ({
      returned:'مطلوب متابعة الطلب', review:'مطلوب منك مراجعة العمل', changes:'تعديل مطلوب',
      final:'مطلوب الاعتماد النهائي والتسليم', delivered:'تم التسليم لك للمتابعة'
    })[f?.stage] || 'معادة للمتابعة';
  }
  function summary(t) {
    const route = t?.socialFlow || t?.followUp;
    if (opinion(t)) {
      return '<div class="task-follow-note"><span dir="auto">'+markup('طلب إبداء الرأي من','Feedback requested by')+
        ' <bdi data-mosh-record>'+esc(route.opinionFrom?.name)+'</bdi>'+
        (route.opinionNote ? ' · '+esc(route.opinionNote) : '')+'</span></div>';
    }
    const from = route?.handoffFrom;
    const parts = [];
    if (from?.name) parts.push(markup('المرسل','Sender')+' · '+esc(from.name)+' — '+esc(from.department));
    if (route?.assignedByName) parts.push(markup('وزّعها','Assigned by')+' · '+esc(route.assignedByName));
    if (from && (route.handoffNote || route.note)) parts.push(esc(route.handoffNote || route.note));
    const note = parts.length ? '<div class="task-follow-note"><span dir="auto">'+parts.join(' · ')+'</span></div>' : '';
    if (!from) return note + originalSummary(t);
    // A handoff after publication keeps the original spend visible on return to Marketing.
    return note + (route.stage === 'published' && !t.followUpWaiting ? publicationSummary(route) : '');
  }
  function originalSummary(t) {
    const f = t?.followUp;
    if (['published','completed'].includes(f?.stage) && !t.followUpWaiting) return publicationSummary(f);
    if (t?.socialFlow?.handoffNote && (missingInfo(t) ||
        (t.socialFlow.senderId && ['production_assignment','distribution'].includes(t.socialFlow.stage)))) {
      return '<div class="task-follow-note" data-mosh-record><span dir="auto">'+esc(t.socialFlow.handoffNote)+'</span></div>';
    }
    // Keep the requested changes visible after the worker accepts or starts this round.
    if (t?.followUpWaiting || (category(t) !== 'returned' &&
        !((f?.stage === 'changes' || missingInfo(t)) && ['received','working','paused'].includes(t.employeeState)))) return '';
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
      (opinion(t) || ['deliver','request_review','publish','confirm_published'].includes(command) ? ' primary' : '') +
      '" data-follow-command="' + command + '" data-follow-task="' + esc(t.id) +
      '" data-follow-version="' + esc(t._version) + '">' + markup(...commandTitle(t,command)) + '</button>').join('');
  }
  function recipient(t, command) {
    const f = t.followUp || {};
    if (command === 'request_changes') return esc(f.workerName);
    return esc(f.senderName || t.followUpSenderName || '');
  }
  // Keep entered ad spend as decimal text. Zero means the post was organic.
  function spend(raw) {
    const amount = String(raw ?? '').trim().replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0) & 15)).replace(/٫/g,'.');
    return /^\d{1,12}(?:\.\d{1,2})?$/.test(amount) ? amount : '';
  }
  function publicationSummary(f = {}) {
    const amount = spend(f.spentAmount);
    if (!amount || !SALES_CATALOG_CURRENCIES.includes(f.currency)) return '';
    return '<div class="task-follow-note"><strong>' + markup('مبلغ التمويل المصروف','Amount spent') +
      ' · <bdi dir="ltr" data-mosh-record>' + amount + ' ' + esc(f.currency) + '</bdi></strong>' +
      (f.publisherName ? '<span>' + markup('نشرها','Published by') + ' · <bdi data-mosh-record>' +
        esc(f.publisherName) + '</bdi></span>' : '') + '</div>';
  }
  function publishFields(to, additional) {
    const title = additional ? markup('مبلغ التمويل الإضافي','Additional amount spent') : markup('مبلغ التمويل المصروف','Amount spent');
    const hint = additional
      ? markup('أدخل المبلغ الإضافي لهذا النشر فقط. إذا لم تُنفق مبلغاً إضافياً، أدخل 0.',
        'Enter only the additional spend for this publication. Enter 0 if there was no additional spend.')
      : markup('أدخل 0 إذا لم يُصرف أي مبلغ. تعود المهمة لموظف التسويق لتأكيد الإنهاء.',
        'Enter 0 if nothing was spent. The task returns to Marketing for final confirmation.');
    return '<div class="task-publish-spend"><label>' + title +
      '<input name="spentAmount" type="text" dir="ltr" inputmode="decimal" required autocomplete="off" placeholder="0.00"></label>' +
      '<label>' + markup('العملة','Currency') + '<select required name="currency" dir="ltr" data-mosh-select-search="off">' +
      SALES_CATALOG_CURRENCIES.map(code => '<option data-mosh-record>'+esc(code)+'</option>').join('') + '</select></label></div>' +
      '<div data-funding-picker hidden></div>' +
      '<small>' + hint + '</small>' +
      (to ? '<p>' + markup('المستلم','Recipient') + ' · <bdi data-mosh-record>' + to + '</bdi></p>' : '');
  }
  function formHtml(t, command, menu) {
    const to = recipient(t,command);
    const header = '<form data-follow-form><h3 data-mosh-record>' + (window.MoshTaskUI?.titleHtml?.(t)??esc(t.title)) + '</h3>';
    const footer = '<footer class="r34-actions"><button type="submit" class="r34-btn primary">' +
      markup(...commandTitle(t,command)) + '</button><button type="button" class="r34-btn" data-follow-cancel>' +
      markup('إلغاء','Cancel') + '</button></footer></form>';
    if (command === 'handoff') return header +
      (opinion(t) ? summary(t) : '') +
      '<button class="r34-btn" type="button" data-back-sender hidden></button>'+
      '<label>'+markup('القسم المستلم','Receiving department')+
      '<select name="department" required data-mosh-select-search="off"><option value="">'+markup('جارٍ التحميل…','Loading…')+'</option></select></label>'+
      '<label hidden data-recipient>'+markup('المستلم','Recipient')+'<select name="employeeId" data-mosh-select-search="off"></select></label>'+
      '<small role="status" data-route-hint></small><label>'+(opinion(t)
        ? markup('رأيك أو ملاحظتك (اختياري)','Feedback or note (optional)')
        : markup('ملاحظة للمستلم (اختياري)','Note for recipient (optional)'))+
      '<textarea name="note" rows="2" maxlength="2000"></textarea></label>'+footer;
    if (command === 'manager_publish') return header + '<p>' +
      markup('سيستلم مدير قسم النشر المهمة لتوزيعها على موظفيه.', 'The publishing manager will receive this task for assignment.') + '</p>' + footer;
    if (command === 'manager_finish') return header + '<p>' +
      markup('ستُغلق المهمة وتُرسل للمدير التنفيذي لاعتماد السعر دون نشر.', 'Close this task and send it for executive pricing approval without publishing.') + '</p>' + footer;
    if (command === 'publish') return header + publishFields(to, t.followUp?.additionalPublication === true) + footer;
    if (command === 'confirm_published') return header + publicationSummary(t.followUp) +
      '<small>' + markup('بعد التأكيد تنتهي المهمة وتنتقل لاعتماد السعر لدى المدير التنفيذي.',
        'Confirmation closes the task and sends it for executive pricing approval.') + '</small>' + footer;
    const route = transfer(command);
    const publishing = command === 'publish_return';
    const requestInfo = command === 'request_info';
    const afterDelivery = deliveredRevision(t,command);
    const guidance = command === 'supplement'
      ? markup('بعد التسليم ترجع لك المهمة للمتابعة.',
          'After delivery, the task returns to you for follow-up.')
      : command === 'request_review'
      ? markup('ينتهي دورك عند التسليم. يمكن لطالب التنفيذ طلب تعديل عند الحاجة.',
          'Delivery completes your part. The requester can ask for changes if needed.')
      : command === 'request_changes' && t.followUp?.stage === 'final'
      ? markup('تعود المهمة إلى المنفّذ ليسلّم العمل المعدّل لطالب التنفيذ مباشرةً.',
          'The employee delivers the revised work directly to the requester.')
      : afterDelivery
      ? markup('تعود المهمة إلى المنفّذ السابق، أو إلى مدير القسم لإعادة توزيعها إذا لم يعد المنفّذ متاحاً. يصلك العمل بعد التعديل مباشرةً.',
          'The previous employee receives your request. If unavailable, their manager reassigns it. The revised work comes directly to you.')
      : requestInfo ? markup('تعود نفس المهمة إلى طالب التنفيذ مع ملاحظتك ليستكمل المعلومات.',
          'The task returns to the requester with your note so they can provide the missing information.') : '';
    const noteLabel = command === 'supplement' ? markup('ما المطلوب من القسم الآخر؟ (إلزامي)','What else is needed? (required)')
      : publishing ? markup('سبب الإرجاع (إلزامي)','Reason for return (required)')
      : requestInfo ? markup('ما المعلومات الناقصة؟ (إلزامي)','What information is missing? (required)')
      : ['return_sender','request_changes'].includes(command)
      ? markup('ما التعديل المطلوب؟', 'What needs to change?')
      : markup('ملاحظة للمستلم (اختياري)', 'Note for recipient (optional)');
    return header +
      (publishing ? '<label>' + markup('موظف التسويق المستلم','Marketing recipient') +
        '<select name="employeeId" required disabled data-mosh-select-search="off"></select></label>' +
        '<small role="status" data-return-status>' + markup('جارٍ تحميل الموظفين…','Loading employees…') + '</small>' +
        '<small>' + markup('تعود المهمة مع ملاحظتك إلى الموظف المختار ليعدّلها ويعيد إرسالها للنشر.',
          'The selected employee receives this task and your note, and can resubmit it for publishing after revision.') + '</small>'
        : route ? '<label>' + (menu.people.size ? markup('المستلم','Recipient') : markup('القسم المستلم','Receiving department')) +
        '<select name="department" required><option value="">' +
        (menu.people.size ? markup('اختر موظفاً أو قسماً','Choose an employee or department') : markup('اختر القسم','Choose a department')) +
        '</option>' + menu.html + '</select></label><small>' +
        (menu.people.size ? markup('اختر اسماً للإرسال مباشرةً، أو قسماً ليوزّع مديره المهمة.',
          'Choose an employee to send directly or a department for its manager to assign.')
          : markup('ستصل المهمة لمدير القسم المختار للتوزيع، وتُحفظ الملاحظة في محادثة المهمة.',
          'The receiving manager will assign the task. Your note will appear in the task chat.')) + '</small>'
        : to ? '<p>' + (afterDelivery ? markup('المنفّذ السابق','Previous assignee') : markup('إلى','To')) +
          ' <b data-mosh-record>' + to + '</b></p>' : '') +
      (guidance ? '<small>'+guidance+'</small>' : '') +
      '<label>' + noteLabel + '<textarea name="note" dir="auto" rows="3" ' +
      (publishing || requestInfo || command === 'supplement' ? 'required maxlength="1000"' : 'maxlength="2000"') + '></textarea></label>' +
      (afterDelivery
        ? '<small>'+markup('اكتب التعديل هنا، أو اترك الحقل فارغاً لاستخدام آخر تعليق نصّي كتبته بعد التسليم.',
            'Describe the changes here or leave this blank to use your last text comment after delivery.')+'</small>'
        : ['return_sender','request_changes'].includes(command)
        ? '<small>' + markup('إذا كتبت المطلوب في المحادثة، يمكنك ترك هذا الحقل فارغاً.',
            'You can leave this blank if you already explained it in the conversation.') + '</small>' : '') +
      footer;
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
    window.MoshUI19?.toast?.(...(v.opinionRequest ? ['أُرسلت المهمة لمدير قسمك لإبداء الرأي.','Feedback requested from your manager.']
      : v.opinionReturn ? ['أُعيدت المهمة للمرسل للمتابعة.','Returned to the sender for follow-up.']
      : v.takeTask ? ['أُضيفت المهمة إلى مهامك الجديدة.','Task added to your new tasks.']
      : v.sentForPublishing ? (v.direct ? ['أُرسلت المهمة مباشرةً إلى موظف النشر.','Task sent directly to the publisher.'] : success.manager_publish) : v.direct
      ? ['أُرسلت المهمة مباشرةً إلى الموظف المختار.','Task sent directly to the selected employee.'] : v.afterDelivery
      ? ['أُرسل طلب التعديل إلى القسم المنفّذ.','Revision requested from the production department.'] : v.approval ? ['أُرسلت لمدير التسويق لاعتماد النشر.','Sent for Marketing approval.'] : success[v.command]));
    void window.MoshAlerts19?.refresh?.(true);
    try {
      await window.MoshApi.refresh();
      ui().guard(v.session);
      repaint(v);
    } catch {
      if (String(window.MoshApi.user?.id) === v.session.owner) window.MoshTaskInbox49?.requestRefresh?.();
    }
  }
  async function loadHandoff(v,form,t) {
    const dept = form.elements.department, employee = form.elements.employeeId;
    const submit = form.querySelector('[type=submit]'), hint = form.querySelector('[data-route-hint]');
    const back = form.querySelector('[data-back-sender]');
    const option = (value,text) => new Option(text,value);
    submit.disabled = true;
    try {
      const data = await ui().request('/r34/tasks/'+encodeURIComponent(v.id)+'/handoff-options',{cache:'no-store'},v.session);
      if (!v.dialog.open || !form.isConnected) return;
      if (String(data.id) !== v.id || data.version !== v.version || find(v.id)?._version !== v.version)
        throw new Error('تغيّرت المهمة. حدّث القائمة.');
      const teams = new Map(Object.entries(data.teams));
      if (v.publishingOnly) {
        const team = teams.get('النشر');
        dept.disabled = true;
        dept.replaceChildren(option('النشر',plain('النشر','Publishing')));
        if (!team || team.approval || (!team.manager && !team.employees?.length)) {
          hint.textContent = plain('لا يوجد مستلم متاح للنشر حالياً. لم تتغيّر المهمة.','No publisher is available. The task has not changed.');
          return;
        }
      }
      const route = t.socialFlow || t.followUp;
      const from = data.sender || route?.opinionFrom || route?.handoffFrom;
      const reviewing = opinion(t);
      const previous = teams.get(from?.department);
      if (!v.publishingOnly) dept.replaceChildren(option('',plain('اختر القسم','Choose department')),
        ...Array.from(teams,([name,team])=>option(name,team.approval ? plain('النشر · عبر مدير التسويق','Publishing · via Marketing approval') : name)));
      if (!teams.size) hint.textContent = plain('لا يوجد مستلم متاح حالياً.','No recipient available.');
      const updateAction = () => {
        const team = teams.get(dept.value);
        const person = team?.employees?.find(p=>p.id === employee.value);
        v.opinionRequest = !!team?.opinion && !person;
        v.opinionReturn = reviewing && !!person && person.id === from?.id && dept.value === from.department;
        v.takeTask = reviewing && !!person?.self;
        const publishing = team && !team.approval && dept.value === 'النشر' && t.department !== 'النشر';
        hint.textContent = team?.approval ? plain('ستُرسل لمدير التسويق للاعتماد أولاً.','Goes to the Marketing manager for approval first.')
          : v.opinionRequest ? plain('تظهر عند مدير قسمك ضمن «إبداء الرأي».','Appears in your manager’s feedback inbox.')
          : v.takeTask ? plain('ستظهر في مهامك الجديدة دون بدء التوقيت.','Adds the task to your new tasks without starting a timer.')
          : publishing && team.manager && !person ? plain('يستلم مدير قسم النشر المهمة لتوزيعها.','The Publishing manager will assign the task.')
          : !teams.size ? plain('لا يوجد مستلم متاح حالياً.','No recipient available.') : '';
        submit.textContent = team?.approval ? plain('طلب اعتماد النشر','Request publishing approval')
          : v.opinionRequest ? plain('إرسال لإبداء الرأي','Request feedback')
          : v.opinionReturn ? plain('إرجاع للمرسل','Return to sender')
          : v.takeTask ? plain('إسناد لنفسي','Assign to myself')
          : publishing ? plain('إرسال للنشر','Send for publishing') : plain('تحويل المهمة','Transfer task');
        submit.disabled = !team || (!team.manager && !team.approval && !person);
      };
      employee.onchange = updateAction;
      dept.onchange = () => {
        const team = teams.get(dept.value);
        employee.replaceChildren();
        employee.disabled = !team || !!team.approval;
        form.querySelector('[data-recipient]').hidden = employee.disabled;
        employee.required = !employee.disabled && !team.manager;
        if (team && !team.approval) {
          employee.add(option('',team.manager ? team.manager+' — '+(team.opinion
            ? plain('لإبداء الرأي','For feedback') : plain('مدير القسم للتوزيع','Manager for assignment'))
            : plain('اختر الموظف','Choose employee')));
          for (const p of team.employees) {
            const name = p.self ? plain('إسناد لنفسي','Assign to myself')+' — '+p.name
              : reviewing && p.id === from?.id ? plain('إرجاع إلى','Return to')+' '+p.name : p.name;
            employee.add(option(p.id,name));
          }
        }
        updateAction();
      };
      if (!v.publishingOnly && previous && !previous.approval && (previous.managerId === from.id || previous.employees.some(p=>p.id === from.id))) {
        back.hidden = false;
        back.textContent = (previous.opinion && previous.managerId === from.id
          ? plain('طلب رأي المدير','Request manager feedback') : plain('إعادة إلى المرسل','Return to sender'))+' · '+from.name;
        back.onclick = () => {
          dept.value=from.department;
          dept.onchange();
          employee.value=previous.managerId === from.id ? '' : from.id;
          updateAction();
          form.elements.note.focus();
        };
      }
      v.teams = teams;
      if (v.publishingOnly) {
        dept.onchange();
      } else if (reviewing && teams.has(t.department)) {
        dept.value = t.department;
        dept.onchange();
      } else if (t.socialFlow?.publishingQueue && teams.has('النشر')) {
        dept.value = 'النشر';
        dept.onchange();
      }
    } catch (error) {
      if (v.dialog.open) ui().error(v.dialog,error);
    }
  }
  // The Marketing finish dialog uses the same checked handoff, never a generic task submission.
  function openPublishing(t) {
    const current = find(t.id);
    if (!current || current._version !== t._version || !actions(current).includes('handoff')) {
      window.MoshUI19?.toast?.('الإرسال للنشر غير متاح حالياً. حدّث المهمة وحاول مجدداً.',
        'Publishing is unavailable. Refresh the task and try again.');
      window.MoshTaskInbox49?.requestRefresh?.();
      return;
    }
    const workspace = [...document.querySelectorAll('.mw08-workspace')].find(el=>el.dataset.taskId === String(t.id));
    open(current,'handoff',workspace,!current.socialFlow?.publishingQueue);
  }
  function open(t,command,workspace,publishingOnly=false) {
    if (!ui() || document.getElementById(dialogId)?.open || !actions(t).includes(command)) return;
    if (command === 'confirm_published' && !publicationSummary(t.followUp)) {
      window.MoshUI19?.toast?.('تعذّرت قراءة مبلغ التمويل. حدّث المهمة قبل تأكيد الإنهاء.',
        'The recorded spend is missing. Refresh the task before confirming completion.');
      window.MoshTaskInbox49?.requestRefresh?.();
      return;
    }
    const v = {id:String(t.id),version:t._version,command,department:t.department,workspace,publishingOnly,afterDelivery:deliveredRevision(t,command),
      session:ui().snapshot(),request:{},busy:false};
    const title = publishingOnly ? ['إرسال للنشر','Send for publishing'] : commandTitle(t,command);
    const menu = transfer(command) && transferMenu(queueRoute(t) ? [] : t.followUpEmployees, t.followUpDestinations || [], actions(t).includes('manager_finish'));
    v.dialog = ui().dialog(dialogId,window.MoshLanguage?.uiCaption(...title) ?? title[0],
      formHtml(t,command,menu),true);
    const form = v.dialog.querySelector('[data-follow-form]');
    if (command === 'handoff') void loadHandoff(v,form,t);
    form.querySelector('[data-follow-cancel]').onclick = () => ui().close(dialogId);
    if (command === 'publish') {
      const amount = form.elements.spentAmount;
      v.cardPicker = window.MoshPublishingCardPicker?.attach(form,v.session,null,t.customerId);
      amount.oninput = () => amount.setCustomValidity(spend(amount.value) ? '' :
        plain('أدخل مبلغاً من 0 حتى 999999999999.99 بخانتين عشريتين كحد أقصى.',
          'Enter an amount from 0 to 999999999999.99 with up to two decimal places.'));
    }
    if (command === 'publish_return' || command === 'request_info' || command === 'supplement') {
      const note = form.elements.note;
      const required = command !== 'publish_return' ? ['اكتب المعلومات الناقصة.','Describe the missing information.']
        : ['اكتب سبب الإرجاع.','Enter a reason for the return.'];
      note.oninput = () => note.setCustomValidity(/[^\s\p{C}]/u.test(note.value) ? '' : plain(...required));
      if (command === 'publish_return') void loadMarketing(v,form);
    }
    form.onsubmit = async event => {
      event.preventDefault();
      if (command === 'publish') form.elements.spentAmount.oninput();
      if (v.busy || !form.reportValidity()) return;
      const input = {version:v.version,command};
      if (form.elements.note) input.note = form.elements.note.value.trim();
      if (command === 'publish') {
        input.spentAmount = spend(form.elements.spentAmount.value);
        input.currency = form.elements.currency.value;
        if (!input.spentAmount || !SALES_CATALOG_CURRENCIES.includes(input.currency)) return;
        if (v.cardPicker && !v.cardPicker.apply(input)) return;
      }
      if (command === 'handoff') {
        input.department = form.elements.department.value;
        const team = v.teams?.get(input.department);
        if (!team || (v.publishingOnly && (input.department !== 'النشر' || team.approval))) return;
        delete input.command;
        if (!team.approval && form.elements.employeeId.value) input.employeeId = form.elements.employeeId.value;
        if (!team.approval && !team.manager && !input.employeeId) return;
        v.approval = !!team.approval;
        v.sentForPublishing = !v.approval && input.department === 'النشر' && v.department !== 'النشر';
        v.direct = !!input.employeeId;
      }
      if (transfer(command)) {
        const value = form.elements.department.value;
        const direct = menu.people.get(value);
        input.department = direct?.department ?? value;
        if (direct) input.employeeId = direct.id;
        v.direct = !!direct;
      }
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
            || (transfer(command) && (v.direct
              ? queueRoute(current) || !current.followUpEmployees?.some(p=>p.id === input.employeeId && p.department === input.department)
              : !current.followUpDestinations?.includes(input.department)))) {
          throw new Error('تغيّرت المهمة. حدّث القائمة وافتح المهمة مجدداً.');
        }
        const publish = command === 'manager_publish';
        const path = '/r34/tasks/'+encodeURIComponent(v.id)+(command === 'handoff' ? '/handoff' : publish ? '/approve-publishing' : '/follow-up');
        const result = await ui().commit(v.request,path,publish ? {version:v.version} : input,'POST',v.session);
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
  window.MoshTaskFollowUp = {openPublishing,opinion,receiptLabel,category,summary,label,waiting,buttons,decision,canTimeReview,requiresReview,blocksCompletion,actions,queueRoute,transferMenu,awaitingPublication};
})();
