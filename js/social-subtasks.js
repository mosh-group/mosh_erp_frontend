/* A social task keeps the same id and conversation throughout its handoffs.
   The server issues the possible actions and recipient directory for each step. */
(() => {
  'use strict';
  const dialogId = 'moshSocialHandoff';
  const endpoint = '/r34/social-subtasks/';
  const ui = window.Mosh34;
  const {E} = ui;
  const label = (ar,en) => window.MoshLanguage?.markup(ar,en) ?? E(ar);
  const caption = (ar,en) => window.MoshLanguage?.uiCaption(ar,en) ?? ar;
  const plain = (ar,en) => E(window.MoshLanguage?.uiPlain(caption(ar,en)) ?? ar);
  const user = () => window.MoshApi?.user;
  // Older sessions only have the legacy client-approval flag.
  const canReceive = () => (user()?.canReceiveSocialTasks ?? user()?.canUseKeyAccountFlow) === true;
  const find = id => state.salesTasks?.find(t => String(t.id) === String(id));
  const step = t => t?.socialFlow?.stage || t?.legacySocialStage;
  const pending = t => t?.status === 'in_progress' && !t.archivedAt && !t.deletedAt && t.keyAccountFlow?.status !== 'pending'
    && ['distribution','key_account','production_assignment','production','production_review',
      'requester_review','production_approval','approval','publishing','published'].includes(step(t));
  const team = t => pending(t) && step(t) === 'production' && t.socialFlow?.pendingProductionIds?.length > 0;
  // Tasks routed to a department before the dedicated assignment stage had no assignee.
  const assignment = t => step(t) === 'production_assignment' || (step(t) === 'production' && !t.assigneeId && !team(t));
  const managerStep = t => assignment(t) || ['production_review','production_approval'].includes(step(t));
  const manager = t => !!user()?.employeeId && typeof effectiveDepartmentManagers === 'function'
    && String(effectiveDepartmentManagers('work')[t.department] || '') === String(user().employeeId);
  const awaitingDecision = t => pending(t) && !t.parentTaskId && step(t) === 'approval'
    && canReceive() && !!user()?.employeeId
    && t.socialFlow?.keyAccountId === String(user().employeeId);
  const shared = t => team(t) || awaitingDecision(t) || (pending(t) && managerStep(t))
    || (pending(t) && step(t) === 'key_account' && t.employeeState === 'new'
    && t.socialFlow?.keyAccountIds?.length > 1);
  const queued = t => team(t) ? t.socialFlow.pendingProductionIds.includes(String(user()?.employeeId))
    : pending(t) && managerStep(t) ? manager(t)
    : awaitingDecision(t) || (shared(t) && canReceive() && t.socialFlow.keyAccountIds.includes(String(user().employeeId)));
  const handoffOnly = t => shared(t) || (pending(t) && (['distribution','approval','requester_review','published'].includes(step(t))
    || (t.legacySocialStage === 'key_account' && t.employeeState === 'submitted')));
  // A team has one task and many clocks. Never use the first assignee's state or
  // the total from an earlier department as this employee's execution time.
  const shareLabels = {
    start_share:['بدء تنفيذ حصتي','Start my part'],
    pause_share:['إيقاف حصتي مؤقتاً','Pause my part'],
    resume_share:['استئناف حصتي','Resume my part']
  };
  function myShare(t) {
    const id = user()?.employeeId;
    if (!id || !team(t) || !queued(t)) return null;
    const timer = t.socialFlow.productionTimers?.[id];
    const state = timer?.state || 'new';
    const command = state === 'working' ? 'pause_share' : state === 'paused' ? 'resume_share' : 'start_share';
    return {state,command,label:shareLabels[command],timing:timer || {totalMs:0}};
  }
  function shareTime(t) {
    const share = myShare(t), model = window.MoshWorkdayModel50;
    if (!share || !model) return '—';
    const at = window.MoshApi.serverNow?.() ?? Date.now();
    return model.duration(model.taskTiming({employeeState:share.state,workTiming:share.timing},at).totalElapsedMs);
  }
  function shareClock(t) {
    return '<span class="social-share-time">'+label('وقت حصتي','My time')+
      ' <bdi dir="ltr" role="timer" data-social-share-clock="'+E(t.id)+'">'+shareTime(t)+'</bdi></span>';
  }
  function refreshClocks() {
    document.querySelectorAll('[data-social-share-clock]').forEach(node => {
      const time = shareTime(find(node.dataset.socialShareClock));
      if (node.textContent !== time) node.textContent = time;
    });
  }
  // The workdesk serializes starts, pauses and day changes. Retain the same
  // request id on an uncertain retry, but never replay across accounts/versions.
  let clockRequest;
  async function changeShare(t,command) {
    const id = String(t.id), version = t._version, session = ui.snapshot(), api = window.MoshApi;
    const before = find(id);
    if (myShare(before)?.command !== command || before?._version !== version || !Number.isInteger(version))
      throw new Error('تغيّرت حالة حصتك. حدّث المهمة ثم حاول مجدداً.');
    if (api.isSaving?.() || (typeof appIsDirty !== 'undefined' && appIsDirty) || api.taskMatchesBaseline?.(before) === false)
      throw new Error('احفظ تعديلاتك قبل تغيير توقيت حصتك.');
    const key = JSON.stringify([session.owner,session.epoch,id,version,command]);
    if (clockRequest?.key !== key) clockRequest = {key};
    try {
      const result = await ui.commit(clockRequest,endpoint+encodeURIComponent(id),{command,version},'POST',session);
      ui.guard(session);
      const saved = result?.task, current = find(id);
      if (String(result?.id) !== id || String(saved?.id) !== id || !Number.isInteger(saved?._version) ||
          saved._version <= version || !current || current._version > saved._version || api.taskMatchesBaseline?.(current) === false ||
          myShare(saved)?.state !== (command === 'pause_share' ? 'paused' : 'working')) {
        window.MoshTaskInbox49?.requestRefresh?.();
        throw new Error('تعذّر تأكيد حالة مؤقّت حصتك. حدّث المهمة قبل المتابعة.');
      }
      api.acceptServerChanges([{resource:'tasks',id,data:saved}],session.owner);
      refreshClocks();
    } catch (error) {
      if ([404,409].includes(error.status)) {
        ui.guard(session);
        // A teammate can deliver while this workspace is open. Refresh the
        // server snapshot, never retry a write against a newer version.
        if (!await window.MoshTaskInbox49?.refreshTasks?.(true)) window.MoshTaskInbox49?.requestRefresh?.();
      }
      throw error;
    }
  }
  // An old client tracker can survive an ordinary handoff. Only a current
  // server grant for this employee's own assignment can unlock the task.
  function trackedAssignment(t, employeeId, read) {
    const f = t.followUp, actions = t.followUpActions;
    if (t.keyAccountFlow?.status !== 'tracking' || t.status !== 'in_progress' ||
        t.followUpWaiting || t.pendingManagerDistribution || t.sharedDistributionChild || t.sharedRootTaskId ||
        String(t.assigneeId ?? '') !== employeeId || !f?.senderId || !Array.isArray(actions)) return false;
    // A selected coworker has no review actions before receipt. The server
    // issues handoffAvailable only after checking the recipient's access.
    if (f.stage === 'routed' || f.stage === 'changes') {
      if (t.handoffAvailable !== true || t.assignmentMode !== 'follow_up' ||
          f.productionDepartment !== t.department || f.senderId === employeeId) return false;
      return f.stage === 'changes' ? f.workerId === employeeId : f.handoffFrom?.id === f.senderId;
    }
    if (f.senderId !== employeeId || f.senderDepartment !== t.department) return false;
    // Only the requester gets approve_review. A reviewer must not start a work timer.
    if (f.stage === 'review') return read && actions.includes('approve_review');
    if (f.stage === 'returned') return actions.includes('reroute');
    return f.stage === 'delivered' && (actions.includes('reroute') || actions.includes('request_changes'));
  }
  // A recipient can open this specific assignment without access to the department.
  function marketingAssignment(t, action = 'details') {
    const actor = user();
    if (actor?.canReceiveSocialTasks !== true || !actor.employeeId || actor.active === false || actor.mustChange ||
        t?.department !== 'التسويق' || t.deletedAt || t.archivedAt) return false;
    const read = action === 'view' || action === 'details';
    if (!read && (action !== 'status' || actor.canExecuteMarketingAssignment !== true || handoffOnly(t))) return false;
    const flow = t.socialFlow, employeeId = String(actor.employeeId);
    if (!flow && !t.legacySocialStage) {
      const assigned = read && !Object.hasOwn(t,'assigneeId') ? t.employeeId : t.assigneeId;
      return actor.marketingTasksOnly === true && String(assigned) === employeeId
        && ['new','in_progress'].includes(t.status) && !t.socialMediaTask && !t.customerPackageId
        && (!t.keyAccountFlow || trackedAssignment(t, employeeId, read))
        && t.origin !== 'personal-task' && !t.sharedDistributionRoot
        && !t.sharedTeamContainer && t.sharedNodeType !== 'team';
    }
    if (t.status !== 'in_progress') return false;
    if (step(t) === 'approval') return read && awaitingDecision(t);
    if (flow?.stage === 'key_account' && flow.keyAccountIds?.length > 1)
      return read && Array.isArray(flow.keyAccountIds) && queued(t);
    if (String(t.assigneeId) !== employeeId) return false;
    if (!flow) return t.legacySocialStage === 'key_account';
    return flow.keyAccountId === employeeId && (flow.stage === 'key_account' || (read && ['requester_review','published'].includes(flow.stage)));
  }
  const stages = {
    distribution:['بانتظار توزيع مدير التسويق','Awaiting assignment by the marketing manager'],
    key_account:['عند موظف التسويق','With Marketing'],
    production_assignment:['بانتظار توزيع مدير القسم المنفّذ','Awaiting assignment by the production manager'],
    production:['قيد التجهيز','In production'],
    production_review:['بانتظار المراجعة الأولية من مدير القسم المنفّذ','Awaiting preliminary manager review'],
    requester_review:['بانتظار مراجعة طالب التنفيذ من التسويق','Awaiting review by the Marketing requester'],
    production_approval:['بانتظار الاعتماد النهائي من مدير القسم المنفّذ','Awaiting final approval by the production manager'],
    approval:['بانتظار اعتماد مدير التسويق','Awaiting marketing manager approval'],
    publishing:['بانتظار النشر','Awaiting publication'],
    published:['تم النشر · بانتظار تأكيد الإنهاء','Published · Awaiting confirmation']
  };
  const labels = {
    return_for_info:['إعادة للمرسل','Return to sender'],
    request_info:['طلب استكمال المعلومات','Request missing information'],
    reroute:['تحويل لقسم آخر','Send to another department'],
    distribute:['توزيع على موظفي التسويق','Assign to Marketing staff'],
    route:['تحويل المهمة','Transfer task'],
    assign:['إسناد إلى موظفي القسم','Assign to department staff'],
    send_requester:['إرسال للتسويق للمراجعة','Send to Marketing for review'],
    send_manager:['إرسال لمدير القسم للمراجعة الأولية','Send to manager for preliminary review'],
    accept:['موافقة وإرسال للاعتماد النهائي','Accept and request final approval'],
    revise:['طلب تعديل من المنفّذ','Request changes from the employee'],
    finalize:['اعتماد نهائي وتسليم للتسويق','Approve and deliver to Marketing'],
    deliver:['تسليم حصتي','Deliver my part'],
    review:['إرسال للاعتماد','Request approval'],
    return:['إعادة لموظفي التسويق','Return to Marketing staff'],
    approve:['اعتماد وإرسال للنشر','Approve and assign publishing'],
    publish:['تم النشر','Published'],
    publish_transfer:['تحويل لموظف نشر','Transfer to another publisher'],
    publish_return:['إرجاع للتعديل في التسويق','Return to Marketing for revision'],
    complete:['تم إنهاء والنشر','Confirm completion and publishing'],
    claim:['استلام المهمة','Claim task']
  };
  const messages = {
    return_for_info:['أُعيدت المهمة للمرسل مع سبب الإرجاع.','Returned to the sender with your reason.'],
    request_info:['أُعيدت المهمة لطالب التنفيذ لاستكمال المعلومات.','Returned to the requester for missing information.'],
    reroute:['أُرسلت المهمة إلى مدير القسم المختار للتوزيع.','Sent to the receiving department manager for assignment.'],
    distribute:['أُرسلت المهمة إلى موظفي التسويق المحددين.','Task sent to the selected Marketing staff.'],
    route:['أُرسلت المهمة إلى مدير القسم لتوزيعها.','Task sent to the department manager for assignment.'],
    assign:['أُسندت المهمة إلى الموظفين المحددين للتنفيذ.','Task assigned to the selected employees.'],
    send_requester:['أُرسلت المهمة لطالب التنفيذ في التسويق للمراجعة.','Sent to the Marketing requester for review.'],
    send_manager:['أُرسلت المهمة لمدير قسمك للمراجعة الأولية.','Sent to your department manager for preliminary review.'],
    accept:['أُرسلت المهمة لمدير القسم المنفّذ للاعتماد النهائي.','Sent to the production manager for final approval.'],
    revise:['أُعيدت المهمة للتعديل مع ملاحظاتك.','Task returned for revision with your notes.'],
    finalize:['اعتُمد العمل وسُلّمت المهمة لطالب التنفيذ في التسويق.','Work approved and returned to the Marketing requester.'],
    deliver:['تم تسليم حصتك بنجاح.','Your part was delivered successfully.'],
    review:['أُرسلت المهمة لمدير التسويق للاعتماد.','Sent to the marketing manager for approval.'],
    return:['أُعيدت المهمة إلى التسويق.','Task returned to Marketing.'],
    approve:['تم الاعتماد وإسناد المهمة لموظف النشر.','Approved and assigned for publishing.'],
    publish:['سُجّل النشر ومبلغ التمويل. عادت المهمة إلى موظف التسويق لتأكيد الإنهاء.','Publishing and spend recorded. The task is back with Marketing for confirmation.'],
    publish_transfer:['حُوّلت نفس المهمة إلى موظف النشر المحدد مع مرفقاتها.','The same task and its attachments were transferred to the selected publisher.'],
    publish_return:['أُعيدت المهمة إلى موظف التسويق مع سبب الإرجاع.','Task returned to Marketing with the reason for revision.'],
    complete:['تم تأكيد النشر وإغلاق المهمة.','Publishing confirmed. Task closed.'],
    claim:['تم استلام المهمة.','Task claimed.']
  };
  function stage(t) {
    if (pending(t) && step(t) === 'key_account' && t.socialFlow?.returnedForInfo && t.employeeState === 'new')
      return ['معادة للمتابعة · معلومات ناقصة','Returned for follow-up · Missing information'];
    if (t?.legacySocialStage && t.employeeState === 'submitted') return stages.approval;
    if (pending(t) && assignment(t)) return stages.production_assignment;
    const share = myShare(t);
    if (share?.state === 'working') return ['حصتي قيد التنفيذ','Working on my part'];
    if (share?.state === 'paused') return ['حصتي متوقفة مؤقتاً','My part is paused'];
    if (step(t) === 'production' && t.socialFlow?.revisionNote && pending(t)) return ['مُعادة للتعديل','Returned for revision'];
    if (pending(t) && step(t) === 'published' && validSpend(t.socialFlow?.spentAmount) && currencies.includes(t.socialFlow.currency)) {
      const spend = decimal(t.socialFlow.spentAmount)+' '+t.socialFlow.currency;
      return ['تم النشر · مبلغ التمويل '+spend+' · بانتظار تأكيد الإنهاء','Published · Spent '+spend+' · Awaiting confirmation'];
    }
    return t?.status === 'in_progress' && stages[step(t)];
  }
  function entry(t) {
    if (!pending(t) || !user()?.employeeId) return null;
    const owner = String(t.assigneeId) === String(user().employeeId);
    if (step(t) === 'publishing') {
      const flow = t.socialFlow;
      return owner && t.department === 'النشر' && flow?.publisherId === String(user().employeeId)
        && ((flow.directSentBy && flow.keyAccountId) || flow.packageSentBy || flow.approvedBy && flow.approvedAt) ? ['إجراءات النشر','Publishing actions'] : null;
    }
    if (step(t) === 'published') return t.employeeState === 'new' && t.socialFlow?.publishedAt && marketingAssignment(t)
      ? labels.complete : null;
    if (step(t) === 'distribution') return manager(t) ? labels.distribute : null;
    if (step(t) === 'key_account') {
      if (t.handoffAvailable) {
        if (shared(t) && queued(t)) return labels.claim;
        if (manager(t) && t.employeeState === 'new') return ['تعديل التوزيع','Change assignment'];
        return owner && canReceive() && t.socialFlow?.deliveredProduction?.productionDepartment && t.keyAccountFlow?.status !== 'approved'
          ? ['إجراءات التسويق','Marketing actions'] : null;
      }
      if (shared(t) ? queued(t) : owner && canReceive())
        return t.socialFlow?.needsExecution ? labels.route : ['تحويل أو طلب اعتماد','Transfer or request approval'];
      return manager(t) && t.employeeState === 'new' ? ['تعديل التوزيع','Change assignment'] : null;
    }
    if (step(t) === 'approval') return manager(t) || t.legacySocialStage === 'approval'
      ? ['مراجعة النشر','Review for publishing'] : awaitingDecision(t) ? labels.route : null;
    if (assignment(t)) return manager(t) ? labels.assign : null;
    if (step(t) === 'production_review') return manager(t) ? ['مراجعة عمل الموظف','Review employee work'] : null;
    if (step(t) === 'production_approval') return manager(t) ? ['الاعتماد النهائي والتسليم','Final approval and delivery'] : null;
    if (step(t) === 'requester_review') return t.department === 'التسويق' && owner && canReceive() && t.socialFlow.keyAccountId === String(user().employeeId)
      ? ['مراجعة العمل أو طلب تعديل','Review work or request changes'] : null;
    if (team(t)) {
      if (!queued(t)) return null;
      if (t.socialFlow.directProduction || t.socialFlow.pendingProductionIds.length > 1) return labels.deliver;
    } else if (!owner || (t.socialFlow.producerId && t.socialFlow.producerId !== String(user().employeeId))) return null;
    return labels.send_requester;
  }

  // The handoff dialog rechecks these shortcuts with the server before accepting a destination.
  function queueActions(t) {
    const flow = t?.socialFlow;
    if (flow?.stage === 'production' && !assignment(t) && entry(t)
        && flow.keyAccountId && flow.keyAccountId !== String(user().employeeId)
        && ['new','received','working','paused'].includes(t.employeeState ?? 'new')
        && (team(t) ? flow.pendingProductionIds.length === 1 : (!flow.directProduction || !!flow.producerId))) {
      return [['request_info',labels.request_info]];
    }
    if (pending(t) && flow?.stage === 'key_account' && flow.deliveredProduction?.productionDepartment &&
        marketingAssignment(t) && t.keyAccountFlow?.status !== 'approved' &&
        flow.keyAccountIds?.length === 1 && flow.keyAccountIds[0] === flow.keyAccountId &&
        ['new','received','working','paused'].includes(t.employeeState)) {
      return [['revise',['طلب تعديل','Request changes']]];
    }
    if (!pending(t) || !manager(t) || !flow?.keyAccountId || flow.producerId || flow.directProduction ||
        flow.pendingProductionIds?.length || (flow.productionDepartment && flow.productionDepartment !== t.department) ||
        !(assignment(t) || (step(t) === 'distribution' && flow.senderId && t.employeeState === 'new'))) return [];
    const sender = flow.senderId || flow.keyAccountId;
    return (sender === String(user().employeeId) ? ['reroute'] : ['return_for_info','reroute'])
      .map(command => [command,labels[command]]);
  }
  function button(t, className) {
    if (t.handoffAvailable && (t.socialFlow?.publishingQueue || (step(t)==='approval' && !manager(t)))) return '';
    const title = entry(t);
    if (!title) return '';
    const share = myShare(t);
    const secondary = (className||'').replace(/\bprimary\b/g,'').trim();
    const make = (text,command='') => '<button type="button" class="r35-ui-navigation '+
      E((share ? command || share.state !== 'working' : command && command !== 'send_manager') ? secondary : className)+'" data-social-open="'+E(t.id)+'"'+
      (command ? ' data-social-initial-command="'+command+'"' : '')+'>'+label(...text)+'</button>';
    const managerReturn = (!t.handoffAvailable || team(t)) && step(t) === 'production' && !manager(t)
      && (!team(t) || t.socialFlow.pendingProductionIds.length === 1);
    const clock = share ? shareClock(t)+'<button type="button" class="r35-ui-navigation '+E(share.state === 'working' ? secondary : className)+
      '" data-social-share-action="'+share.command+'" data-task-id="'+E(t.id)+'"'+
      (window.MoshWorkdesk50?.isBusy?.() ? ' disabled' : '')+'>'+label(...share.label)+'</button>' : '';
    return clock+make(title)+queueActions(t).filter(([k])=>!t.handoffAvailable||k!=='reroute').map(([command,text])=>make(text,command)).join('')+
      (managerReturn ? make(labels.send_manager,'send_manager') : '');
  }
  const option = (value,name) => '<option value="'+E(value)+'" data-mosh-record>'+E(name)+'</option>';
  const people = rows => (rows || []).map(person => option(person.id,person.name)).join('');
  const placeholder = (ar,en) => '<option value="" disabled selected>'+plain(ar,en)+'</option>';
  const field = (title,html) => '<label><span>'+label(...title)+'</span>'+html+'</label>';
  const select = (name,html) => '<select required name="'+name+'" data-mosh-select-search="off">'+html+'</select>';
  const hint = (ar,en) => '<p class="social-hint">'+label(ar,en)+'</p>';
  const selectedIds = form => Array.from(form.querySelectorAll('input[name=employeeIds]:checked'), el => el.value);
  // Older servers return to the original requester automatically. An explicit empty roster forbids a return.
  function recipientsFrom(data,key) {
    if (!Object.hasOwn(data,key)) return null;
    return Array.isArray(data[key])
      ? data[key].filter(p => typeof p?.id === 'string' && p.id.trim() && typeof p.name === 'string' && p.name.trim())
      : [];
  }
  const returnRecipients = data => recipientsFrom(data,'marketingEmployees');
  const currencies = ['USD','SYP','EUR','AED','SAR','LBP','JOD','TRY','EGP'];
  // Keep money as decimal text, including an explicit zero. Support Arabic keyboards.
  const decimal = value => String(value ?? '').trim().replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15)).replace(/٫/g,'.');
  const validSpend = value => /^\d{1,12}(?:\.\d{1,2})?$/.test(decimal(value));
  // The server owns the balance. Use integer cents only for the live preview.
  function cents(value) {
    const [whole,fraction=''] = decimal(value).split('.');
    return BigInt(whole+fraction.padEnd(2,'0'));
  }
  function money(value,currency) {
    const amount = value < 0n ? -value : value;
    return '<bdi dir="ltr" data-mosh-record>'+amount/100n+'.'+String(amount%100n).padStart(2,'0')+' '+E(currency)+'</bdi>';
  }
  function packageBalance(data) {
    const pkg = data.packageBudget;
    if (!pkg || pkg.currency !== data.currency || !validSpend(pkg.budget) ||
        !/^-?\d+(?:\.\d{1,2})?$/.test(pkg.remainingAmount)) return null;
    const remaining = cents(pkg.remainingAmount);
    const summary = remaining < 0n
      ? '<strong>'+label('تجاوزت الباقة ميزانيتها بمقدار','Package over budget by')+' '+money(remaining,pkg.currency)+'</strong> · '+label('الميزانية','Budget')
      : label('باقي','Remaining')+' '+money(remaining,pkg.currency)+' '+label('من أصل','out of');
    return {remaining,html:'<div class="social-hint">'+summary+' '+money(cents(pkg.budget),pkg.currency)+'</div>'};
  }

  // Used both when creating a subtask and when distributing an existing package item.
  function rosterHint(data) {
    switch (data?.marketingAvailability) {
      case 'no_staff': return ['لا يوجد موظفون نشطون للتوزيع في قسم التسويق. راجع القسم وحالة الموظفين في الموارد البشرية.',
        'No active Marketing staff are available for assignment. Check the department and employment status in HR.'];
      case 'no_linked_account': return ['موظفو التسويق غير مرتبطين بحسابات دخول. اربط حساب كل موظف بملفه في الموارد البشرية.',
        'Marketing staff have no linked sign-in accounts. Link each account to its HR profile.'];
      case 'account_unavailable': return ['حسابات موظفي التسويق غير جاهزة لاستلام المهام. راجع تفعيل الحسابات وإتمام تسجيل الدخول.',
        'Marketing accounts cannot receive tasks yet. Check account activation and sign-in requirements.'];
      case 'publishing_account': return ['الحسابات المرتبطة مخصّصة للنشر. راجع ربط موظفي التسويق بحسابات الدخول في الموارد البشرية.',
        'The linked accounts are reserved for publishing. Check the sign-in accounts linked to Marketing staff in HR.'];
      case 'access_denied': return ['راجع صلاحية عرض تفاصيل مهام التسويق للحسابات النشطة.',
        'Check whether active accounts can view Marketing task details.'];
      default: return ['تعذّر عرض قائمة موظفي التسويق. حدّث القائمة وحاول مجدداً.',
        'Could not display Marketing staff. Refresh the list and try again.'];
    }
  }

  const hints = {
    send_requester:['يراجع موظف التسويق صاحب الطلب العمل ويطلب التعديلات عند الحاجة. بعد موافقته ينتقل العمل لمدير القسم المنفّذ للاعتماد النهائي.',
      'The Marketing requester reviews the work and can request changes. Once accepted, the production manager gives final approval.'],
    send_manager:['يراجع مدير قسمك العمل أولاً. يبقى العمل بحاجة لموافقة طالب التنفيذ في التسويق قبل اعتماد المدير النهائي.',
      'Your manager reviews the work first. The Marketing requester must still accept it before final manager approval.'],
    accept:['بعد موافقتك، يعتمد مدير القسم المنفّذ العمل نهائياً ويسلّمه لك. يمكنك بعدها إرساله للنشر مباشرةً.',
      'The production manager must give final approval and deliver the work to you. You can then send it directly for publishing.'],
    revise:['تعود المهمة إلى المنفّذ نفسه مع ملاحظاتك. بعد التعديل يراجعها طالب التنفيذ من جديد قبل الاعتماد النهائي.',
      'The same employee receives your notes. The requester reviews the revised work again before final approval.'],
    finalize:['وافق طالب التنفيذ على العمل. ستعود إليه المهمة في التسويق، ويمكنه إرسالها للنشر مباشرةً.',
      'The requester accepted the work. It will return to them in Marketing. They can then send it directly for publishing.']
  };
  const packageHints = {
    accept:['بعد قبول العمل يبقى عندك. من «تحويل المهمة» يمكنك إرساله للنشر مباشرةً أو طلب رأي مديرك.',
      'Once you accept the work, use Transfer task to send it directly for publishing or ask your manager for feedback.'],
    send_manager:['يراجع مدير قسمك العمل أولاً ثم يرسله لطالب التنفيذ في التسويق.',
      'Your manager checks the work first, then sends it to the Marketing requester.'],
    send_requester:['يعود العمل لطالب التنفيذ في التسويق للمراجعة.', 'Marketing will review the work.'],
    revise:['يعود العمل للمنفّذ للتعديل ثم إليك للمراجعة.', 'The contributor will make changes and return the work to you.'],
    deliver:['بعد تسليم آخر حصة يعود العمل لطالب التنفيذ في التسويق للمراجعة.',
      'After the last contribution the Marketing requester reviews the work.']
  };
  function commandLabel(data,command) {
    if (data.packageTask && data.stage === 'requester_review') {
      if (command === 'accept') return ['موافقة','Accept'];
      if (command === 'route') return ['تحويل لقسم آخر','Send to another department'];
    }
    if (command === 'assign' && data.stage === 'production_review') return ['اختيار الموظفين من جديد','Choose employees again'];
    if (command === 'revise' && data.reassignRevision === true) return ['طلب تعديل عبر مدير القسم','Request changes via the manager'];
    if (command === 'revise' && Object.hasOwn(data,'revisionEmployees')) return ['طلب تعديل من الفريق','Request changes from the team'];
    return labels[command];
  }
  function productionDetails(data,t) {
    const detail = (ar,en,value) => value ? '<div>'+label(ar,en)+' · <bdi data-mosh-record>'+E(value)+'</bdi></div>' : '';
    const delivered = t.socialFlow?.deliveredProduction;
    const teamReview = Object.hasOwn(data,'revisionEmployees') ||
      (data.productionIds ?? t.socialFlow?.productionIds ?? delivered?.productionIds)?.length > 1;
    const revision = data.revisionNote || t.socialFlow?.revisionNote;
    // Show both instructions only when they belong to the same handoff.
    const note = revision ? (data.revisionNote ? data.handoffNote : t.socialFlow?.handoffNote)
      : data.handoffNote || t.socialFlow?.handoffNote;
    const message = (ar,en,value) => value ? '<div class="social-hint"><strong>'+label(ar,en)+
      '</strong><div data-mosh-record dir="auto">'+E(value)+'</div></div>' : '';
    return detail('القسم المنفّذ','Production department',data.productionDepartment || delivered?.productionDepartment) +
      detail('طالب التنفيذ في التسويق','Marketing requester',data.requesterName) +
      (teamReview || data.reassignRevision === true ? '' : detail('الموظف المنفّذ','Assigned employee',data.producerName)) +
      detail('مسؤول النشر','Published by',data.publisherName) +
      message('التعديل المطلوب','Requested changes',revision) +
      message('ملاحظة المرسل','Sender’s note',note !== revision ? note : '');
  }

  function transferMenu(data,command) {
    if (command !== 'route' || !data.transferEmployees?.length) return null;
    return window.MoshTaskFollowUp?.transferMenu?.(data.transferEmployees,(data.departments || []).map(d=>d.name));
  }

  function recipients(form, data, command) {
    const fields = form.querySelector('[data-social-fields]');
    const confirm = form.querySelector('[type=submit]');
    confirm.disabled = false;
    confirm.innerHTML = label(...commandLabel(data,command));
    if (command === 'distribute' || command === 'return') {
      const directory = data.marketingEmployees ?? data.keyAccounts;
      const choices = Array.isArray(directory) ? directory.filter(p => p?.id && p.name) : [];
      fields.innerHTML = choices.length ? '<fieldset class="social-team"><legend>'+
        label('اختر موظفاً أو أكثر من قسم التسويق','Choose one or more Marketing staff')+'</legend>'+
        choices.map(p => '<label><input type="checkbox" name="employeeIds" value="'+E(p.id)+'"'+
          (data.keyAccountIds?.includes(p.id) ? ' checked' : '')+'><span data-mosh-record dir="auto">'+E(p.name)+'</span></label>').join('')+
        '</fieldset>'+hint('تظهر نفس المهمة للمحددين. أول من يستلمها أو يحوّلها يتولّاها.',
          'Everyone selected sees the same task until one person claims or transfers it.')
        : hint(...rosterHint(data))+'<button type="button" class="r34-btn r35-ui-navigation" data-refresh-marketing>'+
          label('تحديث قائمة الموظفين','Refresh staff list')+'</button>';
      const update = () => { confirm.disabled = !fields.querySelector('input:checked'); };
      fields.querySelector('fieldset')?.addEventListener('change',update);
      update();
    } else if (command === 'request_info') {
      confirm.disabled = !data.requesterName;
      fields.innerHTML = data.requesterName
        ? '<p class="social-hint">'+label('إلى طالب التنفيذ','To the requester')+' · <bdi data-mosh-record>'+E(data.requesterName)+'</bdi></p>'+
          hint('تعود نفس المهمة إلى طالب التنفيذ مع ملاحظتك ليستكمل المعلومات.',
            'The task returns to the requester with your note so they can provide the missing information.')
        : hint('تعذّر تحديد طالب التنفيذ. حدّث المهمة قبل المتابعة.','Cannot identify the requester. Refresh this task first.');
    } else if (command === 'return_for_info') {
      const sender = data.senderName || (!data.senderId && data.requesterName);
      confirm.disabled = !sender;
      fields.innerHTML = sender
        ? '<p class="social-hint">'+label('إلى','To')+' · <bdi data-mosh-record>'+E(sender)+'</bdi></p>'+
          hint('ستعود نفس المهمة إلى من أرسلها لك. اكتب المعلومات الناقصة لتظهر في المحادثة.',
            'The task will go back to the person who sent it to you. Describe the missing information in the task chat.')
        : hint('تعذّر تحديد المرسل. اختر التحويل لقسم آخر.','Sender unavailable. Choose another department instead.');
    } else if (command === 'route' || command === 'reroute') {
      const destinations = data.departments || [];
      const menu = transferMenu(data,command);
      const direct = !!menu?.people.size;
      confirm.disabled = true;
      fields.innerHTML = destinations.length || direct ? ((data.stage === 'approval' || find(data.id)?.employeeState === 'submitted'
        ? hint('عند تأكيد التحويل يُسحب طلب المراجعة السابق.','Confirming this transfer withdraws the previous review request.') : '') +
        field(direct ? ['المستلم','Recipient'] : command === 'reroute' ? ['القسم المستلم','Receiving department'] : ['القسم المنفّذ','Production department'],
          select('department',direct ? placeholder('اختر موظفاً أو قسماً','Choose an employee or department') + menu.html
            : placeholder('اختر القسم','Choose a department') + destinations.map(d => option(d.name,d.name)).join(''))) +
        '<div data-social-department-manager role="status"></div>' +
        (data.packageTask && command === 'route'
          ? hint('اختر قسماً ليوزّع مديره المهمة، أو منفّذاً سابقاً من القائمة. يعود العمل إليك للمراجعة.',
              'Choose a department for assignment or a previous contributor. The work returns to you for review.')
          : direct ? hint('اختر اسماً للإرسال مباشرةً، أو قسماً ليوزّع مديره المهمة. يبقى العمل بحاجة لمراجعتك واعتماد مدير القسم المنفّذ.',
          'Choose an employee to send directly or a department for its manager to assign. Your review and final manager approval are still required.')
          : command === 'reroute'
          ? hint('تصل المهمة إلى مدير القسم المختار ضمن «مهام بحاجة توزيع». تُحفظ الملاحظة في محادثة المهمة.',
              'The receiving manager will find this task in the assignment queue. Your note will appear in the task chat.')
          : hint('يختار مدير القسم موظفاً أو أكثر للتنفيذ. تراجع العمل قبل اعتماده نهائياً من مدير القسم المنفّذ، ثم يعود إليك لإرساله للنشر.',
              'The department manager assigns the work. You review it before their final approval, then it returns to you to send for publishing.')))
        : hint('لا توجد أقسام متاحة للتنفيذ حالياً.','No execution departments are available.');
      if (destinations.length || direct) {
        const department = form.elements.department;
        const managerInfo = fields.querySelector('[data-social-department-manager]');
        department.onchange = () => {
          const employee = menu?.people.get(department.value);
          if (employee) {
            confirm.disabled = false;
            managerInfo.innerHTML = '<div class="social-hint">'+label('إرسال مباشر إلى','Send directly to')+
              ' · <bdi data-mosh-record>'+E(employee.name)+'</bdi></div>';
            return;
          }
          const destination = destinations.find(d => d.name === department.value);
          confirm.disabled = !destination || destination.manager === null;
          managerInfo.innerHTML = !destination ? '' : destination.manager === null
            ? hint('لا يوجد مدير متاح لاستلام المهمة في هذا القسم. راجع تعيين مدير القسم وحالة حسابه.',
              'No manager is available to receive this task. Check the department manager assignment and account status.')
            : destination.manager?.name ? '<div class="social-hint">'+label('مدير القسم المستلم','Receiving department manager')+
              ' · <bdi data-mosh-record>'+E(destination.manager.name)+'</bdi></div>' : '';
        };
        department.onchange();
      }
    } else if (command === 'revise' && data.reassignRevision === true) {
      fields.innerHTML = data.packageTask
        ? hint('يعيد مدير القسم توزيع التعديل ثم يعود العمل إليك للمراجعة.', 'The manager reassigns the revision before your next review.')
        : hint('المنفّذ السابق غير متاح. يصل طلب التعديل إلى مدير القسم المنفّذ لإعادة التوزيع، ثم يعود العمل إليك للمراجعة قبل الاعتماد النهائي.',
        'No previous contributor is available. The production manager will reassign the revision and you will review the work again before final approval.');
    } else if ((command === 'assign' && data.canAssignTeam === true) ||
        (command === 'revise' && Object.hasOwn(data,'revisionEmployees'))) {
      const revision = command === 'revise';
      const employees = recipientsFrom(data,revision ? 'revisionEmployees' : 'employees') || [];
      fields.innerHTML = employees.length ? '<fieldset class="social-team"><legend>'+
        (revision ? label('اختر من سيعدّل العمل من الفريق السابق','Select one or more previous contributors for revision')
          : label('اختر موظفاً أو أكثر من قسمك','Choose one or more employees from your department'))+'</legend>'+
        employees.map(p => '<label><input type="checkbox" name="employeeIds" value="'+E(p.id)+'">'+
          '<span data-mosh-record dir="auto">'+E(p.name)+'</span></label>').join('')+'</fieldset>'+
        (data.packageTask ? hint(...packageHints.send_requester) : revision ? hint('يُسند التعديل إلى المحددين فقط. بعد التعديل يراجع طالب التنفيذ العمل مجدداً قبل الاعتماد النهائي.',
          'Only selected contributors receive the revision request. The requester reviews their work again before final approval.')
        : hint('بعد التسليم يراجع موظف التسويق صاحب الطلب العمل، ثم يعود إلى مدير القسم المنفّذ للاعتماد النهائي.',
          'After delivery, the Marketing requester reviews the work before the production manager gives final approval.'))
        : revision ? hint('لا يتوفر حالياً أيّ من المنفّذين السابقين للتعديل. راجع مدير القسم المنفّذ.',
          'No previous contributors are available for revision. Contact the production manager.')
        : hint('لا يوجد موظفون متاحون للتنفيذ في قسمك حالياً. راجع حالة الموظفين وحساباتهم.',
          'No eligible employees are available in your department. Check employee and account status.');
      const update = () => {
        const ids = selectedIds(form);
        confirm.disabled = !ids.length || ids.some(id => !employees.some(p => p.id === id));
      };
      fields.querySelector('fieldset')?.addEventListener('change', update);
      update();
    } else if (command === 'publish') {
      const currency = data.currency;
      const balance = packageBalance(data);
      fields.innerHTML = (balance?.html || '') + field(currency ? ['مبلغ التمويل المصروف ('+currency+')','Amount spent ('+currency+')']
        : ['مبلغ التمويل المصروف','Amount spent'],
        '<input name="spentAmount" type="text" dir="ltr" inputmode="decimal" required autocomplete="off" placeholder="0.00">') +
        (currency ? '' : field(['العملة','Currency'],select('currency',currencies.map(code => option(code,code)).join('')))) +
        (balance ? '<div class="social-hint" role="status" data-publishing-projection hidden></div>' : '') +
        hint('أدخل 0 إذا لم يُصرف أي مبلغ. بعد تأكيد النشر تعود المهمة إلى موظف التسويق لإغلاقها.',
          'Enter 0 if nothing was spent. After publishing, the task returns to Marketing for final confirmation.');
      const amount = form.elements.spentAmount;
      const projection = fields.querySelector('[data-publishing-projection]');
      const message = caption('أدخل مبلغاً من 0 حتى 999999999999.99 بخانتين عشريتين كحد أقصى.',
        'Enter an amount from 0 to 999999999999.99 with up to two decimal places.');
      amount.oninput = () => {
        const valid = validSpend(amount.value);
        amount.setCustomValidity(valid ? '' : window.MoshLanguage?.uiPlain(message) ?? message);
        if (!balance || !projection) return;
        projection.hidden = !valid;
        if (!valid) return;
        const after = balance.remaining - cents(amount.value);
        projection.innerHTML = after < 0n
          ? '<strong>'+label('تنبيه، سيتجاوز الصرف ميزانية الباقة بمقدار','Warning, the package will be over budget by')+' '+money(after,currency)+'</strong>'
          : label('المتبقي بعد النشر','Remaining after publishing')+' '+money(after,currency);
      };
    } else if (command === 'publish_transfer') {
      const choices = (data.publishers || []).filter(p => p?.id && p.name && p.id !== String(user()?.employeeId));
      confirm.disabled = !choices.length;
      fields.innerHTML = choices.length ? field(['موظف النشر المستلم','Receiving publisher'],
        select('employeeId',placeholder('اختر موظف النشر','Select a publisher') + people(choices))) +
        hint('تنتقل نفس المهمة مع مرفقاتها إلى الموظف المحدد. يمكنه نشرها أو تحويلها لموظف آخر من قسم النشر.',
          'The same task and attachments go to the selected employee, who can publish it or transfer it to another publisher.')
        : hint('لا يوجد موظف نشر آخر متاح حالياً.','No other publisher is currently available.');
    } else if (command === 'publish_return') {
      const choices = returnRecipients(data);
      const explanation = hint('وضّح سبب الإرجاع. يمكن لموظف التسويق إعادة إرسالها للنشر بعد التعديل. لن يُسجّل نشر أو مبلغ تمويل.',
        'Explain what needs revision. Marketing can send the task back for publishing after revision. No publication or spend will be recorded.');
      if (!choices) {
        fields.innerHTML = explanation;
      } else if (!choices.length) {
        confirm.disabled = true;
        fields.innerHTML = hint('لا يوجد موظف تسويق متاح لاستلام المهمة حالياً.','No Marketing employee is available to receive this task.') +
          '<button type="button" class="r34-btn r35-ui-navigation" data-refresh-marketing>'+
          label('تحديث قائمة الموظفين','Refresh staff list')+'</button>';
      } else {
        const original = choices.find(p => p.id === data.keyAccountId);
        fields.innerHTML = field(['موظف التسويق المستلم','Marketing recipient'],
          select('employeeId',placeholder('اختر موظف التسويق','Select a Marketing employee')+people(choices))) +
          (original ? '' : hint('المرسل الأصلي غير متاح. اختر موظفاً آخر من التسويق.',
            'The original requester is unavailable. Select another Marketing employee.')) + explanation;
        form.elements.employeeId.value = original?.id ?? '';
      }
    } else if (command === 'revise' && data.stage === 'key_account') {
      fields.innerHTML = '<p class="social-hint">'+label('يصل طلب التعديل مباشرة إلى','Request changes directly from')+' '+
        (data.producerName ? '<bdi data-mosh-record>'+E(data.producerName)+'</bdi>' : label('المنفّذ السابق','the previous employee'))+'</p>'+
        (data.packageTask ? hint(...packageHints.revise) : hint('تراجع العمل مجدداً قبل الاعتماد النهائي من مدير القسم المنفّذ.',
          'You review the work again before final production manager approval.'));
    } else if (command === 'complete') {
      fields.innerHTML = '<div class="social-hint">'+label('مبلغ التمويل المصروف','Amount spent')+
        ' · <strong><bdi dir="ltr" data-mosh-record>'+E(data.spentAmount)+' '+E(data.currency)+'</bdi></strong></div>'+
        (packageBalance(data)?.html || '')+
        hint('أكّد النشر لإغلاق هذه المهمة.','Confirm publication to close this task.');
    } else if (data.packageTask && packageHints[command]) {
      fields.innerHTML = hint(...packageHints[command]);
    } else if (hints[command]) {
      fields.innerHTML = hint(...hints[command]);
    } else if (command === 'deliver') {
      fields.innerHTML = hint('يُسجّل تسليم حصتك. بعد آخر تسليم يراجع موظف التسويق العمل قبل الاعتماد النهائي من مدير القسم المنفّذ.',
        'Your part will be marked delivered. After the last delivery, Marketing reviews the work before final approval by the production manager.');
    } else if (command === 'review') {
      fields.innerHTML = hint('تصل المهمة إلى مدير التسويق. بعد الاعتماد يختار فراس أو شريف للنشر.',
        'The marketing manager reviews the task and chooses Firas or Sharif to publish.');
    } else if (command === 'claim') {
      fields.innerHTML = hint('بتأكيد الاستلام تصبح المهمة لك وتختفي من قائمة بقية المستلمين.',
        'Claiming assigns this task to you and removes it from the other recipients’ inboxes.');
    } else {
      const assigning = command === 'assign';
      const choices = assigning ? data.employees : data.publishers;
      confirm.disabled = !choices?.length;
      fields.innerHTML = choices?.length ? field(assigning ? ['الموظف المنفّذ من قسمك','Employee in your department'] : ['مسؤول النشر','Publisher'],
        select('employeeId',placeholder('اختر الموظف','Select an employee') + people(choices)))
        : hint('لا يوجد موظف متاح حالياً لهذه الخطوة.','No eligible recipient is available for this step.');
    }
    const note = form.elements.note;
    const noteField = form.querySelector('[data-social-note]');
    noteField.hidden = ['claim','publish','complete'].includes(command);
    const returning = command === 'publish_return' || command === 'return_for_info';
    const requestInfo = command === 'request_info';
    note.required = command === 'revise' || returning || requestInfo;
    noteField.querySelector('span').innerHTML = note.required
      ? requestInfo ? label('ما المعلومات الناقصة؟ (إلزامي)','What information is missing? (required)')
        : returning ? label('سبب الإرجاع (إلزامي)','Reason for return (required)')
        : label('التعديل المطلوب (إلزامي)','Requested changes (required)')
      : label('ملاحظة للمستلم (اختياري)','Note for the recipient (optional)');
    const reason = requestInfo ? caption('اكتب المعلومات الناقصة.','Describe the missing information.')
      : returning ? caption('اكتب سبب الإرجاع.','Enter a reason for the return.')
      : caption('اكتب التعديل المطلوب.','Describe the requested changes.');
    note.oninput = () => note.setCustomValidity(note.required && !/[^\s\p{C}]/u.test(note.value)
      ? (window.MoshLanguage?.uiPlain(reason) ?? reason) : '');
    note.oninput();
  }

  function payload(data, form, command) {
    const input = {version:data.version,command};
    if (command === 'distribute' || command === 'return') {
      const ids = selectedIds(form);
      if (command === 'return' && ids.length === 1) input.employeeId = ids[0];
      else input.employeeIds = ids;
    } else if (command === 'route' || command === 'reroute') {
      const value = form.elements.department.value;
      const employee = transferMenu(data,command)?.people.get(value);
      if (employee) {
        input.department = employee.department;
        input.employeeId = employee.id;
      } else {
        if (!value || value.startsWith('employee:') ||
            (data.departments && !data.departments.some(d=>d.name === value && d.manager !== null))) return null;
        input.department = value;
      }
    } else if (command === 'revise' && data.reassignRevision !== true && Object.hasOwn(data,'revisionEmployees')) {
      const allowed = recipientsFrom(data,'revisionEmployees');
      const ids = selectedIds(form);
      if (!ids.length || ids.some(id => !allowed.some(p => p.id === id))) return null;
      input.employeeIds = ids;
    } else if (command === 'assign' && data.canAssignTeam === true) {
      input.employeeIds = selectedIds(form);
    } else if (command === 'approve' || command === 'assign' || command === 'publish_transfer') {
      input.employeeId = form.elements.employeeId.value;
    } else if (command === 'publish_return') {
      const choices = returnRecipients(data);
      if (choices) {
        const id = form.elements.employeeId?.value;
        if (!choices.some(p => p.id === id)) return null;
        if (id !== data.keyAccountId) input.employeeId = id;
      }
    } else if (command === 'publish') {
      input.spentAmount = decimal(form.elements.spentAmount.value);
      input.currency = data.currency || form.elements.currency.value;
    }
    const note = form.elements.note.value.trim();
    if (note && !['claim','publish','complete'].includes(command)) input.note = note;
    return input;
  }

  let view;
  function active(v) {
    try { ui.guard(v.session); return view === v && v.dialog.open; } catch { return false; }
  }
  function finish(v, result, command, direct = false) {
    const current = find(v.id);
    if (current && (!result.task || current._version <= result.task._version)) {
      window.MoshApi.acceptServerChanges([{resource:'tasks', id:v.id, data:result.task}], v.session.owner);
    }
    ui.busy(v.dialog,false);
    ui.close(dialogId);
    if (command !== 'claim') {
      const overlay = window.MoshEmployeeTaskOverlay47;
      if (String(overlay?.current()?.id) === v.id) overlay.close();
      else v.workspace?.querySelector('.mw08-chrome > button:last-child')?.click();
    }
    window.MoshWorkdesk50?.render?.(true);
    window.MoshManagerApprovals28?.refresh?.();
    window.MoshTaskWorkspace08?.schedule();
    if (['distribute','assign','return_for_info','reroute'].includes(command) && typeof PRODUCTIVE_DEPARTMENTS !== 'undefined') {
      const cfg = Object.values(PRODUCTIVE_DEPARTMENTS).find(d => d.department === v.department);
      if (cfg && document.querySelector('#'+cfg.appId+'.active #'+cfg.workspaceId+' .design-distribution-table')) {
        window.renderProductiveDistributionBoard?.(cfg.app);
      }
    }
    window.MoshUI19?.toast?.(...(direct
      ? ['أُرسلت المهمة مباشرةً إلى الموظف المختار.','Task sent directly to the selected employee.'] : command === 'accept' && v.data.packageTask
      ? ['تمت الموافقة. المهمة عندك للمتابعة.','Accepted. The task is with you for follow-up.'] : messages[command]));
    void window.MoshAlerts19?.refresh?.(true);
  }
  async function submit(v, form, command) {
    if (!active(v) || v.busy || !v.data.actions.includes(command)) return;
    if (command === 'publish') form.elements.spentAmount.oninput();
    if (!form.reportValidity()) return;
    if (find(v.id)?._version !== v.data.version) return stale(v);
    const input = payload(v.data,form,command);
    if (!input || input.employeeIds?.length === 0) return;
    v.busy = true;
    ui.busy(v.dialog,true);
    try {
      const receipt = await ui.commit(v.request, v.path, input, 'POST', v.session);
      if (!active(v)) return;
      if (String(receipt?.id) !== v.id || (receipt.task !== null &&
        (String(receipt.task?.id) !== v.id || !Number.isInteger(receipt.task?._version)))) {
        throw new Error('تعذّر تأكيد حالة المهمة. حدّث قائمة المهام.');
      }
      finish(v, receipt, command, command === 'route' && !!input.employeeId);
    } catch (error) {
      if (active(v)) {
        if (error.status === 404 || (error.status === 409 && find(v.id)?._version !== v.data.version)) stale(v);
        else {
          // An unavailable recipient can also produce a conflict. Preserve the note and the server's explanation.
          ui.error(v.dialog,error);
          if (error.status === 409) window.MoshTaskInbox49?.requestRefresh?.();
        }
      }
    } finally {
      v.busy = false;
      if (active(v)) ui.busy(v.dialog,false);
    }
  }
  function stale(v) {
    v.body.innerHTML = hint('تغيّرت المهمة. حدّث قائمة المهام وافتحها مجدداً.','This task has changed. Refresh your tasks and reopen it.');
    window.MoshTaskInbox49?.requestRefresh?.();
  }
  function render(v,t,previous) {
    const data = v.data;
    const available = data.stage === 'requester_review' && data.packageTask ? ['revise','route','accept']
      : data.stage === 'publishing' ? ['publish','publish_transfer','publish_return'] : data.stage === 'published' ? ['complete']
      : ['route','review','claim','approve','deliver','return','distribute',
        'assign','return_for_info','reroute','send_requester','send_manager','request_info','accept','finalize','revise'];
    const commands = available.filter(k => data.actions.includes(k) && (!t.handoffAvailable ||
      (!['route','reroute','review'].includes(k) && !(k==='send_manager' && !team(t)))));
    if (!commands.length && t.handoffAvailable) {
      v.body.innerHTML = hint('اختر «تحويل المهمة» لتحديد القسم والمستلم.','Use Transfer task to choose a department and recipient.');
      return;
    }
    if ((data.stage === 'publishing' && data.currency && !currencies.includes(data.currency)) ||
        (data.stage === 'published' && (!validSpend(data.spentAmount) || !currencies.includes(data.currency)))) return stale(v);
    if (!commands.length || (previous && !commands.includes(previous.command))
        || (v.initialCommand && !commands.includes(v.initialCommand))) return stale(v);
    const choices = commands.length === 1 ? '' :
      '<div class="social-commands" role="group">'+commands.map(command =>
        '<button type="button" class="r35-ui-navigation" data-social-command="'+command+'">'+label(...commandLabel(data,command))+'</button>'
      ).join('')+'</div>';
    const heading = data.stage === 'published' ? stages.published : stage(t);
    v.body.innerHTML = '<header><small>'+label(...heading)+'</small><h3 data-mosh-record>'+(window.MoshTaskUI?.titleHtml?.(t)??E(t.title))+'</h3>'+
      (t.customer ? '<span data-mosh-record>'+E(t.customer)+'</span>' : '')+productionDetails(data,t)+'</header>' +
      '<form>'+choices+'<div data-social-fields></div><div data-social-note>'+
      field(['ملاحظة للمستلم (اختياري)','Note for the recipient (optional)'],'<textarea name="note" rows="2" maxlength="1000"></textarea>')+
      '</div><footer><button type="submit" class="r34-btn r35-ui-navigation primary"></button>'+
      '<button class="r34-btn r35-ui-navigation" type="button" data-r34="close" data-id="'+dialogId+'">'+label('إلغاء','Cancel')+'</button></footer></form>';
    const form = v.body.querySelector('form');
    if (previous) form.elements.note.value = previous.note;
    const drafts = new Map();
    let command;
    const change = action => {
      if (command === action || v.busy || !commands.includes(action)) return;
      // Keep notes for different recipients separate.
      if (command && (data.stage === 'publishing' || commands.includes('reroute') || commands.includes('revise') || commands.includes('request_info'))) {
        drafts.set(command,{note:form.elements.note.value,recipient:form.elements.employeeId?.value});
        form.elements.note.value = drafts.get(action)?.note ?? '';
      }
      command = action;
      form.querySelectorAll('[data-social-command]').forEach(b => b.setAttribute('aria-pressed',String(b.dataset.socialCommand === action)));
      recipients(form,data,action);
      const draft = drafts.get(action);
      if (draft?.recipient && form.elements.employeeId) form.elements.employeeId.value = draft.recipient;
      const retry = form.querySelector('[data-refresh-marketing]');
      if (retry) retry.onclick = () => load(v,{command,note:form.elements.note.value});
      v.dialog.querySelector('[data-r34-error]')?.remove();
    };
    form.querySelectorAll('[data-social-command]').forEach(b => b.onclick = () => change(b.dataset.socialCommand));
    form.onsubmit = event => { event.preventDefault(); void submit(v,form,command); };
    change(previous?.command ?? v.initialCommand ?? commands[0]);
  }
  async function open(id,workspace,initialCommand) {
    const t = find(id);
    if (!entry(t) || view?.dialog.open) return;
    if ((typeof appIsDirty !== 'undefined' && appIsDirty) || window.MoshApi?.isSaving?.()) {
      window.MoshUI19?.toast?.('تأكّد من حفظ التعديلات أولاً ثم افتح مسار المهمة.','Finish saving your edits before opening the task workflow.');
      return;
    }
    // A distribution reminder opens this same handler. Publishing has its own recipient list.
    if (t.handoffAvailable && t.socialFlow?.publishingQueue && !initialCommand) {
      return window.MoshTaskFollowUp?.openPublishing?.(t);
    }
    const title = caption('مسار مهمة السوشال ميديا','Social media workflow');
    const dialog = ui.dialog(dialogId,title,'<section data-social-handoff role="region"></section>');
    dialog.removeAttribute('aria-busy');
    const v = {id:String(id),department:t.department,path:endpoint+encodeURIComponent(id),dialog,workspace,initialCommand,request:{},session:ui.snapshot(),
      body:dialog.querySelector('[data-social-handoff]')};
    view = v;
    v.body.innerHTML = hint('جاري تحميل خيارات المهمة…','Loading task actions…');
    return load(v);
  }
  async function load(v,previous) {
    if (v.busy || !active(v)) return;
    v.busy = true;
    if (previous) ui.busy(v.dialog,true);
    try {
      const data = await ui.request(v.path,{cache:'no-store'},v.session);
      if (!active(v)) return;
      const current = find(v.id);
      if (!current || String(data.id) !== v.id || data.version !== current._version || data.stage !== step(current)
          || (previous && data.version !== v.data.version)) return stale(v);
      v.data = data;
      v.busy = false;
      render(v,current,previous);
    } catch (error) {
      if (!active(v)) return;
      if (error.status === 404) return stale(v);
      if (!previous) v.body.replaceChildren();
      ui.error(v.dialog,error);
    } finally {
      v.busy = false;
      if (previous && active(v)) ui.busy(v.dialog,false);
    }
  }
  document.addEventListener('click', event => {
    const clock = event.target.closest?.('[data-social-share-action]');
    if (clock && !clock.disabled) {
      event.preventDefault();
      const {taskId,socialShareAction} = clock.dataset;
      if (myShare(find(taskId))?.command === socialShareAction) void window.MoshWorkdesk50?.perform(socialShareAction,taskId);
      return;
    }
    const target = event.target.closest?.('[data-social-open]');
    if (!target || target.disabled) return;
    event.preventDefault();
    if (target.closest('#mgr28Modal')) window.MoshManagerApprovals28?.close?.();
    void open(target.dataset.socialOpen,target.closest('.mw08-workspace'),target.dataset.socialInitialCommand);
  });
  window.MoshSocialSubtask = {pending,shared,queued,handoffOnly,marketingAssignment,stage,entry,queueActions,open,button,rosterHint,
    myShare,shareClock,refreshClocks,changeShare};
})();
