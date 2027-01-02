// Private dispatch records stay outside the shared task and request caches.
(() => {
  'use strict';
  const endpoint = '/operations/dispatch';
  const user = () => window.MoshApi?.user?.id;
  const esc = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;')
    .replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
  const text = (ar,en) => document.documentElement.lang === 'en' ? en : ar;
  const msg = (ar,en) => esc(text(ar,en));
  const labels = {
    driver:['مشوار سيارة','Vehicle trip'], maintenance:['صيانة','Maintenance'],
    services:['طلب عام','General request'], transport:['نقل وتجهيز','Transport and setup']
  };
  const reports = {
    fuel:['السيارة بحاجة بنزين','Fuel needed'], maintenance:['السيارة بحاجة صيانة','Maintenance needed'],
    accident:['حصل حادث','Accident'], extra:['نفّذت مشاوير إضافية','Additional trips']
  };
  const pages = {
    worker:['لوحة التنفيذ','My assignments'], settings:['إدارة السيارات','Manage vehicles'],
    assignment:['تجهيز الطلب وتكليف موظف','Prepare and assign'], history:['سجل الحركة','Activity log'],
    vehicle:['حالة السيارة','Vehicle status']
  };
  const button = (action,label,primary=false) => '<button type="button" data-od="'+action+'" class="btn'+
    (primary?' primary':'')+'">'+label+'</button>';
  const submit = label => '<button type="submit" class="btn primary">'+label+'</button>';
  const item = (label,value) => value ? '<div><dt>'+label+'</dt><dd data-mosh-record><bdi>'+esc(value)+'</bdi></dd></div>' : '';
  const option = (value,label) => '<option value="'+esc(value)+'">'+esc(label)+'</option>';
  const icons={
    driver:'M4 10l2-5h12l2 5 2 3v5H2v-5l2-3h16M5 14h2m10 0h2M4 18v2m16-2v2',
    maintenance:'M14 5a5.5 5.5 0 0 0-1 6L4 19a1.8 1.8 0 1 0 2.5 2.5l8-9A5.5 5.5 0 0 0 22 6l-4 4-3-3 4-4a5.5 5.5 0 0 0-5 2Z',
    services:'M9 5H5v16h14V5h-4M9 3h6v4H9zM8 12h8m-8 4h5',
    shareVoice:'M9 5a3 3 0 0 1 6 0v6a3 3 0 1 1-6 0ZM5 10v1a7 7 0 0 0 14 0v-1M12 18v4m-3 0h6',
    shareFiles:'M16 6 7 15a2 2 0 0 0 3 3L20 8a4 4 0 0 0-6-6L3 13a6 6 0 0 0 9 9l9-9',
    send:'M21 3 3 10l7 3 3 8 8-18Zm0 0L10 13'
  };
  const icon = name => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[name]+'"/></svg>';
  const duration = seconds => [Math.floor(seconds/3600), Math.floor(seconds/60)%60, seconds%60]
    .map(n=>String(n).padStart(2,'0')).join(':');
  const date = value => new Date(value).toLocaleString('en-GB',{timeZone:'Asia/Damascus',dateStyle:'short',timeStyle:'short'});
  const live = (stamp,offset=0) => '<bdi class="od-clock" dir="ltr" data-od-clock="'+esc(stamp)+
    '" data-offset="'+esc(offset)+'"></bdi>';
  const elapsed = (start,until,offset=0) => Math.max(0,Math.floor((until-Date.parse(start))/1000)-offset);
  const historyButton = () => button('history',msg(...pages.history));
  const views = new WeakMap();
  let timer, dialogSequence=0;

  function tick(){
    const nodes = document.querySelectorAll('.od-panel [data-od-clock]');
    if(!nodes.length){clearInterval(timer);timer=null;return;}
    const now = Date.now() + (Number(window.MoshApi.serverOffset) || 0);
    for(const el of nodes)el.textContent=duration(elapsed(el.dataset.odClock,now,Number(el.dataset.offset)));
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
      dialog.addEventListener('close',()=>{clearMedia(view);dialog.remove();},{once:true});
      dialog.showModal();
    }
    const view={owner,mode,panel:host,dialog,media:new Map()};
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
      if(field.name==='specialty')service(view,field.value);
      if(field.name==='shareVoice'||field.name==='shareFiles'){
        if(view.id)showMedia(view,field.name,field.checked?sharedFiles(view.data,field.name):[]);
        else directMedia(view,field);
      }
      if(field.name==='flags' && field.value==='extra'){
        const extra=host.querySelector('[data-od-extra]');
        extra.hidden=!field.checked;
        for(const el of extra.querySelectorAll('input')){
          el.disabled=!field.checked;
          el.required=field.checked;
        }
      }
    });
    return view;
  }
  function render(view,body){
    clearMedia(view);
    const title=view.mode==='assignment'&&!view.id?['طلب لوجستي جديد','New logistics request']:pages[view.mode];
    view.dialog?.setAttribute('aria-label',text(...title));
    const controls=(view.mode==='vehicle'?'':button('reload',msg('تحديث','Refresh')))+(view.dialog?button('close',msg('إغلاق','Close')):'');
    view.panel.innerHTML='<header><strong>'+msg(...title)+'</strong><div class="od-line">'+controls+'</div></header>'+
      '<div role="alert"></div>'+body;
    if(view.panel.querySelector('[data-od-clock]')){timer ||= setInterval(tick,1000);tick();}
  }
  function available(v){
    return !v.disabled && !v.away && !v.reserved;
  }
  function vehicleState(v){
    if(v.disabled)return msg('متوقفة عن الخدمة','Out of service')+' · '+esc(v.reason)+
      (v.disabledAt?' · '+live(v.disabledAt):'');
    if(available(v))return msg('متاحة','Available');
    return (v.away?msg('في مشوار','On a trip'):msg('محجوزة','Reserved'))+' · '+
      [v.driver,v.destination].filter(Boolean).map(esc).join(' · ');
  }
  function setup(d){
    return '<form data-od-form="config"><div class="od-stack">'+
      d.vehicles.map(v=>'<div class="od-staff"><div><bdi data-mosh-record>'+esc(v.name)+'</bdi><small>'+
        vehicleState(v)+(v.reading!=null?' · '+esc(v.reading)+' '+msg('كم','km'):'')+'</small></div>'+
        '<div class="od-line"><button class="btn" type="button" data-od="car-log" data-vehicle="'+esc(v.name)+'">'+msg('السجل','Log')+'</button>'+
        (available(v)||v.disabled?'<button type="button" class="btn" data-od="vehicle" data-vehicle="'+esc(v.name)+'">'+
          (v.disabled?msg('إعادة للخدمة','Restore'):msg('إيقاف السيارة','Take out of service'))+'</button>':'')+'</div></div>').join('')+
      '<label>'+msg('اسم السيارة ورقمها، سيارة واحدة في كل سطر','Vehicle and plate, one per line')+
        '<textarea name="vehicles" rows="4" maxlength="25250">'+esc(d.vehicles.map(v=>v.name).join('\n'))+'</textarea></label>'+
      '<footer>'+historyButton()+submit(msg('حفظ الإعدادات','Save settings'))+'</footer></div></form>';
  }
  function vehicle(v,id,parent){
    if(!v)return;
    const view=panel('vehicle');
    if(!view)return;
    Object.assign(view,{data:v,id,parent});
    render(view,'<h4 data-mosh-record>'+esc(v.name)+'</h4><form data-od-form="vehicle">'+
      (v.disabled?'<p>'+vehicleState(v)+'</p>':'<label>'+msg('سبب الإيقاف','Reason for taking it out of service')+
        '<input name="reason" required maxlength="500"></label>')+
      '<footer>'+submit(v.disabled?msg('إعادة للخدمة','Return to service'):msg('إيقاف السيارة عن الخدمة','Take vehicle out of service'))+
      button('close',msg('إلغاء','Cancel'))+'</footer></form>');
  }
  const sharedFiles=(d,name)=>(d.files||[]).filter(f=>!!f.voice===(name==='shareVoice'));
  function clearMedia(view){
    for(const cleanup of view.media.values())cleanup?.();
    view.media.clear();
  }
  function showMedia(view,name,files){
    const slot=view.panel.querySelector('[data-od-media="'+name+'"]');
    if(!slot)return;
    view.media.get(name)?.();
    view.media.delete(name);
    slot.replaceChildren();
    slot.hidden=!files.length;
    if(!files.length)return;
    slot.innerHTML=window.OperationsRequests.media(view.id||view.data.job.id,files);
    view.media.set(name,window.OperationsRequests.bindMedia(slot));
  }
  function directMedia(view,field){
    const slot=view.panel.querySelector('[data-od-media="'+field.name+'"]');
    slot.hidden=!field.checked;
    slot.replaceChildren();
    if(field.name==='shareFiles'){
      if(field.checked)slot.innerHTML='<input type="file" accept=".jpg,.jpeg,.png,.pdf" multiple aria-label="'+
        msg('إضافة المرفقات','Include attachments')+'"><small>'+msg('حتى 3 ملفات، 2 ميغابايت لكل ملف','Up to 3 files, 2 MB each')+' · PDF, JPG, PNG</small>';
      return;
    }
    view.media.get('shareVoice')?.();
    view.media.delete('shareVoice');
    const sync=recording=>{
      view.recording=recording;
      service(view,field.form.elements.specialty.value);
    };
    const warning=view.panel.querySelector('[role=alert]');
    warning.textContent='';
    sync(false);
    if(!field.checked)return;
    const host=document.createElement('div');
    host.className='or-root';
    host.dataset.orVoice='';
    slot.append(host);
    const voice=window.OperationsRequests.recorder(host,{
      live:()=>current(view)&&host.isConnected,report:message=>{warning.textContent=message;},onRecording:sync
    });
    view.voice=voice;
    view.media.set('shareVoice',()=>{voice.destroy();view.voice=null;view.recording=false;});
  }
  function sharing(d){
    const choices=['shareVoice','shareFiles'].filter(name=>!d.id||sharedFiles(d,name).length);
    if(!choices.length)return '';
    return '<fieldset class="od-share"><legend>'+msg('إرسال مع التكليف','Send with assignment')+
      ' <small>'+msg('اختياري','Optional')+'</small></legend><div class="od-grid">'+
      choices.map(key=>'<div><label class="od-choice"><input type="checkbox" name="'+key+'" autocomplete="off">'+icon(key)+
        (key==='shareVoice'?msg('إضافة التسجيل الصوتي','Include voice recording'):msg('إضافة المرفقات','Include attachments'))+
        '</label><div hidden data-od-media="'+key+'"></div></div>').join('')+'</div><small>'+
      msg('يصل للمنفّذ فقط ما تختاره هنا من تسجيلات ومرفقات الطلب.','Only the media you select here will be shared with the worker.')+
      '</small></fieldset>';
  }
  function service(view,key){
    const form=view.panel.querySelector('[data-od-form="assign"]'), driver=key==='driver';
    const vehicle=form.elements.vehicle;
    vehicle.disabled=!driver;
    vehicle.required=driver;
    form.querySelector('[data-od-vehicle]').hidden=!driver;
    form.querySelector('[data-od-worker]').textContent=driver?text('السائق','Driver'):text('المنفّذ','Worker');
    form.querySelector('[data-od-destination]').textContent=driver?text('الوجهة','Destination'):text('الموقع (اختياري)','Location (optional)');
    form.elements.destination.required=driver;
    form.querySelector('[type=submit]').disabled=!!view.recording || !view.data.workers.some(w=>w.inside&&!w.busy) ||
      (driver && !view.data.vehicles.some(available));
  }
  function assignment(d){
    if(d.job)return summary(d.job)+(!d.job.startedAt?'<form data-od-form="release"><footer>'+
      submit(msg('إلغاء التعيين','Release assignment'))+'</footer></form>':'');
    const list=d.workers, cars=d.vehicles.filter(available);
    const none=msg('لا يوجد موظفون متاحون حالياً.','No workers available right now.');
    const source=[d.requestNo,d.creatorName&&text('مقدّم الطلب ','Requested by ')+d.creatorName,d.department,d.taskNo]
      .filter(Boolean).map(s=>'<bdi data-mosh-record>'+esc(s)+'</bdi>').join(' · ');
    return (source?'<div class="od-source">'+source+'</div>':'')+
      (d.title && d.title!==d.details?'<h4 data-mosh-record>'+esc(d.title)+'</h4>':'')+
      '<form data-od-form="assign"><fieldset class="od-types"><legend>'+msg('نوع الطلب','Request type')+'</legend><div>'+
        ['driver','maintenance','services'].map(key=>'<label class="od-choice"><input type="radio" name="specialty" value="'+key+'"'+
          (key==='driver'?' checked':'')+'>'+icon(key)+msg(...labels[key])+'</label>').join('')+'</div></fieldset>'+
      '<label>'+msg('المطلوب','Instructions')+'<textarea rows="2" name="details" maxlength="4000"'+
          '>'+esc(d.details)+'</textarea></label>'+
      '<div class="od-grid"><label><span data-od-worker></span><select name="workerId" required data-mosh-select-search="off">'+
        option('',text('اختر من موظفي القسم','Select department employee'))+
        list.map(w=>'<option value="'+esc(w.id)+'"'+(!w.inside||w.busy?' disabled':'')+'>'+esc(w.name)+' · '+
          (w.busy?msg('مشغول','Busy'):w.inside?msg('متاح','Available'):msg('خارج الشركة','Off duty'))+'</option>').join('')+
        '</select>'+(!list.some(w=>w.inside&&!w.busy)?'<small>'+none+'</small>':'')+'</label>'+
        '<label data-od-vehicle>'+msg('السيارة','Vehicle')+'<select name="vehicle" data-mosh-select-search="off">'+
          option('',text('اختر السيارة','Select vehicle'))+cars.map(v=>option(v.name,v.name)).join('')+'</select>'+
          (!cars.length?'<small>'+msg('لا توجد سيارة متوفرة حالياً.','No vehicle is available.')+'</small>':'')+'</label></div>'+
      '<div class="od-grid od-when"><label><span data-od-destination></span><input name="destination" value="'+esc(d.destination)+'" maxlength="350"></label>'+
        '<label>'+msg('موعد التنفيذ','Scheduled date')+'<input type="date" name="due" value="'+esc(d.due)+'"></label>'+
        '<label>'+msg('الساعة','Time')+'<input type="time" name="time" value="'+esc(d.time)+'"></label></div>'+
      sharing(d)+'<footer>'+submit(icon('send')+msg('تكليف وإرسال','Assign and send'))+button('close',msg('إلغاء','Cancel'))+'</footer></form>';
  }
  function summary(job){
    return '<h4><bdi dir="ltr">'+esc(job.requestNo)+'</bdi> · <span data-mosh-record>'+esc(job.title)+'</span></h4>'+
      '<dl>'+item(msg('المهمة','Task'),job.taskNo)+item(msg('صاحب الطلب','Requested by'),job.creatorName)+item(msg('المسؤول عن التعيين','Assigned by'),job.assignedByName)+
      item(msg('المنفّذ','Worker'),job.workerName)+item(msg('الوجهة','Destination'),job.destination)+
      item(msg('الموعد','When'),[job.due,job.time].filter(Boolean).join(' '))+
      item(msg('السيارة','Vehicle'),job.vehicle)+item(msg('التفاصيل','Details'),job.details)+'</dl>'+
      (job.startedAt&&!job.endedAt?'<div class="od-running">'+msg('وقت التنفيذ','Working time')+
        (job.pausedAt?'<bdi dir="ltr">'+duration(elapsed(job.startedAt,Date.parse(job.pausedAt),job.pausedSeconds))+'</bdi>':live(job.startedAt,job.pausedSeconds))+'</div>':'')+
      (job.pausedAt?'<div class="od-running">'+msg('معلّق منذ','Paused for')+' '+live(job.pausedAt)+
        '<small data-mosh-record>'+esc(job.pauseReason)+'</small></div>':'');
  }
  function worker(d,embedded){
    const job=d.job, driver=job?.specialty==='driver';
    const caption=job?labels[job.specialty]:null;
    const state=job?(job.pausedAt?'paused':job.startedAt?'running':'assigned'):'presence';
    const info='<div class="od-line">'+(caption?'<b>'+msg(...caption)+'</b>':'')+'<span class="od-state" data-phase="'+state+'" data-in="'+d.inside+'">'+
      (job?(job.pausedAt?msg('معلّق','Paused'):job.startedAt?(driver?msg('في مشوار','On a trip'):msg('قيد التنفيذ','In progress')):msg('طلب جديد','New request')):
        d.inside?msg('متوفر بالشركة','Available on site'):msg('خارج الشركة','Off duty'))+'</span></div>';
    if(!job)return info+'<form data-od-form="presence"><footer>'+historyButton()+
      submit(d.inside?msg('أنا خارج الشركة','Check out'):msg('أنا داخل الشركة','Check in'))+'</footer></form>';
    const start=driver?msg('انطلاق','Depart'):msg('بدء التنفيذ','Start work');
    const finish=driver?msg('تم الرجوع للشركة','Back at the company'):msg('تم التنفيذ','Complete work');
    const resume=msg('استئناف التنفيذ','Resume work');
    const details=info+summary(job);
    if(embedded)return details+'<footer>'+historyButton()+button('desk',job.pausedAt?resume:job.startedAt?
      (driver?finish:msg('متابعة التنفيذ','Manage work')):start,true)+'</footer>';
    const head=details+'<div data-od-media="worker" hidden></div>';
    if(job.pausedAt)return head+'<form data-od-form="resume"><footer>'+submit(resume)+'</footer></form>';
    const meter=(label,min=0)=>'<label>'+label+'<input type="number" name="reading" step="1" inputmode="numeric" required min="'+
      esc(min)+'" max="99999999"></label>';
    if(!job.startedAt){
      const cars=d.vehicles||[],assigned=cars.find(v=>v.name===job.vehicle);
      if(driver&&!job.vehicle&&!cars.length)return head+'<p>'+msg('لا توجد سيارة متوفرة حالياً.','No vehicle is available.')+'</p>';
      // Older assignments may have been dispatched before managers selected the vehicle.
      const legacy=driver&&!job.vehicle?'<label>'+msg('السيارة','Vehicle')+
        '<select name="vehicle" required>'+option('',text('اختر السيارة','Select vehicle'))+
        cars.map(v=>option(v.name,v.name+(v.reading!=null?' · '+v.reading+' '+text('كم','km'):''))).join('')+'</select></label>':'';
      return head+'<form data-od-form="start">'+(driver?'<div class="od-grid">'+legacy+
        meter(msg('العدّاد عند الانطلاق (كم)','Departure reading (km)'),assigned?.reading??0)+'</div>':'')+
        '<footer>'+submit(start)+'</footer></form>';
    }
    const pause=msg('تعليق التنفيذ','Pause work');
    return head+'<form data-od-form="finish">'+
      (driver?meter(msg('العدّاد عند الرجوع (كم)','Return reading (km)')+' · '+msg('عند الانطلاق','Departure')+' '+esc(job.startReading),job.startReading)+
        '<div class="od-grid">'+Object.entries(reports).map(([key,caption])=>
          '<label class="od-choice"><input type="checkbox" name="flags" value="'+key+'">'+msg(...caption)+'</label>').join('')+
        '</div><div data-od-extra hidden class="od-grid"><label>'+msg('المشاوير الإضافية','Additional destinations')+
        '<input name="extraRoute" maxlength="1000" disabled></label><label>'+msg('بطلب من','Requested by')+
        '<input name="extraBy" maxlength="250" disabled></label></div>':'')+
      '<label>'+msg('ملاحظات لمسؤول اللوجستيات (اختياري)','Notes for Logistics (optional)')+
      '<textarea name="notes" rows="3" maxlength="1500"></textarea></label>'+
      '<small>'+msg('بعد الإنهاء ينتظر الطلب تأكيد المسؤول.','After finishing, the request awaits coordinator confirmation.')+'</small>'+
      '<footer>'+submit(finish)+(driver?'':button('show-pause',pause))+'</footer></form>'+
      (driver?'':'<form data-od-form="pause" hidden><label>'+msg('سبب التعليق','Reason for pausing')+
        '<textarea name="reason" required rows="2" maxlength="500"></textarea></label><footer>'+
        submit(pause)+button('cancel-pause',msg('إلغاء','Cancel'))+'</footer></form>');
  }
  const period=(label,value)=>value!=null?item(label,duration(value)):'';
  const when=value=>value?date(value):'';
  function downtime(j){
    return '<details><summary>'+msg('توقّف السيارة عن الخدمة','Vehicle downtime')+' · '+esc(j.vehicle)+
      '<small>'+when(j.disabledAt)+' · '+duration(j.seconds)+'</small></summary><dl>'+
      item(msg('السبب','Reason'),j.reason)+item(msg('أوقفها','Disabled by'),j.disabledByName)+
      item(msg('أعادها للخدمة','Restored by'),j.restoredByName)+item(msg('إعادة للخدمة','Restored'),when(j.restoredAt))+
      item(msg('الطلب','Request'),j.requestNo)+'</dl></details>';
  }
  function historyEntry(j){
    if(j.kind==='downtime')return downtime(j);
    return '<details><summary><bdi dir="ltr">'+esc(j.requestNo)+'</bdi> · '+esc(j.workerName)+' · '+esc(j.title)+
      '<small><bdi dir="ltr">'+when(j.endedAt)+'</bdi> · '+(j.vehicle?esc(j.vehicle)+' · '+esc(j.distance)+' '+msg('كم','km')+' · ':'')+
      '<bdi dir="ltr">'+duration(j.seconds)+'</bdi></small>'+
      (j.flags?.length?'<span class="od-tag">'+j.flags.map(f=>reports[f]?msg(...reports[f]):esc(f)).join(' · ')+'</span>':'')+
      (j.notes?'<small>'+msg('يتضمن ملاحظات','Includes notes')+'</small>':'')+'</summary>'+
      summary(j)+'<dl>'+item(msg('وقت التكليف','Assigned'),when(j.assignedAt))+
      item(msg('البداية','Start'),when(j.startedAt))+item(msg('النهاية','End'),when(j.endedAt))+
      item(msg('تأكيد المسؤول','Confirmed'),when(j.confirmedAt))+item(msg('أكّد التنفيذ','Confirmed by'),j.confirmedByName)+
      period(msg('انتظار البدء','Waiting for start'),j.waitSeconds)+period(msg('وقت التنفيذ','Working time'),j.seconds)+
      period(msg('فترات التعليق','Paused time'),j.pausedSeconds)+period(msg('من التكليف حتى الانتهاء','Assigned until finished'),j.totalSeconds)+
      period(msg('انتظار تأكيد المسؤول','Waiting for confirmation'),j.confirmationWaitSeconds)+
      item(msg('العدّاد','Odometer'),j.vehicle?j.startReading+' — '+j.endReading:'')+
      item(msg('المشاوير الإضافية','Additional destinations'),j.extraRoute)+item(msg('بطلب من','Requested by'),j.extraBy)+
      item(msg('ملاحظات','Notes'),j.notes)+
      (j.pauses||[]).map(p=>item(msg('تعليق','Paused')+' · '+when(p.pausedAt)+' — '+when(p.resumedAt),p.reason)).join('')+
      '</dl></details>';
  }
  function reportsPage(view){
    const d=view.data;
    return (view.vehicle?'<h4 data-mosh-record>'+esc(view.vehicle)+'</h4>':'')+
      (d.entries.map(historyEntry).join('')||msg('لا توجد حركات مسجلة.','No completed assignments.'))+
      '<footer>'+(view.cursors.length?button('prev',msg('السابق','Previous')):'')+
      (d.before?button('next',msg('التالي','Next')):'')+'</footer>';
  }
  function action(view,key,target){
    if(view.busy && key!=='close')return;
    if(key==='close')view.dialog.close();
    if(key==='desk')open('worker');
    if(key==='history'||key==='car-log')open('history',null,{vehicle:target?.dataset.vehicle});
    if(key==='vehicle')vehicle(view.data.vehicles.find(v=>v.name===target.dataset.vehicle),null,view);
    if(key==='show-pause'||key==='cancel-pause'){
      const pause=view.panel.querySelector('[data-od-form="pause"]');
      const finish=view.panel.querySelector('[data-od-form="finish"]');
      finish.hidden=key==='show-pause';
      pause.hidden=!finish.hidden;
      if(!pause.hidden)pause.elements.reason.focus();
      else finish.querySelector('[data-od=show-pause]').focus();
    }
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
        if(!d.job)service(view,'driver');
      }
      if(view.mode==='worker'){
        render(view,worker(d,!view.dialog));
        if(d.job?.files?.length)showMedia(view,'worker',d.job.files);
      }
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
      payload.vehicles=data.get('vehicles').split('\n').map(v=>v.trim()).filter(Boolean);
    }else if(action==='vehicle'){
      payload.vehicle=view.data.name;
      payload.disabled=!view.data.disabled;
      if(payload.disabled)payload.reason=data.get('reason').trim();
      if(view.id)payload.id=view.id;
    }else if(action==='presence')payload.inside=!view.data.inside;
    else{
      Object.assign(payload,Object.fromEntries(data));
      const id=view.id||view.data.job?.id;
      if(id)payload.id=id;
      if(action==='assign'){
        payload.shareVoice=data.has('shareVoice');
        payload.shareFiles=data.has('shareFiles');
        payload.details=payload.details.trim();
      }
      if(action==='finish'&&view.data.job.specialty==='driver')payload.flags=data.getAll('flags');
    }
    if(view.recording)return;
    view.busy=true;
    const warning=view.panel.querySelector('[role=alert]');
    warning.textContent='';
    form.inert=true;
    try{
      if(action==='assign' && !view.id){
        if(!payload.details && !view.voice?.file)
          throw new Error(text('اكتب المطلوب أو سجّل رسالة صوتية.','Describe the job or record instructions.'));
        const files=form.querySelector('input[type=file]')?.files;
        await window.OperationsRequests.addMedia(payload,view.voice?.file,Array.from(files||[]));
        if(!current(view))return;
      }
      const previous=JSON.stringify(payload);
      if(view.pending?.body!==previous)view.pending={body:previous,requestId:crypto.randomUUID()};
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
    if(view.mode==='vehicle'){
      view.dialog.close();
      if(view.parent&&current(view.parent)){
        const draft=view.parent.panel.querySelector('[name=vehicles]')?.value;
        const version=view.parent.data.version;
        await load(view.parent);
        const field=view.parent.panel.querySelector('[name=vehicles]');
        if(field&&draft!=null&&view.parent.data.version===version)field.value=draft;
      }
    }else if(view.dialog && view.mode==='assignment')view.dialog.close();
    else if(current(view))await load(view);
    if(user()===view.owner)window.OperationsRequests?.refresh?.();
    if(view.dialog && (view.mode==='worker'||(view.mode==='assignment'&&
      (payload.workerId===view.owner||view.data.job?.workerId===view.owner)))){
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
    vehicle:(v,id)=>vehicle(v,id),
    settings:()=>open('settings'),
    history:()=>open('history')
  };
})();
