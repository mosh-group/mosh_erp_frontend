(function () {
  'use strict';

  const sections = ['montage', 'Video & Photographic', 'Designing'];
  const months = ['January', 'February', 'Mar', 'April', 'May', 'June', 'july', 'August',
    'September', 'October', 'Novmber', 'December'];
  const monthTitles = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
    'September', 'October', 'November', 'December'];
  const field = (key, label, type = 'text', options) => ({key, label, type, options});
  const calc = (key, label) => field(key, label, 'calculated');
  const client = field('client', 'Client');
  const taskFields = [
    calc('index', '#'),
    field('deliveryDate', 'Delivery Date', 'date'),
    field('employee', 'EMP Name'),
    field('client', 'Client Name'),
    field('section', 'Section', 'text', sections),
    field('taskNumber', 'Task NO'),
    field('notes', 'ملاحظات / تحديات ومواجهات وأسباب التاخير و الإعادة'),
  ];
  const monthBase = [
    client,
    field('reelTarget', 'ريلات العميل', 'number'),
    field('postTarget', 'بوستات', 'number'),
    field('postTaskNumbers', 'رقم المهمات البوستات'),
    field('reelTaskNumbers', 'رقم المهمات الريل'),
    field('accountManager', 'اكاونت مينجر'),
    field('photography', 'قسم تصوير'),
    field('editing', 'قسم المونتاج'),
    field('art', 'الإدارة الفنية'),
    field('ready', 'جاهز للنشر'),
    field('reelPublished', 'تم النشر  ريل'),
    field('postPublished', 'تم النشر بوست'),
    calc('reelsRemaining', 'الباقي من ريلات العميل العميل'),
    calc('postsRemaining', 'الباقي من بوستات العميل'),
  ];
  const extraFields = [
    field('photographer', 'المصورين'),
    field('extra', 'Extra'),
    calc('extraCount', 'Extra Count'),
  ];
  const bundleHeaders = ['#', 'Client Name', 'Reels Count', 'Posts Count', 'remain Reels', 'Remain Posts',
    'Achived Reels', 'Achived POST', 'Over All', 'Extra'];
  const totalHeaders = ['Section', 'EMP Name', 'Count of Task NO'];
  const labels = fields => fields.filter(Boolean).map(column => column.label);
  const isLegacy = month => month >= 3 && month <= 5;
  const tidy = value => String(value ?? '').trim();
  const present = value => tidy(value) !== '';
  const normalize = value => tidy(value).normalize('NFKC').replace(/[\s\u200e\u200f]+/gu, ' ').toLowerCase();
  const decimalText = value => tidy(value)
    .replace(/[٠-٩]/gu, digit => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/[۰-۹]/gu, digit => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/٫/gu, '.').replace(/[٬,]/gu, '');
  const amount = value => Number(decimalText(value)) || 0;
  const percent = value => (Math.round(value * 10000) / 100) + '%';

  function companyFields(month) {
    if (isLegacy(month)) {
      return [
        client,
        field('bundleTarget', 'باقة العميل', 'number'),
        field('taskNumbers', 'رقم المهمات المطلوبة'),
        field('preparation', 'قسم الاعداد'),
        ...(month === 5 ? [field('art', 'الإدارة الفنية')] : []),
        ...(month >= 4 ? [field('accountManager', 'اكاونت مينجر')] : []),
        ...monthBase.slice(6, 8),
        field('clientReview', 'تشيك مع العميل'),
        monthBase[9],
        field('published', 'تم النشر'),
        calc('bundleRemaining', 'الباقي من باقات العميل'),
        ...(month === 5 ? [field('postTaskNumbers', 'تاسكات البوستات'), field('postPublished', 'تم النشر')] : []),
      ];
    }
    if (month === 6) return monthBase;
    return [...monthBase, ...Array(month === 7 || month === 8 ? 1 : 4).fill(null), ...extraFields];
  }

  function sheetFields(kind, month) {
    return kind === 'tasks' ? taskFields : kind === 'companies' ? companyFields(Number(month)) : [];
  }

  function inputColumns(kind, month) {
    return sheetFields(kind, month).filter(column => column && column.type !== 'calculated');
  }

  function columns(kind, month) {
    if (kind === 'total') return totalHeaders;
    if (kind === 'bundles') return bundleHeaders;
    return labels(sheetFields(kind, month));
  }

  function records(kind, rawRows, month) {
    const fields = inputColumns(kind, month);
    return (rawRows ?? []).map(row => Object.fromEntries(fields.map(({key}, index) => [key, row[index] ?? ''])));
  }

  function companyGroups(items) {
    const groups = [];
    for (const [index, item] of items.entries()) {
      if (!groups.length || [item.client, item.bundleTarget, item.reelTarget, item.postTarget].some(present)) {
        groups.push({start: index, entries: []});
      }
      groups[groups.length - 1].entries.push(item);
    }
    return groups;
  }

  function companyCounts(group, legacy) {
    const first = group.entries[0];
    const count = key => group.entries.reduce((sum, item) => sum + Number(present(item[key])), 0);
    if (legacy) return {bundleRemaining: amount(first.bundleTarget) - count('published')};
    return {
      reelsRemaining: amount(first.reelTarget) - count('reelPublished'),
      postsRemaining: amount(first.postTarget) - count('postPublished'),
      extraCount: count('extra'),
    };
  }

  function monthRecords(rawRows, month) {
    const fields = companyFields(month);
    const result = [];
    for (const group of companyGroups(records('companies', rawRows, month))) {
      const count = companyCounts(group, isLegacy(month));
      for (const [index, item] of group.entries.entries()) {
        result.push(fields.map(column => !column ? '' :
          column.type === 'calculated' ? (index ? '' : count[column.key]) : item[column.key]));
      }
    }
    return result;
  }

  function monthlyBundles(rawRows, month) {
    if (isLegacy(month)) return [];
    const entries = companyGroups(records('companies', rawRows, month));
    return entries.filter(group => present(group.entries[0].client)).map((group, index) => {
      const first = group.entries[0];
      const {reelsRemaining, postsRemaining, extraCount} = companyCounts(group, false);
      const reels = amount(first.reelTarget), posts = amount(first.postTarget);
      const reelRate = reels ? 1 - reelsRemaining / reels : 0;
      const postRate = posts ? 1 - postsRemaining / posts : 0;
      const extra = extraCount * 0.1;
      return [index + 1, first.client, reels, posts, reelsRemaining, postsRemaining, reelRate, postRate,
        (reelRate + postRate) / (reels && posts ? 2 : 1) + extra, extra];
    });
  }

  function taskTotals(rawRows) {
    const counts = new Map(sections.map(name => [normalize(name), new Map()]));
    for (const item of records('tasks', rawRows)) {
      const totals = counts.get(normalize(item.section));
      if (!totals || !present(item.taskNumber)) continue;
      const employee = tidy(item.employee);
      totals.set(employee, (totals.get(employee) ?? 0) + 1);
    }
    return sections.flatMap(section => Array.from(counts.get(normalize(section)).entries())
      .sort(([a],[b]) => a.localeCompare(b))
      .map(([employee, count]) => [section, employee, count]));
  }

  function rows(kind, rawRows, {month} = {}) {
    month = Number(month);
    if (kind === 'total') return taskTotals(rawRows);
    if (kind === 'bundles') return monthlyBundles(rawRows, month).map(entry => entry.map((cell, index) => index >= 6 ? percent(cell) : cell));
    if (kind === 'tasks') return records('tasks', rawRows).map((entry, index) => [index + 1, ...taskFields.slice(1).map(column => entry[column.key])]);
    if (kind === 'companies') {
      const fields = companyFields(month);
      return monthRecords(rawRows, month).map(row => row.filter((_, index) => fields[index]));
    }
    return [];
  }

  function headerSpec(kind, month) {
    const fields = sheetFields(kind, month);
    const headings = fields.map(column => column?.label ?? '');
    if (kind === 'tasks') {
      return {headers: [...Array.from({length: 14}, () => ({cells: []})), {style: 'header', cells: headings}], merges: []};
    }
    if (!isLegacy(month)) return {headers: [{style: 'header', height: 36.75, cells: headings}], merges: []};

    const leading = month === 3 ? [{style: 'header', cells: fields.map((_, index) => 'Column' + (index + 1))}] : [];
    const departmentRow = leading.length + 1;
    const split = month === 5 ? 2 : 0;
    const headers = [
      ...leading,
      {style: 'header', cells: ['Department', '', ...headings.slice(2, headings.length - split)]},
      {style: 'header', cells: [...headings.slice(0, 2), ...Array(headings.length - split - 2).fill(''),
        ...headings.slice(headings.length - split)]},
    ];
    const merges = month === 3 ? [] : headings.slice(2, headings.length - split)
      .map((_, index) => range(index + 2, departmentRow, departmentRow + 1));
    return {headers, merges};
  }

  function importProblem(message, english) {
    return Object.assign(new Error(message), {english});
  }

  function isoDate(value, date1904) {
    let iso;
    if (typeof value === 'number') iso = window.MoshXlsxImport.date(value, date1904);
    else {
      const source = decimalText(value);
      const leadingYear = source.match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})$/);
      const trailingYear = source.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
      const parts = leadingYear?.slice(1) ?? trailingYear?.slice(1).reverse();
      if (parts) iso = parts.map(part => part.padStart(2, '0')).join('-');
    }
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
    const date = new Date(iso + 'T00:00:00Z');
    return Number.isFinite(+date) && date.toISOString().slice(0, 10) === iso ? iso : '';
  }

  function importedValue(value, column, date1904) {
    if (!present(value)) return '';
    // Keep an unrecognizable legacy date as text so the employee can correct it.
    if (column.type === 'date') return isoDate(value, date1904) || String(value);
    if (column.type === 'number') {
      const decoded = decimalText(value);
      if (!/^\d+$/.test(decoded) || !Number.isSafeInteger(Number(decoded))) {
        throw importProblem('في عدد غير صالح بملف Excel.', 'The Excel file contains an invalid target count.');
      }
      return String(Number(decoded));
    }
    return String(value);
  }

  function findRows(sheet, kind, month) {
    const fields = sheetFields(kind, month);
    const expected = fields.flatMap((column, index) => column ? [[index, normalize(column.label)]] : []);
    for (let bottom = 0; bottom < Math.min(sheet.rows.length, 50); bottom++) {
      const row = sheet.rows[bottom] ?? [];
      const previous = isLegacy(month) && kind === 'companies' && bottom > 0 ? (sheet.rows[bottom - 1] ?? []) : [];
      const at = expected.every(([position, label]) => normalize(row[position] ?? previous[position]) === label);
      if (at) return sheet.rows.slice(bottom + 1);
    }
    return null;
  }

  async function importFile(file, kind, month) {
    month = Number(month);
    if (!['tasks', 'companies'].includes(kind)) {
      throw importProblem('هذا الجدول يُحسب من بيانات المتابعة.', 'This table is calculated from the follow-up data.');
    }
    const workbook = await window.MoshXlsxImport.read(file, {includeHidden: true});
    const names = kind === 'tasks' ? ['Task followup'] : [months[month - 1], monthTitles[month - 1]];
    const matching = workbook.sheets.filter(sheet => names.some(name => normalize(name) === normalize(sheet.name)));
    const candidates = matching.length ? matching : workbook.sheets.length === 1 ? workbook.sheets : [];
    const values = candidates.map(sheet => findRows(sheet, kind, month)).find(Boolean);
    if (!values) throw importProblem('عناوين ملف Excel ما بتطابق الجدول المحدد.', 'The Excel headers do not match the selected table.');

    const fields = sheetFields(kind, month);
    const input = values.filter(Boolean).map(row => fields.flatMap((column, index) =>
      column && column.type !== 'calculated' ? [row[index] ?? ''] : []))
      .filter(row => kind === 'companies' ? row.some(present)
        : !!isoDate(row[0], workbook.date1904) || row.slice(2).some(present));
    if (input.length > 5000) throw importProblem('الجدول يدعم لحد 5000 سطر.', 'The table supports up to 5,000 rows.');
    const schema = inputColumns(kind, month);
    return input.map(row => row.map((value, index) => importedValue(value, schema[index], workbook.date1904)));
  }

  function columnName(index) {
    let result = '';
    for (let i = index + 1; i > 0; i = Math.floor((i - 1) / 26)) {
      result = String.fromCharCode(65 + (i - 1) % 26) + result;
    }
    return result;
  }

  function range(column, start, end) {
    const name = columnName(column);
    return name + start + ':' + name + end;
  }

  function companyWorkbook(rawRows, month) {
    const fields = companyFields(month);
    const {headers, merges} = headerSpec('companies', month);
    const values = monthRecords(rawRows, month);
    const positions = Object.fromEntries(fields.flatMap((column, index) => column ? [[column.key, index]] : []));
    const firstData = headers.length + 1;
    const rowData = values.map(value => ({cells: value.map((cell, index) => {
      if (fields[index]?.type === 'number') return present(cell) ? amount(cell) : '';
      return cell;
    })}));
    for (const group of companyGroups(records('companies', rawRows, month))) {
      const start = firstData + group.start, end = start + group.entries.length - 1;
      const cell = key => columnName(positions[key]) + start;
      const count = key => 'COUNTA(' + range(positions[key], start, end) + ')';
      const formulas = isLegacy(month)
        ? {bundleRemaining: cell('bundleTarget') + '-' + count('published')}
        : {reelsRemaining: cell('reelTarget') + '-' + count('reelPublished'),
          postsRemaining: cell('postTarget') + '-' + count('postPublished')};
      if (Object.hasOwn(positions, 'extraCount')) formulas.extraCount = count('extra');
      for (const [key, formula] of Object.entries(formulas)) {
        const index = positions[key];
        rowData[group.start].cells[index] = {value: values[group.start][index], formula};
      }
      if (start < end) {
        for (const key of ['client','bundleTarget','reelTarget','postTarget', ...Object.keys(formulas)]) {
          if (Object.hasOwn(positions, key) && (key !== 'client' || present(group.entries[0].client))) {
            merges.push(range(positions[key], start, end));
          }
        }
      }
    }
    return {sheetName: months[month - 1], rows: [...headers, ...rowData], merges, rightToLeft: false,
      freezeRows: headers.length, columnWidths: fields.map((column, index) => !column ? 4 : index === 0 ? 24 : column.label.length > 20 ? 27 : 19)};
  }

  function totalsWorkbook(rawRows) {
    const totals = taskTotals(rawRows);
    const output = [{cells: []}];
    for (const section of sections) {
      const entries = totals.filter(entry => entry[0] === section);
      output.push({style: 'label', cells: ['Section', section]}, {cells: []}, {style: 'header', cells: ['Row Labels', 'Count of Task NO']});
      const first = output.length + 1;
      output.push(...entries.map(([, employee, count]) => ({cells: [employee, count]})));
      const subtotal = entries.reduce((sum, entry) => sum + entry[2], 0);
      output.push({style: 'label', cells: ['Grand Total', entries.length ? {value: subtotal, formula: 'SUM(B' + first + ':B' + output.length + ')'} : 0]},
        {cells: []}, {cells: []});
    }
    return {sheetName: 'Task total', rows: output, columnWidths: [28, 22], rightToLeft: false};
  }

  function bundlesWorkbook(rawRows, month) {
    const data = monthlyBundles(rawRows, month);
    const headers = [...Array.from({length: 30}, () => ({cells: []})),
      {style: 'title', cells: [monthTitles[month - 1] + ' Bundles']}, {cells: []},
      {style: 'header', cells: bundleHeaders}];
    const body = data.map((record, index) => {
      const row = headers.length + index + 1;
      const cells = record.map((value, column) => column >= 6 ? {style: 'percent', value} : value);
      cells[6].formula = 'IFERROR(1-E' + row + '/C' + row + ',0)';
      cells[7].formula = 'IFERROR(1-F' + row + '/D' + row + ',0)';
      cells[8].formula = 'IF(OR(C' + row + '=0,D' + row + '=0),SUM(G' + row + ':H' + row +
        '),AVERAGE(G' + row + ':H' + row + '))+J' + row;
      return {cells};
    });
    return {sheetName: 'Client Bundles', rows: [...headers, ...body], merges: ['A31:J32'], rightToLeft: false,
      columnWidths: [8, 24, 15, 15, 15, 15, 18, 18, 18, 12], autoFilter: 'A33:J' + (headers.length + body.length)};
  }

  function tasksWorkbook(rawRows) {
    const {headers} = headerSpec('tasks');
    const body = rows('tasks', rawRows).map(record => ({cells: record.map((value, index) =>
      index === 1 ? {style: 'isoDate', value} : value)}));
    return {sheetName: 'Task followup', rows: [...headers, ...body], columnWidths: [8, 16, 25, 27, 24, 23, 55],
      rightToLeft: false, freezeRows: 15, autoFilter: 'A15:G' + (headers.length + body.length),
      validations: [{range: 'E16:E5015', options: sections}]};
  }

  function exportFile(kind, rawRows, {month} = {}) {
    month = Number(month);
    const layout = kind === 'total' ? totalsWorkbook(rawRows)
      : kind === 'tasks' ? tasksWorkbook(rawRows)
      : kind === 'bundles' ? bundlesWorkbook(rawRows, month) : companyWorkbook(rawRows, month);
    return window.MoshXlsx.createWorkbook(layout);
  }

  window.MoshCompanyFollowupWorkbook = {columns, inputColumns, rows, importFile, exportFile};
})();
