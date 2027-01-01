/* A manager's decision releases the reviewed version for the customer.
 * The customer's subsequent confirmation creates the sales order. */
(() => {
 'use strict';
 const api=()=>window.MoshApi;
 const manager=()=>api()?.user?.canReviewSalesQuotes===true;
 const text=(ar,en)=>document.documentElement.lang==='en'?en:ar;
 const label=(ar,en)=>window.MoshLanguage?.markup(ar,en)??esc(text(ar,en));
 const endpoint='/sales/quotation-review';
 const saved=id=>state.quotations.find(row=>row.id===id);
 const status=q=>q.salesReview?.state||'draft';
 const released=q=>!!q&&q.status!=='cancel'&&(status(q)==='approved'||(!q.salesReview&&q.status==='order'));
 const badges={
   draft:['مسودة','Draft'],pending:['بانتظار مدير المبيعات','Pending sales review'],
   approved:['معتمد للإرسال','Approved for sharing'],returned:['معاد للتعديل','Changes requested'],
   sent:['أُرسل للعميل','Sent to customer'],order:['وافق العميل','Customer confirmed'],cancel:['ملغي','Cancelled']
 };
 const stage=q=>['order','cancel'].includes(q.status)?q.status:released(q)&&q.status==='sent'?'sent':status(q);
 const badge=q=>'<span class="qr-state qr-'+stage(q)+'">'+label(...(badges[stage(q)]||badges.draft))+'</span>';
 function same(a,b){
   if(a===b)return true;
   if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
   return Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]));
 }
 function printable(q){
   const out={...q};
   for(const k of ['customerInfo','followupNotes','chatter','quoteFollowup','salesFollowup','updatedBy','updatedAt','salesReview'])delete out[k];
   for(const k of ['title','expiration','paymentTerms','deliveryDate','company','notes','salesperson','salesTeam'])
     if(out[k]==null||out[k]==='')delete out[k];
   for(const k of ['onlineSignature','onlinePayment'])if(out[k]===false)delete out[k];
   return out;
 }
 function canRelease(q){
   const current=q?.id&&saved(q.id);
   return !!current&&Number.isInteger(q._version)&&released(current)&&released(q)
     &&same(printable(q),printable(current));
 }
 const stale=()=>new Error(text('تغيّر عرض السعر. حدّث قائمة العروض وراجع النسخة الحالية.','The quotation changed. Refresh the list and review the current version.'));
 async function authorizeOutput(q){
   if(!canRelease(q))return false;
   const owner=api().user?.id;
   if(!owner)return false;
   try{
     const data=await api().request(endpoint,{method:'POST',body:{id:q.id,version:q._version,action:'authorize-output'}});
     if(owner!==api().user?.id)return false;
     if(!canRelease(q)||!canRelease(data?.quotation)||data.quotation.id!==q.id)throw stale();
     return true;
   }catch(error){if(owner===api().user?.id)api().showError(error);return false}
 }
 function filter(rows){
   const key=getAppListState('quotes').review;
   return key?rows.filter(q=>status(q)===key):rows;
 }
 function filters(rows){
   const selected=getAppListState('quotes').review||'';
   return '<div class="qr-filters">'+['','pending','returned','approved','draft'].map(key=>{
     const title=key?badges[key]:['كل العروض','All quotes'];
     const count=key?rows.filter(q=>status(q)===key).length:rows.length;
     return '<button class="btn r35-ui-navigation" type="button" data-qr-filter="'+key+'" aria-pressed="'+(selected===key)+'">'+
       label(...title)+' <bdi>'+count+'</bdi></button>';
   }).join('')+'<button class="btn r35-ui-navigation" type="button" data-qr-refresh>'+label('تحديث','Refresh')+'</button></div>';
 }
 function actions(q){
   const review=q.salesReview,who=review?.by;
   const allowed=manager(),pending=status(q)==='pending',lock=pending&&!allowed;
   const btn=(key,ar,en,primary=false)=>'<button type="button" class="btn r35-ui-navigation'+(primary?' primary':'')+'" data-qr-action="'+key+'">'+label(ar,en)+'</button>';
   let controls='',info='';
   if(q.status==='order'){
     info=label('أمر مبيعات مثبّت','Confirmed sales order');
   }else if(q.status==='cancel'){
     controls=btn('restore','إعادة إلى مسودة','Restore draft');
   }else if(released(q)){
     info=label('أي تعديل على تفاصيل العرض يتطلّب اعتماداً جديداً.','Changes to the quotation require renewed approval.');
     controls=btn('order','تثبيت موافقة العميل','Confirm customer acceptance',true);
   }else if(lock){
     info=label('يمكنك معاينة العرض إلى أن يراجعه مدير المبيعات.','You can preview this quotation while the sales manager reviews it.');
   }else{
     controls=allowed?btn('approve','حفظ واعتماد العرض','Save and approve',true):btn('submit','إرسال لمدير المبيعات','Submit for approval',true);
     if(pending&&allowed)controls+=btn('return','إرجاع للتعديل','Request changes');
   }
   if(!lock&&!pending&&q.status!=='order'&&q.status!=='cancel'&&saved(q.id))
     controls+=btn('cancel','إلغاء العرض','Cancel quotation');
   return '<section class="qr-strip" aria-live="polite"><div class="qr-summary">'+badge(q)+
     (who?'<span data-mosh-record>'+esc(who)+'</span>':'')+
     (review?.note?'<strong data-mosh-record>'+esc(review.note)+'</strong>':'')+
     (info?'<small>'+info+'</small>':'')+'</div><div class="qr-controls">'+controls+'</div></section>';
 }
 function mount(q){
   const container=document.getElementById('salesDynamic');
   const locked=q.status==='order'||q.status==='cancel'||(status(q)==='pending'&&!manager());
   const bar=container.querySelector('.qr-strip');
   if(!bar)return;
   if(locked){
     for(const el of container.querySelectorAll('input,textarea,select,.form-body button:not(.tab),.notes-panel button,.save-btn,[onclick="deleteQuote()"]'))el.disabled=true;
     container.querySelector('.save-btn')?.setAttribute('hidden','');
   }
   if(released(q)&&q.status!=='order'){
     const invalidate=()=>{
       if(!bar.isConnected)return;
       const order=bar.querySelector('[data-qr-action="order"]');
       if(!order||canRelease(q))return;
       order.disabled=true;
       bar.querySelector('.qr-summary').innerHTML=badge({})+'<small>'+label('احفظ التعديل وأعد إرسال العرض للاعتماد.','Save changes and submit for approval again.')+'</small>';
     };
     container.querySelector('.form-shell')?.addEventListener('input',()=>queueMicrotask(invalidate));
     invalidate();
   }
 }
 async function act(key,control){
   const q=getQ(), owner=api().user?.id;
   if(!q||!owner)return;
   const alive=()=>owner===api().user?.id&&currentQuoteId===q.id&&getQ()===q&&control.isConnected;
   let note;
   if(key==='return'){
     note=window.prompt(text('شو المطلوب تعديله بالعرض؟','What should be changed?'))?.trim();
     if(!note)return;
     if(note.length>2000){alert(text('الحد الأقصى 2000 حرف.','Use up to 2000 characters.'));return}
   }
   if(key==='order'&&!window.confirm(text('هل وافق العميل على العرض؟ سيتم تثبيت أمر المبيعات.','Has the customer accepted the quotation? This confirms the order.')))return;
   if(key==='cancel'&&!window.confirm(text('إلغاء هذا العرض ونقله إلى العروض الملغاة؟','Move this quotation to cancelled quotes?')))return;
   if(!alive())return;
   const shell=control.closest('.form-shell');
   shell.inert=true;
   try{
     const decision=['approve','submit','return'].includes(key);
     const draft=syncQuoteFormToWorking();
     let base=saved(q.id);
     if(base&&q._version!==base._version)throw stale();
     if(['submit','approve'].includes(key)){
       if(!validateSalesCustomer(draft)||!validateQuoteDiscounts(draft))return;
       if(!draft.lines.some(line=>(line.type||'product')==='product')||!(draft.quoteBuilder?.currency||draft.currency))
         throw new Error(text('أضف خدمة واختر عملة عرض السعر.','Add a service and choose a currency.'));
     }
     if(key==='order'&&!canRelease(q))throw stale();
     if(decision&&(!base||appIsDirty||!same(printable(q),printable(base)))){
       const result=await persistQuoteEditor(true);
       if(!result||!alive())return;
       base=saved(q.id);
       if(!base||base._version!==result._version)throw stale();
     }
     if(!base||!alive())return;
     const version=base._version,id=q.id;
     await api().flush();
     if(!alive()||version!==saved(id)?._version)throw stale();
     const result=decision?
       (await api().request(endpoint,{method:'POST',body:{id,version,action:key,...(note?{note}:{})}})).quotation:
       await api().request('/quotations/'+encodeURIComponent(id),{method:'PATCH',body:{_version:version,status:key==='restore'?'draft':key}});
     if(api().user?.id!==owner)return;
     if(result?.id!==id||result._version!==version+1)throw stale();
     api().acceptQuotationReview(result,owner,version);
     if(!alive())return;
     setDirtyState(false);
     if(key==='order'){currentSalesMode='orders';renderOrdersList(false)}
     else if(key==='cancel')renderCancelledQuotesList(false);
     else openQuote(q.id,false);
   }catch(error){if(api().user?.id===owner)api().showError(error)}
   finally{shell.inert=false}
 }
 async function openNotice(id){
   const owner=api().user?.id;
   if(!owner)return false;
   return openAppWith('sales',async()=>{
     await api().refresh({section:'sales',showLoading:true});
     if(api().user?.id!==owner||!document.getElementById('salesApp')?.classList.contains('active'))return false;
     if(!saved(id)){api().showError(stale());return false}
     if(!window.MoshPermissions38?.selectSalesPage?.('quotes'))return false;
     salesList('quotes');
     openQuote(id);
     return true;
   });
 }
 document.addEventListener('click',event=>{
   const target=event.target.closest?.('#salesDynamic [data-qr-filter],#salesDynamic [data-qr-action],#salesDynamic [data-qr-refresh]');
   if(!target||target.disabled||event.defaultPrevented)return;
   if(target.hasAttribute('data-qr-filter')){
     const list=getAppListState('quotes');
     list.review=target.dataset.qrFilter;list.page=1;renderQuotationList(false);
   }else if(target.hasAttribute('data-qr-refresh')){
     window.MoshActionGuard.run('quote-refresh',async()=>{
       try{await api().refresh({section:'sales',showLoading:true});if(target.isConnected)renderQuotationList(false)}
       catch(error){api().showError(error)}
     },target);
   }else void window.MoshActionGuard.run('quote-review:'+currentQuoteId,()=>act(target.dataset.qrAction,target),target);
 });
 window.MoshQuoteReview={canRelease,authorizeOutput,actions,mount,filters,filter,badge,openNotice};
})();
