/* Shared preview in card minor units. All limits and allocations are also applied by the ledger. */
(() => {
  'use strict';
  const tr=(ar,en)=>document.documentElement.lang==='en'?en:ar;
  const E=s=>window.Mosh34.E(String(s));
  const units=new Intl.NumberFormat('en-US');
  function money(n,code='') {
    if (n==null) return '—';
    const scale=code==='JOD'?1000n:100n;
    const v=BigInt(n), abs=v<0n?-v:v;
    const formatted=(v<0n?'−':'')+units.format(abs/scale)+'.'+String(abs%scale).padStart(code==='JOD'?3:2,'0');
    return `<bdi dir="ltr" data-mosh-record>${formatted}${code?' '+E(code):''}</bdi>`;
  }

  function project(card,balanceAfterCents,changes=[]) {
    const byId=new Map((card.allocations||[]).map(a=>[a.customerId,{...a}]));
    const oldReserved=[...byId.values()].reduce((sum,a)=>sum+a.amountCents,0);
    for (const {customerId,customer,deltaCents} of changes) {
      if (!customerId||!deltaCents) continue;
      const a=byId.get(customerId)||{customerId,customer,amountCents:0};
      a.amountCents+=deltaCents;
      byId.set(customerId,a);
    }
    const allocations=[...byId.values()].filter(a=>a.amountCents!==0);
    const reservedCents=allocations.reduce((sum,a)=>sum+a.amountCents,0);
    const availableCents=balanceAfterCents-reservedCents;
    // Existing uncovered funds are already acknowledged. Warn only about the new gap.
    let skip=Math.max(0,oldReserved-card.balanceCents);
    const shortfallCents=Math.max(0,-availableCents-skip);
    let remaining=shortfallCents;
    const affectedCustomers=[];
    for (let i=allocations.length-1;i>=0&&remaining>0;i--) {
      const row=allocations[i];
      const covered=Math.min(skip,row.amountCents);
      skip-=covered;
      const amountCents=Math.min(row.amountCents-covered,remaining);
      if (amountCents>0) affectedCustomers.push({...row,amountCents});
      remaining-=amountCents;
    }
    return {allocations,reservedCents,availableCents,shortfallCents,affectedCustomers};
  }

  function affected(rows,code) {
    return rows.map(a=>`<span><bdi dir="auto" data-mosh-record>${E(a.customer)}</bdi> · ${money(a.amountCents,code)}</span>`).join('');
  }
  function warning(p,code) {
    if (!p.shortfallCents) return '';
    return `<div class="pc-reserve-warning">
      <div role="alert">${tr('رصيد البطاقة يكفي، لكن الحركة ستستخدم من مخصّصات العملاء','The card has enough funds, but this uses customer reserves')}
        <b>${money(p.shortfallCents,code)}</b></div>
      <div class="pc-affected">${affected(p.affectedCustomers,code)}</div>
      <label><input type="checkbox" required data-confirm-reserved>
      ${tr('أؤكّد المتابعة مع إبقاء حقّ العميل مسجّلاً','I confirm. The amount owed to the customer will remain on record.')}</label>
    </div>`;
  }
  window.MoshCardReserves={project,warning,money,affected};
})();
