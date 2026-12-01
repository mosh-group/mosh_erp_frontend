(function () {
  'use strict';

  const title = 'مؤثرين ومستقلين (فريلانسر)';
  const endpoint = '/r19/hr/external-contacts';
  const mainDialog = 'hrCollaboratorsDialog';
  const photoDialog = 'hrCollaboratorPhotoDialog';
  const navButton = 'hrCollaboratorsButton';
  const types = {influencer: 'مؤثر', freelancer: 'مستقل (فريلانسر)'};
  const imageTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  const maxPhotoBytes = 10 * 1024 * 1024;
  const fields = ['type', 'fullName', 'mobile1', 'mobile2', 'address', 'portfolioUrl', 'projectRate', 'dailyRate'];
  const $ = id => document.getElementById(id);
  const api = () => window.MoshApi;
  const ui = () => window.MoshUI19;
  const esc = value => ui().esc(value);
  const caption = value => window.MoshLanguage?.uiCaption(value) ?? value;
  const label = value => window.MoshLanguage?.markup(value) ?? esc(value);
  const optionLabel = value => window.MoshLanguage?.translatedAttributes('label', value, null) ?? '';
  const photoTitle = name => window.MoshLanguage?.uiTemplate(['صورة ', ''], 'Photo of [MOSH0]', [name]) ?? ('صورة ' + name);
  const owner = () => String(api()?.user?.id || '');
  const allowed = () => !!owner() && api()?.user?.manageExternalContacts === true;
  const uid = () => crypto.randomUUID();
  const observer = new MutationObserver(syncNav);
  let observedNav = null;
  let active = null;
  let preview = null;

  function current(view) {
    return active === view && allowed() && owner() === view.who && !!$(mainDialog)?.open;
  }

  function show(id, heading, html, dirty = false) {
    const dialog = ui().dialog(id, caption(heading), '<div class="r29">' + html + '</div>', {wide: true, dirty});
    dialog.classList.add('r29-dialog');
    return dialog;
  }

  function button(system, action, id = '', primary = false) {
    return '<button type="button" class="r29-btn' + (primary ? ' primary' : '') +
      '" data-hr-collaborator-action="' + esc(action) + '" data-id="' + esc(id) + '">' + label(system) + '</button>';
  }

  function display(value) {
    return value === null || value === undefined || value === '' ? '—' : esc(value);
  }

  function safePortfolio(value) {
    if (!value) return '';
    try {
      const url = new URL(value);
      return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
    } catch (_) {
      return '';
    }
  }

  function rowsHtml(rows) {
    if (!rows.length) return '<p class="r29-empty"><span data-mosh-language-label="No records yet."><span data-mosh-arabic-source>لا توجد سجلات بعد.</span></span></p>';
    return '<div class="r29-table-wrap"><table><thead><tr><th><span data-mosh-language-label="Full Name"><span data-mosh-arabic-source>الاسم الكامل</span></span></th><th><span data-mosh-language-label="Type"><span data-mosh-arabic-source>النوع</span></span></th>' +
      '<th><span data-mosh-language-label="Primary Mobile"><span data-mosh-arabic-source>الموبايل الأول</span></span></th><th><span data-mosh-language-label="Secondary Mobile"><span data-mosh-arabic-source>الموبايل الثاني</span></span></th><th><span data-mosh-language-label="Address"><span data-mosh-arabic-source>العنوان</span></span></th><th><span data-mosh-language-label="Past Work"><span data-mosh-arabic-source>الأعمال السابقة</span></span></th>' +
      '<th><span data-mosh-language-label="Project Rate"><span data-mosh-arabic-source>سعر المشروع</span></span></th><th><span data-mosh-language-label="Daily Rate"><span data-mosh-arabic-source>سعر اليوم</span></span></th><th><span data-mosh-language-label="Photo"><span data-mosh-arabic-source>الصورة</span></span></th><th><span data-mosh-language-label="Action"><span data-mosh-arabic-source>إجراء</span></span></th></tr></thead><tbody>' +
      rows.map(row => {
        const link = safePortfolio(row.portfolioUrl);
        const portfolio = link ? '<a href="' + esc(link) + '" target="_blank" rel="noopener noreferrer">' + label('عرض الأعمال') + '</a>' : '—';
        return '<tr data-hr-collaborator-record="' + esc(row.id) + '"><td><strong>' + esc(row.fullName) + '</strong></td>' +
          '<td>' + (types[row.type] ? label(types[row.type]) : '—') + '</td><td><bdi dir="ltr">' + display(row.mobile1) + '</bdi></td>' +
          '<td><bdi dir="ltr">' + display(row.mobile2) + '</bdi></td><td>' + display(row.address) + '</td>' +
          '<td>' + portfolio + '</td><td><bdi>' + display(row.projectRate) + '</bdi></td><td><bdi>' + display(row.dailyRate) + '</bdi></td>' +
          '<td>' + (row.photo?.key ? button('عرض الصورة', 'photo', row.id) : '—') + '</td>' +
          '<td>' + button('تعديل', 'edit', row.id) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function render(view) {
    if (!current(view)) return;
    show(mainDialog, title, '<div class="r29-actions">' + button('إضافة سجل', 'create', '', true) +
      button('تحديث', 'refresh') + '</div>' + rowsHtml(view.contacts));
  }

  async function refresh(view) {
    if (!allowed() || owner() !== view.who || active !== view) return;
    view.read?.abort();
    const read = view.read = new AbortController();
    show(mainDialog, title, '<p class="r29-empty" role="status"><span data-mosh-language-label="Loading records…"><span data-mosh-arabic-source>جارٍ تحميل السجلات…</span></span></p>');
    try {
      const data = await api().request(endpoint, {signal: read.signal, cache: 'no-store'});
      if (!current(view) || view.read !== read) return;
      if (data?.canManage !== true || !Array.isArray(data.contacts)) throw new Error('تعذر فتح دليل المؤثرين والمستقلين.');
      view.contacts = data.contacts;
      render(view);
    } catch (error) {
      if (!current(view) || view.read !== read || read.signal.aborted) return;
      show(mainDialog, title, '<p class="r29-error" role="alert">' + esc(error.message) + '</p><div class="r29-actions">' +
        button('إعادة المحاولة', 'refresh') + '</div>');
    } finally {
      if (view.read === read) view.read = null;
    }
  }

  function open() {
    if (!allowed() || !ui()) return;
    const dialog = $(mainDialog);
    if (dialog?.open) { dialog.focus(); return; }
    const view = {who: owner(), contacts: [], read: null};
    active = view;
    return refresh(view);
  }

  function input(name, system, value, type, attrs = '') {
    return '<label>' + label(system) + '<input name="' + name + '" type="' + type + '" value="' + esc(value ?? '') + '" ' + attrs + '></label>';
  }

  function edit(view, record = null) {
    if (!current(view)) return;
    const values = record || {};
    const heading = record ? 'تعديل سجل مؤثر أو مستقل' : 'إضافة مؤثر أو مستقل';
    const typesHtml = Object.entries(types).map(([value, label]) => '<option value="' + value + '"' +
      (values.type === value ? ' selected' : '') + optionLabel(label) + '>' + esc(label) + '</option>').join('');
    const photo = values.photo?.key ? '<small><span data-mosh-language-label="Current Photo Saved"><span data-mosh-arabic-source>الصورة الحالية محفوظة</span></span></small>' : '';
    const dialog = show(mainDialog, heading, '<form id="hrCollaboratorForm"><div class="r29-grid">' +
      '<label><span data-mosh-language-label="Type"><span data-mosh-arabic-source>النوع</span></span><select name="type" required><option value="" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Select Type&quot;]}">اختر النوع</option>' + typesHtml + '</select></label>' +
      input('fullName', 'الاسم الكامل', values.fullName, 'text', 'required maxlength="200" autocomplete="off"') +
      input('mobile1', 'الموبايل الأول', values.mobile1, 'tel', 'dir="ltr" maxlength="40" autocomplete="off"') +
      input('mobile2', 'الموبايل الثاني', values.mobile2, 'tel', 'dir="ltr" maxlength="40" autocomplete="off"') +
      '<label class="r29-full"><span data-mosh-language-label="Address"><span data-mosh-arabic-source>العنوان</span></span><textarea name="address" rows="2" maxlength="500">' + esc(values.address ?? '') + '</textarea></label>' +
      input('portfolioUrl', 'رابط الأعمال السابقة', values.portfolioUrl, 'url', 'dir="ltr" maxlength="2048" placeholder="https://"') +
      input('projectRate', 'سعر المشروع', values.projectRate, 'number', 'min="0" step="0.01"') +
      input('dailyRate', 'سعر اليوم', values.dailyRate, 'number', 'min="0" step="0.01"') +
      '<label><span data-mosh-language-label="Photo"><span data-mosh-arabic-source>الصورة</span></span><input name="photo" type="file" accept="' + imageTypes.join(',') + '">' + photo + '</label>' +
      '</div><p id="hrCollaboratorFormError" class="r29-error" role="alert" hidden></p>' +
      '<p id="hrCollaboratorFormProgress" class="r29-muted" role="status" hidden></p><div class="r29-actions">' +
      '<button type="submit" class="r29-btn primary"><span data-mosh-language-label="Save"><span data-mosh-arabic-source>حفظ</span></span></button>' + button('إلغاء', 'cancel') +
      '</div></form>', true);
    const form = $('hrCollaboratorForm');
    const holder = {upload: null, pending: null};
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      void save(view, record, form, dialog, holder);
    });
  }

  function setBusy(dialog, busy) {
    dialog.setAttribute('aria-busy', String(busy));
    for (const field of dialog.querySelectorAll('button,input,select,textarea')) field.disabled = busy;
  }

  async function save(view, record, form, dialog, holder) {
    if (!current(view) || dialog.getAttribute('aria-busy') === 'true') return;
    const errorBox = $('hrCollaboratorFormError');
    const progress = $('hrCollaboratorFormProgress');
    const values = new FormData(form);
    const file = form.elements.photo.files[0];
    const body = Object.fromEntries(fields.map(key => [key, String(values.get(key) ?? '').trim()]));
    for (const key of ['mobile1', 'mobile2', 'address', 'portfolioUrl', 'projectRate', 'dailyRate']) {
      if (body[key] === '') body[key] = null;
    }
    if (record) body._version = record._version;

    errorBox.hidden = true;
    setBusy(dialog, true);
    try {
      if (!body.fullName) throw new Error('اكتب الاسم الكامل.');
      if (body.portfolioUrl && !safePortfolio(body.portfolioUrl)) throw new Error('أدخل رابط أعمال يبدأ بـ http أو https.');
      if (file && (!imageTypes.includes(file.type) || file.size < 1 || file.size > maxPhotoBytes)) {
        throw new Error('اختر صورة JPEG أو PNG أو WebP أو GIF بحد أقصى 10 ميغابايت.');
      }
      if (file) {
        if (holder.upload?.file !== file) holder.upload = {file, key: 'hr-external-contact-' + uid(), done: false};
        body.photoKey = holder.upload.key;
      }
      const signature = JSON.stringify(body);
      if (holder.pending && holder.pending.signature !== signature) {
        throw new Error('نتيجة محاولة الحفظ السابقة لم تتأكد. أعد الحفظ بنفس البيانات أو حدّث القائمة للتحقق.');
      }
      if (file && !holder.upload.done) {
        window.MoshLanguage ? window.MoshLanguage.setText(progress,'جارٍ رفع الصورة…') : (progress.textContent='جارٍ رفع الصورة…');
        progress.hidden = false;
        const upload = holder.upload;
        const savedKey = await api().upload({blob: file, name: file.name, key: upload.key, kind: 'hr-external-contact'});
        if (!current(view) || !form.isConnected) return;
        if (savedKey !== upload.key) throw new Error('تعذر تأكيد رفع الصورة.');
        upload.done = true;
      }
      holder.pending ??= {signature, body: {...body, requestId: uid()}};
      window.MoshLanguage ? window.MoshLanguage.setText(progress,'جارٍ حفظ السجل…') : (progress.textContent='جارٍ حفظ السجل…');
      progress.hidden = false;
      const path = record ? endpoint + '/' + encodeURIComponent(record.id) : endpoint;
      const saved = await api().request(path, {method: record ? 'PUT' : 'POST', body: holder.pending.body});
      if (!current(view) || !form.isConnected) return;
      if (!saved?.id) throw new Error('تعذر تأكيد الحفظ. أعد المحاولة للتحقق من السجل.');
      holder.pending = null;
      const at = view.contacts.findIndex(row => row.id === saved.id);
      if (at < 0) view.contacts.unshift(saved); else view.contacts[at] = saved;
      setBusy(dialog, false);
      render(view);
      ui().toast('تم حفظ السجل.');
    } catch (error) {
      if (!current(view) || !form.isConnected) return;
      if (error.status && error.status < 500 && ![408, 429].includes(error.status)) holder.pending = null;
      (window.MoshLanguage?window.MoshLanguage.writeUiText(errorBox,((error.message)||(window.MoshLanguage.uiCaption('تعذر حفظ السجل.',"Could not save the record."))),"textContent"):(errorBox.textContent = error.message || 'تعذر حفظ السجل.'));
      errorBox.hidden = false;
    } finally {
      if (form.isConnected) {
        progress.hidden = true;
        setBusy(dialog, false);
      }
    }
  }

  function cleanPreview() {
    if (!preview) return;
    preview.controller.abort();
    if (preview.url) URL.revokeObjectURL(preview.url);
    preview = null;
  }

  async function openPhoto(view, record) {
    if (!current(view) || !record?.photo?.key) return;
    cleanPreview();
    const job = {controller: new AbortController(), url: ''};
    preview = job;
    const dialog = show(photoDialog, photoTitle(record.fullName), '<p class="r29-empty" role="status"><span data-mosh-language-label="Loading photo…"><span data-mosh-arabic-source>جارٍ تحميل الصورة…</span></span></p>');
    dialog.onclose = () => { if (preview === job) cleanPreview(); };
    try {
      const path = '/files/' + encodeURIComponent(record.photo.key) + '/content';
      const blob = await api().request(path, {binary: true, cache: 'no-store', signal: job.controller.signal});
      if (preview !== job || !current(view) || !dialog.open) return;
      if (!(blob instanceof Blob) || !imageTypes.includes(blob.type)) throw new Error('صيغة الصورة غير مدعومة.');
      job.url = URL.createObjectURL(blob);
      show(photoDialog, photoTitle(record.fullName), '<div class="r29-card"><img data-hr-collaborator-photo src="' + esc(job.url) +
        '" alt="' + esc(record.fullName) + '" style="display:block;max-width:100%;max-height:65vh;margin:auto;object-fit:contain"></div>');
    } catch (error) {
      if (preview !== job || !current(view) || !dialog.open) return;
      show(photoDialog, photoTitle(record.fullName), '<p class="r29-error" role="alert">' + esc(error.message) + '</p>');
    }
  }

  function closeAll() {
    active?.read?.abort();
    active = null;
    cleanPreview();
    for (const id of [photoDialog, mainDialog]) {
      const dialog = $(id);
      if (dialog?.open) ui()?.close(id, true);
      dialog?.remove();
    }
  }

  function syncNav() {
    const nav = $('hrProNav');
    if (nav !== observedNav) {
      observedNav = nav;
      observer.disconnect();
      if (nav) observer.observe(nav, {childList: true});
    }
    if (!allowed()) {
      $(navButton)?.remove();
      if (active || preview) closeAll();
      return;
    }
    if (!nav || $(navButton)) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.id = navButton;
    (window.MoshLanguage?window.MoshLanguage.writeUiText(button,window.MoshLanguage.uiCaption(title),"textContent"):(button.textContent = title));
    button.setAttribute('aria-haspopup', 'dialog');
    button.addEventListener('click', open);
    nav.append(button);
  }

  document.addEventListener('click', event => {
    const target = event.target.closest?.('[data-hr-collaborator-action]');
    const view = active;
    if (!target || !view || target.disabled || !target.closest('#' + mainDialog) || !current(view)) return;
    const record = view.contacts.find(row => String(row.id) === target.dataset.id);
    switch (target.dataset.hrCollaboratorAction) {
      case 'create': edit(view); break;
      case 'edit': if (record) edit(view, record); break;
      case 'photo': if (record) void openPhoto(view, record); break;
      case 'refresh': void refresh(view); break;
      case 'cancel': ui().guard($(mainDialog), () => render(view)); break;
    }
  });
  for (const event of ['mosh:page-mounted', 'mosh:ui-ready', 'mosh:refreshed', 'mosh:section-enter', 'mosh:permissions-applied']) {
    document.addEventListener(event, syncNav);
  }
  for (const event of ['mosh:session-expired', 'mosh:logout-complete']) {
    document.addEventListener(event, () => { $(navButton)?.remove(); closeAll(); });
  }
  syncNav();
})();
