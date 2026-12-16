/* Per-account planner. Its data never enters the shared ERP task store or browser storage. */
(() => {
  'use strict';
  if (new URLSearchParams(location.search).get('moshMini')==='1') return;
  const {E, $, snapshot, request} = window.Mosh34;
  const calendar = window.MoshWorkdayModel50;
  const endpoint = '/personal-reminders';
  const zone = 'Asia/Damascus';
  const now = () => window.MoshApi.serverNow?.() ?? Date.now();
  const t = (ar,en) => document.documentElement.lang === 'en' ? en : ar;
  const trigger = $('#personalRemindersBtn');
  const dialog = document.createElement('dialog');
  dialog.id = 'personalRemindersDialog';
  dialog.setAttribute('aria-labelledby','prHeading');
  const notice = document.createElement('aside');
  notice.id = 'personalRemindersNotice';
  notice.setAttribute('role','status');
  notice.hidden = true;
  document.body.append(dialog,notice);

  const symbols = {
    planner:'M7 3v4m10-4v4M3 10h18M9 15.5l2 2 4-4M6 5h12q3 0 3 3v10q0 3-3 3H6q-3 0-3-3V8q0-3 3-3Z',
    grip:'M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01',
    lock:'M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2ZM7 10V7a5 5 0 1 1 10 0v3M12 14v3',
    time:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l3 2',
    snooze:'M17 7V2m0 5h-5m5 0a8.6 8.6 0 1 0 3.5 8M12 9v4l2 1',
    repeat:'m16 2 3 3-3 3M5 11V9a4 4 0 0 1 4-4h10M8 16l-3 3 3 3M19 13v2a4 4 0 0 1-4 4H5',
    check:'m5 12 4 4 10-10', plus:'M12 5v14M5 12h14', close:'M6 6l12 12M6 18 18 6',
    edit:'m4 16 12-12a2.8 2.8 0 0 1 4 4L8 20l-5 1ZM14 6l4 4',
    trash:'M3 6h18M9 6V3h6v3m-9 0 1 15h10l1-15m-8 4v7m4-7v7',
    bell:'M5 10a7 7 0 0 1 14 0c0 6 2 5 2 8H3c0-3 2-2 2-8M10 21h4'
  };
  const icon = key => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${key==='grip'?3:1.75}" stroke-linecap="round" stroke-linejoin="round"><path d="${symbols[key]}"/></svg>`;
  const button = (action,label,content,attrs='') =>
    `<button type="button" class="r35-ui-navigation" data-pr-action="${action}" title="${E(label)}" aria-label="${E(label)}" ${attrs}>${content}</button>`;
  const repeatLabels = () => ({none:t('بدون تكرار','No repeat'),daily:t('يومياً','Daily'),weekly:t('أسبوعياً','Weekly'),monthly:t('شهرياً','Monthly')});
  const timeFormat = new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const dateFormat = new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});
  const day = value => dateFormat.format(new Date(value));
  const localInput = value => value ? day(value)+'T'+timeFormat.format(new Date(value)) : '';
  function dueText(iso) {
    const at = new Date(iso);
    const date = day(at);
    const today = day(now());
    const prefix = date === today ? t('اليوم','Today') : date === calendar.nextDate(today) ? t('غداً','Tomorrow') : date;
    return `${prefix} · ${timeFormat.format(at)}`;
  }

  let session = null, drag = null;
  const userId = () => {
    const user = window.MoshApi?.user;
    return user?.id && user.active !== false && !user.mustChange ? String(user.id) : '';
  };
  const current = s => !!s && session === s && userId() === s.account.owner;
  const openItems = s => s.items.filter(item=>!item.completedAt);
  const due = item => !!item.dueAt && Date.parse(item.dueAt) <= now();

  function row(item,index) {
    const done = !!item.completedAt;
    const at = done ? item.completedAt : item.dueAt;
    const meta = [];
    if (at) meta.push(`<span class="${!done && due(item)?'pr-due':''}">${icon(done?'check':'time')}<bdi>${E(dueText(at))}</bdi></span>`);
    if (!done && item.repeat !== 'none') meta.push(`<span>${icon('repeat')}${repeatLabels()[item.repeat]}</span>`);
    const handle = button('move',t('اسحب للترتيب أو استخدم السهمين ↑ ↓','Drag or use ↑ ↓ to reorder'),icon('grip'),'data-pr-drag');
    const check = button(done?'reopen':'complete',(done?t('إعادة فتح','Reopen'):t('إنجاز','Complete'))+' '+item.title,icon('check'));
    const snooze = button('snooze',t('ذكّرني بعد 10 دقائق','Remind me in 10 minutes'),icon('snooze'));
    return `<li data-pr-id="${E(item.id)}" class="pr-row${done?' pr-done':''}">
      ${done?'':handle+'<span class="pr-rank">'+(index+1)+'</span>'}${check}
      <div class="pr-copy"><bdi class="pr-title" dir="auto" translate="no">${E(item.title)}</bdi>
        ${meta.length?'<div class="pr-meta">'+meta.join('')+'</div>':''}</div>
      ${done?button('delete',t('حذف','Delete'),icon('trash')):
        (at?snooze:'')+button('edit',t('تعديل','Edit'),icon('edit'))}
    </li>`;
  }

  function showList(s,focusId) {
    if (!dialog.open || !current(s) || s.editing || drag) return;
    const previous = $('#prList',dialog)?.scrollTop || 0;
    const open = openItems(s), done = s.items.filter(item=>item.completedAt);
    const items = s.completed ? done : open;
    const tabs = [['open',t('المهام','To do'),open.length],['completed',t('المنجزة','Completed'),done.length]];
    let content;
    if (!s.loaded) content = `<p class="pr-empty">${s.error ? button('retry',t('إعادة المحاولة','Retry'),t('إعادة المحاولة','Retry')) : t('جارٍ تحميل المفكرة…','Loading your planner…')}</p>`;
    else if (!items.length) content = `<div class="pr-empty">${icon(s.completed?'check':'planner')}
      <strong>${s.completed?t('ما في مهام منجزة بعد','No completed tasks yet'):t('مفكرتك فارغة','Your list is empty')}</strong>
      ${s.completed?'':t('أضف أول مهمة وحدّد وقتاً للتذكير إذا أردت.','Add your first task and an optional reminder time.')}</div>`;
    else content = `<ol id="prList">${items.map(row).join('')}</ol>`;
    dialog.innerHTML = `<div class="pr-header">
      <div><h2 id="prHeading">${icon('planner')}${t('مفكرتي الشخصية','Personal planner')}</h2>
      <small>${icon('lock')}${t('خاصة بحسابك','Only you can see this list')}</small></div>
      ${s.loaded?button('add',t('تذكير جديد','Add reminder'),icon('plus')+t('تذكير جديد','Add reminder')):''}
      ${button('close',t('إغلاق','Close'),icon('close'))}</div>
      <div class="pr-tabs">${tabs.map(([action,label,n])=>button(action,label,`${label} <span>${n}</span>`,
        `aria-pressed="${s.completed===(action==='completed')}"`)).join('')}</div>
      <div id="prMessage" role="status" hidden></div>
      ${content}
      <div class="pr-foot">${!s.completed && items.length>1 ? icon('grip')+t('اسحب المهام للأعلى أو الأسفل حسب الأولوية','Drag tasks up or down to set priority'):''}
        <span>${t('بتوقيت دمشق','Damascus time')}</span></div>`;
    const list = $('#prList',dialog);
    if (list) {
      list.scrollTop = previous;
      list.addEventListener('pointerdown',startDrag);
      if (focusId) Array.from(list.children).find(el=>el.dataset.prId===focusId)?.querySelector('[data-pr-drag]')?.focus({preventScroll:true});
    }
    message(s);
  }

  function editor(s,item) {
    s.editing = {id:item?.id || '',dirty:false};
    const heading = item ? t('تعديل التذكير','Edit reminder') : t('تذكير جديد','New reminder');
    const repeat = item?.repeat || 'none';
    dialog.innerHTML = `<div class="pr-header"><h2 id="prHeading">${icon('planner')}${heading}</h2>
      ${button('close',t('إغلاق','Close'),icon('close'))}</div>
      <div id="prMessage" role="status" hidden></div>
      <form id="prForm" autocomplete="off">
        <label>${t('المهمة','Task')}<input name="title" type="text" dir="auto" required maxlength="300" autocomplete="off"
          placeholder="${t('مثلاً، متابعة عرض السعر','For example, follow up on a quote')}" value="${E(item?.title)}"></label>
        <div class="pr-fields"><label>${t('موعد التذكير بتوقيت دمشق','Reminder time in Damascus')}
          <input type="datetime-local" name="dueAt" value="${localInput(item?.dueAt)}" dir="ltr"></label>
          <label>${t('التكرار','Repeat')}<select name="repeat" data-mosh-select-search="off">
            ${Object.entries(repeatLabels()).map(([key,label])=>`<option value="${key}"${repeat===key?' selected':''}>${label}</option>`).join('')}
          </select></label></div>
        <small>${icon('bell')}${t('يظهر التنبيه داخل التطبيق. اترك الموعد فارغاً لمهمة بلا تنبيه.','Reminders appear in the app. Leave the time blank for a task without an alert.')}</small>
        <div class="pr-actions"><button type="submit" class="r35-ui-navigation">${t('حفظ','Save')}</button>
          ${button('cancel',t('رجوع','Back'),t('رجوع','Back'))}
          ${item?button('delete',t('حذف','Delete'),icon('trash')+t('حذف','Delete')):''}
        </div></form>`;
    const form = $('#prForm',dialog);
    form.addEventListener('input',()=>{s.editing.dirty=true;});
    form.addEventListener('submit',event=>{
      event.preventDefault();
      if (!current(s) || s.saving) return;
      const title = form.elements.title.value.trim();
      const repeat = form.elements.repeat.value;
      const date = form.elements.dueAt.value;
      if (!title) return fail(s,t('اكتب اسم المهمة.','Enter a task name.'));
      if (repeat!=='none' && !date) return fail(s,t('حدّد موعداً للتكرار.','Choose a date and time for a repeating reminder.'));
      const at = date ? calendar.wallTime(...date.split('T'),zone) : null;
      if (date && !Number.isFinite(at)) return fail(s,t('تحقق من الموعد.','Check the date and time.'));
      const dueAt = date && date===localInput(item?.dueAt) ? item.dueAt : date ? new Date(at).toISOString() : null;
      save(s,{...(item?{action:'edit',id:item.id}:{action:'create'}),title,dueAt,repeat});
    });
    form.elements.title.focus();
  }


  // The list keeps pointer capture while its children move. Only drop writes to the server.
  function startDrag(event) {
    const s = session;
    if (!current(s) || s.completed || s.saving || drag || !event.isPrimary || event.button!==0) return;
    if (event.target.closest('button:not([data-pr-drag])')) return;
    if (event.pointerType!=='mouse' && !event.target.closest('[data-pr-drag]')) return;
    const list = event.currentTarget, el = event.target.closest('[data-pr-id]');
    if (!el || list.children.length<2) return;
    event.preventDefault();
    const rect = el.getBoundingClientRect();
    const pid = event.pointerId;
    drag = {s,list,el,pid,rect,offset:event.clientY-rect.top,start:event.clientY,y:event.clientY};
    list.setPointerCapture(pid);
    list.addEventListener('pointermove',moveDrag);
    list.addEventListener('pointerup',endDrag);
    list.addEventListener('pointercancel',endDrag);
    list.addEventListener('lostpointercapture',endDrag);
  }

  function moveDrag(event) {
    if (!drag || drag.pid!==event.pointerId) return;
    const d = drag;
    d.y = event.clientY;
    if (!d.ghost) {
      if (Math.abs(d.y-d.start)<4) return;
      d.ghost = d.el.cloneNode(true);
      d.ghost.removeAttribute('data-pr-id');
      d.ghost.setAttribute('aria-hidden','true');
      d.ghost.inert=true;
      d.ghost.classList.add('pr-floating');
      Object.assign(d.ghost.style,{left:d.rect.left+'px',width:d.rect.width+'px'});
      dialog.append(d.ghost);
      d.el.classList.add('pr-placeholder');
      d.list.classList.add('pr-dragging');
    }
    positionDrag();
  }

  function positionDrag() {
    const d = drag;
    if (!d?.ghost) return;
    cancelAnimationFrame(d.frame);
    const bounds = d.list.getBoundingClientRect();
    const top = Math.max(bounds.top, Math.min(d.y-d.offset,bounds.bottom-d.rect.height));
    d.ghost.style.top = top+'px';
    const center = d.y-d.offset+d.rect.height/2;
    const middle = el => {const rect=el.getBoundingClientRect();return rect.top+rect.height/2;};
    while (d.el.previousElementSibling && center<middle(d.el.previousElementSibling)) {
      d.el.previousElementSibling.before(d.el);
    }
    while (d.el.nextElementSibling && center>middle(d.el.nextElementSibling)) {
      d.el.nextElementSibling.after(d.el);
    }
    const distance = d.y<bounds.top+36 ? -9 : d.y>bounds.bottom-36 ? 9 : 0;
    if (distance) {
      const previous = d.list.scrollTop;
      d.list.scrollTop += distance;
      if (d.list.scrollTop!==previous) d.frame=requestAnimationFrame(positionDrag);
    }
  }

  function endDrag(event) {
    if (!drag || (event && event.pointerId!==drag.pid)) return;
    const {list,pid,s,el,ghost,frame} = drag;
    drag=null;
    cancelAnimationFrame(frame);
    list.removeEventListener('pointermove',moveDrag);
    list.removeEventListener('pointerup',endDrag);
    list.removeEventListener('pointercancel',endDrag);
    list.removeEventListener('lostpointercapture',endDrag);
    if (list.hasPointerCapture(pid)) list.releasePointerCapture(pid);
    if (!ghost) return;
    ghost.remove();
    el.classList.remove('pr-placeholder');
    list.classList.remove('pr-dragging');
    if (!current(s)) return;
    const ids = Array.from(list.children,node=>node.dataset.prId);
    if (event?.type==='pointerup' && openItems(s).some((item,i)=>item.id!==ids[i])) {
      Array.from(list.children).forEach((node,i)=>{$('.pr-rank',node).textContent=i+1;});
      save(s,{action:'reorder',ids},el.dataset.prId);
    } else showList(s);
  }

  dialog.addEventListener('keydown',event=>{
    if (event.key==='Escape' && drag) {event.preventDefault();endDrag();return;}
    if (!event.target.closest('[data-pr-drag]') || !['ArrowUp','ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const s=session;
    if (!current(s) || s.saving || drag) return;
    const id=event.target.closest('[data-pr-id]').dataset.prId;
    const ids=openItems(s).map(item=>item.id);
    const from=ids.indexOf(id), to=from+(event.key==='ArrowUp'?-1:1);
    if (from<0 || to<0 || to>=ids.length) return;
    [ids[from],ids[to]]=[ids[to],ids[from]];
    save(s,{action:'reorder',ids},id);
  });

  function mountToday(s) {
    const grid=$('#employeeSpaceV11 .es11-main-grid');
    if (!grid || !current(s)) return;
    if (s.today?.isConnected) return;
    const panel=document.createElement('section');
    panel.id='personalRemindersToday';
    panel.setAttribute('aria-labelledby','prTodayHeading');
    grid.before(panel);
    s.today=panel;
    panel.addEventListener('click',click);
    paintToday(s);
  }

  function paintToday(s) {
    if (!s.today || !current(s)) return;
    const date=day(now());
    const rows=openItems(s).filter(item=>item.dueAt && day(item.dueAt)<=date);
    const open=t('فتح المفكرة','Open planner');
    const heading=t('تذكيراتي اليوم','My reminders today');
    s.today.innerHTML=`<div class="pr-today-head"><h3 id="prTodayHeading">${icon('planner')}${heading}</h3>
      ${rows.length?`<span class="pr-count">${rows.length}</span>`:''}
      ${s.loaded && !rows.length?`<span class="pr-empty-today">${t('لا مواعيد معلّقة','No pending reminders')}</span>`:''}
      ${button('planner',open,open)}${s.loaded?button('add',t('تذكير جديد','Add reminder'),icon('plus')):''}</div>
      ${rows.length?`<div class="pr-preview">${rows.slice(0,3).map(item=>`<div data-pr-id="${E(item.id)}">
        ${button('complete',t('إنجاز','Complete')+' '+item.title,icon('check'))}
        <button type="button" class="r35-ui-navigation" data-pr-action="edit"><bdi dir="auto" translate="no">${E(item.title)}</bdi>
        <span class="${due(item)?'pr-due':''}">${E(dueText(item.dueAt))}</span></button></div>`).join('')}</div>`:''}`;
    s.today.setAttribute('aria-busy',String(s.saving));
  }

  // A discreet, untitled alert keeps private task text out of banners and OS notifications.
  function updateAlerts(s) {
    if (!current(s) || !s.loaded) return;
    const pending = openItems(s).filter(due);
    const keys = new Set(pending.map(item=>item.id+'|'+item.dueAt));
    for (const key of s.dismissed) if (!keys.has(key)) s.dismissed.delete(key);
    const count = keys.size-s.dismissed.size;
    trigger.classList.toggle('pr-pending',!!pending.length);
    notice.hidden = !count || dialog.open || document.hidden;
    if (notice.hidden) {notice.replaceChildren();return;}
    const label=t('حان موعد تذكيرك','A reminder is due');
    notice.innerHTML=button('planner',label,icon('bell')+label+(count>1?` (${count})`:''))+
      button('dismiss',t('إخفاء','Dismiss'),icon('close'));
  }

  function dismiss(s) {
    s.dismissed=new Set(openItems(s).filter(due).map(item=>item.id+'|'+item.dueAt));
    updateAlerts(s);
  }

  function message(s) {
    const box=$('#prMessage',dialog);
    if (!box) return;
    box.textContent=s.error||'';
    box.hidden=!s.error;
  }
  function fail(s,error) {
    s.error=error;
    message(s);
  }

  function accept(s,data) {
    if (!Number.isSafeInteger(data?.version) || !Array.isArray(data.items)) {
      throw new Error(t('تعذّر تحميل المفكرة.','Planner not available.'));
    }
    s.items=data.items;
    s.version=data.version;
    s.loaded=true;
    s.stale=false;
    s.date=day(now());
    s.elapsed=openItems(s).filter(due).length;
    s.lastSync=Date.now();
    s.error='';
  }

  async function load(s,background=false) {
    if (!current(s) || s.saving || s.read || s.editing || drag) return;
    const read=s.read=new AbortController();
    s.lastSync=Date.now();
    try {
      const result=await request(endpoint+(background?'?background=1':''),{
        cache:'no-store',signal:read.signal,priority:background?'low':'auto'
      },s.account);
      if (!current(s) || read!==s.read || s.editing || drag || s.saving) return;
      const changed=!s.loaded || s.version!==result.version;
      accept(s,result);
      if (changed) {
        paintToday(s);
        showList(s);
        updateAlerts(s);
      }
    } catch(error) {
      if (!current(s) || read!==s.read || read.signal.aborted) return;
      if ([401,403].includes(error.status)) return clear();
      if (!s.loaded || !background) {
        fail(s,error.message);
        showList(s);
      }
    } finally {if (read===s.read) s.read=null;}
  }


  async function save(s,command,focusId) {
    if (!current(s) || s.saving || !s.loaded) return;
    if (s.stale) return fail(s,t('ارجع إلى القائمة لتحميل آخر التعديلات.','Return to the list to load the latest changes.'));
    s.read?.abort();
    s.read=null;
    s.saving=true;
    s.error='';
    message(s);
    dialog.setAttribute('aria-busy','true');
    s.today?.setAttribute('aria-busy','true');
    const form=$('#prForm',dialog);
    if (form) for (const input of form.elements) input.disabled=true;
    try {
      const result=await request(endpoint,{method:'POST',body:{...command,version:s.version},
        signal:s.abort.signal},s.account);
      if (!current(s)) return;
      accept(s,result);
      s.editing=null;
      if (['edit','create','reopen'].includes(command.action)) s.completed=false;
    } catch (error) {
      if (!current(s)) return;
      if ([401,403].includes(error.status)) return clear();
      s.stale=error.status===409 || !!error.network;
      fail(s,s.stale ?
        t('تعذّر تأكيد الحفظ. ارجع إلى القائمة لتحديث المفكرة قبل المحاولة مجدداً.',
          'Could not confirm the save. Return to the list to refresh before retrying.') : error.message);
      if (!dialog.open) window.MoshUI19?.toast?.(s.error);
    } finally {
      if (current(s)) {
        s.saving=false;
        dialog.removeAttribute('aria-busy');
        if (form) for (const input of form.elements) input.disabled=false;
        paintToday(s);
        updateAlerts(s);
        showList(s,focusId);
        if (s.stale && !s.editing) reloadLatest(s);
      }
    }
  }

  async function reloadLatest(s) {
    s.loaded=false;
    showList(s);
    await load(s);
    if (current(s) && s.loaded) {
      fail(s,t('تم تحديث المفكرة. راجع آخر ترتيب قبل المتابعة.','Planner refreshed. Check the latest list before continuing.'));
    }
  }

  function cancelEdit(s) {
    if (s.editing?.dirty && !confirm(t('تجاهل التغييرات غير المحفوظة؟','Discard unsaved changes?'))) return false;
    s.editing=null;
    s.error='';
    return true;
  }
  function close(s) {
    if (s.saving || !cancelEdit(s)) return;
    endDrag();
    dialog.close();
    dialog.replaceChildren();
    dismiss(s);
    if (s.stale) reloadLatest(s);
  }

  function open(s,action='planner',item) {
    if (!current(s) || dialog.open || s.saving) return;
    s.completed=false;
    s.editing=null;
    s.error='';
    dialog.showModal();
    dismiss(s);
    if (s.loaded && (action==='edit' || action==='add')) editor(s,item);
    else {
      showList(s);
      if (!s.loaded || Date.now()-s.lastSync>15000) load(s);
      $('#personalRemindersDialog [data-pr-action="close"]')?.focus();
    }
  }

  function click(event) {
    const s=session;
    const target=event.target.closest('[data-pr-action]');
    if (!target || !current(s) || s.saving || drag) return;
    const action=target.dataset.prAction;
    const id=target.closest('[data-pr-id]')?.dataset.prId || s.editing?.id;
    const item=id && s.items.find(item=>item.id===id);
    switch(action) {
      case 'dismiss':return dismiss(s);
      case 'planner':return open(s);
      case 'open':
      case 'completed':
        s.completed=action==='completed';
        s.error='';
        showList(s);
        if ($('#prList',dialog)) $('#prList',dialog).scrollTop=0;
        return;
      case 'add':
      case 'edit':
        if (!s.loaded || (action==='edit' && !item)) return;
        s.error='';
        return dialog.open ? editor(s,item) : open(s,action,item);
      case 'retry':
        return s.stale ? reloadLatest(s) : load(s);
      case 'close': return close(s);
      case 'cancel':
        if (cancelEdit(s)) s.stale ? reloadLatest(s) : showList(s);
        return;
      case 'complete':
      case 'reopen':
        if (item) save(s,{action,id});
        return;
      case 'delete':
        if (item && confirm(t('حذف هذه المهمة من مفكرتك؟','Delete this task from your planner?'))) save(s,{action,id});
        return;
      case 'snooze':
        if (item) save(s,{action,id,dueAt:new Date(now()+10*60000).toISOString()});
        return;
    }
  }

  function clear() {
    const s=session;
    session=null;
    endDrag();
    if (s) {
      clearInterval(s.timer);
      s.read?.abort();
      s.abort.abort();
      s.today?.remove();
      s.items=[];
    }
    dialog.close();
    dialog.replaceChildren();
    dialog.removeAttribute('aria-busy');
    notice.hidden=true;
    notice.replaceChildren();
    trigger.hidden=true;
    trigger.classList.remove('pr-pending');
  }

  function tick(s,refresh=false) {
    if (!current(s)) {if (session===s) clear();return;}
    if (document.hidden) return;
    if (s.loaded && !s.saving) {
      const date=day(now());
      const elapsed=openItems(s).filter(due).length;
      if (date!==s.date || elapsed!==s.elapsed) {
        s.date=date;
        s.elapsed=elapsed;
        paintToday(s);
        updateAlerts(s);
        showList(s);
      }
    }
    if (Date.now()-s.lastSync>(refresh ? 15000 : 120000)) load(s,true);
  }

  function sync() {
    if (session && !current(session)) clear();
    if (!userId()) return;
    if (!session) {
      const s=session={account:snapshot(),abort:new AbortController(),items:[],version:0,
        completed:false,dismissed:new Set(),loaded:false,saving:false,lastSync:0};
      trigger.hidden=false;
      s.timer=setInterval(()=>tick(s),15000);
      load(s,true);
    }
    mountToday(session);
  }

  dialog.addEventListener('click',click);
  dialog.addEventListener('cancel',event=>{event.preventDefault();if (current(session)) close(session);});
  notice.addEventListener('click',click);
  trigger.addEventListener('click',()=>open(session));
  for (const event of ['mosh:logout-complete','mosh:session-expired']) document.addEventListener(event,clear);
  for (const event of ['mosh:permissions-applied','mosh:refreshed','mosh:r19-ready','mosh:page-mounted','mosh:ui-ready']) {
    document.addEventListener(event,sync);
  }
  document.addEventListener('visibilitychange',()=>{
    if (!current(session)) return;
    updateAlerts(session);
    tick(session,true);
  });
  document.addEventListener('mosh:interface-language',()=>{
    if (!current(session)) return;
    paintToday(session);
    updateAlerts(session);
    showList(session);
  });
  window.addEventListener('blur',()=>endDrag());
  window.addEventListener('pagehide',clear);
  window.addEventListener('pageshow',event=>{if (event.persisted) sync();});
  sync();
})();
