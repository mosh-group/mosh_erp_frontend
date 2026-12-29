/* Printable fields for one Sales document. No credentials, private contact
 * details, financial values or follow-up history belong in this projection. */
(() => {
  'use strict';
  const text = value => String(value ?? '').trim();
  const own = (obj,k) => Object.prototype.hasOwnProperty.call(obj,k);
  const contacts = ['contact','job','phone','email','studioContact'];
  const customerFields = ['client','contact','job','phone','email','address','reg','tax'];
  const contractTerms = [
    ['scopeText','نطاق العمل'],['moshObligations','التزامات موش جروب'],
    ['clientObligations','التزامات العميل'],['confidentiality','السريّة'],
    ['intellectualProperty','الملكيّة الفكرية'],['termination','إنهاء العقد'],
    ['forceMajeure','القوة القاهرة'],['disputes','تسوية النزاعات'],['additionalTerms','أحكام إضافية']
  ];
  const term = (key,title,body) => ({key,title,body:text(body),enabled:!!text(body)});
  const printableDate = iso => text(iso).split('-').reverse().join('/');

  function issueDay(value) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(text(value))) return text(value);
    const date=value ? new Date(value) : new Date();
    if (!Number.isFinite(date.valueOf())) return text(value);
    return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Damascus',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
  }

  function card(d) {
    // Do not look up a real customer when editing the shared design.
    if (d.salesExample) return d.customerInfo || {};
    const list = typeof state !== 'undefined' ? state?.customers : null;
    const match = list?.find(c => d.customerId && String(c.id) === String(d.customerId))
      || list?.find(c => d.customer && c.name === d.customer);
    if (match) return match;
    const info = d.customerInfo;
    return info && (!info.name || info.name === d.customer) ? info : {};
  }
  const isPrivate = d => !!(card(d).customerPrivate || d.customerInfo?.customerPrivate);
  function defaults(kind,d) {
    const contract = kind === 'contract', c = card(d);
    const billing = [text(d.billingCycle) && 'دورية الفوترة '+text(d.billingCycle),
      text(d.paymentDueDays) && (Number(d.paymentDueDays)===0 ? 'السداد عند إصدار الفاتورة' : 'مهلة السداد '+text(d.paymentDueDays)+' يوم')].filter(Boolean).join('   ·   ');
    const terms = [term('payment','طريقة الدفع',contract ? billing : d.paymentTerms),term('revisions','جولات التعديل','')];
    if (contract) {
      if (d.autoRenew) {
        const duration = text(d.renewalPeriod);
        const notice = text(d.noticeDays);
        terms.push(term('renewal','التجديد','يتجدد العقد تلقائياً'+(duration?' لمدة '+duration:'')+'.'+(notice?' مهلة الإشعار بعدم التجديد '+notice+' يوم.':'')));
      }
      for (const [key,label] of contractTerms) terms.push(term(key,label,d[key]));
    } else terms.push(term('notes','ملاحظات',d.notes));
    terms.push({...term('media','تكاليف النشر','لا تشمل القيمة تكاليف الترويج المدفوع أو شراء المساحات الإعلانية.'),enabled:false});
    if (!contract) terms.push({...term('acceptance','اعتماد العرض','يُرجى تأكيد الموافقة بالبريد الإلكتروني مع ذكر رقم العرض.'),enabled:false});
    return {
      version:1, project:contract?'':text(d.title), client:text(c.legalName || d.customer || c.name),
      contact:text(contract ? d.customerRepresentative ?? c.contact : c.contact),
      job:text(contract ? d.customerRepresentativeTitle ?? c.jobTitle : c.jobTitle),phone:text(c.phone || c.whatsapp),email:text(c.email),
      address:[...new Set([text(c.city),text(c.address || c.billingAddress)].filter(Boolean))].join(' – '),
      reg:text(c.commercialRegister),tax:text(c.taxNumber),studioContact:text(contract?d.moshRepresentative:d.salesperson),
      expires:'',start:'',quoteRef:'',intro:'',showIntro:false,showDescription:true,showContacts:true,
      visible:{contact:true,job:true,phone:false,email:false,address:true,reg:contract,tax:contract,
        studioContact:true,expires:false,start:false,quoteRef:false,end:true},
      terms,stages:[]
    };
  }
  function options(kind,d) {
    const o=defaults(kind,d), p=d.salesPrint;
    if (p?.version===1) {
      for (const k of Object.keys(o)) {
        if (typeof o[k]==='string' && own(p,k)) o[k]=text(p[k]);
        if (typeof o[k]==='boolean' && typeof p[k]==='boolean') o[k]=p[k];
      }
      for (const k of Object.keys(o.visible)) {
        if (typeof p.visible?.[k]==='boolean') o.visible[k]=p.visible[k];
      }
      for (const saved of Array.isArray(p.terms)?p.terms:[]) {
        if (!saved) continue;
        if (saved.key==='custom') o.terms.push(term('custom','',''));
        const item = saved.key==='custom' ? o.terms.at(-1) : o.terms.find(row=>row.key===saved.key);
        if (!item) continue;
        if (own(saved,'title')) item.title=text(saved.title);
        if (own(saved,'body')) item.body=text(saved.body);
        if (item.key==='payment' && ['half','approve'].includes(saved.preset)) {
          item.preset=saved.preset;
          item.body=window.MoshSalesStationeryRender.splitPayment(kind,d,item.preset);
        }
        if (typeof saved.enabled==='boolean') item.enabled=saved.enabled;
      }
      o.stages=(Array.isArray(p.stages)?p.stages:[]).filter(Boolean).map(s=>({
        date:text(s.date),title:text(s.title),body:text(s.body),enabled:s.enabled!==false
      }));
    }
    if (isPrivate(d)) {
      for (const k of customerFields) o[k]=k==='client'?text(d.customer):'';
    }
    return o;
  }
  function resolve(kind,d) {
    const o=options(kind,d), contract=kind==='contract';
    o.issued=issueDay(contract?d.createdAt:(d.deliveryDate||d.createdAt));
    o.end=d.expiration;
    if (!o.showIntro) o.intro='';
    for (const [key,shown] of Object.entries(o.visible)) {
      if (!shown || (!o.showContacts && contacts.includes(key))) o[key]='';
    }
    if (!o.contact) o.job='';
    if (contract) { o.start=d.startDate; o.end=d.endDate; }
    o.stages=o.stages.filter(s=>s.enabled && (s.title||s.body||s.date));
    o.terms=o.terms.filter(t=>t.enabled && t.body);
    if (!contract) o.terms.unshift(...o.stages.map(s=>({
      title:s.title||'التسليم',body:[printableDate(s.date),s.body].filter(Boolean).join('  –  ')
    })));
    return o;
  }

  // Retain a snapshot of the selected customer's public details. For linked
  // wording store just the overrides, so edits on the main form stay live.
  function snapshot(kind,d,o) {
    const base=defaults(kind,d), p={version:1}, hidden=isPrivate(d);
    for (const k of Object.keys(base)) {
      if (typeof base[k]==='boolean') p[k]=!!o[k];
      if (typeof base[k]!=='string') continue;
      if (customerFields.includes(k)) {
        if (!hidden) p[k]=text(o[k]);
      } else if (text(o[k])!==base[k]) p[k]=text(o[k]);
    }
    p.visible={...o.visible};
    p.stages=o.stages.map(s=>({...s}));
    p.terms=[];
    for (const t of o.terms) {
      const src=base.terms.find(u=>u.key===t.key);
      const row={key:t.key,enabled:t.enabled};
      if (t.key==='payment' && ['half','approve'].includes(t.preset)) row.preset=t.preset;
      else if (!src || src.body!==text(t.body)) row.body=text(t.body);
      if (!src || src.title!==text(t.title)) row.title=text(t.title);
      if (!src || row.preset || src.enabled!==t.enabled || own(row,'body') || own(row,'title')) p.terms.push(row);
    }
    return p;
  }
  function validate(kind,d,o) {
    const x=resolve(kind,{...d,salesPrint:o});
    if (text(d.customer) && !x.client) throw Error('اكتب اسم العميل كما يجب أن يظهر في المستند.');
    if (kind==='quote' && x.expires && x.issued && x.expires<text(x.issued).slice(0,10))
      throw Error('تاريخ انتهاء صلاحية العرض يسبق تاريخ الإصدار.');
    if (x.start && x.end && x.start>x.end) throw Error('تاريخ بدء التنفيذ بعد تاريخ التسليم.');
    let previous=x.start;
    for (const stage of x.stages) {
      if (!stage.date) continue;
      if ((previous && stage.date<previous) || (x.end && stage.date>x.end))
        throw Error('راجع ترتيب مراحل التسليم وتواريخ بداية التنفيذ ونهايته.');
      previous=stage.date;
    }
    if (o.terms.some(t=>t.enabled && !text(t.body))) throw Error('اكتب نص كل بند محدّد أو ألغِ تحديده.');
    if (o.stages.some(s=>s.enabled && !text(s.title) && !text(s.body))) throw Error('أضف اسم المرحلة أو تفاصيلها، أو ألغِ تحديدها.');
    if (o.terms.length>50 || o.stages.length>30) throw Error('الحد الأقصى 50 بنداً و30 مرحلة.');
    if (Object.entries(o).some(([k,v])=>typeof v==='string' && k!=='intro' && v.length>500))
      throw Error('اختصر الحقول الطويلة إلى 500 حرف لكل حقل.');
  }
  function formChanged(d,key) {
    const p=d?.salesPrint;
    if (!p) return;
    if (key==='title') delete p.project;
    if (key==='customerRepresentative') delete p.contact;
    if (key==='customerRepresentativeTitle') delete p.job;
    if (key==='salesperson'||key==='moshRepresentative') delete p.studioContact;
    const clause=['billingCycle','paymentDueDays','paymentTerms'].includes(key)?'payment':
      ['autoRenew','renewalPeriod','noticeDays'].includes(key)?'renewal':key;
    const row=p.terms?.find(t=>t.key===clause);
    if (row) { delete row.body; delete row.preset; if (row.enabled) delete row.enabled; }
  }
  function switchCustomer(d,name) {
    if (d.customer===name) return;
    if (d.salesPrint) {
      if (d.customer) d.salesPrint={version:1};
      else for (const key of customerFields) delete d.salesPrint[key];
    }
    const selected=typeof state!=='undefined' && state?.customers?.find(c=>c.name===name);
    d.customerId=selected?.id ?? null;
    if ('contractTitle' in d) {
      d.clientSignatory=d.clientSignatoryTitle=d.customerRepresentative=d.customerRepresentativeTitle='';
    }
  }
  window.MoshSalesDocument=Object.freeze({options,resolve,isPrivate,snapshot,validate,formChanged,switchCustomer,issueDay});
})();
