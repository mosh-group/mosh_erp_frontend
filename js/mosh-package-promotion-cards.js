(function () {
  'use strict';

  const endpoint = '/publishing-calendar/promotion-cards';
  const dialogId = 'moshPromotionCardDialog';
  const amountLimit = 99_999_999_999;
  const formats = new Intl.NumberFormat('en', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const dates = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Damascus', year: 'numeric', month: '2-digit', day: '2-digit',
  });
  const operations = {
    topup: ['تعبئة الباقة', 'Top Up Package'],
    promotion: ['ترويج لعميل', 'Promotion for a Client'],
    withdrawal: ['سحب مستقل', 'Separate Withdrawal'],
  };
  const text = (ar, en) => window.MoshLanguage?.locale('ar-SY')?.startsWith('en') ? en : ar;
  const caption = (ar, en) => window.MoshLanguage?.uiCaption(ar, en) ?? ar;
  const money = cents => Number.isSafeInteger(cents) ? formats.format(cents / 100) : '—';
  const today = () => dates.format(new Date(window.MoshApi?.serverNow?.() ?? Date.now()));
  const readField = (fields, field) => String(fields.get(field) ?? '').trim();
  const cardPath = id => endpoint + '/' + encodeURIComponent(id) + '/entries';

  function element(tag, className = '') {
    const node = document.createElement(tag);
    if (className) node.className = className;
    return node;
  }

  function label(node, ar, en) {
    if (window.MoshLanguage) window.MoshLanguage.setText(node, ar, en);
    else node.textContent = ar;
    return node;
  }

  function button(ar, en, action, style = '') {
    const node = label(element('button', 'btn r35-ui-navigation ' + style), ar, en);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
  }

  function option(value, name) {
    const node = element('option');
    node.value = value;
    node.textContent = name;
    return node;
  }

  function amountCents(value, allowZero = false) {
    const normalized = value.replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15))
      .replace(/٫/g, '.').replace(/٬/g, ',');
    const match = /^(?:(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?|\.(\d{1,2}))$/.exec(normalized);
    const units = match?.[1]?.replaceAll(',', '').replace(/^0+(?=\d)/, '') ?? '0';
    const cents = match && units.length <= 9
      ? Number(units) * 100 + Number((match[2] ?? match[3] ?? '').padEnd(2, '0')) : -1;
    if (cents < (allowZero ? 0 : 1) || cents > amountLimit) {
      throw new Error(text('أدخل مبلغاً صالحاً بمنزلتين عشريتين كحدّ أقصى.', 'Enter a valid amount with at most two decimal places.'));
    }
    return cents;
  }

  function create({getClients, isCurrent}) {
    const panel = element('section', 'mosh-package-cards');
    panel.id = 'moshPackagePromotionCards';
    panel.setAttribute('aria-label', text('الباقات', 'Packages'));
    const header = element('header', 'mosh-package-cards-header');
    const add = button('إضافة باقة', 'Add Package', openCreate, 'primary');
    const retry = button('إعادة التحميل', 'Reload', () => void load());
    const status = element('p', 'mosh-package-cards-status');
    status.setAttribute('role', 'status');
    const content = element('div', 'mosh-package-cards-content');
    header.append(add, retry);
    panel.append(header, status, content);

    let cards = [];
    let selectedId = '';
    let request = null;
    let listLoaded = false;
    let destroyed = false;
    let dialog = null;
    let historyOpen = false;
    const active = () => !destroyed && isCurrent();

    async function load() {
      if (!active()) return;
      request?.abort();
      const read = new AbortController();
      request = read;
      panel.setAttribute('aria-busy', 'true');
      retry.hidden = true;
      label(status, 'جارٍ تحميل الباقات…', 'Loading packages…');
      try {
        const data = await window.MoshApi.request(endpoint, {cache: 'no-store', signal: read.signal});
        if (!active() || request !== read) return;
        if (!Array.isArray(data?.cards)) throw new Error('Invalid card list');
        cards = data.cards;
        listLoaded = true;
        if (!cards.some(card => card.id === selectedId)) selectedId = cards[0]?.id ?? '';
        status.replaceChildren();
        render();
      } catch (error) {
        if (!active() || request !== read) return;
        if (error?.status === 403) {
          add.disabled = true;
          label(status, 'حسابك لا يملك صلاحية الباقات.', 'Your account does not have access to packages.');
          return;
        }
        label(status, 'تعذّر تحميل الباقات.', 'Could not load the packages.');
        retry.hidden = false;
      } finally {
        if (active() && request === read) {
          request = null;
          panel.setAttribute('aria-busy', 'false');
        }
      }
    }

    function accept(card) {
      if (!active()) return;
      const needsRefresh = !listLoaded || request !== null;
      if (request) {
        const previous = request;
        request = null;
        previous.abort();
      }
      panel.setAttribute('aria-busy', 'false');
      const index = cards.findIndex(item => item.id === card.id);
      if (index >= 0) cards[index] = card;
      else cards.push(card);
      selectedId = card.id;
      if (card.entries.length) historyOpen = true;
      status.replaceChildren();
      retry.hidden = true;
      render();
      if (needsRefresh) void load();
    }

    function showForm(title, fields, path, getBody) {
      if (!active() || dialog?.open) return;
      const ui = window.Mosh34;
      dialog = ui.form(dialogId, caption(...title), `<div class="r34-grid">${fields}</div>`,
        async (form, _element, pending, session) => {
          if (!active()) throw new Error(text('أعد فتح الباقة.', 'Open the package again.'));
          const body = getBody(form);
          try {
            const write = ui.commit(pending, path, body, 'POST', session);
            const attempt = pending.pending;
            const result = await write;
            if (!result?.id || !Array.isArray(result.entries)) {
              pending.pending = attempt;
              throw new Error(text('تعذّر تأكيد حالة الباقة. أعد تحميلها أولاً.', 'Could not confirm the package status. Reload it first.'));
            }
            return result;
          } catch (error) {
            if (error?.status === 409) {
              void load();
              throw new Error(text('تغيّر سجل الباقة. أغلق النموذج وافتح العملية من جديد بعد تحديث القائمة.',
                'The package changed. Close this form and reopen the operation after the list refreshes.'));
            }
            throw error;
          }
        }, accept, caption('حفظ', 'Save'));
      // The private cards endpoint authorizes this form independently of department editing.
      dialog.querySelector('button[type="submit"]')?.classList.add('r35-ui-navigation');
    }

    function moneyField(ui, translation, name, value = '', required = true) {
      return ui.field(caption(...translation), name, value, 'text', 'inputmode="decimal" maxlength="20"' + (required ? ' required' : ''));
    }

    function dateField(ui, translation, name, value = today(), required = true) {
      return ui.field(caption(...translation), name, value, 'date', 'min="0001-01-01" max="9999-12-31"' + (required ? ' required' : ''));
    }

    function openCreate() {
      if (!active() || add.disabled) return;
      const ui = window.Mosh34;
      if (!ui?.form) {
        label(status, 'تعذّر فتح نموذج الباقة. حدّث الصفحة ثم جرّب مجدداً.', 'Could not open the package form. Refresh the page and retry.');
        return;
      }
      const fields = ui.field(caption('اسم الباقة', 'Package Name'), 'name', '', 'text', 'required maxlength="120"')
        + moneyField(ui, ['مبلغ التعبئة الأولى (اختياري)', 'First Top-up Amount (Optional)'], 'initialAmount', '', false)
        + dateField(ui, ['تاريخ التعبئة', 'Top-up Date'], 'initialDate', today(), false);
      showForm(['إضافة باقة', 'Add Package'], fields, endpoint, data => {
        const name = readField(data, 'name');
        const amount = readField(data, 'initialAmount');
        const date = readField(data, 'initialDate');
        if (!name) throw new Error(text('أدخل اسم الباقة.', 'Enter the package name.'));
        if (!amount) return {name};
        if (!date) throw new Error(text('اختر تاريخ التعبئة.', 'Select the top-up date.'));
        return {name, initialAmountCents: amountCents(amount), initialDate: date};
      });
    }

    function openEntry(card, kind) {
      const ui = window.Mosh34;
      const promotion = kind === 'promotion';
      const clients = promotion ? getClients?.() ?? [] : [];
      if (promotion && !clients.length) {
        label(status, 'أضف عميلاً من «باقات زباين» لتسجيل الترويج.', 'Add a client in Customer Packages to record a promotion.');
        return;
      }

      let fields = dateField(ui, ['التاريخ', 'Date'], 'date')
        + moneyField(ui, promotion ? ['سعر الترويج', 'Promotion Price'] : ['المبلغ', 'Amount'], 'amount');
      if (promotion) {
        fields = ui.select(caption('العميل', 'Client'), 'clientId', [
          ['', caption('اختر العميل', 'Select a Client')], ...clients.map(client => [client.id, client.name]),
        ], '', 'required') + fields;
      }
      showForm(operations[kind], fields, cardPath(card.id), data => ({
        version: card.version,
        kind,
        date: readField(data, 'date'),
        amountCents: amountCents(readField(data, 'amount')),
        ...(promotion ? {clientId: readField(data, 'clientId')} : {}),
      }));
    }

    function openSettlement(card, entry) {
      const ui = window.Mosh34;
      const value = Number.isSafeInteger(entry.actualAmountCents) ? (entry.actualAmountCents / 100).toFixed(2) : '';
      const fields = moneyField(ui, ['المبلغ المسحوب فعلياً', 'Actual Withdrawal Amount'], 'actualAmount', value)
        + dateField(ui, ['تاريخ السحب', 'Withdrawal Date'], 'actualDate', entry.actualDate || today());
      showForm(['تسجيل السحب الفعلي', 'Record Actual Withdrawal'], fields,
        cardPath(card.id) + '/' + encodeURIComponent(entry.id) + '/settlement', data => ({
          version: card.version,
          actualAmountCents: amountCents(readField(data, 'actualAmount'), true),
          actualDate: readField(data, 'actualDate'),
        }));
      if (dialog?.open) {
        const note = label(element('p', 'r34-muted mosh-card-settlement-note'),
          'الرصيد يعتمد المبلغ الفعلي بعد تسجيله.', 'The balance uses the actual amount once recorded.');
        dialog.querySelector('[data-r34-form] > .r34-grid')?.before(note);
      }
    }

    function stat(values, cents, main = false) {
      const item = element('div', main ? 'mosh-package-card-balance' : '');
      const heading = label(element('dt'), ...values);
      const value = element('dd');
      value.dir = 'ltr';
      value.textContent = money(cents);
      item.append(heading, value);
      return item;
    }

    function history(card) {
      const details = element('details', 'mosh-package-card-history');
      details.open = historyOpen;
      details.addEventListener('toggle', () => { historyOpen = details.open; });
      details.append(label(element('summary'), 'حركات الباقة', 'Package Activity'));
      if (!card.entries.length) {
        details.append(label(element('p'), 'ما في حركات مسجّلة.', 'No recorded activity.'));
        return details;
      }
      const scroll = element('div', 'mosh-package-card-history-scroll');
      const table = element('table');
      const head = element('thead'), headings = element('tr'), body = element('tbody');
      for (const translation of [['التاريخ', 'Date'], ['الحركة', 'Activity'], ['العميل', 'Client'],
        ['المبلغ المسجّل', 'Recorded Amount'], ['السحب الفعلي', 'Actual Withdrawal']]) {
        const th = label(element('th'), ...translation);
        th.scope = 'col';
        headings.append(th);
      }
      head.append(headings);
      for (const entry of [...card.entries].reverse().sort((a, b) => String(b.date).localeCompare(String(a.date)))) {
        const line = element('tr');
        const date = element('td'), kind = element('td'), client = element('td'), amount = element('td'), actual = element('td');
        date.dir = amount.dir = 'ltr';
        date.textContent = entry.date;
        if (operations[entry.kind]) label(kind, ...operations[entry.kind]);
        client.textContent = entry.clientName ?? '—';
        amount.textContent = money(entry.amountCents);
        if (entry.kind === 'promotion') {
          if (Number.isSafeInteger(entry.actualAmountCents)) {
            const figure = element('span', 'mosh-package-card-actual');
            figure.dir = 'ltr';
            figure.textContent = money(entry.actualAmountCents) + ' · ' + entry.actualDate;
            actual.append(figure);
          }
          actual.append(Number.isSafeInteger(entry.actualAmountCents)
            ? button('تعديل السحب', 'Edit Withdrawal', () => openSettlement(card, entry))
            : button('تسجيل السحب الفعلي', 'Record Actual Withdrawal', () => openSettlement(card, entry)));
        } else {
          actual.textContent = entry.kind === 'withdrawal' ? money(entry.amountCents) : '—';
        }
        line.append(date, kind, client, amount, actual);
        body.append(line);
      }
      table.append(head, body);
      scroll.append(table);
      details.append(scroll);
      return details;
    }

    function render() {
      const card = cards.find(item => item.id === selectedId);
      content.replaceChildren();
      if (!card) return;
      const bar = element('div', 'mosh-package-cards-actions');
      const select = element('select');
      for (const item of cards) select.append(option(item.id, item.name));
      select.value = card.id;
      select.addEventListener('change', () => {
        selectedId = select.value;
        render();
        content.querySelector('select')?.focus();
      });
      const selector = element('label');
      selector.append(label(element('span'), 'الباقة', 'Package'), select);
      bar.append(selector);
      for (const [kind, translations] of Object.entries(operations)) {
        bar.append(button(...translations, () => openEntry(card, kind)));
      }
      const stats = element('dl', 'mosh-package-cards-stats');
      stats.append(stat(['الرصيد المتاح', 'Available Balance'], card.balanceCents, true),
        stat(['إجمالي التعبئة', 'Total Top-ups'], card.totalTopupCents),
        stat(['تكلفة الترويج', 'Promotion Cost'], card.totalPromotionCents),
        stat(['المسحوب فعلياً', 'Actually Withdrawn'], card.totalActualWithdrawalCents));
      content.append(bar, stats, history(card));
    }

    retry.hidden = true;
    void Promise.resolve().then(load);
    return {
      element: panel,
      openCreate,
      destroy() {
        destroyed = true;
        request?.abort();
        if (dialog?.open) window.Mosh34?.close(dialogId);
      },
    };
  }

  window.MoshPackagePromotionCards = {create};
})();
