/* A4 drawing plan for Sales. The editor and exported documents share the same
 * pagination and the same rendered canvases. No document HTML or remote URLs. */
(function () {
  'use strict';
  const W = 960, H = W * 297 / 210, L = 58, R = W-L, span = R-L;
  const top = 205, bottom = 1157, ink = '#101010', gold = '#bf9448', dark = '#343434';
  const text = v => String(v ?? '').trim().replace(/[٠-٩۰-۹]/g, c => String(c.charCodeAt(0)&15));
  const number = v => {
    const n = Number(v || 0);
    if (!Number.isFinite(n)) throw Error('تحقّق من الكميات والأسعار قبل الطباعة.');
    return n;
  };
  const date = s => {
    const v = text(s), m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
    return m ? [m[3],m[2],m[1]].join('/') : v;
  };
  const font = (size,bold) => (bold?'bold ':'') + size + 'px Arial, "Arial Unicode MS", Tahoma, sans-serif';
  const role = (kind,i,count) => kind==='quote' ? 'quote' : i===0 ? 'first' : i===count-1 ? 'last' : 'middle';
  const currency = d => text(d.quoteBuilder?.currency ?? d.currency);
  const clauses = [
    ['scopeText','نطاق العقد'],['moshObligations','التزامات موش جروب'],['clientObligations','التزامات العميل'],
    ['confidentiality','السرية'],['intellectualProperty','الملكية الفكرية'],['termination','إنهاء العقد'],
    ['forceMajeure','القوة القاهرة'],['disputes','تسوية النزاعات'],['additionalTerms','أحكام إضافية']
  ];
  function breakLines(ctx, value, width, size, bold) {
    ctx.font=font(size,bold);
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
  function plan(kind, d, ctx, sample=false) {
    const contract=kind==='contract', id=text(contract?d.contractNumber:d.number);
    const status=contract?{draft:'مسودة',active:'ساري',expired:'منتهي',cancelled:'ملغي'}[d.status]:{cancel:'ملغي',order:'معتمد'}[d.status];
    const issued=date(contract?d.createdAt:(d.deliveryDate || d.createdAt)) || new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Damascus'}).format(new Date());
    const pages=[];
    let ops,y;
    const next=()=>{ops=[];pages.push(ops);y=top;};
    const space=n=>{if(y+n>bottom)next();};
    const fill=(x,t,w,h,c)=>ops.push({type:'fill',x,y:t,w,h,c});
    const box=(x,t,w,h,c=ink)=>ops.push({type:'box',x,y:t,w,h,c});
    const write=(v,x,t,size=19,bold=false,c=ink,max=span,align='center')=>{
      if(text(v))ops.push({type:'text',v:text(v),x,y:t,size,bold,c,max,align});
    };
    function band(label){
      fill(L,y,span,40,'#000');write(label,W/2,y+20,22,true,'#ffcc00',span-18);y+=40;
    }
    function heading(label) {
      const lines=breakLines(ctx,label,span-24,22,true);
      lines.forEach((line,i)=>{space(i===lines.length-1?96:40);band(line);});
    }
    function sentences(value,{right=false,bold=false,size=20,lead=32}={}){
      for(const line of breakLines(ctx,value,span-16,size,bold)){
        space(lead);write(line,right?R-5:W/2,y+lead/2,size,bold,ink,span-14,right?'right':'center');y+=lead;
      }
    }
    function details(fields) {
      const cells=fields.filter(f=>text(f[1]));
      if(!cells.length)return;
      const w=span/cells.length;space(80);
      cells.forEach(([k,v],i)=>{
        const x=R-(i+1)*w;
        if(!k){
          box(x,y,w,78);write(v,x+w/2,y+39,18,true,dark,w-9);
          return;
        }
        box(x,y,w,35);box(x,y+35,w,43);
        write(k,x+w/2,y+17.5,18,true,dark,w-9);
        write(v,x+w/2,y+56,19,false,ink,w-9);
      });
      y+=78;
    }
    next();
    const parties=[
      [contract?'الطرف الأول':'العرض مقدّم من','موش جروب','سوريا – دمشق'],
      [contract?'الطرف الثاني':'العرض مقدّم إلى',text(d.customer)||'—',text(d.customerInfo?.city)]
    ];
    let partEnd=y;
    parties.forEach(([label,name,city],i)=>{
      const x=i?253:707;write(label,x,y+12,21,true,dark,335);
      fill(x-145,y+31,290,1.2,'#909090');
      const words=breakLines(ctx,name,380,21,true);
      const end=y+41+words.length*26;
      if(end>bottom-80)throw Error('اسم العميل طويل جداً للمساحة المخصّصة للطرفين.');
      words.forEach((s,j)=>write(s,x,y+54+26*j,21,true,ink,380));
      if(city)write(city,x,end+8,17,false,dark,380);
      partEnd=Math.max(partEnd,end+(city?34:21));
    });
    y=partEnd;
    const title=text(contract?d.contractTitle:d.title);
    const contactName=text(d.quoteBuilder?.quotationContactName);
    const meta=contract?[
      ['بداية العقد',date(d.startDate)],['نهاية العقد',date(d.endDate)],
      ['التجديد التلقائي',d.autoRenew?('نعم'+(d.renewalPeriod?' · '+text(d.renewalPeriod):'')):'لا'],
      ['إشعار عدم التجديد',d.autoRenew&&text(d.noticeDays)?text(d.noticeDays)+' يوم':'']
    ]:[['تاريخ العرض',issued],['تاريخ التسليم',date(d.expiration)],
      contactName?['قسم المبيعات',contactName]:['','قسم المبيعات']];
    if(title)heading(title);
    details(meta);y+=20;

    const lines=Array.isArray(d.lines)?d.lines:[];
    // Both the sheet and the PDF use the same per-line allocations as the
    // editor. The rounded percentage retained for older invoices is lossy.
    const amounts=!contract&&d.discountMode?quoteTotals(d):null;
    if(amounts?.error)throw Error(amounts.error[0]);
    const value=n=>number(n).toLocaleString('en-US',{maximumFractionDigits:currency(d)==='JOD'?3:2});
    let subtotal=0,tax=0;
    const showDiscount=amounts?amounts.discount>0:!contract&&lines.some(l=>number(l.discount)!==0);
    const showTax=!contract&&lines.some(l=>number(l.tax)!==0);
    // Split oversized cells by visual line. Reprint column names after every break.
    function services(rows,optional=false){
      const extras=[];
      if(!optional&&showDiscount)extras.push(amounts?['الحسم',92]:['حسم %',67]);
      if(!optional&&showTax)extras.push(['ضريبة %',72]);
      const columns=[['م',41],['الخدمة',158],['التفاصيل',315-extras.reduce((n,c)=>n+c[1],0)],['الكمية',74],
        ['سعر الوحدة',125],...extras,['الإجمالي',131]];
      const label=optional?'خدمات اختيارية خارج الإجمالي':contract?'الخدمات المتفق عليها':'تفاصيل عرض السعر';
      let serial=0;
      function head(){
        band(label);let x=R;
        for(const [name,width] of columns){x-=width;box(x,y,width,39);write(name,x+width/2,y+19.5,18,true,ink,width-8);}
        y+=39;
      }
      space(130);head();
      for(const [index,l] of rows.entries()){
        const note=!contract&&!optional&&['note','section'].includes(l.type),strong=l.type==='section';
        const widths=note?[span]:columns.map(c=>c[1]);
        let cells;
        if(note)cells=[l.description];
        else{
          const qty=number(l.qty),price=number(l.price);
          const part=!optional&&amounts?.rows[index];
          const discount=contract||optional?0:number(l.discount);
          const net=part?part.net:qty*price*(1-discount/100),vat=optional||contract?0:net*number(l.tax)/100;
          if(!optional){subtotal+=net;tax+=vat;}
          cells=[++serial,contract?l.service:l.product,l.description,text(l.qty),value(price)];
          if(!optional&&showDiscount)cells.push(part?value(part.discount):number(l.discount));
          if(!optional&&showTax)cells.push(number(l.tax));
          cells.push(value(part?part.total:net+vat));
        }
        const wrapped=cells.map((v,i)=>breakLines(ctx,v,widths[i]-15,18.5,strong));
        const max=Math.max(...wrapped.map(a=>a.length));
        let offset=0;
        while(offset<max){
          const needed=Math.max(46,(max-offset)*25+16);
          if(y+46>bottom || (needed<=bottom-top-79&&y+needed>bottom&&y>top+79)){next();head();}
          const count=Math.min(max-offset,Math.floor((bottom-y-16)/25));
          const height=Math.max(46,count*25+16);
          let x=R;
          if(strong)fill(L,y,span,height,'#faf2df');
          widths.forEach((width,col)=>{
            x-=width;box(x,y,width,height);
            const part=wrapped[col].slice(offset,offset+count);
            part.forEach((s,j)=>write(s,x+width/2,y+height/2+(j-(part.length-1)/2)*25,18.5,strong,ink,width-12));
          });
          offset+=count;y+=height;
        }
      }
      if(!rows.length){box(L,y,span,45);write('لا توجد بنود',W/2,y+22);y+=45;}
    }
    services(lines);
    if(amounts){subtotal=amounts.subtotal;tax=amounts.tax;}
    if(contract)tax=subtotal*number(d.taxRate)/100;
    const unit=currency(d);
    space(tax||amounts?.discount?171:94);
    if(amounts?.discount){
      details([['قيمة الخدمات',value(amounts.gross)],
        [d.discountMode==='total'?'حسم العرض':'إجمالي الحسم',value(amounts.discount)],
        ['قبل الضريبة',value(subtotal)],['الضريبة',value(tax)]]);
    }else if(tax)details([['قبل الضريبة',value(subtotal)],['الضريبة'+(contract?' ('+number(d.taxRate)+'%)':''),value(tax)]]);
    band((contract?'قيمة العقد':'المبلغ الإجمالي')+(unit==='SYP'?' بالليرة السورية الجديدة':unit?' · '+unit:''));
    box(L,y,span,51);write(value(amounts?amounts.total:subtotal+tax),W/2,y+26,29,true);y+=69;
    if(!contract){
      if(Array.isArray(d.optional)&&d.optional.length){services(d.optional,true);y+=18;}
      if(text(d.paymentTerms)||text(d.notes)){
        space(80);band('شروط العرض');y+=8;
        for(const v of [d.paymentTerms,d.notes])if(text(v)){sentences(v);y+=8;}
      }
      if(lines.some(l=>(!l.type||l.type==='product')&&number(l.price)>0)){
        space(53);fill(197,y+7,566,1.5,gold);write('الدفع حصراً بالليرة السورية الجديدة',480,y+35,21,true,'#795313');y+=53;
      }
    }else{
      const terms=[text(d.billingCycle),text(d.paymentDueDays)?'مهلة السداد '+text(d.paymentDueDays)+' يوم':''].filter(Boolean);
      if(terms.length){space(84);band('الفوترة والسداد');y+=6;sentences(terms.join('   ·   '));y+=11;}
      let n=0;
      for(const [key,label] of clauses){
        if(!text(d[key]))continue;
        const body=breakLines(ctx,d[key],span-14,20);
        const h=52+body.length*31;
        if((sample&&(key==='moshObligations'||key==='forceMajeure'))||y+Math.min(h,220)>bottom)next();
        if(y===top){band(n?'تتمة بنود العقد':'بنود العقد');y+=19;}
        else if(n){fill(L,y,span,1,'#c9c9c9');y+=12;}
        n++;
        function clauseTitle(cont){
          fill(R-29,y,29,28,'#f7efd9');write(n,R-14.5,y+14,16,true,'#795313',25);
          write(label+(cont?' (تابع)':''),R-40,y+14,21,true,ink,span-45,'right');y+=37;
        }
        clauseTitle(false);
        for(const s of body){
          if(y+31>bottom){next();clauseTitle(true);}
          write(s,R-5,y+15.5,20,false,ink,span-12,'right');y+=31;
        }
        y+=sample?24:13;
      }
      // Keep both signatures together, including the stamp area.
      space(340);y=Math.max(y,bottom-361);
      band('توقيع الطرفين');y+=10;
      const signatures=[
        ['عن موش جروب',d.moshSignatory||d.moshRepresentative,d.moshSignatoryTitle],
        ['عن '+(text(d.customer)||'العميل'),d.clientSignatory||d.customerRepresentative,d.clientSignatoryTitle||d.customerRepresentativeTitle]
      ];
      signatures.forEach(([who,name,title],i)=>{
        const x=i?264:696;
        write(who,x,y+25,21,true,ink,382);fill(x-163,y+46,326,1.6,gold);
        ['الاسم','الصفة','التاريخ','التوقيع والختم'].forEach((k,j)=>{
          const pos=y+83+50*j;
          write(k,x+172,pos,17,false,dark,109,'right');
          if(j<=1)write(j?title:name,x-56,pos,17,true,ink,216);
          fill(x-172,pos+(j===3?46:16),j===3?340:233,1,'#969696');
        });
      });fill(480,y,1,288,'#bcbcbc');
    }
    const count=pages.length;
    return pages.map((body,i)=>{
      ops=[];
      const key=role(kind,i,count);
      write(contract?'عقد بيع خدمات':'عرض سعر',480,54,35,true,gold,280);
      write(contract?'service contract':'quotation',480,91,24,true,gold,257);
      if(i===0){
        write(contract?'رقم العقد':'رقم العرض',416,125,16,true,dark,125);
        write('التاريخ',544,125,16,true,dark,125);fill(479,116,1.3,48,'#c6ae86');
        write(id||'—',416,152,17,false,ink,120);write(issued,544,152,17,false,ink,120);
      }else write(id||'—',480,140,19,true,dark,285);
      fill(L,182,span,2,gold);fill(132,1176,770,1.4,gold);
      if(count>1)write('الصفحة '+(i+1)+' من '+count,146,1200,17,true,'#7e581e',155);
      write(sample?'نموذج توضيحي غير معتمد':status||'',902,1200,16,true,'#565656',218,'right');
      return {key,footerKey:contract&&count===1?'last':key,body,frame:ops};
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
    ctx.font=font(op.size,op.bold);ctx.textBaseline='middle';ctx.textAlign=op.align;
    ctx.direction=/[\u0600-\u06ff]/.test(op.v)?'rtl':'ltr';
    ctx.fillText(op.v,x,y,op.max);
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
    page.frame.forEach(op=>draw(ctx,op));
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
  window.MoshSalesStationeryRender={render,plan,defaults,currency};
})();
