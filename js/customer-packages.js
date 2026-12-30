/* Customer packages are orders for deliverables. All execution stays in the normal task workspace. */
(() => {
  'use strict';
  const ui = window.Mosh34;
  const {E} = ui;
  const byId = id => document.getElementById(id);
  const nav = byId('customerPackagesNav');
  const mode = byId('customerPackageMode');
  const endpoint = '/customer-packages';
  const permissions = () => window.MoshApi?.user?.customerPackagePermissions;
  const available = () => Boolean(ui.owner()) && permissions()?.view === true;
  const canOpenDetail = () => available() || (Boolean(ui.owner()) && permissions()?.reviewReductions === true);
  const allowed = action => Boolean(ui.owner()) && permissions()?.[action] === true
    && (action === 'create' || available());
  const english = () => document.documentElement.lang === 'en';
  const t = (ar, en) => english() ? en : ar;
  const kinds = {
    reel: ['ريلز', 'Reels'],
    post: ['منشورات', 'Posts'],
    story: ['ستوري', 'Stories']
  };
  const labels = {
    new: ['بانتظار مدير التسويق', 'Awaiting the marketing manager'],
    active: ['قيد التنفيذ', 'In progress'],
    done: ['مكتملة', 'Completed']
  };
  const billingLabels = {
    unpriced: ['بانتظار التسعير', 'Not priced'],
    pending: ['بانتظار اكتمال الباقة', 'Awaiting completion'],
    ready: ['جاهزة للفوترة', 'Ready to invoice'],
    draft: ['مسودة فاتورة', 'Invoice draft'],
    invoiced: ['تمت الفوترة', 'Invoiced']
  };
  const icons = {
    reel: 'M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3ZM3 9h18M8 3l3 6m3-6 3 6m-7 3 5 3-5 3Z',
    post: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM3 17l5-5 4 4 4-5 5 6M15 7h.5',
    story: 'M12 3a9 9 0 1 1-9 9M4 8l1-1.6M7.5 4.2l1-.5M12 8v8m-4-4h8',
    back: 'M4 12h16m-7-7 7 7-7 7',
    close: 'M6 6l12 12M6 18 18 6',
    refresh: 'M20 5v6h-6M4 19v-6h6M5 8a8 8 0 0 1 15 3M4 13a8 8 0 0 0 15 3',
    stack: 'm12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5'
  };
  const icon = key => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[key]}"/></svg>`;
  const value = input => `<bdi data-mosh-record>${E(input)}</bdi>`;
  const date = input => {
    const d = new Date(input);
    return Number.isNaN(+d) ? '' : d.toLocaleDateString(t('ar-SY','en-GB'), {dateStyle:'medium'});
  };
  const money = (pkg, amount = pkg.budget) => `<bdi dir="ltr">${Number(amount).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})} ${E(pkg.currency)}</bdi>`;
  const billingState = pkg => allowed('pricing') && Object.hasOwn(billingLabels, pkg.billingStatus)
    ? pkg.billingStatus : '';
  const amounts = {
    ar: new Intl.NumberFormat('ar-SY-u-nu-arab', {maximumFractionDigits:2}),
    en: new Intl.NumberFormat('en-US', {maximumFractionDigits:2})
  };

  function balance({budget, currency, spentAmount, remainingAmount}) {
    const valid = amount => typeof amount === 'string' && /^\d+(?:\.\d{1,2})?$/.test(amount);
    if (!valid(budget) || !currency) return '';
    const format = amounts[english() ? 'en' : 'ar'];
    const amount = input => `<bdi dir="${t('rtl','ltr')}">${format.format(input)} <span>${E(currency)}</span></bdi>`;
    const total = amount(budget);
    // Older servers return only the agreed budget. Unknown spending is not zero.
    const remaining = typeof remainingAmount === 'string' && remainingAmount.replace(/^-/, '');
    if (!valid(spentAmount) || !valid(remaining)) {
      return `<span class="cp-balance"><span>${t('صافي ميزانية التمويل','Net ad budget')} ${total}</span></span>`;
    }
    const over = Number(remainingAmount) < 0;
    const headline = over ? t('تجاوز الميزانية بـ','Over budget by') : t('باقي','Remaining');
    const basis = over ? t('الميزانية','Budget') : t('من أصل','of');
    return `<span class="cp-balance${over ? ' cp-over-budget' : ''}">
      <span><b>${headline} ${amount(remaining)}</b> <span>${basis} ${total}</span></span>
      <span>${t('مصروف التمويل','Ad spend')} ${amount(spentAmount)}</span>
    </span>`;
  }
  const button = (action, text, attrs = '', style = '') =>
    `<button type="button" class="r35-ui-navigation cp-btn ${style}" data-cp="${action}" ${attrs}>${text}</button>`;
  const tool = (action, title) => button(action, icon(action), `aria-label="${title}" title="${title}"`, 'cp-tool');
  const dialog = document.createElement('dialog');
  dialog.id = 'customerPackagesDialog';
  dialog.setAttribute('aria-labelledby', 'cpHeading');
  document.body.append(dialog);
  // The Archive tab may stay mounted underneath a package draft. Keep its page,
  // filter and pending requests separate from the dialog.
  const archivePanel = document.createElement('section');
  archivePanel.id = 'customerPackagesArchive';
  archivePanel.setAttribute('aria-labelledby', 'cpArchiveHeading');
  let archivePage;
  let archiveFilter = {};
  let page;
  let filter = {};
  let touched = false;

  function current(view) {
    return !!view && view.session.owner === ui.owner()
      && (view.inline ? archivePage === view && archivePanel.isConnected : page === view && dialog.open)
      && (view.type === 'compose' ? allowed('create') : view.type === 'detail' && !view.archived ? canOpenDetail() : available());
  }

  function clearArchive() {
    archivePage = null;
    archiveFilter = {};
    archivePanel.remove();
    archivePanel.replaceChildren();
  }

  function openArchive(host) {
    if (!available()) return clearArchive();
    if (!host) {
      filter = {};
      return load(null, '', true);
    }
    if (archivePanel.parentElement !== host || !current(archivePage)) {
      clearArchive();
      host.replaceChildren(archivePanel);
    } else if (archivePage.records) {
      return window.MoshGovernance34.refreshCancelled(archivePanel);
    }
    return load(archivePage?.id, '', true, true);
  }

  function close() {
    page = null;
    filter = {};
    dialog.close();
    dialog.removeAttribute('aria-busy');
    dialog.replaceChildren();
  }

  function layout(view, title, html) {
    view.canCreate = allowed('create');
    view.canLink = allowed('link');
    view.pricing = allowed('pricing');
    view.canPrice = allowed('price');
    view.canBill = allowed('bill');
    const root = view.inline ? archivePanel : dialog;
    const heading = view.inline ? 'cpArchiveHeading' : 'cpHeading';
    root.dataset.page = view.records ? 'records' : view.type;
    root.dir = t('rtl','ltr');
    const back = view.type !== 'list' && !view.fromTask && !view.records && (view.type !== 'detail' || available());
    const backLabel = ['revision','reduction'].includes(view.type) ? t('العودة للباقة','Back to package') : t('العودة للباقات','Back to packages');
    root.innerHTML = `<div class="cp-head">
      ${back && !view.inline ? tool('back', backLabel) : icon('stack')}
      <h2 tabindex="-1" id="${heading}">${title}</h2>
      ${back && view.inline ? button('back', icon('back') + backLabel) : ''}
      ${view.inline || ['compose','price','revision','reduction'].includes(view.type) ? '' : tool('refresh', t('تحديث','Refresh'))}
      ${view.inline ? '' : tool('close',t('إغلاق','Close'))}
      </div><div class="cp-body">${html}</div>`;
    if (!view.inline && !dialog.open) dialog.showModal();
    root.scrollTop = 0;
    if (!view.inline || (view.id && !dialog.open)) byId(heading).focus({preventScroll:true});
  }

  function count(pkg, kind) {
    const total = Number(pkg.targets[kind] || 0);
    const created = Number(pkg.counts[kind]?.created || 0);
    const done = Number(pkg.counts[kind]?.done || 0);
    return {total, created, done, remaining:total-created, active:created-done};
  }

  function summary(pkg) {
    let total = 0, created = 0, done = 0, complete = true;
    for (const kind of Object.keys(kinds)) {
      const row = count(pkg, kind);
      total += row.total;
      created += row.created;
      done += row.done;
      if (row.total !== row.created || row.created !== row.done) complete = false;
    }
    const status = !created ? 'new' : complete ? 'done' : 'active';
    return {status, total, created, done, percent:total ? Math.floor(100 * done / total) : 0};
  }

  function progress(stats) {
    return `<span class="cp-progress">
      <span><b>${stats.percent}%</b> ${stats.done} ${t('من','of')} ${stats.total} ${t('منجزة','completed')}</span>
      <span class="cp-track" role="progressbar" aria-label="${t('إنجاز الباقة','Package progress')}" aria-valuenow="${stats.percent}"><span style="width:${stats.percent}%"></span></span></span>`;
  }

  const badge = stats => `<span class="cp-badge cp-${stats.status}">${t(...labels[stats.status])}</span>`;

  function archiveSummary(info) {
    const total = Number(info.roots || 0) + Number(info.branches || 0);
    return `<span class="cp-archived-by">
      ${info.by ? `<small>${t('أرشفها','Archived by')} ${value(info.by)}</small>` : ''}
      <span>${date(info.at)}</span>
    </span><span class="cp-badge">${t('المهام','Tasks')} ${total}</span>`;
  }

  function periodFilters(items) {
    const years = [...new Set(items.map(pkg => new Date(pkg.finishedAt).getFullYear()))].sort((a,b) => b-a);
    const months = Array.from({length:12}, (_,i) => new Date(2000,i,1).toLocaleString(t('ar-SY','en-GB'), {month:'long'}));
    return `<select id="cpYear" data-mosh-select-search="off" aria-label="${t('سنة الإنهاء','Year finished')}">
      <option value="">${t('كل السنوات','All years')}</option>
      ${years.map(y => `<option value="${y}">${y}</option>`).join('')}</select>
      <select id="cpMonth" data-mosh-select-search="off" aria-label="${t('شهر الإنهاء','Month finished')}">
      <option value="">${t('كل الأشهر','All months')}</option>
      ${months.map((name,i) => `<option value="${i+1}">${name}</option>`).join('')}</select>`;
  }

  function list(view, notice) {
    const filters = view.inline ? archiveFilter : filter;
    const prefix = view.inline ? 'cpArchive' : 'cp';
    const finished = !view.archived && filters.scope === 'finished';
    // Accounting's queue covers both tabs. Filing a package never removes it from billing.
    const invoicing = !view.archived && filters.scope === 'billing';
    const items = view.archived || invoicing ? view.data.items
      : view.data.items.filter(pkg => Boolean(pkg.finishedAt) === finished);
    if (finished) items.sort((a,b) => Date.parse(b.finishedAt) - Date.parse(a.finishedAt));
    const title = invoicing ? t('فوترة الباقات','Package billing') : t('باقات العملاء','Customer packages');
    layout(view, view.inline ? t('باقات مؤرشفة','Archived packages') : title, `
      ${notice ? `<p class="cp-success" role="status">${E(notice)}</p>` : ''}
      ${view.inline ? '' : invoicing ? `<small>${t('تشمل القائمة الباقات الحالية والمنتهية.','Includes current and finished packages.')}</small>` : `<div class="cp-mode">
        ${button('current',t('الباقات الحالية','Current packages'),`aria-pressed="${!view.archived && !finished}"`)}
        ${button('finished',t('الباقات المنتهية','Finished packages'),`aria-pressed="${finished}"`)}
        ${button('archives',t('أرشيف الباقات','Archived packages'),`aria-pressed="${view.archived}"`)}
      </div>`}
      <div class="cp-filters">
      <input id="${prefix}Search" type="search" aria-label="${t('بحث في الباقات','Search packages')}"
        placeholder="${t('اسم العميل أو الباقة أو رقمها','Customer, package or number')}" value="${E(filters.query || '')}">
      ${finished ? periodFilters(items) : view.archived ? '' : `<select id="cpStage" data-mosh-select-search="off" aria-label="${t('حالة الباقة','Package status')}">
        <option value="">${t('كل الحالات','All statuses')}</option>
        ${Object.entries(labels).map(([key,title]) => `<option value="${key}" ${key === filters.status ? 'selected' : ''}>${t(...title)}</option>`).join('')}
        ${items.some(pkg => pkg.pendingReduction) ? `<option value="reduction" ${filters.status === 'reduction' ? 'selected' : ''}>${t('طلبات تخفيض بانتظار الموافقة','Pending quantity reductions')}</option>` : ''}
        ${allowed('pricing') ? `<optgroup label="${t('الفوترة','Billing')}">
          ${Object.entries(billingLabels).map(([key,title]) => `<option value="${key}" ${key === filters.status ? 'selected' : ''}>${t(...title)}</option>`).join('')}
        </optgroup>` : ''}
      </select>`}
      ${!view.archived && !finished && !invoicing && allowed('create') ? button('compose', t('+ باقة جديدة','+ New package'), '', 'cp-gold') : ''}
      </div><div id="${prefix}Rows"></div>`);
    const search = byId(prefix + 'Search');
    const stage = view.archived || finished ? null : byId('cpStage');
    const year = finished && byId('cpYear'), month = finished && byId('cpMonth');
    if (finished) {
      year.value = filters.year || '';
      month.value = filters.month || '';
    }
    const render = () => {
      filters.query = search.value;
      filters.status = stage?.value || '';
      const query = filters.query.trim().toLocaleLowerCase();
      if (finished) {filters.year = year.value; filters.month = month.value;}
      const matches = items.filter(pkg =>
        (!filters.status || summary(pkg).status === filters.status || billingState(pkg) === filters.status ||
          (filters.status === 'reduction' && pkg.pendingReduction))
        && (!filters.year || new Date(pkg.finishedAt).getFullYear() === Number(filters.year))
        && (!filters.month || new Date(pkg.finishedAt).getMonth()+1 === Number(filters.month))
        && [pkg.name,pkg.customer,pkg.number].some(s => String(s).toLocaleLowerCase().includes(query)));
      byId(prefix + 'Rows').innerHTML = matches.map(pkg => {
        const stats = !view.archived && summary(pkg);
        return button('detail', `<span class="cp-identity"><small>${value(pkg.number)} · ${value(pkg.customer)}</small>
          <strong>${value(pkg.name)}</strong>
          ${pkg.pendingReduction ? `<small>${t('طلب تخفيض بانتظار الموافقة','Quantity reduction pending approval')}</small>` : ''}
          ${pkg.finishedAt && !view.archived ? `<small>${t('أنهاها','Finished by')} ${value(pkg.finishedBy)} · ${date(pkg.finishedAt)}</small>` : ''}
          ${!view.archived && billingState(pkg) ? `<small>${t(...billingLabels[pkg.billingStatus])}</small>` : ''}</span>${view.archived
            ? archiveSummary(pkg.archive)
            : progress(stats)+badge(stats)}${icon('back')}${view.archived ? '' : balance(pkg)}`,
          `data-id="${E(pkg.id)}"`, 'cp-row');
      }).join('') || `<p class="cp-empty" role="status">${items.length
        ? t('ما في باقات مطابقة للبحث.','No matching packages.')
        : view.archived ? t('لا توجد باقات مؤرشفة.','No archived packages.')
        : finished ? t('لا توجد باقات منتهية.','No finished packages.')
        : invoicing ? t('لا توجد باقات للفوترة.','No packages to invoice.')
        : t('لا توجد باقات حالية.','No current packages.')}</p>`;
    };
    search.oninput = render;
    for (const field of [stage,year,month]) if (field) field.onchange = render;
    render();
  }

  function service(pkg, kind) {
    const row = count(pkg, kind);
    if (!row.total) return '';
    return `<section class="cp-card">
      <h4>${icon(kind)}${t(...kinds[kind])}<b>${row.total}</b></h4>
      <dl>
        <div><dt>${t('لم تُنشأ بعد','Unplanned')}</dt><dd>${row.remaining}</dd></div>
        <div><dt>${t('قيد المتابعة','Open')}</dt><dd>${row.active}</dd></div>
        <div><dt>${t('منجزة','Done')}</dt><dd>${row.done}</dd></div>
      </dl>
      ${allowed('link') ? (row.remaining > 0 ?
        button('start',t('+ إنشاء مهمة','+ Create task'),`data-kind="${kind}" aria-label="${t('إنشاء مهمة','Create task')} · ${t(...kinds[kind])}"`, 'cp-add')
        : `<small>${t('تم إنشاء كل المهام','All tasks created')}</small>`) : ''}
    </section>`;
  }

  function canRequestRevision(view, task) {
    if (task?.canRequestRevision !== true || !Number.isSafeInteger(task.version) || task.version < 1 ||
        task.id == null || !String(task.id).trim()) return false;
    const pkg = view.data;
    return !view.inline && !view.archived && !pkg.archive && !pkg.archivedAt && !pkg.archived &&
      Object.keys(kinds).some(kind => {
        const {done, total} = count(pkg, kind);
        return done < total;
      });
  }

  function taskRow(task, view) {
    const status = task.done ? t('منجزة','Done') :
      task.employeeState === 'submitted' ? t('بانتظار الاعتماد','Awaiting approval') :
      task.employeeState === 'finished' ? t('بانتظار المتابعة','Awaiting follow-up') :
      task.employeeState === 'new' ? t('جديدة','New') : t('قيد التنفيذ','In progress');
    const title = task.title || t('مهمة محدودة الصلاحية','Restricted task');
    const numbered = task.title && task.taskNo && window.MoshTaskUI?.titleHtml?.(task);
    const body = `<span class="cp-identity"><strong>${numbered || value(title)}</strong>
      <small>${[!numbered && task.taskNo, t(...kinds[task.packageItemType]), task.department, task.assignee].filter(Boolean).map(value).join(' · ')}</small></span>
      <span class="cp-badge ${task.done ? 'cp-done' : ''}">${status}</span>`;
    const row = task.canOpen ? button('task',body+icon('back'),`data-id="${E(task.id)}"`,'cp-task') :
      `<div class="cp-task">${body}</div>`;
    if (!canRequestRevision(view, task)) return row;
    const action = t('طلب تعديل بعد النشر','Request a post-publication revision');
    const number = task.taskNo || task.id;
    return `<div class="cp-revisable">${row}
      ${button('revision',action,`data-id="${E(task.id)}" aria-label="${action} · ${E(number)}"`)}
    </div>`;
  }

  function revision(source, task) {
    if (!canRequestRevision(source, task)) return false;
    const {version} = task, id = String(task.id);
    const view = page = {type:'revision', session:source.session, id:source.id, data:source.data};
    layout(view, t('طلب تعديل بعد النشر','Request a post-publication revision'), `
      <div class="cp-identity">
        <small>${value(view.data.name)} · ${t('المهمة','Task')} ${value(task.taskNo || id)}</small>
        ${task.title ? `<h3>${value(task.title)}</h3>` : ''}
      </div>
      <form id="cpRevisionForm">
        <label class="cp-field">${t('سبب التعديل المطلوب','Reason for the revision')}
          <textarea name="reason" required maxlength="1000" rows="4" dir="auto" aria-describedby="cpRevisionHint"></textarea>
        </label>
        <p class="cp-notes" id="cpRevisionHint">${t('ستعود المهمة إلى «مهامي» لتوزيعها من جديد. يمكنك إرفاق الملفات في محادثة المهمة.',
          'The task will return to My Tasks for reassignment. You can attach files in the task conversation.')}</p>
        <p role="alert" hidden></p>
        <div class="cp-footer">
          <button type="submit" class="cp-btn cp-gold r35-ui-navigation" disabled>${t('إرسال الطلب','Submit request')}</button>
          ${button('back',t('إلغاء','Cancel'))}
        </div>
      </form>`);
    const form = byId('cpRevisionForm'), field = form.elements.reason;
    const send = form.querySelector('[type=submit]'), error = form.querySelector('[role=alert]');
    const valid = () => /[^\s\p{C}]/u.test(field.value) && field.value.length <= 1000;
    const success = ['عادت المهمة إلى «مهامي». يمكنك إرفاق الملفات في محادثتها.',
      'The task is back in My Tasks. You can attach files in its conversation.'];
    let stale = false;
    field.oninput = () => {
      view.dirty = !!field.value.trim();
      send.disabled = view.saving || stale || !valid();
      if (!stale && !view.pending) error.hidden = true;
    };
    field.focus();
    form.onsubmit = async event => {
      event.preventDefault();
      if (!current(view) || !form.isConnected || view.saving || stale || !valid()) return;
      const reason = field.value.trim();
      view.saving = true;
      ui.busy(dialog, true);
      error.hidden = true;
      send.textContent = t('جارٍ الإرسال…','Submitting…');
      const changed = t('تغيّرت المهمة أو صلاحياتك. حدّث البيانات للتحقق.', 'The task or your access changed. Refresh to check.');
      try {
        if (!canRequestRevision(view, task) || !view.data.tasks.includes(task) || String(task.id) !== id || task.version !== version) {
          stale = true;
          throw new Error(changed);
        }
        const result = await ui.commit(view, '/r34/tasks/' + encodeURIComponent(id) + '/package-revision',
          {version, reason}, 'POST', view.session);
        if (!current(view)) return;
        if (String(result?.id) !== id || String(result?.task?.id) !== id || !(Number(result.task._version) > version)) {
          stale = true;
          throw new Error(t('تعذّر تأكيد النتيجة. حدّث البيانات للتحقق.', 'Could not confirm the result. Refresh to check.'));
        }
      } catch (e) {
        if (!current(view)) return;
        stale ||= [403,404,409,410].includes(e.status);
        error.textContent = e.message || changed;
        error.hidden = false;
        error.scrollIntoView({block:'nearest'});
        return;
      } finally {
        view.saving = false;
        if (current(view)) {
          ui.busy(dialog, false);
          field.readOnly = stale || !!view.pending;
          send.disabled = stale || !valid();
          send.textContent = view.pending ? t('إعادة المحاولة','Retry') : t('إرسال الطلب','Submit request');
          if (stale) {
            view.dirty = false;
            form.querySelector('[data-cp=back]').textContent = t('تحديث الباقة','Refresh package');
          }
        }
      }
      void load(view.id,t(...success));
      void refreshTasks(view, ['تم إرسال الطلب. حدّث قائمة المهام.','Request submitted. Refresh your tasks.']);
    };
    return true;
  }

  function archiveCounts(info) {
    return `<dl>
      <div><dt>${t('المهام الرئيسية','Main tasks')}</dt><dd>${info.roots}</dd></div>
      <div><dt>${t('المهام الفرعية','Subtasks')}</dt><dd>${info.branches}</dd></div>
      <div><dt>${t('منها بانتظار المراجعة','Awaiting review')}</dt><dd>${info.review}</dd></div>
    </dl>`;
  }

  function archiveDetail(view) {
    view.records = false;
    const pkg = view.data, info = pkg.archive;
    layout(view, t('باقة مؤرشفة','Archived package'), `
      <section class="cp-overview">
        <div class="cp-identity"><small>${value(pkg.number)} · ${value(pkg.customer)}</small>
          <h3>${value(pkg.name)}</h3><small>${value(pkg.createdBy)} · ${date(pkg.createdAt)}</small></div>
        <div class="cp-budget"><small>${t('صافي ميزانية التمويل','Net ad budget')}</small><strong>${money(pkg)}</strong></div>
        <span class="cp-badge">${t('للقراءة فقط','Read only')}</span>
      </section>
      <p>${Object.entries(kinds).map(([key,title]) => t(...title)+' '+pkg.targets[key]).join(' · ')}</p>
      ${pkg.notes ? `<p class="cp-notes">${value(pkg.notes)}</p>` : ''}
      <section class="cp-card">
        <h4>${t('نقلها للأرشيف','Archived by')} ${value(info.by)} · ${date(info.at)}</h4>
        ${info.reason ? `<p class="cp-notes">${value(info.reason)}</p>` : ''}
        ${archiveCounts(info)}
        ${info.roots + info.branches ? button('records',t('المهام والمحادثات والمرفقات','Tasks, conversations and attachments')) : ''}
      </section>`);
  }

  function showRecords(view) {
    if (!view.archived || !view.data?.archive || !view.id) return;
    view.records = true;
    const root = view.inline ? archivePanel : dialog;
    layout(view, value(view.data.name), '');
    return window.MoshGovernance34.renderCancelled(root.querySelector('.cp-body'), {
      packageId: view.id,
      onBack: () => { if (current(view)) archiveDetail(view); }
    });
  }

  function confirmArchive(view) {
    const pkg = view.data, info = pkg.archivePreview;
    if (!info || info.blockedReason || view.archived || view.type !== 'detail') return;
    layout(view, t('نقل الباقة للأرشيف','Archive entire package'), `
      <section class="cp-card">
        <small>${value(pkg.number)} · ${value(pkg.customer)}</small>
        <h3>${value(pkg.name)}</h3>
        ${archiveCounts(info)}
        <p>${t('ستختفي الباقة من القائمة الحالية وتُلغى كل مهامها وفروعها، بما فيها المهام بانتظار المراجعة. سيبقى السجل والمحادثات والمرفقات بالأرشيف. لا يمكن استعادة مهمة منها بشكل منفرد.',
          'The package will leave the current list. All its tasks and subtasks, including those awaiting review, will be canceled. History, conversations and attachments will remain in the archive. Tasks cannot be restored individually.')}</p>
      </section>
      ${info.pricingWarning ? `<div class="r34">${ui.note(info.pricingWarning)}
        <label class="r34-cascade-confirm"><input type="checkbox" id="cpConfirmPricing" required style="width:auto">
          <span>${t('أؤكد أرشفة الباقة رغم ارتباطها بالتسعير','I confirm archiving the package despite its pricing link')}</span>
        </label></div>` : ''}
      <label class="cp-field">${info.reasonRequired ? t('سبب الأرشفة','Reason for archiving') : t('سبب الأرشفة (اختياري)','Reason (optional)')}
        <input id="cpArchiveReason" maxlength="500" autocomplete="off" ${info.reasonRequired ? 'required minlength="3"' : ''}></label>
      <p role="alert" hidden></p>
      <div class="cp-grid">
        ${button('keep',t('رجوع بدون أرشفة','Go back'))}
        ${button('confirm-archive',t('تأكيد النقل للأرشيف','Confirm archive'),'', 'cp-gold')}
      </div>`);
    byId('cpArchiveReason').focus();
  }

  async function archive(view) {
    const field = byId('cpArchiveReason');
    const info = view.data?.archivePreview;
    if (!field || !info || info.blockedReason || view.archived || view.type !== 'detail') return;
    const error = dialog.querySelector('[role=alert]');
    const reason = field.value.trim();
    if (info.reasonRequired && reason.length < 3) {
      error.textContent = t('اكتب سبب الأرشفة بثلاثة أحرف على الأقل.','Enter at least three characters for the archive reason.');
      error.hidden = false;
      field.focus();
      return;
    }
    const body = {previewKey:info.key, reason};
    if (info.pricingWarning) {
      if (!byId('cpConfirmPricing')?.checked) {
        error.textContent = t('أكّد الأرشفة بعد مراجعة تنبيه التسعير.','Review the pricing warning and confirm archiving.');
        error.hidden = false;
        byId('cpConfirmPricing')?.focus();
        return;
      }
      body.confirmPricing = true;
    }
    error.hidden = true;
    view.saving = true;
    ui.busy(dialog,true);
    try {
      const result = await ui.commit(view, endpoint+'/'+encodeURIComponent(view.id)+'/archive', body, 'POST', view.session);
      if (!current(view)) return;
      if (!result?.archived || result.id !== view.id) throw new Error(t('حدّث الباقات للتحقق من النتيجة.','Refresh packages to check the result.'));
    } catch (e) {
      if (current(view)) {
        error.textContent = e.message;
        error.hidden = false;
        error.scrollIntoView({block:'nearest'});
      }
      return;
    } finally {
      view.saving = false;
      if (current(view)) ui.busy(dialog,false);
    }
    filter = {};
    void load(null,t('انتقلت الباقة ومهامها إلى الأرشيف.','Package and tasks moved to the archive.'));
    void refreshTasks(view, ['تمت الأرشفة. حدّث قائمة المهام.','Archived. Refresh your tasks.']);
  }

  async function refreshTasks(view, fallback) {
    if (!window.MoshApi.hasRetainedDraft?.() && !window.MoshApi.isSaving?.()) {
      try {
        await window.MoshApi.refresh();
        ui.guard(view.session);
        if (document.querySelector('#tasksApp.active')) void window.renderAllTasks?.();
      } catch {
        if (ui.owner() === view.session.owner) window.MoshUI19?.toast(...fallback);
      }
    }
  }

  function pricingFields(pkg) {
    const input = (key, label) => `<label class="cp-field">${label}
      <input name="${key}" type="number" inputmode="decimal" dir="ltr" step="0.01" min="0" max="999999999999.99"
        placeholder="0.00" ${pkg ? 'required' : ''} value="${E(pkg?.[key] ?? '')}">
    </label>`;
    return `<fieldset>
      <legend>${pkg ? t('سعر الباقة','Package price') : t('سعر الباقة (اختياري)','Package price (optional)')}</legend>
      <div class="cp-pair">
        ${input('serviceFee', t('سعر الخدمة','Service fee'))}
        ${input('adFee', t('سعر التمويل للعميل','Ad fee charged to customer'))}
      </div>
      <small>${t('يشمل سعر التمويل ميزانية النشر الصافية. أدخل صفراً للبند المجاني.',
        'The ad fee includes the net ad budget. Enter zero for a free item.')}</small>
      <div id="cpPricePreview" class="cp-balance" aria-live="polite"></div>
    </fieldset>`;
  }

  function prices(form, pkg, submit = false) {
    const {serviceFee, adFee} = form.elements;
    if (!serviceFee) return {};
    const preview = byId('cpPricePreview');
    preview.replaceChildren();
    if (!pkg && !serviceFee.value && !adFee.value) return {};
    const invalid = (field, message) => {
      preview.textContent = message;
      if (submit) field.focus();
      return null;
    };
    if (!serviceFee.value || !adFee.value) return invalid(!serviceFee.value ? serviceFee : adFee,
      t('أدخل سعر الخدمة وسعر التمويل معاً.','Enter both the service fee and the ad fee.'));
    if (!serviceFee.validity.valid || !adFee.validity.valid || (!pkg && !form.elements.budget.validity.valid)) return null;
    const currency = pkg?.currency ?? form.elements.currency.value;
    const budget = pkg?.budget ?? form.elements.budget.value;
    // Integer cents keep totals and margins exact at the precision accepted by the server.
    const service = Math.round(serviceFee.valueAsNumber * 100);
    const ads = Math.round(adFee.valueAsNumber * 100);
    const net = Math.round(Number(budget) * 100);
    if (ads < net) return invalid(adFee, t('سعر التمويل للعميل أقل من ميزانية النشر الصافية.',
      'The ad fee cannot be below the net ad budget.'));
    if (service + ads <= 0) return invalid(serviceFee, t('يجب أن يكون إجمالي السعر أكبر من صفر.',
      'The total price must be greater than zero.'));
    preview.innerHTML = `<span><b>${t('إجمالي العميل','Customer total')} ${money({currency}, (service + ads) / 100)}</b></span>
      <span>${t('هامش التمويل','Ad margin')} ${money({currency}, (ads - net) / 100)}</span>`;
    return {serviceFee:serviceFee.valueAsNumber.toFixed(2), adFee:adFee.valueAsNumber.toFixed(2)};
  }

  function canPrice(pkg) {
    return allowed('price') && ['unpriced','pending','ready'].includes(billingState(pkg))
      && pkg.version && pkg.currency && /^\d+(?:\.\d{1,2})?$/.test(pkg.budget);
  }

  function billing(pkg) {
    const status = billingState(pkg);
    if (!status) return '';
    const priced = status !== 'unpriced';
    return `<section class="cp-card" id="cpBilling">
      <h4>${t('فوترة الباقة','Package billing')} <span class="cp-badge ${status === 'ready' ? 'cp-done' : ''}">${t(...billingLabels[status])}</span></h4>
      ${priced ? `<div class="cp-balance">
        <span><b>${t('إجمالي العميل','Customer total')} ${money(pkg,pkg.customerTotal)}</b></span>
        <span>${t('هامش التمويل','Ad margin')} ${money(pkg,pkg.adMargin)}</span>
      </div>
      <div class="cp-balance">
        <span>${t('سعر الخدمة','Service fee')} ${money(pkg,pkg.serviceFee)}</span>
        <span>${t('سعر التمويل للعميل','Ad fee charged to customer')} ${money(pkg,pkg.adFee)}</span>
      </div>` : ''}
      ${pkg.invoice?.number ? `<p>${t('رقم الفاتورة','Invoice number')} ${value(pkg.invoice.number)}</p>` : ''}
      ${status === 'pending' ? `<small>${t('تُفوتر الباقة مرة واحدة عند إنجاز كامل المحتوى المتفق عليه.',
        'The package is billed once all agreed deliverables are complete.')}</small>` : ''}
      <p id="cpBillingError" role="alert" hidden></p>
      <div class="cp-grid">
        ${canPrice(pkg) ? button('price', priced ? t('تعديل السعر','Edit price') : t('تسعير الباقة','Set package price')) : ''}
        ${allowed('bill') && status === 'ready' && pkg.version
          ? button('invoice', t('إنشاء مسودة فاتورة للباقة','Create package invoice draft'), '', 'cp-gold') : ''}
      </div>
    </section>`;
  }

  function editPrice(view) {
    const pkg = view.data;
    if (view.type !== 'detail' || view.archived || !canPrice(pkg)) return;
    view.type = 'price';
    layout(view, t('تسعير الباقة','Package pricing'), `
      <div class="cp-identity"><small>${value(pkg.number)} · ${value(pkg.customer)}</small>
        <h3>${value(pkg.name)}</h3><small>${t('صافي ميزانية التمويل','Net ad budget')} ${money(pkg)}</small></div>
      <form id="cpPriceForm">
        ${pricingFields(pkg)}
        <p id="cpBillingError" role="alert" hidden></p>
        <div class="cp-footer">
          <button type="submit" class="cp-btn cp-gold r35-ui-navigation">${t('حفظ السعر','Save price')}</button>
          ${button('back',t('رجوع','Back'))}
        </div>
      </form>`);
    const form = byId('cpPriceForm');
    prices(form, pkg);
    form.oninput = () => {
      view.dirty = true;
      byId('cpBillingError').hidden = true;
      prices(form, pkg);
    };
    form.onsubmit = event => {
      event.preventDefault();
      const price = prices(form, pkg, true);
      if (price && canPrice(pkg)) void saveBilling(view, price);
    };
  }

  async function saveBilling(view, price) {
    const pkg = view.data;
    if (!current(view) || view.saving || view.archived || !pkg.version) return;
    if (!price && (view.type !== 'detail' || !allowed('bill') || billingState(pkg) !== 'ready')) return;
    const error = byId('cpBillingError');
    view.saving = true;
    ui.busy(dialog, true);
    try {
      const path = endpoint + '/' + encodeURIComponent(view.id) + (price ? '/pricing' : '/invoice-draft');
      const result = await ui.commit(view, path, {version:pkg.version, ...price}, 'POST', view.session);
      if (!current(view)) return;
      if (price ? result?.id !== view.id : !result?.invoice?.id) throw new Error(t('حدّث الباقة للتحقق من النتيجة.',
        'Refresh the package to verify the result.'));
    } catch (e) {
      if (current(view)) {
        error.textContent = e.message;
        error.hidden = false;
        error.scrollIntoView({block:'nearest'});
      }
      return;
    } finally {
      view.saving = false;
      if (current(view)) ui.busy(dialog,false);
    }
    void load(view.id, price ? t('تم حفظ سعر الباقة.','Package price saved.')
      : t('مسودة فاتورة الباقة متاحة في المحاسبة.','Package invoice draft available in Accounting.'));
  }

  function reductionControls(pkg) {
    const request = pkg.latestReduction;
    const statuses = {
      pending:t('بانتظار الموافقة','Pending approval'),
      approved:t('تمت الموافقة','Approved'),
      rejected:t('مرفوض','Rejected')
    };
    const start = pkg.canRequestReduction ? button('reduction',t('طلب تخفيض العدد','Request quantity reduction')) : '';
    if (!request || !Object.hasOwn(kinds, request.kind) || !Object.hasOwn(statuses, request.status)) return start;
    return `<section class="cp-card">
      <h4>${t('طلب تخفيض العدد','Quantity reduction')} · ${statuses[request.status]}</h4>
      <p>${t(...kinds[request.kind])} · ${t('من','From')} ${value(request.from)} ${t('إلى','to')} ${value(request.target)}</p>
      <p class="cp-notes">${t('السبب','Reason')} · ${value(request.reason)}</p>
      <p><small>${t('طلبه','Requested by')} ${value(request.requestedBy)} · ${date(request.requestedAt)}</small></p>
      ${request.reviewedBy ? `<p><small>${t('راجعه','Reviewed by')} ${value(request.reviewedBy)} · ${date(request.reviewedAt)}</small></p>` : ''}
      ${pkg.canReviewReduction && request.status === 'pending' ? `
        ${button('approve-reduction',t('موافقة على التخفيض','Approve reduction'),'','cp-gold')}
        ${button('reject-reduction',t('رفض الطلب','Reject request'))}` : ''}
      <p id="cpReductionError" role="alert" hidden></p>
    </section>${start}`;
  }

  function reductionForm(source) {
    const pkg = source.data;
    if (!pkg.canRequestReduction || source.type !== 'detail') return;
    const total = summary(pkg).total;
    const choices = Object.keys(kinds).filter(kind => pkg.targets[kind] > 0);
    if (!choices.length || total <= 1) return;
    const view = page = {type:'reduction', id:pkg.id, data:pkg, session:source.session};
    layout(view, t('طلب تخفيض العدد','Request quantity reduction'), `
      <div class="cp-identity"><small>${value(pkg.number)} · ${value(pkg.customer)}</small><h3>${value(pkg.name)}</h3></div>
      <form id="cpReductionForm">
        <div class="cp-pair">
          <label class="cp-field">${t('البند','Deliverable')}
            <select name="kind" data-mosh-select-search="off">${choices.map(kind =>
              `<option value="${kind}">${t(...kinds[kind])} (${pkg.targets[kind]})</option>`).join('')}</select>
          </label>
          <label class="cp-field">${t('العدد المطلوب بعد التخفيض','New quantity')}
            <input name="target" type="number" step="1" inputmode="numeric" required>
          </label>
        </div>
        <label class="cp-field">${t('سبب التخفيض','Reason for reducing the quantity')}
          <textarea name="reason" rows="3" maxlength="1000" required dir="auto"></textarea>
        </label>
        <p class="cp-notes">${t('يصل الطلب للمدير التنفيذي ومحمد الشويكي. يُحدَّث العدد عند موافقة أحدهما.',
          'The executive director and Mohammad Al-Shweiki receive the request. Either can approve the new quantity.')}</p>
        <div id="cpReductionError" role="alert" hidden></div>
        <div class="cp-footer"><button type="submit" class="cp-btn cp-gold r35-ui-navigation">${t('إرسال للموافقة','Send for approval')}</button>
          ${button('back',t('رجوع','Back'))}
        </div>
      </form>`);
    const form = byId('cpReductionForm');
    const {kind, target, reason} = form.elements;
    const setRange = () => {
      const currentTarget = Number(pkg.targets[kind.value]);
      target.min = currentTarget === total ? 1 : 0;
      target.max = currentTarget - 1;
      target.value = '';
    };
    setRange();
    kind.onchange = setRange;
    form.oninput = () => {
      view.dirty = true;
      reason.setCustomValidity('');
    };
    form.onsubmit = event => {
      event.preventDefault();
      if (!current(view) || view.saving) return;
      reason.setCustomValidity(/[^\s\p{C}]/u.test(reason.value) ? '' : t('اكتب سبب التخفيض.','Enter the reason for the reduction.'));
      if (form.reportValidity()) void submitReduction(view, {kind:kind.value, target:target.valueAsNumber, reason:reason.value.trim()});
    };
    target.focus();
  }

  async function submitReduction(view, input) {
    const pkg = view.data;
    const deciding = !!input.decision;
    if (!current(view) || view.saving || !pkg.reductionVersion) return;
    if (deciding ? !pkg.canReviewReduction || pkg.latestReduction?.status !== 'pending' : !pkg.canRequestReduction) return;
    const base = endpoint + '/' + encodeURIComponent(pkg.id) + '/reductions';
    const path = deciding ? base + '/' + encodeURIComponent(pkg.latestReduction.id) + '/decision' : base;
    const error = byId('cpReductionError');
    view.saving = true;
    ui.busy(dialog,true);
    error.hidden = true;
    let updated;
    try {
      updated = await ui.commit(view, path, {version:pkg.reductionVersion, ...input}, 'POST', view.session);
      if (!current(view)) return;
      if (updated?.id !== pkg.id || !updated.latestReduction) throw new Error(t('حدّث الباقة للتحقق من الطلب.','Refresh the package to check the request.'));
    } catch (e) {
      if (current(view)) {
        error.textContent = e.message;
        error.hidden = false;
        error.scrollIntoView({block:'nearest'});
      }
      return;
    } finally {
      view.saving = false;
      if (current(view)) {
        ui.busy(dialog,false);
        // A retry must send the original payload until the server confirms the outcome.
        if (!deciding) {
          const form = byId('cpReductionForm');
          for (const field of [form.elements.kind, form.elements.target, form.elements.reason]) field.disabled = !!view.pending;
          form.querySelector('[type=submit]').textContent = view.pending ? t('إعادة المحاولة','Retry') : t('إرسال للموافقة','Send for approval');
        }
      }
    }
    const next = page = {type:'detail', session:view.session, id:pkg.id, data:updated};
    detail(next);
  }

  function canFinish(view) {
    const pkg = view.data;
    return view.type === 'detail' && !view.inline && !view.archived && !pkg?.archive && !pkg?.finishedAt &&
      Number.isSafeInteger(pkg?.finishVersion) && pkg.finishVersion > 0 && summary(pkg).status === 'done';
  }

  function completion(view) {
    const pkg = view.data;
    if (pkg.finishedAt) return `<div class="cp-completion">
      <span>${t('أنهاها','Finished by')} ${value(pkg.finishedBy)} · ${date(pkg.finishedAt)}</span>
    </div>`;
    if (!canFinish(view)) return '';
    return `<div class="cp-completion">
      <span>${t('اكتملت كل البنود. يمكنك نقل الباقة إلى المنتهية.','All deliverables are complete. You can move this package to Finished.')}</span>
      ${button('finish',t('إنهاء الباقة','Finish package'), '', 'cp-gold')}
      <p id="cpFinishError" role="alert" hidden></p>
    </div>`;
  }

  async function finish(view) {
    if (!current(view) || view.saving || !canFinish(view)) return;
    const pkg = view.data;
    if (!window.confirm(t('نقل باقة «'+pkg.name+'» إلى الباقات المنتهية؟ ستبقى كل المهام محفوظة ولن تتغيّر حالة الفوترة.',
      'Move “'+pkg.name+'” to Finished? All tasks will be kept and billing will stay unchanged.'))) return;
    const error = byId('cpFinishError');
    error.hidden = true;
    view.saving = true;
    ui.busy(dialog,true);
    try {
      const result = await ui.commit(view, endpoint+'/'+encodeURIComponent(pkg.id)+'/finish',
        {version:pkg.finishVersion}, 'POST', view.session);
      if (!current(view)) return;
      if (result?.id !== pkg.id || !result.finishedAt) throw new Error(t('حدّث الباقة للتحقق من الإنهاء.','Refresh the package to check the result.'));
    } catch (e) {
      if (current(view)) {
        error.textContent = e.message;
        error.hidden = false;
      }
      return;
    } finally {
      view.saving = false;
      if (current(view)) ui.busy(dialog,false);
    }
    void load(null,t('انتقلت الباقة إلى الباقات المنتهية.','Package moved to Finished.'));
  }

  function detail(view, notice) {
    const pkg = view.data, stats = summary(pkg);
    layout(view, t('تفاصيل الباقة','Package details'), `
      ${notice ? `<p role="status" class="cp-success">${notice}</p>` : ''}
      <section class="cp-overview cp-current">
        <div class="cp-identity">
          <small>${value(pkg.number)} · ${value(pkg.customer)}</small>
          <h3>${value(pkg.name)}</h3>
          <small>${value(pkg.createdBy)} · ${date(pkg.createdAt)}</small>
        </div>
        ${badge(stats)}${progress(stats)}${balance(pkg)}
      </section>
      ${completion(view)}
      ${billing(pkg)}
      ${pkg.notes ? `<p class="cp-notes" data-mosh-record>${E(pkg.notes)}</p>` : ''}
      <h3>${t('محتوى الباقة','Deliverables')}</h3>
      <div class="cp-grid">${Object.keys(kinds).map(kind => service(pkg, kind)).join('')}</div>
      ${reductionControls(pkg)}
      <h3>${t('المهام المرتبطة','Linked tasks')} <small>(${stats.created})</small></h3>
      <div>${pkg.tasks.map(task => taskRow(task, view)).join('') || `<p class="cp-empty">${t('الباقة بانتظار مدير التسويق لإنشاء أول مهمة.','Waiting for the marketing manager to create the first task.')}</p>`}</div>
      ${pkg.archivePreview?.blockedReason ? `<p role="alert">${E(pkg.archivePreview.blockedReason)}</p>`
        : pkg.archivePreview ? button('archive',t('حذف الباقة ونقلها للأرشيف','Remove and archive package')) : ''}`);
  }

  async function load(id, notice = '', archived = false, inline = false) {
    if (!(id && !archived ? canOpenDetail() : available()) || (!inline && page?.saving)) return;
    const view = {type:id ? 'detail' : 'list', id, archived, inline, session:ui.snapshot()};
    if (inline) archivePage = view;
    else page = view;
    const title = inline ? t('باقات مؤرشفة','Archived packages') : t('باقات العملاء','Customer packages');
    layout(view, title, `<p class="cp-empty" role="status">${t('جارٍ التحميل…','Loading…')}</p>`);
    try {
      const path = id ? endpoint + '/' + encodeURIComponent(id) : endpoint;
      view.data = await ui.request(path + (archived ? '?archived=1' : ''), {cache:'no-store'}, view.session);
      if (!current(view)) return;
      if (!id) list(view, notice);
      else if (archived) archiveDetail(view);
      else detail(view, notice);
    } catch (error) {
      if (current(view)) layout(view, title, `<p role="alert">${E(error.message)}</p>${button('refresh',t('إعادة المحاولة','Retry'))}`);
    }
  }

  function compose(fromTask) {
    if (!allowed('create') || page?.saving) return;
    const customer = fromTask ? byId('standaloneTaskCustomer').value : '';
    const options = customersCatalog.filter(c => c.id && c.name && !c.deletedAt && c.active !== false).map(c => {
      const title = window.MoshCustomerNames36?.display(c) || c.name;
      return `<option data-mosh-record value="${E(c.id)}" ${c.name === customer ? 'selected' : ''}>${E(title)}</option>`;
    });
    const view = page = {type:'compose', fromTask, session:ui.snapshot()};
    layout(view, t('باقة سوشال ميديا','Social media package'), `
      <form id="customerPackageForm">
        <div class="cp-pair">
          <div class="cp-field"><label for="cpCustomer">${t('العميل','Customer')}</label>
            <select id="cpCustomer" name="customerId" required>
              <option value="">${t('اختر عميلاً','Choose a customer')}</option>${options.join('')}
            </select>
          </div>
          <label class="cp-field">${t('اسم الباقة','Package name')}
            <input name="name" required maxlength="200" pattern=".*\\S.*" placeholder="${t('مثلاً، إدارة صفحات شهر كانون الأول','e.g. December social media')}">
          </label>
        </div>
        <fieldset><legend>${t('المحتوى المتفق عليه','Agreed deliverables')}</legend>
          <div class="cp-grid">
            ${Object.entries(kinds).map(([kind, title]) => `<label class="cp-field">
              <span>${icon(kind)}${t(...title)}</span>
              <input aria-label="${t(...title)}" name="${kind}" type="number" inputmode="numeric" min="0" max="999" step="1" placeholder="0">
            </label>`).join('')}
          </div>
        </fieldset>
        <div class="cp-field"><label for="cpBudget">${t('صافي ميزانية التمويل','Net ad budget')}</label>
          <div class="cp-amount">
            <input id="cpBudget" name="budget" dir="ltr" type="number" inputmode="decimal" step="0.01" min="0" max="999999999999.99" required placeholder="0.00">
            <select name="currency" dir="ltr" data-mosh-select-search="off" aria-label="${t('العملة','Currency')}">
              ${['USD','SYP','EUR','AED','SAR','LBP','JOD','TRY','EGP'].map(code => `<option>${code}</option>`).join('')}
            </select>
          </div>
        </div>
        ${allowed('price') ? pricingFields() : ''}
        <label class="cp-field">${t('ملاحظات لمدير التسويق (اختياري)','Notes for the marketing manager (optional)')}
          <textarea name="notes" rows="3" maxlength="3000"></textarea>
        </label>
        <div role="alert" hidden></div>
        <div class="cp-footer">
          <button type="submit" class="cp-btn cp-gold r35-ui-navigation">${t('إنشاء وإرسال لمدير التسويق','Create and send to the marketing manager')}</button>
          ${fromTask ? button('service', t('رجوع للمهمة','Back to task')) : button('back', t('رجوع','Back'))}
        </div>
      </form>`);
    const form = byId('customerPackageForm');
    if (fromTask) {
      // The native dialog makes the original selector inert. Mirror it without
      // moving or resetting the task's fields, current tab or attachments.
      const switcher = mode.cloneNode(true);
      switcher.removeAttribute('id');
      const service = switcher.querySelector('[data-cp=service]');
      service.setAttribute('aria-pressed', 'false');
      service.title = t('رجوع للمهمة','Back to task');
      const selected = switcher.querySelector('[data-cp=compose]');
      selected.removeAttribute('aria-haspopup');
      selected.setAttribute('aria-pressed', 'true');
      form.prepend(switcher);
    }
    form.oninput = () => {
      view.dirty = true;
      prices(form);
      if (!view.pending && !view.saving) form.querySelector('[role=alert]').hidden = true;
    };
    form.onsubmit = event => {
      event.preventDefault();
      if (current(view) && allowed('create') && !view.saving) void save(view, form);
    };
  }

  async function save(view, form) {
    const data = new FormData(form);
    const targets = Object.fromEntries(Object.keys(kinds).map(key => [key, Number(data.get(key))]));
    const error = form.querySelector('[role=alert]');
    if (!Object.values(targets).some(n => n > 0)) {
      error.textContent = t('حدّد عدد الريلز أو المنشورات أو الستوري المطلوبة.','Specify at least one deliverable.');
      error.hidden = false;
      form.elements.reel.focus();
      return;
    }
    const price = allowed('price') ? prices(form, null, true) : {};
    if (!price) return;
    if (view.fromTask && (touched || standalonePendingAttachments.length || byId('standaloneTaskTitle').value) &&
        !window.confirm(t('عند حفظ الباقة ستُغلق مسودة المهمة. متابعة؟','Saving the package will close the task draft. Continue?'))) return;
    const body = {
      customerId:data.get('customerId'), name:data.get('name').trim(), targets, ...price,
      budget:Number(data.get('budget')).toFixed(2), currency:data.get('currency'), notes:data.get('notes').trim()
    };
    view.saving = true;
    error.hidden = true;
    ui.busy(dialog, true);
    let result;
    try {
      result = await ui.commit(view, endpoint, body, 'POST', view.session);
    } catch (e) {
      if (current(view)) {
        error.textContent = e.message;
        error.hidden = false;
      }
    } finally {
      view.saving = false;
      if (current(view)) ui.busy(dialog, false);
    }
    if (!result || !current(view)) return;
    if (view.fromTask) cancelStandaloneTask();
    const success = ['تم إنشاء الباقة وصارت متاحة لمدير التسويق.','Package created and available to the marketing manager.'];
    if (!available() || !result.counts) {
      close();
      window.MoshUI19.toast(...success);
      return;
    }
    const next = page = {type:'detail', session:view.session, id:result.id, data:result};
    filter = {};
    detail(next,t(...success));
  }

  function exitForm(toList = false) {
    if (!current(page) || page.saving) return;
    const fromTask = page.fromTask;
    if (page.dirty && !window.confirm(page.type === 'revision'
      ? t('تجاهل سبب التعديل والرجوع؟','Discard the revision reason and go back?') : fromTask
      ? t('ترجع للمهمة وتتجاهل بيانات الباقة غير المحفوظة؟','Return to the task and discard unsaved package details?')
      : t('تجاهل بيانات الباقة غير المحفوظة؟','Discard unsaved package details?'))) return;
    if (toList) return void load(['price','revision','reduction'].includes(page.type) ? page.id : null, '', page.archived);
    close();
    if (fromTask) mode.querySelector('[data-cp=service]').focus();
  }

  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    exitForm(['revision','reduction'].includes(page?.type));
  });
  archivePanel.addEventListener('click', event => {
    const action = event.target.closest('[data-cp]');
    if (!action || !current(archivePage)) return;
    const {cp, id} = action.dataset;
    if (cp === 'back') return void load(null, '', true, true);
    if (cp === 'refresh') return void openArchive(archivePanel.parentElement);
    if (cp === 'detail') return void load(id, '', true, true);
    if (cp === 'records') return void showRecords(archivePage);
  });
  dialog.addEventListener('click', event => {
    const action = event.target.closest('[data-cp]');
    if (!action || !current(page) || page.saving) return;
    const {cp, id, kind} = action.dataset;
    if (cp === 'close' || (cp === 'service' && page.fromTask)) return exitForm();
    if (cp === 'back') return exitForm(true);
    if (['revision','reduction'].includes(page.type)) return;
    if (cp === 'refresh') return void (page.records
      ? window.MoshGovernance34.refreshCancelled(dialog) : load(page.id, '', page.archived));
    if (['current','finished','archives'].includes(cp)) {
      if ((page.archived ? 'archives' : filter.scope || 'current') === cp) return;
      filter = {scope:cp};
      return void load(null, '', cp === 'archives');
    }
    if (cp === 'finish') return void finish(page);
    if (cp === 'reduction') return reductionForm(page);
    if (cp === 'approve-reduction' || cp === 'reject-reduction') {
      return void submitReduction(page,{decision:cp === 'approve-reduction' ? 'approve' : 'reject'});
    }
    if (cp === 'archive') return confirmArchive(page);
    if (cp === 'revision' && page.type === 'detail') return revision(page, page.data?.tasks?.find(task => String(task.id) === id));
    if (cp === 'price') return editPrice(page);
    if (cp === 'invoice') return void saveBilling(page);
    if (cp === 'keep') return detail(page);
    if (cp === 'confirm-archive') return void archive(page);
    if (cp === 'records') return void showRecords(page);
    if (cp === 'compose' && page.type === 'list') compose(false);
    if (cp === 'detail') return void load(id, '', page.archived);
    if (cp === 'start' && allowed('link') && Object.hasOwn(kinds, kind) && count(page.data,kind).remaining > 0) {
      if (window.MoshCustomerPackageTasks?.start(page.data, kind)) {
        close();
        byId('standaloneTaskTitle').focus();
      } else {
        window.MoshApi.showError(new Error(t('أغلق مسودة المهمة الحالية وحاول مجدداً.','Close the current task draft and try again.')));
      }
    }
    if (cp === 'task' && page.data.tasks.some(task => task.canOpen && String(task.id) === id)) {
      close();
      openAppWith('tasks', () => openTaskDetailsFromAll(id));
    }
  });

  function refreshMode() {
    touched = false;
    mode.hidden = !allowed('create') || byId('standaloneTaskCustomer').disabled || !byId('customerPackageContext').hidden;
  }

  function updateAccess() {
    nav.hidden = !available();
    if (!allowed('create')) mode.hidden = true;
    const stale = view => view && (!current(view) || view.canCreate !== allowed('create') || view.canLink !== allowed('link')
      || view.pricing !== allowed('pricing') || view.canPrice !== allowed('price') || view.canBill !== allowed('bill'));
    if (stale(page)) close();
    if (stale(archivePage)) {
      const host = archivePanel.parentElement;
      clearArchive();
      if (host?.closest('#archiveApp.active') && available()) void openArchive(host);
    }
  }

  function translate() {
    const lang = window.MoshLanguage;
    if (!lang) return;
    lang.setText(nav.querySelector('.nav-label'), 'باقات العملاء','Customer packages');
    lang.setAttribute(nav,'title','باقات العملاء','Customer packages');
    lang.setAttribute(mode,'aria-label','نوع الطلب','Order type');
    lang.setText(mode.querySelector('[data-cp=service]'),'خدمة مخصصة','Custom service');
    lang.setText(mode.querySelector('[data-cp=compose]'),'باقة سوشال ميديا','Social media package');
  }

  nav.addEventListener('click', event => { event.preventDefault(); void load(); });
  const taskModal = byId('standaloneTaskModal');
  taskModal.addEventListener('input', event => {
    if (event.target.id !== 'standaloneTaskCustomer') touched = true;
  });
  mode.querySelector('[data-cp=service]').onclick = () => {
    selectTaskCreatePanel('details');
    byId('standaloneTaskTitle').focus();
  };
  mode.querySelector('[data-cp=compose]').onclick = () => {
    if (mode.hidden || !allowed('create') || byId('standaloneTaskCustomer').disabled || standaloneSaveBusy) return;
    if (standaloneMediaRecorder?.state === 'recording') {
      window.MoshApi.showError(new Error(t('أوقف التسجيل أولاً.','Stop recording first.')));
      return;
    }
    compose(true);
  };
  for (const event of ['mosh:logout-complete','mosh:session-expired']) {
    document.addEventListener(event, () => { close(); clearArchive(); nav.hidden = mode.hidden = true; });
  }
  for (const event of ['mosh:permissions-applied','mosh:refreshed','mosh:r19-ready']) {
    document.addEventListener(event, updateAccess);
  }
  window.MoshCustomerPackages = {
    available, refreshMode, open:() => load(), show:id => load(id),
    openBilling:() => {
      if (!allowed('bill') || !allowed('pricing') || page?.saving) return;
      filter = {scope:'billing', status:'ready'};
      return load();
    },
    openArchive, clearArchive,
    taskSaved:id => load(id, t('تم ربط المهمة بالباقة.','Task linked to package.'))
  };
  translate();
  updateAccess();
})();
