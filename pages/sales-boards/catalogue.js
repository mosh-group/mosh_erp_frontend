// An owner's initial inventory and opening reservations are one revision.
// Never merge a file into an active sales history or accept external media.
(() => {
  'use strict';
  const check = (ok, message = 'ملف مخزون اللوحات غير صالح.') => {
    if (!ok) throw Error(message);
  };
  const text = (value, max, required = false) => {
    check(typeof value === 'string' && value.length <= max && !/[<>\x00-\x1f]/.test(value)
      && (!required || value.trim()));
    return value.trim();
  };
  function eligible(state, owner) {
    const co = state.companies.find(c => c.id === owner);
    if (state.publicBase !== 'erp' || !co?.auto) return false;
    const rows = state.boards.filter(b => b.company === owner);
    if (rows.some(b => b.faces.some(f => f.image || f.video))) return false;
    if (Object.keys(state.manual).some(k => k.startsWith(owner + '@'))) return false;
    const faces = new Set(rows.flatMap(b => b.faces.map(f => f.id)));
    return ![...state.offers, ...state.bookings, ...(state.quotes || [])]
      .some(d => d.items.some(t => faces.has(t.face)) || d.emptyPeriods?.some(p => p.company === owner));
  }
  const date = s => {
    check(typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s))
      && new Date(s).toISOString().slice(0, 10) === s, 'راجع تواريخ الحجوزات.');
    return Date.parse(s) / 86400000;
  };
  function prepare(state, owner, doc, newId) {
    check(eligible(state, owner), 'السجل مرتبط بملفات أو معاملات ولا يقبل الاستبدال.');
    const co = state.companies.find(c => c.id === owner);
    check(doc?.format === 'MOSH-CATALOGUE-1' && doc.owner === owner && doc.name === co.name &&
      doc.revision === state.revision && doc.start === co.start && doc.days === co.days,
      'تختلف الشركة أو الدورة أو نسخة السجل عن الملف. راجع النسخة الحالية.');
    check(Array.isArray(doc.boards) && doc.boards.length && doc.boards.length <= 10000);
    const keep = state.boards.filter(b => b.company !== owner);
    const codes = new Set(keep.map(b => b.code.trim().toUpperCase()));
    const faces = new Map();
    const boards = doc.boards.map(b => {
      const code = text(b?.code, 40, true);
      check(/^M\d{4,8}$/.test(code) && !codes.has(code), 'رقم لوحة مكرّر أو غير صحيح.');
      codes.add(code);
      check(typeof b.out === 'boolean' && typeof b.paired === 'boolean' &&
        Array.isArray(b.faces) && b.faces.length >= 1 && b.faces.length <= 3 && (!b.paired || b.faces.length === 2));
      check(['', 'منار', 'غير منار'].includes(b.light));
      const board = {id:newId(), company:owner, code, ref:text(b.ref,60), gov:text(b.gov,80,true),
        area:text(b.area,100,true), address:text(b.address,300,true), size:text(b.size,40,true),
        light:b.light, note:text(b.note,300), publicNote:text(b.publicNote,300), out:b.out, paired:b.paired};
      board.faces = b.faces.map((f,i) => {
        check(!f?.image && !f?.video && !f?.out);
        const face = {id:newId(), label:text(f.label,150,true), address:text(f.address,300), image:'', video:''};
        faces.set(code + '/' + (i + 1), {board,face});
        return face;
      });
      return board;
    });
    check(Array.isArray(doc.bookings) && doc.bookings.length <= 10000);
    const occupied = new Set();
    const bookings = doc.bookings.map(row => {
      const {durationMode, start, end, status} = row;
      check(['days','cycles','pending'].includes(durationMode) && ['hold','confirmed'].includes(status));
      if (durationMode === 'pending') check(status === 'hold' && start === '' && end === '');
      else {
        const first = date(start), last = date(end), origin = date(co.start);
        check(first >= origin && last >= first, 'راجع بداية ونهاية الحجز.');
        if (durationMode === 'cycles') check((first-origin)%co.days === 0 && (last-first+1)%co.days === 0,
          'تواريخ الحجز لا تطابق فترات الشركة.');
      }
      check(Array.isArray(row.faces) && row.faces.length && row.faces.length <= faces.size);
      const items = row.faces.map(key => {
        const target = faces.get(key);
        check(target && !occupied.has(key), 'وجه غير موجود أو مكرّر في دفعة الافتتاح.');
        if(target.board.out) {
          check(status === 'confirmed' && row.keepMaintenance === true, 'يوجد وجه خارج الخدمة. راجع الحجوزات والصيانة.');
          target.board.bookingDuringMaintenance = true;
        }
        occupied.add(key);
        return {face:target.face.id, start, end, status, date:'', photo:''};
      });
      return {id:newId(), client:text(row.client,120,true), offer:'', pairMode:'separate', durationMode, items};
    });
    return {boards, bookings, keep, count:faces.size};
  }
  window.MoshBoardCatalogue = Object.freeze({eligible, prepare});
})();
