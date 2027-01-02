/* Statements use posting dates in Damascus. Corrections have their own posting date. */
(() => {
  'use strict';
  const {E}=window.Mosh34;
  const {money,affected}=window.MoshCardReserves;
  const tr=(ar,en)=>document.documentElement.lang==='en'?en:ar;
  const dayFormat=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Damascus',year:'numeric',month:'2-digit',day:'2-digit'});
  const timeFormat=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Damascus',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const record=s=>`<bdi data-mosh-record dir="auto">${E(s)}</bdi>`;
  const kinds={opening:['رصيد افتتاحي','Opening balance'],deposit:['إيداع','Deposit'],
    expense:['مصروف','Expense'],funding:['تمويل','Funding']};
  const reversal={edit:['عكس للتعديل','Edit reversal'],refund:['استرداد','Refund'],void:['إلغاء','Void']};
  const states={edit:['معدّلة','Edited'],refund:['مستردّة','Refunded'],void:['ملغاة','Voided']};
  const stamp=e=>`<bdi dir="ltr" data-mosh-record>${e.day} · ${timeFormat.format(new Date(e.at))}</bdi>`;
  const net=e=>BigInt(e.kind==='reversal'?-1:1);

  function rowsOf(c) {
    const seq=new Map(c.entries.map((e,i)=>[e.id,c.entries.length-i]));
    const corrected=new Map(c.entries.filter(e=>e.reversesId).map(e=>[e.reversesId,e.action]));
    return c.entries.map(e=>{
      const kind=e.originalKind||e.kind;
      const credit=(kind==='opening'||kind==='deposit')!==(e.kind==='reversal');
      let label=e.kind==='deposit'&&e.customerId?tr('حوالة عميل','Customer transfer'):tr(...kinds[kind]);
      const state=corrected.get(e.id);
      if (e.reversesId) label=tr(...reversal[e.action])+' · '+label;
      if (e.replacesId) label+=' · '+tr('بديلة','Replacement');
      if (state) label+=' · '+tr(...states[state]);
      const link=seq.get(e.reversesId||e.replacesId);
      if (link) label+=' #'+link;
      const reason=e.reason?tr('السبب ','Reason ')+e.reason:'';
      // Only display rows use the task fallback. Payment corrections retain the original receipt.
      const customer=e.reportCustomer||e.customer||'';
      const customerId=e.reportCustomerId||e.customerId||'';
      const desc=[e.taskNo,e.title,customer,e.note,reason].filter(Boolean).map(record).join(' · ');
      return {...e,customerId,customer,label,desc,credit,seq:seq.get(e.id),corrected:!!state,day:dayFormat.format(new Date(e.at))};
    });
  }
  const movement=(e,code)=>`<bdi dir="ltr">${e.credit?'+':'−'}${money(e.amountCents+e.feeCents,code)}</bdi>`;
  function info(e,code,filtered=false) {
    const delta=e.allocationDeltaCents;
    const source=e.sourceCurrency==='USD'&&code==='JOD'?
      `<small>${money(e.sourceCents,'USD')} · <bdi dir="ltr">1 USD = ${e.usdRateMicros/1e6} JOD</bdi></small>`:'';
    const feeKept=e.keepFee?`<small>${tr('لم تُستردّ العمولة','Fee retained')}</small>`:'';
    return e.desc+source+feeKept+(delta?`<small>${delta>0?tr('زيادة المخصّص','Reserve increase'):tr('خصم من المخصّص','Reserve decrease')} ${money(Math.abs(delta),code)}</small>`:'')+
      (!filtered&&e.shortfallCents?`<small class="pc-debit">${tr('استخدام مؤكّد من المخصّصات','Confirmed reserve use')}<span class="pc-affected">${affected(e.affectedCustomers,code)}</span></small>`:'');
  }

  const kindOf=e=>e.originalKind||e.kind;
  const cleanName=name=>String(name||'').normalize('NFC').trim().replace(/\s+/g,' ');
  // Use the entire card history to resolve names, even if the selected period
  // contains only legacy funding. Never group two distinct customer IDs.
  function indexFunding(rows) {
    const idsByName=new Map(),namesById=new Map(),options=new Map();
    for (const row of rows) {
      const id=row.customerId,name=cleanName(row.customer);
      if (!id||!name) continue;
      const key=name.toLowerCase();
      if (!idsByName.has(key)) idsByName.set(key,new Set());
      idsByName.get(key).add(id);
      if (!namesById.has(id)) namesById.set(id,name);
    }
    for (const row of rows) {
      if (kindOf(row)!=='funding') continue;
      const name=cleanName(row.customer),key=name.toLowerCase(),matches=idsByName.get(key);
      const id=row.customerId||(matches?.size===1?[...matches][0]:'');
      const customerKey=id?'id:'+id:'name:'+key;
      // rowsOf creates disposable display rows, never the stored ledger entries.
      row.customerKey=customerKey;
      if (options.has(customerKey)) continue;
      let label=namesById.get(id)||name||tr('بدون اسم عميل','Unnamed customer');
      if (id&&(!namesById.has(id)||idsByName.get(label.toLowerCase())?.size>1)) label+=' · '+id;
      if (!id&&matches?.size>1) label+=tr(' · سجل قديم بلا معرّف',' · Legacy record without ID');
      options.set(customerKey,label);
    }
    return options;
  }

  function totalsMarkup(totals,code) {
    return totals.map(([k,n,detail=''])=>`<div><small>${k}</small><strong>${money(n,code)}</strong>${detail}</div>`).join('');
  }

  function report(c,rows,from,to,equivalent,filter='all',customerKey='') {
    const code=c.currency;
    const names=indexFunding(rows);
    const period=rows.filter(e=>(!from||e.day>=from)&&(!to||e.day<=to));
    const inPeriod=new Set(period.map(e=>e.customerKey));
    const customers=[...names].filter(([key])=>inPeriod.has(key)||key===customerKey)
      .sort((a,b)=>a[1].localeCompare(b[1],tr('ar','en'),{numeric:true}));
    const filtered=filter!=='all';
    const list=filtered?period.filter(e=>kindOf(e)===filter&&(!customerKey||e.customerKey===customerKey)):period;
    const prior=from?rows.find(e=>e.day<from):null;
    const before=prior?.balanceCents??0;
    const sum={opening:BigInt(before),deposit:0n,funding:0n,expense:0n,fee:0n};
    const sourceUSD={funding:0n,expense:0n};
    const clients=new Map();
    for (const e of list) {
      const kind=kindOf(e),sign=net(e);
      sum[kind]+=sign*BigInt(e.amountCents);
      sum.fee+=sign*BigInt(e.feeCents);
      if (code==='JOD'&&(kind==='funding'||kind==='expense')&&e.sourceCurrency==='USD')
        sourceUSD[kind]+=sign*BigInt(e.sourceCents);
    }
    const usd=kind=>sourceUSD[kind]?`<span class="pc-equiv">${tr('بالدولار','USD spend')} ${money(sourceUSD[kind],'USD')}</span>`:'';
    if (filtered) {
      const funding=filter==='funding';
      const totals=totalsMarkup([
        [funding?tr('صافي التمويل','Net funding'):tr('صافي المشتريات','Net purchases'),sum[filter],usd(filter)],
        [tr('صافي العمولات','Net fees'),sum.fee],
        [tr('صافي الخصم مع العمولة','Net debit including fees'),sum[filter]+sum.fee]
      ],code);
      const scope=funding?tr('تمويل العملاء','Customer funding'):tr('مشتريات عامة','General purchases');
      const label=customerKey?scope+' · '+record(names.get(customerKey)):scope;
      return {list,customers,totals,breakdown:'',label};
    }
    for (const e of rows) {
      if ((to&&e.day>to)||!e.customerId) continue;
      const kind=kindOf(e),previous=from&&e.day<from;
      if (!e.allocationDeltaCents&&kind!=='deposit') continue;
      const customer=clients.get(e.customerId)||{name:e.customer,before:0n,received:0n,added:0n,used:0n,end:0n,activity:false};
      const delta=BigInt(e.allocationDeltaCents||0);
      customer.end+=delta;
      if (previous) customer.before+=delta;
      else {
        customer.activity=true;
        if (kind==='deposit') {
          customer.received+=net(e)*BigInt(e.amountCents);
          customer.added+=delta;
        } else customer.used-=delta;
      }
      clients.set(e.customerId,customer);
    }
    const end=list[0]?.balanceCents??before;
    const lastRate=(list[0]||prior)?.usdRateMicros;
    const entries=[...clients.values()].filter(a=>a.activity||a.end);
    const reserved=entries.reduce((total,a)=>total+a.end,0n);
    const totals=totalsMarkup([
      [tr('رصيد أول الفترة','Opening balance'),c.openingPending?null:sum.opening],
      [tr('صافي الإيداعات','Net deposits'),sum.deposit],
      [tr('صافي التمويل','Net funding'),sum.funding,usd('funding')],
      [tr('صافي المصاريف الأخرى','Net other expenses'),sum.expense,usd('expense')],
      [tr('صافي العمولات','Net fees'),sum.fee],
      [tr('رصيد آخر الفترة','Closing balance'),c.openingPending?null:end,c.openingPending?'':equivalent(end,lastRate)]
    ],code);
    const headings=[tr('العميل','Customer'),tr('أول الفترة','Opening'),tr('المحوّل','Received'),tr('المخصّص','Allocated'),tr('المستخدم','Used'),tr('المتبقي','Remaining')];
    const available=BigInt(end)-reserved;
    const breakdown=c.openingPending?'':`<div class="pc-breakdown">
      <div class="pc-split"><div>${tr('مخصّصات العملاء آخر الفترة','Closing reserves')} <b>${money(reserved,code)}</b></div>
      <div>${tr('المتاح للشركة آخر الفترة','Closing company funds')} <b class="${available<0n?'pc-debit':''}">${money(available,code)}</b></div></div>
      ${entries.length?`<div class="pc-client-table"><table><thead><tr>${headings.map(k=>`<th>${k}</th>`).join('')}</tr></thead>
        <tbody>${entries.map(a=>`<tr><th>${record(a.name)}</th>${[a.before,a.received,a.added,a.used,a.end].map((n,i)=>`<td data-label="${headings[i+1]}">${money(n,code)}</td>`).join('')}</tr>`).join('')}</tbody>
      </table></div>`:''}</div>`;
    return {list,customers,totals,breakdown,label:''};
  }

  // A separate print document keeps the application shell, navigation and other dialogs out of the statement.
  function print(c,from,to,{list,totals,breakdown,label}) {
    const code=c.currency, now=new Date(), title=tr('تقرير بطاقة الدفع','Payment card statement');
    const date=s=>`<bdi dir="ltr">${E(s)}</bdi>`;
    const dates=from||to?tr('من','From')+' '+(from?date(from):tr('البداية','start'))+' '+tr('إلى','to')+' '+(to?date(to):tr('اليوم','today')):tr('كل الفترات','All dates');
    const frame=document.createElement('iframe');
    frame.title=title;
    frame.className='pc-paper';
    frame.setAttribute('aria-hidden','true');
    frame.style.cssText='position:fixed;inset:0 auto auto -200vw;width:195mm;height:1px;border:0;pointer-events:none';
    document.querySelector('iframe.pc-paper')?.remove();
    document.body.append(frame);
    const doc=frame.contentDocument;
    doc.title=title+' '+c.bank+' '+c.last4;
    doc.documentElement.dir=tr('rtl','ltr');
    doc.documentElement.lang=tr('ar','en');
    const price=e=>!label&&e.feeCents?`<small>${tr('قبل العمولة','Before fee')} ${money(e.amountCents,code)}</small>`:'';
    const style=doc.createElement('style');
    style.textContent=`@page{size:A4 portrait;margin:13mm 11mm 16mm;@bottom-center{direction:ltr;content:counter(page) " / " counter(pages);font:9pt Arial;color:#605849}}
      body{font:10pt/1.5 Arial,sans-serif;color:#181b20;margin:0;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
      header,.pc-split{display:flex;justify-content:space-between;gap:12px}header{border-bottom:2px solid #856322;padding-bottom:10px}
      h1{font-size:17pt;margin:0 0 4px}h2{font-size:12pt;break-after:avoid;margin:14px 0 6px}
      .brand{text-align:end}.brand b{color:#795c24;letter-spacing:2px}small,.pc-affected span{display:block;color:#494f56}
      .totals{display:grid;grid-template-columns:repeat(3,1fr);gap:8px 12px;margin:14px 0;break-inside:avoid}
      .totals strong{font-size:11pt}.pc-equiv{display:block;font-size:8pt}
      .pc-split{border-block:1px solid #aaa;padding:7px 0;break-inside:avoid}
      table{border-collapse:collapse;width:100%;table-layout:fixed;margin-top:6px;font-size:9pt}th,td{box-sizing:border-box;padding:5px 3px;text-align:start;vertical-align:top;border-bottom:1px solid #ccc}
      thead{display:table-header-group}thead th{border-block:1px solid #8a8f95}tr{break-inside:avoid}td bdi[dir=ltr]{direction:ltr;unicode-bidi:isolate}
      .ledger th:first-child{width:16%}.ledger th:nth-child(2){width:27%}.ledger th:nth-child(3){width:12%}
      .ledger th:nth-child(4){width:16%}.ledger th:nth-child(5){width:16%}
      .policy{margin:0 0 6px;color:#52565a;font-size:9pt;break-after:avoid}`;
    doc.head.append(style);
    const headings=label?[tr('قبل العمولة','Before fee'),tr('العمولة','Fee'),tr('صافي الحركة','Net change')]:
      [tr('العمولة','Fee'),tr('صافي الحركة','Net change'),tr('الرصيد','Balance')];
    const headers=[tr('التاريخ','Date'),tr('الحركة والبيان','Transaction'),...headings,tr('سجّلها','Posted by')];
    doc.body.innerHTML=`<header><div><h1>${title}</h1>${record(c.bank)} · <bdi dir="ltr">•••• ${E(c.last4)} · ${E(code)}</bdi><div>${dates}</div>${label?`<strong>${label}</strong>`:''}</div>
        <div class="brand"><b>MOSH GROUP</b><div>${tr('تاريخ الإصدار','Issued on')} ${date(dayFormat.format(now))}</div>
          ${tr('بتوقيت دمشق','Damascus time')}</div></header>
      ${c.openingPending?`<p>${tr('بانتظار الرصيد الافتتاحي','Opening balance pending')}</p>`:''}
      <div class="totals">${totals}</div>${breakdown}
      <h2>${tr('سجل الحركات','Transactions')} (${list.length})</h2>
      <div class="policy">${tr('تُحتسب التصحيحات والاستردادات بتاريخ تسجيلها. عمولات الدفع على الشركة.','Corrections and refunds use their posting dates. Fees are charged to the company.')}</div>
      <table class="ledger"><thead><tr>${headers.map(k=>`<th>${k}</th>`).join('')}</tr></thead><tbody>
      ${[...list].reverse().map(e=>`<tr><td>${stamp(e)}</td>
        <td><b>#${e.seq} · ${e.label}</b><div>${info(e,code,!!label)}</div>${price(e)}</td>
        ${label?`<td>${money(net(e)*BigInt(e.amountCents),code)}</td>`:''}
        <td>${money(net(e)*BigInt(e.feeCents),code)}</td><td>${movement(e,code)}</td>
        ${label?'':`<td>${money(e.balanceCents,code)}</td>`}<td>${record(e.by)}</td></tr>`).join('')}</tbody></table>
      ${list.length?'':`<p>${tr('لا توجد حركات مطابقة.','No matching transactions.')}</p>`}`;
    const win=frame.contentWindow;
    win.addEventListener('afterprint',()=>setTimeout(()=>frame.remove(),0),{once:true});
    win.focus();
    win.print();
  }
  window.MoshCardStatement={rowsOf,stamp,info,report,print,movement};
})();
