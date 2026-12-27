/* Internal publishing ledger. The server owns balances and validates every debit. */
(() => {
  'use strict';
  const ui=window.Mosh34, {E}=ui, path='/publishing-payment-cards';
  const tr=(ar,en)=>document.documentElement.lang==='en'?en:ar;
  const user=()=>window.MoshApi?.user;
  const available=report=>!!ui.owner() && (report?user()?.canViewPublishingCards:user()?.canManagePublishingCards)===true;
  const dayFormat=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Damascus',year:'numeric',month:'2-digit',day:'2-digit'});
  const {money,affected}=window.MoshCardReserves;
  const statement=window.MoshCardStatement;
  const codes=['USD','SYP','EUR','AED','SAR','LBP','JOD','TRY','EGP'];
  const digits=s=>s.trim().replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)&15)).replace(/٫/g,'.');
  function parseUnits(s,places=2) {
    const n=digits(s);
    if (!/^\d{1,12}(?:\.\d{1,6})?$/.test(n)) return null;
    const [whole,fraction='']=n.split('.');
    if (fraction.length>places) return null;
    const result=Number(whole+fraction.padEnd(places,'0'));
    return Number.isSafeInteger(result)&&result<=99999999999999?result:null;
  }
  const charge=(value,bps)=>Number((BigInt(value)*BigInt(bps)+5000n)/10000n);
  function equivalent(amount,rate) {
    if (!rate||amount==null) return '';
    const r=BigInt(rate),usd=(BigInt(amount)*100000n+r/2n)/r;
    return `<span class="pc-equiv"><bdi dir="ltr">≈ ${money(usd,'USD')}</bdi></span>`;
  }
  const exchange=rate=>`<bdi dir="ltr" data-mosh-record>1 USD = ${rate/1e6} JOD</bdi>`;
  const pendingLabel=()=>tr('بانتظار الرصيد الافتتاحي','Opening balance pending');
  const record=s=>`<bdi data-mosh-record dir="auto">${E(s)}</bdi>`;
  const icons={
    card:'M3 5h18v14H3zM3 10h18M7 15h3',
    deposit:'M12 4v12m-5-5 5 5 5-5M4 16v4h16v-4',
    expense:'M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4',
    rate:'M5 19 19 5M10 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0M20 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    print:'M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6zM17 11h1',
    report:'M5 3h14v18H5zM9 8h6M9 12h6M9 16h3',
    add:'M12 5v14M5 12h14',back:'M4 12h16m-6-6 6 6-6 6',close:'M6 6l12 12M6 18 18 6',
    refresh:'M20 5v6h-6M4 19v-6h6M5 8a8 8 0 0 1 15 3M4 13a8 8 0 0 0 15 3'
  };
  const icon=k=>icons[k]?`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[k]}"/></svg>`:'';
  const btn=(k,label,style='')=>`<button class="r35-ui-navigation ${style}" data-pc="${k}" type="button" aria-label="${E(label)}" title="${E(label)}">${icon(k)}${style==='pc-icon'?'':label}</button>`;
  const dialog=document.createElement('dialog');
  dialog.id='publishingCardsDialog';
  dialog.setAttribute('aria-labelledby','pcTitle');
  document.body.append(dialog);
  const $=sel=>dialog.querySelector(sel);
  let view=null;
  function active(v) {
    try {ui.guard(v.session);return view===v && dialog.open && available(v.readOnly);}
    catch {return false;}
  }
  function clear() {
    view?.read?.abort();
    document.querySelector('iframe.pc-paper')?.remove();
    view=null;
    dialog.close();
    dialog.replaceChildren();
    dialog.removeAttribute('aria-busy');
  }
  function layout(v,title,content,back=false) {
    dialog.dir=tr('rtl','ltr');
    dialog.dataset.screen=v.screen;
    dialog.innerHTML=`<header class="pc-header">
      ${back?btn('back',tr('رجوع','Back'),'pc-icon'):icon('card')}
      <h2 id="pcTitle" tabindex="-1">${title}</h2>
      ${v.screen==='form'?'':btn('refresh',tr('تحديث','Refresh'),'pc-icon')}
      ${btn('close',tr('إغلاق','Close'),'pc-icon')}</header>
      <div class="pc-body">${content}</div>`;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop=0;
    $('#pcTitle').focus({preventScroll:true});
  }
  async function open(readOnly=false) {
    if (!available(readOnly)||view?.saving) return;
    clear();
    const v=view={readOnly,session:ui.snapshot(),screen:readOnly?'report':'main',cards:[],card:null,from:'',to:'',filter:'all',customerKey:''};
    await load(v);
  }
  async function load(v,id=v.card?.id,refresh=true) {
    v.read?.abort();
    const read=v.read=new AbortController();
    const get=url=>ui.request(url,{cache:'no-store',signal:read.signal},v.session);
    const title=v.screen==='report'?tr('تقرير بطاقات الدفع','Payment card report'):tr('بطاقات الدفع','Payment cards');
    layout(v,title,`<p role="status">${tr('جارٍ تحميل البطاقات…','Loading cards…')}</p>`);
    try {
      if (refresh) {
        const list=await get(path);
        if (!active(v)||v.read!==read) return;
        if (!Array.isArray(list?.cards)||(!v.readOnly&&list.canManage!==true)) throw new Error(tr('تعذّر فتح البطاقات.','Unable to open cards.'));
        v.cards=list.cards;
      }
      const selected=v.cards.find(c=>c.id===id)||v.cards[0];
      const card=selected?await get(path+'/'+encodeURIComponent(selected.id)):null;
      if (!active(v)||v.read!==read) return;
      if (selected&&(!Array.isArray(card?.entries)||card.id!==selected.id)) throw new Error(tr('تعذّر تحميل البطاقة.','Unable to load card.'));
      if (v.card?.id!==card?.id) {
        v.filter='all';
        v.customerKey='';
      }
      v.card=card;
      render(v);
    } catch(e) {
      if (!active(v)||v.read!==read) return;
      v.card=null;v.cards=[];
      layout(v,title,`<p role="alert">${E(e.message)}</p>`,v.screen==='report'&&!v.readOnly);
    }
  }

  function identity(card) {
    return `<article class="pc-plastic">
      <div class="pc-bank">${record(card.bank)}<span class="pc-chip" aria-hidden="true"></span></div>
      <bdi class="pc-digits" dir="ltr" data-mosh-record>••••  ••••  ••••  ${E(card.last4)}</bdi>
      <div class="pc-funds"><span>${tr('الرصيد المتبقي','Remaining balance')}</span>
        ${card.openingPending?`<strong class="pc-pending">${pendingLabel()}</strong>`:
          `<span class="pc-remaining"><strong data-pc-balance>${money(card.balanceCents,card.currency)}</strong>${equivalent(card.balanceCents,card.usdRateMicros)}</span>`}</div>
    </article>`;
  }
  function reserves(c) {
    if (c.openingPending) return '';
    const rows=c.allocations||[],available=c.availableCents??c.balanceCents;
    const total=(n,title)=>`<div>${title}<strong>${money(n,c.currency)}</strong>${n>=0?equivalent(n,c.usdRateMicros):''}</div>`;
    return `<section class="pc-breakdown"><div class="pc-split">
      ${total(c.reservedCents||0,tr('مخصّصات العملاء','Customer reserves'))}
      ${total(Math.max(0,available),tr('المتاح للشركة','Available to company'))}</div>
      ${available<0?`<p class="pc-debit">${tr('المبلغ اللازم لتغطية المخصّصات','Amount needed to cover reserves')} ${money(-available,c.currency)}</p>`:''}
      ${rows.length?`<details><summary>${tr('رصيد كل عميل','Reserves by customer')} (${rows.length})</summary>
        <div class="pc-clients">${affected(rows,c.currency)}</div></details>`:''}</section>`;
  }

  function reportFilters() {
    const choices=[['all',tr('كل الحركات','All transactions')],['funding',tr('تمويل العملاء','Customer funding')],
      ['expense',tr('مشتريات عامة','General purchases')]];
    return `<div class="pc-filters">
      <div class="pc-kinds" role="group" aria-label="${tr('نوع الحركة','Transaction type')}">
        ${choices.map(([k,label])=>`<button type="button" class="r35-ui-navigation" data-pc-filter="${k}">${label}</button>`).join('')}
      </div>
      <label><span>${tr('العميل','Customer')}</span><select name="fundedCustomer" aria-label="${tr('العميل الذي تم تمويله','Funded customer')}"></select></label>
    </div>`;
  }
  function showCustomers(v) {
    const select=$('[name=fundedCustomer]');
    const caption=v.filter==='funding'?tr('كل العملاء','All customers'):tr('اختر عميلاً لعرض تمويلاته','Select customer to view funding');
    select.replaceChildren(new Option(caption,''));
    for (const [key,label] of v.statement.customers) {
      const opt=new Option(label,key);
      opt.dataset.moshRecord='';
      select.add(opt);
    }
    select.value=v.customerKey;
    select.disabled=select.options.length<2;
    if (select.disabled) select.options[0].text=tr('لا يوجد تمويل في الفترة','No funding in this period');
  }

  function render(v,message='') {
    const report=v.screen==='report', c=v.card;
    const heading=report?tr('تقرير بطاقات الدفع','Payment card report'):tr('بطاقات الدفع','Payment cards');
    const add=report?'':btn('add',tr('إضافة بطاقة','Add card'),'pc-gold');
    if (!c) {
      layout(v,heading,`<section class="pc-empty">${icon('card')}<h3>${tr('لا توجد بطاقات دفع','No payment cards yet')}</h3>${add}</section>`);
      return;
    }
    const options=v.cards.map(item=>`<option data-mosh-record value="${E(item.id)}" ${item.id===c.id?'selected':''}>${E(item.bank)} · \u2066•••• ${E(item.last4)} · ${E(item.currency)}\u2069</option>`).join('');
    const tools=`<div class="pc-tools"><select data-mosh-select-search="off" name="card" aria-label="${tr('بطاقة الدفع','Payment card')}">${options}</select>${add}</div>`;
    const panel=report?`<div class="pc-period">
      <label>${tr('من','From')}<input name="from" type="date" value="${E(v.from)}"></label>
      <label>${tr('إلى','To')}<input name="to" type="date" value="${E(v.to)}"></label>
      ${btn('reset',tr('كل الفترات','All dates'))}
      ${btn('print',tr('طباعة التقرير','Print report'),'pc-gold')}</div>
      ${reportFilters()}
      ${c.openingPending?`<p role="status" class="pc-pending">${pendingLabel()}</p>`:''}<div id="pcTotals" aria-live="polite"></div><div id="pcClosing"></div>`:
      `<div class="pc-overview">${identity(c)}
        <div class="pc-actions">
          ${c.openingPending?`<div class="pc-summary">${importSummary(c.history,c.currency)}</div>
            ${btn('opening',tr('إدخال الرصيد الافتتاحي','Set opening balance'),'pc-gold')}`:
            `<div class="pc-rate"><span>${tr('عمولة الدفع','Payment fee')} <bdi dir="ltr" data-mosh-record>${c.feeBps/100}%</bdi></span>
              ${btn('rate',tr('تعديل العمولة','Change fee'))}</div>
            ${c.usdRateMicros?`<div class="pc-rate"><span>${exchange(c.usdRateMicros)}</span>
              ${btn('exchange',tr('تعديل سعر الصرف','Change rate'))}</div>`:''}
            <div class="pc-two pc-controls">
              ${btn('transfer',tr('حوالة عميل','Customer transfer'),'pc-credit')+btn('funding',tr('تمويل عميل','Customer funding'))}
              ${btn('deposit',tr('إيداع','Deposit'))+btn('expense',tr('تسجيل مصروف','Record expense'))}
            </div>`}
          ${btn('report',tr('تقرير البطاقة','Card report'))}
        </div></div>${reserves(c)}`;
    layout(v,heading,tools+(message?`<p role="status" class="pc-credit">${E(message)}</p>`:'')+panel+
      '<section id="pcLedger"></section>',report&&!v.readOnly);
    $('[name=card]').onchange=e=>void load(v,e.target.value,false);
    if (report) {
      for (const button of dialog.querySelectorAll('[data-pc-filter]')) {
        button.onclick=()=>{
          v.filter=button.dataset.pcFilter;
          v.customerKey='';
          history(v);
        };
      }
      $('[name=fundedCustomer]').onchange=e=>{
        v.customerKey=e.target.value;
        v.filter='funding';
        history(v);
      };
      for (const name of ['from','to']) {
        $('[name='+name+']').onchange=e=>{v[name]=e.target.value;history(v);};
      }
    }
    history(v);
  }

  // Entries are newest first. Use the posting day in Damascus, including both boundaries.
  function history(v) {
    const report=v.screen==='report', c=v.card, root=$('#pcLedger');
    const from=report?v.from:'',to=report?v.to:'';
    if (report) {
      $('[data-pc=print]').disabled=true;
      $('#pcClosing').replaceChildren();
      v.statement=null;
      for (const button of dialog.querySelectorAll('[data-pc-filter]')) {
        button.setAttribute('aria-pressed',String(button.dataset.pcFilter===v.filter));
      }
      $('#pcTotals').classList.toggle('pc-filtered',v.filter!=='all');
    }
    if (from && to && from>to) {
      $('[name=fundedCustomer]').disabled=true;
      $('#pcTotals').innerHTML=`<p role="alert">${tr('تاريخ البداية بعد تاريخ النهاية.','The start date is after the end date.')}</p>`;
      root.replaceChildren();
      return;
    }
    let list=statement.rowsOf(c);
    if (report) {
      v.statement=statement.report(c,list,from,to,equivalent,v.filter,v.customerKey);
      showCustomers(v);
      list=v.statement.list;
      $('#pcTotals').innerHTML=v.statement.totals;
      $('#pcClosing').innerHTML=v.statement.breakdown;
      $('[data-pc=print]').disabled=false;
    }
    const scope=report&&v.statement.label;
    root.innerHTML=`<h3>${scope||tr('سجل الحركات','Transactions')} <small>(${list.length})</small></h3>`+
      (list.map(e=>entryRow(e,c.currency,!report&&!c.openingPending,!!scope)).join('')||`<p class="pc-empty">${tr('لا توجد حركات خلال هذه الفترة.','No transactions in this period.')}</p>`);
  }
  function entryRow(e,code,manage,filtered) {
    const canCorrect=manage&&!e.corrected&&['deposit','expense','funding'].includes(e.kind);
    const hasFee=['expense','funding'].includes(e.originalKind||e.kind);
    return `<article class="pc-entry" data-kind="${E(e.kind)}">
      <div class="pc-subject"><strong>#${e.seq} · ${e.label}</strong> ${statement.info(e,code,filtered)}
      <small>${statement.stamp(e)} · ${record(e.by)}</small></div>
      <div class="pc-change"><strong class="${e.credit?'pc-credit':'pc-debit'}">${statement.movement(e,code)}</strong>
      ${!hasFee?'':`<small>${filtered?'':money(e.amountCents,code)+' + '}${tr('عمولة','Fee')} ${money(e.feeCents,code)} ${e.keepFee?'':`<bdi dir="ltr">(${e.feeBps/100}%)</bdi>`}</small>`}
      </div>
      <div class="pc-after">${filtered?
        `<small>${tr('قبل العمولة','Before fee')}</small>${money(e.amountCents,code)}`:
        `<small>${tr('الرصيد بعد الحركة','Balance after')}</small>${money(e.balanceCents,code)}${equivalent(e.balanceCents,e.usdRateMicros)}`}
      ${canCorrect?`<button type="button" class="r35-ui-navigation" data-pc="correct" data-entry="${E(e.id)}">${tr('تعديل أو إلغاء','Edit or void')}</button>`:''}</div></article>`;
  }

  function importSummary(h,code) {
    const source=code==='JOD'&&h.sources?.USD?
      money(h.sources.USD,'USD')+(h.sources.JOD?' + '+money(BigInt(h.sources.JOD)*10n,'JOD'):''):'';
    return `<span>${tr('التمويلات السابقة','Previous payments')} (${h.count}) ${source}</span>
      <small><bdi dir="ltr">${dayFormat.format(new Date(h.firstAt))} — ${dayFormat.format(new Date(h.lastAt))}</bdi></small>
      <span>${money(h.amountCents,code)} + ${tr('عمولة','Fee')} ${money(h.feeCents,code)}</span>
      <strong>${tr('إجمالي الخصم','Total debit')} ${money(h.totalCents,code)}</strong>`;
  }

  function edit(v,kind) {
    const c=v.card, create=kind==='add';
    const title={add:tr('إضافة بطاقة','Add card'),rate:tr('تعديل عمولة الدفع','Change payment fee'),
      opening:tr('إدخال الرصيد الافتتاحي','Set opening balance'),exchange:tr('تعديل سعر الصرف','Change exchange rate')}[kind];
    const field=(name,label,value='',extra='')=>`<label>${label}<input autocomplete="off" dir="ltr" name="${name}" inputmode="decimal" required value="${E(value)}" ${extra}></label>`;
    const rate=field('fee',tr('عمولة الدفع (%)','Payment fee (%)'),create?'5.2':c.feeBps/100);
    const fx=field('usdRate',tr('سعر الدولار الواحد بالدينار الأردني','JOD per 1 USD'),create?'':c.usdRateMicros?c.usdRateMicros/1e6:'');
    const currency=`<label>${tr('العملة','Currency')}<select name="currency" dir="ltr" data-mosh-select-search="off">${codes.map(k=>`<option>${k}</option>`).join('')}</select></label>`;
    const account=create?`<label>${tr('اسم البنك','Bank name')}<input name="bank" dir="auto" maxlength="100" autocomplete="off" required></label>
        <div class="pc-two">${field('last4',tr('آخر ٤ أرقام','Last 4 digits'),'','maxlength="4" placeholder="0000"')}${currency}</div>
        <div class="pc-two">${field('opening',tr('الرصيد الافتتاحي','Opening balance'),'0')}${rate}${fx}</div>
        <label class="pc-import"><input name="linkHistory" type="checkbox">${tr('ربط التمويلات السابقة وإدخال الرصيد لاحقاً','Link prior funding and enter the opening balance later')}</label>
        <div id="pcPreview" aria-live="polite"></div>`:
        `<p>${record(c.bank)} · <bdi dir="ltr">•••• ${E(c.last4)}</bdi>${c.openingPending?'':' · '+money(c.balanceCents,c.currency)+equivalent(c.balanceCents,c.usdRateMicros)}</p>`;
    const inputs=create?'':kind==='exchange'?fx:kind==='opening'?
        `<div class="pc-summary">${importSummary(c.history,c.currency)}</div>
        ${field('opening',tr('الرصيد قبل أول تمويل','Balance before the first payment')+' ('+E(c.currency)+')')}
        <div id="pcPreview" aria-live="polite"></div>`:rate;
    const hint=kind==='opening'?tr('تحقّق من المتبقي قبل الحفظ. يُسجَّل الرصيد الافتتاحي مرة واحدة.','Check the remaining balance. Opening can be set only once.'):
      kind==='exchange'||kind==='rate'?tr('يُطبّق التعديل على الدفعات القادمة فقط.','The new rate applies to future payments only.'):
      tr('للتسجيل داخل موش فقط. لا تتم أي حركة بنكية.','For internal records only. No bank transaction will be made.');
    v.screen='form';
    v.dirty=false;
    layout(v,title,`<form autocomplete="off">${account}${inputs}<small>${hint}</small>
      <p role="alert" hidden></p><div class="pc-two"><button type="submit" class="pc-gold r35-ui-navigation">${tr('حفظ','Save')}</button>
      ${btn('back',tr('إلغاء','Cancel'))}</div></form>`,true);
    const form=$('form'),fields=form.elements,error=$('[role=alert]'),save=$('[type=submit]'),pending={};
    let plan=null;
    const importing=()=>create&&fields.linkHistory.checked;
    const decimals=()=>(create?fields.currency.value:c.currency)==='JOD'?3:2;
    const setCaption=()=>{save.textContent=importing()?
      (plan?tr('تأكيد الربط','Confirm import'):tr('معاينة التمويلات','Preview funding')):tr('حفظ','Save');};
    function preview() {
      if (create) {
        const showRate=fields.currency.value==='JOD';
        fields.usdRate.closest('label').hidden=fields.usdRate.disabled=!showRate;
        fields.opening.closest('label').hidden=fields.opening.disabled=importing();
        plan=null;
        setCaption();
        $('#pcPreview').replaceChildren();
        return;
      }
      if (kind!=='opening') return;
      const n=parseUnits(fields.opening.value,decimals());
      const target=$('#pcPreview');
      save.disabled=true;
      if (!n) {target.replaceChildren();return;}
      const next=n-c.history.totalCents;
      target.innerHTML=next<0?`<span role="alert">${tr('الرصيد لا يغطي التمويلات السابقة وعمولاتها.','The balance does not cover past funding and fees.')}</span>`:
        `<strong>${tr('الرصيد المتبقي','Remaining balance')} ${money(next,c.currency)}${equivalent(next,c.usdRateMicros)}</strong>`;
      save.disabled=next<0;
    }
    form.oninput=()=>{v.dirty=true;error.hidden=true;preview();};
    preview();
    form.onsubmit=async event=>{
      event.preventDefault();
      if (!active(v)||v.readOnly||v.saving||!form.reportValidity()) return;
      const fail=message=>{error.hidden=false;error.textContent=message;};
      const body=create?{}:{version:c.version};
      const amountError=decimals()===3?tr('أدخل مبلغاً صحيحاً حتى ثلاثة منازل عشرية.','Enter an amount with up to three decimal places.'):
        tr('أدخل مبلغاً صحيحاً بمنزلتين عشريتين كحد أقصى.','Enter an amount with up to two decimal places.');
      if (create) {
        body.bank=fields.bank.value.trim();
        body.last4=digits(fields.last4.value);
        body.currency=fields.currency.value;
        if (!body.bank||!/^\d{4}$/.test(body.last4)) return fail(tr('أدخل اسم البنك وآخر أربعة أرقام.','Enter the bank and last four digits.'));
      }
      if ((create&&!importing())||kind==='opening') {
        body.openingCents=parseUnits(fields.opening.value,decimals());
        if (body.openingCents===null) return fail(amountError);
        if (kind==='opening'&&body.openingCents<c.history.totalCents) return;
      }
      if (kind==='exchange'||body.currency==='JOD') {
        body.usdRateMicros=parseUnits(fields.usdRate.value,6);
        if (!body.usdRateMicros||body.usdRateMicros>9999999) return fail(tr('تحقّق من سعر الدولار بالدينار.','Check the USD rate in JOD.'));
      }
      if (create||kind==='rate') {
        body.feeBps=parseUnits(fields.fee.value);
        if (body.feeBps===null||body.feeBps>10000) return fail(tr('أدخل نسبة من ٠ إلى ١٠٠.','Enter a percentage from 0 to 100.'));
      }
      error.hidden=true;
      v.saving=true;
      ui.busy(dialog,true);
      const url=create?path:path+'/'+encodeURIComponent(c.id)+'/'+(kind==='rate'?'fee':kind);
      let card;
      try {
        if (importing()&&!plan) {
          const query=new URLSearchParams({currency:body.currency,feeBps:body.feeBps});
          if (body.usdRateMicros) query.set('usdRateMicros',body.usdRateMicros);
          const data=await ui.request(path+'/history?'+query,{cache:'no-store'},v.session);
          if (!active(v)) return;
          if (!data?.count||!data.token) return fail(tr('لا توجد تمويلات سابقة غير مرتبطة ببطاقة لهذه العملة.','No unlinked payments are available for this currency.'));
          plan=data;
          $('#pcPreview').innerHTML=importSummary(plan,body.currency)+
            `<small>${tr('يربط التأكيد الحركات بهذه البطاقة مرة واحدة. أدخل الرصيد الافتتاحي قبل استخدامها.','Confirm to link these payments once. Set an opening balance before using the card.')}</small>`;
          setCaption();
          return;
        }
        if (importing()) body.historyToken=plan.token;
        card=await ui.commit(pending,url,body,'POST',v.session);
        if (!card?.id||!Array.isArray(card.entries)||(!create&&card.id!==c.id)) throw new Error(tr('حدّث البطاقات للتحقق من الحفظ.','Refresh cards to verify the change.'));
      } catch(e) {
        if (active(v)) {
          if (plan&&e.status===409) preview();
          fail(e.message);
        }
        return;
      } finally {
        v.saving=false;
        if (active(v)) ui.busy(dialog,false);
      }
      if (!active(v)) return;
      saved(v,card,create);
    };
  }
  function saved(v,card,create=false) {
    v.dirty=false;
    v.screen='main';v.card=card;
    if (create) v.cards.unshift(card);
    else v.cards=v.cards.map(item=>item.id===card.id?card:item);
    render(v,tr('تم الحفظ.','Saved.'));
  }
  function leave(v,back) {
    if (!v||v.saving) return;
    if (v.dirty&&!window.confirm(tr('تجاهل التغييرات غير المحفوظة؟','Discard unsaved changes?'))) return;
    if (!back||v.readOnly||v.screen==='main') return clear();
    v.screen='main';v.dirty=false;
    render(v);
  }
  dialog.addEventListener('cancel',e=>{e.preventDefault();leave(view,true);});
  dialog.addEventListener('click',event=>{
    const action=event.target.closest('[data-pc]')?.dataset.pc,v=view;
    if (!action||!v||v.saving||!active(v)) return;
    if (action==='close'||action==='back') return leave(v,action==='back');
    if (action==='refresh') return void load(v);
    if (action==='reset') {v.from='';v.to='';return render(v);}
    if (action==='print'&&v.screen==='report'&&v.statement) {
      return statement.print(v.card,v.from,v.to,v.statement);
    }
    if (v.readOnly||v.screen!=='main') return;
    if (action==='report') {v.screen='report';return render(v);}
    if (v.card&&!v.card.openingPending&&['deposit','transfer','expense','funding','correct'].includes(action)) {
      const id=event.target.closest('[data-entry]')?.dataset.entry;
      const original=v.card.entries.find(e=>e.id===id);
      if (action==='correct'&&(!original||v.card.entries.some(e=>e.reversesId===id))) return;
      return window.MoshCardMovements.open(v,action,original,{dialog,path,layout,btn,active,saved,parseUnits,charge,equivalent,record,exchange});
    }
    if (action==='add'||(v.card&&['rate','exchange','opening'].includes(action))) edit(v,action);
  });
  for (const event of ['mosh:session-expired','mosh:logout-complete']) document.addEventListener(event,clear);
  for (const event of ['mosh:permissions-applied','mosh:refreshed']) document.addEventListener(event,()=>{if(view&&!active(view))clear();});
  window.MoshPublishingCards={available,open};
})();
