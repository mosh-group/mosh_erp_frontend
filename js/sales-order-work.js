// The employee's task list may only contain their own assignments. Read the
// order's current work from Sales, without loading other departments' tasks.
(() => {
  'use strict';
  const stages = {
    waiting: ['بانتظار تحديد التنفيذ', 'Awaiting work decision'],
    in_progress: ['قيد التنفيذ', 'In progress'],
    ready: ['جاهز للفوترة', 'Ready to invoice'],
    draft: ['مسودة فاتورة', 'Invoice drafted'],
    invoiced: ['تمت الفوترة', 'Invoiced'],
    review: ['بحاجة لمراجعة', 'Needs review']
  };
  const label = (ar,en) => window.MoshLanguage?.markup(ar,en) ?? esc(ar);
  const user = () => window.MoshApi?.user;
  const grants = new WeakMap();
  const panel = () => document.querySelector('#salesDynamic [data-order-work]');
  function current(host, owner, quote){
    return !!quote && !!owner && user()?.id === owner && user().active !== false && !user().mustChange &&
      host === panel() && document.querySelector('#salesApp.active')?.contains(host) &&
      getSavedQ()?.id === quote.id && getSavedQ()?.status === 'order' && getQ() === quote;
  }
  function canCreate(id){
    const host = panel(), grant = grants.get(host);
    return grant?.work.canCreate === true && !grant.work.withoutTasks &&
      grant.quote.id === id && current(host, grant.owner, grant.quote);
  }
  function row(task,action=''){
    return '<li><bdi dir="ltr">'+esc(task.taskNo || task.id)+'</bdi>'+
      '<span data-mosh-record>'+esc(task.title)+'</span>'+
      '<small>'+taskViewDepartmentMarkup(task.department)+'</small>'+
      '<small class="'+(task.done?'sow-done':'')+'">'+
      (task.done ? label('مكتملة','Done') : label('قيد التنفيذ','In progress'))+'</small>'+action+'</li>';
  }
  function render(work){
    const create = work.canCreate === true && !work.withoutTasks
      ? '<button type="button" class="btn primary" onclick="openSalesTaskModal()">'+
        (work.count ? label('+ إضافة مهمة أخرى','+ Add another task') : label('+ إنشاء مهمة','+ Create task'))+'</button>'
      : '';
    const link = work.canLink === true
      ? '<button type="button" class="btn r35-ui-navigation" data-order-link>'+label('ربط مهمة موجودة','Link existing task')+'</button>'
      : '';
    const change = work.canMarkNoWork === true
      ? '<button type="button" class="btn r35-ui-navigation" data-order-mode>'+
        (work.withoutTasks ? label('العودة لإنشاء مهام','Return to task creation') : label('بدون مهام','No tasks required'))+'</button>'
      : '';
    const progress = work.withoutTasks ? label('بدون مهام','No tasks required') : work.count ? '<span>'+label('المهام المكتملة','Tasks completed')+
      ' <bdi dir="ltr">'+esc(work.completed)+' / '+esc(work.count)+'</bdi></span>' : '';
    return '<div class="sow-head"><strong>'+label('التنفيذ والفوترة','Work and billing')+'</strong>'+
      '<span class="sow-stage sow-'+work.stage+'">'+label(...stages[work.stage])+'</span>'+progress+
      '<div>'+create+link+change+refreshButton()+'</div></div>'+
      (work.reason ? '<p data-mosh-record>'+esc(work.reason)+'</p>' : '')+
      (work.tasks.length ? '<ul>'+work.tasks.map(task=>row(task)).join('')+'</ul>' : '');
  }
  const refreshButton = () => '<button type="button" class="btn r35-ui-navigation" data-order-refresh>'+
    label('تحديث','Refresh')+'</button>';
  async function update(quote,decision){
    const host = panel(), owner = user()?.id;
    if(!host || !current(host,owner,quote) || host.hasAttribute('aria-busy'))return;
    grants.delete(host);
    host.setAttribute('aria-busy','true');
    host.innerHTML = label('جارٍ تحديث مهام أمر البيع…','Refreshing sales order tasks…');
    try {
      const work = decision
        ? await window.MoshApi.request(decision.taskId?'/sales/order-link':'/sales/order-work',{method:'POST',body:decision})
        : await window.MoshApi.request('/sales/order-work?id='+encodeURIComponent(quote.id),{cache:'no-store'});
      if(!current(host,owner,quote))return;
      if(work?.id !== quote.id || !Array.isArray(work.tasks) || !Object.hasOwn(stages,work.stage))
        throw new Error('Invalid sales order work summary');
      grants.set(host,{owner,quote,work});
      host.innerHTML = render(work)+(decision?.taskId?'<p role="status">'+
        label('تم ربط المهمة. ستُفوتر ضمن أمر البيع.','Task linked. It will be billed with this order.')+'</p>':'');
    } catch(error) {
      grants.delete(host);
      if(!current(host,owner,quote))return;
      if(decision)window.MoshApi.showError(error);
      host.innerHTML = '<div class="sow-head">'+
        label('تعذّر تحميل مهام أمر البيع. حدّث القائمة للمحاولة مجدداً.','Unable to load order tasks. Refresh to try again.')+
        refreshButton()+'</div>';
    } finally {host.removeAttribute('aria-busy')}
  }
  const mount = quote => update(quote);
  function linkButton(key,ar,en,primary=false){
    return '<button type="button" class="btn r35-ui-navigation'+(primary?' primary':'')+'" data-link-action="'+key+'">'+label(ar,en)+'</button>';
  }
  async function openPicker(){
    const host=panel(), grant=grants.get(host);
    if(!grant?.work.canLink || !current(host,grant.owner,grant.quote))return;
    const {work,quote,owner}=grant;
    const picker=document.createElement('div');
    picker.className='sow-picker';
    host.replaceChildren(picker);
    const live=()=>picker.parentNode===host && grants.get(host)===grant && current(host,owner,quote);
    const heading='<div class="sow-head"><strong>'+label('ربط مهمة موجودة','Link existing task')+'</strong>'+
      '<bdi data-mosh-record>'+esc(quote.customer)+'</bdi><bdi dir="ltr">'+esc(work.number)+'</bdi>'+
      '<div>'+linkButton('close','إلغاء','Cancel')+'</div></div>';
    picker.innerHTML=heading+'<p>'+label('جارٍ البحث عن مهام العميل…','Finding customer tasks…')+'</p>';
    let items=[],query='',selected;
    function filter(){
      const search=query.trim().toLowerCase();
      const rows=items.map((t,i)=>[t.taskNo,t.title,t.department].join(' ').toLowerCase().includes(search)
        ? row(t,linkButton(i,'اختيار','Select')):'').join('');
      picker.querySelector('[data-candidates]').innerHTML=rows?'<ul>'+rows+'</ul>':
        '<p>'+(items.length?label('لا توجد نتائج مطابقة.','No matching tasks.'):
          label('لا توجد مهام متاحة للربط لهذا العميل.','No eligible tasks for this customer.'))+'</p>';
    }
    function browse(){
      selected=null;
      picker.innerHTML=heading+'<p>'+label('اختر مهمة للعميل نفسه، غير مرتبطة بباقة أو أمر آخر أو فاتورة.',
        'Choose a task for this customer with no package, sales order or invoice.')+'</p>'+
        (items.length?'<label>'+label('بحث بالاسم أو رقم المهمة','Search by title or task number')+'<input type="search" autocomplete="off"></label>':'')+
        '<div data-candidates></div>';
      const input=picker.querySelector('input');
      if(input){
        input.value=query;
        input.oninput=()=>{query=input.value;filter()};
        input.onkeydown=e=>{if(e.key==='Enter')e.preventDefault()};
        input.focus();
      }
      filter();
    }
    picker.onclick=event=>{
      const button=event.target.closest('button[data-link-action]');
      if(!button||!live())return;
      const action=button.dataset.linkAction;
      if(action==='close'){
        host.innerHTML=render(work);
        host.querySelector('[data-order-link]')?.focus();
      }else if(action==='back')browse();
      else if(action==='confirm' && selected){
        void update(quote,{id:work.id,taskId:selected.id,reviewKey:selected.reviewKey});
      }else if(items[action]){
        selected=items[action];
        picker.innerHTML=heading+'<ul>'+row(selected)+'</ul>'+
          (selected.children?'<p>'+label('عدد المهام الفرعية المشمولة','Included subtasks')+' <bdi>'+esc(selected.children)+'</bdi></p>':'')+
          '<p>'+label('تبقى المهمة بحالتها وسجلها الحاليين. سيُعتمد سعر أمر البيع ولن تُفوتر المهمة بشكل منفصل.',
            'Current progress and history are preserved. The order price applies and there will be no separate task invoice.')+'</p>'+
          '<div class="sow-head">'+linkButton('confirm','تأكيد الربط','Confirm link',true)+linkButton('back','رجوع','Back')+'</div>';
        picker.querySelector('[data-link-action="back"]').focus();
      }
    };
    try{
      const data=await window.MoshApi.request('/sales/order-link?id='+encodeURIComponent(work.id),{cache:'no-store'});
      if(!live())return;
      if(data?.id!==work.id||!Array.isArray(data.items))throw new Error('Invalid task selection');
      items=data.items;
      browse();
    }catch(error){
      if(!live())return;
      picker.innerHTML=heading+'<p>'+label('تعذّر تحميل المهام. حدّث الأمر وحاول مجدداً.','Could not list tasks. Refresh the order and retry.')+'</p>'+refreshButton();
    }
  }
  function changeMode(){
    const host=panel(), grant=grants.get(host);
    if(grant?.work.canMarkNoWork!==true || !current(host,grant.owner,grant.quote))return;
    const {work,quote}=grant, withoutTasks=!work.withoutTasks;
    const question=withoutTasks
      ? ['هل أمر البيع لا يحتاج إلى مهام؟ سيصبح جاهزاً للفوترة لدى المحاسبة.','Does this order need no tasks? Accounting will see it as ready to invoice.']
      : ['العودة لإنشاء مهام؟ سيتوقّف تجهيز الفاتورة حتى اكتمال التنفيذ.','Return to task creation? Billing will wait until the work is complete.'];
    if(!window.confirm(question[document.documentElement.lang==='en'?1:0]))return;
    void update(quote,{id:quote.id,version:work.version,withoutTasks});
  }
  document.addEventListener('click', event => {
    if(event.defaultPrevented)return;
    if(event.target.closest?.('[data-order-work] [data-order-mode]'))changeMode();
    else if(event.target.closest?.('[data-order-work] [data-order-link]'))void openPicker();
    else if(event.target.closest?.('[data-order-work] [data-order-refresh]'))void mount(getQ());
  });
  window.MoshSalesOrderWork = {mount,canCreate};
})();
