/* A server-owned handbook. Policy text and editor inputs are always plain text. */
(() => {
  'use strict';
  const root = document.getElementById('handbook17');
  if (!root) return;
  const ui = window.Mosh34;
  const {E} = ui;
  const endpoint = '/handbook';
  const q = selector => root.querySelector(selector);
  const t = (ar, en) => document.documentElement.lang === 'en' ? en : ar;
  const search = q('#hb17Search'), index = q('#hb17Index'), main = q('.hb17-main');
  const status = q('#hbStatus'), reader = q('#hbReader'), manageButton = q('#hbManage');
  const media = window.matchMedia('(max-width:850px)');
  const topbar = document.querySelector('.topbar');
  function offset() {
    root.style.setProperty('--hb17-offset', ((topbar?.getBoundingClientRect().height || 90) + 18)+'px');
  }
  if (topbar && window.ResizeObserver) new ResizeObserver(offset).observe(topbar);
  const printRoot = document.createElement('div');
  printRoot.id = 'hb17PrintRoot';
  document.body.append(printRoot);
  const dialog = document.createElement('dialog');
  dialog.id = 'hbEditor';
  dialog.dir = 'rtl';
  dialog.setAttribute('aria-labelledby', 'hbEditorTitle');
  document.body.append(dialog);

  let record, loading, editor, timer, current = 'overview', searchable = [];
  const normalize = value => String(value || '').normalize('NFKC').toLowerCase()
    .replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/[٠-٩]/g, c => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/\s+/g,' ').trim();
  const button = (action, text) => `<button type="button" class="hb17-tool" ${action}>${text}</button>`;
  const go = (id, label) => button(`data-hb-go="${E(id)}"`, label);
  const reference = pages => pages ? `<span>${t('المرجع ص','Reference p.')} ${E(pages)}</span>` : '';
  // Retain the application's existing translations of original handbook sentences.
  const display = text => E(document.documentElement.lang === 'en' ? (window.MoshLanguage?.translation(text) || text) : text);

  // Prefixes preserve the original lists, callouts and four tables without storing HTML.
  function bodyHtml(body) {
    const lines = body.split(/\r?\n/).map(line => line.trim());
    const html = [];
    for (let i=0; i<lines.length;) {
      const line = lines[i];
      if (/^\|.+\|$/.test(line)) {
        const rows = [];
        while (i<lines.length && /^\|.+\|$/.test(lines[i])) {
          const head = !rows.length, tag = head ? 'th' : 'td';
          const cells = lines[i++].slice(1,-1).split('|').map(cell =>
            `<${tag}${head ? ' scope="col"' : ''}>${display(cell.trim())}</${tag}>`);
          rows.push(`<tr>${cells.join('')}</tr>`);
        }
        html.push(`<div class="hb17-table-wrap"><table><thead>${rows.shift()}</thead><tbody>${rows.join('')}</tbody></table></div>`);
      } else if (/^(-|\d+\.)\s/.test(line)) {
        const ordered = !line.startsWith('-'), tag = ordered ? 'ol' : 'ul';
        const prefix = ordered ? /^\d+\.\s+/ : /^-\s+/;
        const items = [];
        while (i<lines.length && prefix.test(lines[i])) {
          const item = lines[i++];
          const attr = ordered ? ` value="${item.split('.')[0]}"` : '';
          items.push(`<li${attr}>${display(item.replace(prefix,''))}</li>`);
        }
        html.push(`<${tag}>${items.join('')}</${tag}>`);
      } else {
        if (line.startsWith('> ')) html.push(`<div class="hb17-note">${display(line.slice(2))}</div>`);
        else if (line) html.push(`<p>${display(line)}</p>`);
        i++;
      }
    }
    return html.join('');
  }

  function topicHtml(topic, i, topics) {
    const {id, title, code, summary, category, pages, warning, blocks} = topic;
    return `<section data-hb-screen="${E(id)}" data-hb-topic="${E(id)}" hidden>
      <div class="hb17-meta"><bdi class="hb17-code">${E(code)}</bdi>${reference(pages)}<span>${display(category)}</span></div>
      <h2 tabindex="-1">${display(title)}</h2><p class="hb17-lead">${display(summary)}</p>
      ${warning ? `<div class="hb17-warning">${display(warning)}</div>` : ''}
      <div class="hb17-topic-actions">
        ${button('data-hb-expand="all"',t('فتح كل التفاصيل','Expand all'))}
        ${button('data-hb-expand="none"',t('طيّ التفاصيل','Collapse all'))}
        ${button('data-hb-print="topic"',t('طباعة هذا الموضوع','Print topic'))}
      </div>
      ${blocks.map((block, j) => `<details class="hb17-block" id="hb17-${E(id)}-${j}" ${j===0?'open':''}>
        <summary>${display(block.title)}</summary><div class="hb17-block-body">${bodyHtml(block.body)}</div>
      </details>`).join('')}
      <div class="hb17-footer">
        ${pages ? `<span class="hb17-source-file"><bdi>MoshGroup HandBook.pdf</bdi> · ${reference(pages)}</span>` : ''}
        ${record.handbook.notes.length ? go('notes',t('توضيحات المصدر','Source notes')) : ''}
      </div>
      <div class="hb17-nextprev">
        ${go(topics[i-1]?.id || 'overview', i ? t('→ الموضوع السابق','Previous topic') : t('فهرس الدليل','Contents'))}
        ${go(topics[i+1]?.id || 'overview', topics[i+1] ? t('الموضوع التالي ←','Next topic') : t('فهرس الدليل','Contents'))}
      </div>
    </section>`;
  }

  function render(view = 'overview') {
    const {topics, notes} = record.handbook;
    const nav = (id, code, title) => `<button type="button" class="hb17-nav" data-hb-go="${E(id)}"><b>${E(code)}</b><span>${display(title)}</span></button>`;
    q('#hbCount').textContent = topics.length;
    index.querySelector('nav').innerHTML = nav('overview','⌂',t('بداية الدليل','Handbook home')) +
      topics.map(x => nav(x.id,x.code,x.title)).join('') +
      (notes.length ? nav('notes','!',t('توضيحات المصدر','Source notes')) : '');
    const shortcuts = ['hours','leave','appearance'].map(id => topics.find(x => x.id===id)).filter(Boolean);
    main.innerHTML = `<section data-hb-screen="overview">
        <div class="hb17-meta">${t('دليل مزوّدي الخدمات والسياسات والإجراءات','Policies and procedures')}</div>
        <h2 tabindex="-1">${t('دليل العمل','Work handbook')}</h2>
        ${topics.length ? `<p class="hb17-lead">${t('اختر موضوعاً لقراءة بنوده أو ابحث بكلمة من نص التعليمات.','Choose a topic or search the handbook.')}</p>`
          : `<p class="hb17-empty">${t('لا توجد تعليمات منشورة حالياً.','No instructions have been published.')}</p>`}
        <div class="hb17-start">${shortcuts.map(x => go(x.id,display(x.title))).join('')}</div>
        <div class="hb17-statement">${t('المرجع الأصلي','Original reference')} <bdi>MoshGroup HandBook.pdf</bdi>
          ${t('يستخدم الدليل مصطلح «مزوّد الخدمة» ويُقرأ مع الاتفاق والسياسات الصادرة. يُحال أي تعارض أو توضيح إلى مدير الموارد البشرية. تعديل الدليل لا يغيّر العقود أو الحسابات أو مسارات الموافقات.', 'Read this handbook alongside the agreement and issued policies. Contact HR for clarification. Handbook changes do not alter contracts, accounts or approvals.')}</div>
        <div class="hb17-overview-grid">${topics.map(x => `<button type="button" class="hb17-topic-link" data-hb-go="${E(x.id)}">
          <bdi class="hb17-code">${E(x.code)}</bdi><span><b>${display(x.title)}</b><small>${display(x.summary)}</small></span></button>`).join('')}</div>
        ${notes.length ? go('notes',t('توضيحات المصدر','Source notes')) : ''}
      </section>
      ${topics.map(topicHtml).join('')}
      ${notes.length ? `<section data-hb-screen="notes" hidden>
        <h2 tabindex="-1">${t('توضيحات المصدر','Source notes')}</h2>
        ${notes.map(note => `<div class="hb17-clarification"><h3>${display(note.title)}</h3>
          <p>${display(note.body)}</p><div class="hb17-meta">${reference(note.pages)}</div>
          ${note.topicId ? go(note.topicId,t('قراءة السياسة المرتبطة','Read related policy')) : ''}</div>`).join('')}
        ${go('overview',t('العودة إلى فهرس الدليل','Back to contents'))}
      </section>` : ''}
      <section data-hb-screen="search" hidden><h2 tabindex="-1" id="hb17ResultsTitle"></h2><div id="hb17Results"></div></section>`;
    const panels = main.querySelectorAll('[data-hb-topic]');
    searchable = topics.map((topic, i) => {
      const panel = panels[i];
      const blocks = Array.from(panel.querySelectorAll('.hb17-block'),(block,j) => ({
        id:block.id, title:block.querySelector('summary').textContent,
        body:Array.from(block.querySelectorAll('p,li,th,td,.hb17-note'), el=>el.textContent).join(' '),
        text:normalize([topic.code,topic.title,topic.blocks[j].title,topic.blocks[j].body,block.textContent].join(' '))
      }));
      return {
        topic, blocks,
        text:normalize([topic.keywords,topic.category,topic.summary,topic.warning,
          panel.querySelector('.hb17-lead').textContent, ...blocks.map(b => b.text)].join(' '))
      };
    });
    manageButton.hidden = record.canManage !== true;
    reader.hidden = false;
    show(view,'',false,false);
  }

  function select(view) {
    index.querySelectorAll('[data-hb-go]').forEach(node => {
      if (node.dataset.hbGo===view) node.setAttribute('aria-current','page');
      else node.removeAttribute('aria-current');
    });
    const panels = Array.from(main.children);
    const panel = panels.find(p => p.dataset.hbScreen===view) || panels[0];
    for (const p of panels) p.hidden = p !== panel;
    return panel;
  }

  function clearHighlights() {
    for (const mark of main.querySelectorAll('mark[data-hb-mark]')) mark.replaceWith(mark.textContent);
  }

  function highlight(panel, term) {
    if (term.length<2) return;
    const walk = document.createTreeWalker(panel,NodeFilter.SHOW_TEXT), nodes = [];
    while (walk.nextNode()) nodes.push(walk.currentNode);
    for (const node of nodes) {
      const pos = node.data.toLowerCase().indexOf(term.toLowerCase());
      if (pos<0 || node.parentElement.closest('button')) continue;
      const mark = document.createElement('mark');
      mark.dataset.hbMark = '1';
      const tail = node.splitText(pos);
      tail.splitText(term.length);
      tail.replaceWith(mark);
      mark.append(tail);
    }
  }

  function show(view, blockId='', fromSearch=false, scroll=true) {
    if (!record) return;
    offset();
    clearTimeout(timer);
    clearHighlights();
    if (!fromSearch) { search.value=''; q('#hb17Clear').hidden=true; }
    const panel = select(view);
    current = panel.dataset.hbScreen;
    q('#hb17SearchStatus').textContent='';
    const block = blockId && document.getElementById(blockId);
    if (block && panel.contains(block)) block.open=true;
    if (fromSearch) highlight(panel,search.value.trim());
    if (media.matches) index.open=false;
    if (scroll) {
      panel.querySelector('h2')?.focus({preventScroll:true});
      (block || q('.hb17-layout')).scrollIntoView({block:'start'});
    }
  }

  function doSearch() {
    if (!record) return;
    const term = normalize(search.value);
    if (!term) return show(current,'',false,false);
    q('#hb17Clear').hidden=false;
    const words = term.split(' '), results = [];
    const includes = text => words.every(w => text.includes(w));
    for (const {topic,text,blocks} of searchable) {
      const matches = blocks.filter(b => includes(b.text));
      if (!matches.length && includes(text)) matches.push(blocks[0]);
      for (const b of matches) {
        const raw = b.body.replace(/\s+/g,' ').trim();
        const start = Math.max(0,normalize(raw).indexOf(words[0])-55);
        const excerpt = (start?'… ':'')+raw.slice(start,start+220)+(start+220<raw.length?' …':'');
        results.push(`<button type="button" class="hb17-result" data-hb-result="${E(topic.id)}" data-hb-block="${E(b.id)}">
          <b>${display(topic.title)} — ${E(b.title)}</b><p>${E(excerpt)}</p><small>${E(topic.code)} ${reference(topic.pages)}</small></button>`);
      }
    }
    select('search');
    q('#hb17ResultsTitle').textContent=t('نتائج البحث','Search results')+' ('+results.length+')';
    q('#hb17SearchStatus').textContent=q('#hb17ResultsTitle').textContent;
    q('#hb17Results').innerHTML=results.join('') || `<p class="hb17-empty">${t('لم نجد هذا النص. جرّب كلمة أقصر.','No results. Try a shorter search.')}</p>`;
  }

  function cleanup() {
    document.body.classList.remove('hb17-printing');
    printRoot.replaceChildren();
  }

  function preparePrint(all=false) {
    clearHighlights();
    cleanup();
    if (!record) return;
    const {topics,notes} = record.handbook;
    const selected = topics.filter(x => all || current==='overview' || x.id===current);
    printRoot.innerHTML=selected.map(x => `<article class="hb17-print-topic">
      <div class="hb17-print-source">MOSH GROUP · ${t('تعليمات العمل بموش','Work handbook')} ${reference(x.pages)}</div>
      <h2>${E(x.code)} — ${display(x.title)}</h2><p>${display(x.summary)}</p>
      ${x.warning?`<p>${display(x.warning)}</p>`:''}
      ${x.blocks.map(b=>`<section><h3>${display(b.title)}</h3>${bodyHtml(b.body)}</section>`).join('')}</article>`).join('') +
      ((all || current==='notes') && notes.length ? `<article class="hb17-print-notes"><h2>${t('توضيحات المصدر','Source notes')}</h2>${notes.map(n=>`<h3>${display(n.title)}</h3><p>${display(n.body)}</p>${reference(n.pages)}`).join('')}</article>` : '');
    document.body.classList.add('hb17-printing');
  }

  // HR edits one shared draft. Selection and order can change before a single versioned save.
  const inside = selector => dialog.querySelector(selector);
  const control = (action, text, attrs='') =>
    `<button type="button" data-edit="${action}" ${attrs}>${text}</button>`;
  function field(name, label, value, limit=200, rows=0) {
    const attrs = `name="${name}" maxlength="${limit}" dir="auto"`;
    return `<label>${label}${rows ? `<textarea ${attrs} rows="${rows}">${E(value)}</textarea>`
      : `<input ${attrs} value="${E(value)}">`}</label>`;
  }

  function orderButtons(kind, i, count) {
    const up = t('نقل للأعلى','Move up'), down = t('نقل للأسفل','Move down');
    return `<div class="hb-order">
      ${control(kind+'-up','↑',`title="${up}" aria-label="${up}" ${i===0?'disabled':''}`)}
      ${control(kind+'-down','↓',`title="${down}" aria-label="${down}" ${i===count-1?'disabled':''}`)}
      ${control('delete-'+kind,kind==='topic'?t('حذف الموضوع','Delete topic'):t('حذف','Delete'),'class="hb-delete"')}
    </div>`;
  }

  function scrollSelection() {
    inside('[data-edit="topic"][aria-pressed="true"]')?.scrollIntoView({block:'nearest',inline:'nearest'});
  }

  function editorNav() {
    const {book, selected} = editor;
    inside('.hb-topic-list').innerHTML = book.topics.map((x,i) =>
      control('topic', `<bdi>${E(x.code)}</bdi> <span>${E(x.title || t('موضوع جديد','New topic'))}</span>`,
        `data-index="${i}" aria-pressed="${selected===i}"`)).join('');
    inside('[data-edit="notes"]').setAttribute('aria-pressed',String(selected===-1));
    inside('[data-edit="new-topic"]').disabled = book.topics.length >= 150;
    scrollSelection();
  }

  function topicForm(topic, i) {
    return `<div class="hb-row"><h3>${t('بيانات الموضوع','Topic details')}</h3>
      ${orderButtons('topic',i,editor.book.topics.length)}</div>
      <div class="hb-pair">
        ${field('code',t('رقم السياسة','Policy code'),topic.code,40)}
        ${field('title',t('عنوان الموضوع','Topic title'),topic.title)}
      </div>
      ${field('summary',t('الملخّص في الفهرس','Index summary'),topic.summary,2000,2)}
      <details class="hb-more">
        <summary>${t('التصنيف والمرجع وكلمات البحث والتنبيه','Category, reference, keywords and warning')}</summary>
        <div class="hb-pair">
          ${field('pages',t('صفحات المرجع','Reference pages'),topic.pages)}
          ${field('category',t('التصنيف','Category'),topic.category)}
        </div>
        ${field('keywords',t('كلمات البحث','Search keywords'),topic.keywords,1000)}
        ${field('warning',t('تنبيه للقارئ','Reader notice'),topic.warning,2000,2)}
      </details>
      <div class="hb-row"><h3>${t('بنود الموضوع','Provisions')} ( ${topic.blocks.length} )</h3>
        ${control('add-block',t('＋ إضافة بند','＋ Add provision'),topic.blocks.length>=100?'disabled':'')}</div>
      <details class="hb-format"><summary>${t('كيف أنسّق نص البند؟','Formatting help')}</summary>
        <p>${t('اكتب كل فقرة في سطر. ابدأ السطر بشرطة لقائمة، أو برقم ونقطة لخطوات مرتّبة، أو بعلامة > لملاحظة. اترك مسافة بعد الرمز. للجدول ضع كل صف بين خطّين عموديين وافصل الخانات بخط عمودي. الصف الأول للعناوين.', 'Write one paragraph per line. Start with a dash for bullets, a number and dot for steps, or > for a note, followed by a space. For tables use vertical bars around rows and between cells. The first row contains the headings.')}</p>
        <code>${t('| اليوم | أوقات الدوام |','| Day | Hours |')}</code>
      </details>
      ${topic.blocks.map((block,j) => `<div class="hb-edit-block" data-row="${j}">
        <div class="hb-row"><strong>${t('البند','Provision')} ${j+1}</strong>${orderButtons('block',j,topic.blocks.length)}</div>
        ${field('block-title',t('عنوان البند','Heading'),block.title)}
        ${field('block-body',t('نص البند','Text'),block.body,20000,Math.max(4,Math.min(11,block.body.split('\n').length+2)))}
        <details class="hb-preview"><summary>${t('معاينة البند','Preview provision')}</summary><div></div></details>
      </div>`).join('')}`;
  }

  function notesForm({topics, notes}) {
    return `<div class="hb-row"><h3>${t('توضيحات المصدر','Source notes')}</h3>
      ${control('add-note',t('＋ إضافة توضيح','＋ Add note'),notes.length>=150?'disabled':'')}</div>
      ${notes.map((note,j) => `<div class="hb-edit-note" data-row="${j}">
        <div class="hb-row"><strong>${t('التوضيح','Note')} ${j+1}</strong>${orderButtons('note',j,notes.length)}</div>
        ${field('note-title',t('العنوان','Title'),note.title)}
        ${field('note-body',t('التوضيح','Text'),note.body,20000,4)}
        <div class="hb-pair">
          ${field('note-pages',t('صفحات المرجع','Reference pages'),note.pages)}
          <label>${t('الموضوع المرتبط','Related topic')}
            <select name="note-topicId" data-mosh-select-search="off">
              <option value="">${t('بدون رابط','No link')}</option>
              ${topics.map(x=>`<option value="${E(x.id)}" ${note.topicId===x.id?'selected':''}>${E(x.code)} · ${E(x.title)}</option>`).join('')}
            </select>
          </label>
        </div>
      </div>`).join('')}`;
  }

  function selectDraft(i, focus='') {
    editor.selected = i;
    const pane = inside('.hb-pane');
    editorNav();
    pane.innerHTML = i===-1 ? notesForm(editor.book) : topicForm(editor.book.topics[i],i);
    pane.scrollTop = 0;
    if (focus) inside(focus)?.focus();
  }

  function setError(text) {
    const alert = inside('[role=alert]');
    alert.textContent=text;
    alert.hidden=!text;
  }

  function updateInput(event) {
    const input=event.target;
    if (!editor || !input.name || editor.saving) return;
    const {book,selected} = editor;
    const index = input.closest('[data-row]')?.dataset.row;
    const item = selected===-1 ? book.notes[index] : index===undefined ? book.topics[selected] : book.topics[selected].blocks[index];
    const key = input.name.replace(/^(note|block)-/,'');
    if (!item || !Object.hasOwn(item,key)) return;
    item[key] = input.value;
    if (input.name==='title' || input.name==='code') {
      const node = inside('[data-edit=topic][aria-pressed=true]');
      node.querySelector('bdi').textContent=item.code;
      node.querySelector('span').textContent=item.title || t('موضوع جديد','New topic');
    }
    if (input.name==='block-body') {
      const preview = input.closest('.hb-edit-block').querySelector('.hb-preview[open] div');
      if (preview) preview.innerHTML = bodyHtml(input.value);
    }
    changed();
  }

  function changed() {
    editor.dirty=true;
    inside('[data-edit="save"]').disabled=!!editor.stale;
    if (!editor.stale) setError('');
  }

  function validateDraft() {
    const {topics, notes} = editor.book;
    const codes = new Set();
    function fail(i,focus,message) {
      selectDraft(i,focus);
      setError(message);
      return false;
    }
    for (const [i,topic] of topics.entries()) {
      const key = topic.code.trim().toLowerCase();
      if (!key || codes.has(key)) return fail(i,'[name=code]',t('أدخل رقم سياسة غير مكرّر.','Enter a unique policy code.'));
      codes.add(key);
      if (!topic.title.trim()) return fail(i,'[name=title]',t('أدخل عنوان الموضوع.','Enter a topic title.'));
      if (!topic.blocks.length) return fail(i,'[data-edit=add-block]',t('أضف بنداً واحداً على الأقل أو احذف الموضوع.','Add at least one provision or remove this topic.'));
      for (const [j,block] of topic.blocks.entries()) {
        if (!block.title.trim() || !block.body.trim()) return fail(i,`[data-row="${j}"] [name="block-${block.title.trim()?'body':'title'}"]`,t('أكمل عنوان البند ونصّه.','Complete the provision title and text.'));
      }
    }
    for (const [j,note] of notes.entries()) {
      if (!note.title.trim() || !note.body.trim()) return fail(-1,`[data-row="${j}"] [name="note-${note.title.trim()?'body':'title'}"]`,t('أكمل عنوان التوضيح ونصّه.','Complete the note title and text.'));
    }
    return true;
  }

  function closeEditor() {
    editor=null;
    dialog.close();
    dialog.removeAttribute('aria-busy');
    dialog.replaceChildren();
  }

  function cancelEditor() {
    if (!editor || editor.saving) return;
    if (editor.dirty && !confirm(t('إلغاء كل التعديلات غير المحفوظة؟','Discard all unsaved changes?'))) return;
    const reload = editor.stale || editor.pending;
    closeEditor();
    if (reload) refresh();
  }

  async function saveDraft() {
    const draft = editor;
    if (!draft?.dirty || draft.saving || draft.stale || !validateDraft()) return;
    setError('');
    draft.saving=true;
    ui.busy(dialog,true);
    try {
      const saved = await ui.commit(draft,endpoint,{version:draft.version,handbook:draft.book},'PUT',draft.session);
      if (editor!==draft) return;
      if (!valid(saved) || saved.version<=draft.version) throw new Error(t('تعذّر تأكيد الحفظ.','Could not confirm the save.'));
      closeEditor();
      record=saved;
      render(draft.book.topics[draft.selected]?.id || (saved.handbook.notes.length?'notes':'overview'));
      status.textContent=t('تم حفظ التعليمات. تظهر النسخة الجديدة عند فتح الدليل.','Saved. Staff will see the new version on opening the handbook.');
    } catch (error) {
      if (editor!==draft) return;
      draft.saving=false;
      ui.busy(dialog,false);
      if (error.status===409 || error.status===403) {
        draft.stale=true;
        inside('[data-edit=save]').disabled=true;
        setError(error.status===409 ?
          t('حُفظت نسخة أحدث. انسخ تعديلاتك قبل الإغلاق، ثم افتح النسخة الجديدة.','A newer version was saved. Copy your edits before closing and reopening.') :
          t('لم تعد لديك صلاحية التعديل.','You no longer have permission to edit.'));
      } else {
        setError(error.message);
      }
    }
  }

  function handleAction(event) {
    const ctl = event.target.closest('[data-edit]');
    if (!ctl || !editor || ctl.disabled || editor.saving) return;
    const {selected, book} = editor;
    const {topics, notes} = book;
    const topic = topics[selected];
    const action = ctl.dataset.edit;
    const row = Number(ctl.closest('[data-row]')?.dataset.row);
    let next=selected, focus='';
    switch (action) {
      case 'close': return cancelEditor();
      case 'save': return saveDraft();
      case 'topic': return selectDraft(Number(ctl.dataset.index));
      case 'notes': return selectDraft(-1);
      case 'new-topic':
        next=topics.length;
        topics.push({id:'topic-'+ui.uid(),code:'',title:'',summary:'',pages:'',category:'',keywords:'',warning:'',blocks:[{title:'',body:''}]});
        focus='[name=code]';
        break;
      case 'add-block':
        topic.blocks.push({title:'',body:''});
        focus='.hb-edit-block:last-child [name=block-title]';
        break;
      case 'add-note':
        notes.push({title:'',body:'',pages:'',topicId:''});
        focus='.hb-edit-note:last-child [name=note-title]';
        break;
      case 'delete-topic':
        if (!confirm(t('حذف الموضوع وكل بنوده؟ ستبقى التوضيحات بدون رابط لهذا الموضوع.','Delete this topic and its provisions? Related notes will be unlinked.'))) return;
        for (const note of notes) if (note.topicId===topic.id) note.topicId='';
        topics.splice(selected,1);
        next=Math.min(selected, topics.length-1);
        break;
      case 'delete-block':
      case 'delete-note':
        if (!confirm(action==='delete-block'?t('حذف هذا البند؟','Delete this provision?'):t('حذف هذا التوضيح؟','Delete this note?'))) return;
        (action==='delete-block'?topic.blocks:notes).splice(row,1);
        break;
      default: {
        const [kind, direction] = action.split('-');
        if (!['up','down'].includes(direction)) return;
        const list=kind==='topic'?topics:kind==='note'?notes:topic.blocks;
        const from=kind==='topic'?selected:row;
        const to=from+(direction==='up'?-1:1);
        if (to<0 || to>=list.length) return;
        [list[from],list[to]]=[list[to],list[from]];
        if (kind==='topic') next=to;
        else focus=`[data-row="${to}"] [name="${kind}-title"]`;
      }
    }
    changed();
    selectDraft(next,focus);
  }

  async function manage() {
    if (loading) await loading;
    if (editor || !record || !root.closest('.view.active')) return;
    if (!record.canManage) {
      status.textContent=t('صلاحيتك تتيح قراءة التعليمات فقط.','You have read-only access.');
      return;
    }
    const book=structuredClone(record.handbook);
    editor={book,session:ui.snapshot(),version:record.version,dirty:false};
    dialog.innerHTML=`<header class="hb-row">
        <h2 tabindex="-1" id="hbEditorTitle">${t('إدارة تعليمات العمل','Manage work handbook')}</h2>
        ${control('close','×',`aria-label="${t('إغلاق','Close')}"`)}
      </header>
      <div class="hb-workspace">
        <aside>
          ${control('new-topic',t('＋ إضافة موضوع','＋ Add topic'))}
          <div class="hb-topic-list"></div>
          ${control('notes',t('توضيحات المصدر','Source notes'))}
        </aside>
        <div class="hb-pane"></div>
      </div>
      <p role="alert" hidden></p>
      <footer class="hb-row">
        <span>${t('عند الحفظ، تصبح كل التعديلات متاحة للموظفين.','Saving publishes all changes to employees.')}</span>
        ${control('save',t('حفظ التعديلات','Save changes'),'disabled')}
      </footer>`;
    const pos = book.topics.findIndex(x=>x.id===current);
    selectDraft(current==='notes'||!book.topics.length ? -1 : Math.max(0,pos));
    dialog.showModal();
    inside('#hbEditorTitle').focus();
    scrollSelection();
  }

  function valid(data) {
    return Number.isInteger(data?.version) && typeof data.canManage==='boolean'
      && Array.isArray(data.handbook?.topics) && Array.isArray(data.handbook?.notes);
  }

  function refresh() {
    if (editor || loading) return loading;
    record=null;
    reader.hidden=manageButton.hidden=q('#hbRetry').hidden=true;
    status.textContent=t('جارٍ تحميل التعليمات…','Loading handbook…');
    const session=ui.snapshot();
    const request=ui.request(endpoint,{cache:'no-store'},session).then(data=>{
      if (request!==loading) return;
      if (!valid(data)) throw new Error(t('تعذّر قراءة الدليل.','Could not read the handbook.'));
      record=data;
      status.textContent='';
      render();
    }).catch(error=>{
      if (request!==loading) return;
      record=null;
      status.textContent=error.message;
      q('#hbRetry').hidden=false;
    }).finally(()=>{ if (request===loading) loading=null; });
    loading=request;
    return request;
  }

  root.addEventListener('click',event=>{
    const b=event.target.closest('button');
    if (!b || b.disabled) return;
    if (b.id==='hbRetry') return refresh();
    if (b===manageButton) return manage();
    if (!record) return;
    const data=b.dataset;
    if (data.hbGo) show(data.hbGo);
    else if (data.hbResult) show(data.hbResult,data.hbBlock,true);
    else if (b.hasAttribute('data-hb-clear')) { show('overview','',false,false); search.focus(); }
    else if (data.hbExpand) main.querySelectorAll('section:not([hidden]) > .hb17-block').forEach(d=>d.open=data.hbExpand==='all');
    else if (data.hbPrint) {
      preparePrint(data.hbPrint==='all');
      try { window.print(); } finally { cleanup(); }
    }
  });
  search.addEventListener('input',()=>{ clearTimeout(timer); timer=setTimeout(doSearch,120); });
  dialog.addEventListener('input',updateInput);
  dialog.addEventListener('click',handleAction);
  dialog.addEventListener('cancel',e=>{ e.preventDefault(); cancelEditor(); });
  dialog.addEventListener('toggle',event=>{
    if (!event.target.matches('.hb-preview[open]')) return;
    const block=event.target.closest('.hb-edit-block');
    event.target.querySelector('div').innerHTML=bodyHtml(block.querySelector('[name=block-body]').value);
  },true);
  window.addEventListener('beforeunload',event=>{
    if (editor?.dirty) { event.preventDefault(); event.returnValue=''; }
  });
  window.addEventListener('afterprint',cleanup);
  media.addEventListener('change',()=>{
    index.open=!media.matches;
    if (editor) requestAnimationFrame(scrollSelection);
  });
  index.open=!media.matches;
  document.addEventListener('mosh:section-enter',e=>{ if (e.detail.app==='instructions') refresh(); });
  document.addEventListener('mosh:interface-language',()=>{ if (record && !editor) render(current); });
  for (const name of ['mosh:logout-complete','mosh:session-expired']) {
    document.addEventListener(name,()=>{
      record=loading=null;
      searchable=[];
      clearTimeout(timer);
      closeEditor();
      cleanup();
      reader.hidden=manageButton.hidden=true;
      main.replaceChildren();
      index.querySelector('nav').replaceChildren();
      search.value=status.textContent='';
    });
  }
  window.MoshHandbook17={show,search:doSearch,preparePrint,cleanupPrint:cleanup,manage};
  if (root.closest('.view.active')) refresh();
})();
