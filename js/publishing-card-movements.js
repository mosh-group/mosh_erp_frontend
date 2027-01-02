/* Entry and correction forms share the exact same debit / reservation preview. */
(() => {
  'use strict';
  const ui=window.Mosh34, {E}=ui;
  const {money,warning,project}=window.MoshCardReserves;
  const tr=(ar,en)=>document.documentElement.lang==='en'?en:ar;
  const max=99999999999999;
  function amountText(n,places) {
    if (n==null) return '';
    const s=String(n).padStart(places+1,'0');
    return s.slice(0,-places)+'.'+s.slice(-places);
  }
  const textField=(name,label,value,required=false,hint='')=>`<label>${label}
    <input name="${name}" dir="auto" maxlength="500" value="${E(value)}" placeholder="${E(hint)}" ${required?'required':''}></label>`;
  const numberField=(name,label,value)=>`<label><span>${label}</span>
    <input name="${name}" dir="ltr" inputmode="decimal" required value="${E(value)}" placeholder="0.00"></label>`;
  const amountFor=(card,id)=>card.allocations?.find(a=>a.customerId===id)?.amountCents||0;
  const titles={
    deposit:['إيداع','Deposit'],transfer:['حوالة عميل','Customer transfer'],
    funding:['تمويل عميل','Customer funding'],expense:['تسجيل مصروف','Record expense'],
    edit:['حفظ التعديل','Save correction'],void:['تأكيد الإلغاء','Confirm cancellation'],refund:['تسجيل الاسترداد','Record refund']
  };

  function open(v,type,original,{dialog,path,layout,btn,active,saved,parseUnits,charge,equivalent,record,exchange}) {
    const c=v.card, code=c.currency, places=code==='JOD'?3:2;
    const kind=original?.kind||(type==='transfer'?'deposit':type);
    const deposit=kind==='deposit', funding=kind==='funding', task=!!original?.taskId;
    const hasSource=original?.sourceCents!=null;
    const rate=original?.usdRateMicros||c.usdRateMicros;
    const bps=original?.feeBps??c.feeBps;
    const purchase=kind==='expense' && code==='JOD' && Number.isSafeInteger(rate) && rate>0;
    const canConvert=funding&&!original&&code==='JOD'&&rate;
    const originalUnit=original?.sourceCurrency||code;
    const wasReserved=original?.allocationDeltaCents||0;
    const customerTransfer=type==='transfer'||!!original?.customerId;
    const title=original?tr('تصحيح حركة','Correct transaction'):tr(...titles[type]);
    const correction=original?`<div class="pc-original">
        <strong>${[original.taskNo,original.title,original.customer,original.note].filter(Boolean).map(record).join(' · ')||tr(...titles[kind])}</strong>
        <span>${tr('الحركة الأصلية','Original transaction')} ${purchase&&originalUnit==='USD'?money(original.sourceCents,'USD')+' = ':''}${money(original.amountCents,code)}
          ${!deposit?' + '+tr('عمولة','Fee')+' '+money(original.feeCents,code):''}</span></div>
      <label>${tr('الإجراء','Action')}<select name="correction" data-mosh-select-search="off">
        <option value="edit">${tr('تعديل الحركة','Edit transaction')}</option>
        <option value="void">${tr('إلغاء حركة خاطئة أو لم تتم','Void an incorrect or failed transaction')}</option>
        ${deposit?'':`<option value="refund">${tr('استرداد دفعة رجعت للبطاقة','Record returned payment')}</option>`}
      </select></label>
      <label class="pc-import" hidden><input type="checkbox" name="keepFee">${tr('البنك لم يُرجع العمولة','The bank kept the fee')}</label>`:'';
    const scope=deposit&&type!=='transfer'?`<label>${tr('نوع الإيداع','Deposit type')}<select name="scope" data-mosh-select-search="off">
      <option value="company">${tr('رصيد الشركة','Company funds')}</option>
      <option value="customer" ${customerTransfer?'selected':''}>${tr('حوالة عميل','Customer transfer')}</option>
    </select></label>`:'';
    const currency=purchase?`<label>${tr('عملة الشراء','Purchase currency')}<select name="source" data-mosh-select-search="off">
      <option value="USD">${tr('دولار أمريكي','US dollar')} (USD)</option>
      <option value="JOD" ${original&&originalUnit==='JOD'?'selected':''}>${tr('دينار أردني','Jordanian dinar')} (JOD)</option>
    </select></label>`:canConvert?`<label>${tr('عملة التمويل','Funding currency')}<select name="source" dir="ltr" data-mosh-select-search="off">
      <option>JOD</option><option>USD</option></select></label>`:'';
    const customer=(deposit||funding)&&!task?`<div data-customer-field hidden>
      <label>${tr('العميل','Customer')}<select name="customerId" required disabled>
        <option value="">${tr('اختر العميل','Choose customer')}</option></select></label>
      <small data-client-state role="status"></small>
      <button type="button" class="r35-ui-navigation" data-load-customers hidden>${tr('إعادة المحاولة','Retry')}</button></div>`:'';
    const amountLabel=purchase?tr('مبلغ الشراء','Purchase amount'):deposit?tr('المبلغ المحوّل','Transferred amount'):tr('المبلغ','Amount');
    const amount=numberField('amount',amountLabel+' (<bdi data-unit dir="ltr"></bdi>)',
      amountText(hasSource?original.sourceCents:original?.amountCents,hasSource?2:places));
    const reserve=deposit?numberField('allocation',tr('المخصّص لتمويل العميل','Reserved for customer funding')+' ('+E(code)+')',
      amountText(original?wasReserved:null,places)):'';
    const note=kind==='expense'?tr('سبب المصروف','Expense description'):funding&&!task?
      tr('وصف التمويل','Funding description'):tr('ملاحظة اختيارية','Optional note');
    const notice=task?tr('التصحيح يخصّ كشف البطاقة فقط. يبقى سجل النشر والفوترة كما هو.',
      'This corrects the card statement only. Publication and billing records stay unchanged.'):
      tr('تسجيل داخلي في موش فقط. لا يتم تنفيذ أي عملية بنكية.','Internal records only. No bank transaction will be made.');
    v.screen='form';v.dirty=false;
    layout(v,title,`<form autocomplete="off">
      <div class="pc-account"><span>${record(c.bank)} · <bdi dir="ltr">•••• ${E(c.last4)}</bdi></span>
      <strong>${money(c.balanceCents,code)}</strong></div>
      ${correction}
      <div class="pc-fields">${scope}${customer}${purchase?`<div class="pc-purchase">${currency}${amount}</div>`:currency+amount}${reserve}
        ${textField('note',note,original?.note,!deposit&&!task,kind==='expense'?tr('مثلاً اشتراك ChatGPT','For example, ChatGPT subscription'):'')}
      </div>
      ${original?textField('reason',tr('سبب التصحيح أو الإلغاء','Reason for the correction'),'',true):''}
      <div id="pcPreview" aria-live="polite"></div><div data-risk></div>
      <small>${notice}</small>
      <p data-error role="alert" hidden></p>
      <div class="pc-two"><button type="submit" class="pc-gold r35-ui-navigation"></button>${btn('back',tr('رجوع','Back'))}</div>
      </form>`,true);
    const $=selector=>dialog.querySelector(selector);
    const form=$('form'),fields=form.elements,save=$('[type=submit]'),error=$('[data-error]');
    const preview=$('#pcPreview'),risk=$('[data-risk]'),pending={};
    const current=()=>active(v)&&form.isConnected;
    let loading=false,customers=null,failed=false,riskKey='';
    const needsCustomer=()=>!!fields.customerId&&(!deposit||type==='transfer'||fields.scope.value==='customer');
    async function loadCustomers() {
      if (loading||customers||!current()) return;
      loading=true;
      const retry=$('[data-load-customers]'),state=$('[data-client-state]');
      retry.hidden=true;retry.disabled=true;
      state.textContent=tr('جارٍ تحميل العملاء…','Loading customers…');
      try {
        const data=await ui.request(path+'/customers',{cache:'no-store'},v.session);
        if (!current()) return;
        if (!Array.isArray(data?.customers)) throw new Error();
        customers=data.customers;
        const select=fields.customerId;
        const counts=new Map();
        for (const {name} of customers) counts.set(name,(counts.get(name)||0)+1);
        for (const item of customers) {
          const label=counts.get(item.name)>1?item.name+' · '+item.id:item.name;
          const option=new Option(label,item.id);
          option.dataset.moshRecord='';
          select.add(option);
        }
        if (original?.customerId) select.value=original.customerId;
        state.textContent=customers.length?'':tr('لا يوجد عملاء نشطون.','No active customers.');
        retry.hidden=true;
      } catch {
        if (!current()) return;
        failed=true;
        state.textContent=tr('تعذّر تحميل العملاء.','Could not load customers.');
        retry.hidden=false;retry.disabled=false;
      } finally {
        loading=false;
        if (current()) update();
      }
    }
    if (fields.customerId) $('[data-load-customers]').onclick=()=>void loadCustomers();

    let lastUnit=fields.source?.value, suggestedReason='';
    // Reinterpret the entered number when correcting its denomination. Never
    // convert the input itself or round a nonzero third decimal into USD.
    function purchaseUnit(unit,action) {
      if (unit!==lastUnit) {
        const raw=fields.amount.value.trim();
        if(unit==='USD') fields.amount.value=raw.replace(/([.٫][0-9٠-٩۰-۹]{2})[0٠۰]$/,'$1');
        lastUnit=unit;
      }
      if(!original)return;
      const suggestion=action==='edit' && unit!==originalUnit
        ? tr('تصحيح عملة الشراء من ','Correct purchase currency from ')+originalUnit+tr(' إلى ',' to ')+unit : '';
      if(suggestion!==suggestedReason){
        if(!fields.reason.value.trim()||fields.reason.value===suggestedReason)fields.reason.value=suggestion;
        suggestedReason=suggestion;
      }
    }
    function update() {
      const action=fields.correction?.value, replace=!original||action==='edit';
      const required=needsCustomer();
      const currency=fields.source?.value||original?.sourceCurrency||code;
      const convert=currency!==code;
      const inputPlaces=convert||(hasSource&&!purchase)?2:places;
      if(purchase)purchaseUnit(currency,action);
      fields.amount.placeholder=inputPlaces===3?'0.000':'0.00';
      const hold=deposit&&required;
      const feeRetained=action==='refund'&&fields.keepFee.checked;
      save.textContent=original?tr(...titles[action]):tr('حفظ','Save');
      save.disabled=true;
      $('.pc-fields').hidden=!replace;
      for (const input of $('.pc-fields').querySelectorAll('input,select')) input.disabled=!replace;
      if (fields.keepFee) fields.keepFee.closest('label').hidden=action!=='refund'||!original.feeCents;
      if (fields.customerId) {
        $('[data-customer-field]').hidden=!required;
        fields.customerId.disabled=!replace||!required||!customers;
        if (replace&&required&&!failed&&!customers&&!loading) void loadCustomers();
      }
      if (deposit) {
        fields.allocation.closest('label').hidden=!hold;
        fields.allocation.disabled=!replace||!hold;
      }
      $('[data-unit]').textContent=currency;
      const fail=message=>{
        risk.replaceChildren();riskKey='';
        preview.innerHTML=message?`<span role="alert">${message}</span>`:'';
        return null;
      };
      const body={version:c.version};
      if (original) {
        Object.assign(body,{entryId:original.id,action,reason:fields.reason.value.trim()});
        if (feeRetained) body.keepFee=true;
      } else body.kind=kind;
      const undo=original?(deposit?-original.amountCents:original.amountCents+(feeRetained?0:original.feeCents)):0;
      let next=c.balanceCents+undo;
      const changes=[],lines=[];
      if (wasReserved) changes.push({customerId:original.customerId,customer:original.customer,deltaCents:-wasReserved});
      if (original) lines.push(`<span>${deposit?tr('سحب الإيداع الأصلي','Original deposit reversal'):tr('المُعاد إلى البطاقة','Credited back to card')} ${money(Math.abs(undo),code)}</span>`);
      if (replace) {
        const id=task?original.customerId:required?fields.customerId.value:'';
        if (required&&(!customers||!id)) return fail();
        if (required) body.customerId=id;
        const customer=task?original.customer:customers?.find(a=>a.id===id)?.name;
        const n=parseUnits(fields.amount.value,inputPlaces);
        if (!n) return fail(fields.amount.value?tr('تحقّق من المبلغ وعدد المنازل العشرية.','Check the amount and its decimal places.'):'');
        body.amountCents=n;
        body.note=fields.note.value.trim();
        const amount=convert?Number((BigInt(n)*BigInt(rate)+50000n)/100000n):hasSource&&!purchase&&code==='JOD'?n*10:n;
        if (!amount||amount>max) return fail(tr('المبلغ خارج حدود البطاقة.','Amount outside card limits.'));
        if (purchase) body.sourceCurrency=currency;
        if (convert) {
          if (!original||purchase) Object.assign(body,{sourceCurrency:currency,usdRateMicros:rate});
          if (purchase) lines.push(`<span>${money(n,'USD')} = ${money(amount,code)}</span>
            <small>${original&&original.usdRateMicros?tr('سعر صرف الحركة الأصلية','Original exchange rate'):tr('سعر صرف البطاقة','Card exchange rate')} · ${exchange(rate)}</small>`);
          else lines.push(`<span>${exchange(rate)} · ${money(amount,code)}</span>`);
        }
        const fee=deposit?0:charge(amount,bps);
        next+=deposit?amount:-amount-fee;
        if (hold) {
          const allocation=parseUnits(fields.allocation.value,places);
          if (allocation==null||allocation>amount) return fail(tr('أدخل المخصّص بين صفر وقيمة الحوالة.','Enter a reserve between zero and the transfer amount.'));
          body.allocationCents=allocation;
          changes.push({customerId:id,customer,deltaCents:allocation});
          lines.push(`<span>${tr('حصة الشركة من الحوالة','Company share of transfer')} ${money(amount-allocation,code)}</span>`);
        }
        if (funding) {
          const same=!!original&&original.customerId===id;
          // Editing a past payment must not spend deposits made after it for the same principal.
          const used=same?Math.min(-wasReserved,amount)+Math.min(amountFor(c,id),Math.max(0,amount-original.amountCents)):
            Math.min(amount,amountFor(c,id));
          changes.push({customerId:id,customer,deltaCents:-used});
          lines.push(`<span>${tr('من مخصّص العميل','From customer reserve')} ${money(used,code)}</span>`);
        }
        if (!deposit) lines.push(`<span>${tr('عمولة على الشركة','Company fee')} <bdi dir="ltr">(${bps/100}%)</bdi> ${money(fee,code)}</span>
          <strong>${tr('إجمالي الخصم','Total debit')} ${money(amount+fee,code)}</strong>`);
      }
      if (next<0) return fail(tr('الرصيد غير كافٍ. أودع مبلغاً أو اختر بطاقة أخرى.','Insufficient balance. Deposit funds or choose another card.'));
      if (next>max) return fail(tr('الرصيد يتجاوز الحد المتاح.','Balance exceeds the limit.'));
      const p=project(c,next,changes);
      if (p.reservedCents>max) return fail(tr('المخصّصات تتجاوز الحد المتاح.','Reserves exceed the limit.'));
      if (p.allocations.some(a=>a.amountCents<0))
        return fail(tr('استُخدم جزء من هذا المخصّص. لا يمكن سحب أكثر من المتبقي للعميل.','Part of this reserve was used. You cannot remove more than remains.'));
      for (const id of new Set(changes.map(a=>a.customerId).filter(Boolean))) {
        const name=changes.find(a=>a.customerId===id).customer;
        lines.push(`<span>${tr('المتبقي للعميل','Customer reserve after')} ${record(name)} · ${money(amountFor(p,id),code)}</span>`);
      }
      lines.push(`<strong>${tr('الرصيد المتبقي','Remaining balance')} ${money(next,code)}${equivalent(next,c.usdRateMicros)}</strong>
        <span class="${p.availableCents<0?'pc-debit':''}">${tr('المتاح للشركة بعد الحركة','Company funds after transaction')} ${money(p.availableCents,code)}</span>`);
      preview.innerHTML=lines.join('');
      const key=p.shortfallCents?JSON.stringify(body):'';
      if (riskKey!==key) {
        riskKey=key;
        risk.innerHTML=warning(p,code);
      }
      if (p.shortfallCents) {
        if (!$('[data-confirm-reserved]')?.checked) return null;
        body.confirmReserved=true;
      }
      save.disabled=false;
      return body;
    }
    form.oninput=form.onchange=()=>{v.dirty=true;error.hidden=true;update();};
    update();
    form.onsubmit=async event=>{
      event.preventDefault();
      if (!current()||v.readOnly||v.saving) return;
      const body=update();
      if (!body||!form.reportValidity()) return;
      const fail=message=>{error.hidden=false;error.textContent=message;};
      if (original&&!body.reason) return fail(tr('اكتب سبب التصحيح.','Enter a correction reason.'));
      if (body.note===''&&!deposit&&!task) return fail(tr('اكتب وصف الحركة.','Enter the transaction description.'));
      error.hidden=true;
      v.saving=true;
      ui.busy(dialog,true);
      const url=path+'/'+encodeURIComponent(c.id)+(original?'/corrections':'/entries');
      let card;
      try {
        card=await ui.commit(pending,url,body,'POST',v.session);
        if (card?.id!==c.id||!Array.isArray(card.entries)) throw new Error(tr('حدّث البطاقات للتحقق من الحفظ.','Refresh cards to verify the change.'));
      } catch(e) {
        if (current()) fail(e.message);
        return;
      } finally {
        v.saving=false;
        if (current()) ui.busy(dialog,false);
      }
      if (current()) saved(v,card);
    };
  }
  window.MoshCardMovements={open};
})();
