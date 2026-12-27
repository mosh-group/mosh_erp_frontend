/* Both publishing forms send the net ad spend. The ledger calculates and applies its own fee. */
(() => {
  'use strict';
  const ui = () => window.Mosh34;
  const allowed = () => window.MoshApi?.user?.canUsePublishingCards === true;
  const text = (ar,en) => document.documentElement.lang === 'en' ? en : ar;
  const label = (ar,en) => window.MoshLanguage?.markup(ar,en) ?? text(ar,en);
  const units = new Intl.NumberFormat('en-US');
  const money = (n,code) => {
    const scale = code === 'JOD' ? 1000n : 100n;
    return units.format(n/scale) + '.' + String(n%scale).padStart(code === 'JOD' ? 3 : 2,'0') + ' ' + code;
  };
  const hasUsdRate = c => c.currency === 'JOD' && Number.isSafeInteger(c.usdRateMicros) && c.usdRateMicros > 0;
  const supports = (c,code) => c.currency === code || (code === 'USD' && hasUsdRate(c));
  const value = raw => {
    const amount = String(raw ?? '').trim().replace(/[٠-٩۰-۹]/g,d => String(d.charCodeAt(0) & 15)).replace(/٫/g,'.');
    if (!/^\d{1,12}(?:\.\d{1,2})?$/.test(amount)) return null;
    const [whole,part=''] = amount.split('.');
    return BigInt(whole + part.padEnd(2,'0'));
  };
  const valid = c => typeof c?.id === 'string' && c.id && typeof c.bank === 'string' &&
    /^\d{4}$/.test(c.last4) && /^[A-Z]{3}$/.test(c.currency) &&
    Number.isInteger(c.feeBps) && c.feeBps >= 0 && c.feeBps <= 10000 &&
    (c.balanceCents == null || Number.isSafeInteger(c.balanceCents));

  function attach(form,session,fixedCurrency) {
    if (!allowed()) return null;
    const root = form.querySelector('[data-funding-picker]');
    const amount = form.elements.spentAmount;
    const submit = form.querySelector('[type=submit]');
    const currency = () => fixedCurrency || form.elements.currency.value;
    const current = () => {
      try {
        ui().guard(session);
        return allowed() && root.isConnected && root.closest('dialog')?.open;
      } catch { return false; }
    };
    root.innerHTML =
      '<div class="funding-heading"><label>' + label('بطاقة الدفع','Payment card') +
      '<select data-mosh-select-search="off" name="paymentCardId" disabled></select></label>' +
      '<button type="button" data-card-retry class="r34-btn r35-ui-navigation">' + label('تحديث','Refresh') + '</button></div>' +
      '<div data-card-message role="status"></div>' +
      '<div data-card-preview hidden aria-live="polite">' +
      '<span data-card-conversion hidden>' + label('سعر الصرف','Exchange rate') + ' <bdi dir="ltr" data-card-exchange></bdi></span>' +
      '<span>' + label('عمولة الدفع','Payment fee') + ' <bdi dir="ltr" data-card-rate></bdi> <bdi dir="ltr" data-card-fee></bdi></span>' +
      '<strong>' + label('إجمالي الخصم من البطاقة','Total card debit') + ' <bdi dir="ltr" data-card-charge></bdi></strong>' +
      '<div class="funding-balances">' +
      '<span>' + label('رصيد البطاقة الحالي','Current card balance') + '<bdi dir="ltr" data-card-current></bdi><bdi dir="ltr" data-card-usd hidden></bdi></span>' +
      '<span data-card-projection hidden>' + label('المتبقي بعد الخصم','Balance after debit') +
      '<bdi dir="ltr" data-card-remaining></bdi><bdi dir="ltr" data-card-usd hidden></bdi></span></div></div>';
    const select = root.querySelector('select');
    const retry = root.querySelector('[data-card-retry]');
    const message = root.querySelector('[data-card-message]');
    const preview = root.querySelector('[data-card-preview]');
    const projection = preview.querySelector('[data-card-projection]');
    let cards = null, loading = false, renderedCurrency;

    function showBalance(field,amount,card) {
      const line = preview.querySelector(field);
      line.textContent = money(amount,card.currency);
      const approx = line.parentElement.querySelector('[data-card-usd]');
      approx.hidden = !hasUsdRate(card);
      if (!approx.hidden) {
        const rate = BigInt(card.usdRateMicros);
        approx.textContent = '≈ ' + money((amount * 100000n + rate/2n)/rate,'USD');
      }
    }

    function update() {
      const cents = value(amount.value);
      root.hidden = !cents || cards?.length === 0;
      preview.hidden = true;
      if (root.hidden) {
        select.required = false;
        select.disabled = true;
        submit.disabled = false;
        return;
      }
      retry.disabled = loading;
      const code = currency();
      if (code !== renderedCurrency) {
        const matches = cards?.filter(c => supports(c,code)) || [];
        select.replaceChildren(new Option(text('اختر البطاقة','Select a card'),''));
        for (const c of matches) {
          const option = new Option(c.bank+' · \u2066•••• '+c.last4+' · '+c.currency+'\u2069',c.id);
          if (c.openingPending) option.text += text(' · بانتظار الرصيد الافتتاحي',' · Opening balance pending');
          option.dataset.moshRecord = '';
          select.add(option);
        }
        if (matches.length === 1 && cards.length === 1) select.value = matches[0].id;
        renderedCurrency = code;
      }
      select.disabled = select.options.length < 2;
      select.required = !select.disabled;
      message.hidden = !select.disabled;
      submit.disabled = select.disabled;
      if (select.disabled) {
        message.textContent = loading ? text('جارٍ تحميل البطاقات…','Loading cards…')
          : !cards ? text('تعذّر تحميل البطاقات. اضغط تحديث للمحاولة مجدداً.','Could not load cards. Refresh to try again.')
          : text('لا توجد بطاقة بعملة '+code+'. راجع مدير النشر.','No card is available in '+code+'. Contact the Publishing manager.');
        return;
      }
      const card = cards.find(c => supports(c,code) && c.id === select.value);
      if (!card) return;
      if (card.openingPending || card.balanceCents == null) {
        message.textContent = text('أدخل الرصيد الافتتاحي من «بطاقات الدفع» ثم حدّث القائمة، أو اختر بطاقة أخرى.',
          'Set the opening balance in Payment cards and refresh, or choose a different card.');
        message.hidden = false;
        submit.disabled = true;
        return;
      }
      // Publish forms use hundredths. JOD cards record fils and their fees round after conversion.
      const convert = card.currency !== code;
      const base = convert ? (cents * BigInt(card.usdRateMicros) + 50000n) / 100000n
        : card.currency === 'JOD' ? cents * 10n : cents;
      if (!base) {
        message.textContent = text('مبلغ التمويل بعد التحويل أقل من فلس.','Converted spend is less than one fils.');
        message.hidden = false;
        submit.disabled = true;
        return;
      }
      const fee = (base * BigInt(card.feeBps) + 5000n) / 10000n;
      const balance = BigInt(card.balanceCents);
      const remaining = balance - base - fee;
      preview.querySelector('[data-card-conversion]').hidden = !convert;
      if (convert) preview.querySelector('[data-card-exchange]').textContent = '1 USD = ' + card.usdRateMicros/1e6 + ' JOD';
      preview.querySelector('[data-card-rate]').textContent = card.feeBps/100+'%';
      preview.querySelector('[data-card-fee]').textContent = money(fee,card.currency);
      preview.querySelector('[data-card-charge]').textContent = money(base+fee,card.currency);
      showBalance('[data-card-current]',balance,card);
      preview.hidden = false;
      projection.hidden = remaining < 0n;
      if (remaining < 0n) {
        message.textContent = text('الرصيد لا يكفي مع العمولة. اختر بطاقة أخرى أو أودع المبلغ الناقص ثم حدّث القائمة.',
          'Insufficient balance including fees. Choose another card or deposit funds and refresh.');
        message.hidden = false;
        submit.disabled = true;
        return;
      }
      showBalance('[data-card-remaining]',remaining,card);
      return card;
    }

    async function load() {
      if (loading || !current()) return;
      loading = true;
      cards = null;
      renderedCurrency = null;
      update();
      try {
        const data = await ui().request('/publishing-payment-cards/options',{cache:'no-store'},session);
        if (current() && Array.isArray(data?.cards) && data.cards.every(valid)) cards = data.cards;
      } catch {
        // A failed lookup cannot be treated as an empty card list.
      } finally {
        loading = false;
        renderedCurrency = null;
        if (current()) update();
      }
    }

    amount.addEventListener('input',update);
    form.elements.currency?.addEventListener('change',update);
    select.onchange = update;
    retry.onclick = load;
    void load();
    return {
      apply(input) {
        if (!current()) return false;
        const card = update();
        if (value(input.spentAmount) === 0n || cards?.length === 0) return true;
        if (!card || input.currency !== currency()) {
          if (select.disabled) retry.focus();
          else select.reportValidity();
          return false;
        }
        input.paymentCardId = card.id;
        input.paymentFeeBps = card.feeBps;
        if (card.currency !== input.currency) input.paymentUsdRateMicros = card.usdRateMicros;
        return true;
      }
    };
  }
  window.MoshPublishingCardPicker = {attach};
})();
