/* Read-only task timeline. The saved workflow events and the task history keep their own contracts. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root, require('./53-mosh-task-receipts-model.js'));
  } else {
    root.MoshTaskTimeline = factory(root);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root, receiptModule) {
  'use strict';
  const strings = {
    ar: {
      heading: 'سجل المهمة', all: 'الكل', execution: 'التنفيذ والمراجعة', admin: 'التغييرات الإدارية',
      empty: 'لا توجد أحداث في سجل المهمة.', noMatch: 'لا توجد أحداث ضمن هذا التصنيف.',
      receive: 'تم استلام المهمة', start: 'بدء التنفيذ', pause: 'إيقاف مؤقت', submit: 'إرسال للمراجعة',
      return: 'إعادة من المدير', unknown: 'نشاط بدون وصف'
    },
    en: {
      heading: 'Task history', all: 'All', execution: 'Work and review', admin: 'Administrative changes',
      empty: 'No task events yet.', noMatch: 'No events in this category.',
      receive: 'Task received', start: 'Work started', pause: 'Paused', submit: 'Submitted for review',
      return: 'Returned by manager', unknown: 'Activity without a description'
    }
  };
  const language = () => /^en\b/i.test(root.document?.documentElement?.lang || '') ? 'en' : 'ar';
  const text = value => typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
  const escape = value => text(value).replace(/[&<>"']/g, c =>
    ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[c]);

  // activityTimestamp writes local wall times. MR49 messages carry ISO times with an offset.
  function milliseconds(value) {
    if (!value) return null;
    let ms;
    if (/^\d{10}(?:\d{3})?$/.test(value)) ms = Number(value) * (value.length === 10 ? 1000 : 1);
    else ms = Date.parse(value.replace(/^(\d{4}-\d{2}-\d{2}) /, '$1T'));
    return Number.isFinite(ms) ? ms : null;
  }

  const workAction = /^(?:task_)?(?:receive[d]?|start(?:ed)?|pause[d]?|resume[d]?|submit(?:ted)?(?:_for_review)?|return(?:ed)?(?:_for_revision)?|review(?:ed)?|approve[d]?|finish(?:ed)?|auto_idle|idle|working)$/i;
  // Older activity rows often carry only Arabic text. Match the action, not names or subtask titles.
  const workDescription = /^(?:↩\s*)?(?:تمت?\s+)?(?:استلام|استلم|بدأ |بدء |إيقاف |أوقف |استأنف |استئناف |إرسال المهمة (?:للمراجعة|لمراجعة)|أرسلت المهمة للمراجعة|أعاد.*المهمة.*للتعديل|أعيدت المهمة للتعديل|معادة من المدير|إعادة من المدير|إعادة المهمة للتعديل|اعتمد مدير القسم انتهاء|اعتماد .*كوقت خمول|سجل .*كعمل بعيد عن الكمبيوتر|إنهاء المهمة الفرعية|إنهاء مهمة النشر|إرسال المهمة إلى .*للاعتماد)/;

  function historyGroup(row, body) {
    const action = text(row?.action || row?.kind || row?.type);
    if (workAction.test(action)) return 'execution';
    const normalized = body.replace(/[\u064B-\u065F\u0640]/g, '');
    return workDescription.test(normalized) ? 'execution' : 'admin';
  }

  function project(raw, kind) {
    const who = raw?.by || raw?.actor || raw?.user || raw?.createdBy;
    const by = text(who?.name || who?.displayName || who);
    const time = text(raw?.time ?? raw?.at ?? raw?.createdAt ?? raw?.created_at ?? raw?.timestamp);
    const body = text(raw?.text || raw?.message || raw?.description || raw?.note || raw);
    const label = kind ? strings[language()][kind] : text(raw?.action);
    return {
      group: kind ? 'execution' : historyGroup(raw, body),
      text: body || label || strings[language()].unknown, by, time, ms: milliseconds(time),
      source: kind ? 'receipt' : 'history',
      kind, id: text(raw?.id), system: raw?.system === true
    };
  }

  function rows(task) {
    const receipts = receiptModule || root.MoshReceiptModel49;
    const events = receipts?.events?.(task) || [];
    const legacy = (receipts?.returnMessages?.(task) || []).filter(event => event.legacy);
    const log = events.concat(legacy).map(event => project(event.message, event.kind));

    // Match identical cross-source entries one for one. Repeated actions in either
    // source are legitimate. Without a timestamp there is no reliable match.
    const key = row => JSON.stringify([row.ms ?? row.time, row.by, row.text]);
    const copies = new Map();
    for (const row of log) {
      if (row.time) copies.set(key(row), (copies.get(key(row)) || 0) + 1);
    }
    for (const raw of Array.isArray(task?.history) ? task.history : []) {
      if (raw == null) continue;
      const row = project(raw);
      const signature = key(row);
      if (copies.get(signature)) copies.set(signature, copies.get(signature) - 1);
      else log.push(row);
    }
    // The original history is append-only. Preserve newest-first for equal/unknown times.
    return log.reverse().sort((a, b) => (b.ms ?? -Infinity) - (a.ms ?? -Infinity));
  }

  function description(row, labels) {
    // Reuse the application's escaping and translations for system captions.
    // A manager opinion can contain a reason alone, without the automatic caption.
    const ui = root.MoshTaskUI;
    if (row.source === 'history') {
      return ui?.historyMarkup?.(row.text) ?? escape(ui?.historyText?.(row.text) ?? row.text);
    }
    const content = ui?.conversationMarkup?.(row) ?? escape(row.text);
    return row.kind === 'return' && !/^(?:↩|[أا]ُ?عيدت|إعادة|معادة)/.test(row.text)
      ? '<b>' + labels.return + '</b><br>' + content : content;
  }

  function render(task, filter = 'all') {
    const lang = language(), labels = strings[lang];
    const groups = ['all', 'execution', 'admin'];
    if (!groups.includes(filter)) filter = 'all';
    const log = rows(task);
    const format = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SY' : 'en-GB', {
      year:'numeric', month:'short', day:'numeric', hour:'2-digit', minute:'2-digit'
    });
    const controls = groups.map(type =>
      '<button type="button" data-mt3-filter="' + type + '" aria-pressed="' + (filter === type) + '">' +
        labels[type] + '</button>').join('');
    const list = log.filter(row => filter === 'all' || row.group === filter).map(row => {
      const date = row.ms == null ? row.time : format.format(row.ms);
      const meta = [row.by, date].filter(Boolean).map(s => '<bdi data-mosh-record>' + escape(s) + '</bdi>').join(' · ');
      return '<li class="mt3-event" data-mt3-group="' + row.group + '">' +
        '<div class="mt3-text" dir="auto" data-mosh-record>' + description(row, labels) + '</div>' +
        (meta ? '<div class="mt3-meta">' + meta + '</div>' : '') + '</li>';
    }).join('');
    return '<details class="mt3-log"><summary><span>' + labels.heading + '</span>' +
      '<span class="mt3-count">' + log.length + '</span></summary>' +
      '<div class="mt3-filters" role="group" aria-label="' + labels.heading + '">' + controls + '</div>' +
      '<ol class="mt3-items">' + (list || '<li class="mt3-empty">' +
        (log.length ? labels.noMatch : labels.empty) + '</li>') + '</ol></details>';
  }

  return {rows, render};
});
