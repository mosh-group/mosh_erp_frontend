// Temporary task authority. HR substitutes and account permissions remain separate.
(() => {
  'use strict';
  if (new URLSearchParams(location.search).get('moshMini') === '1') return;
  const {E, $, owner, request, commit, snapshot, guard, busy} = window.Mosh34;
  const api = window.MoshApi, ui = window.MoshUI19;
  const endpoint = '/work-delegations';
  const dialogId = 'moshWorkDelegations';
  const summary = () => api.departmentManagerCoverage?.workDelegation;
  const t = (ar, en) => document.documentElement.lang === 'en' ? en : ar;
  const dept = name => E(window.MoshLanguage?.english(name) || name);
  const departments = () => summary()?.departments || [];
  const shortcut=$('#wdgShortcut');
  const accessible = data => data?.departments?.filter(row=>row.isManager || data.admin) || [];
  const departmentFor = key => departments().find(row =>
    (row.isManager || summary().admin) && window.MoshAuth37?.departmentApp(row.department) === key
  )?.department;
  const reasons = {
    meeting:['اجتماع','Meeting'], work:['مهمة خارج الشركة','Off-site work'],
    busy:['ضغط عمل','Workload'], personal:['ظرف شخصي','Personal matter'], other:['سبب آخر','Other']
  };
  const statuses = {
    active:['تفويض سارٍ','Active'], expired:['انتهت المدة','Expired'], revoked:['استعادة الإدارة','Revoked'],
    disabled:['إيقاف التفويض','Disabled'], invalid:['تغيّرت أهلية التفويض','Eligibility changed']
  };
  const now = () => api.serverNow?.() ?? Date.now();
  function date(value) {
    if (!value || !Number.isFinite(Date.parse(value))) return '—';
    return E(new Intl.DateTimeFormat(t('ar-SY-u-nu-latn','en-GB'), {
      dateStyle:'medium',timeStyle:'short',timeZone:window.MOSH_COMPANY_TIME_ZONE || 'Asia/Damascus'
    }).format(new Date(value)));
  }
  const action = (name, label, attrs='') => `<button type="button" data-wdg="${name}" ${attrs}>${label}</button>`;
  const timer = row => `<span class="wdg-remaining"><span role="status">${t('الوقت المتبقي','Time left')}</span> <bdi dir="ltr" role="timer" data-wdg-end="${E(row.endsAt)}"></bdi></span>`;
  const person = name => `<bdi>${E(name)}</bdi>`;
  let session = null, refreshing = null, interval, retryAfter = 0;

  function facts(row) {
    return `<div class="wdg-who"><strong>${person(row.delegateName)}</strong>
      <span>${t('بتفويض من','Delegated by')} ${person(row.managerName)}</span></div>
      <div class="wdg-times"><span>${t('من','From')} ${date(row.startsAt)}</span>
        <span>${t('إلى','To')} ${date(row.endedAt || row.endsAt)}</span>
        <span>${t('المدة المحددة','Original duration')} · ${duration(row.hours)}</span></div>
      <div class="wdg-reason">${E(reasons[row.reason] ? t(...reasons[row.reason]) : row.reason)}
        ${row.details ? ' · '+person(row.details) : ''}</div>`;
  }

  function history(data) {
    if (!data.history?.length) return `<p class="wdg-empty">${t('لا توجد تفويضات سابقة لهذا القسم.','No delegation history for this department.')}</p>`;
    return data.history.map(row => {
      const events = row.actions || [];
      return `<article class="wdg-record">
        <div class="wdg-row"><b>${E(statuses[row.status] ? t(...statuses[row.status]) : row.status)}</b>
          ${row.endedBy ? '<span>'+t('أنهى التفويض','Ended by')+' '+person(row.endedBy)+'</span>' : ''}</div>
        ${facts(row)}
        <details><summary>${t('إجراءات المدير المؤقت','Delegate actions')} (${events.length})</summary>
          ${events.length ? '<ol>'+events.map(event => `<li>
            <div class="wdg-row"><strong>${E(window.MoshLanguage?.english(event.action) || event.action)}</strong>
            ${event.selfApproval ? '<mark>'+t('اعتمد مهمته بنفسه','Approved their own task')+'</mark>' : ''}</div>
            <div><bdi dir="ltr">${E(event.taskNo || event.taskId)}</bdi> · ${person(event.title)}</div>
            ${event.toDepartment && event.toDepartment!==row.department
              ? '<small>'+t('إلى قسم','To department')+' '+dept(event.toDepartment)+'</small> · '
              : event.assigneeName && !event.selfApproval ? '<small>'+t('المسؤول','Assignee')+' '+person(event.assigneeName)+'</small> · ' : ''}
            <small>${person(event.actorName)} · ${date(event.at)}</small>
          </li>`).join('')+'</ol>' : '<p>'+t('لم تُسجّل إجراءات خلال هذا التفويض.','No actions recorded for this delegation.')+'</p>'}
        </details>
      </article>`;
    }).join('') + (data.pages > 1 ? `<footer class="wdg-row">
      ${action('previous',t('السابق','Previous'),data.page <= 1 ? 'disabled' : '')}
      <bdi>${Number(data.page)} / ${Number(data.pages)}</bdi>
      ${action('next',t('التالي','Next'),data.page >= data.pages ? 'disabled' : '')}</footer>` : '');
  }

  function duration(hours) {
    return t(hours===2?'ساعتان':Number(hours)+' ساعات',Number(hours)+' hours');
  }
  function assignForm(employees) {
    if (!employees?.length) return `<p class="wdg-empty">${t('لا يوجد موظف متاح للتفويض في هذا القسم حالياً.','No employee in this department is currently available.')}</p>`;
    return `<form class="wdg-form">
      <label>${t('المدير المؤقت','Temporary manager')}
        <select required name="delegateId">
          <option value="">${t('اختر موظفاً من القسم','Choose a department employee')}</option>
          ${employees.map(p => `<option value="${E(p.id)}">${E(p.name)}</option>`).join('')}
        </select>
      </label>
      <fieldset><legend>${t('مدة التفويض','Duration')}</legend>
        <div class="wdg-hours">${[2,4,8].map(hours => `<label><input type="radio" name="hours" value="${hours}" required>
          <span>${duration(hours)}</span></label>`).join('')}</div>
      </fieldset>
      <label>${t('سبب التفويض','Reason')}
        <select name="reason" required data-mosh-select-search="off">
          <option value="">${t('اختر السبب','Select a reason')}</option>
          ${Object.entries(reasons).map(([key,text]) => `<option value="${key}">${t(...text)}</option>`).join('')}
        </select>
      </label>
      <label hidden>${t('اكتب سبب التفويض','Specify the reason')}
        <textarea name="details" maxlength="500" rows="3" disabled></textarea>
      </label>
      <p class="wdg-note">${t('تنتقل إدارة المهام والاعتمادات إلى الموظف المختار حتى انتهاء المدة أو استعادة الإدارة. تبقى الإجازات والصلاحيات الإدارية والمالية مع المدير الأساسي.','Task management and approvals move to this employee until expiry or revocation. Leave, administrative and financial permissions stay with the manager.')}</p>
      <footer class="wdg-row"><button type="submit" class="primary">${t('تأكيد التفويض','Confirm delegation')}</button></footer>
    </form>`;
  }

  function current(data,row) {
    let html = '';
    if (data.admin) html += `<div class="wdg-row wdg-settings">
      <span>${t('السماح لمدير القسم بتفويض إدارة العمل','Allow the department manager to delegate work')}</span>
      ${action('configure',row.enabled ? t('مسموح','Enabled') : t('متوقف','Disabled'),
        `role="switch" aria-label="${t('السماح بالتفويض','Allow delegation')}" aria-checked="${!!row.enabled}"`)}</div>`;
    if (row.active) return html + `<article class="wdg-record">
      <div class="wdg-row"><b>${t('المدير المؤقت','Temporary manager')}</b>${timer(row.active)}</div>
      ${facts(row.active)}
      <footer>${action('revoke',row.isManager ? t('استعادة إدارة القسم','Resume management') : t('إنهاء التفويض','End delegation'))}</footer>
    </article>`;
    if (!row.enabled) return html+`<p class="wdg-empty">${t('التفويض غير مفعّل لهذا القسم.','Delegation is disabled for this department.')}</p>`;
    return html + (row.isManager ? assignForm(data.employees) : `<p class="wdg-empty">${t('لا يوجد تفويض ساري حالياً.','No active delegation.')}</p>`);
  }

  function render(s) {
    const {dialog,data,department,tab} = s;
    const row = data.departments.find(item => item.department === department);
    if (!row || !(row.isManager || data.admin)) {
      ui.close(dialogId,true);
      return;
    }
    const options = accessible(data);
    const body = $('.r19-dialog-body',dialog);
    body.innerHTML = `<div class="wdg-body">
      <div class="wdg-head">
        ${options.length>1 ? `<select data-wdg-department aria-label="${t('القسم','Department')}" data-mosh-select-search="off">
          ${options.map(item => `<option value="${E(item.department)}" ${item.department === department ? 'selected' : ''}>
            ${dept(item.department)} · ${item.enabled ? t('مسموح','Enabled') : t('متوقف','Disabled')}
          </option>`).join('')}</select>` : `<strong>${dept(row.department)}</strong>`}
        <span>${t('المدير الأساسي','Manager')} · ${person(row.managerName || t('غير محدد','Not assigned'))}</span>
      </div>
      <nav class="wdg-tabs">
        ${action('current',t('التفويض الحالي','Current delegation'),`aria-pressed="${tab==='current'}"`)}
        ${action('history',t('سجل التفويضات','Delegation history'),`aria-pressed="${tab==='history'}"`)}
      </nav>
      <div role="alert" class="wdg-error"></div>
      ${tab==='current' ? current(data,row) : history(data)}
    </div>`;
    dialog.scrollTop = body.scrollTop = 0;
    dialog._r19TrackDirty = !!$('form',dialog);
    ui.markClean(dialog);
    syncTimers();
  }

  const isCurrent = s => session===s && s.dialog.open && s.view.owner===owner();
  async function load(s,department,page=1,change=null) {
    if (!isCurrent(s) || s.loading) return;
    const {dialog,view} = s;
    s.loading = true;
    busy(dialog,true);
    try {
      const data = change ? await commit(s,endpoint,{department,...change},'POST',view)
        : await request(endpoint+'?'+new URLSearchParams({department,page}),{cache:'no-store'},view);
      guard(view);
      if (!isCurrent(s)) return;
      if (!Array.isArray(data?.departments)) throw new Error(t('تعذّر تحميل التفويضات.','Could not load delegations.'));
      s.data=data;
      s.department=department;
      s.pending=null;
      busy(dialog,false);
      render(s);
      checkStamp(data.stamp);
      if (change) ui.toast('تم حفظ التفويض.','Delegation updated.');
    } catch (error) {
      if (!isCurrent(s)) return;
      const alert = $('.wdg-error',dialog);
      alert.textContent=error.message;
      alert.insertAdjacentHTML('beforeend',action('reload',t('تحديث البيانات','Reload')));
      const select=$('[data-wdg-department]',dialog);
      if (select) select.value=s.department;
    } finally {
      if (isCurrent(s)) busy(dialog,false);
      s.loading=false;
    }
  }

  function open(department) {
    const rows = accessible(summary());
    const row = department ? rows.find(d=>d.department===department) : rows[0];
    if (!row) return;
    const dialog = ui.dialog(dialogId,window.MoshLanguage?.uiCaption('تفويض إدارة العمل','Work delegation') || 'تفويض إدارة العمل',
      '<div class="wdg-error" role="alert">'+t('جارٍ تحميل التفويضات…','Loading delegations…')+'</div>');
    dialog.dir=t('rtl','ltr');
    const s = session={dialog,department:row.department,tab:'current',view:snapshot()};
    dialog.onclose=()=>{
      if (dialog.open) return;
      if (session===s) session=null;
      dialog.onclose=dialog.onclick=dialog.onchange=dialog.onsubmit=null;
      dialog.replaceChildren();
    };
    dialog.onchange=event=>{
      if (!isCurrent(s) || s.loading) return;
      const field=event.target;
      if (field.hasAttribute('data-wdg-department')) {
        const name = field.value;
        field.value=s.department;
        ui.guard(dialog,()=>load(s,name));
      }
      if (field.name==='reason') {
        const details=field.form.elements.details;
        const show=field.value==='other';
        details.parentElement.hidden=details.disabled=!show;
        details.required=show;
        if (show) details.focus();
      }
    };
    dialog.onsubmit=event=>{
      event.preventDefault();
      if (!isCurrent(s) || s.loading) return;
      const values = Object.fromEntries(new FormData(event.target));
      values.hours=Number(values.hours);
      values.details=values.details?.trim() || '';
      if (values.reason==='other' && !values.details) {
        $('.wdg-error',dialog).textContent=t('اكتب سبب التفويض.','Specify a reason.');
        event.target.elements.details.focus();
        return;
      }
      void load(s,s.department,1,{action:'start',...values});
    };
    dialog.onclick=event=>{
      const cmd=event.target.closest('button[data-wdg]')?.dataset.wdg;
      if (!cmd || !isCurrent(s) || s.loading) return;
      const {department,data}=s;
      if (cmd==='reload') return void load(s,department);
      const item=data.departments.find(d=>d.department===department);
      if (cmd==='current' || cmd==='history') {
        if (cmd===s.tab) return;
        ui.guard(dialog,()=>{s.tab=cmd;render(s);});
      } else if (cmd==='previous' || cmd==='next') {
        void load(s,department,Number(data.page)+(cmd==='next'?1:-1));
      } else if (cmd==='configure') {
        if (item.enabled && item.active && !confirm(t('إيقاف التفويض يعيد إدارة العمل إلى المدير الأساسي فوراً. هل تريد المتابعة؟','Disabling delegation immediately restores the manager’s authority. Continue?'))) return;
        void load(s,department,1,{action:'configure',enabled:!item.enabled});
      } else if (cmd==='revoke' && item.active) {
        if (confirm(t('هل تريد إنهاء التفويض الآن وإعادة إدارة العمل إلى المدير الأساسي؟','End delegation now and restore the manager’s authority?'))) {
          void load(s,department,1,{action:'revoke',id:item.active.id});
        }
      }
    };
    void load(s,s.department);
  }

  // This strip is independent of department access. Managers can always end a delegation here.
  function syncHome() {
    const header=$('#employeeSpaceV11 .es11-header');
    let box=$('#wdgHome');
    const id=String(api.user?.employeeId||'');
    const mine=departments().filter(row=>id && row.active && (row.isManager || String(row.active.delegateId)===id));
    if (!header || !mine.length) { box?.remove(); return; }
    if (!box) {
      box=document.createElement('section');
      box.id='wdgHome';
      header.after(box);
      box.onclick=event=>{
        const department=event.target.closest('[data-wdg-open]')?.dataset.wdgOpen;
        if (department) open(department);
      };
    }
    box.innerHTML=mine.map(row=>`<div class="wdg-row">
      <strong>${dept(row.department)}</strong>
      <span>${row.isManager ? t('إدارة العمل مفوّضة إلى','Work delegated to')+' '+person(row.active.delegateName)
        : t('أنت المدير المؤقت بتفويض من','You are acting manager for')+' '+person(row.active.managerName)}</span>
      ${timer(row.active)}
      ${row.isManager ? `<button type="button" data-wdg-open="${E(row.department)}">${t('إدارة التفويض','Manage delegation')}</button>` : ''}
    </div>`).join('');
  }

  // Use the existing notifications heartbeat. No polling of employee lists or history.
  function refreshAuthority() {
    if (!owner() || refreshing || !api.refreshWorkManagers) return;
    const who=owner();
    refreshing=api.refreshWorkManagers().then(()=>{
      if (who===owner()) sync();
    }).catch(()=>{
      if (who===owner()) ui.toast('تعذّر تحديث صلاحيات العمل. حدّث الصفحة.','Could not refresh work permissions. Refresh the page.');
    }).finally(()=>{refreshing=null;});
  }
  function checkStamp(stamp) {
    if (typeof stamp==='string' && summary()?.stamp!==stamp) refreshAuthority();
  }
  function syncTimers() {
    const time=now();
    // Task authority can change before the employee dashboard is mounted.
    if (time>=retryAfter && departments().some(row=>row.active && Date.parse(row.active.endsAt)<=time)) {
      retryAfter=time+15000;
      refreshAuthority();
    }
    for (const element of document.querySelectorAll('#wdgHome [data-wdg-end],#moshWorkDelegations[open] [data-wdg-end]')) {
      const seconds=Math.max(0,Math.ceil((Date.parse(element.dataset.wdgEnd)-time)/1000));
      element.textContent=[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(x=>String(x).padStart(2,'0')).join(':');
      element.parentElement.classList.toggle('wdg-soon',seconds<=900);
      const label = !seconds ? t('انتهت المدة','Expired') : seconds<=900
        ? t('ينتهي التفويض قريباً','Delegation ends soon') : t('الوقت المتبقي','Time left');
      if (element.previousElementSibling.textContent!==label) element.previousElementSibling.textContent=label;
    }
  }
  function sync() {
    clearInterval(interval);
    const allowed = accessible(summary());
    if (shortcut) shortcut.hidden = !owner() || !allowed.length;
    if (session && (!isCurrent(session) || !allowed.some(d=>d.department===session.department))) {
      ui.close(dialogId,true); session=null;
    }
    syncHome();
    if (owner() && departments().some(row=>row.active)) {
      syncTimers();
      interval=setInterval(syncTimers,1000);
    }
    if (session && !session.loading && session.data?.stamp!==summary()?.stamp && !ui.isDirty(session.dialog)) {
      void load(session,session.department,session.data?.page);
    }
    window.MoshReviewNav23?.sync();
  }
  function clear() {
    clearInterval(interval);
    retryAfter=0;
    if (shortcut) shortcut.hidden=true;
    $('#wdgHome')?.remove();
    if (session) ui.close(dialogId,true);
    session=null;
  }
  window.MoshWorkDelegations=Object.freeze({departmentFor,open,checkStamp});
  shortcut?.addEventListener('click',()=>open());
  document.addEventListener('click',event=>{
    if (event.target.closest?.('[data-work-delegations-admin]') && summary()?.admin) open();
  });
  for (const name of ['mosh:logout-complete','mosh:session-expired']) document.addEventListener(name,clear);
  for (const name of ['mosh:ui-ready','mosh:refreshed','mosh:login-complete']) document.addEventListener(name,sync);
  document.addEventListener('mosh:interface-language',()=>{
    syncHome();
    syncTimers();
    if (session && !session.loading && session.data && !ui.isDirty(session.dialog)) {
      session.dialog.dir=t('rtl','ltr');
      render(session);
    }
  });
  document.addEventListener('visibilitychange',()=>{ if (!document.hidden) syncTimers(); });
  window.addEventListener('pageshow',syncTimers);
  document.addEventListener('mosh:page-mounted',event=>{ if (event.detail.app==='dashboard') sync(); });
  sync();
})();
