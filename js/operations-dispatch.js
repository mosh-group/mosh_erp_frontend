// Private dispatch records stay outside the shared task and request caches.
(() => {
  'use strict';
  const endpoint = '/operations/dispatch';
  const user = () => window.MoshApi?.user?.id;
  const esc = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;')
    .replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
  const text = (ar,en) => window.MoshLanguage?.uiCaption?.(ar,en) ?? ar;
  const msg = (ar,en) => esc(text(ar,en));
  const labels = {
    driver:['سائق','Driver'], maintenance:['صيانة','Maintenance'],
    services:['خدمات عامة','General services'], transport:['نقل وتجهيز','Transport and setup']
  };
  const reports = {
    fuel:['السيارة بحاجة بنزين','Fuel needed'], maintenance:['السيارة بحاجة صيانة','Maintenance needed'],
    accident:['حصل حادث','Accident'], extra:['نفّذت مشاوير إضافية','Additional trips']
  };
  const pages = {
    worker:['لوحة التنفيذ','My assignments'], settings:['اختصاصات الموظفين والسيارات','Team specialties and vehicles'],
    assignment:['تعيين منفّذ','Assign worker'], history:['سجل الحركة','Activity log']
  };
  const button = (action,label,primary=false) => '<button type="button" data-od="'+action+'" class="btn'+
    (primary?' primary':'')+'">'+label+'</button>';
  const submit = label => '<button type="submit" class="btn primary">'+label+'</button>';
  const item = (label,value) => value ? '<div><dt>'+label+'</dt><dd data-mosh-record>'+esc(value)+'</dd></div>' : '';
  const option = (value,label,selected=false) => '<option value="'+esc(value)+'"'+(selected?' selected':'')+'>'+esc(label)+'</option>';
  const serviceOptions = (s,empty) => (empty?option('',empty):'')+Object.entries(labels)
    .map(([key,value])=>option(key,text(...value),s===key)).join('');
  const duration = seconds => [Math.floor(seconds/3600), Math.floor(seconds/60)%60, seconds%60]
    .map(n=>String(n).padStart(2,'0')).join(':');
  const date = value => new Date(value).toLocaleString('en-GB',{timeZone:'Asia/Damascus',dateStyle:'short',timeStyle:'short'});
  const live = stamp => '<bdi class="od-clock" dir="ltr" data-od-clock="'+esc(stamp)+'"></bdi>';
  const historyButton = () => button('history',msg(...pages.history));
  const views = new WeakMap();
  let timer, dialogSequence=0;

  function tick(){
    const nodes = document.querySelectorAll('.od-panel [data-od-clock]');
    if(!nodes.length){clearInterval(timer);timer=null;return;}
    const now = Date.now() + (Number(window.MoshApi.serverOffset) || 0);
    for(const el of nodes)el.textContent = duration(Math.max(0,Math.floor((now-Date.parse(el.dataset.odClock))/1000)));
  }
  function current(view){
    return views.get(view.panel)===view && view.panel.isConnected && user()===view.owner &&
      (!view.dialog || view.dialog.open);
  }
  function panel(mode,container){
    const owner=user();
    if(!owner)return null;
    let dialog=null;
    const host=document.createElement('section');
    host.className='od-panel';
    if(container)container.replaceChildren(host);
    else{
      dialog=document.createElement('dialog');
      dialog.id='odDispatch'+(++dialogSequence);
      dialog.className='r19-dialog od-dialog';
      dialog.setAttribute('aria-label',text(...pages[mode]));
      dialog.append(host);
      document.body.append(dialog);
      dialog.addEventListener('close',()=>dialog.remove(),{once:true});
      dialog.showModal();
    }
    const view={owner,mode,panel:host,dialog};
    views.set(host,view);
    host.addEventListener('click',e=>{
      const target=e.target.closest('button[data-od]');
      if(target && current(view))action(view,target.dataset.od,target);
    });
    host.addEventListener('submit',e=>{
      e.preventDefault();
      if(current(view))send(view,e.target);
    });
    host.addEventListener('change',e=>{
      const field=e.target;
      if(field.name==='specialty')workers(view,field.value);
      if(field.name==='flags' && field.value==='extra'){
        const extra=host.querySelector('[data-od-extra]');
        extra.hidden=!field.checked;
        for(const el of extra.querySelectorAll('input'))el.required=field.checked;
      }
    });
    return view;
  }
  function render(view,body){
    const controls=button('reload',msg('تحديث','Refresh'))+(view.dialog?button('close',msg('إغلاق','Close')):'');
    view.panel.innerHTML='<header><strong>'+msg(...pages[view.mode])+'</strong><div class="od-line">'+controls+'</div></header>'+
      '<div role="alert"></div>'+body;
    if(view.panel.querySelector('[data-od-clock]')){timer ||= setInterval(tick,1000);tick();}
  }
  function workerState(w){
    if(w.busy)return w.startedAt ? msg('قيد التنفيذ','In progress')+' '+live(w.startedAt) : msg('مكلّف بطلب','Assigned');
    return w.inside?msg('متوفر بالشركة','Available'):msg('خارج الشركة','Off duty');
  }
  function setup(d){
    return '<form data-od-form="config"><div class="od-stack"><h4>'+msg('اختصاصات موظفي اللوجستيات','Logistics specialties')+'</h4>'+
      (d.workers.map(w=>'<label class="od-staff"><span><bdi data-mosh-record>'+esc(w.name)+'</bdi><small>'+workerState(w)+'</small></span>'+
        '<select data-mosh-select-search="off" data-od-staff="'+esc(w.id)+'"'+(w.busy?' disabled':'')+'>'+
        serviceOptions(w.specialty,text('بدون اختصاص','No specialty'))+'</select></label>').join('')||
        msg('لا توجد حسابات فعّالة في قسم الخدمات الإدارية.','No active logistics accounts.'))+
      '<h4>'+msg('سيارات الشركة','Company vehicles')+'</h4>'+
      d.vehicles.map(v=>'<div class="od-staff"><div><bdi data-mosh-record>'+esc(v.name)+'</bdi><small>'+
        (v.away?esc(v.driver)+' · '+esc(v.destination):msg('في الشركة','On site'))+
        (v.reading!=null?' · '+esc(v.reading)+' '+msg('كم','km'):'')+'</small></div>'+
        '<button class="btn" type="button" data-od="car-log" data-vehicle="'+esc(v.name)+'">'+msg('السجل','Log')+'</button></div>').join('')+
      '<label>'+msg('اسم السيارة ورقمها، سيارة واحدة في كل سطر','Vehicle and plate, one per line')+
        '<textarea name="vehicles" rows="4" maxlength="25250">'+esc(d.vehicles.map(v=>v.name).join('\n'))+'</textarea></label>'+
      '<footer>'+historyButton()+submit(msg('حفظ الإعدادات','Save settings'))+'</footer></div></form>';
  }
  function workers(view,specialty){
    const list=view.data.workers.filter(w=>w.specialty===specialty), driver=specialty==='driver';
    const zone=view.panel.querySelector('[data-od-list]');
    zone.innerHTML=list.map(w=>'<label class="od-choice"><input type="radio" name="workerId" required value="'+esc(w.id)+'" '+
      (!w.inside || w.busy?'disabled':'')+'><span data-mosh-record>'+esc(w.name)+'</span><small>'+workerState(w)+'</small></label>').join('')||
      '<p>'+msg('لم يتم تحديد موظفين لهذا الاختصاص.','No workers configured for this specialty.')+'</p>';
    view.panel.querySelector('[name=destination]').required=driver;
    view.panel.querySelector('[type=submit]').disabled=!list.some(w=>w.inside&&!w.busy);
    if(zone.querySelector('[data-od-clock]')){timer ||= setInterval(tick,1000);tick();}
  }
  function assignment(d){
    if(d.job)return summary(d.job)+(!d.job.startedAt?'<form data-od-form="release"><footer>'+
      submit(msg('إلغاء التعيين','Release assignment'))+'</footer></form>':'');
    return '<h4 data-mosh-record>'+esc(d.title)+'</h4><form data-od-form="assign">'+
      '<label>'+msg('الاختصاص المطلوب','Specialty')+'<select name="specialty" data-mosh-select-search="off">'+serviceOptions('driver')+'</select></label>'+
      '<div data-od-list></div><div class="od-grid"><label>'+msg('الوجهة أو الموقع','Destination or location')+
      '<input name="destination" value="'+esc(d.destination)+'" maxlength="350"></label>'+
      '<label>'+msg('الوقت المتوقع','Expected time')+(d.due?' · '+esc(d.due):'')+
      '<input type="time" name="time" value="'+esc(d.time)+'"></label></div>'+
      '<footer>'+submit(msg('تعيين وإشعار الموظف','Assign and notify'))+'</footer></form>';
  }
  function summary(job){
    return '<h4><bdi dir="ltr">'+esc(job.requestNo)+'</bdi> · <span data-mosh-record>'+esc(job.title)+'</span></h4>'+
      '<dl>'+item(msg('صاحب الطلب','Requested by'),job.creatorName)+item(msg('المسؤول عن التعيين','Assigned by'),job.assignedByName)+
      item(msg('المنفّذ','Worker'),job.workerName)+item(msg('الوجهة','Destination'),job.destination)+
      item(msg('الموعد','When'),[job.due,job.time].filter(Boolean).join(' '))+
      item(msg('السيارة','Vehicle'),job.vehicle)+item(msg('التفاصيل','Details'),job.details)+'</dl>'+
      (job.startedAt&&!job.endedAt?'<p class="od-running">'+msg('الوقت المنقضي','Elapsed')+' '+live(job.startedAt)+'</p>':'');
  }
  function worker(d,embedded){
    const job=d.job, driver=d.specialty==='driver';
    const info='<div class="od-line"><b>'+msg(...labels[d.specialty])+'</b><span class="od-state" data-in="'+d.inside+'">'+
      (job?(job.startedAt?(driver?msg('في مشوار','On a trip'):msg('قيد التنفيذ','In progress')):msg('طلب جديد','New request')):
        d.inside?msg('متوفر بالشركة','Available on site'):msg('خارج الشركة','Off duty'))+'</span></div>';
    if(!job)return info+'<form data-od-form="presence"><footer>'+historyButton()+
      submit(d.inside?msg('أنا خارج الشركة','Check out'):msg('أنا داخل الشركة','Check in'))+'</footer></form>';
    const start=driver?msg('انطلاق','Depart'):msg('بدء التنفيذ','Start work');
    const finish=driver?msg('تم الرجوع للشركة','Back at the company'):msg('تم التنفيذ','Complete work');
    if(embedded)return info+summary(job)+'<footer>'+historyButton()+button('desk',job.startedAt?finish:start,true)+'</footer>';
    const meter=label=>'<label>'+label+'<input type="number" name="reading" step="1" inputmode="numeric" required min="'+
      esc(job.startReading??0)+'" max="99999999"></label>';
    if(!job.startedAt){
      if(driver&&!d.vehicles.length)return info+summary(job)+'<p>'+msg('لا توجد سيارة متوفرة حالياً.','No vehicle is available.')+'</p>';
      return info+summary(job)+'<form data-od-form="start">'+(driver?'<div class="od-grid"><label>'+msg('السيارة','Vehicle')+
        '<select name="vehicle" required>'+option('',text('اختر السيارة','Select vehicle'))+
        d.vehicles.map(v=>option(v.name,v.name+(v.reading!=null?' · '+v.reading+' '+text('كم','km'):''))).join('')+'</select></label>'+
        meter(msg('العدّاد عند الانطلاق (كم)','Departure reading (km)'))+'</div>':'')+'<footer>'+submit(start)+'</footer></form>';
    }
    return info+summary(job)+'<form data-od-form="finish">'+
      (driver?meter(msg('العدّاد عند الرجوع (كم)','Return reading (km)')+' · '+msg('عند الانطلاق','Departure')+' '+esc(job.startReading))+
        '<div class="od-grid">'+Object.entries(reports).map(([key,caption])=>
          '<label class="od-choice"><input type="checkbox" name="flags" value="'+key+'">'+msg(...caption)+'</label>').join('')+
        '</div><div data-od-extra hidden class="od-grid"><label>'+msg('المشاوير الإضافية','Additional destinations')+
        '<input name="extraRoute" maxlength="1000"></label><label>'+msg('بطلب من','Requested by')+
        '<input name="extraBy" maxlength="250"></label></div>':'')+
      '<label>'+msg('ملاحظات لمسؤول اللوجستيات (اختياري)','Notes for Logistics (optional)')+
      '<textarea name="notes" rows="3" maxlength="1500"></textarea></label><footer>'+submit(finish)+'</footer></form>';
  }
  function reportsPage(view){
    const d=view.data;
    return (view.vehicle?'<h4 data-mosh-record>'+esc(view.vehicle)+'</h4>':'')+
      (d.entries.map(j=>'<details><summary><bdi dir="ltr">'+esc(j.requestNo)+'</bdi> · '+esc(j.workerName)+' · '+esc(j.title)+
        '<small><bdi dir="ltr">'+date(j.endedAt)+'</bdi> · '+(j.vehicle?esc(j.vehicle)+' · '+j.distance+' '+msg('كم','km')+' · ':'')+
        '<bdi dir="ltr">'+duration(j.seconds)+'</bdi></small>'+
        (j.flags.length?'<span class="od-tag">'+j.flags.map(f=>msg(...reports[f])).join(' · ')+'</span>':'')+
        (j.notes?'<small>'+msg('يتضمن ملاحظات','Includes notes')+'</small>':'')+'</summary>'+
        summary(j)+'<dl>'+item(msg('البداية','Start'),date(j.startedAt))+item(msg('النهاية','End'),date(j.endedAt))+
        item(msg('العدّاد','Odometer'),j.vehicle?j.startReading+' — '+j.endReading:'')+
        item(msg('المشاوير الإضافية','Additional destinations'),j.extraRoute)+item(msg('بطلب من','Requested by'),j.extraBy)+
        item(msg('ملاحظات','Notes'),j.notes)+'</dl></details>').join('')||msg('لا توجد حركات مسجلة.','No completed assignments.'))+
      '<footer>'+(view.cursors.length?button('prev',msg('السابق','Previous')):'')+
      (d.before?button('next',msg('التالي','Next')):'')+'</footer>';
  }
  function action(view,key,target){
    if(view.busy && key!=='close')return;
    if(key==='close')view.dialog.close();
    if(key==='desk')open('worker');
    if(key==='history'||key==='car-log')open('history',null,{vehicle:target?.dataset.vehicle});
    if(key==='prev'){view.cursors.pop();load(view);}
    if(key==='next'){view.cursors.push(view.data.before);load(view);}
    if(key==='reload')load(view);
  }
  async function load(view){
    if(!current(view)||view.busy)return;
    view.busy=true;
    render(view,msg('جارٍ التحميل…','Loading…'));
    const q=new URLSearchParams();
    if(view.mode!=='history')q.set('mode',view.mode);
    if(view.id)q.set('id',view.id);
    if(view.vehicle)q.set('vehicle',view.vehicle);
    if(view.cursors.length)q.set('before',view.cursors.at(-1));
    try{
      const d=await window.MoshApi.request(endpoint+(view.mode==='history'?'/history':'')+'?'+q,{cache:'no-store'});
      if(!current(view))return;
      view.data=d;
      if(view.mode==='history')render(view,reportsPage(view));
      if(view.mode==='settings')render(view,setup(d));
      if(view.mode==='assignment'){
        render(view,assignment(d));
        if(!d.job)workers(view,'driver');
      }
      if(view.mode==='worker')render(view,worker(d,!view.dialog));
    }catch(error){
      if(current(view))render(view,'<p role="alert">'+esc(error.message)+'</p>');
    }finally{view.busy=false;}
  }
  async function send(view,form){
    if(view.busy)return;
    const action=form.dataset.odForm;
    const data=new FormData(form);
    const payload={action,version:view.data.version};
    if(action==='config'){
      payload.workers=Array.from(form.querySelectorAll('[data-od-staff]')).filter(x=>x.value)
        .map(x=>({id:x.dataset.odStaff,specialty:x.value}));
      payload.vehicles=data.get('vehicles').split('\n').map(v=>v.trim()).filter(Boolean);
    }else if(action==='presence')payload.inside=!view.data.inside;
    else{
      const id=view.data.id||view.data.job?.id;
      Object.assign(payload,Object.fromEntries(data),{id});
      if(action==='finish')payload.flags=data.getAll('flags');
    }
    const previous=JSON.stringify(payload);
    if(view.pending?.body!==previous)view.pending={body:previous,requestId:crypto.randomUUID()};
    view.busy=true;
    const warning=view.panel.querySelector('[role=alert]');
    warning.textContent='';
    form.inert=true;
    try{
      await window.MoshApi.request(endpoint,{method:'POST',body:{...payload,requestId:view.pending.requestId}});
    }catch(error){
      if(current(view)){
        warning.textContent=error.message;
        warning.scrollIntoView({block:'nearest'});
        form.inert=false;
      }
      return;
    }finally{view.busy=false;}
    if(user()!==view.owner)return;
    view.pending=null;
    if(view.dialog && view.mode==='assignment')view.dialog.close();
    else if(current(view))await load(view);
    if(user()===view.owner)window.OperationsRequests?.refresh?.();
    if(view.dialog && view.mode==='worker'){
      for(const host of document.querySelectorAll('.od-panel')){
        const other=views.get(host);
        if(other && !other.dialog && current(other))load(other);
      }
    }
  }
  function open(mode,container,props={}){
    const view=panel(mode,container);
    if(view)return load(Object.assign(view,{cursors:[]},props));
  }
  for(const event of ['mosh:session-expired','mosh:logout-complete','mosh:account-changed']){
    document.addEventListener(event,()=>{
      document.querySelectorAll('.od-dialog').forEach(d=>d.close());
      document.querySelectorAll('.od-panel').forEach(node=>node.remove());
    });
  }
  window.OperationsDispatch={
    desk:container=>open('worker',container),
    open:id=>open('assignment',null,{id}),
    settings:()=>open('settings'),
    history:()=>open('history')
  };
})();
