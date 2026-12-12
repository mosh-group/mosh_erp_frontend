'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const window = {MoshXlsxImport: {date: value => value === 46812 ? '2028-02-29' : null}};
const source = fs.readFileSync(path.join(__dirname, '../js/mosh-publishing-import.js'), 'utf8');
vm.runInNewContext(source, {window});
const serialize = value => JSON.parse(JSON.stringify(value));
const selection = {year: 2028, month: 2};
const {mergeCollections} = window.MoshPublishingImport;
const parse = (kind, rows, {name = 'Sheet', ...options} = {}) => serialize(window.MoshPublishingImport.parse(
  {sheets: [{name, rows}], date1904: false}, {kind, selection, clientName: 'عميل', ...options},
));

test('calendar import maps actual leap-month days, publication flags and targets', () => {
  const rows = [
    ['باقات زباين · 2028-02'], ['العميل', 'عميل', null, 'الشهر', '2028-02'],
    ['منشور', 'المطلوب', 8], ['ريل', 'المطلوب', 3],
    ['#', 'التاريخ', 'منشور', 'تم النشر', 'ملاحظات', 'ريل', 'تم النشر', 'ملاحظات'],
    [29, 46812, 'نص منشور', true, 'ملاحظة', 'ريل', 'لم ينشر', ''],
  ];
  const {draft, rowCount} = parse('calendar', rows);
  assert.equal(rowCount, 1);
  assert.equal(draft.rows.length, 29);
  assert.equal(draft.postsTarget, 8);
  assert.equal(draft.reelsTarget, 3);
  assert.deepEqual(draft.rows.at(-1), {
    day: 29, postText: 'نص منشور', postPublished: true, postNotes: 'ملاحظة',
    reelText: 'ريل', reelPublished: false, reelNotes: '',
  });
  assert.throws(() => parse('calendar', rows, {clientName: 'عميل مختلف'}), /اسم العميل/);
  assert.throws(() => parse('calendar', [...rows, rows.at(-1)]), /مكرّر/);
  assert.throws(() => parse('calendar', rows, {selection: {year: 2028, month: 3}}), /الفترة/);
});

test('daily promotion metadata and dated rows keep the app export shape', () => {
  const {draft, rowCount} = parse('promotion', [
    ['Daily Promotion Report · 2028-02'], ['Month', '2028-02'],
    ['Promotion Page Link', 'https://example.test/'], ['Card Balance', 300],
    ['#', 'Date', 'Page', 'Instagram Post', 'Facebook Post', 'Post Type', 'Promotion Price'],
    [1, '29/02/2028', 'A', 'F', 'G', 'Post', 8],
    [2, '', '', '', '', '', ''],
  ]);
  assert.equal(rowCount, 1);
  assert.deepEqual(draft, {
    link: 'https://example.test/', balance: '300',
    rows: [{date: '2028-02-29', page: 'A', instagram: 'F', facebook: 'G', postType: 'Post', price: '8'}],
  });
});

test('daily publication reads merged heading positions and bounds days', () => {
  const rows = [
    ['MOSH', 'اعلان ممول', null, null, null, 'Social Media | Publish daily'],
    ['شهر', 2, null, 'تاريخ النشر', null, '2028-02-29'],
    ['النشر اليوم'], ['اسماء مدراء', 2, 'Page', null, null, 'STORIES', 5],
    ['م', 'التاريخ', 'الصفحة', 'نوع المنشور (1)', 'نوع المنشور (2)', 'استوري', 'ملاحظات النشر'],
    ['اسم', 29, 'صفحة', 'Post', 'reel', 'حالة', 'ملاحظة'],
  ];
  const {draft, rowCount} = parse('publication', rows);
  assert.equal(rowCount, 1);
  assert.deepEqual(draft, {publishDate: '2028-02-29', managerCount: 2, pageCount: 0, storyCount: 5,
    rows: [{manager: 'اسم', day: '29', page: 'صفحة', postType1: 'Post', postType2: 'Reel', story: 'حالة', notes: 'ملاحظة'}]});
  assert.throws(() => parse('publication', [...rows, ['اسم', 30]]), /النطاق/);
});

test('client promotion preserves package notes and validates the export client', () => {
  const rows = [
    ['Sponsored Ads'], ['Month', 2, null, 'Publish Date', null, '2028-02-29'],
    ['Package', 'ملاحظة الباقة'], ['عميل'],
    ['#', 'Date', 'Page', 'Post Type (1)', 'Post Type (2)', 'Withdrawal Amount'],
    [1, '2028-02-29', 'صفحة', 'Motion', 'Post & Motion', 3],
  ];
  const {draft} = parse('clientPromotion', rows, {name: 'Customer Promotion'});
  assert.deepEqual(draft, {publishDate: '2028-02-29', packageNote: 'ملاحظة الباقة',
    rows: [{date: '2028-02-29', page: 'صفحة', postType1: 'Motion', postType2: 'Post&Motion', withdrawal: '3'}]});
  assert.throws(() => parse('clientPromotion', rows, {clientName: 'غيره', name: 'Customer Promotion'}), /اسم العميل/);
});

function ledgerRows() {
  const rows = Array.from({length: 11}, () => []);
  rows[0][13] = 'Credit Date';
  rows[0][14] = '2028-02-15';
  rows[0][15] = '2028-02-15';
  rows[0][16] = '$ 12.50';
  rows[0][18] = 'تعبئة ١';
  rows[1][14] = 50;
  rows[2][14] = 2.5;
  rows[10] = ['#', 'Date', 'Month', 'Platform / website', 'Nature of ad', 'Client Name', 'رابط انستا',
    'رابط فيس', 'Payment condition', 'Amount', 'USD'];
  rows.push(
    [1, '2028-02-29', 'February', 'Meta', 'Post', 'عميل', '', '', 'Paid', '١٬٢٣٤٫٥٦', 11.39],
    [2, '2028-03-01', 'March', 'Meta', 'Reel', 'زبون', '', '', 'Unpaid', 20.25, 7],
    [3, '2027-02-28', 'February', 'Meta', 'Post', 'Previous year', '', '', 'Paid', 1, 1],
    [4, '', '', 'Meta', '', 'Undated', '', '', '', '', ''],
    [5, '', '0', '', '', '', '', '', '', '', 0],
  );
  return rows;
}

test('ledger imports the selected year across months, counts skipped rows and uses the appropriate USD model', () => {
  const rows = ledgerRows();
  const ordinary = parse('collections', rows);
  assert.equal(ordinary.rowCount, 2);
  assert.equal(ordinary.skippedRows, 2);
  assert.deepEqual(ordinary.draft.rows.map(row => [row.date, row.amountCents, row.usdCents]),
    [['2028-02-29', 123456, 1139], ['2028-03-01', 2025, 700]]);
  assert.equal(ordinary.draft.cards[0].funding[0].amountCents, 1250);
  assert.equal(Object.hasOwn(ordinary.draft.cards[0], 'creditCents'), false);

  const sela = parse('selaCollections', rows);
  assert.deepEqual(sela.draft.rows.map(row => row.usdCents), [123456, 0]);
  assert.equal(sela.draft.cards[0].creditCents, 5000);
  assert.equal(parse('selaCollections', rows, {annualMonth: 2}).rowCount, 1);
  assert.equal(parse('selaCollections', rows, {annualMonth: 3}).draft.cards.length, 0);
  rows[11][9] = '1.234';
  assert.throws(() => parse('collections', rows), /السطر 12/);
});

test('ledger merge retains other months and legitimate repeated rows and interprets card changes', () => {
  const {draft: incoming} = parse('collections', ledgerRows());
  const previous = {...incoming.cards[0], balanceCents: 0};
  const same = {...incoming.rows[0]};
  const current = {rows: [incoming.rows[1], same], cards: [previous, {month: 1, funding: []}]};
  const duplicate = {...incoming, rows: [same, same]};
  const merged = mergeCollections(current, duplicate);
  assert.equal(merged.addedRows, 1);
  assert.equal(merged.replacedCards, 1);
  assert.deepEqual(serialize(merged.draft.rows), [incoming.rows[1], same, same]);
  assert.deepEqual(serialize(merged.draft.cards), [incoming.cards[0], current.cards[1]]);
  const retry = mergeCollections(merged.draft, duplicate);
  assert.equal(retry.addedRows, 0);
  assert.equal(retry.replacedCards, 0);
});

test('unrelated worksheets are rejected instead of importing the wrong data', () => {
  assert.throws(() => parse('calendar', [['Date', 'Name', 'Total'], [1, 'A', 100]]), /عناوين الأعمدة/);
});
