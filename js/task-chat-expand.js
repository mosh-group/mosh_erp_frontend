/* View-only expansion of an existing, permitted R34 conversation.
 * Keep the same composer, pending uploads, message handlers and permissions. */
(function () {
  'use strict';
  const mounted = new WeakMap();
  let active = null;
  const expand = 'M8.5 3H3v5.5M15.5 3H21v5.5M21 15.5V21h-5.5M8.5 21H3v-5.5';
  const collapse = 'M3 8.5h5.5V3M21 8.5h-5.5V3M15.5 21v-5.5H21M8.5 21v-5.5H3';
  const setText = (node, text) => { if (node.textContent !== text) node.textContent = text; };

  // Keep the same message under the reader's eyes when wrapping changes.
  function position(feed) {
    const top = feed.scrollTop;
    if (feed.scrollHeight - top - feed.clientHeight <= 4) return { latest: true };
    const y = feed.getBoundingClientRect().top;
    const row = Array.from(feed.children).find(el => el.getBoundingClientRect().bottom > y);
    const rect = row?.getBoundingClientRect();
    return { top, row, offset: rect ? (rect.top - y) / (rect.height || 1) : 0 };
  }

  function restore(feed, point) {
    if (point.latest) feed.scrollTop = feed.scrollHeight;
    else if (point.row && point.row.parentElement === feed) {
      const rect = point.row.getBoundingClientRect();
      feed.scrollTop += rect.top - feed.getBoundingClientRect().top - point.offset * rect.height;
    } else feed.scrollTop = point.top;
  }

  function paint(view, full) {
    const { task, title, number, button, chat } = view;
    const en = document.documentElement.lang === 'en';
    const label = full ? (en ? 'Restore chat' : 'تصغير المحادثة') : (en ? 'Expand chat' : 'تكبير المحادثة');
    const name = window.MoshTaskUI?.title(task) || task.title || task.name || '';
    const no = String(task.taskNo || task.number || task.id || '').trim();
    setText(title, full && name ? name : (en ? 'Task chat' : 'محادثة المهمة'));
    setText(number, full && no ? (en ? 'Task chat ' : 'محادثة المهمة ') + no : '');
    const hideNumber = !full || !no;
    if (number.hidden !== hideNumber) number.hidden = hideNumber;
    if (button.title !== label) {
      button.title = label;
      button.setAttribute('aria-label', label);
      button.setAttribute('aria-expanded', String(full));
      button.querySelector('path').setAttribute('d', full ? collapse : expand);
    }
    chat.classList.toggle('mt3-full-chat', full);
  }

  function toggle(view, full, focus = true) {
    const { root, overlay, button, chat } = view;
    const feed = chat.querySelector('.task-running-thread');
    const oldTop = feed?.scrollTop;
    const point = feed && position(feed);
    if (full) {
      if (active && active !== view) exit(false);
      active = view;
      view.initial = point;
      watch.observe(document.body, { childList: true, subtree: true });
      if (overlay) watch.observe(overlay, { attributes: true, attributeFilter: ['class'] });
    } else {
      watch.disconnect();
      active = null;
    }
    root.classList.toggle('mt3-full', full);
    overlay?.classList.toggle('mt3-full', full);
    paint(view, full);
    if (focus && button.isConnected) button.focus({ preventScroll: true });
    if (feed && feed.isConnected) {
      // A wider feed may fit entirely. If no scrolling happened, restore the
      // original offset rather than losing the user's place to bottom clamping.
      const unchanged = !full && view.initial && view.lastTop === oldTop;
      restore(feed, unchanged ? view.initial : point);
      // R34 observes feed and row size changes. Let its scroll handler commit
      // this anchor before ResizeObserver applies the previous layout's offset.
      if (window.MoshChat34?.layout) feed.dispatchEvent(new Event('scroll'));
      view.lastTop = feed.scrollTop;
      if (!full) view.initial = null;
    }
  }

  function exit(focus = true) { if (active) toggle(active, false, focus); }

  // R34 replaces its own section after permission refresh and sends.
  // Bind the new section without re-creating or touching the chat model.
  function mount(container, task) {
    const root = container?.closest('.mw08-workspace') || container?.querySelector('.mw08-workspace') || container;
    if (!root || task?.id == null) return;
    const chat = root.querySelector('.r34-chat[data-chat34-task]');
    const toolbar = chat?.querySelector('.r34-chat-toolbar');
    if (!toolbar || chat.dataset.chat34Task !== String(task.id)) {
      if (active?.root === root) exit(false);
      return;
    }
    let view = mounted.get(chat);
    if (!view || !toolbar.contains(view.button)) {
      const heading = document.createElement('div');
      heading.className = 'mt3-chat-title';
      const title = document.createElement('strong'), number = document.createElement('small');
      heading.append(title, number);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'r34-btn mt3-expand';
      const threadId = chat.querySelector('.task-running-thread')?.id;
      if (threadId) button.setAttribute('aria-controls', threadId);
      button.innerHTML = '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path/></svg>';
      toolbar.prepend(heading);
      toolbar.append(button);
      view = { chat, root, button, title, number, overlay: root.closest('#emp47TaskOverlay') };
      mounted.set(chat, view);
      button.addEventListener('click', () => toggle(view, active !== view));
    }
    view.task = task;
    if (active?.root === root && active !== view) {
      if (String(active.task.id) === String(task.id)) active = view;
      else exit(false);
    }
    paint(view, active === view);
  }

  const watch = new MutationObserver(() => {
    if (!active) return;
    const { root, overlay, chat, task } = active;
    if (!root.isConnected || (overlay && !overlay.classList.contains('show'))) exit(false);
    else if (!chat.isConnected) mount(root, task);
  });

  window.addEventListener('keydown', event => {
    if (!active || !['Tab', 'Escape'].includes(event.key) || event.isComposing || event.defaultPrevented) return;
    const { chat } = active;
    const dialog = event.target.closest?.('dialog[open],[role="dialog"]');
    if (dialog && !dialog.contains(chat)) return;
    if (event.key === 'Tab') {
      // Keep keyboard focus out of the task actions behind the expanded chat.
      const controls = Array.from(chat.querySelectorAll('button,input,textarea,select,a[href],[tabindex]'))
        .filter(el => el.tabIndex >= 0 && !el.disabled && el.getClientRects().length);
      const first = controls[0], last = controls[controls.length - 1];
      if (first && (event.shiftKey ? first : last) === document.activeElement) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
      return;
    }
    if (chat.querySelector('.r36-message-options:not([hidden])')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    exit();
  }, true);
  document.addEventListener('mosh:interface-language', () => {
    for (const chat of document.querySelectorAll('.mt3 .r34-chat[data-chat34-task]')) {
      const view = mounted.get(chat);
      if (view) paint(view, active === view);
    }
  });
  for (const type of ['mosh:logout-complete', 'mosh:session-expired']) {
    document.addEventListener(type, () => exit(false));
  }
  window.MoshTaskExpand = { mount, exit };
})();
