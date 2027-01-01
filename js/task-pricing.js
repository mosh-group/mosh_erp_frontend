// Quotes keep their own prices. Package items are billed through the package.
(() => {
  'use strict';
  const U = window.Mosh34;
  const field = id => document.getElementById(id);
  const user = () => window.MoshApi?.user;
  const available = () => !!user()?.id && user().active !== false && !user().mustChange && user().canApproveTaskPricing === true;
  const canPropose = () => user()?.canSetTaskPrice === true && !window.MoshCustomerPackageTasks?.draft &&
    standaloneTaskSourceOrderId === null;
  const label = (ar,en) => window.MoshLanguage?.markup(ar,en) ?? U.E(ar);
  const caption = (ar,en) => window.MoshLanguage?.uiCaption(ar,en) ?? ar;
  const dialogId = 'taskPricingDialog';
  let view;

  // Keep decimal strings intact, including three-decimal currencies.
  function decimal(raw,currency) {
    if (!SALES_CATALOG_CURRENCIES.includes(currency)) return null;
    const value = String(raw ?? '').trim().replace(/[٠-٩۰-۹]/g,d => String(d.charCodeAt(0) & 15))
      .replace(/[\u061c\u200e\u200f]/g,'').replace('٫','.');
    const precision = currency === 'JOD' ? 3 : 2;
    const match = /^(\d+)(?:\.(\d{1,3}))?$/.exec(value);
    if (!match || (match[2]?.length || 0) > precision) return null;
    const whole = match[1].replace(/^0+(?=\d)/,'');
    const part = (match[2] || '').padEnd(precision,'0');
    if (Number(whole + part) >= 90000000000000) return null;
    return whole + '.' + part;
  }
  function syncCreation(reset = false) {
    const box = field('standaloneTaskPricing');
    if (!box) return;
    const amount = field('standalonePriceAmount'), currency = field('standalonePriceCurrency');
    const permitted = canPropose();
    if (permitted && !currency.options.length)
      currency.replaceChildren(...SALES_CATALOG_CURRENCIES.map(code => new Option(code,code)));
    if (reset || !permitted) { amount.value = ''; currency.value = 'USD'; }
    box.hidden = amount.disabled = currency.disabled = !permitted;
  }
  function proposal() {
    const fieldAmount = field('standalonePriceAmount');
    if (!canPropose() || !fieldAmount?.value.trim()) return null;
    const currency = field('standalonePriceCurrency').value;
    const amount = decimal(fieldAmount.value,currency);
    if (amount === null) {
      selectTaskCreatePanel('details');
      window.MoshValidation09?.report([[fieldAmount,'تحقّق من السعر وعدد المنازل العشرية للعملة المختارة.']]);
      fieldAmount.focus();
      return false;
    }
    return {amount,currency};
  }
  function current(v) {
    return v === view && v.dialog.open && available() && v.session.owner === U.owner() &&
      v.session.epoch === U.snapshot().epoch;
  }
  function clearView() {
    if (!view) return;
    const v = view;
    view = null;
    v.data = v.host.onclick = v.dialog.onclose = null;
    v.host.replaceChildren();
    if (v.dialog.open) U.close(dialogId);
  }
  function syncEntry() {
    if (view && !current(view)) clearView();
    const needsSetup = user()?.taskPricingNeedsExecutive === true;
    const host = document.querySelector('#employeeSpaceV11 .es11-header-tools');
    let button = field('taskPricingEntry');
    if (!host || (!available() && !needsSetup)) { button?.remove(); return; }
    if (!button) {
      button = document.createElement('button');
      button.type = 'button';
      button.id = 'taskPricingEntry';
      button.className = 'es11-button r35-ui-navigation';
      host.append(button);
      button.onclick = () => {
        if (available()) open();
        else if (user()?.taskPricingNeedsExecutive === true) window.MoshGovernance34?.openHierarchy();
      };
    }
    const text = available() ? ['اعتماد أسعار المهام','Approve task prices'] :
      ['حدّد المدير التنفيذي لاعتماد الأسعار','Set the executive director for pricing'];
    if (window.MoshLanguage) window.MoshLanguage.setText(button,...text);
    else button.textContent = text[0];
  }
  async function load(v,page = 1) {
    if (!current(v) || v.busy) return;
    v.busy = true;
    v.host.innerHTML = '<p role="status">'+label('جارٍ تحميل المهام…','Loading tasks…')+'</p>';
    try {
      const data = await U.request('/r34/task-pricing?page='+page+'&perPage=25',{cache:'no-store'},v.session);
      if (!current(v)) return;
      if (!Array.isArray(data?.items)) throw new Error('تعذّر قراءة قائمة الأسعار.');
      v.data = data;
      renderList(v);
    } catch (error) {
      if (!current(v)) return;
      v.host.innerHTML = U.B(caption('إعادة المحاولة','Retry'),'retry');
      v.host.querySelector('button').onclick = () => load(v,page);
      U.error(v.dialog,error);
    } finally { v.busy = false; }
  }
  function suggested(item) {
    return item.amount == null || item.amount === '' ? label('غير محدد','Not set')
      : '<bdi dir="ltr">'+U.E(item.amount)+' '+U.E(item.currency)+'</bdi>';
  }
  function parentTask(item) {
    const parts = [
      item.parentTaskNo && '<bdi data-mosh-record dir="ltr">'+U.E(item.parentTaskNo)+'</bdi>',
      item.parentTaskTitle && '<bdi data-mosh-record>'+U.E(item.parentTaskTitle)+'</bdi>'
    ].filter(Boolean);
    return parts.length ? '<div data-pricing-parent><small>'+label('المهمة الأم','Parent task')+' · '+
      parts.join(' · ')+'</small></div>' : '';
  }
  // Only the executive summary belongs here. Do not infer a sales price or
  // combine different currencies, even when the suggested price is missing.
  function purchases(item,detail=false) {
    const costs = item.purchaseCosts;
    if (!(costs?.count > 0)) return '';
    const heading = '<strong>'+label('مشتريات منفّذة','Completed purchases')+' · '+U.E(costs.count)+'</strong>';
    if (!detail) return '<div class="r34-note" data-pricing-purchases>'+heading+'</div>';
    const totals = (costs.totals || []).map(({amount,currency}) => {
      const [whole,part] = String(amount).split('.');
      const value = whole.replace(/\B(?=(\d{3})+(?!\d))/g,',') + (part === undefined ? '' : '.'+part);
      return '<bdi dir="ltr" data-mosh-record>'+U.E(value)+' '+U.E(currency)+'</bdi>';
    });
    const refs = (costs.references || []).map(ref => '<bdi dir="ltr" data-mosh-record>'+U.E(ref)+'</bdi>');
    return '<aside class="r34-note" data-pricing-purchases role="note" id="taskPricingPurchases">'+heading+
      '<div class="r34-actions">'+label('تكلفة الشراء حسب العملة','Purchase costs by currency')+' · '+totals.join(' · ')+'</div>'+
      (refs.length ? '<div class="r34-actions">'+label('أرقام طلبات الشراء','Purchase references')+' · '+refs.join(' · ')+'</div>' : '')+
      '</aside>';
  }
  function separateSubtasks(item) {
    const tasks = item.separateSubtasks;
    if (!tasks?.length) return '';
    const states = {
      pending:label('بانتظار التسعير','Awaiting pricing'),approved:label('سعر معتمد','Priced'),
      invoiced:label('تمت الفوترة','Invoiced'),free:label('مجانية','Free')
    };
    const lines = tasks.map(task=>'<li><bdi dir="ltr" data-mosh-record>'+U.E(task.taskNo)+'</bdi> · '+
      '<bdi data-mosh-record>'+U.E(task.title)+'</bdi> · '+(states[task.state] || '')+'</li>');
    return '<aside class="r34-note" data-pricing-separate role="note"><strong>'+
      label('أدخل سعر العمل الإضافي فقط. المهام الفرعية التالية تُسعّر بشكل مستقل.',
        'Enter only the additional work price. These subtasks are priced separately.')+
      '</strong><details><summary>'+label('عرض المهام الفرعية','View subtasks')+' ('+U.E(tasks.length)+
      ')</summary><ul>'+lines.join('')+'</ul></details></aside>';
  }
  function renderList(v) {
    const {items,page,lastPage,total} = v.data;
    const rows = items.map((item,index) => '<tr><td><strong data-mosh-record>'+U.E(item.title)+
      '</strong><div><bdi>'+U.E(item.taskNo || item.id)+'</bdi></div>'+parentTask(item)+purchases(item)+'</td><td data-mosh-record>'+U.E(item.customer)+
      '</td><td>'+suggested(item)+'</td><td>'+U.B(caption('مراجعة السعر','Review price'),'price',index,true)+'</td></tr>').join('');
    v.host.innerHTML = '<div class="r34-actions">'+U.B(caption('تحديث','Refresh'),'reload')+
      '<span>'+label('بانتظار الاعتماد','Pending approval')+' · '+U.E(total)+'</span></div>'+
      (rows ? '<div class="r34-table-wrap"><table class="list-table"><thead><tr><th>'+label('المهمة','Task')+
      '</th><th>'+label('العميل','Customer')+'</th><th>'+label('السعر المقترح','Proposed price')+
      '</th><th>'+label('الإجراء','Action')+'</th></tr></thead><tbody>'+rows+'</tbody></table></div>'
      : U.empty(caption('لا توجد أسعار بانتظار الاعتماد.','No prices awaiting approval.')))+
      (lastPage>1 ? '<footer class="r34-actions">'+(page>1?U.B(caption('السابق','Previous'),'prev'):'')+
        '<bdi>'+U.E(page)+' / '+U.E(lastPage)+'</bdi>'+(page<lastPage?U.B(caption('التالي','Next'),'next'):'')+'</footer>' : '');
    v.host.onclick = event => {
      const b = event.target.closest('[data-r34]');
      if (!b || !current(v) || v.busy) return;
      if (b.dataset.r34 === 'price') review(v,items[Number(b.dataset.id)]);
      else load(v,page + ({next:1,prev:-1}[b.dataset.r34] || 0));
    };
  }
  function review(v,item) {
    const currency = item.currency || 'USD', offered = item.amount != null && item.amount !== '';
    const request = {};
    v.host.onclick = null;
    v.host.innerHTML = '<form><h3 data-mosh-record>'+U.E(item.title)+'</h3><p><bdi>'+U.E(item.taskNo || item.id)+
      '</bdi> · <span data-mosh-record>'+U.E(item.customer)+'</span></p>'+parentTask(item)+purchases(item,true)+separateSubtasks(item)+
      '<p>'+label('السعر المقترح','Proposed price')+
      ' · '+suggested(item)+'</p><div class="r34-grid">'+
      U.field(caption('السعر النهائي','Final price'),'amount',item.amount ?? '','text','inputmode="decimal" dir="ltr" maxlength="18" required')+
      U.select(caption('العملة','Currency'),'currency',SALES_CATALOG_CURRENCIES.map(c=>[c,c]),currency,'dir="ltr" data-mosh-select-search="off" required')+
      '</div><label><span><input type="checkbox" name="free" style="width:auto"> '+
      label('مهمة مجانية بلا فاتورة','Free task without an invoice')+'</span></label>'+
      U.area(caption('سبب تعديل السعر أو الإعفاء','Reason for a price change or waiver'),'reason','','maxlength="1000" dir="auto"')+
      '<div data-r34-error class="r34-error" role="alert"></div><footer class="r34-actions">'+
      '<button class="r34-btn primary" type="submit">'+label('اعتماد وإرسال للمحاسبة','Approve and send to Accounting')+'</button>'+
      U.B(caption('رجوع','Back'),'back')+'</footer></form>';
    const form = v.host.querySelector('form'), f = form.elements;
    if (form.querySelector('#taskPricingPurchases')) f.amount.setAttribute('aria-describedby','taskPricingPurchases');
    const submit = form.querySelector('[type="submit"]');
    const difference = () => offered && (currency !== f.currency.value ||
      decimal(item.amount,currency) !== decimal(f.amount.value,f.currency.value));
    const adjust = () => {
      f.amount.disabled = f.free.checked;
      f.reason.required = f.free.checked || difference();
      f.reason.closest('label').hidden = !f.reason.required;
    };
    form.oninput = adjust;
    adjust();
    f.amount.focus();
    form.querySelector('[data-r34="back"]').onclick = () => load(v,v.data.page);
    form.onsubmit = async event => {
      event.preventDefault();
      if (!current(v) || v.busy || submit.disabled || !form.reportValidity()) return;
      const currency = f.currency.value, free = f.free.checked;
      const amount = free ? '0' : decimal(f.amount.value,currency);
      const reason = free || difference() ? f.reason.value.trim() : '';
      if (!free && !(Number(amount)>0)) {
        U.error(v.dialog,'اكتب سعراً موجباً بالعملة المختارة أو حدّد أن المهمة مجانية.');
        f.amount.focus();
        return;
      }
      if ((free || difference()) && !/[^\s\p{C}]/u.test(reason)) {
        U.error(v.dialog,'اكتب سبب تغيير السعر أو اعتماد المهمة مجاناً.');
        f.reason.focus();
        return;
      }
      v.busy = true;
      U.busy(v.dialog,true);
      let saved = false;
      try {
        const payload = {version:item.version,amount,currency,reason};
        if (typeof item.purchaseRevision === 'string') payload.purchaseRevision = item.purchaseRevision;
        const result = await U.commit(request,'/r34/tasks/'+encodeURIComponent(item.id)+'/approve-pricing',
          payload,'POST',v.session);
        if (!current(v)) return;
        if (String(result?.id)!==String(item.id) || result?.pricingStatus!==(free?'free':'approved'))
          throw new Error('لم يتأكد الاعتماد. ارجع إلى القائمة وحدّثها.');
        saved = true;
        window.MoshUI19.toast('اعتُمد السعر وأُرسلت المهمة للمحاسبة.','Price approved and task sent to Accounting.');
      } catch (error) {
        if (current(v)) U.error(v.dialog,error);
        if ([403,404,409].includes(error.status)) submit.dataset.stale = '1';
      } finally {
        v.busy = false;
        if (current(v)) {
          U.busy(v.dialog,false);
          if (submit.dataset.stale) submit.disabled = true;
          if (saved) void load(v,v.data.page);
        }
      }
    };
  }
  function open() {
    if (!available() || field(dialogId)?.open) return;
    const dialog = U.dialog(dialogId,caption('اعتماد أسعار المهام','Approve task prices'),'');
    view = {dialog,host:dialog.querySelector('.r34'),session:U.snapshot()};
    dialog.onclose = () => {
      if (!dialog.open && view?.dialog===dialog) clearView();
    };
    void load(view);
  }
  window.MoshTaskPricing = {open,available,syncCreation,proposal,decimal};
  for (const name of ['mosh:ui-ready','mosh:page-mounted','mosh:refreshed','mosh:permissions-applied']) {
    document.addEventListener(name,() => {syncEntry(); syncCreation();});
  }
  for (const name of ['mosh:logout-complete','mosh:session-expired','mosh:account-changed']) document.addEventListener(name,() => {
    field('taskPricingEntry')?.remove();
    syncCreation(true);
    clearView();
  });
})();
