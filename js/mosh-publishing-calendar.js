(function () {
  'use strict';

  const pageId = 'moshPublishingCalendar';
  const buttonId = 'moshPublishingCalendarEntry';
  const endpoint = '/publishing-calendar';
  const savedPeriodsUrl = endpoint + '/saved-periods';
  const locale = () => window.MoshLanguage?.locale('ar-SY') ?? 'ar-SY';
  const api = () => window.MoshApi;
  const ownerId = () => {
    const user = api()?.user;
    return user?.canAccessPublishingCalendar === true && user.id && user.active !== false
      ? String(user.id) : '';
  };
  const text = (node, ar, en) => {
    if (window.MoshLanguage) window.MoshLanguage.setText(node, ar, en);
    else node.textContent = ar;
    return node;
  };
  const element = (tag, cls) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    return node;
  };
  const button = (ar, en, cls = 'btn') => {
    // Calendar actions use the account grant, independently of access to department tasks.
    const node = element('button', cls + ' r35-ui-navigation');
    node.type = 'button';
    return text(node, ar, en);
  };
  const fieldLabel = (node, ar, en) => {
    const label = element('label');
    label.append(text(element('span'), ar, en), node);
    return label;
  };
  const caption = (ar, en) => window.MoshLanguage?.uiCaption(ar, en) ?? ar;
  const words = {
    client: ['العميل', 'Client'],
    month: ['الشهر', 'Month'],
    year: ['السنة', 'Year'],
    date: ['التاريخ', 'Date'],
    post: ['منشور', 'Post'],
    reel: ['ريل', 'Reel'],
    published: ['تم النشر', 'Published'],
    notes: ['ملاحظات', 'Notes'],
    target: ['المطلوب', 'Target'],
    remaining: ['المتبقي', 'Remaining'],
    load: ['جارٍ تحميل الجدول…', 'Loading the calendar…'],
    save: ['جارٍ الحفظ…', 'Saving…'],
    success: ['تم حفظ الجدول.', 'Calendar saved.'],
    readError: ['تعذّر تحميل الجدول.', 'Could not load the table.'],
    writeError: ['تعذّر تأكيد الحفظ. يمكنك إعادة المحاولة.', 'Could not confirm the save. You can retry.'],
    exportError: ['تعذّر تصدير الجدول إلى Excel.', 'Could not export the table to Excel.'],
    importLoading: ['جارٍ قراءة ملف Excel…', 'Reading the Excel file…'],
    invalidWorkbook: ['تعذّر قراءة الملف. اختَر ملف Excel صالحاً بصيغة ‎.xlsx‎.', 'Choose a valid Excel .xlsx file.'],
    workbookTooLarge: ['ملف Excel أكبر من الحد المسموح للاستيراد.', 'The Excel file is too large to import.'],
    unsupportedBrowser: ['افتح الملف في إصدار حديث من Chrome أو Edge لاستيراده.', 'Use a recent version of Chrome or Edge to import this workbook.'],
    replacePeriod: ['هل تريد تحميل بيانات Excel مكان محتوى مسودة هذه الفترة؟ الحفظ يتم من زر «حفظ الجدول».', 'Replace this period’s draft with the Excel data? Use Save to commit your edits.'],
    replaceCards: ['يتضمن ملف Excel بيانات بطاقة لشهر محفوظ. هل تريد تحميل قيم البطاقة الجديدة في المسودة؟', 'The Excel file contains card details for a saved month. Load the new details into the draft?'],
    openExisting: ['تم فتح الجدول المحفوظ لهذه الفترة.', 'Opened the saved table for this period.'],
    newPeriod: ['الجدول الجديد جاهز للتعبئة. اضغط «حفظ الجدول» عند الانتهاء.', 'The new table is ready. Save it when you finish.'],
    savedPeriodsError: ['تعذّر تحميل الفترات المحفوظة. اضغط «تحديث الجدول» للمحاولة مجدداً.', 'Could not load saved periods. Reload the table to try again.'],
    deleting: ['جارٍ حذف الجدول…', 'Deleting the table…'],
    deleteSuccess: ['تم حذف الجدول المحفوظ لهذه الفترة.', 'The saved table for this period was deleted.'],
    deleteError: ['تعذّر تأكيد الحذف.', 'Could not confirm deletion.'],
    stale: ['تم تحديث الجدول من جلسة أخرى. صدّر تعديلاتك أو حمّل النسخة الأحدث.', 'Another session updated the calendar. Export your edits or reload the latest version.'],
    discard: ['توجد تعديلات غير محفوظة. هل تريد تجاهلها؟', 'Discard the unsaved changes?'],
    empty: ['أضف عميلاً لفتح تقويمه.', 'Add a client to open their calendar.'],
    invalidYear: ['أدخل سنة بين 1 و9999.', 'Enter a year from 1 to 9999.'],
    invalidTarget: ['أدخل عدداً صحيحاً للمطلوب.', 'Enter a whole number for each target.'],
    invalidDate: ['تحقّق من التاريخ المدخل.', 'Check the date entered.'],
    duplicateClient: ['اسم العميل موجود بالفعل.', 'A client with this name already exists.'],
    newClientError: ['تعذّر إضافة العميل. يمكنك إعادة المحاولة.', 'Could not add the client. You can retry.'],
  };
  const count = (rows, key) => rows.reduce((total, row) => total + Number(row[key]), 0);
  const packageTitle = ['باقات زباين', 'Customer Packages'];
  const pairs = [
    {key: 'post', target: 'postsTarget'},
    {key: 'reel', target: 'reelsTarget'},
  ];
  const columns = ['#', words.date, words.post, words.published, words.notes, words.reel, words.published, words.notes];
  const reports = {
    promotion: {
      title: ['تقرير ترويج يومي', 'Daily Promotion Report'],
      path: 'promotion-reports',
      file: 'promotion-report',
      fields: [
        ['date', ...words.date],
        ['page', 'الصفحة', 'Page'],
        ['instagram', 'نشر إنستغرام', 'Instagram Post'],
        ['facebook', 'نشر فيسبوك', 'Facebook Post'],
        ['postType', 'نوع المنشور', 'Post Type'],
        ['price', 'سعر الترويج', 'Promotion Price'],
      ],
    },
    publication: {
      title: ['ملف النشر اليومي', 'Daily Publishing'],
      path: 'daily-publication',
      file: 'daily-publication',
      fields: [
        ['manager', 'م', 'Manager'],
        ['day', ...words.date],
        ['page', 'الصفحة', 'Page'],
        ['postType1', 'نوع المنشور (1)', 'Post Type (1)'],
        ['postType2', 'نوع المنشور (2)', 'Post Type (2)'],
        ['story', 'استوري', 'Story'],
        ['notes', 'ملاحظات النشر', 'Publishing Notes'],
      ],
    },
    clientPromotion: {
      title: ['ملف ترويج الزبائن', 'Customer Promotion'],
      path: 'client-promotion',
      file: 'client-promotion',
      clientScoped: true,
      fields: [
        ['date', ...words.date],
        ['page', 'الصفحة', 'Page'],
        ['postType1', 'نوع المنشور (1)', 'Post Type (1)'],
        ['postType2', 'نوع المنشور (2)', 'Post Type (2)'],
        ['withdrawal', 'قيمة السحب', 'Withdrawal Amount'],
      ],
    },
    collections: {
      title: ['تحصيل زباين من الإعلان المموّل', 'Sponsored Ad Collections'],
      path: 'sponsored-collections',
      file: 'sponsored-collections',
      annualLedger: true,
    },
    selaCollections: {
      title: ['جدول تحصيل صلة ستور ترويج', 'Sela Store Promotion Collections'],
      path: 'sela-store-collections',
      file: 'sela-store-collections',
      annualLedger: true,
      workbookCalculations: true,
    },
  };
  const reportHeaderInputs = {
    publishDate: ['تاريخ النشر', 'Publish Date'],
    managerCount: ['اسماء مدراء', 'Managers'],
    pageCount: ['Page', 'Page'],
    storyCount: ['STORIES', 'STORIES'],
    packageNote: ['باقة', 'Package'],
  };
  const publicationHeader = [
    {className: 'mosh-pubcal-publication-banner', cells: [
      ['brand', 1], [['اعلان ممول', 'Sponsored Ad'], 2], [null, 2],
      [['Social Media | Publish daily', 'Social Media | Publish daily'], 2],
    ]},
    {className: 'mosh-pubcal-publication-period', cells: [
      [['شهر', 'Month'], 1], ['month', 2], [reportHeaderInputs.publishDate, 2], ['publishDate', 2],
    ]},
    {className: 'mosh-pubcal-publication-today', cells: [
      [['النشر اليوم', 'Today’s Publishing'], 7],
    ]},
    {className: 'mosh-pubcal-publication-totals', cells: [
      [reportHeaderInputs.managerCount, 1], ['managerCount', 1], [reportHeaderInputs.pageCount, 1],
      ['pageCount', 2], [reportHeaderInputs.storyCount, 1], ['storyCount', 1],
    ]},
  ];
  const clientPromotionHeader = [
    {className: 'mosh-pubcal-publication-banner', cells: [
      [['اعلانات ممولة', 'Sponsored Ads'], 4], [['التواصل الاجتماعي', 'Social Media'], 2],
    ]},
    {className: 'mosh-pubcal-publication-period', cells: [
      [['شهر', 'Month'], 1], ['month', 2], [reportHeaderInputs.publishDate, 2], ['publishDate', 1],
    ]},
    {className: 'mosh-pubcal-client-promotion-package', cells: [
      [reportHeaderInputs.packageNote, 1], ['packageNote', 5],
    ]},
    {className: 'mosh-pubcal-publication-today', cells: [['clientName', 6]]},
  ];
  const publicationWidths = [6, 6, 9, 11, 9, 18, 41];
  const clientPromotionWidths = [7, 17, 26, 17, 17, 16];
  const publicationBrandName = () => document.getElementById('appLogo')?.textContent.trim() || 'MOSH';
  const postTypes = ['Post', 'Reel', 'Post&Motion', 'Motion'];
  const reportLink = ['رابط صفحة الترويج', 'Promotion Page Link'];
  const reportBalance = ['المتبقي بالبطاقة', 'Card Balance'];
  const reportLengths = {
    manager: 500, page: 500, instagram: 1000, facebook: 1000, postType: 500, price: 500,
    story: 1000, notes: 1000, link: 2048, balance: 500, withdrawal: 500, packageNote: 1000,
  };
  const emptyReportRow = view => Object.fromEntries(view.report.fields.map(([key]) => [key, '']));
  const reportRowLimit = 500;
  const isReport = view => !!view.report;
  const isCollections = view => view.report?.annualLedger === true;
  const hasClient = view => !isReport(view) || view.report.clientScoped === true;
  const worksheetHeader = view => view.kind === 'publication' ? publicationHeader
    : view.kind === 'clientPromotion' ? clientPromotionHeader : null;
  const english = () => locale().startsWith('en');
  const numeric = new Intl.NumberFormat('en', {useGrouping: false});
  const periodFormat = new Intl.DateTimeFormat('en', {timeZone: 'Asia/Damascus', year: 'numeric', month: 'numeric'});
  let current = null;
  let pending = null;
  let sidebar = null;
  let accessDeniedOwner = '';

  function defaultPeriod() {
    const now = api()?.serverNow?.() ?? Date.now();
    const parts = periodFormat.formatToParts(new Date(now));
    const get = type => Number(parts.find(part => part.type === type)?.value);
    return {year: get('year'), month: get('month')};
  }

  function titlesForMonth(month, kind) {
    const [ar, en] = reports[kind]?.title ?? packageTitle;
    return kind === 'collections' ? [ar, en] : [ar + ' شهر ' + month, en + ' – Month ' + month];
  }

  function setMonthTitle(node, month, kind) {
    const value = kind === 'collections' ? 'annual' : String(month);
    if (node.dataset.publishingMonth === value) return;
    node.dataset.publishingMonth = value;
    text(node, ...titlesForMonth(month, kind));
  }

  function daysInMonth(year, month) {
    if (month === 2) return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28;
    return [4, 6, 9, 11].includes(month) ? 30 : 31;
  }

  function isoDay(year, month, day) {
    return String(year).padStart(4, '0') + '-' + String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0');
  }

  function normalizeRecord(record, selection) {
    const {year, month, clientId} = selection;
    const dayCount = daysInMonth(year, month);
    if (Number(record?.year) !== year || Number(record?.month) !== month || String(record?.client?.id) !== clientId
      || Number(record.daysInMonth) !== dayCount || !Number.isInteger(record.version)
      || !Array.isArray(record.rows)) throw new Error('Invalid publishing calendar response');
    const stored = new Map(record.rows.map(row => [Number(row.day), row]));
    const rows = Array.from({length: dayCount}, (_, index) => {
      const day = index + 1;
      const row = stored.get(day);
      return {
        day,
        postText: String(row?.postText ?? ''),
        postPublished: row?.postPublished === true,
        postNotes: String(row?.postNotes ?? ''),
        reelText: String(row?.reelText ?? ''),
        reelPublished: row?.reelPublished === true,
        reelNotes: String(row?.reelNotes ?? ''),
      };
    });
    return {client: record.client, year, month, version: record.version,
      postsTarget: Number(record.postsTarget), reelsTarget: Number(record.reelsTarget), rows};
  }

  const excelDate = value => ({value, style: 'date'});
  const excelLabel = value => ({value, style: 'label'});
  const excelCenter = value => ({value, style: 'center'});

  function packagesWorkbook({record, draft}, lang) {
    const {year, month} = record;
    const sheetName = packageTitle[lang];
    const period = isoDay(year, month, 1).slice(0, 7);
    const published = key => count(draft.rows, key + 'Published');
    return {
      sheetName,
      columnWidths: [13, 16, 33, 17, 30, 33, 17, 30],
      merges: ['A1:H1', 'B2:C2', 'E2:H2'],
      freezeRows: 5,
      rows: [
        {cells: [sheetName + ' · ' + period], style: 'title', height: 25},
        {cells: [excelLabel(words.client[lang]), record.client.name, null, excelLabel(words.month[lang]), period]},
        ...pairs.map(({key, target}) => ({cells: [
          excelLabel(words[key][lang]), excelLabel(words.target[lang]), draft[target],
          excelLabel(words.published[lang]), published(key), excelLabel(words.remaining[lang]), draft[target] - published(key),
        ]})),
        {cells: columns.map(item => Array.isArray(item) ? item[lang] : item), style: 'header', height: 24},
        ...draft.rows.map(row => ({cells: [
          excelCenter(row.day), excelDate(isoDay(year, month, row.day)),
          row.postText, excelCenter(row.postPublished ? words.published[lang] : ''), row.postNotes,
          row.reelText, excelCenter(row.reelPublished ? words.published[lang] : ''), row.reelNotes,
        ]})),
      ],
    };
  }

  function reportWorkbook(view, lang) {
    const sheetName = view.report.title[lang];
    const fields = view.report.fields;
    const daily = view.kind === 'publication';
    const headers = fields.map(field => field[lang + 1]);
    if (!daily) headers.unshift(lang ? '#' : 'م');
    const rows = view.draft.rows.map((row, index) => {
      const cells = fields.map(([key]) => {
        if (key === 'date') return excelDate(row[key]);
        if (key === 'day' && row[key]) return excelCenter(Number(row[key]));
        return row[key];
      });
      if (!daily) cells.unshift(excelCenter(index + 1));
      return {cells};
    });
    const sheet = worksheetHeader(view);
    const merges = [];
    let meta, columnWidths;
    if (sheet) {
      columnWidths = daily ? [15, 14, 25, 21, 21, 27, 38] : [13, 17, 36, 22, 22, 19];
      meta = sheet.map(({cells}, index) => {
        let column = 0;
        const row = index + 1;
        const values = cells.flatMap(([cell, span]) => {
          if (span > 1) {
            const start = String.fromCharCode(65 + column);
            const end = String.fromCharCode(64 + column + span);
            merges.push(start + row + ':' + end + row);
          }
          column += span;
          let value;
          if (Array.isArray(cell)) value = index === 0 ? cell[lang] : excelLabel(cell[lang]);
          else if (cell === 'publishDate') value = excelDate(view.draft.publishDate);
          else if (cell === 'brand') value = publicationBrandName();
          else if (cell === 'month') value = excelCenter(view.selection.month);
          else if (cell === 'clientName') value = view.record.client.name;
          else value = view.draft[cell] ?? '';
          return [value, ...Array(span - 1).fill(null)];
        });
        return {cells: values, style: index === 0 ? 'title' : 'center', height: index === 0 ? 25 : 19};
      });
    } else {
      const period = isoDay(view.record.year, view.record.month, 1).slice(0, 7);
      columnWidths = [14, 16, 34, 24, 24, 21, 18];
      merges.push('A1:G1', 'B2:G2', 'B3:G3', 'B4:G4');
      meta = [
        {cells: [sheetName + ' · ' + period], style: 'title', height: 25},
        {cells: [excelLabel(words.month[lang]), period]},
        {cells: [excelLabel(reportLink[lang]), view.draft.link]},
        {cells: [excelLabel(reportBalance[lang]), view.draft.balance]},
      ];
    }
    const headerRow = meta.length + 1;
    return {
      sheetName,
      columnWidths,
      merges,
      freezeRows: headerRow,
      rows: [...meta, {cells: headers, style: 'header', height: 24}, ...rows],
      validations: sheet && rows.length
        ? [{range: 'D' + (headerRow + 1) + ':E' + (headerRow + rows.length), options: postTypes}]
        : [],
    };
  }

  function sponsoredWorkbook(view, lang) {
    const data = window.MoshSponsoredCollections.exportData(view);
    const formulas = view.report.workbookCalculations === true;
    const monthFormat = new Intl.DateTimeFormat(lang ? 'en' : 'ar-EG', {month: 'long', timeZone: 'UTC'});
    const monthName = month => monthFormat.format(new Date(Date.UTC(2026, month - 1, 15)));
    const dateMonth = date => Number(date.slice(5, 7));
    const money = (cents, style) => ({value: Number.isSafeInteger(cents) ? cents / 100 : null, style});
    const calculate = (cell, formula) => formulas ? {...cell, formula} : cell;
    const renderedRows = 11 + data.rows.length;
    const lastDataRow = Math.max(12, renderedRows);
    const rows = Array.from({length: Math.max(renderedRows, data.summary.funding.length)}, () => ({cells: []}));
    const columns = ['#', 'Date', 'Month', 'Platform / website', 'Nature of ad', 'Client Name', 'رابط انستا',
      'رابط فيس', 'Payment condition', 'Amount', 'USD'];
    const all = lang ? 'All' : 'الكل';
    rows[0].cells[0] = excelLabel('Month');
    rows[0].cells[5] = excelLabel('Client Name');
    rows[1].cells[0] = data.months.map(monthName).join('، ') || all;
    rows[1].cells[5] = data.clients.length > 6
      ? data.clients.length + (lang ? ' clients' : ' زبائن')
      : data.clients.join('، ') || all;
    rows[9].cells[9] = calculate(money(data.totals.amountCents, 'yellowTotal'), 'SUBTOTAL(9,J12:J' + lastDataRow + ')');
    rows[9].cells[10] = calculate(money(data.totals.usdCents, 'yellowCurrency'), 'SUBTOTAL(9,K12:K' + lastDataRow + ')');
    rows[10] = {cells: columns, style: 'blueHeader', height: 24};
    for (const [index, {row, sequence}] of data.rows.entries()) {
      const striped = index % 2 === 0;
      const excelRow = index + 12;
      const readMonth = monthName(dateMonth(row.date));
      const month = formulas && row.date >= '1900-01-01'
        ? {value: readMonth, formula: 'TEXT(B' + excelRow + ',"MMMM")'} : readMonth;
      rows[index + 11] = {style: striped ? 'stripe' : 'text', cells: [
        sequence, {value: row.date, style: striped ? 'stripeDate' : 'isoDate'},
        month, row.platform, row.nature, row.client, row.instagram, row.facebook, row.payment,
        money(row.amountCents, striped ? 'stripeAmount' : 'amount'),
        calculate(money(row.usdCents, striped ? 'stripeCurrency' : 'currency'),
          'IF(I' + excelRow + '="Paid",J' + excelRow + ',0)'),
      ]};
    }

    const {summary} = data;
    const card = [
      ['Credit Date', excelDate(summary.creditDate)],
      ['Credit amount', money(summary.creditCents, 'currency')],
      ['Card Balance', money(summary.balanceCents, 'currency')],
      ['Remain Amount', calculate(money(summary.remainCents, 'currency'), '(O2+O3)-J10')],
    ];
    for (const [index, [label, value]] of card.entries()) {
      rows[index].cells[13] = excelLabel(label);
      rows[index].cells[14] = value;
    }
    for (const [index, entry] of summary.funding.entries()) {
      const row = rows[index].cells;
      row[15] = {value: entry.date, style: 'yellowDate'};
      row[16] = money(entry.amountCents, 'yellowCurrency');
      row[17] = {value: entry.note, style: 'yellowText'};
      row[18] = {value: entry.label, style: 'yellowText'};
    }
    return {
      sheetName: lang ? 'Promotion data' : 'بيانات ترويج',
      rightToLeft: false,
      columnWidths: [7, 15, 15, 34, 20, 33, 22, 22, 22, 14, 14, 4, 4, 20, 17, 17, 16, 50, 26],
      merges: ['A1:C1', 'F1:K1', 'A2:C2', 'F2:K2'],
      freezeRows: 11,
      autoFilter: 'A11:K' + renderedRows,
      validations: data.rows.length ? [
        {range: 'I12:I' + renderedRows, options: ['Paid', 'Unpaid']},
        ...(formulas ? [{range: 'E12:E' + renderedRows, options: ['Post', 'Reel']}] : []),
      ] : [],
      rows,
    };
  }

  function available() {
    const owner = ownerId();
    return !!owner && owner !== accessDeniedOwner && window.MoshAuth37?.canModule?.('social', 'view') !== false;
  }

  const socialApp = () => document.getElementById('socialApp');
  const active = app => app?.classList.contains('active');

  function isCurrent(view, request) {
    return current === view && available() && ownerId() === view.owner
      && active(view.app) && view.page.isConnected && (!request || view.request === request);
  }

  function reset() {
    const view = current;
    current = null;
    if (!view) return;
    view.request?.abort();
    view.savedPeriodsRequest?.abort();
    view.promotionCards?.destroy();
    view.page.remove();
    view.app.classList.remove('mosh-pubcal-active');
  }

  function leave() {
    if (current && isCurrent(current) && !canLeave(current)) return false;
    reset();
    return true;
  }

  function syncEntry() {
    const shown = available();
    if (current && !isCurrent(current)) reset();
    if (pending && (!shown || pending.owner !== ownerId())) pending = null;
    if (sidebar && (!shown || sidebar.owner !== ownerId())) removeSidebar();
    let entry = document.getElementById(buttonId);
    if (!shown) {
      entry?.remove();
      return;
    }

    const month = defaultPeriod().month;
    if (sidebar) setSidebarTitles(sidebar, month);
    if (current?.kind === 'selaCollections') setMonthTitle(current.heading, month, current.kind);
    if (!entry) {
      const host = document.querySelector('#employeeSpaceV11 .es11-header-tools');
      if (!host) return;
      entry = text(element('button', 'es11-button r35-ui-navigation'), 'إضافة باقة', 'Add Package');
      entry.id = buttonId;
      entry.type = 'button';
      entry.addEventListener('click', async () => {
        const owner = ownerId();
        if (await open() && current?.owner === owner && current.kind === 'calendar' && isCurrent(current)) {
          current.promotionCards?.openCreate();
        }
      });
      host.append(entry);
    }
  }

  function removeSidebar() {
    if (!sidebar) return;
    sidebar.request?.abort();
    sidebar.group.remove();
    sidebar = null;
  }

  function setSidebarTitles(view, month) {
    setMonthTitle(view.summary, month);
    for (const [kind, link] of Object.entries(view.reportLinks)) setMonthTitle(link, month, kind);
  }

  function mountSidebar(host) {
    if (sidebar?.owner !== ownerId()) removeSidebar();
    if (!available()) {
      removeSidebar();
      return;
    }

    if (!sidebar) {
      const group = element('div');
      const menu = element('details', 'mosh-pubcal-sidebar');
      const summary = element('summary', 'ui09-tree-leaf');
      const tables = element('div', 'mosh-pubcal-sidebar-list');
      const reportLinks = {};
      const view = sidebar = {owner: ownerId(), group, menu, summary, tables, reportLinks};
      menu.append(summary, tables);
      group.append(menu);
      for (const kind of Object.keys(reports)) {
        const link = reportLinks[kind] = element('button', 'ui09-tree-leaf r35-ui-navigation mosh-pubcal-report-link');
        link.type = 'button';
        link.addEventListener('click', () => open(undefined, kind));
        group.append(link);
      }
      summary.addEventListener('click', event => {
        if (current && isCurrent(current) && !isReport(current)) return;
        event.preventDefault();
        menu.open = true;
        void open();
      });
      menu.addEventListener('toggle', () => {
        if (menu.open) void loadSidebarTables(view);
      });
    }

    setSidebarTitles(sidebar, defaultPeriod().month);
    if (!host.contains(sidebar.group)) host.append(sidebar.group);
  }

  async function loadSidebarTables(view, refresh = false) {
    if (view !== sidebar || view.owner !== ownerId() || !available() || (view.request && !refresh)) return;
    view.request?.abort();
    const request = new AbortController();
    view.request = request;
    const isCurrentRequest = () => sidebar === view && view.owner === ownerId()
      && available() && view.request === request;
    const status = text(element('p'), 'جارٍ تحميل الجداول…', 'Loading tables…');
    status.setAttribute('role', 'status');
    view.tables.replaceChildren(status);
    try {
      const response = await api().request(endpoint + '/tables', {cache: 'no-store', signal: request.signal});
      if (!isCurrentRequest()) return;
      if (!Array.isArray(response?.tables)) throw new Error('Invalid publishing tables response');
      const entries = response.tables.map(table => {
        const row = element('button', 'ui09-tree-leaf r35-ui-navigation mosh-pubcal-table-link');
        row.type = 'button';
        const name = element('span'), period = element('small');
        name.dataset.moshRecord = '';
        name.textContent = table.name;
        period.dir = 'ltr';
        period.textContent = String(table.month).padStart(2, '0') + '/' + table.year;
        row.append(name, period);
        row.addEventListener('click', () => open({clientId: table.clientId, year: table.year, month: table.month}));
        return row;
      });
      view.tables.replaceChildren(...entries);
      if (!entries.length) view.tables.append(text(element('p'), 'ما في جداول محفوظة بعد.', 'No saved tables yet.'));
    } catch (error) {
      if (!isCurrentRequest()) return;
      if (error?.status === 403) {
        accessDeniedOwner = view.owner;
        syncEntry();
        return;
      }
      const retry = button('إعادة تحميل الجداول', 'Reload Tables', 'ui09-tree-leaf');
      retry.addEventListener('click', () => void loadSidebarTables(view));
      view.tables.replaceChildren(text(status, 'تعذّر تحميل الجداول.', 'Could not load tables.'), retry);
    } finally {
      if (isCurrentRequest()) view.request = null;
    }
  }

  function setStatus(view, phrase, error = false) {
    view.status.classList.toggle('mosh-pubcal-error', error);
    if (phrase) text(view.status, ...words[phrase]);
    else view.status.replaceChildren();
  }

  function writeOperation(view, kind, body) {
    const signature = JSON.stringify(body);
    const previous = view[kind];
    if (previous?.signature === signature) return previous.id;
    const id = crypto.randomUUID();
    view[kind] = {signature, id};
    return id;
  }

  function handleError(view, error, defaultPhrase) {
    if (error?.status === 403) {
      accessDeniedOwner = view.owner;
      reset();
      syncEntry();
      return;
    }
    setStatus(view, defaultPhrase, true);
  }

  function fillMonths(select, selected) {
    const formatter = new Intl.DateTimeFormat(locale(), {month: 'long', calendar: 'gregory', timeZone: 'UTC'});
    select.replaceChildren(...Array.from({length: 12}, (_, index) => {
      const option = element('option');
      option.value = String(index + 1);
      option.textContent = formatter.format(new Date(Date.UTC(2026, index, 15)));
      return option;
    }));
    select.value = String(selected);
  }

  function selectMonths(view) {
    if (view.month) fillMonths(view.month, view.month.value || view.selection.month);
  }

  function selectClients(view) {
    view.client.replaceChildren(...view.clients.map(client => {
      const option = element('option');
      option.value = String(client.id);
      option.textContent = client.name;
      return option;
    }));
    view.client.value = view.selection.clientId;
  }

  function showSelection(view) {
    view.year.value = view.selection.year;
    if (view.month) view.month.value = view.selection.month;
    if (view.client) view.client.value = view.selection.clientId;
  }

  function makeControls(view) {
    view.year = element('input');
    Object.assign(view.year, {type: 'number', min: '1', max: '9999', step: '1', required: true});
    view.year.dataset.filter = '';
    view.month = isCollections(view) ? null : element('select');
    view.client = hasClient(view) ? element('select') : null;
    const filters = element('div', 'mosh-pubcal-filters');
    filters.append(fieldLabel(view.year, ...words.year));
    if (view.month) filters.append(fieldLabel(view.month, ...words.month));
    if (view.client) filters.append(fieldLabel(view.client, ...words.client));
    for (const field of [view.year, view.month, view.client].filter(Boolean)) {
      field.addEventListener('change', () => changePeriod(view));
    }
    selectMonths(view);
    showSelection(view);
    if (!view.client) return filters;

    view.add = element('details', 'mosh-pubcal-add');
    const summary = text(element('summary'), 'إضافة عميل', 'Add Client');
    const addForm = element('form', 'mosh-pubcal-client-form');
    view.name = element('input');
    Object.assign(view.name, {type: 'text', maxLength: 200, required: true, autocomplete: 'off'});
    view.name.dataset.filter = '';
    view.addButton = button('إضافة', 'Add');
    view.addButton.addEventListener('click', () => {
      if (addForm.reportValidity()) void addClient(view);
    });
    addForm.append(fieldLabel(view.name, 'اسم العميل', 'Client Name'), view.addButton);
    addForm.addEventListener('submit', event => {
      event.preventDefault();
      void addClient(view);
    });
    view.add.append(summary, addForm);
    filters.append(view.add);
    return filters;
  }

  function makeActions(view) {
    const actions = element('div', 'mosh-pubcal-actions');
    view.retry = button('تحديث الجدول', 'Reload Calendar');
    view.retry.addEventListener('click', () => {
      if (!isCurrent(view) || !canLeave(view)) return;
      void loadSavedPeriods(view);
      if (view.clientsLoaded) void loadRecord(view);
      else void loadClients(view);
    });
    view.export = button('تصدير Excel', 'Export Excel');
    window.MoshLanguage?.setAttribute(view.export, 'aria-label', 'تصدير Excel', 'Export Excel');
    view.export.addEventListener('click', () => download(view));
    view.import = button('استيراد Excel', 'Import Excel');
    view.import.addEventListener('click', () => view.file.click());
    view.newTable = button('إضافة جدول جديد', 'Add New Table');
    view.newTable.setAttribute('aria-controls', 'moshPubCalPeriodForm');
    view.newTable.setAttribute('aria-expanded', 'false');
    view.edit = button('تعديل', 'Edit');
    view.edit.addEventListener('click', () => {
      if (!isCurrent(view) || !view.record || view.mode || view.editing) return;
      if (hasClient(view) && !view.selection.clientId) {
        view.add.open = true;
        view.name.focus();
        return;
      }
      view.editing = true;
      renderRecord(view);
      updateButtons(view);
      if (worksheetHeader(view)) view.table.querySelector('tbody')?.querySelector('input')?.focus({preventScroll: true});
      else if (isReport(view)) view.table.querySelector('input,select,textarea')?.focus({preventScroll: true});
      else view.metrics.post.input.focus();
    });
    view.cancel = button('إلغاء التعديل', 'Cancel Editing');
    view.cancel.addEventListener('click', () => {
      if (!isCurrent(view) || !view.editing || !canLeave(view)) return;
      const {record} = view;
      applyRecord(view, {...record, ...JSON.parse(view.initial), daysInMonth: daysInMonth(record.year, record.month)});
      setStatus(view, null);
      updateButtons(view);
      view.edit.focus();
    });
    view.save = button('حفظ الجدول', 'Save Calendar', 'btn primary');
    view.save.addEventListener('click', () => void saveRecord(view));
    actions.append(view.retry, view.export, view.import, view.newTable, view.edit, view.cancel, view.save);
    return actions;
  }

  function makePeriodForm(view) {
    const panel = element('div');
    panel.hidden = true;
    const form = element('form', 'mosh-pubcal-client-form');
    form.id = 'moshPubCalPeriodForm';
    const year = element('input'), month = element('select');
    Object.assign(year, {type: 'number', min: '1', max: '9999', step: '1', required: true});
    year.dataset.filter = '';
    const client = hasClient(view) ? element('select') : null;
    const submit = button('فتح الجدول', 'Open Table', 'btn primary');
    submit.type = 'submit';
    const cancel = button('إلغاء', 'Cancel');
    form.append(fieldLabel(year, ...words.year), fieldLabel(month, ...words.month));
    if (client) form.append(fieldLabel(client, ...words.client));
    form.append(submit, cancel);
    panel.append(form);

    const setOpen = open => {
      panel.hidden = !open;
      view.newTable.setAttribute('aria-expanded', String(open));
    };
    cancel.addEventListener('click', () => {
      setOpen(false);
      view.newTable.focus();
    });
    view.newTable.addEventListener('click', () => {
      if (!isCurrent(view) || view.mode) return;
      if (!panel.hidden) {
        setOpen(false);
        return;
      }
      const period = view.selection;
      const next = period.year === 9999 && period.month === 12 ? period
        : {year: period.year + Number(period.month === 12), month: period.month % 12 + 1};
      year.value = next.year;
      fillMonths(month, next.month);
      if (client) {
        client.replaceChildren(...view.clients.map(item => {
          const option = element('option');
          option.value = String(item.id);
          option.textContent = item.name;
          return option;
        }));
        client.value = period.clientId;
        client.disabled = !view.clients.length;
      }
      setOpen(true);
      year.focus();
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!isCurrent(view) || view.mode || !year.checkValidity() || !canLeave(view)) return;
      view.selection = {year: year.valueAsNumber, month: Number(month.value), clientId: client?.value ?? ''};
      if (isCollections(view)) view.ledgerPeriod = {months: [view.selection.month]};
      setOpen(false);
      showSelection(view);
      if (client && !view.selection.clientId) view.add.open = true;
      void loadRecord(view, true);
    });
    return panel;
  }

  const savedPeriodKey = ({kind, year, month, clientId = ''}) => `${kind}:${year}:${month}:${clientId}`;
  const reportTitle = kind => reports[kind]?.title ?? packageTitle;

  function selectedSavedPeriod(view) {
    const active = savedPeriodKey({...view.selection, kind: view.kind});
    return view.savedPeriods.find(period => savedPeriodKey(period) === active);
  }

  function makeSavedPeriodControls(view) {
    const footer = element('footer', 'mosh-pubcal-saved-periods');
    view.savedKind = element('select');
    view.savedKind.id = 'moshPubCalSavedKind';
    view.savedChoice = element('select');
    view.savedChoice.id = 'moshPubCalSavedPeriod';
    view.savedPeriodsStatus = element('p', 'mosh-pubcal-status');
    view.savedPeriodsStatus.setAttribute('role', 'status');
    view.deleteTable = button('حذف الجدول', 'Delete Table', 'btn danger');
    view.deleteTable.addEventListener('click', () => void deleteSavedPeriod(view));
    view.savedKind.addEventListener('change', () => {
      view.directoryKind = view.savedKind.value;
      renderSavedPeriods(view);
    });
    view.savedChoice.addEventListener('change', () => {
      if (!isCurrent(view) || view.mode) return;
      const value = view.savedChoice.value;
      const period = view.savedPeriods.find(table => savedPeriodKey(table) === value);
      if (period) {
        const {year, month, clientId = ''} = period;
        void open({year, month, clientId}, period.kind, true);
      } else if (value === 'calendar' || Object.hasOwn(reports, value)) {
        const clientId = value === view.kind ? view.selection.clientId : '';
        void open({...defaultPeriod(), clientId}, value, true);
      }
      if (isCurrent(view)) updateSavedPeriodControls(view);
    });
    footer.append(fieldLabel(view.savedKind, 'نوع الجدول', 'Table Type'),
      fieldLabel(view.savedChoice, 'الفترة', 'Period'), view.deleteTable, view.savedPeriodsStatus);
    renderSavedPeriods(view);
    return footer;
  }

  function renderSavedPeriods(view) {
    const lang = english() ? 1 : 0;
    const option = (value, label) => Object.assign(element('option'), {value, textContent: label});
    view.savedKind.replaceChildren(...['calendar', ...Object.keys(reports)].map(kind => option(kind, reportTitle(kind)[lang])));
    view.savedKind.value = view.directoryKind;
    const placeholder = option('', lang ? 'Choose a period' : 'اختَر الفترة');
    placeholder.disabled = true;
    const currentPeriod = option(view.directoryKind, lang ? 'Current period' : 'الفترة الحالية');
    const formatter = new Intl.DateTimeFormat(locale(), {month: 'long', calendar: 'gregory', timeZone: 'UTC'});
    const periods = view.savedPeriods.filter(period => period.kind === view.directoryKind).map(table => {
      const month = formatter.format(new Date(Date.UTC(2026, table.month - 1, 15)));
      const period = `${month} ${table.year}`;
      return option(savedPeriodKey(table), table.name ? `${period} · ${table.name}` : period);
    });
    view.savedChoice.replaceChildren(placeholder, currentPeriod, ...periods);
    updateSavedPeriodControls(view);
  }

  function updateSavedPeriodControls(view) {
    const saved = selectedSavedPeriod(view);
    const sameKind = view.directoryKind === view.kind;
    view.savedChoice.value = sameKind && saved ? savedPeriodKey(saved) : '';
    view.savedKind.disabled = view.savedChoice.disabled = !!view.mode;
    view.deleteTable.disabled = !!view.mode || !!view.savedPeriodsRequest
      || !sameKind || !saved || !view.record || view.record.version !== saved.version;
  }

  async function loadSavedPeriods(view) {
    view.savedPeriodsRequest?.abort();
    const request = new AbortController();
    view.savedPeriodsRequest = request;
    const currentRequest = () => isCurrent(view) && view.savedPeriodsRequest === request;
    updateSavedPeriodControls(view);
    view.savedPeriodsStatus.replaceChildren();
    try {
      const result = await api().request(savedPeriodsUrl, {cache: 'no-store', signal: request.signal});
      if (!currentRequest()) return;
      if (!Array.isArray(result?.tables)) throw new Error('Invalid saved periods response');
      view.savedPeriods = result.tables;
      renderSavedPeriods(view);
    } catch (error) {
      if (!currentRequest()) return;
      if (error?.status === 403) {
        handleError(view, error, 'readError');
        return;
      }
      view.savedPeriods = [];
      renderSavedPeriods(view);
      text(view.savedPeriodsStatus, ...words.savedPeriodsError);
    } finally {
      if (currentRequest()) {
        view.savedPeriodsRequest = null;
        updateSavedPeriodControls(view);
      }
    }
  }

  function updateButtons(view) {
    const busy = ['save', 'client', 'import', 'delete'].includes(view.mode);
    view.table.setAttribute('aria-busy', String(!!view.mode));
    view.year.disabled = busy || !view.clientsLoaded;
    if (view.month) view.month.disabled = view.year.disabled;
    if (view.client) {
      view.client.disabled = busy || !view.clients.length;
      view.name.disabled = view.addButton.disabled = busy || !view.clientsLoaded;
    }
    view.export.disabled = !view.record || !!view.mode;
    view.import.disabled = !view.record || !!view.mode || view.conflict || (hasClient(view) && !view.selection.clientId);
    view.newTable.disabled = !!view.mode || !view.clientsLoaded;
    view.edit.disabled = !view.record || !!view.mode;
    view.edit.hidden = view.editing;
    view.cancel.hidden = view.save.hidden = !view.editing;
    view.cancel.disabled = busy;
    view.save.disabled = !view.record || !!view.mode || !view.editing || !view.dirty || view.conflict;
    view.retry.disabled = !!view.mode;
    updateSavedPeriodControls(view);
    if (isCollections(view)) view.table.inert = busy;
    else view.table.querySelectorAll('input,textarea,select,button').forEach(field => { field.disabled = busy; });
  }

  function canLeave(view) {
    if (['save', 'client', 'delete'].includes(view.mode)) return false;
    return !hasChanges(view) || confirmAction(words.discard);
  }

  function confirmAction([ar, en]) {
    return window.confirm(window.MoshLanguage?.uiPlain(caption(ar, en)) ?? ar);
  }

  function hasChanges(view) {
    if (view.dirty && isCollections(view) && JSON.stringify(view.draft) === view.initial) {
      view.dirty = false;
      updateButtons(view);
    }
    return view.dirty;
  }

  function makeMetrics(view) {
    const bar = element('div', 'mosh-pubcal-metrics');
    view.metrics = {};
    for (const {key, target} of pairs) {
      const group = element('section', 'mosh-pubcal-metric');
      const label = text(element('strong'), ...words[key]);
      const input = element('input');
      Object.assign(input, {type: 'number', min: '0', max: '2147483647', step: '1', required: true});
      input.value = view.draft[target];
      input.addEventListener('input', () => {
        view.draft[target] = input.valueAsNumber;
        changed(view);
      });
      const published = element('output'), remaining = element('output');
      view.metrics[key] = {published, remaining, input};
      const metricLabel = (node, entry) => {
        const label = element('span', 'mosh-pubcal-summary-number');
        label.append(text(element('span'), ...entry), node);
        return label;
      };
      const goal = view.editing ? fieldLabel(input, ...words.target) : metricLabel(element('output'), words.target);
      if (!view.editing) goal.querySelector('output').value = numeric.format(view.draft[target]);
      group.append(label, goal,
        metricLabel(published, words.published), metricLabel(remaining, words.remaining));
      bar.append(group);
    }
    return bar;
  }

  function updateMetrics(view) {
    for (const {key, target} of pairs) {
      const done = count(view.draft.rows, key + 'Published');
      view.metrics[key].published.value = numeric.format(done);
      view.metrics[key].remaining.value = Number.isFinite(view.draft[target]) ? numeric.format(view.draft[target] - done) : '—';
    }
  }

  function changed(view) {
    if (!isCurrent(view) || !view.draft) return;
    view.dirty = isCollections(view) || JSON.stringify(view.draft) !== view.initial;
    if (!isReport(view)) updateMetrics(view);
    updateButtons(view);
  }

  function makeCalendar(view) {
    const scroll = element('div', 'mosh-pubcal-scroll');
    const table = element('table', 'mosh-pubcal-grid');
    table.setAttribute('aria-labelledby', pageId + '-title');
    const thead = element('thead'), header = element('tr');
    for (const word of columns) {
      const th = element('th');
      th.scope = 'col';
      if (Array.isArray(word)) text(th, ...word);
      else th.textContent = word;
      header.append(th);
    }
    thead.append(header);
    const body = element('tbody');
    for (const row of view.draft.rows) {
      const tr = element('tr');
      const number = element('th');
      number.scope = 'row';
      number.textContent = String(row.day);
      const date = element('td');
      const formatted = isoDay(view.record.year, view.record.month, row.day);
      date.dir = 'ltr';
      date.textContent = formatted;
      tr.append(number, date);
      for (const {key} of pairs) {
        for (const [part, label] of [['Text', words[key]], ['Published', words.published], ['Notes', words.notes]]) {
          const field = key + part, checkbox = part === 'Published';
          const cell = element('td', checkbox ? 'mosh-pubcal-check' : 'mosh-pubcal-text');
          tr.append(cell);
          if (!view.editing) {
            if (!checkbox) cell.textContent = row[field];
            else if (row[field]) {
              const published = element('span', 'mosh-pubcal-published');
              published.textContent = '✓';
              if (window.MoshLanguage) window.MoshLanguage.setAttribute(published, 'title', ...words.published);
              else published.title = words.published[0];
              cell.append(published);
            }
            continue;
          }
          const control = element(checkbox ? 'input' : 'textarea');
          if (checkbox) {
            control.type = 'checkbox';
            control.checked = row[field];
          } else {
            control.rows = 1;
            control.maxLength = 5000;
            control.value = row[field];
          }
          const ar = words[key][0] + ' · ' + label[0] + ' · ' + formatted;
          const en = words[key][1] + ' · ' + label[1] + ' · ' + formatted;
          if (window.MoshLanguage) window.MoshLanguage.setAttribute(control, 'aria-label', ar, en);
          else control.setAttribute('aria-label', ar);
          control.addEventListener('input', () => {
            row[field] = checkbox ? control.checked : control.value;
            changed(view);
          });
          cell.append(control);
        }
      }
      body.append(tr);
    }
    table.append(thead, body);
    scroll.append(table);
    return scroll;
  }

  function reportField(view, fields, key, label) {
    if (!view.editing) {
      const value = element('span', 'mosh-pubcal-report-value');
      if (key === 'publishDate' && fields[key]) {
        const [year, month, day] = fields[key].split('-');
        value.dir = 'ltr';
        value.textContent = Number(day) + '/' + Number(month) + '/' + year;
      } else {
        value.textContent = fields[key];
      }
      return value;
    }
    const {year, month} = view.selection;
    const days = daysInMonth(year, month);
    const options = key === 'day' ? Array.from({length: days}, (_, index) => String(index + 1))
      : key === 'postType1' || key === 'postType2' ? postTypes : null;
    const number = key.endsWith('Count');
    const input = element(options ? 'select' : key === 'page' || key === 'notes' ? 'textarea' : 'input');
    if (options) {
      for (const value of ['', ...options]) {
        const option = element('option');
        option.value = value;
        option.textContent = value || '—';
        input.append(option);
      }
    } else if (key === 'date' || key === 'publishDate') {
      Object.assign(input, {type: 'date', min: key === 'date' ? '0001-01-01' : isoDay(year, month, 1),
        max: key === 'date' ? '9999-12-31' : isoDay(year, month, days)});
    } else if (number) {
      Object.assign(input, {type: 'number', min: '0', max: '2147483647', step: '1', required: true});
    } else {
      input.maxLength = reportLengths[key];
    }
    input.value = fields[key];
    if (key === 'page' || key === 'notes') input.rows = 1;
    input.dir = options || input.type === 'date' || number ? 'ltr' : 'auto';
    if (window.MoshLanguage) window.MoshLanguage.setAttribute(input, 'aria-label', ...label);
    else input.setAttribute('aria-label', label[0]);
    input.addEventListener(options ? 'change' : 'input', () => {
      fields[key] = number ? input.valueAsNumber : input.value;
      changed(view);
    });
    return input;
  }

  function makeWorksheetHeader(view, head, layout) {
    for (const {className, cells} of layout) {
      const row = element('tr', className);
      for (const [index, [field, span]] of cells.entries()) {
        const cell = element(Array.isArray(field) || field === 'brand' || field === 'clientName' ? 'th' : 'td');
        cell.colSpan = span + Number(view.editing && index === cells.length - 1);
        if (Array.isArray(field)) {
          text(cell, ...field);
        } else if (field === 'brand') {
          cell.className = 'mosh-pubcal-publication-brand';
          const logo = document.querySelector('#appLogo.r35-image-logo img');
          if (logo) {
            const image = element('img');
            image.src = logo.src;
            image.alt = logo.alt || publicationBrandName();
            cell.append(image);
          } else {
            cell.textContent = publicationBrandName();
          }
        } else if (field === 'month') {
          cell.textContent = String(view.selection.month);
        } else if (field === 'clientName') {
          cell.textContent = view.record.client.name;
        } else if (field) {
          cell.append(reportField(view, view.draft, field, reportHeaderInputs[field]));
        }
        row.append(cell);
      }
      head.append(row);
    }
  }

  function makeWorksheetColumns(widths, editing) {
    const group = element('colgroup');
    for (const width of editing ? [...widths.map(width => width * .94), 6] : widths) {
      const column = element('col');
      column.setAttribute('style', 'width:' + width + '%');
      group.append(column);
    }
    return group;
  }

  function makeMonthlyReport(view) {
    const report = element('div', 'mosh-pubcal-report');
    const daily = view.kind === 'publication';
    const layout = worksheetHeader(view);
    if (!layout) report.append(fieldLabel(reportField(view, view.draft, 'link', reportLink), ...reportLink));
    const scroll = element('div', 'mosh-pubcal-scroll');
    const table = element('table', 'mosh-pubcal-grid');
    if (layout) {
      table.classList.add('mosh-pubcal-publication');
      table.dir = 'rtl';
      scroll.dir = 'rtl';
      table.append(makeWorksheetColumns(daily ? publicationWidths : clientPromotionWidths, view.editing));
    }
    table.setAttribute('aria-labelledby', pageId + '-title');
    const head = element('thead'), header = element('tr'), body = element('tbody');
    const labels = view.report.fields.map(([, ar, en]) => [ar, en]);
    if (layout) {
      makeWorksheetHeader(view, head, layout);
      header.className = 'mosh-pubcal-publication-columns';
    }
    if (!daily) labels.unshift(['م', '#']);
    for (const label of labels) {
      const cell = text(element('th'), ...label);
      cell.scope = 'col';
      header.append(cell);
    }
    if (view.editing) {
      const cell = text(element('th'), 'إجراء', 'Action');
      cell.scope = 'col';
      header.append(cell);
    }
    head.append(header);
    for (const [index, row] of view.draft.rows.entries()) {
      const line = element('tr');
      if (!daily) {
        const number = element('th');
        number.scope = 'row';
        number.textContent = String(index + 1);
        line.append(number);
      }
      for (const [key, ar, en] of view.report.fields) {
        const cell = element('td');
        cell.append(reportField(view, row, key, [(key === 'manager' ? 'المسؤول' : ar) + ' · ' + (index + 1), en + ' · ' + (index + 1)]));
        line.append(cell);
      }
      if (view.editing) {
        const actions = element('td');
        const remove = button('إزالة السطر', 'Remove Row');
        remove.addEventListener('click', () => {
          view.draft.rows.splice(index, 1);
          renderRecord(view);
          changed(view);
        });
        actions.append(remove);
        line.append(actions);
      }
      body.append(line);
    }
    table.append(head, body);
    scroll.append(table);
    report.append(scroll);
    if (view.editing && view.draft.rows.length < reportRowLimit) {
      const addRow = button('إضافة سطر', 'Add Row');
      addRow.addEventListener('click', () => {
        view.draft.rows.push(emptyReportRow(view));
        renderRecord(view);
        changed(view);
        view.table.querySelector('tbody').children[view.draft.rows.length - 1]?.querySelector('input')?.focus();
      });
      report.append(addRow);
    }
    if (!layout) report.append(fieldLabel(reportField(view, view.draft, 'balance', reportBalance), ...reportBalance));
    return report;
  }

  function applyRecord(view, record, editing = false) {
    if (isCollections(view)) {
      const {year} = view.selection;
      if (Number(record?.year) !== year || !Number.isInteger(record.version)
        || !Array.isArray(record.rows) || !Array.isArray(record.cards)) throw new Error('Invalid sponsored collections response');
      view.record = {year, version: record.version};
      view.draft = {rows: record.rows, cards: record.cards};
    } else if (isReport(view)) {
      const {year, month, clientId} = view.selection;
      if (Number(record?.year) !== year || Number(record?.month) !== month || !Number.isInteger(record.version)
        || !Array.isArray(record.rows)) throw new Error('Invalid promotion report response');
      if (hasClient(view) && (String(record.client?.id) !== clientId || typeof record.client?.name !== 'string')) {
        throw new Error('Invalid promotion report client');
      }
      const daily = view.kind === 'publication';
      const rows = (record.version === 0 || record.deleted) && !record.rows.length
        ? Array.from({length: daily ? 18 : 11}, () => emptyReportRow(view))
        : record.rows.map(row => Object.fromEntries(view.report.fields.map(([key]) => [key, String(row?.[key] ?? '')])));
      view.record = {year, month, version: record.version, client: record.client, deleted: record.deleted === true};
      if (daily) {
        view.draft = {
          publishDate: String(record.publishDate ?? ''),
          managerCount: Number(record.managerCount ?? 0),
          pageCount: Number(record.pageCount ?? 0),
          storyCount: Number(record.storyCount ?? 0),
          rows,
        };
      } else if (hasClient(view)) {
        view.draft = {
          publishDate: String(record.publishDate ?? ''),
          packageNote: String(record.packageNote ?? ''),
          rows,
        };
      } else {
        view.draft = {link: String(record.link ?? ''), balance: String(record.balance ?? ''), rows};
      }
    } else {
      view.record = normalizeRecord(record, view.selection);
      view.record.deleted = record.deleted === true;
      const {postsTarget, reelsTarget, rows} = view.record;
      view.draft = {postsTarget, reelsTarget, rows};
    }
    view.initial = JSON.stringify(view.draft);
    view.dirty = false;
    view.editing = editing;
    view.conflict = false;
    view.saveAttempt = null;
    renderRecord(view);
  }

  function renderRecord(view) {
    if (isCollections(view)) {
      view.table.replaceChildren(window.MoshSponsoredCollections.render(view, () => changed(view),
        () => typeof state === 'undefined' ? [] : state.customers ?? []));
      return;
    }
    if (isReport(view)) {
      view.table.replaceChildren(makeMonthlyReport(view));
      return;
    }
    view.table.replaceChildren(makeMetrics(view), makeCalendar(view));
    updateMetrics(view);
  }

  function startRead(view) {
    view.request?.abort();
    const request = new AbortController();
    view.request = request;
    view.mode = 'load';
    setStatus(view, 'load');
    updateButtons(view);
    return request;
  }

  function clearRecord(view) {
    view.record = null;
    view.draft = null;
    view.dirty = false;
    view.editing = false;
    view.conflict = false;
    view.saveAttempt = null;
    view.table.replaceChildren();
  }

  async function loadClients(view) {
    const request = startRead(view);
    try {
      const data = await api().request(endpoint + '/clients', {cache: 'no-store', signal: request.signal});
      if (!isCurrent(view, request)) return;
      if (!Array.isArray(data?.clients)) throw new Error('Invalid calendar clients response');
      view.clients = data.clients;
      view.clientsLoaded = true;
      if (!view.clients.some(client => String(client.id) === view.selection.clientId)) {
        view.selection.clientId = String(view.clients[0]?.id ?? '');
      }
      view.add.open = !view.clients.length;
      selectClients(view);
      await loadRecord(view);
    } catch (error) {
      if (isCurrent(view, request)) handleError(view, error, 'readError');
    } finally {
      if (isCurrent(view, request)) {
        view.mode = '';
        updateButtons(view);
      }
    }
  }

  function recordUrl(view) {
    const {year, month, clientId} = view.selection;
    if (isCollections(view)) return endpoint + '/' + view.report.path + '/' + year;
    const parts = isReport(view) ? [endpoint, view.report.path, year, month] : [endpoint, year, month];
    if (hasClient(view)) parts.push(encodeURIComponent(clientId));
    return parts.join('/');
  }

  async function loadRecord(view, openNewPeriod = false) {
    setMonthTitle(view.heading, view.kind === 'selaCollections' ? defaultPeriod().month : view.selection.month, view.kind);
    clearRecord(view);
    if (hasClient(view) && !view.selection.clientId) {
      const {year, month} = view.selection;
      applyRecord(view, {
        year, month, daysInMonth: daysInMonth(year, month), version: 0,
        client: {id: '', name: ''}, postsTarget: 0, reelsTarget: 0, rows: [],
      });
      view.mode = '';
      setStatus(view, 'empty');
      updateButtons(view);
      return;
    }
    const request = startRead(view);
    try {
      const options = {cache: 'no-store', signal: request.signal};
      const catalog = isCollections(view)
        ? api().request(endpoint + '/clients', {...options, timeoutMs: 5000}).catch(() => null)
        : null;
      const [record, data] = await Promise.all([api().request(recordUrl(view), options), catalog]);
      if (!isCurrent(view, request)) return;
      if (Array.isArray(data?.clients)) view.clients = data.clients;
      let existingPeriod = record?.version > 0 && !record.deleted;
      if (openNewPeriod && isCollections(view)) {
        const {year, month} = view.selection;
        const prefix = isoDay(year, month, 1).slice(0, 7);
        existingPeriod = (Array.isArray(record?.rows) && record.rows.some(row => row.date?.startsWith(prefix)))
          || (Array.isArray(record?.cards) && record.cards.some(card => card.month === month));
      }
      applyRecord(view, record, openNewPeriod && !existingPeriod);
      setStatus(view, openNewPeriod ? existingPeriod ? 'openExisting' : 'newPeriod' : null);
    } catch (error) {
      if (isCurrent(view, request)) handleError(view, error, 'readError');
    } finally {
      if (isCurrent(view, request)) {
        view.mode = '';
        updateButtons(view);
      }
    }
  }

  function changePeriod(view) {
    if (!isCurrent(view)) return;
    const year = view.year.valueAsNumber;
    const month = view.month ? Number(view.month.value) : view.selection.month;
    const clientId = view.client?.value ?? '';
    if (!view.year.checkValidity() || !Number.isInteger(year)) {
      showSelection(view);
      setStatus(view, 'invalidYear', true);
      return;
    }
    if (year === view.selection.year && month === view.selection.month && clientId === view.selection.clientId) return;
    if (!canLeave(view)) {
      showSelection(view);
      return;
    }
    view.selection = {year, month, clientId};
    void loadRecord(view);
  }

  async function addClient(view) {
    if (!isCurrent(view) || !canLeave(view)) return;
    const name = view.name.value.trim();
    if (!name) return;
    const requestId = writeOperation(view, 'clientAttempt', {name});
    view.request?.abort();
    const request = new AbortController();
    view.request = request;
    view.mode = 'client';
    setStatus(view, 'save');
    updateButtons(view);
    try {
      const client = await api().request(endpoint + '/clients', {method: 'POST', signal: request.signal, body: {name, requestId}});
      if (!isCurrent(view, request)) return;
      if (!client?.id || typeof client.name !== 'string') throw new Error('Invalid created client response');
      if (!view.clients.some(row => String(row.id) === String(client.id))) view.clients.push(client);
      view.clientAttempt = null;
      view.name.value = '';
      view.add.open = false;
      view.selection.clientId = String(client.id);
      selectClients(view);
      await loadRecord(view);
    } catch (error) {
      if (isCurrent(view, request)) handleError(view, error, error?.status === 409 ? 'duplicateClient' : 'newClientError');
    } finally {
      if (isCurrent(view, request)) {
        view.mode = '';
        updateButtons(view);
      }
    }
  }

  function validRecord(view) {
    if (isCollections(view)) return window.MoshSponsoredCollections.validate(view);
    if (isReport(view)) {
      const invalid = Array.from(view.table.querySelectorAll('input'))
        .find(field => ['date', 'number'].includes(field.type) && !field.checkValidity());
      if (!invalid) return true;
      setStatus(view, invalid.type === 'date' ? 'invalidDate' : 'invalidTarget', true);
      invalid.focus();
      return false;
    }
    for (const {key} of pairs) {
      if (!view.metrics[key].input.checkValidity()) {
        setStatus(view, 'invalidTarget', true);
        view.metrics[key].input.focus();
        return false;
      }
    }
    return true;
  }

  async function saveRecord(view) {
    if (!isCurrent(view) || !view.record || view.mode || !view.editing || !hasChanges(view) || view.conflict || !validRecord(view)) return;
    const body = {version: view.record.version, ...view.draft};
    const requestId = writeOperation(view, 'saveAttempt', body);
    const request = new AbortController();
    view.request = request;
    view.mode = 'save';
    setStatus(view, 'save');
    updateButtons(view);
    try {
      const record = await api().request(recordUrl(view), {
        method: 'PUT', signal: request.signal, body: {...body, requestId},
      });
      if (!isCurrent(view, request)) return;
      applyRecord(view, record);
      setStatus(view, 'success');
      void loadSavedPeriods(view);
      if (!isReport(view) && sidebar?.menu.open) void loadSidebarTables(sidebar, true);
    } catch (error) {
      if (!isCurrent(view, request)) return;
      if (error?.status === 409) view.conflict = true;
      handleError(view, error, view.conflict ? 'stale' : 'writeError');
    } finally {
      if (isCurrent(view, request)) {
        view.mode = '';
        updateButtons(view);
      }
    }
  }

  async function deleteSavedPeriod(view) {
    if (!isCurrent(view) || view.deleteTable.disabled) return;
    const saved = selectedSavedPeriod(view);
    if (!saved) return;
    const [ar, en] = reportTitle(saved.kind);
    const date = isoDay(saved.year, saved.month, 1).slice(0, 7);
    const name = saved.name ? ' · ' + saved.name : '';
    const unsaved = hasChanges(view);
    if (!confirmAction([
      `حذف جدول «${ar}» للفترة ${date}${name}؟${unsaved ? ' سيتم تجاهل التعديلات غير المحفوظة أيضاً.' : ''}`,
      `Delete ${en} for ${date}${name}?${unsaved ? ' Unsaved edits will also be discarded.' : ''}`,
    ])) return;

    const body = {kind: saved.kind, year: saved.year, month: saved.month, version: saved.version};
    if (saved.clientId) body.clientId = saved.clientId;
    const requestId = writeOperation(view, 'deleteAttempt', body);
    view.request?.abort();
    const request = new AbortController();
    view.request = request;
    view.mode = 'delete';
    setStatus(view, 'deleting');
    updateButtons(view);
    let deleted = false;
    try {
      const result = await api().request(savedPeriodsUrl, {method: 'DELETE', signal: request.signal, body: {...body, requestId}});
      if (!isCurrent(view, request)) return;
      if (result?.deleted !== true) throw new Error('Deletion not confirmed');
      deleted = true;
      view.deleteAttempt = null;
      view.savedPeriods = view.savedPeriods.filter(period => savedPeriodKey(period) !== savedPeriodKey(saved));
      renderSavedPeriods(view);
    } catch (error) {
      if (!isCurrent(view, request)) return;
      handleError(view, error, error?.status === 409 ? 'stale' : 'deleteError');
      if (error?.status === 409) void loadSavedPeriods(view);
    } finally {
      if (isCurrent(view, request)) {
        view.mode = '';
        updateButtons(view);
      }
    }
    if (!deleted || !isCurrent(view, request)) return;
    if (!isReport(view) && sidebar?.menu.open) void loadSidebarTables(sidebar, true);
    const refresh = loadRecord(view);
    const refreshRequest = view.request;
    void loadSavedPeriods(view);
    await refresh;
    if (isCurrent(view, refreshRequest) && view.record) setStatus(view, 'deleteSuccess');
  }

  function makeExcelFile(view) {
    const file = element('input');
    file.id = 'moshPubCalExcelFile';
    Object.assign(file, {type: 'file', accept: '.xlsx', hidden: true});
    file.addEventListener('change', () => {
      const selected = file.files?.[0];
      file.value = '';
      if (selected) void importWorkbook(view, selected);
    });
    return file;
  }

  async function importWorkbook(view, file) {
    if (!isCurrent(view) || !view.record || view.mode || view.conflict
      || (hasClient(view) && !view.selection.clientId) || !canLeave(view)) return;
    view.request?.abort();
    const request = new AbortController();
    view.request = request;
    view.mode = 'import';
    setStatus(view, 'importLoading');
    updateButtons(view);
    try {
      const workbook = await window.MoshXlsxImport.read(file);
      if (!isCurrent(view, request)) return;
      const imported = window.MoshPublishingImport.parse(workbook, {
        kind: view.kind, selection: view.selection, clientName: view.record.client?.name,
      });
      const original = JSON.parse(view.initial);
      let draft = imported.draft;
      let rows = imported.rowCount;
      if (isCollections(view)) {
        const merged = window.MoshPublishingImport.mergeCollections(original, draft);
        if (merged.replacedCards && !confirmAction(words.replaceCards)) {
          setStatus(view, null);
          return;
        }
        const months = new Set(draft.rows.map(row => Number(row.date.slice(5, 7))));
        for (const card of draft.cards) months.add(card.month);
        if (months.size) view.ledgerPeriod = {months: [...months]};
        draft = merged.draft;
        rows = merged.addedRows;
      } else if (view.record.version > 0 && !view.record.deleted && JSON.stringify(original) !== JSON.stringify(draft)
        && !confirmAction(words.replacePeriod)) {
        setStatus(view, null);
        return;
      }

      view.draft = draft;
      view.editing = true;
      renderRecord(view);
      changed(view);
      const dirty = hasChanges(view);
      const skipped = imported.skippedRows ?? 0;
      setStatus(view, null);
      text(view.status,
        `تم استيراد ${rows} سطر.${skipped ? ` تم تجاوز ${skipped} سطر بلا تاريخ صالح أو خارج السنة.` : ''} ${dirty ? 'راجع الجدول ثم اضغط «حفظ الجدول».' : 'لا توجد تغييرات جديدة للحفظ.'}`,
        `Imported ${rows} rows.${skipped ? ` Skipped ${skipped} rows without a valid date or outside the year.` : ''} ${dirty ? 'Review the table and save.' : 'There are no new changes to save.'}`);
    } catch (error) {
      if (!isCurrent(view, request)) return;
      if (error?.english) {
        setStatus(view, null, true);
        text(view.status, error.message, error.english);
      } else {
        setStatus(view, ['workbookTooLarge', 'unsupportedBrowser'].includes(error?.code) ? error.code : 'invalidWorkbook', true);
      }
    } finally {
      if (isCurrent(view, request)) {
        view.mode = '';
        updateButtons(view);
      }
    }
  }

  function download(view) {
    if (!isCurrent(view) || !view.record || view.mode || !validRecord(view)) return;
    const report = isReport(view);
    const lang = english() ? 1 : 0;
    let workbook;
    try {
      const layout = isCollections(view) ? sponsoredWorkbook(view, lang)
        : report ? reportWorkbook(view, lang) : packagesWorkbook(view, lang);
      workbook = window.MoshXlsx.createWorkbook(layout);
    } catch (error) {
      setStatus(view, 'exportError', true);
      return;
    }
    const url = URL.createObjectURL(workbook);
    const link = element('a');
    const period = isCollections(view) ? String(view.record.year) : isoDay(view.record.year, view.record.month, 1).slice(0, 7);
    const name = hasClient(view) ? view.record.client.name.replace(/[\\/:*?"<>|\p{Cc}]/gu, '-').slice(0, 100) : '';
    link.href = url;
    const file = view.kind === 'selaCollections' ? titlesForMonth(defaultPeriod().month, view.kind)[lang]
      : (report ? view.report.file : 'publishing') + '-' + period + (name ? '-' + name : '');
    link.download = file + '.xlsx';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  function mount(selection, app, kind, focusLedgerMonth) {
    reset();
    const page = element('section');
    page.id = pageId;
    const heading = element('h2');
    heading.id = pageId + '-title';
    heading.tabIndex = -1;
    page.setAttribute('aria-labelledby', heading.id);
    const view = current = {
      owner: ownerId(), app, page, heading, selection, kind, report: reports[kind], clients: [],
      mode: '', request: null, dirty: false, conflict: false, record: null, savedPeriods: [], directoryKind: kind,
    };
    if (focusLedgerMonth && isCollections(view)) view.ledgerPeriod = {months: [selection.month]};
    view.clientsLoaded = !hasClient(view);
    setMonthTitle(heading, kind === 'selaCollections' ? defaultPeriod().month : selection.month, kind);
    const header = element('header', 'mosh-pubcal-header');
    const back = button('رجوع للمهام', 'Back to Tasks');
    back.hidden = window.MoshAuth37?.canModule?.('social', 'running') === false;
    back.addEventListener('click', () => {
      if (!isCurrent(view) || !leave()) return;
      window.openProductiveRunningTasksPage?.('social');
    });
    header.append(heading, makeActions(view), back);
    view.table = element('div', 'mosh-pubcal-content');
    view.status = element('p', 'mosh-pubcal-status');
    view.status.setAttribute('role', 'status');
    page.dir = english() ? 'ltr' : 'rtl';
    view.file = makeExcelFile(view);
    page.append(header, makeControls(view), makePeriodForm(view), view.file, view.status);
    if (!isReport(view)) {
      view.promotionCards = window.MoshPackagePromotionCards?.create({
        getClients: () => view.clients,
        isCurrent: () => isCurrent(view),
      });
      if (view.promotionCards) page.append(view.promotionCards.element);
    }
    page.append(view.table, makeSavedPeriodControls(view));
    window.MoshInstagram28?.leave?.();
    app.classList.add('mosh-pubcal-active');
    app.append(page);
    heading.focus();
    updateButtons(view);
    if (hasClient(view)) void loadClients(view);
    else void loadRecord(view);
    void loadSavedPeriods(view);
    return true;
  }

  function open(selection, kind = 'calendar', focusLedgerMonth = false) {
    if (!available()) return false;
    if (current && isCurrent(current)) {
      if (current.kind === kind && (!selection || Object.keys(selection).every(key => selection[key] === current.selection[key]))) return true;
      if (!canLeave(current)) return false;
      const other = kind === 'clientPromotion' ? 'calendar' : kind === 'calendar' ? 'clientPromotion' : '';
      if (!selection && current.kind === other) selection = {...current.selection};
    }
    const request = pending = {owner: ownerId()};
    const enter = result => {
      if (pending !== request) return false;
      pending = null;
      const app = socialApp();
      if (result === false || !active(app) || !available() || ownerId() !== request.owner) return false;
      return mount(selection ?? {...defaultPeriod(), clientId: ''}, app, kind, focusLedgerMonth);
    };
    if (active(socialApp())) return enter();
    const link = document.querySelector('#appSidebar .nav a[href="?section=social"]');
    const result = window.goApp?.('social', link);
    return typeof result?.then === 'function' ? result.then(enter, () => enter(false)) : enter(result);
  }

  for (const action of ['goApp', 'goMainMenu']) {
    const navigate = window[action];
    if (typeof navigate !== 'function') continue;
    window[action] = function (...args) {
      if (!leave()) return false;
      if (action !== 'goApp' || args[0] !== 'social') pending = null;
      return navigate.apply(this, args);
    };
  }
  document.addEventListener('mosh:section-enter', event => {
    reset();
    if (event.detail?.app !== 'social') pending = null;
  });
  document.addEventListener('click', event => {
    const target = event.target.closest?.(
      '#socialDistributionTab, #socialRunningTab, #socialHubTab, #m15Tabs_social [data-mode]'
    );
    if (!current || !target || leave()) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  window.addEventListener('beforeunload', event => {
    if (current?.dirty && isCurrent(current) && hasChanges(current)) {
      event.preventDefault();
      event.returnValue = '';
    }
  });

  for (const event of ['mosh:ui-ready', 'mosh:page-mounted', 'mosh:permissions-applied', 'mosh:refreshed']) {
    document.addEventListener(event, syncEntry);
  }
  window.addEventListener('focus', syncEntry);
  window.setInterval(syncEntry, 60000);
  for (const event of ['mosh:logout-complete', 'mosh:session-expired']) {
    document.addEventListener(event, () => {
      accessDeniedOwner = '';
      pending = null;
      reset();
      removeSidebar();
      const entry = document.getElementById(buttonId);
      entry?.remove();
    });
  }
  document.addEventListener('mosh:interface-language', () => {
    if (!current || !isCurrent(current)) return;
    current.page.dir = english() ? 'ltr' : 'rtl';
    selectMonths(current);
    renderSavedPeriods(current);
  });
  window.MoshPublishingCalendar = {mountSidebar};
  syncEntry();
})();
