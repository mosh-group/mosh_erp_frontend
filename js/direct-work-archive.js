/* Read-only side task history. Scoping, paging and net work totals come from the server. */
(()=>{
  'use strict';
  const U=window.Mosh34, {E}=U;
  const t=(ar,en)=>document.documentElement.lang==='en'?en:ar;
  const record=value=>`<bdi data-mosh-record dir="auto">${E(value||'—')}</bdi>`;
  const available=()=>U.owner()&&hasPermission('viewArchive');
  const perPage=20;
  let view;

  function clear(){
    if(!view)return;
    clearTimeout(view.debounce);
    view.host.replaceChildren();
    view=null;
  }
  function current(v){
    const session=U.snapshot();
    return v===view&&v.host.isConnected&&v.host.closest('#archiveApp.active')&&
      session.owner===v.session.owner&&session.epoch===v.session.epoch&&available();
  }
  function duration(ms){
    if(!Number.isFinite(ms)||ms<0)return '—';
    const sec=Math.floor(ms/1000);
    return [Math.floor(sec/3600),Math.floor(sec/60)%60,sec%60].map(v=>String(v).padStart(2,'0')).join(':');
  }
  function filters(v,values={}){
    const option=(value,text)=>`<option value="${value}">${text}</option>`;
    v.host.innerHTML=`<form class="da-filters r35-ui-navigation" role="search" autocomplete="off">
      <label class="da-query">${t('بحث','Search')}
       <input type="search" name="q" maxlength="160" placeholder="${t('المهمة أو الموظف أو من كلّفه','Task, employee or assigned by')}">
      </label>
      <label>${t('الموظف','Employee')}<select name="employeeId" data-mosh-select-search="off"></select></label>
      <label>${t('الإنجاز من','Completed from')}<input type="date" name="from"></label>
      <label>${t('إلى','Through')}<input type="date" name="to"></label>
      <label>${t('طلب الفوترة','Billing request')}<select name="billable" data-mosh-select-search="off">
       ${option('',t('الكل','All'))}${option('1',t('طُلبت فوترة','Requested'))}${option('0',t('لم تُطلب','Not requested'))}
      </select></label>
      <button type="button" data-clear>${t('مسح الفلاتر','Clear filters')}</button>
    </form><div class="da-results" aria-live="polite"></div>`;
    const form=v.form=v.host.querySelector('form');
    v.results=v.host.querySelector('.da-results');
    fillEmployees(v,values.employeeId||'');
    for(const [k,value] of Object.entries(values))form.elements.namedItem(k).value=value;
    form.addEventListener('submit',e=>{e.preventDefault();load(v,1)});
    form.addEventListener('input',e=>{if(e.target.name==='q')load(v,1,320)});
    form.addEventListener('change',e=>{if(e.target.name!=='q')load(v,1)});
    form.querySelector('[data-clear]').onclick=()=>{form.reset();load(v,1)};
  }
  function fillEmployees(v,selected){
    const el=v.form.elements.namedItem('employeeId');
    el.replaceChildren(new Option(t('كل الموظفين','All employees'),''));
    for(const employee of v.employees){
      const name=[employee.name,employee.department].filter(Boolean).join(' · ');
      el.add(new Option(name||employee.id,employee.id));
    }
    el.value=selected;
  }
  function row(item,stamp){
    const time=ms=>`<bdi dir="ltr">${Number.isFinite(ms)?E(stamp.format(ms)):'—'}</bdi>`;
    const request=item.billable?t('طُلبت فوترة','Billing requested'):t('لم تُطلب فوترة','Not requested');
    return `<details class="da-item"><summary class="da-grid r35-ui-navigation">
      <span class="da-title">${record(item.title||item.description)}</span>
      <span class="da-person">${record(item.employeeName)}<small>${record(item.department)}</small></span>
      <span class="da-date">${time(item.endedAt)}</span>
      <bdi class="da-duration" dir="ltr">${duration(item.durationMs)}</bdi>
      <span class="da-request${item.billable?' da-requested':''}">${request}</span>
    </summary>
    <dl>
      <div><dt>${t('كلّفه بالمهمة','Assigned by')}</dt><dd>${record(item.assignedBy)}</dd></div>
      <div><dt>${t('بدء المهمة','Started')}</dt><dd>${time(item.startedAt)}</dd></div>
      <div><dt>${t('إنهاء المهمة','Completed')}</dt><dd>${time(item.endedAt)}</dd></div>
      <div class="da-description"><dt>${t('ما أُنجز','Work completed')}</dt><dd>${record(item.description)}</dd></div>
    </dl></details>`;
  }
  function render(v,data){
    const {items,total,timeZone,durationMs,page,perPage}=data;
    const pages=Math.ceil(total/perPage);
    const stamp=new Intl.DateTimeFormat('en-GB',{timeZone,dateStyle:'short',timeStyle:'short',hourCycle:'h23'});
    const nav=pages>1?`<nav class="da-pages">
     <button type="button" data-page="${page-1}" ${page<=1?'disabled':''}>${t('السابق','Previous')}</button>
     <bdi dir="ltr">${page} / ${pages}</bdi>
     <button type="button" data-page="${page+1}" ${page>=pages?'disabled':''}>${t('التالي','Next')}</button>
    </nav>`:'';
    v.results.innerHTML=`<div class="da-summary">
      <span>${t('عدد المهام','Tasks')} <bdi data-count>${total}</bdi></span>
      <span>${t('إجمالي وقت العمل دون الاستراحات','Total work time excluding breaks')} <bdi data-duration dir="ltr">${duration(durationMs)}</bdi></span>
      <small>${record(timeZone)}</small>
    </div>`+(items.length?`<div class="da-list">
      <div class="da-grid da-head" aria-hidden="true">
       <span>${t('المهمة الجانبية','Side task')}</span><span>${t('الموظف والقسم','Employee and department')}</span>
       <span>${t('تاريخ الإنجاز','Completed')}</span><span>${t('وقت العمل','Work time')}</span><span>${t('طلب الفوترة','Billing request')}</span>
      </div>${items.map(item=>row(item,stamp)).join('')}
    </div>`:`<p role="status">${t('لا توجد مهام جانبية منتهية ضمن هذه النتائج.','No completed side tasks match.')}</p>`)+nav;
    for(const b of v.results.querySelectorAll('[data-page]')){
      b.onclick=()=>{load(v,Number(b.dataset.page));v.host.scrollIntoView({block:'start'})};
    }
  }
  function load(v,page,delay=0){
    if(!current(v))return;
    clearTimeout(v.debounce);
    const revision=++v.revision;
    const fields=new FormData(v.form), from=fields.get('from'),to=fields.get('to');
    if(from&&to&&from>to){
      v.results.innerHTML=`<p role="alert">${t('اختر تاريخ نهاية يساوي تاريخ البداية أو يليه.','The end date cannot precede the start date.')}</p>`;
      return;
    }
    const query=new URLSearchParams({page,perPage});
    for(const [name,value] of fields)if(value.trim())query.set(name,value.trim());
    v.results.innerHTML=`<p role="status">${t('جارٍ تحميل المهام الجانبية…','Loading side tasks…')}</p>`;
    async function fetchPage(){
      try{
        const data=await U.request('/direct-work-archive?'+query,{cache:'no-store'},v.session);
        if(!current(v)||v.revision!==revision)return;
        if(!Array.isArray(data?.items)||!Array.isArray(data.employees)||!Number.isSafeInteger(data.total)||
           !Number.isSafeInteger(data.page)||!Number.isSafeInteger(data.perPage)||data.perPage<=0)throw new Error();
        if(!data.items.length&&page>1)return load(v,1);
        v.page=data.page;v.employees=data.employees;
        fillEmployees(v,fields.get('employeeId'));
        render(v,data);
      }catch(error){
        if(!current(v)||v.revision!==revision)return;
        if(error.status===403){v.employees=[];fillEmployees(v,'')}
        const message=error.status===403?t('ليس لديك صلاحية عرض هذا السجل.','You do not have permission to view these records.'):
          t('تعذّر تحميل المهام الجانبية. استخدم زر التحديث للمحاولة مجدداً.','Could not load side tasks. Use Refresh to try again.');
        v.results.innerHTML=`<p role="alert">${message}</p>`;
      }
    }
    if(delay)v.debounce=setTimeout(fetchPage,delay);
    else return fetchPage();
  }
  function open(host){
    if(!host?.closest('#archiveApp.active')||!available())return clear();
    if(!view||view.host!==host||!current(view)){
      clear();
      view={host,session:U.snapshot(),revision:0,page:1,employees:[]};
      filters(view);
    }
    return load(view,view.page);
  }
  document.addEventListener('mosh:interface-language',()=>{
    if(!view||!current(view))return;
    filters(view,Object.fromEntries(new FormData(view.form)));
    load(view,view.page);
  });
  for(const event of ['mosh:logout-complete','mosh:session-expired'])document.addEventListener(event,clear);
  document.addEventListener('mosh:permissions-applied',()=>{if(view&&!current(view))clear()});
  window.MoshDirectWorkArchive={open,clear,available};
})();
