/* Private change requests. Drafts and authenticated screenshots live only in this dialog. */
(() => {
  'use strict';
  const ui = window.Mosh34;
  const {E, $} = ui;
  const nav = $('#systemChangesNav');
  const endpoint = '/system-changes';
  const t = (ar, en) => document.documentElement.lang === 'en' ? en : ar;
  const allowed = () => {
    const user = window.MoshApi?.user;
    return !!user?.id && user.active !== false && !user.mustChange && user.isRoot === true;
  };
  const labels = {
    pending: ['بانتظار التنفيذ', 'Pending'],
    in_progress: ['قيد التنفيذ', 'In progress'],
    done: ['تم التعديل', 'Done']
  };
  const paths = {
    close: 'M6 6l12 12M6 18 18 6',
    refresh: 'M20 5v6h-6M4 19v-6h6M5 8a8 8 0 0 1 15 3M4 13a8 8 0 0 0 15 3',
    image: 'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2Z M3 17l5-5 4 4 4-5 5 6M15 7h.5',
    reply: 'M10 6l-7 6 7 6v-4c5 0 8 1 11 5-1-7-4-10-11-10z',
    send: 'M3 3l18 9-18 9 3-9zM6 12h15',
    chat: 'M20 12v4a2 2 0 0 1-2 2H9l-6 4V6a2 2 0 0 1 2-2h7M16.5 4.5l3 3M10 14l3.5-.5 8-8a2.1 2.1 0 0 0-3-3l-8 8z'
  };
  const icon = key => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[key]}"/></svg>`;
  const button = (action, label, content, attr = '') =>
    `<button type="button" class="r35-ui-navigation" data-sc="${action}" title="${label}" aria-label="${label}" ${attr}>${content}</button>`;
  const dialog = document.createElement('dialog');
  const preview = document.createElement('dialog');
  dialog.id = 'systemChangesDialog';
  preview.id = 'systemChangesPreview';
  dialog.setAttribute('aria-labelledby', 'scHeading');
  document.body.append(dialog, preview);
  let page;
  const current = view => !!view && view === page && dialog.open && allowed() && view.session.owner === ui.owner();

  function close() {
    preview.close();
    preview.replaceChildren();
    if (page) {
      page.observer.disconnect();
      page.controller.abort();
      for (const draft of page.files) URL.revokeObjectURL(draft.url);
      for (const url of page.images.values()) URL.revokeObjectURL(url);
    }
    page = null;
    dialog.close();
    dialog.replaceChildren();
  }

  function cancel() {
    if (!page || page.saving) return;
    if ((page.input.value.trim() || page.files.length) &&
        !confirm(t('إغلاق المحادثة وحذف المسودة غير المرسلة؟','Discard the unsent draft and close?'))) return;
    close();
  }

  function error(message = '') {
    const el = $('#scError');
    el.textContent = message;
    el.hidden = !message;
  }

  function failed(view, reason) {
    if (!current(view)) return;
    if ([401,403].includes(reason.status)) {
      close();
      nav.hidden = true;
      return;
    }
    error(reason.status === 413 ? t('حجم الصور كبير. جرّب إرسالها على دفعات.', 'Upload too large. Send fewer images at a time.') : reason.message);
  }

  function updateSend() {
    $('#scSend').disabled = page.saving || page.loading || !(page.input.value.trim() || page.files.length);
  }

  function draftChanged() {
    page.requestId = null;
    updateSend();
  }

  function renderFiles() {
    $('#scFiles').innerHTML = page.files.map(({url}, i) =>
      `<div>${button('zoom',t('تكبير الصورة','View screenshot'),`<img src="${url}" alt="">`)}
      ${button('remove', t('إزالة الصورة','Remove screenshot') + ' ' + (i + 1),icon('close'),`data-index="${i}"`)}</div>`).join('');
    draftChanged();
    page.input.focus();
  }

  function attach(files) {
    if (!current(page) || page.saving) return;
    error();
    for (const file of files) {
      if (page.files.length >= 5) {
        error(t('الحد الأقصى ٥ صور للرسالة الواحدة.', 'Up to 5 screenshots per message.'));
        break;
      }
      if (!['image/png','image/jpeg','image/webp'].includes(file.type) || !file.size || file.size > 5 * 1024 * 1024) {
        error(t('اختر صور PNG أو JPEG أو WebP حتى ٥ ميغابايت للصورة.', 'Select PNG, JPEG or WebP images up to 5 MB each.'));
        continue;
      }
      page.files.push({file, url:URL.createObjectURL(file)});
    }
    renderFiles();
  }

  // Retrieve only visible thumbnails via the account-bound client, never public image URLs.
  async function loadImage(view, thumb) {
    const path = thumb.dataset.path;
    view.observer.unobserve(thumb);
    if (!current(view) || !thumb.isConnected) return;
    try {
      if (!view.images.has(path)) {
        const blob = await ui.request(path, {binary:true, cache:'no-store', signal:view.controller.signal}, view.session);
        if (!current(view)) return;
        if (!view.images.has(path)) view.images.set(path, URL.createObjectURL(blob));
      }
      if (thumb.isConnected) thumb.innerHTML = `<img src="${view.images.get(path)}" alt="">`;
    } catch (reason) {
      if (!current(view)) return;
      if ([401,403].includes(reason.status)) return failed(view, reason);
      thumb.textContent = t('إعادة المحاولة','Retry');
    }
  }

  function message(item, id) {
    const name = t('الأدمن','Admin');
    const images = item.images.map((image, i) => button('zoom', t('تكبير الصورة','View screenshot') + ' ' + (i + 1),icon('image'),
      `data-path="${endpoint}/${encodeURIComponent(id)}/images/${encodeURIComponent(image.id)}"`)).join('');
    return `<div class="sc-meta"><strong>${name}</strong><time dir="auto">${E(ui.stamp(item.createdAt,t('ar-SY','en-GB')))}</time></div>
      ${item.text ? `<p dir="auto" data-mosh-record>${E(item.text)}</p>` : ''}
      ${images ? `<div class="sc-images">${images}</div>` : ''}`;
  }

  function requestCard(item) {
    const options = Object.entries(labels).map(([key, label]) =>
      `<option value="${key}"${item.status === key ? ' selected' : ''}>${t(...label)}</option>`).join('');
    return `<article data-id="${E(item.id)}" data-status="${E(item.status)}">
      ${message(item,item.id)}
      ${item.replies.map(reply => `<div class="sc-reply">${message(reply,item.id)}</div>`).join('')}
      <div class="sc-actions"><select data-mosh-select-search="off" aria-label="${t('حالة التعديل','Request status')}">${options}</select>
      ${button('reply',t('رد','Reply'),icon('reply') + t('رد','Reply'))}</div></article>`;
  }

  function render(view, scrollTo) {
    const {items, feed, filter} = view;
    const visible = items.filter(item => filter === 'all' || (filter === 'done') === (item.status === 'done'));
    const unfinished = items.filter(item => item.status !== 'done').length;
    $('#scFilters').innerHTML = [
      ['all',t('الكل','All'),items.length],
      ['open',t('غير المنجزة','Open'),unfinished],
      ['done',t('تم التعديل','Done'),items.length - unfinished]
    ].map(([key,label,count]) => button('filter',label,`${label} <b>${count}</b>`,`data-key="${key}" aria-pressed="${filter === key}"`)).join('');
    view.observer.disconnect();
    const previous = feed.scrollTop;
    feed.innerHTML = visible.length ? visible.slice().reverse().map(requestCard).join('') :
      `<div class="sc-empty">${icon('chat')}<strong>${items.length ? t('ما في طلبات بهالحالة','No matching requests') : t('أضف أول تعديل','Add the first request')}</strong>
      ${t('اكتب المطلوب أو الصق لقطة شاشة في المحادثة.','Describe a change or paste a screenshot below.')}</div>`;
    feed.querySelectorAll('[data-path]').forEach(thumb => view.observer.observe(thumb));
    feed.scrollTop = scrollTo === 'end' ? feed.scrollHeight : previous;
    if (scrollTo && scrollTo !== 'end') {
      feed.querySelector(`article[data-id="${CSS.escape(scrollTo)}"]`)?.scrollIntoView({block:'nearest'});
    }
  }

  function respond(item) {
    page.replyId = item?.id;
    const bar = $('#scReply');
    bar.hidden = !item;
    bar.innerHTML = item ? `${icon('reply')}<span data-mosh-record>${E(item.text || t('لقطة شاشة','Screenshot'))}</span>
      ${button('cancel', t('إلغاء الرد','Cancel reply'), icon('close'))}` : '';
    page.input.placeholder = item ? t('اكتب ردّك…','Write a reply…') : t('اكتب التعديل المطلوب أو الصق لقطة شاشة…','Describe a change or paste a screenshot…');
    draftChanged();
    page.input.focus();
  }

  async function load(view) {
    if (!current(view) || view.saving || view.loading) return;
    view.loading = true;
    updateSend();
    ui.busy(view.feed,true);
    const refresh = $('[data-sc=refresh]', dialog);
    refresh.disabled = true;
    error();
    try {
      const result = await ui.request(endpoint, {cache:'no-store',signal:view.controller.signal}, view.session);
      if (!current(view)) return;
      view.items = result.items;
      render(view, 'end');
    } catch (reason) {
      if (current(view) && !view.items.length) view.feed.replaceChildren();
      failed(view, reason);
    } finally {
      view.loading = false;
      refresh.disabled = false;
      ui.busy(view.feed,false);
      if (current(view)) updateSend();
    }
  }

  async function save(view, article) {
    if (!current(view) || view.saving || view.loading) return;
    let path = endpoint, options;
    if (article) {
      path += '/' + encodeURIComponent(article.dataset.id);
      options = {method:'PATCH', body:{status:$('select',article).value, requestId:ui.uid()}};
    } else {
      const text = view.input.value.trim();
      if (!text && !view.files.length) return;
      if (view.replyId) path += '/' + encodeURIComponent(view.replyId) + '/replies';
      const body = new FormData();
      body.append('text', text);
      body.append('requestId', view.requestId ||= ui.uid());
      for (const {file} of view.files) body.append('images[]',file);
      options = {method:'POST', body};
    }
    error();
    view.saving = true;
    ui.busy(dialog,true);
    try {
      const {item} = await ui.request(path, options, view.session);
      if (!current(view)) return;
      const index = view.items.findIndex(row => row.id === item.id);
      if (index >= 0) view.items[index] = item;
      else view.items.unshift(item);
      if (!article) {
        if (view.filter !== 'all' && (view.filter === 'done') !== (item.status === 'done')) view.filter = 'all';
        view.input.value = '';
        for (const file of view.files) URL.revokeObjectURL(file.url);
        view.files = [];
        respond(null);
        renderFiles();
      }
      render(view, item.id);
    } catch (reason) {
      if (article) $('select',article).value = article.dataset.status;
      failed(view, reason);
    } finally {
      if (current(view)) {
        view.saving = false;
        ui.busy(dialog,false);
        updateSend();
        if (!article) view.input.focus();
      }
    }
  }

  function open() {
    if (!allowed() || dialog.open) return;
    dialog.dir = t('rtl','ltr');
    dialog.innerHTML = `<div class="sc-top">${icon('chat')}<h2 id="scHeading">${t('تعديلات النظام','System changes')}</h2>
      ${button('refresh', t('تحديث','Refresh'),icon('refresh'))}${button('close',t('إغلاق','Close'),icon('close'))}</div>
      <div id="scFilters"></div>
      <div id="scFeed" aria-live="polite">${t('عم نحمّل التعديلات…','Loading requests…')}</div>
      <div class="sc-compose">
        <div id="scError" role="alert" hidden></div>
        <div id="scReply" hidden></div><div id="scFiles"></div>
        <div class="sc-row">
          <input type="file" id="scPicker" accept="image/png,image/jpeg,image/webp" multiple hidden>
          ${button('attach',t('إرفاق صور','Attach images'), icon('image'))}
          <textarea id="scText" dir="auto" rows="2" maxlength="5000" aria-label="${t('نص الرسالة','Message')}" autofocus></textarea>
          ${button('send',t('إرسال','Send'),icon('send') + `<span>${t('إرسال','Send')}</span>`,'id="scSend" disabled')}
        </div>
        <small>${t('الصق الصور بـ ⌘V أو Ctrl+V · حتى ٥ صور، ٥ ميغابايت لكل صورة','Paste with ⌘V or Ctrl+V · Up to 5 images, 5 MB each')}</small>
      </div>`;
    const view = page = {
      session:ui.snapshot(), files:[], items:[], filter:'all', images:new Map(),
      controller:new AbortController(), feed:$('#scFeed'), input:$('#scText')
    };
    view.observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) void loadImage(view, entry.target);
    }, {root:view.feed});
    view.input.addEventListener('input', draftChanged);
    view.input.addEventListener('keydown', event => {
      if (event.key !== 'Enter' || event.shiftKey || event.isComposing || event.repeat ||
          !matchMedia('(pointer:fine)').matches) return;
      event.preventDefault();
      void save(view);
    });
    dialog.showModal();
    respond(null);
    void load(view);
  }

  dialog.addEventListener('paste', event => {
    const data = event.clipboardData;
    if (!data || !current(page)) return;
    const files = data.files.length ? [...data.files] :
      [...data.items].filter(item => item.kind === 'file').map(item => item.getAsFile()).filter(Boolean);
    if (!files.length) return;
    event.preventDefault();
    attach(files);
  });
  dialog.addEventListener('change', event => {
    if (event.target.id === 'scPicker') {
      attach(event.target.files);
      event.target.value = '';
    } else if (event.target.matches('article select')) {
      void save(page, event.target.closest('article'));
    }
  });
  dialog.addEventListener('click', event => {
    const control = event.target.closest('[data-sc]');
    if (!control || !current(page) || page.saving) return;
    if (page.loading && control.dataset.sc === 'filter') return;
    const {sc, key, index} = control.dataset;
    const id = control.closest('article')?.dataset.id;
    switch (sc) {
      case 'refresh': return void load(page);
      case 'close': return cancel();
      case 'attach': return $('#scPicker').click();
      case 'remove':
        URL.revokeObjectURL(page.files.splice(Number(index), 1)[0].url);
        error();
        return renderFiles();
      case 'send': return void save(page);
      case 'reply': return respond(page.items.find(row => row.id === id));
      case 'cancel': return respond(null);
      case 'filter':
        page.filter = key;
        return render(page,'end');
      case 'zoom': {
        const image = $('img',control);
        if (!image) return void loadImage(page,control);
        preview.setAttribute('aria-label', t('لقطة الشاشة','Screenshot'));
        preview.innerHTML = button('close',t('إغلاق','Close'),icon('close'));
        preview.append(image.cloneNode());
        preview.showModal();
      }
    }
  });
  dialog.addEventListener('cancel', event => { event.preventDefault(); cancel(); });
  dialog.addEventListener('close', () => { if (!dialog.open && page) close(); });
  preview.addEventListener('click', () => preview.close());
  preview.addEventListener('close', () => preview.replaceChildren());
  nav.addEventListener('click', event => {event.preventDefault(); open();});

  function updateAccess() {
    nav.hidden = !allowed();
    if (page && !current(page)) close();
  }
  for (const event of ['mosh:logout-complete','mosh:session-expired']) {
    document.addEventListener(event, () => { nav.hidden = true; close(); });
  }
  for (const event of ['mosh:permissions-applied','mosh:refreshed','mosh:r19-ready']) {
    document.addEventListener(event, updateAccess);
  }
  window.MoshLanguage?.setText($('.nav-label',nav), 'تعديلات النظام','System changes');
  window.MoshLanguage?.setAttribute(nav,'title','تعديلات النظام','System changes');
  updateAccess();
})();
