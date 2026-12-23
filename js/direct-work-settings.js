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
  function render(v, data, change) {
    if (!Array.isArray(data?.departments) || typeof data.directWorkEnabled !== 'boolean'
      || data.departments.some(d => !d?.department || typeof d.enabled !== 'boolean')
      || (change && !data.departments.some(d => d.department === change.department && d.enabled === change.enabled))) {
      throw new Error('تعذّر تأكيد حالة المهام الجانبية. حدّث القائمة.');
    }
    api.setDirectWorkEnabled(data.directWorkEnabled);
    v.rows = data.departments;
    const rows = v.rows.map(({department,enabled},index) => {
      const name = U.E(window.MoshLanguage?.english(department) || department);
      return '<div class="dws-row"><bdi id="dws-dept-'+index+'">'+name+'</bdi>'+
        '<button type="button" class="r34-btn" role="switch" aria-labelledby="dws-dept-'+index+
        '" aria-checked="'+enabled+'" data-dws-index="'+index+'">'+
        (enabled ? label('مفعّل','Enabled') : label('متوقف','Disabled'))+'</button></div>';
    }).join('');
    v.host.innerHTML = '<p class="dws-note">'+
      label('فعّل المهام الجانبية للأقسام التي تحتاجها. الإيقاف يمنع بدء مهمة جانبية جديدة فقط. يبقى بإمكان الموظفين إكمال العمل الجاري والمدراء مراجعة المهام السابقة.',
        'Enable side tasks for the departments that need it. Disabling it only blocks new starts. Work in progress and previous reviews remain available.')+
      '</p><div class="dws-list">'+(rows || label('لا توجد أقسام متاحة.','No departments available.'))+'</div>';
    if (change) {
      const index = v.rows.findIndex(row => row.department === change.department);
      v.host.querySelector('[data-dws-index="'+index+'"]')?.focus({preventScroll:true});
      window.MoshUI19.toast('تم حفظ إعداد القسم.','Department setting saved.');
    }
  }

  async function load(v,change) {
    if (!current(v) || v.loading) return;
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
      v.host.innerHTML = U.B(caption('تحديث القائمة','Reload list'),'reload');
      U.error(v.dialog,error);
    } finally {
      v.loading = false;
      if (current(v)) U.busy(v.host,false);
    }
  }

  function open() {
    if (!allowed() || document.getElementById(dialogId)?.open) return;
    const dialog = U.dialog(dialogId,caption('المهام الجانبية حسب القسم','Side tasks by department'),
      label('جارٍ تحميل الأقسام…','Loading departments…'));
    const v = view = {dialog, host:dialog.querySelector('.r34'), session:U.snapshot(), rows:[]};
    dialog.onclose = () => {
      if (dialog.open) return;
      if (view === v) view = null;
      dialog.onclick = dialog.onclose = null;
      dialog.replaceChildren();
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
  document.addEventListener('mosh:permissions-applied', () => {
    if (view && !current(view)) U.close(dialogId);
    if (!allowed()) document.querySelectorAll('[data-direct-work-settings]').forEach(button => button.remove());
  });
  window.MoshDirectWorkSettings = {allowed};
})();
