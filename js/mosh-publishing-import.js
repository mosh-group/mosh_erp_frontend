(function () {
  'use strict';

  const dateHeader = ['التاريخ', 'تاريخ', 'Date', 'Day', 'اليوم'];
  const pageHeader = ['الصفحة', 'اسم الصفحة', 'Page', 'Page Name'];
  const postTypes = ['Post', 'Reel', 'Post&Motion', 'Motion'];
  const paymentTypes = ['Paid', 'Unpaid'];
  const yearRowsLimit = 10000;
  const reportRowsLimit = 500;
  const maxCents = 99_999_999_999;
  const monthLabels = ['شهر', 'الشهر', 'Month'];
  const publishDateLabels = ['تاريخ النشر', 'Publish Date'];
  const numberedTypes = (n) => ['نوع المنشور ' + n, 'نوع المنشور (' + n + ')', 'Post Type (' + n + ')'];

  const formats = {
    calendar: {
      day: ['#', 'م', 'رقم', 'رقم اليوم'],
      date: dateHeader,
      postText: ['منشور', 'بوست', 'Post'],
      postPublished: ['تم النشر', 'Published', 'Post Published'],
      postNotes: ['ملاحظات', 'Notes', 'Post Notes'],
      reelText: ['ريل', 'ريلز', 'Reel'],
      reelPublished: ['تم النشر', 'Published', 'Reel Published'],
      reelNotes: ['ملاحظات', 'Notes', 'Reel Notes'],
    },
    promotion: {
      date: dateHeader,
      page: pageHeader,
      instagram: ['نشر إنستغرام', 'نشر انستغرام', 'نشر انستا', 'Instagram Post', 'Instagram'],
      facebook: ['نشر فيسبوك', 'نشر فيس بوك', 'نشر فيس', 'Facebook Post', 'Facebook'],
      postType: ['نوع المنشور', 'Post Type', 'Nature of ad'],
      price: ['سعر الترويج', 'قيمة الترويج', 'Promotion Price'],
    },
    publication: {
      manager: ['م', 'المسؤول', 'اسم المدير', 'Manager'],
      day: dateHeader,
      page: pageHeader,
      postType1: numberedTypes(1),
      postType2: numberedTypes(2),
      story: ['استوري', 'ستوري', 'ستوريز', 'Story', 'Stories'],
      notes: ['ملاحظات النشر', 'ملاحظات', 'Publishing Notes', 'Notes'],
    },
    clientPromotion: {
      date: dateHeader,
      page: pageHeader,
      postType1: numberedTypes(1),
      postType2: numberedTypes(2),
      withdrawal: ['قيمة السحب', 'مبلغ السحب', 'Withdrawal Amount'],
    },
    ledger: {
      date: dateHeader,
      platform: ['Platform / website', 'Platform', 'Website', 'المنصة'],
      nature: ['Nature of ad', 'طبيعة الإعلان', 'نوع الإعلان'],
      client: ['Client Name', 'اسم العميل', 'العميل'],
      instagram: ['رابط انستا', 'رابط إنستغرام', 'Instagram Link'],
      facebook: ['رابط فيس', 'رابط فيسبوك', 'Facebook Link'],
      payment: ['Payment condition', 'Payment Status', 'حالة الدفع', 'حالة التحصيل'],
      amountCents: ['Amount', 'المبلغ'],
      usdCents: ['USD', 'USD Amount', 'الدولار'],
    },
  };
  const reportTextLimits = {
    manager: 500, page: 500, instagram: 1000, facebook: 1000,
    postType: 500, price: 500, story: 1000, notes: 1000, withdrawal: 500,
  };
  const ledgerTextLimits = {platform: 500, nature: 150, client: 500, instagram: 2048, facebook: 2048};
  const ledgerInputFields = [...Object.keys(ledgerTextLimits), 'payment', 'amountCents'];
  const ledgerRowFields = ['date', ...Object.keys(ledgerTextLimits), 'payment', 'amountCents', 'usdCents'];

  const digits = value => String(value ?? '').replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15));
  const plain = value => digits(value).replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim();
  const header = value => plain(value).normalize('NFKC').toLowerCase().replace(/[أإآ]/g, 'ا')
    .replace(/[\u0640\u064b-\u065f]/g, '').replace(/[()\/]/g, ' ').replace(/\s+/gu, ' ').trim();
  const present = value => value !== null && value !== undefined && String(value).trim() !== '';
  const same = (value, labels) => labels.some(label => header(value) === header(label));
  const phase = (year, month) => String(year).padStart(4, '0') + '-' + String(month).padStart(2, '0');
  const daysInMonth = (year, month) => month === 2 ? (year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28)
    : [4, 6, 9, 11].includes(month) ? 30 : 31;

  function fail(ar, en) {
    const error = new Error(ar);
    error.english = en;
    throw error;
  }

  function rowError(row, ar, en) {
    fail('السطر ' + row + ' في ملف Excel: ' + ar, 'Excel row ' + row + ': ' + en);
  }

  function locateSheet(workbook, format) {
    const matches = [];
    for (const sheet of workbook.sheets) {
      const entries = Object.entries(formats[format]);
      const searchRows = Math.min(60, sheet.rows.length);
      for (let index = 0; index < searchRows; index++) {
        const row = sheet.rows[index];
        if (!row) continue;
        const columns = {};
        let next = 0;
        for (const [field, names] of entries) {
          const position = row.findIndex((value, i) => i >= next && same(value, names));
          if (position === -1) break;
          columns[field] = position;
          next = position + 1;
        }
        if (Object.keys(columns).length === entries.length) {
          matches.push({sheet, rows: sheet.rows, columns, start: index + 1});
          break;
        }
      }
    }
    if (!matches.length) fail('عناوين الأعمدة ما بتطابق هالجدول. استخدم ملف Excel بنفس ترتيب الأعمدة.',
      'The worksheet columns do not match this table. Use a workbook with the same column order.');
    if (matches.length > 1) fail('في أكثر من ورقة مطابقة داخل ملف Excel. خلّي ورقة واحدة للاستيراد.',
      'The workbook contains more than one matching worksheet. Keep one matching sheet to import.');
    return matches[0];
  }

  function metadata(rows, start, labels, firstColumn = 0, lastColumn = 18) {
    for (let index = 0; index < start - 1; index++) {
      const cells = rows[index];
      if (!cells) continue;
      for (let column = firstColumn; column <= lastColumn; column++) {
        if (!same(cells[column], labels)) continue;
        for (let next = column + 1; next <= lastColumn + 1; next++) {
          if (present(cells[next])) return {value: cells[next], row: index + 1};
        }
        return {value: null, row: index + 1};
      }
    }
    return {value: null, row: 1};
  }

  function text(value, limit, row) {
    const result = String(value ?? '');
    if ([...result].length > limit) rowError(row, 'في خانة نصّ أطول من المسموح.', 'A text field exceeds its allowed length.');
    return result;
  }

  function integer(value, max, row) {
    if (!present(value)) return 0;
    const number = /^\d+$/.test(plain(value)) ? Number(plain(value)) : NaN;
    if (!Number.isSafeInteger(number) || number > max) rowError(row, 'في رقم صحيح خارج النطاق المسموح.',
      'A whole number is outside the allowed range.');
    return number;
  }

  function date(value, workbook, row) {
    if (!present(value)) return '';
    let result;
    if (typeof value === 'number') {
      result = window.MoshXlsxImport.date(value, workbook.date1904);
    } else {
      const source = plain(value);
      const leadingYear = source.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
      const trailingYear = source.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
      if (leadingYear) result = phase(leadingYear[1], leadingYear[2]) + '-' + leadingYear[3].padStart(2, '0');
      else if (trailingYear) result = phase(trailingYear[3], trailingYear[2]) + '-' + trailingYear[1].padStart(2, '0');
    }
    const parts = result?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const [, year, month, day] = parts?.map(Number) ?? [];
    if (!year || month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
      rowError(row, 'تاريخ غير صالح.', 'A date is invalid.');
    }
    return result;
  }

  function checkPeriod(value, selected, row, messages = ['التاريخ خارج الفترة المحددة.', 'A date is outside the selected period.']) {
    if (value && value !== selected && !value.startsWith(selected + '-')) rowError(row, ...messages);
  }

  function periodMetadata(rows, start, selected) {
    const {value, row} = metadata(rows, start, monthLabels, 0, 3);
    if (!present(value)) return;
    const expectedMonth = Number(selected.slice(5));
    const input = plain(value);
    const parts = input.match(/^(\d{4})[-/](\d{1,2})$/);
    if (parts) checkPeriod(phase(parts[1], parts[2]), selected, row);
    else if (/^\d{1,2}$/.test(input) && Number(input) !== expectedMonth)
      rowError(row, 'شهر الملف مختلف عن الشهر المحدد.', 'The workbook month differs from the selected month.');
  }

  function checkClient(value, clientName, row) {
    if (present(value) && clientName && header(value) !== header(clientName))
      rowError(row, 'اسم العميل في الملف مختلف عن العميل المحدد.', 'The workbook client differs from the selected client.');
  }

  function choice(value, options, row) {
    if (!present(value)) return '';
    const match = options.find(option => header(option).replace(/\s/g, '') === header(value).replace(/\s/g, ''));
    if (!match) rowError(row, 'في اختيار غير مدعوم ضمن الأعمدة.', 'A cell contains an unsupported choice.');
    return match;
  }

  function published(value, row) {
    if (!present(value)) return false;
    if (same(value, ['تم النشر', 'نعم', 'Published', 'Yes', 'True', '1', '✓', '✔', '☑', 'x'])) return true;
    if (same(value, ['لا', 'No', 'False', '0', '—', 'لم ينشر', 'غير منشور'])) return false;
    rowError(row, 'خانة «تم النشر» بدها حالة صحيحة.', 'A Published cell contains an unsupported status.');
  }

  function dayNumber(value, workbook, context, row) {
    if (!present(value)) return '';
    if (/^\d{1,2}$/.test(plain(value))) {
      const day = integer(value, context.days, row);
      if (!day) rowError(row, 'رقم اليوم خارج الشهر المحدد.', 'The day is outside the selected month.');
      return String(day);
    }
    const iso = date(value, workbook, row);
    checkPeriod(iso, context.period, row);
    return String(Number(iso.slice(8)));
  }

  function money(value, row) {
    if (!present(value)) return null;
    const source = plain(value).replace(/(?:\s*\$\s*|\s*USD\s*)$/i, '')
      .replace(/^(?:\$\s*|USD\s*)/i, '').replace(/٫/g, '.').replace(/٬/g, ',').replace(/−/g, '-');
    if (source === '-' || source === '—') return null;
    if (typeof value !== 'number'
      && !/^[+-]?(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{0,2})?|\.\d{1,2})$/.test(source))
      rowError(row, 'المبالغ لازم تكون أرقاماً بمنزلتين عشريتين كحدّ أقصى.',
        'Use numeric amounts with up to two decimal places.');
    const scaled = Number(source.replaceAll(',', '')) * 100;
    const cents = Math.round(scaled);
    if (!Number.isSafeInteger(cents) || Math.abs(cents) > maxCents
      || Math.abs(cents - scaled) > Math.max(1e-8, Math.abs(scaled) * Number.EPSILON * 4))
      rowError(row, 'في مبلغ خارج النطاق أو فيه أكثر من منزلتين عشريتين.',
        'An amount is out of range or has more than two decimal places.');
    return cents;
  }

  function importPackages(source, workbook, context) {
    const {rows, columns, start} = source;
    periodMetadata(rows, start, context.period);
    const client = metadata(rows, start, ['العميل', 'اسم العميل', 'Client'], 0, 3);
    checkClient(client.value, context.clientName, client.row);
    const target = labels => {
      for (let index = 0; index < start - 1; index++) {
        const line = rows[index];
        if (!same(line?.[0], labels) || !same(line?.[1], ['المطلوب', 'Target'])) continue;
        return integer(line[2], 2147483647, index + 1);
      }
      return 0;
    };
    const byDay = new Map();
    for (let index = start; index < rows.length; index++) {
      const line = rows[index];
      if (!line || !Object.values(columns).some(column => present(line[column]))) continue;
      const row = index + 1;
      const iso = date(line[columns.date], workbook, row);
      checkPeriod(iso, context.period, row);
      const numbered = dayNumber(line[columns.day], workbook, context, row);
      const day = Number(iso ? iso.slice(8) : numbered);
      if (!day || (numbered && day !== Number(numbered)) || byDay.has(day))
        rowError(row, 'رقم اليوم مكرّر أو غير مطابق للتاريخ.', 'The day is duplicated or does not match the date.');
      byDay.set(day, {
        day,
        postText: text(line[columns.postText], 5000, row),
        postPublished: published(line[columns.postPublished], row),
        postNotes: text(line[columns.postNotes], 5000, row),
        reelText: text(line[columns.reelText], 5000, row),
        reelPublished: published(line[columns.reelPublished], row),
        reelNotes: text(line[columns.reelNotes], 5000, row),
      });
    }
    return {
      draft: {
        postsTarget: target(['منشور', 'Post']),
        reelsTarget: target(['ريل', 'ريلز', 'Reel']),
        rows: Array.from({length: context.days}, (_, index) => byDay.get(index + 1) ?? {
          day: index + 1, postText: '', postPublished: false, postNotes: '',
          reelText: '', reelPublished: false, reelNotes: '',
        }),
      },
      rowCount: byDay.size,
    };
  }

  function importReport(source, workbook, context, kind) {
    const {rows, columns, start, sheet} = source;
    periodMetadata(rows, start, context.period);
    const draft = {};
    const lookup = (labels, firstColumn, lastColumn) => metadata(rows, start, labels, firstColumn, lastColumn);
    if (kind === 'promotion') {
      const link = lookup(['رابط صفحة الترويج', 'Promotion Page Link'], 0, 6);
      const balance = lookup(['المتبقي بالبطاقة', 'Card Balance'], 0, 6);
      draft.link = text(link.value, 2048, link.row);
      draft.balance = text(balance.value, 500, balance.row);
    } else {
      const publishedOn = lookup(publishDateLabels, 0, 7);
      draft.publishDate = date(publishedOn.value, workbook, publishedOn.row);
      checkPeriod(draft.publishDate, context.period, publishedOn.row);
      if (kind === 'publication') {
        const totals = [
          ['managerCount', ['اسماء مدراء', 'أسماء المدراء', 'Managers'], 0],
          ['pageCount', ['Page'], 2],
          ['storyCount', ['STORIES'], 5],
        ];
        for (const [key, labels, column] of totals) {
          const {value, row} = lookup(labels, column, column);
          draft[key] = integer(value, 2147483647, row);
        }
      } else {
        const note = lookup(['باقة', 'Package'], 0, 5);
        draft.packageNote = text(note.value, 1000, note.row);
        if (start === 5 && same(sheet.name, ['ملف ترويج الزبائن', 'Customer Promotion']))
          checkClient(rows[3]?.[0], context.clientName, 4);
      }
    }
    draft.rows = [];
    for (let index = start; index < rows.length; index++) {
      const line = rows[index];
      if (!line || !Object.values(columns).some(column => present(line[column]))) continue;
      if (draft.rows.length === reportRowsLimit)
        fail('الحد الأقصى لهالجدول 500 سطر.', 'This table accepts at most 500 rows.');
      const row = index + 1;
      draft.rows.push(Object.fromEntries(Object.entries(columns).map(([field, column]) => {
        const value = line[column];
        if (field === 'date') return [field, date(value, workbook, row)];
        if (field === 'day') return [field, dayNumber(value, workbook, context, row)];
        if (field === 'postType1' || field === 'postType2') return [field, choice(value, postTypes, row)];
        return [field, text(value, reportTextLimits[field], row)];
      })));
    }
    return {draft, rowCount: draft.rows.length};
  }

  function readCard(source, workbook, context, formula) {
    const {rows} = source;
    if (!same(rows[0]?.[13], ['Credit Date', 'تاريخ التعبئة']))
      return null;
    const creditDate = date(rows[0]?.[14], workbook, 1);
    const creditCents = formula ? money(rows[1]?.[14], 2) : null;
    const balanceCents = money(rows[2]?.[14], 3);
    const cardMonth = creditDate ? Number(creditDate.slice(5, 7)) : context.month;
    if (!cardMonth || (creditDate && !creditDate.startsWith(context.year + '-'))
      || (context.annualMonth && cardMonth !== context.annualMonth)) return null;
    const funding = [];
    for (let index = 0; index < rows.length; index++) {
      const line = rows[index];
      if (!line || ![line[15], line[16], line[17]].some(present)) continue;
      if (funding.length === 30)
        fail('الحد الأقصى 30 دفعة تمويل لكل شهر.', 'A card accepts at most 30 funding entries per month.');
      const row = index + 1;
      funding.push({label: text(line[18], 200, row), date: date(line[15], workbook, row),
        amountCents: money(line[16], row), note: text(line[17], 1000, row)});
    }
    if (!creditDate && creditCents === null && balanceCents === null && !funding.length) return null;
    const card = {month: cardMonth, creditDate, balanceCents, funding};
    if (formula) card.creditCents = creditCents;
    return card;
  }

  function importLedger(source, workbook, context, formula) {
    const {rows, columns, start} = source;
    const ledger = [];
    let skippedRows = 0;
    for (let index = start; index < rows.length; index++) {
      const line = rows[index];
      if (!line) continue;
      const sourceDate = line[columns.date];
      const usd = line[columns.usdCents];
      if (!present(sourceDate)) {
        if (ledgerInputFields.some(key => present(line[columns[key]])) || (!formula && present(usd) && Number(usd) !== 0))
          skippedRows++;
        continue;
      }
      const row = index + 1;
      const iso = date(sourceDate, workbook, row);
      if (!iso.startsWith(context.year + '-') || (context.annualMonth && !iso.startsWith(context.period + '-'))) {
        skippedRows++;
        continue;
      }
      if (ledger.length === yearRowsLimit) fail('الحد الأقصى 10000 سطر لكل سنة.', 'A ledger accepts at most 10,000 rows per year.');
      const amountCents = money(line[columns.amountCents], row);
      const payment = choice(line[columns.payment], paymentTypes, row);
      const transaction = {date: iso};
      for (const [key, limit] of Object.entries(ledgerTextLimits)) {
        const value = line[columns[key]];
        transaction[key] = formula && key === 'nature' ? choice(value, postTypes.slice(0, 2), row) : text(value, limit, row);
      }
      ledger.push({...transaction, payment, amountCents,
        usdCents: formula ? payment === 'Paid' ? amountCents ?? 0 : 0 : money(usd, row)});
    }
    const card = readCard(source, workbook, context, formula);
    return {draft: {rows: ledger, cards: card ? [card] : []}, rowCount: ledger.length, skippedRows};
  }

  function parse(workbook, {kind, selection, clientName, annualMonth = null}) {
    const {year, month} = selection;
    const ledger = kind === 'collections' || kind === 'selaCollections';
    const format = ledger ? 'ledger' : kind;
    const context = {
      year: String(year).padStart(4, '0'),
      month,
      period: phase(year, annualMonth ?? month),
      days: daysInMonth(year, month),
      annualMonth,
      clientName,
    };
    if (!formats[format] || !Number.isInteger(year) || year < 1 || year > 9999
      || !Number.isInteger(month) || month < 1 || month > 12
      || (annualMonth !== null && (!Number.isInteger(annualMonth) || annualMonth < 1 || annualMonth > 12)))
      fail('اختَر سنة وشهراً صالحين قبل الاستيراد.', 'Choose a valid year and month before importing.');
    const source = locateSheet(workbook, format);
    if (kind === 'calendar') return importPackages(source, workbook, context);
    if (ledger) return importLedger(source, workbook, context, kind === 'selaCollections');
    return importReport(source, workbook, context, kind);
  }

  function mergeCollections(currentDraft, importedDraft) {
    const rowSignature = row => JSON.stringify(ledgerRowFields.map(field => row[field]));
    const cardSignature = card => JSON.stringify([
      card.month, card.creditDate, card.balanceCents, card.creditCents ?? null,
      (card.funding ?? []).map(row => [row.label, row.date, row.amountCents, row.note]),
    ]);
    const remaining = new Map();
    for (const row of currentDraft.rows) {
      const signature = rowSignature(row);
      remaining.set(signature, (remaining.get(signature) ?? 0) + 1);
    }
    const added = [];
    for (const row of importedDraft.rows) {
      const signature = rowSignature(row);
      const matched = remaining.get(signature) ?? 0;
      if (matched) remaining.set(signature, matched - 1);
      else added.push(row);
    }
    if (currentDraft.rows.length + added.length > yearRowsLimit)
      fail('إجمالي السطور بعد الاستيراد بيتجاوز 10000 سطر للسنة.', 'Import would exceed the 10,000-row limit for this year.');
    const byMonth = new Map(currentDraft.cards.map(card => [card.month, card]));
    let replacedCards = 0;
    for (const card of importedDraft.cards) {
      const previous = byMonth.get(card.month);
      if (previous && cardSignature(previous) === cardSignature(card)) continue;
      if (previous) replacedCards++;
      byMonth.set(card.month, card);
    }
    return {
      draft: {rows: [...currentDraft.rows, ...added], cards: [...byMonth.values()]},
      addedRows: added.length,
      replacedCards,
    };
  }

  window.MoshPublishingImport = {parse, mergeCollections};
})();
