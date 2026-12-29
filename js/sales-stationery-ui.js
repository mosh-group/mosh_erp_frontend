// The editor and real document preview share only this viewer. The owner supplies
// the render/save/download callbacks and enforces permissions on the server.
(() => {
  'use strict';
  const slots = ['first','middle','last'];
  const fields = ['head','sheet','inset','foot','contact','memo'];
  const t = (ar,en) => document.documentElement.lang === 'en' ? en : ar;
  const role = (doc,index,total) => doc === 'quote' ? 'quote'
    : index === 0 ? 'first' : index === total-1 ? 'last' : 'middle';
  const copy = styles => Object.fromEntries(['quote',...slots].map(k=>[k,{...styles[k]}]));
  let active;

  function cleaned(styles, preview=false) {
    const result = copy(styles);
    for (const entry of Object.values(result)) {
      if (entry.head !== 'custom') delete entry.newLogo;
      if (entry.sheet !== 'custom') delete entry.newMark;
      // Selecting "upload" before choosing the file should not break the sample.
      if (preview && entry.head === 'custom' && !entry.newLogo) entry.head = 'simple';
      if (preview && entry.sheet === 'custom' && !entry.newMark) entry.sheet = 'plain';
    }
    return result;
  }

  async function readImage(file) {
    if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 6*1024*1024)
      throw Error(t('اختر صورة PNG أو JPG أو WebP حتى 6 ميغابايت.','Choose a PNG, JPG or WebP up to 6 MB.'));
    const url = URL.createObjectURL(file);
    const image = new Image();
    try {
      await new Promise((resolve,reject) => {
        image.onload = resolve;
        image.onerror = () => reject(Error(t('تعذّر فتح الصورة.','Could not open image.')));
        image.src = url;
      });
      const canvas = document.createElement('canvas');
      const width = image.naturalWidth, height = image.naturalHeight;
      for (let size=1280; size>=128; size=Math.floor(size*.76)) {
        const ratio = Math.min(1,size/Math.max(width,height));
        canvas.width = Math.max(1,Math.round(width*ratio));
        canvas.height = Math.max(1,Math.round(height*ratio));
        canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
        const encoded = canvas.toDataURL(file.type,.89);
        const payload = encoded.split(',')[1];
        if (payload && payload.length*.75 <= 200*1024) return encoded;
      }
      throw Error(t('تعذّر تصغير الصورة. جرّب صورة أخرى.','Could not resize image. Choose another file.'));
    } finally { URL.revokeObjectURL(url); }
  }

  function open(opts) {
    if (active && !active.close()) return active;
    const editor = !!opts.editor, writable = editor && !!opts.canEdit;
    const en = document.documentElement.lang === 'en';
    const dialog = document.createElement('dialog');
    dialog.id = 'salesStationeryDialog';
    dialog.dir = en ? 'ltr' : 'rtl';
    dialog.dataset.mode = editor ? 'editor' : 'preview';
    dialog.setAttribute('aria-labelledby','salesStationeryTitle');
    const ui = {};
    const profiles = copy(opts.styles);
    let doc = opts.doc === 'quote' ? 'quote' : 'contract';
    let snapshot = JSON.stringify(cleaned(profiles)), undo = null;
    let page = 0, pages = [], selected = role(doc,0,1), zoom = false;
    let timer, seq = 0, loading = false, busy = false, closed = false;
    const editable = !editor && !!opts.draft && !!opts.applyDraft;
    let baseline = JSON.stringify(opts.draft);
    const isDirty = () => editable ? baseline !== JSON.stringify(opts.draft)
      : writable && snapshot !== JSON.stringify(cleaned(profiles));

    function add(parent,tag,name,text) {
      const el = document.createElement(tag);
      if (name) { ui[name] = el; el.dataset.ss = name; }
      if (text) el.textContent = text;
      parent.append(el);
      return el;
    }
    function button(parent,name,text,action,label) {
      const el = add(parent,'button',name,text);
      el.type = 'button';
      if (label) { el.setAttribute('aria-label',label); el.title = label; }
      el.onclick = action;
      return el;
    }
    function notice(value='',error=false) {
      if(closed) return;
      ui.status.textContent = value;
      ui.status.classList.toggle('ss-error',error);
      ui.status.hidden = !value;
    }
    function cleanup() {
      if (closed) return;
      closed = true;
      clearTimeout(timer); seq++; pages = [];
      document.removeEventListener('mosh:logout-complete',revoke);
      document.removeEventListener('mosh:session-expired',revoke);
      window.removeEventListener('beforeunload',warn);
      if (dialog.open) dialog.close();
      dialog.remove();
      active = null;
      opts.onClose?.();
    }
    function close(force=false) {
      if (closed) return true;
      if (force !== true) {
        if (busy) return false;
        if (isDirty() && !window.confirm(editable
          ? t('تجاهل التعديلات التي لم تطبّقها على المستند؟','Discard changes not applied to this document?')
          : t('تجاهل تعديلات التصميم غير المحفوظة؟','Discard unsaved design changes?'))) return false;
      }
      cleanup();
      return true;
    }
    function warn(e) { if (isDirty()) {e.preventDefault();e.returnValue='';} }
    function revoke() { close(true); }
    function showFields() {
      if (!editor) return;
      const current = profiles[selected];
      for (const k of fields) if (ui[k].value !== current[k]) ui[k].value = current[k];
      ui.newLogo.hidden = current.head !== 'custom';
      ui.newMark.hidden = current.sheet !== 'custom';
      ui.contact.hidden = current.foot !== 'custom';
      const hints = {
        quote:t('يخص هذا الشكل عرض السعر فقط.','This design applies to quotations.'),
        first:t('لأول صفحة من العقد فقط.','For the first contract page only.'),
        middle:t('لكل الصفحات بين الأولى والأخيرة.','For all pages between the first and last.'),
        last:t('لآخر صفحة من العقد فقط.','For the last contract page only.')
      };
      ui.hint.textContent = hints[selected];
      ui.roles.hidden = doc === 'quote';
      for (const k of slots) ui[k].setAttribute('aria-pressed',String(selected===k));
      for (const k of ['quote','contract']) ui[k].setAttribute('aria-pressed',String(doc===k));
      ui.copy.textContent = doc === 'quote'
        ? t('تطبيق شكل العرض على كل صفحات العقد','Use quotation design on all contract pages')
        : t('تطبيق الشكل على كل صفحات العقد','Apply design to all contract pages');
    }
    function updateActions() {
      const unavailable = busy || loading || !pages.length;
      ui.close.disabled = busy;
      ui.download.disabled = unavailable;
      if (ui.print) ui.print.disabled = unavailable;
      ui.prev.disabled = unavailable || page === 0;
      ui.next.disabled = unavailable || page >= pages.length-1;
      ui.zoom.disabled = unavailable;
      ui.viewer.setAttribute('aria-busy',String(loading));
      ui.spinner.hidden = !loading;
      if (editor) {
        ui.tools.disabled = busy || !writable;
        ui.save.disabled = unavailable || !isDirty();
        ui.undo.hidden = !undo;
        for (const k of ['quote','contract']) ui[k].disabled = busy;
        for (const k of slots) ui[k].disabled = unavailable || (k === 'last' && pages.length<2) || (k === 'middle' && pages.length<3);
      } else {
        ui.back.disabled = busy;
        if (editable) {
          ui.customize.disabled=busy;
          ui.documentTools.disabled=busy;
          ui.apply.disabled=unavailable || !isDirty();
          ui.apply.hidden=!isDirty();
        }
      }
    }
    function showPage(index,resetScroll=true) {
      if (!pages.length || closed) return;
      page = Math.min(pages.length-1,Math.max(0,index));
      selected = role(doc,page,pages.length);
      const number = t('الصفحة '+(page+1)+' من '+pages.length,'Page '+(page+1)+' of '+pages.length);
      ui.count.textContent = number;
      const canvas = pages[page];
      canvas.setAttribute('aria-label',number);
      ui.paper.replaceChildren(canvas);
      if (writable) {
        for (const [name,label] of [['head',t('الترويسة','Header')],['sheet',t('الصفحة','Page')],['foot',t('التذييل','Footer')]]) {
          const zone = button(ui.paper,'zone-'+name,'',()=>{
            if (busy) return;
            ui[name].focus();ui[name].scrollIntoView({block:'nearest'});
          },label);
          zone.className = 'ss-zone';
        }
      }
      if (resetScroll) { ui.stage.scrollTop = 0; ui.stage.scrollLeft = 0; }
      showFields();
      updateActions();
    }
    function render(delay=0) {
      clearTimeout(timer);
      const token = ++seq;
      loading = true;
      ui.retry.hidden = true;
      updateActions();
      async function run() {
        try {
          const result = await opts.render(doc,cleaned(profiles,true));
          if (closed || token !== seq) return;
          if (!Array.isArray(result) || !result.length) throw Error(t('لا توجد صفحات للمعاينة.','No pages to preview.'));
          pages = result;
          loading = false;
          showPage(selected === 'last' ? pages.length-1 : page,false);
        } catch (e) {
          if (closed || token !== seq) return;
          pages = [];
          loading = false;
          ui.paper.replaceChildren();
          ui.count.textContent = '';
          ui.retry.hidden = false;
          notice(e?.message || t('تعذّر عرض المستند.','Could not display document.'),true);
          updateActions();
        }
      }
      if (delay) timer = setTimeout(run,delay); else void run();
    }
    function choose(kind) {
      if (busy || kind === doc) return;
      doc = kind;
      page = 0; pages = []; selected = role(doc,0,1);
      ui.paper.replaceChildren(); ui.count.textContent = '';
      ui.stage.scrollTop = 0;
      notice(); showFields(); render();
    }
    function change(message='',delay=0) {
      notice(message);
      showFields();
      render(delay);
    }
    async function process(text,fn) {
      if (busy || closed) return;
      busy = true;
      notice(text);updateActions();
      try { await fn(); }
      catch (e) { notice(e?.message || t('تعذّر إتمام العملية.','Action failed.'),true); }
      finally { busy = false; if (!closed) updateActions(); }
    }
    function save() {
      if (!writable || loading || !isDirty()) return;
      const value = cleaned(profiles);
      for (const [key,p] of Object.entries(value)) {
        if ((p.head === 'custom' && !p.newLogo) || (p.sheet === 'custom' && !p.newMark)) {
          const label = ui[key].textContent;
          notice(t('اختر الصورة المطلوبة في «'+label+'» قبل الحفظ.','Choose the missing image in '+label+' before saving.'),true);
          return;
        }
      }
      void process(t('جارٍ حفظ التصميم…','Saving…'),async()=>{
        await opts.save(value);
        if (closed) return;
        snapshot = JSON.stringify(cleaned(profiles)); undo = null;
        notice(t('تم حفظ تصميم المطبوعات.','Print design saved.'));
      });
    }
    function download() {
      if (loading || !pages.length) return;
      void process(t('جارٍ تجهيز الملف…','Preparing file…'),async()=>{
        await opts.download(pages,doc);
        notice();
      });
    }
    function group(name,title) {
      const area = add(ui.tools,'section',name);
      area.className = 'ss-area';
      add(area,'h3',null,title);
      return area;
    }
    function field(parent,key,label,values) {
      const select = add(parent,'select',key);
      select.setAttribute('aria-label',label);
      for (const [value,ar,english] of values) add(select,'option',null,t(ar,english)).value = value;
    }
    function picture(parent,key,title) {
      const input = add(parent,'input',key);
      input.type='file';input.accept='image/png,image/jpeg,image/webp';
      input.setAttribute('aria-label',title);
      input.onchange = ()=>{
        const file = input.files?.[0];input.value = '';
        if (!file || busy || !writable) return;
        const target = profiles[selected];
        void process(t('جارٍ تجهيز الصورة…','Preparing image…'),async()=>{
          const data = await readImage(file);
          if (closed) return;
          target[key]=data;undo=null;
          change(t('أُضيفت الصورة للمعاينة. احفظ لتطبيقها.','Image added to preview. Save to apply.'));
        });
      };
    }
    function textField(parent,key,title,max) {
      const input=add(parent,'input',key);
      input.type='text';input.dir='auto';input.placeholder=title;
      input.setAttribute('aria-label',title);input.maxLength=max;
    }
    function buildEditor(parent) {
      const side = add(parent,'div','side');
      const picker = add(side,'div','picker');
      const docs = add(picker,'div','docs');
      button(docs,'contract',t('العقد','Contract'),()=>choose('contract'));
      button(docs,'quote',t('عرض السعر','Quotation'),()=>choose('quote'));
      const roles = add(picker,'div','roles');
      button(roles,'first',t('الأولى','First'),()=>showPage(0));
      button(roles,'middle',t('الوسطى','Middle'),()=>showPage(selected==='middle'?page:1));
      button(roles,'last',t('الأخيرة','Last'),()=>showPage(pages.length-1));
      add(picker,'p','hint').setAttribute('aria-live','polite');
      const tools=add(side,'fieldset','tools');
      const header=group('header',t('الترويسة','Header'));
      field(header,'head',t('شكل الترويسة','Header design'),[
        ['brand','ترويسة موش','MOSH header'],['simple','شعار موش فقط','MOSH logo only'],
        ['custom','رفع شعار آخر','Upload a logo'],['none','العنوان والرقم فقط','Title and number only']
      ]);
      picture(header,'newLogo',t('رفع شعار آخر','Upload a logo'));
      const body=group('body',t('الصفحة','Page'));
      field(body,'sheet',t('خلفية الصفحة','Page background'),[
        ['brand','زخارف موش','MOSH pattern'],['plain','خلفية بيضاء','White page'],['custom','رفع علامة مائية','Upload a watermark']
      ]);
      picture(body,'newMark',t('رفع علامة مائية','Upload a watermark'));
      const inset=t('الهوامش الجانبية','Side margins');
      field(add(body,'label','margins',inset),'inset',inset,[
        ['0','عادية','Normal'],['0.044','واسعة','Wide'],['-0.025','ضيّقة','Narrow']
      ]);
      const footer=group('footer',t('التذييل','Footer'));
      field(footer,'foot',t('شكل التذييل','Footer design'),[
        ['brand','تذييل موش','MOSH footer'],['short','معلومات تواصل مختصرة','Short contact details'],
        ['custom','كتابة تذييل خاص','Custom text'],['none','دون بيانات تواصل','No contact details']
      ]);
      textField(footer,'contact',t('معلومات التواصل','Contact details'),90);
      textField(footer,'memo',t('ملاحظة أسفل الصفحة (اختياري)','Optional footer note'),50);
      for (const k of fields) {
        const freeText=k==='memo'||k==='contact';
        ui[k].addEventListener(freeText?'input':'change',()=>{
          if (!writable || busy) return;
          profiles[selected][k]=ui[k].value;undo=null;
          change('',freeText?230:0);
        });
      }
      const actions = add(tools,'div','actions');
      actions.hidden = !writable;
      button(actions,'copy','',()=>{
        undo = copy(profiles);
        const design = profiles[selected];
        for (const k of slots) profiles[k]={...design,memo:profiles[k].memo};
        change(t('توحّد شكل صفحات العقد. احتفظت كل صفحة بملاحظتها.','Applied to all contract pages. Notes were kept.'));
      });
      button(actions,'reset',t('استعادة الشكل الأصلي','Reset this design'),()=>{
        undo = copy(profiles);
        profiles[selected]={...opts.defaults[selected]};
        change();
      });
      button(actions,'undo',t('تراجع','Undo'),()=>{
        if (!undo) return;
        Object.assign(profiles,undo); undo=null;
        change();
      });
    }

    const top=add(dialog,'div','top');
    const heading=add(top,'div','heading');
    add(heading,'small',null,editor
      ? writable?t('إعدادات المبيعات · بيانات تجريبية','Sales settings · Sample data'):t('معاينة فقط · بيانات تجريبية','View only · Sample data')
      : t('معاينة قبل التنزيل','Print preview'));
    const title=add(heading,'h2','title',opts.title || t('هوية المطبوعات','Print design'));
    title.id = 'salesStationeryTitle'; title.setAttribute('data-mosh-record','');
    const actions=add(top,'div','bar');
    if (editor) {
      button(actions,'download',t('تنزيل النموذج PDF','Sample PDF'),download).hidden=!opts.download;
      button(actions,'save',t('حفظ التصميم','Save design'),save).hidden=!writable;
    } else {
      if (editable) {
        const label=doc==='quote'?t('تخصيص العرض','Customize quote'):t('تخصيص العقد','Customize contract');
        button(actions,'customize',label,()=>{
          const show=ui.documentTools.hidden;
          ui.documentTools.hidden=!show;
          dialog.classList.toggle('ss-edit-document',show);
          ui.customize.setAttribute('aria-expanded',String(show));
          ui.customize.textContent=show?t('إخفاء الخيارات','Hide options'):label;
        }).setAttribute('aria-expanded','false');
        button(actions,'apply',t('تطبيق على المسودة','Apply to draft'),()=>{
          if(busy || loading || !isDirty())return;
          try {
            opts.applyDraft();
            baseline=JSON.stringify(opts.draft);
            notice(t('طُبّقت التعديلات. ارجع للنموذج واحفظ المستند للاحتفاظ بها.','Applied to the draft. Save the document from the form to keep these changes.'));
            updateActions();
          } catch(e){notice(e.message,true);}
        });
      }
      button(actions,'back',t('رجوع للتعديل','Back to edit'),()=>{ if (close()) opts.onEdit?.(); });
      if (opts.print) button(actions,'print',t('طباعة','Print'),()=>{
        if (loading || !pages.length) return;
        void process(t('جارٍ تجهيز الطباعة…','Preparing print…'),async()=>{
          await opts.print(pages);
          notice();
        });
      });
      button(actions,'download',t('تنزيل PDF','Download PDF'),download);
    }
    if (opts.canPrint===false) {
      ui.download.hidden=true;
      if (ui.print) ui.print.hidden=true;
    }
    button(top,'close','×',()=>close(),t('إغلاق','Close'));
    if (opts.notice) add(dialog,'p','notice',String(opts.notice)).setAttribute('data-mosh-record','');
    add(dialog,'p','status').setAttribute('role','status');
    ui.status.hidden=true;
    const workspace=add(dialog,'div','workspace');
    if (editor) buildEditor(workspace);
    if (editable) {
      const host=add(workspace,'fieldset','documentTools');
      host.hidden=true;
      host.setAttribute('data-mosh-record','');
      host.setAttribute('aria-label',t('تخصيص هذا المستند','Customize this document'));
      window.MoshSalesDocumentUI.mount(host,{
        kind:doc,options:opts.draft,privateCustomer:opts.privateCustomer,splitPayment:opts.splitPayment,
        onChange:()=>{
          if (closed || busy) return;
          notice();
          render(210);
        }
      });
    }
    const viewer=add(workspace,'div','viewer');
    const nav=add(viewer,'div','nav');
    button(nav,'prev',en?'←':'→',()=>showPage(page-1),t('الصفحة السابقة','Previous page'));
    add(nav,'span','count').setAttribute('aria-live','polite');
    button(nav,'next',en?'→':'←',()=>showPage(page+1),t('الصفحة التالية','Next page'));
    button(nav,'zoom',t('تكبير','Zoom in'),()=>{
      zoom=!zoom;ui.paper.classList.toggle('ss-big',zoom);
      ui.zoom.textContent=zoom?t('تصغير','Zoom out'):t('تكبير','Zoom in');
      ui.zoom.setAttribute('aria-pressed',String(zoom));
    });
    button(nav,'retry',t('إعادة المحاولة','Retry'),()=>{notice();render();});
    add(viewer,'span','spinner',t('جارٍ تحضير المعاينة…','Preparing preview…'));
    add(add(viewer,'div','stage'),'div','paper');
    dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
    dialog.addEventListener('close',cleanup,{once:true});
    dialog.addEventListener('keydown',e=>{
      if (e.key==='Escape') {e.preventDefault();e.stopPropagation();close();}
    });
    document.body.append(dialog);
    dialog.showModal();
    document.addEventListener('mosh:logout-complete',revoke);
    document.addEventListener('mosh:session-expired',revoke);
    if (writable || editable) window.addEventListener('beforeunload',warn);
    active={dialog,close,isDirty};
    showFields();
    render();
    return active;
  }
  window.MoshSalesStationeryUI = Object.freeze({open});
})();
