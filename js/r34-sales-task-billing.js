(() => {
  'use strict';

  const ui = window.Mosh34;
  const endpoint = '/r34/sales-task-billing';
  const dialogId = 'salesTaskBillingDialog';
  const label = (ar, en) => window.MoshLanguage?.markup(ar, en) ?? ui.E(ar);
  const caption = (ar, en) => window.MoshLanguage?.uiCaption(ar, en) ?? ar;
  const statuses = {
    ready: ['جاهزة لتأكيد البيع', 'Ready to confirm sale'],
    draft: ['مسودة فاتورة', 'Invoice draft'],
    invoiced: ['تم اعتماد الفاتورة', 'Invoice posted'],
    needs_details: ['بيانات الفوترة ناقصة', 'Billing details required'],
  };
  let active;

  function available() {
    const user = window.MoshApi?.user;
    return Array.isArray(user?.taskCreationDepartments) && user.taskCreationDepartments.length > 0
      && ['view', 'edit', 'create'].every(action => window.MoshAuth37?.canModule('sales', action));
  }

  function current(view) {
    return active === view && view.dialog.open && ui.owner() === view.session.owner;
  }

  function amount(value, currency) {
    const decimal = Number(value);
    if (value == null || value === '' || !currency || !Number.isFinite(decimal)) return '—';
    const locale = window.MoshLanguage?.locale('ar-SY') ?? 'ar-SY';
    const number = new Intl.NumberFormat(locale, {maximumFractionDigits: 3}).format(decimal);
    return '<bdi>' + ui.E(number + ' ' + currency) + '</bdi>';
  }

  function button(action, ar, en, {value = '', primary = false, disabled = false} = {}) {
    return `<button type="button" class="r34-btn${primary ? ' primary' : ''}" data-sales-task-billing-${action}="${ui.E(value)}"${disabled ? ' disabled' : ''}>${label(ar, en)}</button>`;
  }

  function itemRow(item) {
    const status = statuses[item.billingState] ?? ['—', '—'];
    const invoice = item.invoice?.number ? `<br><bdi>${ui.E(item.invoice.number)}</bdi>` : '';
    const note = item.billingMessage ? `<div class="r34-muted">${ui.E(item.billingMessage)}</div>` : '';
    return `<tr data-sales-task-billing-item="${ui.E(item.id)}">
      <td><strong>${ui.E(item.title)}</strong><div class="r34-muted"><bdi>${ui.E(item.taskNo || item.id)}</bdi></div></td>
      <td>${ui.E(item.customer || '—')}${item.sourceNo ? `<div class="r34-muted"><bdi>${ui.E(item.sourceNo)}</bdi></div>` : ''}</td>
      <td>${amount(item.total, item.currency)}</td>
      <td>${label(...status)}${invoice}${note}</td>
      <td>${item.billingState === 'ready'
        ? button('review', 'تأكيد البيع وإنشاء مسودة', 'Confirm sale and create draft', {value: item.id, primary: true})
        : ''}</td>
    </tr>`;
  }

  function paintList(view) {
    const data = view.data;
    const actions = `<div class="r34-actions">${button('refresh', 'تحديث', 'Refresh', {disabled: view.loading})}</div>`;
    const status = `<div data-r34-error class="r34-error" role="alert"></div><div role="status">${view.loading
      ? label('جارٍ تحميل مهام الفوترة…', 'Loading tasks for billing…') : ''}</div>`;
    const list = data?.items.length
      ? `<div class="r34-table-wrap"><table class="list-table"><thead><tr>
          <th>${label('المهمة', 'Task')}</th><th>${label('العميل', 'Customer')}</th>
          <th>${label('الإجمالي', 'Total')}</th><th>${label('حالة الفوترة', 'Billing status')}</th>
          <th>${label('الإجراء', 'Action')}</th>
        </tr></thead><tbody>${data.items.map(itemRow).join('')}</tbody></table></div>`
      : data ? `<p class="r34-empty">${label('ما في مهام منجزة للفوترة حالياً.', 'No completed tasks are available for billing.')}</p>` : '';
    const pages = data?.lastPage > 1 ? `<footer class="r34-actions">
      ${button('page', 'السابق', 'Previous', {value:data.page - 1, disabled:data.page <= 1})}
      <span><bdi>${ui.E(data.page)} / ${ui.E(data.lastPage)}</bdi></span>
      ${button('page', 'التالي', 'Next', {value:data.page + 1, disabled:data.page >= data.lastPage})}</footer>` : '';
    view.host.innerHTML = actions + status + list + pages;
  }

  function review(view, item) {
    view.selected = item;
    const lines = Array.isArray(item.lines) ? item.lines : [];
    view.host.innerHTML = `<section class="r34-card">
      <h3>${ui.E(item.title)}</h3>
      <p>${ui.E(item.customer)} · <bdi>${ui.E(item.sourceNo || item.taskNo || item.id)}</bdi></p>
      ${lines.length ? `<div class="r34-table-wrap"><table class="list-table"><thead><tr>
        <th>${label('الخدمة', 'Service')}</th><th>${label('الكمية', 'Quantity')}</th>
        <th>${label('سعر الوحدة', 'Unit price')}</th><th>${label('الخصم %', 'Discount %')}</th>
        <th>${label('الضريبة %', 'Tax %')}</th>
      </tr></thead><tbody>${lines.map(line => `<tr><td>${ui.E(line.name)}</td>
        <td>${ui.E(line.qty)}</td><td>${amount(line.price, item.currency)}</td>
        <td>${ui.E(line.discount ?? 0)}</td><td>${ui.E(line.tax ?? 0)}</td></tr>`).join('')}</tbody></table></div>` : ''}
      <p><strong>${label('الإجمالي', 'Total')}</strong> ${amount(item.total, item.currency)}</p>
      <p class="r34-note">${label('أكد إتمام البيع لإنشاء مسودة فاتورة من البيانات المحفوظة.', 'Confirm the sale to create an invoice draft from the saved details.')}</p>
      <div data-r34-error class="r34-error" role="alert"></div>
      <div class="r34-actions">
        ${button('confirm', 'تأكيد وإنشاء مسودة', 'Confirm and create draft', {primary: true})}
        ${button('cancel', 'رجوع', 'Back')}
      </div>
    </section>`;
    view.host.querySelector('[data-sales-task-billing-cancel]').focus();
  }

  async function load(view, page = 1) {
    if (view.loading || view.saving) return;
    view.loading = true;
    view.selected = null;
    view.data = null;
    paintList(view);
    try {
      const data = await ui.request(endpoint + '?page=' + page + '&perPage=25', {}, view.session);
      if (!current(view)) return;
      if (!Array.isArray(data?.items)) throw new Error('تعذّر تحميل مهام الفوترة.');
      view.data = data;
      view.loading = false;
      paintList(view);
    } catch (error) {
      if (!current(view)) return;
      view.loading = false;
      paintList(view);
      ui.error(view.dialog, error);
    }
  }

  async function confirm(view) {
    if (view.saving || !view.selected || !available()) return;
    const item = view.selected;
    view.saving = true;
    ui.busy(view.dialog, true);
    try {
      const body = {confirmSale: true};
      if (item.reviewKey) body.reviewKey = item.reviewKey;
      const result = await ui.request(endpoint + '/' + encodeURIComponent(item.id) + '/draft',
        {method: 'POST', body}, view.session);
      if (!current(view)) return;
      const invoice = result?.invoice;
      if (String(result?.taskId) !== String(item.id) || !invoice?.id || !invoice.number) {
        throw new Error('ردّ الحفظ غير مكتمل. حدّث القائمة للتحقق من الفاتورة.');
      }
      item.invoice = invoice;
      item.billingState = invoice.status === 'posted' ? 'invoiced' : 'draft';
      item.billingMessage = '';
      view.selected = null;
      ui.busy(view.dialog, false);
      paintList(view);
      const ar = result.created ? 'تم تأكيد البيع وحفظ مسودة الفاتورة' : 'الفاتورة مسجّلة مسبقاً';
      const en = result.created ? 'Sale confirmed and invoice draft saved' : 'Invoice already recorded';
      window.MoshUI19?.toast(ar + ' · ' + invoice.number, en + ' · ' + invoice.number);
    } catch (error) {
      if (current(view)) {
        ui.error(view.dialog, error);
        if (!view.host.querySelector('[data-sales-task-billing-refresh]')) {
          view.host.querySelector('.r34-actions').insertAdjacentHTML('beforeend', button('refresh', 'تحديث البيانات', 'Refresh data'));
        }
      }
    } finally {
      if (current(view)) ui.busy(view.dialog, false);
      view.saving = false;
    }
  }

  function open() {
    if (!available()) return false;
    if (active && current(active)) return true;
    const dialog = ui.dialog(dialogId, caption('فوترة مهام المبيعات', 'Sales Task Billing'), '');
    const view = {dialog, host: dialog.querySelector('.r34'), session: ui.snapshot()};
    active = view;
    dialog.onclick = event => {
      const action = event.target.closest('button');
      if (!action || !current(view) || view.saving || !available()) return;
      if (action.hasAttribute('data-sales-task-billing-refresh')) {
        void load(view, view.data?.page || 1);
      } else if (action.dataset.salesTaskBillingPage) {
        void load(view, Number(action.dataset.salesTaskBillingPage));
      } else if (action.dataset.salesTaskBillingReview) {
        const item = view.data.items.find(row => String(row.id) === action.dataset.salesTaskBillingReview);
        if (item?.billingState === 'ready') review(view, item);
      } else if (action.hasAttribute('data-sales-task-billing-confirm')) {
        void confirm(view);
      } else if (action.hasAttribute('data-sales-task-billing-cancel')) {
        const id = view.selected.id;
        view.selected = null;
        paintList(view);
        view.host.querySelector(`[data-sales-task-billing-review="${CSS.escape(String(id))}"]`)?.focus();
      }
    };
    void load(view);
    return true;
  }

  window.MoshSalesTaskBilling = {available, open};
})();
