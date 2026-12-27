// Only the primary administrator can manage starts. Server projections decide each employee's access.
(() => {
  'use strict';
  const U = window.Mosh34, api = window.MoshApi;
  const path = '/direct-work-settings', dialogId = 'directWorkSettingsDialog';
  const label = (ar,en) => window.MoshLanguage?.markup(ar,en) ?? U.E(ar);
  const caption = (ar,en) => window.MoshLanguage?.uiCaption(ar,en) ?? ar;
  const allowed = () => api.user?.isRoot === true && api.user.username === 'mosh_admin'
    && api.user.active === true && !api.user.mustChange;
  let view;

  function current(v) {
    return view === v && v.dialog.open && allowed()
      && v.session.owner === U.owner() && v.session.epoch === U.snapshot().epoch;
  }
  function people(v, department, index) {
    const staff = v.employees.filter(e => e.department === department);
    if (!staff.length) return '';
    const exceptions = staff.filter(e => e.policy !== 'default').length;
    const summary = label('الموظفون','Employees')+' ('+staff.length+')'+
      (exceptions ? ' · '+label('استثناءات','Overrides')+' '+exceptions : '');
    const options = [['default',caption('حسب القسم','Department default')],
      ['allow',caption('سماح','Allow')],['deny',caption('منع','Deny')]];
    const controls = staff.map(employee =>
      '<label class="dws-person"><span><bdi>'+U.E(employee.name || employee.id)+'</bdi>'+
      (employee.employeeNo ? '<small><bdi>'+U.E(employee.employeeNo)+'</bdi></small>' : '')+
      '</span><select data-mosh-select-search="off" data-dws-policy="'+employee.index+
      '" data-policy="'+employee.policy+'">'+U.opts(options,employee.policy)+'</select></label>'
    ).join('');
    return '<details class="dws-people" data-dws-people="'+index+'"'+(v.expanded.has(department)?' open':'')+'>'+
      '<summary aria-describedby="dws-dept-'+index+'">'+summary+'</summary>'+controls+'</details>';
  }
  function render(v, data, change) {
    const employees = data?.employees ?? [];
    if (!Array.isArray(data?.departments) || typeof data.directWorkEnabled !== 'boolean'
      || data.departments.some(d => !d?.department || typeof d.enabled !== 'boolean')
      || !Array.isArray(employees) || employees.some(e => !e?.id || !e.department || !['default','allow','deny'].includes(e.policy))
      || (change && (change.employeeId
        ? !employees.some(e => e.id === change.employeeId && e.department === change.department && e.policy === change.policy)
        : !data.departments.some(d => d.department === change.department && d.enabled === change.enabled)))) {
      throw new Error('تعذّر تأكيد حالة المهام الجانبية. حدّث القائمة.');
    }
    api.setDirectWorkEnabled(data.directWorkEnabled);
    v.rows = data.departments;
    v.employees = employees.slice().sort((a,b) => String(a.name).localeCompare(String(b.name),'ar'))
      .map((e,index) => ({...e,index}));
    const rows = v.rows.map(({department,enabled},index) => {
      const name = U.E(window.MoshLanguage?.english(department) || department);
      return '<div class="dws-row"><bdi id="dws-dept-'+index+'">'+name+'</bdi>'+
        '<button type="button" class="r34-btn" role="switch" aria-labelledby="dws-dept-'+index+
        '" aria-checked="'+enabled+'" data-dws-index="'+index+'">'+
        (enabled ? label('مفعّل','Enabled') : label('متوقف','Disabled'))+'</button></div>'+
        people(v,department,index);
    }).join('');
    v.host.innerHTML = '<p class="dws-note">'+
      label('حدّد الإعداد الافتراضي لكل قسم. تنطبق التغييرات على بدء المهام الجانبية الجديدة فقط.',
        'Choose the default for each department. Changes only affect new side tasks.')+
      (employees.length ? ' '+label('افتح «الموظفون» للسماح أو المنع بشكل فردي. يتقدّم اختيارك للموظف على إعداد قسمه الحالي.',
        'Open Employees to allow or deny individual access. Individual choices override the current department setting.') : '')+
      '</p><div class="dws-list">'+(rows || label('لا توجد أقسام متاحة.','No departments available.'))+'</div>';
    if (change) {
      if (change.employeeId) {
        const index = v.employees.findIndex(e => e.id === change.employeeId);
        v.host.querySelector('[data-dws-policy="'+index+'"]')?.focus({preventScroll:true});
        window.MoshUI19.toast('تم حفظ صلاحية الموظف.','Employee permission saved.');
      } else {
        const index = v.rows.findIndex(row => row.department === change.department);
        v.host.querySelector('[data-dws-index="'+index+'"]')?.focus({preventScroll:true});
        window.MoshUI19.toast('تم حفظ إعداد القسم.','Department setting saved.');
      }
    }
  }

  async function load(v,change) {
    if (!current(v) || v.loading) return;
    if (v.rows.length) v.expanded = new Set(Array.from(v.host.querySelectorAll('[data-dws-people][open]'),
      group => v.rows[group.dataset.dwsPeople].department));
    v.loading = true;
    U.busy(v.host,true);
    try {
      const data = change ? await U.commit(v,path,change,'POST',v.session)
        : await U.request(path,{cache:'no-store'},v.session);
      if (current(v)) {
        v.pending = null;
        render(v,data,change);
      }
    } catch (error) {
      if (!current(v)) return;
      v.rows = [];
      v.employees = [];
      v.host.innerHTML = U.B(caption('تحديث القائمة','Reload list'),'reload');
      U.error(v.dialog,error);
    } finally {
      v.loading = false;
      if (current(v)) U.busy(v.host,false);
    }
  }

  function open() {
    if (!allowed() || document.getElementById(dialogId)?.open) return;
    const dialog = U.dialog(dialogId,caption('صلاحيات المهام الجانبية','Side task permissions'),
      label('جارٍ تحميل الأقسام…','Loading departments…'));
    const v = view = {dialog, host:dialog.querySelector('.r34'), session:U.snapshot(), rows:[], employees:[], expanded:new Set()};
    dialog.onclose = () => {
      if (dialog.open) return;
      if (view === v) view = null;
      dialog.onclick = dialog.onchange = dialog.onclose = null;
      dialog.replaceChildren();
    };
    dialog.onchange = event => {
      if (!current(v) || v.loading) return;
      const control = event.target.closest('[data-dws-policy]');
      if (!control) return;
      const employee = v.employees[control.dataset.dwsPolicy];
      if (!employee || employee.policy === control.value) return;
      const row = v.rows.find(d => d.department === employee.department);
      if (row) load(v,{department:row.department,expectedEnabled:row.enabled,
        employeeId:employee.id,policy:control.value,expectedPolicy:employee.policy});
    };
    dialog.onclick = event => {
      const button = event.target.closest('button');
      if (!button || !current(v) || v.loading) return;
      if (button.dataset.r34 === 'reload') return load(v);
      const row = v.rows[button.dataset.dwsIndex];
      if (row) load(v,{department:row.department,enabled:!row.enabled,expectedEnabled:row.enabled});
    };
    load(v);
  }

  document.addEventListener('click', event => {
    if (event.target.closest?.('[data-direct-work-settings]')) open();
  });
  const shortcut = document.getElementById('directWorkShortcut');
  function syncShortcut() {
    if (shortcut) shortcut.hidden = !allowed();
  }
  shortcut?.addEventListener('click', () => {
    document.getElementById('topAccount')?.hidePopover?.();
    open();
  });
  for (const name of ['mosh:ui-ready','mosh:refreshed','mosh:login-complete','mosh:permissions-applied']) {
    document.addEventListener(name,syncShortcut);
  }
  for (const name of ['mosh:logout-complete','mosh:session-expired']) {
    document.addEventListener(name,()=>{
      if (shortcut) shortcut.hidden = true;
      if (view?.dialog.open) U.close(dialogId);
    });
  }
  syncShortcut();
  document.addEventListener('mosh:permissions-applied', () => {
    if (view && !current(view)) U.close(dialogId);
    if (!allowed()) document.querySelectorAll('[data-direct-work-settings]').forEach(button => button.remove());
  });
  window.MoshDirectWorkSettings = {allowed};
})();
