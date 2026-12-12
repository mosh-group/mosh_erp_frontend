(function () {
  'use strict';

  const contentType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const spreadsheetNs = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const documentRelNs = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const packageRelNs = 'http://schemas.openxmlformats.org/package/2006/relationships';
  const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const encoder = new TextEncoder();
  const maxRows = 1048576;
  const maxColumns = 16384;
  const styleIds = {
    text: 0, center: 1, header: 2, title: 3, label: 4, date: 5, blueHeader: 6, stripe: 7,
    isoDate: 8, stripeDate: 9, currency: 10, stripeCurrency: 11, yellowTotal: 12, yellowText: 13,
    yellowDate: 14, yellowCurrency: 15, amount: 16, stripeAmount: 17, percent: 18,
    duration: 19, stripeDuration: 20, clock: 21, stripeClock: 22, stripeIsoDate: 23,
  };
  const dateStyles = new Set(['date', 'isoDate', 'stripeDate', 'yellowDate', 'stripeIsoDate']);
  const dateFormat = 164;
  const isoDateFormat = 165;
  const currencyFormat = 166;
  const amountFormat = 167;
  const durationFormat = 168;
  const clockFormat = 169;

  function cleanText(value) {
    return String(value ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uD800-\uDFFF\uFFFE\uFFFF]/gu, '');
  }

  function escapeXml(value) {
    return cleanText(value).replace(/[&<>"'\r]/g, character => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;', '\r': '&#13;',
    })[character]);
  }

  function excelText(value) {
    return escapeXml(String(value).replace(/_(?=x[0-9a-f]{4}_)/gi, '_x005F_'));
  }

  function sheetTitle(name) {
    const title = cleanText(name).replace(/[\[\]:\\/?*\n\r\t]/g, ' ')
      .trim().slice(0, 31).replace(/[\uD800-\uDBFF]$/g, '').replace(/^'+|'+$/g, '').trim();
    return title && title.toLowerCase() !== 'history' ? title : 'Sheet1';
  }

  function columnName(number) {
    let name = '';
    while (number > 0) {
      number--;
      name = String.fromCharCode(65 + (number % 26)) + name;
      number = Math.floor(number / 26);
    }
    return name;
  }

  function columnNumber(name) {
    let column = 0;
    for (const letter of name) column = column * 26 + letter.charCodeAt(0) - 64;
    return column;
  }

  function dateSerial(value) {
    if (typeof value !== 'string' || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value) || value < '1900-01-01') return null;
    const time = Date.parse(value + 'T00:00:00Z');
    if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== value) return null;
    // The 1900 Excel date system reserves serial 60 for its historical leap-day bug.
    return (time - Date.UTC(1899, 11, 31)) / 86400000 + (value >= '1900-03-01' ? 1 : 0);
  }

  function cellXml(cell, column, row, rowStyle) {
    const styled = cell !== null && typeof cell === 'object';
    const value = styled ? cell.value : cell;
    const style = (styled ? cell.style ?? rowStyle : rowStyle) ?? 'text';
    const styleId = Object.hasOwn(styleIds, style) ? styleIds[style] : styleIds.text;
    const attributes = ' r="' + columnName(column) + row + '" s="' + styleId + '"';
    const serial = dateStyles.has(style) ? dateSerial(value) : null;
    if (styled && typeof cell.formula === 'string') {
      // Only generated worksheet calculations supply an explicit formula. User strings stay inline.
      const stringResult = serial === null && typeof value === 'string';
      const cached = stringResult ? excelText(value) : serial ?? (Number.isFinite(value) ? value : '');
      return '<c' + attributes + (stringResult ? ' t="str"' : '') + '><f>' + escapeXml(cell.formula)
        + '</f><v>' + cached + '</v></c>';
    }
    if (serial !== null || Number.isFinite(value)) return '<c' + attributes + '><v>' + (serial ?? value) + '</v></c>';
    if (typeof value === 'boolean') return '<c' + attributes + ' t="b"><v>' + Number(value) + '</v></c>';
    if (value == null || value === '') return '<c' + attributes + '/>';
    // Inline strings stay literal in Excel, including user-entered formulas and URLs.
    return '<c' + attributes + ' t="inlineStr"><is><t xml:space="preserve">' + excelText(value) + '</t></is></c>';
  }

  function validRange(range, allowSingle) {
    if (typeof range !== 'string') return false;
    const parts = /^([A-Z]{1,3})([1-9][0-9]{0,6})(?::([A-Z]{1,3})([1-9][0-9]{0,6}))?$/.exec(range);
    if (!parts || parts[0] !== range) return false;
    const [, firstColumn, firstRow, lastColumn = firstColumn, lastRow = firstRow] = parts;
    return columnNumber(firstColumn) <= columnNumber(lastColumn) && columnNumber(lastColumn) <= maxColumns
      && Number(firstRow) <= Number(lastRow) && Number(lastRow) <= maxRows
      && (allowSingle || firstColumn !== lastColumn || firstRow !== lastRow);
  }

  function mergedCells(ranges) {
    if (!ranges.length) return '';
    const entries = ranges.map(range => {
      if (!validRange(range, false)) throw new RangeError('Invalid XLSX merge range.');
      return '<mergeCell ref="' + range + '"/>';
    });
    return '<mergeCells count="' + entries.length + '">' + entries.join('') + '</mergeCells>';
  }

  function listValidations(validations) {
    if (!validations.length) return '';
    const entries = validations.map(({range, options}) => {
      if (!validRange(range, true) || !Array.isArray(options) || !options.length
        || options.some(option => typeof option !== 'string' || !option || /[,"\u0000-\u001F\u007F]/.test(option) || cleanText(option) !== option)) {
        throw new RangeError('Invalid XLSX list validation.');
      }
      const list = '"' + options.join(',') + '"';
      if (list.length > 255) throw new RangeError('XLSX list validation exceeds Excel limits.');
      return '<dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="' + range + '"><formula1>'
        + escapeXml(list) + '</formula1></dataValidation>';
    });
    return '<dataValidations count="' + entries.length + '">' + entries.join('') + '</dataValidations>';
  }

  function worksheet(rows, columnWidths, merges, validations, rightToLeft, freezeRows, autoFilter) {
    if (rows.length > maxRows || columnWidths.length > maxColumns) throw new RangeError('XLSX sheet exceeds Excel dimensions.');
    if (autoFilter && !validRange(autoFilter, false)) throw new RangeError('Invalid XLSX filter range.');
    const columns = columnWidths.map((width, index) => Number.isFinite(width) && width > 0
      ? '<col min="' + (index + 1) + '" max="' + (index + 1) + '" width="' + Math.min(width, 255) + '" customWidth="1"/>'
      : '').join('');
    const table = rows.map((row, index) => {
      if (row.cells.length > maxColumns) throw new RangeError('XLSX row exceeds Excel dimensions.');
      const number = index + 1;
      const height = Number.isFinite(row.height) && row.height > 0 ? ' ht="' + Math.min(row.height, 409) + '" customHeight="1"' : '';
      return '<row r="' + number + '"' + height + '>'
        + row.cells.map((cell, column) => cellXml(cell, column + 1, number, row.style)).join('') + '</row>';
    }).join('');
    const split = Number.isInteger(freezeRows) && freezeRows > 0 && freezeRows < maxRows ? freezeRows : 0;
    const pane = split ? '<pane ySplit="' + split + '" topLeftCell="A' + (split + 1)
      + '" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A' + (split + 1)
      + '" sqref="A' + (split + 1) + '"/>' : '';
    return xml + '<worksheet xmlns="' + spreadsheetNs + '"><sheetViews><sheetView workbookViewId="0" rightToLeft="'
      + (rightToLeft ? '1' : '0') + '">' + pane + '</sheetView></sheetViews>'
      + '<sheetFormatPr defaultRowHeight="15"/>' + (columns ? '<cols>' + columns + '</cols>' : '')
      + '<sheetData>' + table + '</sheetData>' + (autoFilter ? '<autoFilter ref="' + autoFilter + '"/>' : '')
      + mergedCells(merges) + listValidations(validations) + '</worksheet>';
  }

  function cellFormat(font, fill, border, horizontal, number = 0) {
    return '<xf numFmtId="' + number + '" fontId="' + font + '" fillId="' + fill + '" borderId="' + border
      + '" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"'
      + (number ? ' applyNumberFormat="1"' : '') + '><alignment horizontal="' + horizontal
      + '" vertical="center" wrapText="1"/></xf>';
  }

  function styles() {
    const formats = [
      cellFormat(0, 0, 1, 'general'),
      cellFormat(0, 0, 1, 'center'),
      cellFormat(1, 2, 1, 'center'),
      cellFormat(2, 2, 0, 'center'),
      cellFormat(1, 3, 1, 'general'),
      cellFormat(0, 0, 1, 'center', dateFormat),
      cellFormat(3, 4, 1, 'center'),
      cellFormat(0, 5, 1, 'general'),
      cellFormat(0, 0, 1, 'center', isoDateFormat),
      cellFormat(0, 5, 1, 'center', isoDateFormat),
      cellFormat(0, 0, 1, 'right', currencyFormat),
      cellFormat(0, 5, 1, 'right', currencyFormat),
      cellFormat(1, 6, 1, 'right', amountFormat),
      cellFormat(0, 6, 1, 'general'),
      cellFormat(0, 6, 1, 'center', dateFormat),
      cellFormat(0, 6, 1, 'right', currencyFormat),
      cellFormat(0, 0, 1, 'right', amountFormat),
      cellFormat(0, 5, 1, 'right', amountFormat),
      cellFormat(0, 0, 1, 'right', 10),
      cellFormat(0, 0, 1, 'center', durationFormat),
      cellFormat(0, 5, 1, 'center', durationFormat),
      cellFormat(0, 0, 1, 'center', clockFormat),
      cellFormat(0, 5, 1, 'center', clockFormat),
      cellFormat(0, 5, 1, 'center', isoDateFormat),
    ];
    const fonts = [[11, false, 'FF242424'], [11, true, 'FF242424'], [16, true, 'FF242424'], [11, true, 'FFFFFFFF']]
      .map(([size, bold, color]) => '<font>' + (bold ? '<b/>' : '') + '<sz val="' + size
        + '"/><color rgb="' + color + '"/><name val="Calibri"/></font>');
    const fills = ['FFECEEF0', 'FFF6F7F8', 'FF426EBC', 'FFD9E2F3', 'FFFFFF00'].map(color =>
      '<fill><patternFill patternType="solid"><fgColor rgb="' + color + '"/><bgColor indexed="64"/></patternFill></fill>');
    const numberFormats = [[dateFormat, 'd/m/yyyy'], [isoDateFormat, 'yyyy-mm-dd'],
      [currencyFormat, '"$"#,##0.00;-"$"#,##0.00'], [amountFormat, '#,##0.0#'],
      [durationFormat, '[h]:mm'], [clockFormat, 'hh:mm']]
      .map(([id, format]) => '<numFmt numFmtId="' + id + '" formatCode="' + escapeXml(format) + '"/>');
    const border = ['left', 'right', 'top', 'bottom'].map(side =>
      '<' + side + ' style="thin"><color rgb="FFD3D6DA"/></' + side + '>').join('');

    return xml + '<styleSheet xmlns="' + spreadsheetNs + '">'
      + '<numFmts count="' + numberFormats.length + '">' + numberFormats.join('') + '</numFmts>'
      + '<fonts count="' + fonts.length + '">' + fonts.join('') + '</fonts>'
      + '<fills count="' + (fills.length + 2) + '"><fill><patternFill patternType="none"/></fill>'
      + '<fill><patternFill patternType="gray125"/></fill>' + fills.join('') + '</fills>'
      + '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>' + border + '<diagonal/></border></borders>'
      + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
      + '<cellXfs count="' + formats.length + '">' + formats.join('') + '</cellXfs>'
      + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  }

  const crcTable = Uint32Array.from({length: 256}, (_, index) => {
    let crc = index;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xEDB88320 : 0);
    return crc;
  });

  function crc32(bytes) {
    let crc = 0xFFFFFFFF;
    for (const value of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ value) & 255];
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function zipHeader(size, signature) {
    const bytes = new Uint8Array(size);
    const view = new DataView(bytes.buffer);
    view.setUint32(0, signature, true);
    return {
      bytes,
      short: (offset, value) => view.setUint16(offset, value, true),
      long: (offset, value) => view.setUint32(offset, value, true),
    };
  }

  function zipStore(files) {
    const localParts = [];
    const directoryParts = [];
    const utf8Names = 0x0800;
    const dosDate = 0x0021; // 1980-01-01, the first representable ZIP date.
    let fileOffset = 0;
    let directorySize = 0;
    for (const [path, content] of files) {
      const name = encoder.encode(path);
      const bytes = encoder.encode(content);
      const crc = crc32(bytes);

      const local = zipHeader(30, 0x04034B50);
      local.short(4, 20);
      local.short(6, utf8Names);
      local.short(12, dosDate);
      local.long(14, crc);
      local.long(18, bytes.length);
      local.long(22, bytes.length);
      local.short(26, name.length);
      localParts.push(local.bytes, name, bytes);

      const central = zipHeader(46, 0x02014B50);
      central.short(4, 20);
      central.short(6, 20);
      central.short(8, utf8Names);
      central.short(14, dosDate);
      central.long(16, crc);
      central.long(20, bytes.length);
      central.long(24, bytes.length);
      central.short(28, name.length);
      central.long(42, fileOffset);
      directoryParts.push(central.bytes, name);

      fileOffset += local.bytes.length + name.length + bytes.length;
      directorySize += central.bytes.length + name.length;
    }

    const end = zipHeader(22, 0x06054B50);
    end.short(8, files.length);
    end.short(10, files.length);
    end.long(12, directorySize);
    end.long(16, fileOffset);
    return new Blob([...localParts, ...directoryParts, end.bytes], {type: contentType});
  }

  function createWorkbook({sheetName, rows, columnWidths = [], merges = [], validations = [], rightToLeft = true, freezeRows = 0, autoFilter = ''}) {
    const formulas = rows.some(row => row.cells.some(cell => typeof cell?.formula === 'string'));
    const files = [
      ['[Content_Types].xml', xml + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
        + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
        + '<Default Extension="xml" ContentType="application/xml"/>'
        + '<Override PartName="/xl/workbook.xml" ContentType="' + contentType + '.main+xml"/>'
        + '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
        + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
        + '</Types>'],
      ['_rels/.rels', xml + '<Relationships xmlns="' + packageRelNs + '"><Relationship Id="rId1" Type="'
        + documentRelNs + '/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml', xml + '<workbook xmlns="' + spreadsheetNs + '" xmlns:r="' + documentRelNs
        + '"><bookViews><workbookView/></bookViews><sheets><sheet name="' + escapeXml(sheetTitle(sheetName))
        + '" sheetId="1" r:id="rId1"/></sheets>'
        + (formulas ? '<calcPr calcMode="auto" fullCalcOnLoad="1"/>' : '') + '</workbook>'],
      ['xl/_rels/workbook.xml.rels', xml + '<Relationships xmlns="' + packageRelNs + '">'
        + '<Relationship Id="rId1" Type="' + documentRelNs + '/worksheet" Target="worksheets/sheet1.xml"/>'
        + '<Relationship Id="rId2" Type="' + documentRelNs + '/styles" Target="styles.xml"/></Relationships>'],
      ['xl/worksheets/sheet1.xml', worksheet(rows, columnWidths, merges, validations, rightToLeft, freezeRows, autoFilter)],
      ['xl/styles.xml', styles()],
    ];
    return zipStore(files);
  }

  window.MoshXlsx = {createWorkbook};
})();
