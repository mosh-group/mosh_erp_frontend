/* MOSH Task Inbox R19 with server-confirmed return attachments.
 * Files upload through the authenticated application API;
 * the return event, attachment records and chat messages commit together.
 */
(function () {
  'use strict';
  const model=window.MoshReceiptModel49;
  const list=v=>Array.isArray(v)?v:[], text=v=>String(v==null?'':v).trim();
  const esc=v=>text(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const $=id=>document.getElementById(id);
  const depMap={'الإدارة':'admin','الموارد البشرية':'hr','المبيعات':'sales','التسويق':'marketing','النشر':'social','قسم النشر':'social','السوشال ميديا':'social','السوشل ميديا':'social','قسم السوشال ميديا':'social','التصميم':'design','التصوير':'photo','المونتاج':'editing','الترويج':'promotion','اللوجستيات':'logistics','المشتريات':'purchases','المحاسبة':'accounting','المستودعات العامة':'warehouses','المستودعات':'warehouses','MOSH MEDIA':'platform'};
  const busy=new Set(), errors=new Map();
  let homeTab='all',homeOwner='',homeQuery='',manualTab=false;
  let homeCustomer='',listCustomer='';
  let knownNew=null,arrivals=[];
  let cardSignature='',listSignature='',listTab='all',listQuery='',listPage=1,previousFocus=null,refreshError='';
  let refreshing=null,pendingRead=null,lastRefresh=0,retryAt=0;
  let tracking={owner:'',rows:[],loading:false,error:''};
  let completed={owner:'',rows:[],loaded:false,controller:null,refresh:false,error:false};
  let receiptNoticeOwner='';
  const user=()=>window.MoshAuth37?.current?.()||null;
  const canViewCompleted=()=>window.MoshPersonalTask?.completedAvailable?.()===true;
  function canTrackMarketing(){
    const account=user(),auth=window.MoshAuth37;
    if(!account?.employeeId||account.marketingTasksOnly===true||!auth?.canModule?.('marketing','view','work'))return false;
    const manager=typeof getDepartmentManager==='function'?getDepartmentManager('التسويق','work'):null;
    return auth.departmentApp?.()==='marketing'||String(manager?.id||'')===String(account.employeeId);
  }
  const task=id=>list(state.salesTasks).find(t=>String(t.id)===String(id))||null;
  const app=t=>depMap[text(t?.sharedDepartment||t?.department)]||window.MoshAuth37?.departmentApp?.()||'';
  const mine=t=>!!t&&!!user()&&!!window.MoshEmployeeTasks41?.isMine?.(t);
  function allowed(t,action){
    if(!user())return false;
    if(window.MoshSocialSubtask?.marketingAssignment?.(t,action))return true;
    if(['view','details','status'].includes(action)&&window.MoshPersonalTask?.owns?.(t))return true;
    const module=app(t);
    return !!module&&!!window.MoshAuth37?.canModule?.(module,action,'work');
  }
  function myRows(){
    if(!user())return [];
    const tasks=list(state.salesTasks);
    const assigned=window.MoshEmployeeTasks41?.filterMine?.(tasks)??tasks.filter(mine);
    return assigned.filter(t=>['new','active','opinion','review'].includes(model.category(t)));
  }
  // The work timer still uses the receipt cycle (new/active/review). The inbox
  // distinguishes a new assignment from another visit to the same employee.
  function inboxTab(t){
    const tab=window.MoshTaskFollowUp?.category?.(t)||model.category(t);
    return tab==='new'&&t.returnedForRevision?'returned':tab;
  }
  const allRows=g=>[...g.new,...g.active,...g.returned,...g.opinion,...g.review];
  function showOpinions(g){
    const id=user()?.employeeId;
    return g.opinion.length>0||!!id&&typeof effectiveDepartmentManagers==='function'&&
      Object.values(effectiveDepartmentManagers('work')).some(manager=>String(manager)===String(id));
  }
  function groups(){
    const sorted=model.group(myRows()),g={new:[],active:[],returned:[],opinion:[],review:[]};
    const seen=new Set();
    for(const t of [...sorted.new,...sorted.active,...list(sorted.opinion),...sorted.review]){
      const tab=inboxTab(t);
      if(!g[tab]||seen.has(String(t.id)))continue;
      seen.add(String(t.id));
      g[tab].push(t);
    }
    // A previous worker gets a read-only summary, never the recipient's copy.
    if(user())for(const t of list(window.MoshTaskFollowUp?.waiting?.())){
      if(!t?.followUpWaiting||!t.id||seen.has(String(t.id)))continue;
      seen.add(String(t.id));
      g.review.push(t);
    }
    return g;
  }
  function fmtDate(value){if(!value)return '—';const d=new Date(value);return Number.isFinite(d.getTime())?d.toLocaleString((window.MoshLanguage?.locale('ar-SY') ?? 'ar-SY'),{year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}):text(value);}
  function setStatusError(id,value){if(value)errors.set(String(id),value);else errors.delete(String(id));}
  function finishMessage(t){
    if(t?.customerPackageId&&t.status==='completed')return window.MoshLanguage?.uiPlain(window.MoshLanguage.uiCaption('اكتملت المهمة واحتُسبت ضمن الباقة.','Task completed and counted toward the package.'))??'اكتملت المهمة واحتُسبت ضمن الباقة.';
    if(t?.status==='completed'&&(t.socialFlow?.stage==='publishing'||window.MoshPersonalTask?.isPublishing?.(t)))return window.MoshLanguage?.uiCaption('تم إنهاء مهمة النشر.','Publishing task completed.')??'تم إنهاء مهمة النشر.';
    if(t?.pricingStatus==='pending')return 'المهمة بانتظار اعتماد السعر من المدير التنفيذي.';
    if(t?.outcome==='follow_up'||(t?.department==='المهمات'&&t.employeeState==='finished'))return 'تم إنهاء المهمة وإرسالها إلى المهمات للمتابعة.';
    if(t?.status==='awaiting_invoice')return 'تم إنهاء المهمة. بانتظار الفوترة.';
    if(t?.employeeState==='finished'&&t.status==='in_progress')return 'تم إنهاء المهمة في القسم الحالي.';
    if(t?.employeeState==='finished'||t?.status==='completed')return 'تم إنهاء المهمة.';
    if(t?.employeeState==='submitted')return t.reviewManager
      ? `تم إرسال المهمة إلى ${t.reviewManager} للاعتماد.`
      : 'تم إرسال المهمة لمراجعة مدير القسم.';
    return '';
  }
  function cyclePanel(t){
    const evs=model.events(t),cycle=model.currentCycle(t),reason=model.reason(t);
    const revision=t.socialFlow?.revisionNote;
    const returned=revision?'<div class="mr49-return-note"><b>'+mark('التعديل المطلوب','Requested changes')+'</b><p dir="auto" data-mosh-record>'+esc(revision)+'</p></div>':
      t.returnedForRevision?'<div class="mr49-return-note"><b><span data-mosh-language-label="↩ Returned by Manager"><span data-mosh-arabic-source>↩ مُعادة من المدير</span></span>'+(model.category(t)==='new'?' — يلزم استلامها مجدداً':'')+'</b><p>'+esc(reason||'تعديلات مطلوبة. راجع ملاحظات المدير في سجل المهمة.')+'</p></div>':'';
    const labels={return:'إعادة من المدير',receive:'تم استلام المهمة',start:'بدء التنفيذ',pause:'إيقاف مؤقت',submit:t.socialFlow?.stage==='publishing'?'إنهاء النشر':'إرسال للمراجعة'};
    const rows=evs.map(e=>'<li><div><b>'+labels[e.kind]+'</b><span>'+esc(e.message.by||'')+'</span></div><time>'+esc(fmtDate(e.message.time))+'</time>'+(e.kind==='return'?'<p>'+esc(text(e.message.text).split('المطلوب تعديله:').slice(1).join('المطلوب تعديله:').trim())+'</p>':'')+'</li>').join('');
    return returned+'<div class="mr49-cycle-hint"><span data-mosh-language-label="Receiving cycle"><span data-mosh-arabic-source>دورة الاستلام</span></span> '+cycle.number+' <span data-mosh-language-label="· Acknowledging receipt does not start the work timer."><span data-mosh-arabic-source>· الاستلام لا يبدأ مؤقّت التنفيذ.</span></span></div>'+(evs.length?'<details class="mr49-history"><summary><span data-mosh-language-label="Receiving and alteration log"><span data-mosh-arabic-source>سجل الاستلام والتعديلات (</span></span>'+evs.length+')</summary><ol>'+rows+'</ol><small><span data-mosh-language-label="Times and names reflect the values saved by the server. The task&#39;s previous history is also retained."><span data-mosh-arabic-source>الأوقات والأسماء المعروضة هي القيم المحفوظة التي أعادها الخادم. السجل السابق للمهمة محفوظ أيضاً.</span></span></small></details>':'');
  }
  function actionHtml(t){
    if(t.followUpWaiting||window.MoshTaskFollowUp?.decision?.(t))return '';
    const id=String(t.id), group=model.category(t), st=text(t.employeeState)||'new';
    if(group==='opinion')return '';
    const social=window.MoshSocialSubtask;
    const transfer=social?.button?.(t,'emp48-btn primary')||'';
    if(social?.handoffOnly(t))return transfer;
    const clientFlow=transfer+(window.MoshKeyAccountFlow?.button(t,'emp48-btn')||'');
    if(transfer&&social.marketingAssignment?.(t)&&!allowed(t,'status'))return clientFlow;
    let html='';
    if(t.keyAccountFlow?.status==='pending') html='<p class="emp48-wait">'+(window.MoshLanguage?.markup('بانتظار موافقة العميل','Awaiting Client Approval')??'بانتظار موافقة العميل')+'</p>';
    else if(!mine(t)) html='<p class="emp48-note warn"><span data-mosh-language-label="Only the assigned employee can perform this task."><span data-mosh-arabic-source>تنفيذ المهمة متاح للموظف المسندة إليه فقط.</span></span></p>';
    else if(!allowed(t,'status'))html='<p class="emp48-note warn"><span data-mosh-language-label="This account cannot change the status."><span data-mosh-arabic-source>صلاحية تغيير الحالة غير مفعّلة لهذا الحساب.</span></span></p>';
    else if(t.status!=='in_progress')html='<p class="emp48-note"><span data-mosh-language-label="This task is currently unavailable."><span data-mosh-arabic-source>المهمة ليست متاحة للتنفيذ حالياً.</span></span></p>';
    else if(busy.has(id)) html='<p class="emp48-note" role="status"><span data-mosh-language-label="Saving to the server…"><span data-mosh-arabic-source>جارٍ الحفظ على الخادم…</span></span></p>';
    else if(group==='new')html='<button type="button" class="emp48-btn primary" data-emp48-action="receive">'+receiptCaption(t)+'</button>';
    else if(group==='review')html='<p class="emp48-wait"><span data-mosh-language-label="Awaiting a response. Returned work will appear under Returned for follow-up."><span data-mosh-arabic-source>بانتظار الرد. إذا أُعيدت لك ستظهر ضمن «معادة للمتابعة».</span></span></p>';
    else if(group==='active') {
      const reviewOnly=window.MoshTaskFollowUp?.requiresReview?.(t)||social?.pending(t);
      const finishLabel=reviewOnly?'':needsMarketingApproval(t)?mark('إنهاء أو إرسال للنشر','Finish or send for publishing'):mark('إنهاء المهمة','Finish Task');
      const finish='<button type="button" class="emp48-btn finish" data-emp48-action="finish">'+finishLabel+'</button>';
      if(st==='working')html='<button type="button" class="emp48-btn pause" data-emp48-action="pause"><span data-mosh-language-label="Pause"><span data-mosh-arabic-source>إيقاف مؤقت</span></span></button>'+(reviewOnly?'':finish);
      else {
        const first=model.label(t).includes('بانتظار البدء');
        html='<button type="button" class="emp48-btn primary" data-emp48-action="start">'+(first?'بدء المهمة':'استئناف المهمة')+'</button>';
        if(!reviewOnly&&st==='paused'&&!first)html+=finish;
      }
    } else html='<p class="emp48-note"><span data-mosh-language-label="This task&#39;s work phase has ended."><span data-mosh-arabic-source>انتهت مرحلة تنفيذ هذه المهمة.</span></span></p>';
    const error=errors.get(id);
    return (error?'<div class="mr49-error" role="alert">'+esc(error)+'</div>':'')+html+clientFlow;
  }
  function receiptCaption(t){
    const label=window.MoshTaskFollowUp?.receiptLabel?.(t)||'استلام المهمة';
    return window.MoshLanguage?.markup(label,label==='استلام التعديل'?'Receive revision':'Receive task')??esc(label);
  }
  function validateOwn(t){
    if(model.category(t)==='opinion')throw new Error('هذه المهمة للاطلاع وإبداء الرأي فقط.');
    if(t.followUpWaiting||window.MoshTaskFollowUp?.decision?.(t))throw new Error('هذه المهمة بانتظار المراجعة.');
    if(!mine(t)||!allowed(t,'view')||!allowed(t,'details')||!allowed(t,'status'))throw new Error('لا تملك صلاحية تنفيذ هذه المهمة.');
    if(t.status!=='in_progress')throw new Error('حالة المهمة تغيّرت؛ حدّث قائمة المهام.');
  }
  function nextReceiptAction(t){
    if(t?.followUpWaiting||window.MoshTaskFollowUp?.decision?.(t))return '';
    if(window.MoshSocialSubtask?.handoffOnly(t))return '';
    if(!mine(t)||t.status!=='in_progress'||t.keyAccountFlow?.status==='pending'||
       !['view','details','status'].every(action=>allowed(t,action)))return '';
    const category=model.category(t);
    if(category==='new')return 'receive';
    const awaitingStart=t.employeeState==='received'||
      (t.employeeState==='paused'&&model.label(t).includes('بانتظار البدء'));
    return category==='active'&&awaitingStart?'start':'';
  }
  // Standalone Marketing work has two exits. Only completion without publishing
  // submits the existing manager review. Publishing uses a separate, confirmed handoff.
  function needsMarketingApproval(t){
    return !!(t?.department==='التسويق'&&t.status==='in_progress'&&['working','paused'].includes(t.employeeState)
      &&t.assigneeId&&!t.deletedAt&&!t.archivedAt&&!t.pendingManagerDistribution
      &&!t.sharedDistributionRoot&&!t.sharedDistributionChild&&!t.sharedTeamContainer&&!t.sharedRootTaskId
      &&!t.parentTaskId&&!t.customerPackageId&&!t.socialFlow&&!t.socialMediaTask&&!t.legacySocialStage
      &&!['pending','approved'].includes(t.keyAccountFlow?.status)&&t.origin!=='personal-task'&&!t.purchaseExecutiveReview
      &&!['shared','shared_team'].includes(t.assignmentMode)&&t.sharedNodeType!=='team'
      &&!t.followUpWaiting&&!t.followUp?.requiresReview&&!['review','final','changes','published'].includes(t.followUp?.stage)
      &&!(typeof isLegacyAccountingPackage==='function'&&isLegacyAccountingPackage(t)));
  }
  async function chooseMarketingIntent(t){
    const U=window.Mosh34,id='marketingSubmitIntent';
    if(!U||$(id)?.open||!needsMarketingApproval(t))return null;
    const session=U.snapshot(),version=t._version,taskId=t.id,assignee=t.assigneeId;
    const caption=(ar,en)=>window.MoshLanguage?.uiCaption(ar,en)??ar;
    const d=U.dialog(id,caption('إنهاء أو إرسال للنشر','Finish or send for publishing'),
      '<h3 data-mosh-record dir="auto">'+esc(t.title)+'</h3><bdi dir="ltr">'+esc(t.taskNo||t.number||taskId)+'</bdi>'+
      '<p>'+mark('هل تحتاج المهمة إلى نشر؟','Does this task need publishing?')+'</p>'+
      '<div class="r34-grid"><button type="button" class="r34-btn primary" data-intent="publish">'+
      mark('إرسال مباشر للنشر','Send directly to Publishing')+'</button>'+
      '<button type="button" class="r34-btn" data-intent="finish">'+
      mark('إرسال للمدير للإنهاء دون نشر','Send to manager to finish without publishing')+'</button></div>'+
      '<footer class="r34-actions">'+U.B(caption('إلغاء','Cancel'),'close',id)+'</footer>');
    const intent=await new Promise(resolve=>{
      let choice=null;
      d.addEventListener('close',()=>resolve(choice),{once:true});
      for(const button of d.querySelectorAll('[data-intent]'))button.addEventListener('click',()=>{
        if(!d.open)return;
        choice=button.dataset.intent;
        U.close(id);
      });
    });
    if(!intent)return null;
    if(intent==='publish'){
      // Opening the recipient picker must not submit the task or stop its timer.
      const fresh=task(taskId);
      try{U.guard(session);}catch{return null;}
      if(!needsMarketingApproval(fresh)||fresh.assigneeId!==assignee||fresh._version!==version||
         busy.has(String(taskId))||window.MoshApi?.workdeskUncertain?.()||!window.MoshTaskFollowUp?.openPublishing){
        window.MoshUI19?.toast?.('تعذّر فتح التحويل. حدّث المهمة وأعد المحاولة.','Refresh the task and try again.');
        return null;
      }
      window.MoshTaskFollowUp.openPublishing(fresh);
      return null;
    }
    // The timer keeps running while the dialog is open. Check its recipient
    // and version at the moment the queued transaction is built.
    return fresh=>{
      U.guard(session);
      if(!needsMarketingApproval(fresh)||fresh.id!==taskId||fresh.assigneeId!==assignee||fresh._version!==version)
        throw new Error('تغيّرت المهمة. حدّث قائمة المهام وأعد الإرسال.');
      return intent;
    };
  }
  async function perform(kind,id){
    id=String(id);if(busy.has(id))return false;
    const t=task(id);if(!t)return false;
    const sourceDepartment=t.department;
    const action=kind==='finish'?'submit':kind;
    if(action==='submit'&&window.MoshTaskFollowUp?.requiresReview?.(t))return false;
    if(window.MoshSocialSubtask?.pending(t)&&(action==='submit'||window.MoshSocialSubtask.handoffOnly(t))){
      void window.MoshSocialSubtask.open(id);
      return false;
    }
    let detail='';
    let saved;
    try{
      validateOwn(t);
      let intent;
      if(action==='submit'&&needsMarketingApproval(t)){
        intent=await chooseMarketingIntent(t);
        if(!intent||busy.has(id))return false;
      }else if(action==='submit'&&!confirm(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('تأكيد إنهاء تنفيذ المهمة؟'))??(window.MoshLanguage.uiCaption('تأكيد إنهاء تنفيذ المهمة؟',"Finish this task?")))):(window.MoshLanguage?.english('تأكيد إنهاء تنفيذ المهمة؟') ?? 'تأكيد إنهاء تنفيذ المهمة؟')))))return false;
      if(action==='pause'){const answer=prompt(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('سبب الإيقاف المؤقت (اختياري):'))??(window.MoshLanguage.uiCaption('سبب الإيقاف المؤقت (اختياري):',"Reason for pausing (optional):")))):(window.MoshLanguage?.english('سبب الإيقاف المؤقت (اختياري):') ?? 'سبب الإيقاف المؤقت (اختياري):'))),'');if(answer===null)return false;detail=text(answer);}
      busy.add(id);setStatusError(id,'');window.MoshTaskWorkspace08?.schedule();window.MoshEmployeeTaskWorkflow48?.render?.(true);
      saved=await MoshApi.commitTask(id, fresh=>{
        validateOwn(fresh);
        const category=model.category(fresh),st=text(fresh.employeeState)||'new',patch={};
        if(action==='receive'){
          if(category!=='new')throw new Error('تم استلام هذه الدورة مسبقاً.');
          // First delivery changes state. A return uses its persisted receipt event,
          // without an unsupported paused -> received server transition.
          if(st==='new')patch.employeeState='received';
        }else if(action==='start'){
          if(category==='new')throw new Error('اضغط «تم استلام المهمة» قبل بدء التنفيذ.');
          if(category!=='active'||!['received','paused'].includes(st))throw new Error('المهمة ليست بانتظار البدء.');
          patch.employeeState='working';
        }else if(action==='pause'){
          if(category!=='active'||st!=='working')throw new Error('المهمة ليست قيد التنفيذ.');
          patch.employeeState='paused';
        }else if(action==='submit'){
          if(window.MoshTaskFollowUp?.requiresReview?.(fresh))throw new Error('أرسل العمل لطالب التنفيذ للمراجعة أولاً.');
          if(category!=='active'||!['working','paused'].includes(st))throw new Error('ابدأ تنفيذ المهمة قبل إرسالها للمراجعة.');
          if(model.label(fresh).includes('بانتظار البدء'))throw new Error('هذه الدورة مستلمة ولم يبدأ تنفيذها بعد.');
          patch.employeeState='submitted';patch.returnedForRevision=false;
          if(intent)patch.marketingApprovalIntent=intent(fresh);
          patch.reviewManager=fresh.socialFlow?.stage!=='publishing'&&typeof getDirectManagerName==='function'?getDirectManagerName(fresh.assignee,fresh.department):'';
        }else throw new Error('إجراء غير معروف.');
        patch.workChat=[...list(fresh.workChat),model.message(action,fresh,user()?.name||user()?.username,detail)];
        return patch;
      });
      if(action==='submit')window.MoshUI19?.toast?.(finishMessage(saved)||'تم حفظ إجراء المهمة.');
      return true;
    }catch(error){
      setStatusError(id,error.status===409?'تغيّرت المهمة على الخادم. أغلقها وحدّث المهام قبل المحاولة مجدداً.':error.message||'تعذر حفظ الإجراء. لم يتم تأكيد أي تغيير.');
      return false;
    }finally{
      busy.delete(id);window.MoshTaskWorkspace08?.schedule();cardSignature='';listSignature='';renderHome();renderList();
      const overlay=window.MoshEmployeeTaskOverlay47;
      if(String(overlay?.current?.()?.id||'')===id){
        if(saved&&action==='submit'&&(saved.department!==sourceDepartment||saved.status!=='in_progress'))overlay.close();
        else {overlay.open(id);setTimeout(()=>window.MoshEmployeeTaskWorkflow48?.render?.(true),0);}
      }
    }
  }
  function canReturn(t){
    if(!t||!user()||t.status!=='in_progress'||t.employeeState!=='submitted'||!text(t.assignee))return false;
    if(window.MoshTaskFollowUp?.requiresReview?.(t))return false;
    if(t.purchaseExecutiveReview)return t.canReviewPurchaseTask===true;
    return allowed(t,'approve')&&allowed(t,'view');
  }
  const RETURN_FILE_LIMIT=5; // Existing count limit; size validation is shared with task attachments.
  let returnFiles=[],returnDraftId='',returnOwner='',returnCommitted=false,returnAttempt=null;
  const returnUid=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);
  function returnFileIssue(file){
    if(!file||!file.name)return 'الملف غير صالح.';
    if((Number(file.size)||0)<=0)return 'الملف فارغ.';
    if(typeof validateTaskAttachmentFile!=='function')return 'تعذر التحقق من نوع المرفق.';
    return validateTaskAttachmentFile(file);
  }
  function returnSnapshot(d){
    return JSON.stringify(Array.from(d.querySelectorAll('input:not([type=search]),textarea,select,[contenteditable=true]')).map(el=>[el.name||el.id,el.type==='checkbox'||el.type==='radio'?el.checked:el.type==='file'?Array.from(el.files||[]).map(f=>[f.name,f.size]):el.value??el.textContent]));
  }
  function returnLabel(text,english){return window.MoshLanguage?.markup(text,english)??esc(text);}
  function returnCaption(box,message,english){if(!box)return;if(window.MoshLanguage)window.MoshLanguage.setText(box,message||'',english);else box.textContent=message||'';}
  function returnError(message,english){const box=$('mr49ReturnError');if(box){returnCaption(box,message,english);box.hidden=!message;}}
  function returnProgress(message,english){const box=$('mr49ReturnProgress');if(box){returnCaption(box,message,english);box.hidden=!message;}}
  function fileSize(bytes){return typeof formatAttachmentSize==='function'?formatAttachmentSize(bytes):(Number(bytes)/1024/1024).toFixed(1)+' MB';}
  function renderReturnFiles(){
    const d=$('mr49ReturnDialog'),box=$('mr49ReturnFileList');if(!d||!box)return;
    const locked=busy.has(d.dataset.taskId)||!!returnAttempt?.uncertain,t=task(d.dataset.taskId),canAttach=!!t&&allowed(t,'attachments');
    box.innerHTML=returnFiles.length?returnFiles.map(entry=>'<li><div><b>'+esc(entry.file.name)+'</b><small>'+esc(fileSize(entry.file.size))+' · '+returnLabel(entry.uploadedKey?'جاهز للإرسال مع الإعادة':entry.uploading?'جارٍ رفع الملف…':'بانتظار الإرسال')+'</small></div><button type="button" data-mr49-return-remove="'+esc(entry.id)+'" '+(locked?'disabled':'')+' aria-label="إزالة '+esc(entry.file.name)+'"'+(window.MoshLanguage?.translatedAttributes('aria-label','إزالة '+entry.file.name,'إزالة '+entry.file.name,'Remove '+entry.file.name)??'')+'>'+returnLabel('إزالة')+'</button></li>').join(''):'<li class="mr49-return-files-empty"><span data-mosh-language-label="No attachments selected."><span data-mosh-arabic-source>لا توجد مرفقات محددة.</span></span></li>';
    const marker=$('mr49ReturnFileState');if(marker)marker.value=JSON.stringify(returnFiles.map(entry=>[entry.id,entry.file.name,entry.file.size]));
    const count=$('mr49ReturnFileCount');if(count)count.textContent=returnFiles.length+' / '+RETURN_FILE_LIMIT;
    const pick=$('mr49ReturnFilePick');if(pick)pick.disabled=locked||!canAttach||returnFiles.length>=RETURN_FILE_LIMIT;
    const input=$('mr49ReturnFiles');if(input)input.disabled=locked||!canAttach;
    const note=$('mr49ReturnFilePermission');if(note)note.hidden=canAttach;
  }
  function addReturnFiles(files){
    const d=$('mr49ReturnDialog'),t=task(d?.dataset.taskId);
    if(!d?.open||busy.has(d.dataset.taskId)||returnAttempt?.uncertain)return false;
    if(!canReturn(t)||String(user()?.id||'')!==returnOwner||!allowed(t,'attachments')){returnError('لا تملك صلاحية إضافة مرفقات إلى إعادة هذه المهمة.');return false;}
    // Different folders can contain different files with identical names, sizes and timestamps.
    const seen=new Set(returnFiles.map(entry=>entry.file));
    const selected=Array.from(files||[]).filter(file=>{if(seen.has(file))return false;seen.add(file);return true;});
    if(returnFiles.length+selected.length>RETURN_FILE_LIMIT){returnError('يمكن إرفاق 5 ملفات كحد أقصى مع الإعادة. لديك '+returnFiles.length+' مرفقات محددة.','You can attach up to 5 files to a returned task. Selected: '+returnFiles.length+'.');return false;}
    const errors=selected.map(file=>{const issue=returnFileIssue(file);return issue?(file.name||'مرفق')+': '+issue:'';}).filter(Boolean);
    if(errors.length){returnError(errors.join('\n'));return false;}
    selected.forEach(file=>returnFiles.push({id:returnUid(),file,uploadedKey:'',uploadKey:'',uploadAttempted:false,uploading:false}));
    returnError('');renderReturnFiles();return true;
  }
  function releaseReturnFiles(entries){
    // Remove only binaries uploaded for this unsent draft. The file endpoint
    // protects binaries referenced by a confirmed task record.
    if(returnCommitted)return;
    const cleanupOwner=returnOwner;
    const referenced=key=>list(state.salesTasks).some(t=>list(t.attachments).some(a=>a.key===key)||list(t.workChat).some(m=>m.attachmentKey===key));
    for(const entry of entries){
      // A lost task acknowledgement may already have linked these files. Keep
      // them until the same return event is resolved, even if the dialog closes.
      if(returnAttempt?.uncertain&&returnAttempt.selected.includes(entry))continue;
      const key=entry.uploadedKey||entry.uploadKey;
      if(!entry.uploadAttempted||!key||returnOwner!==String(user()?.id||'')||referenced(key)||!window.MoshApi?.request)continue;
      // DELETE refuses linked files; do not queue a future linked-file removal.
      Promise.resolve().then(async()=>{
        if(cleanupOwner!==String(user()?.id||''))return;
        if(!entry.uploadedKey){
          const saved=await MoshApi.request('/files/'+encodeURIComponent(key));
          if(!saved||String(saved.key)!==key||saved.name!==entry.file.name||Number(saved.size)!==Number(entry.file.size))return;
        }
        if(cleanupOwner!==String(user()?.id||''))return;
        await MoshApi.request('/files/'+encodeURIComponent(key),{method:'DELETE'});
      }).catch(()=>{});
    }
  }
  function closeReturn(){
    const d=$('mr49ReturnDialog');if(!d||busy.has(d.dataset.taskId))return;
    if(window.MoshPreview19?.close){MoshPreview19.close(d.id);return;}
    const dirty=text($('mr49ReturnReason')?.value)||returnFiles.length;
    if(dirty&&!confirm(((window.MoshLanguage?window.MoshLanguage.uiPlain(((window.MoshLanguage?.english('الخروج دون إرسال سبب الإعادة والمرفقات المحددة؟'))??(window.MoshLanguage.uiCaption('الخروج دون إرسال سبب الإعادة والمرفقات المحددة؟',"Leave without sending the return reason and selected attachments?")))):(window.MoshLanguage?.english('الخروج دون إرسال سبب الإعادة والمرفقات المحددة؟') ?? 'الخروج دون إرسال سبب الإعادة والمرفقات المحددة؟')))))return;
    d.close();
  }
  function setReturnBusy(locked){
    const d=$('mr49ReturnDialog');if(!d)return;
    d.setAttribute('aria-busy',String(locked));
    $('mr49ReturnSave').disabled=locked;$('mr49ReturnReason').disabled=locked||!!returnAttempt?.uncertain;
    d.querySelectorAll('[data-mr49-return-close]').forEach(button=>{button.disabled=locked;});
    if(!locked)(window.MoshLanguage?window.MoshLanguage.writeUiText($('mr49ReturnSave'),((returnAttempt?.uncertain)?(window.MoshLanguage.uiCaption('التحقق وإعادة المحاولة',"Check and Try Again")):(window.MoshLanguage.uiCaption('إعادة للموظف',"Return to Employee"))),"textContent"):($('mr49ReturnSave').textContent=returnAttempt?.uncertain?'التحقق وإعادة المحاولة':'إعادة للموظف'));
    renderReturnFiles();
  }
  function ensureReturn(){
    let d=$('mr49ReturnDialog');if(d)return d;
    d=document.createElement('dialog');d.id='mr49ReturnDialog';d.className='mr49-dialog';d.dir='rtl';
    d.innerHTML='<form id="mr49ReturnForm"><header><div><small><span data-mosh-language-label="Department Manager Review"><span data-mosh-arabic-source>مراجعة مدير القسم</span></span></small><h3><span data-mosh-language-label="Return the Task to the Employee"><span data-mosh-arabic-source>إعادة المهمة للموظف</span></span></h3></div><button type="button" data-mr49-return-close aria-label="إغلاق" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;إغلاق&quot;,&quot;Close&quot;]}">×</button></header><div class="mr49-dialog-content"><p id="mr49ReturnMeta"></p><label for="mr49ReturnReason"><span data-mosh-language-label="What needs to change?"><span data-mosh-arabic-source>ما المطلوب تعديله؟</span></span> <b>*</b></label><textarea id="mr49ReturnReason" rows="5" required maxlength="2000" placeholder="اكتب التعديلات المطلوبة بوضوح…" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;اكتب التعديلات المطلوبة بوضوح…&quot;,&quot;Describe the requested changes clearly…&quot;]}"></textarea><section class="mr49-return-files"><div class="mr49-return-files-head"><div><b><span data-mosh-language-label="Return Attachments"><span data-mosh-arabic-source>مرفقات الإعادة</span></span></b><span id="mr49ReturnFileCount">0 / 5</span></div><button type="button" id="mr49ReturnFilePick"><span data-mosh-language-label="+ Add Attachments"><span data-mosh-arabic-source>+ إضافة مرفقات</span></span></button></div><p class="mr49-return-files-help"><span data-mosh-language-label="Images, video, audio, documents, and design files · Up to 5 files. There is no 25 MB cap. The actual limit depends on the server."><span data-mosh-arabic-source>صور، فيديو، صوت، مستندات وملفات تصميم · حتى 5 ملفات. لا سقف 25 ميغابايت؛ السعة الفعلية بحسب الخادم.</span></span></p><input id="mr49ReturnFiles" type="file" multiple hidden><input id="mr49ReturnFileState" type="hidden" value="[]"><ul id="mr49ReturnFileList"></ul><p id="mr49ReturnFilePermission" class="mr49-help" hidden><span data-mosh-language-label="This account cannot add attachments."><span data-mosh-arabic-source>صلاحية إضافة المرفقات غير مفعّلة لهذا الحساب.</span></span></p></section><p class="mr49-help"><span data-mosh-language-label="The task returns to New Tasks and the employee must acknowledge it again. The attachments and return reason appear in the task chat. Previous work history is retained."><span data-mosh-arabic-source>سترجع إلى «مهام جديدة»، وعلى الموظف تأكيد استلامها مجدداً. ستظهر المرفقات مع سبب الإعادة في محادثة المهمة، ويبقى سجل التنفيذ السابق محفوظاً.</span></span></p><p id="mr49ReturnProgress" class="mr49-return-progress" role="status" aria-live="polite" hidden></p><p id="mr49ReturnError" class="mr49-error" role="alert" hidden></p></div><footer><button type="button" data-mr49-return-close><span data-mosh-language-label="Cancel"><span data-mosh-arabic-source>إلغاء</span></span></button><button class="mr49-primary" type="submit" id="mr49ReturnSave"><span data-mosh-language-label="Return to Employee"><span data-mosh-arabic-source>إعادة للموظف</span></span></button></footer></form>';
    document.body.appendChild(d);
    d.querySelector('form').addEventListener('submit',saveReturn);
    $('mr49ReturnFilePick').addEventListener('click',()=>{if(!busy.has(d.dataset.taskId)&&!returnAttempt?.uncertain)$('mr49ReturnFiles').click();});
    $('mr49ReturnFiles').addEventListener('change',e=>{addReturnFiles(e.target.files);e.target.value='';});
    $('mr49ReturnFileList').addEventListener('click',e=>{
      const button=e.target.closest('[data-mr49-return-remove]');if(!button||busy.has(d.dataset.taskId)||returnAttempt?.uncertain)return;
      e.preventDefault();const entry=returnFiles.find(x=>x.id===button.dataset.mr49ReturnRemove);if(!entry)return;
      returnFiles=returnFiles.filter(x=>x!==entry);releaseReturnFiles([entry]);renderReturnFiles();returnError('');
    });
    d.addEventListener('cancel',e=>{e.preventDefault();if(!busy.has(d.dataset.taskId))closeReturn();});
    d.addEventListener('close',()=>{
      if(d.open)return; // A queued close event must not erase a newly opened draft.
      if(returnAttempt?.uncertain&&returnOwner===String(user()?.id||'')){
        // Keep the immutable draft in memory. The next return action resumes
        // verification before allowing a different return to be prepared.
        d._r19TrackDirty=false;return;
      }
      if(!returnCommitted)releaseReturnFiles(returnFiles);
      returnFiles=[];returnOwner='';returnDraftId='';returnCommitted=false;returnAttempt=null;d._r19TrackDirty=false;
      $('mr49ReturnFiles').value='';renderReturnFiles();
    });
    return d;
  }
  function requestReturn(id,containerId,department){
    if(returnAttempt?.uncertain){
      if(returnOwner===String(user()?.id||'')){
        const pending=ensureReturn();$('mr49ReturnReason').value=returnAttempt.reason;
        pending._r19TrackDirty=true;setReturnBusy(false);
        returnError('لم يصل تأكيد الإعادة السابقة. تحقق من نتيجتها قبل تجهيز إعادة أخرى. السبب والمرفقات محفوظة في هذا النموذج.');
        if(!pending.open)pending.showModal();$('mr49ReturnSave').focus();return true;
      }
      // Never expose a previous account's pending draft to another identity.
      returnFiles=[];returnDraftId='';returnOwner='';returnCommitted=false;returnAttempt=null;
      const previous=$('mr49ReturnDialog');if(previous?.open){previous._r19TrackDirty=false;previous._r19AfterSave=null;previous.close();}
    }
    const t=task(id);if(!canReturn(t)){if(typeof toast==='function')toast('هذه المهمة ليست بانتظار مراجعتك أو لا تملك صلاحية اعتمادها.',true);return false;}
    const d=ensureReturn();
    if(d.open&&String(d.dataset.taskId)===String(id)){$('mr49ReturnReason').focus();return true;}
    if(d.open&&busy.has(d.dataset.taskId))return false;
    const show=()=>{
      if(returnFiles.length)releaseReturnFiles(returnFiles);
      returnFiles=[];returnDraftId=returnUid();returnOwner=String(user()?.id||'');returnCommitted=false;returnAttempt=null;
      d.dataset.taskId=String(id);d.dataset.container=containerId||'';d.dataset.department=department||t.department||'';
      returnCaption($('mr49ReturnMeta'),(t.title||'مهمة')+' · '+(t.customer||'')+' · الموظف: '+t.assignee,(t.title||'Task')+' · '+(t.customer||'')+' · Employee: '+t.assignee);
      $('mr49ReturnReason').value='';$('mr49ReturnFiles').value='';returnError('');returnProgress('');setReturnBusy(false);
      d._r19TrackDirty=true;d._r19Initial=returnSnapshot(d);
      if(!d.open)d.showModal();$('mr49ReturnReason').focus();
    };
    if(d.open&&window.MoshPreview19?.guard)MoshPreview19.guard(d,show);else show();return true;
  }
  function returnTarget(t){
    const cycle=model.currentCycle(t);
    return JSON.stringify([String(t?.id||''),text(t?.assignee),text(t?.assigneeId),text(t?.department),text(t?.sharedDepartment),String(cycle.key||''),Number(cycle.number||0)]);
  }
  function sameReturnIdentity(attempt){return returnAttempt===attempt&&returnDraftId===attempt.draft&&returnOwner===attempt.owner&&String(user()?.id||'')===attempt.owner;}
  function matchingReturn(t,attempt){
    if(!t||!attempt.message)return 'absent';
    const events=list(t.workChat).filter(message=>String(message.id)===attempt.message.id);
    if(!events.length)return 'absent';
    if(events.length!==1)return 'conflict';
    const found=events[0],keys=value=>list(value).map(String).sort().join('\n');
    // Server timestamps/other task state may have advanced since this return.
    // The stable event and its original body/attachment keys identify the action.
    return text(found.text)===text(attempt.message.text)&&keys(found.attachmentKeys)===keys(attempt.message.attachmentKeys)?'confirmed':'conflict';
  }
  async function verifyReturn(attempt){
    if(!sameReturnIdentity(attempt))throw new Error('تغير حساب المراجعة. افتح المهمة من الحساب المختص.');
    let fresh=null,detailsVerified=false;
    try{
      if(typeof MoshApi.refreshTaskDetails==='function'){
        fresh=await MoshApi.refreshTaskDetails(attempt.id);
        detailsVerified=!!fresh&&typeof fresh==='object'&&String(fresh.id)===attempt.id;
      }
    }catch(error){
      if([401,403,404,419].includes(error?.status))throw error;
      // The existing timing-only refresh rejects a changed task version. Read
      // that version directly, then reconcile through the safe task refresh.
    }
    if(!detailsVerified)fresh=await MoshApi.request('/tasks/'+encodeURIComponent(attempt.id));
    if(!sameReturnIdentity(attempt))throw new Error('تغير حساب المراجعة. افتح المهمة من الحساب المختص.');
    if(!fresh||String(fresh.id)!==attempt.id||!Number.isFinite(Number(fresh._version)))throw new Error('تعذر التحقق من آخر بيانات المهمة. أعد المحاولة.');
    const outcome=matchingReturn(fresh,attempt);
    if(outcome==='conflict')throw Object.assign(new Error('وجد النظام حدث الإعادة نفسه ببيانات مختلفة. راجع سجل المهمة قبل المتابعة.'),{returnConflict:true});
    let synced=detailsVerified&&Number(task(attempt.id)?._version)===Number(fresh._version);
    if(outcome==='confirmed')synced=synced&&matchingReturn(task(attempt.id),attempt)==='confirmed';
    if(!synced&&typeof MoshApi.hydrateTaskFamily==='function'){
      try{synced=await MoshApi.hydrateTaskFamily(attempt.id)===true;}catch(error){if(outcome!=='confirmed')throw error;}
    }
    if(!sameReturnIdentity(attempt))throw new Error('تغير حساب المراجعة. افتح المهمة من الحساب المختص.');
    if(outcome==='confirmed')return {confirmed:true,task:fresh,synced};
    if(!synced)throw new Error('تعذر تحديث المهمة بأمان. احفظ تعديلات المهام المفتوحة ثم تحقق من الإعادة مجدداً.');
    return {confirmed:false,task:task(attempt.id)||fresh,synced:true};
  }
  async function uploadReturnFile(entry,attempt){
    if(entry.uploadedKey)return entry.uploadedKey;
    if(!entry.uploadKey)entry.uploadKey='task_'+attempt.id+'_return_'+attempt.draft+'_'+entry.id;
    if(!entry.createdAt)entry.createdAt=new Date().toISOString();
    const metadata=async()=>{
      const saved=await MoshApi.request('/files/'+encodeURIComponent(entry.uploadKey));
      if(!sameReturnIdentity(attempt))throw new Error('تغير حساب المراجعة أثناء رفع المرفق.');
      if(!saved||String(saved.key)!==entry.uploadKey||saved.name!==entry.file.name||Number(saved.size)!==Number(entry.file.size))throw new Error('تعذر التحقق من بيانات المرفق. أزل الملف ثم أضفه من جديد.');
      entry.uploadedKey=entry.uploadKey;return entry.uploadedKey;
    };
    if(entry.uploadAttempted){
      try{return await metadata();}catch(error){if(error.status!==404)throw error;}
    }
    entry.uploadAttempted=true;
    try{
      const uploaded=await MoshApi.upload({key:entry.uploadKey,taskId:attempt.id,name:entry.file.name,type:entry.file.type||'application/octet-stream',size:entry.file.size,blob:entry.file,createdAt:entry.createdAt});
      if(!sameReturnIdentity(attempt))throw new Error('تغير حساب المراجعة أثناء رفع المرفق.');
      if(typeof uploaded!=='string'||uploaded!==entry.uploadKey)throw new Error('لم يؤكد النظام حفظ المرفق.');
      entry.uploadedKey=uploaded;return uploaded;
    }catch(error){
      if(error.network||error.status===409||error.status>=500||!Number.isFinite(error.status)){
        try{return await metadata();}catch(verifyError){
          // A metadata mismatch must never link an unrelated binary. A failed
          // lookup preserves the same upload key for the next explicit retry.
          if(!verifyError.status&&!verifyError.network)throw verifyError;
        }
      }
      throw error;
    }
  }
  function finishReturn(attempt,synced=true){
    const d=$('mr49ReturnDialog');if(!sameReturnIdentity(attempt)||!d)return false;
    attempt.confirmed=true;attempt.uncertain=false;returnCommitted=true;d._r19TrackDirty=false;
    const container=d.dataset.container,department=d.dataset.department,afterSave=d._r19AfterSave;
    returnProgress('');
    if(window.MoshPreview19?.close)MoshPreview19.close(d.id,true);else d.close();
    const current=task(attempt.id);
    if(!afterSave&&synced&&current&&container&&$(container)&&typeof openDepartmentTaskDetails==='function')openDepartmentTaskDetails(current.id,container,department);
    if(typeof toast==='function')toast(!synced?'تم تأكيد الإعادة وحفظ مرفقاتها. حدّث قائمة المهام لإظهار آخر حالة محفوظة.':current&&model.category(current)!=='new'?'تم التحقق من الإعادة المحفوظة. الحالة الحالية للمهمة: '+model.label(current)+'.':'أُعيدت المهمة'+(attempt.selected.length?' مع '+attempt.selected.length+' مرفقات':'')+' إلى المهام الجديدة، بانتظار استلام الموظف.');
    return true;
  }
  async function saveReturn(e){
    e.preventDefault();const d=$('mr49ReturnDialog');if(!d?.open)return false;
    const id=String(d.dataset.taskId),who=String(user()?.id||'');if(busy.has(id))return false;
    if(who!==returnOwner){returnError('حساب المراجعة تغيّر. افتح المهمة من الحساب المختص.');return false;}
    let attempt=returnAttempt?.uncertain?returnAttempt:null;
    if(!attempt){
      const reason=text($('mr49ReturnReason').value),current=task(id);
      if(!reason||reason.length>2000){const issue=!reason?'اكتب سبب الإعادة والتعديلات المطلوبة.':'سبب الإعادة يجب ألا يتجاوز 2000 حرف.';$('mr49ReturnReason').setCustomValidity(window.MoshLanguage?.english(issue)??issue);$('mr49ReturnReason').reportValidity();return false;}
      $('mr49ReturnReason').setCustomValidity('');
      if(!canReturn(current)){returnError('حالة المهمة أو حساب المراجعة تغيّر. حدّث المهمة قبل الإعادة.');return false;}
      if(returnFiles.length&&!allowed(current,'attachments')){returnError('لا تملك صلاحية رفع المرفقات لهذه المهمة.');return false;}
      if(returnFiles.length>RETURN_FILE_LIMIT){returnError('يمكن إرفاق 5 ملفات كحد أقصى.');return false;}
      const issues=returnFiles.map(entry=>{const issue=returnFileIssue(entry.file);return issue?entry.file.name+': '+issue:'';}).filter(Boolean);
      if(issues.length){returnError(issues.join('\n'));return false;}
      attempt={id,owner:who,draft:returnDraftId,reason,selected:returnFiles.slice(),target:returnTarget(current),message:null,sent:false,uncertain:false,confirmed:false};
      returnAttempt=attempt;
    }
    const selected=attempt.selected;
    busy.add(id);returnError('');returnProgress('');setReturnBusy(true);
    try{
      if(attempt.uncertain){
        window.MoshLanguage ? window.MoshLanguage.setText($('mr49ReturnSave'),'جارٍ التحقق من الإعادة…') : ($('mr49ReturnSave').textContent='جارٍ التحقق من الإعادة…');returnProgress('التحقق من نتيجة الإعادة السابقة على الخادم…');
        const verification=await verifyReturn(attempt);
        if(verification.confirmed)return finishReturn(attempt,verification.synced);
        if(!canReturn(verification.task)||returnTarget(verification.task)!==attempt.target){
          attempt.uncertain=false;
          throw Object.assign(new Error('لم توجد هذه الإعادة في السجل، لكن حالة المهمة أو الموظف أو دورة الاستلام تغيّرت. راجع المهمة قبل المتابعة.'),{returnVerifiedAbsent:true});
        }
        // Keep the same reason, event and files when a previous response was
        // lost. Optimistic version checks also prevent two concurrent returns.
      }
      for(let i=0;i<selected.length;i++){
        const entry=selected[i];if(entry.uploadedKey)continue;
        if(!sameReturnIdentity(attempt)||!canReturn(task(id))||returnTarget(task(id))!==attempt.target||!allowed(task(id),'attachments'))throw new Error('تغيّرت صلاحيات الإعادة أثناء تجهيز المرفقات.');
        entry.uploading=true;renderReturnFiles();window.MoshLanguage ? window.MoshLanguage.setText($('mr49ReturnSave'),'جارٍ رفع المرفقات…') : ($('mr49ReturnSave').textContent='جارٍ رفع المرفقات…');returnProgress('رفع المرفق '+(i+1)+' من '+selected.length+': '+entry.file.name,'Uploading attachment '+(i+1)+' of '+selected.length+': '+entry.file.name);
        try{await uploadReturnFile(entry,attempt);}
        catch(error){throw Object.assign(new Error('تعذر رفع «'+entry.file.name+'»: '+(error?.message||'أعد المحاولة.')),{status:error.status,network:error.network,returnUploadFailure:true});}
        finally{entry.uploading=false;renderReturnFiles();}
      }
      window.MoshLanguage ? window.MoshLanguage.setText($('mr49ReturnSave'),'جارٍ إعادة المهمة…') : ($('mr49ReturnSave').textContent='جارٍ إعادة المهمة…');returnProgress(selected.length?'جارٍ إرسال الإعادة مع '+selected.length+' مرفقات…':'جارٍ إرسال الإعادة…',selected.length?'Returning task with '+selected.length+' attachments…':'Returning task…');
      const saved=await MoshApi.commitTask(id,t=>{
        if(!sameReturnIdentity(attempt))throw new Error('حساب المراجعة تغيّر. افتح المهمة من الحساب المختص.');
        if(attempt.message&&matchingReturn(t,attempt)!=='absent')throw Object.assign(new Error('جارٍ التحقق من حدث الإعادة المحفوظ.'),{returnNeedsVerification:true});
        if(!canReturn(t)||returnTarget(t)!==attempt.target)throw new Error('حالة المهمة أو الموظف أو دورة الاستلام تغيّرت؛ حدّث القائمة.');
        if(selected.length&&!allowed(t,'attachments'))throw new Error('لم تعد تملك صلاحية إضافة المرفقات لهذه المهمة.');
        const by=user()?.name||user()?.username;
        if(!attempt.message){
          attempt.message=model.message('return',t,by,attempt.reason,()=>attempt.draft);
          if(selected.length){attempt.message.attachmentKeys=selected.map(entry=>entry.uploadedKey);attempt.message.text+='\nمرفقات الإعادة: '+selected.map(entry=>entry.file.name).join('، ');}
        }
        const returnMessage={...attempt.message,...(attempt.message.attachmentKeys?{attachmentKeys:[...attempt.message.attachmentKeys]}:{})},media=[],attachments=[];
        selected.forEach((entry,i)=>{
          if(!entry.uploadedKey)throw new Error('لم يكتمل رفع كل المرفقات. لم تُرسل الإعادة.');
          const file=entry.file,type=file.type||'application/octet-stream',key=entry.uploadedKey;
          attachments.push({key,name:file.name,type,size:file.size,createdAt:entry.createdAt,returnMessageId:returnMessage.id});
          media.push({id:'MEDIA/RETURN/'+attempt.draft+'/'+i,kind:'media',attachmentKey:key,mediaType:type,name:file.name,size:file.size,by,time:returnMessage.time,createdAt:entry.createdAt,previewDataUrl:'',returnMessageId:returnMessage.id});
        });
        attempt.sent=true;
        return {employeeState:'paused',returnedForRevision:true,reviewManager:'',workChat:[...list(t.workChat),returnMessage,...media],...(attachments.length?{attachments:[...list(t.attachments),...attachments]}:{})};
      });
      if(matchingReturn(saved,attempt)!=='confirmed'){
        const verification=await verifyReturn(attempt);
        if(!verification.confirmed)throw new Error('لم يصل تأكيد الإعادة من الخادم. تحقق من نتيجتها قبل المتابعة.');
        return finishReturn(attempt,verification.synced);
      }
      return finishReturn(attempt,true);
    }catch(error){
      if(attempt.confirmed){if(typeof toast==='function')toast('تمت إعادة المهمة وحفظ مرفقاتها. أعد فتح المهمة لتحديث العرض.');return true;}
      if(!sameReturnIdentity(attempt)){returnError('تغير حساب المراجعة. لم يتم تأكيد نتيجة الإعادة لهذا الحساب.');return false;}
      const definitive=Number.isFinite(error.status)&&error.status>=400&&error.status<500&&error.status!==409;
      const needsVerification=!error.returnUploadFailure&&!error.returnVerifiedAbsent&&(error.returnNeedsVerification||error.status===409||(attempt.sent&&!definitive));
      if(needsVerification){
        attempt.uncertain=true;
        try{
          returnProgress('التحقق من النتيجة قبل السماح بإعادة المحاولة…');
          const verification=await verifyReturn(attempt);
          if(verification.confirmed)return finishReturn(attempt,verification.synced);
          if(error.status===409)attempt.uncertain=false;
        }catch(verificationError){
          returnError((verificationError.message||'تعذر التحقق من نتيجة الإعادة.')+' السبب والمرفقات محفوظة دون تغيير. اضغط «التحقق وإعادة المحاولة» عند عودة الاتصال.');
          return false;
        }
      }else if(definitive||error.returnVerifiedAbsent||!attempt.sent)attempt.uncertain=false;
      returnError((error.status===409?'تغيّرت المهمة على الخادم وتم تحديث بياناتها. راجع السبب والمرفقات قبل المحاولة مجدداً.':error.message||'تعذر إرسال الإعادة.')+(attempt.uncertain?' لم يصل تأكيد الحفظ. السبب والمرفقات محفوظة دون تغيير؛ ستتحقق المحاولة التالية من العملية نفسها.':' لم يتم تأكيد الإعادة. المرفقات المحددة ما زالت في هذا النموذج.'));
      return false;
    }finally{
      busy.delete(id);returnProgress('');setReturnBusy(false);renderHome();renderList();
    }
  }
  function openTask(id){
    const t=task(id);if(!mine(t)||!allowed(t,'details')||!allowed(t,'view')){if(typeof toast==='function')toast('فتح تفاصيل هذه المهمة غير مسموح لهذا الحساب.',true);return false;}
    if($('mr49ListDialog')?.open)$('mr49ListDialog').close();
    return window.MoshEmployeeTaskOverlay47?.open?.(t.id)||false;
  }
  function taskLabel(t){
    if(model.category(t)==='opinion')return mark('للاطلاع وإبداء الرأي','Feedback requested');
    const label=window.MoshTaskFollowUp?.label?.(t);
    if(label)return mark(label);
    if(t.followUpWaiting)return mark('بانتظار الرد','Awaiting a response');
    if(t.returnedForRevision&&inboxTab(t)==='returned')return mark('↩ مُعادة من المدير','↩ Returned by manager');
    return mark(...(window.MoshSocialSubtask?.stage(t)||[model.label(t)]));
  }
  function followUpInfo(t){
    const note=window.MoshTaskFollowUp?.summary?.(t);
    if(note)return note;
    if(t.returnedForRevision&&inboxTab(t)==='returned'){
      const reason=model.reason(t);
      if(reason)return '<p class="wd51-follow-up-note" dir="auto" data-mosh-record>'+esc(reason)+'</p>';
    }
    return '';
  }
  const taskTitleHtml=t=>window.MoshTaskUI?.titleHtml?.(t)??esc(t.title||'مهمة بلا عنوان');
  const opinionCaption=()=>mark('عرض المهمة وإبداء الرأي','View task and give feedback');
  function listReceiptAction(t){
    if(!t||t.archivedAt||t.deletedAt||t.pendingManagerDistribution||t.followUpWaiting||
       t.status!=='in_progress'||model.category(t)!=='new'||window.MoshTaskFollowUp?.decision?.(t))return '';
    const social=window.MoshSocialSubtask;
    // A shared Marketing assignment needs the server's claim confirmation, not a personal receipt.
    if(t.socialFlow?.stage==='key_account'&&social?.shared?.(t)){
      return social.queued(t)&&social.marketingAssignment(t)?'claim':'';
    }
    return nextReceiptAction(t)==='receive'&&window.MoshWorkdesk50?.allowed?.(t)?'receive':'';
  }
  function receiptButton(t,receipt){
    if(!receipt)return '';
    const {action,disabled}=receipt;
    return '<button type="button" class="r35-ui-navigation" data-mr49-receive="'+esc(t.id)+'" data-receipt-action="'+action+
      '" data-version="'+esc(t._version)+'"'+(disabled?' disabled':'')+'>'+homeIcon('receive')+receiptCaption(t)+'</button>';
  }
  let receiptNoticeTimer;
  function listNotice(ar,en,error=false){
    const box=$('mr49ReceiptNotice');
    clearTimeout(receiptNoticeTimer);
    box.classList.toggle('mr49-receipt-error',error);
    returnCaption(box,ar,en);
    if(ar&&!error)receiptNoticeTimer=setTimeout(()=>listNotice('',''),4000);
  }
  async function receiveFromList(button){
    const id=button.dataset.mr49Receive,t=task(id),owner=user()?.id,inbox=window.MoshTaskInbox49;
    const dialog=$('mr49ListDialog'),action=listReceiptAction(t);
    if(!owner||!dialog?.open||inbox.isBusy(id))return;
    if(!action||action!==button.dataset.receiptAction||text(t._version)!==button.dataset.version){
      renderList(true);
      listNotice('تغيّرت المهمة. راجع القائمة قبل الاستلام.','Task changed. Check the list before receiving it.',true);
      return;
    }
    if(action==='claim'){
      listNotice('','');
      return window.MoshSocialSubtask.open(id,null,'claim');
    }
    const current=()=>dialog.open&&user()?.id===owner;
    const number=t.taskNo||t.number;
    button.disabled=true;
    listNotice('جارٍ الاستلام…','Receiving…');
    try{
      const saved=await inbox.perform('receive',id);
      if(!current())return;
      if(!saved)throw new Error(inbox.error(id));
      const suffix=number?' · '+number:'';
      listNotice('تم استلام المهمة'+suffix,'Task received'+suffix);
    }catch(error){
      if(current())listNotice(error.message||'تعذّر استلام المهمة.',error.message?
        window.MoshLanguage?.errorTranslation?.(error.message):'Could not receive the task.',true);
    }finally{
      if(current())renderList(true);
    }
  }
  function taskRow(t,receipt){
    const tab=inboxTab(t),returned=tab==='returned',opinion=tab==='opinion';
    const disabled=!allowed(t,'view')||!allowed(t,'details');
    const controls=t.followUpWaiting?'':'<div class="mr49-task-actions">'+receiptButton(t,receipt)+'<button type="button" data-mr49-open="'+esc(t.id)+'" '+(disabled?'disabled title="لا توجد صلاحية فتح التفاصيل"':opinion?'':'aria-label="فتح '+esc(t.title||'المهمة')+'"')+'>'+(opinion?opinionCaption():'فتح ←')+'</button>'+
      (tab!=='review'&&!opinion?'<button type="button" data-wd50-select="'+esc(t.id)+'" '+(disabled?'disabled':'')+'>لوحة عملي</button>':'')+'</div>';
    return '<div class="mr49-task-row'+(returned?' mr49-returned':'')+'"><div class="mr49-task-copy"><b>'+taskTitleHtml(t)+'</b>'+
      (window.MoshTaskUI?.packageRevisionHtml?.(t)||'')+
      '<small class="wd53-task-client">'+esc(t.customer||'لم يُحدَّد عميل')+'</small>'+
      (t.dueDate?'<small class="wd53-task-due"><span data-mosh-language-label="Due:"><span data-mosh-arabic-source>الموعد:</span></span> '+esc(t.dueDate)+'</small>':'')+
      followUpInfo(t)+'</div>'+controls+'</div>';
  }
  const mark=(source,translated)=>window.MoshLanguage?.markup(source,translated)??esc(source);
  function approvalRow(row){
    const ref=esc(row.resource+'|'+row.id);
    const person=[esc(row.employeeName||''),row.department?mark(row.department):''].filter(Boolean).join(' · ');
    const action='data-r34="hr-review" data-id="'+ref+'"';
    return '<article class="wd51-home-task" data-wd51-approval-id="'+esc(row.id)+'"><div>'+
      '<button type="button" class="wd51-task-title" '+action+'>'+(row.systemTitle?mark(row.title):esc(row.title))+'</button>'+
      '<div class="wd51-row-info">'+(person?'<small class="wd53-task-client">'+person+'</small>':'')+
      '<span class="wd51-task-tag">'+mark('طلب اعتماد','Approval request')+'</span></div></div>'+
      '<button type="button" class="wd51-task-pick" '+action+'>'+mark('مراجعة الطلب ←','Review request →')+'</button></article>';
  }

  const matchesHome=(t,q)=>!q||[t.title,t.customer,t.taskNo,t.number,window.MoshTaskUI?.numberText?.(t)].some(v=>text(v).toLocaleLowerCase('ar').includes(q));
  const customerPicker=id=>'<div class="task-client-picker" hidden><select id="'+id+'" aria-label="تصفية حسب العميل" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;تصفية حسب العميل&quot;,&quot;Filter by customer&quot;]}"></select></div>';
  function showCustomerFilter(id,tasks,selected){
    const field=$(id);
    if(!field)return;
    const holder=field.closest('.task-client-picker');
    holder.hidden=!selected&&!tasks.some(t=>text(t.customer));
    const options=holder.hidden?'':productiveCustomerOptions(tasks,selected);
    if(field._choices!==options){field.innerHTML=options;field._choices=options;}
    field.value=selected;
    const heading=$(id+'Heading');
    heading.hidden=!selected;
    heading.innerHTML=selected?taskCustomerHeading(selected):'';
  }
  function byCustomer(g,customer){
    if(!customer)return g;
    const matches=t=>text(t.customer)===customer;
    return Object.fromEntries(Object.entries(g).map(([key,tasks])=>[key,tasks.filter(matches)]));
  }
  // A filter, a running task or the four-row limit can hide a fresh assignment.
  // Keep only unseen IDs in memory. Resolve titles from the current permitted rows.
  function renderArrival(pending,visible){
    const available=new Map(pending.map(t=>[String(t.id),t]));
    if(knownNew){
      const added=[...available.keys()].filter(id=>!knownNew.has(id));
      arrivals=added.concat(arrivals).filter(id=>available.has(id)&&!visible.has(id));
    }
    knownNew=new Set(available.keys());
    const slot=$('wd51Arrival'),t=available.get(arrivals[0]);
    slot.hidden=!t;
    if(!t){slot.replaceChildren();return;}
    const tab=inboxTab(t);
    const label=tab==='opinion'?mark('طلب إبداء الرأي','Feedback requested'):tab==='returned'?mark('مهمة معادة للمتابعة','Returned for follow-up'):mark('وصلتك مهمة جديدة','New task assigned');
    slot.innerHTML='<button type="button" '+(tab==='opinion'?'data-mr49-open':'data-wd50-select')+'="'+esc(t.id)+'">'+
      '<span>'+label+'</span><b>'+taskTitleHtml(t)+
      (homeCustomer&&t.customer&&text(t.customer)!==homeCustomer?' · '+esc(t.customer):'')+'</b>'+
      (arrivals.length>1?'<span dir="ltr">+'+(arrivals.length-1)+'</span>':'')+
      '<span>'+mark('عرض المهمة ←','View task →')+'</span></button>';
  }
  // Keep the live queue visible across task filters, including acknowledged alerts.
  function distributionHtml(tasks,notices){
    const departments=new Map(),buttons=[],links=[];
    const queueFor=department=>{
      if(!departments.has(department))departments.set(department,{id:'',tasks:new Map()});
      return departments.get(department);
    };
    let remaining=0,approvals=0,reviews=0;
    const button=(action,id,label)=>'<button type="button" class="r35-ui-navigation" '+action+'="'+esc(id)+'">'+label+'</button>';
    const assignment=(t,department,options,notice='')=>{
      const id=esc(t.id),title=window.MoshTaskUI?.titleHtml?.(t)??esc(t.title);
      const action=options?'<select data-mosh-select-search="off" aria-label="'+esc('اختر المنفذ · '+t.title)+'">'+options+'</select>'+
        button('data-home-assign',t.id,mark('توزيع','Assign')):button('data-social-open',t.id,mark('توزيع','Assign'));
      return '<div class="home-assignment" data-home-assignment="'+id+'" data-department="'+esc(department)+'" data-home-notice="'+esc(notice)+'">'+
        '<div class="home-subject">'+title+(t.customer?'<small data-mosh-record>'+esc(t.customer)+'</small>':'')+'</div>'+
        '<div class="home-actions">'+action+button('data-home-details',t.id,mark('التفاصيل','Details'))+'</div></div>';
    };
    for(const n of notices){
      if(n.type==='task'&&n.taskEvent==='distribution'&&n.taskId){
        const queue=queueFor(n.source),id=String(n.taskId);
        if(!queue.id)queue.id=n.id;
        if(!queue.tasks.has(id))queue.tasks.set(id,{notice:n});
      }else if(n.type==='customer-package-distribution'){
        remaining+=Number(n.details.pendingCount);
        links.push(button('data-r19-alert-open',n.id,mark('باقة بانتظار التوزيع','Package awaiting assignment')+
          ' · '+esc(n.details.number)+' · '+esc(n.details.name)+' ('+esc(n.details.pendingCount)+')'));
      }
    }
    // Social and publishing queues keep their own assignment and multi-recipient commands.
    for(const t of tasks){
      const step=t.socialFlow?.stage||t.legacySocialStage;
      const assigning=step==='distribution'||step==='production_assignment';
      const reviewing=['production_review','requester_review','production_approval'].includes(step);
      if((!assigning&&!reviewing&&step!=='approval')||!allowed(t,'view')||!allowed(t,'details')||!window.MoshSocialSubtask?.entry?.(t))continue;
      if(assigning&&t.department){
        if(!allowed(t,'assign')||!allowed(t,'list'))continue;
        queueFor(t.department).tasks.set(String(t.id),{social:t});
        continue;
      }
      if(assigning)remaining++;else if(reviewing)reviews++;else approvals++;
      const label=assigning?mark('بانتظار التوزيع','Awaiting assignment'):reviewing
        ?mark(...window.MoshSocialSubtask.stage(t)):mark('بانتظار اعتماد النشر','Awaiting publishing approval');
      links.push(button('data-social-open',t.id,label+' · '+esc(t.title)));
    }
    for(const [department,queue] of departments){
      const module=window.MoshAuth37?.departmentApp?.(department);
      if(module&&String(getDepartmentManager(department,'work')?.id||'')!==String(window.MoshApi?.user?.employeeId))continue;
      const options=queue.id&&module&&window.productiveAssigneeOptions?.(module);
      remaining+=queue.tasks.size;
      const heading=mark(department)+' ('+queue.tasks.size+')';
      buttons.push('<div class="home-queue-head">'+(queue.id?button('data-r19-alert-open',queue.id,
        mark('توزيع القسم','Department assignments')+' · '+heading):heading)+'</div>');
      for(const [id,{notice:n,social}] of queue.tasks){
        if(social){buttons.push(assignment(social,department,null));continue;}
        if(!options)continue;
        const title=text(n.title).replace(/^مهمة بانتظار التوزيع\s*[:：]\s*/,'')||n.taskNumber||id;
        buttons.push(assignment({id,title,taskNo:n.taskNumber,customer:n.customer},department,options,n.id));
      }
    }
    if(!buttons.length&&links.length<2)return links.join('');
    buttons.push(...links);
    const counts=[];
    if(remaining)counts.push(mark('مهام بانتظار التوزيع','Tasks awaiting assignment')+' ('+remaining+')');
    if(reviews)counts.push(mark('بانتظار مراجعة التنفيذ','Awaiting production review')+' ('+reviews+')');
    if(approvals)counts.push(mark('بانتظار اعتماد النشر','Awaiting publishing approval')+' ('+approvals+')');
    return '<details><summary>'+counts.join(' · ')+'</summary><div class="home-queue" data-manager-tasks>'+buttons.join(' ')+'</div></details>';
  }
  // Preserve choices only for the same pending assignment, while the assignee is still eligible.
  function preserveDistribution(container){
    const queue=container.querySelector('.home-queue');
    if(!queue)return;
    const expanded=queue.closest('details').open,top=queue.scrollTop,choices=new Map();
    for(const select of queue.querySelectorAll('[data-home-notice] select')){
      if(select.value)choices.set(select.closest('[data-home-notice]').dataset.homeNotice,select.value);
    }
    return ()=>{
      const next=container.querySelector('.home-queue');
      if(!next)return;
      next.closest('details').open=expanded;
      for(const select of next.querySelectorAll('[data-home-notice] select')){
        const value=choices.get(select.closest('[data-home-notice]').dataset.homeNotice);
        if(value&&Array.from(select.options).some(o=>o.value===value&&!o.disabled))select.value=value;
      }
      next.scrollTop=top;
    };
  }
  // A distribution alert may refer to a task outside the personal task dataset.
  // Recheck its current queue and work manager before using the department's save command.
  async function homeAssignment(button){
    const row=button.closest('[data-home-assignment]'),api=window.MoshApi,U=window.Mosh34;
    if(!row||!api?.user||!U)return;
    const {homeAssignment:id,department}=row.dataset,session=U.snapshot();
    const key=window.MoshAuth37.departmentApp(department);
    const authorized=()=>window.getProductiveConfig(key)?.department===department&&
      String(getDepartmentManager(department,'work')?.id||'')===String(api.user?.employeeId||'')&&
      ['view','list','details','assign'].every(a=>window.MoshAuth37.canModule(key,a,'work'));
    const notify=(ar,en)=>window.MoshUI19?.toast?.(ar,en);
    const stale=()=>{
      notify('تغيّر توزيع المهمة. تم طلب تحديث القائمة.','Assignment changed. Refreshing the queue.');
      void window.MoshAlerts19?.refresh?.(true);requestRefresh();
    };
    if(busy.has(id)||!authorized())return;
    if(api.isSaving()||api.hasRetainedDraft()||(typeof appIsDirty!=='undefined'&&appIsDirty)){
      notify('احفظ التعديلات المفتوحة أولاً.','Save open edits first.');return;
    }
    const details=button.hasAttribute('data-home-details');
    const select=row.querySelector('select'),selected=select?.value;
    if(!details&&!selected){select?.focus();notify('اختر المنفذ أولاً.','Select the assignee first.');return;}
    busy.add(id);U.busy(row,true);
    try{
      if(details){
        await openAppWith(key,()=>{
          U.guard(session);
          if(!authorized()||task(id)?.department!==department)return stale();
          openProductiveTaskDetails(key,id,'distribution');
        });
        return;
      }
      const loaded=await api.hydrateTaskFamily(id);
      U.guard(session);
      if(!$('dashboardApp')?.classList.contains('active'))return;
      const pending=window.MoshAlerts19?.pendingAssignments?.().some(n=>String(n.id)===row.dataset.homeNotice&&
        String(n.taskId)===id&&n.source===department);
      const fresh=task(id);
      if(!loaded||!pending||!authorized()||!fresh||!needsDepartmentDistribution(fresh,key))return stale();
      if(needsSocialDistribution(fresh))return window.MoshSocialSubtask.open(id);
      if(await saveDepartmentTaskAssignment(key,fresh,selected)){
        U.guard(session);
        await window.MoshAlerts19?.refresh?.(true);
      }
    }catch(error){
      try{U.guard(session);}catch{return;}
      if([403,404,409].includes(error.status))stale();
      else api.showError(error);
    }finally{
      busy.delete(id);U.busy(row,false);
      if(!details&&String(api.user?.id)===session.owner)requestRefresh();
    }
  }
  // A selection from the full list or a reminder can belong to a different filter.
  function revealTask(id){
    const t=task(id);
    if(!mine(t))return;
    const tab=inboxTab(t);
    if(!['new','active','returned','opinion','review'].includes(tab))return;
    if(homeTab!=='all')homeTab=tab==='review'?'all':tab;
    manualTab=false;
    if(homeCustomer!==text(t.customer))homeCustomer='';
    if(!matchesHome(t,text(homeQuery).toLocaleLowerCase('ar'))){
      homeQuery='';
      if($('wd51HomeSearch'))$('wd51HomeSearch').value='';
    }
    renderHome();
  }
  const homeIcons={
    receive:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    all:'<path d="M5 6h14M5 12h14M5 18h14"/>',
    new:'<path d="m3 13 3-9h12l3 9v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM3 13h5l2 3h4l2-3h5"/>',
    returned:'<path d="m10 5-7 6 7 6M3 11h10q8 0 8 9"/>',
    active:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    opinion:'<path d="M21 11a9 8 0 0 1-9 8 10 10 0 0 1-4-1l-5 3 1-6a8 8 0 0 1-1-4 9 8 0 0 1 18 0ZM8 10h8M8 14h4"/>',
    review:'<path d="M5 3h14M5 21h14M7 3v4l10 10v4M17 3v4L7 17v4"/>',
    down:'<path d="m6 9 6 6 6-6"/>',
    search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>'
  };
  const homeIcon=key=>'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+homeIcons[key]+'</svg>';
  function mountInbox(card){
    cardSignature='';
    card.classList.add('mr49-home-card','wd51-inbox');
    card.innerHTML='<div id="mr49Inbox" dir="rtl">'+
      '<div class="wd51-toolbar"><div class="wd51-heading"><h3 id="wd51HomeHeading"></h3><span id="wd07TaskCount"></span></div>'+
      '<label class="wd51-home-search">'+homeIcon('search')+'<span class="wd51-sr-only">'+mark('البحث في مهامي','Search my tasks')+'</span>'+
      '<input id="wd51HomeSearch" type="search" autocomplete="off"></label>'+
      '<details id="wd51ListMenu"><summary class="wd51-tool">'+mark('جميع مهامي','All my tasks')+homeIcon('down')+'</summary>'+
      '<div class="wd51-options"><button type="button" id="wd51HomeAll" class="wd51-tool" data-mr49-list="all">'+mark('جميع مهامي','All my tasks')+'</button>'+
      '<button type="button" class="wd51-tool" data-mr49-list="completed">'+mark('مهامي المنجزة','My completed tasks')+'</button></div></details></div>'+
      '<div id="wd51Filters"><div id="wd51HomeTabs" class="wd51-home-tabs" role="group"></div>'+customerPicker('wd51HomeCustomer')+'</div>'+
      '<div id="wd51Arrival" role="status" aria-live="polite" hidden></div>'+
      '<div id="wd51Distribution" role="status" aria-live="polite" hidden></div>'+
      '<div id="wd51HomeCustomerHeading" hidden></div>'+
      '<div id="wd51HomeRows" class="wd51-home-rows"></div>'+
      '<p id="wd51HomeError" class="mr49-error" role="status" hidden></p></div>';
    const search=$('wd51HomeSearch');
    search.value=homeQuery;
    search.addEventListener('input',()=>{homeQuery=search.value;renderHome();});
    $('wd51HomeCustomer').addEventListener('change',e=>{homeCustomer=e.target.value;renderHome();});
    const tabs=$('wd51HomeTabs');
    if(window.MoshLanguage)window.MoshLanguage.setAttribute(tabs,'aria-label','تصنيف مهامي','Filter my tasks');
    else tabs.setAttribute('aria-label','تصنيف مهامي');
    tabs.innerHTML=[['all','wd51AllCount'],['new','mr49NewCount'],['active','mr49ActiveCount'],['returned','wd51ReturnedCount'],['opinion','wd51OpinionCount']].map(([key,id])=>
      '<button type="button" data-wd51-home-tab="'+key+'"><span></span><b id="'+id+'"></b></button>').join('');
  }
  function homeTaskRow(t){
    const kind=inboxTab(t),id=esc(t.id),disabled=!allowed(t,'view')||!allowed(t,'details');
    const follow=window.MoshTaskFollowUp,opinion=kind==='opinion',decision=!opinion&&!disabled&&follow?.decision?.(t);
    const commands=decision&&follow.buttons?.(t);
    const review=kind==='review',note=followUpInfo(t);
    const revision=kind==='returned'&&t.returnedForRevision&&nextReceiptAction(t)==='receive';
    const selfAssigned=kind==='new'&&(t.assignmentMode==='manager_self'||
      (t.assigneeId&&t.socialFlow?.assignedById===t.assigneeId))&&nextReceiptAction(t)==='receive';
    const viewNote=kind==='returned'&&note&&!commands&&!disabled&&!t.followUpWaiting&&!revision;
    const receive=!disabled&&(revision||selfAssigned||kind==='new'&&window.MoshWorkdesk50?.canReceive?.(t));
    const control=receive?'data-wd50-action="receive" data-task-id="'+id+'"':(review||opinion?'data-mr49-open':'data-wd50-select')+'="'+id+'"';
    const caption=opinion?opinionCaption():receive?receiptCaption(t):review?mark('التفاصيل ←','Details →'):
      viewNote?mark('عرض الملاحظة','View note'):mark('اختيار المهمة','Select task');
    const blocked=disabled||receive&&(window.MoshWorkdesk50?.isBusy()||window.MoshApi?.workdeskUncertain?.());
    const controls=t.followUpWaiting?'':commands||'<button type="button" class="wd51-task-pick" '+control+(blocked?' disabled':'')+'>'+caption+'</button>';
    const title=taskTitleHtml(t);
    const status=opinion||t.followUpWaiting||decision||t.socialFlow||kind==='active'?taskLabel(t):
      kind==='new'?mark('جديدة','New'):kind==='returned'?mark('معادة للمتابعة','Returned for follow-up'):mark('بانتظار الرد','Awaiting a response');
    return '<article class="wd51-home-task" data-task-id="'+id+'" data-kind="'+kind+'"><div class="wd51-description">'+
      (t.followUpWaiting?'<b class="wd51-task-title">'+title+'</b>':'<button type="button" class="wd51-task-title" data-mr49-open="'+id+'" '+(disabled?'disabled':'')+'>'+title+'</button>')+
      (window.MoshTaskUI?.packageRevisionHtml?.(t)||'')+
      (viewNote?'':note)+'</div><div class="wd53-task-client">'+(t.customer?esc(t.customer):mark('لم يُحدَّد عميل','No customer specified'))+'</div>'+
      '<div class="wd51-status">'+homeIcon(kind)+'<span>'+status+'</span></div><div class="wd51-review-actions">'+controls+'</div></article>';
  }
  window.addEventListener('click',e=>{
    const menu=$('wd51ListMenu');
    if(menu?.open&&!e.target.closest?.('#wd51ListMenu summary'))menu.open=false;
  },true);
  window.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||e.isComposing||e.defaultPrevented)return;
    const list=$('mr49ListDialog');
    if(list?.open){
      // Dismiss My Tasks before the shell checks the underlying draft.
      // A picker or confirmation above it owns its own Escape.
      if(e.target.closest?.('dialog')!==list&&document.querySelector('dialog[open]:not(#mr49ListDialog)'))return;
      e.preventDefault();e.stopImmediatePropagation();
      if(!window.MoshReceivedOrder?.cancel(list))list.close();
      return;
    }
    const menu=$('wd51ListMenu');
    if(menu?.open){
      e.preventDefault();e.stopPropagation();menu.open=false;menu.querySelector('summary').focus();
    }
  },true);
  function renderHome(){
    const account=user();
    if(!account){receiptNoticeOwner='';return;}
    const unfiltered=groups(),uid=String(account.id);
    if(receiptNoticeOwner&&receiptNoticeOwner!==uid)receiptNoticeOwner='';
    if(!receiptNoticeOwner&&window.MoshUI19?.toast){
      const pending=unfiltered.new.filter(task=>allowed(task,'view')&&allowed(task,'details'));
      // Only remind on entry. Live assignments already have an inbox row and alert.
      receiptNoticeOwner=uid;
      if(pending.length){
        window.MoshUI19.toast(pending.length===1
          ?'عندك مهمة بانتظار الاستلام: '+(pending[0].title||'مهمة بلا عنوان')
          :'عندك '+pending.length+' مهام بانتظار الاستلام.');
      }
    }
    const card=document.querySelector('.es11-card.es11-task');if(!card)return;
    if(homeOwner!==uid){
      homeOwner=uid;homeTab='all';manualTab=false;homeQuery='';homeCustomer=listCustomer='';cardSignature=listSignature='';knownNew=null;arrivals=[];
      if($('wd51HomeSearch'))$('wd51HomeSearch').value='';
      if($('wd51ListMenu'))$('wd51ListMenu').open=false;
    }
    if(!card.querySelector('#mr49Inbox'))mountInbox(card);
    const g=byCustomer(unfiltered,homeCustomer);
    const opinions=showOpinions(unfiltered);
    if(homeTab==='opinion'&&!opinions)homeTab='all';
    const approvals=(homeCustomer?[]:window.MoshGovernance34?.pendingHrApprovals?.()||[]).map(row=>({
      ...row,title:row.title||(row.resource==='hr-requests'?window.hrProTypeLabel?.(row.type):'')||'طلب موظف'
    }));
    const all=allRows(unfiltered);
    const distribution=distributionHtml(all,window.MoshAlerts19?.pendingAssignments?.()||[]);
    const taskPanel=$('wd50Task'),current=taskPanel?.closest('.wd06-current');
    const selectedId=taskPanel?.dataset.taskId||'';
    const picked=all.find(t=>String(t.id)===selectedId&&inboxTab(t)!=='opinion'&&(!homeCustomer||text(t.customer)===homeCustomer));
    if(homeTab!=='all'&&!manualTab&&!homeQuery&&picked)homeTab=inboxTab(picked);
    // Sent work is still readable under All, separate from feedback requested from me.
    if(homeTab==='review')homeTab='all';
    const runningId=$('wdRunningTask')?.dataset.taskId||'';
    const locked=window.MoshWorkdesk50?.isBusy()||window.MoshApi?.workdeskUncertain?.();
    if(current&&current.parentElement!==$('mr49Inbox')){
      $('wd51HomeRows').before(current);
      cardSignature='';
    }
    const allowCompleted=canViewCompleted();
    const clientFlow=window.MoshKeyAccountFlow?.button(null,'mr49-all')||'';
    const sig=JSON.stringify([uid,homeTab,homeQuery,homeCustomer,selectedId,runningId,locked,opinions,!!window.MoshWorkdesk50,all.map(t=>[t.id,t._version,t.title,t.customer,t.taskNo,t.number,t.employeeState,t.returnedForRevision,model.reason(t),t.socialFlow?.stage,t.followUpWaiting,t.followUp,t.followUpActions,allowed(t,'view'),allowed(t,'details'),allowed(t,'status')]),approvals,refreshError,allowCompleted,clientFlow,distribution]);
    if(sig===cardSignature)return;cardSignature=sig;
    const slot=$('wd51Distribution'),restore=preserveDistribution(slot);
    slot.hidden=!distribution;
    slot.innerHTML=distribution;
    restore?.();
    showCustomerFilter('wd51HomeCustomer',all,homeCustomer);
    const toolbar=$('wd51ListMenu'),options=toolbar.querySelector('.wd51-options'),allButton=$('wd51HomeAll');
    options.querySelector('[data-key-account-open]')?.remove();
    if(clientFlow)options.insertAdjacentHTML('beforeend',clientFlow);
    options.querySelector('[data-mr49-list="completed"]').hidden=!allowCompleted;
    toolbar.hidden=!allowCompleted&&!clientFlow;
    if(toolbar.hidden){
      toolbar.open=false;
      if(allButton.parentElement===options)toolbar.before(allButton);
    }else if(allButton.parentElement!==options)options.prepend(allButton);

    const L=window.MoshLanguage;
    const set=(node,ar,en)=>{if(L)L.setText(node,ar,en);else node.textContent=ar;};
    const filters={all:['الكل','All',allRows(g).length+approvals.length],
      new:['جديدة بانتظار الاستلام','Awaiting receipt',g.new.length],active:['مهام استلمتها','Tasks I received',g.active.length],
      returned:['معادة للمتابعة','Returned for follow-up',g.returned.length],
      opinion:['إبداء الرأي','Feedback requested',g.opinion.length]};
    for(const button of $('wd51HomeTabs').children){
      const key=button.dataset.wd51HomeTab,[ar,en,count]=filters[key];
      button.hidden=key==='opinion'&&!opinions;
      button.classList.toggle('active',homeTab===key);
      button.setAttribute('aria-pressed',String(homeTab===key));
      set(button.firstElementChild,ar,en);
      button.lastElementChild.textContent=count;
    }
    const q=text(homeQuery).toLocaleLowerCase('ar');
    // Keep the live task above every filter. Other tasks appear once, regardless of tab.
    const pool=homeTab==='all'?[...g.opinion,...g.returned,...g.new,...g.active,...g.review]:g[homeTab];
    const rows=pool.filter(t=>String(t.id)!==runningId&&matchesHome(t,q));
    const showSelected=!!picked&&inboxTab(picked)!=='review'&&rows.includes(picked);
    if(current){
      taskPanel.classList.toggle('wd51-home-task',showSelected);
      current.dataset.listed=String(showSelected);
      current.dataset.switchable=String(g.new.length+g.active.length+g.returned.length>1);
    }
    const limit=4,others=showSelected?rows.filter(t=>t!==picked):rows;
    const preview=others.slice(0,limit-Number(showSelected));
    const visible=new Set(preview.map(t=>String(t.id)));
    if(showSelected)visible.add(selectedId);
    if(runningId)visible.add(runningId);
    renderArrival([...unfiltered.opinion,...unfiltered.new,...unfiltered.returned].filter(t=>allowed(t,'view')&&allowed(t,'details')),visible);
    const reviewRows=homeTab==='all'?approvals.filter(row=>!q||[row.title,row.employeeName,row.department].some(value=>text(value).toLocaleLowerCase('ar').includes(q))):[];
    const approvalsPreview=reviewRows.slice(0,3).map(approvalRow).join('');
    const count=rows.length+reviewRows.length;
    const hasOthers=all.some(t=>String(t.id)!==runningId)||approvals.length;
    const filtered=homeTab!=='all'||!!homeCustomer;
    $('wd51HomeSearch').closest('label').hidden=(!hasOthers||all.length+approvals.length===1)&&!q&&document.activeElement!==$('wd51HomeSearch');
    const emptyText=q||homeCustomer?mark('لا توجد نتائج مطابقة للبحث.','No matching results.'):
      filtered?mark('لا توجد مهام أخرى بهذه الحالة.','No other tasks with this status.'):
      runningId?mark('لا توجد مهام أخرى حالياً.','No other tasks right now.'):
      mark('لا توجد مهام حالياً. ستظهر مهامك الجديدة هنا.','No tasks yet. New tasks will appear here.');
    const moreApprovals=reviewRows.length>3?'<button type="button" class="mr49-more" data-r34="inbox-hr">'+mark('عرض طلبات الاعتماد','View approval requests')+' ('+reviewRows.length+')</button>':'';
    const more=rows.length>limit?'<button type="button" class="mr49-more" data-mr49-list="'+homeTab+'">'+mark('عرض بقية المهام','View remaining tasks')+' ('+(rows.length-limit)+')</button>':'';
    const header=preview.length>1?'<div class="wd51-columns" aria-hidden="true"><span>'+mark('المهمة','Task')+'</span><span>'+mark('العميل','Customer')+'</span><span>'+mark('الحالة','Status')+'</span><span>'+mark('الإجراء','Action')+'</span></div>':'';
    const content=approvalsPreview+moreApprovals+header+preview.map(homeTaskRow).join('')+more;
    $('wd51HomeRows').innerHTML=content||(showSelected?'':'<div class="wd51-home-empty">'+homeIcon('new')+emptyText+'</div>');
    $('wd51HomeRows').hidden=showSelected&&!content;
    set($('wd51HomeHeading'),...(approvals.length?['مهامي والطلبات','Tasks and requests']:runningId?['باقي مهامي','Other tasks']:['مهامي','My tasks']));
    $('wd07TaskCount').hidden=!count;
    $('wd07TaskCount').textContent=count;
    const placeholder=approvals.length?'ابحث بالمهمة أو العميل أو الموظف…':'ابحث باسم المهمة أو رقمها أو العميل';
    if(L)L.setAttribute($('wd51HomeSearch'),'placeholder',placeholder,approvals.length?'Search tasks, clients or employees':'Search task, number or client');
    else $('wd51HomeSearch').placeholder=placeholder;
    $('wd51HomeError').hidden=!refreshError;$('wd51HomeError').textContent=refreshError;
  }
  window.addEventListener('click',e=>{
    const b=e.target.closest?.('[data-wd51-home-tab]');if(!b)return;
    e.preventDefault();e.stopImmediatePropagation();homeTab=b.dataset.wd51HomeTab;manualTab=true;renderHome();
    if(homeTab==='all')void window.MoshGovernance34?.poll?.().catch(()=>{});
  },true);
  document.addEventListener('mosh:approvals-refreshed',renderHome);
  function ensureList(){
    let d=$('mr49ListDialog');if(d)return d;
    d=document.createElement('dialog');d.id='mr49ListDialog';d.className='mr49-dialog mr49-list-dialog';d.dir='rtl';
    d.innerHTML='<header><div><small><span data-mosh-language-label="Employee Workspace"><span data-mosh-arabic-source>مساحة الموظف</span></span></small><h3><span data-mosh-language-label="My Tasks"><span data-mosh-arabic-source>مهامي</span></span></h3></div><button type="button" data-mr49-list-close aria-label="إغلاق" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;إغلاق&quot;,&quot;Close&quot;]}">×</button></header><div class="mr49-dialog-content"><div id="mr49ListTabs" class="mr49-tabs"></div><div class="mr49-list-filters">'+customerPicker('mr49Customer')+'<label class="mr49-search"><span><span data-mosh-language-label="Search My Tasks"><span data-mosh-arabic-source>البحث في مهامي</span></span></span><input id="mr49ListSearch" type="search" placeholder="اسم المهمة أو العميل…" autocomplete="off" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;اسم المهمة أو العميل…&quot;,&quot;Task or client name…&quot;]}"></label></div><div id="mr49CustomerHeading" hidden></div><div id="mr49ListRows"></div></div><footer><span id="mr49ListPage"></span><button type="button" data-mr49-page="-1"><span data-mosh-language-label="Previous"><span data-mosh-arabic-source>السابق</span></span></button><button type="button" data-mr49-page="1"><span data-mosh-language-label="Next"><span data-mosh-arabic-source>التالي</span></span></button><button type="button" data-mr49-list-close><span data-mosh-language-label="Close"><span data-mosh-arabic-source>إغلاق</span></span></button></footer>';
    document.body.appendChild(d);$('mr49ListSearch').addEventListener('input',e=>{listQuery=e.target.value;listPage=1;renderList();});
    d.querySelector('footer').insertAdjacentHTML('afterbegin','<div id="mr49ReceiptNotice" role="status"></div>');
    $('mr49ListRows').insertAdjacentHTML('beforebegin','<div data-order-notice class="mr49-error" role="alert" hidden></div>');
    window.MoshReceivedOrder?.bind(d);
    $('mr49ListRows').addEventListener('click',e=>{
      const button=e.target.closest('[data-mr49-receive]');
      if(button&&!button.disabled)void receiveFromList(button);
    });
    $('mr49Customer').addEventListener('change',e=>{
      listCustomer=e.target.value;listPage=1;renderList();
    });
    d.addEventListener('close',()=>{
      listNotice('','');
      d.querySelector('[data-order-notice]').hidden=true;
      listSignature='';
      if(document.activeElement!==$('wd50Task'))previousFocus?.focus?.();
    });
    return d;
  }
  function showList(kind='all',page=1,query='',customer=''){
    listCustomer=customer;
    if(kind==='completed'&&!canViewCompleted())return false;
    const d=ensureList();previousFocus=document.activeElement;listTab=['all','new','active','returned','opinion','tracking','completed'].includes(kind)?kind:'all';listPage=Math.max(1,Number(page)||1);listQuery=query;$('mr49ListSearch').value=query;listSignature='';renderList(true);if(!d.open)d.showModal();$('mr49ListSearch').focus();if(listTab==='tracking')loadTracking();if(listTab==='completed')void loadCompleted();return true;
  }
  async function loadTracking(){
    if(!canTrackMarketing())return;
    const owner=String(user().id);
    if(tracking.owner===owner&&tracking.loading)return;
    const pending={owner,rows:tracking.owner===owner?tracking.rows:[],loading:true,error:''};
    tracking=pending;renderList();
    try{
      const result=await MoshApi.request('/marketing/task-tracking');
      if(String(user()?.id)===owner)pending.rows=list(result.tasks);
    }catch(_){
      pending.error='تعذر تحديث متابعة المهام. جرّب مرة ثانية.';
    }finally{
      pending.loading=false;
      if(tracking===pending&&String(user()?.id)===owner)renderList();
    }
  }
  function renderTrackingRows(rows,numberFrom){
    const labels={awaiting_invoice:'بانتظار الفوترة',completed:'منتهية',invoiced:'تمت الفوترة',archived_invoiced:'تمت الفوترة',archived_no_invoice:'مؤرشفة',cancelled:'ملغاة'};
    const feedback=tracking.loading?'جارٍ تحديث متابعة المهام…':tracking.error;
    const cards=rows.map((t,index)=>{
      const label=labels[t.status]||(t.employeeState==='finished'?'منتهية في القسم الحالي':model.label(t));
      const number=window.MoshTaskUI?.numberText?.(t)?'':(numberFrom+index)+'. ';
      return '<article class="mr49-list-item"><div class="mr49-task-copy"><b>'+number+taskTitleHtml(t)+'</b><small><span data-mosh-language-label="Current department:"><span data-mosh-arabic-source>القسم الحالي:</span></span> '+esc(t.department||'غير محدد')+' · '+esc(label)+'</small></div></article>';
    }).join('');
    return (feedback?'<p role="status">'+esc(feedback)+'</p>':'')+(cards||(!feedback?'<p class="mr49-list-empty"><span data-mosh-language-label="No marketing tasks match the filters."><span data-mosh-arabic-source>لا توجد مهام تسويق مطابقة.</span></span></p>':''));
  }
  function completedViewOpen(){
    return listTab==='completed' && $('mr49ListDialog')?.open;
  }
  function resetCompleted(owner=''){
    completed.controller?.abort();
    completed={owner,rows:[],loaded:false,controller:null,refresh:false,error:false};
  }
  async function loadCompleted(){
    const owner=String(user()?.id||'');
    if(!owner||!canViewCompleted()||!completedViewOpen())return;
    if(completed.owner!==owner)resetCompleted(owner);
    const view=completed;
    if(view.controller)return;
    const controller=new AbortController();
    view.controller=controller;
    view.error=false;
    renderList();
    try {
      const rows=await MoshApi.request('/task-views/completed',{cache:'no-store',signal:controller.signal});
      if(completed!==view||String(user()?.id)!==owner||controller.signal.aborted||!canViewCompleted())return;
      if(!Array.isArray(rows))throw new Error('Invalid completed tasks response');
      view.rows=rows.filter(row=>row?.id!=null&&['submitted','approved'].includes(row.reviewStatus));
      view.loaded=true;
    }catch(_){
      if(completed===view&&!controller.signal.aborted)view.error=true;
    }finally{
      if(completed===view&&String(user()?.id)===owner){
        view.controller=null;
        const reload=view.refresh;
        view.refresh=false;
        renderList();
        if(reload)void loadCompleted();
      }
    }
  }
  function refreshCompleted(){
    if(!canViewCompleted()||!completedViewOpen())return;
    if(completed.owner===String(user()?.id||'')&&completed.controller){completed.refresh=true;return;}
    void loadCompleted();
  }
  function renderCompletedRows(rows,view){
    const label=(ar,en)=>window.MoshLanguage?.markup(ar,en)??esc(ar);
    const feedback=view?.error
      ? '<p class="mr49-error" role="alert">'+label('تعذّر تحديث المهام المنجزة.','Could not refresh completed tasks.')+'</p>'
      : !view?.loaded
        ? '<p role="status">'+label('جارٍ تحميل المهام المنجزة…','Loading completed tasks…')+'</p>'
        : '';
    const cards=rows.map(t=>{
      const status=t.reviewStatus==='approved'
        ? label('معتمدة','Approved')
        : label('بانتظار الاعتماد','Awaiting Approval');
      const details=[t.employeeName?label('الموظف','Employee')+' · '+esc(t.employeeName):'',
        t.department?label(t.department):'',t.customer?esc(t.customer):'',t.completedAt?esc(fmtDate(t.completedAt)):''].filter(Boolean).join(' · ');
      return '<article class="mr49-list-item"><div class="mr49-task-copy"><b>'+taskTitleHtml(t)+'</b>'+
        (details?'<small>'+details+'</small>':'')+'</div><small class="mr49-list-state">'+status+'</small></article>';
    }).join('');
    return feedback+(cards||(!feedback?'<p class="mr49-list-empty">'+label('لا توجد مهام منجزة ضمن هذا العرض.','No completed tasks in this view.')+'</p>':''));
  }
  function renderList(force=false){
    const d=$('mr49ListDialog');if(!d||(!d.open&&!force))return;
    const unfiltered=groups(),g=byCustomer(unfiltered,listCustomer),all=allRows(g);
    const opinions=showOpinions(unfiltered);
    if(listTab==='opinion'&&!opinions)listTab='all';
    const allowTracking=canTrackMarketing();
    const allowCompleted=canViewCompleted();
    if(listTab==='tracking'&&!allowTracking)listTab='all';
    if(!allowCompleted){
      if(completed.owner)resetCompleted();
      if(listTab==='completed')listTab='all';
    }
    const trackingTab=listTab==='tracking',trackingRows=tracking.owner===String(user()?.id)?tracking.rows:[];
    const completedTab=listTab==='completed',completedView=completed.owner===String(user()?.id)?completed:null;
    const choices=trackingTab?trackingRows:completedTab?completedView?.rows||[]:allRows(unfiltered);
    let rows=trackingTab||completedTab?choices:listTab==='all'?all:g[listTab];
    if(listCustomer&&(trackingTab||completedTab))rows=rows.filter(t=>text(t.customer)===listCustomer);
    const q=text(listQuery).toLocaleLowerCase('ar');
    if(q)rows=rows.filter(t=>[t.title,t.customer,t.taskNo,t.number,window.MoshTaskUI?.numberText?.(t),trackingTab||completedTab?t.department:'',completedTab?t.employeeName:''].some(v=>text(v).toLocaleLowerCase('ar').includes(q)));
    const priority=['all','active'].includes(listTab)?window.MoshReceivedOrder?.project(rows):null;
    if(priority)rows=priority.rows;
    const pages=Math.max(1,Math.ceil(rows.length/20));listPage=Math.min(pages,Math.max(1,listPage));
    const clientFlow=window.MoshKeyAccountFlow?.button()||'';
    const visibleRows=rows.slice((listPage-1)*20,listPage*20);
    const receipts=trackingTab||completedTab?[]:visibleRows.map(t=>{
      const action=listReceiptAction(t);
      return action?{action,disabled:window.MoshTaskInbox49.isBusy(t.id)}:null;
    });
    const signature=JSON.stringify([listTab,listQuery,listCustomer,listPage,receipts,priority?.signature,allowTracking,allowCompleted,opinions,clientFlow,completedView?.owner,completedView?.loaded?completedView.rows.length:null,
      completedTab?[!!completedView?.controller,completedView?.error,choices]:trackingTab?[tracking.owner,tracking.loading,tracking.error,trackingRows]:choices.map(t=>[t.id,t._version,t.customer,t.employeeState,t.returnedForRevision,t.taskNo,t.number,t.title,t.workChat?.at(-1)?.id,t.followUpWaiting,t.followUp])]);
    if(!force&&signature===listSignature)return;listSignature=signature;
    showCustomerFilter('mr49Customer',choices,listCustomer);
    const tabs=[['new','جديدة بانتظار الاستلام',g.new.length,'Awaiting receipt'],['active','مهام استلمتها',g.active.length,'Tasks I received'],
      ['returned','معادة للمتابعة',g.returned.length,'Returned for follow-up']];
    if(opinions)tabs.push(['opinion','إبداء الرأي',g.opinion.length,'Feedback requested']);
    tabs.push(['all','الكل',all.length]);
    if(allowCompleted)tabs.push(['completed','مهام منجزة',completedView?.loaded?completedView.rows.filter(t=>!listCustomer||text(t.customer)===listCustomer).length:null,'Completed Tasks']);
    if(allowTracking)tabs.push(['tracking','متابعة مهام التسويق',null]);
    $('mr49ListTabs').innerHTML=tabs.map(([k,label,n,english])=>'<button type="button" data-mr49-tab="'+k+'" aria-pressed="'+String(listTab===k)+'" class="'+(listTab===k?'active':'')+'">'+(window.MoshLanguage?.markup(label,english) ?? esc(label))+(n===null?'':' <b>'+n+'</b>')+'</button>').join('')
      +clientFlow
      +(trackingTab?'<button type="button" data-mr49-track-refresh '+(tracking.loading?'disabled':'')+'>'+(window.MoshLanguage?.markup('تحديث المتابعة','Refresh tracking') ?? 'تحديث المتابعة')+'</button>':'')
      +(completedTab?'<button type="button" data-mr49-completed-refresh '+(completedView?.controller?'disabled':'')+'>'+(window.MoshLanguage?.markup('تحديث السجل','Refresh History')??'تحديث السجل')+'</button>':'');
    $('mr49ListRows').innerHTML=completedTab?renderCompletedRows(visibleRows,completedView):trackingTab?renderTrackingRows(visibleRows,(listPage-1)*20+1):visibleRows.map((t,i)=>{
      const grip=priority?.grip(t)||'';
      return '<article class="mr49-list-item"'+(grip?' data-ready-id="'+esc(t.id)+'"':'')+'>'+grip+taskRow(t,receipts[i])+
        '<small class="mr49-list-state">'+[esc(t.sharedDepartment||t.department),taskLabel(t)].filter(Boolean).join(' · ')+'</small></article>';
    }).join('')||'<p class="mr49-list-empty"><span data-mosh-language-label="No tasks in this view."><span data-mosh-arabic-source>لا توجد مهام ضمن هذا العرض.</span></span></p>';
    returnCaption($('mr49ListPage'),rows.length+' مهمة · صفحة '+listPage+' من '+pages,rows.length+' tasks · Page '+listPage+' of '+pages);
    d.querySelector('[data-mr49-page="-1"]').disabled=listPage<=1;d.querySelector('[data-mr49-page="1"]').disabled=listPage>=pages;
  }
  // Notifications are hints only. Keep one pending read if a save, an open
  // editor or an older in-flight response prevents applying the assignment.
  function requestRefresh(assignmentIds){
    const owner=text(user()?.id);
    if(!owner)return;
    // Merge hints received during one read. A push or a version change always
    // requests reconciliation, even when the task was already in the list.
    const ids=Array.isArray(assignmentIds)?assignmentIds:null;
    if(pendingRead?.owner!==owner)pendingRead={owner,ids};
    else pendingRead.ids=pendingRead.ids&&ids?[...new Set([...pendingRead.ids,...ids])]:null;
    void refreshTasks();
  }
  async function refreshTasks(manual=false){
    const owner=text(user()?.id);
    if(pendingRead&&pendingRead.owner!==owner)pendingRead=null;
    if(!owner||refreshing||document.hidden||busy.size||window.MoshApi?.isSaving?.())return false;
    const pending=!!pendingRead;
    if(!manual){
      if(pending&&pendingRead.ids?.every(id=>mine(task(id)))){pendingRead=null;return true;}
      if(!pending&&Date.now()-lastRefresh<28000)return false;
      if(!$('dashboardApp')?.classList.contains('active')||$('emp47TaskOverlay')?.classList.contains('show')||document.querySelector('dialog[open]'))return false;
      if(Date.now()<retryAt||Date.now()<MoshApi.retryUntil)return false;
    }
    const request={owner};
    refreshing=request;pendingRead=null;
    try{
      const done=await MoshApi.refreshDashboardTasks();
      if(refreshing!==request||owner!==text(user()?.id))return false;
      if(done){lastRefresh=Date.now();retryAt=0;refreshError='';}
      else if(pending)pendingRead={owner,ids:null};
      if(!done&&manual)refreshError='احفظ التعديلات المفتوحة قبل تحديث المهام.';
      return done;
    }catch(error){
      if(refreshing===request&&owner===text(user()?.id)){
        if(pending)pendingRead={owner,ids:null};
        retryAt=Date.now()+5000;
        refreshError='تعذر تحديث المهام من الخادم. البيانات المعروضة هي آخر بيانات محمّلة.';
      }
      return false;
    }finally{
      if(refreshing===request){refreshing=null;renderHome();renderList();}
    }
  }
  window.addEventListener('click',e=>{
    const assignment=e.target.closest?.('[data-home-assign],[data-home-details]');
    if(assignment&&!assignment.disabled){e.preventDefault();void homeAssignment(assignment);return;}
    const b=e.target.closest?.('[data-mr49-open],[data-mr49-list],[data-mr49-refresh],[data-mr49-track-refresh],[data-mr49-completed-refresh],[data-mr49-list-close],[data-mr49-tab],[data-mr49-page],[data-mr49-return-close]');
    if(!b||b.disabled)return;e.preventDefault();e.stopImmediatePropagation();
    if(b.hasAttribute('data-mr49-open'))openTask(b.dataset.mr49Open);
    else if(b.hasAttribute('data-mr49-list'))showList(b.dataset.mr49List,1,b.closest('#wd51HomeRows')?homeQuery:'',b.closest('#mr49Inbox')?homeCustomer:'');
    else if(b.hasAttribute('data-mr49-refresh'))refreshTasks(true);
    else if(b.hasAttribute('data-mr49-list-close'))$('mr49ListDialog')?.close();
    else if(b.hasAttribute('data-mr49-return-close'))closeReturn();
    else if(b.hasAttribute('data-mr49-track-refresh'))loadTracking();
    else if(b.hasAttribute('data-mr49-completed-refresh'))void loadCompleted();
    else if(b.hasAttribute('data-mr49-tab')){listTab=b.dataset.mr49Tab;listPage=1;listSignature='';if(listTab==='tracking')loadTracking();else if(listTab==='completed'){renderList();void loadCompleted();}else renderList();}
    else if(b.hasAttribute('data-mr49-page')){listPage+=Number(b.dataset.mr49Page);renderList();}
  },true);
  document.addEventListener('input',e=>{if(e.target.id==='mr49ReturnReason')e.target.setCustomValidity('');});
  document.addEventListener('mosh:work-manager-changed',event=>{
    renderHome();renderList();
    if(!event.detail.changed.includes('marketing'))return;
    tracking={owner:'',rows:[],loading:false,error:''};
    renderList();
    if(listTab==='tracking'&&$('mr49ListDialog')?.open)void loadTracking();
  });
  document.addEventListener('mosh:permissions-applied',()=>{renderHome();renderList();});
  window.addEventListener('mosh-follow-up-changed',()=>{renderHome();renderList();});
  ['mosh:saved','mosh:refreshed','mosh:tasks-refreshed'].forEach(name=>document.addEventListener(name,()=>{if(name==='mosh:refreshed')refreshError='';renderHome();renderList();window.MoshEmployeeTaskWorkflow48?.render?.(true);}));
  document.addEventListener('mosh:tasks-refreshed',refreshCompleted);
  document.addEventListener('mosh:saved',event=>{if(list(event.detail?.changes).some(change=>change.resource==='tasks'))refreshCompleted();});
  for(const event of ['mosh:logout-complete','mosh:session-expired']){
    document.addEventListener(event,()=>{
      resetCompleted();receiptNoticeOwner='';
      refreshing=pendingRead=null;lastRefresh=retryAt=0;refreshError='';
      homeCustomer=listCustomer='';
      listSignature='';
      showCustomerFilter('wd51HomeCustomer',[],'');
      showCustomerFilter('mr49Customer',[],'');
      knownNew=null;arrivals=[];homeOwner='';cardSignature='';
      $('wd51Arrival')?.replaceChildren();
      $('wd51Distribution')?.replaceChildren();
    });
  }
  function catchUp(){
    if(!document.hidden&&!refreshing&&$('dashboardApp')?.classList.contains('active')&&Date.now()-lastRefresh>1000)requestRefresh();
  }
  document.addEventListener('visibilitychange',catchUp);
  window.addEventListener('online',catchUp);
  function installDepartmentFollowUp(){
    const followUpPanel=$('marketingFollowUpPanel'),tasksView=$('tasksApp');
    if(!followUpPanel||!tasksView||followUpPanel.dataset.bound)return;
    const toggle=$('marketingFollowUpToggle'),panel=$('marketingFollowUpList');
    followUpPanel.dataset.bound='1';
    let requestNumber=0;
    const box=followUpPanel.querySelector('[data-follow-up-rows]'),pageKey='marketing_follow_up';
    let loadedRows=null;
    function renderFollowUpTable(){
      if(panel.hidden||!loadedRows)return;
      const activeSearch=box.querySelector('.app-list-search')===document.activeElement;
      const page=filterAndPageAppList(pageKey,loadedRows,t=>[t.title,t.customer,t.department,t.assignee].join(' '));
      const statuses={awaiting_invoice:'بانتظار الفوترة',invoiced:'تمت الفوترة',completed:'منتهية',archived_invoiced:'مؤرشفة بعد الفوترة',archived_no_invoice:'مؤرشفة دون فوترة',cancelled:'ملغاة'};
      const lines=page.items.map((t,i)=>{
        const status=statuses[t.status]||(t.employeeState==='finished'&&t.department==='المهمات'?'بانتظار المتابعة':model.label(t));
        return '<tr>'+[page.start+i+1,t.title,t.customer,t.department,t.assignee,status].map(value=>'<td>'+esc(value||'—')+'</td>').join('')+'</tr>';
      });
      box.innerHTML='<div style="overflow-x:auto"><table class="list-table" data-task-sequence aria-label="مهام المتابعة" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;مهام المتابعة&quot;,&quot;Follow-up Tasks&quot;]}"><thead><tr>'+
        ['تسلسل','عنوان المهمة','العميل','القسم الحالي','الموظف','الحالة'].map(label=>'<th scope="col">'+label+'</th>').join('')+
        '</tr></thead><tbody>'+(lines.join('')||'<tr><td colspan="6"><span data-mosh-language-label="No matching tasks."><span data-mosh-arabic-source>لا توجد مهام مطابقة.</span></span></td></tr>')+'</tbody></table></div>'+
        appListPagerHtml(pageKey,page,{placeholder:'بحث بالمهمة أو العميل أو القسم أو الموظف'});
      if(activeSearch)box.querySelector('.app-list-search')?.focus({preventScroll:true});
    }
    document.addEventListener('mosh:page-follow-up',renderFollowUpTable);
    async function showDepartmentFollowUp(){
      const request=++requestNumber,actor=user();
      const manager=typeof getDepartmentManager==='function'&&getDepartmentManager('التسويق','work');
      const visible=tasksView.classList.contains('active')&&window.MoshAuth37?.canOpenTasksSection?.()===true&&canTrackMarketing()&&String(manager?.id)===String(actor?.employeeId);
      followUpPanel.hidden=!visible;
      if(!visible)toggle.setAttribute('aria-expanded','false');
      panel.hidden=!visible||toggle.getAttribute('aria-expanded')!=='true';
      if(panel.hidden){loadedRows=null;box.replaceChildren();return;}
      window.MoshLanguage ? window.MoshLanguage.setText(box,'جارٍ تحميل المهام…') : (box.textContent='جارٍ تحميل المهام…');
      try{
        const response=await MoshApi.request('/marketing/task-tracking?followUp=1');
        if(request!==requestNumber||actor.id!==user()?.id)return;
        loadedRows=list(response.tasks);
        renderFollowUpTable();
      }catch(_){if(request===requestNumber)window.MoshLanguage ? window.MoshLanguage.setText(box,'تعذّر تحميل مهام المتابعة.') : (box.textContent='تعذّر تحميل مهام المتابعة.');}
    }
    toggle.addEventListener('click',()=>{
      toggle.setAttribute('aria-expanded',String(toggle.getAttribute('aria-expanded')!=='true'));
      showDepartmentFollowUp();
    });
    new MutationObserver(showDepartmentFollowUp).observe(tasksView,{attributes:true,attributeFilter:['class']});
    for(const event of ['mosh:saved','mosh:refreshed','mosh:permissions-applied','mosh:logout-complete'])document.addEventListener(event,showDepartmentFollowUp);
    showDepartmentFollowUp();
  }
  document.addEventListener('mosh:page-mounted',event=>{
    if(event.detail.app==='tasks')installDepartmentFollowUp();
  });
  installDepartmentFollowUp();
  window.addEventListener('focus',catchUp);
  // Both layouts must use the same personal scope, receipt cycles and assignment queues.
  function boardProjection(){
    const g=groups(),requests=window.MoshGovernance34?.pendingHrApprovals?.()||[];
    return {...g,showOpinions:showOpinions(g),completed:canViewCompleted(),requests:requests.length,
      distribution:distributionHtml(allRows(g),window.MoshAlerts19?.pendingAssignments?.()||[]),
      clientFlow:window.MoshKeyAccountFlow?.button(null,'mr49-all')||'',refreshError};
  }
  window.MoshTaskInbox49={version:'task-inbox-r1',model,renderHome,revealTask,showList,renderList,openTask,perform,needsMarketingApproval,chooseMarketingIntent,nextReceiptAction,requestReturn,actionHtml,cyclePanel,finishMessage,canTrackMarketing,isBusy:id=>busy.has(String(id)),error:id=>errors.get(String(id))||'',refreshTasks,requestRefresh,boardProjection,preserveDistribution,listReceiptAction};
  renderHome();
  setInterval(()=>{if(pendingRead)void refreshTasks();renderHome();renderList();},1500);
  setInterval(()=>refreshTasks(false),30000);
})();
