(function () {
  'use strict';

  const maxFileSize = 24 * 1024 * 1024;
  const maxXmlSize = 32 * 1024 * 1024;
  const maxEntries = 4096;
  const maxRows = 25000;
  const maxColumns = 256;
  const maxCells = 300000;
  const dayMs = 86400000;
  const utf8 = new TextDecoder('utf-8', {fatal: true});

  function fail(code = 'invalidWorkbook') {
    throw Object.assign(new Error('Could not read the Excel workbook.'), {code});
  }

  function zipDirectory(bytes) {
    const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const short = offset => data.getUint16(offset, true);
    const long = offset => data.getUint32(offset, true);
    let end = bytes.length - 22;
    const firstPossibleEnd = Math.max(0, end - 65535);
    while (end >= firstPossibleEnd && (long(end) !== 0x06054b50 || end + 22 + short(end + 20) !== bytes.length)) end--;
    if (end < firstPossibleEnd || short(end + 4) || short(end + 6)) fail();
    const count = short(end + 10);
    const directoryStart = long(end + 16);
    const directoryEnd = directoryStart + long(end + 12);
    if (count < 1 || count > maxEntries || count !== short(end + 8) || directoryEnd > end) fail();

    const entries = new Map();
    let offset = directoryStart;
    for (let index = 0; index < count; index++) {
      if (offset + 46 > directoryEnd || long(offset) !== 0x02014b50 || short(offset + 34)) fail();
      const nameStart = offset + 46;
      const nameEnd = nameStart + short(offset + 28);
      const next = nameEnd + short(offset + 30) + short(offset + 32);
      if (nameStart === nameEnd || next > directoryEnd) fail();
      const name = utf8.decode(bytes.subarray(nameStart, nameEnd));
      if (entries.has(name)) fail();
      entries.set(name, {flags: short(offset + 8), method: short(offset + 10), crc: long(offset + 16),
        packed: long(offset + 20), size: long(offset + 24), offset: long(offset + 42)});
      offset = next;
    }
    if (offset !== directoryEnd) fail();

    let remaining = maxXmlSize;
    return async function read(path) {
      const entry = entries.get(path);
      if (!entry || entry.offset + 30 > directoryStart || long(entry.offset) !== 0x04034b50) fail();
      if (entry.flags & 1 || short(entry.offset + 6) & 1 || short(entry.offset + 8) !== entry.method) fail();
      const nameStart = entry.offset + 30;
      const nameEnd = nameStart + short(entry.offset + 26);
      const start = nameEnd + short(entry.offset + 28);
      if (start + entry.packed > directoryStart || utf8.decode(bytes.subarray(nameStart, nameEnd)) !== path) fail();
      if (entry.size > remaining) fail('workbookTooLarge');
      remaining -= entry.size;
      const packed = bytes.subarray(start, start + entry.packed);
      let raw;
      if (entry.method === 0) raw = packed;
      else if (entry.method === 8) raw = await inflate(packed, entry.size);
      else fail();
      if (raw.length !== entry.size || crc32(raw) !== entry.crc) fail();
      return raw;
    };
  }

  // Use the advertised size as a hard bound even when the compressed stream is corrupt.
  async function inflate(packed, size) {
    let stream;
    try { stream = new DecompressionStream('deflate-raw'); }
    catch { fail('unsupportedBrowser'); }
    const reader = new Blob([packed]).stream().pipeThrough(stream).getReader();
    const result = new Uint8Array(size);
    let offset = 0;
    try {
      for (;;) {
        const {done, value} = await reader.read();
        if (done) break;
        if (offset + value.length > size) fail('workbookTooLarge');
        result.set(value, offset);
        offset += value.length;
      }
    } finally {
      await reader.cancel().catch(() => {});
      reader.releaseLock();
    }
    if (offset !== size) fail();
    return result;
  }

  const crcTable = Uint32Array.from({length: 256}, (_, index) => {
    let value = index;
    for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
    return value;
  });

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
    return (crc ^ 0xffffffff) >>> 0;
  }

  const children = (node, name) => Array.from(node?.children ?? []).filter(child => child.localName === name);
  const child = (node, name) => children(node, name)[0];
  const attr = (node, name) => node?.getAttribute(name) ?? '';

  async function xml(read, path, rootName) {
    const bytes = await read(path);
    const decoder = bytes[0] === 255 && bytes[1] === 254 ? new TextDecoder('utf-16le', {fatal: true})
      : bytes[0] === 254 && bytes[1] === 255 ? new TextDecoder('utf-16be', {fatal: true}) : utf8;
    const source = decoder.decode(bytes);
    if (/<!DOCTYPE/i.test(source)) fail();
    const document = new DOMParser().parseFromString(source, 'application/xml');
    if (document.documentElement?.localName !== rootName || document.getElementsByTagNameNS('*', 'parsererror').length) fail();
    return document.documentElement;
  }

  function partPath(source, target) {
    const path = decodeURIComponent(target);
    if (!path || path.startsWith('//') || /[:?#\\\x00-\x1f]/.test(path)) fail();
    const parts = path.startsWith('/') ? [] : source.split('/').slice(0, -1);
    for (const piece of path.split('/')) {
      if (!piece || piece === '.') continue;
      if (piece !== '..') parts.push(piece);
      else if (parts.length) parts.pop();
      else fail();
    }
    if (!parts.length) fail();
    return parts.join('/');
  }

  function relsPath(part) {
    const slash = part.lastIndexOf('/') + 1;
    return part.slice(0, slash) + '_rels/' + part.slice(slash) + '.rels';
  }

  async function relationships(read, part = '') {
    const root = await xml(read, part ? relsPath(part) : '_rels/.rels', 'Relationships');
    return children(root, 'Relationship').filter(node => attr(node, 'TargetMode').toLowerCase() !== 'external')
      .map(node => ({id: attr(node, 'Id'), type: attr(node, 'Type').split('/').pop(), target: attr(node, 'Target')}));
  }

  function excelText(value) {
    return value.replace(/_x([0-9a-f]{4})_/gi, (_, code) => String.fromCharCode(parseInt(code, 16)));
  }

  function richText(node) {
    return excelText(Array.from(node?.children ?? [], element => {
      if (element.localName === 't') return element.textContent;
      if (element.localName === 'r') return child(element, 't')?.textContent ?? '';
      return '';
    }).join(''));
  }

  const builtInDates = new Set([14, 15, 16, 17, 22, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 50, 51, 52, 53, 54, 55, 56, 57, 58]);

  function dateStyles(styles) {
    const customDates = new Set(children(child(styles, 'numFmts'), 'numFmt')
      .filter(format => /[dy]/i.test(attr(format, 'formatCode').replace(/"[^"]*"|\\.|_.|\*.|\[[^\]]*\]/g, '')))
      .map(format => Number(attr(format, 'numFmtId'))));
    const baseFormats = children(child(styles, 'cellStyleXfs'), 'xf');
    return new Set(children(child(styles, 'cellXfs'), 'xf').flatMap((format, index) => {
      const base = baseFormats[Number(attr(format, 'xfId'))];
      const id = Number(attr(format, 'numFmtId') || attr(base, 'numFmtId'));
      return builtInDates.has(id) || customDates.has(id) ? [index] : [];
    }));
  }

  function date(serial, date1904 = false) {
    if (typeof serial !== 'number' || !Number.isFinite(serial) || serial < 0 || serial > 2958466) return null;
    const days = Math.floor(serial);
    if (!date1904 && days === 60) return null; // Excel's fictitious 1900-02-29.
    const origin = date1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 31);
    const result = new Date(origin + (days - Number(!date1904 && days > 60)) * dayMs).toISOString();
    return /^[0-9]{4}-/.test(result) ? result.slice(0, 10) : null;
  }

  function cellValue(cell, workbook) {
    const type = attr(cell, 't');
    if (type === 'inlineStr') return richText(child(cell, 'is')) || null;
    const value = child(cell, 'v')?.textContent ?? '';
    if (!value || type === 'e') return null;
    if (type === 's') {
      if (!/^\d+$/.test(value) || Number(value) >= workbook.strings.length) fail();
      return workbook.strings[Number(value)] || null;
    }
    if (type === 'str') return excelText(value);
    if (type === 'b') return value === '1' || value.toLowerCase() === 'true';
    if (type === 'd') {
      const day = value.slice(0, 10);
      const time = Date.parse(day + 'T00:00:00Z');
      return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === day ? day : value;
    }
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value)) fail();
    const number = Number(value);
    if (!Number.isFinite(number)) fail();
    return workbook.dateStyles.has(Number(attr(cell, 's'))) ? date(number, workbook.date1904) ?? number : number;
  }

  function worksheetRows(worksheet, workbook) {
    const rows = [];
    let rowNumber = 0;
    for (const row of children(child(worksheet, 'sheetData'), 'row')) {
      rowNumber = Number(attr(row, 'r') || rowNumber + 1);
      if (!Number.isInteger(rowNumber) || rowNumber < 1) fail();
      let column = 0;
      for (const cell of children(row, 'c')) {
        const reference = attr(cell, 'r');
        if (reference) {
          const parts = /^([A-Z]{1,3})([1-9][0-9]{0,6})$/.exec(reference);
          if (!parts || Number(parts[2]) !== rowNumber) fail();
          column = Array.from(parts[1]).reduce((index, letter) => index * 26 + letter.charCodeAt(0) - 64, 0);
        } else column++;
        const value = cellValue(cell, workbook);
        if (value === null) continue;
        if (rowNumber > maxRows || column > maxColumns || ++workbook.cells > maxCells) fail('workbookTooLarge');
        const rowValues = rows[rowNumber - 1] ??= [];
        rowValues[column - 1] = value;
      }
    }
    return rows;
  }

  async function read(file, {includeHidden = false} = {}) {
    if (!file || typeof file.arrayBuffer !== 'function' || file.size < 22) fail();
    if (file.size > maxFileSize) fail('workbookTooLarge');
    try {
      const extract = zipDirectory(new Uint8Array(await file.arrayBuffer()));
      const office = (await relationships(extract)).find(rel => rel.type === 'officeDocument');
      if (!office) fail();
      const part = partPath('', office.target);
      const root = await xml(extract, part, 'workbook');
      const rels = await relationships(extract, part);
      const extra = async (type, rootName) => {
        const relation = rels.find(rel => rel.type === type);
        return relation ? xml(extract, partPath(part, relation.target), rootName) : null;
      };
      const [styles, sharedStrings] = await Promise.all([extra('styles', 'styleSheet'), extra('sharedStrings', 'sst')]);
      const date1904 = /^(1|true)$/i.test(attr(child(root, 'workbookPr'), 'date1904'));
      const workbook = {date1904, dateStyles: dateStyles(styles), strings: children(sharedStrings, 'si').map(richText), cells: 0};
      const sheetPaths = new Map(rels.filter(rel => rel.type === 'worksheet').map(rel => [rel.id, rel.target]));
      const sheets = [];
      for (const sheet of children(child(root, 'sheets'), 'sheet')) {
        if (!includeHidden && attr(sheet, 'state') && attr(sheet, 'state') !== 'visible') continue;
        const relation = Array.from(sheet.attributes).find(attribute => attribute.localName === 'id' && attribute.namespaceURI);
        const target = sheetPaths.get(relation?.value);
        if (!target) continue;
        const sheetXml = await xml(extract, partPath(part, target), 'worksheet');
        sheets.push({name: excelText(attr(sheet, 'name')), rows: worksheetRows(sheetXml, workbook)});
      }
      if (!sheets.length) fail();
      return {sheets, date1904};
    } catch (error) {
      if (error?.code && typeof error.code === 'string') throw error;
      fail();
    }
  }

  window.MoshXlsxImport = {read, date};
})();
