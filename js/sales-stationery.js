/* The template belongs to Sales, not to any one employee, draft or invoice. */
(() => {
  'use strict';
  const renderer=window.MoshSalesStationeryRender;
  const endpoint='/ui/sales-stationery';
  const t=(ar,en)=>document.documentElement.lang==='en'?en:ar;
  const account=()=>String(window.MoshApi?.user?.id||'');
  const portfolioQuote=()=>{
    const u=window.MoshApi?.user;
    return !!u?.salesCustomerRevision && u.salesCustomerActions?.includes('details')===true &&
      u.moduleOverrides?.sales?.details!==false;
  };
  const allowed=quote=>{
    const u=window.MoshApi?.user,auth=window.MoshAuth37;
    return !!u?.id && u.active!==false && !u.mustChange &&
      (auth?.can?.('systemCustomization') || (auth?.canModule?.('sales','view') &&
        (!window.MoshPermissions38?.ownTasksOnly?.('sales') || (quote && portfolioQuote()))));
  };
  const canPrint=quote=>window.MoshAuth37?.canModule?.('sales','print')===true ||
    (quote && portfolioQuote() && window.MoshApi.user.moduleOverrides?.sales?.print!==false);
  const fail=e=>window.MoshApi?.showError?window.MoshApi.showError(e):window.alert(e.message);
  const clone=value=>JSON.parse(JSON.stringify(value));
  let turn=0,current=null;

  // Never populate the settings screen using a live customer's records.
  function example(doc){
    const common={customer:'شركة المثال للتجارة',customerInfo:{city:'سوريا – دمشق'},currency:'SYP'};
    const rows=[
      ['خطة المحتوى','تقويم النشر لشهر كانون الثاني',1,18000],
      ['تصميم المنشورات','تصاميم ثابتة لوسائل التواصل',8,1500],
      ['إنتاج الفيديو','مقاطع قصيرة مدّة كل منها 30 ثانية',4,4500],
      ['تقرير الأداء','نتائج الشهر وتوصيات للشهر التالي',1,6000]
    ];
    const lines=rows.map(([service,description,qty,price])=>({type:'product',service,product:service,description,qty,price}));
    if(doc==='quote')return {...common,lines,number:'S00042',title:'خدمات إدارة المحتوى لشهر كانون الثاني 2027',quoteBuilder:{quotationContactName:'موظف تجريبي'},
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
  async function printPages(pages,verify,authorize){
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
      await authorize();
      verify();
      frame.contentWindow.addEventListener('afterprint',dispose,{once:true});
      frame.contentWindow.print();
    }catch(e){dispose();throw e;}
  }

  async function download(pages,doc,name,verify,authorize){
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
    await authorize();
    verify();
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
  async function open(doc,record){
    const quote=!!record&&doc==='quote';
    if(!allowed(quote)){fail(Error('لا تملك صلاحية فتح مطبوعات المبيعات.'));return;}
    if(current&&!current.handle.close())return;
    const editor=!record,data=editor?null:clone(record),actor=account(),ticket=++turn;
    const released=()=>!quote||window.MoshQuoteReview?.canRelease?.(data)===true;
    const reviewMessage=t('معاينة داخلية فقط. يلزم اعتماد مدير المبيعات لهذه النسخة قبل الطباعة أو التنزيل.',
      'Internal preview only. Sales manager approval of this version is required to print or download.');
    const verify=()=>{
      if(ticket!==turn||actor!==account()||!allowed(quote))throw Error('أعد فتح المطبوعات من حسابك الحالي.');
    };
    // Never upgrade an open draft preview after a later approval. The displayed
    // pages belong to the exact snapshot taken on entry.
    let internalOnly=!released();
    const verifyPrint=()=>{
      verify();
      if(internalOnly || !released())throw Error(reviewMessage);
      if(!canPrint(quote))throw Error(t('لا تملك صلاحية طباعة مستندات المبيعات.','Sales print permission is required.'));
    };
    const authorize=async()=>{
      verifyPrint();
      if(quote && !await window.MoshQuoteReview?.authorizeOutput?.(data))throw Error(reviewMessage);
    };
    try{
      const settings=await window.MoshApi.request(endpoint,{cache:'no-store',showLoading:true});
      verify();
      internalOnly ||= !released();
      let version=settings._version;
      const title=doc==='contract'?t('عقد بيع خدمات','Service contract'):t('عرض سعر','Quotation');
      const ref=data?.number||data?.contractNumber;
      const opts={
        editor,doc,internalOnly,canPrint:!internalOnly&&canPrint(quote),canEdit:editor&&settings.canEdit===true,
        title:editor?t('هوية المطبوعات','Print design'):[title,ref].filter(Boolean).join(' · '),
        styles:settings.styles||renderer.defaults(),defaults:renderer.defaults(),
        notice:internalOnly?reviewMessage:(quote&&!renderer.currency(data))?
          t('لم تُحدّد عملة العرض. يمكنك تحديدها في بيانات العرض قبل التنزيل.','The quote has no currency. Choose it on the quotation before downloading.'):'',
        render:async(kind,styles)=>{
          verify();
          const pages=await renderer.render(kind,editor?example(kind):data,styles,editor);
          verify();return pages;
        },
        save:async styles=>{
          verify();
          if(!editor||!settings.canEdit)throw Error('لا تملك صلاحية تعديل تصميم المطبوعات.');
          const updated=await window.MoshApi.request(endpoint,{method:'PUT',body:{styles,_version:version}});
          verify();version=updated._version;
        },
        print:pages=>printPages(pages,verifyPrint,authorize),
        download:(pages,kind)=>download(pages,kind,editor?'sample':ref||'draft',verifyPrint,authorize),
        onClose:()=>{if(ticket===turn){current=null;turn++;}}
      };
      const handle=window.MoshSalesStationeryUI.open(opts);
      current={actor,handle,valid:()=>allowed(quote)&&(internalOnly||released())};return handle;
    }catch(e){if(ticket===turn&&actor===account())fail(e);}
  }
  for(const name of ['mosh:session-expired','mosh:logout-complete','mosh:sales-customers-changed'])document.addEventListener(name,revoke);
  for(const name of ['mosh:permissions-applied','mosh:refreshed'])document.addEventListener(name,()=>{
    if(current&&(account()!==current.actor||!current.valid()))revoke();
  });
  window.MoshSalesStationery=Object.freeze({
    openSettings:(doc='contract')=>open(doc==='quote'?'quote':'contract',null),
    previewQuote:q=>q&&open('quote',q),
    previewContract:c=>c&&open('contract',c)
  });
})();
