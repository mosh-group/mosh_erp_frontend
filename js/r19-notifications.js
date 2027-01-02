/* MOSH R19 — server-backed notifications and task urgency. */
(function () {
  'use strict';
  if (window.MoshAlerts19) return;
  const P = window.MoshPreview19;
  if (!P) return;
  const $ = id => document.getElementById(id);
  const list = value => Array.isArray(value) ? value.filter(Boolean) : [];
  const str = value => String(value == null ? '' : value);
  const E = value => P.esc(value);
  const now = () => new Date().toISOString();
  const stateNow = () => { try { return typeof state === 'object' && state ? state : {}; } catch (_) { return {}; } };
  const user = () => P.user?.() || window.MoshApi?.user || null;
  const role = () => P.role?.() || 'employee';
  const owner = () => str(user()?.employeeId || user()?.id);
  const identity = () => str(user()?.id) + ':' + owner();
  const desktopBridge = window.MoshDesktopAlerts;
  let desktopAccount = null, endedDesktopUser = null;
  function desktopAccountId() {
    const account = user();
    return account && account !== endedDesktopUser && account.active !== false && !account.mustChange ? str(account.id) : '';
  }
  function syncDesktopAccount(accountId = desktopAccountId()) {
    if (!desktopBridge || desktopAccount === accountId) return;
    try { desktopBridge.setAccount(accountId); desktopAccount = accountId; } catch (_) {}
  }
  function useDesktopBridge() { return !!desktopBridge && !!desktopAccountId(); }
  const tasks = () => list(stateNow().salesTasks);
  const task = id => tasks().find(t => str(t.id) === str(id));
  const presentation = () => window.MoshTaskPresentation || window.MoshTaskUI || {};
  const taskTitle = t => presentation().title?.(t) || str(t?.title || 'مهمة بدون عنوان');
  const taskClient = t => presentation().client?.(t) || str(t?.customer || 'بدون عميل محدد');
  const icon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M9 21h6M12 1v1"/></svg>';
  const typeLabels = {operation:'طلبات العمل', task:'المهام', hr:'إشعار إداري', announcement:'تعميم', 'administrative-circular':'تعميم إداري', 'r24-alert':'تنبيه إداري', 'r24-admin-reply':'رد على تنبيه', 'r24-decision':'قرار إداري', 'r24-purchase-approval':'اعتماد مشتريات'};
  const deptMap = {'الإدارة':'admin','الموارد البشرية':'hr','المبيعات':'sales','التسويق':'marketing','النشر':'social','قسم النشر':'social','السوشال ميديا':'social','السوشل ميديا':'social','قسم السوشال ميديا':'social','التصميم':'design','التصوير':'photo','المونتاج':'editing','الترويج':'promotion','اللوجستيات':'logistics','المشتريات':'purchases','المحاسبة':'accounting','المستودعات':'warehouses','المستودعات العامة':'warehouses','MOSH MEDIA':'platform'};
  let lastIdentity = '', currentId = '', tab = 'unread', type = 'all', query = '', page = 1;
  let frame = 0, painting = false, scanning = false, acknowledging = false, dialogSignature = '';
  const soundInterval = 550, soundHistoryLimit = 1000;
  const pendingSounds = new Set();
  let audioContext = null, soundTimer = null, soundClaim = null, nextSoundAt = 0;
  let sounded = new Set();
  const desktopNotices = new Set();
  let deliveredDesktop = new Set(), desktopPermissionRequest = null;

  let inbox = {items:[], _version:0}, loadPending = null, lastLoaded = 0, loaded = false, loadError = '';
  let refreshWanted = true, inboxEpoch = 0;
  const popupHistory = new Map(), popupIds = new Set();
  let popupPending = false, popupSeen = new Set(), popupNode = null, popupTimer = null;
  const urgencyPending = new Set(), acknowledgementKeys = new Map();
  function boxFor(recipient) {
    if (str(recipient) !== owner()) return {items:[], read:{}, initialized:false};
    // The inbox is replaced as a unit. Index receipts once per server response.
    inbox.read ??= Object.fromEntries(inbox.items.filter(n => n.readAt).map(n => [n.id,n.readAt]));
    return {items:inbox.items, read:inbox.read, initialized:loaded};
  }
  function receiveInbox(response) {
    const who = identity(), epoch = inboxEpoch;
    const prior = new Set(inbox.items.map(n => n.id)), wasLoaded = loaded;
    const signature = items=>items.filter(n=>n.type==='operation').map(n=>[n.id,n.readAt]).join('|');
    const operationsChanged=signature(inbox.items)!==signature(response.items);
    inbox = {items:response.items, _version:Number(response._version)||0};
    if(operationsChanged)window.MoshOperationsShell?.changed();
    loaded = true; loadError = ''; lastLoaded = Date.now();
    const arriving = inbox.items.filter(n => n.id && !prior.has(n.id) && belongsToCurrent(n) && !isRead(n)
      && (n.type !== 'administrative-circular' || currentCircular(n)));
    // Some new assignments have a notice before they enter the active-task counts.
    if (wasLoaded) {
      const assigned = arriving.filter(n => n.type === 'task' && n.taskEvent === 'assignment' && n.taskId);
      if (assigned.length) window.MoshTaskInbox49?.requestRefresh?.(assigned.map(n => str(n.taskId)));
    }
    const incoming = arriving.map(n => ({
      id:'inbox:' + n.id, kind:n.taskEvent === 'deadline' ? 'deadline' : n.type === 'task' ? 'task' : 'notice',
      variant:n.taskEvent === 'assignment' ? 'assignment' : undefined,
      title:noticeTitle(n,'إشعار جديد',true), body:noticeBody(n,'',true), onClick:() => openIncoming(n.id),
    }));
    if (wasLoaded) notifyIncoming(incoming);
    else if (useDesktopBridge()) notifyIncoming(incoming.filter((entry, index) => !popupSeen.has(str(arriving[index].id))));
    else {
      const ids = arriving.filter(n => !popupSeen.has(str(n.id))).map(n => 'inbox:' + n.id);
      const filter = window.MoshPushNotifications?.filterUnpresented(ids);
      if (filter) void filter.then(unpresented => {
        if (identity() === who && epoch === inboxEpoch) queueSound(unpresented);
      }).catch(() => {});
      else queueSound(ids);
    }
    showCircular();
    popupPending = true;
    showPopups();
  }
  async function refresh(force = false) {
    if (!user() || user().mustChange || !window.MoshApi?.request) return false;
    syncOwner();
    if (loadPending) return loadPending;
    if (!force && !refreshWanted && Date.now() - lastLoaded < 15000) return true;
    refreshWanted = false;
    const who = identity(), epoch = inboxEpoch, startingInbox = inbox;
    const directWorkAtStart = MoshApi.directWorkEnabled;
    const promise = (async () => {
      try {
        const background = document.visibilityState === 'hidden';
        const response = await MoshApi.request('/r19/notifications' + (background ? '?background=1' : ''), {cache:'no-store'});
        if (identity() !== who || epoch !== inboxEpoch) return false;
        if (inbox !== startingInbox) {
          refreshWanted = true;
          return false;
        }
        if (!response || !Array.isArray(response.items)) throw new Error('رد الإشعارات غير مكتمل.');
        window.MoshWorkDelegations?.checkStamp(response.workDelegationStamp);
        // A setting saved while this poll was in flight has fresher data.
        if (MoshApi.directWorkEnabled === directWorkAtStart) MoshApi.setDirectWorkEnabled?.(response.directWorkEnabled);
        window.MoshDirectWorkReview?.setCount(response.directWorkReviewCount);
        receiveInbox(response);
        return true;
      } catch (error) {
        if (identity() === who && epoch === inboxEpoch) { loadError = str(error?.message || 'تعذر تحميل الإشعارات.'); lastLoaded = Date.now(); }
        return false;
      } finally {
        if (identity() === who && epoch === inboxEpoch) schedule();
      }
    })();
    loadPending = promise;
    try { return await promise; } finally { if (loadPending === promise) loadPending = null; }
  }
  function options() { return {sound:true,desktop:true,...P.get('alerts19.options.' + owner(), {})}; }
  function saveOptions(next) { P.set('alerts19.options.' + owner(), {...options(), ...next}); }
  function knownUsers() { return list(window.MoshApi?.auth?.users); }
  function recipientKey(value) {
    const key = str(value).trim();
    if (!key) return '';
    const u = knownUsers().find(x => str(x.id) === key);
    return str(u?.employeeId || u?.id || key);
  }
  function belongsToCurrent(n) {
    if (n?.type === 'sales-quotation-review' || n?.type === 'operation') return !!user() && list(n.recipientIds).includes(str(user().id));
    return !!user() && list(n.recipientIds).map(recipientKey).includes(owner());
  }
  // Presentation receipts are scoped to the account; they never acknowledge
  // notices or change the server inbox, business records or task state.
  function popupStorageKey() { return 'mosh-notification-popups-v1:' + encodeURIComponent(identity()); }
  function readPopupHistory() {
    try {
      const saved = JSON.parse(localStorage.getItem(popupStorageKey()) || '[]');
      return new Set(Array.isArray(saved) ? saved.filter(id => typeof id === 'string') : []);
    } catch (_) { return new Set(); }
  }
  function rememberPopups() {
    for (const id of popupIds) popupSeen.add(id);
    popupHistory.set(identity(),popupSeen);
    try { localStorage.setItem(popupStorageKey(),JSON.stringify([...popupSeen])); } catch (_) {}
  }
  const taskTitlePrefixes = ["مهمة جديدة:","تحديث مهمة:","مهمة مستعجلة:","مهمة بانتظار اعتمادك:","مطلوب تعديل:"];
  const taskBodyPhrases = new Set(["تم إسناد المهمة إليك.","تم تعديل تفاصيل المهمة المسندة إليك.","تم تحديد المهمة كمستعجلة","وصلتك مهمة مستعجلة","راجع ملاحظات المدير ثم أكد استلام دورة التعديل.","أعيدت المهمة للتعديل. راجع ملاحظات المدير قبل الاستلام.","أُرسلت المهمة للمراجعة. افتح تفاصيلها للاعتماد أو الإعادة للتعديل."]);
  const viewLabel = (source,translated) => window.MoshLanguage?.markup(source,translated) ?? E(source);
  const sourceLabel = value => value === 'متابعة وقت المهام' ? viewLabel(value,'Task time tracking')
    : Object.hasOwn(deptMap,str(value)) || str(value)==='تكنولوجيا المعلومات' ? viewLabel(str(value)) : E(value);
  const setLabel = (node,source,translated) => { if(window.MoshLanguage)window.MoshLanguage.setText(node,source,translated);else node.textContent=source; };
  const setLabelAttr = (node,name,source,translated) => { if(window.MoshLanguage)window.MoshLanguage.setAttribute(node,name,source,translated);else node.setAttribute(name,source); };
  const isDistribution = n => n?.type === 'task' && n.taskEvent === 'distribution';
  const isPendingPackage = n => n?.type === 'customer-package-distribution';
  const isPackageReduction = n => n?.type === 'customer-package-reduction';
  const isLongPrimary = n => n?.type === 'long-primary';
  const canOpenPackage = n => !!n?.sourceId && belongsToCurrent(n) && (
    (isPendingPackage(n) && window.MoshApi?.user?.customerPackagePermissions?.link === true && window.MoshCustomerPackages?.available?.())
    || (isPackageReduction(n) && window.MoshApi?.user?.customerPackagePermissions?.reviewReductions === true
      && typeof window.MoshCustomerPackages?.show === 'function')
  );
  const packageLabel = () => viewLabel('فتح الباقة ←','Open package →');
  const canOpenQuote = n => n?.type === 'sales-quotation-review' && !!n.sourceId && belongsToCurrent(n)
    && typeof window.MoshQuoteReview?.openNotice === 'function';
  const quoteLabel = () => viewLabel('فتح عرض السعر ←','Open quotation →');
  // Reading an alert does not complete the underlying assignment.
  function pendingAssignments() {
    if (!user() || identity() !== lastIdentity) return [];
    return inbox.items.filter(n => distributionApp(n) || (isPendingPackage(n) && canOpenPackage(n)));
  }
  function distributionApp(n) {
    if (!isDistribution(n) || !n.taskId || !n.source || !belongsToCurrent(n)) return '';
    const auth = window.MoshAuth37, app = auth?.departmentApp?.(n.source);
    return app && window.getProductiveConfig?.(app)?.department === n.source
      && ['view','list','details','assign'].every(action => auth.canModule(app,action,'work')) ? app : '';
  }
  const distributionLabel = () => viewLabel('فتح توزيع القسم ←','Open department assignments →');
  const assignmentHeadings = [
    ['مهمة معادة للمتابعة:', 'Task returned for follow-up:'],
    ['مطلوب الاعتماد النهائي والتسليم:', 'Final approval and delivery needed:'],
    ['تم تسليم العمل إليك:', 'Work delivered to you:'],
    ['مهمة بانتظار التوزيع:', 'Task awaiting assignment:'],
    ['مهمة بانتظار اعتماد النشر:', 'Task awaiting publishing approval:'],
    ['مهمة جديدة للتنفيذ:', 'New production task:'],
    ['مطلوب تعديل:', 'Revision requested:'],
    ['مهمة بانتظار مراجعة القسم:', 'Task awaiting department review:'],
    ['مطلوب إبداء رأيك:', 'Feedback requested:'],
    ['مهمة بانتظار التسليم النهائي:', 'Task awaiting final delivery:'],
    ['تم التسليم للتسويق:', 'Delivered to Marketing:'],
    ['تم النشر:', 'Published:'],
    ['إرجاع من النشر:', 'Returned by Publishing:'],
  ];
  const marketingAssignment = 'اختر موظفاً أو أكثر من قسم التسويق لاستلام المهمة.';
  const deliveredToMarketing = 'سلّمك مدير القسم المنفّذ العمل. يمكنك إرساله للنشر مباشرة أو طلب رأي مديرك.';
  const previousDeliveryHint = 'اعتمد مدير القسم المنفّذ العمل وسلّمه إليك. أكمل المهمة ثم أرسلها لمدير التسويق لاعتماد النشر.';
  const workDelivered = 'وصلك العمل من القسم المنفّذ. يمكنك متابعته أو طلب تعديل.';
  const previousReviewHints = new Set([
    'راجع العمل واعتمده أو اطلب تعديلاً من المنفّذ.',
    'راجع العمل وأرسله لمدير القسم المنفّذ للاعتماد النهائي أو اطلب تعديلاً من المنفّذ.',
    'راجع العمل ووافق عليه أو اطلب تعديلاً أو حوّله لقسم آخر.',
    'استلمت العمل بعد المراجعة. يمكنك متابعة المهمة أو طلب تعديل.',
  ]);
  const previousMarketingAssignments = new Set([
    'اختر موظفي السوشال ميديا لتوزيع المهمة عليهم.',
    'اختر موظفي الكي أكاونت من التسويق لتوزيع المهمة عليهم.',
  ]);
  const assignmentMessages = new Map([
    ['راجع سبب الإرجاع وأكمل المطلوب أو حوّل المهمة إلى القسم المناسب.', 'Check the reason for the return and update the task or send it to the right department.'],
    [workDelivered, 'Work delivered. Continue with the task or request changes.'],
    ['راجع ملاحظات التعديل ثم أعد تسليم العمل.', 'Check the requested changes and deliver the revised work.'],
    ['بعد التنفيذ سلّم العمل لموظف التسويق الذي طلبه أو اطلب رأي مدير قسمك.', 'Deliver the work to the Marketing requester or ask your manager for feedback.'],
    ['راجع ملاحظات التعديل ثم أعد إرسال العمل للمراجعة.', 'Check the requested changes and resubmit the work for review.'],
    ['تمت الموافقة على العمل. اعتمده وسلّمه إلى المرسل.', 'The reviewer approved the work. Give final approval and deliver it to the sender.'],
    ['اعتمد مدير القسم العمل وأعاده إليك للمتابعة.', 'The department manager approved the work and returned it for follow-up.'],
    ['عادت المهمة إليك. راجع آخر الملاحظات.', 'This task was sent back to you. Check the latest comments.'],
    [marketingAssignment, 'Choose one or more Marketing employees for this task.'],
    ['راجع المهمة واختر مسؤول النشر عند الاعتماد.', 'Review the task and choose a publisher when approving.'],
    ['اختر موظفاً من قسمك لتنفيذ طلب التسويق.', 'Assign the Marketing request to a member of your department.'],
    ['بعد التنفيذ أرسل العمل لموظف التسويق الذي طلبه أو لمدير قسمك للمراجعة.', 'When ready, send the work to the Marketing requester or your department manager for review.'],
    ['راجع ملاحظات التعديل في المهمة ثم أعد العمل للمراجعة.', 'Check the revision notes in the task and resubmit the work for review.'],
    ['راجع العمل وأرسله لموظف التسويق الذي طلبه أو أعده للمنفّذ للتعديل.', 'Review the work and send it to the Marketing requester or return it to the assignee for changes.'],
    ['وافق موظف التسويق على العمل. اعتمده وسلّمه للتسويق أو أعده للمنفّذ للتعديل.', 'The requester approved the work. Approve and deliver it to Marketing or return it to the assignee for changes.'],
    [deliveredToMarketing, 'The production manager delivered the work to you. Send it directly for publishing or ask your manager for feedback.'],
  ]);
  function noticeTitle(notice, fallback = '', plain = false) {
    const title = notice.taskEvent === 'assignment'
      ? str(notice.title).replace(/^مطلوب مراجعتك:/,'تم تسليم العمل إليك:').replace(/^مهمة بانتظار موافقتك:/,'تم التسليم للتسويق:')
      : str(notice.title);
    if (isLongPrimary(notice)) {
      const english = 'A primary task ran for over 8 hours straight';
      return plain ? window.MoshLanguage?.uiPlain(window.MoshLanguage.uiCaption(title,english)) ?? title : viewLabel(title,english);
    }
    if (notice.type === 'work-delegation-ending') {
      const dept = title.replace(/^اقترب انتهاء تفويض إدارة العمل في قسم /,'');
      const english = 'Work delegation ending soon · ' + (window.MoshLanguage?.translation(dept) || dept);
      return plain ? window.MoshLanguage?.uiPlain(window.MoshLanguage.uiCaption(title,english)) ?? title : viewLabel(title,english);
    }
    if (notice.type === 'key-account-client-approval') {
      const english = 'Tasks awaiting client approval';
      return plain ? window.MoshLanguage?.uiPlain(window.MoshLanguage.uiCaption(title, english)) ?? title : viewLabel(title, english);
    }
    if (notice.type === 'sales-quotation-review') {
      const {state, number} = notice.details || {};
      const action = {pending:'Quotation awaiting your approval', approved:'Quotation approved', returned:'Quotation returned for changes'}[state];
      const english = (action || 'Quotation') + (number ? ' · ' + number : '');
      return plain ? window.MoshLanguage?.uiPlain(window.MoshLanguage.uiCaption(title,english)) ?? title : viewLabel(title,english);
    }
    const [label, english] = isDistribution(notice) || notice.taskEvent === 'assignment'
      ? assignmentHeadings.find(([prefix]) => title.startsWith(prefix)) ?? []
      : isPendingPackage(notice) ? ['باقة بانتظار التوزيع:', 'Package awaiting assignment:']
      : isPackageReduction(notice) ? ['طلب تخفيض محتوى الباقة:', 'Package reduction request:']
      : notice.taskEvent === 'deadline' ? ['تذكير بموعد التسليم:', 'Task deadline reminder:'] : [];
    if (label && title.startsWith(label)) {
      const taskTitle = title.slice(label.length);
      return plain
        ? (window.MoshLanguage?.uiPlain(window.MoshLanguage.uiCaption(label,english)) ?? label) + taskTitle
        : viewLabel(label,english) + E(taskTitle);
    }
    const format = plain ? source => window.MoshLanguage?.english(source) ?? source : viewLabel;
    if (!title) return format(fallback);
    const prefix = notice.type === 'task' ? taskTitlePrefixes.find(value => title.startsWith(value)) : '';
    if (!prefix) return plain ? title : E(title);
    return format(prefix) + (plain ? title.slice(prefix.length) : E(title.slice(prefix.length)));
  }
  function noticeBody(notice, fallback = '', plain = false) {
    const message = str(notice.body);
    if (isLongPrimary(notice)) {
      const {employeeName, taskTitle, side, startAt} = notice.details ?? {};
      const start = new Date(startAt);
      if (employeeName && startAt != null && Number.isFinite(start.getTime())) {
        const date = new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Damascus',dateStyle:'medium',timeStyle:'short'}).format(start);
        const subject = (side ? 'side task' : 'task') + (taskTitle ? ' “' + taskTitle + '”' : '');
        const english = employeeName + '’s ' + subject + ' became the primary task on ' + date + '.';
        return plain ? window.MoshLanguage?.uiPlain(window.MoshLanguage.uiCaption(message,english)) ?? message : viewLabel(message,english);
      }
    }
    if (notice.type === 'work-delegation-ending') {
      const grant = window.MoshApi?.departmentManagerCoverage?.workDelegation?.departments?.find(row=>row.active?.id===notice.sourceId)?.active;
      if (grant) {
        const time = new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Damascus',timeStyle:'short'}).format(new Date(grant.endsAt));
        const english = 'Management will return from '+grant.delegateName+' to '+grant.managerName+' at '+time+'.';
        return plain ? window.MoshLanguage?.uiPlain(window.MoshLanguage.uiCaption(message,english)) ?? message : viewLabel(message,english);
      }
    }
    if (notice.taskEvent === 'assignment') {
      const published = message.match(/^مبلغ التمويل: (\d{1,12}(?:\.\d{1,2})? [A-Z]{3})\. أكّد الإنهاء لإغلاق المهمة\.$/);
      if (published) {
        const english = 'Amount spent: '+published[1]+'. Confirm completion to close the task.';
        return plain ? window.MoshLanguage?.uiPlain(window.MoshLanguage.uiCaption(message,english)) ?? message : viewLabel(message,english);
      }
      const prefix = 'سبب الإرجاع:';
      if (message.startsWith(prefix)) {
        const reason = message.slice(prefix.length);
        const english = 'Reason for return:';
        return plain ? (window.MoshLanguage?.uiPlain(window.MoshLanguage.uiCaption(prefix,english)) ?? prefix) + reason
          : viewLabel(prefix,english) + E(reason);
      }
      const action = previousMarketingAssignments.has(message) ? marketingAssignment
        : message === previousDeliveryHint ? deliveredToMarketing
        : previousReviewHints.has(message) ? workDelivered : message;
      const english = assignmentMessages.get(action);
      if (english) return plain ? window.MoshLanguage?.uiPlain(window.MoshLanguage.uiCaption(action, english)) ?? action : viewLabel(action, english);
    }
    if (notice.type === 'key-account-client-approval' || isPendingPackage(notice)) {
      const english = (isPendingPackage(notice) ? 'Tasks left to create: ' : 'Tasks awaiting client approval: ')
        + Number(notice.details?.pendingCount ?? 0);
      return plain ? window.MoshLanguage?.uiPlain(window.MoshLanguage.uiCaption(message, english)) ?? message : viewLabel(message, english);
    }
    if (isDistribution(notice) && notice.source && message) {
      const department = window.MoshLanguage?.translation?.(notice.source) || notice.source;
      const english = 'Department: ' + department + ' · Open assignments to choose an employee.';
      return plain ? window.MoshLanguage?.uiPlain(window.MoshLanguage.uiCaption(message,english)) ?? message : viewLabel(message,english);
    }
    if (notice.taskEvent === 'deadline' && notice.details?.dueDate) {
      const date = str(notice.details.dueDate);
      const source = 'موعد تسليم المهمة: '+date;
      const english = 'Task due date: '+date;
      return plain ? window.MoshLanguage?.uiPlain(window.MoshLanguage.uiCaption(source,english)) ?? source : viewLabel(source,english);
    }
    const format = plain ? source => window.MoshLanguage?.english(source) ?? source : viewLabel;
    if (!message) return format(fallback);
    if (notice.type === 'task' && taskBodyPhrases.has(message)) return format(message);
    return plain ? message : E(message);
  }
  function removePopup() {
    clearTimeout(popupTimer); popupTimer = null;
    popupIds.clear();
    if (popupNode) { try { popupNode.hidePopover?.(); } catch (_) {} popupNode.remove(); popupNode = null; }
  }
  function clearPopups() { removePopup(); popupPending = false; }
  function availablePopup(id) { return inbox.items.find(n => str(n.id) === id && belongsToCurrent(n) && !isRead(n)); }
  function activeModal() {
    const selector = window.CSS?.supports?.('selector(:modal)') ? 'dialog:modal' : 'dialog[open]';
    return document.activeElement?.closest?.(selector) || Array.from(document.querySelectorAll(selector)).pop();
  }
  function placePopup() {
    if (!popupNode) return;
    // A popover outside the active modal would be visible but inert.
    const host = activeModal() || document.body;
    if (popupNode.parentElement === host) return;
    host.appendChild(popupNode);
    try { popupNode.showPopover?.(); } catch (_) {}
  }
  function popupItem(n, grouped) {
    const info = noticeTaskInfo(n);
    const action = distributionApp(n) ? distributionLabel() : canOpenPackage(n) ? packageLabel()
      : canOpenQuote(n) ? quoteLabel()
      : grouped ? viewLabel('فتح ←','Open →') : viewLabel('عرض الإشعار ←','View notification ←');
    const customer = info?.customer ? '<bdi data-mosh-record>' + E(info.customer) + '</bdi>' : viewLabel('بدون عميل محدد','No client assigned');
    const number = info?.number ? ' · <bdi dir="ltr">' + E(info.number) + '</bdi>' : '';
    const meta = info ? '<div class="r19-popup-task-client">' + customer + number + '</div>' : '';
    const important = grouped && n.urgent ? '<span class="r19-popup-urgent">' + viewLabel('مهم','Important') + '</span>' : '';
    const source = isLongPrimary(n) ? sourceLabel(n.source) : E(n.source || typeLabels[n.type] || 'MOSH');
    const button = '<button type="button" class="r35-ui-navigation" data-r19-alert-open="' + E(n.id) + '">' + action + '</button>';
    return '<div class="r19-popup-item">' + meta + '<h3>' + important + noticeTitle(n,'إشعار جديد') + '</h3>' +
      '<p>' + noticeBody(n) + '</p><footer><small>' + source + '</small>' + button + '</footer></div>';
  }
  function makePopup() {
    const node = document.createElement('article');
    node.id = 'r19IncomingPopup'; node.dir = 'rtl';
    node.setAttribute('role','status'); node.setAttribute('aria-live','polite'); node.setAttribute('aria-atomic','true');
    if (node.showPopover) node.setAttribute('popover','manual');
    // Keep the list available while the employee is reading or choosing an action.
    let hovering = false, focused = false;
    const update = () => {
      if (popupNode !== node) return;
      if (hovering || focused) {
        clearTimeout(popupTimer); popupTimer = null; node.dataset.paused = 'true';
      } else if (node.dataset.paused) {
        delete node.dataset.paused;
        startPopupTimer();
      }
    };
    node.addEventListener('pointerenter',e => { if (e.pointerType === 'mouse') { hovering = true; update(); } });
    node.addEventListener('pointerleave',() => { hovering = false; update(); });
    node.addEventListener('focusin',() => { focused = true; update(); });
    node.addEventListener('focusout',e => { focused = node.contains(e.relatedTarget); update(); });
    // Touch scrolling doesn't activate mouse hover. Allow time to read after a swipe.
    node.addEventListener('scroll',() => {
      if (popupNode === node && !node.dataset.paused) startPopupTimer();
    },true);
    return node;
  }
  function startPopupTimer() {
    clearTimeout(popupTimer);
    const node = popupNode;
    if (node.dataset.paused) return;
    popupTimer = setTimeout(() => {
      if (popupNode === node) removePopup();
    },5000);
  }
  function showPopups() {
    if (lastIdentity !== identity()) { syncOwner(); return; }
    if (!user() || user().mustChange) return removePopup();
    if (!popupPending) return placePopup();
    if ($('r19Alerts')?.open || document.visibilityState === 'hidden' || document.documentElement.classList.contains('mosh-booting')) return;
    popupPending = false;
    // Claim the batch once per account, including receipts from other tabs.
    for (const saved of readPopupHistory()) popupSeen.add(saved);
    const ids = new Set(), recipient = owner(), read = boxFor(recipient).read;
    const notices = rows().filter(n => {
      const id = str(n.id);
      if (!id || ids.has(id) || n.type === 'administrative-circular'
          || (!popupIds.has(id) && popupSeen.has(id)) || isRead(n, recipient, read)) return false;
      ids.add(id);
      return true;
    });
    if (!ids.size) return removePopup();
    const added = notices.some(n => !popupIds.has(str(n.id)));
    if (!added && ids.size === popupIds.size) return placePopup();
    const node = popupNode || (popupNode = makePopup());
    const listTop = node.querySelector('.r19-popup-items')?.scrollTop || 0;
    const focused = document.activeElement;
    const focusId = focused?.closest?.('#r19IncomingPopup') === node ? focused.dataset.r19AlertOpen : null;
    popupIds.clear();
    for (const id of ids) popupIds.add(id);
    const grouped = ids.size > 1;
    const heading = grouped ? viewLabel('إشعارات جديدة','New notifications') + ' <bdi class="r19-popup-count">' + ids.size + '</bdi>'
      : viewLabel('إشعار جديد','New Notification');
    const all = grouped ? '<button type="button" class="r35-ui-navigation r19-popup-all" data-r19-alert-action="all">' +
      viewLabel('عرض كل الإشعارات','View all notifications') + '</button>' : '';
    node.className = 'r19-incoming-popup' + (grouped ? ' is-batch' : notices[0].type === 'task' ? ' is-task' : '')
      + (notices.some(n => n.urgent) ? ' is-urgent' : '');
    node.dataset.noticeId = str(notices[0].id);
    node.innerHTML = '<div class="r19-popup-heading"><span class="r19-popup-icon">' + icon + '</span>' + heading +
      '<button type="button" class="r19-popup-close" aria-label="إخفاء التنبيه" title="إخفاء التنبيه" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;إخفاء التنبيه&quot;,&quot;Dismiss Alert&quot;],&quot;title&quot;:[&quot;إخفاء التنبيه&quot;,&quot;Dismiss Alert&quot;]}"><span aria-hidden="true">×</span><span class="r19-popup-sr">' +
      viewLabel('إخفاء التنبيه','Dismiss Alert') + '</span></button></div>' +
      '<div class="r19-popup-items">' + notices.map(n => popupItem(n,grouped)).join('') + '</div>' + all +
      '<span class="r19-popup-progress" aria-hidden="true"></span>';
    node.querySelector('.r19-popup-close').addEventListener('click',event => {
      event.preventDefault(); event.stopPropagation();
      if (popupNode === node) removePopup();
    });
    placePopup();
    if (added) rememberPopups();
    if (listTop) node.querySelector('.r19-popup-items').scrollTop = listTop;
    if (focusId) Array.from(node.querySelectorAll('[data-r19-alert-open]')).find(b => b.dataset.r19AlertOpen === focusId)?.focus();
    if (added) startPopupTimer();
  }

  const circularViewer = 'r19AdministrativeCircular';
  const circularComposer = 'r19CircularComposer';
  const presentedCirculars = new Set();

  function dismissedCirculars() {
    try {
      const saved = JSON.parse(window.sessionStorage?.getItem(circularStorageKey()) || '[]');
      return Array.isArray(saved) ? saved.filter(id => typeof id === 'string') : [];
    } catch (_) { return []; }
  }

  function circularStorageKey() {
    return 'mosh-dismissed-circulars:' + encodeURIComponent(identity());
  }

  function dismissCircular(id) {
    try {
      const saved = new Set(dismissedCirculars());
      saved.add(id);
      window.sessionStorage?.setItem(circularStorageKey(), JSON.stringify([...saved]));
    } catch (_) { /* The in-memory set keeps this tab quiet until the next reload. */ }
  }

  function canPublishCirculars() {
    return !!user() && !user().mustChange && !!window.MoshAuth37?.can('publishAdministrativeCirculars');
  }

  function mountCircularButton() {
    const old = $('r19CircularNavigation');
    if (!canPublishCirculars()) { old?.remove(); return; }
    const nav = $('c09Nav');
    if (old || !nav) return;
    const button = document.createElement('button');
    button.id = 'r19CircularNavigation';
    button.type = 'button';
    button.className = 'btn r35-ui-navigation';
    const label = 'تعميم إداري';
    setLabelAttr(button, 'aria-label', label);
    setLabelAttr(button, 'title', label);
    button.innerHTML = '<span class="nav-icon"><svg viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round" stroke="currentColor" stroke-width="1.8" fill="none" aria-hidden="true"><path d="M5 2.5h9l5 5v14H5zM14 2.5v5h5M9 12h6M9 16h5"/></svg></span>' +
      '<span class="nav-label">' + viewLabel(label) + '</span>';
    button.onclick = openCircularComposer;
    nav.append(button);
  }

  function noticeRequestId() {
    return globalThis.crypto?.randomUUID?.() || r24Key();
  }

  function openCircularComposer() {
    if (!canPublishCirculars() || $(circularComposer)?.open) return;
    const who = identity(), epoch = inboxEpoch;
    const dialog = P.dialog(circularComposer, 'تعميم إداري',
      '<form class="r19-circular-form">' +
      '<div class="r19-circular-fields">' +
      '<p class="r19-circular-note"><span data-mosh-language-label="The decision is visible to all employees and department heads."><span data-mosh-arabic-source>يظهر القرار لكل الموظفين ورؤساء الأقسام.</span></span></p>' +
      '<div class="r19-circular-field"><label for="r19CircularTitle"><span data-mosh-language-label="Decision Title"><span data-mosh-arabic-source>عنوان القرار</span></span></label>' +
      '<input id="r19CircularTitle" name="title" type="text" dir="auto" required maxlength="250"></div>' +
      '<div class="r19-circular-field"><label for="r19CircularMessage"><span data-mosh-language-label="Decision Text"><span data-mosh-arabic-source>نص القرار</span></span></label>' +
      '<textarea id="r19CircularMessage" name="message" dir="auto" rows="4" required maxlength="10000"></textarea></div>' +
      '<div class="r19-circular-options">' +
      '<div class="r19-circular-field"><label for="r19CircularDays"><span data-mosh-language-label="Visible for Days"><span data-mosh-arabic-source>مدة الظهور بالأيام</span></span></label>' +
      '<input id="r19CircularDays" name="days" type="number" inputmode="numeric" min="1" max="3650" step="1" value="1" required></div>' +
      '<div class="r19-circular-field"><label for="r19CircularSeconds"><span data-mosh-language-label="Display Duration in Seconds"><span data-mosh-arabic-source>عدد ثواني الظهور</span></span></label>' +
      '<input id="r19CircularSeconds" name="displaySeconds" type="number" inputmode="numeric" min="1" max="86400" step="1" placeholder="حتى الإغلاق" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;حتى الإغلاق&quot;,&quot;Until Closed&quot;]}"></div>' +
      '<label class="r19-circular-check"><input name="repeatOnRefresh" type="checkbox"> <span data-mosh-language-label="Show after Each Page Refresh"><span data-mosh-arabic-source>ظهور عند كل تحديث للصفحة</span></span></label>' +
      '</div>' +
      '</div><footer class="r19-circular-footer"><p class="r19-circular-error" role="alert" hidden></p>' +
      '<div class="r19-circular-actions"><button class="primary" type="submit"><span data-mosh-language-label="Publish Circular"><span data-mosh-arabic-source>نشر التعميم</span></span></button>' +
      '<button type="button" data-r19-close="' + circularComposer + '"><span data-mosh-language-label="Cancel"><span data-mosh-arabic-source>إلغاء</span></span></button></div></footer></form>',
      {dirty:true});
    const form = dialog.querySelector('form');
    const submit = form.querySelector('button[type="submit"]');
    const error = form.querySelector('[role="alert"]');
    form.elements.title.focus({preventScroll:true});
    let pending = null;
    const current = () => identity() === who && inboxEpoch === epoch && dialog.open;
    form.onsubmit = async event => {
      event.preventDefault();
      if (!current() || !canPublishCirculars() || submit.disabled || !form.reportValidity()) return;
      const payload = {
        title: form.elements.title.value.trim(),
        message: form.elements.message.value.trim(),
        days: Number(form.elements.days.value),
        displaySeconds: form.elements.displaySeconds.valueAsNumber || null,
        repeatOnRefresh: form.elements.repeatOnRefresh.checked,
      };
      if (!payload.title || !payload.message) {
        window.MoshLanguage ? window.MoshLanguage.setText(error,'اكتب عنوان القرار ونصه.') : (error.textContent='اكتب عنوان القرار ونصه.');
        error.hidden = false;
        return;
      }
      const signature = JSON.stringify(payload);
      if (pending && pending.signature !== signature) {
        window.MoshLanguage ? window.MoshLanguage.setText(error,'أعد المحاولة بنفس النص والمدة للتحقق من النشر السابق.') : (error.textContent='أعد المحاولة بنفس النص والمدة للتحقق من النشر السابق.');
        error.hidden = false;
        return;
      }
      pending ??= {signature, requestId:noticeRequestId()};
      error.hidden = true;
      submit.disabled = true;
      dialog.setAttribute('aria-busy', 'true');
      try {
        await MoshApi.request('/r19/administrative-circulars', {
          method:'POST', body:{...payload, requestId:pending.requestId},
        });
        if (!current()) return;
        P.close(circularComposer, true);
        P.toast('تم نشر التعميم الإداري.');
        refreshWanted = true;
        schedule();
      } catch (failure) {
        if (!current()) return;
        if (failure.status && failure.status < 500 && ![408,429].includes(failure.status)) pending = null;
        (window.MoshLanguage?window.MoshLanguage.writeUiText(error,((failure.message)||(window.MoshLanguage.uiCaption('تعذر نشر التعميم. أعد المحاولة.',"Could not publish the announcement. Try again."))),"textContent"):(error.textContent = failure.message || 'تعذر نشر التعميم. أعد المحاولة.'));
        error.hidden = false;
      } finally {
        submit.disabled = false;
        dialog.removeAttribute('aria-busy');
      }
    };
  }

  function currentCircular(notice) {
    const serverTime = window.MoshApi?.serverNow?.() ?? Date.now();
    return notice.type === 'administrative-circular' && Date.parse(notice.expiresAt) > serverTime &&
      (notice.repeatOnRefresh === true || !isRead(notice));
  }

  function showCircular() {
    const open = $(circularViewer);
    const pending = rows().filter(currentCircular);
    if (open?.open) {
      const notice = pending.find(row => row.id === open.dataset.noticeId);
      if (!notice || (open.dataset.confirmed === 'false' && isRead(notice))) P.close(circularViewer, true);
      return;
    }
    if (!user() || user().mustChange || document.visibilityState === 'hidden' ||
        document.documentElement.classList.contains('mosh-booting')) return;
    const notice = pending.filter(row => !presentedCirculars.has(row.id)).at(-1);
    if (!notice || document.querySelector('dialog[open],.modal.show')) return;
    presentedCirculars.add(notice.id);
    const who = identity(), epoch = inboxEpoch, confirmed = isRead(notice);
    const receipt = confirmed
      ? '<p class="r19-circular-note"><span data-mosh-language-label="Acknowledgment confirmed"><span data-mosh-arabic-source>تم تأكيد الاطلاع</span></span></p>'
      : '<label class="r19-circular-check"><input name="read" type="checkbox"> <span data-mosh-language-label="I read the announcement"><span data-mosh-arabic-source>اطلعت على التعميم</span></span></label>';
    const confirmButton = confirmed ? '' : '<button type="submit" class="primary" disabled><span data-mosh-language-label="Confirm Acknowledgment"><span data-mosh-arabic-source>تأكيد الاطلاع</span></span></button>';
    const dialog = P.dialog(circularViewer, 'تعميم إداري',
      '<form class="r19-circular-form"><article class="r19-circular-fields">' +
      '<h3 dir="auto">' + E(notice.title) + '</h3>' +
      '<p class="r19-circular-meta">' + E(notice.source) + ' · حتى ' + E(formatDate(notice.expiresAt)) + '</p>' +
      '<p class="r19-circular-message" dir="auto">' + E(notice.body) + '</p>' +
      '</article><footer class="r19-circular-footer">' + receipt +
      '<p class="r19-circular-error" role="alert" hidden></p>' +
      '<div class="r19-circular-actions">' + confirmButton +
      '<button type="button" data-r19-close="' + circularViewer + '">' + (confirmed ? 'إغلاق' : 'لاحقاً') + '</button></div></footer></form>');
    dialog.dataset.noticeId = notice.id;
    dialog.dataset.confirmed = String(confirmed);
    const seconds = notice.displaySeconds;
    const timer = Number.isInteger(seconds) && seconds > 0 && seconds <= 86400 ? setTimeout(() => {
      if (identity() === who && inboxEpoch === epoch && dialog.open && dialog.dataset.noticeId === notice.id) P.close(circularViewer);
    }, seconds * 1000) : null;
    dialog.addEventListener('close', () => {
      clearTimeout(timer);
      if (!notice.repeatOnRefresh && identity() === who && inboxEpoch === epoch &&
          rows().some(row => row.id === notice.id && currentCircular(row))) dismissCircular(notice.id);
    }, {once:true});
    if (confirmed) return;
    const form = dialog.querySelector('form');
    const checked = form.elements.read;
    const confirm = form.querySelector('button[type="submit"]');
    checked.onchange = () => { confirm.disabled = !checked.checked; };
    form.onsubmit = async event => {
      event.preventDefault();
      if (!checked.checked || confirm.disabled || identity() !== who || epoch !== inboxEpoch) return;
      confirm.disabled = true;
      checked.disabled = true;
      dialog.setAttribute('aria-busy', 'true');
      const saved = await acknowledge(notice.id);
      dialog.removeAttribute('aria-busy');
      if (!dialog.open || identity() !== who || epoch !== inboxEpoch) return;
      if (saved) { P.close(circularViewer, true); return; }
      const error = form.querySelector('[role="alert"]');
      window.MoshLanguage ? window.MoshLanguage.setText(error,'تعذر تسجيل الاطلاع. أعد المحاولة.') : (error.textContent='تعذر تسجيل الاطلاع. أعد المحاولة.');
      error.hidden = false;
      checked.disabled = false;
      confirm.disabled = !checked.checked;
    };
  }

  function repeatCircularsAfterRefresh() {
    syncOwner();
    const open = $(circularViewer);
    for (const notice of inbox.items) {
      if (notice.repeatOnRefresh === true && (!open?.open || open.dataset.noticeId !== notice.id)) presentedCirculars.delete(notice.id);
    }
    schedule();
  }

  function clearCirculars() {
    presentedCirculars.clear();
    for (const id of [circularViewer,circularComposer]) {
      if ($(id)?.open) P.close(id, true);
    }
  }

  function formatDate(value) {
    const d = new Date(value);
    if (!Number.isFinite(d.getTime())) return '';
    try { return new Intl.DateTimeFormat(window.MoshLanguage?.locale('ar-SY')??'ar-SY', {dateStyle:'medium', timeStyle:'short', timeZone:'Asia/Damascus'}).format(d); }
    catch (_) { return d.toLocaleString(window.MoshLanguage?.locale('ar')??'ar'); }
  }
  function sourceAnnouncement(n) {
    if (n.type === 'sales-quotation-review') return null;
    return n.sourceId ? list(stateNow().hrAnnouncements).find(x => str(x.id) === str(n.sourceId)) : null;
  }
  function hasSourceReceipt(n) {
    const a = sourceAnnouncement(n), key = owner();
    return !!a && (list(a.readBy).map(String).includes(key) || !!a.readAtBy?.[key]);
  }
  function isRead(n, recipient = owner(), read = boxFor(recipient).read) {
    if (!n || !recipient) return false;
    return !!read[n.id] || recipient === owner() && hasSourceReceipt(n);
  }
  function rows() {
    if (!user()) return [];
    return boxFor(owner()).items.filter(belongsToCurrent).sort((a,b) =>
      (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0) || str(b.id).localeCompare(str(a.id)));
  }
  function unread() { return rows().filter(n => !isRead(n)).length; }

  const soundReceiptKey = who => 'mosh-notification-sounds-v1:' + encodeURIComponent(who);
  const desktopReceiptKey = who => 'mosh-desktop-notifications-v1:' + encodeURIComponent(who);
  const deliveryLockKey = who => 'mosh-notification-delivery:' + encodeURIComponent(who);
  function readDeliveryHistory(key) {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(saved) ? saved.filter(id => typeof id === 'string').slice(-soundHistoryLimit) : [];
    } catch (_) { return []; }
  }
  function storeDeliveryHistory(key, ids) {
    try { localStorage.setItem(key, JSON.stringify([...ids])); } catch (_) {}
  }
  function stillPending(id) {
    if (!id.startsWith('inbox:')) return true;
    const notice = availablePopup(id.slice('inbox:'.length));
    return !!notice && (notice.type !== 'administrative-circular' || currentCircular(notice));
  }
  function cancelPendingSound() {
    pendingSounds.clear();
    clearTimeout(soundTimer); soundTimer = null; soundClaim = null;
  }
  function soundEnabled() { return !!user() && !user().mustChange && options().sound; }
  function queueSound(ids) {
    if (!ids.length || !soundEnabled()) return false;
    syncOwner();
    for (const id of ids) if (id && !sounded.has(id)) pendingSounds.add(id);
    flushSound();
    return true;
  }
  function canPlaySound() {
    return soundEnabled() && audioContext?.state === 'running'
      && !document.documentElement.classList.contains('mosh-booting');
  }
  function flushSound() {
    if (lastIdentity !== identity()) { syncOwner(); return; }
    if (!pendingSounds.size || soundTimer !== null || soundClaim || !canPlaySound()) return;
    const delay = nextSoundAt - Date.now();
    if (delay > 0) {
      soundTimer = setTimeout(() => { soundTimer = null; flushSound(); }, delay);
      return;
    }
    const who = identity(), epoch = inboxEpoch, claim = {};
    const storageKey = soundReceiptKey(who);
    soundClaim = claim;
    const play = () => {
      if (soundClaim !== claim || identity() !== who || inboxEpoch !== epoch || !canPlaySound()) return;
      sounded = new Set([...sounded, ...readDeliveryHistory(storageKey)].slice(-soundHistoryLimit));
      const native = new Set([...deliveredDesktop, ...readDeliveryHistory(desktopReceiptKey(who))]);
      const ids = [...pendingSounds].filter(id => !sounded.has(id) && !native.has(id) && stillPending(id));
      pendingSounds.clear();
      if (!ids.length || !playChime()) return;
      nextSoundAt = Date.now() + soundInterval;
      sounded = new Set([...sounded, ...ids].slice(-soundHistoryLimit));
      storeDeliveryHistory(storageKey, sounded);
    };
    const release = () => {
      if (soundClaim !== claim) return;
      soundClaim = null;
      flushSound();
    };
    const locks = window.navigator?.locks;
    if (locks?.request) {
      void locks.request(deliveryLockKey(who), play).catch(play).finally(release);
    } else {
      try { play(); } finally { release(); }
    }
  }
  // Keep the batch pending until an actual browser activation unlocks audio.
  function unlockAudio(event) {
    if (!event.isTrusted || event.repeat || !options().sound) return;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      if (!audioContext || audioContext.state === 'closed') {
        audioContext = new Audio();
        audioContext.addEventListener?.('statechange', flushSound);
      }
      if (audioContext.state === 'running') flushSound();
      else void Promise.resolve(audioContext.resume()).then(flushSound).catch(() => {});
    } catch (_) {}
  }
  function playChime() {
    try {
      const start = audioContext.currentTime;
      [660,880].forEach((frequency, i) => {
        const oscillator = audioContext.createOscillator(), gain = audioContext.createGain(), at = start + i * .13;
        oscillator.type = 'sine'; oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0,at); gain.gain.linearRampToValueAtTime(.09,at+.025);
        gain.gain.exponentialRampToValueAtTime(.001,at+.28);
        oscillator.connect(gain); gain.connect(audioContext.destination);
        oscillator.start(at); oscillator.stop(at+.30);
      });
      return true;
    } catch (_) { return false; }
  }
  function desktopEnabled() {
    if (desktopBridge) return useDesktopBridge();
    return !!user() && !user().mustChange && options().desktop && window.isSecureContext !== false
      && window.Notification?.permission === 'granted';
  }
  function clearDesktopNotices() {
    for (const item of desktopNotices) {
      try { item.close(); } catch (_) {}
    }
    desktopNotices.clear();
  }
  function desktopPopup({id,title,body,onClick,silent}, who, epoch, alreadySounded) {
    try {
      const popup = new window.Notification('MOSH · ' + title, {
        body, tag:'mosh-' + encodeURIComponent(who) + '-' + id, requireInteraction:true,
        dir:document.documentElement.lang === 'en' ? 'ltr' : 'rtl', silent:silent === true || !options().sound || alreadySounded,
      });
      desktopNotices.add(popup);
      popup.onclose = () => desktopNotices.delete(popup);
      popup.onclick = () => {
        if (!desktopNotices.delete(popup)) return;
        popup.close();
        if (identity() !== who || inboxEpoch !== epoch) return;
        window.focus(); onClick?.();
      };
      return true;
    } catch (_) { return false; }
  }
  function showTaskInActivePage(entry) {
    return (entry.kind === 'task' || entry.kind === 'deadline')
      && document.visibilityState === 'visible' && document.hasFocus();
  }
  function queueFallbackSound(entries) {
    const ids = entries.filter(entry => entry.silent !== true).map(entry => entry.id);
    if (ids.length) queueSound(ids);
  }
  function notifyIncoming(entries) {
    if (!entries.length || !user() || user().mustChange) return;
    if (desktopBridge && !useDesktopBridge()) return;
    syncOwner();
    if (!desktopEnabled()) { queueFallbackSound(entries); return; }
    const who = identity(), epoch = inboxEpoch, key = desktopReceiptKey(who);
    const deliver = async () => {
      if (identity() !== who || inboxEpoch !== epoch) return;
      const pending = entries.filter(entry => entry.id && stillPending(entry.id));
      if (!desktopEnabled()) { queueFallbackSound(pending); return; }
      deliveredDesktop = new Set([...deliveredDesktop, ...readDeliveryHistory(key)].slice(-soundHistoryLimit));
      const pastSound = new Set([...sounded, ...readDeliveryHistory(soundReceiptKey(who))]);
      const fallback = [];
      let delivered = false;
      for (const entry of pending) {
        if (deliveredDesktop.has(entry.id)) continue;
        const alreadySounded = pastSound.has(entry.id);
        if (desktopBridge) {
          if (sendToDesktopBridge(entry, who, epoch, alreadySounded)) { deliveredDesktop.add(entry.id); delivered = true; }
          else fallback.push(entry);
          continue;
        }
        if (showTaskInActivePage(entry)) {
          fallback.push(entry);
          continue;
        }
        const viaWorker = window.MoshPushNotifications?.showLocal({...entry, silent:entry.silent === true || !options().sound || alreadySounded});
        const shown = viaWorker ? await viaWorker : false;
        if (identity() !== who || inboxEpoch !== epoch) return;
        if (shown || desktopEnabled() && stillPending(entry.id) && !showTaskInActivePage(entry)
          && desktopPopup(entry, who, epoch, alreadySounded)) {
          deliveredDesktop.add(entry.id); delivered = true;
        } else fallback.push(entry);
      }
      if (delivered) {
        deliveredDesktop = new Set([...deliveredDesktop].slice(-soundHistoryLimit));
        storeDeliveryHistory(key, deliveredDesktop);
      }
      queueFallbackSound(fallback);
    };
    const locks = window.navigator?.locks;
    if (locks?.request) void locks.request(deliveryLockKey(who), deliver).catch(deliver);
    else void deliver();
  }
  function sendToDesktopBridge(entry, who, epoch, alreadySounded) {
    const accountId = desktopAccountId();
    if (!accountId || accountId !== desktopAccount) return false;
    let {id,kind,variant} = entry;
    kind ??= id.startsWith('communication:chat:') ? 'chat' : id.startsWith('communication:mail:') ? 'mail' : kind;
    // Older Desktop versions accept the IPC message but discard unknown prayer variants.
    if (kind === 'prayer' && !desktopBridge.supportsPrayerLeads && typeof variant === 'string' && variant.includes(':before-')) {
      const ending = {'asr:before-5':'dhuhr:ending', 'maghrib:before-5':'asr:ending', 'isha:before-5':'maghrib:ending'}[variant];
      if (ending) variant = ending;
      else {
        if (window.Notification?.permission === 'granted' &&
            desktopPopup({...entry,onClick:() => openDesktopAlert(entry)}, who, epoch, alreadySounded)) return true;
        kind = 'notice';
        variant = undefined;
      }
    }
    try {
      return desktopBridge.show({id,kind,...(variant ? {variant} : {}),
        language:document.documentElement.lang === 'en' ? 'en' : 'ar', accountId, sound:entry.silent !== true && !!options().sound}) === true;
    } catch (_) { return false; }
  }
  function notifyLocalReminder(id, message, english, variant, {silent = false} = {}) {
    if (!user() || user().mustChange) return false;
    if (desktopBridge && !useDesktopBridge()) return false;
    const visible = document.visibilityState !== 'hidden';
    if (!visible && !desktopEnabled() && (audioContext?.state !== 'running' || !options().sound)) return false;
    if (visible) P.toast(message,english);
    notifyIncoming([{id:'prayer:' + id, kind:'prayer', variant, silent, title:document.documentElement.lang === 'en' ? english : message, body:''}]);
    return true;
  }
  async function enableDesktop() {
    if (desktopBridge) return false;
    if (!user() || user().mustChange || desktopPermissionRequest) return false;
    if (window.isSecureContext === false) { P.toast('لتفعيل إشعارات سطح المكتب افتح MOSH عبر HTTPS.','Open MOSH over HTTPS to enable desktop notifications.'); return false; }
    if (!window.Notification) { P.toast('إشعارات سطح المكتب غير مدعومة في هذا المتصفح.'); return false; }
    if (desktopEnabled()) {
      const who = identity(), epoch = inboxEpoch;
      const push = window.MoshPushNotifications;
      if (push?.status().active && !await push.revoke()) return false;
      if (who !== identity() || epoch !== inboxEpoch) return false;
      saveOptions({desktop:false}); clearDesktopNotices(); renderDialog(true); return true;
    }
    if (window.Notification.permission === 'denied') { P.toast('المتصفح حظر الإشعارات. يمكنك السماح بها من إعدادات هذا الملف أو الموقع.'); return false; }
    syncOwner();
    const who = identity(), epoch = inboxEpoch, request = {};
    desktopPermissionRequest = request;
    try {
      const permission = window.Notification.permission === 'granted' ? 'granted' : await window.Notification.requestPermission();
      if (identity() !== who || inboxEpoch !== epoch) return false;
      if (permission !== 'granted') { P.toast('بقيت الإشعارات داخل MOSH مفعّلة.'); return false; }
      saveOptions({desktop:true}); P.toast('تم تفعيل إشعارات سطح المكتب لهذا الحساب.'); mount(); return true;
    } catch (_) {
      if (identity() === who && inboxEpoch === epoch) P.toast('المتصفح لا يسمح بإشعارات سطح المكتب من هذا الموقع.');
      return false;
    } finally {
      if (desktopPermissionRequest === request) desktopPermissionRequest = null;
    }
  }

  // A workflow event asks for a server refresh; clients cannot create notices
  // or deliver invented messages to another account.
  function push() { refreshWanted = true; return refresh(true); }
  function taskMine(t) {
    if (t?.pendingManagerDistribution) return false;
    if (window.MoshSocialSubtask?.marketingAssignment?.(t)) return true;
    const keys = [str(user()?.id),str(user()?.employeeId)].filter(Boolean);
    return !!t && [t.assigneeId,t.assignedToId,t.assigneeUserId,t.employeeId].some(value => value != null && keys.includes(str(value)));
  }
  function canViewTask(t) {
    const u = user();
    if (!u || u.active === false || !t || t.deletedAt) return false;
    if (window.MoshSocialSubtask?.marketingAssignment?.(t)) return true;
    const app = deptMap[t.sharedDepartment || t.department] || '';
    const auth = window.MoshAuth37;
    if (app && auth?.canModule && (!auth.canModule(app,'view','work') || !auth.canModule(app,'details','work'))) return false;
    if (role() === 'admin') return true;
    const scoped = window.MoshApi?.user?.workPermissions?.[app];
    if (scoped?.assign === true) return true;
    if (scoped?.assign === false || role() === 'employee') return taskMine(t);
    const department = str(u.department);
    return taskMine(t) || !!department && [str(t.department),str(t.sharedDepartment)].includes(department);
  }
  function scan() { if (!scanning && user() && (document.visibilityState !== 'hidden' || desktopEnabled())) void refresh(); }

  function syncOwner() {
    syncDesktopAccount();
    if (lastIdentity === identity()) return;
    clearPopups(); clearCirculars(); inboxEpoch++; lastIdentity = identity();
    setStripExpanded(false);
    acknowledging = false;
    cancelPendingSound(); sounded.clear(); nextSoundAt = 0;
    clearDesktopNotices(); deliveredDesktop.clear(); desktopPermissionRequest = null;
    if (user()) for (const id of dismissedCirculars()) presentedCirculars.add(id);
    popupSeen = popupHistory.get(lastIdentity) || readPopupHistory(); popupHistory.set(lastIdentity,popupSeen);
    inbox = {items:[],_version:0}; loaded = false; lastLoaded = 0; loadError = ''; loadPending = null; refreshWanted = true; acknowledgementKeys.clear(); currentId = ''; tab = 'unread'; type = 'all'; query = ''; page = 1; dialogSignature = '';
    if ($('r19Alerts')?.open) P.close('r19Alerts');
  }
  function badge(n) {
    const label = n.type === 'work-delegation-ending' ? viewLabel('تفويض إدارة العمل','Work delegation')
      : n.type === 'sales-quotation-review' ? viewLabel('عروض الأسعار','Quotations')
      : isLongPrimary(n) ? viewLabel('وقت المهمة','Task timer')
      : isPackageReduction(n) ? viewLabel('طلب تخفيض باقة','Package reduction request')
      : isPendingPackage(n) ? viewLabel('باقة سوشال ميديا','Social media package') : viewLabel(typeLabels[n.type]);
    return '<span class="r19-alert-type ' + E(n.type) + '">' + label + '</span>' + (n.urgent ? '<span class="r19-urgent-badge"><span data-mosh-language-label="Important"><span data-mosh-arabic-source>مهم</span></span></span>' : '');
  }
  const readAllControl = '<button type="button" data-r19-alert-action="ack-all" hidden></button>';
  const readTargets = new WeakMap();
  function prepareReadAll(root, unreadRows, filtered = false) {
    const button = root.querySelector('[data-r19-alert-action="ack-all"]');
    // Bind the IDs shown when the button was painted, across pages, before grouping by task.
    readTargets.set(button, {epoch:inboxEpoch, ids:unreadRows.map(n => n.id)});
    button.hidden = !unreadRows.length;
    button.disabled = acknowledging;
    const label = acknowledging ? 'جارٍ تسجيل الاطلاع…' : filtered ? 'تحديد النتائج كمقروءة' : 'تحديد الكل كمقروء';
    if (button.dataset.label === label) return;
    button.dataset.label = label;
    setLabel(button, label, acknowledging ? 'Saving…' : filtered ? 'Mark results as read' : 'Mark all as read');
    setLabelAttr(button, 'title', filtered ? 'تسجيل الاطلاع على نتائج البحث والتصفية في كل الصفحات' : 'تسجيل الاطلاع على كل الإشعارات والتعاميم الحالية',
      filtered ? 'Mark matching notifications on all pages as read' : 'Acknowledge all current notifications and circulars');
  }

  function centerFrame() {
    return '<div class="r19-alerts-center" dir="rtl"><div class="r19-alert-toolbar"><div class="r19-alert-tabs" role="tablist" aria-label="حالة الإشعارات" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;حالة الإشعارات&quot;,&quot;Notification Status&quot;]}"></div>' + readAllControl + '<div class="r19-alert-preferences"><button type="button" data-r19-alert-action="sound"></button><button type="button" data-r19-alert-action="desktop"></button></div></div><div class="r19-alert-filters"><label><span><span data-mosh-language-label="Search"><span data-mosh-arabic-source>البحث</span></span></span><input id="r19AlertSearch" type="search" autocomplete="off" placeholder="ابحث بالعميل أو المهمة أو نص الإشعار…" ' + (window.MoshLanguage?.translatedAttributes('placeholder','ابحث بالعميل أو المهمة أو نص الإشعار…','ابحث بالعميل أو المهمة أو نص الإشعار…','Search by client, task, or notification text…') ?? '') + ' value="' + E(query) + '"></label><label><span><span data-mosh-language-label="Notification Type"><span data-mosh-arabic-source>نوع الإشعار</span></span></span><select id="r19AlertType"><option value="all" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;All types&quot;]}">جميع الأنواع</option><option value="task" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Tasks&quot;]}">المهام</option><option value="hr" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Administrative Notifications&quot;]}">إشعارات إدارية</option><option value="announcement" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Announcements&quot;]}">التعاميم</option><option value="administrative-circular" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Administrative Announcements&quot;]}">التعاميم الإدارية</option></select></label></div><div id="r19AlertRows" aria-live="polite"></div><footer class="r19-alert-pagination"><span id="r19AlertPage"></span><div><button type="button" data-r19-alert-action="previous"><span data-mosh-language-label="Previous"><span data-mosh-arabic-source>السابق</span></span></button><button type="button" data-r19-alert-action="next"><span data-mosh-language-label="Next"><span data-mosh-arabic-source>التالي</span></span></button></div></footer></div>';
  }
  function open(value, {groupTask = false} = {}) {
    syncOwner(); refreshWanted = true; scan();
    if (!user()) return false;
    const all = rows();
    const match = all.find(n => n.id === str(value) || n.sourceId && n.sourceId === str(value));
    const focusedTask = groupTask && match?.type === 'task' ? match : null;
    currentId = match && !focusedTask ? match.id : '';
    if (focusedTask) {
      tab = isRead(focusedTask) ? 'all' : 'unread';
      type = 'all';
    }
    if (!match && ['unread','all','archive'].includes(value)) tab = value;
    if (!match && !value) tab = 'unread';
    if (!match) type = 'all';
    page = 1; query = ''; dialogSignature = '';
    removePopup();
    P.dialog('r19Alerts','مركز الإشعارات','<div id="r19AlertBody"></div>',{wide:true});
    renderDialog(true, focusedTask?.id); mount(); return true;
  }
  function openIncoming(id) {
    const notice = rows().find(n => n.id === str(id));
    if (canOpenQuote(notice)) return openReviewQuote(notice);
    if (canOpenPackage(notice)) return openPackage(notice);
    return distributionApp(notice) ? openDistribution(notice) : open(id, {groupTask:true});
  }
  function dialogBody() { return $('r19AlertBody') || $('r19Alerts')?.querySelector('.r19-dialog-body'); }

  function noticeTaskInfo(notice) {
    if (notice.type !== 'task') return null;
    const source = Object.hasOwn(notice, 'customer') ? null : task(notice.taskId);
    const local = source && canViewTask(source) ? source : null;
    return {
      customerId: str(notice.customerId ?? local?.customerId).trim(),
      customer: str(notice.customer ?? local?.customer).trim(),
      number: str(notice.taskNumber ?? (local?.taskNo || local?.number || notice.taskId)),
    };
  }

  function groupTaskNotices(notices, info) {
    const clientKey = window.MoshTaskUI.customerGroupingKey(info.values());
    const groups = new Map(), panels = [];
    for (const notice of notices) {
      const client = info.get(notice.id);
      if (!client) {
        panels.push({notice});
        continue;
      }
      const key = clientKey(client);
      if (!groups.has(key)) {
        const group = {customer: client.customer, tasks: new Map()};
        groups.set(key, group);
        panels.push(group);
      }
      const group = groups.get(key);
      if (!group.customer && client.customer) group.customer = client.customer;
      const taskId = notice.taskId || notice.id;
      if (!group.tasks.has(taskId)) group.tasks.set(taskId, {number: client.number, notices: []});
      group.tasks.get(taskId).notices.push(notice);
    }
    return panels;
  }

  function alertRow(notice, grouped = false) {
    const read = isRead(notice);
    const heading = grouped ? 'h4' : 'h3';
    const open = (isDistribution(notice) ? ' class="r35-ui-navigation"' : '') + ' data-r19-alert-open="' + E(notice.id) + '"';
    return '<article class="r19-alert-row ' + (read ? 'is-read' : 'is-unread') + '"><div class="r19-alert-row-meta">' +
      badge(notice) + '<span class="r19-alert-read-state">' + viewLabel(read ? 'تم الاطلاع' : 'غير مقروء') + '</span></div><' +
      heading + '><button type="button" data-mosh-record' + open + '>' + noticeTitle(notice) + '</button></' + heading +
      '><p>' + noticeBody(notice) + '</p><div class="r19-alert-row-foot"><small>' + sourceLabel(notice.source) +
      ' · ' + E(formatDate(notice.createdAt)) + '</small><button type="button"' + open + '>' +
      viewLabel('عرض التفاصيل ←', 'View Details →') + '</button></div></article>';
  }

  function clientCard(group) {
    const title = group.customer ? '<bdi data-mosh-record>' + E(group.customer) + '</bdi>' : viewLabel('بدون عميل محدد', 'No client assigned');
    const tasks = Array.from(group.tasks.values(), ({number, notices}) =>
      '<div class="r19-alert-client-task">' + (number ? '<div class="r19-alert-client-reference">' +
        viewLabel('رقم المهمة', 'Task Number') + ' <bdi dir="ltr">' + E(number) + '</bdi></div>' : '') +
      notices.map(notice => alertRow(notice, true)).join('') + '</div>').join('');
    return '<section class="r19-alert-client-group"><h3>' + title + '</h3>' + tasks + '</section>';
  }

  function taskReceiptHint(n, canOpen) {
    if (isLongPrimary(n)) {
      return '<small>' + viewLabel('هذا التنبيه للمتابعة فقط. تسجيل الاطلاع لا يوقف العدّاد ولا يغيّر الوقت المسجّل.',
        'This reminder is for follow-up only. Acknowledging it does not stop the timer or change the recorded time.') + '</small>';
    }
    if (n.type !== 'task' || n.taskEvent === 'approval' || isDistribution(n)) return '';
    if (n.taskEvent === 'assignment') {
      const title = str(n.title);
      if (title.startsWith('تم النشر:')) return '';
      if (title.startsWith('مطلوب مراجعتك:')) {
        return '<small>' + (canOpen
          ? viewLabel('تسجيل الاطلاع يخصّ الإشعار فقط. راجع العمل من تفاصيل المهمة.', 'Acknowledging the notice only marks it as read. Review the work in task details.')
          : viewLabel('تسجيل الاطلاع يخصّ الإشعار فقط. فتح المهمة غير متاح لهذا الحساب حالياً.', 'Acknowledging the notice only marks it as read. This account cannot open the task right now.')) + '</small>';
      }
    }
    return '<small>' + viewLabel('استلام المهمة وبدء تنفيذها يتمان من أزرار المهمة المخصصة.', 'Use the task’s dedicated buttons to acknowledge and start it.') + '</small>';
  }

  function renderDialog(force = false, focusId = '') {
    const d = $('r19Alerts'), body = dialogBody();
    if (!d?.open || !body) return;
    const all = rows(), n = all.find(x => x.id === currentId);
    const linkedTask = n ? task(n.taskId) : null;
    const assignmentApp = distributionApp(n);
    const canOpenLinkedTask = !!n?.taskId && n.taskEvent !== 'approval' && !isDistribution(n) && (
      linkedTask ? canViewTask(linkedTask) : isLongPrimary(n) || (n.type === 'task' && ['assignment','update','deadline'].includes(n.taskEvent))
    );
    const taskInfo = currentId ? null : new Map(all.filter(x => x.type === 'task').map(x => [x.id, noticeTaskInfo(x)]));
    const snapshot = currentId
      ? [currentId,n,n && isRead(n),canOpenLinkedTask,assignmentApp,canOpenPackage(n),linkedTask?._version,acknowledging]
      : [tab,type,query,all.map(x => [x.id,x.title,x.body,x.urgent,isRead(x),taskInfo.get(x.id)]),options(),desktopEnabled(),window.MoshPushNotifications?.status(),acknowledging,loaded,loadError];
    const signature = () => JSON.stringify([page,snapshot]);
    const sig = signature();
    if (!force && sig === dialogSignature) return;
    dialogSignature = sig;
    if (currentId) {
      d.classList.remove('r19-alerts-client-layout');
      if (!n) { body.innerHTML = '<p class="r19-alert-empty"><span data-mosh-language-label="This notification is not available to your account."><span data-mosh-arabic-source>هذا الإشعار غير متاح لحسابك.</span></span></p><button type="button" class="btn" data-r19-alert-action="back"><span data-mosh-language-label="Back to Notifications"><span data-mosh-arabic-source>العودة إلى الإشعارات</span></span></button>'; return; }
      const read = isRead(n), readAt = n.readAt || boxFor(owner()).read[n.id] || sourceAnnouncement(n)?.readAtBy?.[owner()];
      const details = typeof n.details === 'string' ? n.details : '';
      const taskAction = canOpenLinkedTask ? '<div class="r19-alert-linked-task"><span><span data-mosh-language-label="Linked Task"><span data-mosh-arabic-source>المهمة المرتبطة</span></span></span>' +
        (linkedTask ? '<b data-mosh-record>' + E(taskTitle(linkedTask)) + '</b><small data-mosh-record>' + E(taskClient(linkedTask)) + '</small>' + taskBadges(linkedTask) : '') +
        '<button type="button" data-r19-alert-task="' + E(n.taskId) + '"><span data-mosh-language-label="Open Task Details ←"><span data-mosh-arabic-source>فتح تفاصيل المهمة ←</span></span></button></div>'
        : assignmentApp ? '<div class="r19-alert-linked-task"><button type="button" class="r35-ui-navigation" data-r19-alert-action="distribution">' +
            distributionLabel() + '</button></div>'
        : canOpenPackage(n) ? '<div class="r19-alert-linked-task"><button type="button" class="r35-ui-navigation" data-r19-alert-action="customer-package">' +
            packageLabel() + '</button></div>'
        : canOpenQuote(n) ? '<div class="r19-alert-linked-task"><button type="button" class="r35-ui-navigation" data-r19-alert-action="quotation">' +
            quoteLabel() + '</button></div>'
        : n.type === 'key-account-client-approval' && window.MoshKeyAccountFlow?.available()
          ? '<div class="r19-alert-linked-task"><button type="button" class="r35-ui-navigation" data-r19-alert-action="client-approvals">' +
            viewLabel('فتح المهام المنتظرة', 'Open Pending Tasks') + '</button></div>' : '';
      const procedure = n.type === 'hr' && str(n.details?.requestId).trim() && belongsToCurrent(n);
      const procedureAction = procedure ? '<div class="r19-alert-linked-task"><b><span data-mosh-language-label="Linked Administrative Action"><span data-mosh-arabic-source>الإجراء الإداري المرتبط</span></span></b><small><span data-mosh-language-label="Attachments, Full Details, and Action History"><span data-mosh-arabic-source>المرفقات والتفاصيل الكاملة وسجل الإجراء</span></span></small><button type="button" data-r19-alert-procedure="' + E(n.id) + '"><span data-mosh-language-label="View Full Action ←"><span data-mosh-arabic-source>عرض الإجراء كاملاً ←</span></span></button></div>' : '';
      const reviewAction = n.taskEvent==='approval' ? '<div class="r19-alert-linked-task"><button type="button" data-r19-alert-review="'+E(n.id)+'">'+viewLabel('فتح المهمة للمراجعة ←','Open Task for Review →')+'</button></div>' : '';
      const alertReplyAction = n.type === 'r24-alert' && belongsToCurrent(n) ?
        '<div class="r19-alert-linked-task"><b><span data-mosh-language-label="Reply to the Administrative Alert (optional)"><span data-mosh-arabic-source>الرد على التنبيه الإداري (اختياري)</span></span></b>' +
        (n.details?.replied ? '<p><span data-mosh-language-label="Your conservative response:"><span data-mosh-arabic-source>ردّك المحفوظ:</span></span> ' + E(n.details.replyText || 'تم الرد') + '</p>' :
         '<textarea rows="3" maxlength="3000" id="r24AlertReplyText" placeholder="يمكنك كتابة مبررك هنا…" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;يمكنك كتابة مبررك هنا…&quot;,&quot;Enter your explanation here…&quot;]}" style="width:100%;padding:10px;margin:10px 0;border-radius:8px"></textarea><button type="button" data-r19-alert-reply="' + E(n.sourceId) + '"><span data-mosh-language-label="Send Reply"><span data-mosh-arabic-source>إرسال الرد</span></span></button>') + '</div>' : '';
      const adminReplyAction = n.type === 'r24-admin-reply' ? '<div class="r19-alert-linked-task"><button type="button" data-r19-alert-admin-record="' + E(n.sourceId) + '">' + viewLabel('فتح سجل التنبيه والرد ←','Open Alert and Reply History →') + '</button></div>' : '';
      const decisionAction = n.type === 'r24-decision' ? '<div class="r19-alert-linked-task"><button type="button" data-r19-alert-decision="' + E(n.sourceId) + '"><span data-mosh-language-label="Read Decision and Details ←"><span data-mosh-arabic-source>قراءة القرار وتفاصيله ←</span></span></button><div id="r24DecisionNoticeDetails"></div></div>' : '';
      const purchaseAction = n.type === 'operation' && !n.details?.released
        ? '<div class="r19-alert-linked-task"><button type="button" data-r19-alert-operation="'+E(n.sourceId)+'" data-approval="'+(n.details?.approval?'1':'0')+'">'+
          (n.details?.approval?viewLabel('مراجعة العروض','Review offers'):viewLabel('فتح الطلب','Open request'))+'</button></div>'
        : n.type === 'r24-purchase-approval' ? '<div class="r19-alert-linked-task"><button type="button" data-r19-alert-purchase="' + E(n.sourceId) + '">' + viewLabel('مراجعة طلب الشراء ←','Review Purchase Request →') + '</button></div>' : '';

      body.innerHTML = '<article class="r19-alert-detail" dir="rtl"><button type="button" class="r19-alert-back" data-r19-alert-action="back"><span data-mosh-language-label="→ All Notifications"><span data-mosh-arabic-source>→ كل الإشعارات</span></span></button><div class="r19-alert-detail-meta">' + badge(n) + '<time>' + E(formatDate(n.createdAt)) + '</time></div><h3 data-mosh-record>' + noticeTitle(n) + '</h3><p class="r19-alert-source"><span data-mosh-language-label="From"><span data-mosh-arabic-source>من</span></span> '  + sourceLabel(n.source) + '</p><div class="r19-alert-message">' + noticeBody(n,'لا يوجد نص إضافي.') + '</div>' + (details ? '<p class="r19-alert-detail-note">' + E(details) + '</p>' : '') + taskAction + reviewAction + procedureAction + alertReplyAction + adminReplyAction + decisionAction + purchaseAction + '<div class="r19-alert-receipt ' + (read ? 'is-read' : '') + '">' + (read ? viewLabel('✓ تم تسجيل الاطلاع','✓ Acknowledged') + (readAt ? ' · ' + E(formatDate(readAt)) : '') : viewLabel('يبقى الإشعار غير مقروء حتى تضغط «تم الاطلاع».','Select Acknowledge to mark the notification as read.')) + taskReceiptHint(n, canOpenLinkedTask) + '</div><footer>' + (read ? '<span class="r19-alert-read"><span data-mosh-language-label="✓ Saved to Archive"><span data-mosh-arabic-source>✓ محفوظ في الأرشيف</span></span></span>' : '<button type="button" class="r19-alert-primary" data-r19-alert-ack="' + E(n.id) + '" ' + (acknowledging ? 'disabled' : '') + '>' + viewLabel(acknowledging ? 'جارٍ تسجيل الاطلاع…' : '✓ تم الاطلاع') + '</button>') + '<button type="button" data-r19-alert-action="back"><span data-mosh-language-label="Back to List"><span data-mosh-arabic-source>العودة إلى القائمة</span></span></button></footer></article>';
      return;
    }
    if (!body.querySelector('.r19-alerts-center')) { body.innerHTML = centerFrame(); $('r19AlertType').value = type; }
    const unreadCount = all.filter(x => !isRead(x)).length;
    body.querySelector('.r19-alert-tabs').innerHTML = [['unread','غير المقروءة',unreadCount],['all','الكل',all.length],['archive','الأرشيف',all.length-unreadCount]].map(([key,label,count]) => '<button type="button" role="tab" aria-selected="' + (tab === key) + '" class="' + (tab === key ? 'active' : '') + '" data-r19-alert-tab="' + key + '">' + viewLabel(label) + '<b>' + count + '</b></button>').join('');
    const opts = options(), soundBtn = body.querySelector('[data-r19-alert-action="sound"]'), desktopBtn = body.querySelector('[data-r19-alert-action="desktop"]');
    setLabel(soundBtn,opts.sound ? 'الصوت مفعّل' : 'الصوت مكتوم'); soundBtn.setAttribute('aria-pressed',str(!!opts.sound));
    const desktop = desktopEnabled();
    desktopBtn.hidden = !!desktopBridge;
    setLabel(desktopBtn,desktop ? 'سطح المكتب مفعّل' : 'تفعيل إشعارات سطح المكتب',desktop ? 'Desktop notifications on' : 'Enable desktop notifications');
    desktopBtn.setAttribute('aria-pressed',str(!!desktop));
    const push = window.MoshPushNotifications?.status();
    if (!desktopBridge && push?.supported) {
      let pushBtn = body.querySelector('[data-r19-alert-action="push"]');
      if (!pushBtn) {
        pushBtn = document.createElement('button');
        pushBtn.type = 'button';
        pushBtn.dataset.r19AlertAction = 'push';
        desktopBtn.after(pushBtn);
      }
      setLabel(pushBtn,push.active ? 'الإشعارات خارج MOSH مفعّلة' : 'تفعيل الإشعارات خارج MOSH',
        push.active ? 'Notifications outside MOSH on' : 'Enable notifications outside MOSH');
      pushBtn.disabled = push.pending;
      pushBtn.setAttribute('aria-pressed',str(push.active));
    }
    const q = query.trim().toLocaleLowerCase('ar');
    const filtered = all.filter(x => (tab === 'all' || tab === 'archive' && isRead(x) || tab === 'unread' && !isRead(x))
      && (type === 'all' || x.type === type || (type === 'task' && isLongPrimary(x)) || (type === 'hr' && ['r24-alert','r24-admin-reply','r24-decision'].includes(x.type)))
      && (!q || [x.title,x.body,x.source,taskInfo.get(x.id)?.customer,taskInfo.get(x.id)?.number].join(' ').toLocaleLowerCase('ar').includes(q)));
    prepareReadAll(body, filtered.filter(x => !isRead(x)), !!q || type !== 'all');
    const panels = groupTaskNotices(filtered, taskInfo);
    if (focusId) {
      const index = panels.findIndex(panel => panel.tasks && Array.from(panel.tasks.values()).some(
        task => task.notices.some(notice => notice.id === focusId)
      ));
      if (index >= 0) page = Math.floor(index / 10) + 1;
    }
    const pages = Math.max(1,Math.ceil(panels.length / 10)); page = Math.max(1,Math.min(page,pages));
    dialogSignature = signature();
    const visible = panels.slice((page-1)*10,page*10);
    const cards = visible.filter(panel => panel.tasks);
    const notices = visible.filter(panel => panel.notice);
    d.classList.toggle('r19-alerts-client-layout', cards.length > 1);
    const rowList = $('r19AlertRows');
    rowList.innerHTML = ((cards.length ? '<div class="r19-alert-client-grid">' + cards.map(clientCard).join('') + '</div>' : '') +
      notices.map(panel => alertRow(panel.notice)).join('')) || '<div class="r19-alert-empty">' + (!loaded ? (loadError ? viewLabel(loadError) : viewLabel('جارٍ تحميل الإشعارات…','Loading notifications…')) : q || type !== 'all' ? viewLabel('لا توجد إشعارات تطابق البحث والفلترة.','No notifications match your search or filters.') : tab === 'archive' ? viewLabel('سيظهر هنا كل إشعار أكدت الاطلاع عليه.','Notifications you have acknowledged will appear here.') : tab === 'unread' ? viewLabel('اطلعت على جميع الإشعارات الموجهة إليك.','You have read all your notifications.') : viewLabel('لا توجد إشعارات موجهة إلى هذا الحساب حالياً.','You have no notifications right now.')) + '</div>';
    setLabel($('r19AlertPage'),loadError ? 'تعذر تحديث الإشعارات: ' + loadError : filtered.length + ' إشعار · صفحة ' + page + ' من ' + pages,loadError ? 'Could not refresh notifications: '+(window.MoshLanguage?.translation(loadError)??loadError) : filtered.length+' '+(filtered.length===1?'notification':'notifications')+' · Page '+page+' of '+pages);
    body.querySelector('[data-r19-alert-action="previous"]').disabled = page <= 1;
    body.querySelector('[data-r19-alert-action="next"]').disabled = page >= pages;
    if (focusId) {
      const taskButton = Array.from(rowList.querySelectorAll('h4 button[data-r19-alert-open]'))
        .find(button => button.dataset.r19AlertOpen === focusId);
      taskButton?.scrollIntoView({block:'nearest'});
      taskButton?.focus({preventScroll:true});
    }
  }

  async function acknowledge(id) {
    if (acknowledging || !user()) return false;
    const n = rows().find(x => x.id === str(id));
    if (!n || !belongsToCurrent(n)) return false;
    if (isRead(n)) return true;
    return saveReceipts([n], false);
  }

  async function acknowledgeAll(button) {
    const target = readTargets.get(button);
    if (acknowledging || !user() || target?.epoch !== inboxEpoch || identity() !== lastIdentity) return false;
    const ids = new Set(target.ids);
    const selected = rows().filter(n => ids.has(n.id) && !isRead(n));
    return selected.length > 0 && saveReceipts(selected, true);
  }

  async function saveReceipts(selected, bulk) {
    const who = identity(), epoch = inboxEpoch;
    const current = () => identity() === who && epoch === inboxEpoch;
    const limit = 2000; // Matches the batch limit on the server.
    acknowledging = true;
    try {
      mountStrip(); renderDialog(true);
      for (let start = 0; start < selected.length; start += limit) {
        const ids = selected.slice(start,start+limit).map(n => n.id);
        const key = bulk ? 'batch:' + ids.join(',') : ids[0];
        const requestId = acknowledgementKeys.get(key) || noticeRequestId();
        acknowledgementKeys.set(key, requestId);
        const path = bulk ? 'acknowledge-all' : encodeURIComponent(ids[0]) + '/acknowledge';
        const result = await MoshApi.request('/r19/notifications/' + path, {
          method:'POST', body:bulk ? {requestId,ids} : {requestId}
        });
        if (!current()) return false;
        const saved = result?.inbox;
        if (!Array.isArray(saved?.items) || (!bulk && !result.readAt)) throw new Error('لم يصل تأكيد حفظ الاطلاع. أعد المحاولة.');
        const requested = new Set(ids);
        if (saved.items.some(n => requested.has(n.id) && !n.readAt)) throw new Error('لم يكتمل حفظ الاطلاع.');
        acknowledgementKeys.delete(key);
        // A poll can finish before a delayed receipt response. Keep the fresher inbox.
        if (Number(saved._version) < inbox._version) refreshWanted = true;
        else receiveInbox(saved);
      }
      if (bulk) P.toast('تم تسجيل الاطلاع. الإشعارات محفوظة في الأرشيف.', 'Marked as read. You can find these notifications in the archive.');
      else P.toast('تم تسجيل الاطلاع ونقل الإشعار إلى الأرشيف.');
      const updateSources = selected.some(n => n.sourceId && (bulk ? n.type === 'announcement'
        : !['administrative-circular','work-delegation-ending','sales-quotation-review'].includes(n.type)));
      if (updateSources && MoshApi.refreshAnnouncements) void MoshApi.refreshAnnouncements().catch(() => {});
      P.emit?.(); return true;
    } catch (error) {
      if (current()) {
        if (bulk) P.toast('تعذّر تأكيد الاطلاع على كل الإشعارات. أعد المحاولة.', 'Could not confirm all receipts. Please try again.');
        else P.toast('لم يُسجل الاطلاع. ' + str(error?.message || 'أعد المحاولة.'));
      }
      return false;
    } finally {
      if (current()) { acknowledging = false; dialogSignature = ''; mount(); }
    }
  }

  function r24Key() { const a=new Uint8Array(16);if(window.crypto?.getRandomValues)crypto.getRandomValues(a);else for(let i=0;i<a.length;i++)a[i]=Math.floor(Math.random()*256);return 'r24-'+Array.from(a,b=>b.toString(16).padStart(2,'0')).join(''); }
  async function sendAdminReply(alertId) {
    const n=rows().find(x=>x.id===currentId);
    if(!n || n.type!=='r24-alert' || str(n.sourceId)!==str(alertId) || !belongsToCurrent(n)) return;
    const field=$('r24AlertReplyText'), message=field?.value.trim()||'';
    if(message.length<2){P.toast('اكتب مبررك قبل إرسال الرد.');return}
    if(field)field.disabled=true;
    try {
      await MoshApi.request('/r24/admin/alerts/'+encodeURIComponent(alertId)+'/reply',{method:'POST',body:{message,requestId:r24Key()}});
      P.toast('تم حفظ ردّك ضمن سجل التنبيه الإداري.');
      refreshWanted=true;await refresh(true);dialogSignature='';renderDialog(true);
    }catch(error){P.toast('لم يتم إرسال الرد: '+str(error?.message||'أعد المحاولة.'));if(field)field.disabled=false}
  }
  async function openAdminDecisionDetails(id){
    const n=rows().find(x=>x.id===currentId);
    if(!n||n.type!=='r24-decision'||str(n.sourceId)!==str(id)||!belongsToCurrent(n))return;
    const host=$('r24DecisionNoticeDetails');if(!host)return;
    window.MoshLanguage ? window.MoshLanguage.setText(host,'جارٍ تحميل تفاصيل القرار…') : (host.textContent='جارٍ تحميل تفاصيل القرار…');
    try{
      const d=await MoshApi.request('/r24/admin/decisions/'+encodeURIComponent(id)+'/recipient');
      if(!$('r24DecisionNoticeDetails'))return;
      const at=String(d.effectiveDate||'—'),code=String(d.number||id);
      host.innerHTML='<div style="margin-top:12px;white-space:pre-wrap"><b><span data-mosh-language-label="Decision number:"><span data-mosh-arabic-source>رقم القرار:</span></span> '+E(code)+'</b><p><span data-mosh-language-label="Date of entry:"><span data-mosh-arabic-source>تاريخ السريان:</span></span> '+E(at)+'</p><b>'+E(d.title||'')+'</b><p>'+E(d.body||'')+'</p>'+ (d.status==='cancelled'?'<b><span data-mosh-language-label="Resolution repealed"><span data-mosh-arabic-source>قرار ملغى ·</span></span> '+E(d.cancelReason||'')+'</b>':'')+'</div>';
    }catch(error){(window.MoshLanguage?window.MoshLanguage.writeUiText(host,window.MoshLanguage.uiTemplate(["تعذر فتح القرار: ",""],"Could not open the decision: [MOSH0]",[(str(error?.message||'أعد المحاولة.'))]),"textContent"):(host.textContent='تعذر فتح القرار: '+str(error?.message||'أعد المحاولة.')));}
  }
  async function openAdminReplyRecord(id){
    if(!id)return;
    if(window.MoshPages?.pending('admin')){
      if(!window.MoshAuth37?.canModule('admin','view'))return;
      return window.MoshPages.open('admin',()=>openAdminReplyRecord(id));
    }
    if(!window.MoshAdministration24?.openAlert){P.toast('افتح قسم الإدارة لمراجعة سجل التنبيه.');return}
    P.close('r19Alerts');await window.MoshAdministration24.openAlert(id);
  }

  async function openLinkedTask(id) {
    const who = identity(), noticeId = currentId;
    let t = task(id);
    if (!t) {
      try { await window.MoshApi?.hydrateTaskFamily?.(id); }
      catch { /* Apply the same access check when the server declines the request. */ }
      if (identity() !== who || currentId !== noticeId || !$('r19Alerts')?.open) return false;
      t = task(id);
    }
    if (!canViewTask(t)) { P.toast('المهمة خارج صلاحيات هذا الحساب.'); return false; }
    P.close('r19Alerts');
    if (taskMine(t) && window.MoshEmployeeTaskOverlay47?.open) return MoshEmployeeTaskOverlay47.open(t.id);
    const app = deptMap[t.sharedDepartment || t.department];
    if (app && typeof window.openProductiveTaskDetails === 'function' && ['design','marketing','photo','editing','promotion','logistics','hr'].includes(app)) {
      return openAppWith(app,()=>{window.openProductiveTaskDetails(app,t.id,'running');schedule();return true;});
    }
    if (role() === 'admin' && window.openTaskDetailsFromAll) { return openAppWith('tasks',()=>{window.openTaskDetailsFromAll(t.id);schedule();return true;}); }
    P.toast('افتح المهمة من قائمة مهام قسمك.'); return false;
  }
  async function openReviewQuote(notice) {
    if (!canOpenQuote(notice)) return false;
    const who = identity(), epoch = inboxEpoch;
    if (typeof appIsDirty !== 'undefined' && appIsDirty && window.MoshR14Polish) {
      return window.MoshR14Polish.requestUnsavedExit(() => {
        if (who !== identity() || epoch !== inboxEpoch) return false;
        return openReviewQuote(rows().find(n => n.id === notice.id));
      });
    }
    removePopup();
    P.close('r19Alerts');
    try {
      return await window.MoshQuoteReview.openNotice(notice.sourceId);
    } catch (error) {
      if (who === identity() && epoch === inboxEpoch) P.toast('تعذّر فتح عرض السعر. حدّث القائمة وأعد المحاولة.', 'Could not open the quotation. Refresh and retry.');
      return false;
    }
  }
  function openPackage(notice) {
    if (!canOpenPackage(notice)) return false;
    const who = identity(), epoch = inboxEpoch;
    const go = () => {
      if (identity() !== who || inboxEpoch !== epoch || !canOpenPackage(inbox.items.find(n => n.id === notice.id))) return false;
      removePopup();
      P.close('r19Alerts');
      return window.MoshCustomerPackages.show(notice.sourceId);
    };
    if (typeof appIsDirty !== 'undefined' && appIsDirty && window.MoshR14Polish) {
      return window.MoshR14Polish.requestUnsavedExit(go);
    }
    return go();
  }
  function openDistribution(notice) {
    const who = identity(), epoch = inboxEpoch, app = distributionApp(notice);
    if (!app) return false;
    const fromPopup = popupIds.has(str(notice.id));
    if (fromPopup) removePopup();
    const current = () => identity() === who && inboxEpoch === epoch
      && distributionApp(rows().find(n => n.id === notice.id)) === app;
    const go = async () => {
      if (!current()) return false;
      if (!fromPopup) removePopup();
      P.close('r19Alerts');
      try {
        if (fromPopup) {
          // Use each dialog's own cancel path. Never force past a save or a veto.
          for (let dialog = activeModal(); dialog; dialog = activeModal()) {
            if (dialog.getAttribute('aria-busy') === 'true') return false;
            if (P.isDirty?.(dialog)) return P.guard(dialog, go);
            if (dialog.requestClose) dialog.requestClose();
            else if (dialog.dispatchEvent(new Event('cancel', {cancelable:true}))) dialog.close();
            if (dialog.open || !current()) return false;
          }
          // Legacy forms use .modal.show instead of a native dialog.
          for (const modal of Array.from(document.querySelectorAll('.modal.show')).reverse()) {
            if (modal.getAttribute('aria-busy') === 'true') return false;
            modal.querySelector('[data-close-modal],button[onclick^="close"],button[onclick="cancelStandaloneTask()"]')?.click();
            if (modal.classList.contains('show') || activeModal() || !current()) return false;
          }
        }
        // Unassigned tasks are not in the personal dashboard. Enter the department
        // first so its own task loader, permissions and distribution controls apply.
        return await openAppWith(app, async () => {
          if (!current()) return false;
          const listState = window.getAppListState('prod_' + app + '_distribution');
          const index = tasks().filter(t => window.needsDepartmentDistribution(t, app))
            .findIndex(t => str(t.id) === str(notice.taskId));
          listState.search = '';
          listState.page = index < 0 ? 1 : Math.floor(index / listState.pageSize) + 1;
          const result = app === 'admin' ? window.MoshAdministration24.openTasks('assign')
            : await window.MoshDepartmentDashboard.openAssignment(app);
          if (result === false || !current()) return false;
          $(app + 'Assign_' + notice.taskId)?.focus();
          return true;
        });
      } catch {
        if (current()) P.toast('تعذّر فتح توزيع القسم.', 'Could not open department assignments.');
        return false;
      }
    };
    if (typeof appIsDirty !== 'undefined' && appIsDirty && window.MoshR14Polish) {
      return window.MoshR14Polish.requestUnsavedExit(go);
    }
    return go();
  }
  async function openLinkedReview(noticeId) {
    const notice=rows().find(n=>n.id===noticeId&&n.taskEvent==='approval');
    if(!notice)return;
    const who=identity();
    try{
      if(notice.source==='المشتريات'&&window.MoshApi?.user?.purchaseExecutiveReviewer===true){
        P.close('r19Alerts');
        return await openAppWith('purchases',()=>window.MoshManagerApprovals28?.open('purchases'));
      }
      let t=task(notice.taskId);
      if(t?.employeeState!=='submitted'){
        await window.MoshApi?.refreshTasks?.();
        t=task(notice.taskId);
      }
      if(identity()!==who)return;
      const app=t&&(deptMap[t.department]||window.MoshAuth37?.departmentApp?.(t.department));
      const auth=window.MoshAuth37;
      if(!t||t.status!=='in_progress'||t.employeeState!=='submitted'||!app||
        !auth?.canModule?.(app,'details','work')||!auth.canModule(app,'approve','work')) {
        P.toast('المهمة لم تعد متاحة للمراجعة.');return;
      }
      P.close('r19Alerts');
      if(await window.goApp?.(app)===false)return;
      window.openProductiveTaskDetails?.(app,t.id,'running');
    }catch{
      if(identity()===who)P.toast('تعذر تحديث المهمة للمراجعة.');
    }
  }
  function openLinkedProcedure(alertId) {
    // Resolve from this recipient's inbox again at click time. The HR module
    // separately verifies permission to read the actual request record.
    const n = rows().find(item => item.id === str(alertId));
    const requestId = n?.type === 'hr' ? str(n.details?.requestId).trim() : '';
    if (!n || !belongsToCurrent(n) || !requestId) { P.toast('هذا الإجراء غير متاح ضمن إشعارات حسابك.'); return false; }
    if (typeof window.MoshHR19?.openDetails !== 'function') { P.toast('تعذر فتح تفاصيل الإجراء. افتح ملفك الوظيفي وأعد المحاولة.'); return false; }
    P.close('r19Alerts');
    window.MoshHR19.openDetails(requestId);
    return true;
  }

  function flags() {
    return Object.fromEntries(tasks().filter(t => t.urgentUpdatedAt).map(t => [str(t.id), {
      urgent:isUrgent(t),updatedAt:t.urgentUpdatedAt,updatedBy:t.urgentUpdatedBy,updatedByName:t.urgentUpdatedByName
    }]));
  }
  function isUrgent(t) {
    if (!t) return false;
    if (typeof t.isUrgent === 'boolean') return t.isUrgent;
    return t.urgent === true || t.priority === 'urgent';
  }
  function needsRevision(t) { return !!(t?.returnedForRevision || t?.requiresRevision || t?.employeeState === 'revision_requested'); }
  function taskBadges(t) {
    return '<span class="r19-task-flags" data-r19-flags-id="' + E(t.id) + '">' + (isUrgent(t) ? '<span class="r19-task-urgent" title="'+E(t.urgentReason||'سبب غير مدخل في السجل القديم')+'">مستعجلة'+(t.urgentReason?' · '+E(t.urgentReason):'')+'</span>' : '') + (needsRevision(t) ? '<span class="r19-task-revision"><span data-mosh-language-label="Revision Required"><span data-mosh-arabic-source>مطلوب تعديل</span></span></span>' : '') + '</span>';
  }
  function canManageUrgency(t) {
    if (!canViewTask(t) || t.deletedAt || /^(archived|invoiced|cancelled)/.test(str(t.status))) return false;
    if (role() === 'admin' || user()?.isRoot) return true;
    const ref = (window.MoshApi?.departmentManagerCoverage?.workEffective ?? stateNow().departmentManagers)?.[t.department];
    const managerId = str(typeof ref === 'object' ? ref?.employeeId || ref?.id : ref);
    return !!managerId && !!user()?.employeeId && managerId === str(user().employeeId);
  }
  async function setUrgent(id, value) {
    const t = task(id);
    if (typeof value !== 'boolean' || !canManageUrgency(t)) { P.toast('تحديد الاستعجال متاح للإدارة ومدير القسم المخوّل بهذه المهمة فقط.'); return false; }
    if (urgencyPending.has(str(id))) return false;
    const who = identity(); urgencyPending.add(str(id)); mount();
    try {
      if (!MoshApi.commitTask) throw new Error('تعذر الاتصال بحفظ المهمة.');
      const reason=value?await window.MoshR29.reason('سبب استعجال المهمة',t.urgentReason||''):String(t.urgentReason||'');
      if(value&&reason===null)return false;
      await MoshApi.commitTask(str(id), () => ({isUrgent:value,urgent:value,priority:value?'urgent':'normal',urgentReason:reason}));
      if (identity() !== who) return false;
      P.toast(value ? 'تم تمييز المهمة كمستعجلة.' : 'تم إلغاء علامة الاستعجال.');
      refreshWanted = true; P.emit?.(); return true;
    } catch (error) {
      if (identity() === who) P.toast('لم تُحفظ أولوية المهمة. ' + str(error?.message || 'أعد المحاولة.'));
      return false;
    } finally { urgencyPending.delete(str(id)); mount(); }
  }
  function elementTask(el) {
    const exact = el.dataset?.taskId || el.dataset?.mr49Open || el.dataset?.v41OpenTask || el.dataset?.auth38Open;
    if (exact) return task(exact);
    const inside = el.querySelector?.('[data-mr49-open],[data-v41-open-task],[data-auth38-open],[data-task-id]');
    if (inside) return elementTask(inside);
    const handler = str(el.getAttribute?.('onclick'));
    if (!/open(?:TaskDetails|DepartmentTaskDetails|ProductiveTaskDetails|DesignTaskDetails|BillingTaskPreview)/.test(handler)) return null;
    const quoted = [...handler.matchAll(/(['"])(.*?)\1/g)].map(match => match[2]);
    return tasks().find(t => quoted.includes(str(t.id))) || null;
  }
  function updateFlags(host, t, key) {
    let block = [...host.children].find(x => x.classList?.contains('r19-task-flags'));
    const html = taskBadges(t), signature = str(t.id) + ':' + isUrgent(t) + ':' + needsRevision(t)+':'+str(t.urgentReason||'');
    if (!block) {
      if (!isUrgent(t) && !needsRevision(t)) return;
      host.insertAdjacentHTML('beforeend',html);
      block = [...host.children].find(x => x.classList?.contains('r19-task-flags'));
      if (block) block.dataset.r19Signature = signature;
      return;
    }
    if (!isUrgent(t) && !needsRevision(t)) { block.remove(); return; }
    if (block.dataset.r19Signature !== signature) {
      const template = document.createElement('template'); template.innerHTML = html;
      const replacement = template.content.firstElementChild; replacement.dataset.r19Signature = signature; block.replaceWith(replacement);
    }
    if (key) host.dataset.r19FlagTask = key;
  }
  function mountTaskFlags() {
    const rowSelector = '.wd51-home-task[data-task-id],.mr49-task-row,tr.data[onclick],[data-v41-open-task],[data-auth38-open]';
    document.querySelectorAll(rowSelector).forEach(row => {
      if (row.closest('#r19Alerts')) return;
      const t = elementTask(row); if (!t || !canViewTask(t)) return;
      const host = row.querySelector('.mr49-task-copy,.mt54-task-name,.wd51-task-title') || row.querySelector('td:nth-child(2)') || null;
      if (!host) return;
      // Place badges next to the native title, outside its clickable text.
      updateFlags(host.classList.contains('wd51-task-title') ? host.parentElement : host,t,str(t.id));
    });
    document.querySelectorAll('[id^="taskEditTitle_"]').forEach(input => {
      const id = input.id.slice('taskEditTitle_'.length), t = task(id), card = input.closest('.sales-task-card');
      if (!card || !t || !canViewTask(t)) return;
      let panel = card.querySelector('.r19-task-status-panel');
      if (!panel) { panel = document.createElement('div'); panel.className = 'r19-task-status-panel'; card.prepend(panel); }
      const can = canManageUrgency(t), urgent = isUrgent(t), saved = flags()[str(t.id)];
      const signature = [identity(),str(t.id),can,urgent,needsRevision(t),saved?.updatedAt,saved?.updatedByName,urgencyPending.has(str(t.id))].join('|');
      const html = '<div><span class="r19-task-status-label"><span data-mosh-language-label="Task Priority"><span data-mosh-arabic-source>أولوية المهمة</span></span></span>' + (urgent || needsRevision(t) ? taskBadges(t) : '<span class="r19-task-normal"><span data-mosh-language-label="Normal"><span data-mosh-arabic-source>عادية</span></span></span>') + (saved ? '<small><span data-mosh-language-label="Last amendment:"><span data-mosh-arabic-source>آخر تعديل:</span></span> ' + E(saved.updatedByName || 'الإدارة') + '</small>' : '') + '</div>' + (can ? '<button type="button" class="r19-urgency-toggle ' + (urgent ? 'is-urgent' : '') + '" data-r19-task-urgency="' + E(t.id) + '" aria-pressed="' + urgent + '" ' + (urgencyPending.has(str(t.id)) ? 'disabled' : '') + '>' + viewLabel(urgencyPending.has(str(t.id)) ? 'جارٍ الحفظ…' : urgent ? 'إلغاء الاستعجال' : 'تمييز كمستعجلة') + '</button>' : '');
      if (panel.dataset.r19Signature !== signature) { panel.dataset.r19Signature = signature; panel.innerHTML = html; }
    });
  }

  let stripSignature = '', stripExpanded = false;
  function setStripExpanded(open) {
    stripExpanded = open;
    const list = $('r19DashboardNotices');
    if (list) list.hidden = !open;
    $('moshNoticeStrip52')?.querySelector('.r19-notice-toggle')?.setAttribute('aria-expanded', String(open));
  }
  function homeNotice(n) {
    const number = n.taskNumber ? '<bdi dir="ltr" data-mosh-record>' + E(n.taskNumber) + '</bdi>' : '';
    const name = isLongPrimary(n) ? n.details?.employeeName : n.customer;
    const person = name ? '<bdi data-mosh-record>' + E(name) + '</bdi>' : '';
    return '<button type="button" class="r19-notice-title" data-r19-alert-open="' + E(n.id) + '">' +
      '<span class="r19-notice-meta">' + badge(n) + number + '</span>' +
      '<span class="r19-notice-subject">' + noticeTitle(n,'إشعار جديد') + '</span>' +
      person + '<time>' + E(formatDate(n.createdAt)) + '</time></button>';
  }
  function mountStrip() {
    const header = $('employeeSpaceV11')?.querySelector('.es11-header');
    let strip = $('moshNoticeStrip52');
    if (!strip && header) {
      strip = document.createElement('section'); strip.id = 'moshNoticeStrip52'; strip.className = 'nt52-strip'; strip.dir = 'rtl';
      // Preserve the legacy binding targets in case its renderer runs later.
      strip.innerHTML = '<div><h3 id="nt52Heading"><span data-mosh-language-label="Notifications"><span data-mosh-arabic-source>الإشعارات</span></span></h3><span id="nt52Count"></span><button data-nt52-list></button><button data-nt52-refresh></button></div><div id="nt52Feature"></div><div id="nt52Error"></div>';
      header.after(strip);
    }
    if (!strip) return;
    strip.classList.add('r19-unified-strip'); strip.hidden = !user();
    setLabelAttr(strip,'aria-label','الإشعارات والتعاميم'); strip.removeAttribute('aria-labelledby');
    let content = strip.querySelector('.r19-notice-content');
    if (!content) { content = document.createElement('div'); content.className = 'r19-notice-content'; strip.append(content); }
    const fresh = rows().filter(n => !isRead(n)).sort((a,b) => Number(!!b.urgent) - Number(!!a.urgent));
    const signature = JSON.stringify([identity(), document.documentElement.lang, loaded, loadError,
      fresh.map(n => [n.id,n.type,n.title,n.urgent,n.taskNumber,n.customer,n.details?.employeeName,n.createdAt])]);
    if (stripSignature !== signature || !content.firstElementChild) {
      const previous = content.querySelector('.r19-notice-list');
      const toggleFocused = document.activeElement === content.querySelector('.r19-notice-toggle');
      if (!fresh.length) stripExpanded = false;
      const scroll = previous?.scrollTop || 0;
      const focused = previous?.contains(document.activeElement) && document.activeElement.dataset.r19AlertOpen;
      const count = !loaded ? viewLabel(loadError?'تعذر التحديث':'جارٍ التحميل…')
        : fresh.length ? viewLabel(fresh.length+' غير مقروءة',fresh.length+' unread') : viewLabel('لا يوجد جديد');
      const title = viewLabel('الإشعارات والتعاميم','Notifications and Circulars');
      const counter = '<span class="r19-notice-count">' + count + '</span>';
      const heading = fresh.length
        ? '<h3><button type="button" class="r19-notice-toggle" data-r19-alert-action="toggle-strip" aria-controls="r19DashboardNotices" aria-expanded="' + stripExpanded + '">' +
          icon + title + counter + '<span class="r19-notice-chevron" aria-hidden="true"></span></button></h3>'
        : icon + '<h3>' + title + '</h3>' + counter;
      content.innerHTML = '<div class="r19-notice-head"><div>' + heading + '</div>' + readAllControl +
        '<button type="button" data-r19-alert-action="all">' + viewLabel(fresh.length?'عرض الجميع ←':'السجل ←') + '</button></div>' +
        (fresh.length ? '<div class="r19-notice-list" id="r19DashboardNotices"' + (stripExpanded ? '' : ' hidden') + '>' + fresh.map(homeNotice).join('') + '</div>' : '');
      if (toggleFocused) content.querySelector('.r19-notice-toggle')?.focus({preventScroll:true});
      stripSignature = signature;
      const list = content.querySelector('.r19-notice-list');
      if (list) {
        list.scrollTop = scroll;
        if (focused) Array.from(list.children).find(b => b.dataset.r19AlertOpen === focused)?.focus({preventScroll:true});
      }
    }
    prepareReadAll(content, fresh);
    strip.classList.toggle('r19-has-new',fresh.length > 0);
    document.querySelectorAll('.top-actions button[onclick*="openEmployeeAnnouncements"],.top-actions [data-r19-bell]').forEach(button => {
      button.dataset.r19Bell = '1';
      let count = button.querySelector('.r19-bell-count');
      if (!count) { count = document.createElement('span'); count.className = 'r19-bell-count'; button.append(count); }
      const value = fresh.length > 99 ? '99+' : str(fresh.length);
      if (count.textContent !== value) count.textContent = value;
      count.hidden = !fresh.length;
      setLabelAttr(button,'title','مركز الإشعارات'); setLabelAttr(button,'aria-label','مركز الإشعارات، '+fresh.length+' غير مقروءة','Notification Center, '+fresh.length+' unread');
    });
  }
  function mount() {
    if (painting) return;
    painting = true;
    try { syncOwner(); mountCircularButton(); scan(); showCircular(); showPopups(); mountStrip(); mountTaskFlags(); renderDialog(); flushSound(); }
    finally { painting = false; }
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(() => { frame = 0; mount(); }); }

  document.addEventListener('pointerdown',unlockAudio,{capture:true,passive:true});
  document.addEventListener('click',unlockAudio,true);
  document.addEventListener('keydown',unlockAudio,true);
  document.addEventListener('click',e => {
    const b = e.target.closest?.('[data-r19-alert-action],[data-r19-alert-open],[data-r19-alert-ack],[data-r19-alert-tab],[data-r19-alert-task],[data-r19-alert-review],[data-r19-alert-procedure],[data-r19-task-urgency],[data-r19-alert-reply],[data-r19-alert-decision],[data-r19-alert-admin-record],[data-r19-alert-purchase],[data-r19-alert-operation]');
    if (!b || b.disabled) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (b.hasAttribute('data-r19-alert-open')) {
      const id = b.dataset.r19AlertOpen;
      if (b.closest('.r19-incoming-popup')) {
        openIncoming(id);
      } else if (!$('r19Alerts')?.open) {
        openIncoming(id);
      } else {
        currentId = id;
        dialogSignature = '';
        renderDialog(true);
      }
    }
    else if (b.hasAttribute('data-r19-alert-ack')) void acknowledge(b.dataset.r19AlertAck);
    else if (b.hasAttribute('data-r19-alert-task')) void openLinkedTask(b.dataset.r19AlertTask);
    else if (b.hasAttribute('data-r19-alert-review')) openLinkedReview(b.dataset.r19AlertReview);
    else if (b.hasAttribute('data-r19-alert-procedure')) openLinkedProcedure(b.dataset.r19AlertProcedure);
    else if (b.hasAttribute('data-r19-alert-reply')) void sendAdminReply(b.dataset.r19AlertReply);
    else if (b.hasAttribute('data-r19-alert-decision')) void openAdminDecisionDetails(b.dataset.r19AlertDecision);
    else if (b.hasAttribute('data-r19-alert-admin-record')) void openAdminReplyRecord(b.dataset.r19AlertAdminRecord);
    else if (b.hasAttribute('data-r19-alert-operation')) {
      P.close('r19Alerts');
      const id=b.dataset.r19AlertOperation;
      if(b.dataset.approval==='1')window.OperationsFinance?.open(id);
      else window.OperationsRequests?.open(id);
    }
    else if (b.hasAttribute('data-r19-alert-purchase')) { P.close('r19Alerts'); window.MoshPurchasing24?.openQueue?.(); }
    else if (b.hasAttribute('data-r19-alert-tab')) { tab = b.dataset.r19AlertTab; currentId = ''; page = 1; renderDialog(true); }
    else if (b.hasAttribute('data-r19-task-urgency')) { const t = task(b.dataset.r19TaskUrgency); setUrgent(t?.id,!isUrgent(t)); }
    else {
      const action = b.dataset.r19AlertAction;
      if (action === 'toggle-strip') return setStripExpanded(!stripExpanded);
      if (action === 'ack-all') void acknowledgeAll(b);
      if (action === 'distribution') void openDistribution(rows().find(n => n.id === currentId));
      if (action === 'customer-package') void openPackage(rows().find(n => n.id === currentId));
      if (action === 'quotation') void openReviewQuote(rows().find(n => n.id === currentId));
      if (action === 'client-approvals') { P.close('r19Alerts'); window.MoshKeyAccountFlow?.open('', true); }
      if (action === 'all') open('all');
      if (action === 'back') { currentId = ''; dialogSignature = ''; renderDialog(true); }
      if (action === 'previous' || action === 'next') { page += action === 'next' ? 1 : -1; renderDialog(true); }
      if (action === 'sound') { const enabled = !options().sound; saveOptions({sound:enabled}); window.MoshPushNotifications?.updatePreferences(enabled); if (enabled) unlockAudio(e); else cancelPendingSound(); renderDialog(true); }
      if (action === 'desktop') void enableDesktop();
      if (action === 'push') {
        const who = identity(), epoch = inboxEpoch;
        const push = window.MoshPushNotifications;
        if (push) void push.toggle(options().sound).then(enabled => {
          if (enabled && who === identity() && epoch === inboxEpoch) { saveOptions({desktop:true}); renderDialog(true); }
        });
      }
    }
  },true);
  document.addEventListener('input',e => { if (e.target.id === 'r19AlertSearch') { query = e.target.value; page = 1; renderDialog(true); } });
  document.addEventListener('change',e => { if (e.target.id === 'r19AlertType') { type = e.target.value; page = 1; renderDialog(true); } });
  ['mosh:saved','mosh:refreshed','mosh:tasks-refreshed','mosh:announcements-refreshed','mosh:announcement-read','mosh:r19-hr-updated','mosh:r24-admin-updated'].forEach(event => document.addEventListener(event,() => { refreshWanted = true; schedule(); }));
  // Layout, preferences and HR capability publication repaint the current inbox.
  // Only the business events above invalidate its server snapshot.
  document.addEventListener('mosh:page-refreshed',repeatCircularsAfterRefresh);
  document.addEventListener('mosh:r19-change',schedule);
  document.addEventListener('mosh:interface-language',() => window.MoshPushNotifications?.updatePreferences(options().sound));
  window.addEventListener('mosh:r19-change',schedule);
  document.addEventListener('mosh:section-enter', e => {
    if (stripExpanded && e.detail?.app !== 'dashboard') setStripExpanded(false);
  });
  ['mosh:session-expired','mosh:logout-complete'].forEach(event => document.addEventListener(event,() => {
    setStripExpanded(false);
    endedDesktopUser = user(); syncDesktopAccount('');
    clearPopups(); clearCirculars(); cancelPendingSound(); clearDesktopNotices(); desktopPermissionRequest = null;
    $('r19CircularNavigation')?.remove();
    acknowledging = false; acknowledgementKeys.clear();
    inboxEpoch++; lastIdentity = ''; inbox = {items:[],_version:0}; loaded = false; loadPending = null; P.close('r19Alerts');
  }));
  function refreshVisibleInbox() {
    if (document.visibilityState !== 'hidden' && Date.now() - lastLoaded >= 1000) void refresh(true);
  }
  document.addEventListener('visibilitychange', () => {
    syncOwner();
    if (document.visibilityState === 'hidden') { scan(); return; }
    showPopups();
    refreshVisibleInbox();
  });
  window.addEventListener('focus', refreshVisibleInbox);
  window.addEventListener('online', () => { if (document.visibilityState !== 'hidden' || desktopEnabled()) void refresh(true); });
  document.addEventListener('close', schedule, true);
  document.addEventListener('toggle', e => {
    if (e.target.tagName === 'DIALOG') placePopup();
  }, true);
  async function openDesktopAlert({id,kind} = {}) {
    const accountId = desktopAccountId(), epoch = inboxEpoch;
    if (!accountId || accountId !== desktopAccount || typeof id !== 'string') return;
    if ((kind === 'prayer' || kind === 'notice') && id.startsWith('prayer:')) {
      document.dispatchEvent(new Event('mosh:desktop-prayer-open'));
    } else if ((kind === 'chat' || kind === 'mail') && id.startsWith('communication:' + kind + ':')) {
      await window.MoshCommunication09?.open(kind);
    } else if (['task','deadline','notice'].includes(kind) && id.startsWith('inbox:')) {
      await refresh(true);
      if (accountId === desktopAccountId() && epoch === inboxEpoch) openIncoming(id.slice('inbox:'.length));
    }
  }
  desktopBridge?.onOpen(event => { void openDesktopAlert(event).catch(() => {}); });
  new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true});
  window.openEmployeeAnnouncements = open;
  window.MoshAlerts19 = {version:'19.1.0',push,refresh,open,openIncoming,mount,unread,rows,pendingAssignments,isRead,acknowledge,canViewTask,notifyLocalReminder,soundEnabled,queueSound,notifyIncoming,desktopEnabled};
  window.MoshTaskFlags19 = {version:'19.0.0',canManage:canManageUrgency,isUrgent,needsRevision,badgesHtml:taskBadges,setUrgent,mount:mountTaskFlags};
  mount();
  setInterval(() => { if (document.visibilityState === 'hidden') scan(); else mount(); },3000);
})();
