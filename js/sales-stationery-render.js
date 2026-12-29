/* A4 drawing plan for Sales. The editor and exported documents share the same
 * pagination and the same rendered canvases. No document HTML or remote URLs. */
(function () {
  'use strict';
  const W=960, H=W*297/210, L=62, R=W-L, span=R-L, top=196, bottom=1157;
  const ink='#1c1b18', secondary='#4d4b46', muted='#716e66', ochre='#89601f';
  const gold='#bb914c', thin='#d9d5cc', light='#f8f4eb', white='#fff';
  const text = v => String(v ?? '').trim().replace(/[٠-٩۰-۹]/g, c => String(c.charCodeAt(0)&15));
  const number = v => {
    const n = Number(v || 0);
    if (!Number.isFinite(n)) throw Error('تحقّق من الكميات والأسعار قبل الطباعة.');
    return n;
  };
  const money = n => number(n).toLocaleString('en-US', {maximumFractionDigits:2});
  const date = s => {
    const v = text(s), m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
    return m ? [m[3],m[2],m[1]].join('/') : v;
  };
  const families={
    title:'"Cocon® Next Arabic","Cocon? Next Arabic","Cocon Next Arabic",Arial',
    number:'"Source Sans Pro",Arial',
    body:'Arial,"Arial Unicode MS",Tahoma'
  };
  const font=(size,bold,face='body')=>(bold?'700 ':'400 ')+size+'px '+families[face]+',sans-serif';
  const role = (kind,i,count) => kind==='quote' ? 'quote' : i===0 ? 'first' : i===count-1 ? 'last' : 'middle';
  const currency = d => text(d.quoteBuilder?.currency ?? d.currency);
  function lineValue(l,contract,optional=false) {
    const qty=number(l.qty),price=number(l.price);
    const discount=contract||optional?0:number(l.discount);
    const net=qty*price*(1-discount/100),vat=optional||contract?0:net*number(l.tax)/100;
    return {price,discount,net,vat};
  }
  // Use the same subtotal, discounts, tax and rounding as the PDF.
  function splitPayment(kind,d,preset) {
    const contract=kind==='contract';
    let total=0,tax=0;
    for (const l of Array.isArray(d.lines)?d.lines:[]) {
      if (!contract && ['note','section'].includes(l.type)) continue;
      const values=lineValue(l,contract);
      total+=values.net;
      tax+=values.vat;
    }
    total+=contract?total*number(d.taxRate)/100:tax;
    const cents=Math.round(Number(money(total).replace(/,/g,''))*100);
    const first=money(Math.ceil(cents/2)/100),second=money(Math.floor(cents/2)/100);
    const at=contract||preset==='half'?'توقيع العقد':'اعتماد العرض';
    if (cents<=0) return 'يسدّد العميل 50% من القيمة عند '+at+' و50% عند التسليم النهائي.';
    const unit=currency(d),suffix=unit==='SYP'?' ليرة سورية جديدة':unit?' '+unit:'';
    if (contract && first===second) return 'يسدّد العميل قيمة العقد على دفعتين متساويتين، قيمة كلّ منهما '+first+suffix+'.\nتستحقّ الدفعة الأولى عند توقيع العقد، والثانية عند تسلّم المواد النهائية.';
    return first+suffix+' عند '+at+' و'+second+suffix+' عند تسليم المواد النهائية.';
  }
  const clauses = [
    ['scopeText','نطاق العقد'],['moshObligations','التزامات موش جروب'],['clientObligations','التزامات العميل'],
    ['confidentiality','السرية'],['intellectualProperty','الملكية الفكرية'],['termination','إنهاء العقد'],
    ['forceMajeure','القوة القاهرة'],['disputes','تسوية النزاعات'],['additionalTerms','أحكام إضافية']
  ];
  function breakLines(ctx, value, width, size, bold, face) {
    ctx.font=font(size,bold,face);
    const result=[];
    for(const paragraph of text(value).split(/\r?\n/)) {
      let line='';
      for(const word of paragraph.trim().split(/\s+/)) {
        const next=line?line+' '+word:word;
        if(ctx.measureText(next).width<=width){line=next;continue;}
        if(line)result.push(line);
        line='';
        if(ctx.measureText(word).width<=width){line=word;continue;}
        for(const ch of word){
          if(line && ctx.measureText(line+ch).width>width){result.push(line);line='';}
          line+=ch;
        }
      }
      result.push(line);
    }
    return result;
  }
  // Older shells can load the renderer before the document editor. Keep their
  // public fields, without inferring contacts from a linked customer record.
  function legacy(contract,d){
    const billing=[text(d.billingCycle),text(d.paymentDueDays)?'مهلة السداد '+text(d.paymentDueDays)+' يوم':''].filter(Boolean);
    const terms=contract?[
      {title:'الفوترة والسداد',body:billing.join('   ·   ')},
      ...clauses.map(([key,title])=>({title,body:d[key]}))
    ]:[{title:'طريقة السداد',body:d.paymentTerms},{title:'ملاحظات',body:d.notes}];
    return {
      project:contract?'':d.title, client:d.customer, studioContact:contract?'':d.salesperson,
      issued:contract?d.createdAt:(d.deliveryDate||d.createdAt), start:contract?d.startDate:'',
      end:contract?d.endDate:d.expiration, showDescription:true, stages:[],
      terms:terms.filter(t=>text(t.body))
    };
  }
  function plan(kind,d,ctx,sample=false) {
    const contract=kind==='contract', id=text(contract?d.contractNumber:d.number);
    const status=contract?{draft:'مسودة',active:'ساري',expired:'منتهي',cancelled:'ملغي'}[d.status]:{cancel:'ملغي',order:'معتمد'}[d.status];
    const normalized=window.MoshSalesDocument?.resolve(kind,d);
    const data=normalized||legacy(contract,d);
    const {showDescription=true}=data;
    const title=contract?text(d.contractTitle)||'عقد بيع خدمات':'عرض سعر';
    const project=text(data.project)===title?'':text(data.project);
    const issued=date(data.issued) || new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Damascus'}).format(new Date());
    const pages=[];
    let ops,y;
    const next=()=>{ops=[];pages.push(ops);y=top;};
    const space=n=>{if(y>top && y+n>bottom)next();};
    const fill=(x,t,w,h,c)=>ops.push({type:'fill',x,y:t,w,h,c});
    const rule=(t,c=thin,h=1,x=L,end=R)=>fill(x,t-h/2,end-x,h,c);
    const write=(v,x,t,size=19,bold=false,c=ink,max=span,align='right',face='body')=>{
      const s=text(v);
      if(s)ops.push({type:'text',v:s,x,y:t,size,bold,c,max,align,face});
    };
    const mid=(v,x,t,size,bold,c,max,face)=>write(v,x,t,size,bold,c,max,'center',face);
    const wrap=(v,w,size,bold=false,face)=>text(v)?breakLines(ctx,v,w,size,bold,face):[];
    function heading(label){
      fill(R-6,y+3,5,24,gold);
      write(label,R-20,y+15,24,true,ink,span-30,'right','title');
      y+=41;
    }

    next();
    y=contract?265:246;
    const client=text(data.client)||'—';
    // The operational contact need not be authorized to sign the contract.
    const customerRep=text(normalized?d.clientSignatory:d.customerRepresentative);
    const customerJob=text(normalized?d.clientSignatoryTitle:d.customerRepresentativeTitle);
    const moshRep=text(normalized?d.moshSignatory:d.moshRepresentative);
    const moshJob=text(normalized?d.moshSignatoryTitle:d.moshRepresentativeTitle);
    const who=(person,job)=>person?'يمثّلها '+person+(text(job)?'، '+text(job):''):'';
    // Each column flows independently, so longer legal names and addresses
    // wrap without displacing the entries in the opposite column.
    function party(left,name,address,representative,contact){
      const x=left?449:893;
      let pos=y+(contract?37:29);
      if(contract){
        write(left?'الطرف الثاني':'الطرف الأول',x,pos,17,false,ochre,109,'right','title');
        write('/',x-115,pos,17,false,ochre,20);
        write(left?'العميل':'مقدّم الخدمة',x-145,pos,17,false,ochre,221,'right','title');
      }else write(left?'مقدّم إلى':'مقدّم من',x,pos,17,false,ochre,380,'right','title');
      function row(value,size,bold,face,color,delta){
        const lines=wrap(value,386,size,bold,face);
        lines.forEach((s,i)=>{
          pos+=i?size+8:delta;
          write(s,x,pos,size,bold,color,388,'right',face);
        });
      }
      row(name,left?22.5:24,true,'title',ink,contract?40:35);
      row(address,19,false,'body',secondary,contract?39:35);
      row(representative,19,true,'body',secondary,contract?34:31);
      row(contact,17.5,false,'number',secondary,31);
      return pos+(contract?35:26);
    }
    const sender=party(false,'موش جروب','سوريا، دمشق',contract?who(moshRep,moshJob):
      data.studioContact?'مسؤول العرض   /   '+data.studioContact:'');
    const recipient=party(true,client,contract?data.address:'',
      contract?who(customerRep,customerJob):data.contact?'عناية '+data.contact+(data.job?'، '+data.job:''):'',
      [data.phone,data.email].filter(Boolean).join('   ·   '));
    const end=Math.max(sender,recipient);
    if(end>bottom-16)throw Error('بيانات الطرفين طويلة جداً. اختصر الاسم أو العنوان قبل الطباعة.');
    fill(479.5,y+(contract?27:19),1,end-y-(contract?49:34),thin);
    y=end;rule(y);
    if(!contract&&data.address){
      const address=wrap(data.address,648,18);
      address.forEach((s,i)=>{
        space(38);
        if(!i)write('عنوان العميل',893,y+19,16,false,ochre,148,'right','title');
        write(s,721,y+19,18,false,ink,647);
        y+=38;
      });
      rule(y);
    }
    const ids=[['سجل العميل التجاري',data.reg],['الرقم الضريبي للعميل',data.tax]].filter(([,v])=>v);
    if(ids.length){
      const h=contract?48:38;
      space(h);
      ids.forEach(([label,value],i)=>{
        const x=892-i*443;
        write(label,x,y+h/2,16,false,muted,191,'right','title');
        write(value,x-212,y+h/2,19,false,ink,174,'right','number');
      });
      y+=h;rule(y);
    }
    const intro=wrap(data.intro,829,21);
    y+=contract?24:17;
    if(contract&&(intro.length||data.start||data.end)){
      space(85);heading(intro.length?'موضوع العقد':'مدة العقد');
    }
    const lead=contract?31:29;
    for(const line of intro){
      space(lead);write(line,894,y+lead/2,21,false,ink,832);y+=lead;
    }
    if(contract){
      if(data.start||data.end){
        space(48);
        write('فترة التنفيذ',895,y+20,18,false,ochre,133,'right','title');
        if(data.start){
          write('من',729,y+20,18,false,secondary,42);
          write(date(data.start),682,y+20,19,true,ink,135,'right','number');
        }
        if(data.end){
          write('إلى',528,y+20,18,false,secondary,42);
          write(date(data.end),482,y+20,19,true,ink,135,'right','number');
        }
        y+=56;
      }
      if(!normalized&&d.autoRenew!==undefined){
        space(40);
        write('التجديد التلقائي',895,y+15,17,false,ochre,160,'right','title');
        write(d.autoRenew?'نعم'+(d.renewalPeriod?'، '+text(d.renewalPeriod):''):'لا',692,y+15,18,true,ink,198);
        if(d.autoRenew&&text(d.noticeDays)){
          write('إشعار عدم التجديد',453,y+15,17,false,ochre,170,'right','title');
          write(text(d.noticeDays)+' يوم',252,y+15,18,true,ink,175);
        }
        y+=40;
      }
    }else{
      if(intro.length)y+=14;
      if(data.start||data.end){
        space(62);
        fill(L,y,span,48,light);
        const dates=[['بدء التنفيذ',data.start],['التسليم النهائي',data.end]].filter(([,v])=>v);
        dates.forEach(([label,v],i)=>{
          write(label,i?452:878,y+24,17,false,ochre,164,'right','title');
          write(date(v),i?236:680,y+24,20,true,ink,153,'right','number');
        });
        if(dates.length===2)fill(480,y+10,1,28,'#d9c9ad');
        y+=62;
      }
    }
    const terms=data.terms.filter(t=>text(t.title)||text(t.body));
    const quoteTerms=contract?[]:terms.map(t=>{
      const name=wrap(t.title,177,18,true,'title'),body=wrap(t.body,628,19.5);
      return {name,body,count:Math.max(name.length,body.length)};
    });
    const closingHeight=quoteTerms.reduce((n,t)=>n+t.count*26+17,0)+60;

    // The name and description share one column. Prices and quantities stay on
    // the first fragment when a single very long description crosses pages.
    const lines=Array.isArray(d.lines)?d.lines:[];
    const optionalRows=!contract&&Array.isArray(d.optional)?d.optional:[];
    let subtotal=0,tax=0,priced=false;
    const totalHeight=contract?72:68;
    function services(rows,optional=false){
      const hasDiscount=!contract&&!optional&&rows.some(l=>number(l.discount)!==0);
      const hasTax=!contract&&!optional&&rows.some(l=>number(l.tax)!==0);
      const narrow=hasDiscount||hasTax;
      const columns=[[contract?'القيمة':'الإجمالي',narrow?136:170]];
      if(hasTax)columns.push(['ضريبة %',78]);
      if(hasDiscount)columns.push(['حسم %',70]);
      columns.push(['سعر الوحدة',narrow?122:126],['الكمية',narrow?82:122]);
      let x=L;
      const numeric=columns.map(([name,w])=>{x+=w;return {name,x:x-w/2,w:w-8};});
      const width=R-x-22;
      const label=optional?'خدمات اختيارية خارج الإجمالي':contract?'الأعمال المتفق عليها':'الخدمات المقترحة';
      const header=contract?48:43;
      function head(){
        fill(L,y,span,header,ink);
        write(label,R-20,y+header/2,18.5,true,white,width,'right','title');
        for(const col of numeric)mid(col.name,col.x,y+header/2,18,true,white,col.w,'title');
        y+=header;
      }
      const entries=rows.map(l=>{
        const note=!contract&&!optional&&['note','section'].includes(l.type),section=l.type==='section';
        let amounts=[],content=[];
        function add(value,w,size,bold,color){
          for(const line of wrap(value,w,size,bold))content.push({line,size,bold,color});
        }
        if(note)add(l.description,span-38,19,section,section?ink:secondary);
        else{
          const {price,discount,net,vat}=lineValue(l,contract,optional);
          if(!optional){subtotal+=net;tax+=vat;priced=priced||price>0;}
          amounts.push(money(net+vat));
          if(hasTax)amounts.push(number(l.tax));
          if(hasDiscount)amounts.push(discount);
          amounts.push(money(price),text(l.qty));
          const name=text(contract?l.service:l.product);
          add(name||(!showDescription?'خدمة':''),width,20,true,ink);
          if(showDescription)add(l.description,width,17.5,false,secondary);
        }
        return {section,content,amounts};
      });
      if(!entries.length)entries.push({content:[{line:'لا توجد بنود',size:18,color:muted}],amounts:[]});
      if(contract)tax=subtotal*number(d.taxRate)/100;
      const reserve=optional?0:totalHeight+(tax?42:0);
      const lead=contract?27:23, min=contract?50:45;
      const base=n=>Math.max(min,n*lead+(contract?16:14));
      const fixed=header+reserve+entries.reduce((a,e)=>a+base(e.content.length),0);
      const available=bottom-y-fixed-(contract||optional||optionalRows.length?0:closingHeight);
      const extra=optional?0:Math.min(contract?11:20,Math.max(0,Math.floor(available/entries.length)));
      const height=n=>base(n)+extra;
      const full=bottom-top-header;
      function needs(e,last){
        return height(e.content.length)+(last?reserve:0);
      }
      const first=needs(entries[0],entries.length===1);
      space(header+(first<=full?first:min+extra));
      head();
      entries.forEach((entry,i)=>{
        const {content,amounts,section}=entry;
        const last=i===entries.length-1;
        let required=needs(entry,last);
        if(section&&!last)required+=needs(entries[i+1],i+2===entries.length);
        if(required<=full && y+required>bottom){next();head();}
        let start=0;
        do {
          const remaining=content.length-start;
          let size=remaining;
          if(y+height(size)+(last?reserve:0)>bottom){
            // Keep the last item and total together whenever they fit on a fresh page.
            if(height(size)+(last?reserve:0)<=full){next();head();}
            else {
              size=y+height(1)>bottom?0:Math.min(size,Math.floor((bottom-y-extra-(contract?16:14))/lead));
              if(size===remaining)size--;
              if(size<=0){next();head();continue;}
            }
          }
          const h=height(size), center=y+h/2;
          if(section)fill(L,y,span,h,light);
          content.slice(start,start+size).forEach((item,j)=>{
            write(item.line,R-20,center+(j-(size-1)/2)*lead,item.size,item.bold,item.color,amounts.length?width:span-38);
          });
          if(!start)amounts.forEach((v,j)=>{
            const col=numeric[j];
            mid(v,col.x,center,j?20:22,!j,ink,col.w,'number');
          });
          y+=h;rule(y);start+=size;
        }while(start<content.length);
      });
    }
    services(lines);
    if(tax){
      write('قبل الضريبة',R-20,y+21,17,true,secondary,175,'right','title');
      mid(money(subtotal),620,y+21,20,true,ink,213,'number');
      write('الضريبة'+(contract?' ('+number(d.taxRate)+'%)':''),450,y+21,17,true,secondary,200,'right','title');
      mid(money(tax),150,y+21,20,true,ink,162,'number');
      y+=42;
    }
    fill(L,y,span,totalHeight,light);rule(y,gold,1.6);
    const center=y+totalHeight/2, unit=currency(d), amount=money(subtotal+tax);
    write(contract?'قيمة العقد':'إجمالي العرض',R-22,center,23,true,ink,242,'right','title');
    ctx.font=font(35,true,'number');
    const gap=Math.min(263,Math.ceil(ctx.measureText(amount).width));
    write(amount,94,center,35,true,ink,263,'left','number');
    write(unit==='SYP'?'ليرة سورية جديدة':unit,113+gap,center,19,true,ochre,233,'left');
    y+=totalHeight+11;
    if(optionalRows.length){services(optionalRows,true);y+=12;}

    if(!contract){
      // Reserve a place for the currency note below the final term. A term
      // longer than a page flows as two independent title and text columns.
      const closing=priced?49:0;
      if(quoteTerms.length&&closingHeight<=bottom-top)space(closingHeight-11);
      quoteTerms.forEach(({name,body,count},i)=>{
        const reserve=i===quoteTerms.length-1?closing:0;
        if(count*26+17+reserve<=bottom-top)space(count*26+17+reserve);
        let start=0;
        while(start<count){
          space(43+(start===count-1?reserve:0));
          let n=Math.min(count-start,Math.floor((bottom-y-17)/26));
          if(start+n===count&&y+17+n*26+reserve>bottom)n--;
          if(i&&y>top)rule(y);
          for(let j=0;j<n;j++){
            const t=y+21.5+26*j;
            write(name[start+j],892,t,18,true,ink,177,'right','title');
            write(body[start+j],695,t,19.5,false,ink,628);
          }
          y+=17+n*26;start+=n;
        }
      });
      if(priced){
        space(closing);
        mid('الدفع حصراً بالليرة السورية الجديدة',480,y+30,19,true,ochre,696);
      }
    }else{
      const stages=data.stages.filter(s=>s.date||s.title||s.body);
      if(stages.length){
        const stageHeader=()=>{heading('مواعيد التسليم');y+=10;rule(y,ink,1.5);};
        space(108);stageHeader();
        for(const stage of stages){
          const labels=wrap(stage.title,180,19,true), descriptions=wrap(stage.body,440,19);
          const count=Math.max(labels.length,descriptions.length,1);
          let start=0;
          while(start<count){
            const h=Math.max(57,(count-start)*26+20);
            if(y+57>bottom||(h<=bottom-top-51&&y+h>bottom)){next();stageHeader();}
            const n=Math.min(count-start,Math.floor((bottom-y-20)/26));
            const height=Math.max(57,n*26+20);
            if(!start)write(date(stage.date),888,y+height/2,20,true,ochre,142,'right','number');
            for(let j=0;j<n;j++){
              const pos=y+height/2+(j-(n-1)/2)*26;
              write(labels[start+j],720,pos,19,true,ink,185);
              write(descriptions[start+j],515,pos,19,false,ink,441);
            }
            start+=n;y+=height;rule(y);
          }
        }
        y+=20;
      }
      if(data.showContacts&&(data.studioContact||data.contact)){
        const contactJob=data.contact&&data.job;
        space(contactJob?86:63);
        write('متابعة التنفيذ',890,y+14,17,false,ochre,160,'right','title');
        if(data.studioContact){
          write('عن مقدّم الخدمة',694,y+14,18,false,muted,133);
          write(data.studioContact,540,y+14,19,true,ink,181);
        }
        if(data.contact){
          write('عن العميل',340,y+14,18,false,muted,103);
          write(data.contact,217,y+14,19,true,ink,150);
          if(contactJob)write(contactJob,217,y+37,16,false,secondary,150);
        }
        y+=contactJob?62:39;rule(y);y+=24;
      }
      const signatureHeight=254;
      terms.forEach((term,i)=>{
        const labels=wrap(term.title||'بند إضافي',756,21,true,'title');
        const body=wrap(term.body,777,21);
        const n=String(i+1).padStart(2,'0');
        const height=labels.length*31+body.length*31+29;
        const reserve=i===terms.length-1?signatureHeight:0;
        // In settings all three artwork roles must be visible for editing.
        if(sample&&i===0&&pages.length===1)next();
        if(sample&&i===Math.max(1,terms.length-2)&&pages.length===2)next();
        if(height+reserve<=bottom-top)space(height+reserve);
        else space(Math.min(height,220));
        if(i&&y>top)rule(y-7,thin,1,L,837);
        function clauseTitle(cont){
          write(n,895,y+17,22,true,ochre,45,'right','number');
          for(const s of cont?['تابع البند '+n]:labels){
            space(31);write(s,837,y+17,21,true,ink,756,'right','title');y+=31;
          }
          y+=10;
        }
        clauseTitle(false);
        body.forEach((s,j)=>{
          if(y+31>bottom||(reserve&&j===body.length-1&&y+31+reserve>bottom)){next();clauseTitle(true);}
          write(s,837,y+16,21,false,ink,777);
          y+=31;
        });
        y+=19;
      });
      // Both signatories, their job titles and the seal areas share a page.
      space(signatureHeight);
      y=Math.min(bottom-signatureHeight+25,Math.max(545,y+47));
      rule(y,ink,1.6,L,388);rule(y,ink,1.6,572,R);
      fill(480,y+25,1,187,thin);
      mid('توقيع الطرفين',480,y,16,true,ochre,169,'title');
      const signatures=[
        ['عن موش جروب',d.moshSignatory||moshRep,d.moshSignatoryTitle||moshJob],
        ['عن '+client,d.clientSignatory||customerRep,d.clientSignatoryTitle||customerJob]
      ];
      signatures.forEach(([org,name,job],i)=>{
        const x=i?266:694;
        mid(org,x,y+40,21,true,ink,385,'title');
        mid(name,x,y+76,19,true,secondary,379);
        if(text(name))mid(job,x,y+103,17,false,secondary,379);
        rule(y+171,gold,1.1,x-164,x+164);
        mid('التوقيع والختم',x,y+199,16,false,ochre,280,'title');
      });
    }

    const count=pages.length;
    return pages.map((body,i)=>{
      ops=[];
      const key=role(kind,i,count);
      if(!i){
        mid(title,480,project?56:78,contract?34:39,true,ink,393,'title');
        mid(project,480,104,contract?21:23,true,ochre,460);
        rule(179,gold,1.6);
        const facts=[[contract?'رقم العقد':'رقم العرض',id||'—'],['تاريخ الإصدار',issued]];
        if(contract&&data.quoteRef)facts.push(['عرض السعر المعتمد',data.quoteRef]);
        if(!contract&&data.expires)facts.push(['العرض صالح حتى',date(data.expires)]);
        const w=span/facts.length;
        facts.forEach(([name,v],j)=>{
          const x=R-(j+.5)*w;
          mid(name,x,contract?207:199,16,false,muted,w-20,'title');
          mid(v,x,contract?237:225,21,true,ink,w-20,'number');
          if(j)fill(R-w*j,contract?197:192,1,contract?51:42,thin);
        });
        rule(contract?265:246);
      }else{
        // Centered text stays clear of the two corners on a full header.
        // The simple and custom headers have room for a right-aligned title.
        mid(title,480,49,26,true,ink,362,'title');
        mid(project,480,90,20,true,secondary,430);
        mid(id,480,135,20,true,ochre,260,'number');
        rule(174,gold,1.4);
      }
      rule(1172,gold,1.3);
      if(count>1)write('الصفحة '+(i+1)+' من '+count,101,1198,16,false,ochre,180,'left','title');
      write(sample?'نموذج توضيحي غير معتمد':status||'',897,1198,15,false,muted,220,'right','title');
      return {key,footerKey:contract&&count===1?'last':key,body,frame:ops,id,continuation:i>0};
    });
  }
  function defaults(){
    const base={head:'brand',sheet:'brand',foot:'brand',inset:'0',memo:'',contact:'info@moshgroup.net   •   moshgroup.net'};
    return {quote:{...base},first:{...base},middle:{...base,head:'simple',sheet:'plain',foot:'short'},last:{...base,head:'simple'}};
  }
  function draw(ctx,op){
    const {x,y,w,h,c}=op;
    ctx.fillStyle=c;
    if(op.type==='fill'){ctx.fillRect(x,y,w,h);return;}
    if(op.type==='box'){ctx.strokeStyle=c;ctx.lineWidth=1.1;ctx.strokeRect(x,y,w,h);return;}
    ctx.font=font(op.size,op.bold,op.face);ctx.textBaseline='middle';ctx.textAlign=op.align;
    ctx.direction=/[\u0600-\u06ff]/.test(op.v)?'rtl':'ltr';
    const bounds=ctx.measureText(op.v);
    const dy=(bounds.actualBoundingBoxAscent-bounds.actualBoundingBoxDescent)/2;
    ctx.fillText(op.v,x,y+(Number.isFinite(dy)?dy:0),op.max);
  }
  function fit(ctx,img,x,y,w,h){
    const k=Math.min(w/img.width,h/img.height);
    ctx.drawImage(img,x+(w-img.width*k)/2,y+(h-img.height*k)/2,img.width*k,img.height*k);
  }
  const stock=new Map();
  function load(src){
    return new Promise((resolve,reject)=>{
      const image=new Image();
      image.onload=()=>resolve(image);
      image.onerror=()=>reject(Error('تعذر تحميل صورة القالب. أعد فتح المعاينة.'));
      image.src=src;
    });
  }
  async function artwork(styles){
    if(!window.MoshSalesArtwork)await window.MoshPages.loadScript('pages/sales-stationery/art.js?v=573eb0039560');
    const art=new Map();
    for(const name of ['header','page','footer','short','simple']){
      if(!stock.has(name))stock.set(name,load(window.MoshSalesArtwork[name]).catch(e=>{stock.delete(name);throw e;}));
      art.set(name,stock.get(name));
    }
    // Custom images are account data; retain them only for this render.
    for(const style of Object.values(styles)){
      for(const src of [style.newLogo,style.newMark]){
        if(!src||art.has(src))continue;
        if(!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(src))throw Error('صورة الهوية غير صالحة.');
        art.set(src,load(src));
      }
    }
    await Promise.all(Array.from(art,async ([key,promise])=>art.set(key,await promise)));
    return art;
  }
  function compose(ctx,page,styles,art){
    const s=styles[page.key],foot=styles[page.footerKey];
    ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);
    if(s.head==='brand'||s.head==='simple')ctx.drawImage(art.get(s.head==='brand'?'header':'simple'),0,0,W,184);
    if(s.head==='custom'&&s.newLogo)fit(ctx,art.get(s.newLogo),52,21,186,130);
    if(s.sheet==='brand')ctx.drawImage(art.get('page'),0,184,W,992);
    if(s.sheet==='custom'&&s.newMark){ctx.save();ctx.globalAlpha=.09;fit(ctx,art.get(s.newMark),210,383,540,540);ctx.restore();}
    if(foot.foot==='brand'||foot.foot==='short')ctx.drawImage(art.get(foot.foot==='brand'?'footer':'short'),0,1176,W,H-1176);
    if(foot.foot==='custom'&&foot.contact)draw(ctx,{type:'text',v:text(foot.contact),x:480,y:1266,size:19,bold:true,c:'#886120',max:818,align:'center'});
    if(foot.memo)draw(ctx,{type:'text',v:text(foot.memo),x:480,y:1200,size:15,bold:true,c:'#886120',max:410,align:'center'});
    else if(page.id&&page.key!=='quote')draw(ctx,{type:'text',v:page.id,x:480,y:1198,size:16,face:'number',c:secondary,max:348,align:'center'});
    for(const op of page.frame){
      if(page.continuation&&s.head!=='brand'&&op.type==='text'&&op.y<184){
        if(op.face==='number')draw(ctx,{...op,x:s.head==='custom'?252:222,y:78,max:155,align:'left'});
        else draw(ctx,{...op,x:R,y:op.y+6,max:474,align:'right'});
      }else draw(ctx,op);
    }
    const dx=number(s.inset)*W;
    ctx.save();ctx.translate(dx,0);ctx.scale(1-2*dx/W,1);
    page.body.forEach(op=>draw(ctx,op));ctx.restore();
  }
  async function render(kind,data,styles,sample=false){
    const ctx=document.createElement('canvas').getContext('2d');
    const pages=plan(kind,data,ctx,sample);
    const art=await artwork(styles);
    const scale=1.75;
    function drawPage(page){
      const canvas=document.createElement('canvas');
      canvas.width=Math.round(W*scale);canvas.height=Math.round(H*scale);
      const g=canvas.getContext('2d',{alpha:false});g.scale(canvas.width/W,canvas.height/H);
      compose(g,page,styles,art);
      return canvas;
    }
    // A full A4 canvas uses about 16 MB. For long documents, both the
    // preview and the exporter read pages one at a time, at full resolution.
    if(pages.length>8){
      const result=new Array(pages.length);
      pages.forEach((page,i)=>Object.defineProperty(result,i,{enumerable:true,get:()=>drawPage(page)}));
      return result;
    }
    const result=[];
    for(const page of pages){
      result.push(drawPage(page));
      if(result.length%4===0)await new Promise(resolve=>setTimeout(resolve,0));
    }
    return result;
  }
  window.MoshSalesStationeryRender={render,plan,defaults,currency,splitPayment};
})();
