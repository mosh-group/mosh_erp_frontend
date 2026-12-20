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
      'requester_review','production_approval','approval'].includes(step(t));
  const team = t => pending(t) && step(t) === 'production' && t.socialFlow?.pendingProductionIds?.length > 0;
  // Tasks routed to a department before the dedicated assignment stage had no assignee.
  const assignment = t => step(t) === 'production_assignment' || (step(t) === 'production' && !t.assigneeId && !team(t));
  const managerStep = t => assignment(t) || ['production_review','production_approval'].includes(step(t));
  const manager = t => !!user()?.employeeId && typeof effectiveDepartmentManagers === 'function'
    && String(effectiveDepartmentManagers()[t.department] || '') === String(user().employeeId);
  const awaitingDecision = t => pending(t) && !t.parentTaskId && step(t) === 'approval'
    && canReceive() && !!user()?.employeeId
    && t.socialFlow?.keyAccountId === String(user().employeeId);
  const shared = t => team(t) || awaitingDecision(t) || (pending(t) && managerStep(t))
    || (pending(t) && step(t) === 'key_account' && t.employeeState === 'new'
    && t.socialFlow?.keyAccountIds?.length > 1);
  const queued = t => team(t) ? t.socialFlow.pendingProductionIds.includes(String(user()?.employeeId))
    : pending(t) && managerStep(t) ? manager(t)
    : awaitingDecision(t) || (shared(t) && canReceive() && t.socialFlow.keyAccountIds.includes(String(user().employeeId)));
  const handoffOnly = t => shared(t) || (pending(t) && (['distribution','approval','requester_review'].includes(step(t))
    || (t.legacySocialStage === 'key_account' && t.employeeState === 'submitted')));
  // A recipient can open this specific assignment without access to the department.
  // Older client-approval flags never grant additional task permissions.
  function marketingAssignment(t, action = 'details') {
    const actor = user();
    if (actor?.canReceiveSocialTasks !== true || !actor.employeeId || actor.active === false || actor.mustChange ||
        t?.department !== 'التسويق' || t.status !== 'in_progress' || t.deletedAt || t.archivedAt) return false;
    const read = action === 'view' || action === 'details';
    if (!read && (action !== 'status' || actor.canExecuteMarketingAssignment !== true || handoffOnly(t))) return false;
    const flow = t.socialFlow, employeeId = String(actor.employeeId);
    if (step(t) === 'approval') return read && awaitingDecision(t);
    if (flow?.stage === 'key_account' && flow.keyAccountIds?.length > 1)
      return read && Array.isArray(flow.keyAccountIds) && queued(t);
    if (String(t.assigneeId) !== employeeId) return false;
    if (!flow) return t.legacySocialStage === 'key_account';
    return flow.keyAccountId === employeeId && (flow.stage === 'key_account' || (read && flow.stage === 'requester_review'));
  }
  const stages = {
    distribution:['بانتظار توزيع مدير التسويق','Awaiting assignment by the marketing manager'],
    key_account:['عند موظف التسويق','With Marketing'],
    production_assignment:['بانتظار توزيع مدير القسم المنفّذ','Awaiting assignment by the production manager'],
    production:['قيد التجهيز','In production'],
    production_review:['بانتظار مراجعة مدير القسم المنفّذ','Awaiting preliminary manager review'],
    requester_review:['بانتظار مراجعة طالب التنفيذ من التسويق','Awaiting review by the Marketing requester'],
    production_approval:['بانتظار الاعتماد النهائي من مدير القسم المنفّذ','Awaiting final approval by the production manager'],
    approval:['بانتظار اعتماد مدير التسويق','Awaiting marketing manager approval'],
    publishing:['معتمدة للنشر','Approved for publishing']
  };
  const labels = {
    distribute:['توزيع على موظفي التسويق','Assign to Marketing staff'],
    route:['تحويل إلى قسم للتنفيذ','Send to a department'],
    assign:['إسناد إلى موظف القسم','Assign to a department employee'],
    send_requester:['إرسال لطالب التنفيذ بالتسويق','Send to the Marketing requester'],
    send_manager:['إرسال لمديري للمراجعة','Send to my manager for review'],
    accept:['موافقة وإرسال للاعتماد النهائي','Accept and request final approval'],
    revise:['إعادة للمنفّذ للتعديل','Return to the employee for revision'],
    finalize:['اعتماد نهائي وتسليم للتسويق','Approve and deliver to Marketing'],
    deliver:['تسليم حصتي','Deliver my part'],
    review:['إرسال للاعتماد','Request approval'],
    return:['إعادة لموظفي التسويق','Return to Marketing staff'],
    approve:['اعتماد وإرسال للنشر','Approve and assign publishing'],
    claim:['استلام المهمة','Claim task']
  };
  const messages = {
    distribute:['أُرسلت المهمة إلى موظفي التسويق المحددين.','Task sent to the selected Marketing staff.'],
    route:['أُرسلت المهمة إلى مدير القسم لتوزيعها.','Sent to the department manager for assignment.'],
    assign:['أُسندت المهمة إلى الموظف المحدد.','Task assigned to the selected employee.'],
    send_requester:['أُرسلت المهمة لطالب التنفيذ في التسويق للمراجعة.','Sent to the Marketing requester for review.'],
    send_manager:['أُرسلت المهمة لمدير قسمك للمراجعة.','Sent to your department manager for review.'],
    accept:['أُرسلت المهمة لمدير القسم المنفّذ للاعتماد النهائي.','Sent to the production manager for final approval.'],
    revise:['أُعيدت المهمة إلى المنفّذ مع التعديلات المطلوبة.','Task returned to the employee with your revision request.'],
    finalize:['اعتُمد العمل وسُلّمت المهمة لطالب التنفيذ في التسويق.','Work approved and returned to the Marketing requester.'],
    deliver:['تم تسليم حصتك. بانتظار بقية الفريق.','Your part is complete. Waiting for the rest of the team.'],
    review:['أُرسلت المهمة لمدير التسويق للاعتماد.','Sent to the marketing manager for approval.'],
    return:['أُعيدت المهمة إلى التسويق.','Task returned to Marketing.'],
    approve:['تم الاعتماد وإسناد المهمة لموظف النشر.','Approved and assigned for publishing.'],
    claim:['تم استلام المهمة.','Task claimed.']
  };
  function stage(t) {
    if (t?.legacySocialStage && t.employeeState === 'submitted') return stages.approval;
    if (pending(t) && assignment(t)) return stages.production_assignment;
    if (step(t) === 'production' && t.socialFlow?.revisionNote && pending(t)) return ['مُعادة للتعديل','Returned for revision'];
    return t?.status === 'in_progress' && stages[step(t)];
  }
  function entry(t) {
    if (!pending(t) || !user()?.employeeId) return null;
    const owner = String(t.assigneeId) === String(user().employeeId);
    if (step(t) === 'distribution') return manager(t) ? labels.distribute : null;
    if (step(t) === 'key_account') {
      if (shared(t) ? queued(t) : owner && canReceive())
        return ['تحويل أو طلب اعتماد','Transfer or request approval'];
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
      if (t.socialFlow.pendingProductionIds.length > 1) return labels.deliver;
    } else if (!owner || (t.socialFlow.producerId && t.socialFlow.producerId !== String(user().employeeId))) return null;
    return ['إرسال العمل للمراجعة','Send work for review'];
  }

  function button(t, className) {
    const title = entry(t);
    return title ? '<button type="button" class="r35-ui-navigation '+E(className)+'" data-social-open="'+E(t.id)+'">'+label(...title)+'</button>' : '';
  }
  const option = (value,name) => '<option value="'+E(value)+'" data-mosh-record>'+E(name)+'</option>';
  const people = rows => (rows || []).map(person => option(person.id,person.name)).join('');
  const placeholder = (ar,en) => '<option value="" disabled selected>'+plain(ar,en)+'</option>';
  const field = (title,html) => '<label><span>'+label(...title)+'</span>'+html+'</label>';
  const select = (name,html) => '<select required name="'+name+'" data-mosh-select-search="off">'+html+'</select>';
  const hint = (ar,en) => '<p class="social-hint">'+label(ar,en)+'</p>';
  const selectedIds = form => Array.from(form.querySelectorAll('input[name=employeeIds]:checked'), el => el.value);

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
    send_requester:['يراجع طالب التنفيذ من التسويق العمل، ثم يوافق عليه أو يعيده للمنفّذ للتعديل.',
      'The Marketing requester can accept the work or send it back to the employee for revision.'],
    send_manager:['يراجع مدير قسمك العمل أولاً، ثم يرسله لطالب التنفيذ في التسويق أو يعيده إليك للتعديل.',
      'Your manager can send the work to the Marketing requester or return it to you for revision.'],
    accept:['بعد موافقتك، يعتمد مدير القسم المنفّذ العمل نهائياً ويسلّمه لك قبل طلب اعتماد النشر.',
      'The production manager must give final approval and deliver the work to you before you request publishing approval.'],
    revise:['تعود المهمة إلى الموظف نفسه مع ملاحظاتك. بعد التعديل يرسلها للمراجعة من جديد.',
      'The same employee receives your notes and submits the revised work for review again.'],
    finalize:['وافق طالب التنفيذ على العمل. ستعود إليه المهمة في التسويق، ويبقى النشر بحاجة لاعتماد مدير التسويق.',
      'The requester accepted the work. It will return to them in Marketing. Publishing still requires marketing manager approval.']
  };
  function productionDetails(data,t) {
    const detail = (ar,en,value) => value ? '<div>'+label(ar,en)+' · <bdi data-mosh-record>'+E(value)+'</bdi></div>' : '';
    const revision = data.revisionNote || t.socialFlow?.revisionNote;
    const note = revision || data.handoffNote;
    return detail('القسم المنفّذ','Production department',data.productionDepartment) +
      detail('طالب التنفيذ في التسويق','Marketing requester',data.requesterName) +
      detail('الموظف المنفّذ','Assigned employee',data.producerName) +
      (note ? '<div class="social-hint"><strong>'+(revision ? label('التعديل المطلوب','Requested changes') : label('ملاحظة المرسل','Sender’s note'))+
        '</strong><div data-mosh-record dir="auto">'+E(note)+'</div></div>' : '');
  }

  function recipients(form, data, command) {
    const fields = form.querySelector('[data-social-fields]');
    const confirm = form.querySelector('[type=submit]');
    confirm.disabled = false;
    confirm.innerHTML = label(...labels[command]);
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
    } else if (command === 'route') {
      const destinations = data.departments || [];
      confirm.disabled = !destinations.length;
      fields.innerHTML = destinations.length ? ((data.stage === 'approval' || find(data.id)?.employeeState === 'submitted'
        ? hint('عند تأكيد التحويل يُسحب طلب المراجعة السابق.','Confirming this transfer withdraws the previous review request.') : '') +
        field(['القسم المنفّذ','Production department'], select('department',
          placeholder('اختر القسم','Choose a department') + destinations.map(d => option(d.name,d.name)).join(''))) +
        hint('تصل المهمة أولاً إلى مدير القسم ليختار الموظف المنفّذ.',
          'The department manager receives this task first and assigns an employee.'))
        : hint('لا يوجد قسم له مدير متاح حالياً. راجع تعيين مديري الأقسام مع الموارد البشرية.',
          'No department has an available manager. Check department manager assignments with HR.');
    } else if (hints[command]) {
      fields.innerHTML = hint(...hints[command]);
    } else if (command === 'deliver') {
      fields.innerHTML = hint('سيُسجّل تسليم حصتك فقط. تبقى المهمة عند بقية المنفّذين حتى آخر تسليم.',
        'Only your part will be marked delivered. The task stays with the remaining team members.');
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
    noteField.hidden = command === 'claim';
    note.required = command === 'revise';
    noteField.querySelector('span').innerHTML = note.required
      ? label('التعديل المطلوب (إلزامي)','Requested changes (required)')
      : label('ملاحظة للمستلم (اختياري)','Note for the recipient (optional)');
    note.oninput = () => note.setCustomValidity(note.required && !note.value.trim()
      ? (window.MoshLanguage?.uiPlain(caption('اكتب التعديل المطلوب.','Describe the requested changes.')) ?? 'اكتب التعديل المطلوب.') : '');
    note.oninput();
  }

  function payload(data, form, command) {
    const input = {version:data.version,command};
    if (command === 'distribute' || command === 'return') {
      const ids = selectedIds(form);
      if (command === 'return' && ids.length === 1) input.employeeId = ids[0];
      else input.employeeIds = ids;
    } else if (command === 'route') {
      input.department = form.elements.department.value;
    } else if (command === 'approve' || command === 'assign') {
      input.employeeId = form.elements.employeeId.value;
    }
    const note = form.elements.note.value.trim();
    if (note && command !== 'claim') input.note = note;
    return input;
  }

  let view;
  function active(v) {
    try { ui.guard(v.session); return view === v && v.dialog.open; } catch { return false; }
  }
  function finish(v, result, command) {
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
    if ((command === 'distribute' || command === 'assign') && typeof PRODUCTIVE_DEPARTMENTS !== 'undefined') {
      const cfg = Object.values(PRODUCTIVE_DEPARTMENTS).find(d => d.department === v.department);
      if (cfg && document.querySelector('#'+cfg.appId+'.active #'+cfg.workspaceId+' .design-distribution-table')) {
        window.renderProductiveDistributionBoard?.(cfg.app);
      }
    }
    window.MoshUI19?.toast?.(...messages[command]);
    void window.MoshAlerts19?.refresh?.(true);
  }
  async function submit(v, form, command) {
    if (!active(v) || v.busy || !form.reportValidity() || !v.data.actions.includes(command)) return;
    if (find(v.id)?._version !== v.data.version) return stale(v);
    const input = payload(v.data,form,command);
    if (input.employeeIds?.length === 0) return;
    v.busy = true;
    ui.busy(v.dialog,true);
    try {
      const receipt = await ui.commit(v.request, v.path, input, 'POST', v.session);
      if (!active(v)) return;
      if (String(receipt?.id) !== v.id || (receipt.task !== null &&
        (String(receipt.task?.id) !== v.id || !Number.isInteger(receipt.task?._version)))) {
        throw new Error('تعذّر تأكيد حالة المهمة. حدّث قائمة المهام.');
      }
      finish(v, receipt, command);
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
    const commands = ['route','review','claim','approve','deliver','return','distribute',
      'assign','send_requester','send_manager','accept','finalize','revise'].filter(k => data.actions.includes(k));
    if (!commands.length || (previous && !commands.includes(previous.command))) return stale(v);
    const choices = commands.length === 1 ? '' :
      '<div class="social-commands" role="group">'+commands.map(command =>
        '<button type="button" class="r35-ui-navigation" data-social-command="'+command+'">'+label(...labels[command])+'</button>'
      ).join('')+'</div>';
    v.body.innerHTML = '<header><small>'+label(...stage(t))+'</small><h3 dir="auto" data-mosh-record>'+E(t.title)+'</h3>'+
      (t.customer ? '<span data-mosh-record>'+E(t.customer)+'</span>' : '')+productionDetails(data,t)+'</header>' +
      '<form>'+choices+'<div data-social-fields></div><div data-social-note>'+
      field(['ملاحظة للمستلم (اختياري)','Note for the recipient (optional)'],'<textarea name="note" rows="2" maxlength="1000"></textarea>')+
      '</div><footer><button type="submit" class="r34-btn r35-ui-navigation primary"></button>'+
      '<button class="r34-btn r35-ui-navigation" type="button" data-r34="close" data-id="'+dialogId+'">'+label('إلغاء','Cancel')+'</button></footer></form>';
    const form = v.body.querySelector('form');
    if (previous) form.elements.note.value = previous.note;
    let command;
    const change = action => {
      if (command === action || v.busy || !commands.includes(action)) return;
      command = action;
      form.querySelectorAll('[data-social-command]').forEach(b => b.setAttribute('aria-pressed',String(b.dataset.socialCommand === action)));
      recipients(form,data,action);
      const retry = form.querySelector('[data-refresh-marketing]');
      if (retry) retry.onclick = () => load(v,{command,note:form.elements.note.value});
      v.dialog.querySelector('[data-r34-error]')?.remove();
    };
    form.querySelectorAll('[data-social-command]').forEach(b => b.onclick = () => change(b.dataset.socialCommand));
    form.onsubmit = event => { event.preventDefault(); void submit(v,form,command); };
    change(previous?.command ?? commands[0]);
  }
  async function open(id,workspace) {
    const t = find(id);
    if (!entry(t) || view?.dialog.open) return;
    if ((typeof appIsDirty !== 'undefined' && appIsDirty) || window.MoshApi?.isSaving?.()) {
      window.MoshUI19?.toast?.('تأكّد من حفظ التعديلات أولاً ثم افتح مسار المهمة.','Finish saving your edits before opening the task workflow.');
      return;
    }
    const title = caption('مسار مهمة السوشال ميديا','Social media workflow');
    const dialog = ui.dialog(dialogId,title,'<section data-social-handoff role="region"></section>');
    dialog.removeAttribute('aria-busy');
    const v = {id:String(id),department:t.department,path:endpoint+encodeURIComponent(id),dialog,workspace,request:{},session:ui.snapshot(),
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
    const target = event.target.closest?.('[data-social-open]');
    if (!target || target.disabled) return;
    event.preventDefault();
    if (target.closest('#mgr28Modal')) window.MoshManagerApprovals28?.close?.();
    void open(target.dataset.socialOpen,target.closest('.mw08-workspace'));
  });
  window.MoshSocialSubtask = {pending,shared,queued,handoffOnly,marketingAssignment,stage,entry,open,button,rosterHint};
})();
