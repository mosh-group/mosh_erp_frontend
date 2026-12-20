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
  const pending = t => t?.status === 'in_progress' && t.keyAccountFlow?.status !== 'pending'
    && ['distribution','key_account','production','approval'].includes(step(t));
  const team = t => pending(t) && step(t) === 'production' && t.socialFlow.pendingProductionIds?.length > 0;
  const awaitingDecision = t => pending(t) && !t.parentTaskId && step(t) === 'approval'
    && canReceive() && !!user()?.employeeId
    && t.socialFlow?.keyAccountId === String(user().employeeId);
  const shared = t => team(t) || awaitingDecision(t) || (pending(t) && step(t) === 'key_account' && t.employeeState === 'new'
    && t.socialFlow?.keyAccountIds?.length > 1);
  const queued = t => team(t) ? t.socialFlow.pendingProductionIds.includes(String(user()?.employeeId))
    : awaitingDecision(t) || (shared(t) && canReceive() && t.socialFlow.keyAccountIds.includes(String(user().employeeId)));
  const handoffOnly = t => shared(t) || (pending(t) && (['distribution','approval'].includes(step(t))
    || (t.legacySocialStage === 'key_account' && t.employeeState === 'submitted')));
  const stages = {
    distribution:['بانتظار توزيع مدير التسويق','Awaiting assignment by the marketing manager'],
    key_account:['عند الكي أكاونت','With Key Account'],
    production:['قيد التجهيز','In production'],
    approval:['بانتظار اعتماد مدير التسويق','Awaiting marketing manager approval'],
    publishing:['معتمدة للنشر','Approved for publishing']
  };
  const labels = {
    distribute:['توزيع على الكي أكاونت','Assign to Key Account'],
    route:['تحويل للتنفيذ','Assign production'],
    deliver:['تسليم حصتي','Deliver my part'],
    review:['إرسال للاعتماد','Request approval'],
    return:['إعادة للكي أكاونت','Return to Key Account'],
    approve:['اعتماد وإرسال للنشر','Approve and assign publishing'],
    claim:['استلام المهمة','Claim task']
  };
  const messages = {
    distribute:['أُرسلت المهمة إلى فريق الكي أكاونت المحدد.','Task sent to the selected Key Account staff.'],
    route:['تم تحويل المهمة للتنفيذ.','Task assigned for production.'],
    deliver:['تم تسليم حصتك. بانتظار بقية الفريق.','Your part is complete. Waiting for the rest of the team.'],
    review:['أُرسلت المهمة لمدير التسويق للاعتماد.','Sent to the marketing manager for approval.'],
    return:['رجعت المهمة للكي أكاونت.','Task returned to Key Account.'],
    approve:['تم الاعتماد وإسناد المهمة لموظف النشر.','Approved and assigned for publishing.'],
    claim:['تم استلام المهمة.','Task claimed.']
  };
  function stage(t) {
    if (t?.legacySocialStage && t.employeeState === 'submitted') return stages.approval;
    return t?.status === 'in_progress' && stages[step(t)];
  }
  function entry(t) {
    if (!pending(t) || !user()?.employeeId) return null;
    const owner = String(t.assigneeId) === String(user().employeeId);
    const manager = typeof effectiveDepartmentManagers === 'function'
      && String(effectiveDepartmentManagers()[t.department] || '') === String(user().employeeId);
    if (step(t) === 'distribution') return manager ? labels.distribute : null;
    if (step(t) === 'key_account') {
      if (shared(t) ? queued(t) : owner && canReceive())
        return ['تحويل أو طلب اعتماد','Transfer or request approval'];
      return manager && t.employeeState === 'new' ? ['تعديل التوزيع','Change assignment'] : null;
    }
    if (step(t) === 'approval') return manager || t.legacySocialStage === 'approval'
      ? ['مراجعة النشر','Review for publishing'] : awaitingDecision(t) ? labels.route : null;
    if (team(t)) return queued(t) ? (t.socialFlow.pendingProductionIds.length > 1 ? labels.deliver : labels.return) : null;
    return owner || manager ? labels.return : null;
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

  function productionChoices(container, dept, confirm) {
    if (!dept) {
      container.innerHTML = hint('تصل المهمة مباشرة إلى وليد في قسم التصميم.','The task goes directly to Walid in Design.');
      confirm.disabled = false;
      return;
    }
    container.innerHTML = '<fieldset class="social-team"><legend>'+
      label('اختر موظفاً أو أكثر، أو مدير القسم للتوزيع','Choose one or more employees, or the manager for assignment')+'</legend>'+
      '<label><input type="checkbox" name="manager">'+label('مدير القسم للتوزيع','Department manager for assignment')+'</label>'+
      dept.employees.map(p => '<label><input type="checkbox" name="employeeIds" value="'+E(p.id)+'">'+
        '<span data-mosh-record dir="auto">'+E(p.name)+'</span></label>').join('')+'</fieldset>'+
      hint('عند اختيار أكثر من موظف، يسلّم كل واحد حصته ثم يعيد آخر منفّذ المهمة للكي أكاونت.',
        'Each selected employee delivers their part. The last person returns the task to Key Account.');
    confirm.disabled = true;
    container.onchange = event => {
      const input = event.target;
      if (input.checked) {
        const other = input.name === 'manager' ? 'employeeIds' : 'manager';
        container.querySelectorAll('input[name='+other+']').forEach(el => {el.checked = false;});
      }
      confirm.disabled = !container.querySelector('input:checked');
    };
  }

  function recipients(form, data, command) {
    const fields = form.querySelector('[data-social-fields]');
    const confirm = form.querySelector('[type=submit]');
    confirm.disabled = false;
    confirm.innerHTML = label(...labels[command]);
    if (command === 'distribute' || command === 'return') {
      const choices = data.keyAccounts || [];
      fields.innerHTML = choices.length ? '<fieldset class="social-team"><legend>'+
        label('اختر موظفاً أو أكثر من فريق الكي أكاونت بالتسويق','Choose one or more Marketing Key Account staff')+'</legend>'+
        choices.map(p => '<label><input type="checkbox" name="employeeIds" value="'+E(p.id)+'"'+
          (data.keyAccountIds?.includes(p.id) ? ' checked' : '')+'><span data-mosh-record dir="auto">'+E(p.name)+'</span></label>').join('')+
        '</fieldset>'+hint('تظهر نفس المهمة للمحددين. أول من يستلمها أو يحوّلها يتولّاها.',
          'Everyone selected sees the same task until one person claims or transfers it.')
        : hint('لا يوجد موظفو كي أكاونت متاحون في قسم التسويق حالياً.','No eligible Marketing Key Account staff are currently available.');
      const update = () => { confirm.disabled = !fields.querySelector('input:checked'); };
      fields.querySelector('fieldset')?.addEventListener('change',update);
      update();
    } else if (command === 'route') {
      const destinations = data.departments || [];
      fields.innerHTML = (data.stage === 'approval' || find(data.id)?.employeeState === 'submitted'
        ? hint('عند تأكيد التحويل يُسحب طلب المراجعة السابق.','Confirming this transfer withdraws the previous review request.') : '') +
        field(['جهة التنفيذ','Destination'], select('department',
        placeholder('اختر القسم أو وليد','Choose a department or Walid') +
        destinations.map(d => option(d.name,d.name)).join('') +
        (data.walid ? option('@walid',data.walid.name) : ''))) + '<div data-social-people></div>';
      const dest = form.elements.department;
      confirm.disabled = true;
      dest.onchange = () => {
        const dept = destinations.find(d => d.name === dest.value);
        productionChoices(form.querySelector('[data-social-people]'),dept,confirm);
      };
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
      const choices = data.publishers;
      confirm.disabled = !choices?.length;
      fields.innerHTML = choices?.length ? field(['مسؤول النشر','Publisher'],
        select('employeeId',placeholder('اختر الموظف','Select an employee') + people(choices)))
        : hint('لا يوجد موظف متاح حالياً لهذه الخطوة.','No eligible recipient is available for this step.');
    }
    form.querySelector('[data-social-note]').hidden = command === 'claim';
  }

  function payload(data, form, command) {
    const input = {version:data.version,command};
    if (command === 'distribute' || command === 'return') {
      const ids = selectedIds(form);
      if (command === 'return' && ids.length === 1) input.employeeId = ids[0];
      else input.employeeIds = ids;
    } else if (command === 'route') {
      const dest = form.elements.department.value;
      if (dest === '@walid') {
        input.department = data.walid.department;
        input.employeeId = data.walid.id;
      } else {
        input.department = dest;
        if (!form.elements.manager?.checked) {
          const ids = selectedIds(form);
          if (ids.length === 1) input.employeeId = ids[0];
          else input.employeeIds = ids;
        }
      }
    } else if (command === 'approve') {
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
    window.MoshTaskWorkspace08?.schedule();
    if (command === 'distribute' && document.querySelector('#socialApp.active #socialTaskWorkspace .design-distribution-table')) {
      window.renderProductiveDistributionBoard?.('social');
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
        if ([404,409].includes(error.status)) stale(v);
        else ui.error(v.dialog,error);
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
  function render(v,t) {
    const data = v.data;
    const commands = ['route','review','claim','approve','deliver','return','distribute'].filter(k => data.actions.includes(k));
    if (!commands.length) return stale(v);
    const choices = commands.length === 1 ? '' :
      '<div class="social-commands" role="group">'+commands.map(command =>
        '<button type="button" class="r35-ui-navigation" data-social-command="'+command+'">'+label(...labels[command])+'</button>'
      ).join('')+'</div>';
    v.body.innerHTML = '<header><small>'+label(...stage(t))+'</small><h3 dir="auto" data-mosh-record>'+E(t.title)+'</h3>'+
      (t.customer ? '<span data-mosh-record>'+E(t.customer)+'</span>' : '')+'</header>' +
      '<form>'+choices+'<div data-social-fields></div><div data-social-note>'+
      field(['ملاحظة للمستلم (اختياري)','Note for the recipient (optional)'],'<textarea name="note" rows="2" maxlength="1000"></textarea>')+
      '</div><footer><button type="submit" class="r34-btn r35-ui-navigation primary"></button>'+
      '<button class="r34-btn r35-ui-navigation" type="button" data-r34="close" data-id="'+dialogId+'">'+label('إلغاء','Cancel')+'</button></footer></form>';
    const form = v.body.querySelector('form');
    let command;
    const change = action => {
      if (command === action || v.busy || !commands.includes(action)) return;
      command = action;
      form.querySelectorAll('[data-social-command]').forEach(b => b.setAttribute('aria-pressed',String(b.dataset.socialCommand === action)));
      recipients(form,data,action);
      v.dialog.querySelector('[data-r34-error]')?.remove();
    };
    form.querySelectorAll('[data-social-command]').forEach(b => b.onclick = () => change(b.dataset.socialCommand));
    form.onsubmit = event => { event.preventDefault(); void submit(v,form,command); };
    change(commands[0]);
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
    const v = {id:String(id),path:endpoint+encodeURIComponent(id),dialog,workspace,request:{},session:ui.snapshot(),
      body:dialog.querySelector('[data-social-handoff]')};
    view = v;
    v.body.innerHTML = hint('جاري تحميل خيارات المهمة…','Loading task actions…');
    try {
      const data = await ui.request(v.path,{cache:'no-store'},v.session);
      if (!active(v)) return;
      if (String(data.id) !== v.id || data.version !== find(id)?._version || data.stage !== step(t)) return stale(v);
      v.data = data;
      render(v,t);
    } catch (error) {
      if (!active(v)) return;
      if (error.status === 404) return stale(v);
      v.body.replaceChildren();
      ui.error(dialog,error);
    }
  }
  document.addEventListener('click', event => {
    const target = event.target.closest?.('[data-social-open]');
    if (!target || target.disabled) return;
    event.preventDefault();
    void open(target.dataset.socialOpen,target.closest('.mw08-workspace'));
  });
  window.MoshSocialSubtask = {pending,shared,queued,handoffOnly,stage,entry,open,button};
})();
