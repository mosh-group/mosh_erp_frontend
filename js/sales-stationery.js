/* The template belongs to Sales, not to any one employee, draft or invoice. */
(() => {
  'use strict';
  const renderer=window.MoshSalesStationeryRender;
  const endpoint='/ui/sales-stationery';
  const t=(ar,en)=>document.documentElement.lang==='en'?en:ar;
  const account=()=>String(window.MoshApi?.user?.id||'');
  const allowed=()=>{
    const u=window.MoshApi?.user,auth=window.MoshAuth37;
    return !!u?.id && u.active!==false && !u.mustChange &&
      (auth?.can?.('systemCustomization') || (auth?.canModule?.('sales','view') && !window.MoshPermissions38?.ownTasksOnly?.('sales')));
  };
  const canPrint=()=>window.MoshAuth37?.canModule?.('sales','print')===true;
  const fail=e=>window.MoshApi?.showError?window.MoshApi.showError(e):window.alert(e.message);
  const clone=value=>JSON.parse(JSON.stringify(value));
  let turn=0,current=null;

  // Never populate the settings screen using a live customer's records.
  function example(doc){
    const common={salesExample:true,customer:'شركة المثال للتجارة',customerInfo:{city:'سوريا – دمشق'},currency:'SYP'};
    const rows=[
      ['خطة المحتوى','تقويم النشر لشهر كانون الثاني',1,18000],
      ['تصميم المنشورات','تصاميم ثابتة لوسائل التواصل',8,1500],
      ['إنتاج الفيديو','مقاطع قصيرة مدّة كل منها 30 ثانية',4,4500],
      ['تقرير الأداء','نتائج الشهر وتوصيات للشهر التالي',1,6000]
    ];
    const lines=rows.map(([service,description,qty,price])=>({type:'product',service,product:service,description,qty,price}));
    if(doc==='quote')return {...common,lines,number:'S00042',title:'خدمات إدارة المحتوى لشهر كانون الثاني 2027',
      deliveryDate:'2026-12-29',expiration:'2027-01-31',paymentTerms:'تُصدر فاتورة في نهاية الشهر وتُسدّد خلال 7 أيام.',
      notes:'يبدأ العمل بعد اعتماد خطة المحتوى وتسلّم الصور والشعار من العميل.\nتشمل الأسعار جولة تعديلات واحدة لكل تصميم أو فيديو.'};
    return {...common,lines,contractNumber:'MSC/00018',contractTitle:'عقد إدارة المحتوى لشهر كانون الثاني 2027',
      createdAt:'2026-12-30',startDate:'2027-01-01',endDate:'2027-01-31',billingCycle:'شهري',paymentDueDays:7,
      scopeText:'يحدّد العقد الخدمات والمخرجات التي تقدمها موش جروب للعميل خلال الفترة الموضحة أعلاه.',
      moshObligations:'تقدّم موش جروب خطة النشر والتصاميم ومقاطع الفيديو وتقرير الأداء ضمن المدة المتفق عليها، وتبلغ العميل بأي مستجدات تؤثر في التنفيذ.',
      clientObligations:'يزوّد العميل الفريق بالشعار والصور والمعلومات اللازمة، ويراجع المواد قبل النشر ضمن المواعيد المتفق عليها.',
      confidentiality:'يحافظ الطرفان على سرية الملفات والمعلومات غير المتاحة للعامة التي يتم تبادلها خلال تنفيذ الأعمال.',
      intellectualProperty:'تُحدّد حقوق الاستخدام والمواد المطلوب تسليمها لكل خدمة ضمن الاتفاق بين الطرفين.',
      termination:'يتفق الطرفان على مهلة الإشعار الخطي وتسوية قيمة الأعمال المنجزة حتى تاريخ الإنهاء.',
      forceMajeure:'يُشعر الطرف المتأثّر الطرف الآخر بالظروف التي تؤثر في التنفيذ ويقترح موعداً بديلاً.',
      disputes:'يسعى الطرفان إلى تسوية أي خلاف ودياً، وفق ما يتم اعتماده في النسخة النهائية من العقد.'};
  }

  async function jpeg(canvas){
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.95));
    if(!blob)throw Error('تعذر تجهيز إحدى الصفحات. أعد المحاولة.');
    return blob;
  }
  // Print only the reviewed pages, isolated from the ERP shell and any open drafts.
  async function printPages(pages,verify){
    verify();
    const dialog=current.handle.dialog;
    const frame=document.createElement('iframe');
    frame.setAttribute('aria-hidden','true');
    frame.style.cssText='position:fixed;top:0;left:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none';
    frame.tabIndex=-1;
    dialog.append(frame);
    const urls=[];
    function dispose(){
      dialog.removeEventListener('close',dispose);
      frame.remove();
      for(const url of urls.splice(0))URL.revokeObjectURL(url);
    }
    dialog.addEventListener('close',dispose,{once:true});
    try{
      const doc=frame.contentDocument;
      const style=doc.createElement('style');
      style.textContent='@page{size:A4 portrait;margin:0}body{margin:0}img{display:block;width:210mm;height:296.9mm;break-after:page}img:last-child{break-after:auto}';
      doc.head.append(style);
      for(const page of pages){
        verify();
        const blob=await jpeg(page);
        verify();
        const img=doc.createElement('img');
        img.src=URL.createObjectURL(blob);urls.push(img.src);
        doc.body.append(img);await img.decode();
      }
      verify();
      frame.contentWindow.addEventListener('afterprint',dispose,{once:true});
      frame.contentWindow.print();
    }catch(e){dispose();throw e;}
  }

  async function download(pages,doc,name,verify){
    verify();
    if(!window.jspdf?.jsPDF)await window.MoshPages.loadScript('vendor/jspdf.umd.min.js');
    verify();
    const pdf=new window.jspdf.jsPDF({orientation:'portrait',unit:'mm',format:'a4',compress:true});
    for(const [i,canvas] of pages.entries()){
      if(i)pdf.addPage();
      verify();
      const blob=await jpeg(canvas);
      const bytes=new Uint8Array(await blob.arrayBuffer());
      verify();
      pdf.addImage(bytes,'JPEG',0,0,210,297);
    }
    const filename=String(name||'sample').replace(/[^\w\u0600-\u06ff.-]+/g,'-').slice(0,84);
    const url=URL.createObjectURL(pdf.output('blob'));
    const a=document.createElement('a');
    a.download='MOSH-'+(doc==='contract'?'Contract':'Quote')+'-'+filename+'.pdf';
    // Other elements in the document are inert while the native preview is open.
    a.href=url;
    const host=current.handle.dialog;
    host.append(a);
    try{a.click();}finally{a.remove();}
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  function revoke(){
    turn++;current?.handle.close(true);current=null;
  }
  async function open(doc,record,getDraft){
    if(!allowed()){fail(Error('لا تملك صلاحية فتح مطبوعات المبيعات.'));return;}
    if(current&&!current.handle.close())return;
    const editor=!record,data=editor?null:clone(record),actor=account(),ticket=++turn;
    const verify=()=>{
      if(ticket!==turn||actor!==account()||!allowed())throw Error('أعد فتح المطبوعات من حسابك الحالي.');
    };
    const verifyPrint=()=>{
      verify();
      if(!canPrint())throw Error(t('لا تملك صلاحية طباعة مستندات المبيعات.','Sales print permission is required.'));
    };
    try{
      const settings=await window.MoshApi.request(endpoint,{cache:'no-store',showLoading:true});
      verify();
      let version=settings._version;
      const model=window.MoshSalesDocument;
      const canChange=()=>!editor && getDraft?.()===record &&
        window.MoshAuth37?.canModule?.('sales',record._version?'edit':'create')===true;
      const customize=model && window.MoshSalesDocumentUI && canChange();
      const privateCustomer=!editor && model?.isPrivate(record);
      const samePrivacy=()=>editor||privateCustomer===model?.isPrivate(record);
      const draft=customize ? model.options(doc,data) : null;
      function checkDraft(){
        verify();
        if(!canChange()||record.customer!==data.customer||model.isPrivate(record)!==privateCustomer)
          throw Error('تغيّر المستند أو صلاحية تعديله. أعد فتح المعاينة.');
      }
      function review(){
        verifyPrint();
        if (!samePrivacy()) throw Error('تغيّرت خصوصية العميل. أعد فتح المعاينة.');
        if (customize) checkDraft();
        if (!editor && model) model.validate(doc,data,draft||model.options(doc,data));
      }
      const title=doc==='contract'?t('عقد بيع خدمات','Service contract'):t('عرض سعر','Quotation');
      const ref=data?.number||data?.contractNumber;
      const opts={
        editor,doc,canPrint:canPrint(),
        draft,privateCustomer,splitPayment:preset=>renderer.splitPayment(doc,data,preset),
        applyDraft:()=>{
          checkDraft();
          model.validate(doc,data,draft);
          const snapshot=model.snapshot(doc,data,draft);
          if(doc==='quote' && typeof pushQuoteUndo==='function')pushQuoteUndo();
          record.salesPrint=snapshot;
          if(typeof setDirtyState==='function')setDirtyState(true);
        },canEdit:editor&&settings.canEdit===true,
        title:editor?t('هوية المطبوعات','Print design'):[title,ref].filter(Boolean).join(' · '),
        styles:settings.styles||renderer.defaults(),defaults:renderer.defaults(),
        notice:(!editor&&doc==='quote'&&!renderer.currency(data))?
          t('لم تُحدّد عملة العرض. يمكنك تحديدها في بيانات العرض قبل التنزيل.','The quote has no currency. Choose it on the quotation before downloading.'):'',
        render:async(kind,styles)=>{
          verify();
          const printable=editor?example(kind):draft?{...data,salesPrint:clone(draft)}:data;
          const pages=await renderer.render(kind,printable,styles,editor);
          verify();return pages;
        },
        save:async styles=>{
          verify();
          if(!editor||!settings.canEdit)throw Error('لا تملك صلاحية تعديل تصميم المطبوعات.');
          const updated=await window.MoshApi.request(endpoint,{method:'PUT',body:{styles,_version:version}});
          verify();version=updated._version;
        },
        print:async pages=>{review();return printPages(pages,verifyPrint);},
        download:async(pages,kind)=>{review();return download(pages,kind,editor?'sample':ref||'draft',verifyPrint);},
        onClose:()=>{if(ticket===turn){current=null;turn++;}}
      };
      const handle=window.MoshSalesStationeryUI.open(opts);
      current={actor,handle,samePrivacy};return handle;
    }catch(e){if(ticket===turn&&actor===account())fail(e);}
  }
  for(const name of ['mosh:session-expired','mosh:logout-complete'])document.addEventListener(name,revoke);
  for(const name of ['mosh:permissions-applied','mosh:refreshed'])document.addEventListener(name,()=>{
    if(current&&(account()!==current.actor||!allowed()||!current.samePrivacy()))revoke();
  });
  window.MoshSalesStationery=Object.freeze({
    openSettings:(doc='contract')=>open(doc==='quote'?'quote':'contract',null),
    previewQuote:(q,getDraft)=>q&&open('quote',q,getDraft),
    previewContract:(c,getDraft)=>c&&open('contract',c,getDraft)
  });
})();
