/* Task-linked needs, department queues and personal requests share projections
 * from the authenticated API. Quotes, totals and fleet notes live elsewhere. */
(() => {
  'use strict';
  if (window.OperationsRequests) return;
  const api = window.MoshApi;
  const path = '/operations/requests';
  const views = new Map(), pending = new Map(), retries = new WeakMap();
  const str = v => String(v ?? '');
  const E = value => str(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const tr = (ar,en) => document.documentElement.lang === 'en' ? en : ar;
  const code = value => '<bdi dir="ltr" data-mosh-record>'+E(value)+'</bdi>';
  const text = value => '<bdi dir="auto" data-mosh-record>'+E(value)+'</bdi>';
  const uniq = () => crypto.randomUUID();
  const user = () => str(api?.user?.id);
  const types = {
    logistics:['طلب لوجستي','Logistics request','سيارة للمصوّر، نقل معدات أو توصيل ملفات','Driver, equipment transfer or file delivery'],
    purchase:['طلب شراء','Purchase request','تأمين مذيعة، استئجار معدات أو طباعة بروشورات','Host, equipment rental or printing'],
    employee:['طلب من موظف','Ask a colleague','إرسال رابط الصور أو تحديد مكان الملفات','Share a link or locate project files']
  };
  const typeName = k => tr(...types[k]);
  const reference = r => [r.requestNo,r.orderNo].filter(Boolean).map(code).join(' · ');
  const paths = {
    logistics:'M5.5 2.5A3.5 3.5 0 0 0 2 6c0 2.5 3.5 6 3.5 6S9 8.5 9 6a3.5 3.5 0 0 0-3.5-3.5Zm0 3.5v.1M18.5 11a3.5 3.5 0 0 0-3.5 3.5c0 2.5 3.5 6.5 3.5 6.5S22 17 22 14.5a3.5 3.5 0 0 0-3.5-3.5Zm0 3.5v.1M13 21H6a3 3 0 0 1 0-6h4M13 5h3a3 3 0 0 1 3 2',
    purchase:'M2 4h3l3 12h11l3-9H6M9 11h10M10 20a1 1 0 1 1-2 0 1 1 0 1 1 2 0M19 20a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
    employee:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2c0-7 16-7 16 0v2',
    mic:'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0ZM5 10v1a7 7 0 0 0 14 0v-1M12 18v4m-3 0h6',
    play:'M6 4l13 8-13 8Z',pause:'M8 5v14M16 5v14',stop:'M6 6h12v12H6Z',
    trash:'M3 6h18M9 6V3h6M5 6l1 15h12l1-15M10 10v7m4-7v7',
    refresh:'M20 9a8 8 0 0 0-14-3L3 9m0-6v6h6M4 15a8 8 0 0 0 14 3l3-3m0 6v-6h-6',
    calendar:'M3 5h18v16H3ZM7 3v4m10-4v4M3 10h18m-13 5 3 3 5-5',
    inbox:'M3 14 6 5h12l3 9v6H3ZM3 14h5l2 3h4l2-3h5',
    active:'M3 7h18v13H3ZM9 7V4h6v3M3 11q9 4 18 0m-9 0v4',
    history:'M4 9a9 9 0 1 1 0 6M3 4v6h6m3-3v5l3 2',
    plus:'M4 12h16M12 4v16',check:'M4 12l5 5L20 6', close:'M6 6l12 12M6 18 18 6',
    alert:'M12 3 2 20h20L12 3Zm0 6v5m0 3v.2',file:'M16 6 7 15a2 2 0 0 0 3 3L20 8a4 4 0 0 0-6-6L3 13a6 6 0 0 0 9 9l9-9'
  };
  const icon = k => '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>';
  function button(action,caption,cls='',id='',attrs='') {
    return '<button type="button" class="r35-ui-navigation '+cls+'" data-or="'+action+'"'+
      (id?' data-or-id="'+E(id)+'"':'')+' '+attrs+'>'+caption+'</button>';
  }
  const tool = (action,ico,label) => button(action,icon(ico),'or-icon','','aria-label="'+E(label)+'" title="'+E(label)+'"');
  const empty = value => '<p class="or-empty">'+value+'</p>';
  const field = (caption,control) => '<label><span>'+caption+'</span>'+control+'</label>';
  const opt = (id,name) => '<option data-mosh-record value="'+E(id)+'">'+E(name)+'</option>';
  const options = people => (people||[]).map(p=>opt(p.id,p.name)).join('');
  const select = (name,body,attrs='') => '<select name="'+name+'" data-mosh-select-search="off" '+attrs+'>'+body+'</select>';
  const safeError = e => e?.message || tr('تعذّر إتمام الطلب. حاول مجدداً.','Could not complete the request. Try again.');
  const date = value => value ? code(str(value).slice(0,10).split('-').reverse().join('/')) : '';
  const dueLabel = r => {
    const at=r.executionTime ?? (r.neededDate===r.due ? r.neededTime : '');
    return r.due ? date(r.due)+(at?' · '+code(at):'') : '';
  };
  const byDate = (a,b) => str(b.updatedAt).localeCompare(str(a.updatedAt));
  const live = v => !!v?.owner && v.owner === user() && views.get(v.el)===v && v.el.isConnected;
  const active = r => ['new','active'].includes(r.status);
  const canFinish = r => !r.workerId && (r.type!=='purchase' || r.financeStatus==='purchased');
  const unread = r => r.unread ? '<strong class="or-new">'+tr('تحديث جديد','New update')+'</strong>' : '';
  function time(value) {
    const d=new Date(value);
    return Number.isNaN(d.getTime()) ? '' : code(d.toLocaleString('en-GB',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Damascus'}));
  }
  function get(taskId='') {
    const url=path+(taskId?'?taskId='+encodeURIComponent(taskId):'');
    const account=user(), key=account+'|'+url;
    if (pending.has(key)) return pending.get(key);
    const read=api.request(url,{cache:'no-store'}).then(data=>{
      if (!account || user()!==account || !Array.isArray(data?.items) || str(data.userId)!==account)
        throw new Error(tr('تعذّرت قراءة الطلبات.','Unable to load requests.'));
      return data;
    }).finally(()=>{if (pending.get(key)===read) pending.delete(key);});
    pending.set(key,read);
    return read;
  }

  // Only the first applicable branch supplies a card. A due date wins over
  // today's update, so comments cannot accidentally hide an overdue job.
  function bucket(r,today) {
    if (!active(r)) return -1;
    if (r.status==='new') return 0;
    return r.type!=='logistics' && r.due===today ? 2 : 1;
  }
  function severity(r,today) {
    if (r.pendingConfirmation) return 3;
    if (r.type==='logistics'){
      const due=dispatchDate(r),at=dispatchTime(r);
      if(due && (due<today || (due===today && at && !r.dispatch?.startedAt && at<localClock.format(nowMs()))))return 2;
      if(r.dispatch?.pausedAt)return 1;
    }
    if (r.status!=='active') return 0;
    if (r.due) return r.due<today ? 2 : 0;
    return !r.updatedToday ? 1 : 0;
  }
  function source(r,withTask=true) {
    return [text(r.creatorName),r.department&&text(r.department),withTask&&r.taskNo&&code(r.taskNo)].filter(Boolean).join(' · ');
  }
  function message(r) {
    return r.result || r.lastUpdate || (r.details!==r.title && r.details) || '';
  }
  function mini(r,withTask=true) {
    const update=r.result || r.lastUpdate;
    const statusOnly=r.linkedOnly ? tr('حالة الطلب فقط','Status only') : '';
    return button('detail',
      '<span class="or-line"><strong>'+text(r.title)+'</strong>'+reference(r)+unread(r)+'</span>'+
      '<small>'+[typeName(r.type),r.stage&&text(r.stage),source(r,withTask),r.ownerName&&text(r.ownerName),statusOnly].filter(Boolean).join(' · ')+'</small>'+
      (message(r)?'<span class="'+(update?'or-multiline':'or-snippet')+'">'+text(message(r))+'</span>':''),
      'or-mini',r.id);
  }
  function financeNotice() {
    return '<small class="or-disclosure">'+tr('هذه المعلومات ظاهرة لصاحب الطلب. أضف الأسعار والعروض في الموافقة المالية فقط.','The requester sees this information. Enter prices and offers only in Financial approval.')+'</small>';
  }
  function owners(data,type,caption) {
    return data.manager?.[type] && data.owners?.[type]?.length ?
      field(tr('المسؤول عن التنفيذ','Assigned to'),select('ownerId',opt('',caption)+options(data.owners[type]))) : '';
  }
  const dispatchDate = r => r.due || (r.status==='new' ? r.neededDate : '');
  const dispatchTime = r => r.executionTime ?? r.dispatch?.time ?? (r.neededDate===dispatchDate(r) ? r.neededTime : '');
  const nowMs = () => Date.now()+(Number(api.serverOffset)||0);
  const localClock = new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Damascus',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  function elapsed(seconds){
    const n=Math.max(0,Math.floor(seconds||0));
    return [Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(x=>String(x).padStart(2,'0')).join(':');
  }
  function timer(start,subtract=0){
    if(!start)return '';
    const origin=Date.parse(start)+1000*subtract;
    return '<bdi dir="ltr" data-or-timer="'+E(origin)+'">'+elapsed((nowMs()-origin)/1000)+'</bdi>';
  }
  function tickTimers(){
    if(document.hidden)return;
    for(const node of document.querySelectorAll('.or-root [data-or-timer]')){
      const value=elapsed((nowMs()-Number(node.dataset.orTimer))/1000);
      if(node.textContent!==value)node.textContent=value;
    }
  }

  function availability(overview){
    if(!overview)return '';
    const {workers=[],vehicles=[]}=overview;
    const group=(key,title,items,states,state,renderItem)=>{
      const counts=states.map(([label,tone],index)=>{
        const n=items.filter(item=>state(item)===index).length;
        return n||!index?'<span class="or-count '+tone+'"><b>'+n+'</b> '+label+'</span>':'';
      }).join('');
      const rows=items.map(item=>{
        const [label,tone]=states[state(item)];
        return '<div class="or-unit">'+text(item.name)+'<span class="or-count '+tone+'">'+label+'</span>'+renderItem(item)+'</div>';
      });
      return '<details data-or-group="'+key+'"><summary><strong>'+title+'</strong>'+counts+'</summary>'+
        (rows.join('')||empty(tr('لا توجد بيانات بعد','No records yet')))+'</details>';
    };
    const team=group('team',tr('الفريق','Team'),workers,[
      [tr('متاح','Available'),'good'],[tr('مكلّف','Assigned'),'work'],[tr('خارج الدوام','Off duty'),'off']
    ],w=>w.busy?1:w.inside?0:2,()=> '');
    const cars=group('fleet',tr('السيارات','Vehicles'),vehicles,[
      [tr('متاحة','Available'),'good'],[tr('محجوزة','Reserved'),'wait'],[tr('في مشوار','On a trip'),'work'],[tr('متوقفة','Out of service'),'late']
    ],car=>car.disabled?3:car.reserved?1:car.away?2:0,car=>
      (car.disabled?text(car.reason):car.driver?text(car.driver):'')+vehicleAction(car));
    return '<div class="or-overview">'+team+cars+'</div>';
  }
  function vehicleAction(car){
    if(!car || car.away || car.reserved)return '';
    return button('vehicle',car.disabled?tr('إعادة للخدمة','Return to service'):tr('إيقاف السيارة عن الخدمة','Mark out of service'),
      car.disabled?'or-success':'or-danger',car.name);
  }
  const reportLabels={
    fuel:['بحاجة بنزين','Fuel needed'],maintenance:['بحاجة صيانة','Maintenance needed'],
    accident:['حصل حادث','Accident'],extra:['مشاوير إضافية','Extra trips'],notes:['ملاحظات المنفّذ','Worker notes']
  };
  function returnNotes(r,d){
    const job=r.dispatch;
    if(!job?.endedAt)return '';
    const flags=[...(job.flags||[])];
    if(job.notes)flags.push('notes');
    const lines=flags.filter(flag=>Object.hasOwn(reportLabels,flag)).map(flag=>{
      const existing=r.followups?.[flag];
      const content=flag==='notes'?job.notes:flag==='extra'?[job.extraRoute,job.extraBy].filter(Boolean).join(' · '):'';
      const choice=type=>button('followup',typeName(type),'',flag,'data-target="'+type+'"');
      const next=existing?button('detail',tr('تم إنشاء الطلب','Created')+' '+code(existing.requestNo),'or-success',existing.id):
        '<details class="or-route"><summary>'+icon('plus')+tr('إنشاء طلب','Create request')+'</summary><div class="or-line">'+choice('logistics')+choice('purchase')+'</div></details>';
      return '<div class="or-flag"><div><strong>'+tr(...reportLabels[flag])+'</strong>'+
        (content?'<p class="or-multiline">'+text(content)+'</p>':'')+'</div>'+next+'</div>';
    });
    const car=d.logisticsOverview?.vehicles?.find(c=>c.name===job.vehicle);
    if(r.pendingConfirmation && car && !car.disabled && !car.reserved && !car.away) lines.push(vehicleAction(car));
    return lines.length?'<div class="or-report">'+lines.join('')+'</div>':'';
  }
  function dispatchSummary(r,d,full=false){
    const job=r.dispatch;
    if(!job)return '';
    const info=[],driver=job.specialty==='driver';
    if(job.vehicle)info.push(text(job.vehicle));
    if(job.destination)info.push(text(job.destination));
    if(job.endedAt){
      info.push(tr('مدة العمل','Working time')+' '+code(elapsed(job.seconds)));
      if(full || job.pausedSeconds)info.push(tr('تعليق','Paused')+' '+code(elapsed(job.pausedSeconds)));
      if(full){
        info.push(tr('انتظار البدء','Waiting to start')+' '+code(elapsed(job.waitSeconds)));
        info.push(tr('إجمالي التكليف','Total assignment')+' '+code(elapsed(job.totalSeconds)));
        if(job.confirmedAt)info.push(tr('انتظار التأكيد','Waiting for confirmation')+' '+code(elapsed(job.confirmationWaitSeconds)));
      }
    }else if(job.pausedAt){
      info.push(tr('معلّق منذ','Paused for')+' '+timer(job.pausedAt));
      info.push(text(job.pauseReason));
    }else if(job.startedAt){
      info.push((driver?tr('في مشوار منذ','On trip for'):tr('وقت العمل','Working time'))+' '+timer(job.startedAt,job.pausedSeconds));
    }else info.push(driver?tr('بانتظار الانطلاق','Waiting for departure'):tr('بانتظار البدء','Waiting to start'));
    if(full && job.details && job.details!==r.details)info.push(text(job.details));
    return '<div class="or-line or-progress">'+info.join(' · ')+'</div>'+returnNotes(r,d);
  }
  function actions(r,data,full=false) {
    if (r.linkedOnly) return '';
    const log=r.type==='logistics', buy=r.type==='purchase';
    const output=[];
    if (r.status==='new' && r.canTake) {
      if(log)output.push(button('assign',tr('تجهيز الطلب وتكليف موظف','Prepare and assign'),'or-primary'));
      if (buy) {
        output.push(owners(data,r.type,tr('إسناد إليّ','Assign to me')));
        output.push(field(tr('التسليم المتوقع (اختياري)','Due (optional)'),'<input type="date" name="takeDue" data-or-version="'+E(r._version)+'" min="'+E(data.today)+'">'));
      }
      if(buy)output.push(button('take',tr('إنشاء طلب شراء','Create purchase request'),'or-primary'));
    }
    if (r.status==='active' && r.canAct) {
      if(log && r.pendingConfirmation){
        output.push(button('confirm',icon('check')+tr('تم التنفيذ','Confirm completion'),'or-success'));
      }else{
        if(log && (!r.workerId || (!r.dispatch?.startedAt && full)))output.push(button('assign',
          r.workerId?tr('متابعة التعيين','View assignment'):tr('تعيين موظف','Assign worker'),'or-accent'));
        output.push(button('edit',tr('تحديث الحالة','Update status'),'','','aria-expanded="false"'));
      }
      if (canFinish(r)) output.push(button('done',icon('check')+tr('تم التنفيذ','Complete'),'or-success'));
      if (full && !r.workerId) output.push(button('fail',tr('تعذّر التنفيذ','Unable to complete'),'or-danger'));
    }
    if (buy && r.canFinance) {
      const label=r.financeStatus==='approved'?tr('تسجيل الشراء','Record purchase'):
        r.financeStatus==='purchased'?tr('تفاصيل الشراء','Purchase details'):
        r.financeStatus?tr('متابعة الموافقة','Review approval'):tr('طلب موافقة مالية','Request financial approval');
      output.push(button('finance',label,'or-accent'));
    }
    if (log && !r.workerId && active(r) && (r.canTake || r.canAct)) output.push(button('transfer',tr('تحويل للمشتريات','Transfer to purchasing')));
    if (!output.length) return '';
    return '<div class="or-actions">'+output.join('')+'</div><div class="or-editor"></div><div class="or-error" role="alert"></div>';
  }
  function card(r,data) {
    const rank=severity(r,data.today);
    const log=r.type==='logistics',due=log&&dispatchDate(r),at=log&&dispatchTime(r);
    const warning=rank===2?tr('متأخر عن الموعد','Overdue'):tr('لم يتم تحديث الحالة اليوم ولم يُحدّد موعد التسليم','No update today and no due date');
    const deadline = log && due ? (due===data.today?tr('اليوم','Today'):date(due))+(at?' · '+code(at):'') : r.due ? dueLabel(r) : r.neededDate?tr('المطلوب ','Requested ')+date(r.neededDate)+' '+code(r.neededTime):'';
    const assigned=log&&r.workerName ? tr('المنفّذ','Worker')+' '+text(r.workerName) :
      [r.ownerName,r.workerName].filter(Boolean).map(text).join(' · ');
    return '<article class="or-card'+(due===data.today?' or-today':'')+'" data-rank="'+rank+'" data-or-row="'+E(r.id)+'">'+
      button('detail','<span class="or-line">'+reference(r)+'<small>'+text(r.stage)+'</small>'+unread(r)+'</span><strong>'+text(r.title)+'</strong>','or-card-title',r.id)+
      '<small>'+source(r)+'</small>'+
      (deadline?'<div class="or-date">'+icon('calendar')+deadline+'</div>':'')+
      ((rank===2 || (rank===1&&!r.dispatch?.pausedAt))?'<p class="or-warning">'+icon('alert')+warning+'</p>':'')+
      (message(r)&&!r.pendingConfirmation&&!r.dispatch?.pausedAt?'<p class="or-snippet">'+text(message(r))+'</p>':'')+
      (assigned?'<div class="or-line or-assignee">'+icon('employee')+assigned+'</div>':'')+
      dispatchSummary(r,data)+actions(r,data)+'</article>';
  }
  function queueItem(r,v) {
    const d=v.data;
    return r.type===v.type && (d.manager?.[v.type] || r.canTake || r.ownerId===d.userId || r.workerId===d.userId);
  }
  function department(v) {
    const {data:d,type}=v;
    const log=type==='logistics',manager=d.manager?.[type],member=d.member?.[type];
    const title=log?tr('طلبات اللوجستيات','Logistics requests'):tr('طلبات المشتريات','Purchase requests');
    const list=d.items.filter(r=>queueItem(r,v) && active(r));
    const people=new Map();
    for(const r of list){
      if(r.ownerId) people.set(r.ownerId,r.ownerName);
      if(r.workerId) people.set(r.workerId,r.workerName);
    }
    if (!people.has(v.filter) && v.filter!=='unassigned') v.filter='';
    const filter=manager?field(tr('الموظف','Employee'),select('filter',opt('',tr('جميع الموظفين','All employees'))+
      opt('unassigned',tr('بدون مسؤول','Unassigned'))+[...people].map(([id,name])=>opt(id,name)).join(''))):'';
    const tools=[
      log && manager ? button('dispatch-settings',tr('إدارة السيارات','Manage vehicles')) : '',
      log && d.worker ? button('desk',tr('عملي الميداني','My assignments')) : '',
      log && (member || manager || d.worker) ? button('dispatch-history',tr('سجل الحركة','Activity log')) : '',
      !log && (d.approvals?.length||d.accounting) ? inboxButton(d) : '',
      !log && d.canConfigure ? button('finance-settings',tr('مستويات الموافقات المالية','Financial approval limits')) : '',
      button('history',icon('history')+tr('سجل الطلبات','Request history')),
      tool('refresh','refresh',tr('تحديث','Refresh')),
      member || manager ? button('direct',icon('plus')+(log?tr('طلب لوجستي جديد','New logistics request'):typeName(type)),'or-primary') : ''
    ].join('');
    const visible=list.filter(r=>!v.filter || (v.filter==='unassigned'?!r.ownerId:r.ownerId===v.filter||r.workerId===v.filter));
    const columns=[tr('طلبات جديدة','New requests'),tr('قيد التنفيذ','In progress')];
    if(!log)columns.push(tr('تسليم اليوم','Due today'));
    const clear=v.filter?button('clear-filter',tr('إلغاء التصفية','Clear filter')):'';
    return '<div class="or-head"><div class="or-line"><h2>'+title+'</h2>'+date(d.today)+'</div><div class="or-line">'+tools+'</div></div>'+
      (log ? availability(d.logisticsOverview) : '')+
      (filter?'<div class="or-filter">'+filter+clear+'</div>':'')+
      '<div class="or-columns'+(log?' or-logistics':'')+'">'+columns.map((label,i)=>{
        const rows=visible.filter(r=>bucket(r,d.today)===i).sort((a,b)=>severity(b,d.today)-severity(a,d.today) || (i===2?str(a.neededTime||'99').localeCompare(str(b.neededTime||'99')):str(a.due||a.createdAt).localeCompare(str(b.due||b.createdAt))));
        return '<section class="or-column"><h3>'+icon(['inbox','active','calendar'][i])+label+'<span>'+rows.length+'</span></h3>'+
          (rows.map(r=>card(r,d)).join('')||empty(tr('لا توجد طلبات','No requests')))+'</section>';
      }).join('')+'</div>';
  }
  function inboxButton(data) {
    const count=data.approvals?.length || 0;
    return button('finance-inbox',tr('الموافقات المالية','Financial approvals')+(count?' ('+count+')':''),'or-accent');
  }
  function approvals(data) {
    const list=data.approvals||[];
    if(!list.length && !data.accounting) return '';
    return '<div class="or-list"><div class="or-line">'+inboxButton(data)+'</div>'+
      list.map(r=>button('finance',reference(r)+text(r.title)+' · '+text(r.stage),'or-line',r.id)).join('')+'</div>';
  }
  const incoming = (r,d) => r.type==='employee' && r.ownerId===d.userId;
  function home(v) {
    const d=v.data;
    const records=d.items.filter(r=>r.unread || (incoming(r,d)&&active(r))).sort((a,b)=>Number(b.unread)-Number(a.unread)||byDate(a,b));
    const unreadCount=records.filter(r=>r.unread).length;
    return '<div class="or-head"><div class="or-line">'+button('mine',icon('inbox')+tr('طلباتي','My requests')+(unreadCount?' ('+unreadCount+')':''),'or-accent')+
      (records.length?'<span>'+tr('وارد وتحديثات','Incoming and updates')+' · '+records.length+'</span>':'')+'</div>'+
      (d.accounting || d.approvals?.length ? inboxButton(d) : '')+'</div>'+
      (records.length?'<div class="or-list or-home">'+records.map(r=>
        '<div class="or-feed" data-or-row="'+E(r.id)+'">'+mini(r)+
        (r.unread?button('read',icon('check')+tr('تم الاطلاع','Mark read')):'')+'</div>').join('')+'</div>':'');
  }
  function taskCard(r) {
    const update=r.result || r.lastUpdate;
    const summary=[typeName(r.type),text(r.creatorName),r.department&&text(r.department),r.ownerName&&text(r.ownerName),
      r.linkedOnly&&tr('حالة الطلب فقط','Status only')].filter(Boolean).join(' · ');
    const stage=r.stage?'<span class="or-task-stage'+(r.status==='done'?' or-task-done':'')+'">'+
      (r.status==='done'?icon('check'):'')+text(r.stage)+'</span>':'';
    const body=message(r)?'<span class="'+(update?'or-multiline':'or-snippet')+'">'+text(message(r))+'</span>':'';
    const latest=r.unread?'<span class="or-task-update"><span class="or-head">'+unread(r)+time(r.updatedAt)+'</span>'+body+'</span>':body;
    return button('detail','<span class="or-head">'+stage+'<span>'+reference(r)+'</span></span>'+
      '<strong>'+text(r.title)+'</strong><small>'+summary+'</small>'+latest+
      '<span class="or-task-open">'+tr('عرض الطلب ←','View request →')+'</span>',
      'or-mini or-task-card'+(r.unread?' or-task-unread':''),r.id);
  }
  function task(v) {
    const rows=v.data.items.filter(r=>r.taskId===v.taskId)
      .sort((a,b)=>Number(!!b.unread)-Number(!!a.unread)||byDate(a,b));
    // Only opening the individual request acknowledges its notification.
    v.onSummary?.(rows.length,rows.some(r=>r.unread));
    return '<h3>'+tr('طلبات المهمة','Task requests')+'</h3>'+
      (rows.length?'<div class="or-list">'+rows.map(taskCard).join('')+'</div>':
        empty(tr('لا توجد طلبات لهذه المهمة بعد.','No requests for this task yet.')));
  }
  function taskLink(r) {
    if(!r.taskId)return '';
    return '<div class="or-linked-task"><span>'+[r.taskNo&&code(r.taskNo),r.taskTitle&&text(r.taskTitle)].filter(Boolean).join(' · ')+
      '</span>'+button('task',tr('فتح المهمة','Open task'),'or-accent',r.id)+'</div>';
  }
  function list(v) {
    const d=v.data, mine=v.mode==='mine', sent=d.items.filter(r=>r.creatorId===d.userId&&r.status!=='transferred');
    const incomingRows=d.items.filter(r=>incoming(r,d));
    let rows=d.items.filter(r=>queueItem(r,v)&&!active(r));
    if(mine) rows=v.tab==='in'?incomingRows:sent;
    rows.sort(byDate);
    const tab=(key,label,count)=>button('tab',label+' ('+count+')','',key,'aria-pressed="'+(v.tab===key)+'"');
    const tabs=mine?'<div class="or-line">'+tab('sent',tr('أرسلتها','Sent'),sent.length)+tab('in',tr('واردة إليّ','Received'),incomingRows.length)+'</div>':'';
    const search=rows.length?'<input type="search" name="search" aria-label="'+tr('بحث في الطلبات','Search requests')+
      '" placeholder="'+tr('ابحث برقم الطلب أو المهمة أو الاسم','Search by request, task or name')+'">':'';
    return tabs+search+'<div class="or-list">'+rows.map(r=>mine&&r.taskId
      ?'<div class="or-linked-row">'+mini(r,false)+taskLink(r)+'</div>':mini(r)).join('')+
      '<p class="or-empty" '+(rows.length?'hidden':'')+'>'+tr('لا توجد طلبات','No requests')+'</p></div>';
  }

  function details(v) {
    const d=v.data,r=d.items.find(row=>row.id===v.id);
    if(!r) return empty(tr('هذا الطلب غير متاح.','This request is unavailable.'));
    const item=(label,val)=>val?'<div><dt>'+label+'</dt><dd>'+val+'</dd></div>':'';
    const fromMine=v.previous?.mode==='mine'&&!!r.taskId;
    const info=item(tr('مقدّم الطلب','Requester'),source(r,!fromMine))+item(tr('الحالة','Status'),text(r.stage))+
      (fromMine?'':item(tr('المهمة','Task'),r.taskTitle&&text(r.taskTitle)))+
      item(tr('تاريخ الطلب','Created'),time(r.createdAt))+item(tr('الوجهة','Destination'),r.destination&&text(r.destination))+
      item(tr('الموعد المطلوب','Requested date'),r.neededDate&&date(r.neededDate)+' '+code(r.neededTime))+
      item(tr('موعد التنفيذ','Due'),dueLabel(r))+item(tr('المسؤول','Coordinator'),r.ownerName&&text(r.ownerName))+
      item(tr('المنفّذ','Worker'),r.workerName&&text(r.workerName));
    const recording=!r.linkedOnly && r.files?.find(f=>f.voice===true);
    const files=(r.files||[]).filter(f=>!f.voice).map(f=>button('file',icon('file')+text(f.name),'',f.key)).join('');
    const update=r.result || r.lastUpdate;
    const log=[...(r.history||[])].reverse();
    return '<section class="or-detail" data-or-row="'+E(r.id)+'"><div class="or-line">'+reference(r)+typeName(r.type)+unread(r)+'</div>'+
      '<h3>'+text(r.title)+'</h3>'+(fromMine?taskLink(r):'')+'<dl>'+info+'</dl>'+
      (r.linkedOnly?'<small>'+tr('متابعة الحالة فقط. التفاصيل متاحة لأطراف الطلب.','Status only. Details are restricted to the people involved.')+'</small>':'')+
      (r.details&&r.details!==r.title?'<p class="or-multiline">'+text(r.details)+'</p>':'')+
      (recording?'<div data-or-voice data-key="'+E(recording.key)+'"></div>':'')+
      (files?'<div class="or-line">'+files+'</div>':'')+
      (update?'<p class="or-update or-multiline"><strong>'+tr('آخر تحديث','Latest update')+'</strong><br>'+text(update)+'</p>':'')+
      dispatchSummary(r,d,true)+actions(r,d,true)+(r.workerId===d.userId&&active(r)&&!r.pendingConfirmation?button('desk',tr('فتح العمل الميداني','View field work'),'or-accent'):'')+
      (log.length?'<details><summary>'+tr('سجل الطلب','Request history')+' ('+log.length+')</summary><ol>'+log.map(h=>
        '<li><small>'+text(h.by)+' · '+time(h.at)+'</small><p class="or-multiline">'+text(h.text)+'</p></li>').join('')+'</ol></details>':'')+
      '</section>';
  }
  function taskRef(task) {
    return task?'<div class="or-line or-task">'+code(task.taskNo||task.id)+text(task.title)+(task.customer?' · '+text(task.customer):'')+'</div>':'';
  }
  function linkedDetails(t) {
    const files=(t.attachments||[]).filter(f=>!f.deletedAt),messages=t.workChat||[];
    const status=window.taskPreviewStatusLabel?.(t)||t.status;
    const fields=[[tr('العميل','Customer'),t.customer],[tr('الحالة','Status'),tr(status,window.MoshLanguage?.translation(status)||status)],
      [tr('القسم','Department'),t.sharedDepartment||t.department],[tr('المسؤول','Assignee'),t.assignee||t.assigneeName],
      [tr('التسليم','Due date'),t.dueDate],[tr('المهمة الرئيسية','Parent task'),t.parentTaskTitle]];
    const section=(title,content)=>content?'<section><h3>'+title+'</h3><div class="or-multiline">'+text(content)+'</div></section>':'';
    return '<article class="or-detail"><div class="or-head"><h3>'+text(t.title||t.name)+'</h3>'+code(t.taskNo||t.number||t.id)+'</div>'+
      section(tr('المطلوب','Task brief'),t.description||t.caption)+
      '<dl>'+fields.filter(([,value])=>value).map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+text(value)+'</dd></div>').join('')+'</dl>'+
      section(tr('ملاحظات المهمة','Task notes'),t.notes)+
      (files.length?'<details><summary>'+tr('المرفقات','Attachments')+' ('+files.length+')</summary>'+
        files.map(f=>'<div class="or-line">'+window.MoshChat34.attachmentHtml(f)+'</div>').join('')+'</details>':'')+
      (messages.length?'<details><summary>'+tr('المحادثة','Conversation')+' ('+messages.length+')</summary>'+
        window.MoshChat34.readOnlyHtml(messages)+'</details>':'')+'</article>';
  }
  // Leave the request, search results and any unfinished response mounted underneath.
  async function openLinkedTask(v,id) {
    const r=v.data?.items.find(row=>row.id===id);
    if(!r?.taskId || v.taskDialog || (v.mode!=='mine' && v.previous?.mode!=='mine'))return;
    const d=document.createElement('dialog'),key=str(r.taskId);
    d.className='or-root';
    d.id='operationsLinkedTaskDialog';
    d.dir=v.el.dir;
    d.setAttribute('aria-labelledby','or-linked-heading');
    d.innerHTML='<header class="or-modal-top">'+button('task-back',tr('رجوع','Back'))+
      '<h2 id="or-linked-heading">'+tr('تفاصيل المهمة','Task details')+'</h2><small>'+tr('للاطلاع فقط','Read only')+
      '</small></header><div class="or-body" aria-live="polite">'+empty(tr('جارٍ تحميل المهمة…','Loading task…'))+'</div>';
    const controller=new AbortController();
    d.querySelector('[data-or=task-back]').addEventListener('click',()=>d.close());
    d.addEventListener('keydown',event=>{if(event.key==='Escape')event.stopPropagation();});
    d.addEventListener('close',()=>{
      controller.abort();
      d.remove();
      v.taskDialog=null;
      if(live(v))void load(v);
    },{once:true});
    v.taskDialog=d;
    document.body.append(d);
    d.showModal();
    const body=d.querySelector('.or-body');
    try {
      // Fetch just the selected task under current permissions, even in a large project.
      const t=await api.request('/tasks/'+encodeURIComponent(key),{cache:'no-store',signal:controller.signal});
      if(!live(v)||!d.open)return;
      if(!t||str(t.id)!==key||t.deletedAt)throw new Error();
      body.innerHTML=linkedDetails(t);
    } catch(e) {
      if(live(v)&&d.open)body.innerHTML=empty([403,404].includes(e.status)
        ?tr('المهمة غير متاحة لهذا الحساب.','This task is unavailable for this account.')
        :tr('تعذّر فتح المهمة. ارجع وحاول مجدداً.','Could not open the task. Go back and try again.'));
    }
  }
  function picker(v) {
    return taskRef(v.data.task)+'<div class="or-picks">'+Object.entries(types).map(([key,labels])=>
      button('choose',icon(key)+'<span><strong>'+typeName(key)+'</strong><small>'+tr(...labels.slice(2))+'</small></span>','or-pick',key)
    ).join('')+'</div>';
  }
  const periods=[
    ['','بدون موعد','No date'],['0','اليوم','Today'],['1','غداً','Tomorrow'],['2','بعد غد','Day after tomorrow'],
    ['3','بعد 3 أيام','In 3 days'],['7','بعد أسبوع','In a week'],['14','بعد أسبوعين','In 2 weeks'],
    ['month','بعد شهر','In a month'],['custom','تحديد تاريخ','Choose a date']
  ];
  // The API supplies the business day in Damascus. Use calendar math, independent of device timezone.
  function relativeDay(today,period) {
    const day=new Date(today+'T00:00:00Z');
    if(period==='month'){
      const target=day.getUTCDate();
      day.setUTCMonth(day.getUTCMonth()+2,0);
      day.setUTCDate(Math.min(target,day.getUTCDate()));
    } else day.setUTCDate(day.getUTCDate()+Number(period));
    return day.toISOString().slice(0,10);
  }
  function schedule(direct,today) {
    const label=direct?tr('موعد التنفيذ المتوقع','Expected date'):tr('متى تحتاجه؟','When do you need it?');
    return '<div class="or-schedule">'+field(label,select('period',periods.map(([id,ar,en])=>opt(id,tr(ar,en))).join('')))+
      '<div class="or-chosen" data-m14-skip-dates hidden><output aria-live="polite"></output>'+
      '<input name="'+(direct?'due':'neededDate')+'" type="date" aria-label="'+tr('تحديد تاريخ','Choose a date')+'" min="'+E(today)+'" hidden disabled></div>'+
      '<label hidden><span>'+tr('الساعة (اختياري)','Time (optional)')+'</span><input type="time" name="neededTime" disabled></label></div>';
  }
  function choosePeriod(v,el) {
    const period=el.value,custom=period==='custom',box=el.closest('.or-schedule');
    const when=box.querySelector('.or-chosen'),day=when.querySelector('input'),clock=box.querySelector('[name=neededTime]');
    when.hidden=clock.closest('label').hidden=clock.disabled=day.disabled=!period;
    day.hidden=!custom;
    day.required=custom;
    day.value=period&&!custom?relativeDay(v.data.today,period):'';
    if(!period) clock.value='';
    const out=when.querySelector('output');
    out.hidden=custom;
    out.innerHTML=day.value?icon('calendar')+text(new Date(day.value+'T00:00:00Z').toLocaleDateString(tr('ar-SY','en-GB'),{weekday:'long',timeZone:'UTC'}))+' '+date(day.value):'';
    if(custom){
      day.focus();
      try {day.showPicker?.();} catch { /* Manual entry remains available. */ }
    }
  }
  function form(v) {
    const {type,people,direct,data}=v;
    const employee=type==='employee',log=type==='logistics';
    const depts=employee?[...new Set(people.map(p=>p.department).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar')):[];
    const recipient=employee ? '<div class="or-grid or-recipient">'+field(tr('القسم','Department'),
      select('department',opt('',tr('اختر القسم','Select department'))+depts.map(dep=>opt(dep,dep)).join(''),'required'))+
      field(tr('الموظف','Employee'),select('recipientId',opt('',tr('اختر الموظف','Select employee')),'required disabled'))+'</div>' :
      direct ? owners(data,type,tr('إسناد إليّ','Assign to me')) : '<div class="or-line or-recipient">'+icon(type)+
        tr('يُرسل إلى','Send to')+' <strong>'+(log?tr('قسم اللوجستيات','Logistics'):tr('قسم المشتريات','Purchasing'))+'</strong></div>';
    const task=data.task;
    const limits=tr('حتى 3 ملفات، 2 ميغابايت لكل ملف.','Up to 3 files, 2 MB each.')+' PDF · JPG · PNG';
    return '<form class="or-form" data-or-form="create"><div class="or-task">'+
      (task?'<div class="or-line">'+code(task.taskNo||task.id)+text(task.title)+(task.customer?' · '+text(task.customer):'')+'</div>':'')+
      '<small>'+tr('مقدّم الطلب','Requester')+' · '+text(api.user.name)+(api.user.department?' · '+text(api.user.department):'')+'</small></div>'+
      recipient+'<div class="or-need"><label for="or-need-text">'+tr('المطلوب','Request')+
      '<small>'+tr('كتابة أو تسجيل صوتي أو الاثنين معاً','Text, voice or both')+'</small></label>'+
      '<div class="or-compose"><textarea id="or-need-text" name="details" rows="2" maxlength="4000" placeholder="'+E(tr(...types[type].slice(2)))+'"></textarea>'+
      '<div data-or-voice></div></div></div>'+
      (direct&&log?field(tr('الوجهة أو الموقع (اختياري)','Destination or location (optional)'),'<input name="destination" maxlength="180">'):'')+
      schedule(direct,data.today)+
      (type==='purchase'?(direct?financeNotice():'<small class="or-disclosure">'+tr('اترك الأسعار وعروض الموردين لقسم المشتريات.','Leave prices and supplier quotes to Purchasing.')+'</small>'):'')+
      '<input type="file" name="attachments" accept=".jpg,.jpeg,.png,.pdf" multiple hidden>'+
      '<div class="or-line or-files" aria-live="polite" hidden></div>'+
      '<div class="or-actions or-send"><button type="submit" class="or-primary r35-ui-navigation">'+
      (direct?tr('إنشاء الطلب','Create request'):tr('إرسال الطلب','Send request'))+'</button>'+
      button('close',tr('إلغاء','Cancel'))+button('attach',icon('file')+tr('إرفاق ملف','Attach file'),'or-attach','','title="'+limits+'"')+'</div></form>';
  }
  function showFiles(v,files) {
    const out=v.el.querySelector('.or-files');
    out.hidden=!files.length;
    out.innerHTML=Array.from(files,f=>text(f.name)).join(' · ')+
      (files.length?button('clear-files',tr('إزالة المرفقات','Remove attachments')):'');
  }
  function editor(r,action) {
    const transfer=action==='transfer',edit=action==='edit',complete=action==='done';
    const title=transfer?tr('تنتقل المسؤولية بالكامل إلى المشتريات.','Responsibility moves to Purchasing.'):
      edit?tr('تحديث لمقدّم الطلب','Update for requester'):complete?tr('نتيجة التنفيذ','Result'):tr('سبب تعذّر التنفيذ','Reason for failure');
    const dateInput=edit && r.type!=='employee';
    const label=edit?tr('إرسال تحديث','Send update'):transfer?tr('تأكيد التحويل','Confirm transfer'):complete?tr('تأكيد التنفيذ','Confirm completion'):tr('إرسال السبب','Send reason');
    return '<form class="or-form" data-or-form="'+(edit?'update':action)+'">'+
      field(title,'<textarea name="note" rows="2" maxlength="'+(transfer?500:2000)+'" '+(transfer?'placeholder="'+tr('سبب التحويل','Reason for transfer')+'" ':'')+(dateInput || transfer || (complete&&r.type!=='employee')?'':'required')+'></textarea>')+
      (dateInput?field(tr('الموعد المتوقع','Due date'),'<input type="date" value="'+E(r.due)+'" name="due" data-previous="'+E(r.due)+'">')+
        '<label hidden><span>'+tr('سبب تغيير الموعد','Reason for rescheduling')+'</span><input name="reason" maxlength="300" disabled></label>':'')+
      (r.type==='purchase'?financeNotice():'')+
      '<div class="or-actions"><button type="submit" class="r35-ui-navigation or-primary">'+label+'</button>'+
      button('cancel',tr('إلغاء','Cancel'))+'</div></form>';
  }
  let dialog;
  function remove(v) {
    if (!v) return;
    v.voice?.destroy();
    v.taskDialog?.close();
    views.delete(v.el);
    v.el.remove();
    if (dialog===v.el) { dialog.close(); dialog=null; }
  }
  function clear() {
    for (const v of views.values()) remove(v);
    pending.clear();
  }
  function error(v,message,row=null) {
    if (!live(v)) return;
    const alert=(row?.isConnected && row.querySelector('.or-error')) || v.el.querySelector('.or-error-main');
    if (alert) alert.textContent=message;
  }
  function heading(v) {
    switch(v.mode){
      case 'picker': return tr('طلب احتياج لهذه المهمة','New request for this task');
      case 'create': return (v.direct ? tr('إنشاء مباشر · ','Direct · ') : '')+typeName(v.type);
      case 'history': return tr('سجل الطلبات','Request history')+' · '+typeName(v.type);
      case 'mine': return tr('طلباتي','My requests');
      default: return tr('تفاصيل الطلب','Request details');
    }
  }
  const renderers={create:form,picker,detail:details,mine:list,history:list,board:department,home,task,approvals:v=>approvals(v.data)};
  // Receipt controls are outside the update form. A notification about a
  // different request must not silently change an assignment back to "me".
  function takeDrafts(v) {
    const drafts=new Map();
    for(const due of v.el.querySelectorAll('[name=takeDue]')){
      const row=due.closest('[data-or-row]'),owner=row.querySelector('[name=ownerId]');
      if(owner?.value || due.value) drafts.set(row.dataset.orRow,{
        version:due.dataset.orVersion,ownerId:owner?.value,due:due.value
      });
    }
    return drafts;
  }
  function restoreTakeDrafts(v,drafts) {
    if(!drafts.size)return;
    for(const due of v.el.querySelectorAll('[name=takeDue]')){
      const row=due.closest('[data-or-row]'),draft=drafts.get(row.dataset.orRow);
      if(!draft)continue;
      const owner=row.querySelector('[name=ownerId]');
      if(!draft.version || draft.version!==due.dataset.orVersion ||
        (draft.ownerId && (!owner || !Array.from(owner.options).some(option=>option.value===draft.ownerId))) ||
        (draft.due && draft.due<due.min)){
        error(v,tr('تغيّرت بيانات الطلب. راجع المسؤول والموعد قبل الإسناد.','Request changed. Check the owner and date before assigning.'),row);
        continue;
      }
      if(draft.ownerId)owner.value=draft.ownerId;
      due.value=draft.due;
    }
  }
  function render(v,placeholder) {
    if (!live(v)) return;
    const modal=v.el===dialog;
    const drafts=takeDrafts(v);
    const expanded=new Set(Array.from(v.el.querySelectorAll('[data-or-group][open]'),node=>node.dataset.orGroup));
    const search=v.el.querySelector('[name=search]')?.value??v.search;
    const body=placeholder??renderers[v.mode](v);
    const header=modal?'<header class="or-modal-top">'+(v.previous?button('back',tr('رجوع','Back')):'')+
      '<h2 id="or-dialog-title" tabindex="-1">'+(v.mode==='create'?icon(v.type):'')+heading(v)+'</h2>'+
      (!['picker','create'].includes(v.mode)?tool('refresh','refresh',tr('تحديث','Refresh')):'')+
      tool('close','close',tr('إغلاق','Close'))+'</header>':'';
    v.voice?.destroy();
    v.el.innerHTML=header+'<div class="or-body">'+body+'<div class="or-error-main" role="alert"></div></div>';
    const voice=v.el.querySelector('[data-or-voice]');
    if(voice){
      const key=voice.dataset.key;
      v.voice=window.MoshRequestVoice.attach(voice,{
        tr,icon,button,live:()=>live(v)&&v.el.contains(voice),report:msg=>error(v,msg),
        download:key?()=>requestFile(v.id,key):null
      });
    }
    restoreTakeDrafts(v,drafts);
    for(const el of v.el.querySelectorAll('[data-or-group]'))el.open=expanded.has(el.dataset.orGroup);
    const filter=v.el.querySelector('[name=filter]');
    if(filter) filter.value=v.filter||'';
    const query=v.el.querySelector('[name=search]');
    if(query && search){query.value=search;input(v,query);}
    if (modal && !placeholder && !v.focused) {
      v.focused=true;
      v.el.scrollTop=0;
      v.el.querySelector('input:not([type=hidden]),select,#or-dialog-title')?.focus({preventScroll:true});
    }
  }
  async function load(v) {
    if (!live(v)) return;
    const current=++v.sequence;
    const ready=()=>live(v)&&current===v.sequence;
    try {
      const [data,people]=await Promise.all([get(v.taskId),
        v.mode==='create' && v.type==='employee'?api.request('/operations/people',{cache:'no-store'}):null]);
      if(!ready()||v.taskDialog)return;
      v.checkedAt=Date.now();
      if(v.taskId && str(data.task?.id)!==v.taskId) throw new Error(tr('هذه المهمة غير متاحة.','Task unavailable.'));
      if(!v.taskId && typeof data.worker==='boolean' && api.operationsRequests?.enabled &&
        (api.operationsRequests.worker!==data.worker || !!api.operationsRequests.logisticsMember!==!!data.member?.logistics)){
        api.operationsRequests.worker=data.worker;
        api.operationsRequests.logisticsMember=!!data.member?.logistics;
        document.dispatchEvent(new Event('mosh:operations-worker-changed'));
      }
      if(v.mode==='create'){
        if(v.type==='purchase'&&!data.canPurchase) throw new Error(tr('إنشاء طلب شراء غير متاح لهذا الحساب.','You cannot create a purchase request.'));
        if(v.direct && !(data.manager?.[v.type] || data.member?.[v.type])) throw new Error(tr('الإنشاء المباشر متاح للقسم المختص.','Only department members can create a direct request.'));
        v.people=people?.items || [];
      }
      if(v.mode==='detail' && !data.items.some(r=>r.id===v.id) && data.approvals?.some(r=>r.id===v.id)){
        remove(v);
        window.OperationsFinance?.inbox();
        return;
      }
      if(v.data && v.el.querySelector('.or-editor form'))return; // preserve the open update and its original version
      // A scheduled departure can become overdue without a change to the request.
      const ranks=v.mode==='board' && v.type==='logistics'
        ? data.items.filter(r=>r.type==='logistics' && active(r)).map(r=>severity(r,data.today)).join('') : '';
      if(v.data && v.ranks===ranks && JSON.stringify(v.data)===JSON.stringify(data) && !v.failed)return;
      v.ranks=ranks;
      v.data=data;v.failed=false;
      render(v);
      if(v.mode==='detail') {
        const r=data.items.find(x=>x.id===v.id);
        if(r?.unread && !r.linkedOnly && v.readVersion!==r._version){
          v.readVersion=r._version;
          await write(v,null,r,{action:'read'});
        }
      }
    } catch (e) {
      if(!ready())return;
      v.failed=true;
      if (!v.data || [401,403,404].includes(e.status)) {
        v.data=null;
        v.onSummary?.(null,false);
        render(v,button('refresh',icon('refresh')+tr('إعادة المحاولة','Retry')));
      }
      error(v,safeError(e));
    }
  }
  function refresh() {
    pending.clear();
    const jobs=[];
    for (const v of views.values()) {
      if (!live(v)) remove(v);
      else if (!v.busy && !v.taskDialog && v.mode!=='create' && !v.el.querySelector('.or-editor form')) jobs.push(load(v));
    }
    return Promise.all(jobs);
  }
  // A shared queue can change without a personal notification. Recheck only
  // visible boards and never replace an edit in progress.
  function recheckVisible(boardsOnly=false) {
    if(document.hidden)return;
    for(const v of views.values()){
      if(!live(v)){remove(v);continue;}
      if(v.mode!=='board' && (boardsOnly || v.mode!=='home'))continue;
      if(!v.checkedAt || Date.now()-v.checkedAt<15000 || v.busy || !v.el.getClientRects().length)continue;
      if(v.el.querySelector('.or-editor form, .or-route[open], [name=filter]:focus, [name=takeDue]:focus, [name=ownerId]:focus'))continue;
      void load(v);
    }
  }
  function mount(container,props) {
    if (!container || !user()) return;
    let el=container.querySelector(':scope > .or-root'),v=views.get(el);
    if (v && v.mode===props.mode && v.type===props.type && v.taskId===props.taskId && live(v)) return v.loading;
    if(v)remove(v);
    for (const stale of views.values()) if(!live(stale))remove(stale);
    el=document.createElement('section');
    container.replaceChildren(el);
    return connect(el,props);
  }
  function modal(props) {
    if (!user() || views.get(dialog)?.busy)return;
    if (dialog)remove(views.get(dialog));
    dialog=document.createElement('dialog');
    dialog.id='operationsRequestDialog';
    dialog.setAttribute('aria-labelledby','or-dialog-title');
    dialog.addEventListener('cancel',event=>{event.preventDefault();if(!views.get(event.target)?.busy)remove(views.get(event.target));});
    dialog.addEventListener('keydown',event=>{if(event.key==='Escape')event.stopPropagation();});
    dialog.addEventListener('close',event=>remove(views.get(event.target)),{once:true});
    document.body.append(dialog);
    const result=connect(dialog,props);
    dialog.showModal();
    return result;
  }
  function connect(el,props) {
    const v={el,owner:user(),sequence:0,tab:'sent',...props};
    el.className='or-root';
    el.dir=tr('rtl','ltr');
    el.dataset.orMode=v.mode;
    views.set(el,v);
    el.addEventListener('click',e=>click(v,e));
    el.addEventListener('change',e=>change(v,e.target));
    el.addEventListener('input',e=>input(v,e.target));
    el.addEventListener('submit',e=>{
      if (!e.target.hasAttribute('data-or-form'))return;
      e.preventDefault();submit(v,e.target);
    });
    if(el===dialog || v.mode==='board' || v.mode==='task') render(v,empty(tr('جارٍ التحميل…','Loading…')));
    return v.loading=load(v);
  }
  function create(type,taskId='') {
    if (!Object.hasOwn(types,type) && type!=='picker')return;
    if ((type==='employee'||type==='picker')&&!taskId)return;
    return modal({mode:type==='picker'?'picker':'create',type,taskId:str(taskId)});
  }
  function toggleFilter(v) {
    const editing=!!v.el.querySelector('.or-editor form');
    for(const el of v.el.querySelectorAll('.or-filter select,.or-filter button'))el.disabled=editing;
  }
  function edit(v,r,row,action) {
    const outlet=row.querySelector('.or-editor');
    const controls=row.querySelector('.or-actions');
    controls.hidden=action!=='cancel';
    controls.querySelector('[data-or=edit]')?.setAttribute('aria-expanded',String(action==='edit'));
    error(v,'',row);
    if (action==='cancel'){
      outlet.replaceChildren();
      toggleFilter(v);
      controls.querySelector('button')?.focus();
      load(v);
      return;
    }
    outlet.innerHTML=editor(r,action);
    toggleFilter(v);
    outlet.querySelector('textarea')?.focus();
  }
  function requestFile(id,key) {
    return api.request(path+'/'+encodeURIComponent(id)+'/files/'+encodeURIComponent(key),{binary:true,cache:'no-store'});
  }
  // Assignment and worker dialogs opt into rendering an individual media group.
  // Fetch audio and files only on demand and tear down playback on deselection.
  function media(id,files) {
    if(!id || !files?.length)return '';
    return '<div class="or-root" data-or-media="'+E(id)+'">'+files.map(f=>f.voice?
      '<div data-or-voice data-key="'+E(f.key)+'"></div>':
      button('file',icon('file')+text(f.name),'',f.key)).join('')+'<small role="alert"></small></div>';
  }
  function bindMedia(container) {
    const owner=user(), cleanups=[];
    for(const el of container.querySelectorAll('[data-or-media]')){
      const live=()=>el.isConnected && !!owner && user()===owner;
      const report=message=>{if(live())el.querySelector('[role=alert]').textContent=message;};
      const id=el.dataset.orMedia, voice=el.querySelector('[data-or-voice]');
      const player=voice && window.MoshRequestVoice.attach(voice,{
        tr,icon,button,live,report,download:()=>requestFile(id,voice.dataset.key)
      });
      const click=async e=>{
        const b=e.target.closest('[data-or]');
        if(!b || !live())return;
        e.stopPropagation();
        if(b.dataset.or==='voice-play')return player?.handle('voice-play');
        if(b.dataset.or!=='file')return;
        b.disabled=true;
        try{
          const blob=await requestFile(id,b.dataset.orId);
          if(live()) window.MoshPreview.open({blob,name:b.textContent,size:blob.size});
        }catch(err){report(safeError(err));}
        finally{b.disabled=false;}
      };
      el.addEventListener('click',click);
      cleanups.push(()=>{el.removeEventListener('click',click);player?.destroy();});
    }
    return ()=>cleanups.forEach(fn=>fn());
  }
  async function preview(v,r,key) {
    const file=r.files.find(f=>f.key===key);
    if (!file) return;
    const blob=await requestFile(r.id,key);
    if (live(v))window.MoshPreview.open({blob,name:file.name,size:blob.size});
  }
  async function click(v,e) {
    const b=e.target.closest('button[data-or]');
    if (!b || !live(v) || v.busy) return;
    const row=b.closest('[data-or-row]');
    const id=b.dataset.orId,act=b.dataset.or;
    const r=v.data?.items.find(item=>item.id===row?.dataset.orRow);
    const previous=v.el===dialog?{mode:v.mode,type:v.type,tab:v.tab,taskId:v.taskId,search:v.el.querySelector('[name=search]')?.value}:null;
    try {
      if(act.startsWith('voice-'))return await v.voice?.handle(act);
      switch(act){
        case 'close':return remove(v);
        case 'back':return modal(v.previous);
        case 'refresh': pending.clear();return load(v);
        case 'choose':return modal({mode:'create',type:id,taskId:v.taskId,previous});
        case 'direct':return v.type==='logistics'?window.OperationsDispatch.open():modal({mode:'create',direct:true,type:v.type});
        case 'confirm':return write(v,row,r,{action:'done'});
        case 'followup':return write(v,row,r,{action:'followup',flag:id,target:b.dataset.target});
        case 'vehicle':{
          const car=v.data?.logisticsOverview?.vehicles?.find(c=>c.name===id);
          if(car)return window.OperationsDispatch.vehicle(car,r?.id);
          break;
        }
        case 'detail':return modal({mode:'detail',id,taskId:v.data.items.find(x=>x.id===id)?.linkedOnly?v.taskId:'',previous});
        case 'task':return openLinkedTask(v,id);
        case 'mine':return modal({mode:'mine'});
        case 'history':return modal({mode:'history',type:v.type});
        case 'tab':v.tab=id;return render(v);
        case 'clear-filter':v.filter='';return render(v);
        case 'take':return write(v,row,r,{action:'take',due:row.querySelector('[name=takeDue]')?.value||null,ownerId:row.querySelector('[name=ownerId]')?.value||''});
        case 'read':return write(v,row,r,{action:'read'});
        case 'done':case 'edit':case 'transfer':case 'fail':case 'cancel':return edit(v,r,row,act);
        case 'file':return await preview(v,r,id);
        case 'attach':return b.form.elements.attachments.click();
        case 'clear-files':b.form.elements.attachments.value='';return showFiles(v,[]);
        case 'finance':return await window.OperationsFinance.open(id||r.id);
        case 'finance-inbox':return await window.OperationsFinance.inbox();
        case 'finance-settings':if(v.data.canConfigure)return await window.OperationsFinance.settings();break;
        case 'assign':return await window.OperationsDispatch.open(r.id);
        case 'dispatch-settings':return await window.OperationsDispatch.settings();
        case 'desk':return await window.OperationsDispatch.desk();
        case 'dispatch-history':return await window.OperationsDispatch.history();
      }
    } catch (e) {error(v,safeError(e),row);}
  }
  function change(v,el) {
    if(!live(v)||v.busy)return;
    if(el.name==='period')choosePeriod(v,el);
    if(el.name==='attachments')showFiles(v,el.files);
    if(el.name==='filter'){v.filter=el.value;render(v);}
    if(el.name==='department'){
      const recipient=el.form.elements.recipientId;
      recipient.innerHTML=opt('',tr('اختر الموظف','Select employee'))+options(v.people.filter(p=>p.department===el.value));
      recipient.disabled=!el.value;
    }
    if(el.name==='due') input(v,el);
  }
  function input(v,el) {
    if(!live(v)||v.busy)return;
    if(el.name==='due' && el.form?.elements.reason) {
      const r=el.form.elements.reason,needed=!!el.dataset.previous && el.dataset.previous!==el.value;
      r.disabled=!needed;
      r.required=needed;
      r.closest('label').hidden=!needed;
    }
    if(el.name==='search') {
      const q=el.value.trim().toLocaleLowerCase();
      let count=0;
      for(const row of v.el.querySelectorAll('.or-mini')){
        const entry=row.closest('.or-linked-row')||row;
        entry.hidden=!!q&&!entry.textContent.toLocaleLowerCase().includes(q);
        if(!entry.hidden)count++;
      }
      v.el.querySelector('.or-empty').hidden=count>0;
    }
  }
  function submit(v,form) {
    if (!live(v) || v.busy)return;
    const row=form.closest('[data-or-row]');
    const r=v.data.items.find(item=>item.id===row?.dataset.orRow);
    const fields=new FormData(form),value=k=>str(fields.get(k)).trim();
    const action=form.dataset.orForm;
    let payload;
    if(action==='create'){
      if(v.voice?.recording)return;
      payload={type:v.type,details:value('details')};
      if(v.taskId)payload.taskId=v.taskId;
      if(!payload.details && !v.voice?.file){
        error(v,tr('اكتب المطلوب أو سجّل رسالة صوتية.','Describe your request or record a voice message.'));
        form.elements.details.focus();
        return;
      }
      if(v.direct){
        payload.direct=true;
        if(value('due'))payload.due=value('due');
        if(value('ownerId'))payload.ownerId=value('ownerId');
      }
      for(const k of ['recipientId','destination','neededTime','neededDate']) if(value(k))payload[k]=value(k);
      if(payload.neededTime && !payload.neededDate && !payload.due)return error(v,tr('حدّد تاريخاً للساعة المختارة.','Select a date for this time.'));
      if(payload.neededTime && payload.due)payload.neededDate=payload.due;
    } else {
      if(!r)return;
      payload={action};
      if(action==='transfer')payload.reason=value('note');
      else payload.note=value('note');
      if(fields.has('due'))payload.due=value('due')||null;
      if(fields.has('reason'))payload.reason=value('reason');
      if(action==='update'&&!payload.note && str(payload.due)===str(r.due))
        return error(v,tr('اكتب تحديثاً أو غيّر الموعد.','Enter an update or change the date.'),row);
    }
    return write(v,row,r,payload,Array.from(form.elements.attachments?.files||[]));
  }
  function readFile(file) {
    return new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onload=()=>resolve({name:file.name,content:reader.result});
      reader.onerror=()=>reject(new Error(tr('تعذّرت قراءة المرفق.','Could not read the attachment.')));
      reader.readAsDataURL(file);
    });
  }
  function recorder(host,options){
    const voice=window.MoshRequestVoice.attach(host,{tr,icon,button,...options});
    host.addEventListener('click',event=>{
      const action=event.target.closest('button[data-or]')?.dataset.or;
      if(action?.startsWith('voice-'))voice.handle(action);
    });
    return voice;
  }
  async function addMedia(payload,voice,files=[]){
    if(voice)payload.voice=await readFile(voice);
    if(files.length){
      if(files.length>3||files.some(f=>!f.size||f.size>2*1024*1024||!/\.(pdf|jpe?g|png)$/i.test(f.name)))
        throw new Error(tr('أرفق حتى 3 ملفات PDF أو JPG أو PNG بحجم أقصى 2 ميغابايت لكل ملف.','Attach up to three PDF, JPG or PNG files of 2 MB each or less.'));
      payload.files=await Promise.all(files.map(readFile));
    }
  }
  async function write(v,row,r,payload,files=[]) {
    if (!live(v) || v.busy)return;
    const target=row||v.el;
    const controls=[...target.querySelectorAll('button:enabled,input:enabled,textarea:enabled,select:enabled')];
    v.busy=true;
    target.setAttribute('aria-busy','true');
    for(const field of controls)field.disabled=true;
    error(v,'',row);
    let saved=false;
    try {
      if(r)payload.version=r._version;
      else await addMedia(payload,v.voice?.file,files);
      if(!live(v))return;
      // Retrying an ambiguous network response should not create a duplicate.
      const fingerprint=JSON.stringify(payload);
      const previous=retries.get(target);
      payload.requestId=previous?.fingerprint===fingerprint?previous.requestId:uniq();
      retries.set(target,{fingerprint,requestId:payload.requestId});
      const response=await api.request(path+(r?'/'+encodeURIComponent(r.id):''),{method:'POST',body:payload});
      if(!live(v))return;
      if(!response?.id)throw new Error(tr('تعذّر تأكيد حفظ الطلب.','Could not confirm this save.'));
      retries.delete(target);
      saved=true;
    } catch (e) {
      if(!e.network && e.status<500)retries.delete(target);
      error(v,safeError(e),row);
    } finally {
      v.busy=false;
      target.removeAttribute('aria-busy');
      for(const field of controls)field.disabled=false;
    }
    if(!saved||!live(v))return;
    if(v.el===dialog && !['read','followup'].includes(payload.action)){
      const back=v.previous;
      remove(v);
      if(back && ['history','mine'].includes(back.mode))modal(back);
    } else if(row) {
      row.querySelector('.or-editor')?.replaceChildren();
      toggleFilter(v);
      const controls=row.querySelector('.or-actions');
      if (controls) controls.hidden=false;
    }
    if(payload.action!=='read') {
      const msg=payload.action==='done'?tr('تم التنفيذ ونُقل الطلب إلى السجل.','Completed and moved to history.'):
        payload.action&&payload.action!=='followup'?tr('تم حفظ الطلب.','Request saved.'):tr('تم إنشاء الطلب.','Request created.');
      if(window.MoshUI19?.toast)window.MoshUI19.toast(msg);
      else window.toast?.(msg);
    }
    if(payload.action==='read')void window.MoshAlerts19?.refresh?.(true);
    await refresh();
  }
  window.OperationsRequests={
    create,refresh,clear,media,bindMedia,recorder,addMedia,
    board:(type,container)=>mount(container,{mode:'board',type}),
    mine:()=>modal({mode:'mine'}),
    open:id=>modal({mode:'detail',id:str(id)}),
    task:(taskId,container,onSummary)=>taskId&&mount(container,{mode:'task',taskId:str(taskId),onSummary}),
    home:container=>mount(container,{mode:'home'}),
    approvals:container=>mount(container,{mode:'approvals'})
  };
  for (const event of ['mosh:logout-complete','mosh:session-expired','mosh:account-changed'])document.addEventListener(event,clear);
  for (const event of ['mosh:section-enter','visibilitychange'])document.addEventListener(event,()=>requestAnimationFrame(()=>recheckVisible()));
  setInterval(()=>recheckVisible(true),60000);
  setInterval(tickTimers,1000);
})();
