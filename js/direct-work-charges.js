// Executive pricing and Accounting receipts are separate from regular task workflows.
(() => {
  'use strict';
  const U = window.Mosh34;
  const dialogId = 'directWorkChargesDialog', path = '/direct-work-charges';
  const label = (ar,en) => window.MoshLanguage?.markup(ar,en) ?? U.E(ar);
  const caption = (ar,en) => window.MoshLanguage?.uiCaption(ar,en) ?? ar;
  const entries = {
    pricing:{id:'directWorkPricingEntry',title:['تسعير المهام الجانبية','Price side tasks']},
    accounting:{id:'directWorkAccountingEntry',title:['بنود المهام الجانبية','Side task charges']}
  };
  const allowed = stage => stage === 'pricing' ? window.MoshApi?.user?.canApproveTaskPricing === true :
    window.MoshApi?.user?.canBillApprovedTasks === true;
  let view;

  function current(v) {
    return v === view && v.dialog.open && allowed(v.stage) &&
      v.session.owner === U.owner() && v.session.epoch === U.snapshot().epoch;
  }
  function syncEntries() {
    if (view?.dialog.open && !current(view)) U.close(dialogId);
    const host = document.querySelector('#employeeSpaceV11 .es11-header-tools');
    for (const [stage,entry] of Object.entries(entries)) {
      const existing = document.getElementById(entry.id);
      if (!host || !allowed(stage)) { existing?.remove(); continue; }
      if (existing) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'es11-button r35-ui-navigation';
      button.id = entry.id;
      button.setAttribute('aria-haspopup','dialog');
      button.innerHTML = label(...entry.title);
      button.onclick = () => open(stage);
      host.append(button);
    }
  }
  function open(stage) {
    if (!allowed(stage) || document.getElementById(dialogId)?.open) return;
    const dialog = U.dialog(dialogId,caption(...entries[stage].title),'');
    const v = view = {dialog,stage,host:dialog.querySelector('.r34'),session:U.snapshot()};
    dialog.onclose = () => {
      if (dialog.open || view !== v) return;
      v.host.replaceChildren();
      dialog.onclose = view = null;
    };
    void load(v);
  }
  async function load(v,stage = v.stage,page = 1,notice) {
    if (!current(v) || v.busy || !allowed(stage)) return;
    v.stage = stage;
    v.busy = true;
    v.host.innerHTML = '<p role="status">'+label('جارٍ تحميل المهام الجانبية…','Loading side tasks…')+'</p>';
    try {
      const data = await U.request(path+'?stage='+stage+'&page='+page,{cache:'no-store'},v.session);
      if (!current(v)) return;
      if (!Array.isArray(data?.items)) throw new Error('تعذّر تحميل المهام الجانبية.');
      v.data = data;
      list(v,notice);
    } catch (error) {
      if (!current(v)) return;
      v.host.innerHTML = U.B(caption('إعادة المحاولة','Retry'),'retry');
      v.host.querySelector('button').onclick = () => load(v,stage,page);
      U.error(v.dialog,error);
    } finally { v.busy = false; }
  }
  function details(item) {
    return '<div class="dwr-charge"><strong data-mosh-record>'+U.E(item.customer)+'</strong>'+
      (item.amount == null ? '' : '<bdi dir="ltr">'+U.E(item.amount)+' '+U.E(item.currency)+'</bdi>')+'</div>'+
      window.MoshDirectWorkReview.details(item)+
      '<div>'+label('اعتمد المهمة الجانبية','Approved by')+' · <bdi data-mosh-record>'+U.E(item.reviewer)+'</bdi></div>'+
      (item.receivedAt ? '<div>'+label('استلم البند','Received by')+' · <bdi data-mosh-record>'+U.E(item.receivedBy)+
        '</bdi> · <bdi>'+U.E(U.stamp(item.receivedAt))+'</bdi></div>' : '');
  }
  function list(v,notice) {
    const {items,total,page,lastPage} = v.data;
    const pricing = v.stage === 'pricing', received = v.stage === 'received';
    const rows = items.map((item,i) => '<section class="r34-card dwr-item"><div>'+details(item)+'</div>'+
      (received ? '' : U.B(pricing ? caption('تحديد السعر','Set price') :
        caption('تأكيد استلام البند','Confirm receipt'),pricing?'price':'receive',i,true))+'</section>').join('');
    v.host.innerHTML = (notice ? '<div class="r34-note" role="status">'+label(...notice)+'</div>' : '')+
      '<div class="r34-actions dwr-tabs">'+(pricing ? '' : U.B(caption('بانتظار الاستلام','Pending receipt'),'accounting')+
        U.B(caption('مستلمة','Received'),'received'))+U.B(caption('تحديث','Refresh'),'reload')+
        '<span>'+label('العدد','Total')+' · '+U.E(total)+'</span></div>'+
      (!pricing && !received ? '<p>'+label('الاستلام يسجّل البند لدى المحاسبة دون إصدار فاتورة تلقائياً.',
        'Confirming receipt records the item in Accounting without issuing an invoice.')+'</p>' : '')+
      '<div data-r34-error class="r34-error" role="alert"></div>'+
      (rows || U.empty(caption('لا توجد بنود هنا.','No items here.')))+
      (lastPage > 1 ? '<div class="r34-actions">'+(page>1?U.B(caption('السابق','Previous'),'prev'):'')+
        '<bdi>'+U.E(page)+' / '+U.E(lastPage)+'</bdi>'+(page<lastPage?U.B(caption('التالي','Next'),'next'):'')+'</div>' : '');
    if (!pricing) {
      for (const stage of ['accounting','received']) {
        const tab = v.host.querySelector('[data-r34="'+stage+'"]');
        tab.setAttribute('aria-pressed',String(stage===v.stage));
        tab.onclick = () => {if (stage!==v.stage) void load(v,stage);};
      }
    }
    const offset = {prev:-1,next:1,reload:0};
    for (const button of v.host.querySelectorAll('button[data-r34]')) {
      const action = button.dataset.r34, item = items[button.dataset.id];
      if (Object.hasOwn(offset,action)) button.onclick = () => load(v,v.stage,page+offset[action]);
      if (action === 'price') button.onclick = () => price(v,item);
      if (action === 'receive') {
        const request = {};
        button.onclick = () => save(v,request,{id:item.id},'received');
      }
    }
  }
  function price(v,item) {
    if (!current(v) || v.busy) return;
    v.host.innerHTML = '<div class="r34-card">'+details(item)+'</div><form><div class="r34-grid">'+
      U.field(caption('السعر','Price'),'amount','','text','inputmode="decimal" dir="ltr" maxlength="18" required')+
      U.select(caption('العملة','Currency'),'currency',SALES_CATALOG_CURRENCIES.map(c=>[c,c]),'USD',
        'dir="ltr" data-mosh-select-search="off" required')+'</div>'+
      '<div class="r34-error" data-amount-error role="status"></div>'+
      '<p>'+label('أدخل صفراً للمهمة الجانبية المجانية ووضّح السبب. تُرسل البنود المدفوعة إلى المحاسبة.',
        'Enter zero and give a reason for a free side task. Priced items go to Accounting.')+'</p>'+
      U.area(caption('سبب الإعفاء','Reason for waiver'),'reason','','maxlength="500" dir="auto"')+
      '<div data-r34-error class="r34-error" role="alert"></div><footer class="r34-actions">'+
      '<button class="r34-btn primary" type="submit"></button>'+U.B(caption('رجوع','Back'),'back')+'</footer></form>';
    const form = v.host.querySelector('form'), {amount,currency,reason} = form.elements;
    const submit = form.querySelector('[type=submit]');
    const value = () => window.MoshTaskPricing.decimal(amount.value,currency.value);
    const request = {};
    function adjust() {
      const text = value(), free = text != null && Number(text) === 0;
      form.querySelector('[data-amount-error]').innerHTML = text == null && amount.value.trim() ?
        label('تحقّق من السعر وعدد المنازل العشرية للعملة المختارة.','Check the price and decimal places for the selected currency.') : '';
      reason.required = free;
      reason.closest('label').hidden = reason.disabled = !free;
      submit.innerHTML = free ? label('اعتماد مجاناً','Approve as free') :
        label('اعتماد وإرسال للمحاسبة','Approve and send to Accounting');
      submit.disabled = text == null || (free && !/[^\s\p{C}]/u.test(reason.value));
    }
    form.oninput = adjust;
    adjust();
    amount.focus();
    form.querySelector('[data-r34="back"]').onclick = () => list(v);
    form.onsubmit = event => {
      event.preventDefault();
      if (!current(v) || v.busy || !form.reportValidity()) return;
      adjust();
      if (submit.disabled) return;
      const body = {id:item.id,amount:value(),currency:currency.value};
      if (reason.required) body.reason = reason.value.trim();
      void save(v,request,body,reason.required?'free':'priced');
    };
  }
  async function save(v,request,body,status) {
    if (!current(v) || v.busy) return;
    const action = status === 'received' ? '/receive' : '/price';
    v.busy = true;
    U.busy(v.dialog,true);
    try {
      const result = await U.commit(request,path+action,body,'POST',v.session);
      if (String(result?.id) !== String(body.id) || result?.status !== status)
        throw new Error('تعذّر تأكيد الحفظ. حدّث القائمة.');
    } catch (error) {
      if (current(v)) U.error(v.dialog,error);
      return;
    } finally {
      v.busy = false;
      if (current(v)) U.busy(v.dialog,false);
    }
    if (!current(v)) return;
    const notice = status === 'received' ? ['تم استلام البند.','Item received.'] :
      status === 'free' ? ['اعتُمدت المهمة الجانبية مجاناً.','Side task approved as free.'] :
        ['أُرسل البند إلى المحاسبة.','Item sent to Accounting.'];
    const page = v.data.items.length === 1 ? Math.max(v.data.page-1,1) : v.data.page;
    await load(v,v.stage,page,notice);
  }
  for (const name of ['mosh:ui-ready','mosh:page-mounted','mosh:refreshed','mosh:permissions-applied']) {
    document.addEventListener(name,syncEntries);
  }
  for (const name of ['mosh:logout-complete','mosh:session-expired']) {
    document.addEventListener(name,() => {
      for (const entry of Object.values(entries)) document.getElementById(entry.id)?.remove();
    });
  }
})();
