/* Personal work board. All assignments and timer changes go through the existing
 * workdesk transaction. Only presentation state belongs to this view. */
(() => {
  'use strict';
  const desk=()=>window.MoshWorkdesk50, inbox=()=>window.MoshTaskInbox49;
  const api=()=>window.MoshApi, model=()=>window.MoshWorkdayModel50;
  const label=(ar,en)=>document.documentElement.lang==='en'?en:ar;
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const str=value=>String(value??'').trim();
  const simple=value=>str(value).normalize('NFKD').replace(/[\p{M}ـ\u200b-\u200f]/gu,'').replace(/[ٱأإآ]/g,'ا').replace(/ى/g,'ي').replace(/[٠-٩]/g,d=>String(d.charCodeAt(0)-1632)).toLowerCase();
  const icons={
    tray:'<path d="m4 5 4-2h8l4 2 2 10v4a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-4L4 5ZM2 14h6l2 3h4l2-3h6M9 9l2 2 4-4"/>',
    grip:'<path stroke-width="3.3" d="M8 5h.1M16 5h.1M8 12h.1M16 12h.1M8 19h.1M16 19h.1"/>',
    down:'<path d="m6 9 6 6 6-6"/>',
    expand:'<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>',
    tag:'<path d="M3 3h9l9 9-9 9-9-9z"/><circle cx="8" cy="8" r="1.5"/>',
    clients:'<path d="M3 21h18M5 21V4l10-2v19m0-12h5v12M8 7h.5M12 7h.5M8 11h.5M12 11h.5M9 21v-5h3v5"/>',
    sort:'<path d="M20 5H10m7 6h-7m4 6h-4M5 4v16m-3-3 3 3 3-3"/>',
    prev:'<path d="M19 12H5m7-7-7 7 7 7"/>',
    close:'<path d="m6 6 12 12M6 18 18 6"/>',
    find:'<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
    calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/>',
    returned:'<path d="M3 8h10a8 8 0 0 1 8 8v3M8 3 3 8l5 5"/>',
    work:'<circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4z"/>',
    opinion:'<path d="M5 17a3 3 0 0 1-2-3V7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H11l-6 4zM7 9h10M7 13h6"/>',
    star:'<path fill="currentColor" d="m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/>',
    layers:'<path d="M2 7 12 2l10 5-10 5L2 7Zm0 5 10 5 10-5M2 17l10 5 10-5"/>',
    pause:'<path d="M8 5v14M16 5v14" stroke-width="3"/>',
    send:'<path d="M21 3 3 10l8 3 3 8zM11 13 21 3"/>',
    time:'<circle cx="12" cy="14" r="8"/><path d="M12 14l3-3M10 2h4m-2 0v3m6 3 2-2"/>',
    break:'<path d="M3 9h15v6a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5zM18 10h1a3 3 0 0 1 0 6h-1M6 3v2m4-2v2m4-2v2"/>',
    waste:'<path d="M5 3h14M5 21h14M7 3v4l10 10v4M17 3v4L7 17v4"/>',
    list:'<path d="M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11"/>',
    hourglass:'<path d="M5 3h14M5 21h14M6.5 3v2.7c0 3.1 3.6 4.7 5.5 6.3-1.9 1.6-5.5 3.2-5.5 6.3V21M17.5 3v2.7c0 3.1-3.6 4.7-5.5 6.3 1.9 1.6 5.5 3.2 5.5 6.3V21"/><path stroke="none" fill="currentColor" d="m8.5 6.2 3.5 3.3 3.5-3.3ZM8.3 19l3.7-3.6 3.7 3.6Z"/>',
    plus:'<path d="M12 5v14M5 12h14"/>'
  };
  const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[k]+'</svg>';
  const side='@direct', key=t=>String(t.id);
  const limitText=()=>label('لا يمكنك تنفيذ ٤ مهام معاً. أعد مهمة إلى «مستلمة» أولاً.','Three tasks are running. Move one back to Received first.');
  const plain=(t)=>str(t?.title)||label('مهمة بلا عنوان','Untitled task');
  const number=t=>window.MoshTaskUI?.numberText?.(t)||t.taskNo||t.number||'';
  const queryMatch=(t,q)=>!q||simple(q).split(/\s+/).every(w=>simple([t.title,t.customer,number(t)].join(' ')).includes(w));
  const date=t=>str(t.dueDate).slice(0,10);
  const defaultFilter=()=>({query:'',client:'',sort:'priority',y:0});
  const language=()=>document.documentElement.lang;
  const owner=()=>[api()?.user?.id,desk()?.employee()?.id].join('/');
  const busy=()=>saving||desk()?.isBusy()||api()?.workdeskUncertain();
  const duration=ms=>model().duration(ms);
  const canTime=t=>window.MoshTaskFollowUp?.canTimeReview?.(t)&&desk().allowed(t);
  const byDue=(a,b,reverse=false)=>{
    const x=date(a),y=date(b);
    if(!x||!y)return Number(!x)-Number(!y);
    return x.localeCompare(y)*(reverse?-1:1)||key(a).localeCompare(key(b),undefined,{numeric:true});
  };
  let root,board,screen,dialog,priorities,signature='',user='',snapshot,filter=defaultFilter(),compact='',activeTab='ready';
  let pane='',drag=null,saving=false,scheduled=false,discardClick=false,trigger,previousFocus,noticeTimer;
  const $=s=>root.querySelector(s);
  const titleOf=(s,id)=>id===side?(s.presence?.directWorkTitle||label('مهمة جانبية','Side task')):plain(s.byId.get(id));
  const hasHeldTasks=s=>s?.presence?.mode==='break'&&!!s.breakSlots?.length;
  // This is a private inbox marker. It never enters a task edit or a timer transaction.
  const waitPath='/task-views/client-waiting';
  let waits=null;
  function canMarkWaiting(){
    const account=api()?.user,staff=window.MoshEmployeeTasks41?.profile?.();
    if(!account?.employeeId||!staff||String(staff.id)!==String(account.employeeId)||staff.active===false||staff.archivedAt)return false;
    return ['marketing','sales'].includes(window.MoshAuth37?.departmentApp?.(staff.department||''));
  }
  function syncWaiting(rows){
    if(!canMarkWaiting()){waits=null;return}
    waits??={owner:user,ids:null,only:false,pending:new Set(),failed:false,dirty:true};
    const receipts=JSON.stringify(rows.map(t=>[key(t),snapshot.workState(t),t.workTiming?.lastReceivedAt??t.workTiming?.receivedAt]));
    if(waits.rows!==receipts){
      waits.rows=receipts;waits.dirty=true;
    }
    if(waits.dirty&&!waits.pending.size&&!waits.loading&&rows.length)loadWaiting(waits);
  }
  const currentWaits=state=>state===waits&&owner()===state.owner&&canMarkWaiting();
  async function loadWaiting(state){
    state.loading=true;state.dirty=false;
    try{
      const data=await api().request(waitPath,{cache:'no-store',timeoutMs:12000});
      if(!currentWaits(state)||state.dirty)return;
      if(!Array.isArray(data?.taskIds))throw new Error();
      state.ids=new Set(data.taskIds.map(String));
      state.failed=false;
    }catch(error){
      if(!currentWaits(state)||state.dirty)return;
      if(error.status===403||error.status===404){
        state.ids=null;state.only=false;state.failed=false;
      }else state.failed=true;
    }finally{
      state.loading=false;
      if(state===waits)queue();
    }
  }
  function refreshWaiting(){
    if(waits)waits.dirty=true;
    if(order)order.dirty=true;
    queue();
  }
  const waitingLabel=()=>label('بانتظار موافقة العميل','Awaiting client approval');
  // A shared production task can be startable before this employee takes their part.
  const received=t=>t.status==='in_progress'&&['received','paused'].includes(snapshot.workState(t));
  const isWaiting=t=>received(t)&&waits.ids.has(key(t));
  const matchesWaiting=t=>!waits?.only||isWaiting(t);
  function waitingFilters(){
    if(!waits)return '';
    const retry=waits.failed?'<div class="client-filter">'+button('client-retry','',label('تعذّر تحديث علامات الانتظار · إعادة المحاولة','Could not refresh waiting labels · Retry'))+'</div>':'';
    if(!waits.ids)return retry;
    const count=snapshot.lanes.ready.filter(isWaiting).length;
    return retry+'<div class="client-filter" role="group" aria-label="'+waitingLabel()+'">'+
      '<button type="button" data-wb="client-filter" data-id="all" aria-pressed="'+!waits.only+'">'+label('الكل','All')+'</button>'+
      '<button type="button" data-wb="client-filter" data-id="waiting" aria-pressed="'+waits.only+'">'+icon('hourglass')+waitingLabel()+
      '<bdi data-wait-count>'+count+'</bdi></button></div>';
  }
  function waitingButton(t){
    if(!waits?.ids||!received(t))return '';
    const id=key(t),active=waits.ids.has(id),pending=waits.pending.has(id);
    const hint=active?label('إزالة علامة انتظار موافقة العميل','Remove waiting label'):waitingLabel();
    return '<button type="button" class="wait-toggle" data-wb="client-wait" data-id="'+esc(id)+'" aria-pressed="'+active+
      '" title="'+hint+'" aria-label="'+esc(waitingLabel()+' · '+plain(t))+'"'+(pending||busy()?' disabled':'')+'>'+
      '<span class="wait-chip">'+(active?icon('hourglass')+label('بانتظار العميل','Waiting'):icon('plus')+label('انتظار','Wait'))+'</span></button>';
  }
  function setWaitingFilter(only){
    if(!waits?.ids)return;
    waits.only=only;
    if(pane)$('.received-list').scrollTop=0;
    $('.wb-ready .wb-items').scrollTop=0;
    render();
    (pane?screen:board)?.querySelector('[data-wb=client-filter][data-id='+(only?'waiting':'all')+']')?.focus({preventScroll:true});
  }
  async function toggleWaiting(button,id){
    const state=waits;
    if(!state?.ids||state.pending.has(id)||!currentWaits(state))return;
    const task=project()?.lanes.ready.find(t=>key(t)===id);
    if(!task||!received(task)||String(task._version)!==button.closest('[data-rev]')?.dataset.rev){
      notify(label('تغيّرت المهمة، حدّث القائمة.','The task changed. Refresh the list.'),true);refreshWaiting();return;
    }
    const waiting=!state.ids.has(id),keyboard=button.matches(':focus-visible');
    state.pending.add(id);button.disabled=true;
    // A read begun before this click must not overwrite its confirmed result.
    if(state.loading)state.dirty=true;
    try{
      const data=await api().request(waitPath,{method:'POST',body:{taskId:id,waiting,version:task._version}});
      if(!currentWaits(state))return;
      if(String(data?.taskId)!==id||data?.waiting!==waiting)throw new Error();
      if(waiting)state.ids.add(id);else state.ids.delete(id);
    }catch(error){
      if(!currentWaits(state))return;
      state.dirty=true;
      if(error.status===404||error.status===409)inbox().requestRefresh?.();
      notify(error.message||label('تعذّر تأكيد علامة الانتظار.','Could not confirm the waiting label.'),true);
    }finally{
      state.pending.delete(id);
      if(currentWaits(state)){
        signature='';render();
        if(keyboard&&root){
          const view=pane?screen:board;
          (view.querySelector('[data-wb=client-wait][data-id="'+CSS.escape(id)+'"]')||
            view.querySelector('[data-wb=client-filter][aria-pressed=true]'))?.focus({preventScroll:true});
        }
      }
    }
  }
  // The personal queue is separate from the three running slots. All views
  // share one order, but retain their own query, scroll position and filters.
  const orderPath='/task-views/received-order';
  let order=null;
  const currentOrder=state=>state===order&&state.owner===owner();
  function applyOrder(state,data){
    if(!Array.isArray(data?.taskIds)||!Number.isSafeInteger(data.version))throw new Error();
    state.rank=new Map(data.taskIds.map((id,i)=>[String(id),i]));
    state.version=data.version;
  }
  function syncOrder(rows){
    order??={owner:user,rank:new Map(),version:null,dirty:true};
    if(rows.length&&order.dirty&&!order.loading&&!order.saving)loadOrder(order);
  }
  async function loadOrder(state){
    state.loading=true;state.dirty=false;
    try{
      const data=await api().request(orderPath,{cache:'no-store',timeoutMs:12000});
      if(currentOrder(state)&&!state.dirty&&!state.saving)applyOrder(state,data);
    }catch{
      // An unavailable preference must never block the board or the timers.
      if(currentOrder(state)&&!state.saving&&!state.dirty)state.version=null;
    }finally{
      state.loading=false;
      if(currentOrder(state))queue();
    }
  }
  function orderNotice(message){
    const modal=document.getElementById('mr49ListDialog');
    if(modal?.open){
      const n=modal.querySelector('[data-order-notice]');
      n.textContent=message;n.hidden=!message;
    }else notify(message,true);
  }
  function receivedIds(list){
    return [...list.querySelectorAll('.wb-card,.received-task,[data-ready-id]')].map(el=>el.dataset.readyId||el.dataset.id);
  }
  async function reorderReceived(id,list,index,expected){
    const state=order,visible=receivedIds(list),from=visible.indexOf(id);
    if(!state||!currentOrder(state)||state.saving||from<0||index<0||index>=visible.length||index===from)return;
    const rows=project()?.lanes.ready.map(key);
    if(state.version===null||expected!==state.version||!rows||JSON.stringify(rows)!==JSON.stringify(snapshot.lanes.ready.map(key))){
      state.dirty=true;queue();
      orderNotice(label('جارٍ تحديث المستلمة. أعد السحب بعد التحديث.','Refreshing received tasks. Drag again after the refresh.'));return;
    }
    // Move just the visible tasks, leaving every filtered-out item in its slot.
    const selected=new Set(visible);
    if(rows.filter(k=>selected.has(k)).length!==visible.length)return;
    visible.splice(from,1);visible.splice(index,0,id);
    let next=0;
    const taskIds=rows.map(k=>selected.has(k)?visible[next++]:k);
    const oldRank=state.rank,previousSort=filter.sort;
    if(state.loading)state.dirty=true;
    state.saving=true;
    filter.sort='priority';
    applyOrder(state,{taskIds,version:state.version});
    orderNotice('');signature='';render();
    try{
      const data=await api().request(orderPath,{method:'POST',body:{taskIds,version:state.version}});
      if(!currentOrder(state))return;
      applyOrder(state,data);
      return true;
    }catch(error){
      if(!currentOrder(state))return;
      state.rank=oldRank;state.dirty=true;
      if(filter.sort==='priority')filter.sort=previousSort;
      if(error.status===409)inbox().requestRefresh?.();
      orderNotice(error.message||label('تعذّر حفظ ترتيب المستلمة.','Could not save your priorities.'));
    }finally{
      state.saving=false;
      if(currentOrder(state)){signature='';render()}
    }
  }
  // "All my tasks" keeps new, running and completed rows in their own positions.
  function inboxPriorities(rows){
    if(!snapshot||user!==owner())return null;
    const ids=new Map(snapshot.lanes.ready.map((t,i)=>[key(t),i]));
    const ready=t=>ids.has(key(t));
    const slots=rows.filter(ready).sort((a,b)=>ids.get(key(a))-ids.get(key(b)));
    let i=0;
    return {
      rows:rows.map(t=>ready(t)?slots[i++]:t),
      grip:t=>!snapshot.held&&ready(t)?grip(key(t),plain(t),'list'):'',
      signature:[snapshot.held,slots.map(key)]
    };
  }
  function project(){
    const wd=desk(),s=wd?.boardState?.();
    if(!s?.supported||!api()?.user||!wd.employee()?.id||!inbox()?.boardProjection)return null;
    const g=inbox().boardProjection();
    const byId=new Map([...g.active,...g.new,...g.returned,...g.opinion,...s.rows].map(t=>[key(t),t]));
    // Held tasks keep their positions on the board, without reopening any timer.
    const held=hasHeldTasks(s),slots=held?s.breakSlots:s.slots;
    const occupied=new Set(slots);
    const lanes={new:[],returned:[],ready:[],opinion:g.opinion.filter(t=>!occupied.has(key(t)))};
    for(const lane of ['returned','new','active']){
      for(const t of g[lane]){
        if(occupied.has(key(t)))continue;
        const review=canTime(t);
        if(review&&s.workState(t)==='new')lanes.returned.push(t);
        else if(lane==='active'||s.canStart(t))lanes.ready.push(t);
        else lanes[lane].push(t);
      }
    }
    const rank=user===owner()?order?.rank:null;
    const priority=t=>rank?.get(key(t))??Number.MAX_SAFE_INTEGER;
    lanes.ready.sort((a,b)=>priority(a)-priority(b)||byDue(a,b));
    return {...s,g,byId,lanes,held,slots};
  }
  function due(t){
    const d=date(t),today=snapshot.day?.date;
    if(!d)return '—';
    if(d===today)return label('اليوم','Today');
    if(today&&d===model().nextDate(today))return label('غداً','Tomorrow');
    return /^\d{4}-\d{2}-\d{2}$/.test(d)?d.slice(8)+'/'+d.slice(5,7):d;
  }
  function notify(text,error=false){
    if(!root?.getClientRects().length){if(text)window.MoshUI19?.toast?.(text);return}
    const n=priorities?.open?priorities.querySelector('[role=status]'):$('[data-wb-note]');
    if(!n)return;
    clearTimeout(noticeTimer);n.hidden=!text;n.textContent=text;n.classList.toggle('wb-error',error);
    root.style.setProperty('--wb-offset',headerEdge()+'px');
    if(text)noticeTimer=setTimeout(()=>{n.hidden=true},5400);
  }
  function button(command,id,text,symbol='',other=''){
    return '<button type="button" class="wb-btn '+other+'" data-wb="'+command+'" data-id="'+esc(id)+'"'+
      (command==='side'?' title="'+esc(text)+'" aria-label="'+esc(text)+'"':'')+
      (busy()?' disabled':'')+'>'+(symbol?icon(symbol):'')+esc(text)+'</button>';
  }
  function grip(id,title,lane,expanded=false){
    const ready=lane==='ready',onlySort=lane==='list',running=lane==='work';
    const move=ready?label('اسحب لترتيب المستلمة أو لنقل المهمة إلى قيد العمل','Drag to reorder received tasks or move to In progress'):
      running||onlySort?label('اسحب لترتيب المهام','Drag to reorder'):label('اسحب إلى قيد العمل','Drag to In progress');
    const keys=ready?'ArrowUp ArrowDown ArrowLeft':onlySort?'ArrowUp ArrowDown':running?'ArrowUp ArrowDown'+(expanded||id===side?'':' ArrowRight'):'ArrowLeft';
    return '<button type="button" class="grab" data-wb="move" data-id="'+esc(id)+'" aria-keyshortcuts="'+keys+'"'+
      ' aria-label="'+esc(move+' · '+title)+'" title="'+move+'"'+
      (busy()?' disabled':'')+'>'+icon('grip')+'</button>';
  }
  function action(t,lane){
    const id=key(t);
    if(lane==='opinion')return button('open',id,label('رأي','Review'));
    const next=inbox().listReceiptAction(t);
    if(next)return button(next,id,label('استلام','Receive'));
    return button('open',id,label('فتح','Open'));
  }
  function card(t,lane){
    const id=esc(key(t)),from=(t.socialFlow||t.followUp)?.opinionFrom?.name;
    const title=plain(t),client=lane==='opinion'&&from?from:t.customer;
    const movable=!snapshot.held&&lane!=='opinion'&&snapshot.canStart(t);
    const marker=lane==='ready'?waitingButton(t):'';
    const note=lane==='returned'?(window.MoshTaskFollowUp?.label(t)||inbox().model.reason(t)):'';
    return '<article class="wb-card" data-id="'+id+'" data-rev="'+esc(t._version)+'"'+(movable?' data-drag="start"':'')+'>'+
      (movable?grip(key(t),title,lane):'')+
      '<button type="button" class="wb-open" data-wb="open" data-id="'+id+'" title="'+esc([title,number(t),client,note].filter(Boolean).join(' · '))+'">'+
      '<strong data-mosh-record dir="auto">'+esc(title)+'</strong><small><span data-mosh-record>'+esc(client||number(t))+'</span>'+
      (date(t)?'<bdi>'+esc(due(t))+'</bdi>':'')+'</small></button>'+(marker||(movable?'':action(t,lane)))+'</article>';
  }
  function liveCard(id,index,expanded=false){
    const t=snapshot.byId.get(id),direct=id===side,primary=index===0,title=titleOf(snapshot,id);
    const name=direct?str(snapshot.presence?.directWorkAssignedBy):t?.customer||number(t||{});
    const role=primary?label('الأساسية','Primary'):label('بالخلفية','Background');
    const held=snapshot.held,movable=!held&&((expanded||direct)?snapshot.slots.length>1:!!t);
    const handoff=!expanded&&!held&&primary&&t&&window.MoshTaskFollowUp?.actions(t).includes('handoff')?
      '<button type="button" class="wb-btn wb-transfer" data-follow-task="'+esc(id)+'" data-follow-command="handoff" data-follow-version="'+esc(t._version)+'"'+(busy()?' disabled':'')+'>'+icon('send')+label('تحويل','Transfer')+'</button>':'';
    const content='<span class="wb-role">'+icon(primary?'star':'layers')+role+' <bdi data-wb-clock="'+esc(id)+'" dir="ltr">—</bdi></span><strong dir="auto" data-mosh-record>'+esc(title)+'</strong>'+
      (direct?'<span class="wb-side-meta"><span class="wb-kind">'+icon('tag')+label('مهمة جانبية','Side task')+'</span>'+
        (name?'<span class="wb-assigned" title="'+esc(name)+'">'+label('مسندة من','Assigned by')+' <bdi data-mosh-record>'+esc(name)+'</bdi></span>':'')+
        '</span>':'<small data-mosh-record>'+esc(name)+'</small>');
    return '<article class="wb-card wb-running'+(primary?' wb-primary':'')+(direct?' wb-side-task':'')+(held?' wb-held':'')+'" data-id="'+esc(id)+'"'+(movable?' data-drag="work"':'')+'>'+
      (movable?grip(id,title,'work',expanded):'')+
      (expanded||direct||!t?'<div class="wb-open">'+content+'</div>':'<button type="button" class="wb-open" data-wb="open" data-id="'+esc(id)+'" title="'+esc(title)+'">'+content+'</button>')+
      (held?'<span class="wb-paused">'+icon('pause')+label('متوقفة','Paused')+'</span>':
       expanded?'<bdi class="wb-position">'+(index+1)+'</bdi>':direct?button('direct_end',id,label('إنهاء','End')):handoff)+'</article>';
  }
  const laneTitle=k=>({
    new:label('جديدة بانتظار الاستلام','Awaiting receipt'),opinion:label('لإبداء الرأي','Feedback requested'),
    returned:label('معادة للتعديل','Returned for changes'),ready:label('مستلمة','Received'),
    work:label('قيد العمل','In progress')
  })[k];
  const badge=n=>'<bdi class="wb-num">'+n+'</bdi>';
  function readyPreview(){
    const rows=snapshot.lanes.ready.filter(t=>matchesWaiting(t)&&queryMatch(t,compact));
    return rows.map(t=>card(t,'ready')).join('')||empty(compact||waits?.only);
  }
  function empty(search=false){
    return '<p class="wb-empty">'+(search?label('لا توجد نتائج مطابقة','No matching tasks'):label('لا توجد مهام','No tasks'))+'</p>';
  }
  function lane(k){
    const s=snapshot,work=k==='work',ready=k==='ready',row=['new','opinion'].includes(k);
    const data=work?s.slots:s.lanes[k];
    const all=data.length&&(ready||row||data.length>3)?button('expand',k,label('عرض الكل','View all'),'','wb-all'):'';
    let extra=all,body;
    if(work){
      const r=s.presence,rest=r?.mode==='break',free=r?.mode==='active'&&r.noWork,off=!r||r.mode==='off';
      extra=api().directWorkEnabled&&!s.held&&!r?.directWork&&!off?
        button('side',side,label('مهمة جانبية','Side task'),'plus','wb-side'):'';
      if(!off)extra+=rest?
        button('work_start','',label('إنهاء الاستراحة','End break'),'work','wb-break wb-continue'):
        button('break','',label('استراحة','Break'),'break','wb-break');
      const zoom=label('تكبير قيد العمل وترتيب الأولويات','Expand in progress and set priorities');
      extra+='<button type="button" class="wb-zoom" data-wb="expand" data-id="work" aria-haspopup="dialog" aria-label="'+zoom+'" title="'+zoom+'">'+icon('expand')+'</button>';
      if(!data.length){
        const message=rest?label('باستراحة','On break'):free?label('لا يوجد عمل','No work'):off?label('لم يبدأ يوم العمل','Day not started'):label('حدّد حالتك أو ابدأ مهمة','Choose a status or start a task');
        const action=off?button('work_start','',label('بدء العمل','Start day')):free?button('work_start','',label('العودة للعمل','Resume work')):button('no_work','',label('لا يوجد عمل','No work'));
        body='<div class="wb-idle">'+icon(off?'time':rest?'break':free?'tray':'waste')+'<strong>'+message+'</strong>'+
          (rest?'':'<div>'+action+'</div>')+'</div>';
      }else{
        body=data.map((id,i)=>liveCard(id,i)).join('');
      }
    }else if(ready){
      extra='<label class="wb-quick">'+icon('find')+'<input type="search" data-wb-search maxlength="90" value="'+esc(compact)+'" aria-label="'+label('البحث في المستلمة','Search received tasks')+'" placeholder="'+label('العميل أو المهمة','Client or task')+'"></label>'+all;
      body=readyPreview();
    }else body=(row?data.slice(0,3):data).map(t=>card(t,k)).join('')||empty();
    const scroll=(work||ready||k==='returned')&&data.length>1;
    const list=scroll?' class="wb-items wb-scroll" tabindex="0" role="region" aria-label="'+laneTitle(k)+'"':' class="wb-items"';
    return '<section class="wb-lane wb-'+k+(row?' wb-strip':'')+'" data-lane="'+k+'"><div class="wb-head"><h3>'+icon(row&&k==='new'||ready?'tray':k)+laneTitle(k)+badge(work?data.length+' / 3':data.length)+'</h3>'+extra+'</div>'+(ready?waitingFilters():'')+'<div'+list+'>'+body+'</div></section>';
  }
  function scrollEdges(el){
    el.classList.toggle('wb-above',el.scrollTop>1);
    el.classList.toggle('wb-below',el.scrollHeight-el.clientHeight-el.scrollTop>1);
  }
  function updateEdges(){
    board?.querySelectorAll('.wb-scroll').forEach(scrollEdges);
  }
  function drawBoard(){
    const s=snapshot,g=s.g;
    const time=[['task','time',label('الإنجاز الأساسي','Primary work')],['break','break',label('استراحة','Break')],['no_work','tray',label('لا يوجد عمل','No work')],['waste','waste',label('وقت مهدور','Unaccounted')]];
    const tools='<div class="wb-links">'+button('all','',label('جميع مهامي','All my tasks'),'list')+
      (g.completed?button('completed','',label('مهامي المنجزة','Completed')):'')+
      (g.requests?'<button type="button" data-r34="inbox-hr">'+label('طلبات الموظفين','Staff requests')+' · '+g.requests+'</button>':'')+g.clientFlow+'</div>';
    const top='<div class="wb-metrics">'+time.map(([k,i,n])=>'<div>'+icon(i)+'<span>'+n+'</span><bdi dir="ltr" data-wb-total="'+k+'">—</bdi></div>').join('')+'</div>';
    const tabs=['returned','ready'].map(k=>'<button type="button" data-wb="tab" data-id="'+k+'" aria-pressed="'+(activeTab===k)+'">'+laneTitle(k)+badge(s.lanes[k].length)+'</button>').join('');
    const before=board.querySelector('[data-wb-search]'),focused=before&&document.activeElement===before,caret=before?.selectionStart;
    const restoreDistribution=inbox().preserveDistribution?.(board);
    const offsets=[...board.querySelectorAll('.wb-scroll')].map(el=>[el.parentElement.dataset.lane,el.scrollTop]);
    board.dataset.tab=activeTab;
    board.innerHTML=top+tools+(g.refreshError?'<p role="alert">'+esc(g.refreshError)+'</p>':'')+
      (g.distribution?'<div class="wb-distribution">'+g.distribution+'</div>':'')+
      '<div class="wb-grid">'+lane('new')+(g.showOpinions?lane('opinion'):'')+'<div class="wb-tabs">'+tabs+'</div>'+
      lane('returned')+lane('ready')+lane('work')+'</div>';
    for(const [k,y] of offsets)board.querySelector('.wb-'+k+' .wb-items').scrollTop=y;
    updateEdges();
    restoreDistribution?.();
    if(focused){const input=$('[data-wb-search]');input.focus({preventScroll:true});input.setSelectionRange(caret,caret)}
  }
  function elapsed(t){
    const time=snapshot.timingFor(t);
    return time?.valid?time.totalElapsedMs:NaN;
  }
  function receivedRow(t){
    const id=esc(key(t)),title=plain(t),client=str(t.customer)||label('بدون عميل','No client');
    const startable=!snapshot.held&&snapshot.canStart(t),paused=snapshot.workState(t)==='paused',timed=paused&&elapsed(t)>0;
    const hot=date(t)&&date(t)<=snapshot.day?.date?' urgent':'';
    const tint=['violet','blue','gold','orange','aqua'][[...client].reduce((n,c)=>n+c.codePointAt(0),0)%5];
    return '<article role="listitem" class="received-task'+(timed?' resuming':'')+'"'+(startable?' data-drag="start"':'')+' data-id="'+id+'" data-rev="'+esc(t._version)+'">'+
      (startable?grip(key(t),title,'ready'):'<span aria-hidden="true" class="grab"></span>')+
      '<button type="button" class="rx-subject" data-wb="open" data-id="'+id+'"><strong dir="auto" data-mosh-record>'+esc(title)+'</strong><bdi dir="ltr" data-mosh-record>'+esc(number(t))+'</bdi></button>'+
      '<div class="rx-customer"><span class="rx-monogram" aria-hidden="true" style="--client-color:var(--'+tint+')">'+esc([...client][0])+'</span><span data-mosh-record>'+esc(client)+'</span>'+
      '<span class="rx-narrow'+hot+'">'+esc(due(t))+'</span></div>'+
      '<div class="rx-date rx-wide'+hot+'">'+icon('calendar')+'<span dir="auto">'+esc(due(t))+'</span></div>'+
      '<div class="rx-time'+(timed?'':' rx-blank')+'">'+(timed?icon('pause')+'<bdi dir="ltr">'+duration(elapsed(t))+'</bdi>':paused?'—':label('لم تبدأ','Not started'))+'</div>'+waitingButton(t)+'</article>';
  }
  const matchesFilter=t=>matchesWaiting(t)&&(!filter.client||str(t.customer)===filter.client)&&queryMatch(t,filter.query);
  function fillList(reset=false){
    const list=$('.received-list');
    const y=reset?0:filter.y;
    const rows=snapshot.lanes.ready.filter(matchesFilter);
    if(filter.sort!=='priority')rows.sort((a,b)=>byDue(a,b,filter.sort==='late'));
    list.innerHTML=rows.map(receivedRow).join('')||'<div class="inbox-empty">'+icon('find')+
      (snapshot.lanes.ready.length?label('لا توجد نتائج مطابقة','No matches')+button('clear','',label('مسح البحث والفلتر','Clear filters')):label('لا توجد مهام مستلمة','No received tasks'))+'</div>';
    $('[data-inbox-clear]').hidden=!filter.query;
    $('.inbox-count').textContent=rows.length;
    const total=snapshot.lanes.ready.length;
    $('.inbox-total').textContent=rows.length===total?(filter.sort==='priority'?label('حسب أولوياتي','My priorities'):label('مرتبة حسب الموعد','Sorted by due date')):
      label(rows.length+' من '+total+' مهمة',rows.length+' of '+total+' tasks');
    list.scrollTop=y;filter.y=list.scrollTop;
  }
  function readyScreen(){
    const clients=[...new Set(snapshot.lanes.ready.map(t=>str(t.customer)).filter(Boolean))].sort((a,b)=>a.localeCompare(b,language()||'ar'));
    if(!clients.includes(filter.client))filter.client='';
    const select=(key,name,symbol,options)=>'<div class="inbox-field">'+icon(symbol)+'<select data-inbox-'+key+' data-mosh-select-search="off" aria-label="'+name+'">'+
      options.map(([v,n])=>'<option data-mosh-record value="'+esc(v)+'"'+(filter[key]===v?' selected':'')+'>'+esc(n)+'</option>').join('')+'</select><span class="chev">'+icon('down')+'</span></div>';
    const input=$('[data-inbox-search]'),focused=input&&document.activeElement===input,caret=input?.selectionStart;
    const search=label('المهمة أو العميل أو رقم المهمة','Task, client or task number'),back=label('العودة للوحة','Back to board');
    const tip=snapshot.held?icon('break')+label('أنهِ الاستراحة من اللوحة لنقل المهام','End your break on the board to move tasks'):
      icon('grip')+'<span class="rx-wide">'+label('اسحب للأعلى أو للأسفل لترتيب الأولويات، أو جانباً لنقل المهمة إلى «قيد العمل»','Drag up or down to reorder, or sideways to move to In progress')+'</span>'+
      '<span class="rx-narrow">'+label('اسحب النقاط للترتيب، أو جانباً لبدء المهمة','Drag the grip to sort, or sideways to start')+'</span>';
    screen.classList.toggle('has-wait-filter',!!waits?.ids);
    screen.innerHTML='<div class="inbox-top"><div class="inbox-title"><span class="inbox-mark">'+icon('tray')+'</span><h2>'+label('المهام المستلمة','Received tasks')+'</h2><span class="inbox-count" aria-live="polite"></span></div>'+
      '<button type="button" data-wb="back" class="inbox-back" aria-label="'+back+'"><span>'+back+'</span>'+icon('prev')+'</button></div>'+
      '<div class="inbox-filters"><div class="inbox-field">'+icon('find')+'<input type="search" data-inbox-search maxlength="90" autocomplete="off" spellcheck="false" aria-label="'+search+'" placeholder="'+search+'" value="'+esc(filter.query)+'">'+
      '<button type="button" data-wb="clearQuery" data-inbox-clear aria-label="'+label('مسح البحث','Clear search')+'">'+icon('close')+'</button></div>'+
      select('client',label('تصفية حسب العميل','Client filter'),'clients',[['',label('كل العملاء','All clients')],...clients.map(c=>[c,c])])+
      select('sort',label('ترتيب المستلمة','Sort received tasks'),'sort',[['priority',label('أولوياتي','My priorities')],['soon',label('الأقرب موعداً','Earliest due')],['late',label('الأبعد موعداً','Latest due')]])+'</div>'+
      waitingFilters()+'<div class="inbox-body"><div class="received-columns" aria-hidden="true"><span></span><span>'+label('المهمة','Task')+'</span><span>'+label('العميل','Client')+'</span><span>'+label('الموعد','Due')+'</span><span>'+label('الوقت المحفوظ','Elapsed')+'</span>'+
      (waits?.ids?'<span>'+label('موافقة العميل','Client approval')+'</span>':'')+'</div>'+
      '<div role="list" tabindex="0" aria-label="'+label('المهام المستلمة','Received tasks')+'" class="received-list"></div></div>'+
      '<div class="inbox-foot"><span class="row">'+tip+'</span><span class="inbox-total"></span></div>';
    fillList();
    const list=$('.received-list');
    list.addEventListener('scroll',()=>{if(pane&&!drag&&list.isConnected)filter.y=list.scrollTop},{passive:true});
    if(focused){const next=$('[data-inbox-search]');next.focus({preventScroll:true});next.setSelectionRange(caret,caret)}
  }
  function headerEdge(){
    const bar=document.querySelector('#appShell .topbar');
    return bar&&['sticky','fixed'].includes(getComputedStyle(bar).position)?Math.max(0,bar.getBoundingClientRect().bottom):0;
  }
  function reveal(el,alignTop=false){
    if(!el?.getClientRects().length)return;
    const bounds=el.getBoundingClientRect(),top=headerEdge()+12;
    if(alignTop||bounds.top<top||bounds.bottom>innerHeight-12){
      const slack=alignTop?0:Math.max(0,(innerHeight-top-bounds.height)/2);
      window.scrollBy({top:bounds.top-top-slack,behavior:'instant'});
    }
  }
  function openReceived(){
    if(compact&&compact!==filter.query){filter.query=compact;filter.y=0}
    previousFocus=document.activeElement;pane='ready';board.hidden=true;screen.hidden=false;
    root.style.setProperty('--wb-offset',headerEdge()+'px');
    readyScreen();$('.inbox-back').focus({preventScroll:true});reveal(screen,true);
  }
  function closeReceived(){
    pane='';screen.hidden=true;screen.replaceChildren();board.hidden=false;
    updateEdges();
    const back=previousFocus?.isConnected?previousFocus:$('[data-wb="expand"][data-id="ready"]');
    back?.focus({preventScroll:true});previousFocus=null;reveal(back);
  }
  function drawPriorities(){
    const {slots,held}=snapshot;
    const hint=held?label('المهام متوقفة حتى إنهاء الاستراحة.','Tasks are paused until your break ends.'):
      label('اسحب المهمة لمكانها. الأولى هي الأساسية والباقي بالخلفية.','Drag a task into place. The first is primary, the rest run in the background.');
    priorities.querySelector('h3').innerHTML=laneTitle('work')+badge(slots.length+' / 3');
    priorities.querySelector('p').textContent=slots.length>1||held?hint:'';
    priorities.querySelector('.wb-items').innerHTML=slots.map((id,i)=>liveCard(id,i,true)).join('')||empty();
  }
  function openPriorities(){
    drawPriorities();
    priorities.querySelector('[role=status]').hidden=true;
    priorities.showModal();
    updateTimers();
  }
  function addSideTask(){
    if(dialog.open||priorities.open||busy()||owner()!==user||snapshot.held||snapshot.presence?.directWork||!api().directWorkEnabled)return;
    const current=snapshot.slots[0];
    if(snapshot.slots.length>=3)return notify(limitText(),true);
    const choice=(place,symbol,title,text)=>'<button type="button" data-wb="place" data-place="'+place+'"><span class="place-ico">'+icon(symbol)+'</span><span><b>'+title+'</b><small>'+esc(text)+'</small></span>'+icon('prev')+'</button>';
    dialog.innerHTML='<div class="wb-pick-head"><h3 id="wbPickerTitle">'+label('مهمة جانبية','Side task')+'</h3><button type="button" data-wb="cancel" class="pick-close" aria-label="'+label('إلغاء','Cancel')+'">'+icon('close')+'</button></div>'+
      '<form autocomplete="off"><label class="wb-title-field">'+label('شو عم تشتغل؟','What are you working on?')+'<input data-side-name type="text" dir="auto" required maxlength="160" placeholder="'+label('مثلاً الرد على التعليقات','e.g. Replying to comments')+'"></label>'+
      desk().directFields(true)+'</form>'+
      choice('focus','star',label('كأساسية','As primary'),current?
        label('تنتقل «','Move “')+titleOf(snapshot,current)+label('» للخلفية','” to background'):
        label('تنتقل إلى «قيد العمل» ويبدأ احتساب الوقت','Move to In progress and start timing'))+
      (current?choice('back','layers',label('بالخلفية','In background'),label('تظلّ المهمة الأساسية كما هي','Keep your current primary task')):'');
    const form=dialog.querySelector('form');
    form.onsubmit=e=>e.preventDefault();
    desk().setupDirectFields(form);
    form.oninput=e=>{
      e.target.setCustomValidity('');
      if(e.target.name==='billable')form.elements.billable[0].setCustomValidity('');
    };
    trigger={owner:user,order:snapshot.slots.join('|')};
    // In the detached mini window the entire dashboard lives under display:none.
    // Host the same picker outside it, then return it to the board on close.
    if(!root.getClientRects().length&&dialog.parentElement===root){
      const host=document.createElement('div'),panel=root,picker=dialog;
      host.id='wbPickerHost';host.className='r35-ui-navigation';
      host.addEventListener('click',click);host.addEventListener('input',editSearch);
      picker.addEventListener('close',()=>{
        if(panel.isConnected&&!picker.open)panel.appendChild(picker);
        host.remove();
      },{once:true});
      document.body.append(host);host.append(picker);
    }
    dialog.showModal();dialog.querySelector('input')?.focus();
  }
  async function change(kind,id,options={}){
    if(busy()||user!==owner())return false;
    const source=user;
    saving=true;root.setAttribute('aria-busy','true');
    try{
      const saved=await desk().boardAction(kind,id,options);
      if(source!==owner())return false;
      if(!saved)notify(desk().boardState()?.error||inbox().error(id)||label('لم تُحفظ العملية. راجع حالة العمل.','Not saved. Check the work status.'),true);
      return !!saved;
    }catch(e){
      if(source===owner())notify(e.message||label('تعذّر الحفظ','Could not save'),true);
      return false;
    }finally{
      saving=false;
      root?.removeAttribute('aria-busy');
      signature='';render();
    }
  }
  async function start(id,index,options={}){
    const s=desk().boardState(),direct=id===side;
    if(hasHeldTasks(s))return;
    if(s.slots.length>=3)return notify(limitText(),true);
    if(s.slots.includes(id)||!direct&&!snapshot.lanes.ready.concat(snapshot.lanes.returned).some(t=>key(t)===id))return;
    const slots=s.slots.slice();slots.splice(Math.min(index,slots.length),0,id);
    if(await change(direct?'direct_start':'start',direct?null:id,{...options,slots})){
      // A successful start removes that task. Keep useful filters, but never
      // reopen an empty search after its last matching task has moved.
      if(pane&&!snapshot.lanes.ready.some(matchesFilter))filter={...defaultFilter(),sort:filter.sort};
      if(compact&&!snapshot.lanes.ready.some(t=>queryMatch(t,compact))){
        compact='';drawBoard();updateTimers();
      }
      if(pane)closeReceived();
      reveal($('.wb-work'));
    }
  }
  async function returnToReady(id){
    if(id===side||!(await change('pause',id))||!snapshot)return;
    activeTab='ready';
    const row=snapshot.lanes.ready.find(t=>key(t)===id);
    if(row&&!queryMatch(row,compact))compact='';
    if(row&&!matchesWaiting(row))waits.only=false;
    drawBoard();updateTimers();
    if(row&&!$('.wb-ready .wb-items').querySelector('[data-id="'+CSS.escape(id)+'"]')){
      notify(label('انتقلت إلى المستلمة · ','Moved to Received · ')+plain(row));
    }
  }
  function reorder(id,index){
    const slots=snapshot.slots.slice(),from=slots.indexOf(id);
    if(snapshot.held||from<0||index<0||index>=slots.length||from===index)return;
    const fresh=desk().boardState();
    if(!fresh.supported||hasHeldTasks(fresh)||fresh.slots.join('|')!==slots.join('|')||
      (slots.includes(side)&&fresh.presence?.directWorkAt!==snapshot.presence?.directWorkAt)){
      render();notify(label('تغيّرت المهام. راجع الترتيب وحاول مجدداً.','Tasks changed. Check the order and try again.'),true);return;
    }
    // Insert at the drop boundary. Other tasks keep their relative priority.
    slots.splice(from,1);
    slots.splice(index,0,id);
    return change('reorder',id,{slots});
  }
  async function moveByKey(e){
    const handle=e.target.closest('.grab[data-id]');
    if(!handle||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||!handle.getAttribute('aria-keyshortcuts')?.split(' ').includes(e.key))return;
    e.preventDefault();
    if(e.repeat||drag||busy()||user!==owner())return;
    const id=handle.dataset.id;
    if(e.key==='ArrowLeft')return start(id,snapshot.slots.length);
    if(e.key==='ArrowRight')return returnToReady(id);
    const receivedList=handle.closest('.wb-ready .wb-items,.received-list,#mr49ListRows');
    if(receivedList){
      const index=receivedIds(receivedList).indexOf(id)+(e.key==='ArrowUp'?-1:1);
      const host=handle.closest('dialog')||(pane?screen:board);
      if(await reorderReceived(id,receivedList,index,order?.version)){
        host.querySelector('.grab[data-id="'+CSS.escape(id)+'"]:not([hidden])')?.focus();
      }
      return;
    }
    const list=priorities.open?priorities:board;
    if(await reorder(id,snapshot.slots.indexOf(id)+(e.key==='ArrowUp'?-1:1))){
      list.querySelector('.grab[data-id="'+CSS.escape(id)+'"]')?.focus();
    }
  }
  function editSearch(e){
    const input=e.target;
    if(input.matches('[data-wb-search]')){
      compact=input.value;
      const list=$('.wb-ready .wb-items');
      list.innerHTML=readyPreview();list.scrollTop=0;updateEdges();
    }else if(input.matches('[data-inbox-search]')){
      filter.query=input.value;fillList(true);
    }
  }
  function click(e){
    const b=e.target.closest('[data-wb]');
    if(!b||b.disabled||user!==owner())return;
    const {wb:kind,id}=b.dataset;
    if(kind==='collapse')return priorities.close();
    if(busy())return;
    if(kind==='client-wait')return toggleWaiting(b,id);
    if(kind==='client-filter')return setWaitingFilter(id==='waiting'&&!waits?.only);
    if(kind==='client-retry')return refreshWaiting();
    if(kind==='open')return inbox().openTask(id);
    if(kind==='claim'||kind==='receive'){
      const t=desk().boardState().rows.find(t=>key(t)===id);
      if(!t||String(t._version)!==b.closest('[data-rev]')?.dataset.rev||kind!==inbox().listReceiptAction(t)){
        render();notify(label('تغيّرت المهمة. راجع القائمة قبل الاستلام.','The task changed. Review the list before receiving it.'),true);return;
      }
    }
    if(kind==='claim')return window.MoshSocialSubtask?.open(id,null,'claim');
    if(kind==='receive')return change('receive',id).then(ok=>{
      if(!ok)return;
      compact='';activeTab='ready';if(waits)waits.only=false;
      signature='';render();
    });
    if(kind==='all'||kind==='completed')return inbox().showList(kind);
    if(kind==='tab'){activeTab=id;drawBoard();updateTimers();return}
    if(kind==='expand')return id==='work'?openPriorities():id==='ready'?openReceived():inbox().showList(id);
    if(kind==='back')return closeReceived();
    if(kind==='side')return addSideTask();
    if(kind==='direct_end')return desk().perform('direct_end');
    if(['work_start','break','no_work'].includes(kind))return desk().perform(kind);
    if(kind==='clearQuery'||kind==='clear'){
      filter.query=$('[data-inbox-search]').value='';
      if(kind==='clear'){
        filter.client=$('[data-inbox-client]').value='';
        if(waits?.only)setWaitingFilter(false);
      }
      fillList(true);$('[data-inbox-search]').focus();
    }
    if(kind==='cancel')dialog.close();
    if(kind==='place'){
      const form=dialog.querySelector('form'),input=form.querySelector('[data-side-name]');
      const {assignedBy,billable}=form.elements;
      const title=input.value.trim(),name=assignedBy.value.trim();
      if(!title)input.setCustomValidity(label('اكتب اسم المهمة الجانبية','Enter the side task title'));
      if(!name)assignedBy.setCustomValidity(label('اكتب اسم من كلّفك بالعمل','Enter the assigner’s name'));
      if(!billable.value)billable[0].setCustomValidity(label('حدّد إذا كانت المهمة تحتاج إلى فوترة','Choose whether this task needs billing'));
      if(!form.reportValidity())return;
      const fresh=desk().boardState();
      dialog.close();
      if(trigger.owner!==owner()||!fresh.supported||hasHeldTasks(fresh)||trigger.order!==fresh.slots.join('|')||
        !api().directWorkEnabled||fresh.presence?.directWork){
        notify(label('تغيّرت المهام. راجع القائمة وحاول مجدداً.','Tasks changed. Review the list and try again.'),true);return;
      }
      return start(side,b.dataset.place==='focus'?0:fresh.slots.length,{title,assignedBy:name,billable:billable.value==='yes'});
    }
  }
  // A boundary is a gap in the displayed list. Removing the source shifts
  // every boundary below it up one position before the server saves the order.
  function dropAt(d,x,y){
    const node=document.elementFromPoint(x,y);
    if(!node)return null;
    if(d.readyList&&!d.showBoard&&d.readyList.contains(node)){
      const list=d.readyList;
      const rows=[...list.querySelectorAll('.wb-card,.received-task,[data-ready-id]')];
      const from=rows.indexOf(d.origin);
      if(from<0)return null;
      const target=dropBoundary(list,rows,from,y);
      return target&&{...target,receivedList:list};
    }
    if(d.allTasks||pane&&!d.showBoard)return null;
    if(d.expanded){
      if(!priorities.contains(node)||!priorities.open)return null;
    }else{
      if(!board.contains(node))return null;
      const ready=node.closest('.wb-ready,[data-wb="tab"][data-id="ready"]');
      if(ready&&d.kind==='work'&&d.id!==side)return {ready};
      if(!node.closest('.wb-work'))return null;
      if(d.kind==='start'&&snapshot.slots.length>=3)return {full:true};
    }
    const bounds=d.list.getBoundingClientRect();
    if(d.expanded&&(y<bounds.top-14||y>bounds.bottom+14))return null;
    return dropBoundary(d.list,[...d.list.querySelectorAll('.wb-running')],snapshot.slots.indexOf(d.id),y);
  }
  function dropBoundary(list,items,from,y){
    const bounds=list.getBoundingClientRect();
    const rows=items.map(el=>el.getBoundingClientRect());
    // Dropping on the middle of a card takes its place, from either direction.
    const next=rows.findIndex((r,i)=>y<=r.top+r.height/2+(from>=0&&from<i?-4:4));
    const gap=next<0?rows.length:next;
    const index=gap-Number(from>=0&&gap>from);
    if(index===from)return null;
    const top=gap===0?(rows[0]?.top??bounds.top):gap===rows.length?rows[gap-1].bottom:(rows[gap-1].bottom+rows[gap].top)/2;
    return {index,bounds,top:Math.max(bounds.top,Math.min(top,bounds.bottom))};
  }
  function grab(e){
    if(!e.isPrimary||e.button!==0)return;
    discardClick=false;
    const tile=e.target.closest('[data-drag],[data-ready-id]');
    if(!tile||!root||busy()||drag||dialog.open||user!==owner()||snapshot.held)return;
    if(e.target.closest('button:not(.wb-open,.rx-subject,.grab)'))return;
    // Leave touch swipes on text to the native scroll container.
    if(e.pointerType!=='mouse'&&!e.target.closest('.grab'))return;
    const allTasks=tile.closest('#mr49ListDialog');
    const id=tile.dataset.readyId||tile.dataset.id,kind=tile.dataset.drag,expanded=priorities.contains(tile);
    const readyList=tile.closest('.wb-ready .wb-items,.received-list,#mr49ListRows');
    if(readyList&&order?.saving)return;
    drag={pointer:e.pointerId,id,kind,x:e.clientX,y:e.clientY,origin:tile,owner:user,
      version:snapshot.byId.get(id)?._version,prior:snapshot.slots.join('|'),expanded,
      readyList,allTasks,orderVersion:order?.version,initialX:e.clientX,initialY:e.clientY,
      host:allTasks||(expanded?priorities:root),list:expanded?priorities.querySelector('.wb-items'):$('.wb-work .wb-items')};
    if(e.pointerType==='mouse')e.preventDefault();
  }
  function beginDrag(d){
    d.host.setPointerCapture(d.pointer);
    d.top=window.scrollY;d.scroll=$('.received-list')?.scrollTop;
    d.workY=d.list.scrollTop;
    d.host.classList.add('receiving-drag');
    d.origin.classList.add('wb-moving');
    if(d.kind==='start'&&!d.readyList)revealWorkLane(d);
    // A modal lives in the browser's top layer, so its drag preview must too.
    d.ghost=document.createElement('div');d.ghost.className='received-ghost';d.ghost.setAttribute('aria-hidden','true');
    if(d.id===side)d.ghost.classList.add('wb-side-task');
    const meta=d.id===side?label('مهمة جانبية','Side task'):snapshot.byId.get(d.id)?.customer;
    d.ghost.innerHTML=icon('grip')+'<span data-mosh-record>'+esc(titleOf(snapshot,d.id))+'<small class="ghost-meta">'+esc(meta)+'</small></span>';
    d.line=document.createElement('div');d.line.className='wb-insert-line';d.line.setAttribute('aria-hidden','true');
    d.host.append(d.ghost,d.line);
  }
  function revealWorkLane(d){
    if(pane){
      d.showBoard=true;
      root.style.setProperty('--rx-height',root.offsetHeight+'px');
      root.classList.add('wb-reveal-board');
      board.hidden=false;
    }
    if(snapshot.slots.length>=3)root.classList.add('wb-full');
    reveal($('.wb-work'));
    d.revealed=true;
  }
  function preview(d){
    if(d!==drag)return;
    const {x,y,host,ghost,line}=d;
    // In the full received list, an intentional sideways pull reveals the
    // original work board. Vertical drags never start or pause a task.
    if(d.readyList&&!d.allTasks&&!d.revealed&&d.kind==='start'){
      const dx=Math.abs(x-d.initialX),dy=Math.abs(y-d.initialY);
      const sideways=dx>=28&&dx>dy*1.4;
      if(sideways||!pane&&document.elementFromPoint(x,y)?.closest('.wb-work')){
        revealWorkLane(d);
      }
    }
    const r=host.getBoundingClientRect(),target=dropAt(d,x,y);
    const left=r.left+host.clientLeft,top=r.top+host.clientTop-host.scrollTop;
    ghost.style.left=Math.max(0,Math.min(host.clientWidth-ghost.offsetWidth,x-left-(d.touch?ghost.offsetWidth/2:14)))+'px';
    const offset=d.touch?35:15;
    const above=Math.min(y-offset,(target?.top??Infinity)-10)-ghost.offsetHeight;
    ghost.style.top=((above>=Math.max(0,top)?above:y+offset)-top)+'px';
    if(d.hover!==target?.ready){
      d.hover?.classList.remove('wb-over');
      d.hover=target?.ready;d.hover?.classList.add('wb-over');
    }
    line.hidden=!target?.bounds;
    if(!line.hidden){
      line.style.left=(target.bounds.left-left+4)+'px';
      line.style.width=(target.bounds.width-8)+'px';
      line.style.top=(target.top-top)+'px';
    }
    // Keep the pointer over the same column. Reveal clipped rows at either edge.
    const inQueue=d.readyList&&!d.showBoard&&(pane||d.allTasks||d.readyList.contains(document.elementFromPoint(x,y)));
    const list=d.allTasks||(inQueue?d.readyList:d.list);
    const box=list.getBoundingClientRect();
    if(d.allTasks){
      box.y=list.querySelector('header').getBoundingClientRect().bottom;
      box.height=list.querySelector('footer').getBoundingClientRect().top-box.y;
    }
    let dy=0;
    if(x>=box.left&&x<=box.right&&y>=box.top-14&&y<=box.bottom+14){
      if(y<box.top+28&&list.scrollTop>0)dy=-6;
      if(y>box.bottom-28&&list.scrollTop+list.clientHeight<list.scrollHeight-1)dy=6;
    }
    if(dy)d.frame=requestAnimationFrame(()=>{
      if(d!==drag)return;
      list.scrollTop+=dy;
      preview(d);
    });
  }
  function move(e){
    const d=drag;
    if(!d||d.pointer!==e.pointerId)return;
    if(!d.ghost){
      if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<6)return;
      if(!root.isConnected||!d.origin.isConnected||busy())return cancelDrag();
      beginDrag(d);
    }
    e.preventDefault();
    d.x=e.clientX;d.y=e.clientY;d.touch=e.pointerType!=='mouse';
    cancelAnimationFrame(d.frame);
    preview(d);
  }
  function cancelDrag(){
    const d=drag;drag=null;
    if(!d||!d.ghost)return;
    cancelAnimationFrame(d.frame);
    if(d.host.hasPointerCapture(d.pointer))d.host.releasePointerCapture(d.pointer);
    d.line.remove();d.ghost.remove();d.origin.classList.remove('wb-moving');d.hover?.classList.remove('wb-over');
    d.host.classList.remove('receiving-drag','wb-full','wb-reveal-board');root.style.removeProperty('--rx-height');board.hidden=!!pane;
    d.list.scrollTop=d.workY;
    if(pane&&$('.received-list')){
      $('.received-list').scrollTop=d.scroll;filter.y=d.scroll;
    }
    if(window.scrollY!==d.top)window.scrollTo({top:d.top,behavior:'instant'});
    discardClick=true;
    queue();
  }
  async function release(e){
    const d=drag;
    if(!d||d.pointer!==e.pointerId)return;
    const target=d.ghost&&d.origin.isConnected&&dropAt(d,e.clientX,e.clientY);
    if(target?.receivedList&&pane)d.scroll=target.receivedList.scrollTop;
    cancelDrag();
    if(!target||busy()||owner()!==d.owner)return;
    const s=desk().boardState();
    if(!s.supported||hasHeldTasks(s)||s.slots.join('|')!==d.prior||d.id!==side&&s.rows.find(t=>key(t)===d.id)?._version!==d.version){
      notify(label('تغيّرت المهمة. راجع القائمة قبل سحبها من جديد.','The task changed. Check the list and try again.'),true);return;
    }
    if(target.receivedList)return reorderReceived(d.id,target.receivedList,target.index,d.orderVersion);
    if(target.full)return notify(limitText(),true);
    if(d.kind==='start')return start(d.id,target.index);
    if(target.ready)return returnToReady(d.id);
    if(await reorder(d.id,target.index)&&owner()===d.owner&&priorities?.open===d.expanded){
      const view=d.expanded?priorities:board;
      view.querySelector('.wb-running[data-id="'+CSS.escape(d.id)+'"]')?.scrollIntoView({block:'nearest',behavior:'instant'});
    }
  }
  function updateTimers(){
    if(!snapshot)return;
    const s=snapshot;
    const totals=s.account;
    for(const node of board.querySelectorAll('[data-wb-total]')){
      const k=node.dataset.wbTotal;
      const known=totals&&(k!=='waste'||totals.wasteKnown);
      const value=known?duration(totals.totals[k]+(k==='task'?totals.totals.direct:0)):'—';
      if(node.textContent!==value)node.textContent=value;
    }
    for(const node of root.querySelectorAll('[data-wb-clock]')){
      const id=node.dataset.wbClock,t=s.byId.get(id),primary=id===s.slots[0],ms=s.slotMs(id);
      const value=(!t&&id!==side||t&&!s.timingFor(t).valid||!ms)?'—':duration(primary?ms.focus:ms.back);
      if(node.textContent!==value)node.textContent=value;
    }
  }
  function mount(panel){
    root=document.createElement('div');root.id='workBoard';root.className='r35-ui-navigation';
    root.innerHTML='<div role="status" data-wb-note hidden></div><div class="wb-board"></div>'+
      '<dialog class="wb-priorities" aria-labelledby="wbPriorityTitle"><div class="wb-pick-head"><h3 id="wbPriorityTitle"></h3>'+
      '<button type="button" class="pick-close" data-wb="collapse" aria-label="'+label('إغلاق','Close')+'">'+icon('close')+'</button></div>'+
      '<p></p><div role="status" hidden></div><div class="wb-items"></div></dialog>'+
      '<section class="received-screen" hidden></section><dialog class="inbox-picker" aria-labelledby="wbPickerTitle"></dialog>';
    board=$('.wb-board');screen=$('.received-screen');dialog=$('.inbox-picker');
    priorities=$('.wb-priorities');
    priorities.addEventListener('close',e=>{
      if(e.currentTarget!==priorities||priorities.open)return;
      if(drag?.expanded)cancelDrag();
      priorities.querySelector('.wb-items').replaceChildren();
      $('.wb-zoom')?.focus({preventScroll:true});
    });
    panel.append(root);
    board.addEventListener('scroll',e=>{
      if(e.target.matches('.wb-scroll'))scrollEdges(e.target);
    },{capture:true,passive:true});
    root.addEventListener('click',click);
    root.addEventListener('input',editSearch);
    root.addEventListener('change',e=>{
      if(!e.target.matches('[data-inbox-client],[data-inbox-sort]'))return;
      filter.client=$('[data-inbox-client]').value;filter.sort=$('[data-inbox-sort]').value;fillList(true);
    });
    bindDrag(root);
    dialog.addEventListener('keydown',e=>{
      if(e.key!=='Enter'||e.isComposing||!e.target.matches('[data-side-name]'))return;
      e.preventDefault();
      dialog.querySelector('[name=assignedBy]').focus();
    });
    signature='';pane='';
  }
  function bindDrag(host){
    host.addEventListener('keydown',moveByKey);
    host.addEventListener('pointerdown',grab);
    host.addEventListener('contextmenu',e=>{
      if(e.target.closest('[data-drag],[data-ready-id]')&&(drag||discardClick))e.preventDefault();
    });
    host.addEventListener('lostpointercapture',e=>{if(e.pointerId===drag?.pointer&&e.target===drag?.host)cancelDrag()});
    host.addEventListener('dragstart',e=>{if(drag)e.preventDefault()});
    // Do not let a release over a control perform a second, unrelated action.
    host.addEventListener('click',e=>{if(e.detail&&discardClick){e.stopImmediatePropagation();e.preventDefault()}},true);
    host.addEventListener('close',()=>{if(drag?.host===host)cancelDrag()});
  }
  window.MoshReceivedOrder={project:inboxPriorities,bind:bindDrag,cancel(dialog){
    if(drag?.host!==dialog)return false;
    cancelDrag();return true;
  }};
  function clear(){
    cancelDrag();clearTimeout(noticeTimer);
    priorities?.close();priorities=null;
    dialog?.close();root?.parentElement?.classList.remove('wb-enabled');root?.remove();
    root=null;board=null;screen=null;dialog=null;user='';snapshot=null;signature='';waits=null;order=null;
    filter=defaultFilter();compact='';activeTab='ready';trigger=null;previousFocus=null;pane='';
  }
  function render(){
    const panel=document.getElementById('wd50Panel');
    if(user&&user!==owner())clear();
    if(!panel||!api()?.user||!desk()?.boardState){if(root)clear();return}
    if(drag){
      if(!hasHeldTasks(desk().boardState()))return;
      cancelDrag();
    }
    const s=project();
    if(!s){if(root)clear();return}
    if(!root||root.parentElement!==panel){if(root)clear();mount(panel)}
    user=owner();snapshot=s;
    syncWaiting(s.lanes.ready);
    syncOrder(s.lanes.ready);
    if(dialog.open&&s.held)dialog.close();
    if(dialog.open&&api().directWorkEnabled!==true){
      dialog.close();
      notify(label('لم تعد صلاحية بدء مهمة جانبية متاحة.','You can no longer start a side task.'),true);
    }
    const sig=JSON.stringify([user,language(),busy(),waits&&[waits.only,waits.failed,waits.ids&&[...waits.ids]],s.held,s.slots,s.presence?._version,s.presence?.mode,s.presence?.directWork,
      s.presence?.directWorkTitle,s.presence?.directWorkAssignedBy,s.presence?.directWorkBillable,s.presence?.noWork,api().directWorkEnabled,s.g.completed,s.g.showOpinions,s.g.requests,
      s.g.distribution,s.g.refreshError,s.g.clientFlow,s.day?.date,
      Object.values(s.lanes).map(rows=>rows.map(t=>[key(t),t._version,t.title,t.customer,t.dueDate,t.employeeState,t.followUpActions,t.handoffAvailable])),
      s.slots.map(id=>[s.byId.get(id)?._version,s.byId.get(id)?.handoffAvailable])]);
    if(sig!==signature){
      drawBoard();
      if(priorities.open)drawPriorities();
      if(pane){filter.y=$('.received-list')?.scrollTop||0;readyScreen()}
      signature=sig;panel.classList.add('wb-enabled');
      if(document.getElementById('mr49ListDialog')?.open)inbox().renderList();
    }
    updateTimers();
  }
  function queue(){
    if(scheduled)return;
    scheduled=true;queueMicrotask(()=>{scheduled=false;render()});
  }
  document.addEventListener('mosh:board-side-request',e=>{
    if(root?.isConnected&&api()?.directWorkEnabled===true&&!busy()&&user===owner()){
      e.preventDefault();
      addSideTask();
    }
  });
  window.addEventListener('pointermove',move,{passive:false});
  window.addEventListener('pointerup',release);
  window.addEventListener('pointercancel',cancelDrag);
  window.addEventListener('blur',cancelDrag);
  window.addEventListener('resize',updateEdges);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelDrag()});
  window.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||e.defaultPrevented||e.isComposing||!root)return;
    if(drag){e.preventDefault();e.stopImmediatePropagation();cancelDrag();return}
    if(!priorities?.open)return;
    if(e.target.closest?.('dialog')!==priorities&&document.querySelector('dialog[open]:not(.wb-priorities)'))return;
    e.preventDefault();e.stopImmediatePropagation();priorities.close();
  },true);
  window.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||!root||dialog?.open||document.querySelector('dialog[open]'))return;
    if(pane&&root.getClientRects().length){e.preventDefault();closeReceived()}
  });
  for(const name of ['mosh:tasks-refreshed','mosh:refreshed'])document.addEventListener(name,refreshWaiting);
  for(const name of ['mosh:board-render','mosh:direct-work-setting','mosh:language-changed','mosh:work-manager-changed'])document.addEventListener(name,queue);
  for(const name of ['mosh:session-expired','mosh:logout-complete'])document.addEventListener(name,clear);
  queue();
})();
