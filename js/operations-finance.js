/* Private purchase approvals. No prices or offer URLs enter the shared board. */
(() => {
  'use strict';
  if (window.OperationsFinance) return;
  const api = (path, options) => window.MoshApi.request('/operations/finance/' + path, {cache:'no-store', ...options});
  const text = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const account = () => String(window.MoshApi?.user?.id ?? '');
  const idempotency = () => 'finance-' + crypto.randomUUID();
  const button = (action, label, primary = false) => '<button type="button" class="btn r35-ui-navigation' + (primary?' primary':'') + '" data-of="' + action + '">' + text(label) + '</button>';
  const field = (label, html) => '<label class="of-field"><span>' + text(label) + '</span>' + html + '</label>';
  const option = (value, label, selected=false) => '<option value="'+text(value)+'"'+(selected?' selected':'')+'>'+text(label)+'</option>';
  const digits = value => String(value).replace(/[٠-٩۰-۹]/g, c=>String(c.charCodeAt(0) - (c<'۰'?1632:1776))).replace('٫','.');
  const scale = currency => currency === 'JOD' ? 3 : 2;
  function minor(value,currency) {
    const amount = digits(value).trim(), p = scale(currency);
    if (!/^\d+(?:\.\d+)?$/.test(amount)) return null;
    const [whole,fraction=''] = amount.split('.');
    if (fraction.length > p) return null;
    const n = Number(whole + fraction.padEnd(p,'0'));
    return Number.isSafeInteger(n) && n > 0 && n < 9e13 ? n : null;
  }
  const amountText = (amount,currency) => '<bdi dir="ltr">'+text(Number(digits(amount)).toLocaleString('en-US',{maximumFractionDigits:scale(currency)}))+' '+text(currency)+'</bdi>';
  const amountInput = (name,value,required=true) => '<input type="text" inputmode="decimal" dir="ltr" autocomplete="off" '+(required?'required':'')+' maxlength="20" name="'+name+'" value="'+text(value)+'">';
  const accountLabel = a => a.name + (a.department?' · '+a.department:'');
  const tierFor = (levels, price, currency) => levels.findIndex(l=>{
    if(l.limit == null) return true;
    const threshold=minor(l.limit,currency);
    return price < threshold || (l.inclusive && price === threshold);
  });
  let dialog, content, session, blobUrl;
  function clearPreview(){
    if(blobUrl) URL.revokeObjectURL(blobUrl);
    blobUrl = null;
    dialog?.querySelector('.of-preview')?.remove();
  }
  function close(){
    clearPreview();
    session = null;
    dialog?.remove();
    dialog = content = null;
  }
  ['mosh:session-expired','mosh:logout-complete','mosh:login-complete','mosh:account-changed'].forEach(e=>document.addEventListener(e,close));
  window.addEventListener('pagehide',close);
  const current = ctx => session===ctx && ctx.user===account() && !!ctx.user;
  function fail(error){
    if(!dialog)return;
    const alert=dialog.querySelector('[role=alert]');
    alert.textContent=error.message || 'تعذّرت العملية.';
    alert.scrollIntoView({block:'nearest'});
  }
  async function mount(title, path, render, fromInbox=false){
    close();
    if(!account())return;
    const ctx=session={user:account(),path,fromInbox};
    dialog=document.createElement('dialog');
    dialog.id='operations-finance';
    dialog.dir='rtl';
    dialog.setAttribute('aria-labelledby','of-heading');
    dialog.innerHTML='<header><h2 id="of-heading">'+text(title)+'</h2><div>'+(fromInbox?button('inbox','رجوع'):'')+button('close','إغلاق')+'</div></header><div class="of-content">جارٍ التحميل…</div><div role="alert"></div>';
    content=dialog.querySelector('.of-content');
    dialog.addEventListener('cancel',e=>{e.preventDefault();if(!ctx.busy)close()});
    dialog.addEventListener('click',onAction);
    dialog.addEventListener('input',event=>{
      if(event.target.name==='amount'||event.target.name==='chosen') route();
    });
    dialog.addEventListener('change',event=>{
      if(event.target.name==='direct')syncDirect();
      if(event.target.name==='chosen')route();
    });
    dialog.addEventListener('submit',event=>{event.preventDefault();void send(event.target)});
    document.body.append(dialog);
    dialog.showModal();
    try{
      const data=await api(path);
      if(!current(ctx))return;
      ctx.data=data;
      render(data);
    }catch(error){
      if(current(ctx)){content.replaceChildren();fail(error)}
    }
  }
  function renderInbox(data){
    const list=(title,items)=>'<h3>'+text(title)+'</h3>'+(items.length?items.map(r=>
      '<button type="button" data-of="request" data-id="'+text(r.id)+'" class="of-request r35-ui-navigation"><bdi>'+text(r.requestNo)+'</bdi><strong>'+text(r.title)+'</strong><span>'+text(r.stage)+'</span></button>'
    ).join(''):'<p class="of-muted">لا توجد طلبات هنا حالياً.</p>');
    content.innerHTML=list('بانتظار قراري',data.pending)+(data.canAccount?list('المشتريات المعتمدة للمحاسبة',data.accounting):'');
  }
  function accountPicker(value=''){
    const accounts=session.data.accounts;
    const inactive=value&&!accounts.some(a=>a.id===value)?option('','حساب غير متاح، اختر بديلاً',true):option('','اختر صاحب الصلاحية');
    return '<div class="of-row"><select name="account" required>'+inactive+accounts.map(a=>option(a.id,accountLabel(a),a.id===value)).join('')+'</select>'+button('remove-account','حذف')+'</div>';
  }
  function levelEditor(row){
    return '<fieldset data-level><legend></legend><div class="of-row of-limit"><select name="inclusive" aria-label="شمول الحد الأعلى">'+
      option('0','أقل من',!row.inclusive)+option('1','حتى مبلغ شامل',row.inclusive)+'</select>'+amountInput('limit',row.limit)+'</div><p class="of-rest"></p>'+
      '<div class="of-accounts">'+(row.accounts.length?row.accounts:['']).map(accountPicker).join('')+'</div><div class="of-row">'+button('add-account','+ صاحب صلاحية')+button('remove-level','حذف المستوى')+'</div></fieldset>';
  }
  function renumber(){
    const rows=[...content.querySelectorAll('[data-level]')];
    rows.forEach((row,index)=>{
      const last=index===rows.length-1;
      row.querySelector('legend').textContent='المستوى '+(index+1);
      row.querySelector('.of-limit').hidden=last;
      row.querySelector('[name=limit]').disabled=last;
      row.querySelector('.of-rest').textContent=last?(index?'كل ما يتجاوز المستوى السابق':'كل المبالغ'):'';
      row.querySelector('[data-of=remove-level]').hidden=rows.length===1;
      row.querySelector('[data-of=add-account]').disabled=row.querySelectorAll('[name=account]').length>=50;
    });
    content.querySelector('[data-of=add-level]').disabled=rows.length>=25;
  }
  function renderSettings(data){
    const currencies=['SYP','USD','EUR','AED','SAR','LBP','JOD','TRY','EGP'];
    content.innerHTML='<form data-form="settings">'+
      field('عملة جميع المستويات والعروض','<select name="currency" required>'+option('','اختر العملة')+currencies.map(c=>option(c,c,c===data.currency)).join('')+'</select>')+
      '<p>تبدأ الموافقة من مستوى أقل عرض سعر نهائي. عند وجود أكثر من مسؤول في المستوى يختار المرسل شخصاً واحداً منهم.</p>'+
      '<div class="of-levels">'+(data.levels.length?data.levels:[{accounts:[]}]).map(levelEditor).join('')+'</div>'+
      '<div class="of-row">'+button('add-level','+ مستوى جديد')+'</div>'+
      '<p class="of-warning">بعد تغيير المستويات، تحتاج الطلبات المعلّقة إلى إعادة إرسال من مسؤول المشتريات.</p>'+
      '<button class="btn primary" type="submit">حفظ مستويات الموافقة</button></form>';
    renumber();
  }
  function settingsBody(form){
    const currency=form.elements.currency.value;
    const levels=[...form.querySelectorAll('[data-level]')].map(el=>{
      const input=el.querySelector('[name=limit]');
      return {limit:input.disabled?null:digits(input.value).trim(),inclusive:el.querySelector('[name=inclusive]').value==='1',
        accounts:[...new Set([...el.querySelectorAll('[name=account]')].map(x=>x.value))]};
    });
    return {version:session.data._version,requestId:idempotency(),currency,levels};
  }
  const fileButton = file => file ? '<button type="button" class="btn r35-ui-navigation" data-of="preview" data-file="'+text(file.key)+'">عرض المرفق</button>' : '';
  function offerEditor(o={},selected=false){
    return '<fieldset data-offer><div class="of-row">'+field('المورّد','<input required name="supplier" maxlength="160" value="'+text(o.supplier)+'">')+
      field('قبل التفاوض (اختياري)',amountInput('quotedAmount',o.quotedAmount,false))+
      field('السعر النهائي',amountInput('amount',o.amount))+'</div><div class="of-row">'+
      field('مرفق العرض (اختياري)','<input type="file" name="attachment" accept=".jpg,.jpeg,.png,.webp,.pdf">')+
      (o.file?'<span data-existing="'+text(o.file.key)+'">'+fileButton(o.file)+button('discard','إزالة المرفق')+'</span>':'')+'</div>'+
      '<div class="of-row"><label><input type="radio" required name="recommendation" '+(selected?'checked':'')+'> أقترح هذا العرض</label>'+button('remove-offer','حذف العرض')+'</div></fieldset>';
  }
  function syncDirect(){
    const form=content.querySelector('[data-form=offer]');
    const rows=form.querySelectorAll('[data-offer]'),direct=form.elements.direct.checked;
    form.elements.direct.disabled=rows.length>1;
    form.querySelector('[data-of=add-offer]').hidden=direct||rows.length>=20;
    for(const row of rows) row.querySelector('[data-of=remove-offer]').hidden=rows.length===1;
    if(rows.length===1) rows[0].querySelector('[name=recommendation]').checked=true;
    form.querySelector('[data-reason]').textContent=direct?'سبب الشراء المباشر دون عروض مقارنة':'سبب اقتراح هذا العرض';
    route();
  }
  function renderEditor(){
    const {record:r,policy:p}=session.data;
    if(!p.levels.length){content.innerHTML='<p>اطلب من الإدارة ضبط مستويات الموافقة المالية قبل إرسال العروض.</p>';return}
    const sameCurrency=!r.currency||p.currency===r.currency;
    const rows=(r.quotes.length?r.quotes:[{}]).map((q,i)=>offerEditor(sameCurrency?q:{supplier:q.supplier},i===r.recommendation));
    content.innerHTML=heading(session.data)+
      (!sameCurrency?'<p class="of-warning">تغيّرت العملة. أعد إدخال الأسعار وإرفاق المستندات بالعملة الجديدة.</p>':'')+
      (r.reviewNote?'<p class="of-warning">'+text(r.reviewNote)+'</p>':'')+
      '<form data-form="offer"><strong>عملة العروض '+text(p.currency)+'</strong>'+
      '<label><input type="checkbox" name="direct" '+(r.direct?'checked':'')+'> شراء مباشر بدون عروض مقارنة</label>'+
      '<div class="of-offers">'+rows.join('')+'</div><div>'+button('add-offer','+ إضافة عرض')+'</div>'+
      '<label class="of-field"><span data-reason></span><textarea required name="reason" rows="2" maxlength="1500">'+text(r.reason)+'</textarea></label>'+
      '<div data-route aria-live="polite"></div>'+
      ((r.status==='approved'||r.status==='pending')?'<p class="of-warning">إرسال هذه النسخة يلغي أي موافقة سابقة ويتطلب قراراً جديداً.</p>':'')+
      '<div class="of-row"><button type="submit" class="btn primary">إرسال طلب الموافقة</button>'+(r.status?button('summary','رجوع'):'')+'</div></form>';
    syncDirect();
  }
  function heading(data){
    return '<div class="of-summary"><bdi>'+text(data.requestNo)+'</bdi><h3>'+text(data.title)+'</h3><p>'+text(data.details)+'</p><strong>'+text(data.stage)+'</strong></div>';
  }
  function route(){
    const form=content.querySelector('form');
    if(!form||form.dataset.form==='settings')return;
    const {record:r,policy:p}=session.data;
    const submitting=form.dataset.form==='offer';
    const target=form.querySelector('[data-route]');
    const previous=target.querySelector('select')?.value;
    target.replaceChildren();
    if(!submitting && !form.querySelector('[name=chosen]:checked')){
      target.textContent='اختر العرض الذي تريد اعتماده.';
      return;
    }
    const prices=submitting?[...form.querySelectorAll('[name=amount]')].map(input=>minor(input.value,p.currency)):
      [minor(r.quotes[form.elements.chosen.value].amount,r.currency)];
    if(prices.some(n=>n===null)){
      target.textContent='أدخل الأسعار النهائية لتحديد صاحب الصلاحية.';
      return;
    }
    const tier=tierFor(p.levels,Math.min(...prices),p.currency);
    const escalate=!submitting&&tier>r.tier;
    if(!submitting){
      form.querySelector('[data-of=approve]').textContent=escalate?'إحالة للمستوى الأعلى':'اعتماد هذا العرض';
      if(!escalate)return;
    }
    const {accounts}=p.levels[tier];
    target.innerHTML=(escalate?'<p>يتجاوز هذا العرض صلاحيتك. يحتاج إلى قرار من المستوى الأعلى.</p>':'')+
      (accounts.length?field('إرسال طلب الموافقة إلى','<select required name="approverId">'+
        (accounts.length>1?option('','اختر مسؤولاً'):'')+accounts.map(a=>option(a.id,accountLabel(a),a.id===previous)).join('')+'</select>'):
        '<p class="of-warning">لا يوجد مخوّل متاح لهذا المبلغ. راجع الإدارة.</p>');
  }
  function offerBody(form){
    const body=new FormData(),rows=[...form.querySelectorAll('[data-offer]')];
    const {version,policy}=session.data;
    if(!form.elements.approverId?.value)throw new Error('راجع المبالغ وحدّد صاحب الموافقة.');
    const fields={requestId:idempotency(),version,policyVersion:policy._version,currency:policy.currency,direct:form.elements.direct.checked?'1':'0',
      recommendation:rows.findIndex(row=>row.querySelector('[name=recommendation]').checked),reason:form.elements.reason.value,approverId:form.elements.approverId.value};
    for(const [name,value] of Object.entries(fields)) body.set(name,String(value));
    rows.forEach((row,i)=>{
      body.set('quotes['+i+'][supplier]',row.querySelector('[name=supplier]').value);
      body.set('quotes['+i+'][amount]',digits(row.querySelector('[name=amount]').value).trim());
      const quoted=digits(row.querySelector('[name=quotedAmount]').value).trim();
      if(quoted)body.set('quotes['+i+'][quotedAmount]',quoted);
      const file=row.querySelector('input[type=file]').files[0];
      const existing=row.querySelector('[data-existing]')?.dataset.existing;
      if(file){
        if(file.size>8*1024*1024)throw new Error('الحد الأقصى لكل مرفق 8 ميغابايت.');
        body.set('attachments['+i+']',file);
      } else if(existing)body.set('quotes['+i+'][existing]',existing);
    });
    return body;
  }
  function renderSummary(data){
    const r=data.record;
    if(data.canSubmit&&!r.status){renderEditor();return}
    const selected=r.quotes.length===1?0:undefined;
    const labels={submit:'إرسال طلب موافقة',approve:'اعتماد',reject:'رفض',revision:'طلب تعديل',escalate:'إحالة للمستوى الأعلى',purchased:'تسجيل الشراء','policy-change':'تغيّرت مستويات الموافقات'};
    const offerRows=r.quotes.map((offer,i)=>
      '<div class="of-quote">'+(data.canDecide?'<label><input type="radio" name="chosen" value="'+i+'" '+(selected===i?'checked':'')+'> '+text(offer.supplier)+'</label>':'<strong>'+text(offer.supplier)+'</strong>')+
      (offer.quotedAmount?'<small>قبل التفاوض '+amountText(offer.quotedAmount,r.currency)+'</small>':'')+
      '<strong>النهائي '+amountText(offer.amount,r.currency)+'</strong>'+
      (i===r.recommendation?'<span>اقتراح المشتريات</span>':'')+
      (r.status==='pending'&&i===r.chosen?'<span>محال من المستوى السابق</span>':'')+
      (r.approvedAt&&i===r.chosen?'<span>العرض المعتمد</span>':'')+fileButton(offer.file)+'</div>'
    ).join('');
    const proposal=(r.reason?'<p><b>'+(r.direct?'سبب الشراء المباشر':'سبب الاقتراح')+'</b> · '+text(r.reason)+'</p>':'')+
      (r.reviewNote?'<p>ملاحظة القرار · '+text(r.reviewNote)+'</p>':'')+
      (r.assignedName?'<p>بانتظار قرار '+text(r.assignedName)+'</p>':'')+
      (r.approvedAt?'<p>اعتمد العرض '+text(r.approvedBy)+' · '+text(new Date(r.approvedAt).toLocaleString('ar-EG-u-nu-latn'))+'</p>':'');
    const actions=data.canDecide?'<div data-route aria-live="polite"></div>'+field('ملاحظة للمشتريات (مطلوبة للإرجاع والرفض)','<textarea name="note" maxlength="1500"></textarea>')+
      '<div class="of-row">'+button('approve','اعتماد هذا العرض',true)+button('revision','طلب تعديل أو عروض إضافية')+button('reject','رفض الطلب')+'</div>':
      '<div class="of-row">'+(data.canSubmit?button('edit','تعديل وإعادة الإرسال',!data.canRecordPurchase):'')+(data.canRecordPurchase?button('purchased','تم الشراء',true):'')+'</div>';
    const events=r.history?.length?'<details><summary>سجل القرارات</summary>'+r.history.slice().reverse().map(h=>
      '<p>'+text(new Date(h.at).toLocaleString('ar-EG-u-nu-latn'))+' · '+text(h.by)+' · '+text(labels[h.action])+(h.assignedName?' ← '+text(h.assignedName):'')+
      ' · '+text(h.supplier)+' · '+amountText(h.amount,h.currency)+(h.note?' · '+text(h.note):'')+'</p>').join('')+'</details>':'';
    content.innerHTML=heading(data)+(data.canSubmit&&r.status==='pending'&&r.policyVersion!==data.policy._version?'<p class="of-warning">تغيّر مستوى الصلاحية، أعد إرسال العرض للمراجعة.</p>':'')+
      '<form data-form="decision">'+offerRows+proposal+actions+'</form>'+events;
    if(data.canDecide)route();
  }
  async function preview(key){
    const ctx=session,file=ctx.data.record.quotes.map(q=>q.file).find(f=>f?.key===key);
    if(!file)return;
    const blob=await api(ctx.path+'/file/'+key,{binary:true});
    if(!current(ctx))return;
    clearPreview();
    const section=document.createElement('div');
    section.className='of-preview';
    const pdf=file.mime==='application/pdf';
    const view=document.createElement(pdf?'iframe':'img');
    if(pdf)view.title='عرض السعر';else view.alt='عرض السعر';
    blobUrl=URL.createObjectURL(blob);
    view.src=blobUrl;
    section.append(view);
    const link=document.createElement('a');
    link.href=blobUrl;link.download=file.name;link.textContent='تحميل الملف الأصلي';link.className='btn';
    section.append(link);
    section.insertAdjacentHTML('beforeend',button('hide','إخفاء المرفق'));
    content.prepend(section);section.scrollIntoView({block:'start'});
  }
  async function send(form,action){
    const ctx=session;
    if(!ctx||ctx.busy||!current(ctx))return;
    const kind=form.dataset.form;
    if(kind==='decision'&&!action)return;
    try{
      let path=ctx.path, body;
      if(kind==='settings') body=settingsBody(form);
      else if(kind==='offer'){body=offerBody(form);path+='/submit'}
      else{
        path+='/decision';
        body={requestId:idempotency(),action,version:ctx.data.version,note:form.elements.note?.value.trim()||''};
        if(action==='approve'){
          if(!form.querySelector('[name=chosen]:checked'))throw new Error('اختر العرض الذي تريد اعتماده.');
          body.chosen=Number(form.elements.chosen.value);
          body.approverId=form.elements.approverId?.value;
          if(form.querySelector('[data-route]').textContent&&!body.approverId) throw new Error('حدّد صاحب الصلاحية الأعلى.');
        }
        if(['revision','reject'].includes(action)&&!body.note)throw new Error('اكتب ملاحظة للمشتريات.');
      }
      ctx.busy=true;
      dialog.setAttribute('aria-busy','true');
      await api(path,{method:'POST',body});
      if(!current(ctx))return;
      close();
      window.toast?.('تم الحفظ');
      if(ctx.fromInbox)void inbox();
      void window.OperationsRequests?.refresh?.();
      window.MoshGovernance34?.poll?.()?.catch(()=>{});
    }catch(error){if(current(ctx))fail(error)}
    finally{if(current(ctx)){ctx.busy=false;dialog.removeAttribute('aria-busy')}}
  }
  function onAction(event){
    const b=event.target.closest('[data-of]'),ctx=session;
    if(!b||!current(ctx)||ctx.busy)return;
    event.preventDefault();
    dialog.querySelector('[role=alert]').textContent='';
    const level=b.closest('[data-level]');
    switch(b.dataset.of){
      case 'close': close();break;
      case 'inbox': void inbox();break;
      case 'request': void open(b.dataset.id,true);break;
      case 'add-level':
        content.querySelector('.of-levels').insertAdjacentHTML('beforeend',levelEditor({accounts:[]}));renumber();break;
      case 'remove-level': level.remove();renumber();break;
      case 'add-account': level.querySelector('.of-accounts').insertAdjacentHTML('beforeend',accountPicker());renumber();break;
      case 'remove-account':
        if(level.querySelectorAll('select[name=account]').length===1)b.parentElement.querySelector('select').value='';
        else b.parentElement.remove();
        renumber();break;
      case 'add-offer':content.querySelector('.of-offers').insertAdjacentHTML('beforeend',offerEditor());syncDirect();break;
      case 'remove-offer':b.closest('[data-offer]').remove();syncDirect();break;
      case 'discard':b.closest('[data-existing]').remove();clearPreview();break;
      case 'preview':void preview(b.dataset.file).catch(e=>{if(current(ctx))fail(e)});break;
      case 'hide':clearPreview();break;
      case 'edit':clearPreview();renderEditor();break;
      case 'summary':clearPreview();renderSummary(ctx.data);break;
      case 'approve':case 'purchased':case 'revision':case 'reject':void send(b.form,b.dataset.of);break;
    }
  }
  const open=(id,fromInbox=false)=>mount('الموافقة المالية',encodeURIComponent(id),renderSummary,fromInbox);
  const settings=()=>mount('مستويات الموافقات المالية','settings',renderSettings);
  const inbox=()=>mount('الموافقات المالية','inbox',renderInbox);
  window.OperationsFinance=Object.freeze({open,settings,inbox});
})();
