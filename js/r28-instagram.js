/* MOSH R28 — official Instagram outbox. Server records, permissions and status are authoritative.
 * Existing customer socialHub records remain read-only history, never proof of publication. */
(function () {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const E = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const display=source=>{
 const language=window.MoshLanguage;
 return language&&language.sourceUi(source)!==source ? language.uiHtml(source) : E(source);
};
  const local=(value,english)=>window.MoshLanguage?.markup(value,english)??E(value);
  const localizedAttribute=(name,source,original=source,english)=>window.MoshLanguage?.translatedAttributes(name,source,original,english)??'';
  const historyActions={approve:'اعتماد',return:'إعادة للتعديل',reject:'إعادة للتعديل (سجل سابق)',reject_final:'رفض نهائي',cancel:'إلغاء طلب النشر'};
  function historyLabel(action){
    const label=Object.hasOwn(historyActions,action)?historyActions[action]:Object.hasOwn(labels,action)?labels[action]:null;
    return label?local(label):E(action);
  }
  function accountOption(account,selectedId){
    const name='@'+String(account.username||'');
    const status=accountLabels[account.status]||account.status||'';
    const original=name+' — '+status;
    const english=name+' — '+(window.MoshLanguage?.translation(status)??status);
    return `<option value="${E(account.id)}"${account.id===selectedId?' selected':''}${localizedAttribute('label',original,null,english)}>${E(original)}</option>`;
  }
  const metricLabel=(key,title)=>local(title,{views:'Views',reach:'Reach',saved:'Saves',total_interactions:'Interactions'}[key]);
  const api = () => window.MoshApi;
  const ui = () => window.MoshUI19;
  const uid = () => crypto.randomUUID();
  const owner = () => String(api()?.user?.id || '');
  const customers = () => (typeof state !== 'undefined' && Array.isArray(state.customers) ? state.customers : []).filter(c => !c.deletedAt);
  const labels = {draft:'مسودة',pending_approval:'بانتظار الاعتماد',scheduled:'مجدول',queued:'بانتظار التنفيذ',preparing:'تجهيز الوسائط',processing:'يعالج Instagram الوسائط',publishing:'جارٍ النشر',reconciling:'جارٍ التحقق من النشر',published:'منشور بتأكيد Instagram',rejected:'معاد للتعديل',rejected_final:'مرفوض نهائياً',failed:'تعذر التنفيذ',blocked:'متوقف',uncertain:'النتيجة غير مؤكدة',cancelled:'أُلغي طلب النشر'};
  const accountLabels = {connected:'متصل رسمياً',expired:'انتهى الاتصال',disconnected:'مفصول',revoked:'أُلغي التفويض',deleted:'حُذفت بيانات الربط'};
  const workable = ['queued','scheduled','preparing','processing','publishing','reconciling'];
  const editable = ['draft','rejected','failed','blocked','cancelled'];
  const cancellable = ['draft','rejected','pending_approval','scheduled','queued','failed','blocked'];
  const filters = {all:'الكل',draft:'المسودات',pending_approval:'للاعتماد',scheduled:'قائمة النشر',published:'المنشور',attention:'يحتاج متابعة'};
  let selected = '', model = null, generation = 0, filter = 'all', loading = false;
  const host = () => $('#marketingSocialHubContent');
  const cap = key => !!model?.capabilities?.[key];
  const notice = (message, bad = false) => ui()?.toast ? ui().toast(message, bad) : api()?.showError(new Error(message));
  const stamp = value => { if (!value) return '—'; const date = new Date(value); return Number.isFinite(date.getTime()) ? date.toLocaleString((window.MoshLanguage?.locale('ar') ?? 'ar'), {year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}) : '—'; };
  const badge = status => `<span class="ig28-badge ig28-${E(status)}">${labels[status]?(window.MoshLanguage?.markup(labels[status])??E(labels[status])):E(status)}</span>`;
  const button = (text, action, id = '', primary = false, disabled = false) => `<button type="button" class="ig28-btn${primary?' primary':''}" data-ig28="${E(action)}" data-id="${E(id)}"${disabled?' disabled':''}>${display(text)}</button>`;
  const dialog = (id, title, html, dirty = false) => {
    const d = ui().dialog(id,title,`<div class="ig28 ig28-form">${html}</div>`,{wide:true,dirty});
    d.classList.add('ig28-dialog'); return d;
  };
  const errorBox = () => '<p class="ig28-error" data-ig28-error role="alert" hidden></p>';
  function errorIn(d, e) { const box = $('[data-ig28-error]',d); if (box) {box.hidden=false;const message=e?.message||String(e);if(window.MoshLanguage)window.MoshLanguage.setText(box,message);else box.textContent=message;} else notice(e?.message||String(e),true); }
  function busy(d, value) {
    d.setAttribute('aria-busy',String(value));
    d.querySelectorAll('button,input,select,textarea').forEach(el => { if (value) {el.dataset.ig28WasDisabled=el.disabled?'1':'0';el.disabled=true;} else if ('ig28WasDisabled' in el.dataset) {el.disabled=el.dataset.ig28WasDisabled==='1';delete el.dataset.ig28WasDisabled;} });
  }
  async function retry(path, options) {
    // A repeated HTTP request carries the same server-side idempotency key.
    try {return await api().request(path,options);} catch (e) {if (!e.network) throw e;return api().request(path,options);}
  }
  function sameUser(who) { if (owner()!==who) throw new Error('تغير الحساب أثناء العملية؛ أعد فتح القسم.'); }
  function shell() {
    const app = $('#socialApp'); if (!app) return null;
    app.classList.add('ig28-open');
    let h = host(); if (!h) {h=document.createElement('div');h.id='marketingSocialHubContent';app.append(h);}
    const normal = $('#socialAppContent'); if (normal) normal.style.display='none';
    h.style.display='block'; const crumb=$('#crumb');if(crumb)crumb.innerHTML='<b><span data-mosh-language-label="Social Media"><span data-mosh-arabic-source>قسم السوشال ميديا</span></span></b> / '+local('إدارة السوشال ميديا');return h;
  }
  function leave() {
    ++generation;loading=false;
    $('#socialApp')?.classList.remove('ig28-open');
    if (host()) host().style.display='none';
  }
  // Preserve the existing marketing navigation: social content is one separate view.
  document.addEventListener('click', e => {
    const target=e.target.closest?.('#socialApp .menu-strip button,#socialApp .menu-strip a');
    if(target&&!target.closest('#socialHubTab'))leave();
  },true);
  for(const name of ['openDashboard','openView','openCustomer','openRunning']) {
    const module=window.MoshMarketingV33, original=module?.[name];
    if(typeof original==='function')module[name]=function(){leave();return original.apply(this,arguments);};
  }
  async function load(customerId = selected) {
    const h=host(); if (!h) return;
    selected=String(customerId || customers()[0]?.id || '');
    const ticket=++generation, who=owner(); loading=true; model=null;render();
    if (!selected) {loading=false;render();return;}
    try {
      const result=await api().request('/social/instagram?'+new URLSearchParams({customerId:selected}));
      if (ticket!==generation || owner()!==who) return;
      model=result;loading=false;render();
    } catch (e) {
      if (ticket!==generation || owner()!==who) return;
      loading=false;model={error:e.message};render();
    }
  }
  function legacyHtml() {
    const c=customers().find(x=>String(x.id)===selected),old=c?.marketingProfile?.socialHub;
    const accounts=Array.isArray(old?.accounts)?old.accounts:[],posts=Array.isArray(old?.posts)?old.posts:[];
    if (!accounts.length&&!posts.length) return '';
    return `<details class="ig28-panel ig28-legacy"><summary><span data-mosh-language-label="Previous records —"><span data-mosh-arabic-source>السجل السابق —</span></span> ${accounts.length} <span data-mosh-language-label="Set up an account and"><span data-mosh-arabic-source>تعريف حساب و</span></span>${posts.length} <span data-mosh-language-label="Content history"><span data-mosh-arabic-source>سجل محتوى</span></span></summary><p class="ig28-muted"><span data-mosh-language-label="These previous records are kept for reference. They do not confirm an Instagram connection or a published post. They do not create scheduled jobs."><span data-mosh-arabic-source>هذه بيانات النسخة السابقة محفوظة كما هي للرجوع إليها. حالاتها ليست إثبات اتصال أو نشر لدى Instagram، ولا تُنفّذ كجدولة تلقائية.</span></span></p><div class="ig28-legacy-list">${accounts.map(a=>`<article><strong>${a.pageName||a.handle?E(a.pageName||a.handle):local('تعريف حساب')}</strong><span>${E(a.platform||'')} · ${local('تعريف سابق غير موثّق')}</span></article>`).join('')}${posts.slice().reverse().map(p=>`<article><strong>${p.text||p.attachmentName?E(p.text||p.attachmentName):local('محتوى سابق')}</strong><span>${E(stamp(p.createdAt))} · ${E(p.status||'')} ${local('في السجل القديم')}</span>${p.attachmentKey?button((window.MoshLanguage?window.MoshLanguage.uiCaption('فتح المرفق السابق',"Open Previous Attachment"):('فتح المرفق السابق')),'file',p.attachmentKey):''}</article>`).join('')}</div></details>`;
  }
  function postHtml(p) {
    const a=(model.accounts||[]).find(x=>x.id===p.accountId);
    const creator=String(p.createdById)===owner(), ownSubmission=String(p.submittedById||p.createdById)===owner();
    let actions=button((window.MoshLanguage?window.MoshLanguage.uiCaption('التفاصيل',"Details"):('التفاصيل')),'details',p.id);
    if (cap('compose')&&editable.includes(p.status)) actions+=button((window.MoshLanguage?window.MoshLanguage.uiCaption('تعديل المحتوى',"Edit content"):('تعديل المحتوى')),'edit',p.id);
    if (p.status==='pending_approval'&&cap('approve')&&(!ownSubmission||cap('configure'))) actions+=button((window.MoshLanguage?window.MoshLanguage.uiCaption('اعتماد',"Approve"):('اعتماد')),'approve',p.id,true)+button((window.MoshLanguage?window.MoshLanguage.uiCaption('إعادة للتعديل',"Return for Revision"):('إعادة للتعديل')),'return',p.id)+button((window.MoshLanguage?window.MoshLanguage.uiCaption('رفض نهائي',"Reject permanently"):('رفض نهائي')),'reject',p.id);
    if (workable.includes(p.status)&&p.status!=='scheduled') actions+=button((window.MoshLanguage?window.MoshLanguage.uiCaption('تحقق من الحالة',"Check Status"):('تحقق من الحالة')),'check',p.id);
    if (cancellable.includes(p.status)&&(creator||cap('approve'))) actions+=button((window.MoshLanguage?window.MoshLanguage.uiCaption('إلغاء طلب النشر',"Cancel Publication Request"):('إلغاء طلب النشر')),'cancel',p.id);
    if (p.status==='published'&&p.mediaId&&cap('insights')) actions+=button((window.MoshLanguage?window.MoshLanguage.uiCaption('إحصائيات المنشور',"Post statistics"):('إحصائيات المنشور')),'post-insights',p.id);
    return `<article class="ig28-post"><div class="ig28-post-top"><span class="ig28-kind">${(window.MoshLanguage?window.MoshLanguage.uiHtml(((p.mediaKind==='reel')?(window.MoshLanguage.uiCaption('ريلز · MP4',"Reels · MP4")):(window.MoshLanguage.uiCaption('صورة · JPEG',"Image · JPEG")))):(p.mediaKind==='reel'?'ريلز · MP4':'صورة · JPEG'))} · <bdi>${a?.username?'@'+E(a.username):'لم يُحدّد حساب'}</bdi></span>${badge(p.status)}</div><p class="ig28-caption">${p.caption?E(p.caption):local('محتوى بدون نص مرفق')}</p><div class="ig28-post-meta"><span>${E(p.createdBy||'')} · ${E(stamp(p.createdAt))}</span>${p.scheduledAt?`<span><span data-mosh-language-label="Publish time:"><span data-mosh-arabic-source>موعد النشر:</span></span> ${E(stamp(p.scheduledAt))}</span>`:''}${p.publishedAt?`<span><span data-mosh-language-label="Publishing confirmation:"><span data-mosh-arabic-source>تأكيد النشر:</span></span> ${E(stamp(p.publishedAt))}</span>`:''}</div>${p.lastError?`<p class="ig28-inline-warning">${local(p.lastError)}</p>`:''}<footer class="ig28-actions">${actions}</footer></article>`;
  }
  function render() {
    const h=host(); if (!h) return;
    const list=customers(),c=list.find(x=>String(x.id)===selected);
    const head=`${window.MoshSocial34?.bar('instagram',selected)||''}<header class="ig28-head"><div><span class="ig28-eyebrow">MOSH / SOCIAL MEDIA</span><h2><span data-mosh-language-label="Manage Social Media"><span data-mosh-arabic-source>إدارة السوشال ميديا</span></span></h2><p><span data-mosh-language-label="Customer accounts, content, and approval. Publishing runs separately from tasks."><span data-mosh-arabic-source>حسابات العملاء، المحتوى والاعتماد — النشر مستقل عن المهام.</span></span></p></div><label><span data-mosh-language-label="Customer"><span data-mosh-arabic-source>العميل</span></span><select id="ig28Customer" aria-label="العميل" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;العميل&quot;,&quot;Customer&quot;]}">${list.map(x=>`<option value="${E(x.id)}"${String(x.id)===selected?' selected':''}>${E(MoshCustomerNames36.display(x))}</option>`).join('')}</select></label><div class="ig28-actions">${button((window.MoshLanguage?window.MoshLanguage.uiCaption('لوحة السوشال ميديا',"Social Media Dashboard"):('لوحة السوشال ميديا')),'back')}${button((window.MoshLanguage?window.MoshLanguage.uiCaption('تحديث الاتصال',"Refresh Connection"):('تحديث الاتصال')),'refresh')}${cap('configure')?button((window.MoshLanguage?window.MoshLanguage.uiCaption('إعدادات Instagram',"Instagram Settings"):('إعدادات Instagram')),'config'):''}</div></header>`;
    if (!list.length) {h.innerHTML='<div class="ig28"><section class="ig28-panel ig28-empty"><span data-mosh-language-label="Add a customer from the customer directory first."><span data-mosh-arabic-source>أضف عميلاً من دليل العملاء أولاً.</span></span></section></div>';return;}
    if (loading) {h.innerHTML=`<div class="ig28">${head}<section class="ig28-panel ig28-empty" role="status"><span class="ig28-spinner"></span> <span data-mosh-language-label="Loading customer details from the server…"><span data-mosh-arabic-source>جارٍ تحميل بيانات العميل من الخادم…</span></span></section></div>`;return;}
    if (model?.error) {h.innerHTML=`<div class="ig28">${head}<div class="ig28-error" role="alert">${local(model.error)}</div></div>`;return;}
    if (!model) return;
    const posts=model.posts||[],accounts=model.accounts||[],config=model.configuration||{};
    const counts=[['حسابات متصلة',accounts.filter(a=>a.status==='connected').length],['مسودات',posts.filter(p=>p.status==='draft').length],['بانتظار الاعتماد',posts.filter(p=>p.status==='pending_approval').length],['بقائمة النشر',posts.filter(p=>workable.includes(p.status)).length]];
    const rows=posts.filter(p=>filter==='all'||filter==='scheduled'&&workable.includes(p.status)||filter==='attention'&&['rejected','rejected_final','failed','blocked','uncertain'].includes(p.status)||p.status===filter);
    h.innerHTML=`<div class="ig28">${head}<div class="ig28-service"><span class="${config.configured?'ig28-ok':''}">${(window.MoshLanguage?window.MoshLanguage.uiHtml(((config.configured)?(window.MoshLanguage.uiCaption('✓ إعداد الربط موجود',"✓ Connection settings found")):(window.MoshLanguage.uiCaption('إعداد تطبيق Meta غير مكتمل',"Meta app setup incomplete")))):(config.configured?'✓ إعداد الربط موجود':'إعداد تطبيق Meta غير مكتمل'))}</span><span class="${config.scheduler?.active?'ig28-ok':''}">${(window.MoshLanguage?window.MoshLanguage.uiHtml(((config.scheduler?.active)?(window.MoshLanguage.uiCaption('✓ عامل الجدولة نشط',"✓ Scheduling worker active")):(window.MoshLanguage.uiCaption('عامل الجدولة غير مشغّل',"Scheduling worker is inactive")))):(config.scheduler?.active?'✓ عامل الجدولة نشط':'عامل الجدولة غير مشغّل'))}${config.scheduler?.lastRunAt?' · آخر اتصال '+E(stamp(config.scheduler.lastRunAt)):''}</span></div><div class="ig28-kpis">${counts.map(([title,n])=>`<article><span>${metricLabel(key,title)}</span><strong>${n}</strong></article>`).join('')}</div>
    <section class="ig28-panel"><header class="ig28-section-head"><div><h3><span data-mosh-language-label="Accounts"><span data-mosh-arabic-source>حسابات</span></span> ${c?.name?E(c.name):local('العميل')}</h3><p><span data-mosh-language-label="The official connection appears once Instagram approves it."><span data-mosh-arabic-source>الاتصال الرسمي يظهر فقط بعد موافقة Instagram.</span></span></p></div>${cap('connect')?button((window.MoshLanguage?window.MoshLanguage.uiCaption('ربط Instagram رسمي',"Connect Instagram"):('ربط Instagram رسمي')),'connect','',true):''}</header><div class="ig28-accounts">${accounts.map(a=>`<article class="ig28-account"><div class="ig28-account-icon" aria-hidden="true">IG</div><div class="ig28-account-name"><strong><bdi>${a.username?'@'+E(a.username):'حساب غير متصل'}</bdi></strong><span class="${a.status==='connected'?'ig28-ok':''}">${accountLabels[a.status]?local(accountLabels[a.status]):E(a.status)}</span><small>${a.expiresAt?local('صلاحية الاتصال حتى')+' '+E(stamp(a.expiresAt)):''}</small></div><div class="ig28-actions">${cap('insights')&&a.status==='connected'?button((window.MoshLanguage?window.MoshLanguage.uiCaption('الإحصائيات',"Insights"):('الإحصائيات')),'insights',a.id):''}${cap('connect')&&a.status==='connected'?button((window.MoshLanguage?window.MoshLanguage.uiCaption('فصل الربط',"Disconnect"):('فصل الربط')),'disconnect',a.id):''}</div></article>`).join('')||'<div class="ig28-empty"><span data-mosh-language-label="This customer does not have a connected Instagram account yet. To connect it, authorize access to the account."><span data-mosh-arabic-source>لا يوجد حساب Instagram متصل لهذا العميل بعد. تعريف اسم المستخدم وحده لا يكفي للربط.</span></span></div>'}</div></section>
    <section class="ig28-panel"><header class="ig28-section-head"><div><h3><span data-mosh-language-label="Content and publishing"><span data-mosh-arabic-source>المحتوى والنشر</span></span></h3><p><span data-mosh-language-label="Publish now:"><span data-mosh-arabic-source>النشر المباشر:</span></span> ${(window.MoshLanguage?window.MoshLanguage.uiHtml(((cap('direct'))?(window.MoshLanguage.uiCaption('مسموح',"Allowed")):(window.MoshLanguage.uiCaption('يحتاج اعتماداً',"Requires approval")))):(cap('direct')?'مسموح':'يحتاج اعتماداً'))} <span data-mosh-language-label="· Direct scheduling:"><span data-mosh-arabic-source>· الجدولة المباشرة:</span></span> ${(window.MoshLanguage?window.MoshLanguage.uiHtml(((cap('schedule'))?(window.MoshLanguage.uiCaption('مسموحة',"Allowed")):(window.MoshLanguage.uiCaption('تحتاج اعتماداً',"Requires approval")))):(cap('schedule')?'مسموحة':'تحتاج اعتماداً'))}<span data-mosh-language-label=". Drafts stay unpublished until you submit them."><span data-mosh-arabic-source>. المسودة لا تنشر تلقائياً.</span></span></p></div>${cap('compose')?button((window.MoshLanguage?window.MoshLanguage.uiCaption('+ إنشاء محتوى',"+ Create Content"):('+ إنشاء محتوى')),'compose','',true):''}</header><nav class="ig28-filters" aria-label="تصفية المحتوى" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;تصفية المحتوى&quot;,&quot;Filter content&quot;]}">${Object.entries(filters).map(([key,title])=>`<button type="button" data-ig28="filter" data-id="${key}" class="${filter===key?'active':''}" aria-pressed="${filter===key}">${local(title)}</button>`).join('')}</nav><div class="ig28-posts">${rows.map(postHtml).join('')||'<div class="ig28-empty"><span data-mosh-language-label="There is no content in this view."><span data-mosh-arabic-source>لا يوجد محتوى ضمن هذا العرض.</span></span></div>'}</div></section>${legacyHtml()}<p class="ig28-footnote"><span data-mosh-language-label="This version supports images and Reels. Publishing leaves task status unchanged and creates no automatic accounting entry."><span data-mosh-arabic-source>الصورة والريلز في هذا الإصدار. لا يُغيّر النشر حالة أي مهمة، ولا يُنشئ قيداً محاسبياً تلقائياً.</span></span></p></div>`;
  }
  function compose(existing = null) {
    if (!cap('compose')) return;
    const who=owner(), customerId=selected, accounts=model.accounts||[], requestId=uid();
    const initial={...(existing||{})}; let fileKey=initial.attachmentKey||'', uploadedFile=null, pendingPayload=null;
    const when=initial.scheduledAt?new Date(new Date(initial.scheduledAt).getTime()-new Date(initial.scheduledAt).getTimezoneOffset()*60000).toISOString().slice(0,16):'';
    const zone=Intl.DateTimeFormat().resolvedOptions().timeZone;
    const d=dialog('ig28Compose',(window.MoshLanguage?((existing)?(window.MoshLanguage.uiCaption('تعديل المحتوى',"Edit content")):(window.MoshLanguage.uiCaption('إنشاء محتوى Instagram',"Create Instagram content"))):(existing?'تعديل المحتوى':'إنشاء محتوى Instagram')),`<p class="ig28-muted">${E(customers().find(c=>String(c.id)===customerId)?.name||'')} <span data-mosh-language-label="· Immediate publishing and scheduling require separate permissions. Without direct access, the action goes for approval."><span data-mosh-arabic-source>· النشر الفوري والجدولة صلاحيتان مستقلتان؛ يُحال الإجراء للاعتماد عندما لا تملك صلاحيته المباشرة.</span></span></p><div class="ig28-grid"><label><span data-mosh-language-label="Instagram account"><span data-mosh-arabic-source>حساب Instagram</span></span><select id="ig28Account"><option value="" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Set before publishing&quot;]}">يُحدّد قبل النشر</option>${accounts.map(account=>accountOption(account,initial.accountId)).join('')}</select></label><label><span data-mosh-language-label="Content type"><span data-mosh-arabic-source>نوع المحتوى</span></span><select id="ig28Kind"><option value="image"${initial.mediaKind!=='reel'?' selected':''}${localizedAttribute('label','صورة واحدة — JPEG',null,'Single image — JPEG')} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Single Photo — JPEG&quot;]}">صورة واحدة — JPEG</option><option value="reel"${initial.mediaKind==='reel'?' selected':''}${localizedAttribute('label','ريلز — MP4',null,'Reel — MP4')} data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Reel — MP4&quot;]}">ريلز — MP4</option></select></label></div><label><span data-mosh-language-label="Post text"><span data-mosh-arabic-source>نص المنشور</span></span><textarea id="ig28Caption" rows="5" maxlength="2200" placeholder="اكتب النص المرافق للمحتوى…"${localizedAttribute('placeholder','اكتب النص المرافق للمحتوى…')} data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;اكتب النص المرافق للمحتوى…&quot;,&quot;Write a caption for the content…&quot;]}">${E(initial.caption||'')}</textarea><small id="ig28Chars">${(initial.caption||'').length} / 2200</small></label><label class="ig28-upload"><span data-mosh-language-label="Image or video"><span data-mosh-arabic-source>الصورة أو الفيديو</span></span><input type="file" id="ig28File" accept="image/jpeg,video/mp4"><span id="ig28FileLabel">${initial.attachmentName?E(initial.attachmentName):local('لم يُرفق ملف بعد')}</span><small><span data-mosh-language-label="JPEG up to 8 MB with an aspect ratio between 4:5 and 1.91:1, or MP4 up to 25 MB. Instagram determines whether the video is accepted."><span data-mosh-arabic-source>JPEG حتى 8 ميغابايت بنسبة من 4:5 إلى 1.91:1، أو MP4 حتى 25 ميغابايت. قبول الفيديو النهائي يعتمد على معالجة Instagram.</span></span></small></label><label><span data-mosh-language-label="Scheduled time"><span data-mosh-arabic-source>موعد الجدولة</span></span><input id="ig28When" type="datetime-local" value="${E(when)}"><small><span data-mosh-language-label="Time zone:"><span data-mosh-arabic-source>الموعد بحسب</span></span> ${zone?E(zone):local('توقيت جهازك')}<span data-mosh-language-label=". The server stores this in a consistent time zone. Scheduling requires an active worker."><span data-mosh-arabic-source>، ويُحفظ بتوقيت موحّد على السيرفر. تحتاج الجدولة عاملاً نشطاً.</span></span></small></label>${errorBox()}<footer class="ig28-actions"><button type="button" class="ig28-btn primary" data-save-mode="draft"><span data-mosh-language-label="Save draft"><span data-mosh-arabic-source>حفظ مسودة</span></span></button><button type="button" class="ig28-btn" data-save-mode="schedule">${(window.MoshLanguage?window.MoshLanguage.uiHtml(((cap('schedule'))?(window.MoshLanguage.uiCaption('اعتماد الجدولة',"Scheduling approval")):(window.MoshLanguage.uiCaption('إرسال الجدولة للاعتماد',"Submit schedule for approval")))):(cap('schedule')?'اعتماد الجدولة':'إرسال الجدولة للاعتماد'))}</button><button type="button" class="ig28-btn" data-save-mode="publish">${(window.MoshLanguage?window.MoshLanguage.uiHtml(((cap('direct'))?(window.MoshLanguage.uiCaption('نشر الآن',"Publish now")):(window.MoshLanguage.uiCaption('إرسال للنشر والاعتماد',"Submit for publishing and approval")))):(cap('direct')?'نشر الآن':'إرسال للنشر والاعتماد'))}</button><button type="button" class="ig28-btn" data-r19-close="ig28Compose"><span data-mosh-language-label="Cancel"><span data-mosh-arabic-source>إلغاء</span></span></button></footer>`,true);
    $('#ig28Caption',d).addEventListener('input',e=>{$('#ig28Chars',d).textContent=e.target.value.length+' / 2200';});
    window.Mosh34.attachFileClear($('#ig28File',d),{nameElement:$('#ig28FileLabel',d),emptyText:initial.attachmentName||'لم يُرفق ملف بعد',onClear:()=>{fileKey=initial.attachmentKey||'';uploadedFile=null;}});
    async function save(mode) {
      if (d.getAttribute('aria-busy')==='true') return;
      busy(d,true);
      try {
        sameUser(who);const file=$('#ig28File',d).files?.[0],kind=$('#ig28Kind',d).value;
        if (file&&uploadedFile!==file) {
          const isJpeg=/\.jpe?g$/i.test(file.name)&&(!file.type||file.type==='image/jpeg');
          const isMp4=/\.mp4$/i.test(file.name)&&(!file.type||file.type==='video/mp4');
          if ((kind==='image'&&!isJpeg)||(kind==='reel'&&!isMp4)) throw new Error('اختر نوع الملف المطابق للمحتوى: JPEG للصورة أو MP4 للريلز.');
          if (file.size>(kind==='image'?8:25)*1024*1024) throw new Error('حجم الملف يتجاوز الحد المسموح.');
        }
        const accountId=$('#ig28Account',d).value,rawWhen=$('#ig28When',d).value;
        if (mode!=='draft'&&!accounts.some(a=>a.id===accountId&&a.status==='connected')) throw new Error('اختر حساباً متصلاً رسمياً قبل طلب النشر.');
        if (mode!=='draft'&&!file&&!fileKey) throw new Error('أرفق صورة أو فيديو؛ لا يمكن نشر النص منفرداً.');
        if (mode==='schedule'&&(!rawWhen||!Number.isFinite(new Date(rawWhen).getTime())||new Date(rawWhen).getTime()<=Date.now())) throw new Error('حدد موعداً مستقبلياً للجدولة.');
        if (file&&uploadedFile!==file) {
          // Upload only once per chosen File. The server verifies content MIME, ownership and image ratio.
          const key='IG28-'+uid();fileKey=await api().upload({key,kind:'instagram',name:file.name,type:file.type,size:file.size,blob:file});uploadedFile=file;
        }
        sameUser(who);
        const payload={customerId,accountId,caption:$('#ig28Caption',d).value,mediaKind:kind,attachmentKey:fileKey,mode,scheduledAt:mode==='schedule'?new Date(rawWhen).toISOString():null,_version:initial._version||0};
        const encoded=JSON.stringify(payload);
        if (!pendingPayload || pendingPayload.encoded!==encoded) pendingPayload={encoded,body:{...payload,requestId:pendingPayload?uid():requestId}};
        const saved=await retry('/social/posts'+(existing?'/'+encodeURIComponent(existing.id):''),{method:existing?'PATCH':'POST',body:pendingPayload.body});
        sameUser(who);busy(d,false);ui().close('ig28Compose',true);
        notice(labels[saved.status]||'حُفظ المحتوى على الخادم.');if(selected===customerId)await load(customerId);
      } catch(e) {busy(d,false);errorIn(d,e);}
    }
    d.querySelectorAll('[data-save-mode]').forEach(b=>b.addEventListener('click',()=>save(b.dataset.saveMode)));
    d._r19Save=()=>save('draft');
  }
  async function configure() {
    if (!cap('configure')) return;
    const who=owner(),c=await api().request('/social/instagram/configuration');sameUser(who);
    const base=new URL(window.API_BASE_URL,location.href).origin;
    const d=dialog('ig28Config',(window.MoshLanguage?window.MoshLanguage.uiCaption('إعداد ربط Instagram الرسمي',"Set up the official Instagram connection"):('إعداد ربط Instagram الرسمي')),`<p class="ig28-muted"><span data-mosh-language-label="App keys are stored on the server. Enter the MOSH Meta app credentials here and keep the secret private. This field is for the app secret."><span data-mosh-arabic-source>تُحفظ مفاتيح التطبيق على الخادم. لا تدخل كلمة سر حساب Instagram هنا. املأ البيانات من تطبيق Meta الخاص بموش، ولا تشارك السر مع الموظفين.</span></span></p><label>Instagram App ID<input id="ig28AppId" dir="ltr" inputmode="numeric" autocomplete="off" value="${E(c.appId||'')}"></label><label>Instagram App Secret<input id="ig28Secret" dir="ltr" type="password" autocomplete="new-password" placeholder="${c.hasSecret?'محفوظ — اتركه فارغاً للاحتفاظ به':'أدخل سر التطبيق'}"${localizedAttribute('placeholder',c.hasSecret?'محفوظ — اتركه فارغاً للاحتفاظ به':'أدخل سر التطبيق')}></label><label><span data-mosh-language-label="Authorization callback URL — HTTPS"><span data-mosh-arabic-source>عنوان رجوع التفويض — HTTPS</span></span><input id="ig28Redirect" dir="ltr" type="url" value="${E(c.redirectUri||base+'/api/social/instagram/callback')}"></label><label><span data-mosh-language-label="Public media server URL — HTTPS"><span data-mosh-arabic-source>عنوان الخادم العام للوسائط — HTTPS</span></span><input id="ig28Base" dir="ltr" type="url" value="${E(c.publicBaseUrl||base)}"></label><label><span data-mosh-language-label="Graph API version"><span data-mosh-arabic-source>إصدار Graph API</span></span><input id="ig28Version" dir="ltr" value="${E(c.graphVersion||'v26.0')}"></label><div class="ig28-inline-warning"><span data-mosh-language-label="A professional account with the required Meta permissions is needed. The callback and media URLs must be reachable over HTTPS. Scheduling uses a separate worker."><span data-mosh-arabic-source>يلزم حساب احترافي وتفويض الصلاحيات المطلوبة في Meta. عنوان الرجوع والوسائط يجب أن يكونا قابلين للوصول عبر HTTPS. عامل الجدولة منفصل عن تشغيل الواجهة.</span></span></div><p class="ig28-muted" dir="ltr">instagram_business_basic<br>instagram_business_content_publish<br>instagram_business_manage_insights</p>${errorBox()}<footer class="ig28-actions">${button((window.MoshLanguage?window.MoshLanguage.uiCaption('حفظ إعدادات الربط',"Save Connection Settings"):('حفظ إعدادات الربط')),'save-config','',true)}<button type="button" class="ig28-btn" data-r19-close="ig28Config"><span data-mosh-language-label="Cancel"><span data-mosh-arabic-source>إلغاء</span></span></button></footer>`,true);
    let previous=null;
    const save=async()=>{
      if(d.getAttribute('aria-busy')==='true')return;busy(d,true);
      try {
        sameUser(who);const payload={appId:$('#ig28AppId',d).value.trim(),appSecret:$('#ig28Secret',d).value,redirectUri:$('#ig28Redirect',d).value.trim(),publicBaseUrl:$('#ig28Base',d).value.trim().replace(/\/$/,''),graphVersion:$('#ig28Version',d).value.trim(),_version:c._version||0};
        const encoded=JSON.stringify(payload);if(!previous||previous.encoded!==encoded)previous={encoded,body:{...payload,requestId:uid()}};
        await retry('/social/instagram/configuration',{method:'PUT',body:previous.body});sameUser(who);$('#ig28Secret',d).value='';previous=null;busy(d,false);ui().close('ig28Config',true);notice('حُفظ إعداد التطبيق. الخطوة التالية تفويض حساب العميل.');await load();
      } catch(e){busy(d,false);errorIn(d,e);}
    };
    $('[data-ig28="save-config"]',d).onclick=save;d._r19Save=save;
    d.addEventListener('close',()=>{$('#ig28Secret',d).value='';previous=null;},{once:true});
  }
  async function connect() {
    if (!cap('connect')) return;
    if (!model.configuration?.configured) {notice('أكمل إعداد تطبيق Meta من الحساب الأساسي أولاً.',true);return;}
    // Open synchronously during the user's gesture so popup blockers do not break OAuth.
    const popup=window.open('about:blank','moshInstagramLogin','popup,width=680,height=760');
    if (!popup) {notice('اسمح بالنافذة المنبثقة لهذا الموقع لفتح تفويض Instagram.',true);return;}
    const language=window.MoshLanguage;
    const english=language?.locale('ar')==='en-GB';
    popup.document.documentElement.lang=english?'en':'ar';
    popup.document.title=english?'Instagram authorization':'تفويض Instagram';
    popup.document.body.textContent=english?'Opening the official authorization window…':'جارٍ فتح نافذة التفويض الرسمية…';
    const who=owner(),customerId=selected;
    try {
      const data=await api().request('/social/instagram/connect',{method:'POST',body:{customerId,locale:document.documentElement.lang==='en'?'en':'ar'}});sameUser(who);
      const url=new URL(data.authorizationUrl);
      if(url.protocol!=='https:'||url.hostname!=='www.instagram.com'||url.pathname!=='/oauth/authorize')throw new Error('عنوان تفويض غير صالح.');
      popup.location.href=url.href;
      notice('أكمل التفويض في نافذة Instagram، ثم أغلقها وحدّث الاتصال.');
      let attempts=0;const poll=setInterval(()=>{if(popup.closed||++attempts>600){clearInterval(poll);if(popup.closed&&owner()===who&&selected===customerId)load(customerId);}},1000);
    } catch(e){popup.close();notice(e.message,true);}
  }
  function decision(id, action) {
    const p=model?.posts?.find(x=>x.id===id);if(!p)return;
    const who=owner(),customerId=selected,requestId=uid();
    const titles={approve:'اعتماد المحتوى للنشر',return:'إعادة المحتوى للتعديل',reject:'رفض المحتوى نهائياً',cancel:'إلغاء طلب النشر'};
    const d=dialog('ig28Decision',(window.MoshLanguage?window.MoshLanguage.uiCaption(titles[action]):(titles[action])),`<p class="ig28-caption">${p.caption||p.attachmentName?E(p.caption||p.attachmentName):local('محتوى بدون نص')}</p><p class="ig28-muted">${(window.MoshLanguage?window.MoshLanguage.uiHtml(((action==='approve')?(((p.mode==='schedule')?(window.MoshLanguage.uiTemplate(['سيُنشر في الموعد المعتمد: ',''],'Scheduled for [MOSH0]',[stamp(p.scheduledAt)])):(window.MoshLanguage.uiCaption('سيبدأ إرسال المحتوى إلى Instagram بعد الاعتماد.',"Content will be sent to Instagram after approval.")))):(((action==='cancel')?(window.MoshLanguage.uiCaption('يُلغي هذا طلب النشر داخل موش فقط. لا يحذف منشوراً من Instagram ولا يغيّر أي مهمة.',"This cancels the publishing request in MOSH. Instagram posts and related tasks stay as they were.")):(window.MoshLanguage.uiCaption('اكتب الملاحظات التي يحتاجها محرر المحتوى.',"Enter the notes the content editor needs.")))))):(action==='approve'?(p.mode==='schedule'?'سيُنشر في الموعد المعتمد: '+E(stamp(p.scheduledAt)):'سيبدأ إرسال المحتوى إلى Instagram بعد الاعتماد.'):action==='cancel'?'يُلغي هذا طلب النشر داخل موش فقط. لا يحذف منشوراً من Instagram ولا يغيّر أي مهمة.':'اكتب الملاحظات التي يحتاجها محرر المحتوى.'))}</p>${['reject','return'].includes(action)?'<label><span data-mosh-language-label="Decision reason"><span data-mosh-arabic-source>سبب القرار</span></span><textarea id="ig28Note" maxlength="2000" rows="3"></textarea></label>':''}${errorBox()}<footer class="ig28-actions">${button((window.MoshLanguage?window.MoshLanguage.uiCaption(titles[action]):(titles[action])),'confirm-decision','',true)}<button type="button" class="ig28-btn" data-r19-close="ig28Decision"><span data-mosh-language-label="Back"><span data-mosh-arabic-source>رجوع</span></span></button></footer>`);
    const save=async()=>{
      if(d.getAttribute('aria-busy')==='true')return;busy(d,true);
      try {sameUser(who);const note=$('#ig28Note',d)?.value.trim()||'';if(['reject','return'].includes(action)&&!note)throw new Error('اكتب سبب القرار.');const result=await retry('/social/posts/'+encodeURIComponent(id)+'/decision',{method:'POST',body:{action,note,_version:p._version,requestId}});sameUser(who);busy(d,false);ui().close('ig28Decision',true);notice(labels[result.status]||'تم الحفظ.');if(selected===customerId)await load(customerId);}catch(e){busy(d,false);errorIn(d,e);}
    };$('[data-ig28="confirm-decision"]',d).onclick=save;
  }
  function disconnect(id) {
    const account=model?.accounts?.find(x=>x.id===id);if(!account||!cap('connect'))return;
    const who=owner(),customerId=selected,requestId=uid();
    const d=dialog('ig28Disconnect',(window.MoshLanguage?window.MoshLanguage.uiCaption('فصل اتصال Instagram',"Disconnect Instagram"):('فصل اتصال Instagram')),`<p><span data-mosh-language-label="Disconnect account"><span data-mosh-arabic-source>فصل الحساب</span></span> <bdi>@${E(account.username)}</bdi> <span data-mosh-language-label="About MOSH?"><span data-mosh-arabic-source>عن موش؟</span></span></p><p class="ig28-muted"><span data-mosh-language-label="MOSH removes the saved access token and stops requests that need this connection. Published Instagram content stays live."><span data-mosh-arabic-source>تُحذف صلاحية الوصول المحفوظة في موش. تتوقف الطلبات التي تحتاج هذا الاتصال. لا نحذف المحتوى المنشور من Instagram.</span></span></p>${errorBox()}<footer class="ig28-actions">${button((window.MoshLanguage?window.MoshLanguage.uiCaption('فصل الاتصال',"Disconnect"):('فصل الاتصال')),'confirm-disconnect','',true)}<button type="button" class="ig28-btn" data-r19-close="ig28Disconnect"><span data-mosh-language-label="Back"><span data-mosh-arabic-source>رجوع</span></span></button></footer>`);
    $('[data-ig28="confirm-disconnect"]',d).onclick=async()=>{busy(d,true);try{sameUser(who);await retry('/social/accounts/'+encodeURIComponent(id)+'/disconnect',{method:'POST',body:{_version:account._version,requestId}});sameUser(who);busy(d,false);ui().close('ig28Disconnect',true);notice('فُصل الاتصال.');if(selected===customerId)await load(customerId);}catch(e){busy(d,false);errorIn(d,e);}};
  }
  async function insights(id, postId='') {
    if(!cap('insights'))return;
    const who=owner(),d=dialog('ig28Insights',(window.MoshLanguage?((postId)?(window.MoshLanguage.uiCaption('إحصائيات المنشور',"Post statistics")):(window.MoshLanguage.uiCaption('إحصائيات Instagram',"Instagram statistics"))):(postId?'إحصائيات المنشور':'إحصائيات Instagram')),`<label><span data-mosh-language-label="Period"><span data-mosh-arabic-source>الفترة</span></span><select id="ig28InsightDays"><option value="7" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Last 7 days&quot;]}">آخر 7 أيام</option><option value="30" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Last 30 days&quot;]}">آخر 30 يوماً</option></select></label><div id="ig28Metrics" role="status"></div>${errorBox()}`);
    let ticket=0;
    const fetchMetrics=async()=>{
      const n=++ticket,target=$('#ig28Metrics',d);target.innerHTML='<p class="ig28-empty"><span class="ig28-spinner"></span> <span data-mosh-language-label="Fetching statistics from Instagram…"><span data-mosh-arabic-source>جارٍ قراءة الإحصائيات من Instagram…</span></span></p>';
      try {const result=await api().request('/social/accounts/'+encodeURIComponent(id)+'/insights?'+new URLSearchParams({days:$('#ig28InsightDays',d).value,...(postId?{postId}:{})}));sameUser(who);if(n!==ticket)return;
        const names={views:'المشاهدات',reach:'الوصول',saved:'الحفظ',total_interactions:'التفاعلات'};
        target.innerHTML=`<div class="ig28-kpis">${Object.entries(names).filter(([key])=>key in result.metrics||key in result.unavailable).map(([key,title])=>`<article><span>${E(title)}</span><strong>${key in result.metrics?E(Number(result.metrics[key]).toLocaleString((window.MoshLanguage?.locale('ar') ?? 'ar'))):'—'}</strong>${result.unavailable[key]?`<small>${local(result.unavailable[key])}</small>`:''}</article>`).join('')}</div><p class="ig28-muted"><span data-mosh-language-label="Last retrieved:"><span data-mosh-arabic-source>آخر قراءة:</span></span> ${E(stamp(result.fetchedAt))}<span data-mosh-language-label=". “—” indicates that data is unavailable."><span data-mosh-arabic-source>. علامة «—» تعني أن البيانات غير متاحة، وليست صفراً.</span></span>${(window.MoshLanguage?window.MoshLanguage.uiHtml(((postId)?(window.MoshLanguage.uiCaption(' إحصائيات المنشور بحسب مدة القياس التي يعيدها Instagram.',"Post statistics use the reporting period returned by Instagram.")):(''))):(postId?' إحصائيات المنشور بحسب مدة القياس التي يعيدها Instagram.':''))}</p>`;
      } catch(e){if(n===ticket){target.innerHTML='';errorIn(d,e);}}
    };$('#ig28InsightDays',d).onchange=fetchMetrics;if(postId)$('#ig28InsightDays',d).disabled=true;await fetchMetrics();
  }
  async function file(key) {
    const who=owner(),result=await api().file(key);sameUser(who);
    const url=URL.createObjectURL(result.blob);const a=document.createElement('a');a.href=url;a.download=result.name||'attachment';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  function details(id) {
    const p=model?.posts?.find(x=>x.id===id);if(!p)return;
    dialog('ig28Details',(window.MoshLanguage?window.MoshLanguage.uiCaption('تفاصيل المحتوى',"Content details"):('تفاصيل المحتوى')),`${badge(p.status)}<p class="ig28-caption">${p.caption?E(p.caption):local('بدون نص')}</p><p>${p.attachmentName?E(p.attachmentName):local('بدون ملف')} ${p.attachmentKey?button((window.MoshLanguage?window.MoshLanguage.uiCaption('فتح المرفق',"Open Attachment"):('فتح المرفق')),'file',p.attachmentKey):''}</p>${p.mediaId?`<p class="ig28-muted"><span data-mosh-language-label="Instagram post ID:"><span data-mosh-arabic-source>معرّف منشور Instagram:</span></span> <bdi>${E(p.mediaId)}</bdi></p>`:''}${p.lastError?`<p class="ig28-inline-warning">${E(p.lastError)}</p>`:''}<h3><span data-mosh-language-label="Activity log"><span data-mosh-arabic-source>سجل الإجراءات</span></span></h3><div class="ig28-legacy-list">${(p.history||[]).map(x=>`<article><strong>${historyLabel(x.action)}</strong><span>${E(x.by||'')} · ${E(stamp(x.at))}</span>${x.note?`<p>${E(x.note)}</p>`:''}</article>`).join('')}</div>`);
  }
  window.openMoshSocialHub=function(customerId='') {if(!window.MoshAuth37?.canModule('social','view'))return notice('لا تملك صلاحية دخول قسم السوشال ميديا.',true);if(window.MoshPages?.pending('social'))return openAppWith('social',()=>window.openSocialCustomers(customerId));if(!$('#socialApp')?.classList.contains('active'))window.goApp('social');shell();load(customerId||selected);};
  if(window.MoshR16FieldFixes)window.MoshR16FieldFixes.openSocialHub=window.openMoshSocialHub;
  document.addEventListener('change',e=>{if(e.target.id==='ig28Customer')load(e.target.value);});
  document.addEventListener('click',async e=>{
    const b=e.target.closest('[data-ig28]');if(!b||b.disabled)return;
    const action=b.dataset.ig28,id=b.dataset.id;
    if(['save-config','confirm-decision','confirm-disconnect'].includes(action))return;
    try {
      if(action==='back'){leave();window.MoshMarketingV33?.openDashboard();}
      else if(action==='refresh')await load();
      else if(action==='filter'){filter=id in filters?id:'all';render();}
      else if(action==='compose')await window.MoshSocialPublishing.compose(selected,'instagram');
      else if(action==='edit')compose(model?.posts?.find(x=>x.id===id));
      else if(action==='config')await configure();
      else if(action==='connect')await connect();
      else if(action==='disconnect')disconnect(id);
      else if(['approve','reject','return','cancel'].includes(action))decision(id,action);
      else if(action==='details')details(id);
      else if(action==='file')await file(id);
      else if(action==='insights')await insights(id);
      else if(action==='post-insights'){const p=model?.posts?.find(x=>x.id===id);if(p)await insights(p.accountId,p.id);}
      else if(action==='check'){const who=owner(),customerId=selected;b.disabled=true;const result=await api().request('/social/posts/'+encodeURIComponent(id)+'/check',{method:'POST',body:{}});sameUser(who);notice(labels[result.status]||'قُرئت الحالة.');if(selected===customerId)await load(customerId);}
    }catch(err){notice(err.message,true);b.disabled=false;}
  });
  function clearSession() {
    generation++;model=null;selected='';leave();if(host())host().innerHTML='';
    document.querySelectorAll('.ig28-dialog').forEach(d=>{if(d.open)ui().close(d.id,true);d.innerHTML='';d.remove();});
  }
  ['mosh:session-expired','mosh:logout-complete'].forEach(event=>document.addEventListener(event,clearSession));
  document.addEventListener('mosh:section-enter',()=>leave());
  window.MoshInstagram28={version:'34-compatible',refresh:load,leave,open:window.openMoshSocialHub};
})();
