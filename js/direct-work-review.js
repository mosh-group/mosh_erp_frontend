// The existing notifications poll carries only the current manager's pending count.
// Load work details and registered customers on demand, scoped to this session.
(() => {
  'use strict';
  const U = window.Mosh34;
  const dialogId = 'directWorkReviewDialog', entryId = 'directWorkReviewEntry';
  const path = '/direct-work-reviews';
  const label = (ar,en) => window.MoshLanguage?.markup(ar,en) ?? U.E(ar);
  const caption = (ar,en) => window.MoshLanguage?.uiCaption(ar,en) ?? ar;
  const record = value => '<bdi data-mosh-record>'+U.E(value)+'</bdi>';
  const sameSession = s => s?.owner && s.owner === U.owner() && s.epoch === U.snapshot().epoch;
  let pending, view;

  function current(v) {
    return v === view && v.dialog.open && sameSession(v.session);
  }
  function syncEntry() {
    if (view?.dialog.open && !current(view)) U.close(dialogId);
    const host = document.querySelector('#employeeSpaceV11 .es11-header-tools');
    let button = document.getElementById(entryId);
    if (!host || !sameSession(pending) || !pending.count) { button?.remove(); return; }
    if (!button) {
      button = document.createElement('button');
      button.type = 'button';
      button.id = entryId;
      button.className = 'es11-button r35-ui-navigation';
      button.setAttribute('aria-haspopup','dialog');
      button.onclick = open;
      host.append(button);
    }
    if (button.dataset.count === String(pending.count)) return;
    button.dataset.count = pending.count;
    button.innerHTML = label('مراجعة المهام الجانبية','Review side tasks')+
      '<bdi>'+pending.count+'</bdi>';
  }
  function setCount(count) {
    pending = Number.isSafeInteger(count) && count > 0 ? {...U.snapshot(),count} : null;
    syncEntry();
  }
  function open() {
    if (!sameSession(pending) || document.getElementById(dialogId)?.open) return;
    const dialog = U.dialog(dialogId,caption('مراجعة المهام الجانبية','Review side tasks'),'');
    const v = view = {dialog,host:dialog.querySelector('.r34'),session:U.snapshot()};
    dialog.onclose = () => {
      if (dialog.open || view !== v) return;
      v.cancelSearch?.();
      v.host.replaceChildren();
      dialog.onclose = view = null;
    };
    void load(v);
  }
  async function load(v,notice) {
    if (!current(v) || v.busy) return;
    v.cancelSearch?.();
    v.busy = true;
    v.host.innerHTML = '<p role="status">'+label('جارٍ تحميل الطلبات…','Loading requests…')+'</p>';
    try {
      const data = await U.request(path,{cache:'no-store'},v.session);
      if (!current(v)) return;
      if (!Array.isArray(data?.reviews)) throw new Error('تعذّر تحميل الطلبات.');
      v.items = data.reviews;
      setCount(data.count ?? v.items.length);
      list(v,notice);
    } catch (error) {
      if (!current(v)) return;
      v.host.innerHTML = U.B(caption('إعادة المحاولة','Retry'),'retry');
      v.host.querySelector('button').onclick = () => load(v);
      U.error(v.dialog,error);
    } finally { v.busy = false; }
  }
  function stamp(date) {
    if (!Number.isFinite(date.getTime())) return '—';
    return date.toLocaleString(window.MoshLanguage?.locale('ar-SY') || 'ar-SY',{
      timeZone:window.MOSH_COMPANY_TIME_ZONE || 'Asia/Damascus', dateStyle:'short',timeStyle:'short'
    });
  }
  function details(item) {
    const start = new Date(Number(item.startedAt) || item.startedAt);
    const end = new Date(Number(item.endedAt) || item.endedAt);
    return '<div class="dwr-heading"><strong>'+record(item.employeeName)+'</strong> · '+record(item.department)+'</div>'+
      '<div class="r34-muted">'+label('من','From')+' '+record(stamp(start))+
      ' '+label('إلى','to')+' '+record(stamp(end))+
      ' · '+label('المدة','Duration')+' '+record(window.MoshWorkdayModel50.duration(item.durationMs??(end-start)))+'</div>'+
      '<p class="dwr-description">'+record(item.description)+'</p>'+
      '<div>'+label('بتكليف من','Assigned by')+' · '+record(item.assignedBy)+'</div>';
  }
  function list(v,notice) {
    v.cancelSearch?.();
    v.host.innerHTML = (notice ? '<div class="r34-note" role="status">'+label(...notice)+'</div>' : '')+
      '<div class="r34-actions">'+U.B(caption('تحديث','Refresh'),'reload')+'</div>'+
      (v.items.length ? v.items.map((item,i) => '<section class="r34-card dwr-item"><div>'+details(item)+'</div>'+
        U.B(caption('مراجعة','Review'),'review',i,true)+'</section>').join('') :
        U.empty(caption('لا توجد طلبات بانتظار المراجعة.','No pending reviews.')));
    v.host.querySelector('[data-r34="reload"]').onclick = () => load(v);
    for (const button of v.host.querySelectorAll('[data-r34="review"]')) {
      button.onclick = () => review(v,v.items[button.dataset.id]);
    }
  }

  function review(v,item) {
    if (!current(v) || v.busy) return;
    v.host.innerHTML = '<div class="r34-card">'+details(item)+'</div><form>'+
      '<div class="dwr-approval"><p>'+label('بعد موافقتك، يحدّد المدير التنفيذي سعر المهمة الجانبية. إذا كانت مدفوعة، تصل إلى المحاسبة كبند جانبي.',
        'Approval sends the side task to the executive director for pricing. Priced side tasks go to Accounting as separate items.')+'</p>'+
      U.field(caption('ابحث عن عميل مسجّل بحرفين على الأقل','Search registered customers with at least two characters'),
        'customer','','search','dir="auto" autocomplete="off" maxlength="200"')+
      '<div class="dwr-results" role="status"></div></div>'+
      U.area(caption('سبب الحفظ دون فوترة','Reason for saving without billing'),'reason','','maxlength="500" dir="auto"')+
      '<div data-r34-error class="r34-error" role="alert"></div><footer class="r34-actions">'+
      '<button class="r34-btn primary" type="submit" disabled></button>'+
      U.B(caption('حفظ دون فوترة','Save without billing'),'reject')+
      U.B(caption('رجوع','Back'),'back')+'</footer></form>';
    const form = v.host.querySelector('form'), {customer,reason} = form.elements;
    const approval = form.querySelector('.dwr-approval'), results = form.querySelector('.dwr-results');
    const submit = form.querySelector('[type=submit]'), reject = form.querySelector('[data-r34="reject"]');
    let timer, controller, selected, rejecting = false;
    v.cancelSearch = () => { clearTimeout(timer); controller?.abort(); };
    const valid = () => rejecting ? /[^\s\p{C}]/u.test(reason.value) : !!selected;
    const update = () => {submit.disabled = !valid();};
    function mode(isReject) {
      v.cancelSearch();
      rejecting = isReject;
      approval.hidden = customer.disabled = reject.hidden = rejecting;
      reason.closest('label').hidden = reason.disabled = !rejecting;
      reason.required = rejecting;
      submit.innerHTML = rejecting ? label('تأكيد الحفظ دون فوترة','Confirm without billing') :
        label('اعتماد المهمة الجانبية','Approve side task');
      results.replaceChildren();
      update();
      (rejecting ? reason : customer).focus();
    }
    function search() {
      v.cancelSearch();
      selected = null;
      update();
      const query = customer.value.trim();
      results.replaceChildren();
      if (Array.from(query).length < 2) return;
      const signal = (controller = new AbortController()).signal;
      results.innerHTML = label('جارٍ البحث…','Searching…');
      timer = setTimeout(async () => {
        try {
          const data = await U.request(path+'/customers?q='+encodeURIComponent(query),{signal,cache:'no-store'},v.session);
          if (!current(v) || signal.aborted) return;
          const matches = data.customers.filter(c => c.id && c.name);
          if (!matches.length) {
            results.innerHTML = label('لا يوجد عميل مطابق. جرّب اسماً آخر.','No matching customer. Try another name.');
            return;
          }
          results.replaceChildren(...matches.map(match => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'r34-btn';
            button.innerHTML = record(match.name);
            button.onclick = () => {
              selected = match;
              customer.value = match.name;
              results.innerHTML = label('العميل المحدد','Selected customer')+' · '+record(match.name);
              update();
              submit.focus();
            };
            return button;
          }));
        } catch (error) {
          if (!current(v) || signal.aborted) return;
          results.innerHTML = U.B(caption('إعادة البحث','Retry search'),'retry');
          results.querySelector('button').onclick = search;
          U.error(v.dialog,error);
        }
      },300);
    }
    mode(false);
    customer.oninput = search;
    customer.onkeydown = event => { if (event.key === 'Enter') event.preventDefault(); };
    reason.oninput = update;
    reject.onclick = () => mode(true);
    form.querySelector('[data-r34="back"]').onclick = () => {
      if (!rejecting) return list(v);
      mode(false);
      if (!selected) search();
    };
    const request = {};
    form.onsubmit = async event => {
      event.preventDefault();
      if (!current(v) || v.busy || submit.disabled || !valid() || !form.reportValidity()) return;
      const body = rejecting ? {id:item.id,decision:'reject',reason:reason.value.trim()} :
        {id:item.id,decision:'approve',customerId:selected.id};
      v.busy = true;
      U.busy(v.dialog,true);
      try {
        const result = await U.commit(request,path+'/resolve',body,'POST',v.session);
        if (String(result?.id) !== String(item.id) || result?.decision !== body.decision)
          throw new Error('لم تتأكد نتيجة المراجعة. حدّث القائمة.');
      } catch (error) {
        if (current(v)) {
          U.error(v.dialog,error);
          if ([403,404,409].includes(error.status)) {
            form.querySelector('footer').innerHTML = U.B(caption('تحديث الطلبات','Reload requests'),'reload');
            form.querySelector('[data-r34="reload"]').onclick = () => load(v);
          }
        }
        return;
      } finally {
        v.busy = false;
        if (current(v)) U.busy(v.dialog,false);
      }
      if (!current(v)) return;
      const notice = rejecting ? ['حُفظت المهمة الجانبية دون فوترة.','Side task saved without billing.'] :
        ['تم اعتماد المهمة الجانبية.','Side task approved.'];
      if (pending?.count > 1 || v.items.length > 1) return load(v,notice);
      setCount(0);
      U.close(dialogId);
      window.MoshUI19.toast(...notice);
    };
  }

  window.MoshDirectWorkReview = {setCount,details};
  for (const name of ['mosh:ui-ready','mosh:page-mounted','mosh:refreshed','mosh:permissions-applied']) {
    document.addEventListener(name,syncEntry);
  }
  for (const name of ['mosh:logout-complete','mosh:session-expired']) {
    document.addEventListener(name,() => setCount(0));
  }
})();
