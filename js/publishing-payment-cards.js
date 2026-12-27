/* Internal publishing ledger. The server owns balances and validates every debit. */
(() => {
  'use strict';
  const ui=window.Mosh34, {E}=ui, path='/publishing-payment-cards';
  const tr=(ar,en)=>document.documentElement.lang==='en'?en:ar;
  const user=()=>window.MoshApi?.user;
  const available=report=>!!ui.owner() && (report?user()?.canViewPublishingCards:user()?.canManagePublishingCards)===true;
  const dayFormat=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Damascus',year:'numeric',month:'2-digit',day:'2-digit'});
  const timeFormat=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Damascus',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const kinds={
    opening:['رصيد افتتاحي','Opening balance'],deposit:['إيداع','Deposit'],
    expense:['مصروف','Expense'],funding:['تمويل','Funding']
  };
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
  const wholeUnits=new Intl.NumberFormat('en-US');
  function money(n,code='') {
    if (n==null) return '—';
    const value=BigInt(n), scale=code==='JOD'?1000n:100n;
    const formatted=wholeUnits.format(value/scale)+'.'+String(value%scale).padStart(code==='JOD'?3:2,'0');
    return `<bdi dir="ltr" data-mosh-record>${formatted}${code?' '+E(code):''}</bdi>`;
  }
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
    const v=view={readOnly,session:ui.snapshot(),screen:readOnly?'report':'main',cards:[],card:null,from:'',to:''};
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
      ${btn('reset',tr('كل الفترات','All dates'))}</div>
      ${c.openingPending?`<p role="status" class="pc-pending">${pendingLabel()}</p>`:''}<div id="pcTotals"></div>`:
      `<div class="pc-overview">${identity(c)}
        <div class="pc-actions">
          ${c.openingPending?`<div class="pc-summary">${importSummary(c.history,c.currency)}</div>
            ${btn('opening',tr('إدخال الرصيد الافتتاحي','Set opening balance'),'pc-gold')}`:
            `<div class="pc-rate"><span>${tr('عمولة الدفع','Payment fee')} <bdi dir="ltr" data-mosh-record>${c.feeBps/100}%</bdi></span>
              ${btn('rate',tr('تعديل العمولة','Change fee'))}</div>
            ${c.usdRateMicros?`<div class="pc-rate"><span>${exchange(c.usdRateMicros)}</span>
              ${btn('exchange',tr('تعديل سعر الصرف','Change rate'))}</div>`:''}
            <div class="pc-two">${btn('deposit',tr('إيداع','Deposit'),'pc-credit')+btn('expense',tr('تسجيل مصروف','Record expense'))}</div>`}
          ${btn('report',tr('تقرير البطاقة','Card report'))}
        </div></div>`;
    layout(v,heading,tools+(message?`<p role="status" class="pc-credit">${E(message)}</p>`:'')+panel+
      '<section id="pcLedger"></section>',report&&!v.readOnly);
    $('[name=card]').onchange=e=>void load(v,e.target.value,false);
    if (report) {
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
    if (from && to && from>to) {
      $('#pcTotals').innerHTML=`<p role="alert">${tr('تاريخ البداية بعد تاريخ النهاية.','The start date is after the end date.')}</p>`;
      root.replaceChildren();
      return;
    }
    const rows=c.entries.map(e=>({...e,day:dayFormat.format(new Date(e.at))}));
    const list=rows.filter(e=>(!from||e.day>=from)&&(!to||e.day<=to));
    if (report) {
      const prior=from?rows.find(e=>e.day<from):null;
      const before=prior?.balanceCents??0;
      const sum={opening:BigInt(before),deposit:0n,funding:0n,expense:0n,fee:0n,usd:0n};
      for (const entry of list) {
        sum[entry.kind]+=BigInt(entry.amountCents);
        sum.fee+=BigInt(entry.feeCents);
        if (c.currency==='JOD'&&entry.kind==='funding'&&entry.sourceCurrency==='USD') sum.usd+=BigInt(entry.sourceCents);
      }
      const end=list[0]?.balanceCents??before;
      const lastRate=(list[0]||prior)?.usdRateMicros;
      const totals=[
        [tr('رصيد أول الفترة','Opening balance'),c.openingPending?null:sum.opening],
        [tr('الإيداعات','Deposits'),sum.deposit],
        [tr('التمويل','Funding'),sum.funding,sum.usd?`<span class="pc-equiv">${tr('بالدولار','USD spend')} ${money(sum.usd,'USD')}</span>`:''],
        [tr('مصاريف أخرى','Other expenses'),sum.expense],
        [tr('عمولات الدفع','Payment fees'),sum.fee],
        [tr('رصيد آخر الفترة','Closing balance'),c.openingPending?null:end,c.openingPending?'':equivalent(end,lastRate)]
      ];
      $('#pcTotals').innerHTML=totals.map(([k,n,detail=''])=>`<div><small>${k}</small><strong>${money(n,c.currency)}</strong>${detail}</div>`).join('');
    }
    root.innerHTML=`<h3>${tr('سجل الحركات','Transactions')} <small>(${list.length})</small></h3>`+
      (list.map(e=>entryRow(e,c.currency)).join('')||`<p class="pc-empty">${tr('لا توجد حركات خلال هذه الفترة.','No transactions in this period.')}</p>`);
  }
  function entryRow(e,code) {
    const credit=e.kind==='opening'||e.kind==='deposit';
    const origin=e.sourceCurrency==='USD'&&code==='JOD'?
      `<small>${money(e.sourceCents,'USD')} · ${exchange(e.usdRateMicros)}</small>`:'';
    const desc=[e.taskNo,e.title,e.customer,e.note].filter(Boolean).map(record).join(' · ');
    return `<article class="pc-entry" data-kind="${E(e.kind)}">
      <div class="pc-subject"><strong>${tr(...kinds[e.kind])}</strong> ${desc}${origin}
      <small><bdi dir="ltr" data-mosh-record>${e.day} · ${timeFormat.format(new Date(e.at))}</bdi> · ${record(e.by)}</small></div>
      <div class="pc-change"><strong class="${credit?'pc-credit':'pc-debit'}"><bdi dir="ltr">${credit?'+':'−'}${money(e.amountCents+e.feeCents,code)}</bdi></strong>
      ${credit?'':`<small>${money(e.amountCents,code)} + ${tr('عمولة','Fee')} ${money(e.feeCents,code)} <bdi dir="ltr">(${e.feeBps/100}%)</bdi></small>`}</div>
      <div class="pc-after"><small>${tr('الرصيد بعد الحركة','Balance after')}</small>${money(e.balanceCents,code)}${equivalent(e.balanceCents,e.usdRateMicros)}</div></article>`;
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
    const c=v.card, create=kind==='add', amountOnly=kind==='expense'||kind==='deposit';
    const title={add:tr('إضافة بطاقة','Add card'),rate:tr('تعديل عمولة الدفع','Change payment fee'),
      opening:tr('إدخال الرصيد الافتتاحي','Set opening balance'),exchange:tr('تعديل سعر الصرف','Change exchange rate'),
      deposit:tr('إيداع','Deposit'),expense:tr('تسجيل مصروف','Record expense')}[kind];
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
    const inputs=amountOnly?`${field('amount',tr('المبلغ','Amount')+' ('+E(c.currency)+')','','placeholder="0.00"')}
      <label>${kind==='expense'?tr('سبب المصروف','Expense description'):tr('ملاحظة اختيارية','Optional note')}
        <input name="note" dir="auto" autocomplete="off" maxlength="500" ${kind==='expense'?'required':''}
          placeholder="${kind==='expense'?tr('مثلاً اشتراك ChatGPT','For example, ChatGPT subscription'):''}"></label>
      <div id="pcPreview" aria-live="polite"></div>`:create?'':kind==='exchange'?fx:kind==='opening'?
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
      if (!amountOnly&&kind!=='opening') return;
      const n=parseUnits((amountOnly?fields.amount:fields.opening).value,decimals());
      save.disabled=true;
      const target=$('#pcPreview');
      if (!n) {target.replaceChildren();return;}
      const expense=kind==='expense',fee=expense?charge(n,c.feeBps):0;
      const next=kind==='opening'?n-c.history.totalCents:c.balanceCents+(expense?-n-fee:n);
      target.innerHTML=(expense?`<span>${tr('العمولة','Fee')} <bdi dir="ltr">(${c.feeBps/100}%)</bdi> ${money(fee,c.currency)}</span>
        <strong>${tr('إجمالي الخصم','Total debit')} ${money(n+fee,c.currency)}</strong>`:'')+
        (next<0?`<span role="alert">${kind==='opening'?tr('الرصيد لا يغطي التمويلات السابقة وعمولاتها.','The balance does not cover past funding and fees.'):
          tr('الرصيد غير كافٍ. أودع مبلغاً أو اختر بطاقة أخرى.','Insufficient balance. Deposit funds or choose another card.')}</span>`:
          `<strong>${tr('الرصيد المتبقي','Remaining balance')} ${money(next,c.currency)}${equivalent(next,c.usdRateMicros)}</strong>`);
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
      } else if (amountOnly) {
        body.kind=kind;
        body.amountCents=parseUnits(fields.amount.value,decimals());
        body.note=fields.note.value.trim();
        if (!body.amountCents) return fail(amountError);
        if (kind==='expense'&&!body.note) return fail(tr('اكتب سبب المصروف.','Enter the expense description.'));
        preview();
        if (save.disabled) return;
      }
      error.hidden=true;
      v.saving=true;
      ui.busy(dialog,true);
      const url=create?path:path+'/'+encodeURIComponent(c.id)+'/'+(amountOnly?'entries':kind==='rate'?'fee':kind);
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
      v.dirty=false;
      v.screen='main';v.card=card;
      if (create) v.cards.unshift(card);
      else v.cards=v.cards.map(item=>item.id===card.id?card:item);
      render(v,tr('تم الحفظ.','Saved.'));
    };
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
    if (v.readOnly||v.screen!=='main') return;
    if (action==='report') {v.screen='report';return render(v);}
    if (action==='add'||(v.card&&['deposit','expense','rate','exchange','opening'].includes(action))) edit(v,action);
  });
  for (const event of ['mosh:session-expired','mosh:logout-complete']) document.addEventListener(event,clear);
  for (const event of ['mosh:permissions-applied','mosh:refreshed']) document.addEventListener(event,()=>{if(view&&!active(view))clear();});
  window.MoshPublishingCards={available,open};
})();
