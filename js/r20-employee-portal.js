/* R20 employee-file layout: reorganizes the original employee portal.
 * Keeps its renderer, live balances, request lists, service buttons,
 * delegated handlers and dialogs. Includes opt-in field location sharing. */
(function () {
  'use strict';
  if (window.MoshEmployeePortal20) return;
  const $ = id => document.getElementById(id);
  const str = value => String(value == null ? '' : value);
  const sections = [
    {key:'attendance',title:'دوامي',icon:'clock'},
    {key:'leave',title:'إجازاتي',content:'employeePortalLeaveDetails',icon:'calendar'},
    {key:'requests',title:'طلباتي',content:'employeePortalRequests',icon:'request'}
  ];
  const paths = {
    clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>',
    details:'<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5m0-8h.01"/>',
    exit:'<path d="M13 5H5v14h8m-3-7h10m-4-4 4 4-4 4"/>',
    location:'<path d="M20 10c0 5.5-8 10.5-8 10.5S4 15.5 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
    calendar:'<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4m8-4v4M4 10h16m-11 4h2m3 0h2m-7 3h2"/>',
    request:'<path d="M14 3H5v18h14V8Z"/><path d="M14 3v6h5M8 13h8m-8 4h5"/>',
    check:'<path d="M9 4H5v17h14V4h-4M9 3h6v4H9zM8 14l3 3 5-6"/>',
    edit:'<path d="m15 4 5 5M4 20l5-1L21 7a2 2 0 0 0-5-5L4 14Z"/>',
    wallet:'<path d="M19 7V4H6a3 3 0 0 0 0 6h14v10H6a3 3 0 0 1-3-3V7"/><path d="M20 12h-5v5h5m-2-2.5h.01"/>',
    upload:'<path d="M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5"/>'
  };
  const icon = key => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[key]+'</svg>';
  const records = new WeakMap(), foldStates = new Map();
  let mountedPortal = null, observer = null, queued = false, deferredRender = null, presence = null;
  const text = (node,value,translated) => { value = str(value); if (!node) return; if(window.MoshLanguage)window.MoshLanguage.setText(node,value,translated);else if(node.textContent!==value)node.textContent=value; };
  const caption = (source,english) => window.MoshLanguage?.markup(source,english) ?? source;
  const attr=(node,name,source)=>window.MoshLanguage ? window.MoshLanguage.setAttribute(node,name,source) : node.setAttribute(name,source);
  function profile() { try { return window.employeePortalCurrentProfile?.() || null; } catch (_) { return null; } }
  function identity() { const user = window.MoshApi?.user || {}; return str(user.id)+':'+str(user.employeeId || user.employee_id || profile()?.id); }
  function activeEditor(portal) {
    const focus = document.activeElement;
    return !!(focus && portal?.contains(focus) && focus.matches?.('input,select,textarea,[contenteditable="true"],[contenteditable=""]'));
  }
  function move(node,parent) { if (node && parent && node.parentNode !== parent) parent.appendChild(node); }
  function hide(node) { if (node && !node.hidden) node.hidden = true; }
  function stateFor(owner) { if (!foldStates.has(owner)) foldStates.set(owner,{}); return foldStates.get(owner); }


  const locationEndpoint = '/r29/hr/field-location';
  const locationInterval = 25000;
  const locationMessages = {
    start: ['مشاركة الموقع المباشر','Share Live Location'],
    stop: ['إيقاف مشاركة الموقع','Stop Sharing Location'],
    cancel: ['إلغاء مشاركة الموقع','Cancel Location Sharing'],
    preparing: ['جارٍ تحديد موقعك…','Getting your location…'],
    active: ['الموقع المباشر قيد المشاركة مع الموارد البشرية.','Your live location is being shared with Human Resources.'],
    offDuty: ['سجّل الدخول للدوام لتتمكن من مشاركة موقعك.','Clock in before sharing your location.'],
    denied: ['اسمح للمتصفح بالوصول إلى الموقع ثم جرّب مجدداً.','Allow location access in your browser and try again.'],
    gps: ['تعذّر تحديد موقعك. تأكد من تشغيل خدمة الموقع ثم جرّب مجدداً.','Your location could not be found. Turn on location services and try again.'],
    insecure: ['افتح النظام عبر اتصال آمن HTTPS لتستخدم مشاركة الموقع.','Open the system over HTTPS to share your location.'],
    unsupported: ['هذا المتصفح لا يدعم مشاركة الموقع.','This browser does not support location sharing.'],
    paused: ['تعذّر تحديث الموقع. جارٍ إعادة المحاولة…','Location update failed. Retrying…'],
    unavailable: ['تعذّر بدء مشاركة الموقع. جرّب مجدداً.','Could not start location sharing. Try again.'],
    expired: ['انتهت مشاركة الموقع. يمكنك تشغيلها مجدداً أثناء الدوام.','Location sharing ended. You can restart it while on duty.'],
    stopped: ['تم إيقاف مشاركة الموقع.','Location sharing stopped.']
  };
  let liveShare = null, liveStartPending = false, liveNotice = null, liveNoticeOwner = '', liveEligible = false, liveAttendanceStatus = null;

  function locationOwner() {
    return window.MoshApi?.user?.id ? identity() : '';
  }
  function isEmployeePortalOpen() {
    return $('employeePortalApp')?.classList.contains('active') === true;
  }
  function isCurrentShare(share) {
    return liveShare === share && share.owner === locationOwner() && isEmployeePortalOpen();
  }
  function requestLocation(path = '', options = {}) {
    return window.MoshApi.request(locationEndpoint+path,{cache:'no-store',timeoutMs:10000,...options});
  }
  function setLocationNotice(message) {
    liveNotice = message;
    liveNoticeOwner = locationOwner();
    renderLiveLocation();
  }
  function renderLiveLocation() {
    const button = $('r202LiveLocation'), help = $('r202LiveLocationHelp'), status = $('r202LiveLocationStatus');
    if (!button || !help || !status) return;
    const shown = Boolean(locationOwner() && (liveEligible || liveShare));
    button.hidden = help.hidden = !shown;
    const phase = liveShare?.published ? 'true' : liveShare ? 'starting' : 'false';
    if (button.dataset.sharing !== phase) button.dataset.sharing = phase;
    button.disabled = !liveShare && liveStartPending;
    text(button.querySelector('b'),...locationMessages[phase === 'true' ? 'stop' : phase === 'starting' ? 'cancel' : 'start']);
    const message = shown && liveNoticeOwner === locationOwner() ? locationMessages[liveNotice] : null;
    status.hidden = !message;
    text(status,...(message || ['']));
  }
  function readLocation() {
    return new Promise((resolve,reject) => navigator.geolocation.getCurrentPosition(({coords}) => {
      const {latitude,longitude,accuracy} = coords;
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
        reject(new Error('invalid-position'));
        return;
      }
      resolve({latitude,longitude,...(Number.isFinite(accuracy) && accuracy >= 0 ? {accuracy} : {})});
    },reject,{enableHighAccuracy:true,timeout:12000,maximumAge:0}));
  }
  function revokeShare(share) {
    if (!share.token || share.owner !== locationOwner()) return;
    const shareToken = share.token;
    share.token = null;
    void requestLocation('',{method:'DELETE',body:{shareToken},keepalive:true}).catch(() => {});
  }
  function stopSharingLocation(message, notifyServer = true) {
    const share = liveShare;
    if (!share) return;
    liveShare = null;
    clearTimeout(share.timer);
    share.controller.abort();
    if (notifyServer) revokeShare(share);
    setLocationNotice(message);
  }
  async function publishLocation(share, firstPosition) {
    try {
      const location = firstPosition || await readLocation();
      if (!isCurrentShare(share)) return;
      const result = await requestLocation('',{method:'PUT',body:{shareToken:share.token,...location},signal:share.controller.signal});
      if (!isCurrentShare(share)) return;
      if (!result?.capturedAt) throw new Error('location-update-incomplete');
      share.published = true;
      setLocationNotice('active');
    } catch (error) {
      if (!isCurrentShare(share)) return;
      if (error.code === 1) { stopSharingLocation('denied'); return; }
      if (error.status >= 400 && error.status < 500 && ![408,429].includes(error.status)) {
        stopSharingLocation('expired',![401,419].includes(error.status));
        return;
      }
      setLocationNotice('paused');
    }
    share.timer = setTimeout(() => {
      if (isCurrentShare(share)) void publishLocation(share);
    },locationInterval);
  }
  async function startSharingLocation() {
    const owner = locationOwner();
    if (!owner || !isEmployeePortalOpen() || liveShare || liveStartPending) return;
    if (!window.isSecureContext) { setLocationNotice('insecure'); return; }
    if (!navigator.geolocation) { setLocationNotice('unsupported'); return; }
    const share = {owner,controller:new AbortController(),token:null,timer:null,published:false,attendanceStatus:liveAttendanceStatus};
    liveShare = share;
    liveStartPending = true;
    let requestedPosition = false;
    setLocationNotice('preparing');
    try {
      const status = await requestLocation('',{signal:share.controller.signal});
      if (!isCurrentShare(share)) return;
      if (!status?.eligible || !status.onDuty) { stopSharingLocation('offDuty'); return; }
      requestedPosition = true;
      const position = await readLocation();
      if (!isCurrentShare(share)) return;
      requestedPosition = false;
      const result = await requestLocation('/start',{method:'POST'});
      share.token = typeof result?.shareToken === 'string' ? result.shareToken : null;
      // Cancelled requests must never publish, even if the start response arrived late.
      if (!isCurrentShare(share)) { revokeShare(share); return; }
      if (!share.token) throw new Error('location-sharing-start-incomplete');
      await publishLocation(share,position);
    } catch (error) {
      if (!isCurrentShare(share)) return;
      stopSharingLocation(error.code === 1 ? 'denied' : requestedPosition ? 'gps' : error.status === 409 ? 'offDuty' : 'unavailable');
    } finally {
      liveStartPending = false;
      renderLiveLocation();
    }
  }
  function mountLocationControl(attendance) {
    if ($('r202LiveLocation')) return;
    const button = document.createElement('button');
    button.id = 'r202LiveLocation';
    button.type = 'button';
    button.className = 'btn';
    button.hidden = true;
    button.innerHTML = icon('location')+'<b></b>';
    button.firstElementChild.classList.add('r203-action-icon');
    button.setAttribute('aria-describedby','r202LiveLocationHelp r202LiveLocationStatus');
    button.addEventListener('click',() => {
      if (liveShare) stopSharingLocation('stopped');
      else void startSharingLocation();
    });
    attendance.actions.appendChild(button);
    const help = document.createElement('p');
    help.id = 'r202LiveLocationHelp';
    help.className = 'muted';
    help.hidden = true;
    text(help,'الموارد البشرية ترى موقعك أثناء الدوام عند تشغيل المشاركة. خلّي «ملفي الوظيفي» مفتوح لتستمر المشاركة.',
      'Human Resources can see your location on duty when sharing is on. Keep My Employee File open to continue sharing.');
    const status = document.createElement('p');
    status.id = 'r202LiveLocationStatus';
    status.className = 'muted';
    status.hidden = true;
    status.setAttribute('role','status');
    attendance.actions.after(help,status);
  }
  function updateLiveLocation(eligible,attendance,result) {
    liveEligible = eligible;
    if (liveShare && (!isCurrentShare(liveShare) || attendance?.fieldClockLocation === false)) {
      stopSharingLocation(null);
      return;
    }
    liveAttendanceStatus = result?.state !== 'unconfirmed' ? attendance?.status : null;
    if (liveShare && liveAttendanceStatus) {
      const wasPresent = liveShare.attendanceStatus === 'present';
      liveShare.attendanceStatus = liveAttendanceStatus;
      if (liveShare.published && wasPresent && liveAttendanceStatus === 'left') {
        stopSharingLocation('expired');
        return;
      }
    }
    renderLiveLocation();
  }
  const portalLocationObserver = new MutationObserver(() => {
    if (liveShare && !isCurrentShare(liveShare)) stopSharingLocation(null);
  });

  function styleAction(button, key) {
    if (!button) return;
    // Keep the original button, inline action and delegated listeners intact.
    if (!button.querySelector('.r203-action-icon')) {
      const holder = document.createElement('span'); holder.innerHTML = icon(key || 'request');
      const svg = holder.firstElementChild; svg.classList.add('r203-action-icon');
      button.insertBefore(svg,button.firstChild);
    }
    const label = button.querySelector('b'), description = button.querySelector('small');
    if (label) attr(button,'aria-label',label.textContent.trim());
    if (description) {
      if (!description.id) description.id = button.id+'-description';
      hide(description);
      if (button.getAttribute('aria-describedby') !== description.id) button.setAttribute('aria-describedby',description.id);
      attr(button,'title',description.textContent.trim());
    }
  }

  function createFold(config, record) {
    const fold = document.createElement('details');
    fold.id = 'r202PortalSection-'+config.key;
    fold.className = 'r202-portal-section'; fold.dataset.r202Section = config.key;
    const summary = document.createElement('summary');
    summary.id = 'r202PortalSummary-'+config.key;
    summary.innerHTML = icon(config.icon)+'<strong>'+(window.MoshLanguage?.markup(config.title)??config.title)+'</strong><span class="r202-section-hint"></span><svg class="r202-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="m8 10 4 4 4-4"/></svg>';
    const body = document.createElement('div'); body.className = 'r202-section-body';
    body.id = 'r202PortalBody-'+config.key;
    const actions = document.createElement('div'); actions.className = 'employee-portal-services r202-portal-actions';
    actions.dataset.r202Actions = config.key;
    body.appendChild(actions); fold.append(summary,body);
    const saved = stateFor(record.identity); fold.open = saved[config.key] === true;
    fold.addEventListener('toggle',() => { stateFor(record.identity)[config.key] = fold.open; });
    record.grid.appendChild(fold);
    return {fold,summary,body,actions,hint:summary.querySelector('.r202-section-hint')};
  }
  function ensureStructure(portal) {
    let record = records.get(portal);
    if (!record) {
      const grid = portal.querySelector('.employee-portal-grid');
      if (!grid) return null;
      const legacyServices = portal.querySelector('.employee-portal-services');
      record = {grid,identity:identity(),folds:{},legacyServices,legacyServiceCard:legacyServices?.closest('.employee-portal-card')};
      records.set(portal,record);
    }
    const nextIdentity = identity();
    if (record.identity !== nextIdentity) {
      record.identity = nextIdentity;
      const saved = stateFor(nextIdentity);
      for (const [key,part] of Object.entries(record.folds)) part.fold.open = saved[key] === true;
    }
    if (!portal.classList.contains('r202-portal')) portal.classList.add('r202-portal');
    if (portal.getAttribute('dir') !== 'rtl') portal.setAttribute('dir','rtl');
    const head = portal.querySelector('.employee-portal-head');
    if (head) {
      hide(head.querySelector('.eyebrow')); hide(head.querySelector('p'));
      text(head.querySelector('h2'),'ملفي الوظيفي');
      const person = $('employeePortalProfile'), back = head.querySelector('button[onclick*="closeEmployeePortal"]');
      if (person && person.parentNode !== head) head.insertBefore(person,back || null);
    }
    hide(record.legacyServiceCard);
    if (record.legacyServiceCard && !record.legacyServiceCard.hasAttribute('data-r202-legacy-services')) record.legacyServiceCard.dataset.r202LegacyServices = '';
    for (const coming of portal.querySelectorAll('.employee-portal-coming')) hide(coming.closest('.employee-portal-card') || coming);
    for (const config of sections) {
      let part = record.folds[config.key];
      if (!part || !part.fold.isConnected) part = record.folds[config.key] = createFold(config,record);
      if (config.content) {
        const content = $(config.content), card = content?.closest('.employee-portal-card');
        if (card && card !== record.legacyServiceCard) {
          if (!card.classList.contains('r202-source-card')) card.classList.add('r202-source-card');
          hide(card.querySelector('.employee-portal-card-head'));
          if (card.parentNode !== part.body) part.body.insertBefore(card,part.actions);
        }
      }
    }
    const attendance = record.folds.attendance;
    if (!$('r202PortalPunches')) {
      const punches = document.createElement('div'); punches.id = 'r202PortalPunches'; punches.className = 'r202-portal-punches';
      punches.innerHTML = `
        <button type="button" class="r202-punch-action" id="r202PortalPunchInAction" aria-haspopup="dialog">
          <span id="r203PortalPunchInLabel">${caption('بصمة الدخول','Clock-in')}</span><bdi id="r202PortalPunchIn">—</bdi>${icon('details')}
        </button>
        <div><span>${caption('بصمة الخروج','Clock-out')}</span><bdi id="r202PortalPunchOut">—</bdi>
          <span id="r202PortalExitBadge" class="r202-exit-badge" role="status" hidden>${icon('exit')}${caption('خروج مسجّل','Clock-out recorded')}</span>
        </div>
        <div><span>${caption('مدة التأخير','Late By')}</span><bdi id="r202PortalDelay">—</bdi></div>
        <div><span id="r202PortalWorkedLabel">${caption('عدد ساعات العمل','Hours Worked')}</span><bdi id="r202PortalWorked">—</bdi></div>
        <div class="r202-punch-status"><span>${caption('حالة الحضور','Attendance Status')}</span><b id="r202PortalPresenceState">${caption('جارٍ قراءة الحضور…','Loading attendance…')}</b></div>
        <div id="r202PortalSchedule" class="r202-work-schedule" hidden>
          <span>${caption('الدوام المقرر','Scheduled Shift')}</span>
          <bdi id="r202PortalScheduleWindow" dir="ltr"></bdi>
          <bdi id="r202PortalScheduleLength"></bdi>
        </div>
        <div class="r202-work-scale" hidden>
          <progress id="r202PortalWorkProgress" max="1" value="0" aria-labelledby="r202PortalWorkedLabel" aria-describedby="r202PortalWorked"></progress>
          <div class="r202-work-hours" aria-hidden="true"></div>
        </div>`;
      punches.querySelector('#r202PortalPunchInAction').addEventListener('click',openAttendanceDetails);
      attendance.body.prepend(punches);
    }
    if (!$('r202FieldClock')) {
      const clock = document.createElement('button');
      clock.type = 'button';
      clock.id = 'r202FieldClock';
      clock.hidden = true;
      clock.className = 'btn';
      clock.innerHTML = icon('clock')+'<b>'+(window.MoshLanguage?.markup('بصمة ميدانية')??'بصمة ميدانية')+'</b>';
      clock.firstElementChild.classList.add('r203-action-icon');
      clock.addEventListener('click',() => window.MoshR29?.openHR('', 'clock'));
      attendance.actions.appendChild(clock);
    }
    mountLocationControl(attendance);
    const advance = $('r202Advance');
    move(advance,record.folds.requests.actions);
    styleAction(advance,'wallet');
    const leaveRequest = $('r202LeaveRequest');
    move(leaveRequest,record.folds.requests.actions);
    styleAction(leaveRequest,'calendar');
    // Remove the decisions shortcut from this view; retain the original node so
    // the existing home module does not recreate it. HR records are untouched.
    const decisions = $('r19MyDecisions'); hide(decisions); move(decisions,record.legacyServices);
    // Preserve any additional service except the explicitly removed shortcut.
    if (record.legacyServices) for (const button of [...record.legacyServices.children]) if (button.tagName === 'BUTTON' && button.id !== 'r19MyDecisions') { move(button,record.folds.requests.actions); styleAction(button,'request'); }
    for (const config of sections) move(record.folds[config.key].fold,record.grid);
    return record;
  }

  function buildSummary(portal) {
    const container = $('employeePortalKpis'); if (!container || !portal.contains(container)) return;
    if (!container.hasAttribute('data-r202-summary')) container.dataset.r202Summary = '';
    const original = [...container.children].filter(node => node.classList?.contains('employee-portal-kpi'));
    const annual = original.find(node => node.dataset.r202Kpi === 'annual' || node.querySelector('span')?.textContent.trim() === 'الإجازة السنوية المتبقية');
    const pending = original.find(node => node.dataset.r202Kpi === 'pending' || node.querySelector('span')?.textContent.trim() === 'طلبات قيد الإجراء');
    if (!annual || !pending) return; // Wait for the original renderer's live values.
    if (annual.dataset.r202Kpi !== 'annual') annual.dataset.r202Kpi = 'annual';
    if (pending.dataset.r202Kpi !== 'pending') pending.dataset.r202Kpi = 'pending';
    const annualValue = annual.querySelector('b'), pendingValue = pending.querySelector('b');
    if (annualValue && annualValue.id !== 'r202PortalAnnual') annualValue.id = 'r202PortalAnnual';
    if (pendingValue && pendingValue.id !== 'r202PortalPending') pendingValue.id = 'r202PortalPending';
    let entry = $('r203EntryKpi');
    if (!entry) {
      entry = document.createElement('button'); entry.type = 'button'; entry.id = 'r203EntryKpi'; entry.className = 'employee-portal-kpi r202-entry-button'; entry.dataset.r202Kpi = 'entry';
      entry.setAttribute('aria-haspopup','dialog');
      entry.innerHTML = '<span id="r203PortalEntryLabel"><span data-mosh-language-label="Clock-in"><span data-mosh-arabic-source>بصمة الدخول</span></span></span><bdi id="r203PortalEntry" dir="auto">—</bdi><small id="r203PortalEntryNote"><span data-mosh-language-label="Loading attendance…"><span data-mosh-arabic-source>جارٍ قراءة الحضور…</span></span></small>';
      entry.insertAdjacentHTML('beforeend',icon('details'));
      entry.addEventListener('click',openAttendanceDetails);
    }
    let duration = $('r202PresenceKpi');
    if (!duration) {
      duration = document.createElement('div'); duration.id = 'r202PresenceKpi'; duration.className = 'employee-portal-kpi'; duration.dataset.r202Kpi = 'presence';
      duration.innerHTML = '<span><span data-mosh-language-label="Time on Site"><span data-mosh-arabic-source>مدة وجودي في الشركة</span></span></span><bdi id="r20PortalDuration" dir="auto">—</bdi><small id="r202PortalDurationNote"><span data-mosh-language-label="Loading attendance…"><span data-mosh-arabic-source>جارٍ قراءة الحضور…</span></span></small>';
    }
    let open = pending.querySelector('#r202PendingRequestsOpen');
    if (!open) {
      open = document.createElement('button'); open.type = 'button'; open.id = 'r202PendingRequestsOpen'; open.className = 'r202-summary-link';
      window.MoshLanguage ? window.MoshLanguage.setText(open,'عرض الطلبات') : (open.textContent='عرض الطلبات'); open.setAttribute('aria-controls','r202PortalSection-requests');
      open.addEventListener('click',() => openSection('requests'));
      pending.appendChild(open);
    }
    const keep = [entry,duration,annual,pending];
    for (const child of [...container.children]) if (!keep.includes(child) && !child.contains(document.activeElement)) child.remove();
    for (let i=0;i<keep.length;i++) if (container.children[i] !== keep[i]) container.insertBefore(keep[i],container.children[i] || null);
  }
  const attendanceLabels = {
    present:['حاضر','Present'],
    left:['سجّل الخروج','Clocked Out'],
    waiting:['بانتظار بصمة الدخول','Awaiting Clock-in'],
    absent:['غائب','Absent'],
    leave:['إجازة معتمدة','Approved Leave'],
    unscheduled:['لا يوجد جدول دوام اليوم','No Work Schedule Today'],
    off:['يوم راحة','Day Off'],
    review:['الحضور بحاجة إلى مراجعة','Attendance Needs Review']
  };
  function renderMinutes(id, minutes) {
    const node = $(id);
    if (!Number.isInteger(minutes) || minutes < 0) { text(node,'—'); return; }
    const hours = Math.floor(minutes / 60), remainder = minutes % 60;
    const ar = [hours ? hours+' س' : '', remainder || !hours ? remainder+' د' : ''].filter(Boolean).join(' ');
    const en = [hours ? hours+' h' : '', remainder || !hours ? remainder+' min' : ''].filter(Boolean).join(' ');
    text(node,ar,en);
  }
  function currentPresence() {
    try { return window.MoshPresenceHeader20?.current?.() || presence; } catch (_) { return presence; }
  }
  function shiftWindow(attendance) {
    return attendance?.scheduledStart && attendance?.scheduledEnd
      ? attendance.scheduledStart+' – '+attendance.scheduledEnd
      : '';
  }
  function updateWorkScale(attendance) {
    const schedule = $('r202PortalSchedule'), progress = $('r202PortalWorkProgress');
    const hours = shiftWindow(attendance);
    if (schedule) schedule.hidden = !hours;
    text($('r202PortalScheduleWindow'),hours);
    renderMinutes('r202PortalScheduleLength',attendance?.scheduledMinutes);
    if (!progress) return;
    const scale = progress.parentElement;
    const minutes = attendance?.scheduledMinutes ?? (attendance && attendance.status !== 'off' ? 480 : null);
    const show = Number.isInteger(minutes) && minutes > 0;
    scale.hidden = !show;
    if (!show) return;
    if (progress.max !== minutes) {
      progress.max = minutes;
      const count = Math.ceil(minutes / 60);
      const ticks = Array.from({length:count},(_,index) => {
        const tick = document.createElement('span');
        tick.textContent = String(Math.round(Math.min((index+1)*60,minutes)/60*100)/100);
        return tick;
      });
      const labels = scale.querySelector('.r202-work-hours');
      labels.style.setProperty('--r202-ticks',String(count));
      labels.replaceChildren(...ticks);
    }
    progress.value = Math.min(minutes,attendance?.workedMinutes ?? 0);
  }
  function openAttendanceDetails() {
    const ui = window.MoshUI19;
    if (!ui || !window.MoshApi?.user?.id) return;
    const fields = [
      ['Date','تاريخ الدوام','Work Date'],
      ['Schedule','الدوام المقرر','Scheduled Shift'],
      ['In','بصمة الدخول','Clock-in'],
      ['Out','بصمة الخروج','Clock-out'],
      ['Delay','مدة التأخير','Late By'],
      ['Worked','عدد ساعات العمل','Hours Worked'],
      ['Status','حالة الحضور','Attendance Status']
    ];
    const body = fields.map(([key,label,english]) =>
      `<div><dt>${caption(label,english)}</dt><dd id="r202AttendanceDetail${key}" data-r202-attendance-detail="${key.toLowerCase()}">—</dd></div>`
    ).join('');
    const title = window.MoshLanguage?.uiCaption('تفاصيل بصمة الدوام','Attendance Punch Details') ?? 'تفاصيل بصمة الدوام';
    const dialog = ui.dialog('r202AttendanceDetails',title,`<dl class="r202-attendance-details">${body}</dl>`);
    dialog.dataset.attendanceOwner = identity();
    updatePresence();
  }
  function updateAttendanceDetails(result, attendance, status) {
    const dialog = $('r202AttendanceDetails');
    if (!dialog?.open) return;
    if (dialog.dataset.attendanceOwner !== identity()) {
      window.MoshUI19?.close(dialog.id,true);
      return;
    }
    const date = str(attendance?.inDate || result?.date);
    const dateLabel = date.replace(/^(\d{4})-(\d{2})-(\d{2})$/,'$3 / $2 / $1');
    text($('r202AttendanceDetailDate'),dateLabel || '—');
    text($('r202AttendanceDetailSchedule'),shiftWindow(attendance) || '—');
    text($('r202AttendanceDetailIn'),attendance?.inTime || '—');
    text($('r202AttendanceDetailOut'),attendance?.outTime || '—');
    renderMinutes('r202AttendanceDetailDelay',attendance?.delayMinutes);
    renderMinutes('r202AttendanceDetailWorked',attendance?.workedMinutes);
    text($('r202AttendanceDetailStatus'),...status);
  }
  function updatePresence(value) {
    presence = value || currentPresence();
    const currentUser = window.MoshApi?.user || {}, currentProfile = profile();
    const expected = str(currentUser.employeeId || currentUser.employee_id || currentProfile?.id);
    const result = presence && (!presence.userId || str(presence.userId) === str(currentUser.id)) && (!presence.employeeId || !expected || str(presence.employeeId) === expected) ? presence : null;
    text($('r203PortalEntryLabel'),result?.entryLabel || 'بصمة الدخول');
    text($('r203PortalEntry'),result?.entry || '—');
    text($('r203PortalEntryNote'),result?.firstAt && result?.state !== 'unconfirmed' ? 'وقت الدخول المسجّل' : result?.status || 'جارٍ قراءة الحضور…');
    text($('r20PortalDuration'),result?.duration || '—');
    text($('r202PortalDurationNote'),result?.status || 'جارٍ قراءة الحضور…');
    const attendance = result?.attendanceToday;
    const fieldProfile = Boolean(expected && currentProfile?.attendanceMode === 'field' && str(currentProfile.id) === expected);
    const fieldEligible = Boolean(currentUser.id) && (attendance?.fieldClockLocation ?? fieldProfile) === true;
    const clock = $('r202FieldClock');
    if (clock) clock.hidden = !fieldEligible;
    updateLiveLocation(fieldEligible,attendance,result);
    const attendanceStatus = attendance?.status === 'left' && !attendance.outTime ? 'review' : attendance?.status;
    const status = (result?.state !== 'unconfirmed' && attendanceLabels[attendanceStatus])
      || [result?.status || 'جارٍ قراءة الحضور…'];
    text($('r203PortalPunchInLabel'),result?.entryLabel || 'بصمة الدخول');
    text($('r202PortalPunchIn'),attendance ? attendance.inTime || '—' : result?.entry || '—');
    text($('r202PortalPunchOut'),attendance?.outTime || '—');
    const exitBadge = $('r202PortalExitBadge');
    if (exitBadge) exitBadge.hidden = !(attendance?.outTime && attendance.status === 'left');
    text($('r202PortalPresenceState'),...status);
    renderMinutes('r202PortalDelay',attendance?.delayMinutes);
    renderMinutes('r202PortalWorked',attendance?.workedMinutes);
    updateWorkScale(attendance);
    updateAttendanceDetails(result,attendance,status);
    for (const card of [$('r203EntryKpi'),$('r202PresenceKpi')]) if (card && card.dataset.presenceState !== (result?.state || 'loading')) card.dataset.presenceState = result?.state || 'loading';
    const part = records.get($('employeePortalApp'))?.folds.attendance;
    if (part) text(part.hint,...status);
  }
  function updateHints(record) {
    const p = profile(); let requests = [];
    try { requests = window.employeePortalMyRequests?.(p) || []; } catch (_) {}
    const annual=$('r202PortalAnnual')?.textContent || '—';
    text(record.folds.leave.hint,annual+' يوم سنوي متبقٍ',annual+' annual leave days remaining');
    const pending = requests.filter(request => request.status === 'pending').length;
    text(record.folds.requests.hint,requests.length ? (pending ? pending+' قيد الإجراء' : 'عرض الطلبات السابقة') : 'لا توجد طلبات حالياً',pending?pending+' pending':undefined);
  }
  function mount() {
    const portal = $('employeePortalApp'); if (!portal) return false;
    if (activeEditor(portal)) { updatePresence(); return false; }
    const record = ensureStructure(portal); if (!record) return false;
    buildSummary(portal); updateHints(record); updatePresence(); installShortcuts();
    if (mountedPortal !== portal) {
      observer?.disconnect(); mountedPortal = portal;
      observer = new MutationObserver(schedule);
      observer.observe(portal,{childList:true,subtree:true});
      portalLocationObserver.disconnect();
      portalLocationObserver.observe(portal,{attributes:true,attributeFilter:['class']});
    }
    return true;
  }
  function schedule() { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; mount(); }); }
  function openSection(key, options = {}) {
    mount(); const part = records.get($('employeePortalApp'))?.folds[key]; if (!part) return false;
    part.fold.open = true; stateFor(identity())[key] = true;
    if (options.focus !== false) { try { part.summary.focus({preventScroll:true}); } catch (_) { part.summary.focus(); } }
    if (options.scroll !== false) part.fold.scrollIntoView?.({behavior:'smooth',block:'nearest'});
    return true;
  }
  function installShortcuts() {
    const service = window.MoshRequestResults28B;
    if (service && typeof service.openMyRequests === 'function' && !service.openMyRequests.__r202Portal) {
      const original = service.openMyRequests;
      const wrapped = function () { const result = original.apply(this,arguments); openSection('requests'); return result; };
      wrapped.__r202Portal = true; service.openMyRequests = wrapped;
    }
  }
  if (typeof window.renderEmployeePortal === 'function') {
    const original = window.renderEmployeePortal;
    window.renderEmployeePortal = function () {
      if (activeEditor($('employeePortalApp'))) { deferredRender = {context:this,args:[...arguments]}; updatePresence(); return; }
      deferredRender = null;
      const focus = document.activeElement, restoreId = $('employeePortalApp')?.contains(focus) ? focus.id : '';
      const result = original.apply(this,arguments); mount();
      if (restoreId && !focus.isConnected && document.activeElement === document.body) { try { $(restoreId)?.focus({preventScroll:true}); } catch (_) {} }
      return result;
    };
    window.renderEmployeePortal.__r202Portal = true;
  }
  document.addEventListener('focusout',() => {
    if (!deferredRender) return;
    queueMicrotask(() => { if (!deferredRender || activeEditor($('employeePortalApp'))) return; const next = deferredRender; deferredRender = null; window.renderEmployeePortal.apply(next.context,next.args); });
  });
  document.addEventListener('mosh:r20-presence-updated',event => updatePresence(event.detail));
  ['mosh:ui-ready','mosh:refreshed','mosh:saved','mosh:r19-change','mosh:r19-hr-updated'].forEach(type => document.addEventListener(type,schedule));
  for (const event of ['mosh:session-expired','mosh:logout-complete']) {
    document.addEventListener(event,() => {
      window.MoshUI19?.close('r202AttendanceDetails',true);
      stopSharingLocation(null,false); liveEligible=false; liveNotice=null; liveAttendanceStatus=null; renderLiveLocation();
    });
  }
  window.addEventListener('pagehide',() => stopSharingLocation(null));
  window.addEventListener('mosh:r19-change',schedule);
  window.MoshEmployeePortal20 = {mount,refresh:mount,openSection,sections:sections.map(({key,title}) => ({key,title}))};
  mount();
})();
