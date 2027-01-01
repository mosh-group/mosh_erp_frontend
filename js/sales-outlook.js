/* One entry per sale or package. Only posted invoices enter the customer ledger. */
(() => {
  'use strict';
  const ui=window.Mosh34, E=ui.E, dialogId='salesOutlookDialog', pageSize=15;
  const label=(ar,en)=>window.MoshLanguage?.markup(ar,en)??E(ar);
  const title=(ar,en)=>window.MoshLanguage?.uiCaption(ar,en)??ar;
  const record=value=>'<bdi data-mosh-record>'+E(value)+'</bdi>';
  const labels={
    waiting:['لم يبدأ التنفيذ','Not started'], in_progress:['قيد التنفيذ','In progress'],
    ready:['جاهزة للفوترة','Ready to invoice'], draft:['فواتير بانتظار الاعتماد','Pending invoices'],
    invoiced:['تمت الفوترة','Invoiced'], review:['تحتاج مراجعة','Needs review']
  };
  const group=item=>item.stage==='waiting'?'in_progress':item.stage;
  const available=()=>{
    const user=window.MoshApi?.user;
    return !!user?.id && user.active!==false && !user.mustChange && user.canBillApprovedTasks===true &&
      window.MoshAuth37?.canModule?.('accounting','view')===true;
  };
  const invoiceHint=()=>label('لفوترة أمر بيع جديد، افتح «المبيعات المتوقعة» واختر الأمر الجاهز للفوترة.',
    'To invoice a new sales order, open Sales outlook and choose a ready order.');
  let active;
  const current=view=>active===view && view.dialog.open && available() &&
    view.session.owner===ui.owner() && view.session.epoch===ui.snapshot().epoch;

  // API values are decimal strings in major units. Aggregate each currency in minor units.
  const scale=currency=>currency==='JOD'?3:2;
  function minor(item){
    const digits=scale(item.currency), match=/^(\d+)(?:\.(\d+))?$/.exec(String(item.total));
    if(!item.currency||!match||(match[2]?.length||0)>digits)return null;
    return BigInt(match[1]+(match[2]||'').padEnd(digits,'0'));
  }
  function amount(minorValue,currency){
    if(minorValue===null)return '—';
    const digits=scale(currency),base=10n**BigInt(digits);
    return '<bdi dir="ltr">'+(minorValue/base).toLocaleString('en-US')+'.'+String(minorValue%base).padStart(digits,'0')+' '+E(currency)+'</bdi>';
  }
  function totals(rows){
    const sums=new Map();
    for(const item of rows){
      const value=minor(item);
      if(value!==null)sums.set(item.currency,(sums.get(item.currency)||0n)+value);
    }
    return [...sums].sort(([a],[b])=>a.localeCompare(b)).map(([currency,value])=>amount(value,currency)).join('')||'—';
  }
  const action=(key,ar,en,index='',primary=false)=>
    '<button type="button" class="r34-btn r35-ui-navigation'+(primary?' primary':'')+'" data-outlook="'+key+'" data-index="'+index+'">'+label(ar,en)+'</button>';
  function canDraft(item){
    return item?.kind==='order' && item.stage==='ready' && !item.invoice && !!item.reviewKey && minor(item)>0n;
  }
  function canOpenPackage(item){
    const rights=window.MoshApi?.user?.customerPackagePermissions;
    return item?.kind==='package'&&item.stage==='ready'&&rights?.bill&&rights.pricing&&window.MoshCustomerPackages?.available();
  }
  const withoutTasks=item=>item.kind==='order'&&item.withoutTasks===true?label('بدون مهام','No tasks'):'';
  function row(item,index){
    const ref=item.number||item.id;
    const type=item.kind==='package'?label('باقة','Package'):label('أمر بيع','Sales order');
    const progress=withoutTasks(item)||(item.count>0?'<bdi dir="ltr">'+E(item.completed)+' / '+E(item.count)+'</bdi>':'—');
    const next=canDraft(item)?action('review','مراجعة الفاتورة','Review invoice',index,true)
      :canOpenPackage(item)?action('package','فتح الباقة','Open package',index,true)
      :item.invoice?.number?record(item.invoice.number):'';
    return '<tr data-outlook-row="'+index+'"><td><strong>'+record(item.customer||'—')+'</strong><div>'+type+
      ' · '+record(ref)+'</div><small>'+record(item.title)+'</small></td><td>'+progress+'</td><td>'+
      amount(minor(item),item.currency)+'</td><td>'+label(...(labels[item.stage]||labels.review))+
      (item.reason?'<div class="r34-muted">'+record(item.reason)+'</div>':'')+'</td><td>'+next+'</td></tr>';
  }
  function paint(view){
    const {items,filter}=view;
    const summaries=['in_progress','ready','draft','invoiced','review'].map(key=>{
      const rows=items.filter(item=>group(item)===key);
      if(key==='review'&&!rows.length)return '';
      const name=key==='in_progress'?label('بانتظار الإنجاز','Work outstanding'):label(...labels[key]);
      return '<button type="button" class="r34-btn r35-ui-navigation" aria-pressed="'+(filter===key)+'" data-outlook="group" data-group="'+key+
        '"><span>'+name+' <bdi>('+rows.length+')</bdi></span><strong>'+(key==='review'?label('خارج الإجماليات','Excluded from totals'):totals(rows))+'</strong></button>';
    }).join('');
    view.host.innerHTML='<div data-r34-error class="r34-error" role="alert"></div>'+
      '<p class="r34-muted">'+label('تظهر قيمة كل أمر بيع أو باقة مرة واحدة. تُسجّل الذمة عند اعتماد الفاتورة فقط.',
        'Each order or package appears once. Only posted invoices create receivables.')+'</p>'+
      '<div class="so-summary">'+summaries+'</div>'+
      '<div class="r34-actions">'+action('all','عرض الكل','Show all')+
      '<label>'+label('بحث','Search')+'<input type="search" data-outlook-search value="'+E(view.query)+'"></label>'+
      action('refresh','تحديث','Refresh')+'</div><div data-outlook-results></div>';
    view.host.querySelector('[data-outlook=all]').setAttribute('aria-pressed',String(!filter));
    results(view);
  }
  function results(view){
    const query=view.query.trim().toLowerCase();
    const rows=view.items.map((item,index)=>({item,index})).filter(({item})=>
      (!view.filter||group(item)===view.filter)&&[item.customer,item.title,item.number,item.currency,item.invoice?.number]
        .join(' ').toLowerCase().includes(query));
    const pages=Math.max(1,Math.ceil(rows.length/pageSize));
    view.page=Math.min(pages,Math.max(1,view.page));
    const start=(view.page-1)*pageSize;
    const pageRows=rows.slice(start,start+pageSize).map(({item,index})=>row(item,index));
    const pager=pages<2?'':'<footer class="r34-actions">'+(view.page>1?action('previous','السابق','Previous'):'')+
      '<bdi>'+view.page+' / '+pages+'</bdi>'+(view.page<pages?action('next','التالي','Next'):'')+'</footer>';
    const guidance=pageRows.length&&rows.some(({item})=>item.invoice?.number)?
      '<p class="r34-muted">'+label('لمراجعة فاتورة أو اعتماد المسودة، افتح «فواتير العملاء» وابحث برقمها.',
        'To review or post an invoice, find its number in Customer invoices.')+'</p>':'';
    view.host.querySelector('[data-outlook-results]').innerHTML=pageRows.length?
      '<div class="r34-table-wrap"><table class="list-table"><thead><tr>'+
      [['العميل والبيع','Customer and sale'],['الإنجاز','Progress'],['المبلغ','Amount'],['الحالة','Status'],['الفاتورة','Invoice']].map(pair=>'<th>'+label(...pair)+'</th>').join('')+
      '</tr></thead><tbody>'+pageRows.join('')+'</tbody></table></div>'+pager+guidance:
      '<p class="r34-empty">'+label('لا توجد مبيعات مطابقة.','No matching sales.')+'</p>';
  }
  async function load(view){
    if(view.loading||!current(view))return;
    view.loading=true;
    view.selected=null;
    view.host.innerHTML='<p role="status">'+label('جارٍ تحميل المبيعات…','Loading sales…')+'</p>';
    try{
      const data=await ui.request('/sales/outlook',{cache:'no-store'},view.session);
      if(!current(view))return;
      if(!Array.isArray(data?.items))throw Error('تعذّر قراءة قائمة المبيعات.');
      view.items=data.items;
      if(!view.items.some(item=>group(item)===view.filter))view.filter='';
      paint(view);
    }catch(error){
      if(!current(view))return;
      view.host.innerHTML=action('refresh','إعادة المحاولة','Retry');
      ui.error(view.dialog,error);
    }finally{view.loading=false}
  }
  function review(view,item){
    if(!canDraft(item))return;
    view.selected=item;
    view.host.innerHTML='<section class="r34-card"><h3>'+label('مسودة فاتورة أمر البيع','Sales order invoice draft')+
      ' · '+record(item.number||item.id)+'</h3><p>'+record(item.customer)+' · '+record(item.title)+'</p><strong>'+
      amount(minor(item),item.currency)+'</strong> '+withoutTasks(item)+'<p class="r34-note">'+label('تشمل المسودة جميع بنود أمر البيع بالسعر المتفق عليه. راجعها واعتمدها من «فواتير العملاء».',
        'This draft covers the full sales order at the agreed price. Review and post it in Customer invoices.')+
      '</p><div class="r34-actions">'+action('confirm','تأكيد وإنشاء مسودة','Confirm and create draft','',true)+
      action('back','رجوع','Back')+'</div></section>';
    view.host.querySelector('[data-outlook=back]').focus();
  }
  async function confirm(view){
    const item=view.selected;
    if(!canDraft(item)||view.saving)return;
    view.saving=true;
    ui.busy(view.dialog,true);
    try{
      const result=await ui.request('/sales/order-invoice-draft',{method:'POST',body:{id:item.id,reviewKey:item.reviewKey}},view.session);
      if(!current(view))return;
      const number=result?.invoice?.number;
      if(!number||!result.invoice.id)throw Error('حدّث القائمة للتحقق من الفاتورة.');
      window.MoshUI19.toast((result.created?'تم إنشاء مسودة الفاتورة':'الفاتورة مسجّلة مسبقاً')+' · '+number,
        (result.created?'Invoice draft created':'Invoice already exists')+' · '+number);
      view.filter='';view.page=1;view.query=number;
      await window.MoshApi.refresh({section:'accounting'});
      await load(view);
    }catch(error){
      if(!current(view))return;
      view.selected=null;
      view.host.innerHTML=action('refresh','تحديث بيانات المبيعات','Refresh sales');
      ui.error(view.dialog,error);
    }finally{
      if(current(view))ui.busy(view.dialog,false);
      view.saving=false;
    }
  }
  function open(){
    if(!available())return false;
    if(active&&current(active))return true;
    const dialog=ui.dialog(dialogId,title('المبيعات المتوقعة','Sales outlook'),'');
    const view=active={dialog,host:dialog.querySelector('.r34'),session:ui.snapshot(),filter:'',query:'',page:1};
    dialog.onclose=()=>{
      if(dialog.open||active!==view)return;
      view.host.replaceChildren();
      active=dialog.onclose=dialog.onclick=dialog.oninput=null;
    };
    dialog.oninput=event=>{
      if(!current(view)||!event.target.hasAttribute('data-outlook-search'))return;
      view.query=event.target.value;view.page=1;results(view);
    };
    dialog.onclick=event=>{
      const button=event.target.closest('button[data-outlook]');
      if(!button||!current(view)||view.loading||view.saving)return;
      const {outlook:key,index,group}=button.dataset;
      const item=view.items?.[index];
      if(key==='refresh')return void load(view);
      if(key==='group'||key==='all'){
        view.filter=group===view.filter?'':group||'';view.page=1;view.query='';paint(view);
      }else if(key==='previous'||key==='next'){
        view.page+=key==='next'?1:-1;results(view);
      }else if(key==='review')review(view,item);
      else if(key==='back'){view.selected=null;paint(view)}
      else if(key==='confirm')void confirm(view);
      else if(key==='package'&&canOpenPackage(item)){
        ui.close(dialogId);
        window.MoshCustomerPackages.show(item.id);
      }
    };
    void load(view);
    return true;
  }
  for(const name of ['mosh:permissions-applied','mosh:refreshed','mosh:session-expired','mosh:logout-complete']){
    document.addEventListener(name,()=>{
      if(active?.dialog.open&&!current(active))ui.close(dialogId);
    });
  }
  window.MoshSalesOutlook={available,open,invoiceHint};
})();
