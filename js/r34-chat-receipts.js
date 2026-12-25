/* Receipt state stays outside task data and is discarded on account change. */
(function () {
  'use strict';
  const U = window.Mosh34;
  const {E, $$} = U;
  const label = (ar, en) => window.MoshLanguage?.markup(ar, en) ?? E(ar);
  const caption = (ar, en) => window.MoshLanguage?.uiCaption(ar, en) ?? ar;
  const refKey = ({taskId, id, revision}) => JSON.stringify([taskId, id, revision]);
  const feeds = new Map();
  const infoId = 'r34MessageInfo';
  let session;

  function reset() {
    for (const feed of feeds.values()) feed.stop();
    feeds.clear();
    if (session) clearTimeout(session.timer);
    session = null;
    document.getElementById(infoId)?.remove();
  }

  function account() {
    if (session?.snapshot.owner !== U.owner()) reset();
    if (!U.owner()) return null;
    return session ??= {snapshot: U.snapshot(), delivered: new Set(), statuses: new Map(), seen: new Set(), pending: new Map()};
  }

  // Receiving task data confirms delivery, including while viewing a different tab.
  // Batch acknowledgements for the dashboard instead of sending a request per task.
  function receive(tasks) {
    const s = account();
    if (!s) return;
    for (const task of tasks) {
      if (!Array.isArray(task?.workChat)) continue;
      for (const message of task.workChat) {
        if (!tracked(message) || String(message.byId) === s.snapshot.owner) continue;
        const ref = {taskId: String(task.id), id: message.id, revision: message.revision || 0};
        const key = refKey(ref);
        if (!s.delivered.has(key)) s.pending.set(key, ref);
      }
    }
    if (s.pending.size && !s.timer) s.timer = setTimeout(() => deliver(s), 250);
  }

  async function deliver(s) {
    if (session !== s) return;
    const batch = [];
    for (const entry of s.pending) {
      batch.push(entry);
      if (batch.length === 200) break;
    }
    let delay = 350;
    try {
      await U.request('/r34/chat/deliveries', {method: 'POST', body: {messages: batch.map(([, ref]) => ref)}}, s.snapshot);
      for (const [key] of batch) {
        s.delivered.add(key);
        s.pending.delete(key);
      }
      s.failures = 0;
    } catch (error) {
      if ([401, 403, 409, 419, 422].includes(error.status)) { s.timer = null; return; }
      s.failures = (s.failures || 0) + 1;
      delay = Math.max((error.retryAfter || 0) * 1000, Math.min(60000, 3000 * 2 ** s.failures));
    }
    s.timer = session === s && s.pending.size ? setTimeout(() => deliver(s), delay) : null;
  }

  function tracked(m) {
    return m?.receiptTracked === true && !!m.id && !!m.byId && !m.system && !m.deletedAt;
  }

  function status(people) {
    if (people?.length && people.every(person => person.readAt)) return 'read';
    if (people?.length && people.every(person => person.deliveredAt)) return 'delivered';
    return 'sent';
  }

  const titles = {
    sent: ['تم الإرسال', 'Sent'],
    delivered: ['تم التسليم للجميع', 'Delivered to everyone'],
    read: ['قرأها الجميع', 'Read by everyone'],
  };

  function update(button, value = 'sent') {
    const [ar, en] = titles[value];
    const text = window.MoshLanguage?.locale() === 'en-GB' ? en + ' · Message info' : ar + ' · معلومات الرسالة';
    button.dataset.receipt34 = value;
    button.title = text;
    button.setAttribute('aria-label', text);
  }

  function button() {
    return '<button type="button" data-receipt34="sent" aria-haspopup="dialog" aria-label="تم الإرسال · معلومات الرسالة">' +
      '<svg width="23" height="17" viewBox="0 0 26 18" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="m8 10 5 5L24 3"/><path d="m2 10 5 5 1.5-1.7M12 9l5.5-6"/></svg></button>';
  }

  function showInfo(people) {
    const stamp = (at, ar, en) => at ? '<time datetime="' + E(at) + '">' + E(U.stamp(at)) + '</time>' : label(ar, en);
    const rows = people.map(p => '<li><bdi>' + E(p.name) + '</bdi>' +
      '<span>' + label('التسليم', 'Delivered') + ' · ' + stamp(p.deliveredAt, 'لم تصل بعد', 'Not yet delivered') + '</span>' +
      '<span class="' + (p.readAt ? 'read' : '') + '">' + label('القراءة', 'Read') + ' · ' + stamp(p.readAt, 'لم تُقرأ بعد', 'Not yet read') + '</span></li>');
    U.dialog(infoId, caption('معلومات الرسالة', 'Message info'), '<ul class="r34-receipt-list">' + rows.join('') + '</ul>');
  }

  function inFront(node) {
    // IntersectionObserver clips scroll containers. Check the actual text as well,
    // so an overlaid dialog or an old edit above the correction cannot mark it read.
    const bounds = node.getBoundingClientRect();
    const thread = node.closest('.task-running-thread').getBoundingClientRect();
    const left = Math.max(bounds.left, thread.left, 0), right = Math.min(bounds.right, thread.right, innerWidth);
    const top = Math.max(bounds.top, thread.top, 0), bottom = Math.min(bounds.bottom, thread.bottom, innerHeight);
    if (right <= left || bottom - top < Math.min(20, bounds.height / 2)) return false;
    const hit = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
    return !!hit && node.closest('.task-chat-bubble').contains(hit);
  }

  // The server snapshots unread revisions before applying this visit's read marks.
  // Keep the boundary in place while the user is reading this feed.
  function markUnread(root, unread) {
    if (!unread?.length || !root.querySelector('[data-view="messages"][aria-pressed="true"]')) return;
    const revisions = new Map(unread.map(item => [item.id, item.revision]));
    const first = $$('.other[data-receipt-revision]', root).find(row =>
      revisions.get(row.dataset.message34) === Number(row.dataset.receiptRevision));
    if (!first) return;
    const divider = document.createElement('div');
    divider.className = 'r34-unread-divider';
    divider.innerHTML = label('الرسائل غير المقروءة', 'Unread messages');
    first.before(divider);
    // Inserting the boundary must not navigate away from the current reading position.
    window.MoshChat34?.layout?.(root);
  }

  function bind(root, task, added) {
    if (!task || !window.IntersectionObserver) return;
    receive([task]);
    const activeFeed = feeds.get(root);
    if (activeFeed) {
      if (added) activeFeed.extend(added);
      return;
    }
    const s = session;
    const selector = '[data-receipt-revision] :is(.r34-message-text,.r34-file-label)';
    const nodes = $$(selector, root);
    if (!s || !nodes.length) return;
    const taskId = String(task.id);
    const visible = new Set(), info = new Map();
    const buttons = Array.from($$('[data-receipt34]', root));
    const keyOf = row => refKey({taskId, id: row.dataset.message34, revision: Number(row.dataset.receiptRevision)});
    for (const btn of buttons) update(btn, s.statuses.get(keyOf(btn.closest('[data-receipt-revision]'))));
    let timer, loading, stopped = false, pollAt = 0, interval = 5000, firstSync = true;
    const active = () => !stopped && root.isConnected && s === session && s.snapshot.owner === U.owner()
      && document.visibilityState === 'visible' && document.hasFocus();

    function schedule(delay = 420) {
      clearTimeout(timer);
      if (!stopped && active() && visible.size) timer = setTimeout(sync, delay);
    }

    async function fetchReceipts(read) {
      const url = '/r34/chat/receipts';
      const data = read.length
        ? await U.request(url, {method: 'POST', body: {taskId, read}}, s.snapshot)
        : await U.request(url + '?taskId=' + encodeURIComponent(taskId), {cache: 'no-store'}, s.snapshot);
      if (!Array.isArray(data?.receipts)) throw new Error('Invalid chat receipt response');
      for (const ref of read) s.seen.add(refKey({taskId, ...ref}));
      if (stopped || !root.isConnected || session !== s) return;
      if (firstSync) {
        markUnread(root, data.unreadMessages);
        firstSync = false;
      }
      info.clear();
      const byId = new Map(data.receipts.map(item => [item.id, item]));
      let changed = false;
      for (const btn of buttons) {
        const row = btn.closest('[data-receipt-revision]');
        const entry = byId.get(row.dataset.message34);
        if (!entry || entry.revision !== Number(row.dataset.receiptRevision)) continue;
        info.set(entry.id, entry.recipients);
        const value = status(entry.recipients);
        if (s.statuses.get(keyOf(row)) !== value) changed = true;
        s.statuses.set(keyOf(row), value);
        update(btn, value);
      }
      interval = changed ? 5000 : Math.min(interval * 1.5, 30000);
      pollAt = Date.now() + interval;
    }

    function refresh(read = []) {
      return loading ??= fetchReceipts(read).finally(() => { loading = null; });
    }

    async function sync() {
      if (stopped || !active()) return;
      if (loading) { schedule(); return; }
      const read = [];
      let pending = false;
      for (const node of visible) {
        if (!node.isConnected || !inFront(node)) continue;
        const row = node.closest('[data-receipt-revision]');
        const id = row.dataset.message34, revision = Number(row.dataset.receiptRevision);
        if (row.classList.contains('mine')) {
          if (s.statuses.get(keyOf(row)) !== 'read') pending = true;
        } else if (read.length < 200 && !s.seen.has(keyOf(row))) {
          read.push({id, revision});
        }
      }
      if (!read.length && !pending) return;
      if (!read.length && Date.now() < pollAt) { schedule(pollAt - Date.now()); return; }
      try {
        await refresh(read);
        // A scroll during a slow request can bring more incoming messages into view.
        schedule();
      } catch (error) {
        if ([401, 403, 404, 409, 419].includes(error.status)) return;
        schedule(Math.max(12000, (error.retryAfter || 0) * 1000));
      }
    }

    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      schedule();
    }, {threshold: [0, 0.5]});
    for (const node of nodes) observer.observe(node);
    root.addEventListener('scroll', () => schedule(), {capture: true, passive: true});
    root.addEventListener('click', async event => {
      const btn = event.target.closest('[data-receipt34]');
      if (!btn || !active()) return;
      const id = btn.closest('[data-message34]').dataset.message34;
      try {
        await refresh();
      } catch {
        if (active()) window.MoshUI19.toast(caption('تعذّر تحديث معلومات الرسالة.', 'Could not refresh message info.'), true);
        return;
      }
      if (!active()) return;
      if (info.has(id)) showInfo(info.get(id));
      else window.MoshUI19.toast(caption('تعذّر تحميل معلومات الرسالة.', 'Message info is unavailable.'), true);
    });
    feeds.set(root, {
      extend(rows) {
        for (const row of rows) {
          for (const node of $$(selector, row)) observer.observe(node);
          for (const btn of $$('[data-receipt34]', row)) {
            buttons.push(btn);
            update(btn, s.statuses.get(keyOf(row)));
          }
        }
      },
      wake: () => schedule(),
      stop() { stopped = true; clearTimeout(timer); observer.disconnect(); },
    });
  }

  function prune() {
    for (const [root, feed] of feeds) {
      if (!root.isConnected) { feed.stop(); feeds.delete(root); }
    }
  }
  const wake = () => { for (const feed of feeds.values()) feed.wake(); };
  window.addEventListener('focus', wake);
  document.addEventListener('visibilitychange', wake);
  document.addEventListener('close', wake, true);
  for (const event of ['mosh:ui-ready', 'mosh:refreshed', 'mosh:tasks-refreshed', 'mosh:saved']) {
    document.addEventListener(event, e => {
      if (typeof state === 'undefined') return;
      if (event === 'mosh:saved' && Array.isArray(e.detail?.changes)) {
        receive(e.detail.changes.filter(x => x.resource === 'tasks' && x.data).map(x => x.data));
      } else receive(state.salesTasks || []);
    });
  }
  for (const event of ['mosh:logout-complete', 'mosh:session-expired']) document.addEventListener(event, reset);
  window.MoshChatReceipts = {tracked, button, bind, prune};
})();
