(() => {
  'use strict';

  const ui = window.Mosh34;
  const api = window.MoshApi;
  const dialogId = 'taskServicesDialog';
  const endpoint = '/r34/task-services';
  const newService = '__new';
  const currencies = ['USD', 'SYP', 'EUR', 'AED', 'SAR', 'LBP', 'JOD', 'TRY', 'EGP'];
  const label = (ar, en) => window.MoshLanguage?.markup(ar, en) ?? ui.E(ar);
  const caption = (ar, en) => window.MoshLanguage?.uiCaption(ar, en) ?? ar;
  const plain = (ar, en) => window.MoshLanguage?.uiPlain(caption(ar, en)) ?? ar;
  const openButton = (task, ar = 'إضافة خدمة', en = 'Add service') =>
    `<button type="button" class="btn r35-ui-navigation" data-task-services-open="${ui.E(task.id)}" data-task-services-title="${ui.E(task.title || '')}">${label(ar, en)}</button>`;

  function itemsHtml(items) {
    if (!items.length) return `<p class="muted">${label('ما في خدمات مرتبطة بالمهمة بعد.','No services have been added to this task.')}</p>`;
    return `<div style="overflow-x:auto"><table class="list-table"><thead><tr>
      <th>${label('الخدمة','Service')}</th><th>${label('الكمية','Quantity')}</th>
      <th>${label('سعر الوحدة','Unit price')}</th><th>${label('الإجمالي','Total')}</th>
    </tr></thead><tbody>${items.map(item => `<tr data-task-service-item="${ui.E(item.id)}">
      <td><strong>${ui.E(item.name)}</strong>${item.description ? `<div class="muted">${ui.E(item.description)}</div>` : ''}</td>
      <td>${ui.E(item.quantity)}</td><td><bdi>${ui.E(item.unitPrice == null ? '—' : `${item.unitPrice} ${item.currency}`)}</bdi></td>
      <td><bdi>${ui.E(item.total == null ? '—' : `${item.total} ${item.currency}`)}</bdi></td>
    </tr>`).join('')}</tbody></table></div>`;
  }

  function panelMarkup(task) {
    const auth = window.MoshAuth37;
    const items = Array.isArray(task.taskServices) ? task.taskServices : [];
    const module = auth?.departmentApp(task.department);
    const canEdit = auth?.canModule('sales', 'view') && auth.canModule('sales', 'edit')
      && ['new', 'in_progress'].includes(task.status) && !task.sharedTeamContainer
      && (task.canManageTaskServices === true || auth.canModule(module, 'edit') || String(task.creatorId || '') === String(api.user?.id || '-'));
    if (!canEdit && !items.length) return '';
    return `<section class="panel" data-task-services-panel="${ui.E(task.id)}">
      <div class="toolbar"><h3>${label('خدمات المهمة','Task services')}</h3>${canEdit ? openButton(task) : ''}</div>
      <div data-task-services-items>${itemsHtml(items)}</div>
    </section>`;
  }

  async function catalog(session) {
    const services = [];
    let page = 1;
    let lastPage;
    do {
      const response = await ui.request(`/services?perPage=100&page=${page}`, {envelope:true}, session);
      if (!Array.isArray(response.data)) throw new Error(plain('تعذّر تحميل كتالوج الخدمات.','Could not load the service catalog.'));
      services.push(...response.data.filter(service => service.active !== false));
      lastPage = Number(response.meta?.lastPage ?? page);
      page += 1;
    } while (page <= lastPage);
    return services;
  }

  function lineTotal(price, quantity) {
    if (!/^\d{1,9}(?:\.\d{1,2})?$/.test(price) || !/^[1-9]\d{0,5}$/.test(quantity)) return '';
    const [whole, fraction = ''] = price.split('.');
    const cents = (BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'))) * BigInt(quantity);
    return `${cents / 100n}.${String(cents % 100n).padStart(2, '0')}`;
  }

  function renderEditor(dialog, serviceState, services, session, resource, holder) {
    const host = dialog.querySelector('.r34');
    host.innerHTML = `<section class="r34-card" data-task-services-items>${itemsHtml(serviceState.items)}</section>
      <form class="r34-card" autocomplete="off">
        <div class="r34-grid">
          <label class="r34-full">${label('الخدمة','Service')}
            <select name="serviceId" required>
              <option value="" ${window.MoshLanguage?.translatedAttributes('label','اختاري خدمة',null,'Select a service') ?? ''}>اختاري خدمة</option>
              ${services.map(service => `<option value="${ui.E(service.id)}">${ui.E(service.name)}</option>`).join('')}
              ${serviceState.canCreateService ? `<option value="${newService}" ${window.MoshLanguage?.translatedAttributes('label','إضافة خدمة جديدة للكتالوج',null,'Add a new catalog service') ?? ''}>إضافة خدمة جديدة للكتالوج</option>` : ''}
            </select>
          </label>
          <p data-task-service-description class="r34-full muted" hidden></p>
          <div class="r34-grid r34-full" data-new-task-service hidden style="display:none">
            <label>${label('اسم الخدمة','Service name')}<input name="name" maxlength="250" disabled></label>
            <label>${label('التصنيف','Category')}<input name="category" maxlength="200" disabled></label>
            <label class="r34-full">${label('وصف الخدمة','Service description')}<textarea name="serviceDescription" rows="3" maxlength="5000" disabled></textarea></label>
          </div>
          <label>${label('سعر الوحدة','Unit price')}<input name="unitPrice" type="number" min="0" max="999999999.99" step="0.01" required></label>
          <label>${label('العملة','Currency')}<select name="currency">${currencies.map(code => `<option value="${code}">${code}</option>`).join('')}</select></label>
          <label>${label('الكمية','Quantity')}<input name="quantity" type="number" min="1" max="100000" step="1" value="1" required></label>
          <p class="r34-full"><strong>${label('الإجمالي','Total')}</strong> <bdi><output data-task-service-total aria-live="polite">—</output></bdi></p>
        </div>
        <div data-r34-error class="r34-error" role="alert"></div>
        <footer class="r34-actions"><button class="r34-btn primary r35-ui-navigation" type="submit">${label('حفظ الخدمة','Save service')}</button>
          ${ui.B(caption('إغلاق','Close'), 'close', dialogId)}</footer>
      </form>`;
    const form = host.querySelector('form');
    const fields = form.elements;
    const newFields = form.querySelector('[data-new-task-service]');
    const description = form.querySelector('[data-task-service-description]');
    const total = form.querySelector('[data-task-service-total]');
    const updateTotal = () => {
      const value = lineTotal(fields.unitPrice.value, fields.quantity.value);
      total.value = value ? `${value} ${fields.currency.value}` : '—';
    };
    fields.serviceId.addEventListener('change', () => {
      const addNew = fields.serviceId.value === newService;
      const selected = services.find(service => String(service.id) === fields.serviceId.value);
      newFields.hidden = !addNew;
      newFields.style.display = addNew ? '' : 'none';
      for (const field of newFields.querySelectorAll('input,textarea')) field.disabled = !addNew;
      fields.name.required = addNew;
      description.textContent = [selected?.category, selected?.serviceDescription].filter(Boolean).join(' · ');
      description.hidden = !description.textContent;
      fields.unitPrice.value = selected?.defaultUnitPrice ?? '';
      fields.currency.value = currencies.includes(selected?.defaultCurrency) ? selected.defaultCurrency : 'USD';
      updateTotal();
    });
    form.addEventListener('input', updateTotal);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (dialog.getAttribute('aria-busy') === 'true' || !form.reportValidity()) return;
      const payload = {unitPrice: fields.unitPrice.value, currency: fields.currency.value, quantity: Number(fields.quantity.value)};
      if (fields.serviceId.value === newService) {
        if (!serviceState.canCreateService) return;
        payload.newService = {name: fields.name.value.trim(), category: fields.category.value.trim(), serviceDescription: fields.serviceDescription.value.trim()};
      } else {
        payload.serviceId = fields.serviceId.value;
      }
      form.querySelector('[data-r34-error]').textContent = '';
      Object.assign(payload, {taskId:serviceState.taskId, _version:serviceState._version});
      ui.busy(dialog, true);
      try {
        await api.flush();
        const saved = await ui.commit(holder, endpoint, payload, 'POST', session);
        if (String(saved?.taskId) !== String(payload.taskId) || !Array.isArray(saved.items)) {
          throw new Error(plain('تعذّر تأكيد حفظ الخدمة. حدّثي المهمة للتحقق من النتيجة.','Could not confirm the save. Refresh the task to verify the result.'));
        }
        const changes = [];
        if (saved.service) {
          changes.push({resource:'services', id:String(saved.service.id), data:saved.service});
          if (!services.some(service => String(service.id) === String(saved.service.id))) services.push(saved.service);
        }
        if (saved.task) changes.push({resource:'tasks', id:String(saved.task.id), data:saved.task});
        if (changes.length) api.acceptServerChanges(changes, session.owner);
        const panel = document.querySelector(`[data-task-services-panel="${CSS.escape(String(saved.taskId))}"] [data-task-services-items]`);
        if (panel) panel.innerHTML = itemsHtml(saved.items);
        ui.busy(dialog, false);
        renderEditor(dialog, saved, services, session, resource, holder);
        dialog.querySelector('select[name="serviceId"]')?.focus();
        window.MoshUI19?.toast('انحفظت الخدمة بالمهمة.','Service saved to the task.');
      } catch (error) {
        if (!dialog.open) return;
        if (error.status === 409) {
          const current = await ui.request(resource, {}, session).catch(() => null);
          if (current && Array.isArray(current.items)) {
            serviceState._version = current._version;
            host.querySelector('[data-task-services-items]').innerHTML = itemsHtml(current.items);
          }
        }
        ui.error(dialog, error);
      } finally {
        ui.busy(dialog, false);
      }
    });
  }

  async function open(button) {
    const taskId = button.dataset.taskServicesOpen;
    const resource = `${endpoint}?taskId=${encodeURIComponent(taskId)}`;
    const session = ui.snapshot();
    const title = button.dataset.taskServicesTitle || '';
    const dialog = ui.dialog(dialogId,
      caption(title ? `خدمات المهمة · ${title}` : 'خدمات المهمة', title ? `Task services · ${title}` : 'Task services'),
      `<p role="status">${label('جارٍ تحميل الخدمات…','Loading services…')}</p>`, true);
    try {
      const [serviceState, services] = await Promise.all([ui.request(resource, {}, session), catalog(session)]);
      if (!dialog.open || String(serviceState?.taskId) !== taskId || !Array.isArray(serviceState.items)) return;
      renderEditor(dialog, serviceState, services, session, resource, {});
      dialog.querySelector('select[name="serviceId"]')?.focus();
    } catch (error) {
      if (!dialog.open) return;
      dialog.querySelector('.r34').replaceChildren();
      ui.error(dialog, error);
    }
  }

  document.addEventListener('click', event => {
    const button = event.target.closest?.('[data-task-services-open]');
    if (button) void open(button);
  });
  window.MoshTaskServices = {panelMarkup, companyButton: task => openButton(task, 'خدمات المهمة', 'Task services')};
})();
