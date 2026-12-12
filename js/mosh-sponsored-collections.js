(function () {
  'use strict';

  const views = new WeakMap();
  const pageSize = 32;
  const maxLedgerRows = 10_000;
  const maxFundingRows = 30;
  const maxCellCents = 99_999_999_999;
  const maxTotalCents = BigInt(Number.MAX_SAFE_INTEGER);
  const rowTextLimits = {platform: 500, nature: 150, client: 500, instagram: 2048, facebook: 2048};
  const fundingTextLimits = {label: 200, note: 1000};
  const payments = ['', 'Unpaid', 'Paid'];
  const adNatures = ['', 'Post', 'Reel'];
  const monthNumbers = Array.from({length: 12}, (_, index) => index + 1);
  const columns = [
    ['sequence', '#', '#'],
    ['date', 'Date', 'Date'],
    ['month', 'Month', 'Month'],
    ['platform', 'Platform / website', 'Platform / website'],
    ['nature', 'Nature of ad', 'Nature of ad'],
    ['client', 'Client Name', 'Client Name'],
    ['instagram', 'رابط انستا', 'Instagram Link'],
    ['facebook', 'رابط فيس', 'Facebook Link'],
    ['payment', 'Payment condition', 'Payment condition'],
    ['amountCents', 'Amount', 'Amount'],
    ['usdCents', 'USD', 'USD'],
  ];
  const fundingLabels = [
    ['متبقي سابقاً', 'Carryover'], ['تعبئة ١', 'Top-up 1'], ['تعبئة ٢', 'Top-up 2'],
    ['تعبئة ٣', 'Top-up 3'], ['تعبئة ٤', 'Top-up 4'], ['تعبئة خاص', 'Special Top-up'],
  ];
  const fundingFields = [
    ['date', 'Date', 'Date'], ['amountCents', 'Amount', 'Amount'],
    ['note', 'ملاحظات', 'Notes'], ['label', 'التعبئة', 'Funding'],
  ];
  const tr = (ar, en) => window.MoshLanguage?.locale('ar')?.startsWith('en') ? en : ar;
  const numberFormat = new Intl.NumberFormat('en', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const monthNames = {
    ar: new Intl.DateTimeFormat('ar', {month: 'long', timeZone: 'UTC'}),
    en: new Intl.DateTimeFormat('en', {month: 'long', timeZone: 'UTC'}),
  };
  const monthLabel = month => monthNames[tr('ar', 'en')].format(new Date(Date.UTC(2020, month - 1, 15)));
  const monthOf = date => Number(String(date ?? '').slice(5, 7));
  const text = value => String(value ?? '');
  const money = cents => Number.isSafeInteger(cents) ? numberFormat.format(cents / 100) : '—';
  const emptyFunding = label => ({label, date: '', amountCents: null, note: ''});
  const workbookCalculations = view => view.report?.workbookCalculations === true;
  const collectedUsd = row => row.payment === 'Paid' && Number.isSafeInteger(row.amountCents) ? row.amountCents : 0;

  function node(tag, className = '') {
    const element = document.createElement(tag);
    if (className) element.className = className;
    return element;
  }

  function label(element, ar, en) {
    if (window.MoshLanguage) window.MoshLanguage.setText(element, ar, en);
    else element.textContent = ar;
    return element;
  }

  function accessible(element, ar, en) {
    if (window.MoshLanguage) window.MoshLanguage.setAttribute(element, 'aria-label', ar, en);
    else element.setAttribute('aria-label', ar);
    return element;
  }

  function button(ar, en, handler, className = '') {
    const control = node('button', 'r35-ui-navigation ' + className);
    control.type = 'button';
    accessible(label(control, ar, en), ar, en);
    control.addEventListener('click', handler);
    return control;
  }

  function option(value, caption = value) {
    const element = node('option');
    element.value = value;
    element.textContent = caption;
    return element;
  }

  function stateFor(view) {
    const year = Number(view.selection.year);
    let state = views.get(view);
    if (!state || state.year !== year || state.ledgerPeriod !== view.ledgerPeriod) {
      const month = Number(view.selection.month);
      const creditMonth = monthNumbers.includes(month) ? month : 1;
      state = {
        year, ledgerPeriod: view.ledgerPeriod,
        months: new Set(view.ledgerPeriod?.months ?? (workbookCalculations(view) ? [creditMonth] : [])),
        clients: new Set(), columnFilters: new Map(), activeColumn: '', creditMonth,
        page: 1, clientQuery: '', clientLimit: 80,
        newRows: new Set(), removedPresets: new Map(), draft: view.draft,
      };
      views.set(view, state);
    } else if (state.draft !== view.draft) {
      state.draft = view.draft;
      state.newRows.clear();
    }
    return state;
  }

  function normalizedMoney(value) {
    const digits = text(value).trim().replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15))
      .replace(/٫/g, '.').replace(/٬/g, ',').replace(/−/g, '-');
    if (!digits) return null;
    const match = digits.match(/^([+-]?)(?:(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{0,2}))?|\.(\d{1,2}))$/);
    if (!match) return value;
    const [, sign, whole, cents, fraction] = match;
    const units = (whole ?? '0').replaceAll(',', '').replace(/^0+(?=\d)/, '');
    if (units.length > 9) return value;
    const amount = Number(units) * 100 + Number((cents ?? fraction ?? '').padEnd(2, '0'));
    if (amount > maxCellCents) return value;
    return sign === '-' ? -amount : amount;
  }

  function dateValid(date, year) {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date.startsWith('0000')
      || (year && Number(date.slice(0, 4)) !== year)) return false;
    const candidate = new Date(date + 'T00:00:00Z');
    return Number.isFinite(candidate.getTime()) && candidate.toISOString().slice(0, 10) === date;
  }

  function rowDate(year, month) {
    const value = new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Asia/Damascus', year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(new Date(window.MoshApi?.serverNow?.() ?? Date.now()));
    const prefix = String(year).padStart(4, '0') + '-' + String(month).padStart(2, '0');
    return value.startsWith(prefix) ? value : prefix + '-01';
  }

  function rowsOf(view) {
    return Array.isArray(view.draft?.rows) ? view.draft.rows : [];
  }

  function cardOf(view, month) {
    return view.draft?.cards?.find(card => card.month === month);
  }

  function ensureCard(view, month) {
    let card = cardOf(view, month);
    if (card) return card;
    card = {month, creditDate: '', balanceCents: null, funding: []};
    if (workbookCalculations(view)) card.creditCents = null;
    view.draft.cards.push(card);
    return card;
  }

  function purse(values) {
    return values.reduce((sum, value) => sum + (Number.isSafeInteger(value) ? BigInt(value) : 0n), 0n);
  }

  function asCents(amount) {
    return amount >= -maxTotalCents && amount <= maxTotalCents ? Number(amount) : null;
  }

  function creditSummary(view, month, filteredAmount) {
    const card = cardOf(view, month);
    const funding = card?.funding ?? [];
    const balanceCents = card?.balanceCents ?? null;
    const formula = workbookCalculations(view);
    const funded = formula ? purse([card?.creditCents, balanceCents]) : purse(funding.map(row => row.amountCents));
    const spent = formula ? BigInt(filteredAmount ?? 0)
      : purse(rowsOf(view).filter(row => monthOf(row.date) === month).map(row => row.amountCents));
    return {
      creditDate: card?.creditDate ?? '',
      balanceCents,
      creditCents: formula ? (card?.creditCents ?? null) : asCents(funded),
      remainCents: asCents(funded - spent),
      funding,
    };
  }

  function filterText(value) {
    return text(value).trim().toLocaleLowerCase();
  }

  function filteredRows(view, state) {
    const formula = workbookCalculations(view);
    return rowsOf(view).filter(row => {
      if (state.months.size && !state.months.has(monthOf(row.date))) return false;
      if (state.clients.size && !state.clients.has(text(row.client).trim())) return false;
      for (const [field, query] of state.columnFilters) {
        if (field === 'payment') {
          if (row.payment !== query) return false;
        } else if (field === 'amountCents' || field === 'usdCents') {
          const amount = normalizedMoney(query);
          const value = formula && field === 'usdCents' ? collectedUsd(row) : row[field];
          if (!Number.isSafeInteger(amount) || value !== amount) return false;
        } else if (!filterText(row[field]).includes(filterText(query))) {
          return false;
        }
      }
      return true;
    });
  }

  function totalsFor(view, rows) {
    return {
      amountCents: asCents(purse(rows.map(row => row.amountCents))),
      usdCents: asCents(purse(rows.map(workbookCalculations(view) ? collectedUsd : row => row.usdCents))),
    };
  }

  function rowSequences(rows) {
    const monthCounts = new Map();
    return new Map(rows.map(row => {
      const month = monthOf(row.date);
      const sequence = (monthCounts.get(month) ?? 0) + 1;
      monthCounts.set(month, sequence);
      return [row, sequence];
    }));
  }

  function exportData(view) {
    const state = stateFor(view);
    const rows = filteredRows(view, state);
    const sequences = rowSequences(rowsOf(view));
    const totals = totalsFor(view, rows);
    const formula = workbookCalculations(view);
    const summary = creditSummary(view, state.creditMonth, totals.amountCents);
    if (!summary.funding.length) {
      const hidden = state.removedPresets.get(state.creditMonth);
      summary.funding = fundingLabels.filter(([ar]) => !hidden?.has(ar)).map(([ar]) => emptyFunding(ar));
    }
    return {
      rows: rows.map(row => ({row: formula ? {...row, usdCents: collectedUsd(row)} : row, sequence: sequences.get(row)})),
      totals,
      months: [...state.months].sort((a, b) => a - b),
      clients: [...state.clients],
      creditMonth: state.creditMonth,
      summary,
    };
  }

  function validate(view) {
    const state = stateFor(view);
    const formula = workbookCalculations(view);
    const validMoney = value => value === null || (Number.isSafeInteger(value) && Math.abs(value) <= maxCellCents);
    const validOptionalDate = value => !value || dateValid(value);
    const validText = (row, fields) => Object.entries(fields).every(([key, limit]) =>
      typeof row[key] === 'string' && [...row[key]].length <= limit);
    const rows = rowsOf(view);
    const validRows = rows.length <= maxLedgerRows && rows.every(row =>
      dateValid(row.date, state.year) && payments.includes(row.payment)
      && validMoney(row.amountCents) && (formula ? adNatures.includes(row.nature) : validMoney(row.usdCents))
      && validText(row, rowTextLimits));
    const cards = view.draft?.cards ?? [];
    const validCards = cards.length === new Set(cards.map(card => card.month)).size
      && cards.every(card => monthNumbers.includes(card.month) && validOptionalDate(card.creditDate)
      && (!formula || validMoney(card.creditCents ?? null))
      && validMoney(card.balanceCents) && Array.isArray(card.funding)
      && card.funding.length <= maxFundingRows && card.funding.every(row =>
        validOptionalDate(row.date) && validMoney(row.amountCents) && validText(row, fundingTextLimits)));
    const totals = totalsFor(view, filteredRows(view, state));
    const validTotals = Object.values(totals).every(Number.isSafeInteger) && (formula
      ? Number.isSafeInteger(creditSummary(view, state.creditMonth, totals.amountCents).remainCents)
      : monthNumbers.every(month => {
        const summary = creditSummary(view, month);
        return Number.isSafeInteger(summary.creditCents) && Number.isSafeInteger(summary.remainCents);
      }));
    const valid = validRows && validCards && validTotals;
    if (state.error) {
      state.error.hidden = valid;
      if (!valid) {
        label(state.error, 'راجع الحقول. اختَر تاريخاً ضمن السنة المحددة واكتب المبالغ ضمن النطاق المسموح بمنزلتين عشريتين كحدّ أقصى.',
          'Review the fields. Use a date within the selected year and enter amounts within range with up to two decimal places.');
        state.host?.querySelector('[aria-invalid="true"], input:invalid')?.focus();
      }
    }
    return valid;
  }

  function fieldControl(value, type, labels, change, options = {}) {
    const choices = options.choices ?? (type === 'payment' ? payments : null);
    const control = choices ? node('select') : node('input');
    if (choices) {
      control.append(option('', '—'), ...choices.slice(1).map(value => option(value)));
    } else {
      control.type = type === 'date' ? 'date' : 'text';
      if (type === 'money') {
        control.inputMode = 'decimal';
        control.placeholder = '0.00';
        control.maxLength = 32;
      }
      if (options.year) {
        const prefix = String(options.year).padStart(4, '0');
        control.min = prefix + '-01-01';
        control.max = prefix + '-12-31';
        control.required = !!options.required;
      }
      if (options.limit) control.maxLength = options.limit;
    }
    control.value = type === 'money' && Number.isSafeInteger(value) ? (value / 100).toFixed(2) : text(value);
    control.dir = type === 'text' ? 'auto' : 'ltr';
    accessible(control, ...labels);
    const updateValidity = value => {
      const valid = type === 'money' ? value === null || (Number.isSafeInteger(value) && Math.abs(value) <= maxCellCents)
        : type === 'date' && (value || options.required) ? dateValid(value, options.year) : true;
      control.setAttribute('aria-invalid', String(!valid));
    };
    updateValidity(value ?? null);
    control.addEventListener(choices ? 'change' : 'input', () => {
      const next = type === 'money' ? normalizedMoney(control.value) : control.value;
      updateValidity(next);
      change(next);
    });
    return control;
  }

  function showCell(cell, key, value) {
    if (key === 'amountCents' || key === 'usdCents') {
      cell.textContent = money(value);
      return;
    }
    if (key === 'instagram' || key === 'facebook') {
      try {
        const url = new URL(value);
        if (url.protocol === 'https:' || url.protocol === 'http:') {
          const link = node('a');
          link.href = url.href;
          link.rel = 'noopener noreferrer';
          link.target = '_blank';
          link.textContent = value;
          cell.append(link);
          return;
        }
      } catch (_) {}
    }
    cell.textContent = text(value);
  }

  function slicer(title, options, selected, clear, toggle) {
    const panel = node('section', 'mosh-scoll-slicer');
    const heading = node('div', 'mosh-scoll-slicer-heading');
    const list = node('div', 'mosh-scoll-slicer-options');
    const clearButton = button('مسح التحديد', 'Clear Selection', clear, 'mosh-scoll-clear');
    const name = label(node('strong'), title, title);
    heading.append(name, clearButton);
    panel.append(heading, list);
    const render = items => {
      list.replaceChildren(...items.map(([value, name]) => {
        const item = button(name, name, () => toggle(value), 'mosh-scoll-choice');
        item.dataset.choice = String(value);
        item.setAttribute('aria-pressed', String(selected.has(value)));
        item.title = name;
        return item;
      }));
      clearButton.setAttribute('aria-disabled', String(!selected.size));
    };
    render(options);
    return {panel, heading, list, render};
  }

  function render(view, onChange, customers) {
    const state = stateFor(view);
    const formula = workbookCalculations(view);
    const host = state.host = node('section', 'mosh-scoll');
    const filters = node('div', 'mosh-scoll-slicers');
    const inline = node('div', 'mosh-scoll-column-controls');
    const status = state.error = node('p', 'mosh-scoll-error');
    status.hidden = true;
    status.setAttribute('role', 'alert');
    const scroll = node('div', 'mosh-scoll-scroll');
    const table = node('table', 'mosh-scoll-table');
    table.dir = scroll.dir = 'ltr';
    accessible(table, 'بيانات اعلانات ممولة', 'Sponsored Collections');
    const thead = node('thead');
    const totals = node('tr', 'mosh-scoll-totals');
    const totalsLabel = label(node('th'), 'مجموع النتائج', 'Filtered Total');
    totalsLabel.colSpan = 9;
    const amountTotal = node('th'), usdTotal = node('th');
    totals.append(totalsLabel, amountTotal, usdTotal);
    if (view.editing) totals.append(node('th'));
    const header = node('tr', 'mosh-scoll-header');
    const tbody = node('tbody');
    const creditBody = node('div', 'mosh-scoll-credit-body');
    const pager = node('div', 'mosh-scoll-pager');
    const countLabel = node('span');
    const previous = button('السابق', 'Previous', () => {
      if (state.page <= 1) return;
      state.page -= 1;
      drawRows();
    });
    const next = button('التالي', 'Next', () => {
      if (next.getAttribute('aria-disabled') === 'true') return;
      state.page += 1;
      drawRows();
    });
    pager.append(previous, countLabel, next);

    function updateSummaries(filtered = filteredRows(view, state)) {
      const ledger = totalsFor(view, filtered);
      amountTotal.textContent = money(ledger.amountCents);
      usdTotal.textContent = money(ledger.usdCents);
      if (creditBody.remaining) {
        const credit = creditSummary(view, state.creditMonth, ledger.amountCents);
        if (creditBody.funded) creditBody.funded.value = money(credit.creditCents);
        creditBody.remaining.value = money(credit.remainCents);
      }
    }

    function changed() {
      status.hidden = true;
      updateSummaries();
      onChange();
    }

    function drawRows() {
      const filtered = filteredRows(view, state);
      const included = new Set(filtered);
      const sequences = rowSequences(rowsOf(view));
      const visible = view.editing ? [...filtered, ...[...state.newRows].filter(row =>
        !included.has(row))] : filtered;
      const pageCount = Math.max(1, Math.ceil(visible.length / pageSize));
      state.page = Math.min(pageCount, state.page);
      tbody.replaceChildren();
      if (!visible.length) {
        const line = node('tr');
        const message = label(node('td', 'mosh-scoll-empty'), 'لا توجد بيانات مطابقة.', 'No matching records.');
        message.colSpan = columns.length + Number(view.editing);
        line.append(message);
        tbody.append(line);
      }
      for (const row of visible.slice((state.page - 1) * pageSize, state.page * pageSize)) {
        const line = node('tr');
        let usdOutput;
        const sequence = sequences.get(row);
        if (!included.has(row)) line.classList.add('mosh-scoll-pending-row');
        for (const [key, ar, en] of columns) {
          const cell = node('td');
          if (key === 'sequence') cell.textContent = String(sequence);
          else if (key === 'month') cell.textContent = monthOf(row.date) ? monthLabel(monthOf(row.date)) : '—';
          else if (formula && key === 'usdCents') {
            usdOutput = accessible(node('output'), ar + ' ' + sequence, en + ' ' + sequence);
            usdOutput.value = money(collectedUsd(row));
            cell.append(usdOutput);
          }
          else if (view.editing) {
            const type = key === 'date' ? 'date' : key === 'payment' ? 'payment' : key.endsWith('Cents') ? 'money' : 'text';
            const field = fieldControl(row[key], type, [ar + ' ' + sequence, en + ' ' + sequence], value => {
              row[key] = value;
              if (key === 'date') line.children[2].textContent = monthOf(value) ? monthLabel(monthOf(value)) : '—';
              if (formula && (key === 'payment' || key === 'amountCents')) {
                row.usdCents = collectedUsd(row);
                usdOutput.value = money(row.usdCents);
              }
              changed();
            }, {
              year: key === 'date' ? state.year : undefined, required: key === 'date', limit: rowTextLimits[key],
              choices: formula && key === 'nature' ? adNatures : undefined,
            });
            if (key === 'client') field.addEventListener('change', drawClients);
            if (formula && (key === 'payment' || key === 'amountCents')) {
              field.addEventListener('change', () => {
                if (state.newRows.has(row)
                  || !['payment', 'amountCents', 'usdCents'].some(name => state.columnFilters.has(name))) return;
                if (included.has(row) !== filteredRows(view, state).includes(row)) drawRows();
              });
            }
            cell.append(field);
          } else showCell(cell, key, row[key]);
          line.append(cell);
        }
        if (view.editing) {
          const cell = node('td');
          cell.append(button('إزالة السطر', 'Remove Row', () => {
            const position = rowsOf(view).indexOf(row);
            if (position < 0) return;
            view.draft.rows.splice(position, 1);
            state.newRows.delete(row);
            drawClients();
            drawRows();
            changed();
          }));
          line.append(cell);
        }
        tbody.append(line);
      }
      label(countLabel, filtered.length + ' سجل · ' + state.page + ' من ' + pageCount,
        filtered.length + ' records · ' + state.page + ' of ' + pageCount);
      previous.setAttribute('aria-disabled', String(state.page === 1));
      next.setAttribute('aria-disabled', String(state.page === pageCount));
      updateSummaries(filtered);
    }

    const monthOptions = () => monthNumbers.map(month => [month, monthLabel(month)]);
    const monthSlicer = slicer('Month', monthOptions(), state.months, () => {
      state.months.clear();
      redrawFiltered();
    }, value => {
      if (state.months.has(value)) state.months.delete(value);
      else state.months.add(value);
      if (state.months.size === 1) {
        state.creditMonth = [...state.months][0];
        creditSelect.value = String(state.creditMonth);
        drawCredit();
      }
      redrawFiltered();
    });
    const clientSlicer = slicer('Client Name', [], state.clients, () => {
      state.clients.clear();
      redrawFiltered();
    }, value => {
      if (state.clients.has(value)) state.clients.delete(value);
      else state.clients.add(value);
      redrawFiltered();
    });
    const clientSearch = node('input', 'mosh-scoll-client-search');
    clientSearch.type = 'search';
    clientSearch.autocomplete = 'off';
    clientSearch.value = state.clientQuery;
    accessible(clientSearch, 'البحث باسم العميل', 'Search clients');
    clientSearch.placeholder = tr('البحث باسم العميل…', 'Search clients…');
    clientSearch.addEventListener('input', () => {
      state.clientQuery = clientSearch.value;
      state.clientLimit = 80;
      drawClients();
    });
    clientSlicer.panel.insertBefore(clientSearch, clientSlicer.list);
    filters.append(monthSlicer.panel, clientSlicer.panel);

    function drawClients() {
      const names = new Set(state.clients);
      const customerNames = window.MoshCustomerNames36;
      const directory = new Map();
      for (const customer of customers()) {
        if (!customer || customer.active === false || customer.archivedAt || customer.deletedAt) continue;
        const aliases = customerNames?.names(customer) ?? [];
        const name = text(customer.name).trim() || aliases[0];
        if (!name) continue;
        names.add(name);
        directory.set(name, {aliases, label: customerNames?.display(customer)?.trim() || name});
      }
      for (const client of view.clients ?? []) {
        const name = text(client?.name).trim();
        if (name) names.add(name);
      }
      for (const row of rowsOf(view)) {
        const name = text(row.client).trim();
        if (name) names.add(name);
      }
      const query = filterText(state.clientQuery);
      const matches = [...names]
        .filter(name => filterText(name).includes(query)
          || directory.get(name)?.aliases.some(alias => filterText(alias).includes(query)))
        .map(name => [name, directory.get(name)?.label ?? name])
        .sort(([, a], [, b]) => a.localeCompare(b));
      clientSlicer.render(matches.slice(0, state.clientLimit));
      if (!matches.length) clientSlicer.list.append(label(node('p'), 'لا توجد أسماء مطابقة.', 'No matching names.'));
      if (matches.length > state.clientLimit) {
        clientSlicer.list.append(button('عرض المزيد', 'Show More', () => {
          state.clientLimit += 80;
          drawClients();
        }, 'mosh-scoll-more'));
      }
    }

    function redrawFiltered() {
      state.page = 1;
      monthSlicer.render(monthOptions());
      drawClients();
      drawRows();
    }

    function drawInlineFilter() {
      inline.replaceChildren();
      inline.hidden = !state.activeColumn;
      if (!state.activeColumn) return;
      const [key, ar, en] = columns.find(column => column[0] === state.activeColumn);
      const choices = key === 'payment' ? payments : formula && key === 'nature' ? adNatures : null;
      const control = node(choices ? 'select' : 'input');
      if (choices) {
        const empty = key === 'payment' ? tr('كل الحالات', 'All statuses') : tr('كل الأنواع', 'All types');
        control.append(option('', empty), ...choices.slice(1).map(value => option(value)));
      } else {
        control.type = 'search';
        control.placeholder = /Cents$/.test(key) ? '0.00' : '';
      }
      control.value = state.columnFilters.get(key) ?? '';
      accessible(control, 'تصفية ' + ar, 'Filter ' + en);
      const title = node('label');
      title.append(label(node('span'), 'تصفية ' + ar, 'Filter ' + en), control);
      control.addEventListener(choices ? 'change' : 'input', () => {
        if (control.value.trim()) state.columnFilters.set(key, control.value.trim());
        else state.columnFilters.delete(key);
        filterMarkers.get(key)?.setAttribute('data-filter-active', String(state.columnFilters.has(key)));
        state.page = 1;
        drawRows();
      });
      inline.append(title, button('مسح الفلتر', 'Clear Filter', () => {
        state.columnFilters.delete(key);
        filterMarkers.get(key)?.setAttribute('data-filter-active', 'false');
        state.page = 1;
        control.value = '';
        drawRows();
      }), button('إغلاق', 'Close', () => {
        state.activeColumn = '';
        drawInlineFilter();
        filterMarkers.get(key)?.focus();
      }));
    }

    const filterMarkers = new Map();
    for (const [key, ar, en] of columns) {
      const cell = node('th');
      cell.scope = 'col';
      cell.append(label(node('span'), ar, en));
      if (key !== 'sequence') {
        const trigger = button('تصفية ' + ar, 'Filter ' + en, () => {
          if (key === 'month' || key === 'client') {
            const target = key === 'client' ? clientSearch : monthSlicer.list.querySelector('button');
            target?.focus({preventScroll: true});
            target?.scrollIntoView?.({block: 'nearest'});
            return;
          }
          state.activeColumn = state.activeColumn === key ? '' : key;
          drawInlineFilter();
          inline.querySelector('input,select')?.focus();
        }, 'mosh-scoll-filter-trigger');
        trigger.textContent = '▾';
        trigger.title = tr('تصفية ' + ar, 'Filter ' + en);
        trigger.dataset.filterActive = String(state.columnFilters.has(key));
        cell.append(trigger);
        filterMarkers.set(key, trigger);
      }
      header.append(cell);
    }
    if (view.editing) header.append(label(node('th'), 'إجراء', 'Action'));
    thead.append(totals, header);
    table.append(thead, tbody);
    scroll.append(table);

    const credit = node('section', 'mosh-scoll-credit');
    const creditSelect = node('select');
    creditSelect.append(...monthOptions().map(([month, name]) => option(month, name)));
    creditSelect.value = String(state.creditMonth);
    accessible(creditSelect, 'شهر البطاقة', 'Card Month');
    creditSelect.addEventListener('change', () => {
      state.creditMonth = Number(creditSelect.value);
      drawCredit();
    });
    const creditHeading = node('header');
    creditHeading.append(label(node('h3'), 'رصيد البطاقة', 'Card Credit'), creditSelect);
    credit.append(creditHeading, creditBody);

    function drawCredit() {
      const month = state.creditMonth;
      const total = formula ? totalsFor(view, filteredRows(view, state)).amountCents : null;
      const summary = creditSummary(view, month, total);
      const values = node('dl', 'mosh-scoll-credit-summary');
      const date = view.editing ? fieldControl(summary.creditDate, 'date', ['Credit Date', 'Credit Date'], value => {
        ensureCard(view, month).creditDate = value;
        changed();
      }) : node('span');
      if (!view.editing) date.textContent = summary.creditDate || '—';
      const balance = view.editing ? fieldControl(summary.balanceCents, 'money', ['Card Balance', 'Card Balance'], value => {
        ensureCard(view, month).balanceCents = value;
        changed();
      }) : node('span');
      if (!view.editing) balance.textContent = money(summary.balanceCents);
      const funded = formula && view.editing
        ? fieldControl(summary.creditCents, 'money', ['Credit amount', 'Credit amount'], value => {
          ensureCard(view, month).creditCents = value;
          changed();
        })
        : node('output');
      creditBody.funded = formula ? null : funded;
      creditBody.remaining = node('output');
      if (!formula || !view.editing) funded.value = money(summary.creditCents);
      creditBody.remaining.value = money(summary.remainCents);
      for (const [name, value] of [['Credit Date', date], ['Credit amount', funded],
        ['Card Balance', balance], ['Remain Amount', creditBody.remaining]]) {
        const entry = node('div');
        const term = label(node('dt'), name, name), description = node('dd');
        description.append(value);
        entry.append(term, description);
        values.append(entry);
      }
      const fundingTable = node('table', 'mosh-scoll-funding');
      fundingTable.dir = 'ltr';
      accessible(fundingTable, 'تعبئة البطاقة', 'Card Funding');
      const header = node('tr'), head = node('thead'), body = node('tbody');
      for (const [, ar, en] of fundingFields) header.append(label(node('th'), ar, en));
      if (view.editing) header.append(label(node('th'), 'إجراء', 'Action'));
      head.append(header);
      fundingTable.append(head, body);
      const hidden = state.removedPresets.get(month) ?? new Set();
      const remaining = new Set(summary.funding);
      const placeholderLimit = maxFundingRows - summary.funding.length;
      let placeholders = 0;
      const displayed = fundingLabels.flatMap(([ar, en]) => {
        const row = [...remaining].find(item => item.label === ar || item.label === en);
        if (row) {
          remaining.delete(row);
          return [{row, preset: ar, persisted: true}];
        }
        if (hidden.has(ar) || placeholders >= placeholderLimit) return [];
        placeholders += 1;
        return [{row: emptyFunding(ar), preset: ar, persisted: false}];
      });
      displayed.push(...[...remaining].map(row => ({row, persisted: true})));
      for (const [index, entry] of displayed.entries()) {
        const line = node('tr');
        for (const [key, ar, en] of fundingFields) {
          const cell = node('td');
          if (view.editing) {
            cell.append(fieldControl(entry.row[key], key === 'date' ? 'date' : key === 'amountCents' ? 'money' : 'text',
              [ar + ' ' + (index + 1), en + ' ' + (index + 1)], value => {
                if (!entry.persisted) {
                  const rows = ensureCard(view, month).funding;
                  if (rows.length >= maxFundingRows) return;
                  rows.push(entry.row);
                  entry.persisted = true;
                }
                entry.row[key] = value;
                changed();
              }, {limit: fundingTextLimits[key]}));
          } else if (key === 'label' && entry.preset && entry.row.label === entry.preset) {
            const translated = fundingLabels.find(([ar]) => ar === entry.preset)[1];
            label(cell, entry.preset, translated);
          } else showCell(cell, key, entry.row[key]);
          line.append(cell);
        }
        if (view.editing) {
          const cell = node('td');
          cell.append(button('إزالة التعبئة', 'Remove Funding', () => {
            if (entry.preset) {
              hidden.add(entry.preset);
              state.removedPresets.set(month, hidden);
            }
            if (entry.persisted) {
              const rows = ensureCard(view, month).funding;
              const position = rows.indexOf(entry.row);
              if (position < 0) return;
              rows.splice(position, 1);
              changed();
            }
            drawCredit();
          }));
          line.append(cell);
        }
        body.append(line);
      }
      const wrapper = node('div', 'mosh-scoll-funding-scroll');
      wrapper.append(fundingTable);
      creditBody.replaceChildren(values, wrapper);
      if (view.editing && summary.funding.length < maxFundingRows) {
        creditBody.append(button('إضافة تعبئة', 'Add Funding', () => {
          if (summary.funding.length >= maxFundingRows) return;
          const row = emptyFunding('');
          ensureCard(view, month).funding.push(row);
          drawCredit();
          changed();
          creditBody.querySelector('tbody tr:last-child input')?.focus();
        }, 'mosh-scoll-add'));
      }
    }

    const actions = node('div', 'mosh-scoll-actions');
    if (view.editing) {
      actions.append(button('إضافة سطر', 'Add Row', () => {
        if (view.draft.rows.length >= maxLedgerRows) return;
        const month = state.months.has(state.creditMonth) || !state.months.size ? state.creditMonth : [...state.months][0];
        const row = {date: rowDate(state.year, month), platform: '', nature: '', client: '', instagram: '',
          facebook: '', payment: '', amountCents: null, usdCents: formula ? 0 : null};
        view.draft.rows.push(row);
        state.newRows.add(row);
        const filtered = new Set(filteredRows(view, state));
        const pending = [...state.newRows].filter(item => !filtered.has(item)).length;
        state.page = Math.ceil((filtered.size + pending) / pageSize);
        drawRows();
        changed();
        tbody.querySelector('tr:last-child input')?.focus();
      }, 'mosh-scoll-add'));
    }
    actions.append(button('مسح الفلاتر', 'Clear Filters', () => {
      state.months.clear();
      state.clients.clear();
      state.columnFilters.clear();
      for (const marker of filterMarkers.values()) marker.dataset.filterActive = 'false';
      state.clientQuery = '';
      clientSearch.value = '';
      drawInlineFilter();
      redrawFiltered();
    }));

    host.append(filters, actions, inline, status, scroll, pager, credit);
    drawInlineFilter();
    redrawFiltered();
    drawCredit();
    return host;
  }

  window.MoshSponsoredCollections = {render, exportData, validate};
})();
